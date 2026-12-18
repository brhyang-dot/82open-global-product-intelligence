/**
 * Identifier hygiene and record composition shared by every adapter.
 *
 * Two rules matter for a catalogue that already publishes GTIN and model numbers:
 *  1. A barcode is stored only when it passes the GS1 Mod-10 check, so an
 *     identifier typo in a press release never creates a false "your product is
 *     recalled" match.
 *  2. A model number read out of prose is flagged (`modelFromText`) and matches
 *     at lower confidence than a model published in a model field.
 */
import type { RecallMeasure, RecallRecord, RecallSourceId } from './types';

export function digitsOnly(value: string | undefined | null): string {
  return (value || '').replace(/\D/g, '');
}

/** GS1 Mod-10 check digit over an 8, 12, 13 or 14 digit identifier. */
export function isMod10Gtin(value: string | undefined | null): boolean {
  const digits = digitsOnly(value);
  if (![8, 12, 13, 14].includes(digits.length)) return false;
  const nums = digits.split('').map(Number);
  const check = nums.pop() as number;
  let sum = 0;
  nums.reverse().forEach((n, i) => {
    sum += n * (i % 2 === 0 ? 3 : 1);
  });
  return (10 - (sum % 10)) % 10 === check;
}

/** First candidate that is a real GTIN, or undefined. */
export function firstValidGtin(candidates: Array<string | undefined>): string | undefined {
  for (const candidate of candidates) {
    if (candidate && isMod10Gtin(candidate)) return digitsOnly(candidate);
  }
  return undefined;
}

/**
 * Comparable model number: upper case, no spaces, only `A-Z0-9._/-`.
 * Returns '' when nothing usable remains, so callers never match on junk.
 *
 * This is a comparison key only. Never store its output as the displayed model:
 * "29130437 29130438" is two numbers, and gluing them into "2913043729130438"
 * produced a headline, an H1 and a hub URL that nobody could search for. Use
 * `displayModel()` for anything a reader sees.
 */
