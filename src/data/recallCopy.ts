/**
 * Recall page copy, shared by the server renderer and the browser view.
 *
 * One dictionary so the SSR `<noscript>` body, the meta description and the
 * hydrated page never drift apart. `ja`, `zh`, `es`, `de` here are interface
 * translations; the alert body itself comes from the stored translation draft or
 * the source text.
 */
import type { UILanguage } from '../types';

export interface RecallCopy {
  eyebrow: string;
  indexTitle: string;
  indexDescription: string;
  empty: string;
  conclusionMatched: string;
  conclusionProbable: string;
  conclusionUnmatched: string;
  checkTitle: string;
  brandLabel: string;
  modelLabel: string;
  barcodeLabel: string;
  batchLabel: string;
  categoryLabel: string;
  groupLabel: string;
  tagsTitle: string;
  vowTitle: string;
  vowBody: string;
  /** Public-interest card for a Building & Construction alert (material/installation risk). */
  vowTitleConstruction: string;
  vowBodyConstruction: string;
  vowLink: string;
  hazardTitle: string;
  measuresTitle: string;
  consumerTitle: string;
  sourceTitle: string;
  publishedLabel: string;
  jurisdictionLabel: string;
  standardsTitle: string;
  faqTitle: string;
  faqQ1: string;
  faqA1: string;
  faqQ2: string;
  faqA2: string;
  faqQ3: string;
  faqA3: string;
  relatedTitle: string;
  brandHubTitle: string;
  brandHubDesc: string;
  modelHubTitle: string;
  modelHubDesc: string;
  matchedDossier: string;
  translatedNote: string;
  originalNote: string;
  indexLink: string;
  onProductTitle: string;
  onProductVerify: string;
  onProductMore: string;
  dossierLink: string;
  /** Heading above the facet links on the recall index. */
  filterTitle: string;
  pageLabel: string;
  totalLabel: string;
  previousLabel: string;
  nextLabel: string;
}

