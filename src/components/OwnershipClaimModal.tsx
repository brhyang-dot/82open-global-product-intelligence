import { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { ProductDossier, UILanguage } from '../types';

interface OwnershipClaimModalProps {
  product: ProductDossier;
  lang: UILanguage;
  isSignedIn: boolean;
  defaultEmail?: string | null;
  onSignIn: () => Promise<void>;
  onSubmitClaim: (payload: {
    companyName: string;
    officialDomain: string;
    contactEmail: string;
    notes: string;
  }) => Promise<void>;
  onClose: () => void;
}

export default function OwnershipClaimModal({
  product,
  lang,
  isSignedIn,
  defaultEmail,
  onSignIn,
  onSubmitClaim,
  onClose,
}: OwnershipClaimModalProps) {
  const [companyName, setCompanyName] = useState(product.manufacturer);
  const [officialDomain, setOfficialDomain] = useState('');
  const [contactEmail, setContactEmail] = useState(defaultEmail || '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!companyName.trim() || !officialDomain.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contactEmail.trim())) {
      setErrorMsg(
        lang === 'ko'
          ? '회사명, 공식 도메인 및 유효한 기업 이메일 주소를 입력해 주세요.'
          : 'Please provide company name, official domain, and a valid corporate email address.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitClaim({
        companyName: companyName.trim().slice(0, 140),
        officialDomain: officialDomain.trim().slice(0, 140),
        contactEmail: contactEmail.trim().slice(0, 200),
        notes: notes.trim().slice(0, 1000),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Claim submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck size={20} className="text-blue-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {lang === 'ko' ? '제조사·공식 수입사 소유권 확인 요청' : 'Claim Manufacturer / Brand Ownership'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {product.manufacturer} · <span className="font-mono">{product.modelNumber}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3">
          {lang === 'ko'
            ? '제조사 또는 공식 유통사의 담당자인 경우 도메인 확인을 거쳐 해당 제품의 공식 매뉴얼·사양 갱신 권한을 연결해 드립니다. 연락처 이메일은 비공개로 격리 저장되며 비용을 청구하지 않습니다. (직접 문의: '
            : 'If you represent the manufacturer or authorized distributor, verify your corporate domain to manage official links and updated datasheets. Your contact email is stored privately and never exposed publicly. (Direct desk: '}
          <a
            href="mailto:sockopower@gmail.com"
            className="font-mono text-blue-700 hover:underline"
          >
            sockopower@gmail.com
          </a>
          {lang === 'ko' ? ')' : ')'}
        </p>

        {!isSignedIn ? (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {lang === 'ko' ? 'Google 계정으로 본인 확인 시작' : 'Sign in with Google to Claim'}
          </button>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '회사 / 브랜드명' : 'Company / Brand Name'}
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-700"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '공식 기업 도메인' : 'Official Corporate Domain'}
              </label>
              <input
                type="text"
                value={officialDomain}
                onChange={(e) => setOfficialDomain(e.target.value)}
                placeholder="e.g. omron.com"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono text-slate-900 outline-none focus:border-blue-700"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '담당자 이메일 (비공개 격리 저장)' : 'Corporate Contact Email (Private)'}
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="support@company.com"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono text-slate-900 outline-none focus:border-blue-700"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '보완 및 공식 자료 안내 (선택)' : 'Notes or Updated Manual Link (Optional)'}
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-700 resize-none"
              />
            </div>

            {errorMsg && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {errorMsg}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                {lang === 'ko' ? '취소' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {submitting
                  ? lang === 'ko'
                    ? '요청 중...'
                    : 'Submitting...'
                  : lang === 'ko'
                  ? '소유권 확인 신청'
                  : 'Submit Claim'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
