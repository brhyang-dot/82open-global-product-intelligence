/**
 * One-time repair for records written before the model field kept its separators.
 *
 * `normalizeModel()` joined every whitespace run, so a Safety Gate field of
 * "29130437 29130438" was stored as "2913043729130438" and that string reached the
 * headline, the H1 and the model hub URL. A field that held a description became a
 * 45-character "model number". The adapters are fixed; this rewrites the records
 * that were already published, using the same functions, and only touches a field
 * whose value actually changes.
 */
import type { ProductDossier } from '../../src/types';
import type { RecallRecord } from './types';
import { contentHashOf, listAllRecallDocuments, normalizeStoredRecall } from './store';
import { displayModel, modelTokens, normalizeModel } from './normalize';
import { matchRecall } from './match';
import { patchDocument, serviceToken } from './fsRest';

export interface RepairChange {
  recallId: string;
  before: { model?: string; models?: string[]; title?: string };
  after: { model?: string; models?: string[]; title?: string };
}

export interface RepairReport {
  scanned: number;
  changed: number;
  dryRun: boolean;
  changes: RepairChange[];
  errors: Array<{ recallId: string; error: string }>;
}

/** The published model field, rebuilt from the identifiers the record carries. */
export function repairModelFields(record: RecallRecord): {
  model?: string;
  models?: string[];
} {
  const product = record.product;
  const current = displayModel(product.model);
  const candidates = [product.model, ...(product.models || [])]
    .map((value) => displayModel(value))
    .filter(Boolean) as string[];
  // The headline was composed from the source's own model field, so it still
  // holds the list a truncated or glued stored value lost.
  const fromHeadline = record.title.split(/\smodel\s/i)[1];
  if (fromHeadline) candidates.push(displayModel(fromHeadline));

  const tokens = Array.from(new Set(candidates.flatMap((value) => modelTokens(value)))).slice(0, 12);
  if (tokens.length === 0) return { model: undefined, models: undefined };

  // A candidate with two or more identifiers separated by a comma or a space is
  // the source's own field ("29130437, 29130438"). A slash is part of an
  // identifier (e13*2007/46*...), so it never marks a list on its own.
  const multi = candidates
    .filter((value) => /[,\s]/.test(value))
    .map((value) => ({ value, count: modelTokens(value).length }))
    .filter((item) => item.count > 1)
    .sort((a, b) => b.count - a.count || b.value.length - a.value.length)[0];
  if (multi) return { model: multi.value, models: modelTokens(multi.value) };

  // One identifier: the stored value is already right. Never rebuild it from a
  // piece of itself — that is how a passenger car's type approvals became "E2168".
  return { model: modelTokens(current).length ? current : tokens[0], models: tokens };
}

export function replaceModelInText(
  text: string,
  candidates: string[],
  newModel: string | undefined
): string {
  if (!text) return text;
  // Nothing to fix: the text already shows the repaired value.
  if (newModel && text.includes(newModel)) return text;
  // Only the record's whole model field can be removed safely. The older adapters
  // also stored every piece of a multi-model field, and replacing a piece inside
  // the headline produced a headline full of half-replaced model numbers.
  const whole = [...candidates].sort((a, b) => b.length - a.length)[0];
  if (!whole) return text;
  const escaped = whole.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const withLabel = new RegExp(`\\s*model\\s+${escaped}`, 'i');
  if (withLabel.test(text)) {
    return text
      .replace(withLabel, newModel ? ` model ${newModel}` : '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  return text;
}

export async function repairRecallModels(options: {
  catalog: ProductDossier[];
  dryRun?: boolean;
}): Promise<RepairReport> {
  const dryRun = Boolean(options.dryRun);
  const token = await serviceToken();
  const report: RepairReport = { scanned: 0, changed: 0, dryRun, changes: [], errors: [] };
  if (!token) return report;

  const rows = await listAllRecallDocuments(token, { refresh: true });
  report.scanned = rows.length;

  for (const row of rows) {
    const record = row.record;
    const { model, models } = repairModelFields(record);
    const modelChanged = (record.product.model || undefined) !== model;
    const modelsChanged = JSON.stringify(record.product.models || []) !== JSON.stringify(models || []);
    if (!modelChanged && !modelsChanged) continue;

    const candidates = [record.product.model, ...(record.product.models || [])]
      .map((value) => displayModel(value))
      .filter(Boolean) as string[];
    const updated: RecallRecord = {
      ...record,
      title: replaceModelInText(record.title, candidates, model),
      summary: replaceModelInText(record.summary, candidates, model),
      product: { ...record.product, model, models },
    };
    if (record.translations) {
      const translations: NonNullable<RecallRecord['translations']> = {};
      for (const lang of Object.keys(record.translations) as Array<keyof NonNullable<RecallRecord['translations']>>) {
        const draft = record.translations[lang];
        if (!draft) continue;
        translations[lang] = {
          ...draft,
          title: replaceModelInText(draft.title, candidates, model),
          summary: replaceModelInText(draft.summary, candidates, model),
        };
      }
      updated.translations = translations;
    }
    if (options.catalog.length) {
      updated.match = matchRecall(updated, options.catalog);
    }

    report.changes.push({
      recallId: record.recallId,
      before: { model: record.product.model, models: record.product.models, title: record.title },
      after: { model, models, title: updated.title },
    });

    if (dryRun) continue;

    const result = await patchDocument(
      token,
      'recalls',
      record.recallId,
      {
        title: updated.title,
        summary: updated.summary,
        product: updated.product,
        match: updated.match,
        ...(updated.translations ? { translations: updated.translations } : {}),
        contentHash: contentHashOf(updated),
        updatedAt: new Date().toISOString(),
      },
      {
        mask: [
          'title',
          'summary',
          'product',
          'match',
          ...(updated.translations ? ['translations'] : []),
          'contentHash',
          'updatedAt',
        ],
      }
    );
    if (result.ok) {
      report.changed += 1;
    } else {
      report.errors.push({ recallId: record.recallId, error: result.error || `HTTP ${result.status}` });
    }
  }

  return report;
}