export function normalizeModel(value: string | undefined | null): string {
  const clean = (value || '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9._/-]/g, '');
  return clean.length >= 2 && /\d/.test(clean) ? clean : clean.length >= 4 ? clean : '';
}

/**
 * A model field as the source published it: one line, single spaces, no control
 * characters, capped — but every separator between numbers is kept. Safety Gate
 * publishes "29130437 29130438" and "10051641_8156"; only the second is one
 * identifier.
 */
export function displayModel(value: string | undefined | null): string {
  const clean = (value || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[^\p{L}\p{N}._/,\-+()* ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;/]+|[\s,;/]+$/g, '')
    .trim();
  return clean.slice(0, 300).trim();
}

/**
 * The individual identifiers inside a model field. A token counts as a model
 * number only when it carries a digit, so a source that put a description in the
 * model field ("Casco protettivo integrale o modulare con mentoniera") yields no
 * model instead of a hub page nobody searches for.
 */
export function modelTokens(value: string | undefined | null): string[] {
  const raw = displayModel(value);
  if (!raw) return [];
  const parts = raw
    .split(/[,;]|\s+/)
    .map((part) => part.replace(/^[._-]+|[._-]+$/g, '').trim())
    .filter(Boolean);
  const tokens = parts.filter(
    (part) =>
      part.length >= 2 &&
      part.length <= 40 &&
      /\d/.test(part) &&
      !MODEL_STOPWORDS.has(part.toUpperCase()) &&
      !/^\d{4}-\d{2}-\d{2}$/.test(part)
  );
  return Array.from(new Set(tokens)).slice(0, 12);
}

/** Display value for a model field, or undefined when it holds no identifier. */
export function modelFieldValue(value: string | undefined | null): string | undefined {
  return modelTokens(value).length ? displayModel(value) || undefined : undefined;
}

const MODEL_STOPWORDS = new Set([
  'NUMBER',
  'NUMBERS',
  'NO',
  'IS',
  'ARE',
  'THE',
  'AND',
  'WITH',
  'ON',
  'OF',
  'THIS',
  'THESE',
  'ONLY',
  'SERIAL',
  'PRINTED',
  'IDENTIFIED',
  'INCLUDED',
]);

/**
 * Model number out of prose: "the model number A3305", "Model No.: XR-8801".
 * CPSC leaves `Products[].Model` empty on every record, so this is the only
 * model axis it offers.
 */
export function extractModelFromText(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const re =
    /model\s*(?:number|numbers|no\.?|#)?\s*[:#]?\s*["'“”]?([A-Za-z0-9][A-Za-z0-9\-_./]{2,24})/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const token = match[1].replace(/[.,;:]+$/, '');
    if (!/\d/.test(token)) continue;
    if (MODEL_STOPWORDS.has(token.toUpperCase())) continue;
    if (/^\d{4}-\d{2}-\d{2}$/.test(token)) continue;
    return token;
  }
  return undefined;
}

/** Standards and regulations a source explicitly cites. */
export function extractLegalBasis(text: string | undefined): string[] {
  if (!text) return [];
  const found = new Set<string>();
  const patterns: RegExp[] = [
    /\bEN\s?\d{2,5}(?:[-\s]?\d{1,4})?(?::\d{4})?\b/g,
    /\bIEC\s?\d{2,5}(?:[-\s]?\d{1,4})?(?::\d{4})?\b/g,
    /\bISO\s?\d{3,5}(?::\d{4})?\b/g,
    /\bASTM\s?[A-Z]\d{1,4}\b/g,
    /\bKS\s?[A-Z]\s?\d{3,5}\b/g,
    /\bFMVSS\s?(?:No\.?\s*)?\d{2,3}\b/g,
  ];
  for (const pattern of patterns) {
    for (const hit of text.match(pattern) || []) found.add(hit.replace(/\s+/g, ' ').trim());
  }
  const named: Array<[RegExp, string]> = [
    [/General Product Safety Regulation|\bGPSR\b/, 'GPSR (EU) 2023/988'],
    [/General Product Safety Directive|\bGPSD\b/, 'GPSD 2001/95/EC'],
    [/\bREACH\b/, 'REACH'],
    [/\bRoHS\b/, 'RoHS'],
    [/Toy Safety Directive/, 'Toy Safety Directive 2009/48/EC'],
    [/Low Voltage Directive/, 'Low Voltage Directive 2014/35/EU'],
    [/\bEMC Directive\b/, 'EMC Directive 2014/30/EU'],
    [/Machinery Regulation|Machinery Directive/, 'Machinery Directive 2006/42/EC'],
    [/\bCPSC\b|Consumer Product Safety Act/, 'US Consumer Product Safety Act'],
    [/Federal Hazardous Substances Act/, 'Federal Hazardous Substances Act'],
    [/Toys \(Safety\) Regulations 2011/, 'UK Toys (Safety) Regulations 2011'],
    [/General Product Safety Regulations 2005/, 'UK General Product Safety Regulations 2005'],
    [/Electrical Equipment \(Safety\) Regulations 2016/, 'UK Electrical Equipment (Safety) Regulations 2016'],
    [/Supply of Machinery \(Safety\) Regulations 2008/, 'UK Supply of Machinery (Safety) Regulations 2008'],
    [/Personal Protective Equipment \(Enforcement\) Regulations 2018/, 'UK PPE (Enforcement) Regulations 2018'],
    [/Cosmetic Products Enforcement Regulations 2013/, 'UK Cosmetic Products Enforcement Regulations 2013'],
    [/자동차관리법/, '자동차관리법 (Korea Motor Vehicle Management Act)'],
    [/식품위생법/, '식품위생법 (Korea Food Sanitation Act)'],
    [/화장품법/, '화장품법 (Korea Cosmetics Act)'],
    [/약사법/, '약사법 (Korea Pharmaceutical Affairs Act)'],
    [/어린이제품 안전 특별법/, '어린이제품 안전 특별법'],
  ];
  for (const [pattern, label] of named) {
    if (pattern.test(text)) found.add(label);
  }
  return Array.from(found).slice(0, 8);
}

/**
 * Safety Gate packs every measure into one string:
 * "Type of economic operator taking notified measure(s): ManufacturerCategory of
 * measure(s): Withdrawal of the product from the marketDate of entry into force: 07/08/2026…"
 */
export function parseSafetyGateMeasures(raw: string | undefined): RecallMeasure[] {
  if (!raw) return [];
  const blocks = raw.split(/Type of economic operator taking notified measure\(s\):/i).slice(1);
  const out: RecallMeasure[] = [];
  for (const block of blocks) {
    const operator = block.split(/Category of measure\(s\):/i)[0].trim();
    const afterCategory = block.split(/Category of measure\(s\):/i)[1] || '';
    const measure = afterCategory.split(/Date of entry into force:/i)[0].trim();
    const dateRaw = afterCategory.split(/Date of entry into force:/i)[1]?.split(/Type of economic operator/i)[0];
    const dateMatch = dateRaw?.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    out.push({
      operator: operator || undefined,
      measure: measure || 'measure notified',
      effectiveDate: dateMatch ? `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}` : undefined,
    });
  }
  if (out.length === 0) out.push({ measure: raw.trim() });
  return out.slice(0, 6);
}

const SOURCE_PREFIX: Record<RecallSourceId, string> = {
  eu_safety_gate: 'sg',
  us_cpsc: 'cpsc',
  us_nhtsa: 'nhtsa',
  ca_recalls: 'ca',
  uk_opss: 'uk',
  kr_safetykorea: 'sk',
  kr_car: 'car',
  openfda: 'fda',
};

/** Stable document id: `{prefix}-{sourceRecordId slug}` (e.g. `sg-SR-03022-26`). */
export function recallIdFor(source: RecallSourceId, sourceRecordId: string): string {
  const slug = (sourceRecordId || '')
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${SOURCE_PREFIX[source]}-${slug || 'unknown'}`.slice(0, 120);
}

/** URL-safe key for brand/model hub pages. */
export function hubKey(value: string | undefined): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function firstSentence(text: string, max = 260): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const cut = clean.slice(0, max);
  const end = cut.search(/[.!?](\s|$)/);
  return end > 40 ? cut.slice(0, end + 1) : cut;
}

/** Compose the headline and one-paragraph summary a recall page needs. */
export function composeTitleAndSummary(input: {
  productName: string;
  brand?: string;
  model?: string;
  danger?: string;
  sourceTitle?: string;
  riskTypes?: string[];
}): { title: string; summary: string } {
  const productLabel = (input.productName || '').trim();
  const title =
    (input.sourceTitle || '').trim() ||
    [productLabel, input.brand ? `(${input.brand})` : '', input.model ? `model ${input.model}` : '']
      .filter(Boolean)
      .join(' ')
      .trim();

  const parts: string[] = [];
  if (input.productName) parts.push(input.productName);
  if (input.brand) parts.push(`by ${input.brand}`);
  if (input.model) parts.push(`model ${input.model}`);
  const identity = parts.join(' ');
  const risk = input.riskTypes?.length ? `Risk: ${input.riskTypes.join(', ')}.` : '';
  const detail = firstSentence(input.danger || '');
  const summary = [identity ? `${identity}.` : '', risk, detail].filter(Boolean).join(' ').slice(0, 420);
  return { title: title || productLabel, summary: summary || title };
}

/**
 * Short risk keywords out of a prose hazard description. Used where the source
 * publishes a sentence instead of a risk taxonomy (CPSC).
 */
export function riskTypesFromText(text: string | undefined): string[] {
  if (!text) return [];
  const lower = text.toLowerCase();
  const lexicon: Array<[string, string[]]> = [
    ['Fire', ['fire', 'catch fire', 'flame', 'flammab', '화재', '발화', '인화']],
    ['Burn', ['burn', 'burning', 'scald', '화상']],
    ['Overheating', ['overheat', 'overheating', '과열']],
    ['Battery hazard', ['battery', 'lithium', '배터리', '리튬']],
    ['Electric shock', ['electric shock', 'electrocution', 'live part', '감전', '누전']],
    ['Choking', ['chok', 'small parts', 'swallow', '삼킴']],
    ['Suffocation', ['suffocat', 'asphyxiat', '질식']],
    ['Strangulation', ['strangul', 'strangle', '목졸림', '목맴']],
    ['Entrapment', ['entrap', 'trapped', '끼임']],
    ['Laceration', ['laceration', 'cut hazard', 'sharp edge', '열상', '절상', '베임']],
    ['Injury', ['injur', 'crash', '부상', '상해', '충돌']],
    ['Fall', ['fall from', 'tip over', 'collapse', 'fall hazard', '낙상', '전복', '추락']],
    ['Chemical hazard', ['chemical', 'phthalate', 'lead poisoning', 'lead content', 'lead exposure', 'lead paint', 'lead dust', 'cadmium', 'toxic', 'asbestos', '화학', '중금속', '카드뮴']],
    ['Burns from hot surface', ['hot surface']],
    ['Drowning', ['drown', '익사']],
    ['Allergen', ['undeclared', 'allergen', '알레르기', '미표기']],
    ['Foreign object', ['foreign object', 'foreign material', 'metal fragment', '이물']],
    ['Microbiological', ['listeria', 'salmonella', 'e. coli', 'botulism', 'clostridium', '리스테리아', '살모넬라']],
    ['Explosion', ['explod', '폭발']],
  ];  const out: string[] = [];
  for (const [label, needles] of lexicon) {
    if (needles.some((needle) => lower.includes(needle))) out.push(label);
  }
  return out.slice(0, 5);
}

/** Normalize a raw record before it is hashed or written. */
export function finalizeRecord(record: RecallRecord): RecallRecord {
  const models = Array.from(
    new Set(
      modelTokens([record.product.model, ...(record.product.models || [])].join(' '))
    )
  ).slice(0, 12);
  // The displayed model is the source's own field when it holds an identifier;
  // otherwise it is the identifiers we could take out of it.
  const display = record.product.model ? displayModel(record.product.model) : '';
  const model = display && modelTokens(display).length ? display : models.join(', ') || undefined;
  return {
    ...record,
    product: {
      ...record.product,
      model,
      models: models.length ? models : undefined,
    },
    hazard: {
      ...record.hazard,
      riskTypes: Array.from(new Set(record.hazard.riskTypes.filter(Boolean))).slice(0, 8),
      danger: record.hazard.danger || '',
    },
    measures: record.measures.slice(0, 6),
    legalBasis: Array.from(new Set(record.legalBasis)).slice(0, 8),
  };
}
