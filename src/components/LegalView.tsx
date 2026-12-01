import { ArrowLeft, FileText, Mail, ShieldCheck } from 'lucide-react';
import type { AppView, UILanguage } from '../types';
import {
  CONTACT_EMAIL,
  LICENCE_NAME,
  LICENCE_SCOPE_EN,
  LICENCE_SCOPE_KO,
  LICENCE_URL,
  OPERATING_PRINCIPLES,
  SITE_NAME,
} from '../data/siteConfig';
import { msg } from '../i18n/translations';

export type LegalKind = 'privacy' | 'terms' | 'rights';

interface LegalViewProps {
  kind: LegalKind;
  lang: UILanguage;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
}

interface Section {
  heading: string;
  body?: string[];
  list?: string[];
}

const UPDATED = '2026-11-30';

const PRIVACY_KO: Section[] = [
  {
    heading: '한 줄 요약',
    body: [
      '읽는 데는 계정이 필요 없습니다. 로그인은 "저장"과 "자료 제출"을 할 때만 선택적으로 쓰이고, 그때도 저장되는 것은 그 기능에 필요한 최소한입니다. 광고·추적 쿠키·프로파일링은 사용하지 않습니다.',
    ],
  },
  {
    heading: '1. 기본 열람 (로그인 없음)',
    body: [
      '도감·사양·원문 링크·QR 공유는 로그인 없이 동작합니다. 이 경우 서버는 요청을 처리하기 위한 표준 접속 기록(IP, 시각, 요청 경로, 브라우저 정보)을 Cloud Run 로그에 남깁니다. 이 기록은 장애 대응·남용 방지 목적이며 판매되지 않습니다.',
    ],
  },
  {
    heading: '2. Google 로그인을 선택한 경우',
    list: [
      'Firebase Authentication이 Google 계정의 표시 이름, 이메일, 고유 사용자 ID(UID)를 전달합니다.',
      '저장 목록은 users/{UID}/saved 에 본인만 읽고 쓸 수 있는 형태로 보관됩니다.',
      '자료 제출 시 작성자 UID와 표시 이름이 그 도감에 공개 표기됩니다(누가 어떤 자료를 냈는지 투명하게 보이기 위한 것입니다).',
      '제조사 소유권 신청(claims)의 담당자 이메일은 소유자와 관리자만 열람할 수 있고, 공개 도감에는 표시되지 않습니다.',
    ],
  },
  {
    heading: '3. AI 기능 (자료 추출·질의·번역)',
    body: [
      'AI 요청은 Google Gemini API로 전송됩니다. 제출하신 URL의 공개 내용, 붙여넣은 사양 텍스트, 업로드한 PDF가 처리 대상이며, PDF 원문은 추출 후 저장하지 않습니다.',
      '같은 질문·같은 번역의 재요청은 과금과 지연을 줄이기 위해 서버 메모리에 짧게 캐시되며, 캐시는 서버 재시작 시 사라집니다. AI 처리 결과는 초안이며 사람이 검토한 항목과 구분해 표시합니다.',
    ],
  },
  {
    heading: '4. 분석 도구',
    body: [
      '방문 통계는 Google Analytics 4(측정 ID G-JSVR1YK1JC)로 수집합니다. 수집 항목은 페이지 조회, 유입 경로, 기기·브라우저 종류, 대략적 지역이며, 광고 개인화·리마케팅 태그는 사용하지 않습니다. 브라우저의 추적 방지 설정이나 확장 프로그램으로 차단해도 사이트의 모든 열람 기능은 그대로 동작합니다.',
    ],
  },
  {
    heading: '5. 보관과 파기',
    list: [
      '공개 도감·제보 기록: 공익 자료로서 계속 보관됩니다. 정정·삭제 요청은 /rights 절차를 따릅니다.',
      '저장 목록: 로그인한 사용자가 직접 삭제할 수 있습니다.',
      '소유권 신청: 처리 완료 후 1년이 지나면 관리자가 정리합니다.',
      '서버 접속 로그: Cloud Run 기본 보관 기간을 따릅니다.',
    ],
  },
  {
    heading: '6. 처리 위탁·국외 이전',
    body: [
      '서비스는 Google Cloud(Cloud Run, Firestore, Gemini API) 위에서 동작하며 데이터는 해당 리전에 저장·처리됩니다. 그 외 제3자에게 개인정보를 판매하거나 제공하지 않습니다.',
    ],
  },
  {
    heading: '7. 문의',
    body: [`개인정보 관련 문의·열람·삭제 요청: ${CONTACT_EMAIL}. 영업일 기준 7일 이내에 회신합니다.`],
  },
];

