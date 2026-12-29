import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  FileCode2,
  Globe,
  LogIn,
  LogOut,
  Mail,
  PlusCircle,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  onAuthStateChanged,
  OperationType,
  signInWithPopup,
  signOut,
} from './firebase';
import { PILOT_CATALOG, SEED_PRODUCT_ID_SET } from './data/pilotCatalog';
import { normalizeProductRecord, toIsoDate } from './data/productRecord';
import { PRODUCT_VISUALS } from './data/productAssets';
import {
  ADMIN_EMAILS,
  CONTACT_EMAIL,
  LICENCE_NAME,
  LICENCE_URL,
  OPERATING_PRINCIPLES,
  SITE_NAME,
  SITE_RELATION,
} from './data/siteConfig';
import { parseRoute, routePath, type RouteState } from './router';
import { CATEGORY_LABELS, STATUS_LABELS, UI_COPY, msg } from './i18n/translations';
import {
  CorrectionReport,
  InformationStatus,
  ProductCategory,
  ProductDossier,
  ReportType,
  UILanguage,
} from './types';
import TopBar from './components/TopBar';
import LanguageSwitcher from './components/LanguageSwitcher';
import VoiceSearchButton from './components/VoiceSearchButton';
import MissingModelLookup from './components/MissingModelLookup';
import ProductCard from './components/ProductCard';
import ProductDossierView from './components/ProductDossierView';
import SourceImportView from './components/SourceImportView';
import CompareView from './components/CompareView';
import MethodologyView from './components/MethodologyView';
import KnowledgeView, { KnowledgeSection } from './components/KnowledgeView';
import LegalView, { type LegalKind } from './components/LegalView';
import AdminReviewView from './components/AdminReviewView';
import RecallView from './components/RecallView';
import DirectBuyView from './components/DirectBuyView';
import StatsView from './components/StatsView';
import RecallCheckView from './components/RecallCheckView';
import { fetchHead, applyHead } from './utils/head';
import type { AppView } from './types';
import type { VoiceErrorCode } from './speech/browserSpeech';

const EMPTY_ROUTE: RouteState = { lang: 'ko', view: 'catalog', productId: null, q: '' };

function currentRoute(): RouteState {
  if (typeof window === 'undefined') return EMPTY_ROUTE;
  return parseRoute(window.location.pathname, window.location.search);
}

