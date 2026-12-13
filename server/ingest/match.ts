/**
 * Join a recall to a dossier, with the accuracy rules written down:
 *
 *   GTIN identical                      -> matched  (0.95, automatic)
 *   model identical AND brand identical -> matched  (0.90, automatic)
 *   model identical only               -> probable (0.80, shown with "verify")
 *   brand identical only               -> unmatched(0.50, brand hub page)
 *   nothing                            -> unmatched(0.00, source index only)
 *
 * The third row is the one that matters: `A3305` is a real AnkerWork model, but a
 * bare model number is not proof, so the product page labels it as needing
 * confirmation instead of telling the reader their product is recalled.
 */
import type { ProductDossier } from '../../src/types';
import type { RecallMatch, RecallRecord } from './types';
import { digitsOnly, modelTokens, normalizeModel } from './normalize';

const LEGAL_SUFFIX = /\b(inc|llc|ltd|co|corp|corporation|company|gmbh|ag|plc|pty|sa|srl|bv|korea|한국|주식회사|\(주\))\b/gi;

export function brandKey(value: string | undefined | null): string {
  return (value || '')
    .toLowerCase()
    .replace(LEGAL_SUFFIX, ' ')
    .replace(/[^a-z0-9가-힣]/g, '')
    .trim();
}

export function brandsMatch(a: string | undefined, b: string | undefined): boolean {
  const left = brandKey(a);
  const right = brandKey(b);
  if (left.length < 3 || right.length < 3) return false;
  return left === right || left.includes(right) || right.includes(left);
}

function modelCandidates(record: RecallRecord): string[] {
  // One field can hold several numbers ("29130437 29130438"): each is a
  // candidate on its own, never the concatenation of them.
  const raw = [
    ...modelTokens(record.product.model),
    ...(record.product.models || []).flatMap((value) => modelTokens(value)),
  ];
  return Array.from(new Set(raw.map((value) => normalizeModel(value)).filter(Boolean)));
}

function productModels(product: ProductDossier): string[] {
  const raw = [product.modelNumber, ...(product.partNumbers || []), ...(product.relatedModels || [])];
  return Array.from(new Set(raw.map((value) => normalizeModel(value)).filter(Boolean)));
}

export const NO_MATCH: RecallMatch = {
  key: 'none',
  value: '',
  confidence: 0,
  dossierId: null,
  state: 'unmatched',
};

export function matchRecall(record: RecallRecord, catalog: ProductDossier[]): RecallMatch {
  if (catalog.length === 0) return NO_MATCH;

  // 1. GTIN exact (a barcode is stored only when it passed Mod-10)
  const barcode = digitsOnly(record.product.barcode);
  if (barcode) {
    const byGtin = catalog.find((product) => digitsOnly(product.gtin) === barcode);
    if (byGtin) {
      return { key: 'gtin', value: barcode, confidence: 0.95, dossierId: byGtin.id, state: 'matched' };
    }
  }

  const recallModels = modelCandidates(record);
  if (recallModels.length > 0) {
    for (const product of catalog) {
      const models = productModels(product);
      if (models.length === 0) continue;
      const hit = recallModels.find((model) => models.includes(model));
      if (!hit) continue;
      const sameBrand =
        brandsMatch(record.product.brand, product.brand) ||
        brandsMatch(record.product.brand, product.manufacturer) ||
        // A notice often names the importer as the company while the trade name
        // is in the product title ("AnkerWork S500 …"): let the product name
        // carry the brand too, but only together with a model-number match.
        brandsMatch(product.brand, record.product.name) ||
        brandsMatch(product.manufacturer, record.product.name);
      return {
        key: sameBrand ? 'model_brand' : 'model',
        value: hit,
        confidence: sameBrand ? 0.9 : 0.8,
        dossierId: product.id,
        state: sameBrand ? 'matched' : 'probable',
      };
    }
  }

  // 4. Brand-only: no dossier is claimed, but the brand hub becomes the landing page.
  if (record.product.brand) {
    const byBrand = catalog.find(
      (product) => brandsMatch(record.product.brand, product.brand) || brandsMatch(record.product.brand, product.manufacturer)
    );
    if (byBrand) {
      return { key: 'brand', value: record.product.brand, confidence: 0.5, dossierId: null, state: 'unmatched' };
    }
  }

  return NO_MATCH;
}
