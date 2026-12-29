/**
 * Cross-border shopping hazards — derived signals for the `/direct-buy` hub.
 *
 * Two very different sources feed this one table:
 *
 *   - EU Safety Gate alerts already stored in `recalls`; only the ones whose
 *     `product.onlineTraders` names a cross-border marketplace (Amazon,
 *     AliExpress, eBay, Shein, Temu, Wish …) are cross-border shopping rows.
 *   - Korea's 소비자24 “해외직구 실태조사 및 점검 결과” board (서울시·기후부·관세청·
 *     국립전파연구원·산업부 국표원) stored in `direct_buy`: one row per inspected
 *     product, with the 유통 플랫폼, 품목, 안전성조사 결과 text.
 *
 * Everything here is derived at render time from what the authority published —
 * nothing is stored, so an improvement to a pattern updates every page at once.
 * When the source gives no number (no “배” multiplier, no measured value), the
 * table says so (`원문 확인`) instead of inventing a figure.
 */

export type DirectBuyCategoryId =
  | 'jewelry'
  | 'kids'
  | 'household'
  | 'cosmetics'
  | 'clothing'
  | 'electronics'
  | 'sports'
  | 'other';

export interface DirectBuyTextInput {
  source?: string;
  title?: string;
  summary?: string;
  productName?: string;
  categorySource?: string;
  description?: string;
  onlineTraders?: string[];
  danger?: string;
  riskTypes?: string[];
  /** 소비자24 기관명 (서울시, 기후에너지환경부 …). */
  agency?: string;
}

/* -------------------------------------------------------------------------- */
/* Platforms                                                                   */
/* -------------------------------------------------------------------------- */

export interface DirectBuyPlatformDef {
  id: string;
  ko: string;
  en: string;
  /** Matched against the published trader / platform field only. */
  pattern: RegExp;
  /** A cross-border marketplace a Korean shopper searches by name. */
  crossBorder: boolean;
}

/**
 * Normalisation dictionary for the `product.onlineTraders` values (EU Safety
 * Gate: `Amazon(B0DFM5N8QQ)`, `Other(Shein)`, `AliExpress(1005…)` …) and for
 * the 소비자24 `유통 플랫폼` column (알리익스프레스 / 테무 / 쉬인 / 쿠팡 …).
 */
export const DIRECT_BUY_PLATFORMS: DirectBuyPlatformDef[] = [
  { id: 'aliexpress', ko: '알리익스프레스', en: 'AliExpress', pattern: /aliexpress|ali\s*express|알리\s*익스프레스/i, crossBorder: true },
  { id: 'temu', ko: '테무', en: 'Temu', pattern: /\btemu\b|테무/i, crossBorder: true },
  { id: 'shein', ko: '쉬인', en: 'Shein', pattern: /\bshein\b|쉬인/i, crossBorder: true },
  { id: 'amazon', ko: '아마존', en: 'Amazon', pattern: /\bamazon\b|아마존/i, crossBorder: true },
  { id: 'ebay', ko: '이베이', en: 'eBay', pattern: /\bebay\b|이베이/i, crossBorder: true },
  { id: 'wish', ko: '위시', en: 'Wish', pattern: /\bwish\b|위시/i, crossBorder: true },
  { id: 'allegro', ko: '알레그로', en: 'Allegro', pattern: /\ballegro\b/i, crossBorder: true },
  { id: 'cdiscount', ko: '씨디스카운트', en: 'Cdiscount', pattern: /cdiscount/i, crossBorder: true },
  { id: 'manomano', ko: '마노마노', en: 'ManoMano', pattern: /manomano/i, crossBorder: true },
  { id: 'rakuten', ko: '라쿠텐', en: 'Rakuten', pattern: /rakuten/i, crossBorder: true },
  { id: 'tiktok', ko: '틱톡숍', en: 'TikTok Shop', pattern: /tiktok/i, crossBorder: true },
  { id: 'lightinthebox', ko: '라이트인더박스', en: 'LightInTheBox', pattern: /lightinthebox/i, crossBorder: true },
  { id: 'fyndiq', ko: '핀디크', en: 'Fyndiq', pattern: /fyndiq/i, crossBorder: true },
  { id: 'boozt', ko: '부스트', en: 'Boozt', pattern: /boozt/i, crossBorder: true },
  { id: 'next', ko: '넥스트', en: 'Next', pattern: /\bnext\b/i, crossBorder: true },
  { id: 'bol', ko: '볼닷컴', en: 'Bol.com', pattern: /\bbol\.com\b|\bbol\b/i, crossBorder: true },
  { id: 'kaufland', ko: '카우플란트', en: 'Kaufland', pattern: /kaufland/i, crossBorder: true },
  { id: 'fnac', ko: '프낙', en: 'Fnac', pattern: /\bfnac\b/i, crossBorder: true },
  { id: 'coupang', ko: '쿠팡', en: 'Coupang', pattern: /coupang|쿠팡/i, crossBorder: false },
  { id: 'gmarket', ko: 'G마켓', en: 'Gmarket', pattern: /gmarket|g\s*마켓|지마켓/i, crossBorder: false },
  { id: 'naver', ko: '네이버쇼핑', en: 'Naver Shopping', pattern: /네이버\s*쇼핑|naver\s*shopping/i, crossBorder: false },
];