const PRIVACY_EN: Section[] = [
  {
    heading: 'In one line',
    body: [
      'Reading needs no account. Sign-in is optional and only used for saving records and submitting sources, and only the minimum needed for that feature is stored. There are no advertising tags, tracking cookies or profiling.',
    ],
  },
  {
    heading: '1. Reading without signing in',
    body: [
      'Dossiers, specifications, source links and QR sharing all work signed out. The server keeps standard request logs (IP, time, path, user agent) in Cloud Run logging for debugging and abuse prevention. These logs are never sold.',
    ],
  },
  {
    heading: '2. If you choose Google sign-in',
    list: [
      'Firebase Authentication passes your display name, email address and user ID (UID).',
      'Saved records live in users/{UID}/saved and are readable only by you.',
      'When you publish a dossier, your UID and display name are shown on that record so provenance is visible.',
      'The contact email on an ownership claim is visible only to the claimant and administrators, never on a public dossier.',
    ],
  },
  {
    heading: '3. AI features (extraction, Q&A, translation)',
    body: [
      'AI requests are sent to the Google Gemini API. Public page content of a submitted URL, pasted specification text or an uploaded PDF is processed; the PDF itself is not stored after extraction.',
      'Repeated questions or translations are briefly cached in server memory to reduce cost and latency; the cache disappears when the server restarts. AI output is marked as a draft and kept distinct from human-reviewed records.',
    ],
  },
  {
    heading: '4. Analytics',
    body: [
      'Traffic statistics use Google Analytics 4 (measurement ID G-JSVR1YK1JC): page views, referrers, device/browser type and coarse region. No advertising personalisation or remarketing tags are used. Blocking analytics with a browser setting or extension does not disable any reading feature.',
    ],
  },
  {
    heading: '5. Retention',
    list: [
      'Public dossiers and reports: retained as public-interest records; corrections and removals follow the /rights process.',
      'Saved records: you can delete them yourself at any time.',
      'Ownership claims: cleaned up by an administrator one year after resolution.',
      'Server request logs: follow the Cloud Run default retention.',
    ],
  },
  {
    heading: '6. Processors and location',
    body: [
      'The service runs on Google Cloud (Cloud Run, Firestore, Gemini API) and data is stored and processed there. No personal data is sold or shared with anyone else.',
    ],
  },
  {
    heading: '7. Contact',
    body: [`Privacy requests: ${CONTACT_EMAIL}. We reply within 7 business days.`],
  },
];

const TERMS_KO: Section[] = [
  {
    heading: '성격',
    body: [
      `${SITE_NAME}는 비상업·공익 목적의 제품 정보 참조 서비스입니다. 결제·광고·유료 노출이 없으며, 어떤 제조사도 대가를 지불하고 내용을 바꿀 수 없습니다.`,
    ],
  },
  {
    heading: '1. 콘텐츠의 권리 범위',
    list: [
      `82SHOPS가 작성한 서지 메타데이터, 요약, AI 번역 초안: ${LICENCE_NAME} (${LICENCE_URL}) — 출처(82SHOPS, portal.82shops.com)를 밝히면 재사용할 수 있습니다.`,
      '제조사의 매뉴얼·사양서 PDF 원문: 저작권은 각 제조사에 있습니다. 이 사이트는 원문을 복제·재배포하지 않고 원문 링크만 제공합니다.',
      '제조사 상표·제품 이미지·디자인: 각 권리자에게 있습니다. 제품 이미지는 82SHOPS가 자체 제작한 참조 렌더이며 실물 사진이 아닙니다.',
    ],
  },
  {
    heading: '2. 이용자가 제출한 자료',
    body: [
      '제출자는 자신이 공개 출처에서 확인한 사실만 제출해야 하며, 제3자의 저작물을 통째로 복제해서는 안 됩니다. 제출된 서지 정보·요약은 위 라이선스로 공개되는 것에 동의한 것으로 봅니다. 허위·권리침해 자료는 사전 통지 없이 비공개 처리될 수 있습니다.',
    ],
  },
  {
    heading: '3. 정확성과 보증의 한계',
    body: [
      '이 사이트는 "등록됨 ≠ 검증됨" 원칙을 따릅니다. 등록된 값에는 출처와 확인일이 붙지만, 제조사의 사양 변경·지역별 차이·문서 개정으로 실제와 다를 수 있습니다. 안전·전기·기계 정격과 관련된 판단은 반드시 최신 원문 매뉴얼과 제조사에 확인하십시오. 본 서비스는 정보 제공 목적이며, 설비·안전·법적 판단의 근거로 단독 사용되어서는 안 됩니다.',
    ],
  },
  {
    heading: '4. 금지 행위',
    list: [
      '자동화된 대량 수집으로 서비스나 AI 처리 한도를 고갈시키는 행위',
      '허위 제보, 타인 사칭, 권리 없는 자료의 대량 게시',
      '서비스의 공익적 성격을 오인시키는 상업적 재포장(유료 판매, 광고 삽입)',
    ],
  },
  {
    heading: '5. 변경과 중단',
    body: [
      '운영 원칙, 라이선스 범위, API 제공 방식은 공익 목적에 따라 변경될 수 있으며, 중요한 변경은 이 페이지와 sitemap에 반영합니다. 서비스는 무료로 제공되며 중단될 수 있습니다. 중단 시 공개 메타데이터는 내려받을 수 있는 형태로 공지합니다.',
    ],
  },
  {
    heading: '6. 준거와 문의',
    body: [`문의: ${CONTACT_EMAIL}. 본 약관은 대한민국 법을 준거법으로 합니다.`],
  },
];

