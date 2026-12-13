/**
 * Single place for the facts that both the browser app and the Express server
 * must agree on: the canonical public origin, the public contact address, the
 * licence wording and the administrator accounts.
 */
import type { UILanguage } from '../types';

/** Canonical public origin. Sitemap, canonical tags, QR codes and share links all use this. */
export const SITE_ORIGIN = 'https://portal.82shops.com';

export const SITE_NAME = '82OPEN — Global Product Intelligence';

/** Short brand used in the header wordmark, titles and labels. */
export const SITE_BRAND = '82OPEN';

/**
 * The site's own identity, stated wherever the brand appears.
 *
 * portal.82shops.com used to carry the same name, logo and Organization entity as
 * 82shops.com, an English RWA and real-estate desk with no subject overlap. Two
 * different businesses under one name split the entity, and Google's assessment of
 * this subdomain's thin pages landed on 82shops.com. 82OPEN is now named as the
 * public-interest product and recall intelligence project it is, and the
 * relationship is stated in one line instead of being implied by the domain.
 */
export const SITE_RELATION: Record<UILanguage, string> = {
  ko: '82OPEN은 82shops.com(RWA·부동산 데스크)과 별개로 운영되는 공익 제품·리콜 정보 프로젝트입니다. 광고·결제·회원가입이 없습니다.',
  en: '82OPEN is a public-interest product and recall intelligence project, run separately from the 82shops.com RWA and real-estate desk. No ads, no checkout, no account.',
  ja: '82OPEN は 82shops.com（RWA・不動産デスク）とは別に運営される公益の製品・リコール情報プロジェクトです。広告・決済・登録はありません。',
  zh: '82OPEN 是与 82shops.com（RWA 与房地产部门）分开运营的公益产品与召回信息项目。无广告、无支付、无需注册。',
  es: '82OPEN es un proyecto de interés público sobre productos y retiradas, operado por separado del equipo de RWA e inmobiliario de 82shops.com. Sin anuncios, sin pagos y sin cuenta.',
  de: '82OPEN ist ein gemeinnütziges Projekt für Produkt- und Rückrufinformationen, getrennt vom RWA- und Immobilienteam von 82shops.com betrieben. Keine Werbung, kein Checkout, kein Konto.',
};

export const SITE_DESCRIPTION: Record<UILanguage, string> = {
  ko: '제조사에 종속되지 않은 공익형 제품·리콜 지식망. 모델번호·GTIN으로 공식 사양, 원문 매뉴얼, 호환 모델, 각국 리콜 공표를 무료로 확인합니다.',
  en: 'An independent, public-interest product and recall knowledge network: official specifications, manuals, compatible models and published recalls by model number or GTIN, free to read.',
  ja: 'メーカーに依存しない公益の製品・リコール知識網。型番・GTIN から公式仕様、原文マニュアル、互換モデル、各国のリコール公表を無料で確認できます。',
  zh: '独立于厂商的公益产品与召回知识网络。以型号或 GTIN 免费查阅官方规格、原文手册、兼容型号与各国召回公告。',
  es: 'Una red de conocimiento de productos y retiradas de interés público e independiente: especificaciones oficiales, manuales, modelos compatibles y retiradas publicadas por número de modelo o GTIN, gratis.',
  de: 'Ein herstellerunabhängiges, gemeinnütziges Wissensnetz zu Produkten und Rückrufen: offizielle Daten, Handbücher, kompatible Modelle und veröffentlichte Rückrufe nach Modellnummer oder GTIN, kostenlos.',
};

/** Public-interest contact address shown on every legal page and in the footer. */
export const CONTACT_EMAIL = 'sockopower@gmail.com';

/**
 * Licence scope, stated the same way everywhere:
 * bibliographic metadata and our own summaries are open; manual PDFs stay with
 * the manufacturer and are only ever linked, never copied.
 */
export const LICENCE_NAME = 'CC BY-SA 4.0';
export const LICENCE_URL = 'https://creativecommons.org/licenses/by-sa/4.0/';
export const LICENCE_SCOPE_KO =
  '82OPEN가 작성한 서지 메타데이터·요약·번역 초안은 CC BY-SA 4.0으로 공개됩니다. 공식 매뉴얼·사양서 원문의 저작권은 각 제조사에 있으며, 이 사이트는 원문을 복제·재배포하지 않고 원문 링크만 제공합니다.';
export const LICENCE_SCOPE_EN =
  'Bibliographic metadata, summaries and translation drafts authored by 82OPEN are published under CC BY-SA 4.0. Original manuals and datasheets remain copyright of their manufacturers; this site links to them and never reproduces or redistributes them.';

