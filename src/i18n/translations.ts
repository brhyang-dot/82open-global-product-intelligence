import { InformationStatus, ProductCategory, UILanguage } from '../types';

export const CATEGORY_LABELS: Record<ProductCategory, { ko: string; en: string; descKo: string; descEn: string }> = {
  industrial_components: {
    ko: '산업용 부품·장비',
    en: 'Industrial Components',
    descKo: '센서, 밸브, PLC, 인버터 등 자동화 및 제어 장치의 공식 사양과 오류 코드',
    descEn: 'Official specs, wiring precautions, and error codes for sensors, valves, PLCs, and drives.'
  },
  electronics_instruments: {
    ko: '전자·계측 장비',
    en: 'Electronics & Instruments',
    descKo: '멀티미터, 오실로스코프 등 전기·전자 계측기기의 정밀 사양서와 안전 등급',
    descEn: 'Safety ratings, calibration notes, and user manuals for multimeters and oscilloscopes.'
  },
  tools_maintenance: {
    ko: '공구·설치·유지관리',
    en: 'Tools & Maintenance',
    descKo: '전동공구, 레이저 레벨기 등 현장 작업 장비의 국가별 모델 호환 및 부품도',
    descEn: 'Regional SKU cross-references, torque ratings, and exploded spare-parts diagrams.'
  },
  repair_parts: {
    ko: '수리·교체 부품',
    en: 'Repair & Replacement Parts',
    descKo: '베어링, 스위칭 파워, 냉각팬 등 규격 부품의 치수, 하중, 핀배열 대조 정보',
    descEn: 'Metric dimensions, load ratings, and pinouts for bearings, PSUs, and replacement fans.'
  },
  it_digital: {
    ko: 'IT·디지털',
    en: 'IT & Digital',
    descKo: '헤드폰, 마우스, SSD, 충전기 등 일상 IT 기기의 공식 모델번호·사양·매뉴얼',
    descEn: 'Official model numbers, specs and manuals for everyday IT gear such as headphones, mice, SSDs and chargers.'
  },
  home_appliance: {
    ko: '생활·가전',
    en: 'Home & Appliances',
    descKo: '청소기, 로봇청소기 등 생활가전의 흡입력·사용시간·소모품 규격과 오류 코드',
    descEn: 'Suction, run time, consumable specs and error codes for vacuum cleaners and home appliances.'
  }
};

export const STATUS_LABELS: Record<
  InformationStatus,
  { ko: string; en: string; tone: 'emerald' | 'sky' | 'slate' | 'amber' | 'rose' }
> = {
  manufacturer_provided: {
    ko: '제조사 제공',
    en: 'Manufacturer Provided',
    tone: 'emerald'
  },
  official_verified: {
    ko: '공식 출처 확인',
    en: 'Official Source Confirmed',
    tone: 'sky'
  },
  public_source: {
    ko: '공개 출처',
    en: 'Public Source',
    tone: 'slate'
  },
  community_reported: {
    ko: '사용자 제보',
    en: 'Community Contributed',
    tone: 'amber'
  },
  unverified: {
    ko: '미확인',
    en: 'Unverified',
    tone: 'rose'
  }
};

