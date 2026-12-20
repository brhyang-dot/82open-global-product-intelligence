/**
 * Copy for the two P1 pages — the recall statistics hub and the "is my product
 * recalled" tool.
 *
 * Korean and English are the languages this site writes and checks, so both are
 * authored here and the ja/zh/es/de routes show the English page with one line
 * saying so (the same policy the alert pages follow: an unauthored translation is
 * not presented as a translation). One dictionary, so the server-rendered body,
 * the meta description and the hydrated page cannot drift apart.
 */
import type { UILanguage } from '../types';

export interface P1Copy {
  /* Statistics hub */
  statsEyebrow: string;
  statsTitle: string;
  statsPageTitle: string;
  statsDescription: string;
  statsIntro: string;
  statsTotal: string;
  statsSources: string;
  statsSourcesNote: string;
  statsHazards: string;
  statsHazardsNote: string;
  statsHazardsUnstated: (n: number) => string;
  statsCategories: string;
  statsCategoriesNote: string;
  statsRecallTypes: string;
  statsRecallTypesNote: string;
  statsCountries: string;
  statsCountriesNote: string;
  statsOrigins: string;
  statsOriginsNote: string;
  statsOriginsUnstated: (n: number) => string;
  statsBrands: string;
  statsBrandsNote: (total: number) => string;
  statsMonths: string;
  statsMonthsNote: string;
  statsDays: string;
  statsDaysNote: string;
  statsIdentifiers: string;
  statsModels: string;
  statsBarcodes: string;
  statsMatched: string;
  statsMatchedNote: string;
  statsLatest: string;
  statsRange: string;
  statsAsOf: string;
  statsMethodTitle: string;
  statsMethod: string[];
  statsLimitsTitle: string;
  statsLimits: string[];
  statsGoCheck: string;
  statsGoRecall: string;
  statsShareLine: (total: number, from: string, to: string) => string;
  statsEmpty: string;

  /* Recall check tool */
  checkEyebrow: string;
  checkTitle: string;
  checkPageTitle: string;
  checkDescription: string;
  checkIntro: string;
  checkPlaceholder: string;
  checkLabel: string;
  checkButton: string;
  checkExamplesTitle: string;
  checkExamples: Array<{ label: string; value: string }>;
  checkLoading: string;
  checkStateMatch: string;
  checkStateSimilar: string;
  checkStateNone: string;
  checkMatchBody: (n: number) => string;
  checkSimilarBody: (n: number) => string;
  checkNoneBody: (checkedAt: string, total: number, latest: string) => string;
  checkNoneNext: string;
  checkReason: { gtin: string; model: string; brand: string; name: string; text: string };
  checkHitOriginal: string;
  checkHitDetail: string;
  checkHitModel: string;
  checkHitBarcode: string;
  checkHitBrand: string;
  checkHitPublished: string;
  checkHitSource: string;
  checkCheckedAt: string;
  checkDatasetLine: (total: number, latest: string) => string;
  checkAgenciesTitle: string;
  checkAgencyLine: (count: number) => string;
  checkDisclaimer: string;
  checkGuideTitle: string;
  checkGuide: string[];
  checkClear: string;
  checkErrorEmpty: string;
  checkErrorShort: string;
  checkErrorFailed: string;
  checkSearchInRecall: string;
  checkGoStats: string;
  checkGtinNote: string;
  checkShareHint: string;
}

