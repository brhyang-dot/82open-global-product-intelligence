import { useState } from 'react';
import { X } from 'lucide-react';
import { ProductDossier, ReportType, UILanguage } from '../types';

interface ReportErrorModalProps {
  product: ProductDossier;
  lang: UILanguage;
  isSignedIn: boolean;
  onSignIn: () => Promise<void>;
  onSubmitReport: (payload: {
    reportType: ReportType;
    fieldTarget: string;
    description: string;
    suggestedValue: string;
    evidenceUrl: string;
  }) => Promise<void>;
  onClose: () => void;
}

export default function ReportErrorModal({
  product,
  lang,
  isSignedIn,
  onSignIn,
  onSubmitReport,
  onClose,
}: ReportErrorModalProps) {
  const [reportType, setReportType] = useState<ReportType>('spec_error');
  const [fieldTarget, setFieldTarget] = useState('');
  const [description, setDescription] = useState('');
  const [suggestedValue, setSuggestedValue] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reportTypes: { value: ReportType; ko: string; en: string }[] = [
    { value: 'spec_error', ko: '사양·단위 오류', en: 'Specification / Unit Error' },
    { value: 'broken_link', ko: '매뉴얼 링크 깨짐', en: 'Broken Manual / Source Link' },
    { value: 'model_mismatch', ko: '모델·부품 오연결', en: 'Model / Part Mismatch' },
    { value: 'translation_error', ko: '번역 오류·오역', en: 'Translation Error' },
    { value: 'missing_manual', ko: '누락 매뉴얼·자료 제보', en: 'Missing Manual / Document' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!fieldTarget.trim() || description.trim().length < 5) {
      setErrorMsg(
        lang === 'ko'
          ? '대상 항목과 상세 설명(5자 이상)을 입력해 주세요.'
          : 'Please enter the target field and at least 5 characters of description.'
      );
      return;
    }
    if (evidenceUrl.trim() && !/^https?:\/\//i.test(evidenceUrl.trim())) {
      setErrorMsg(
        lang === 'ko'
          ? '근거 URL은 http:// 또는 https://로 시작해야 합니다.'
          : 'Evidence URL must start with http:// or https://'
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitReport({
        reportType,
        fieldTarget: fieldTarget.trim().slice(0, 100),
        description: description.trim().slice(0, 2000),
        suggestedValue: suggestedValue.trim().slice(0, 1000),
        evidenceUrl: evidenceUrl.trim().slice(0, 500),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {lang === 'ko' ? '오류 제보 및 정보 수정 요청' : 'Report Error or Propose Correction'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {product.manufacturer} · <span className="font-mono">{product.modelNumber}</span>
            </p>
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

        {!isSignedIn ? (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-3">
            <p className="text-sm text-slate-700 leading-relaxed">
              {lang === 'ko'
                ? '열람과 검색은 비회원으로 자유롭게 이용 가능하며, 수정 이력 기록 및 스팸 방지를 위해 제보 등록 시에만 Google 계정을 확인합니다.'
                : 'Browsing is completely open. Signing in with Google is requested only when submitting a report so contributor provenance can be recorded.'}
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {lang === 'ko' ? 'Google 로그인 후 제보 작성' : 'Sign in with Google to Continue'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '제보 유형' : 'Report Category'}
              </label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as ReportType)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white outline-none focus:border-blue-700"
              >
                {reportTypes.map((rt) => (
                  <option key={rt.value} value={rt.value}>
                    {rt[lang]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '수정 대상 항목' : 'Target Field or Section'}
              </label>
              <input
                type="text"
                value={fieldTarget}
                onChange={(e) => setFieldTarget(e.target.value)}
                placeholder={lang === 'ko' ? '예: 공급 전원 사양, 사용자 매뉴얼 URL' : 'e.g. Supply Voltage, User Manual URL'}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-700"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '오류 설명 또는 누락 내용' : 'Description'}
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder={
                  lang === 'ko'
                    ? '어떤 정보가 잘못되었거나 누락되었는지 구체적으로 적어 주세요.'
                    : 'Describe what is inaccurate, outdated, or missing.'
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-700 resize-none"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '수정 제안 값 (선택)' : 'Suggested Value (Optional)'}
              </label>
              <input
                type="text"
                value={suggestedValue}
                onChange={(e) => setSuggestedValue(e.target.value)}
                placeholder={lang === 'ko' ? '예: 12–24 VDC (기존 24V 단독 표기 수정)' : 'e.g. 12–24 VDC'}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '공식 근거 링크 URL (선택)' : 'Official Source Evidence URL (Optional)'}
              </label>
              <input
                type="url"
                value={evidenceUrl}
                onChange={(e) => setEvidenceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono text-slate-900 outline-none focus:border-blue-700"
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
                    ? '제출 중...'
                    : 'Submitting...'
                  : lang === 'ko'
                  ? '제보 등록'
                  : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
