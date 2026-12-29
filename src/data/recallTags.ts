/**
 * Search tags derived from one recall record.
 *
 * The sources publish their facts in very different shapes — NHTSA gives a
 * campaign number and a prose description, EU Safety Gate a case number and a
 * model field, car.go.kr a Korean defect paragraph — and none of them hands us a
 * tidy list of keywords. A reader (and a search engine) arrives with words like
 * "화재", "배터리", "26V818000", "제동장치" or "BMW 2026", so this module derives
 * the tag set once from what the record already contains:
 *
 *   - brand / manufacturer, product name and model numbers;
 *   - model years (vehicle notices only — the only place a year means a model);
 *   - recall / campaign numbers (source record id, campaign id);
 *   - the cross-source product group and the published category;
 *   - hazard words as published plus the bilingual defect keyword lexicon below.
 *
 * Everything is derived, never stored, so every stored record (including the
 * 311 written before this module existed) gets the same tags on its next render.
 * The same function feeds the page's tag chips, `<meta name="keywords">`,
 * NewsArticle.keywords, the `/recall` search box and the keyword filter chips.
 */
import type { Label } from './recallLabels';
import { categoryKey, categoryLabel, hazardKey, hazardLabel, labelIn, sourceLabel } from './recallLabels';
import { recallGroupLabel, recallGroupOf, type RecallGroupInput } from './recallGroups';
import { directBuyPlatformIds, directBuyPlatformLabel } from './directBuy';

export interface RecallTagInput extends RecallGroupInput {
  recallId?: string;
  sourceRecordId?: string;
  publishedAt?: string;
  product?: RecallGroupInput['product'] & {
    nameOriginal?: string;
    brand?: string;
    model?: string;
    models?: string[];
    batch?: string;
    barcode?: string;
    units?: string;
    /** Marketplaces named by the source (EU Safety Gate `onlineTraders`). */
    onlineTraders?: string[];
  };
  hazard?: { riskTypes?: string[]; danger?: string; level?: string };
  provenance?: { sourceDetailId?: string; dataset?: string };
}

export interface RecallKeywordDef {
  key: string;
  ko: string;
  en: string;
  pattern: RegExp;
}

/**
 * Bilingual defect / feature keywords looked for in the notice text.
 * Kept deliberately short and specific: every entry is a term a shopper or a
 * mechanic would actually type when searching for a recall.
 */
