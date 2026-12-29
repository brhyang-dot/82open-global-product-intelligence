/**
 * Copy for the cross-border shopping hazard hub (`/direct-buy`, `/en/direct-buy`).
 *
 * Korean and English are authored; ja/zh/es/de render the English page with the
 * same note the recall statistics hub uses (`ENGLISH_ONLY_NOTE`). One
 * dictionary feeds the server-rendered body, the meta description and the
 * hydrated page so the three cannot drift apart.
 */
import type { UILanguage } from '../types';

export interface DirectBuyCopy {
  menuName: string;
  subtitle: string;
  eyebrow: string;
  indexTitle: string;
  indexPageTitle: string;
  indexDescription: string;
  summaryLine: string;
  chipPlatform: string;
  chipSubstance: string;
  chipCategory: string;
  chipAll: string;
  searchPlaceholder: string;
  tableCaption: string;
  thPlatform: string;
  thProduct: string;
  thSubstance: string;
  thMeasure: string;
  thAgency: string;
  thDate: string;
  thSource: string;
  sourceLink: string;
  howToReadTitle: string;
  howToRead: string[];
  thresholdTitle: string;
  thresholdBody: string;
  faqTitle: string;
  faq: Array<{ q: string; a: string }>;
  vowLine: string;
  vowLink: string;
  empty: string;
  totalLine: (n: number) => string;
  showingLine: (shown: number, total: number) => string;
  pagePrev: string;
  pageNext: string;
  hubBackToIndex: string;
  hubOthersTitle: string;
  platformHubTitle: (name: string) => string;
  platformHubLead: (name: string, n: number) => string;
  substanceHubTitle: (name: string) => string;
  substanceHubLead: (name: string, n: number) => string;
  categoryHubTitle: (name: string) => string;
  categoryHubLead: (name: string, n: number) => string;
  notesTitle: string;
  notes: string[];
  recallLink: string;
  statsLink: string;
  checkLink: string;
  /** Extra line for English pages about mixed-language Korean rows. */
  sourceLanguageNote: string;
  /** Language-scope toggle: English-language records only (n). */
  scopeEnglish: (n: number) => string;
  /** Language-scope toggle: include the Korean agency records (n). */
  scopeIncludeKorean: (n: number) => string;
  /** Badge on a Korean agency record shown in an English-language table. */
  koreanBadge: string;
  /** Summary of the folded original Korean record name. */
  originalNameLabel: string;
  /** Count line above the table: shown / matched / all / English-origin / Korean-agency. */
  scopeLine: (shown: number, matched: number, all: number, english: number, korean: number) => string;
}