const PLATFORM_BY_ID: Record<string, DirectBuyPlatformDef> = Object.fromEntries(
  DIRECT_BUY_PLATFORMS.map((item) => [item.id, item])
);

/** Platform ids whose hub page is part of the initial indexed set. */
export const DIRECT_BUY_HUB_PLATFORMS = ['aliexpress', 'temu', 'shein'];

export function directBuyPlatformLabel(id: string, lang: string): string {
  const def = PLATFORM_BY_ID[id];
  if (!def) return id;
  return lang === 'ko' ? def.ko : def.en;
}

/** Normalised platform ids found in the published trader / platform values. */
export function directBuyPlatformIds(input: { onlineTraders?: string[] }): string[] {
  const text = (input.onlineTraders || []).join(' | ');
  if (!text.trim()) return [];
  const out: string[] = [];
  for (const def of DIRECT_BUY_PLATFORMS) {
    if (def.pattern.test(text) && !out.includes(def.id)) out.push(def.id);
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Substances                                                                  */
/* -------------------------------------------------------------------------- */

export interface DirectBuySubstanceDef {
  id: string;
  ko: string;
  en: string;
  /** The word as it appears in Korean inspection results, for measured-value pairs. */
  koMatch?: string;
  pattern: RegExp;
  /** Is this one of the five hub substances (cadmium, lead, phthalate, formaldehyde, nickel)? */
  hub?: boolean;
}

/**
 * Chemical substances a shopper searches for by name. The Korean words come
 * from the 소비자24 result text (카드뮴, 납, 프탈레이트계 가소제, 폼알데하이드,
 * 함유금지물질(MIT, CMIT) …), the English ones from EU Safety Gate.
 */
export const DIRECT_BUY_SUBSTANCES: DirectBuySubstanceDef[] = [
  { id: 'cadmium', ko: '카드뮴(Cd)', en: 'Cadmium', koMatch: '카드뮴', pattern: /cadmium|카드뮴/i, hub: true },
  { id: 'lead', ko: '납(Pb)', en: 'Lead', koMatch: '납', pattern: /\blead\b(?!\s+(?:to|from|into|in|by|which|the|a|an|and|or)\b)|납\s*(?:\(|[\d.,]|검출|함유|기준|성분)/i, hub: true },
  { id: 'phthalate', ko: '프탈레이트계 가소제', en: 'Phthalates (DEHP, DBP…)', koMatch: '프탈레이트계 가소제', pattern: /phthalate|\bDEHP\b|\bDBP\b|\bBBP\b|\bDINP\b|\bDIDP\b|\bDNOP\b|\bDIBP\b|프탈레이트/i, hub: true },
  { id: 'formaldehyde', ko: '폼알데하이드', en: 'Formaldehyde', koMatch: '폼알데하이드', pattern: /formaldehyde|폼알데하이드|포름알데하이드|폴알데하이드/i, hub: true },
  { id: 'nickel', ko: '니켈(Ni)', en: 'Nickel', koMatch: '니켈', pattern: /nickel|니켈/i, hub: true },
  { id: 'pfas', ko: 'PFAS(과불화화합물)', en: 'PFAS', koMatch: 'PFAS', pattern: /\bPFAS\b|\bPFOA\b|\bPFOS\b|\bPFCA\b|perfluor/i },
  { id: 'chromium', ko: '크로뮴(6가 크롬)', en: 'Chromium (VI)', koMatch: '크로뮴', pattern: /chromium|hexavalent\s+chrom|크로뮴|6가\s*크롬|크롬\s*6가/i },
  { id: 'mercury', ko: '수은(Hg)', en: 'Mercury', koMatch: '수은', pattern: /\bmercury\b|수은/i },
  { id: 'arsenic', ko: '비소(As)', en: 'Arsenic', koMatch: '비소', pattern: /\barsenic\b|비소/i },
  { id: 'boron', ko: '붕소·붕산', en: 'Boron / boric acid', koMatch: '붕산', pattern: /\bboron\b|boric\s+acid|붕소|붕산/i },
  { id: 'aluminium', ko: '알루미늄', en: 'Aluminium', koMatch: '알루미늄', pattern: /alumin[iu]m|알루미늄/i },
  { id: 'barium', ko: '바륨', en: 'Barium', koMatch: '바륨', pattern: /\bbarium\b|바륨/i },
  { id: 'antimony', ko: '안티모니', en: 'Antimony', koMatch: '안티모니', pattern: /\bantimony\b|안티모니/i },
  { id: 'cobalt', ko: '코발트', en: 'Cobalt', koMatch: '코발트', pattern: /\bcobalt\b|코발트/i },
  { id: 'methanol', ko: '메탄올', en: 'Methanol', koMatch: '메탄올', pattern: /\bmethanol\b|메탄올/i },
  { id: 'benzene', ko: '벤젠', en: 'Benzene', koMatch: '벤젠', pattern: /\bbenzen[ei]|벤젠/i },
  { id: 'toluene', ko: '톨루엔', en: 'Toluene', koMatch: '톨루엔', pattern: /\btoluene\b|톨루엔/i },
  { id: 'nitrosamine', ko: '니트로사민', en: 'Nitrosamines', koMatch: '니트로사민', pattern: /nitrosamine|니트로사민/i },
  { id: 'arylamine', ko: '아릴아민(아조 염료)', en: 'Aryl amines / azo dyes', koMatch: '아릴아민', pattern: /aryl\s*amine|arylamine|azo\s*dye|아릴아민|아조\s*염료/i },
  { id: 'hydroquinone', ko: '하이드로퀴논', en: 'Hydroquinone', koMatch: '하이드로퀴논', pattern: /hydroquinone|하이드로퀴논/i },
  { id: 'naphthalene', ko: '나프탈렌', en: 'Naphthalene', koMatch: '나프탈렌', pattern: /naphthalene|나프탈렌/i },
  { id: 'bisphenol', ko: '비스페놀A(BPA)', en: 'Bisphenol A (BPA)', koMatch: '비스페놀', pattern: /bisphenol|\bBPA\b|비스페놀/i },
  { id: 'fragrance-allergen', ko: '알레르기 유발 향료', en: 'Allergenic fragrance', koMatch: '알레르기 유발 향료', pattern: /allergenic\s+fragrance|fragrance\s+allergen|알레르기\s*유발\s*향료|알레르기\s*유발\s*물질/i },
  { id: 'mit-cmit', ko: 'MIT·CMIT(방부제)', en: 'MIT / CMIT (preservative)', koMatch: 'MIT', pattern: /(?:^|[^A-Za-z])(?:MIT|CMIT)(?:[^A-Za-z]|$)|methylisothiazolinone|methylchloroisothiazolinone|메틸이소티아졸리논/i },
  { id: 'benzalkonium', ko: '염화벤잘코늄류', en: 'Benzalkonium chloride', koMatch: '염화벤잘코늄', pattern: /benzalkonium|염화\s*벤잘코늄/i },
  { id: 'tetrachloroethylene', ko: '테트라클로로에틸렌', en: 'Tetrachloroethylene', koMatch: '테트라클로로에틸렌', pattern: /tetrachloroethylene|테트라클로로에틸렌/i },
  { id: 'diethylene-glycol', ko: '디에틸렌글리콜', en: 'Diethylene glycol', koMatch: '디에틸렌글리콜', pattern: /diethylene\s*glycol|디에틸렌글리콜/i },
  { id: 'mma', ko: '메틸메타크릴레이트', en: 'Methyl methacrylate', koMatch: '메틸메타크릴레이트', pattern: /methyl\s*methacrylate|메틸메타크릴레이트/i },
  { id: 'naddc', ko: 'NaDDC(이염화이소시아눌산나트륨)', en: 'Sodium dimethyldithiocarbamate (NaDDC)', koMatch: 'NaDDC', pattern: /NaDDC|이염화\s*이소시아눌산/i },
  { id: 'asbestos', ko: '석면', en: 'Asbestos', koMatch: '석면', pattern: /\basbestos\b|석면/i },
  { id: 'ph', ko: 'pH(산도)', en: 'pH', pattern: /(?:^|[^A-Za-z])pH\s*(?:기준|측정|[:：\d.,])|산도|알칼리도/i },
];

const SUBSTANCE_BY_ID: Record<string, DirectBuySubstanceDef> = Object.fromEntries(
  DIRECT_BUY_SUBSTANCES.map((item) => [item.id, item])
);

/** The five substance hubs indexed at launch (see DIRECT_BUY_HUB_PLATFORMS). */
export const DIRECT_BUY_HUB_SUBSTANCES = ['cadmium', 'lead', 'phthalate', 'formaldehyde', 'nickel'];

export function directBuySubstanceLabel(id: string, lang: string): string {
  const def = SUBSTANCE_BY_ID[id];
  if (!def) return id;
  return lang === 'ko' ? def.ko : def.en;
}

function substanceText(input: DirectBuyTextInput): string {
  return [
    input.title || '',
    input.summary || '',
    input.productName || '',
    input.categorySource || '',
    input.description || '',
    input.danger || '',
    (input.riskTypes || []).join(' '),
  ].join(' ');
}

/** Substance ids matched in one record's published text. */
export function directBuySubstanceIds(input: DirectBuyTextInput): string[] {
  const text = substanceText(input);
  if (!text.trim()) return [];
  const out: string[] = [];
  for (const def of DIRECT_BUY_SUBSTANCES) {
    if (def.pattern.test(text) && !out.includes(def.id)) out.push(def.id);
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Categories (품목)                                                           */
/* -------------------------------------------------------------------------- */

export interface DirectBuyCategoryDef {
  id: DirectBuyCategoryId;
  ko: string;
  en: string;
  pattern: RegExp;
}

/**
 * The three everyday words a shopper filters by — 장신구 / 어린이제품 / 생활용품 —
 * plus the neighbouring shelves an inspection result lands on.
 */
export const DIRECT_BUY_CATEGORIES: DirectBuyCategoryDef[] = [
  {
    id: 'jewelry',
    ko: '장신구',
    en: 'Jewellery',
    pattern: /jewell?ery|jewelry|반지|목걸이|귀걸이|팔찌|발찌|헤어\s*핀|머리\s*핀|장신구|주얼리|쥬얼리|\brings?\b|\bearrings?\b|\bnecklace|\bbracelet|\banklet|\bhairpin|\bhair\s*clip|\bbrooch|\bcufflinks?\b|\bpiercing/i,
  },
  {
    id: 'kids',
    ko: '어린이제품',
    en: 'Children & toys',
    pattern: /toy\b|toys\b|완구|장난감|어린이|유아|아동|유모차|기저귀|젖병|분유|학용품|문구|색연필|크레용|childcare|children|baby\b|toddler|\bkids?\b|\bstroller|\bpacifier|\bteether|\bplush|\bteddy\b|\bdoll\b|\bclimbing equipment/i,
  },
  {
    id: 'cosmetics',
    ko: '화장품·미용',
    en: 'Cosmetics',
    pattern: /cosmetic|화장품|화장|미용|makeup|lipstick|마스카라|네일|\bnail\b|\bperfume\b|향수/i,
  },
  {
    id: 'clothing',
    ko: '의류·신발·가방',
    en: 'Clothing & footwear',
    pattern: /clothing|textile|footwear|fashion|apparel|의류|신발|가방|모자|양말|아동복|아동화|\bshoes?\b|\bhat\b|\bhandbag\b|\bbackpack\b|\bsocks?\b/i,
  },
  {
    id: 'household',
    ko: '생활용품',
    en: 'Household goods',
    pattern: /household|home\s*supplies|chemical\s*product|방향제|탈취제|세정제|접착제|접합제|코팅제|광택|제거제|도색제|염색제|주방|욕실|청소|세제|페인트|접착|방수|살충|제습|주방용품|생활용품|air\s*freshener|\bincense|cleaner|adhesive|\bpaint\b|\bcoating|\bdetergent|\bdeodor|\bglue\b|\bpolish\b|\bremover\b/i,
  },
  {
    id: 'electronics',
    ko: '가전·전자',
    en: 'Electrical & electronics',
    pattern: /electrical|electronic|appliance|전기|전자|충전기|이어폰|헤드폰|어댑터|배터리|조명|전선|멀티탭|\bcharger\b|\bbattery\b|\blamp\b|\bcable\b|\bheadphone/i,
  },
  {
    id: 'sports',
    ko: '스포츠·레저',
    en: 'Sports & leisure',
    pattern: /sports?\b|hobby|leisure|스포츠|운동|자전거|헬멧|낚시|캠핑|수영|등산|bicycle|helmet|swimming/i,
  },
];

const CATEGORY_BY_ID: Record<string, DirectBuyCategoryDef> = Object.fromEntries(
  DIRECT_BUY_CATEGORIES.map((item) => [item.id, item])
);
CATEGORY_BY_ID.other = { id: 'other', ko: '기타', en: 'Other', pattern: /$^/ };

/** Categories whose hub page is part of the initial indexed set. */
export const DIRECT_BUY_HUB_CATEGORIES: DirectBuyCategoryId[] = ['jewelry'];

export function directBuyCategoryLabel(id: string, lang: string): string {
  const def = CATEGORY_BY_ID[id] || CATEGORY_BY_ID.other;
  return lang === 'ko' ? def.ko : def.en;
}

/** The shelf a record belongs to: the published category first, then its name. */
export function directBuyCategoryOf(input: DirectBuyTextInput): DirectBuyCategoryId {
  const category = input.categorySource || '';
  if (category.trim()) {
    for (const def of DIRECT_BUY_CATEGORIES) {
      if (def.pattern.test(category)) return def.id;
    }
  }
  const text = [input.productName || '', input.title || '', (input.description || '').slice(0, 400)].join(' ');
  for (const def of DIRECT_BUY_CATEGORIES) {
    if (def.pattern.test(text)) return def.id;
  }
  return 'other';
}

/* -------------------------------------------------------------------------- */
/* Measure — 기준치 대비 배수 / 원문 수치                                      */
/* -------------------------------------------------------------------------- */

export interface DirectBuyMeasure {
  kind: 'multiplier' | 'measured' | 'limit' | 'none';
  ko: string;
  en: string;
}

const EMPTY_MEASURE: DirectBuyMeasure = { kind: 'none', ko: '원문 확인', en: 'See source' };

function fmtNumber(raw: string): string {
  return raw.replace(',', '.');
}

/**
 * Read the figures straight out of the published result text:
 *   - 소비자24: “164.2배 수준(DEHP, DBP)”, “3.8배 초과”, “카드뮴 88.325%”
 *   - EU Safety Gate: “measured value: up to 81.3% by weight”
 * When a text carries both a multiplier and measured values, the multiplier is
 * what the column is for. When there is no number at all, it says `원문 확인`.
 */
export function directBuyMeasure(input: DirectBuyTextInput): DirectBuyMeasure {
  const text = `${input.danger || ''} ${input.summary || ''}`.replace(/\u00a0|\u3000/g, ' ');
  if (!text.trim()) return EMPTY_MEASURE;

  // 1. 배수 (기준치 대비 초과 배수)
  const multipliers: Array<{ value: number; raw: string; word: string }> = [];
  const multRe = /(\d+(?:[.,]\d+)?)\s*배\s*(초과|수준|이상|미만)?/g;
  let m: RegExpExecArray | null;
  while ((m = multRe.exec(text)) !== null) {
    const value = Number(fmtNumber(m[1]));
    if (Number.isFinite(value)) multipliers.push({ value, raw: fmtNumber(m[1]), word: m[2] || '' });
  }
  if (multipliers.length) {
    multipliers.sort((a, b) => b.value - a.value);
    const top = multipliers[0];
    const word = top.word;
    const prefix = multipliers.length > 1 ? '최대 ' : '';
    const ko = `${prefix}${top.raw}배${word ? ` ${word}` : ''}`;
    const en = multipliers.length > 1 ? `up to ${top.raw}× the limit` : `${top.raw}× the limit${word === '초과' ? ' exceeded' : ''}`;
    return { kind: 'multiplier', ko, en };
  }

  // 2. 원문 측정값 (EU: “measured value …, up to 81.3% by weight”, “measured values: …, respectively”)
  const measured: string[] = [];
  const measuredRe =
    /measured values?\s*(?:[:：]|of|are|is)?\s*((?:up to\s+|>\s*)?\d+(?:[.,]\d+)?\s*(?:%|mg\/kg|μg\/cm²\/week|µg\/cm²\/week)[\s\S]*?)(?=\.\s|\.$|\)|;|$)/gi;
  while ((m = measuredRe.exec(text)) !== null) {
    const value = m[1].replace(/\s+/g, ' ').trim();
    if (value && !measured.includes(value)) measured.push(value);
  }
  if (measured.length) {
    const joined = measured.slice(0, 3).join(' · ');
    return { kind: 'measured', ko: `원문 수치: ${joined}`, en: `Source value: ${joined}` };
  }

  // 3. 원문 측정값 — Korean inspection results (“카드뮴 88.325%”, “납 0.020%”)
  const pairs: Array<{ id: string; ko: string; en: string; value: string }> = [];
  for (const def of DIRECT_BUY_SUBSTANCES) {
    const word = def.koMatch;
    if (!word) continue;
    const re = new RegExp(`(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\s*[:：]?\\s*([\\d.,]+)\\s*%`, 'g');
    let hit: RegExpExecArray | null;
    while ((hit = re.exec(text)) !== null) {
      const value = `${fmtNumber(hit[2])}%`;
      if (!pairs.some((p) => p.id === def.id && p.value === value)) {
        pairs.push({ id: def.id, ko: word, en: def.en.replace(/\s*\(.*$/, ''), value });
      }
    }
  }
  if (pairs.length) {
    const ko = pairs.slice(0, 4).map((p) => `${p.ko} ${p.value}`).join(' · ');
    const en = pairs.slice(0, 4).map((p) => `${p.en} ${p.value}`).join(' · ');
    return { kind: 'measured', ko: `원문: ${ko}`, en: `Source: ${en}` };
  }

  // 3b. 질량 농도·방출량만 적힌 경우 (“0.8mg/kg 검출”, “3.00 μg/cm²/week”)
  const conc: string[] = [];
  const concRe = /([\d.,]+)\s*(mg\/kg|μg\/cm²\/week|µg\/cm²\/week)/gi;
  while ((m = concRe.exec(text)) !== null) {
    const value = `${fmtNumber(m[1])} ${m[2]}`;
    if (!conc.includes(value)) conc.push(value);
  }
  if (conc.length) {
    const joined = conc.slice(0, 4).join(' · ');
    return { kind: 'measured', ko: `원문: ${joined}`, en: `Source: ${joined}` };
  }

  // 4. 기준 초과·함유금지라고만 적힌 경우 (숫자 미공개)
  if (/함유\s*금지|prohibited substance|not allowed/i.test(text)) {
    return {
      kind: 'limit',
      ko: '함유금지물질 검출(수치 미공개)',
      en: 'Prohibited substance detected (value not published)',
    };
  }
  if (/기준\s*(?:초과|미달)|exceeds?\s+(?:the\s+)?(?:limit|threshold)|does not comply|함량\s*제한\s*물질.*초과/i.test(text)) {
    return {
      kind: 'limit',
      ko: '기준 초과(수치 미공개)',
      en: 'Above limit (value not published)',
    };
  }

  return EMPTY_MEASURE;
}

/** “measured value” figures in a record, for the tag utilities (no prose). */
export function extractMeasuredValues(text: string | undefined): string[] {
  if (!text) return [];
  const out: string[] = [];
  const re =
    /measured values?\s*(?:[:：]|of|are|is)?\s*((?:up to\s+|>\s*)?\d+(?:[.,]\d+)?\s*(?:%|mg\/kg|μg\/cm²\/week|µg\/cm²\/week)[\s\S]*?)(?=\.\s|\.$|\)|;|$)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const value = m[1].replace(/\s+/g, ' ').trim();
    if (value && !out.includes(value)) out.push(value);
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Agency                                                                      */
/* -------------------------------------------------------------------------- */

export type DirectBuyAgencyKey =
  | 'eu_safety_gate'
  | 'seoul'
  | 'climate'
  | 'customs'
  | 'rra'
  | 'motie'
  | 'other';

/** Map a published 기관명 to a stable key so English labels can be shown. */
export function directBuyAgencyKey(source: string | undefined, agency: string | undefined): DirectBuyAgencyKey {
  if (source === 'eu_safety_gate') return 'eu_safety_gate';
  const text = agency || '';
  if (/서울/.test(text)) return 'seoul';
  if (/기후|환경부/.test(text)) return 'climate';
  if (/관세청/.test(text)) return 'customs';
  if (/전파연구원/.test(text)) return 'rra';
  if (/산업부|국표원|산업통상/.test(text)) return 'motie';
  return 'other';
}

const AGENCY_LABEL: Record<DirectBuyAgencyKey, { ko: string; en: string }> = {
  eu_safety_gate: { ko: 'EU Safety Gate', en: 'EU Safety Gate' },
  seoul: { ko: '서울시', en: 'Seoul Metropolitan Government' },
  climate: { ko: '기후에너지환경부', en: 'Ministry of Climate, Energy and Environment' },
  customs: { ko: '관세청', en: 'Korea Customs Service' },
  rra: { ko: '국립전파연구원', en: 'National Radio Research Agency' },
  motie: { ko: '산업통상자원부 국가기술표준원', en: 'KATS, Ministry of Trade, Industry and Energy' },
  other: { ko: '', en: '' },
};

/**
 * 발표 기관 as shown in the table. Korean keeps the exact 기관명 the board
 * published (기후부, 기후에너지환경부 …); English uses the mapped name when known.
 */
export function directBuyAgencyLabel(key: string, published: string | undefined, lang: string): string {
  const def = AGENCY_LABEL[key as DirectBuyAgencyKey];
  if (lang === 'ko') return published || (def ? def.ko : key);
  if (def && def.en) return def.en;
  return published || key;
}

/* -------------------------------------------------------------------------- */
/* Written language of a record                                               */
/* -------------------------------------------------------------------------- */

const HANGUL_RE = /[\uac00-\ud7a3]/;

/** Does any of the published text contain Korean (Hangul)? */
export function directBuyHasKorean(...parts: Array<string | undefined>): boolean {
  return HANGUL_RE.test(parts.filter(Boolean).join(' '));
}

/**
 * English item name for a Korean 품목 value (반지 → Ring, 방향제 → Air freshener).
 * English readers get an English item first; the published Korean word stays
 * inside the folded original-name line. Unknown words fall back to the English
 * product-group label so no cell is left in Korean.
 */
export const DIRECT_BUY_KOREAN_ITEM_EN: Record<string, string> = {
  '방향제': 'Air freshener',
  '건강식품': 'Health supplements',
  '위생용품(문신용 염료)': 'Sanitary product (tattoo ink)',
  '특수목적코팅제': 'Special-purpose coating',
  '탈취제': 'Deodoriser',
  '물체 도색제': 'Paint',
  '광택코팅제': 'Polishing coating',
  '접착제': 'Adhesive',
  '세정제': 'Cleaner',
  '제거제': 'Remover',
  '반지': 'Ring',
  '발찌': 'Anklet',
  '목걸이': 'Necklace',
  '물체 염색제': 'Dye',
  '헤어핀': 'Hair pin',
  '팔찌': 'Bracelet',
  '접합제': 'Sealant',
  '미용 접착제': 'Cosmetic adhesive',
  '다림질 보조제': 'Ironing aid',
  '귀걸이': 'Earrings',
  '공연용 포그액': 'Stage fog fluid',
  '자동차용 워셔액': 'Windscreen washer fluid',
  '녹 방지제': 'Anti-rust agent',
  '다기능무선 호출기': 'Wireless pager',
  '냉각수면매트': 'Cooling water mattress',
  '무선호출 시스템': 'Wireless paging system',
  '캠핑용박스쿨러': 'Camping box cooler',
  '스마트 홈 보안 시스템': 'Smart home security system',
  '완구': 'Toys',
};

const KOREAN_ITEM_PATTERNS: Array<[RegExp, string]> = [
  [/방향제/, 'Air freshener'],
  [/탈취제/, 'Deodoriser'],
  [/세정제/, 'Cleaner'],
  [/제거제/, 'Remover'],
  [/접착제|접합제/, 'Adhesive'],
  [/코팅제/, 'Coating'],
  [/도색제|페인트/, 'Paint'],
  [/염색제|염료/, 'Dye'],
  [/완구/, 'Toys'],
  [/학용품|문구/, 'School supplies'],
  [/반지/, 'Ring'],
  [/목걸이/, 'Necklace'],
  [/팔찌/, 'Bracelet'],
  [/발찌/, 'Anklet'],
  [/귀걸이/, 'Earrings'],
  [/헤어핀|머리핀/, 'Hair pin'],
  [/신발|샌들|슬리퍼/, 'Footwear'],
  [/가방/, 'Bags'],
  [/모자/, 'Hats'],
  [/섬유제품|의류|아동복/, 'Clothing'],
  [/화장품/, 'Cosmetics'],
  [/건강식품|건강기능식품/, 'Health supplements'],
  [/위생용품/, 'Sanitary products'],
  [/식품/, 'Food'],
  [/해충퇴치기/, 'Insect killer'],
  [/브레이크패드/, 'Brake pads'],
  [/건축자재/, 'Building materials'],
  [/공기청정기/, 'Air purifier'],
  [/직류전원|충전기|어댑터/, 'Charger / power adapter'],
  [/전지|배터리/, 'Batteries'],
  [/조명|램프/, 'Lighting'],
  [/전동보드|전동킥보드|전기자전거/, 'Electric board / scooter'],
  [/물놀이|수영/, 'Water play equipment'],
  [/전기설비|플러그|콘센트/, 'Electrical fittings'],
  [/어린이제품|아동용|유아용/, "Children's products"],
  [/전기|전자/, 'Electrical goods'],
  [/스포츠|운동/, 'Sports equipment'],
  [/캠핑/, 'Camping goods'],
  [/주방/, 'Kitchenware'],
  [/생활화학|화학제품/, 'Household chemical products'],
  [/장신구|주얼리/, 'Jewellery'],
];

/** English item label for any 품목 value (English words are returned as published). */
export function directBuyItemEnglish(item: string, categoryId: DirectBuyCategoryId): string {
  const clean = (item || '').replace(/\s+/g, ' ').trim();
  if (!clean) return directBuyCategoryLabel(categoryId, 'en');
  if (!HANGUL_RE.test(clean)) return clean;
  if (DIRECT_BUY_KOREAN_ITEM_EN[clean]) return DIRECT_BUY_KOREAN_ITEM_EN[clean];
  for (const [pattern, label] of KOREAN_ITEM_PATTERNS) {
    if (pattern.test(clean)) return label;
  }
  const category = directBuyCategoryLabel(categoryId, 'en');
  return category === 'Other' ? 'Other product' : category;
}

/** English item label for a row (반지 → Ring). */
export function directBuyRowItemEn(row: Pick<DirectBuyRow, 'item' | 'categoryId'>): string {
  return directBuyItemEnglish(row.item, row.categoryId);
}

/* -------------------------------------------------------------------------- */
/* Row                                                                         */
/* -------------------------------------------------------------------------- */

export interface DirectBuyRow {
  /** Stable row id: recallId for recall records, document id for direct_buy rows. */
  id: string;
  kind: 'recall' | 'consumer24';
  source: string;
  agencyKey: string;
  /** The agency name exactly as published (기관명 / source label). */
  agencyPublished: string;
  publishedAt: string;
  platformIds: string[];
  substanceIds: string[];
  categoryId: DirectBuyCategoryId;
  /** 품목 (published category / 품목(제품), e.g. 반지, Toys). */
  item: string;
  /** 제품정보 / 제품명 (e.g. 말랑이, 11개 세트 고딕 …). */
  productName: string;
  /** 기준치 대비 배수 / 원문 수치, already formatted in both languages. */
  measure: DirectBuyMeasure;
  /** The published result text (안전성조사 결과 / hazard danger). */
  rawResult: string;
  sourceUrl: string;
  /** Present when the row is an existing recall notice (`/recall/:id`). */
  recallId?: string;
  image?: string;
  /** Language the published record is written in: 'ko' for Korean agency rows, 'en' for English-origin rows. */
  originalLang: 'ko' | 'en';
}

export interface RecallLikeForDirectBuy {
  recallId: string;
  source: string;
  sourceUrl: string;
  publishedAt: string;
  title?: string;
  summary?: string;
  product?: {
    name?: string;
    nameOriginal?: string;
    brand?: string;
    model?: string;
    categorySource?: string;
    description?: string;
    onlineTraders?: string[];
    images?: Array<{ url?: string }>;
  };
  hazard?: { danger?: string; riskTypes?: string[] };
}

const RECALL_SOURCE_AGENCY: Record<string, string> = {
  eu_safety_gate: 'EU Safety Gate',
  us_cpsc: 'US CPSC',
  ca_recalls: 'Health Canada',
  uk_opss: 'UK OPSS',
  us_nhtsa: 'US NHTSA',
  kr_safetykorea: '제품안전정보센터',
  kr_car: '국토교통부 자동차리콜센터',
  openfda: 'openFDA',
};

function recallInput(record: RecallLikeForDirectBuy): DirectBuyTextInput {
  return {
    source: record.source,
    title: record.title,
    summary: record.summary,
    productName: record.product?.name,
    categorySource: record.product?.categorySource,
    description: record.product?.description,
    onlineTraders: record.product?.onlineTraders,
    danger: record.hazard?.danger,
    riskTypes: record.hazard?.riskTypes,
  };
}

/**
 * A direct-buy row from an existing recall notice, or null when the notice is
 * not a cross-border shopping item: it must name a marketplace in
 * `product.onlineTraders` AND a chemical substance in its text.
 */
export function directBuyRowFromRecall(record: RecallLikeForDirectBuy): DirectBuyRow | null {
  const input = recallInput(record);
  const platformIds = directBuyPlatformIds({ onlineTraders: record.product?.onlineTraders });
  if (!platformIds.length) return null;
  const substanceIds = directBuySubstanceIds(input);
  if (!substanceIds.length) return null;
  const brandModel = [record.product?.brand, record.product?.model].filter(Boolean).join(' ');
  const productName = [record.product?.name || record.title || '', brandModel ? `(${brandModel})` : '']
    .filter(Boolean)
    .join(' ')
    .trim();
  return {
    id: record.recallId,
    kind: 'recall',
    source: record.source,
    agencyKey: record.source,
    agencyPublished: RECALL_SOURCE_AGENCY[record.source] || record.source,
    publishedAt: record.publishedAt,
    platformIds,
    substanceIds,
    categoryId: directBuyCategoryOf(input),
    item: record.product?.categorySource || record.product?.name || '',
    productName,
    measure: directBuyMeasure(input),
    rawResult: record.hazard?.danger || record.summary || '',
    sourceUrl: record.sourceUrl,
    recallId: record.recallId,
    image: record.product?.images?.find((img) => img?.url)?.url,
    originalLang: directBuyHasKorean(record.title, record.product?.name, record.product?.categorySource, record.hazard?.danger)
      ? 'ko'
      : 'en',
  };
}

/** Minimal shape of a 소비자24 row as stored in `direct_buy` (mirrors DirectBuyRecord). */
export interface Consumer24LikeForDirectBuy {
  id: string;
  sourceUrl: string;
  publishedAt: string;
  postTitle?: string;
  agency: string;
  category: string;
  productInfo: string;
  platformsRaw?: string[];
  result: string;
  imageUrl?: string;
}

/** A direct-buy row from one 소비자24 inspection result. */
export function directBuyRowFromConsumer24(record: Consumer24LikeForDirectBuy): DirectBuyRow {
  const input: DirectBuyTextInput = {
    source: 'kr_consumer24',
    title: record.postTitle,
    productName: `${record.category} ${record.productInfo}`,
    categorySource: record.category,
    description: record.productInfo,
    danger: record.result,
    onlineTraders: record.platformsRaw,
    riskTypes: ['Chemical hazard'],
  };
  const agencyKey = directBuyAgencyKey('kr_consumer24', record.agency);
  return {
    id: record.id,
    kind: 'consumer24',
    source: 'kr_consumer24',
    agencyKey,
    agencyPublished: record.agency || '소비자24',
    publishedAt: record.publishedAt,
    platformIds: directBuyPlatformIds({ onlineTraders: record.platformsRaw }),
    substanceIds: directBuySubstanceIds(input),
    categoryId: directBuyCategoryOf(input),
    item: record.category || '기타',
    productName: record.productInfo || record.category,
    measure: directBuyMeasure(input),
    rawResult: record.result,
    sourceUrl: record.sourceUrl,
    image: record.imageUrl,
    originalLang: directBuyHasKorean(record.category, record.productInfo, record.result) ? 'ko' : 'en',
  };
}

/** Flat text the direct-buy search box compares against. */
export function directBuySearchText(row: DirectBuyRow): string {
  return [
    row.item,
    row.productName,
    row.rawResult,
    row.agencyPublished,
    ...row.platformIds.map((id) => `${id} ${directBuyPlatformLabel(id, 'ko')} ${directBuyPlatformLabel(id, 'en')}`),
    ...row.substanceIds.map((id) => `${id} ${directBuySubstanceLabel(id, 'ko')} ${directBuySubstanceLabel(id, 'en')}`),
    directBuyCategoryLabel(row.categoryId, 'ko'),
    directBuyCategoryLabel(row.categoryId, 'en'),
    // English item label too, so "ring" finds a Korean 반지 record.
    row.originalLang === 'ko' ? directBuyRowItemEn(row) : '',
  ]
    .join(' ')
    .toLowerCase();
}

export const DIRECT_BUY_PATH = '/direct-buy';

/** `/direct-buy/platform/aliexpress` etc. */
export function directBuyHubPath(
  kind: 'platform' | 'substance' | 'category',
  key: string,
  lang: string = 'ko'
): string {
  const prefix = lang === 'ko' ? '' : `/${lang}`;
  return `${prefix}/direct-buy/${kind}/${encodeURIComponent(key)}`;
}
