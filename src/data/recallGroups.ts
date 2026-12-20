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
 * automotive → health → children → construction → industrial → electronics →
 * home → leisure. Construction sits above the household and electronics rules
 * because a boiler, a smoke alarm or an electrical panel is a building system
 * even when a shop sells it to a household; its own keywords are narrow enough
 * ("building materials", "boiler", "electrical panel") not to pull toys,
 * clothing or consumer appliances out of the groups they belong to.
 */
import type { Label } from './recallLabels';

export type RecallGroupId =
  | 'auto'
  | 'electronics'
  | 'home'
  | 'construction'
  | 'kids'
  | 'health'
  | 'industrial'
  | 'leisure'
  | 'other';

export const RECALL_GROUP_ORDER: RecallGroupId[] = [
  'auto',
  'electronics',
  'home',
  'construction',
  'kids',
  'health',
  'industrial',
  'leisure',
  'other',
];

/**
 * Group labels in the six interface languages. The construction group is the
 * axis this site specialises in, so its label is translated everywhere rather
 * than falling back to English.
 */
export const RECALL_GROUP_META: Record<RecallGroupId, Label> = {
  auto: {
    ko: '자동차·모빌리티',
    en: 'Automotive & mobility',
    ja: '自動車・モビリティ',
    zh: '汽车与出行',
    es: 'Automoción y movilidad',
    de: 'Fahrzeuge & Mobilität',
  },
  electronics: {
    ko: '가전·디지털',
    en: 'Appliances & electronics',
    ja: '家電・デジタル',
    zh: '家电与数码',
    es: 'Electrodomésticos y electrónica',
    de: 'Haushaltsgeräte & Elektronik',
  },
  home: {
    ko: '생활·가정',
    en: 'Home & living',
    ja: '生活・家庭用品',
    zh: '家居与生活',
    es: 'Hogar y vida diaria',
    de: 'Haushalt & Wohnen',
  },
  construction: {
    ko: '건축자재·설비',
    en: 'Building & Construction',
    ja: '建築資材・設備',
    zh: '建筑建材与设备',
    es: 'Materiales y equipos de construcción',
    de: 'Bau & Gebäudetechnik',
  },
  kids: {
    ko: '어린이·유아',
    en: 'Children & baby',
    ja: '子ども・ベビー',
    zh: '儿童与婴儿',
    es: 'Niños y bebés',
    de: 'Kinder & Baby',
  },
  health: {
    ko: '식품·의약·화장품',
    en: 'Food, drugs & cosmetics',
    ja: '食品・医薬品・化粧品',
    zh: '食品、药品与化妆品',
    es: 'Alimentos, fármacos y cosmética',
    de: 'Lebensmittel, Arznei & Kosmetik',
  },
  industrial: {
    ko: '산업·공구',
    en: 'Industrial & tools',
    ja: '産業・工具',
    zh: '工业与工具',
    es: 'Industria y herramientas',
    de: 'Industrie & Werkzeug',
  },
  leisure: {
    ko: '스포츠·레저·패션',
    en: 'Sports, leisure & fashion',
    ja: 'スポーツ・レジャー・ファッション',
    zh: '运动、休闲与时尚',
    es: 'Deporte, ocio y moda',
    de: 'Sport, Freizeit & Mode',
  },
  other: {
    ko: '기타',
    en: 'Other',
    ja: 'その他',
    zh: '其他',
    es: 'Otros',
    de: 'Sonstige',
  },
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
  // building materials and building services
  'construction-products': 'construction',
  'building-materials-and-supplies': 'construction',
  'consumer-product-safety-building-materials-and-supplies': 'construction',
  'other-guardrail': 'construction',
  lifts: 'construction',
  // food, drugs, cosmetics, medical
  cosmetics: 'health',
  // industrial and tools
  'protective-equipment': 'industrial',
  machinery: 'industrial',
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
  /** Skip this rule when the text names one of these other product types ("bunk bed with ladders"). */
  skipIf?: RegExp;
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
    group: 'construction',
    // A ladder sold with a bunk bed, a pool ladder or a pool heat pump belongs
    // to the furniture or the pool, not to the building site.
    skipIf: /bunk beds?|pool ladders?|dock ladders?|pool heat ?pumps?|\bdock\b/i,
    needles: [
      // building materials and the building envelope
      'construction product', 'construction products', 'construction material', 'construction materials',
      'building material', 'building materials', 'building supply', 'building supplies', 'building product',
      'building products',
      // "cement" alone is also rubber cement, bone cement or a craft glue, and a
      // brewing company can be called Siding — the building forms are named.
      'rebar', 'brick', 'bricks', 'masonry', 'concrete slab', 'concrete block', 'concrete blocks',
      'drywall', 'gypsum', 'plasterboard', 'plywood', 'timber', 'dimensional lumber',
      'cladding', 'facade', 'façade', 'roofing', 'shingle', 'shingles', 'skylights', 'roof glass',
      'vinyl siding', 'wood siding', 'house siding', 'wall siding', 'exterior siding', 'aluminum siding',
      'fiber cement siding',
      'cement board', 'cement boards', 'cement particle board', 'portland cement', 'cement mixer',
      'cement mixers', 'concrete mixer', 'concrete mixers', 'tile grout', 'floor grout',
      // "insulation" alone also describes the insulation of an electric device
      // ("insufficient insulation … electric shock"), so the building material is
      // named by its forms instead.
      'thermal insulation', 'insulation material', 'insulation materials', 'insulation board',
      'insulation boards', 'insulation panel', 'insulation panels', 'insulation foam', 'insulation wool',
      'mineral wool', 'rock wool', 'glass wool', 'loft insulation', 'wall insulation', 'roof insulation',
      'pipe insulation', 'building insulation', 'cavity insulation',
      'cavity barrier', 'cavity barriers', 'damp proof',
      'fire door', 'fire doors', 'doorset', 'doorsets', 'door closer',
      'window opening', 'window hinge', 'casement window', 'patio door', 'patio doors', 'sliding door', 'sliding doors',
      'guardrail', 'guardrails', 'handrail', 'handrails', 'balustrade', 'cable railing',
      'junction box', 'junction boxes',
      // building services — heating, ventilation, plumbing
      'boiler', 'boilers', 'furnace', 'furnaces', 'water heater', 'water heaters', 'heat pump', 'heat pumps',
      'range hood', 'range hoods', 'ventilation fan', 'ventilation fans', 'ceiling fan', 'ceiling fans',
      'hvac', 'ductwork', 'radiator', 'radiators', 'thermostat', 'thermostats',
      'plumbing', 'pipe fitting', 'pipe fittings', 'water pipe', 'water pipes', 'rainwater harvesting',
      'sump pump', 'sump pumps',
      // electrical distribution and fire-safety systems
      'electrical panel', 'electrical panels', 'load center', 'load centre', 'load centers', 'load centres',
      'distribution board', 'distribution panel', 'switchgear', 'circuit breaker', 'circuit breakers',
      'fuse box', 'gfci', 'gfci outlet', 'gfci outlets', 'gfci safety outlet', 'outlet box', 'outlet boxes',
      'outlet wall plate', 'floor box', 'floor boxes', 'duplex outlet', 'duplex electrical outlet',
      'wall outlet', 'wall outlets', 'electrical outlet box',
      'smoke alarm', 'smoke alarms', 'smoke detector', 'smoke detectors', 'fire alarm', 'fire alarms',
      'fire detection', 'heat detector', 'carbon monoxide alarm', 'carbon monoxide detector',
      'fire sprinkler', 'fire sprinklers', 'sprinkler system', 'sprinkler systems', 'fire suppression',
      // vertical transport, access and site equipment
      'lift buffer', 'lift buffers', 'elevator', 'elevators', 'escalator', 'escalators',
      'ladder', 'ladders', 'scaffold', 'scaffolding', 'drywall lift', 'drywall lifts',
      // Korean
      '건축자재', '건설자재', '분전반', '배전반', '누전차단기', '차단기', '배선', '콘센트', '스프링클러',
      '화재감지기', '화재 감지기', '화재경보기', '연기감지기', '연기 감지기', '감지기',
      '단열재', '단열', '외장재', '내장재', '석고보드', '창호', '방화문', '방화셔터',
      '배관', '보일러', '온수기', '환기', '덕트', '승강기', '엘리베이터', '비계', '사다리',
      '콘크리트', '시멘트', '철근', '벽돌', '지붕', '기와', '합판',
    ],
  },
  {
    group: 'industrial',
    needles: [
      'machinery', 'machine tool', 'tool', 'tools', 'drill', 'grinder', 'saw', 'chainsaw', 'welding',
      'welder', 'generator', 'compressor', 'pump', 'hoist', 'winch', 'lift',
      'forklift', 'pallet', 'protective equipment', 'safety harness', 'harness',
      'gloves', 'goggles', 'respirator', 'industrial', 'workshop',
      'pressure washer', 'lawn mower', 'mower', 'floor jack', 'jack stand', 'hydraulic jack',
      '공구', '산업', '기계', '용접', '절단기', '드릴', '그라인더', '보호구', '안전모',
      '리프트', '발전기', '압축기', '작업대',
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
const compiledRules: Array<{ group: RecallGroupId; skipIf?: RegExp; patterns: Array<{ text: string; re?: RegExp }> }> =
  KEYWORD_RULES.map((rule) => ({
    group: rule.group,
    skipIf: rule.skipIf,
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
    if (rule.skipIf && rule.skipIf.test(text)) continue;
    for (const needle of rule.patterns) {
      if (needle.re ? needle.re.test(text) : text.includes(needle.text)) return rule.group;
    }
  }
  return null;
}

const CONSTRUCTION_RULE = compiledRules.find((rule) => rule.group === 'construction');

/** True when the text itself names a building product or building system. */
function matchesConstruction(text: string): boolean {
  if (!text.trim() || !CONSTRUCTION_RULE) return false;
  if (CONSTRUCTION_RULE.skipIf && CONSTRUCTION_RULE.skipIf.test(text)) return false;
  return CONSTRUCTION_RULE.patterns.some((needle) => (needle.re ? needle.re.test(text) : text.includes(needle.text)));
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
  }

  const fromCategory = categorySlug ? keywordGroup(categorySource.toLowerCase()) : null;
  // A category that names health, a vehicle or a child product outranks the
  // notice headline (a bone-cement spacer or a syringe pump with "guardrails"
  // is a medical device, not a building).
  if (fromCategory && (fromCategory === 'health' || fromCategory === 'kids' || fromCategory === 'auto')) {
    return fromCategory;
  }

  // A product the notice itself names as a building product outranks a broad
  // filing category matched only by a word: Health Canada files gas boilers and
  // smoke alarms under "Household items" or "Appliances", and a boiler or a
  // smoke alarm is a building system on either shelf. A category that names the
  // product type exactly (Toys, Climbing Equipment, Machinery) still decides
  // first, so a toy climbing ladder stays a toy.
  const constructionText = [
    record.product?.name || '',
    record.title || '',
    (record.product?.description || '').slice(0, 600),
  ]
    .join(' ')
    .toLowerCase();
  if (matchesConstruction(constructionText)) return 'construction';

  // A category that is not in the table still outranks the headline:
  // "Consumer product safety · Chemicals" must stay household chemicals even
  // when the notice title mentions a brake cleaner.
  if (fromCategory) return fromCategory;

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
