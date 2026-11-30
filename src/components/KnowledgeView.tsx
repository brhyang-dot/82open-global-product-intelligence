import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  FileSearch,
  Globe,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { UILanguage } from '../types';

export type KnowledgeSection = 'all' | 'osint' | 'authentication';

interface KnowledgeViewProps {
  lang: UILanguage;
  initialSection?: KnowledgeSection;
  onBackToCatalog: () => void;
  onOpenMethodology: () => void;
  onOpenSubmit: () => void;
}

interface GtinCheckResult {
  validFormat: boolean;
  length: number;
  computedCheckDigit: number | null;
  providedCheckDigit: number | null;
  isCheckDigitMatch: boolean;
  formatLabel: string;
}

function validateGs1Gtin(raw: string): GtinCheckResult | null {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return null;

  const supportedLengths: Record<number, string> = {
    8: 'GTIN-8 (EAN-8)',
    12: 'GTIN-12 (UPC-A)',
    13: 'GTIN-13 (EAN-13)',
    14: 'GTIN-14 (ITF-14)',
  };

  if (!supportedLengths[digits.length]) {
    return {
      validFormat: false,
      length: digits.length,
      computedCheckDigit: null,
      providedCheckDigit: null,
      isCheckDigitMatch: false,
      formatLabel: 'Unsupported length',
    };
  }

  // Standard GS1 Mod-10 check-digit calculation from right to left (excluding check digit)
  const body = digits.slice(0, -1);
  const providedCheckDigit = Number(digits.slice(-1));
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const digit = Number(body[body.length - 1 - i]);
    const weight = i % 2 === 0 ? 3 : 1;
    sum += digit * weight;
  }
  const computedCheckDigit = (10 - (sum % 10)) % 10;

  return {
    validFormat: true,
    length: digits.length,
    computedCheckDigit,
    providedCheckDigit,
    isCheckDigitMatch: computedCheckDigit === providedCheckDigit,
    formatLabel: supportedLengths[digits.length],
  };
}