export const RECALL_KEYWORDS: RecallKeywordDef[] = [
  { key: 'fire', ko: '화재', en: 'fire', pattern: /\b(fire|catch fire|flammab\w*|flame)\b|화재|인화|발화/i },
  { key: 'battery', ko: '배터리', en: 'battery', pattern: /\bbatter(?:y|ies)\b|리튬|배터리/i },
  { key: 'charger', ko: '충전기', en: 'charger', pattern: /\bcharger\b|충전기/i },
  { key: 'overheating', ko: '과열', en: 'overheating', pattern: /overheat\w*|과열/i },
  { key: 'electric-shock', ko: '감전', en: 'electric shock', pattern: /electric shock|electrocution|감전|누전/i },
  { key: 'braking', ko: '제동장치', en: 'brake', pattern: /\bbrakes?\b|\bbraking\b|제동|브레이크/i },
  { key: 'airbag', ko: '에어백', en: 'airbag', pattern: /air ?bag|에어백/i },
  { key: 'steering', ko: '조향장치', en: 'steering', pattern: /steering|조향/i },
  { key: 'tire', ko: '타이어', en: 'tire', pattern: /\btires?\b|\btyres?\b|타이어/i },
  { key: 'child-seat', ko: '카시트', en: 'child car seat', pattern: /(?:car|child) seat|child restraint|카시트/i },
  { key: 'choking', ko: '삼킴·질식', en: 'choking', pattern: /chok\w*|small parts|삼킴/i },
  { key: 'suffocation', ko: '질식', en: 'suffocation', pattern: /suffocat\w*|asphyxiat\w*|질식/i },
  { key: 'strangulation', ko: '목졸림', en: 'strangulation', pattern: /strangul\w*|strangle|목졸/i },
  { key: 'drowning', ko: '익사', en: 'drowning', pattern: /drown\w*|익사/i },
  { key: 'chemical', ko: '화학물질', en: 'chemical', pattern: /chemical|중금속|화학물질|화학적\s*안전요건/i },
  { key: 'phthalate', ko: '프탈레이트', en: 'phthalate', pattern: /phthalate|프탈레이트/i },
  { key: 'cadmium', ko: '카드뮴', en: 'cadmium', pattern: /cadmium|카드뮴/i },
  // Cross-border shopping substances: the five words a shopper types when
  // checking a Temu / Shein / AliExpress item (lead is guarded against the verb
  // "lead to", which appears in almost every hazard paragraph).
  { key: 'lead', ko: '납', en: 'lead', pattern: /\blead\b(?!\s+(?:to|from|into|in|by|which|the|a|an|and|or)\b)|납\s*(?:\(|[\d.,]|검출|함유|기준|성분)/i },
  { key: 'nickel', ko: '니켈', en: 'nickel', pattern: /nickel|니켈/i },
  { key: 'formaldehyde', ko: '폼알데하이드', en: 'formaldehyde', pattern: /formaldehyde|폼알데하이드|포름알데하이드|폴알데하이드/i },
  { key: 'pfas', ko: 'PFAS', en: 'PFAS', pattern: /\bPFAS\b|\bPFOA\b|\bPFOS\b|\bPFCA\b|perfluor/i },
  { key: 'chromium', ko: '크로뮴', en: 'chromium', pattern: /chromium|hexavalent\s+chrom|크로뮴|6가\s*크롬|크롬\s*6가/i },
  { key: 'allergen', ko: '알레르기 유발성분', en: 'undeclared allergen', pattern: /undeclared|allergen|알레르기/i },
  { key: 'listeria', ko: '리스테리아', en: 'Listeria', pattern: /listeria|리스테리아/i },
  { key: 'salmonella', ko: '살모넬라', en: 'Salmonella', pattern: /salmonella|살모넬라/i },
  { key: 'foreign-object', ko: '이물질', en: 'foreign object', pattern: /foreign (?:object|material)|metal fragment|이물/i },
  { key: 'fall', ko: '낙상·추락', en: 'fall hazard', pattern: /fall hazard|fall from|tip over|collapse|낙상|추락|전복/i },
  { key: 'laceration', ko: '열상·절상', en: 'laceration', pattern: /laceration|sharp edge|cut hazard|열상|베임/i },
  { key: 'laser', ko: '레이저', en: 'laser', pattern: /\blaser\b|레이저/i },
  { key: 'magnet', ko: '자석', en: 'magnet', pattern: /magnet\w*|자석/i },
  { key: 'helmet', ko: '헬멧', en: 'helmet', pattern: /helmet|헬멧/i },
  { key: 'stroller', ko: '유모차', en: 'stroller', pattern: /stroller|pram|pushchair|유모차/i },
  { key: 'fuel', ko: '연료', en: 'fuel', pattern: /\bfuel\b|연료/i },
  { key: 'engine', ko: '엔진', en: 'engine', pattern: /\bengine\b|엔진/i },
  { key: 'seat-belt', ko: '안전벨트', en: 'seat belt', pattern: /seat ?belt|안전벨트/i },
  // Building materials & building systems — the terms a contractor, installer or
  // buyer types when checking an electrical panel, smoke detector, sprinkler,
  // insulation, façade or plumbing recall.
  { key: 'building-materials', ko: '건축자재', en: 'building materials', pattern: /building materials?|construction products?|건축 ?자재|건설 ?자재|건축자재/i },
  { key: 'electrical-panel', ko: '분전반', en: 'electrical panel', pattern: /electrical panels?|load cent(?:er|re)s?|distribution (?:board|panel)s?|switchgear|circuit breakers?|fuse box|gfci|분전반|배전반|차단기/i },
  { key: 'fire-safety', ko: '화재감지기', en: 'fire safety', pattern: /smoke (?:alarm|detector)s?|fire alarms?|fire detection|heat detectors?|carbon monoxide (?:alarm|detector)s?|화재 ?감지|화재 ?경보|연기 ?감지/i },
  { key: 'sprinkler', ko: '스프링클러', en: 'fire sprinkler', pattern: /fire sprinklers?|sprinkler systems?|스프링클러/i },
  { key: 'insulation', ko: '단열재', en: 'insulation', pattern: /insulation (?:material|materials|board|boards|panel|panels|foam|wool|products?)|thermal insulation|loft insulation|wall insulation|roof insulation|cavity insulation|단열/i },
  { key: 'cladding', ko: '외장재', en: 'cladding', pattern: /\b(?:cladding|fa[cç]ade|vinyl siding|wood siding|house siding|wall siding|exterior siding|alumin[iu]m siding|fiber cement siding)\b|외장재|내장재/i },
  { key: 'gypsum-board', ko: '석고보드', en: 'gypsum board / drywall', pattern: /gypsum|drywall|plasterboard|석고보드/i },
  { key: 'boiler', ko: '보일러', en: 'boiler', pattern: /\bboilers?\b|보일러/i },
  { key: 'plumbing', ko: '배관', en: 'plumbing', pattern: /\bplumb\w*|pipe fittings?|\bwater pipes?\b|rainwater harvesting|배관|급수관|수도관/i },
];

const KEYWORD_BY_ID: Record<string, RecallKeywordDef> = Object.fromEntries(
  RECALL_KEYWORDS.map((item) => [item.key, item])
);

export function recallKeywordLabel(key: string): Label {
  const found = KEYWORD_BY_ID[key];
  return found ? { ko: found.ko, en: found.en } : { ko: key, en: key };
}

function recordText(record: RecallTagInput): string {
  return [
    record.title || '',
    record.summary || '',
    record.product?.name || '',
    record.product?.nameOriginal || '',
    record.product?.brand || '',
    record.product?.categorySource || '',
    record.product?.description || '',
    record.hazard?.danger || '',
    (record.hazard?.riskTypes || []).join(' '),
  ].join(' ');
}

/** Keyword ids matched in one record (order of RECALL_KEYWORDS). */
export function recallKeywordIds(record: RecallTagInput): string[] {
  const text = recordText(record);
  if (!text.trim()) return [];
  const out: string[] = [];
  for (const def of RECALL_KEYWORDS) {
    if (def.pattern.test(text)) out.push(def.key);
  }
  return out;
}

const YEAR_RANGE = /\b(19[89]\d|20[0-3]\d)\b/g;

/** Model years, vehicle notices only (a year in a toys notice is a regulation). */
export function recallModelYears(record: RecallTagInput): string[] {
  if (recallGroupOf(record) !== 'auto') return [];
  const text = `${record.title || ''} ${record.product?.name || ''} ${record.product?.description || ''}`;
  const years = new Set<string>();
  let match: RegExpExecArray | null;
  YEAR_RANGE.lastIndex = 0;
  while ((match = YEAR_RANGE.exec(text)) !== null) years.add(match[1]);
  return Array.from(years).slice(0, 8);
}

/** Numbers a reader would copy: recall number, campaign / PSD number. */
export function recallNumbers(record: RecallTagInput): Array<{ like: 'recall' | 'campaign'; value: string }> {
  const out: Array<{ like: 'recall' | 'campaign'; value: string }> = [];
  const seen = new Set<string>();
  const push = (value: string | undefined, like: 'recall' | 'campaign') => {
    const clean = (value || '').trim();
    if (!clean || seen.has(clean.toLowerCase())) return;
    seen.add(clean.toLowerCase());
    out.push({ like, value: clean });
  };
  push(record.sourceRecordId, 'recall');
  push(record.provenance?.sourceDetailId, 'campaign');
  return out;
}

export interface RecallTagChip {
  kind: 'brand' | 'model' | 'year' | 'number' | 'group' | 'category' | 'hazard' | 'keyword' | 'source' | 'platform';
  key: string;
  label: string;
  /** Text the /recall search box should hold to list every record with this tag. */
  query?: string;
}

/** Tags in the order they are shown as chips on a recall page. */
export function recallTagChips(record: RecallTagInput, lang: 'ko' | 'en' | 'ja' | 'zh' | 'es' | 'de'): RecallTagChip[] {
  const ko = lang === 'ko';
  // Group, hazard, keyword and source labels carry ja/zh/es/de where they exist
  // (all nine product groups do) and fall back to English otherwise.
  const inLang = (label: Label) => labelIn(label, lang);
  const chips: RecallTagChip[] = [];
  const seen = new Set<string>();
  const seenLabels = new Set<string>();
  const add = (chip: RecallTagChip) => {
    const id = `${chip.kind}:${chip.key.toLowerCase()}`;
    const label = chip.label.trim().toLowerCase();
    // The same word reached twice (hazard "화재" and keyword "화재") is one chip.
    if (seen.has(id) || (seenLabels.has(label) && chip.kind !== 'number')) return;
    seen.add(id);
    seenLabels.add(label);
    chips.push(chip);
  };

  const group = recallGroupOf(record);
  add({ kind: 'group', key: group, label: inLang(recallGroupLabel(group)), query: inLang(recallGroupLabel(group)) });

  if (record.product?.brand) {
    add({ kind: 'brand', key: record.product.brand, label: record.product.brand, query: record.product.brand });
  }
  if (record.product?.name) {
    add({ kind: 'model', key: `name:${record.product.name}`, label: record.product.name, query: record.product.name });
  }
  const models = (record.product?.models?.length ? record.product.models : record.product?.model ? [record.product.model] : []).filter(Boolean);
  for (const model of models.slice(0, 8)) {
    add({ kind: 'model', key: model, label: model, query: model });
  }
  for (const year of recallModelYears(record)) {
    add({ kind: 'year', key: year, label: year, query: year });
  }
  for (const number of recallNumbers(record)) {
    const label = number.like === 'campaign' ? (ko ? `캠페인번호 ${number.value}` : `Campaign ${number.value}`) : ko ? `리콜번호 ${number.value}` : `Recall no. ${number.value}`;
    add({ kind: 'number', key: `${number.like}:${number.value}`, label, query: number.value });
  }
  if (record.product?.categorySource) {
    const key = categoryKey(record.product.categorySource) || record.product.categorySource;
    add({ kind: 'category', key, label: inLang(categoryLabel(key, record.product.categorySource)), query: record.product.categorySource });
  }

  for (const risk of record.hazard?.riskTypes || []) {
    const key = hazardKey(risk);
    if (!key) continue;
    const label = hazardLabel(key, risk);
    add({ kind: 'hazard', key, label: inLang(label), query: inLang(label) });
  }
  // Cross-border marketplace tags extracted from the published trader names
  // (EU Safety Gate `onlineTraders`: Amazon, AliExpress, Shein, Temu …).
  for (const platformId of recallPlatformIds(record)) {
    const label = directBuyPlatformLabel(platformId, lang);
    add({ kind: 'platform', key: platformId, label, query: label });
  }
  for (const keywordId of recallKeywordIds(record)) {
    const label = recallKeywordLabel(keywordId);
    add({ kind: 'keyword', key: keywordId, label: inLang(label), query: inLang(label) });
  }
  if (record.source) {
    add({ kind: 'source', key: record.source, label: inLang(sourceLabel(record.source)) });
  }
  return chips;
}

/** Flat keyword list for `<meta name="keywords">` and NewsArticle.keywords (both languages). */
export function recallKeywords(record: RecallTagInput): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (value: string | undefined) => {
    const clean = (value || '').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const id = clean.toLowerCase();
    if (seen.has(id)) return;
    seen.add(id);
    out.push(clean);
  };
  const group = recallGroupOf(record);
  add(recallGroupLabel(group).ko);
  add(recallGroupLabel(group).en);
  add(record.product?.brand);
  add(record.product?.name);
  for (const model of (record.product?.models?.length ? record.product.models : record.product?.model ? [record.product.model] : []).slice(0, 6)) {
    add(model);
  }
  for (const year of recallModelYears(record)) add(year);
  for (const number of recallNumbers(record)) add(number.value);
  if (record.product?.categorySource) add(record.product.categorySource);
  for (const risk of record.hazard?.riskTypes || []) {
    add(risk);
    const key = hazardKey(risk);
    if (key) {
      add(hazardLabel(key, risk).ko);
      add(hazardLabel(key, risk).en);
    }
  }
  for (const keywordId of recallKeywordIds(record)) {
    const label = recallKeywordLabel(keywordId);
    add(label.ko);
    add(label.en);
  }
  for (const platformId of recallPlatformIds(record)) {
    add(directBuyPlatformLabel(platformId, 'ko'));
    add(directBuyPlatformLabel(platformId, 'en'));
  }
  if (record.source) {
    add(sourceLabel(record.source).ko);
    add(sourceLabel(record.source).en);
  }
  return out.slice(0, 34);
}

/** Cross-border marketplace ids published for this record (`onlineTraders`). */
export function recallPlatformIds(record: RecallTagInput): string[] {
  return directBuyPlatformIds({ onlineTraders: record.product?.onlineTraders });
}

/**
 * Everything the `/recall` search box compares against. Includes the derived
 * tags so "화재", "제동장치", "2026", "26V818000" or "자동차·모빌리티" all hit.
 */
export function recallSearchText(record: RecallTagInput): string {
  return [
    record.title || '',
    record.summary || '',
    record.product?.name || '',
    record.product?.nameOriginal || '',
    record.product?.brand || '',
    record.product?.model || '',
    ...(record.product?.models || []),
    record.product?.barcode || '',
    record.product?.categorySource || '',
    record.sourceRecordId || '',
    record.provenance?.sourceDetailId || '',
    ...recallModelYears(record),
    ...recallKeywords(record),
    ...(record.product?.onlineTraders || []),
    ...recallPlatformIds(record),
  ]
    .join(' ')
    .toLowerCase();
}