const KO: DirectBuyCopy = {
  menuName: '직구 유해물질',
  subtitle: '사기 전 1초 체크',
  eyebrow: '직구 유해물질 · 사기 전 1초 체크',
  indexTitle: '해외직구 유해물질 — 사기 전 1초 체크',
  indexPageTitle: '해외직구 유해물질 | 테무·쉬인·알리 카드뮴·납·프탈레이트 검출 목록 | 82OPEN',
  indexDescription:
    '테무·쉬인·알리익스프레스에서 팔린 제품 가운데 국내외 기준을 넘은 유해물질(카드뮴·납·프탈레이트·폼알데하이드·니켈) 검출 결과를 플랫폼·품목·물질별 표로 정리했습니다. 서울시·기후에너지환경부·관세청·EU Safety Gate 공식 원문 링크 수록. 광고 없는 공익 자료.',
  summaryLine:
    '테무·쉬인·알리익스프레스에서 팔린 제품 가운데 국내 기준치를 넘은 유해물질이 검출된 결과를 플랫폼·제품·물질별로 모았습니다. 서울시·기후에너지환경부·관세청·EU Safety Gate 공식 원문 링크 포함.',
  chipPlatform: '플랫폼',
  chipSubstance: '물질',
  chipCategory: '품목',
  chipAll: '전체',
  searchPlaceholder: '플랫폼·품목·물질 검색 (예: 테무 반지 카드뮴)',
  tableCaption:
    '해외직구 제품 유해물질 검출 결과 — 플랫폼, 품목, 검출 물질, 기준치 대비 배수, 발표 기관, 발표일, 공식 원문 링크',
  thPlatform: '플랫폼',
  thProduct: '품목',
  thSubstance: '검출 물질',
  thMeasure: '기준치 대비 배수',
  thAgency: '발표 기관',
  thDate: '발표일',
  thSource: '공식 원문 링크',
  sourceLink: '원문 보기',
  howToReadTitle: '이 표를 읽는 법',
  howToRead: [
    '이 표는 공공기관이 공표한 해외직구 제품 안전성 검사 결과만 옮겼습니다. 82OPEN이 제품을 직접 검사하거나 기준을 새로 계산하지 않습니다.',
    '‘기준치 대비 배수’는 발표 기관이 밝힌 초과 배수입니다. 배수 대신 측정값만 공개되면 ‘원문 수치’로, 숫자가 없으면 ‘원문 확인’으로 표시합니다.',
    '플랫폼은 발표 기관이 밝힌 유통 경로(소비자24 ‘유통 플랫폼’, EU Safety Gate ‘onlineTraders’)만 표기합니다.',
    '같은 제품이라도 모델·로트·조사 시점에 따라 결과가 달라질 수 있으므로 각 행의 공식 원문 링크에서 확인하세요.',
    '이 페이지는 공익 목적의 참고 자료이며, 특정 플랫폼이나 제품의 안전을 보증하거나 광고하지 않습니다.',
  ],
  thresholdTitle: '기준치는 얼마예요?',
  thresholdBody:
    '제품군별 기준은 어린이제품 안전 특별법, 전기용품 및 생활용품 안전관리법, EU REACH 등 제품 종류에 따라 다릅니다. 예를 들어 어린이제품의 프탈레이트계 가소제는 총합 0.1% 이하로 정해져 있고, 서울시 조사 결과에도 “어린이제품 기준: 총합 0.1% 이하”라고 적혀 있습니다. 이 표에는 각 발표문에 적힌 기준과 수치를 그대로 담았습니다.',
  faqTitle: '자주 묻는 질문',
  faq: [
    {
      q: '테무·쉬인·알리익스프레스 제품은 안전한가요?',
      a: '일부 제품에서 국내외 기준을 넘는 유해물질이 확인돼 판매 중단·회수 조치가 내려진 사례가 있습니다. 이 표는 그중 공표된 검사 결과를 모은 것이며, 플랫폼 전체나 특정 제품의 안전을 보증하지 않습니다.',
    },
    {
      q: '‘기준치 대비 배수’는 무슨 뜻인가요?',
      a: '발표 기관이 공개한 기준 대비 초과 배수입니다. 예를 들어 ‘164.2배 수준’은 허용 기준의 약 164배가 검출됐다는 뜻입니다. 배수 없이 측정값만 공개된 경우에는 ‘원문 수치’로 표시합니다.',
    },
    {
      q: '표에 없는 제품은 안전한가요?',
      a: '아니요. 이 표에는 각 기관이 조사해 공표한 결과만 담겨 있습니다. 검사되지 않았거나 아직 발표되지 않은 제품은 표에 없을 수 있습니다.',
    },
    {
      q: '공식 원문은 어디에서 확인하나요?',
      a: '각 행의 ‘공식 원문 링크’가 소비자24 게시글이나 EU Safety Gate 공표 페이지로 연결됩니다. 원문에서 조사 기관, 기준, 조치 내용을 직접 확인하세요.',
    },
  ],
  vowLine:
    '이 표는 공공기관이 공표한 사실만 옮긴 공익 자료이며 광고가 아닙니다. 제품 안전 사실확인·피해 제보는 vow.ai.kr에서.',
  vowLink: 'vow.ai.kr 공익 확인·제보',
  empty: '아직 공개된 검사 결과가 없습니다.',
  totalLine: (n) => `유해물질 검출·검사 결과 ${n}건`,
  showingLine: (shown, total) => `최신 ${shown}건 표시 · 전체 ${total}건`,
  pagePrev: '이전',
  pageNext: '다음',
  hubBackToIndex: '해외직구 유해물질 전체 보기',
  hubOthersTitle: '다른 허브',
  platformHubTitle: (name) => `${name} 해외직구 유해물질 검출 목록`,
  platformHubLead: (name, n) =>
    `${name}에서 유통된 제품 가운데 국내외 기관이 유해물질 기준 초과를 발표한 결과 ${n}건을 모았습니다. 플랫폼·품목·검출 물질·기준치 대비 배수·발표 기관·발표일과 공식 원문 링크를 표로 확인하세요.`,
  substanceHubTitle: (name) => `해외직구 ${name} 검출 제품 목록`,
  substanceHubLead: (name, n) =>
    `테무·쉬인·알리익스프레스 등 해외직구 제품에서 ${name} 검출이 확인된 공표 결과 ${n}건을 모았습니다. 기준치 대비 배수 또는 원문 수치와 발표 기관·날짜, 공식 원문 링크를 함께 정리했습니다.`,
  categoryHubTitle: (name) => `해외직구 ${name} 유해물질 검출 목록`,
  categoryHubLead: (name, n) =>
    `해외직구 ${name} 제품 가운데 유해물질 기준 초과가 공표된 결과 ${n}건을 모았습니다. 어떤 플랫폼에서 팔린 어떤 제품인지, 기준치 대비 몇 배인지 표에서 확인하세요.`,
  notesTitle: '출처와 한계',
  notes: [
    '한국 자료: 소비자24 ‘해외직구 실태조사 및 점검 결과’ 게시판(서울시, 기후에너지환경부, 관세청, 국립전파연구원, 산업통상자원부 국가기술표준원).',
    '해외 자료: EU Safety Gate 주간 공표(제품의 온라인 판매처가 Amazon·AliExpress·eBay·Shein·Temu·Wish 등으로 명시되고 화학물질 위험이 확인된 건).',
    '표에 들어갈 조건: 화학물질(카드뮴·납·프탈레이트·폼알데하이드·니켈 등)이 확인된 결과만 수록합니다. 발표 기관이 유통 플랫폼 열을 두지 않은 오래된 게시글의 결과는 플랫폼을 ‘미표기’로 표시합니다.',
    '수집 시점 기준으로 게시된 자료이며, 이후 정정·추가 조사는 각 공식 원문에서 확인해야 합니다.',
  ],
  recallLink: '제품 리콜 전체 보기',
  statsLink: '리콜 통계',
  checkLink: '내 제품 리콜 확인',
  sourceLanguageNote: '',
  scopeEnglish: (n) => `영문 원문만 보기 (${n})`,
  scopeIncludeKorean: (n) => `소비자24 한국어 원문 포함 (${n})`,
  koreanBadge: '소비자24 한국어 원문',
  originalNameLabel: '원문 제품명',
  scopeLine: (shown, matched, all, english, korean) =>
    `${matched < all ? `조건 일치 ${matched}건 · ` : ''}전체 ${all}건(영문 원문 ${english}건 · 소비자24 한국어 원문 ${korean}건) 중 ${shown}건 표시`,
};