const TERMS_EN: Section[] = [
  {
    heading: 'What this is',
    body: [
      `${SITE_NAME} is a non-commercial, public-interest product reference service. There is no checkout, no advertising and no paid placement, and no manufacturer can pay to change content.`,
    ],
  },
  {
    heading: '1. What is licensed and what is not',
    list: [
      `Bibliographic metadata, summaries and AI translation drafts authored by 82SHOPS: ${LICENCE_NAME} (${LICENCE_URL}) with attribution to 82SHOPS / portal.82shops.com.`,
      'Manufacturer manuals and datasheet PDFs: copyright remains with each manufacturer. This site links to them and never reproduces or redistributes them.',
      'Trademarks, manufacturer photography and designs remain with their owners. Product images here are in-house reference renders, not photographs.',
    ],
  },
  {
    heading: '2. Contributions',
    body: [
      'Contributors must submit only facts they have verified in a public source and must not paste third-party text wholesale. Submitted bibliographic data and summaries are published under the licence above. False or infringing submissions may be unpublished without notice.',
    ],
  },
  {
    heading: '3. Accuracy and warranty',
    body: [
      'The service follows a "registered is not verified" principle: every recorded value carries a source and a verification date, but manufacturer revisions, regional variants and document updates can make a value outdated. Always confirm safety, electrical and mechanical limits against the current original manual and the manufacturer. This is a reference service, not a basis for equipment, safety or legal decisions on its own.',
    ],
  },
  {
    heading: '4. Acceptable use',
    list: [
      'No bulk automated harvesting that exhausts the service or its AI budgets.',
      'No false reports, impersonation, or bulk posting of material you have no right to publish.',
      'No commercial repackaging (paywalls, ad insertion) that misrepresents the public-interest nature of the data.',
    ],
  },
  {
    heading: '5. Changes and availability',
    body: [
      'These principles, the licence scope and the API may change as the public-interest mission requires; material changes appear on this page and in the sitemap. The service is free and may be discontinued; if it is, public metadata will be announced in a downloadable form.',
    ],
  },
  {
    heading: '6. Contact',
    body: [`Contact: ${CONTACT_EMAIL}.`],
  },
];

