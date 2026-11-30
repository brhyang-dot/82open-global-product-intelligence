/**
 * Single place for the facts that both the browser app and the Express server
 * must agree on: the canonical public origin, the public contact address, the
 * licence wording and the administrator accounts.
 */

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