const KO: P1Copy = {
  statsEyebrow: '82OPEN 공익 데이터 허브',
  statsTitle: '세계 제품 리콜 통계',
  statsPageTitle: '세계 제품 리콜 통계 — 출처·위해유형·국가·공표 추이 | 82OPEN',
  statsDescription:
    'EU Safety Gate·미국 CPSC·미국 NHTSA·캐나다 보건부·영국 OPSS·한국 제품안전정보센터·국토교통부 자동차리콜센터·openFDA가 공표한 제품 리콜을 82OPEN이 집계했습니다. 제품군별·출처별·위해유형별·통지국·원산지·주요 브랜드와 공표 추이를 수치와 막대로 보여주고, 확인 기준일과 데이터의 한계를 함께 밝힙니다.',
  statsIntro:
    '이 숫자들은 82OPEN이 수집한 공식 공표 기록을 82OPEN이 직접 세어 만든 것입니다. 원문을 그대로 옮긴 것이 아니라 집계한 값이므로, 같은 데이터에서 이 페이지에만 있는 정보를 보실 수 있습니다. 모든 수치는 공표일 기준이며, 페이지 아래에 집계 기준일과 데이터의 한계를 적어 두었습니다.',
  statsTotal: '수집된 공식 공표',
  statsSources: '출처(공표 기관)',
  statsSourcesNote: '공표 기관별 건수입니다. 기관 이름을 누르면 해당 기관의 공식 조회 화면으로 이동합니다.',
  statsHazards: '위해유형 분포',
  statsHazardsNote:
    '한 레코드가 여러 위해유형을 함께 공표하면 각 유형에 모두 세었습니다. ‘Injuries’·‘Injury’, ‘Burn’·‘Burns’처럼 표기만 다른 값은 하나로 묶었습니다.',
  statsHazardsUnstated: (n) => `${n}건은 원문에 위해유형이 기재되지 않았습니다.`,
  statsCategories: '제품군 분포 — 가격대 불문 실사용 분류',
  statsCategoriesNote:
    '여덟 공표 기관이 저마다 다른 분류 체계를 쓰므로, 82OPEN이 원문의 분류·제품명·설명만으로 자동차·모빌리티, 가전·디지털, 생활·가정, 건축자재·설비, 어린이·유아, 식품·의약·화장품, 산업·공구, 스포츠·레저·패션, 기타 9개 제품군에 하나씩 배정했습니다(규칙 기반 분류). 건축자재·설비는 보일러·온수기·열펌프, 화재감지기·스프링클러, 분전반·차단기, 단열재·외장재·석고보드, 배관·창호·사다리처럼 건물에 설치되거나 시공에 쓰이는 제품을 모읍니다. 항목을 누르면 해당 제품군의 리콜 목록으로 이동합니다. 한국 공표의 리콜 유형은 아래에 따로 세었습니다.',
  statsRecallTypes: '한국 공표의 리콜 유형',
  statsRecallTypesNote:
    '한국 제품안전정보센터는 제품 분류 대신 "명령에 따른 리콜"·"자발적 리콜" 같은 유형을 공표합니다. 두 값을 한 표에 섞으면 없는 분류를 만드는 셈이라 나누어 표시합니다.',
  statsCountries: '통지국(공표 국가) 상위',
  statsCountriesNote:
    '리콜을 공표한 감독기관의 국가입니다. 소비자가 제품을 어디서 샀는지와는 다를 수 있습니다.',
  statsOrigins: '원산지 상위',
  statsOriginsNote:
    '공표 원문이 밝힌 제조 국가입니다. 여러 국가를 함께 적은 원문은 "복수 국가"로 한 번만 세었습니다.',
  statsOriginsUnstated: (n) => `${n}건은 원문에 원산지가 없습니다.`,
  statsBrands: '주요 브랜드',
  statsBrandsNote: (total) =>
    `전체 ${total}개 브랜드 중 건수 상위입니다. 3건 이상인 브랜드는 브랜드별 리콜 목록으로 이어집니다.`,
  statsMonths: '월별 공표 건수(최근 6개월)',
  statsMonthsNote:
    '82OPEN 수집은 최근 공표분부터 매일 늘어납니다. 수집을 시작하기 전 달은 0으로 표시되며, 앞으로 이 막대가 채워집니다.',
  statsDays: '최근 14일 공표 건수',
  statsDaysNote: '공표일별 건수입니다. 주말에는 공표가 줄어드는 경향이 그대로 보입니다.',
  statsIdentifiers: '식별자 보유 현황',
  statsModels: '모델번호가 있는 레코드',
  statsBarcodes: '바코드(GTIN)가 있는 레코드',
  statsMatched: '82OPEN 도감과 연결된 리콜',
  statsMatchedNote: '같은 식별자로 제품 도감과 이어진 리콜입니다. 연결이 늘어날수록 교차 확인이 강해집니다.',
  statsLatest: '최근 공표일',
  statsRange: '공표일 범위',
  statsAsOf: '집계 기준',
  statsMethodTitle: '어떻게 세었나',
  statsMethod: [
    '수집: EU Safety Gate, 미국 CPSC, 미국 NHTSA(자동차·타이어·카시트·부품), 캐나다 보건부, 영국 OPSS, 한국 제품안전정보센터, 국토교통부 자동차리콜센터, openFDA(의료기기·식품)가 공표한 리콜을 최근 공표분부터 매일 수집합니다.',
    '제품군: 공표 기관의 분류·제품명·설명을 규칙으로 9개 제품군에 배정합니다. 한 레코드는 하나의 제품군에만 속합니다.',
    '집계: 원문 레코드를 그대로 세지 않고, 위해유형·국가·분류 표기를 정규화해 같은 값을 하나로 묶었습니다. 한 레코드가 여러 위해유형을 가지면 각 유형에 한 번씩 셉니다.',
    '갱신: 이 페이지는 요청 시점에 수집된 레코드로 계산하며, 원문 공표가 추가되면 다음 요청부터 반영됩니다.',
    '원문: 각 수치에서 리콜 목록으로 이동해 근거 레코드와 공표 기관 원문 링크를 직접 확인하실 수 있습니다.',
  ],
  statsLimitsTitle: '데이터의 한계',
  statsLimits: [
    '이 통계는 82OPEN이 수집한 공표 기록의 집계이며, 공표 기관의 전체 데이터베이스가 아닙니다. 수집 범위 밖의 리콜은 포함되지 않습니다.',
    '건수는 제품·사건 단위가 아니라 공표 레코드 단위입니다. 같은 사안을 여러 기관이 공표하면 각각 셉니다.',
    '원문이 값을 주지 않은 항목(위해유형·원산지·바코드)은 추정하지 않고 "미기재"로 남깁니다.',
    'AI 번역 초안은 집계에 쓰지 않습니다. 수치는 원문 레코드에서 직접 계산합니다.',
  ],
  statsGoCheck: '내 제품 리콜 확인하기',
  statsGoRecall: '리콜 원문 목록 보기',
  statsShareLine: (total, from, to) => `${from} ~ ${to} 공표 ${total}건 기준`,
  statsEmpty: '아직 집계할 리콜 레코드가 없습니다.',

  checkEyebrow: '내 제품 리콜 확인',
  checkTitle: '내 제품 리콜 확인',
  checkPageTitle: '내 제품 리콜 확인 — 모델번호·바코드·브랜드로 공식 공표 조회 | 82OPEN',
  checkDescription:
    '모델번호·바코드(GTIN)·브랜드·제품명을 넣으면 82OPEN이 수집한 공식 리콜 공표 전체와 즉시 대조해 일치·유사 항목 또는 "공식 기록에서 일치 항목 없음"을 알려 드립니다. 확인 기준일과 대상 기관을 함께 표시합니다.',
  checkIntro:
    '제품에 인쇄된 모델번호나 바코드, 브랜드 이름을 그대로 넣어 보세요. 82OPEN이 수집한 공표 기록 전체와 비교해 일치하는 리콜이 있는지, 위해 내용과 공표일, 공식 원문 링크까지 바로 보여 드립니다.',
  checkPlaceholder: '예: ZP4620 · 4547648405829 · Peggy Sage · 마사지건',
  checkLabel: '모델번호 · 바코드 · 브랜드 · 제품명',
  checkButton: '확인',
  checkExamplesTitle: '이렇게 넣어 보세요',
  checkExamples: [
    { label: '모델번호', value: 'ZP4620' },
    { label: '브랜드', value: 'Peggy Sage' },
    { label: '제품명', value: 'motorcycle helmet' },
  ],
  checkLoading: '공표 기록과 대조하는 중…',
  checkStateMatch: '일치하는 리콜이 있습니다',
  checkStateSimilar: '비슷한 항목이 있습니다 — 모델번호·바코드를 함께 확인하세요',
  checkStateNone: '현재 등록된 공식 리콜 기록에서 일치 항목이 없습니다',
  checkMatchBody: (n) => `입력하신 식별자와 일치하는 공표 ${n}건을 찾았습니다. 아래에서 위해 내용과 공표일을 확인하고, 원문 링크로 공표 기관의 기록을 직접 확인하세요.`,
  checkSimilarBody: (n) =>
    `정확히 같은 값은 아니지만 관련 가능성이 있는 공표 ${n}건입니다. 브랜드만 같거나 제품명이 비슷한 경우가 많으니, 제품 라벨의 모델번호와 바코드를 함께 대조해 주세요.`,
  checkNoneBody: (checkedAt, total, latest) =>
    `확인 기준일 ${checkedAt}까지 82OPEN이 수집한 공식 공표 ${total}건(최근 공표일 ${latest})과 대조했으나, 입력하신 값과 일치하는 항목이 없습니다. 이는 ‘안전하다’는 뜻이 아니라 ‘우리가 수집한 기록에 없다’는 뜻입니다. 아래 대상 기관에서 직접 확인하시길 권합니다.`,
  checkNoneNext:
    '모델번호의 띄어쓰기·하이픈을 바꾸어 다시 확인하거나, 브랜드 이름만으로 넣어 보세요. 바코드는 8·12·13·14자리 숫자입니다.',
  checkReason: {
    gtin: '바코드 일치',
    model: '모델번호 일치',
    brand: '브랜드 일치',
    name: '제품명 일치',
    text: '본문에 입력값 포함',
  },
  checkHitOriginal: '공식 원문',
  checkHitDetail: '리콜 상세',
  checkHitModel: '모델',
  checkHitBarcode: '바코드',
  checkHitBrand: '브랜드',
  checkHitPublished: '공표일',
  checkHitSource: '출처',
  checkCheckedAt: '확인 시각',
  checkDatasetLine: (total, latest) => `대조 대상: 82OPEN 수집 공표 ${total}건 · 최근 공표일 ${latest}`,
  checkAgenciesTitle: '대상 기관',
  checkAgencyLine: (count) => `${count}건 수집`,
  checkDisclaimer:
    '이 도구는 82OPEN이 수집한 공식 공표 기록과의 대조 결과이며, 공표 기관의 전체 데이터베이스를 실시간 조회한 것이 아닙니다. 최종 판단은 공표 기관의 원문과 제조사 안내로 확인하세요. 82OPEN은 이 결과로 안전 여부를 보증하지 않습니다.',
  checkGuideTitle: '확인 요령',
  checkGuide: [
    '모델번호는 제품 라벨·명판·배터리 칸 안쪽에 인쇄된 값을 그대로 넣으세요. 판매 페이지의 이름과 다를 수 있습니다.',
    '바코드는 포장의 막대 아래 숫자 전체(8·12·13·14자리)입니다. 앞자리 0은 생략하지 마세요.',
    '브랜드는 제품에 표기된 그대로 넣으세요(예: ‘(주)제스파’, ‘Peggy Sage’). 수입사 이름과 다를 수 있습니다.',
    '같은 모델이라도 배치·생산번호에 따라 대상이 다를 수 있습니다. 상세 페이지의 배치번호 항목을 함께 보세요.',
    '일치 항목이 없어도 공표 기관의 최신 공표를 직접 확인하시길 권합니다. 수집은 매일 갱신되지만 공표 직후에는 시차가 있습니다.',
  ],
  checkClear: '지우기',
  checkErrorEmpty: '모델번호·바코드·브랜드·제품명 중 하나를 입력해 주세요.',
  checkErrorShort: '두 글자 이상 입력해 주세요.',
  checkErrorFailed: '대조 중 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.',
  checkSearchInRecall: '리콜 목록에서 직접 검색',
  checkGoStats: '리콜 통계 보기',
  checkGtinNote: '바코드로 인식해 대조했습니다.',
  checkShareHint: '이 주소를 복사하면 같은 결과를 다시 열 수 있습니다.',
};