const RIGHTS_KO: Section[] = [
  {
    heading: '이 사이트가 하는 일과 하지 않는 일',
    list: [
      '합니다: 모델번호·GTIN·제조사 기준으로 제품을 식별하고, 공식 사양 요약과 원문 매뉴얼 링크를 정리합니다.',
      '하지 않습니다: 매뉴얼 PDF 원문을 저장·복제·재배포하지 않습니다. 로그인 없이 열람할 수 있게 만들지 않습니다. 제품 이미지를 제조사 사진으로 오인되게 표시하지 않습니다.',
    ],
  },
  {
    heading: '1. 권리자의 삭제·정정 요청',
    body: [
      `제조사·저작권자·대리인은 ${CONTACT_EMAIL} 로 요청하실 수 있습니다. 아래를 적어 주시면 확인 후 처리합니다.`,
    ],
    list: [
      '대상 URL(예: https://portal.82shops.com/p/해당-id) 또는 모델번호',
      '권리 관계(저작권자·상표권자·공식 대리인)와 확인 가능한 근거',
      '요청 내용(삭제 / 문구 정정 / 링크 교체 / 이미지 교체)',
      '회신 받을 연락처',
    ],
  },
  {
    heading: '2. 처리 절차와 기한',
    list: [
      '접수 즉시 영업일 기준 2일 내 확인 회신.',
      '권리침해가 명백한 경우 7일 이내 비공개 처리(도감 자체를 삭제하지 않고 비공개로 전환해 이력을 보존).',
      '사실관계 확인이 필요한 경우 14일 이내에 진행 상황을 회신하며, 그동안 해당 항목에 "검토 중" 표기를 붙입니다.',
      '정정 요청이 타당하면 원문 출처와 함께 값을 수정하고 수정일을 남깁니다.',
    ],
  },
  {
    heading: '3. 잘못된 정보 신고 (누구나)',
    body: [
      '로그인 후 각 도감의 "오류 제보"로 접수하거나 위 이메일로 보내주세요. 제보는 공개 이력에 남고, 처리 상태(접수/해결/기각)가 함께 표시됩니다.',
    ],
  },
  {
    heading: '4. 이미지에 대한 안내',
    body: [
      '제품 이미지는 82SHOPS가 자체 제작한 참조 렌더입니다. 제조사 로고·포장·실물 사진을 사용하지 않으며, 상표권은 각 제조사에 있습니다. 실물과 다른 부분이 있다면 알려 주시면 즉시 수정합니다.',
    ],
  },
  {
    heading: '5. 라이선스 범위 요약',
    body: [LICENCE_SCOPE_KO],
  },
];

const RIGHTS_EN: Section[] = [
  {
    heading: 'What this site does and does not do',
    list: [
      'It identifies products by model number, GTIN and manufacturer, and organises official specification summaries with links to original documents.',
      'It does not store, reproduce or redistribute manual PDFs, does not republish them for reading, and never presents an in-house render as a manufacturer photograph.',
    ],
  },
  {
    heading: '1. Removal and correction requests',
    body: [
      `Manufacturers, copyright owners and their agents can write to ${CONTACT_EMAIL}. Please include the details below and we will verify and act.`,
    ],
    list: [
      'The URL (e.g. https://portal.82shops.com/p/the-id) or model number',
      'Your relationship to the rights (copyright owner, trademark owner, authorised agent) and supporting evidence',
      'What you are asking for (removal / wording correction / link replacement / image replacement)',
      'A contact address for our reply',
    ],
  },
  {
    heading: '2. Process and timelines',
    list: [
      'Acknowledgement within 2 business days.',
      'Clear infringement: unpublished within 7 days (the dossier is unpublished rather than deleted so the correction history is preserved).',
      'Cases needing verification: a status update within 14 days, with the record marked "under review" meanwhile.',
      'Valid corrections are applied with the source and a new verification date.',
    ],
  },
  {
    heading: '3. Reporting an error (anyone)',
    body: [
      'Use "Report an error" on any dossier (sign-in required) or email the address above. Reports appear in the public revision log with their status (open / resolved / dismissed).',
    ],
  },
  {
    heading: '4. About the images',
    body: [
      'Product images are in-house 82SHOPS reference renders. No manufacturer logos, packaging or photographs are used; trademarks remain with each manufacturer. Tell us if a render misrepresents a product and we will correct it.',
    ],
  },
  {
    heading: '5. Licence scope',
    body: [LICENCE_SCOPE_EN],
  },
];

const TITLES: Record<
  LegalKind,
  Record<UILanguage, string> & { icon: 'doc' | 'shield' | 'mail' }
