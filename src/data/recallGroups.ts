/**
 * One plain-language product group for every recall, whatever authority published it.
 *
 * The eight sources each publish their own classification — EU/UK category slugs
 * ("Electrical appliances and equipment"), Canada's branch + category pairs,
 * NHTSA's type code (V/T/E/C), a Korean recall type — and Korea's product-safety
 * board publishes none at all. Shown side by side those values fragment a single
 * topic into dozens of rows, so the index filter and the statistics hub count the
 * records with this small, deterministic classifier instead.
 *
 * The classification is derived, never stored: a record saved yesterday is
 * classified by the same function as one fetched today, and improving a keyword
 * here updates every page at once. Nothing is guessed beyond the words the source
 * already published (category, product name, title, description).
 *
 * Rule order: the source itself first (NHTSA and car.go.kr are automotive by
 * definition), then an exact match on the published category, then keywords —
 * automotive → health → children → industrial → electronics → home → leisure.
 */
import type { Label } from './recallLabels';

export type RecallGroupId =
  | 'auto'
  | 'electronics'
  | 'home'
  | 'kids'
  | 'health'
  | 'industrial'
  | 'leisure'
  | 'other';

export const RECALL_GROUP_ORDER: RecallGroupId[] = [
  'auto',
  'electronics',
  'home',
  'kids',
  'health',
  'industrial',
  'leisure',
  'other',
];

export const RECALL_GROUP_META: Record<RecallGroupId, Label> = {
  auto: { ko: '자동차·모빌리티', en: 'Automotive & mobility' },
  electronics: { ko: '가전·디지털', en: 'Appliances & electronics' },
  home: { ko: '생활·가정', en: 'Home & living' },
  kids: { ko: '어린이·유아', en: 'Children & baby' },
  health: { ko: '식품·의약·화장품', en: 'Food, drugs & cosmetics' },
  industrial: { ko: '산업·공구', en: 'Industrial & tools' },
  leisure: { ko: '스포츠·레저·패션', en: 'Sports, leisure & fashion' },
  other: { ko: '기타', en: 'Other' },
};

export function isRecallGroupId(value: string | undefined | null): value is RecallGroupId {
  return Boolean(value && (RECALL_GROUP_ORDER as string[]).includes(value));
}

export function recallGroupLabel(id: string): Label {
  return isRecallGroupId(id) ? RECALL_GROUP_META[id] : { ko: id, en: id };
}

export interface RecallGroupInput {
  source?: string;
  title?: string;
  summary?: string;
  product?: { name?: string; categorySource?: string; description?: string };
}

function slug(value: string | undefined): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9가-힣]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Published category (slugified) → group. Covers EU, UK and CPSC category names. */
const CATEGORY_GROUP: Record<string, RecallGroupId> = {
  // children and baby
  toys: 'kids',
  'childcare-articles-and-childrens-equipment': 'kids',
  'childcare-articles-childrens-equipment': 'kids',
  stationery: 'kids',
  'high-chairs': 'kids',
  'swings-or-swing-sets': 'kids',
  'swing-sets': 'kids',
  dolls: 'kids',
  // automotive and mobility
  'motor-vehicles': 'auto',
  'motor-vehicle-accessories': 'auto',
  'bicycles-accessories': 'auto',
  bicycles: 'auto',
  'e-bikes': 'auto',
  'all-terrain-vehicles-atvs': 'auto',
  'go-carts-all-terrain-vehicles-etc-4-or-more-wheels': 'auto',
  'child-car-seat': 'auto',
  tires: 'auto',
  'motor-vehicle-equipment': 'auto',
  // appliances and electronics
  'electrical-appliances-and-equipment': 'electronics',
  'electrical-appliances-equipment': 'electronics',
  blenders: 'electronics',
  'adapter-power-supply-charger-battery': 'electronics',
  'laser-pointers': 'electronics',
  speakers: 'electronics',
  'hair-dryers': 'electronics',
  timers: 'electronics',
  // home and living
  'lighting-equipment': 'home',
  'lights-accessories': 'home',
  'lighting-chains': 'home',
  'kitchen-cooking-accessories': 'home',
  'kitchen-gadgets-not-elsewhere-classified': 'home',
  'decorative-articles': 'home',
  'household-decorative-articles': 'home',
  'chemical-products': 'home',
  'gas-appliances-and-components': 'home',
  'blinds-shades-cords': 'home',
  toilets: 'home',
  'nonbaby-mattresses': 'home',
  'greenhouse-or-gardening-supplies-excl-hoses-sprayers-etc': 'home',
  'portable-gasoline-cooking-stoves-grills': 'home',
  'electric-blankets-warmers': 'home',
  // food, drugs, cosmetics, medical
  cosmetics: 'health',
  // industrial and tools
  'protective-equipment': 'industrial',
  machinery: 'industrial',
  lifts: 'industrial',
  'circular-saws': 'industrial',
  // sport, leisure, fashion
  jewellery: 'leisure',
  jewelry: 'leisure',
  'clothing-textiles-and-fashion-items': 'leisure',
  'clothing-textiles-fashion': 'leisure',
  'hobby-sports-equipment': 'leisure',
  'headgear-or-helmets': 'leisure',
  nightwear: 'leisure',
  'books-magazines-albums': 'leisure',
  'climbing-equipment': 'leisure',
  'swimming-pool-equipment': 'leisure',
  'above-ground-swimming-pools-excl-portable-pools': 'leisure',
};