export const RECALL_COPY: Record<UILanguage, RecallCopy> = {
  ko: {
    eyebrow: '세계 제품 리콜·안전공표 · 공식 원문 연결',
    indexTitle: '세계 제품 리콜 정보 — EU·미국·한국 공표 원문',
    indexDescription:
      'EU Safety Gate·미국 CPSC·미국 NHTSA(자동차·타이어·카시트)·캐나다 보건부·영국 OPSS·한국 제품안전정보센터·국토교통부 자동차리콜센터·openFDA가 공표한 리콜을 자동차·가전·생활·건축자재·설비·어린이·식품·의약·산업 등 9개 제품군으로 정리했습니다. 모델명·바코드·위해 내용·조치·원문 링크를 회원가입·광고 없이 무료 열람.',
    empty: '이 조건에 해당하는 리콜이 아직 없습니다.',
    conclusionMatched: '이 제품은 리콜 대상입니다 — 도감에 같은 식별자로 등록된 제품이 있습니다.',
    conclusionProbable: '같은 모델번호가 확인되었습니다 — 구매처·배치번호를 함께 확인하세요.',
    conclusionUnmatched: '이 리콜은 아직 제품 도감과 연결되지 않았습니다. 아래 식별자로 직접 확인하세요.',
    checkTitle: '내 제품이 대상인지 확인하는 방법',
    brandLabel: '브랜드·제조사',
    modelLabel: '모델번호',
    barcodeLabel: '바코드(GTIN)',
    batchLabel: '배치·생산번호',
    categoryLabel: '공표 분류',
    groupLabel: '제품군',
    tagsTitle: '검색 태그',
    vowTitle: '공익 확인·제보 안내',
    vowBody:
      '이 제품·리콜의 국내 유통 경로, 공급망, 피해 사실에 대한 심층 확인이나 공익 제보가 필요하면 VOW 조사 데스크로 알려 주세요. 광고가 아니라 공익 목적의 안내입니다.',
    vowTitleConstruction: '공익 확인·제보 안내 — 건축자재·설비',
    vowBodyConstruction:
      '이 건축자재·설비 리콜의 국내 유통·납품 경로, 실제 시공 현장, 하자·피해 사실에 대한 사실확인이나 자재·시공 리스크 문의, 공익 제보가 필요하면 VOW 조사 데스크로 알려 주세요. 광고가 아니라 공익 목적의 안내입니다.',
    vowLink: 'VOW 조사 데스크 (vow.ai.kr/ask) →',
    hazardTitle: '무엇이 위험한가',
    measuresTitle: '제조사·당국이 취한 조치',
    consumerTitle: '소비자가 할 일',
    sourceTitle: '공식 원문 출처',
    publishedLabel: '공표일',
    jurisdictionLabel: '관할',
    standardsTitle: '원문이 인용한 규격·법령',
    faqTitle: '자주 묻는 질문',
    faqQ1: '내 제품이 리콜 대상인지 어떻게 확인하나요?',
    faqA1:
      '모델번호와 바코드를 제품 라벨에서 확인하고, 이 페이지의 식별자와 대조하세요. 모델번호만 일치하는 경우에는 같은 번호가 다른 제품에 쓰일 수 있으므로 구매 시기·배치번호를 함께 확인해야 합니다.',
    faqQ2: '리콜된 제품은 어떻게 처리해야 하나요?',
    faqA2:
      '제조사 또는 판매처가 공지한 조치(회수·교환·환불·수리)를 따르세요. 이 사이트는 원문에 적힌 조치만 정리하며, 임의로 안전하다고 판단하지 않습니다.',
    faqQ3: '이 페이지의 정보 출처는 어디인가요?',
    faqA3:
      '각 리콜은 공표 기관의 원문을 그대로 링크합니다(EU Safety Gate, 미국 CPSC, 미국 NHTSA, 캐나다 보건부, 영국 OPSS, 한국 제품안전정보센터, 국토교통부 자동차리콜센터, openFDA). 요약·번역은 82OPEN이 작성한 것이며 원문과 다를 수 있습니다.',
    relatedTitle: '같은 브랜드·모델의 다른 리콜',
    brandHubTitle: '브랜드별 리콜',
    brandHubDesc: '이 브랜드의 공표된 리콜을 모았습니다.',
    modelHubTitle: '모델번호별 리콜',
    modelHubDesc: '이 모델번호로 공표된 리콜입니다.',
    matchedDossier: '제품 도감에서 보기',
    translatedNote: '아래 요약은 AI 초안 번역이며 원문과 다를 수 있습니다. 판단은 원문을 기준으로 하세요.',
    originalNote: '이 언어의 번역 초안이 아직 없어 원문 언어로 표시합니다.',
    indexLink: '전체 리콜 목록',
    onProductTitle: '리콜·안전공표',
    onProductVerify: '확인 필요 — 모델번호만 일치',
    onProductMore: '리콜 원문 보기',
    dossierLink: '제품 도감',
    filterTitle: '제품군·출처·위해 유형으로 좁히기',
    pageLabel: '페이지',
    totalLabel: '전체',
    previousLabel: '이전',
    nextLabel: '다음',
  },
  en: {
    eyebrow: 'Global product recalls & safety notices · official sources',
    indexTitle: 'Global product recalls — official EU, US and Korean notices',
    indexDescription:
      'Recalls published by the EU Safety Gate, US CPSC, US NHTSA (vehicles, tires, car seats), Health Canada, UK OPSS, the Korea Product Safety Information Centre, Korea’s auto recall centre and openFDA, grouped into 9 product groups — automotive, appliances, home, building & construction, children, food and drugs, industrial and more — with model number, barcode, hazard, remedy and original source link. Free, no account, no ads.',
    empty: 'No recall matches these filters yet.',
    conclusionMatched: 'This product is part of a recall — a dossier with the same identifier exists.',
    conclusionProbable: 'The model number matches — check your purchase date and batch number as well.',
    conclusionUnmatched: 'This alert is not linked to a dossier yet. Verify it with the identifiers below.',
    checkTitle: 'How to check whether your product is affected',
    brandLabel: 'Brand / manufacturer',
    modelLabel: 'Model number',
    barcodeLabel: 'Barcode (GTIN)',
    batchLabel: 'Batch / production number',
    categoryLabel: 'Published category',
    groupLabel: 'Product group',
    tagsTitle: 'Search tags',
    vowTitle: 'Public-interest verification & tip-off',
    vowBody:
      'If you need a deeper check of how this product or recall circulated in Korea — its supply chain or reported harm — or want to file a public-interest tip, contact the VOW investigations desk. This is a public-interest notice, not an advertisement.',
    vowTitleConstruction: 'Public-interest verification & tip-off — building & construction',
    vowBodyConstruction:
      'If you need the Korean distribution or supply route of this building material or system checked, or the installation site, reported defect or material and installation risk verified — or want to file a public-interest tip — contact the VOW investigations desk. This is a public-interest notice, not an advertisement.',
    vowLink: 'VOW investigations desk (vow.ai.kr/ask) →',
    hazardTitle: 'What the hazard is',
    measuresTitle: 'Measures taken by the company or authority',
    consumerTitle: 'What consumers should do',
    sourceTitle: 'Official source',
    publishedLabel: 'Published',
    jurisdictionLabel: 'Jurisdiction',
    standardsTitle: 'Standards and regulations cited',
    faqTitle: 'Frequently asked questions',
    faqQ1: 'How do I know whether my product is recalled?',
    faqA1:
      'Check the model number and barcode on the product label against the identifiers on this page. If only the model number matches, the same number may be used by a different product, so also compare the purchase period and batch number.',
    faqQ2: 'What should I do with a recalled product?',
    faqA2:
      'Follow the remedy the manufacturer or seller announced (return, replacement, refund or repair). This site restates the published remedy only and never decides on its own that a product is safe.',
    faqQ3: 'Where does this information come from?',
    faqA3:
      'Every recall links to the publishing authority (EU Safety Gate, US CPSC, US NHTSA, Health Canada, UK OPSS, Korea Product Safety Information Centre, Korea auto recall centre, openFDA). Summaries and translations are written by 82OPEN and may differ from the original.',
    relatedTitle: 'Other recalls for this brand or model',
    brandHubTitle: 'Recalls by brand',
    brandHubDesc: 'Published recalls for this brand.',
    modelHubTitle: 'Recalls by model number',
    modelHubDesc: 'Recalls published for this model number.',
    matchedDossier: 'Open the dossier',
    translatedNote: 'The summary below is an AI draft translation and may differ from the source. Rely on the original.',
    originalNote: 'No translation draft exists for this language yet, so the source text is shown.',
    indexLink: 'All recalls',
    onProductTitle: 'Recalls & safety notices',
    onProductVerify: 'Verify — model number only',
    onProductMore: 'Read the official notice',
    dossierLink: 'Product dossier',
    filterTitle: 'Narrow by product group, authority or hazard',
    pageLabel: 'Page',
    totalLabel: 'Total',
    previousLabel: 'Previous',
    nextLabel: 'Next',
  },
  ja: {
    eyebrow: '世界の製品リコール・安全情報 · 公式原文リンク',
    indexTitle: '世界の製品リコール情報 — EU・米国・韓国の公式発表',
    indexDescription:
      'EU Safety Gate、米国 CPSC、米国 NHTSA（自動車・タイヤ・チャイルドシート）、カナダ保健省、英国 OPSS、韓国製品安全情報センター、韓国国土交通部自動車リコールセンター、openFDA が公表したリコールを、自動車・家電・生活・建築資材・設備・子ども・食品・医薬など9つの製品グループに整理しています。登録不要・広告なしで無料閲覧。',
    empty: 'この条件に該当するリコールはまだありません。',
    conclusionMatched: 'この製品はリコール対象です — 同じ識別子のドシエが登録されています。',
    conclusionProbable: '型番が一致しました — 購入時期とロット番号も併せて確認してください。',
    conclusionUnmatched: 'このリコールはまだドシエに紐づいていません。下の識別子で確認してください。',
    checkTitle: '自分の製品が対象か確認する方法',
    brandLabel: 'ブランド・メーカー',
    modelLabel: '型番',
    barcodeLabel: 'バーコード(GTIN)',
    batchLabel: 'ロット・製造番号',
    categoryLabel: '公表区分',
    groupLabel: '製品グループ',
    tagsTitle: '検索タグ',
    vowTitle: '公益の確認・通報のご案内',
    vowBody:
      'この製品・リコールの韓国内での流通経路、サプライチェーン、被害の事実について詳しい確認や公益通報が必要な場合は、VOW 調査デスクまでお知らせください。広告ではなく公益目的のご案内です。',
    vowTitleConstruction: '公益の確認・通報のご案内 — 建築資材・設備',
    vowBodyConstruction:
      'この建築資材・設備リコールの韓国内での流通・納入経路、実際の施工現場、不具合・被害の事実についての事実確認や資材・施工リスクのご相談、公益通報が必要な場合は、VOW 調査デスクまでお知らせください。広告ではなく公益目的のご案内です。',
    vowLink: 'VOW 調査デスク (vow.ai.kr/ask) →',
    hazardTitle: '危険の内容',
    measuresTitle: '事業者・当局が取った措置',
    consumerTitle: '消費者がすべきこと',
    sourceTitle: '公式原文',
    publishedLabel: '公表日',
    jurisdictionLabel: '管轄',
    standardsTitle: '原文が引用する規格・法令',
    faqTitle: 'よくある質問',
    faqQ1: '自分の製品がリコール対象か確認するには？',
    faqA1:
      '製品ラベルの型番とバーコードを、このページの識別子と照合してください。型番のみ一致する場合は同じ番号が別製品に使われることがあるため、購入時期とロット番号も確認してください。',
    faqQ2: 'リコール製品はどうすればよいですか？',
    faqA2:
      'メーカーまたは販売店が告知した措置（回収・交換・返金・修理）に従ってください。本サイトは原文の措置を整理するのみで、独自に安全と判断することはありません。',
    faqQ3: 'この情報の出典はどこですか？',
    faqA3:
      '各リコールは公表機関の原文にリンクしています（EU Safety Gate、米国 CPSC、米国 NHTSA、カナダ保健省、英国 OPSS、韓国製品安全情報センター、韓国自動車リコールセンター、openFDA）。要約・翻訳は 82OPEN が作成したもので、原文と異なる場合があります。',
    relatedTitle: '同じブランド・型番の他のリコール',
    brandHubTitle: 'ブランド別リコール',
    brandHubDesc: 'このブランドの公表リコールです。',
    modelHubTitle: '型番別リコール',
    modelHubDesc: 'この型番で公表されたリコールです。',
    matchedDossier: 'ドシエを見る',
    translatedNote: '以下の要約は AI 草案翻訳であり原文と異なる場合があります。判断は原文に基づいてください。',
    originalNote: 'この言語の翻訳草案がまだないため、原文言語で表示します。',
    indexLink: 'リコール一覧',
    onProductTitle: 'リコール・安全情報',
    onProductVerify: '要確認 — 型番のみ一致',
    onProductMore: '公式発表を読む',
    dossierLink: '製品ドシエ',
    filterTitle: '製品グループ・発表機関・危険の種類で絞り込む',
    pageLabel: 'ページ',
    totalLabel: '合計',
    previousLabel: '前へ',
    nextLabel: '次へ',
  },
  zh: {
    eyebrow: '全球产品召回与安全公告 · 官方原文链接',
    indexTitle: '全球产品召回信息 — 欧盟、美国、韩国官方公告',
    indexDescription:
      '汇总欧盟 Safety Gate、美国 CPSC、美国 NHTSA（汽车、轮胎、儿童座椅）、加拿大卫生部、英国 OPSS、韩国产品安全信息中心、韩国国土交通部汽车召回中心与 openFDA 公布的召回，按汽车、家电、生活、建筑建材与设备、儿童、食品、医药等 9 个产品类别整理，附型号、条码、危害、处理措施与原文链接。无需注册、无广告，免费查阅。',
    empty: '暂时没有符合该条件的召回。',
    conclusionMatched: '该产品属于召回范围 — 档案库中已有相同标识的产品。',
    conclusionProbable: '型号一致 — 请同时核对购买时间与批次号。',
    conclusionUnmatched: '该召回尚未与产品档案关联，请用下方标识自行核对。',
    checkTitle: '如何确认自己的产品是否在召回范围内',
    brandLabel: '品牌 / 制造商',
    modelLabel: '型号',
    barcodeLabel: '条码 (GTIN)',
    batchLabel: '批次 / 生产编号',
    categoryLabel: '公告分类',
    groupLabel: '产品类别',
    tagsTitle: '搜索标签',
    vowTitle: '公共利益核查与举报渠道',
    vowBody:
      '如需进一步核查该产品或召回在韩国国内的流通渠道、供应链及损害事实，或进行公共利益举报，请联系 VOW 调查台。这是公益性质的提示，并非广告。',
    vowTitleConstruction: '公共利益核查与举报渠道 — 建筑建材与设备',
    vowBodyConstruction:
      '如需对该建筑建材或设备召回在韩国国内的流通、供货渠道、实际施工工地及缺陷损害事实进行核查，或就材料与施工风险进行咨询、进行公共利益举报，请联系 VOW 调查台。这是公益性质的提示，并非广告。',
    vowLink: 'VOW 调查台 (vow.ai.kr/ask) →',
    hazardTitle: '危害内容',
    measuresTitle: '企业或主管部门采取的措施',
    consumerTitle: '消费者应如何处理',
    sourceTitle: '官方原文',
    publishedLabel: '公布日期',
    jurisdictionLabel: '管辖区',
    standardsTitle: '原文引用的标准与法规',
    faqTitle: '常见问题',
    faqQ1: '怎样确认我的产品是否被召回？',
    faqA1:
      '请在产品标签上找到型号与条码，并与本页的标识核对。若仅型号一致，同一型号可能用于其他产品，还需核对购买时间与批次号。',
    faqQ2: '被召回的产品该怎么处理？',
    faqA2:
      '请遵循制造商或销售商公告的措施（退货、更换、退款或维修）。本站只整理原文中的措施，不会自行判断产品是否安全。',
    faqQ3: '这些信息来自哪里？',
    faqA3:
      '每条召回都链接到公布机构的原文（欧盟 Safety Gate、美国 CPSC、美国 NHTSA、加拿大卫生部、英国 OPSS、韩国产品安全信息中心、韩国汽车召回中心、openFDA）。摘要与翻译由 82OPEN 撰写，可能与原文不同。',
    relatedTitle: '同品牌、同型号的其他召回',
    brandHubTitle: '按品牌查看召回',
    brandHubDesc: '该品牌已公布的召回。',
    modelHubTitle: '按型号查看召回',
    modelHubDesc: '该型号已公布的召回。',
    matchedDossier: '查看产品档案',
    translatedNote: '以下摘要为 AI 草案翻译，可能与原文不同。请以原文为准。',
    originalNote: '该语言暂无翻译草案，因此显示原文语言。',
    indexLink: '全部召回',
    onProductTitle: '召回与安全公告',
    onProductVerify: '需核对 — 仅型号一致',
    onProductMore: '阅读官方公告',
    dossierLink: '产品档案',
    filterTitle: '按产品类别、发布机构或危害类型筛选',
    pageLabel: '页',
    totalLabel: '合计',
    previousLabel: '上一页',
    nextLabel: '下一页',
  },
  es: {
    eyebrow: 'Retiradas y avisos de seguridad · fuentes oficiales',
    indexTitle: 'Retiradas de productos en el mundo — avisos oficiales de la UE, EE. UU. y Corea',
    indexDescription:
      'Retiradas publicadas por EU Safety Gate, la CPSC de EE. UU., la NHTSA (vehículos, neumáticos, sillas de coche), Health Canada, la OPSS del Reino Unido, el Centro de Información de Seguridad de Productos de Corea, el centro de retiradas de automóviles de Corea y openFDA, agrupadas en 9 grupos de producto (automoción, electrodomésticos, hogar, materiales y equipos de construcción, niños, alimentación y fármacos, industrial y más), con modelo, código de barras, riesgo, medidas y enlace a la fuente original. Gratis, sin cuenta y sin anuncios.',
    empty: 'Todavía no hay retiradas que coincidan con estos filtros.',
    conclusionMatched: 'Este producto está afectado por una retirada: existe una ficha con el mismo identificador.',
    conclusionProbable: 'El modelo coincide; compruebe también la fecha de compra y el número de lote.',
    conclusionUnmatched: 'Este aviso aún no está vinculado a una ficha. Verifíquelo con los identificadores de abajo.',
    checkTitle: 'Cómo comprobar si su producto está afectado',
    brandLabel: 'Marca / fabricante',
    modelLabel: 'Número de modelo',
    barcodeLabel: 'Código de barras (GTIN)',
    batchLabel: 'Lote / número de producción',
    categoryLabel: 'Categoría publicada',
    groupLabel: 'Grupo de producto',
    tagsTitle: 'Etiquetas de búsqueda',
    vowTitle: 'Verificación y denuncia de interés público',
    vowBody:
      'Si necesita una comprobación más profunda de cómo circuló este producto o retirada en Corea —su cadena de suministro o los daños notificados— o desea presentar una denuncia de interés público, escriba al escritorio de investigaciones VOW. Es un aviso de interés público, no un anuncio.',
    vowTitleConstruction: 'Verificación y denuncia de interés público — construcción',
    vowBodyConstruction:
      'Si necesita comprobar la distribución o el suministro de este material o equipo de construcción en Corea, el lugar de instalación, los defectos notificados o los riesgos del material y de la instalación, o desea presentar una denuncia de interés público, escriba al escritorio de investigaciones VOW. Es un aviso de interés público, no un anuncio.',
    vowLink: 'Escritorio de investigaciones VOW (vow.ai.kr/ask) →',
    hazardTitle: 'Cuál es el riesgo',
    measuresTitle: 'Medidas adoptadas por la empresa o la autoridad',
    consumerTitle: 'Qué debe hacer el consumidor',
    sourceTitle: 'Fuente oficial',
    publishedLabel: 'Publicado',
    jurisdictionLabel: 'Jurisdicción',
    standardsTitle: 'Normas y reglamentos citados',
    faqTitle: 'Preguntas frecuentes',
    faqQ1: '¿Cómo sé si mi producto está retirado?',
    faqA1:
      'Compruebe el número de modelo y el código de barras de la etiqueta con los identificadores de esta página. Si solo coincide el modelo, ese número puede usarse en otro producto, así que compare también la fecha de compra y el lote.',
    faqQ2: '¿Qué hago con un producto retirado?',
    faqA2:
      'Siga la medida anunciada por el fabricante o el vendedor (devolución, sustitución, reembolso o reparación). Este sitio solo reproduce la medida publicada y nunca decide por su cuenta que un producto es seguro.',
    faqQ3: '¿De dónde procede esta información?',
    faqA3:
      'Cada retirada enlaza a la autoridad que la publicó (EU Safety Gate, CPSC de EE. UU., NHTSA, Health Canada, OPSS del Reino Unido, Centro de Información de Seguridad de Productos de Corea, centro coreano de retiradas de automóviles, openFDA). Los resúmenes y traducciones los redacta 82OPEN y pueden diferir del original.',
    relatedTitle: 'Otras retiradas de esta marca o modelo',
    brandHubTitle: 'Retiradas por marca',
    brandHubDesc: 'Retiradas publicadas de esta marca.',
    modelHubTitle: 'Retiradas por número de modelo',
    modelHubDesc: 'Retiradas publicadas para este número de modelo.',
    matchedDossier: 'Abrir la ficha',
    translatedNote: 'El resumen siguiente es un borrador de traducción con IA y puede diferir del original. Guíese por el original.',
    originalNote: 'Aún no hay borrador de traducción en este idioma, por lo que se muestra el texto original.',
    indexLink: 'Todas las retiradas',
    onProductTitle: 'Retiradas y avisos de seguridad',
    onProductVerify: 'Verificar: solo coincide el modelo',
    onProductMore: 'Leer el aviso oficial',
    dossierLink: 'Ficha del producto',
    filterTitle: 'Filtrar por grupo de producto, autoridad o riesgo',
    pageLabel: 'Página',
    totalLabel: 'Total',
    previousLabel: 'Anterior',
    nextLabel: 'Siguiente',
  },
  de: {
    eyebrow: 'Rückrufe und Sicherheitshinweise · offizielle Quellen',
    indexTitle: 'Produktrückrufe weltweit — offizielle Hinweise aus EU, USA und Korea',
    indexDescription:
      'Rückrufe von EU Safety Gate, US CPSC, US NHTSA (Fahrzeuge, Reifen, Kindersitze), Health Canada, UK OPSS, dem koreanischen Produktsicherheitszentrum, dem koreanischen Auto-Rückrufzentrum und openFDA, gruppiert in 9 Produktgruppen (Automobil, Elektrogeräte, Haushalt, Bau & Gebäudetechnik, Kinder, Lebensmittel und Arzneimittel, Industrie und mehr), mit Modellnummer, Barcode, Gefahr, Maßnahmen und Link zur Originalquelle. Kostenlos, ohne Konto und ohne Werbung.',
    empty: 'Für diese Filter gibt es noch keine Rückrufe.',
    conclusionMatched: 'Dieses Produkt ist von einem Rückruf betroffen — ein Dossier mit derselben Kennung ist vorhanden.',
    conclusionProbable: 'Die Modellnummer stimmt überein — prüfen Sie zusätzlich Kaufdatum und Chargennummer.',
    conclusionUnmatched: 'Dieser Hinweis ist noch keinem Dossier zugeordnet. Prüfen Sie ihn anhand der Kennungen unten.',
    checkTitle: 'So prüfen Sie, ob Ihr Produkt betroffen ist',
    brandLabel: 'Marke / Hersteller',
    modelLabel: 'Modellnummer',
    barcodeLabel: 'Barcode (GTIN)',
    batchLabel: 'Charge / Produktionsnummer',
    categoryLabel: 'Veröffentlichte Kategorie',
    groupLabel: 'Produktgruppe',
    tagsTitle: 'Suchbegriffe',
    vowTitle: 'Gemeinwohlorientierte Prüfung und Hinweis',
    vowBody:
      'Wenn Sie prüfen lassen möchten, wie dieses Produkt oder dieser Rückruf in Korea vertrieben wurde — Lieferkette oder gemeldete Schäden — oder einen Hinweis im öffentlichen Interesse geben möchten, wenden Sie sich an den VOW-Recherchedesk. Dies ist ein Hinweis im öffentlichen Interesse und keine Werbung.',
    vowTitleConstruction: 'Gemeinwohlorientierte Prüfung und Hinweis — Bau & Gebäudetechnik',
    vowBodyConstruction:
      'Wenn Sie prüfen lassen möchten, wie dieses Bauprodukt oder diese Gebäudetechnik in Korea vertrieben oder geliefert wurde, ob die Baustelle, gemeldete Mängel oder Material- und Einbaurisiken betroffen sind, oder einen Hinweis im öffentlichen Interesse geben möchten, wenden Sie sich an den VOW-Recherchedesk. Dies ist ein Hinweis im öffentlichen Interesse und keine Werbung.',
    vowLink: 'VOW-Recherchedesk (vow.ai.kr/ask) →',
    hazardTitle: 'Worin die Gefahr besteht',
    measuresTitle: 'Maßnahmen des Unternehmens oder der Behörde',
    consumerTitle: 'Was Verbraucher tun sollten',
    sourceTitle: 'Offizielle Quelle',
    publishedLabel: 'Veröffentlicht',
    jurisdictionLabel: 'Zuständigkeit',
    standardsTitle: 'Zitierte Normen und Vorschriften',
    faqTitle: 'Häufige Fragen',
    faqQ1: 'Wie erkenne ich, ob mein Produkt zurückgerufen ist?',
    faqA1:
      'Vergleichen Sie Modellnummer und Barcode auf dem Produktetikett mit den Kennungen auf dieser Seite. Stimmt nur die Modellnummer, kann dieselbe Nummer für ein anderes Produkt gelten — prüfen Sie dann auch Kaufzeitraum und Chargennummer.',
    faqQ2: 'Was ist mit einem zurückgerufenen Produkt zu tun?',
    faqA2:
      'Folgen Sie der vom Hersteller oder Händler angekündigten Maßnahme (Rückgabe, Austausch, Erstattung oder Reparatur). Diese Seite gibt nur die veröffentlichte Maßnahme wieder und entscheidet nie selbst, dass ein Produkt sicher ist.',
    faqQ3: 'Woher stammen diese Angaben?',
    faqA3:
      'Jeder Rückruf verlinkt auf die veröffentlichende Behörde (EU Safety Gate, US CPSC, US NHTSA, Health Canada, UK OPSS, koreanisches Produktsicherheitszentrum, koreanisches Auto-Rückrufzentrum, openFDA). Zusammenfassungen und Übersetzungen stammen von 82OPEN und können vom Original abweichen.',
    relatedTitle: 'Weitere Rückrufe dieser Marke oder dieses Modells',
    brandHubTitle: 'Rückrufe nach Marke',
    brandHubDesc: 'Veröffentlichte Rückrufe dieser Marke.',
    modelHubTitle: 'Rückrufe nach Modellnummer',
    modelHubDesc: 'Rückrufe zu dieser Modellnummer.',
    matchedDossier: 'Dossier öffnen',
    translatedNote: 'Die folgende Zusammenfassung ist ein KI-Übersetzungsentwurf und kann vom Original abweichen. Maßgeblich ist das Original.',
    originalNote: 'Für diese Sprache liegt noch kein Übersetzungsentwurf vor; der Originaltext wird angezeigt.',
    indexLink: 'Alle Rückrufe',
    onProductTitle: 'Rückrufe und Sicherheitshinweise',
    onProductVerify: 'Prüfen — nur die Modellnummer stimmt',
    onProductMore: 'Offiziellen Hinweis lesen',
    dossierLink: 'Produktdossier',
    filterTitle: 'Nach Produktgruppe, Behörde oder Gefahrenart filtern',
    pageLabel: 'Seite',
    totalLabel: 'Gesamt',
    previousLabel: 'Zurück',
    nextLabel: 'Weiter',
  },
};

/** Human label of each source, shown on cards and detail pages. */
export const RECALL_SOURCE_LABEL: Record<string, string> = {
  eu_safety_gate: 'EU Safety Gate',
  us_cpsc: 'US CPSC',
  us_nhtsa: 'US NHTSA',
  ca_recalls: 'Health Canada',
  uk_opss: 'UK OPSS',
  openfda: 'openFDA',
  kr_safetykorea: '제품안전정보센터',
  kr_car: '국토교통부 자동차리콜센터',
};
