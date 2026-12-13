/**
 * One-time repair for the contributor name stored on published documents.
 *
 * The site was called 82SHOPS when the first AI OSINT drafts were published, so
 * four product documents still carry `82SHOPS AI OSINT (unreviewed)` while the
 * code, the header and the schema now say 82OPEN. The name is a data value, not a
 * code path, so changing the default in the source did not move the records that
 * were already written.
 *
 * This rewrites only that field:
 *  - `?dryRun=1` reports what would change and writes nothing;
 *  - a document whose name is already the new one is skipped, so a second run
 *    changes nothing (idempotent);
 *  - only a name that carries the old brand word is touched — a contributor's own
 *    display name ("Phillip K") is never rewritten.
 */
import { patchDocument, queryCollection, serviceToken } from './fsRest';

export const LEGACY_BRAND_PATTERN = /82\s*shops/i;

/** Collections that can hold a contributor name, scanned in this order. */
export const CONTRIBUTOR_COLLECTIONS = ['products', 'recalls'];

export const CANONICAL_AI_OSINT_NAME = '82OPEN AI OSINT (unreviewed)';

export interface ContributorChange {
  collection: string;
  id: string;
  before: string;
  after: string;
}

export interface ContributorRepairReport {
  dryRun: boolean;
  scanned: number;
  byCollection: Record<string, { scanned: number; changed: number }>;
  changed: number;
  skipped: number;
  errors: Array<{ collection: string; id: string; error: string }>;
  changes: ContributorChange[];
}

/** The name this record should carry, or null when it is already right. */
export function repairedContributorName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  if (!name) return null;
  if (!LEGACY_BRAND_PATTERN.test(name)) return null;
  if (/AI\s*OSINT/i.test(name)) return CANONICAL_AI_OSINT_NAME;
  // Any other legacy label keeps its own wording with the current brand.
  return name.replace(LEGACY_BRAND_PATTERN, '82OPEN').replace(/\s{2,}/g, ' ').trim();
}

export async function repairContributorNames(options: { dryRun?: boolean } = {}): Promise<ContributorRepairReport> {
  const dryRun = Boolean(options.dryRun);
  const report: ContributorRepairReport = {
    dryRun,
    scanned: 0,
    byCollection: {},
    changed: 0,
    skipped: 0,
    errors: [],
    changes: [],
  };

  const token = await serviceToken();
  if (!token) {
    report.errors.push({ collection: '*', id: '*', error: 'no service account token (not running on Cloud Run)' });
    return report;
  }

  for (const collection of CONTRIBUTOR_COLLECTIONS) {
    const seen: { scanned: number; changed: number } = { scanned: 0, changed: 0 };
    report.byCollection[collection] = seen;

    const pageSize = 300;
    for (let offset = 0; offset < 10_000; offset += pageSize) {
      const rows = await queryCollection(token, collection, pageSize, undefined, offset);
      if (!rows.length) break;
      for (const row of rows) {
        seen.scanned += 1;
        report.scanned += 1;
        const after = repairedContributorName(row.data.contributorName);
        if (!after) {
          report.skipped += 1;
          continue;
        }
        const before = String(row.data.contributorName);
        if (report.changes.length < 100) report.changes.push({ collection, id: row.id, before, after });
        if (dryRun) {
          seen.changed += 1;
          report.changed += 1;
          continue;
        }
        const result = await patchDocument(token, collection, row.id, { contributorName: after }, {
          mask: ['contributorName'],
        });
        if (result.ok) {
          seen.changed += 1;
          report.changed += 1;
        } else {
          report.errors.push({ collection, id: row.id, error: result.error || `HTTP ${result.status}` });
        }
      }
      if (rows.length < pageSize) break;
    }
  }

  return report;
}
