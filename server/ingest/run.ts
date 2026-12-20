/**
 * The P1 pipeline: fetch -> normalize -> match -> publish -> warm translations.
 *
 * Every source is fetched once per run behind its own try/catch, so one failing
 * regulator endpoint never stops the others. `dryRun` performs the whole
 * fetch/parse/match path and returns the normalized JSON without writing a single
 * document — that is how the adapters are verified against live data.
 */
import type { IngestReport, RecallRecord, RecallSourceId, SourceRunResult } from './types';
import { RECALL_SOURCES } from './types';
import { fetchEuSafetyGate, fetchEuSafetyGateConstruction, parseEuSafetyGateXml } from './adapters/euSafetyGate';
import { CPSC_CONSTRUCTION_SINCE, fetchCpsc, fetchCpscConstruction, parseCpscRecords } from './adapters/cpsc';
import { fetchOpenFda, parseDeviceRecalls, parseFoodEnforcement } from './adapters/openfda';
import { fetchSafetyKorea, parseSafetyKoreaBoard } from './adapters/safetykorea';
import { fetchNhtsa, parseNhtsaRecords } from './adapters/nhtsa';
import { fetchCanadaRecalls, parseCanadaRecalls } from './adapters/canadaRecalls';
import { fetchUkOpss, fetchUkOpssConstruction, parseUkOpssRecord } from './adapters/ukOpss';
import { fetchCarKorea, parseCarKoreaRecord } from './adapters/carKorea';
import { recallGroupOf } from '../../src/data/recallGroups';
import { matchRecall } from './match';
import { contentHashOf } from './store';
import {
  addTranslationUsage,
  catalogForMatching,
  listRecallDocuments,
  patchProductRecalls,
  saveRecallMatch,
  saveRecallTranslations,
  summarizeForProduct,
  translationBudget,
  upsertRecall,
  writeIngestState,
  type ProductRecallSummary,
} from './store';
import { serviceToken } from './fsRest';
import { DAILY_TRANSLATION_CAP, translateRecall } from './translate';

export type IngestSourceArg = RecallSourceId | 'all' | 'construction';

/** The four registries that publish building materials and building systems. */
export const CONSTRUCTION_SWEEP_SOURCES: RecallSourceId[] = ['eu_safety_gate', 'us_cpsc', 'ca_recalls', 'uk_opss'];

export interface RunOptions {
  /** `construction` runs the Building & Construction backfill sweep instead of a daily window. */
  source: IngestSourceArg;
  dryRun?: boolean;
  /** Lookback window in days (1-30). EU Safety Gate cannot exceed one month. */
  days?: number;
  /** Cap on records handled per source, mostly for verification runs. */
  limit?: number;
  /** openFDA food enforcement alongside device recalls (default true). */
  includeFood?: boolean;
  /** Warm ja/zh/es/de translations for brand-new records (default: true unless dryRun). */
  translate?: boolean;
  /** Test hook: replace outbound fetching entirely. */
  now?: Date;
}

function emptyResult(source: RecallSourceId, feedUrl = ''): SourceRunResult {
  return {
    source,
    feedUrl,
    fetched: 0,
    parsed: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    matched: 0,
    probable: 0,
    unmatched: 0,
    translated: 0,
    productsTouched: [],
    errors: [],
    durationMs: 0,
  };
}