export default function KnowledgeView({
  lang,
  initialSection = 'all',
  onBackToCatalog,
  onOpenMethodology,
  onOpenSubmit,
}: KnowledgeViewProps) {
  const [activeTopic, setActiveTopic] = useState<KnowledgeSection>(initialSection);
  const [gtinInput, setGtinInput] = useState('4547648405829');

  useEffect(() => {
    setActiveTopic(initialSection);
  }, [initialSection]);

  const gtinResult = validateGs1Gtin(gtinInput);

  const osintPractices = [
    {
      index: '01',
      titleKo: '식별자 삼각검증 (모델번호 · 지역 SKU · GTIN)',
      titleEn: 'Identifier Triangulation (Model · Regional SKU · GTIN)',
      summaryKo:
        '동일 제품이라도 출시 지역에 따라 모델명이 달라질 수 있습니다. 예컨대 Makita DHP486Z(유럽/국내)와 XPH14Z(북미), Milwaukee M18 FMTIW2F12와 2962-20은 핵심 본체가 같지만 배터리·충전기 전압 규격이나 부속품 코드가 다를 수 있으므로 제조사 공식 교차표를 대조해야 합니다.',
      summaryEn:
        'Identical hardware frequently carries distinct regional model codes—such as Makita DHP486Z (EU/KR) vs. XPH14Z (US) or Milwaukee FMTIW2F12 vs. 2962-20. Always cross-check primary model numbers, alternate part numbers, and GS1 GTIN barcodes before assuming drop-in interchangeability.',
      ruleKo: '원칙: 일반 마케팅 명칭이 아닌 부품번호(Part No.)와 개정 버전(Rev.) 단위로 기록합니다.',
      ruleEn: 'Rule: Anchor records on exact part numbers and datasheet revisions, never marketing nicknames.',
    },
    {
      index: '02',
      titleKo: '1차 출처 우선주의와 출처 등급 구분',
      titleEn: 'Primary Source Hierarchy & Verification Honesty',
      summaryKo:
        '제조사 공식 도메인, 기술 지원 포털(SIOS 등), 공인 시험·인증기관 데이터베이스를 1차 출처로 우선합니다. 오픈마켓이나 일반 블로그에서 수집한 사양은 교차 확인 전까지 반드시 "공개 출처" 또는 "사용자 제보" 등급으로 낮춰 표시해야 합니다.',
      summaryEn:
        'Prioritize manufacturer domains, official technical libraries, and accredited certification registries over distributor listings. Never elevate community-submitted or scraped specs to "Verified" or "Certified" without explicit primary documentation.',
      ruleKo: '원칙: "등록됨"과 "검증·인증됨"을 절대 동일시하지 않습니다.',
      ruleEn: 'Rule: Never equate "registered" with "verified" or "certified".',
    },
    {
      index: '03',
      titleKo: '단위 보존 및 AI 번역 안전 대조',
      titleEn: 'Engineering Unit Preservation & Translation Transparency',
      summaryKo:
        '전기 정격(V, A, CAT 등급), 기계 하중(kN, N·m), 방진·방수 등급(IP67), 허용 온도(°C) 등 물리량은 번역 과정에서 단위가 변형되거나 오역될 경우 현장 사고로 이어질 수 있습니다. AI 번역 초안은 반드시 원문 언어, 생성일, 검토 상태를 병기해야 합니다.',
      summaryEn:
        'Electrical ratings (CAT III/IV, VDC), torque limits (N·m), ingress ratings (IP67), and tolerances must preserve original SI units verbatim. Every AI-assisted translation must disclose source language, timestamp, and unreviewed status.',
      ruleKo: '원칙: 안전 경고 및 정격 수치는 원문 매뉴얼 PDF 대조 링크를 항상 동반합니다.',
      ruleEn: 'Rule: Safety limits and electrical ratings always link back to the original manual.',
    },
    {
      index: '04',
      titleKo: '저작권 경계 및 크롤링 윤리 준수',
      titleEn: 'Copyright Boundaries & Archival Ethics',
      summaryKo:
        '온라인에 공개된 매뉴얼이라도 저작권은 제조사 또는 원저작자에게 있습니다. 이용 허락이 확인되지 않은 문서는 전문을 재배포하거나 미러링하지 않고, 서지정보(문서명·버전·언어)·구조화된 사양 요약·공식 아웃바운드 링크만 제공합니다.',
      summaryEn:
        'Publicly accessible PDFs remain protected by copyright. Unless explicitly open-licensed or provided by the manufacturer, publish only structured bibliographic metadata, concise factual specs, and direct outbound links while honoring robots.txt.',
      ruleKo: '원칙: 무단 전문 복제 금지 · Link & Metadata Only 원칙 준수.',
      ruleEn: 'Rule: Enforce Link & Metadata Only attribution unless open license is confirmed.',
    },
  ];

  const authPillars = [
    {
      index: '01',
      titleKo: 'GS1 GTIN 체크 디지트 및 접두사 검증',
      titleEn: 'GS1 GTIN Check-Digit & Company Prefix Inspection',
      summaryKo:
        '포장 바코드의 8·12·13·14자리 GTIN 번호는 마지막 자리가 수학적 Mod-10 체크 디지트로 계산됩니다. 위조품이나 가짜 병행수입 라벨은 자릿수 오류, 체크 디지트 불일치, 또는 제조사 국가·기업 접두사(예: 일본 45/49, 독일 40–44, 한국 880) 불일치가 자주 발견됩니다.',
      summaryEn:
        'Authentic retail and industrial packaging carries an 8-, 12-, 13-, or 14-digit GS1 GTIN whose final digit satisfies a Mod-10 checksum. Counterfeit labels frequently fail check-digit validation or use prefix ranges unrelated to the stated manufacturer.',
    },
    {
      index: '02',
      titleKo: '인증번호 3요소 교차 확인 (기관 · 번호 · 조회 URL)',
      titleEn: 'Three-Point Safety & Regulatory Certificate Lookup',
      summaryKo:
        '단순히 "UL 인증", "CE 적합", "KC 안전확인" 문구만 인쇄된 라벨은 신뢰 근거가 부족합니다. 신뢰할 수 있는 정품 검증은 (1) 인증기관명, (2) 고유 인증/파일 번호, (3) 해당 기관의 공개 조회 데이터베이스 URL이 실물 명판과 일치하는지 확인하는 것입니다.',
      summaryEn:
        'Printed logos alone ("UL", "CE", "KC") do not verify compliance. Confirm three independent fields together: the accredited certifying body, the specific certificate/file identifier, and a live lookup record matching the exact model number.',
    },
    {
      index: '03',
      titleKo: '실물 명판 · 각인 · 사양 한계 대조',
      titleEn: 'Physical Nameplate, Engraving & Spec Limit Checks',
      summaryKo:
        '베어링(SKF 등), 센서(OMRON), 계측기(Fluke) 분야에서는 정품 외형을 모방한 가품이 빈번합니다. 레이저 각인의 폰트 일관성, 2RSH/2Z 등 실드 코드와 실물 씰 색상 일치 여부, 퓨즈 정격(예: Fluke CAT IV 1000V용 고차단 용량 HRC 퓨즈) 등 내부·세부 사양을 도감 기준과 대조하세요.',
      summaryEn:
        'High-demand bearings, sensors, and meters are frequent targets for counterfeiting. Inspect laser-etch sharpness, seal suffix alignment (e.g., 2RSH contact seal vs. 2Z metal shield), housing plastics, and high-rupture-capacity fuse ratings against documented specs.',
    },
    {
      index: '04',
      titleKo: '공식 디지털 링크(QR) 및 유통 경로 투명성',
      titleEn: 'GS1 Digital Link QR & Channel Provenance',
      summaryKo:
        '제품 본체나 매뉴얼에 인쇄된 QR 코드가 제조사 공식 도메인(또는 검증된 GS1 Digital Link 리졸버)으로 연결되는지 확인하세요. 비정상적 단축 URL, 오탈자가 포함된 도메인, 비공식 펌웨어 다운로드 링크는 위조품이나 변조 유통의 주요 신호입니다.',
      summaryEn:
        'Verify that on-device QR codes resolve directly to the manufacturer’s official support domain or verified GS1 Digital Link resolver—never lookalike domains, unverified URL shorteners, or third-party executable downloads.',
    },
  ];

  const showOsint = activeTopic === 'all' || activeTopic === 'osint';
  const showAuth = activeTopic === 'all' || activeTopic === 'authentication';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Top Back & Editorial Header */}
      <div className="space-y-6 border-b border-slate-200 pb-8">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-700 transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>{lang === 'ko' ? '제품 도감으로 돌아가기' : 'Back to Product Catalog'}</span>
        </button>

        <div className="space-y-3">
          <div className="text-xs font-semibold text-blue-700 tracking-wide">
            {lang === 'ko'
              ? '82SHOPS Knowledge Base · 교육 및 실무 가이드'
              : '82SHOPS Knowledge Base · Educational Field Guide'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance max-w-3xl">
            {lang === 'ko'
              ? '제품 OSINT 조사 모범 사례 및 정품·출처 검증 가이드'
              : 'OSINT Best Practices & Product Authentication Standards'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-prose">
            {lang === 'ko'
              ? '공개 출처를 기반으로 제품 모델의 기술 사양, 호환 관계, 저작권 범위, 정품 식별 지표를 객관적으로 교차 검증하기 위한 실무 안내서입니다.'
              : 'A practical reference for engineers, technicians, and researchers verifying product specifications, provenance, licensing boundaries, and physical authenticity using open-source intelligence.'}
          </p>
        </div>

        {/* Interactive Topic Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {(
            [
              { id: 'all', ko: '전체 가이드 보기', en: 'All Guides' },
              { id: 'osint', ko: 'OSINT 조사 원칙', en: 'OSINT Best Practices' },
              { id: 'authentication', ko: '정품 판별 및 인증 검증', en: 'Product Authentication' },
            ] as { id: KnowledgeSection; ko: string; en: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTopic(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                activeTopic === tab.id
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {lang === 'ko' ? tab.ko : tab.en}
            </button>
          ))}
        </div>
      </div>

      {/* Section 1: OSINT Best Practices */}
      {showOsint && (
        <section className="space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <FileSearch size={14} className="text-blue-700" />
                <span>{lang === 'ko' ? 'PART 01 · 공개 출처 조사' : 'PART 01 · OPEN-SOURCE INTELLIGENCE'}</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                {lang === 'ko'
                  ? '제품 OSINT 수집·구조화 4대 모범 사례'
                  : 'Four Core OSINT Best Practices for Product Intelligence'}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {osintPractices.map((item) => (
              <article
                key={item.index}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="text-xs font-mono font-semibold text-blue-700 tabular-nums">
                    {item.index}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {lang === 'ko' ? item.titleKo : item.titleEn}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {lang === 'ko' ? item.summaryKo : item.summaryEn}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 text-xs font-medium text-slate-800">
                  {lang === 'ko' ? item.ruleKo : item.ruleEn}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Section 2: Product Authentication & Interactive GS1 GTIN Check-Digit Tool */}
      {showAuth && (
        <section className="space-y-8">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <ShieldCheck size={14} className="text-blue-700" />
              <span>{lang === 'ko' ? 'PART 02 · 정품 및 규격 진위 판별' : 'PART 02 · PRODUCT AUTHENTICATION'}</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {lang === 'ko'
                ? '정품 판별 · 위조 방지 실무 체크리스트'
                : 'Product Authentication & Anti-Counterfeit Verification'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {authPillars.map((pillar) => (
              <article
                key={pillar.index}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
              >
                <div className="text-xs font-mono font-semibold text-slate-400 tabular-nums">
                  {pillar.index}
                </div>
                <h3 className="text-base font-bold text-slate-900 leading-snug">
                  {lang === 'ko' ? pillar.titleKo : pillar.titleEn}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {lang === 'ko' ? pillar.summaryKo : pillar.summaryEn}
                </p>
              </article>
            ))}
          </div>

          {/* Interactive Utility: Real GS1 GTIN Check-Digit Verifier */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">
                  {lang === 'ko'
                    ? '실습 도구: GS1 GTIN / EAN / UPC 체크 디지트 검증기'
                    : 'Field Utility: GS1 GTIN / EAN / UPC Check-Digit Validator'}
                </h3>
                <p className="text-xs text-slate-600">
                  {lang === 'ko'
                    ? '제품 포장이나 명판의 8·12·13·14자리 바코드 숫자를 입력하면 Mod-10 체크 디지트 정합성을 즉시 검사합니다.'
                    : 'Enter an 8-, 12-, 13-, or 14-digit barcode from packaging or a nameplate to verify its GS1 Mod-10 check digit.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400">{lang === 'ko' ? '예시:' : 'Samples:'}</span>
                {[
                  { label: 'OMRON', code: '4547648405829' },
                  { label: 'Fluke 87V', code: '0095969236324' },
                  { label: 'SKF 6205', code: '07316577019806' },
                ].map((sample) => (
                  <button
                    key={sample.code}
                    type="button"
                    onClick={() => setGtinInput(sample.code)}
                    className="font-mono text-blue-700 hover:underline cursor-pointer tabular-nums"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-6 space-y-1.5">
                <label
                  htmlFor="gtin-validator-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {lang === 'ko' ? 'GTIN / EAN / UPC 숫자 입력' : 'GTIN / EAN / UPC Digits'}
                </label>
                <input
                  id="gtin-validator-input"
                  type="text"
                  value={gtinInput}
                  onChange={(e) => setGtinInput(e.target.value)}
                  placeholder="4547648405829"
                  className="w-full border border-slate-300 focus:border-blue-700 rounded-lg px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 outline-none"
                />
              </div>

              <div className="lg:col-span-6">
                {!gtinResult ? (
                  <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
                    {lang === 'ko'
                      ? '숫자를 입력하면 바코드 규격과 체크 디지트 계산 결과가 표시됩니다.'
                      : 'Enter barcode digits to inspect format and check-digit validity.'}
                  </div>
                ) : !gtinResult.validFormat ? (
                  <div className="flex items-start gap-2.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                    <ShieldAlert size={16} className="text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">
                        {lang === 'ko'
                          ? `자릿수 오류 (${gtinResult.length}자리)`
                          : `Invalid length (${gtinResult.length} digits)`}
                      </span>
                      <p className="text-amber-800 mt-0.5">
                        {lang === 'ko'
                          ? '표준 GS1 GTIN은 8, 12, 13, 14자리여야 합니다.'
                          : 'Standard GS1 GTIN codes must be 8, 12, 13, or 14 digits.'}
                      </p>
                    </div>
                  </div>
                ) : gtinResult.isCheckDigitMatch ? (
                  <div className="flex items-start gap-2.5 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">
                    <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                    <div className="space-y-0.5 tabular-nums">
                      <div className="font-semibold">
                        {gtinResult.formatLabel} ·{' '}
                        {lang === 'ko' ? '체크 디지트 일치' : 'Valid Mod-10 Check Digit'}
                      </div>
                      <p className="text-emerald-800">
                        {lang === 'ko'
                          ? `검증 자리수 ${gtinResult.providedCheckDigit} 확인 완료 (수학적 형식 유효 · 제조사 DB 추가 확인 권장).`
                          : `Check digit ${gtinResult.providedCheckDigit} verified (format valid; still cross-check manufacturer prefix).`}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 text-xs text-red-900 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                    <ShieldAlert size={16} className="text-red-700 shrink-0 mt-0.5" />
                    <div className="space-y-0.5 tabular-nums">
                      <div className="font-semibold">
                        {gtinResult.formatLabel} ·{' '}
                        {lang === 'ko' ? '체크 디지트 불일치' : 'Check Digit Mismatch'}
                      </div>
                      <p className="text-red-800">
                        {lang === 'ko'
                          ? `입력 끝자리: ${gtinResult.providedCheckDigit} / 정상 계산값: ${gtinResult.computedCheckDigit} — 오타 또는 비표준 라벨 의심.`
                          : `Provided: ${gtinResult.providedCheckDigit} / Expected: ${gtinResult.computedCheckDigit} — suspect typo or non-standard label.`}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Next-Step Action Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <BookOpen size={16} className="text-blue-700" />
            <span>
              {lang === 'ko'
                ? '도감 데이터 검증 기준 및 직접 자료 제출'
                : 'Apply These Standards in the Open Catalog'}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {lang === 'ko'
              ? '5단계 출처 신뢰 등급 기준을 확인하거나 공식 URL·PDF 사양서로 새 제품 도감을 생성해 보세요.'
              : 'Inspect our five-tier verification rubric or import an official product URL or datasheet PDF.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenMethodology}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Scale size={13} />
            <span>{lang === 'ko' ? '5단계 검증 원칙 보기' : 'View Verification Rubric'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSubmit}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe size={13} />
            <span>{lang === 'ko' ? '공식 자료 가져오기' : 'Import Source'}</span>
            <ArrowUpRight size={13} />
          </button>
        </div>
      </section>
    </div>
  );
}