export const UI_COPY: Record<UILanguage, {
  navCatalog: string;
  navSubmit: string;
  navCompare: string;
  navMethodology: string;
  ctaSubmit: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  searchButton: string;
  clearSearch: string;
  allCategories: string;
  allStatuses: string;
  manualRequiredOnly: string;
  signIn: string;
  signOut: string;
  savedCount: string;
  savedOnly: string;
  resultsCount: string;
  compareSelected: string;
  viewDossier: string;
  noResultsTitle: string;
  noResultsDesc: string;
  resetFilters: string;
  officialPage: string;
  manualsAndDocs: string;
  specsTable: string;
  identityGraph: string;
  provenanceSection: string;
  aiTranslationNotice: string;
  safetyTranslationWarning: string;
  askAiTitle: string;
  askAiPlaceholder: string;
  askAiSubmit: string;
  askAiDisclaimer: string;
  reportErrorBtn: string;
  claimOwnershipBtn: string;
  qrShareBtn: string;
  exportJsonBtn: string;
  bookmarkBtn: string;
  bookmarkedBtn: string;
  compareAddBtn: string;
  compareAddedBtn: string;
  correctionLogTitle: string;
  errorCodesTitle: string;
}> = {
  ko: {
    navCatalog: '제품 도감',
    navSubmit: '자료 가져오기',
    navCompare: '모델 비교',
    navMethodology: '검증 원칙',
    ctaSubmit: '자료 제출',
    heroEyebrow: 'Open Global Product Intelligence · 무료 공익 플랫폼',
    heroTitle: '세계의 제품 지식을, 누구나 자기 언어로.',
    heroSubtitle:
      '제조사에 종속되지 않은 중립적 제품 정보망입니다. 모델번호와 출처를 연결해 공식 사양, 원문 매뉴얼, 호환 관계, 다국어 기술 안내를 가입 없이 바로 확인하세요.',
    searchPlaceholder: '모델번호(예: E2E-X2D1-N, 87V, 6205-2RSH), 제조사, 오류 코드 검색...',
    searchButton: '검색',
    clearSearch: '초기화',
    allCategories: '전체 분야',
    allStatuses: '모든 출처 상태',
    manualRequiredOnly: '공식 매뉴얼 링크 포함만',
    signIn: 'Google 로그인',
    signOut: '로그아웃',
    savedCount: '저장됨',
    savedOnly: '내 저장 목록',
    resultsCount: '건의 제품 도감',
    compareSelected: '모델 비교 보기',
    viewDossier: '도감 상세',
    noResultsTitle: '일치하는 제품 자료가 없습니다',
    noResultsDesc: '모델번호 철자를 확인하거나 검색 필터를 초기화해 보세요. 찾으시는 제품이 없다면 공식 URL을 입력해 새 자료 초안을 바로 생성할 수 있습니다.',
    resetFilters: '필터 초기화',
    officialPage: '공식 제품 페이지 열기',
    manualsAndDocs: '공식 매뉴얼 및 사양서 출처',
    specsTable: '핵심 기술 사양 (단위·출처 병기)',
    identityGraph: '제품 정체성 그래프 · 호환 및 파생 모델',
    provenanceSection: '출처·권한·다국어 투명성 정보',
    aiTranslationNotice: 'AI 번역 메타데이터',
    safetyTranslationWarning:
      '안전 경고 및 전기·기계 정격 사양은 반드시 원문 매뉴얼과 최종 확인 상태를 함께 대조하시기 바랍니다.',
    askAiTitle: '출처 근거 기반 기술 Q&A',
    askAiPlaceholder: '이 제품의 배선, 사양, 오류 코드 또는 호환성에 대해 질문하세요...',
    askAiSubmit: '근거 확인 질문',
    askAiDisclaimer: 'AI 답변은 등록된 공식 사양과 출처 문서 범위 내에서만 생성되며, 공식 인증이나 안전 판정을 대체하지 않습니다.',
    reportErrorBtn: '오류 제보·수정 요청',
    claimOwnershipBtn: '제조사 소유권 확인',
    qrShareBtn: '공유 링크 & QR 코드',
    exportJsonBtn: 'JSON 내보내기',
    bookmarkBtn: '저장하기',
    bookmarkedBtn: '저장됨',
    compareAddBtn: '비교 담기',
    compareAddedBtn: '비교 중',
    correctionLogTitle: '커뮤니티 오류 제보 및 수정 이력',
    errorCodesTitle: '진단·오류 코드 참조'
  },
  en: {
    navCatalog: 'Catalog',
    navSubmit: 'Import Source',
    navCompare: 'Compare',
    navMethodology: 'Methodology',
    ctaSubmit: 'Submit Source',
    heroEyebrow: 'Open Global Product Intelligence · Free Public Access',
    heroTitle: 'Global product knowledge, in your language.',
    heroSubtitle:
      'An independent product knowledge layer not tied to any manufacturer or storefront. Search model identifiers, official manuals, part compatibility, and transparent multilingual summaries without signing in.',
    searchPlaceholder: 'Search model number (e.g. E2E-X2D1-N, 87V, 6205-2RSH), brand, or error code...',
    searchButton: 'Search',
    clearSearch: 'Reset',
    allCategories: 'All Domains',
    allStatuses: 'All Provenance Tiers',
    manualRequiredOnly: 'Official manual linked',
    signIn: 'Sign in with Google',
    signOut: 'Sign out',
    savedCount: 'Saved',
    savedOnly: 'Saved only',
    resultsCount: 'product dossiers',
    compareSelected: 'Compare Selected',
    viewDossier: 'Open Dossier',
    noResultsTitle: 'No matching product dossiers found',
    noResultsDesc: 'Check the model identifier spelling or clear your active filters. You can also import an official product URL to generate a structured multilingual draft.',
    resetFilters: 'Reset Filters',
    officialPage: 'Open Official Product Page',
    manualsAndDocs: 'Official Manuals & Datasheets',
    specsTable: 'Technical Specifications & Units',
    identityGraph: 'Product Identity Graph · Variants & Compatible Models',
    provenanceSection: 'Source Provenance, License & Translation Metadata',
    aiTranslationNotice: 'AI Translation Transparency',
    safetyTranslationWarning:
      'Always cross-check safety warnings, electrical ratings, and mechanical limits against the original manufacturer manual.',
    askAiTitle: 'Source-Grounded Technical Q&A',
    askAiPlaceholder: 'Ask about wiring, specs, error codes, or compatibility in any language...',
    askAiSubmit: 'Ask with Sources',
    askAiDisclaimer: 'Responses are grounded strictly in the listed specifications and linked sources, and never replace official manufacturer instructions.',
    reportErrorBtn: 'Report Error / Missing Doc',
    claimOwnershipBtn: 'Claim Manufacturer Ownership',
    qrShareBtn: 'Share Link & QR Code',
    exportJsonBtn: 'Export JSON',
    bookmarkBtn: 'Save',
    bookmarkedBtn: 'Saved',
    compareAddBtn: 'Compare',
    compareAddedBtn: 'In Compare',
    correctionLogTitle: 'Community Error Reports & Revision Log',
    errorCodesTitle: 'Diagnostic & Error Code Reference'
  }
};
