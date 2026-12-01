/**
 * Single place for the facts that both the browser app and the Express server
 * must agree on: the canonical public origin, the public contact address, the
 * licence wording and the administrator accounts.
 */
import type { UILanguage } from '../types';

/** Canonical public origin. Sitemap, canonical tags, QR codes and share links all use this. */
export const SITE_ORIGIN = 'https://portal.82shops.com';

export const SITE_NAME = '82SHOPS Open Global Product Intelligence';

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
  '82SHOPS가 작성한 서지 메타데이터·요약·번역 초안은 CC BY-SA 4.0으로 공개됩니다. 공식 매뉴얼·사양서 원문의 저작권은 각 제조사에 있으며, 이 사이트는 원문을 복제·재배포하지 않고 원문 링크만 제공합니다.';
export const LICENCE_SCOPE_EN =
  'Bibliographic metadata, summaries and translation drafts authored by 82SHOPS are published under CC BY-SA 4.0. Original manuals and datasheets remain copyright of their manufacturers; this site links to them and never reproduces or redistributes them.';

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
  ja: '82SHOPS が作成した書誌メタデータ・要約・翻訳草案は CC BY-SA 4.0 で公開されます。公式マニュアル・データシートの著作権は各メーカーにあり、本サイトは原文を複製・再配布せず、原文へのリンクのみを提供します。',
  zh: '82SHOPS 编写的书目元数据、摘要与翻译草案以 CC BY-SA 4.0 公开。官方手册与数据表的版权归各厂商所有，本网站不复制或再分发原文，仅提供原文链接。',
  es: 'Los metadatos bibliográficos, resúmenes y borradores de traducción de 82SHOPS se publican bajo CC BY-SA 4.0. Los manuales y hojas de datos originales siguen siendo propiedad de sus fabricantes; este sitio solo los enlaza.',
  de: 'Von 82SHOPS erstellte bibliografische Metadaten, Zusammenfassungen und Übersetzungsentwürfe stehen unter CC BY-SA 4.0. Originalhandbücher und Datenblätter bleiben Eigentum der Hersteller; diese Seite verlinkt sie nur.',
};