const EN: P1Copy = {
  statsEyebrow: '82OPEN public data hub',
  statsTitle: 'Global product recall statistics',
  statsPageTitle: 'Global product recall statistics — sources, hazards, countries and trend | 82OPEN',
  statsDescription:
    '82OPEN counts the product recalls published by the EU Safety Gate, US CPSC, US NHTSA, Health Canada, UK OPSS, Korea’s product safety centre, Korea’s auto recall centre and openFDA: by product group, source, hazard, notifying country, country of origin, brand and publication date, with the counting date and the limits of the data stated on the page.',
  statsIntro:
    'These numbers are counted by 82OPEN from the official notices it has collected — not copied from the source feed, but added up here. That is what makes this page carry information the source list does not. Everything is counted by publication date, and the counting date and the limits of the data are stated below.',
  statsTotal: 'Official notices collected',
  statsSources: 'Sources (publishing authorities)',
  statsSourcesNote: 'Alerts per authority. The authority name opens its own public search.',
  statsHazards: 'Hazard distribution',
  statsHazardsNote:
    'A notice that publishes several hazards is counted once under each. Spellings of the same hazard ("Injuries"/"Injury", "Burn"/"Burns") are merged.',
  statsHazardsUnstated: (n) => `${n} notices state no hazard word in the source.`,
  statsCategories: 'Product groups — everyday essentials at any price point',
  statsCategoriesNote:
    'The eight authorities each use their own taxonomy, so 82OPEN assigns every record to one of nine product groups — automotive & mobility, appliances & electronics, home & living, building & construction, children & baby, food, drugs & cosmetics, industrial & tools, sports, leisure & fashion, other — from the published category, product name and description alone (rule-based). Building & construction gathers what is built in or used on a building site: boilers, water heaters and heat pumps, smoke detectors and sprinklers, electrical panels and circuit breakers, insulation, façade and gypsum board, plumbing, doors and windows, ladders. Selecting a row opens that group’s recall list. The Korean recall type is still counted separately below.',
  statsRecallTypes: 'Recall types published by Korea',
  statsRecallTypesNote:
    'Korea’s product safety centre publishes "recall ordered by the authority" or "voluntary recall" where the EU and US publish a product category. Mixing the two would invent a category, so they are shown apart.',
  statsCountries: 'Notifying countries (top)',
  statsCountriesNote: 'The country of the authority that published the alert, which may differ from where the product was bought.',
  statsOrigins: 'Countries of origin (top)',
  statsOriginsNote: 'The manufacturing country the notice states. A notice naming several countries is counted once as "multiple".',
  statsOriginsUnstated: (n) => `${n} notices state no country of origin.`,
  statsBrands: 'Leading brands',
  statsBrandsNote: (total) =>
    `Top brands by number of alerts out of ${total}. A brand with three or more alerts links to its own list.`,
  statsMonths: 'Alerts per month (last 6 months)',
  statsMonthsNote:
    'Collection grows every day from the most recent publications. Months before collection began show zero, and will fill as the archive grows.',
  statsDays: 'Alerts per day (last 14 days)',
  statsDaysNote: 'Counted by publication date; the weekend dip in publications is visible as published.',
  statsIdentifiers: 'Identifiers present',
  statsModels: 'Notices with a model number',
  statsBarcodes: 'Notices with a barcode (GTIN)',
  statsMatched: 'Alerts joined to an 82OPEN dossier',
  statsMatchedNote: 'Alerts matched to a product dossier on the same identifier. More joins make cross-checking stronger.',
  statsLatest: 'Latest publication',
  statsRange: 'Publication range',
  statsAsOf: 'Counted at',
  statsMethodTitle: 'How these numbers are made',
  statsMethod: [
    'Collection: recalls published by the EU Safety Gate, US CPSC, US NHTSA (vehicles, tires, car seats, equipment), Health Canada, UK OPSS, Korea’s product safety centre, Korea’s auto recall centre and openFDA (medical devices, food), collected daily from the most recent publications.',
    'Product group: the published category, product name and description are mapped to one of nine groups by rule. Each record belongs to one group only.',
    'Counting: hazard, country and category spellings are normalized before counting, so one value is one row. A notice with several hazards is counted once under each.',
    'Updates: the page is computed from the records held when it is requested; a newly published notice appears on the next request.',
    'Sources: every figure links to the alert list, where the underlying record and the authority’s original notice are one click away.',
  ],
  statsLimitsTitle: 'Limits of this data',
  statsLimits: [
    'These are counts of the notices 82OPEN has collected, not of an authority’s whole database. Alerts outside the collection window are not included.',
    'A count is one published notice, not one product or one incident. When several authorities publish the same case, each is counted.',
    'Where the source gives no value (hazard, origin, barcode), it is left as "not stated" rather than estimated.',
    'Machine-translation drafts are never counted. Every figure is computed from the source record.',
  ],
  statsGoCheck: 'Check my product',
  statsGoRecall: 'Read the recall list',
  statsShareLine: (total, from, to) => `${total} notices published ${from} – ${to}`,
  statsEmpty: 'There are no recall records to count yet.',

  checkEyebrow: 'Is my product recalled?',
  checkTitle: 'Check my product',
  checkPageTitle: 'Check my product — search official recalls by model, barcode or brand | 82OPEN',
  checkDescription:
    'Type a model number, barcode (GTIN), brand or product name and 82OPEN compares it with every official recall notice it has collected, answering with matching or similar alerts — or that nothing in the collected official record matches, with the date and authorities stated.',
  checkIntro:
    'Type the model number or barcode printed on the product, or the brand name, exactly as it appears. 82OPEN compares it with every notice it has collected and shows any matching recall with its hazard, publication date and a link to the official source.',
  checkPlaceholder: 'e.g. ZP4620 · 4547648405829 · Peggy Sage · motorcycle helmet',
  checkLabel: 'Model number · barcode · brand · product name',
  checkButton: 'Check',
  checkExamplesTitle: 'Try one of these',
  checkExamples: [
    { label: 'Model number', value: 'ZP4620' },
    { label: 'Brand', value: 'Peggy Sage' },
    { label: 'Product name', value: 'motorcycle helmet' },
  ],
  checkLoading: 'Comparing with the collected notices…',
  checkStateMatch: 'A matching recall exists',
  checkStateSimilar: 'Similar items found — compare the model number and barcode',
  checkStateNone: 'No match in the official recalls collected so far',
  checkMatchBody: (n) =>
    `Found ${n} published notice${n === 1 ? '' : 's'} matching the identifier you typed. Read the hazard and publication date below, then open the official link to see the authority’s own record.`,
  checkSimilarBody: (n) =>
    `${n} notice${n === 1 ? '' : 's'} are related but not an exact match — often the same brand or a similar product name. Compare the model number and barcode printed on your product.`,
  checkNoneBody: (checkedAt, total, latest) =>
    `Compared on ${checkedAt} with the ${total} official notices 82OPEN has collected (latest publication ${latest}); nothing matched the value you typed. That means "not in the record we hold", not "safe". Please check the authorities below directly.`,
  checkNoneNext:
    'Try the model number with different spacing or hyphens, or the brand name alone. A barcode is 8, 12, 13 or 14 digits.',
  checkReason: {
    gtin: 'Barcode match',
    model: 'Model number match',
    brand: 'Brand match',
    name: 'Product name match',
    text: 'Value appears in the notice',
  },
  checkHitOriginal: 'Official source',
  checkHitDetail: 'Recall detail',
  checkHitModel: 'Model',
  checkHitBarcode: 'Barcode',
  checkHitBrand: 'Brand',
  checkHitPublished: 'Published',
  checkHitSource: 'Source',
  checkCheckedAt: 'Checked at',
  checkDatasetLine: (total, latest) => `Compared with ${total} collected notices · latest publication ${latest}`,
  checkAgenciesTitle: 'Authorities covered',
  checkAgencyLine: (count) => `${count} collected`,
  checkDisclaimer:
    'This is a comparison against the official notices 82OPEN has collected, not a live query of each authority’s database. Confirm the final answer in the authority’s notice and the manufacturer’s guidance. 82OPEN does not certify that any product is safe.',
  checkGuideTitle: 'How to read your label',
  checkGuide: [
    'Use the model number printed on the product label, nameplate or inside the battery compartment — it can differ from the name on a sales page.',
    'A barcode is the whole number under the bars (8, 12, 13 or 14 digits). Do not drop a leading zero.',
    'Type the brand as printed on the product (e.g. "Peggy Sage"); the importer may be named differently.',
    'The same model can differ by batch or serial number. Check the batch field on the alert page as well.',
    'Even with no match here, check the authority’s latest notices: this archive updates daily but lags a fresh publication.',
  ],
  checkClear: 'Clear',
  checkErrorEmpty: 'Enter a model number, barcode, brand or product name.',
  checkErrorShort: 'Enter at least two characters.',
  checkErrorFailed: 'The comparison failed. Please try again in a moment.',
  checkSearchInRecall: 'Search the recall list directly',
  checkGoStats: 'See the recall statistics',
  checkGtinNote: 'Read as a barcode and compared as digits.',
  checkShareHint: 'Copy this address to reopen the same result.',
};

export const P1_COPY: Record<UILanguage, P1Copy> = {
  ko: KO,
  en: EN,
  ja: EN,
  zh: EN,
  es: EN,
  de: EN,
};

/** Languages whose page is shown in English for now, with a line saying so. */
export const ENGLISH_ONLY_NOTE: Record<UILanguage, string> = {
  ko: '',
  en: '',
  ja: 'このページは現在、韓国語と英語で提供しています。以下は英語版です。',
  zh: '此页面目前提供韩语和英语版本，以下为英文版。',
  es: 'Esta página está disponible por ahora en coreano e inglés; se muestra la versión en inglés.',
  de: 'Diese Seite gibt es derzeit auf Koreanisch und Englisch; hier wird die englische Fassung gezeigt.',
};

export function p1Copy(lang: UILanguage): P1Copy {
  return P1_COPY[lang];
}
