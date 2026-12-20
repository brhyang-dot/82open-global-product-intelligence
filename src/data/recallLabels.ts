/**
 * Labels shared by the recall statistics hub, the "is my product recalled" tool
 * and the server renderer.
 *
 * The sources publish hazard words in their own vocabulary — Safety Gate writes
 * "Injuries" and "Injury", CPSC writes "Burn" and "Burns", some records carry
 * "Chemical hazard" — so counting the raw strings splits one hazard into three
 * rows. Everything here reduces a published value to a stable key and gives it a
 * label in Korean and English, which is the pair of languages this site writes.
 * A value nobody has mapped keeps its published text instead of being dropped.
 */
import type { UILanguage } from '../types';

export interface Label {
  ko: string;
  en: string;
  /** Optional translations; a label without one falls back to English. */
  ja?: string;
  zh?: string;
  es?: string;
  de?: string;
}

/** A label in the requested interface language, falling back to English. */
export function labelIn(label: Label, lang: UILanguage): string {
  if (lang === 'ko') return label.ko;
  if (lang === 'en') return label.en;
  return label[lang] || label.en;
}

export const RECALL_SOURCE_META: Record<string, { label: Label; url: string }> = {
  eu_safety_gate: {
    label: { ko: 'EU Safety Gate', en: 'EU Safety Gate' },
    url: 'https://ec.europa.eu/safety-gate-alerts/',
  },
  us_cpsc: {
    label: { ko: '미국 CPSC', en: 'US CPSC' },
    url: 'https://www.cpsc.gov/Recalls',
  },
  us_nhtsa: {
    label: { ko: '미국 NHTSA 자동차·타이어·카시트', en: 'US NHTSA (vehicles, tires, car seats)' },
    url: 'https://www.nhtsa.gov/recalls',
  },
  ca_recalls: {
    label: { ko: '캐나다 보건부 리콜·안전경보', en: 'Health Canada recalls and safety alerts' },
    url: 'https://recalls-rappels.canada.ca/en',
  },
  uk_opss: {
    label: { ko: '영국 OPSS 제품안전', en: 'UK OPSS product safety alerts' },
    url: 'https://www.gov.uk/product-safety-alerts-reports-recalls',
  },
  kr_safetykorea: {
    label: { ko: '한국 제품안전정보센터', en: 'Korea Product Safety (safetykorea.kr)' },
    url: 'https://www.safetykorea.kr/',
  },
  kr_car: {
    label: { ko: '국토교통부 자동차리콜센터', en: 'Korea MOTIE auto recall centre (car.go.kr)' },
    url: 'https://www.car.go.kr/ri/stat/list.do',
  },
  openfda: {
    label: { ko: 'openFDA (의료기기·식품)', en: 'openFDA (devices, food)' },
    url: 'https://open.fda.gov/apis/device/recall/',
  },
};

/** The eight publishers this deployment collects, in the order they are shown. */
export const RECALL_SOURCE_ORDER = [
  'eu_safety_gate',
  'us_cpsc',
  'us_nhtsa',
  'ca_recalls',
  'uk_opss',
  'kr_safetykorea',
  'kr_car',
  'openfda',
];

export function sourceLabel(source: string): Label {
  return RECALL_SOURCE_META[source]?.label || { ko: source, en: source };
}

/* -------------------------------------------------------------------------- */
/* Hazard                                                                      */
/* -------------------------------------------------------------------------- */