> = {
  privacy: {
    ko: '개인정보 처리방침',
    en: 'Privacy Policy',
    ja: 'プライバシーポリシー',
    zh: '隐私政策',
    es: 'Política de privacidad',
    de: 'Datenschutzerklärung',
    icon: 'shield',
  },
  terms: {
    ko: '이용약관',
    en: 'Terms of Use',
    ja: '利用規約',
    zh: '使用条款',
    es: 'Condiciones de uso',
    de: 'Nutzungsbedingungen',
    icon: 'doc',
  },
  rights: {
    ko: '저작권·정정·권리침해 신고',
    en: 'Copyright, Corrections & Takedown',
    ja: '著作権・訂正・権利侵害の申告',
    zh: '版权、更正与侵权申告',
    es: 'Derechos, correcciones y retirada',
    de: 'Urheberrecht, Korrekturen und Takedown',
    icon: 'mail',
  },
};

/**
 * The Korean and English texts are the versions that were reviewed and can be
 * relied on, so they stay the body for every language. A Japanese, Chinese,
 * Spanish or German reader gets fully localised chrome plus an explicit notice
 * that the English text below is the reference - rather than a machine
 * translated contract that no one has checked.
 */
const AUTHORITATIVE_LANGUAGES: UILanguage[] = ['ko', 'en'];

export default function LegalView({ kind, lang, onBack, onNavigate }: LegalViewProps) {
  const ko = lang === 'ko';
  const bodyLang: UILanguage = AUTHORITATIVE_LANGUAGES.includes(lang) ? lang : 'en';
  const sections =
    kind === 'privacy'
      ? bodyLang === 'ko'
        ? PRIVACY_KO
        : PRIVACY_EN
      : kind === 'terms'
      ? bodyLang === 'ko'
        ? TERMS_KO
        : TERMS_EN
      : bodyLang === 'ko'
      ? RIGHTS_KO
      : RIGHTS_EN;
  const title = TITLES[kind][lang];
  const Icon = TITLES[kind].icon === 'shield' ? ShieldCheck : TITLES[kind].icon === 'mail' ? Mail : FileText;
  const principles = OPERATING_PRINCIPLES[lang];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-700 cursor-pointer"
        >
          <ArrowLeft size={14} />
          {msg(lang, 'legal.back')}
        </button>
        <span className="text-[11px] text-slate-400 font-mono tabular-nums">
          {msg(lang, 'legal.updated')} {UPDATED}
        </span>
      </div>

      <header className="space-y-3">
        <div className="inline-flex items-center gap-2 text-blue-700 text-xs font-semibold tracking-wide">
          <Icon size={15} />
          {msg(lang, 'legal.badge')}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          {ko
            ? '82SHOPS는 제조사에 종속되지 않은 제품 지식 참조 서비스입니다. 아래 원칙과 절차는 사이트의 UI·메타데이터·API에 동일하게 적용됩니다.'
            : '82SHOPS is an independent product reference service. The principles and processes below apply equally to the UI, the metadata and the open API.'}
        </p>
      </header>

      {!AUTHORITATIVE_LANGUAGES.includes(lang) && (
        <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 leading-relaxed">
          {msg(lang, 'legal.authoritativeNotice')}
        </p>
      )}

      <section className="bg-slate-50 border border-slate-200 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-2">{msg(lang, 'legal.principles')}</h2>
        <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
          {principles.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>

      <div className="space-y-7">
        {sections.map((section) => (
          <section key={section.heading} className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">{section.heading}</h2>
            {(section.body || []).map((paragraph) => (
              <p key={paragraph} className="text-sm text-slate-600 leading-relaxed">
                {paragraph}
              </p>
            ))}
            {section.list && (
              <ul className="space-y-1.5 text-sm text-slate-600 leading-relaxed list-disc pl-5">
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <section className="border-t border-slate-200 pt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
        <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex items-center gap-1.5 font-medium hover:text-blue-700">
          <Mail size={13} className="text-slate-400" />
          {CONTACT_EMAIL}
        </a>
        <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-blue-700 cursor-pointer">
          {msg(lang, 'legal.privacy')}
        </button>
        <button type="button" onClick={() => onNavigate('terms')} className="hover:text-blue-700 cursor-pointer">
          {msg(lang, 'legal.terms')}
        </button>
        <button type="button" onClick={() => onNavigate('rights')} className="hover:text-blue-700 cursor-pointer">
          {msg(lang, 'legal.rights')}
        </button>
        <a href={LICENCE_URL} target="_blank" rel="noopener noreferrer" className="font-mono hover:text-blue-700">
          {LICENCE_NAME}
        </a>
      </section>
    </div>
  );
}
