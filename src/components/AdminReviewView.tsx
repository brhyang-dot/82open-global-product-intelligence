import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Flag,
  Loader2,
  Lock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AppView, CorrectionReport, OwnershipClaim, UILanguage } from '../types';
import { CONTACT_EMAIL } from '../data/siteConfig';
import { toIsoDate } from '../data/productRecord';

interface AdminReviewViewProps {
  lang: UILanguage;
  isSignedIn: boolean;
  isAdmin: boolean;
  userEmail?: string | null;
  reports: CorrectionReport[];
  onSignIn: () => Promise<void>;
  onNavigate: (view: AppView) => void;
}

type ReportStatus = 'resolved' | 'dismissed';
type ClaimStatus = 'approved' | 'rejected';

export default function AdminReviewView({
  lang,
  isSignedIn,
  isAdmin,
  userEmail,
  reports,
  onSignIn,
  onNavigate,
}: AdminReviewViewProps) {
  const ko = lang === 'ko';
  const [claims, setClaims] = useState<OwnershipClaim[]>([]);
  const [claimsError, setClaimsError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<'reports' | 'claims'>('reports');

  useEffect(() => {
    if (!isAdmin) return;
    const claimsQuery = query(collection(db, 'claims'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      claimsQuery,
      (snapshot) => {
        setClaimsError(null);
        setClaims(
          snapshot.docs.map((snap) => {
            const d = snap.data();
            return {
              id: String(d.id || snap.id),
              productId: String(d.productId || ''),
              companyName: String(d.companyName || ''),
              officialDomain: String(d.officialDomain || ''),
              contactEmail: String(d.contactEmail || ''),
              notes: d.notes ? String(d.notes) : undefined,
              status: (d.status || 'pending') as OwnershipClaim['status'],
              claimantId: String(d.claimantId || ''),
              createdAtText: toIsoDate(d.createdAt),
            };
          })
        );
      },
      (err) => {
        setClaimsError(
          ko
            ? '소유권 신청 목록을 읽을 권한이 없습니다. firestore.rules의 관리자 목록을 확인하세요.'
            : 'Could not read ownership claims. Check the administrator list in firestore.rules.'
        );
        console.warn('claims listener:', err.message);
      }
    );
    return () => unsub();
  }, [isAdmin, ko]);

  const openReports = reports.filter((r) => r.status === 'open');
  const pendingClaims = claims.filter((c) => c.status === 'pending');

  const setReportStatus = async (report: CorrectionReport, status: ReportStatus) => {
    setBusyId(report.id);
    try {
      await updateDoc(doc(db, 'reports', report.id), { status });
      setNotice(ko ? `제보 ${report.id} → ${status === 'resolved' ? '해결' : '기각'}` : `Report ${report.id} marked ${status}`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `reports/${report.id}`);
      } catch {
        setNotice(ko ? '권한이 없거나 문서가 변경되었습니다. 관리자 계정으로 로그인했는지 확인하세요.' : 'Permission denied or the document changed.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const setClaimStatus = async (claim: OwnershipClaim, status: ClaimStatus) => {
    setBusyId(claim.id);
    try {
      await updateDoc(doc(db, 'claims', claim.id), { status });
      setNotice(ko ? `신청 ${claim.id} → ${status === 'approved' ? '승인' : '반려'}` : `Claim ${claim.id} ${status}`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `claims/${claim.id}`);
      } catch {
        setNotice(ko ? '권한이 없거나 문서가 변경되었습니다.' : 'Permission denied or the document changed.');
      }
    } finally {
      setBusyId(null);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <Lock size={22} className="mx-auto text-slate-400" />
        <h1 className="text-lg font-bold text-slate-900">{ko ? '관리자 전용 화면' : 'Administrator only'}</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          {ko
            ? '오류 제보와 소유권 신청을 처리하는 화면입니다. 관리자 Google 계정으로 로그인해 주세요.'
            : 'This console resolves error reports and ownership claims. Sign in with an administrator Google account.'}
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
        >
          {ko ? 'Google 로그인' : 'Sign in with Google'}
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-3">
        <Lock size={22} className="mx-auto text-slate-400" />
        <h1 className="text-lg font-bold text-slate-900">{ko ? '관리자 권한이 없습니다' : 'No administrator access'}</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          {ko
            ? `현재 로그인: ${userEmail || '알 수 없음'}. 관리자 계정은 sockopower@gmail.com 또는 admins 컬렉션에 등록된 계정입니다. 도감 오류를 알려주시려면 각 제품의 "오류 제보"를 사용하시거나 ${CONTACT_EMAIL} 로 보내주세요.`
            : `Signed in as ${userEmail || 'unknown'}. Administrators are sockopower@gmail.com or accounts registered in the admins collection. To report an error, use "Report an error" on the dossier or write to ${CONTACT_EMAIL}.`}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
        >
          {ko ? '제품 도감으로' : 'Back to catalog'}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <header className="space-y-2 border-b border-slate-200 pb-4">
        <div className="inline-flex items-center gap-2 text-blue-700 text-xs font-semibold">
          <ShieldCheck size={15} />
          {ko ? '관리자 검토 콘솔' : 'Maintenance console'}
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          {ko ? '제보·소유권 신청 처리' : 'Reports & ownership claims'}
        </h1>
        <p className="text-xs text-slate-500 leading-relaxed">
          {ko
            ? '제보를 해결/기각하고, 소유권 신청을 승인/반려합니다. 모든 변경은 Firestore 규칙의 관리자 권한으로 기록됩니다.'
            : 'Resolve or dismiss reports, approve or reject ownership claims. Changes are recorded under the administrator rule in Firestore.'}
        </p>
      </header>

      {notice && (
        <div className="bg-slate-900 text-white text-xs rounded-lg px-4 py-3 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-slate-400 hover:text-white cursor-pointer">
            ✕
          </button>
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTab('reports')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            tab === 'reports' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          {ko ? `오류 제보 (대기 ${openReports.length})` : `Reports (open ${openReports.length})`}
        </button>
        <button
          type="button"
          onClick={() => setTab('claims')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            tab === 'claims' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          {ko ? `소유권 신청 (대기 ${pendingClaims.length})` : `Claims (pending ${pendingClaims.length})`}
        </button>
      </div>

      {tab === 'reports' ? (
        <section className="space-y-3">
          {openReports.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl p-6">
              {ko ? '처리할 오류 제보가 없습니다.' : 'No open reports.'}
            </p>
          ) : (
            openReports.map((report) => (
              <article key={report.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <Flag size={13} className="text-amber-600" />
                  <span className="font-mono text-slate-800">{report.productId}</span>
                  <span aria-hidden="true">·</span>
                  <span>{report.reportType}</span>
                  <span aria-hidden="true">·</span>
                  <span>{report.fieldTarget}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{report.createdAtText}</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{report.description}</p>
                {report.suggestedValue && (
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold">{ko ? '제안값' : 'Suggested'}: </span>
                    {report.suggestedValue}
                  </p>
                )}
                {report.evidenceUrl && (
                  <a
                    href={report.evidenceUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-xs text-blue-700 hover:underline break-all"
                  >
                    {report.evidenceUrl}
                  </a>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyId === report.id}
                    onClick={() => setReportStatus(report, 'resolved')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {busyId === report.id ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                    {ko ? '해결' : 'Resolve'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === report.id}
                    onClick={() => setReportStatus(report, 'dismissed')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-600 hover:text-slate-900 disabled:opacity-50 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <XCircle size={13} />
                    {ko ? '기각' : 'Dismiss'}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      ) : (
        <section className="space-y-3">
          {claimsError && <p className="text-xs text-red-700">{claimsError}</p>}
          {pendingClaims.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl p-6">
              {ko ? '대기 중인 소유권 신청이 없습니다.' : 'No pending ownership claims.'}
            </p>
          ) : (
            pendingClaims.map((claim) => (
              <article key={claim.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="font-semibold text-slate-800">{claim.companyName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{claim.officialDomain}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{claim.productId}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{claim.createdAtText}</span>
                </div>
                <p className="text-xs text-slate-600">
                  {ko ? '담당자 연락처(비공개)' : 'Contact (private)'}: {claim.contactEmail}
                </p>
                {claim.notes && <p className="text-sm text-slate-700 leading-relaxed">{claim.notes}</p>}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyId === claim.id}
                    onClick={() => setClaimStatus(claim, 'approved')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {busyId === claim.id ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                    {ko ? '승인' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === claim.id}
                    onClick={() => setClaimStatus(claim, 'rejected')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-600 hover:text-slate-900 disabled:opacity-50 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <XCircle size={13} />
                    {ko ? '반려' : 'Reject'}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      <p className="text-[11px] text-slate-400 leading-relaxed">
        {ko
          ? '승인 후 담당자에게 회신할 때는 공개 도감에 개인 연락처를 남기지 말고, 도메인 소유 확인(DNS TXT 또는 공식 메일) 결과만 기록하세요.'
          : 'After approval, reply without publishing personal contact details; record only the domain verification result (DNS TXT or official-domain email).'}
      </p>
    </div>
  );
}
