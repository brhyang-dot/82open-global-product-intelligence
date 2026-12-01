/**
 * Interface dictionary: six languages, one shape.
 *
 * `ko` and `en` are the editorial languages of the archive (every dossier is
 * written in at least one of them). `ja`, `zh`, `es` and `de` are interface
 * translations; dossier bodies in those languages come from the AI translation
 * layer and are labelled as unreviewed drafts.
 *
 * `msg()` is the escape hatch for one-off sentences in components: it falls
 * back to English when a language has no entry yet, so a missing string never
 * renders as a blank or a key.
 */
import type { InformationStatus, ProductCategory, UILanguage } from '../types';

export const CATEGORY_LABELS: Record<ProductCategory, Record<UILanguage, string>> = {
  industrial_components: {
    ko: '산업용 부품·장비',
    en: 'Industrial Components',
    ja: '産業部品・装置',
    zh: '工业零部件与设备',
    es: 'Componentes industriales',
    de: 'Industriekomponenten',
  },
  electronics_instruments: {
    ko: '전자·계측 장비',
    en: 'Electronics & Instruments',
    ja: '電子・計測機器',
    zh: '电子与测量仪器',
    es: 'Electrónica e instrumentos',
    de: 'Elektronik & Messtechnik',
  },
  tools_maintenance: {
    ko: '공구·설치·유지관리',
    en: 'Tools & Maintenance',
    ja: '工具・設置・保守',
    zh: '工具与维护',
    es: 'Herramientas y mantenimiento',
    de: 'Werkzeuge & Wartung',
  },
  repair_parts: {
    ko: '수리·교체 부품',
    en: 'Repair & Replacement Parts',
    ja: '修理・交換部品',
    zh: '维修与更换部件',
    es: 'Repuestos y recambios',
    de: 'Ersatz- und Verschleißteile',
  },
  it_digital: {
    ko: 'IT·디지털',
    en: 'IT & Digital',
    ja: 'IT・デジタル',
    zh: 'IT 与数码',
    es: 'TI y digital',
    de: 'IT & Digital',
  },
  home_appliance: {
    ko: '생활·가전',
    en: 'Home & Appliances',
    ja: '生活・家電',
    zh: '家居与家电',
    es: 'Hogar y electrodomésticos',
    de: 'Haushalt & Geräte',
  },
};

export const CATEGORY_DESCRIPTIONS: Record<ProductCategory, Record<UILanguage, string>> = {
  industrial_components: {
    ko: '센서, 밸브, PLC, 인버터 등 자동화 및 제어 장치의 공식 사양과 오류 코드',
    en: 'Official specs, wiring precautions, and error codes for sensors, valves, PLCs, and drives.',
    ja: 'センサー、バルブ、PLC、インバーターなど自動化・制御機器の公式仕様とエラーコード',
    zh: '传感器、阀门、PLC、变频器等自动化与控制装置的官方规格与错误代码',
    es: 'Especificaciones oficiales, cableado y códigos de error de sensores, válvulas, PLC y variadores.',
    de: 'Offizielle Daten, Verdrahtungshinweise und Fehlercodes für Sensoren, Ventile, SPS und Umrichter.',
  },
  electronics_instruments: {
    ko: '멀티미터, 오실로스코프 등 전기·전자 계측기기의 정밀 사양서와 안전 등급',
    en: 'Safety ratings, calibration notes, and user manuals for multimeters and oscilloscopes.',
    ja: 'マルチメーター、オシロスコープなど電気・電子計測器の精密仕様と安全規格',
    zh: '万用表、示波器等电气电子测量仪器的精密规格与安全等级',
    es: 'Categorías de seguridad, calibración y manuales de multímetros y osciloscopios.',
    de: 'Sicherheitsklassen, Kalibrierhinweise und Handbücher für Multimeter und Oszilloskope.',
  },
  tools_maintenance: {
    ko: '전동공구, 레이저 레벨기 등 현장 작업 장비의 국가별 모델 호환 및 부품도',
    en: 'Regional SKU cross-references, torque ratings, and exploded spare-parts diagrams.',
    ja: '電動工具、レーザー墨出し器など現場機器の地域別モデル互換と部品図',
    zh: '电动工具、激光水平仪等现场设备的区域型号兼容与零件图',
    es: 'Equivalencias regionales de modelo, pares de apriete y despieces de repuestos.',
    de: 'Regionale Modellvergleiche, Drehmomente und Explosionszeichnungen für Ersatzteile.',
  },
  repair_parts: {
    ko: '베어링, 스위칭 파워, 냉각팬 등 규격 부품의 치수, 하중, 핀배열 대조 정보',
    en: 'Metric dimensions, load ratings, and pinouts for bearings, PSUs, and replacement fans.',
    ja: 'ベアリング、スイッチング電源、冷却ファンなど規格部品の寸法・荷重・ピン配置',
    zh: '轴承、开关电源、散热风扇等标准件的尺寸、载荷与引脚定义对照',
    es: 'Dimensiones, cargas y patillajes de rodamientos, fuentes de alimentación y ventiladores.',
    de: 'Abmessungen, Tragzahlen und Pinbelegungen für Lager, Netzteile und Lüfter.',
  },
  it_digital: {
    ko: '헤드폰, 마우스, SSD, 충전기 등 일상 IT 기기의 공식 모델번호·사양·매뉴얼',
    en: 'Official model numbers, specs and manuals for everyday IT gear such as headphones, mice, SSDs and chargers.',
    ja: 'ヘッドホン、マウス、SSD、充電器など日常のIT機器の公式型番・仕様・マニュアル',
    zh: '耳机、鼠标、固态硬盘、充电器等日常 IT 设备的官方型号、规格与手册',
    es: 'Números de modelo, especificaciones y manuales de auriculares, ratones, SSD y cargadores.',
    de: 'Offizielle Modellnummern, Daten und Handbücher für Kopfhörer, Mäuse, SSDs und Ladegeräte.',
  },
  home_appliance: {
    ko: '청소기, 로봇청소기 등 생활가전의 흡입력·사용시간·소모품 규격과 오류 코드',
    en: 'Suction, run time, consumable specs and error codes for vacuum cleaners and home appliances.',
    ja: '掃除機、ロボット掃除機など生活家電の吸引性能・運転時間・消耗品規格とエラーコード',
    zh: '吸尘器、扫地机器人等家电的吸力、续航、耗材规格与错误代码',
    es: 'Potencia de succión, autonomía, consumibles y códigos de error de aspiradores y robots.',
    de: 'Saugleistung, Laufzeit, Verbrauchsmaterial und Fehlercodes für Staubsauger und Roboter.',
  },
};

type StatusEntry = Record<UILanguage, string> & {
  tone: 'emerald' | 'sky' | 'slate' | 'amber' | 'rose';
};

export const STATUS_LABELS: Record<InformationStatus, StatusEntry> = {
  manufacturer_provided: {
    ko: '제조사 제공',
    en: 'Manufacturer Provided',
    ja: 'メーカー提供',
    zh: '厂商提供',
    es: 'Facilitado por el fabricante',
    de: 'Vom Hersteller',
    tone: 'emerald',
  },
  official_verified: {
    ko: '공식 출처 확인',
    en: 'Official Source Confirmed',
    ja: '公式出典で確認',
    zh: '官方来源已核实',
    es: 'Fuente oficial confirmada',
    de: 'Offizielle Quelle bestätigt',
    tone: 'sky',
  },
  public_source: {
    ko: '공개 출처',
    en: 'Public Source',
    ja: '公開出典',
    zh: '公开来源',
    es: 'Fuente pública',
    de: 'Öffentliche Quelle',
    tone: 'slate',
  },
  community_reported: {
    ko: '사용자 제보',
    en: 'Community Contributed',
    ja: '利用者の投稿',
    zh: '社区贡献',
    es: 'Aportado por la comunidad',
    de: 'Von der Community',
    tone: 'amber',
  },
  unverified: {
    ko: '미확인',
    en: 'Unverified',
    ja: '未確認',
    zh: '未核实',
    es: 'Sin verificar',
    de: 'Unbestätigt',
    tone: 'rose',
  },
};

export interface UiCopy {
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
  languageLabel: string;
  aiDraftBanner: string;
  showOriginalBtn: string;
  translatedLabel: string;
}

