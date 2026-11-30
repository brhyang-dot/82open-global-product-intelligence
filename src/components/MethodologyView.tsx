import { ExternalLink, FileCode2, ShieldCheck } from 'lucide-react';
import {
  CorrectionReport,
  InformationStatus,
  ProductCategory,
  ProductDossier,
  UILanguage,
} from '../types';
import { CATEGORY_LABELS, STATUS_LABELS } from '../i18n/translations';

interface MethodologyViewProps {
  products: ProductDossier[];
  reports: CorrectionReport[];
  lang: UILanguage;
}

export default function MethodologyView({
  products,
  reports,
  lang,
}: MethodologyViewProps) {
  const categories = Object.keys(CATEGORY_LABELS) as ProductCategory[];
  const statuses = Object.keys(STATUS_LABELS) as InformationStatus[];

  const totalDocs = products.reduce((sum, p) => sum + p.documents.length, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Editorial Charter Header */}
      <section className="space-y-4 border-b border-slate-200 pb-8">
        <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
          {lang === 'ko' ? '82SHOPS 공익 운영 헌장 & 검증 기준' : 'Public-Interest Charter & Verification Methodology'}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance max-w-3xl">
          {lang === 'ko'
            ? '제조사에 종속되지 않고 출처와 모델 관계를 연결하는 공개 제품 지식망'
            : 'An independent product knowledge layer linking models, sources, and languages'}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-prose">
          {lang === 'ko'
            ? '82SHOPS는 온라인 쇼핑몰이나 제조사 홍보관이 아닙니다. 인터넷에 공개되어 있거나 이용 허가를 받은 제품 정보를 모델 단위로 정리하고, 출처·권한·번역 검토 상태를 투명하게 표시하여 누구나 자기 언어로 검색하고 비교할 수 있도록 설계되었습니다.'
            : '82SHOPS is neither an e-commerce store nor a brand showcase. It organizes publicly available and authorized product intelligence by model identifier, displaying provenance, copyright boundaries, and translation review states openly.'}
        </p>
      </section>

      {/* Real-Time Pilot Coverage (Strictly computed from real records) */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          {lang === 'ko' ? '01. 현재 파일럿 데이터 현황 (실제 수록 기준)' : '01. Live Pilot Repository Coverage'}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs text-slate-500">{lang === 'ko' ? '수록 모델 도감' : 'Product Dossiers'}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">{products.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs text-slate-500">{lang === 'ko' ? '연결 공식 문서' : 'Linked Documents'}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">{totalDocs}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs text-slate-500">{lang === 'ko' ? '초기 검증 분야' : 'Pilot Domains'}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">{categories.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs text-slate-500">{lang === 'ko' ? '커뮤니티 제보' : 'Community Reports'}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">{reports.length}</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {categories.map((cat) => {
            const count = products.filter((p) => p.category === cat).length;
            return (
              <div key={cat} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{CATEGORY_LABELS[cat][lang]}</div>
                  <div className="text-xs text-slate-500">
                    {lang === 'ko' ? CATEGORY_LABELS[cat].descKo : CATEGORY_LABELS[cat].descEn}
                  </div>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-800 shrink-0">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5 Information Status Definitions (Section 5) */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">
            {lang === 'ko' ? '02. 5단계 정보 신뢰 및 출처 표시 원칙' : '02. Five-Tier Information Provenance Rubric'}
          </h2>
          <p className="text-xs text-slate-600">
            {lang === 'ko'
              ? '‘등록됨’을 ‘검증됨’이나 ‘인증됨’으로 과장하지 않으며, 공식 인증은 인증기관·인증번호·출처가 확인된 경우에만 기재합니다.'
              : 'Submitted entries are never labeled "Verified" or "Certified" without explicit source backing. Official certifications require certifying body, certificate number, and source URL.'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {statuses.map((st) => {
            const count = products.filter((p) => p.infoStatus === st).length;
            return (
              <div key={st} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck size={15} className="text-slate-500 shrink-0" />
                  <span className="font-semibold text-slate-900">{STATUS_LABELS[st][lang]}</span>
                  <span className="font-mono text-slate-400">({st})</span>
                </div>
                <span className="font-mono tabular-nums text-slate-700">{count}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Copyright, Non-Commercial Neutrality & Open API (Sections 9, 13, 14) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            {lang === 'ko' ? '03. 저작권 및 자동 수집 준수 원칙' : '03. Copyright & Crawler Ethics'}
          </h3>
          <ul className="space-y-2 text-xs text-slate-600 leading-relaxed list-disc pl-4">
            <li>
              {lang === 'ko'
                ? '공개되어 있다는 이유만으로 타사 매뉴얼 전문을 무단 복제·재배포하지 않습니다.'
                : 'Never copy or redistribute full copyrighted manuals without explicit permission.'}
            </li>
            <li>
              {lang === 'ko'
                ? '이용 허락이 없는 문서는 서지정보, 공식 URL 링크, 요약 및 출처 표기만 제공합니다.'
                : 'When full-text permission is absent, provide bibliographic metadata and official outbound links only.'}
            </li>
            <li>
              {lang === 'ko'
                ? 'robots.txt, 사이트 이용약관, 데이터베이스 권리를 준수합니다.'
                : 'Respect robots.txt, site terms of service, and database rights.'}
            </li>
            <li>
              {lang === 'ko' ? '저작권·자료 수정 및 삭제 문의: ' : 'Rights & correction inquiries: '}
              <a
                href="mailto:sockopower@gmail.com"
                className="font-mono font-medium text-blue-700 hover:underline"
              >
                sockopower@gmail.com
              </a>
            </li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            {lang === 'ko' ? '04. 중립성 및 공개 데이터 API' : '04. Editorial Neutrality & Open Schema API'}
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {lang === 'ko'
              ? '후원이나 기업 참여 여부가 검색 순위와 검증 상태에 영향을 미치지 않습니다. 연구자·수리자·커뮤니티는 공개 JSON 내보내기와 스키마 엔드포인트를 무료로 활용할 수 있습니다.'
              : 'Sponsorship never influences search ranking or verification status. Researchers, repairers, and communities can inspect machine-readable JSON schemas freely.'}
          </p>
          <a
            href="/api/products/schema"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-blue-700 hover:underline pt-1"
          >
            <FileCode2 size={14} />
            <span>GET /api/products/schema</span>
            <ExternalLink size={12} />
          </a>
        </div>
      </section>
    </div>
  );
}