interface KeywordRule {
  group: RecallGroupId;
  needles: string[];
}

/** Ordered keyword rules applied to category + product name + title + description. */
const KEYWORD_RULES: KeywordRule[] = [
  {
    group: 'auto',
    needles: [
      'automotive', 'vehicle', 'motor vehicle', 'motorcycle', 'motorbike', 'scooter', 'moped',
      'truck', 'coach bus', 'bus', 'tires', 'tire', 'tyre', 'brake', 'airbag', 'air bag',
      'seat belt', 'seatbelt', 'chassis', 'trailer', 'caravan', 'motorhome', 'atv', 'utv',
      'go-kart', 'bicycle', 'e-bike', 'electric bike', 'ebike', 'car seat', 'child seat',
      'child restraint', 'wheelchair lift', 'radar', 'cruise control', 'windshield', 'windscreen',
      'steering', 'axle', 'transmission', 'engine', 'exhaust', 'fuel pump',
      '자동차', '차량', '타이어', '오토바이', '이륜', '전동킥보드', '킥보드', '자전거', '카시트', '브레이크', '에어백',
    ],
  },
  {
    group: 'health',
    needles: [
      'food', 'beverage', 'drink', 'snack', 'cheese', 'milk', 'dairy', 'meat', 'chicken', 'beef',
      'pork', 'sausage', 'fish', 'seafood', 'egg', 'peanut', 'mustard', 'sesame', 'soy', 'gluten',
      'allergen', 'undeclared', 'listeria', 'salmonella', 'e. coli', 'botulism', 'clostridium',
      'cosmetic', 'cosmetics', 'shampoo', 'lotion', 'makeup', 'perfume', 'soap', 'toothpaste',
      'drug', 'drugs', 'medicine', 'medicinal', 'pharmaceutical', 'vitamin', 'supplement',
      'medical device', 'medical', 'syringe', 'catheter', 'implant', 'contraceptive', 'herbal',
      'health product', 'health products', 'natural health', 'cannabis',
      '식품', '의약품', '의약외품', '화장품', '의료기기', '건강기능식품', '축산물', '먹는물', '위생용품',
      '소시지', '치즈', '우유', '계란', '알레르기', '건강기능', '영양제', '비타민', '마스크팩',
    ],
  },
  {
    group: 'kids',
    needles: [
      'toy', 'toys', 'children', 'child', 'kid', 'kids', 'baby', 'babies', 'infant', 'toddler',
      'nursery', 'pram', 'stroller', 'pushchair', 'crib', 'cot', 'cradle', 'bassinet', 'doll',
      'pacifier', 'soother', 'playpen', 'bouncer', 'carrycot', 'childcare', 'school', 'high chair',
      'squishy', 'plush', 'teddy', 'rattle', 'slime', 'fancy dress', 'costume',
      '완구', '장난감', '유아', '아동', '어린이', '아기', '젖병', '기저귀', '유모차', '학용품', '문구',
      '슬라임', '봉제', '인형',
    ],
  },
  {
    group: 'industrial',
    needles: [
      'machinery', 'machine tool', 'tool', 'tools', 'drill', 'grinder', 'saw', 'chainsaw', 'welding',
      'welder', 'generator', 'compressor', 'pump', 'hoist', 'winch', 'lift', 'elevator',
      'escalator', 'forklift', 'pallet', 'protective equipment', 'safety harness', 'harness',
      'gloves', 'goggles', 'respirator', 'industrial', 'workshop', 'ladder', 'scaffold',
      'pressure washer', 'lawn mower', 'mower', 'floor jack', 'jack stand', 'hydraulic jack',
      '공구', '산업', '기계', '용접', '절단기', '드릴', '그라인더', '사다리', '보호구', '안전모',
      '리프트', '승강기', '발전기', '압축기', '작업대',
    ],
  },
  {
    group: 'electronics',
    needles: [
      'electronic', 'electronics', 'electrical', 'appliance', 'appliances', 'charger', 'charging',
      'power bank', 'battery', 'batteries', 'laptop', 'computer', 'tablet', 'smartphone',
      'mobile phone', 'speaker', 'headphone', 'earphone', 'earbuds', 'camera', 'television',
      'monitor', 'kettle', 'blender', 'microwave', 'oven', 'refrigerator', 'fridge', 'freezer',
      'washing machine', 'dishwasher', 'air conditioner', 'vacuum', 'hair dryer', 'hairdryer',
      'toaster', 'coffee machine', 'router', 'modem', 'usb', 'adapter', 'power supply',
      'light bulb', 'led light', 'led lamp', 'led strip', 'laser pointer', 'drone', 'headset',
      'console', 'keyboard', 'mouse', 'smartwatch', 'smart watch',
      '전자', '가전', '충전기', '배터리', '보조배터리', '노트북', '컴퓨터', '휴대폰', '핸드폰',
      '스피커', '이어폰', '헤드폰', '카메라', '텔레비전', '냉장고', '세탁기', '전자레인지',
      '청소기', '드라이기', '다리미', '선풍기', '전기요', '전열기', '마사지건', '마사지기',
    ],
  },
  {
    group: 'home',
    needles: [
      'household', 'furniture', 'chair', 'table', 'desk', 'sofa', 'bed', 'mattress', 'pillow',
      'blanket', 'curtain', 'blind', 'blinds', 'kitchen', 'cookware', 'pan', 'pot', 'cup', 'mug',
      'bottle', 'flask', 'lamp', 'lighting', 'light', 'candle', 'lighter', 'cleaning', 'detergent',
      'bleach', 'disinfectant', 'insect', 'air freshener', 'umbrella', 'garden', 'grill', 'stove',
      'burner', 'heater', 'dehumidifier', 'humidifier', 'clock', 'mirror', 'storage', 'bucket',
      'hose', 'tap', 'faucet', 'door', 'lock', 'window', 'chemical', 'chemicals', 'paint',
      'adhesive', 'solvent', 'thermos', 'water bottle', 'sewing machine',
      '가구', '의자', '책상', '소파', '침대', '매트리스', '베개', '이불', '커튼', '주방', '주전자',
      '냄비', '프라이팬', '컵', '텀블러', '양초', '라이터', '세제', '청소', '가정', '생활', '욕실',
      '화장실', '우산', '정원', '난로', '히터', '화학', '접착제', '페인트', '조명', '램프',
    ],
  },
  {
    group: 'leisure',
    needles: [
      'sport', 'sports', 'fitness', 'gym', 'exercise', 'yoga', 'camping', 'outdoor', 'hiking',
      'climbing', 'swimming', 'pool', 'helmet', 'headgear', 'clothing', 'clothes', 'textile',
      'apparel', 'fashion', 'jewellery', 'jewelry', 'bracelet', 'necklace', 'earring',
      'wristwatch', 'handbag', 'backpack', 'shoes', 'shoe', 'boot', 'sandal', 'nightwear', 'pyjama',
      'pajama', 'book', 'magazine', 'fishing', 'hunting', 'ski', 'skate', 'surf', 'sleeping bag',
      'tent', 'swim', 'life jacket', 'flotation',
      '스포츠', '레저', '캠핑', '등산', '수영', '헬멧', '의류', '섬유', '패션', '주얼리', '장신구',
      '팔찌', '목걸이', '반지', '가방', '신발', '잠옷', '도서', '운동', '낚시', '구명조끼',
    ],
  },
];

