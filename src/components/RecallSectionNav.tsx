/**
 * The small section bar that ties the three recall pages together: the alert list,
 * the statistics hub and the product check.
 *
 * Real anchors, so the links are crawlable and work before hydration; the click
 * handler only upgrades the move to an in-app navigation.
 */
import type { AppView, UILanguage } from '../types';
import { langPrefix } from '../i18n/languages';

const LABELS: Record<UILanguage, { list: string; stats: string; check: string }> = {
  ko: { list: '리콜 목록', stats: '리콜 통계', check: '내 제품 확인' },
  en: { list: 'Recall list', stats: 'Statistics', check: 'Check my product' },
  ja: { list: 'リコール一覧', stats: '統計', check: '自分の製品を確認' },
  zh: { list: '召回列表', stats: '统计', check: '查询我的产品' },
  es: { list: 'Lista de retiradas', stats: 'Estadísticas', check: 'Comprobar mi producto' },
  de: { list: 'Rückrufliste', stats: 'Statistik', check: 'Mein Produkt prüfen' },
};

interface RecallSectionNavProps {
  lang: UILanguage;
  active: 'recall' | 'stats' | 'check';
  onNavigate: (view: AppView) => void;
}

export default function RecallSectionNav({ lang, active, onNavigate }: RecallSectionNavProps) {
  const labels = LABELS[lang];
  const items: Array<{ view: AppView; label: string; href: string }> = [
    { view: 'recall', label: labels.list, href: `${langPrefix(lang)}/recall` || '/recall' },
    { view: 'stats', label: labels.stats, href: `${langPrefix(lang)}/stats` },
    { view: 'check', label: labels.check, href: `${langPrefix(lang)}/check` },
  ];

  return (
    <nav
      aria-label={labels.list}
      className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2"
    >
      {items.map((item) => (
        <a
          key={item.view}
          href={item.href}
          onClick={(event) => {
            event.preventDefault();
            onNavigate(item.view);
          }}
          aria-current={active === item.view ? 'page' : undefined}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            active === item.view
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          {item.label}
        </a>
      ))}
    </nav>
  );
}
