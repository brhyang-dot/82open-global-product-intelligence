import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppView, UILanguage } from '../types';
import { UI_COPY, msg } from '../i18n/translations';
import { PRODUCT_VISUALS } from '../data/productAssets';
import { viewPath } from '../router';
import LanguageSwitcher from './LanguageSwitcher';
import { SITE_BRAND } from '../data/siteConfig';

export type { AppView };

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onLogoClick: () => void;
  compareCount: number;
  lang: UILanguage;
  onLanguageChange: (lang: UILanguage) => void;
}

export default function TopBar({
  activeView,
  onNavigate,
  onLogoClick,
  compareCount,
  lang,
  onLanguageChange,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const t = UI_COPY[lang];

  const navItems: { id: AppView; label: string }[] = [
    { id: 'catalog', label: t.navCatalog },
    { id: 'recall', label: t.navRecall },
    { id: 'directBuy', label: t.navDirectBuy },
    { id: 'submit', label: t.navSubmit },
    {
      id: 'compare',
      label: compareCount > 0 ? `${t.navCompare} (${compareCount})` : t.navCompare,
    },
    { id: 'methodology', label: t.navMethodology },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: emblem + single-element wordmark */}
        <a
          href={viewPath('catalog', lang)}
          onClick={(e) => {
            e.preventDefault();
            setMobileMenuOpen(false);
            onLogoClick();
          }}
          className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-slate-900 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer font-display"
        >
          <img
            src={PRODUCT_VISUALS.brandLogo}
            alt=""
            width={30}
            height={30}
            className="w-[30px] h-[30px] rounded-md object-contain shrink-0"
          />
          <span>{SITE_BRAND}</span>
        </a>

        {/* Zone 2: 4 concise single-line text navigation links (real paths, crawlable) */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <a
                key={item.id}
                href={viewPath(item.id, lang)}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  isActive
                    ? 'border-blue-700 text-slate-900 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: language selector + 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <LanguageSwitcher lang={lang} onChange={onLanguageChange} />

          <a
            href={viewPath('submit', lang)}
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              onNavigate('submit');
            }}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.ctaSubmit}
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={msg(lang, 'nav.menu')}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={viewPath(item.id, lang)}
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                onNavigate(item.id);
              }}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeView === item.id
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </a>
          ))}
          <div className="flex items-center justify-between gap-2 px-3 pt-2">
            <span className="text-[11px] text-slate-500">{msg(lang, 'nav.freeNotice')}</span>
            <LanguageSwitcher lang={lang} onChange={onLanguageChange} variant="compact" />
          </div>
        </div>
      )}
    </header>
  );
}