/** ASCII needles match on word boundaries, Korean needles by substring. */
const compiledRules: Array<{ group: RecallGroupId; patterns: Array<{ text: string; re?: RegExp }> }> =
  KEYWORD_RULES.map((rule) => ({
    group: rule.group,
    patterns: rule.needles.map((text) => {
      if (/^[a-z0-9 .-]+$/.test(text)) {
        const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return { text, re: new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i') };
      }
      return { text };
    }),
  }));

function keywordGroup(text: string): RecallGroupId | null {
  if (!text.trim()) return null;
  for (const rule of compiledRules) {
    for (const needle of rule.patterns) {
      if (needle.re ? needle.re.test(text) : text.includes(needle.text)) return rule.group;
    }
  }
  return null;
}

/** The product group for one record (see the file header for the rule order). */
export function recallGroupOf(record: RecallGroupInput): RecallGroupId {
  if (record.source === 'us_nhtsa' || record.source === 'kr_car') return 'auto';
  // openFDA collects exactly two datasets: medical-device recalls and food enforcement reports.
  if (record.source === 'openfda') return 'health';

  // A title that names a vehicle type outranks a generic category: OPSS files
  // an electric bicycle under "Hobby/sports equipment" and Ottawa files a child
  // car seat under "Child Car Seat" — both are mobility.
  const titleHead = `${record.product?.name || ''} ${record.title || ''}`;
  if (/\b(bicycles?|e-bikes?|electric bikes?|e-scooters?|scooters?|motorcycles?|mopeds?|car seats?|child seats?|motorhomes?|caravans?|trailers?|atvs?|go-karts?)\b/i.test(titleHead)) {
    return 'auto';
  }

  const categorySource = record.product?.categorySource || '';
  const categorySlug = slug(categorySource);
  if (categorySlug) {
    const exact = CATEGORY_GROUP[categorySlug];
    if (exact) return exact;
    // A category that is not in the table still outranks the headline:
    // "Consumer product safety · Chemicals" must stay household chemicals even
    // when the notice title mentions a brake cleaner.
    const fromCategory = keywordGroup(categorySource.toLowerCase());
    if (fromCategory) return fromCategory;
  }

  // Hazard words are left out on purpose: "chemical hazard" is stated on
  // jewellery and toys alike, so a hazard word says nothing about the product.
  const text = [
    record.product?.name || '',
    record.title || '',
    record.summary || '',
    (record.product?.description || '').slice(0, 600),
  ]
    .join(' ')
    .toLowerCase();

  return keywordGroup(text) || 'other';
}