export const UI_COPY: Record<UILanguage, UiCopy> = {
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
    noResultsDesc:
      '모델번호 철자를 확인하거나 검색 필터를 초기화해 보세요. 찾으시는 제품이 없다면 공식 URL을 입력해 새 자료 초안을 바로 생성할 수 있습니다.',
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
    askAiDisclaimer:
      'AI 답변은 등록된 공식 사양과 출처 문서 범위 내에서만 생성되며, 공식 인증이나 안전 판정을 대체하지 않습니다.',
    reportErrorBtn: '오류 제보·수정 요청',
    claimOwnershipBtn: '제조사 소유권 확인',
    qrShareBtn: '공유 링크 & QR 코드',
    exportJsonBtn: 'JSON 내보내기',
    bookmarkBtn: '저장하기',
    bookmarkedBtn: '저장됨',
    compareAddBtn: '비교 담기',
    compareAddedBtn: '비교 중',
    correctionLogTitle: '커뮤니티 오류 제보 및 수정 이력',
    errorCodesTitle: '진단·오류 코드 참조',
    languageLabel: '언어',
    aiDraftBanner:
      '이 페이지의 제품명·요약·사양 항목명은 AI가 만든 미검토 번역 초안입니다. 원문(영문·국문)과 공식 매뉴얼을 함께 확인하세요.',
    showOriginalBtn: '원문 보기',
    translatedLabel: 'AI 번역 초안',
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
    noResultsDesc:
      'Check the model identifier spelling or clear your active filters. You can also import an official product URL to generate a structured multilingual draft.',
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
    askAiDisclaimer:
      'Responses are grounded strictly in the listed specifications and linked sources, and never replace official manufacturer instructions.',
    reportErrorBtn: 'Report Error / Missing Doc',
    claimOwnershipBtn: 'Claim Manufacturer Ownership',
    qrShareBtn: 'Share Link & QR Code',
    exportJsonBtn: 'Export JSON',
    bookmarkBtn: 'Save',
    bookmarkedBtn: 'Saved',
    compareAddBtn: 'Compare',
    compareAddedBtn: 'In Compare',
    correctionLogTitle: 'Community Error Reports & Revision Log',
    errorCodesTitle: 'Diagnostic & Error Code Reference',
    languageLabel: 'Language',
    aiDraftBanner:
      'The product name, summary and specification labels on this page are an unreviewed AI translation draft. Cross-check them with the original (English/Korean) and the official manual.',
    showOriginalBtn: 'Show original',
    translatedLabel: 'AI translation draft',
  },
  ja: {
    navCatalog: '製品カタログ',
    navSubmit: '資料の取り込み',
    navCompare: 'モデル比較',
    navMethodology: '検証原則',
    ctaSubmit: '資料を提出',
    heroEyebrow: 'Open Global Product Intelligence · 無料の公共プラットフォーム',
    heroTitle: '世界の製品知識を、誰もが自分の言語で。',
    heroSubtitle:
      'メーカーに依存しない中立的な製品情報網です。型番と出典を結び、公式仕様・原本マニュアル・互換関係・多言語の技術案内を、登録なしでその場で確認できます。',
    searchPlaceholder: '型番（例：E2E-X2D1-N、87V、6205-2RSH）、メーカー、エラーコードを検索...',
    searchButton: '検索',
    clearSearch: 'リセット',
    allCategories: 'すべての分野',
    allStatuses: 'すべての出典状態',
    manualRequiredOnly: '公式マニュアルのリンクありのみ',
    signIn: 'Google でログイン',
    signOut: 'ログアウト',
    savedCount: '保存済み',
    savedOnly: '保存した項目',
    resultsCount: '件の製品ドシエ',
    compareSelected: '選択したモデルを比較',
    viewDossier: 'ドシエを開く',
    noResultsTitle: '一致する製品資料がありません',
    noResultsDesc:
      '型番の綴りを確認するか、検索フィルターをリセットしてください。お探しの製品がない場合は、公式URLを入力して新しい資料の草案をその場で作成できます。',
    resetFilters: 'フィルターをリセット',
    officialPage: '公式製品ページを開く',
    manualsAndDocs: '公式マニュアル・データシートの出典',
    specsTable: '主要技術仕様（単位・出典を併記）',
    identityGraph: '製品アイデンティティ・グラフ · 互換・派生モデル',
    provenanceSection: '出典・権限・多言語の透明性情報',
    aiTranslationNotice: 'AI翻訳メタデータ',
    safetyTranslationWarning:
      '安全警告および電気・機械の定格仕様は、必ず原本マニュアルと最終確認状態を併せて照合してください。',
    askAiTitle: '出典根拠に基づく技術Q&A',
    askAiPlaceholder: 'この製品の配線、仕様、エラーコード、互換性について質問してください...',
    askAiSubmit: '根拠を確認して質問',
    askAiDisclaimer:
      'AIの回答は登録された公式仕様と出典文書の範囲内でのみ生成され、公式認証や安全判定の代替にはなりません。',
    reportErrorBtn: '誤りの報告・修正依頼',
    claimOwnershipBtn: 'メーカー所有権の確認',
    qrShareBtn: '共有リンクとQRコード',
    exportJsonBtn: 'JSON を書き出す',
    bookmarkBtn: '保存する',
    bookmarkedBtn: '保存済み',
    compareAddBtn: '比較に追加',
    compareAddedBtn: '比較中',
    correctionLogTitle: 'コミュニティによる誤り報告と修正履歴',
    errorCodesTitle: '診断・エラーコード参照',
    languageLabel: '言語',
    aiDraftBanner:
      'このページの製品名・要約・仕様ラベルは AI による未レビューの翻訳草案です。原本（英語・韓国語）と公式マニュアルを併せて確認してください。',
    showOriginalBtn: '原文を表示',
    translatedLabel: 'AI翻訳草案',
  },
  zh: {
    navCatalog: '产品图鉴',
    navSubmit: '导入资料',
    navCompare: '型号对比',
    navMethodology: '验证原则',
    ctaSubmit: '提交资料',
    heroEyebrow: 'Open Global Product Intelligence · 免费公益平台',
    heroTitle: '全球产品知识，人人可用自己的语言。',
    heroSubtitle:
      '不依附于任何厂商的中立产品信息网络。以型号与来源为线索，无需注册即可即时查看官方规格、原始手册链接、兼容关系与多语言技术说明。',
    searchPlaceholder: '搜索型号（如 E2E-X2D1-N、87V、6205-2RSH）、厂商或错误代码...',
    searchButton: '搜索',
    clearSearch: '重置',
    allCategories: '全部领域',
    allStatuses: '全部来源状态',
    manualRequiredOnly: '仅含官方手册链接',
    signIn: '使用 Google 登录',
    signOut: '退出登录',
    savedCount: '已保存',
    savedOnly: '我的收藏',
    resultsCount: '份产品档案',
    compareSelected: '查看型号对比',
    viewDossier: '打开档案',
    noResultsTitle: '没有找到匹配的产品资料',
    noResultsDesc:
      '请检查型号拼写，或重置搜索筛选。如果找不到所需产品，可输入官方网址即时生成新的资料草案。',
    resetFilters: '重置筛选',
    officialPage: '打开官方产品页面',
    manualsAndDocs: '官方手册与数据表来源',
    specsTable: '核心技术规格（附单位与来源）',
    identityGraph: '产品身份图谱 · 兼容与衍生型号',
    provenanceSection: '来源、权限与多语言透明度信息',
    aiTranslationNotice: 'AI 翻译元数据',
    safetyTranslationWarning: '安全警告及电气、机械额定规格，务必与原始手册及最终确认状态一并核对。',
    askAiTitle: '基于来源依据的技术问答',
    askAiPlaceholder: '关于该产品的接线、规格、错误代码或兼容性，请提问...',
    askAiSubmit: '核对依据后提问',
    askAiDisclaimer: 'AI 回答仅在已登记的官方规格与来源文件范围内生成，不替代官方认证或安全判定。',
    reportErrorBtn: '报告错误／请求修改',
    claimOwnershipBtn: '厂商所有权确认',
    qrShareBtn: '分享链接与二维码',
    exportJsonBtn: '导出 JSON',
    bookmarkBtn: '保存',
    bookmarkedBtn: '已保存',
    compareAddBtn: '加入对比',
    compareAddedBtn: '对比中',
    correctionLogTitle: '社区错误报告与修订记录',
    errorCodesTitle: '诊断与错误代码参考',
    languageLabel: '语言',
    aiDraftBanner:
      '本页的产品名称、摘要与规格标签为 AI 生成、尚未人工审核的翻译草案。请与原文（英文／韩文）及官方手册一并核对。',
    showOriginalBtn: '显示原文',
    translatedLabel: 'AI 翻译草案',
  },
  es: {
    navCatalog: 'Catálogo',
    navSubmit: 'Importar fuente',
    navCompare: 'Comparar',
    navMethodology: 'Metodología',
    ctaSubmit: 'Enviar fuente',
    heroEyebrow: 'Open Global Product Intelligence · Plataforma pública y gratuita',
    heroTitle: 'Conocimiento global de productos, en tu idioma.',
    heroSubtitle:
      'Una capa de información de producto independiente de cualquier fabricante o tienda. Relaciona números de modelo y fuentes para consultar especificaciones oficiales, manuales originales, compatibilidades y resúmenes técnicos multilingües sin registrarte.',
    searchPlaceholder: 'Busca número de modelo (p. ej. E2E-X2D1-N, 87V, 6205-2RSH), marca o código de error...',
    searchButton: 'Buscar',
    clearSearch: 'Restablecer',
    allCategories: 'Todos los ámbitos',
    allStatuses: 'Todos los niveles de origen',
    manualRequiredOnly: 'Solo con manual oficial enlazado',
    signIn: 'Iniciar sesión con Google',
    signOut: 'Cerrar sesión',
    savedCount: 'Guardados',
    savedOnly: 'Solo guardados',
    resultsCount: 'fichas de producto',
    compareSelected: 'Comparar selección',
    viewDossier: 'Abrir ficha',
    noResultsTitle: 'No hay fichas que coincidan',
    noResultsDesc:
      'Revisa la ortografía del modelo o restablece los filtros. También puedes importar la URL oficial de un producto para generar un borrador estructurado.',
    resetFilters: 'Restablecer filtros',
    officialPage: 'Abrir página oficial',
    manualsAndDocs: 'Manuales y hojas de datos oficiales',
    specsTable: 'Especificaciones técnicas (con unidades y fuente)',
    identityGraph: 'Grafo de identidad · variantes y modelos compatibles',
    provenanceSection: 'Procedencia, licencia y metadatos de traducción',
    aiTranslationNotice: 'Metadatos de traducción con IA',
    safetyTranslationWarning:
      'Contrasta siempre las advertencias de seguridad y los valores eléctricos y mecánicos con el manual original del fabricante.',
    askAiTitle: 'Preguntas técnicas con fuentes',
    askAiPlaceholder: 'Pregunta por el cableado, las especificaciones, los códigos de error o la compatibilidad...',
    askAiSubmit: 'Preguntar con fuentes',
    askAiDisclaimer:
      'Las respuestas se basan únicamente en las especificaciones registradas y las fuentes enlazadas, y nunca sustituyen las instrucciones oficiales del fabricante.',
    reportErrorBtn: 'Informar de un error',
    claimOwnershipBtn: 'Reclamar titularidad',
    qrShareBtn: 'Enlace y código QR',
    exportJsonBtn: 'Exportar JSON',
    bookmarkBtn: 'Guardar',
    bookmarkedBtn: 'Guardado',
    compareAddBtn: 'Comparar',
    compareAddedBtn: 'En comparación',
    correctionLogTitle: 'Informes de error y registro de revisiones',
    errorCodesTitle: 'Referencia de códigos de diagnóstico',
    languageLabel: 'Idioma',
    aiDraftBanner:
      'El nombre, el resumen y las etiquetas de especificaciones de esta página son un borrador de traducción con IA sin revisar. Contrástalos con el original (inglés/coreano) y el manual oficial.',
    showOriginalBtn: 'Ver original',
    translatedLabel: 'Borrador de traducción con IA',
  },
  de: {
    navCatalog: 'Katalog',
    navSubmit: 'Quelle importieren',
    navCompare: 'Vergleichen',
    navMethodology: 'Methodik',
    ctaSubmit: 'Quelle einreichen',
    heroEyebrow: 'Open Global Product Intelligence · Kostenlose Gemeinwohl-Plattform',
    heroTitle: 'Produktwissen aus aller Welt – in Ihrer Sprache.',
    heroSubtitle:
      'Eine herstellerunabhängige Produktwissensschicht. Modellnummern und Quellen werden verknüpft, sodass offizielle Daten, Original-Handbücher, Kompatibilitäten und mehrsprachige technische Hinweise ohne Konto sofort abrufbar sind.',
    searchPlaceholder: 'Modellnummer (z. B. E2E-X2D1-N, 87V, 6205-2RSH), Hersteller oder Fehlercode suchen ...',
    searchButton: 'Suchen',
    clearSearch: 'Zurücksetzen',
    allCategories: 'Alle Bereiche',
    allStatuses: 'Alle Herkunftsstufen',
    manualRequiredOnly: 'Nur mit verlinktem Originalhandbuch',
    signIn: 'Mit Google anmelden',
    signOut: 'Abmelden',
    savedCount: 'Gespeichert',
    savedOnly: 'Nur Gespeichertes',
    resultsCount: 'Produktdossiers',
    compareSelected: 'Auswahl vergleichen',
    viewDossier: 'Dossier öffnen',
    noResultsTitle: 'Keine passenden Produktdossiers gefunden',
    noResultsDesc:
      'Prüfen Sie die Schreibweise der Modellnummer oder setzen Sie die Filter zurück. Sie können auch eine offizielle Produkt-URL importieren, um einen strukturierten Entwurf zu erzeugen.',
    resetFilters: 'Filter zurücksetzen',
    officialPage: 'Offizielle Produktseite öffnen',
    manualsAndDocs: 'Offizielle Handbücher und Datenblätter',
    specsTable: 'Technische Daten (mit Einheiten und Quelle)',
    identityGraph: 'Produkt-Identitätsgraph · Varianten und kompatible Modelle',
    provenanceSection: 'Herkunft, Lizenz und Übersetzungs-Metadaten',
    aiTranslationNotice: 'KI-Übersetzungs-Metadaten',
    safetyTranslationWarning:
      'Sicherheitshinweise sowie elektrische und mechanische Nennwerte stets mit dem Originalhandbuch und dem letzten Prüfstand abgleichen.',
    askAiTitle: 'Quellengestützte technische Fragen',
    askAiPlaceholder: 'Fragen Sie zu Verdrahtung, technischen Daten, Fehlercodes oder Kompatibilität ...',
    askAiSubmit: 'Mit Quellen fragen',
    askAiDisclaimer:
      'Antworten stützen sich ausschließlich auf die erfassten Daten und verlinkten Quellen und ersetzen keine offiziellen Herstellerangaben.',
    reportErrorBtn: 'Fehler melden / korrigieren',
    claimOwnershipBtn: 'Herstellerrechte beanspruchen',
    qrShareBtn: 'Link und QR-Code',
    exportJsonBtn: 'JSON exportieren',
    bookmarkBtn: 'Speichern',
    bookmarkedBtn: 'Gespeichert',
    compareAddBtn: 'Vergleichen',
    compareAddedBtn: 'Im Vergleich',
    correctionLogTitle: 'Fehlermeldungen und Korrekturverlauf',
    errorCodesTitle: 'Diagnose- und Fehlercode-Referenz',
    languageLabel: 'Sprache',
    aiDraftBanner:
      'Produktname, Zusammenfassung und Datenbezeichnungen auf dieser Seite sind ein ungeprüfter KI-Übersetzungsentwurf. Gleichen Sie sie mit dem Original (Englisch/Koreanisch) und dem offiziellen Handbuch ab.',
    showOriginalBtn: 'Original anzeigen',
    translatedLabel: 'KI-Übersetzungsentwurf',
  },
};