const EN: DirectBuyCopy = {
  menuName: 'Cross-Border Safety',
  subtitle: '1-Second Check Before You Buy',
  eyebrow: 'Cross-Border Safety · 1-Second Check Before You Buy',
  indexTitle: 'Hazardous substances in direct-buy products — check before you buy',
  indexPageTitle:
    'Hazardous substances in direct-buy products | Temu, Shein, AliExpress cadmium, lead & phthalate test results | 82OPEN',
  indexDescription:
    'Official inspection results of hazardous substances (cadmium, lead, phthalates, formaldehyde, nickel) found above limits in products sold via Temu, Shein, AliExpress and other cross-border marketplaces, with source links to Seoul, Korea’s ministries and EU Safety Gate. Ad-free public reference.',
  summaryLine:
    'Official cross-border product test results where hazardous substances exceeded local limits, arranged by platform, product and substance — with links to the original Seoul, Korean ministry and EU Safety Gate notices.',
  chipPlatform: 'Platform',
  chipSubstance: 'Substance',
  chipCategory: 'Category',
  chipAll: 'All',
  searchPlaceholder: 'Search platform, product or substance (e.g. Temu ring cadmium)',
  tableCaption:
    'Hazardous substances in direct-buy products — platform, product, substance, multiple of limit, agency, date, official source link',
  thPlatform: 'Platform',
  thProduct: 'Product',
  thSubstance: 'Substance found',
  thMeasure: 'Multiple of limit / source value',
  thAgency: 'Published by',
  thDate: 'Date',
  thSource: 'Official source',
  sourceLink: 'Open source',
  howToReadTitle: 'How to read this table',
  howToRead: [
    'This table restates only inspection results published by public authorities. 82OPEN does not test products or recalculate any limit.',
    '“Multiple of limit” is the excess factor the authority published. When only a measured value is given, the cell shows the source value; when there is no number, it says “See source”.',
    'The platform column carries only the sales channel the authority named (the “sales platform” column on Korea’s Consumer24 board, EU Safety Gate “onlineTraders”).',
    'Results can differ by model, batch and test date, so check the official source linked in each row.',
    'This is an ad-free public reference; it does not certify any marketplace or product as safe.',
  ],
  thresholdTitle: 'What are the limits?',
  thresholdBody:
    'Limits depend on the product group and the law that applies — Korea’s Safety Special Act on Children’s Products, the Electrical and Household Products Safety Control Act, or EU REACH. For example, phthalate plasticisers in children’s products are limited to 0.1% in total, as the Seoul inspection results state (“children’s product limit: 0.1% total”). This table quotes the limits and values exactly as published in each notice.',
  faqTitle: 'Frequently asked questions',
  faq: [
    {
      q: 'Are Temu, Shein and AliExpress products safe?',
      a: 'Some products have been found to exceed local or EU limits and were withdrawn or recalled. This table collects the published test results; it does not guarantee that a whole marketplace or a particular product is safe.',
    },
    {
      q: 'What does “multiple of limit” mean?',
      a: 'It is the excess factor published by the authority. “164.2× the limit” means about 164 times the permitted level was measured. When only a measured value is published, the cell shows the source value instead.',
    },
    {
      q: 'Does a product not in this table mean it is safe?',
      a: 'No. The table carries only results that authorities have tested and published. Untested products, or results not yet announced, may not appear here.',
    },
    {
      q: 'Where can I read the official notice?',
      a: 'The “Official source” link in each row opens the original Consumer24 notice (Korea) or the EU Safety Gate alert, where the agency, limit and measures can be checked directly.',
    },
  ],
  vowLine:
    'This table restates facts published by public authorities and is not advertising. For fact-checking or to report product-safety harm, see vow.ai.kr.',
  vowLink: 'vow.ai.kr — public-interest fact check & tip-off',
  empty: 'No published inspection results yet.',
  totalLine: (n) => `${n} hazard test results`,
  showingLine: (shown, total) => `latest ${shown} shown · ${total} in total`,
  pagePrev: 'Previous',
  pageNext: 'Next',
  hubBackToIndex: 'See all cross-border hazard results',
  hubOthersTitle: 'Other hubs',
  platformHubTitle: (name) => `${name} direct-buy hazardous substance results`,
  platformHubLead: (name, n) =>
    `${n} published results where authorities found hazardous substances above limits in products sold via ${name}. Platform, product, substance, multiple of limit, agency, date and the official source link are in the table below.`,
  substanceHubTitle: (name) => `${name} found in direct-buy products`,
  substanceHubLead: (name, n) =>
    `${n} published results where ${name} was found in products sold via Temu, Shein, AliExpress and other cross-border marketplaces, with the multiple of limit or source value, agency, date and official source link.`,
  categoryHubTitle: (name) => `Hazardous substances in direct-buy ${name}`,
  categoryHubLead: (name, n) =>
    `${n} published results where hazardous substances exceeded limits in ${name} sold through cross-border shopping, with platform, product, limit multiple and official source.`,
  notesTitle: 'Sources and limits',
  notes: [
    'Korea: the Consumer24 “Cross-border shopping inspection results” board (Seoul Metropolitan Government, Ministry of Climate, Energy and Environment, Korea Customs Service, National Radio Research Agency, KATS/MOTIE).',
    'EU: EU Safety Gate weekly alerts whose online traders name Amazon, AliExpress, eBay, Shein, Temu, Wish or similar and whose hazard is chemical.',
    'Inclusion rule: the result involves a chemical substance (cadmium, lead, phthalates, formaldehyde, nickel, etc.). When an older notice has no sales-platform column, the Platform cell says “Not stated”.',
    'As published at the time of collection; later corrections or follow-up tests are found in the official sources.',
  ],
  recallLink: 'All product recalls',
  statsLink: 'Recall statistics',
  checkLink: 'Check my product for recalls',
  sourceLanguageNote:
    'English-language records (EU Safety Gate) are listed first. Korean agency records (Consumer24) show an English item name; the original Korean product name is folded into a collapsible line.',
  scopeEnglish: (n) => `English-language records only (${n})`,
  scopeIncludeKorean: (n) => `Include Korean agency records (${n})`,
  koreanBadge: 'Korean official record',
  originalNameLabel: 'Original Korean name',
  scopeLine: (shown, matched, all, english, korean) =>
    `${shown} shown of ${matched} · ${all} results in total: ${english} from English-language sources and ${korean} Korean agency records (Consumer24)`,
};

const COPY: Record<UILanguage, DirectBuyCopy> = {
  ko: KO,
  en: EN,
  ja: EN,
  zh: EN,
  es: EN,
  de: EN,
};

export function directBuyCopy(lang: UILanguage): DirectBuyCopy {
  return COPY[lang];
}

export function isKoreanDirectBuy(lang: UILanguage): boolean {
  return lang === 'ko';
}