/** Default canonical origin used when no environment override is present. */
export const DEFAULT_CANONICAL_ORIGIN = SITE_ORIGIN;

/** Accounts allowed to resolve reports, approve claims and maintain seed dossiers. */
export const ADMIN_EMAILS: readonly string[] = ['sockopower@gmail.com', 'slynderk@gmail.com'];

export const OPERATING_PRINCIPLES_KO = [
  '회원가입 없이 모든 도감·사양·원문 링크를 무료로 열람합니다.',
  '광고·결제·유료 노출 순위가 없으며, 어떤 제조사도 유료로 내용을 바꿀 수 없습니다.',
  '모든 항목에 출처와 확인일을 표기하고, 확인되지 않은 값은 확인된 것처럼 쓰지 않습니다.',
  'AI 번역·요약은 초안임을 명시하고, 사람이 검토한 항목과 구분해 표시합니다.',
];

export const OPERATING_PRINCIPLES_EN = [
  'Every dossier, specification and source link is free to read without an account.',
  'No ads, no checkout, no pay-for-placement; no manufacturer can pay to change content.',
  'Every record shows its source and verification date; unconfirmed values are never presented as confirmed.',
  'AI translations and summaries are labelled as drafts and kept distinct from human-reviewed records.',
];

/**
 * The same four promises in every interface language. These are the site's
 * public charter, printed in the footer, the methodology page and the legal
 * pages, so a translated page never loses the terms it operates under.
 */
export const OPERATING_PRINCIPLES: Record<UILanguage, string[]> = {
  ko: OPERATING_PRINCIPLES_KO,
  en: OPERATING_PRINCIPLES_EN,
  ja: [
    '登録なしで、すべてのドシエ・仕様・原文リンクを無料で閲覧できます。',
    '広告・決済・有料表示順位はなく、どのメーカーも支払いで内容を変えることはできません。',
    'すべての項目に出典と確認日を表示し、未確認の値を確認済みとして扱いません。',
    'AI翻訳・要約は草案であることを明示し、人がレビューした項目と区別して表示します。',
  ],
  zh: [
    '无需注册，所有档案、规格与原文链接均可免费查阅。',
    '没有广告、结算或付费排序，任何厂商都无法通过付费修改内容。',
    '每一条目都标注来源与核实日期，未核实的数据绝不显示为已核实。',
    'AI 翻译与摘要明确标注为草案，并与人工审核的条目区分显示。',
  ],
  es: [
    'Todas las fichas, especificaciones y enlaces a originales son gratuitos y sin cuenta.',
    'Sin anuncios, sin pagos y sin posiciones de pago; ningún fabricante puede cambiar el contenido pagando.',
    'Cada dato muestra su fuente y fecha de verificación; los valores sin confirmar nunca se presentan como confirmados.',
    'Las traducciones y resúmenes con IA se etiquetan como borradores y se distinguen de lo revisado por personas.',
  ],
  de: [
    'Alle Dossiers, technischen Daten und Quellenlinks sind ohne Konto kostenlos lesbar.',
    'Keine Werbung, kein Checkout, keine bezahlten Platzierungen; kein Hersteller kann Inhalte kaufen.',
    'Jeder Eintrag nennt Quelle und Prüfdatum; unbestätigte Werte werden nie als bestätigt dargestellt.',
    'KI-Übersetzungen und -Zusammenfassungen sind als Entwurf gekennzeichnet und von geprüften Einträgen getrennt.',
  ],
};

/** Licence wording per interface language (metadata open, manuals untouched). */
export const LICENCE_SCOPE: Record<UILanguage, string> = {
  ko: LICENCE_SCOPE_KO,
  en: LICENCE_SCOPE_EN,
  ja: '82OPEN が作成した書誌メタデータ・要約・翻訳草案は CC BY-SA 4.0 で公開されます。公式マニュアル・データシートの著作権は各メーカーにあり、本サイトは原文を複製・再配布せず、原文へのリンクのみを提供します。',
  zh: '82OPEN 编写的书目元数据、摘要与翻译草案以 CC BY-SA 4.0 公开。官方手册与数据表的版权归各厂商所有，本网站不复制或再分发原文，仅提供原文链接。',
  es: 'Los metadatos bibliográficos, resúmenes y borradores de traducción de 82OPEN se publican bajo CC BY-SA 4.0. Los manuales y hojas de datos originales siguen siendo propiedad de sus fabricantes; este sitio solo los enlaza.',
  de: 'Von 82OPEN erstellte bibliografische Metadaten, Zusammenfassungen und Übersetzungsentwürfe stehen unter CC BY-SA 4.0. Originalhandbücher und Datenblätter bleiben Eigentum der Hersteller; diese Seite verlinkt sie nur.',
};