export async function runIngest(options: RunOptions): Promise<IngestReport> {
  const dryRun = Boolean(options.dryRun);
  const days = Math.max(1, Math.min(options.days ?? 7, 30));
  const now = options.now || new Date();
  const to = now;
  const from = new Date(now.getTime() - days * 86_400_000);
  const fetchedAt = now.toISOString();
  const constructionSweep = options.source === 'construction';
  const sources: RecallSourceId[] =
    options.source === 'all' || constructionSweep ? RECALL_SOURCES : [options.source as RecallSourceId];

  const token = await serviceToken();
  const catalog = await catalogForMatching(token);
  const results: SourceRunResult[] = [];

  for (const source of sources) {
    // The construction sweep only has adapters for the four building registries.
    if (constructionSweep && !CONSTRUCTION_SWEEP_SOURCES.includes(source)) continue;
    const started = Date.now();
    const result = emptyResult(source);
    let records: RecallRecord[] = [];

    // Lookback per source: the EU feed is a 7-day bulletin, CPSC publishes a few
    // notices a week, NHTSA/Canada/UK/car.go.kr a handful a day, and openFDA
    // posts with a longer lag — none of these windows can exceed the 30 days
    // the Safety Gate API accepts.
    const sourceDays =
      source === 'eu_safety_gate'
        ? days
        : source === 'us_cpsc'
        ? Math.max(days, 14)
        : source === 'kr_car'
        ? Math.max(days, 7)
        : source === 'us_nhtsa' || source === 'ca_recalls' || source === 'uk_opss'
        ? Math.max(days, 14)
        : source === 'openfda'
        ? Math.max(days, 30)
        : Math.max(days, 10);
    const fromSource = new Date(now.getTime() - sourceDays * 86_400_000);
    const sinceSource = fromSource.toISOString().slice(0, 10);

    try {
      if (constructionSweep && source === 'eu_safety_gate') {
        // Every alert of the last two years is parsed and only the building
        // alerts are kept (Construction products, Lifts, guardrails, ladders…).
        const feed = await fetchEuSafetyGateConstruction(to);
        result.feedUrl = feed.url;
        for (const error of feed.errors) result.errors.push(error);
        const parsed: RecallRecord[] = [];
        for (const page of feed.pages) {
          parsed.push(...parseEuSafetyGateXml(page.xml, { feedUrl: page.url, fetchedAt }));
        }
        result.fetched = parsed.length;
        records = parsed.filter((record) => recallGroupOf(record) === 'construction');
      } else if (constructionSweep && source === 'us_cpsc') {
        const feed = await fetchCpscConstruction(new Date(`${CPSC_CONSTRUCTION_SINCE}T00:00:00Z`), to);
        result.feedUrl = feed.url;
        for (const error of feed.errors) result.errors.push(error);
        result.fetched = feed.json.length;
        const parsed = parseCpscRecords(feed.json, { feedUrl: feed.url, fetchedAt });
        records = parsed.filter((record) => recallGroupOf(record) === 'construction');
      } else if (constructionSweep && source === 'ca_recalls') {
        const feed = await fetchCanadaRecalls();
        result.feedUrl = feed.url;
        if (!feed.ok || !feed.json) result.errors.push(feed.error || 'fetch failed');
        else {
          result.fetched = feed.json.length;
          const parsed = parseCanadaRecalls(feed.json, { feedUrl: feed.url, fetchedAt });
          records = parsed.filter((record) => recallGroupOf(record) === 'construction');
        }
      } else if (constructionSweep && source === 'uk_opss') {
        const feed = await fetchUkOpssConstruction();
        result.feedUrl = feed.url;
        for (const error of feed.errors) result.errors.push(error);
        result.fetched = feed.items.length;
        if (feed.ok) {
          records = feed.details
            .map(({ detail }) => (detail ? parseUkOpssRecord(detail, { feedUrl: feed.url, fetchedAt }) : null))
            .filter((record): record is RecallRecord => Boolean(record))
            .filter((record) => recallGroupOf(record) === 'construction');
        }
      } else if (source === 'eu_safety_gate') {
        const feed = await fetchEuSafetyGate(fromSource, to);
        result.feedUrl = feed.url;
        if (!feed.ok) result.errors.push(feed.error || 'fetch failed');
        else {
          records = parseEuSafetyGateXml(feed.xml, { feedUrl: feed.url, fetchedAt });
          result.fetched = records.length;
        }
      } else if (source === 'us_cpsc') {
        const feed = await fetchCpsc(fromSource, to);
        result.feedUrl = feed.url;
        if (!feed.ok || !feed.json) result.errors.push(feed.error || 'fetch failed');
        else {
          result.fetched = Array.isArray(feed.json) ? feed.json.length : 0;
          records = parseCpscRecords(feed.json as never, { feedUrl: feed.url, fetchedAt });
        }
      } else if (source === 'openfda') {
        const feed = await fetchOpenFda({ since: sinceSource, includeFood: options.includeFood !== false });
        result.feedUrl = feed.urls[0];
        for (const error of feed.errors) result.errors.push(error);
        const device = parseDeviceRecalls(feed.device as never, {
          feedUrl: feed.urls[0],
          fetchedAt,
          since: sinceSource,
        });
        const food = parseFoodEnforcement(feed.food as never, {
          feedUrl: feed.urls[1],
          fetchedAt,
          since: sinceSource,
        });
        records = [...device, ...food];
        result.fetched = feed.device.length + feed.food.length;
      } else if (source === 'kr_safetykorea') {
        const feed = await fetchSafetyKorea(fromSource, to, 1);
        result.feedUrl = feed.url;
        if (!feed.ok) result.errors.push(feed.error || 'fetch failed');
        else records = parseSafetyKoreaBoard(feed.html, { feedUrl: feed.url, fetchedAt });
        result.fetched = records.length;
      } else if (source === 'us_nhtsa') {
        const feed = await fetchNhtsa(sinceSource);
        result.feedUrl = feed.url;
        for (const error of feed.errors) result.errors.push(error);
        if (feed.ok) {
          result.fetched = feed.json.length;
          records = parseNhtsaRecords(feed.json, { feedUrl: feed.url, fetchedAt, since: sinceSource });
        }
      } else if (source === 'ca_recalls') {
        const feed = await fetchCanadaRecalls();
        result.feedUrl = feed.url;
        if (!feed.ok || !feed.json) result.errors.push(feed.error || 'fetch failed');
        else {
          result.fetched = feed.json.length;
          records = parseCanadaRecalls(feed.json, { feedUrl: feed.url, fetchedAt, since: sinceSource });
        }
      } else if (source === 'uk_opss') {
        const feed = await fetchUkOpss(sinceSource);
        result.feedUrl = feed.url;
        for (const error of feed.errors) result.errors.push(error);
        result.fetched = feed.items.length;
        if (feed.ok) {
          records = feed.details
            .map(({ detail }) => (detail ? parseUkOpssRecord(detail, { feedUrl: feed.url, fetchedAt }) : null))
            .filter((record): record is RecallRecord => Boolean(record));
        }
      } else if (source === 'kr_car') {
        const feed = await fetchCarKorea(fromSource, to);
        result.feedUrl = feed.url;
        for (const error of feed.errors) result.errors.push(error);
        result.fetched = feed.items.length;
        if (feed.ok) {
          records = feed.pairs.map(({ item, detail }) =>
            parseCarKoreaRecord(item, detail, { feedUrl: feed.url, fetchedAt })
          );
        }
      }
    } catch (error) {
      result.errors.push(`fetch/parse: ${(error as Error).message}`);
    }

    if (options.limit && records.length > options.limit) {
      records = records.slice(0, options.limit);
    }
    result.parsed = records.length;

    // Match first so dry-run output shows the same verdicts the live run stores.
    for (const record of records) {
      record.match = matchRecall(record, catalog);
      if (record.match.state === 'matched') result.matched += 1;
      else if (record.match.state === 'probable') result.probable += 1;
      else result.unmatched += 1;
    }

    if (dryRun) {
      result.records = records;
      result.durationMs = Date.now() - started;
      results.push(result);
      continue;
    }

    if (!token) {
      result.errors.push('no runtime service-account token: nothing written');
      result.durationMs = Date.now() - started;
      results.push(result);
      continue;
    }

    const productJoins = new Map<string, ProductRecallSummary[]>();
    let budget = options.translate === false ? 0 : (await translationBudget(token, DAILY_TRANSLATION_CAP)).remaining;

    for (const record of records) {
      const { action } = await upsertRecall(token, record);
      if (action === 'created') result.created += 1;
      else if (action === 'updated') result.updated += 1;
      else if (action === 'skipped') result.skipped += 1;
      else result.errors.push(`write failed: ${record.recallId}`);

      if (action === 'failed') continue;

      await saveRecallMatch(token, record.recallId, record.match);

      if (record.match.dossierId) {
        const list = productJoins.get(record.match.dossierId) || [];
        list.push(summarizeForProduct(record));
        productJoins.set(record.match.dossierId, list);
      }

      // Warm translations for genuinely new records only, inside the daily cap.
      if (action === 'created' && budget > 0) {
        const warmed = await translateRecall(record);
        if (Object.keys(warmed.translations).length > 0) {
          record.translations = warmed.translations;
          if (await saveRecallTranslations(token, record.recallId, warmed.translations)) {
            result.translated += 1;
            budget -= 1;
          }
        } else if (warmed.error) {
          result.errors.push(`translate ${record.recallId}: ${warmed.error}`);
        }
      }
    }

    for (const [productId, summaries] of productJoins) {
      const outcome = await patchProductRecalls(token, productId, summaries);
      if (outcome === 'patched') result.productsTouched.push(productId);
      else if (outcome === 'failed') result.errors.push(`join failed: ${productId}`);
    }

    if (result.translated > 0) await addTranslationUsage(token, result.translated);

    // The sweep keeps its own state document so the daily window's counters and
    // cursor for the same source are left untouched.
    await writeIngestState(token, constructionSweep ? `${source}_construction` : source, {
      cursor: to.toISOString(),
      lastHash: contentHashOf(records[0] || ({ recallId: source } as RecallRecord)),
      counters: {
        fetched: result.fetched,
        parsed: result.parsed,
        created: result.created,
        updated: result.updated,
        skipped: result.skipped,
        matched: result.matched,
        unmatched: result.unmatched,
        translated: result.translated,
      },
      lastResult: {
        feedUrl: result.feedUrl,
        errors: result.errors.slice(0, 5),
        productsTouched: result.productsTouched.slice(0, 20),
      },
    });

    result.durationMs = Date.now() - started;
    results.push(result);
  }

  // A second pass with whatever is left of today's translation budget: a record
  // that arrived after the cap was reached is translated on a later run instead
  // of staying in the source language forever.
  let backfilled = 0;
  if (!dryRun && token && options.translate !== false) {
    const remaining = (await translationBudget(token, DAILY_TRANSLATION_CAP)).remaining;
    if (remaining > 0) {
      const rows = await listRecallDocuments(token, 60);
      const pending = rows
        .map((row) => row.record)
        .filter((record) => Object.keys(record.translations || {}).length === 0)
        .slice(0, remaining);
      for (const record of pending) {
        const warmed = await translateRecall(record);
        if (Object.keys(warmed.translations).length === 0) continue;
        if (await saveRecallTranslations(token, record.recallId, warmed.translations)) backfilled += 1;
      }
      if (backfilled > 0) await addTranslationUsage(token, backfilled);
    }
  }

  const totals = results.reduce(
    (acc, item) => ({
      fetched: acc.fetched + item.fetched,
      parsed: acc.parsed + item.parsed,
      created: acc.created + item.created,
      updated: acc.updated + item.updated,
      skipped: acc.skipped + item.skipped,
      matched: acc.matched + item.matched,
      probable: acc.probable + item.probable,
      unmatched: acc.unmatched + item.unmatched,
      translated: acc.translated + item.translated,
    }),
    {
      fetched: 0,
      parsed: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      matched: 0,
      probable: 0,
      unmatched: 0,
      translated: 0,
    }
  );
  totals.translated += backfilled;

  return {
    dryRun,
    startedAt: fetchedAt,
    finishedAt: new Date().toISOString(),
    window: { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) },
    sourceTokenPresent: Boolean(token),
    results,
    totals,
  };
}