const HAZARD_ALIASES: Record<string, string> = {
  injuries: 'injuries',
  injury: 'injuries',
  chemical: 'chemical',
  'chemical hazard': 'chemical',
  choking: 'choking',
  suffocation: 'suffocation',
  environment: 'environment',
  fire: 'fire',
  burn: 'burns',
  burns: 'burns',
  'electric shock': 'electric-shock',
  overheating: 'overheating',
  strangulation: 'strangulation',
  drowning: 'drowning',
  entrapment: 'entrapment',
  'battery hazard': 'battery',
  'damage to sight': 'sight',
  'damage to hearing': 'hearing',
  laceration: 'cuts',
  cuts: 'cuts',
  microbiological: 'microbiological',
  'flammability hazard': 'fire',
  'flame': 'fire',
  'asphyxiation': 'suffocation',
  'asphyxiation hazard': 'suffocation',
  'fall hazard': 'fall',
  'fall': 'fall',
  'crush hazard': 'crush',
  'crush': 'crush',
  'impact hazard': 'injuries',
  'impact injury': 'injuries',
  'laceration hazard': 'cuts',
  'puncture hazard': 'cuts',
  'cut hazard': 'cuts',
  'allergen': 'allergen',
  'undeclared allergen': 'allergen',
  'foreign object': 'foreign-object',
  'foreign material': 'foreign-object',
  'explosion': 'explosion',
  'explosion hazard': 'explosion',
  'health risk': 'health',
  'other': 'other',
};

export const HAZARD_LABELS: Record<string, Label> = {
  chemical: { ko: '화학 물질', en: 'Chemical' },
  injuries: { ko: '부상', en: 'Injuries' },
  choking: { ko: '삼킴·질식', en: 'Choking' },
  environment: { ko: '환경 오염', en: 'Environment' },
  fire: { ko: '화재', en: 'Fire' },
  'electric-shock': { ko: '감전', en: 'Electric shock' },
  burns: { ko: '화상', en: 'Burns' },
  suffocation: { ko: '질식(산소 부족)', en: 'Suffocation' },
  overheating: { ko: '과열', en: 'Overheating' },
  strangulation: { ko: '목졸림', en: 'Strangulation' },
  drowning: { ko: '익사', en: 'Drowning' },
  entrapment: { ko: '끼임', en: 'Entrapment' },
  battery: { ko: '배터리 위험', en: 'Battery hazard' },
  sight: { ko: '시력 손상', en: 'Damage to sight' },
  hearing: { ko: '청력 손상', en: 'Damage to hearing' },
  cuts: { ko: '열상·절상', en: 'Cuts and lacerations' },
  microbiological: { ko: '미생물 오염', en: 'Microbiological' },
  fall: { ko: '낙상·추락', en: 'Fall' },
  crush: { ko: '압궤·눌림', en: 'Crush' },
  allergen: { ko: '알레르기 유발성분 미표기', en: 'Undeclared allergen' },
  'foreign-object': { ko: '이물질 혼입', en: 'Foreign object' },
  explosion: { ko: '폭발', en: 'Explosion' },
  health: { ko: '건강 위험', en: 'Health risk' },
  other: { ko: '기타', en: 'Other' },
};