/**
 * One-off sentences used by components.
 *
 * Entries may carry a subset of languages; `msg()` falls back to English so a
 * partially translated sentence is still readable rather than blank.
 */
export const MESSAGES: Record<string, Partial<Record<UILanguage, string>>> = {
  // --- navigation / chrome -------------------------------------------------
  'nav.menu': { ko: '메뉴', en: 'Menu', ja: 'メニュー', zh: '菜单', es: 'Menú', de: 'Menü' },
  'nav.languageAria': {
    ko: '표시 언어 선택',
    en: 'Choose interface language',
    ja: '表示言語を選択',
    zh: '选择界面语言',
    es: 'Elegir idioma de la interfaz',
    de: 'Anzeigesprache wählen',
  },
  'nav.freeNotice': {
    ko: '무료 · 광고 없음 · 회원가입 불필요',
    en: 'Free · No ads · No account',
    ja: '無料・広告なし・登録不要',
    zh: '免费 · 无广告 · 无需注册',
    es: 'Gratis · Sin anuncios · Sin cuenta',
    de: 'Kostenlos · Keine Werbung · Kein Konto',
  },

  // --- home / catalog ------------------------------------------------------
  'home.quickLookup': {
    ko: '빠른 모델 조회:',
    en: 'Quick identifiers:',
    ja: 'クイック型番検索：',
    zh: '快速型号查询：',
    es: 'Identificadores rápidos:',
    de: 'Schnellzugriff:',
  },
  'home.heroAlt': {
    ko: '82SHOPS 글로벌 산업·전자 제품 기술 검증 연구 환경',
    en: '82SHOPS global industrial and electronic product reference laboratory',
    ja: '82SHOPS の産業・電子製品リファレンス環境',
    zh: '82SHOPS 工业与电子产品参考环境',
    es: 'Entorno de referencia de productos industriales y electrónicos de 82SHOPS',
    de: '82SHOPS-Referenzumgebung für Industrie- und Elektronikprodukte',
  },
  'home.heroCaption': {
    ko: '6개 검증 분야 · 출처 및 저작권 범위 투명 표기',
    en: '6 Verification Domains · Source & License Provenance',
    ja: '6つの検証分野 · 出典と著作権範囲を明示',
    zh: '6 大验证领域 · 来源与版权范围透明标注',
    es: '6 ámbitos de verificación · procedencia y licencia',
    de: '6 Prüfbereiche · Herkunft und Lizenz',
  },
  'home.dossiers': { ko: '건', en: 'dossiers', ja: '件', zh: '份', es: 'fichas', de: 'Dossiers' },

  // --- dossier table & sections -------------------------------------------
  'spec.parameter': { ko: '항목', en: 'Parameter', ja: '項目', zh: '项目', es: 'Parámetro', de: 'Parameter' },
  'spec.value': { ko: '규격 값', en: 'Value', ja: '定格値', zh: '规格值', es: 'Valor', de: 'Wert' },
  'spec.unit': {
    ko: '단위 / 조건',
    en: 'Unit / Condition',
    ja: '単位・条件',
    zh: '单位／条件',
    es: 'Unidad / condición',
    de: 'Einheit / Bedingung',
  },
  'spec.source': { ko: '근거 출처', en: 'Source Reference', ja: '根拠出典', zh: '依据来源', es: 'Fuente', de: 'Quellenangabe' },
  'spec.count': { ko: '개 항목', en: 'specs', ja: '項目', zh: '项', es: 'datos', de: 'Angaben' },
  'docs.open': { ko: '원문 열기', en: 'Open Source', ja: '原文を開く', zh: '打开原文', es: 'Abrir original', de: 'Original öffnen' },
  'docs.empty': {
    ko: '등록된 매뉴얼 링크가 아직 없습니다. 누락된 매뉴얼 제보 버튼으로 공식 링크를 제안할 수 있습니다.',
    en: 'No external manual links recorded yet. Use Report Error / Missing Doc to suggest an official document link.',
    ja: '登録されたマニュアルのリンクはまだありません。誤り報告／マニュアル欠落の報告から公式リンクを提案できます。',
    zh: '尚未登记手册链接。可通过“报告错误／缺少文档”提交官方链接建议。',
    es: 'Aún no hay enlaces a manuales. Usa «Informar de un error» para proponer un enlace oficial.',
    de: 'Noch keine Handbuchlinks erfasst. Über „Fehler melden“ können Sie einen offiziellen Link vorschlagen.',
  },
  'dossier.languageDraft': {
    ko: '언어 초안 보기:',
    en: 'Language draft:',
    ja: '言語ドラフトを表示：',
    zh: '查看语言草案：',
    es: 'Borrador de idioma:',
    de: 'Sprachfassung:',
  },
  'dossier.sourceLine': {
    ko: '원문 언어',
    en: 'Source language',
    ja: '原文言語',
    zh: '原文语言',
    es: 'Idioma original',
    de: 'Ausgangssprache',
  },
  'dossier.targetLine': { ko: '번역 대상', en: 'Translated to', ja: '翻訳先', zh: '翻译为', es: 'Traducido a', de: 'Übersetzt nach' },
  'dossier.generatedLine': { ko: '생성일', en: 'Generated', ja: '生成日', zh: '生成日期', es: 'Generado', de: 'Erstellt' },
  'dossier.reviewLine': { ko: '검토 상태', en: 'Status', ja: 'レビュー状態', zh: '审核状态', es: 'Estado', de: 'Status' },
  'dossier.unreviewed': {
    ko: '미검토 AI 번역 초안',
    en: 'Unreviewed AI Draft',
    ja: '未レビューのAI翻訳草案',
    zh: '未审核的 AI 翻译草案',
    es: 'Borrador de IA sin revisar',
    de: 'Ungeprüfter KI-Entwurf',
  },
  'dossier.reviewed': { ko: '검토 완료', en: 'Reviewed', ja: 'レビュー済み', zh: '已审核', es: 'Revisado', de: 'Geprüft' },
  'dossier.checkingSources': {
    ko: '근거 대조 중...',
    en: 'Checking sources...',
    ja: '根拠を照合中...',
    zh: '正在核对依据...',
    es: 'Comprobando fuentes...',
    de: 'Quellen werden geprüft ...',
  },
  'dossier.translateFailed': {
    ko: '번역 초안을 만들지 못했습니다. 원문으로 표시합니다.',
    en: 'Could not build a translation draft. Showing the original.',
    ja: '翻訳草案を作成できませんでした。原文を表示します。',
    zh: '无法生成翻译草案，改为显示原文。',
    es: 'No se pudo crear el borrador. Se muestra el original.',
    de: 'Übersetzungsentwurf fehlgeschlagen. Original wird angezeigt.',
  },
  'dossier.aiBannerTitle': {
    ko: 'AI 번역 초안으로 표시 중',
    en: 'Showing an AI translation draft',
    ja: 'AI翻訳草案を表示中',
    zh: '正在显示 AI 翻译草案',
    es: 'Mostrando un borrador de traducción con IA',
    de: 'KI-Übersetzungsentwurf wird angezeigt',
  },
  'dossier.primarySource': { ko: '자료 출처', en: 'Primary Source', ja: '資料の出典', zh: '资料来源', es: 'Fuente principal', de: 'Primärquelle' },
  'dossier.lastVerified': { ko: '최종 확인일', en: 'Last Verified', ja: '最終確認日', zh: '最后核实日', es: 'Última verificación', de: 'Zuletzt geprüft' },
  'dossier.contributor': { ko: '기여자 / 등록', en: 'Contributor', ja: '貢献者・登録', zh: '贡献者／登记', es: 'Colaborador', de: 'Beitragender' },
  'dossier.licenseScope': { ko: '저작권·이용허락 기준', en: 'License & Scope', ja: '著作権・利用許諾の基準', zh: '版权与授权范围', es: 'Licencia y alcance', de: 'Lizenz und Umfang' },
  'dossier.openLicence': { ko: '공개 범위', en: 'Open licence', ja: '公開範囲', zh: '公开范围', es: 'Licencia abierta', de: 'Offene Lizenz' },
  'dossier.rightsLink': {
    ko: '저작권·정정·권리침해 신고 절차 보기',
    en: 'Copyright, corrections & takedown process',
    ja: '著作権・訂正・侵害申告の手続きを見る',
    zh: '查看版权、更正与侵权申告流程',
    es: 'Ver el proceso de derechos, correcciones y retirada',
    de: 'Verfahren zu Urheberrecht, Korrekturen und Takedown ansehen',
  },
  'dossier.certifications': { ko: '확인된 인증 정보', en: 'Verified Certifications', ja: '確認済みの認証情報', zh: '已核实的认证信息', es: 'Certificaciones verificadas', de: 'Bestätigte Zertifizierungen' },
  'dossier.partNumbers': { ko: '파생·지역별 부품번호', en: 'Alternate & Regional Part Numbers', ja: '派生・地域別部品番号', zh: '衍生与区域零件号', es: 'Números de pieza alternativos y regionales', de: 'Alternative und regionale Teilenummern' },
  'dossier.related': { ko: '연결된 호환·비교 모델', en: 'Linked Variants & Compatible Units', ja: '連結された互換・比較モデル', zh: '关联的兼容与对比型号', es: 'Variantes y modelos compatibles enlazados', de: 'Verknüpfte Varianten und kompatible Modelle' },
  'dossier.noRelated': { ko: '연결된 파생 모델이 아직 없습니다.', en: 'No linked models recorded yet.', ja: '連結された派生モデルはまだありません。', zh: '尚未登记关联衍生型号。', es: 'Aún no hay modelos enlazados.', de: 'Noch keine verknüpften Modelle erfasst.' },
  'dossier.citedEvidence': { ko: '인용된 근거 항목', en: 'Cited Evidence', ja: '引用された根拠項目', zh: '引用的依据条目', es: 'Evidencia citada', de: 'Zitierte Belege' },
  'dossier.helpful': { ko: '이 정보가 도움이 되었나요?', en: 'Was this helpful?', ja: 'この情報は役に立ちましたか？', zh: '这条信息对您有帮助吗？', es: '¿Te ha resultado útil?', de: 'War das hilfreich?' },
  'dossier.noReports': {
    ko: '접수된 미해결 오류 제보가 없습니다. 오타, 깨진 매뉴얼 링크 또는 모델 불일치를 발견하면 제보해 주세요.',
    en: 'No open error reports. Help keep this dossier accurate by reporting broken links or spec discrepancies.',
    ja: '未解決の誤り報告はありません。誤字、壊れたマニュアルリンク、モデルの不一致を見つけたらお知らせください。',
    zh: '目前没有未处理的错误报告。若发现错字、失效手册链接或型号不符，欢迎报告。',
    es: 'No hay informes abiertos. Ayúdanos a mantener la ficha exacta informando de enlaces rotos o discrepancias.',
    de: 'Keine offenen Fehlermeldungen. Melden Sie defekte Links oder Abweichungen, damit das Dossier korrekt bleibt.',
  },
  'dossier.groundedYes': {
    ko: '등록된 출처 문서 근거 확인됨',
    en: 'Grounded in Verified Dossier Sources',
    ja: '登録済み出典文書に基づき確認',
    zh: '已核对登记来源文件',
    es: 'Respaldado por las fuentes registradas',
    de: 'Durch erfasste Quellen belegt',
  },
  'dossier.groundedNo': {
    ko: '등록 자료 외 추가 확인 필요 (원문 매뉴얼 참조 권장)',
    en: 'Insufficient Evidence in Dossier — Check Official Manual',
    ja: '登録資料だけでは不足（原本マニュアル参照を推奨）',
    zh: '登记资料不足以判定（建议查阅原始手册）',
    es: 'Evidencia insuficiente en la ficha: consulta el manual oficial',
    de: 'Belege im Dossier unzureichend – offizielles Handbuch prüfen',
  },
  'dossier.imageDisclosure': {
    ko: '이미지는 제조사 실물 사진이 아닌 82SHOPS 자체 제작 참조 렌더이며, 상표·디자인 권리는 각 제조사에 있습니다.',
    en: 'Images are in-house 82SHOPS reference renders, not manufacturer photographs. Trademark and design rights remain with each manufacturer.',
    ja: '画像はメーカーの実写ではなく 82SHOPS が作成した参照レンダーです。商標・意匠の権利は各メーカーに帰属します。',
    zh: '图片为 82SHOPS 自制的参考渲染图，并非厂商实物照片；商标与外观设计权利归各厂商所有。',
    es: 'Las imágenes son renders de referencia de 82SHOPS, no fotografías del fabricante. Los derechos de marca y diseño siguen siendo de cada fabricante.',
    de: 'Die Bilder sind eigene 82SHOPS-Referenzrenders, keine Herstellerfotos. Marken- und Designrechte liegen bei den Herstellern.',
  },

  // --- methodology ---------------------------------------------------------
  'method.eyebrow': {
    ko: '82SHOPS 공익 운영 헌장 & 검증 기준',
    en: 'Public-Interest Charter & Verification Methodology',
    ja: '82SHOPS 公共運営憲章と検証基準',
    zh: '82SHOPS 公益运营宪章与验证标准',
    es: 'Carta de interés público y metodología de verificación',
    de: 'Gemeinwohl-Charta und Verifikationsmethodik',
  },
  'method.title': {
    ko: '제조사에 종속되지 않고 출처와 모델 관계를 연결하는 공개 제품 지식망',
    en: 'An independent product knowledge layer linking models, sources, and languages',
    ja: 'メーカーに依存せず、出典とモデル関係を結ぶ公開の製品知識網',
    zh: '不依附厂商、连接来源与型号关系的公开产品知识网络',
    es: 'Una capa pública de conocimiento que enlaza modelos, fuentes e idiomas',
    de: 'Eine unabhängige Wissensschicht, die Modelle, Quellen und Sprachen verknüpft',
  },
  'method.intro': {
    ko: '82SHOPS는 온라인 쇼핑몰이나 제조사 홍보관이 아닙니다. 인터넷에 공개되어 있거나 이용 허가를 받은 제품 정보를 모델 단위로 정리하고, 출처·권한·번역 검토 상태를 투명하게 표시하여 누구나 자기 언어로 검색하고 비교할 수 있도록 설계되었습니다.',
    en: '82SHOPS is neither an e-commerce store nor a brand showcase. It organizes publicly available and authorized product intelligence by model identifier, displaying provenance, copyright boundaries, and translation review states openly.',
    ja: '82SHOPS はオンラインショップでもメーカーの宣伝サイトでもありません。公開されている、または利用許諾を得た製品情報を型番単位で整理し、出典・権限・翻訳レビュー状態を明示して、誰もが自分の言語で検索・比較できるように設計されています。',
    zh: '82SHOPS 不是网上商城，也不是厂商宣传馆。它以型号为单位整理公开或已获授权的产品信息，并透明标注来源、权限与翻译审核状态，让任何人都能用母语检索与比较。',
    es: '82SHOPS no es una tienda ni un escaparate de marcas. Organiza información pública o autorizada por número de modelo y muestra abiertamente la procedencia, los límites de derechos y el estado de revisión de las traducciones.',
    de: '82SHOPS ist weder ein Onlineshop noch eine Herstellerseite. Die Plattform ordnet öffentlich zugängliche oder lizenzierte Produktinformationen nach Modellnummer und legt Herkunft, Rechtsgrenzen und Prüfstatus der Übersetzungen offen.',
  },
  'method.pilot': {
    ko: '01. 현재 파일럿 데이터 현황 (실제 수록 기준)',
    en: '01. Live Pilot Repository Coverage',
    ja: '01. 現在のパイロットデータ状況（実収録ベース）',
    zh: '01. 当前试点数据状况（按实际收录）',
    es: '01. Cobertura actual del repositorio piloto',
    de: '01. Aktueller Bestand des Pilot-Repositoriums',
  },
  'method.statDossiers': { ko: '수록 모델 도감', en: 'Product Dossiers', ja: '収録モデル', zh: '收录型号档案', es: 'Fichas', de: 'Dossiers' },
  'method.statDocs': { ko: '연결 공식 문서', en: 'Linked Documents', ja: '連結公式文書', zh: '关联官方文件', es: 'Documentos enlazados', de: 'Verknüpfte Dokumente' },
  'method.statDomains': { ko: '초기 검증 분야', en: 'Pilot Domains', ja: '初期検証分野', zh: '初始验证领域', es: 'Ámbitos piloto', de: 'Pilotbereiche' },
  'method.statReports': { ko: '커뮤니티 제보', en: 'Community Reports', ja: 'コミュニティ報告', zh: '社区报告', es: 'Informes de la comunidad', de: 'Community-Meldungen' },
  'method.rubric': {
    ko: '02. 5단계 정보 신뢰 및 출처 표시 원칙',
    en: '02. Five-Tier Information Provenance Rubric',
    ja: '02. 5段階の情報信頼と出典表示の原則',
    zh: '02. 五级信息可信度与来源标注原则',
    es: '02. Escala de cinco niveles de procedencia',
    de: '02. Fünfstufige Herkunfts- und Vertrauensskala',
  },
  'method.rubricNote': {
    ko: '‘등록됨’을 ‘검증됨’이나 ‘인증됨’으로 과장하지 않으며, 공식 인증은 인증기관·인증번호·출처가 확인된 경우에만 기재합니다.',
    en: 'Submitted entries are never labeled "Verified" or "Certified" without explicit source backing. Official certifications require certifying body, certificate number, and source URL.',
    ja: '「登録済み」を「検証済み」「認証済み」と誇張しません。公式認証は認証機関・証明番号・出典が確認できた場合にのみ記載します。',
    zh: '不会把“已登记”夸大为“已验证”或“已认证”。官方认证仅在认证机构、证书编号与来源均可核实时才记载。',
    es: 'Nunca se etiqueta una entrada como «verificada» o «certificada» sin respaldo explícito. Las certificaciones requieren organismo, número y URL de origen.',
    de: 'Einträge werden nie als „verifiziert“ oder „zertifiziert“ bezeichnet, wenn keine Quelle vorliegt. Zertifikate benötigen Stelle, Nummer und Quell-URL.',
  },
  'method.copyright': { ko: '03. 저작권 및 자동 수집 준수 원칙', en: '03. Copyright & Crawler Ethics', ja: '03. 著作権と自動収集の遵守原則', zh: '03. 版权与自动采集合规原则', es: '03. Derechos de autor y ética de rastreo', de: '03. Urheberrecht und Crawler-Ethik' },
  'method.copyright1': {
    ko: '공개되어 있다는 이유만으로 타사 매뉴얼 전문을 무단 복제·재배포하지 않습니다.',
    en: 'Never copy or redistribute full copyrighted manuals without explicit permission.',
    ja: '公開されているという理由だけで、他社マニュアルの全文を無断で複製・再配布しません。',
    zh: '不会仅因公开可访问就擅自复制或再分发他方手册全文。',
    es: 'Nunca copiamos ni redistribuimos manuales completos sin permiso explícito.',
    de: 'Vollständige Handbücher werden nie ohne ausdrückliche Erlaubnis kopiert oder weitergegeben.',
  },
  'method.copyright2': {
    ko: '이용 허락이 없는 문서는 서지정보, 공식 URL 링크, 요약 및 출처 표기만 제공합니다.',
    en: 'When full-text permission is absent, provide bibliographic metadata and official outbound links only.',
    ja: '利用許諾がない文書は、書誌情報・公式URLリンク・要約・出典表示のみを提供します。',
    zh: '未获授权的文件仅提供书目信息、官方链接、摘要与来源标注。',
    es: 'Sin permiso de texto completo solo ofrecemos metadatos, enlaces oficiales y resúmenes.',
    de: 'Ohne Volltext-Erlaubnis werden nur Metadaten, offizielle Links und Zusammenfassungen gezeigt.',
  },
  'method.copyright3': {
    ko: 'robots.txt, 사이트 이용약관, 데이터베이스 권리를 준수합니다.',
    en: 'Respect robots.txt, site terms of service, and database rights.',
    ja: 'robots.txt、サイト利用規約、データベースの権利を遵守します。',
    zh: '遵守 robots.txt、网站服务条款与数据库权利。',
    es: 'Respetamos robots.txt, los términos del sitio y los derechos de bases de datos.',
    de: 'robots.txt, Nutzungsbedingungen und Datenbankrechte werden respektiert.',
  },
  'method.copyright4': { ko: '저작권·자료 수정 및 삭제 문의: ', en: 'Rights & correction inquiries: ', ja: '著作権・修正・削除のご連絡：', zh: '版权、修改与删除联系：', es: 'Consultas de derechos y corrección: ', de: 'Rechte- und Korrekturanfragen: ' },
  'method.neutrality': { ko: '04. 중립성 및 공개 데이터 API', en: '04. Editorial Neutrality & Open Schema API', ja: '04. 中立性と公開データAPI', zh: '04. 中立性与开放数据 API', es: '04. Neutralidad editorial y API abierta', de: '04. Neutralität und offene Schema-API' },
  'method.neutralityBody': {
    ko: '후원이나 기업 참여 여부가 검색 순위와 검증 상태에 영향을 미치지 않습니다. 연구자·수리자·커뮤니티는 공개 JSON 내보내기와 스키마 엔드포인트를 무료로 활용할 수 있습니다.',
    en: 'Sponsorship never influences search ranking or verification status. Researchers, repairers, and communities can inspect machine-readable JSON schemas freely.',
    ja: '後援や企業参加の有無が検索順位や検証状態に影響することはありません。研究者・修理技術者・コミュニティは公開JSONとスキーマAPIを無料で利用できます。',
    zh: '赞助或企业参与不会影响搜索排序与验证状态。研究者、维修人员与社区可免费使用公开 JSON 导出与 Schema API。',
    es: 'El patrocinio nunca influye en el orden de resultados ni en el estado de verificación. Investigadores, técnicos y comunidades pueden usar el JSON y el esquema sin coste.',
    de: 'Sponsoring beeinflusst weder Ranking noch Prüfstatus. Forschende, Reparaturbetriebe und Communities können JSON-Export und Schema-API frei nutzen.',
  },

  // --- compare -------------------------------------------------------------
  'compare.title': { ko: '모델 비교', en: 'Model Comparison', ja: 'モデル比較', zh: '型号对比', es: 'Comparación de modelos', de: 'Modellvergleich' },
  'compare.back': { ko: '제품 도감으로', en: 'Back to catalog', ja: 'カタログに戻る', zh: '返回产品图鉴', es: 'Volver al catálogo', de: 'Zurück zum Katalog' },
  'compare.empty': {
    ko: '비교할 모델을 담아 주세요. 도감 카드의 ‘비교 담기’를 누르면 최대 3개까지 나란히 볼 수 있습니다.',
    en: 'Add models to compare. Use “Compare” on any dossier card to line up up to three.',
    ja: '比較するモデルを追加してください。ドシエカードの「比較に追加」で最大3件まで並べて表示できます。',
    zh: '请添加要对比的型号。在档案卡上点击“加入对比”即可并排查看最多 3 个。',
    es: 'Añade modelos para comparar. Con «Comparar» en cualquier ficha puedes alinear hasta tres.',
    de: 'Fügen Sie Modelle hinzu. Über „Vergleichen“ auf einer Dossierkarte lassen sich bis zu drei gegenüberstellen.',
  },
  'compare.remove': { ko: '비교에서 빼기', en: 'Remove', ja: '比較から外す', zh: '移出对比', es: 'Quitar', de: 'Entfernen' },
  'compare.attribute': { ko: '항목', en: 'Attribute', ja: '項目', zh: '项目', es: 'Atributo', de: 'Merkmal' },
  'compare.eyebrow': {
    ko: '모델 간 중립 사양 대조',
    en: 'Cross-Manufacturer Specification Matrix',
    ja: 'メーカー横断の仕様照合',
    zh: '跨厂商规格对照',
    es: 'Matriz de especificaciones entre fabricantes',
    de: 'Herstellerübergreifende Datenmatrix',
  },
  'compare.intro': {
    ko: '최대 3개 모델의 정격 사양, 단위, 원문 출처, 문서 수를 나란히 비교합니다.',
    en: 'Compare technical parameters, metric units, source verification tiers, and documentation side-by-side (up to 3 models).',
    ja: '最大3モデルの定格仕様、単位、原文出典、文書数を並べて比較します。',
    zh: '并排比较最多 3 个型号的额定规格、单位、原文来源与文档数量。',
    es: 'Compara valores nominales, unidades, fuentes y documentación de hasta tres modelos.',
    de: 'Bis zu drei Modelle mit Nennwerten, Einheiten, Quellen und Dokumenten nebeneinander vergleichen.',
  },
  'compare.addModel': { ko: '+ 비교 모델 추가 선택', en: '+ Add model to compare', ja: '＋ 比較モデルを追加', zh: '＋ 添加对比型号', es: '+ Añadir modelo', de: '+ Modell hinzufügen' },
  'compare.emptyTitle': { ko: '비교함에 담긴 모델이 없습니다', en: 'No models selected for comparison', ja: '比較対象のモデルがありません', zh: '尚无加入对比的型号', es: 'No hay modelos en la comparación', de: 'Keine Modelle im Vergleich' },
  'compare.browse': { ko: '제품 도감으로 이동', en: 'Browse Catalog', ja: '製品カタログへ', zh: '前往产品图鉴', es: 'Ir al catálogo', de: 'Zum Katalog' },
  'compare.domain': { ko: '분야', en: 'Domain', ja: '分野', zh: '领域', es: 'Ámbito', de: 'Bereich' },
  'compare.status': { ko: '정보 상태', en: 'Verification Status', ja: '情報状態', zh: '信息状态', es: 'Estado de verificación', de: 'Prüfstatus' },
  'compare.manuals': { ko: '연결 매뉴얼', en: 'Linked Manuals', ja: '連結マニュアル', zh: '关联手册', es: 'Manuales enlazados', de: 'Verknüpfte Handbücher' },

  // --- footer --------------------------------------------------------------
  'footer.principles': {
    ko: '공익 운영 원칙 · 무료 · 광고 없음 · 회원가입 불필요',
    en: 'Public-interest principles · Free · No ads · No account needed',
    ja: '公共運営の原則 · 無料 · 広告なし · 登録不要',
    zh: '公益运营原则 · 免费 · 无广告 · 无需注册',
    es: 'Principios de interés público · Gratis · Sin anuncios · Sin cuenta',
    de: 'Gemeinwohlprinzipien · Kostenlos · Keine Werbung · Kein Konto',
  },
  'footer.charter': {
    ko: '비상업 중립 제품 지식 아카이브입니다. 광고·결제·유료 순위 개입이 없으며, 원문 매뉴얼의 저작권은 각 제조사에 있습니다.',
    en: 'Non-commercial neutral product knowledge archive. No checkout, ads, or pay-to-rank. Original manual copyrights remain with each manufacturer.',
    ja: '非営利・中立の製品知識アーカイブです。広告・決済・有料順位の介入はなく、原本マニュアルの著作権は各メーカーに帰属します。',
    zh: '非商业中立的产品知识档案。没有广告、结算或付费排序干预，原始手册版权归各厂商所有。',
    es: 'Archivo neutral y sin ánimo de lucro. Sin pagos, anuncios ni posiciones de pago; los derechos de los manuales pertenecen a cada fabricante.',
    de: 'Nichtkommerzielles, neutrales Produktwissensarchiv. Keine Werbung, kein Checkout, keine bezahlten Platzierungen; Handbuchrechte liegen bei den Herstellern.',
  },
  'footer.contact': { ko: '문의 및 권리·정정 연락처:', en: 'Contact:', ja: 'お問い合わせ・権利・訂正：', zh: '联系与权利／更正：', es: 'Contacto y correcciones:', de: 'Kontakt und Korrekturen:' },
  'footer.knowledge': { ko: 'Knowledge Base · 교육 가이드', en: 'Knowledge Base', ja: 'Knowledge Base · 学習ガイド', zh: 'Knowledge Base · 学习指南', es: 'Base de conocimiento', de: 'Wissensbasis' },
  'footer.knowledgeOsint': { ko: '제품 OSINT 조사 모범 사례', en: 'OSINT Best Practices for Product Research', ja: '製品OSINT調査のベストプラクティス', zh: '产品 OSINT 调查最佳实践', es: 'Buenas prácticas de OSINT de producto', de: 'OSINT-Best Practices für Produktrecherche' },
  'footer.knowledgeOsintDesc': {
    ko: '모델·지역 SKU 교차 검증, 1차 출처 우선주의, 저작권 범위',
    en: 'Identifier triangulation, primary sources & archival ethics',
    ja: '型番・地域SKUの照合、一次出典の優先、著作権の範囲',
    zh: '型号与区域 SKU 交叉核验、优先一手来源、版权范围',
    es: 'Triangulación de identificadores, fuentes primarias y ética de archivo',
    de: 'Kennungsabgleich, Primärquellen und Archivethik',
  },
  'footer.knowledgeAuth': { ko: '정품 판별 및 인증 검증 가이드', en: 'Product Authentication & GS1 GTIN Verification', ja: '正規品判定と認証検証ガイド', zh: '正品判定与认证核验指南', es: 'Autenticación de producto y verificación GTIN', de: 'Produktauthentifizierung und GTIN-Prüfung' },
  'footer.knowledgeAuthDesc': {
    ko: 'Mod-10 체크 디지트 검사기, 3요소 인증 조회, 명판 점검',
    en: 'Live GTIN check-digit validator, UL/CE/KC lookup & nameplate checks',
    ja: 'Mod-10チェックデジット検証、UL/CE/KC照会、銘板確認',
    zh: 'Mod-10 校验位检测、UL/CE/KC 查询与铭牌核对',
    es: 'Validador de dígito de control, consulta UL/CE/KC y placa de características',
    de: 'GTIN-Prüfziffernrechner, UL/CE/KC-Abfrage und Typenschildprüfung',
  },
  'footer.knowledgeAll': { ko: 'Knowledge Base 전체 보기 →', en: 'Open Full Knowledge Base →', ja: 'Knowledge Base をすべて見る →', zh: '查看完整 Knowledge Base →', es: 'Ver toda la base de conocimiento →', de: 'Gesamte Wissensbasis öffnen →' },
  'footer.standards': { ko: '운영 기준 및 공개 데이터', en: 'Standards & Open Data', ja: '運営基準と公開データ', zh: '运营标准与开放数据', es: 'Estándares y datos abiertos', de: 'Standards und offene Daten' },
  'footer.privacy': { ko: '개인정보 처리방침', en: 'Privacy Policy', ja: 'プライバシーポリシー', zh: '隐私政策', es: 'Política de privacidad', de: 'Datenschutz' },
  'footer.terms': { ko: '이용약관', en: 'Terms of Use', ja: '利用規約', zh: '使用条款', es: 'Condiciones de uso', de: 'Nutzungsbedingungen' },
  'footer.rights': { ko: '저작권·정정·권리침해 신고', en: 'Copyright, Corrections & Takedown', ja: '著作権・訂正・権利侵害の申告', zh: '版权、更正与侵权申告', es: 'Derechos, correcciones y retirada', de: 'Urheberrecht, Korrekturen und Takedown' },
  'footer.admin': { ko: '관리자 검토 콘솔', en: 'Maintenance console', ja: '管理者コンソール', zh: '管理员控制台', es: 'Consola de administración', de: 'Wartungskonsole' },
  'footer.licence': {
    ko: '서지 메타데이터 및 요약 공개 범위: CC BY-SA 4.0 · 공식 매뉴얼 원문 권리는 각 제조사에 귀속됩니다.',
    en: 'Bibliographic summaries open under CC BY-SA 4.0 · Original manuals remain copyright of respective manufacturers.',
    ja: '書誌メタデータと要約の公開範囲：CC BY-SA 4.0 · 原本マニュアルの権利は各メーカーに帰属します。',
    zh: '书目元数据与摘要的公开范围：CC BY-SA 4.0 · 原始手册权利归各厂商所有。',
    es: 'Metadatos y resúmenes bajo CC BY-SA 4.0 · Los manuales originales pertenecen a cada fabricante.',
    de: 'Metadaten und Zusammenfassungen unter CC BY-SA 4.0 · Originalhandbücher bleiben Eigentum der Hersteller.',
  },

  // --- 404 -----------------------------------------------------------------
  'notfound.title': { ko: '이 주소에는 등록된 페이지가 없습니다', en: 'Nothing is published at this address', ja: 'このアドレスに公開ページはありません', zh: '该地址没有已发布的页面', es: 'No hay ninguna página publicada en esta dirección', de: 'Unter dieser Adresse ist nichts veröffentlicht' },
  'notfound.body': {
    ko: '주소가 바뀌었거나 모델 식별자가 정확하지 않을 수 있습니다. 모델번호로 다시 검색하거나 전체 도감을 열어보세요.',
    en: 'The address may have changed or the model identifier may be off. Search by model number or open the full catalog.',
    ja: 'アドレスが変わったか、型番が正確でない可能性があります。型番で再検索するか、カタログ全体をご覧ください。',
    zh: '地址可能已变更，或型号标识不准确。请用型号重新搜索，或浏览完整图鉴。',
    es: 'La dirección puede haber cambiado o el identificador no ser exacto. Busca por número de modelo o abre el catálogo completo.',
    de: 'Die Adresse hat sich möglicherweise geändert oder die Modellkennung ist ungenau. Suchen Sie erneut oder öffnen Sie den Katalog.',
  },
  'notfound.catalog': { ko: '제품 도감으로', en: 'Back to catalog', ja: '製品カタログへ', zh: '前往产品图鉴', es: 'Ir al catálogo', de: 'Zum Katalog' },
  'notfound.rights': { ko: '권리·정정 신고', en: 'Copyright & corrections', ja: '著作権・訂正の申告', zh: '版权与更正申告', es: 'Derechos y correcciones', de: 'Rechte und Korrekturen' },

  // --- auth / toasts -------------------------------------------------------
  'toast.signedIn': { ko: 'Google 계정으로 로그인되었습니다.', en: 'Signed in with Google.', ja: 'Google アカウントでログインしました。', zh: '已使用 Google 账号登录。', es: 'Sesión iniciada con Google.', de: 'Mit Google angemeldet.' },
  'toast.signInFailed': {
    ko: '로그인 창이 닫혔거나 인증에 실패했습니다.',
    en: 'Sign-in cancelled or failed.',
    ja: 'ログイン画面が閉じられたか、認証に失敗しました。',
    zh: '登录窗口已关闭或验证失败。',
    es: 'Se canceló el inicio de sesión o falló.',
    de: 'Anmeldung abgebrochen oder fehlgeschlagen.',
  },
  'toast.signedOut': { ko: '로그아웃되었습니다.', en: 'Signed out.', ja: 'ログアウトしました。', zh: '已退出登录。', es: 'Sesión cerrada.', de: 'Abgemeldet.' },
  'toast.compareLimit': {
    ko: '모델 비교는 최대 3개까지 동시에 담을 수 있습니다.',
    en: 'Compare tray holds up to 3 models at a time.',
    ja: 'モデル比較は同時に3件までです。',
    zh: '型号对比最多同时放入 3 个。',
    es: 'La bandeja de comparación admite 3 modelos como máximo.',
    de: 'Der Vergleich fasst höchstens 3 Modelle.',
  },
  'toast.saved': { ko: '내 저장 목록에 추가했습니다.', en: 'Saved to your workspace.', ja: '保存リストに追加しました。', zh: '已加入我的收藏。', es: 'Añadido a guardados.', de: 'Zur Merkliste hinzugefügt.' },
  'toast.unsaved': { ko: '저장 목록에서 제거했습니다.', en: 'Removed from saved list.', ja: '保存リストから削除しました。', zh: '已从收藏中移除。', es: 'Eliminado de guardados.', de: 'Aus der Merkliste entfernt.' },
  'toast.published': {
    ko: '새 제품 도감이 공개 저장소에 등록되었습니다. 공유 QR로 바로 배포할 수 있습니다.',
    en: 'New product dossier published. Share it right away with its QR code.',
    ja: '新しい製品ドシエを公開リポジトリに登録しました。共有QRですぐ配布できます。',
    zh: '新产品档案已登记到公开库，可用分享二维码立即发布。',
    es: 'Nueva ficha publicada. Compártela de inmediato con su código QR.',
    de: 'Neues Produktdossier veröffentlicht. Sofort per QR-Code teilbar.',
  },
  'toast.reportSent': {
    ko: '수정 제보가 공개 이력에 접수되었습니다.',
    en: 'Correction report submitted to public log.',
    ja: '修正の報告を公開履歴に受け付けました。',
    zh: '更正报告已提交至公开记录。',
    es: 'Informe de corrección enviado al registro público.',
    de: 'Korrekturmeldung im öffentlichen Protokoll erfasst.',
  },
  'toast.claimSent': {
    ko: '제조사 소유권 확인 요청이 비공개 심사 대기열에 등록되었습니다.',
    en: 'Ownership claim submitted privately for domain verification.',
    ja: 'メーカー所有権の確認申請を非公開の審査待ちとして登録しました。',
    zh: '厂商所有权确认申请已进入非公开审核队列。',
    es: 'La solicitud de titularidad se registró en la cola privada de revisión.',
    de: 'Eigentumsanspruch wurde vertraulich zur Domänenprüfung eingereicht.',
  },

  // --- legal ---------------------------------------------------------------
  'legal.back': { ko: '제품 도감으로', en: 'Back to catalog', ja: '製品カタログへ', zh: '前往产品图鉴', es: 'Volver al catálogo', de: 'Zum Katalog' },
  'legal.updated': { ko: '최종 개정', en: 'Last updated', ja: '最終改訂', zh: '最后修订', es: 'Última revisión', de: 'Zuletzt aktualisiert' },
  'legal.badge': { ko: '공익 운영 · 무료 · 광고 없음', en: 'Public interest · Free · No ads', ja: '公共運営 · 無料 · 広告なし', zh: '公益运营 · 免费 · 无广告', es: 'Interés público · Gratis · Sin anuncios', de: 'Gemeinwohl · Kostenlos · Keine Werbung' },
  'legal.principles': { ko: '운영 원칙', en: 'Operating principles', ja: '運営原則', zh: '运营原则', es: 'Principios de operación', de: 'Betriebsgrundsätze' },
  'legal.titles': {
    ko: '법적 고지',
    en: 'Legal notice',
    ja: '法的通知',
    zh: '法律声明',
    es: 'Aviso legal',
    de: 'Rechtliche Hinweise',
  },
  'legal.authoritativeNotice': {
    ko: '이 문서의 기준본은 한국어·영문본이며, 아래에는 영문 전문을 표시합니다. 번역 열람 안내이며 법적 효력은 기준본을 따릅니다.',
    en: 'The Korean and English texts are the authoritative versions; the English text is shown below.',
    ja: 'この文書の基準版は韓国語・英語版です。以下には英語の全文を表示します。翻訳は参照用であり、法的効力は基準版に従います。',
    zh: '本文档的基准版本为韩文与英文，下方显示英文全文。译文仅供参照，法律效力以基准版本为准。',
    es: 'Las versiones coreana e inglesa son las oficiales; a continuación se muestra el texto en inglés.',
    de: 'Maßgeblich sind die koreanische und englische Fassung; unten steht der englische Text.',
  },
  'legal.privacy': { ko: '개인정보 처리방침', en: 'Privacy', ja: 'プライバシー', zh: '隐私', es: 'Privacidad', de: 'Datenschutz' },
  'legal.terms': { ko: '이용약관', en: 'Terms', ja: '利用規約', zh: '条款', es: 'Términos', de: 'Bedingungen' },
  'legal.rights': { ko: '권리·정정', en: 'Rights', ja: '権利・訂正', zh: '权利与更正', es: 'Derechos', de: 'Rechte' },

  // --- share modal ----------------------------------------------------------
  'share.title': { ko: '공유 링크 & QR 코드 생성', en: 'Share Link & Printable QR Code', ja: '共有リンクとQRコードを作成', zh: '生成分享链接与二维码', es: 'Crear enlace y código QR', de: 'Link und QR-Code erstellen' },
  'share.targetLang': { ko: '도착 페이지 언어 설정', en: 'Target Language', ja: '遷移先の言語', zh: '目标页面语言', es: 'Idioma de destino', de: 'Zielsprache' },
  'share.printNote': {
    ko: '제품 포장, 매뉴얼 인쇄물 또는 현장 장비 라벨에 부착해 다국어 사양으로 바로 연결하세요.',
    en: 'Print on packaging, manuals, or equipment labels for instant multilingual specification lookup.',
    ja: '製品包装、マニュアル印刷物、現場機器のラベルに貼ると、多言語の仕様に直接つながります。',
    zh: '可印在包装、手册或设备标签上，直接连接到多语言规格。',
    es: 'Imprímelo en envases, manuales o etiquetas de equipo para acceder al instante a las especificaciones multilingües.',
    de: 'Auf Verpackungen, Handbüchern oder Geräteetiketten anbringen – führt direkt zu mehrsprachigen Daten.',
  },
  'share.copied': { ko: '복사됨', en: 'Copied', ja: 'コピー済み', zh: '已复制', es: 'Copiado', de: 'Kopiert' },
  'share.copy': { ko: '복사', en: 'Copy', ja: 'コピー', zh: '复制', es: 'Copiar', de: 'Kopieren' },
  'share.gs1': { ko: 'GS1 바코드 진입점: ', en: 'GS1 barcode resolver: ', ja: 'GS1バーコードの入口：', zh: 'GS1 条码入口：', es: 'Resolutor de código GS1: ', de: 'GS1-Barcode-Auflösung: ' },
  'share.note': {
    ko: '고유 실경로 링크입니다. 서지 메타데이터·요약은 {licence}, 원문 매뉴얼 권리는 각 제조사에 있습니다.',
    en: 'Canonical dossier path. Metadata and summaries are {licence}; manuals remain with their manufacturers.',
    ja: '固有の実パスリンクです。書誌メタデータ・要約は {licence}、原本マニュアルの権利は各メーカーにあります。',
    zh: '这是档案的正式路径链接。书目元数据与摘要采用 {licence}，原始手册权利归各厂商所有。',
    es: 'Es la ruta canónica de la ficha. Los metadatos y resúmenes están bajo {licence}; los manuales pertenecen a sus fabricantes.',
    de: 'Kanonischer Dossier-Pfad. Metadaten und Zusammenfassungen unter {licence}; Handbücher gehören den Herstellern.',
  },

  // --- view meta descriptions (server-rendered SEO) -----------------------
  'view.submitDesc': {
    ko: '제품 공식 URL, 사양서 텍스트, PDF를 올리면 AI가 초안을 만들고 출처·확인일과 함께 등록됩니다.',
    en: 'Paste an official product URL, spec text or PDF datasheet. AI drafts the record, you review it, and it is published with its source and verification date.',
    ja: '製品の公式URL、仕様テキスト、PDFをアップロードすると、AIが草案を作成し、出典・確認日とともに登録されます。',
    zh: '上传产品官方网址、规格文本或 PDF，AI 会生成草案，并连同来源与核实日期一起登记。',
    es: 'Pega la URL oficial, el texto de especificaciones o un PDF: la IA prepara un borrador que se publica con su fuente y fecha de verificación.',
    de: 'Offizielle Produkt-URL, Datenblatt-Text oder PDF einfügen: Die KI erstellt einen Entwurf, der mit Quelle und Prüfdatum veröffentlicht wird.',
  },
  'view.knowledgeDesc': {
    ko: '모델번호·지역 SKU·GTIN 교차 검증, GS1 Mod-10 체크 디지트 검사기, 정품 판별, 원문 출처 확인 방법을 정리한 무료 교육 자료.',
    en: 'Free guides on identifier triangulation, GS1 Mod-10 check-digit validation, counterfeit checks and primary-source research.',
    ja: '型番・地域SKU・GTINの照合、GS1 Mod-10チェックデジット検証、正規品判定、一次出典の確認方法をまとめた無料教材。',
    zh: '整理型号、区域 SKU、GTIN 交叉核验，GS1 Mod-10 校验位检测，正品判定与一手来源核对的免费教材。',
    es: 'Guías gratuitas sobre triangulación de identificadores, validación Mod-10, detección de falsificaciones y fuentes primarias.',
    de: 'Kostenlose Leitfäden zu Kennungsabgleich, GS1-Prüfziffer, Fälschungserkennung und Primärquellen.',
  },
  'view.privacyDesc': {
    ko: '회원가입 없이 열람할 수 있으며, 계정은 저장·기여 시에만 선택적으로 사용됩니다. 수집 항목·보관·처리 위탁·광고 미사용을 안내합니다.',
    en: 'No account is required to read anything. This policy explains what is stored when you optionally sign in, how AI requests are processed and which processors are used.',
    ja: '登録なしで閲覧できます。アカウントは保存・投稿時のみ任意で使用されます。収集項目、保管、業務委託、広告不使用を説明します。',
    zh: '无需注册即可查阅，账号仅在收藏与投稿时可选使用。说明收集项、保管、委托处理与不使用广告。',
    es: 'No se necesita cuenta para leer. La cuenta solo se usa al guardar o contribuir. Explica qué se almacena, durante cuánto tiempo y qué proveedores intervienen.',
    de: 'Lesen ist ohne Konto möglich; ein Konto wird nur zum Speichern oder Beitragen genutzt. Erklärt gespeicherte Daten, Aufbewahrung und Dienstleister.',
  },
  'view.termsDesc': {
    ko: '무료·비상업 공익 서비스의 이용 조건, 콘텐츠 라이선스, 금지 행위, 보증의 한계를 안내합니다.',
    en: 'Terms for this free, non-commercial public-interest service: content licensing, acceptable use, absence of warranty, and how corrections are handled.',
    ja: '無料・非営利の公共サービスの利用条件、コンテンツライセンス、禁止行為、保証の限界を説明します。',
    zh: '说明本免费非营利用公共平台的使用条件、内容许可、禁止行为与担保限制。',
    es: 'Condiciones de este servicio público y gratuito: licencias de contenido, uso aceptable, ausencia de garantía y correcciones.',
    de: 'Bedingungen dieses kostenlosen, nichtkommerziellen Gemeinwohldienstes: Inhaltslizenzen, zulässige Nutzung, Gewährleistungsausschluss, Korrekturen.',
  },
  'view.rightsDesc': {
    ko: '제조사·권리자를 위한 안내: 원문 매뉴얼은 링크만 제공하며 복제하지 않습니다. 삭제·정정 요청 접수 절차와 기한을 안내합니다.',
    en: 'For manufacturers and rights holders: manuals are linked, never copied. How to request a correction or removal, and how quickly we respond.',
    ja: 'メーカー・権利者向けの案内：原本マニュアルはリンクのみで、複製しません。削除・訂正の申告手続きと期限を説明します。',
    zh: '面向厂商与权利方：原始手册仅提供链接，不复制。说明删除与更正的申告流程和时限。',
    es: 'Para fabricantes y titulares de derechos: los manuales solo se enlazan, nunca se copian. Procedimiento y plazos de corrección.',
    de: 'Für Hersteller und Rechteinhaber: Handbücher werden nur verlinkt, nie kopiert. Ablauf und Fristen für Korrektur und Entfernung.',
  },
};

/** Look up a one-off sentence; English is the fallback so nothing renders blank. */
export function msg(lang: UILanguage, key: string): string {
  const entry = MESSAGES[key];
  if (!entry) return key;
  return entry[lang] || entry.en || key;
}