/** Identifier/name/brand/GTIN/error-code match used by the catalog search. */
function productMatchesQuery(product: ProductDossier, q: string): boolean {
  const haystack = [
    product.name,
    product.nameKo,
    product.manufacturer,
    product.brand,
    product.modelNumber,
    product.gtin || '',
    ...product.partNumbers,
    product.summaryEn,
    product.summaryKo,
    ...(product.errorCodes || []).flatMap((ec) => [ec.code, ec.meaningEn, ec.meaningKo]),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

export default function App() {
  const initial = useMemo(() => currentRoute(), []);

  const [lang, setLang] = useState<UILanguage>(initial.lang);
  const [activeView, setActiveView] = useState<AppView>(initial.view);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(initial.productId);
  const [selectedRecallId, setSelectedRecallId] = useState<string | null>(initial.recallId ?? null);
  const [recallHub, setRecallHub] = useState<{ kind: 'brand' | 'model'; key: string } | null>(
    initial.recallHub ?? null
  );
  const [directBuyHub, setDirectBuyHub] = useState<{
    kind: 'platform' | 'substance' | 'category';
    key: string;
  } | null>(initial.directBuyHub ?? null);
  const [searchQuery, setSearchQuery] = useState<string>(initial.q);
  const [searchDraft, setSearchDraft] = useState<string>(initial.q);
  const [selectedCategory, setSelectedCategory] = useState<'all' | ProductCategory>('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | InformationStatus>('all');
  const [manualOnly, setManualOnly] = useState<boolean>(false);
  const [savedOnly, setSavedOnly] = useState<boolean>(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [knowledgeTopic, setKnowledgeTopic] = useState<KnowledgeSection>('all');
  const [voiceListening, setVoiceListening] = useState(false);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [firestoreProducts, setFirestoreProducts] = useState<ProductDossier[]>([]);
  const [firestoreReports, setFirestoreReports] = useState<CorrectionReport[]>([]);
  const [savedProductIds, setSavedProductIds] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const t = UI_COPY[lang];

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  /** Apply a route to state and to the address bar (push = new history entry). */
  const go = useCallback(
    (next: RouteState, mode: 'push' | 'replace' = 'push') => {
      setLang(next.lang);
      setActiveView(next.view);
      setSelectedProductId(next.productId);
      setSelectedRecallId(next.recallId ?? null);
      setRecallHub(next.recallHub ?? null);
      setDirectBuyHub(next.directBuyHub ?? null);
      setSearchQuery(next.q);
      setSearchDraft(next.q);
      if (typeof window !== 'undefined') {
        const target = routePath(next);
        const here = `${window.location.pathname}${window.location.search}`;
        if (target !== here) {
          const before = window.location.pathname;
          window.history[mode === 'push' ? 'pushState' : 'replaceState']({}, '', target);
          // A new page starts at its own top; leaving the scroll position of the
          // previous page is what made a move look like it had not happened.
          if (window.location.pathname !== before) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }
      }
    },
    []
  );

  // Keep /?q= in step with the search box without adding history entries
  useEffect(() => {
    if (typeof window === 'undefined' || activeView !== 'catalog') return;
    const target = routePath({ lang, view: 'catalog', productId: selectedProductId, q: searchQuery });
    const here = `${window.location.pathname}${window.location.search}`;
    if (target !== here) {
      window.history.replaceState({}, '', target);
    }
  }, [lang, activeView, selectedProductId, searchQuery]);

  // Listen to browser Back/Forward navigation
  useEffect(() => {
    const handlePop = () => {
      const next = currentRoute();
      setLang(next.lang);
      setActiveView(next.view);
      setSelectedProductId(next.productId);
      setSelectedRecallId(next.recallId ?? null);
      setRecallHub(next.recallHub ?? null);
      setDirectBuyHub(next.directBuyHub ?? null);
      setSearchQuery(next.q);
      setSearchDraft(next.q);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  // The tab title, description, canonical and robots follow the route. Without
  // this a client-side move kept the previous page's title in the tab and in
  // anything shared from it.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const controller = new AbortController();
    const path = window.location.pathname;
    fetchHead(path, controller.signal).then((meta) => {
      if (meta) applyHead(meta);
    });
    return () => controller.abort();
  }, [lang, activeView, selectedProductId, selectedRecallId, recallHub, directBuyHub, searchQuery]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (!user) {
        setSavedProductIds([]);
        setSavedOnly(false);
      }
    });
    return () => unsub();
  }, []);

  // Administrator check: listed email, or an `admins/{uid}` document the account can read itself
  useEffect(() => {
    let active = true;
    if (!currentUser) {
      setIsAdmin(false);
      return;
    }
    const email = (currentUser.email || '').toLowerCase();
    if (ADMIN_EMAILS.includes(email)) {
      setIsAdmin(true);
      return;
    }
    getDoc(doc(db, 'admins', currentUser.uid))
      .then((snap) => {
        if (active) setIsAdmin(snap.exists());
      })
      .catch(() => {
        if (active) setIsAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser]);

  // Public Firestore listener: contributed Product Dossiers
  useEffect(() => {
    const qProducts = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      qProducts,
      (snapshot) => {
        const docs: ProductDossier[] = snapshot.docs.map((snap) =>
          normalizeProductRecord(snap.id, snap.data() as Record<string, unknown>)
        );
        setFirestoreProducts(docs);
      },
      (err) => {
        console.warn('Products snapshot skipped/errored:', err.message);
      }
    );
    return () => unsub();
  }, []);

  // Public Firestore listener: transparent Correction Reports
  useEffect(() => {
    const qReports = query(collection(db, 'reports'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      qReports,
      (snapshot) => {
        const list: CorrectionReport[] = snapshot.docs.map((snap) => {
          const d = snap.data();
          return {
            id: String(d.id || snap.id),
            productId: String(d.productId || ''),
            productName: String(d.productName || ''),
            reportType: d.reportType as ReportType,
            fieldTarget: String(d.fieldTarget || ''),
            description: String(d.description || ''),
            suggestedValue: d.suggestedValue ? String(d.suggestedValue) : undefined,
            evidenceUrl: d.evidenceUrl ? String(d.evidenceUrl) : undefined,
            status: d.status || 'open',
            reporterId: String(d.reporterId || ''),
            reporterName: String(d.reporterName || 'Community'),
            createdAtText: toIsoDate(d.createdAt),
          };
        });
        setFirestoreReports(list);
      },
      (err) => {
        console.warn('Reports snapshot skipped/errored:', err.message);
      }
    );
    return () => unsub();
  }, []);

  // Private Firestore listener: saved bookmarks (only when signed in)
  useEffect(() => {
    if (!currentUser) return;
    const savedRef = collection(db, 'users', currentUser.uid, 'saved');
    const unsub = onSnapshot(
      savedRef,
      (snapshot) => {
        setSavedProductIds(snapshot.docs.map((d) => d.id));
      },
      (err) => {
        console.warn('Saved products listener error:', err.message);
      }
    );
    return () => unsub();
  }, [currentUser]);

  // Catalogue = curated seeds first, then community records.
  // A seed ID may only be refined by a record owned by the seed curator: any
  // other document squatting on a seed ID is ignored, so the official dossier
  // can never be shadowed by a contributor (the rules block the write too).
  const allProducts = useMemo(() => {
    const map = new Map<string, ProductDossier>();
    for (const seed of PILOT_CATALOG) {
      map.set(seed.id, seed);
    }
    for (const remote of firestoreProducts) {
      const seed = map.get(remote.id);
      if (seed) {
        if (remote.contributorId !== 'seed-curator') continue;
        map.set(remote.id, {
          ...seed,
          ...remote,
          imageUrl: seed.imageUrl || remote.imageUrl,
          imageAttribution: seed.imageAttribution || remote.imageAttribution,
          isSeed: true,
        });
        continue;
      }
      map.set(remote.id, remote);
    }
    return Array.from(map.values());
  }, [firestoreProducts]);

  const selectedProduct = useMemo(
    () => (selectedProductId ? allProducts.find((p) => p.id === selectedProductId) || null : null),
    [allProducts, selectedProductId]
  );

  // Filter catalog items deterministically
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (selectedStatus !== 'all' && p.infoStatus !== selectedStatus) return false;
      if (manualOnly && p.documents.length === 0) return false;
      if (savedOnly && !savedProductIds.includes(p.id)) return false;
      if (!q) return true;
      return productMatchesQuery(p, q);
    });
  }, [
    allProducts,
    searchQuery,
    selectedCategory,
    selectedStatus,
    manualOnly,
    savedOnly,
    savedProductIds,
  ]);

  /**
   * Does this identifier exist in the catalog at all, ignoring the filters?
   *
   * It decides what an empty result means: a model that is only hidden by a
   * filter must send the reader to the filters, while a model nobody has
   * recorded yet is offered the official-source lookup. Without this, a filter
   * would look like a missing dossier and invite a duplicate entry.
   */
  const queryExistsInCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return false;
    return allProducts.some((p) => productMatchesQuery(p, q));
  }, [allProducts, searchQuery]);

  const comparedProducts = useMemo(
    () =>
      compareIds
        .map((id) => allProducts.find((p) => p.id === id))
        .filter((p): p is ProductDossier => Boolean(p)),
    [compareIds, allProducts]
  );

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast(msg(lang, 'toast.signedIn'));
    } catch (err) {
      showToast(msg(lang, 'toast.signInFailed'));
      console.warn('Auth error:', err);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast(msg(lang, 'toast.signedOut'));
  };

  const handleToggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) {
        showToast(msg(lang, 'toast.compareLimit'));
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleToggleSave = async (product: ProductDossier) => {
    if (!currentUser) {
      await handleSignIn();
      return;
    }
    const path = `users/${currentUser.uid}/saved/${product.id}`;
    const docRef = doc(db, 'users', currentUser.uid, 'saved', product.id);
    const alreadySaved = savedProductIds.includes(product.id);
    try {
      if (alreadySaved) {
        await deleteDoc(docRef);
        showToast(msg(lang, 'toast.unsaved'));
      } else {
        await setDoc(docRef, {
          productId: product.id,
          productName: product.name.slice(0, 200),
          modelNumber: product.modelNumber.slice(0, 100),
          savedAt: serverTimestamp(),
        });
        showToast(msg(lang, 'toast.saved'));
      }
    } catch (err) {
      handleFirestoreError(err, alreadySaved ? OperationType.DELETE : OperationType.WRITE, path);
    }
  };

  const handlePublishProduct = async (
    dossier: Omit<ProductDossier, 'contributorId' | 'contributorName'>
  ) => {
    if (!currentUser) {
      await handleSignIn();
      return;
    }
    const contributorName = (
      currentUser.displayName ||
      currentUser.email?.split('@')[0] ||
      'Contributor'
    ).slice(0, 100);

    // Strictly build payload matching firestore.rules `isValidProduct(data)` (no undefined or extra keys)
    const payload: Record<string, unknown> = {
      id: dossier.id,
      name: dossier.name,
      nameKo: dossier.nameKo,
      manufacturer: dossier.manufacturer,
      brand: dossier.brand,
      modelNumber: dossier.modelNumber,
      category: dossier.category,
      summaryEn: dossier.summaryEn,
      summaryKo: dossier.summaryKo,
      sourceLanguage: dossier.sourceLanguage,
      specs: dossier.specs.map((s) => ({
        labelEn: s.labelEn,
        labelKo: s.labelKo,
        value: s.value,
        unit: s.unit || '',
        sourceRef: s.sourceRef,
      })),
      officialPageUrl: dossier.officialPageUrl,
      documents: dossier.documents.map((d) => ({
        title: d.title,
        type: d.type,
        language: d.language,
        url: d.url,
        version: d.version,
        permissionStatus: d.permissionStatus,
      })),
      sourceName: dossier.sourceName,
      sourceUrl: dossier.sourceUrl,
      licenseNote: dossier.licenseNote,
      lastVerifiedDate: dossier.lastVerifiedDate,
      infoStatus: dossier.infoStatus,
      aiTranslationMeta: {
        translatedTo: dossier.aiTranslationMeta.translatedTo,
        generatedAt: dossier.aiTranslationMeta.generatedAt,
        reviewStatus: dossier.aiTranslationMeta.reviewStatus,
        hasSafetyWarning: Boolean(dossier.aiTranslationMeta.hasSafetyWarning),
      },
      relatedModels: dossier.relatedModels,
      partNumbers: dossier.partNumbers,
      contributorId: currentUser.uid,
      contributorName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (dossier.gtin && dossier.gtin.trim()) {
      payload.gtin = dossier.gtin.trim().slice(0, 32);
    }

    const path = `products/${dossier.id}`;
    try {
      await setDoc(doc(db, 'products', dossier.id), payload);
      showToast(msg(lang, 'toast.published'));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleSubmitReport = async (
    product: ProductDossier,
    payload: {
      reportType: ReportType;
      fieldTarget: string;
      description: string;
      suggestedValue: string;
      evidenceUrl: string;
    }
  ) => {
    if (!currentUser) {
      await handleSignIn();
      return;
    }
    const reportId = `rep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const reporterName = (
      currentUser.displayName ||
      currentUser.email?.split('@')[0] ||
      'Contributor'
    ).slice(0, 100);

    const docPayload: Record<string, unknown> = {
      id: reportId,
      productId: product.id,
      productName: (lang === 'ko' ? product.nameKo : product.name).slice(0, 200),
      reportType: payload.reportType,
      fieldTarget: payload.fieldTarget,
      description: payload.description,
      status: 'open',
      reporterId: currentUser.uid,
      reporterName,
      createdAt: serverTimestamp(),
    };

    if (payload.suggestedValue.trim()) {
      docPayload.suggestedValue = payload.suggestedValue.trim().slice(0, 1000);
    }
    if (payload.evidenceUrl.trim()) {
      docPayload.evidenceUrl = payload.evidenceUrl.trim().slice(0, 500);
    }

    const path = `reports/${reportId}`;
    try {
      await setDoc(doc(db, 'reports', reportId), docPayload);
      showToast(msg(lang, 'toast.reportSent'));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleSubmitClaim = async (
    product: ProductDossier,
    payload: {
      companyName: string;
      officialDomain: string;
      contactEmail: string;
      notes: string;
    }
  ) => {
    if (!currentUser) {
      await handleSignIn();
      return;
    }
    const claimId = `clm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const docPayload: Record<string, unknown> = {
      id: claimId,
      productId: product.id,
      companyName: payload.companyName,
      officialDomain: payload.officialDomain,
      contactEmail: payload.contactEmail,
      status: 'pending',
      claimantId: currentUser.uid,
      createdAt: serverTimestamp(),
    };
    if (payload.notes.trim()) {
      docPayload.notes = payload.notes.trim().slice(0, 1000);
    }

    const path = `claims/${claimId}`;
    try {
      await setDoc(doc(db, 'claims', claimId), docPayload);
      showToast(msg(lang, 'toast.claimSent'));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchDraft);
    if (searchDraft.trim()) {
      document.dispatchEvent(
        new CustomEvent('osint-event', {
          detail: { name: 'product_searched', params: { query: searchDraft.trim() } },
        })
      );
    }
  };

  /** A spoken search runs the search immediately with what the visitor said. */
  const handleVoiceFinal = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setSearchDraft(trimmed);
    setSearchQuery(trimmed);
    document.dispatchEvent(
      new CustomEvent('osint-event', {
        detail: { name: 'product_searched', params: { query: trimmed, source: 'voice' } },
      })
    );
  };

  const handleVoiceError = (code: VoiceErrorCode) => {
    const key =
      code === 'unsupported'
        ? 'speech.unsupported'
        : code === 'denied'
        ? 'speech.denied'
        : code === 'no-speech'
        ? 'speech.noSpeech'
        : code === 'network'
        ? 'speech.network'
        : code === 'language'
        ? 'speech.language'
        : code === 'busy'
        ? null
        : 'speech.failed';
    if (key) showToast(msg(lang, key));
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setSearchDraft('');
    setSelectedCategory('all');
    setSelectedStatus('all');
    setManualOnly(false);
    setSavedOnly(false);
  };

  const handleNavigate = (view: AppView) => {
    go({ lang, view, productId: null, q: '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenKnowledge = (topic: KnowledgeSection = 'all') => {
    setKnowledgeTopic(topic);
    go({ lang, view: 'knowledge', productId: null, q: '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProduct = (id: string) => {
    go({ lang, view: 'catalog', productId: id, q: '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /**
   * A language change is a real navigation, not a state tweak: the page has to
   * be fetched in the new language so the <html lang>, title, canonical and
   * hreflang the server rendered match what the reader now sees.
   */
  const handleLanguageChange = (nextLang: UILanguage) => {
    if (nextLang === lang || typeof window === 'undefined') return;
    const target = routePath({
      lang: nextLang,
      view: activeView,
      productId: selectedProductId,
      q: searchQuery,
      recallId: selectedRecallId,
      recallHub,
      directBuyHub,
    });
    window.location.assign(target);
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'all' ||
    selectedStatus !== 'all' ||
    manualOnly ||
    savedOnly;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Zone-disciplined Top Navigation Bar */}
      <TopBar
        activeView={selectedProduct ? 'catalog' : activeView}
        onNavigate={handleNavigate}
        onLogoClick={() => {
          resetAllFilters();
          go({ lang, view: 'catalog', productId: null, q: '' });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        compareCount={compareIds.length}
        lang={lang}
        onLanguageChange={handleLanguageChange}
      />

      {/* Non-intrusive Toast Banner */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 border border-slate-700">
          <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Close notification"
            className="text-slate-400 hover:text-white ml-1 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <main className="flex-1">
        {selectedProduct ? (
          <ProductDossierView
            product={selectedProduct}
            allProducts={allProducts}
            reports={firestoreReports}
            lang={lang}
            isCompared={compareIds.includes(selectedProduct.id)}
            isSaved={savedProductIds.includes(selectedProduct.id)}
            isSignedIn={Boolean(currentUser)}
            userEmail={currentUser?.email}
            onBack={() => setSelectedProductId(null)}
            onSelectProduct={handleOpenProduct}
            onToggleCompare={handleToggleCompare}
            onToggleSave={handleToggleSave}
            onSignIn={handleSignIn}
            onSubmitReport={handleSubmitReport}
            onSubmitClaim={handleSubmitClaim}
          />
        ) : activeView === 'privacy' || activeView === 'terms' || activeView === 'rights' ? (
          <LegalView
            kind={activeView as LegalKind}
            lang={lang}
            onBack={() => handleNavigate('catalog')}
            onNavigate={handleNavigate}
          />
        ) : activeView === 'admin' ? (
          <AdminReviewView
            lang={lang}
            isSignedIn={Boolean(currentUser)}
            isAdmin={isAdmin}
            userEmail={currentUser?.email}
            reports={firestoreReports}
            onSignIn={handleSignIn}
            onNavigate={handleNavigate}
          />
        ) : activeView === 'recall' ? (
          <RecallView
            lang={lang}
            onNavigate={handleNavigate}
            recallId={selectedRecallId}
            hub={recallHub}
            onOpenRecall={(recallId) =>
              go({ lang, view: 'recall', productId: null, q: '', recallId, recallHub: null })
            }
            onOpenHub={(kind, key) => {
              go({ lang, view: 'recall', productId: null, q: '', recallId: null, recallHub: { kind, key } });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenDossier={(productId) => handleOpenProduct(productId)}
            onBack={() => {
              go({ lang, view: 'recall', productId: null, q: '', recallId: null, recallHub: null });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : activeView === 'directBuy' ? (
          <DirectBuyView
            lang={lang}
            hub={directBuyHub}
            onNavigate={handleNavigate}
            onOpenRecall={(recallId) =>
              go({ lang, view: 'recall', productId: null, q: '', recallId, recallHub: null })
            }
          />
        ) : activeView === 'stats' ? (
          <StatsView lang={lang} onNavigate={handleNavigate} />
        ) : activeView === 'check' ? (
          <RecallCheckView
            lang={lang}
            onNavigate={handleNavigate}
            onOpenRecall={(recallId) =>
              go({ lang, view: 'recall', productId: null, q: '', recallId, recallHub: null })
            }
          />
        ) : activeView === 'notfound' ? (
          <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
            <p className="text-xs font-mono text-slate-400">404</p>
            <h1 className="text-xl font-bold text-slate-900">
              {msg(lang, 'notfound.title')}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {msg(lang, 'notfound.body')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleNavigate('catalog')}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {msg(lang, 'notfound.catalog')}
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('rights')}
                className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
              >
                {msg(lang, 'notfound.rights')}
              </button>
            </div>
          </div>
        ) : activeView === 'submit' ? (
          <SourceImportView
            lang={lang}
            isSignedIn={Boolean(currentUser)}
            onSignIn={handleSignIn}
            onPublishProduct={handlePublishProduct}
            onOpenProduct={handleOpenProduct}
            onCancel={() => handleNavigate('catalog')}
          />
        ) : activeView === 'compare' ? (
          <CompareView
            selectedProducts={comparedProducts}
            allProducts={allProducts}
            lang={lang}
            onRemoveCompare={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
            onAddCompare={handleToggleCompare}
            onOpenProduct={handleOpenProduct}
            onBackToCatalog={() => handleNavigate('catalog')}
          />
        ) : activeView === 'methodology' ? (
          <MethodologyView products={allProducts} reports={firestoreReports} lang={lang} />
        ) : activeView === 'knowledge' ? (
          <KnowledgeView
            lang={lang}
            initialSection={knowledgeTopic}
            onBackToCatalog={() => handleNavigate('catalog')}
            onOpenMethodology={() => handleNavigate('methodology')}
            onOpenSubmit={() => handleNavigate('submit')}
          />
        ) : (
          <>
            {/* Above-the-Fold Hero & Search Workspace */}
            <section className="bg-white border-b border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                  {/* Left: Editorial Proposition + Instant Model Search */}
                  <div className="lg:col-span-7 flex flex-col justify-between gap-6">
                    <div className="space-y-4">
                      <div className="text-xs font-semibold text-blue-700 tracking-wide">
                        {t.heroEyebrow}
                      </div>

                      <h1
                        className="font-bold text-slate-900 tracking-tight text-balance leading-[1.12]"
                        style={{ fontSize: 'clamp(1.875rem, 3.2vw, 2.75rem)' }}
                      >
                        {t.heroTitle}
                      </h1>

                      <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                        {t.heroSubtitle}
                      </p>
                    </div>

                    {/* Instant Search Bar */}
                    <div className="space-y-3">
                      <form
                        onSubmit={handleSearchSubmit}
                        className="flex items-center gap-2 bg-[#F8FAFC] border border-slate-300 focus-within:border-blue-700 focus-within:bg-white rounded-xl p-1.5 transition-colors"
                      >
                        <Search size={17} className="text-slate-400 ml-2.5 shrink-0" />
                        <input
                          type="text"
                          value={searchDraft}
                          onChange={(e) => {
                            setSearchDraft(e.target.value);
                            setSearchQuery(e.target.value);
                          }}
                          placeholder={t.searchPlaceholder}
                          className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none py-2 px-1"
                        />
                        {searchDraft && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchDraft('');
                              setSearchQuery('');
                            }}
                            aria-label="Clear search"
                            className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X size={15} />
                          </button>
                        )}
                        <button
                          type="submit"
                          className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {t.searchButton}
                        </button>
                        <VoiceSearchButton
                          lang={lang}
                          onInterim={(text) => setSearchDraft(text)}
                          onFinal={handleVoiceFinal}
                          onError={handleVoiceError}
                          onListeningChange={setVoiceListening}
                        />
                      </form>

                      {voiceListening && (
                        <div className="flex items-center gap-2 text-xs text-red-700" aria-live="polite">
                          <span className="relative flex w-2 h-2">
                            <span className="absolute inline-flex w-full h-full rounded-full bg-red-400 animate-ping" />
                            <span className="relative inline-flex w-2 h-2 rounded-full bg-red-500" />
                          </span>
                          <span>{msg(lang, 'speech.listening')}</span>
                        </div>
                      )}

                      {/* Quiet quick-jump model examples (plain links, zero pill badges) */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{msg(lang, 'home.quickLookup')}</span>
                        {['E2E-X2D1-N', '87V', 'DHP486Z', '6205-2RSH', 'LRS-350-24'].map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => {
                              setSearchDraft(code);
                              setSearchQuery(code);
                            }}
                            className="font-mono text-slate-700 hover:text-blue-700 hover:underline cursor-pointer tabular-nums"
                          >
                            {code}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right: High-Craft Reference Visual */}
                  <div className="lg:col-span-5 flex flex-col">
                    <div className="flex-1 min-h-[220px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative">
                      <img
                        src={PRODUCT_VISUALS.heroWorkbench}
                        alt={msg(lang, 'home.heroAlt')}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="pt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        {msg(lang, 'home.heroCaption')}
                      </span>
                      <span className="font-mono tabular-nums">
                        {allProducts.length} {msg(lang, 'home.dossiers')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Workspace Toolbar: Domain Filter, Provenance Tier, Language & Optional Sign-In */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                {/* Domain Filter Tabs (6 verification domains) */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedCategory === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.allCategories}
                  </button>
                  {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {CATEGORY_LABELS[cat][lang]}
                    </button>
                  ))}
                </div>

                {/* Secondary Controls: Provenance Filter, Manual Toggle, Language & Auth */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                    <SlidersHorizontal size={13} className="text-slate-400" />
                    <select
                      value={selectedStatus}
                      onChange={(e) =>
                        setSelectedStatus(e.target.value as 'all' | InformationStatus)
                      }
                      aria-label={t.allStatuses}
                      className="text-xs text-slate-700 bg-transparent outline-none cursor-pointer"
                    >
                      <option value="all">{t.allStatuses}</option>
                      {(Object.keys(STATUS_LABELS) as InformationStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {STATUS_LABELS[st][lang]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={manualOnly}
                      onChange={(e) => setManualOnly(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>{t.manualRequiredOnly}</span>
                  </label>

                  {/* Language Switcher */}
                  <LanguageSwitcher lang={lang} onChange={handleLanguageChange} variant="compact" />

                  {/* Optional Google Auth & Saved Filter */}
                  {currentUser ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSavedOnly((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          savedOnly
                            ? 'bg-blue-50 border-blue-200 text-blue-700'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <Bookmark size={13} />
                        <span className="tabular-nums">
                          {t.savedOnly} ({savedProductIds.length})
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 text-xs font-medium cursor-pointer"
                      >
                        <LogOut size={13} />
                        <span>{t.signOut}</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSignIn}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-slate-300 text-xs font-medium cursor-pointer"
                    >
                      <LogIn size={13} />
                      <span>{t.signIn}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Result Count Summary */}
              <div className="flex items-center justify-between text-xs text-slate-500">
                <div className="tabular-nums">
                  <span className="font-mono font-semibold text-slate-900">
                    {filteredProducts.length}
                  </span>{' '}
                  {t.resultsCount}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-blue-700 hover:underline font-medium cursor-pointer"
                  >
                    {t.resetFilters}
                  </button>
                )}
              </div>
            </section>

            {/* Product Grid or Clean Empty State */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
              {filteredProducts.length === 0 ? (
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
                    <div className="space-y-1.5 max-w-md mx-auto">
                      <h2 className="text-base font-bold text-slate-900">{t.noResultsTitle}</h2>
                      <p className="text-sm text-slate-500 leading-relaxed">{t.noResultsDesc}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        {t.resetFilters}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNavigate('submit')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <PlusCircle size={14} />
                        <span>{t.navSubmit}</span>
                      </button>
                    </div>
                  </div>

                  {/* A real identifier with no dossier: offer the official-source lookup */}
                  {searchQuery.trim().length >= 2 && !queryExistsInCatalog && (
                    <MissingModelLookup
                      lang={lang}
                      query={searchQuery.trim()}
                      onImportSource={() => handleNavigate('submit')}
                    />
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      lang={lang}
                      isCompared={compareIds.includes(product.id)}
                      isSaved={savedProductIds.includes(product.id)}
                      onOpen={handleOpenProduct}
                      onToggleCompare={handleToggleCompare}
                      onToggleSave={handleToggleSave}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Compact Sticky Compare Bar (only shown when models are queued) */}
      {compareIds.length > 0 && activeView !== 'compare' && (
        <div className="sticky bottom-0 z-30 bg-white/95 backdrop-blur-sm border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Scale size={15} className="text-blue-700 shrink-0" />
              <span className="font-semibold text-slate-900 tabular-nums">
                {t.navCompare} ({compareIds.length}/3)
              </span>
              <span className="text-slate-300">|</span>
              {comparedProducts.map((cp) => (
                <span
                  key={cp.id}
                  className="inline-flex items-center gap-1 font-mono text-slate-700 bg-slate-100 px-2 py-0.5 rounded"
                >
                  {cp.modelNumber}
                  <button
                    type="button"
                    onClick={() => handleToggleCompare(cp.id)}
                    aria-label={`Remove ${cp.modelNumber}`}
                    className="text-slate-400 hover:text-slate-800 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                {t.clearSearch}
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('compare')}
                className="px-4 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {t.compareSelected}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Public-Interest Footer with Knowledge Base Section */}
      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 text-xs text-slate-500">
          {/* Public-interest operating principles, stated on every page */}
          <section className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-xs">
              <ShieldCheck size={14} className="text-blue-700" />
              {msg(lang, 'footer.principles')}
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 leading-relaxed">
              {OPERATING_PRINCIPLES[lang].map((item) => (
                <li key={item} className="flex gap-1.5">
                  <span aria-hidden="true" className="text-slate-300">
                    —
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            {/* Brand & Neutrality Charter */}
            <div className="md:col-span-5 space-y-2.5">
              <div className="flex items-center gap-3">
                <img
                  src={PRODUCT_VISUALS.brandLogo}
                  alt="82OPEN emblem"
                  width={36}
                  height={36}
                  className="w-9 h-9 rounded-lg object-contain shrink-0"
                />
                <div className="font-bold text-sm text-slate-900 font-display">
                  {SITE_NAME}
                </div>
              </div>
              <p className="max-w-md leading-relaxed text-slate-600">
                {msg(lang, 'footer.charter')}
              </p>
              {/* The relationship is stated on every page: this site is its own
                  public-interest project, not the 82shops.com RWA desk. */}
              <p className="max-w-md leading-relaxed text-slate-500">
                {SITE_RELATION[lang]}
              </p>
              <div className="pt-1">
                <a
                  href="mailto:sockopower@gmail.com"
                  className="inline-flex items-center gap-1.5 text-slate-700 hover:text-blue-700 font-medium transition-colors"
                >
                  <Mail size={13} className="text-slate-400 shrink-0" />
                  <span>{msg(lang, 'footer.contact')}</span>
                  <span className="font-mono">{CONTACT_EMAIL}</span>
                </a>
              </div>
            </div>

            {/* Knowledge Base Educational Section */}
            <div className="md:col-span-4 space-y-3">
              <div className="font-semibold text-slate-900">
                {msg(lang, 'footer.knowledge')}
              </div>
              <ul className="space-y-2.5">
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenKnowledge('osint')}
                    className="text-left group cursor-pointer"
                  >
                    <span className="font-medium text-slate-800 group-hover:text-blue-700 transition-colors">
                      {msg(lang, 'footer.knowledgeOsint')}
                    </span>
                    <span className="block text-[11px] text-slate-500 mt-0.5">
                      {msg(lang, 'footer.knowledgeOsintDesc')}
                    </span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenKnowledge('authentication')}
                    className="text-left group cursor-pointer"
                  >
                    <span className="font-medium text-slate-800 group-hover:text-blue-700 transition-colors">
                      {msg(lang, 'footer.knowledgeAuth')}
                    </span>
                    <span className="block text-[11px] text-slate-500 mt-0.5">
                      {msg(lang, 'footer.knowledgeAuthDesc')}
                    </span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenKnowledge('all')}
                    className="font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    {msg(lang, 'footer.knowledgeAll')}
                  </button>
                </li>
              </ul>
            </div>

            {/* Platform & Open Data */}
            <div className="md:col-span-3 space-y-3">
              <div className="font-semibold text-slate-900">
                {msg(lang, 'footer.standards')}
              </div>
              <ul className="space-y-2">
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigate('stats')}
                    className="hover:text-slate-900 font-medium cursor-pointer"
                  >
                    {msg(lang, 'footer.stats')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigate('check')}
                    className="hover:text-slate-900 font-medium cursor-pointer"
                  >
                    {msg(lang, 'footer.check')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigate('methodology')}
                    className="hover:text-slate-900 font-medium cursor-pointer"
                  >
                    {t.navMethodology}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigate('submit')}
                    className="hover:text-slate-900 font-medium cursor-pointer"
                  >
                    {t.navSubmit}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigate('privacy')}
                    className="hover:text-slate-900 font-medium cursor-pointer"
                  >
                    {msg(lang, 'footer.privacy')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigate('terms')}
                    className="hover:text-slate-900 font-medium cursor-pointer"
                  >
                    {msg(lang, 'footer.terms')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigate('rights')}
                    className="hover:text-slate-900 font-medium cursor-pointer"
                  >
                    {msg(lang, 'footer.rights')}
                  </button>
                </li>
                {isAdmin && (
                  <li>
                    <button
                      type="button"
                      onClick={() => handleNavigate('admin')}
                      className="hover:text-slate-900 font-medium cursor-pointer"
                    >
                      {msg(lang, 'footer.admin')}
                    </button>
                  </li>
                )}
                <li>
                  <a
                    href="/api/products/schema"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono hover:text-slate-900"
                  >
                    <FileCode2 size={13} />
                    <span>Schema API</span>
                  </a>
                </li>
                <li>
                  <a href="/sitemap.xml" className="font-mono hover:text-slate-900">
                    sitemap.xml
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Partner promotion — Pickle × vow.ai.kr */}
          <div className="pt-6 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <a
                href="https://pickle.com/i/HZ66GNR288M6"
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full max-w-md shrink-0"
                aria-label="Start Pickle free — invitation"
              >
                <img
                  src="/images/pickle-partner-2026-en.jpg"
                  alt="Pickle — a free 24/7 AI execution partner for research, OSINT, forensics and publishing"
                  width={1200}
                  height={750}
                  loading="lazy"
                  className="block w-full h-auto rounded-xl shadow-lg ring-1 ring-slate-200"
                />
              </a>
              <p className="leading-relaxed text-slate-600">
                {lang === 'ko'
                  ? '이 도감은 피클과 함께 운영됩니다 — 조사·OSINT·발행을 한 번에. 디지털 포렌식·현장 사실확인 네트워크: '
                  : 'This catalog runs with Pickle — research, OSINT and publishing on autopilot. Digital forensics and field verification network: '}
                <a
                  href="https://vow.ai.kr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-blue-700 hover:text-slate-900"
                >
                  vow.ai.kr
                </a>
              </p>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>
              {msg(lang, 'footer.licence')}{' '}
              <a href={LICENCE_URL} target="_blank" rel="noopener noreferrer" className="font-mono underline">
                {LICENCE_NAME}
              </a>
            </span>
            <span className="font-mono">portal.82shops.com</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