function normalizeWord(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Stable hazard key for one published risk word, or null when it is empty. */
export function hazardKey(riskType: string): string | null {
  const word = normalizeWord(riskType);
  if (!word) return null;
  const known = HAZARD_ALIASES[word];
  if (known) return known;
  return word.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function hazardLabel(key: string, published?: string): Label {
  return HAZARD_LABELS[key] || { ko: published || key, en: published || key };
}

/** Every hazard bucket a record carries, counted once per bucket. */
export function hazardKeys(riskTypes: string[] | undefined): string[] {
  const out: string[] = [];
  for (const risk of riskTypes || []) {
    const key = hazardKey(risk);
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Countries and origin                                                        */
/* -------------------------------------------------------------------------- */

const COUNTRY_LABELS: Record<string, Label> = {
  sweden: { ko: '스웨덴', en: 'Sweden' },
  france: { ko: '프랑스', en: 'France' },
  'united-states': { ko: '미국', en: 'United States' },
  germany: { ko: '독일', en: 'Germany' },
  italy: { ko: '이탈리아', en: 'Italy' },
  korea: { ko: '대한민국', en: 'Korea (South)' },
  'united-kingdom-northern-ireland': { ko: '영국(북아일랜드)', en: 'United Kingdom (Northern Ireland)' },
  hungary: { ko: '헝가리', en: 'Hungary' },
  malta: { ko: '몰타', en: 'Malta' },
  austria: { ko: '오스트리아', en: 'Austria' },
  czechia: { ko: '체코', en: 'Czechia' },
  belgium: { ko: '벨기에', en: 'Belgium' },
  lithuania: { ko: '리투아니아', en: 'Lithuania' },
  latvia: { ko: '라트비아', en: 'Latvia' },
  norway: { ko: '노르웨이', en: 'Norway' },
  luxembourg: { ko: '룩셈부르크', en: 'Luxembourg' },
  slovenia: { ko: '슬로베니아', en: 'Slovenia' },
  poland: { ko: '폴란드', en: 'Poland' },
  slovakia: { ko: '슬로바키아', en: 'Slovakia' },
  romania: { ko: '루마니아', en: 'Romania' },
  spain: { ko: '스페인', en: 'Spain' },
  finland: { ko: '핀란드', en: 'Finland' },
  netherlands: { ko: '네덜란드', en: 'Netherlands' },
  china: { ko: '중국', en: 'China' },
  brazil: { ko: '브라질', en: 'Brazil' },
  switzerland: { ko: '스위스', en: 'Switzerland' },
  canada: { ko: '캐나다', en: 'Canada' },
  'united-kingdom': { ko: '영국', en: 'United Kingdom' },
  russia: { ko: '러시아', en: 'Russian Federation' },
  cambodia: { ko: '캄보디아', en: 'Cambodia' },
  taiwan: { ko: '대만', en: 'Taiwan' },
  turkiye: { ko: '튀르키예', en: 'Türkiye' },
  unknown: { ko: '원문 미기재(Unknown)', en: 'Unknown (as published)' },
  multiple: { ko: '복수 국가', en: 'Multiple countries' },
  unspecified: { ko: '미기재', en: 'Not stated' },
};

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9가-힣]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * The notifying authority's country. Korean records publish the authority rather
 * than a state, so that value becomes Korea; Northern Ireland is kept apart from
 * the United Kingdom because Safety Gate reports it separately.
 */
export function notifyingCountryKey(value: string | undefined): string | null {
  const raw = (value || '').trim();
  if (!raw) return null;
  if (/대한민국|korea/i.test(raw) && !/north\s*korea/i.test(raw)) return 'korea';
  if (/united kingdom in respect of northern ireland/i.test(raw)) return 'united-kingdom-northern-ireland';
  return slug(raw);
}

/** Country of manufacture. A record may list several; those stay one bucket. */
export function originCountryKey(value: string | undefined): string | null {
  const raw = (value || '').trim();
  if (!raw) return null;
  if (/^unknown$/i.test(raw)) return 'unknown';
  if (raw.includes(',')) return 'multiple';
  if (/^(people'?s republic of china|china)$/i.test(raw)) return 'china';
  if (/^(the )?netherlands$/i.test(raw)) return 'netherlands';
  if (/^(russian federation|russia)$/i.test(raw)) return 'russia';
  if (/^türkiye$|^turkiye$/i.test(raw)) return 'turkiye';
  return slug(raw);
}

export function countryLabel(key: string, published?: string): Label {
  return COUNTRY_LABELS[key] || { ko: published || key, en: published || key };
}

/* -------------------------------------------------------------------------- */
/* Product classification                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Korean records publish a recall type ("자발적리콜", "명령에따른리콜") where the
 * EU and US records publish a product category. Mixing the two in one chart would
 * invent a category that does not exist, so the two are counted separately and
 * the page says why.
 */
export function isRecallTypeValue(value: string | undefined): boolean {
  return Boolean(value && /리콜|recall/i.test(value) && !/^(toys?|machinery)$/i.test(value));
}

const CATEGORY_LABELS: Record<string, Label> = {
  toys: { ko: '완구', en: 'Toys' },
  'electrical-appliances-and-equipment': { ko: '전기·전자 제품', en: 'Electrical appliances and equipment' },
  cosmetics: { ko: '화장품', en: 'Cosmetics' },
  'protective-equipment': { ko: '보호 장비', en: 'Protective equipment' },
  jewellery: { ko: '주얼리', en: 'Jewellery' },
  jewelry: { ko: '주얼리', en: 'Jewelry' },
  'motor-vehicles': { ko: '자동차', en: 'Motor vehicles' },
  'hobby-sports-equipment': { ko: '취미·스포츠 장비', en: 'Hobby and sports equipment' },
  'lighting-equipment': { ko: '조명 기기', en: 'Lighting equipment' },
  'clothing-textiles-and-fashion-items': { ko: '의류·섬유', en: 'Clothing, textiles and fashion items' },
  lifts: { ko: '리프트(승강기)', en: 'Lifts' },
  'chemical-products': { ko: '화학 제품', en: 'Chemical products' },
  'kitchen-cooking-accessories': { ko: '주방·조리 기구', en: 'Kitchen and cooking accessories' },
  machinery: { ko: '기계류', en: 'Machinery' },
  'childcare-articles-and-childrens-equipment': {
    ko: '육아용품·아동 장비',
    en: "Childcare articles and children's equipment",
  },
  stationery: { ko: '문구', en: 'Stationery' },
  'lights-accessories': { ko: '조명·액세서리', en: 'Lights and accessories' },
  'headgear-or-helmets': { ko: '머리 보호구·헬멧', en: 'Headgear or helmets' },
  'bicycles-accessories': { ko: '자전거·액세서리', en: 'Bicycles and accessories' },
  blenders: { ko: '블렌더', en: 'Blenders' },
  'adapter-power-supply-charger-battery': {
    ko: '어댑터·전원·충전기·배터리',
    en: 'Adapter, power supply, charger, battery',
  },
  'decorative-articles': { ko: '장식용품', en: 'Decorative articles' },
  'lighting-chains': { ko: '조명 체인', en: 'Lighting chains' },
  'gas-appliances-and-components': { ko: '가스기기·부품', en: 'Gas appliances and components' },
  'laser-pointers': { ko: '레이저 포인터', en: 'Laser pointers' },
  'motor-vehicle-equipment': { ko: '자동차 용품·부품', en: 'Motor vehicle equipment' },
  'child-car-seat': { ko: '카시트', en: 'Child car seat' },
  tires: { ko: '타이어', en: 'Tires' },
  'high-chairs': { ko: '하이체어', en: 'High chairs' },
  'swings-or-swing-sets': { ko: '그네·그네대', en: 'Swings or swing sets' },
  'nightwear': { ko: '잠옷', en: 'Nightwear' },
  'books-magazines-albums': { ko: '도서·잡지', en: 'Books, magazines, albums' },
  'climbing-equipment': { ko: '등반 장비', en: 'Climbing equipment' },
  'electric-blankets-warmers': { ko: '전기 담요·온열기', en: 'Electric blankets and warmers' },
  'hair-dryers': { ko: '드라이어', en: 'Hair dryers' },
  'speakers': { ko: '스피커', en: 'Speakers' },
  'laser-pointer': { ko: '레이저 포인터', en: 'Laser pointer' },
};

export function categoryKey(value: string | undefined): string | null {
  const raw = (value || '').trim();
  if (!raw) return null;
  return slug(raw);
}

export function categoryLabel(key: string, published?: string): Label {
  return CATEGORY_LABELS[key] || { ko: published || key, en: published || key };
}

/** Korean recall types, in the words the authority uses. */
export function recallTypeLabel(value: string): Label {
  const raw = value.trim();
  if (/명령/.test(raw)) return { ko: '명령에 따른 리콜', en: 'Recall ordered by the authority' };
  if (/자발/.test(raw)) return { ko: '자발적 리콜', en: 'Voluntary recall' };
  return { ko: raw, en: raw };
}
