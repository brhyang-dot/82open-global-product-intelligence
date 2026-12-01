import { Globe } from 'lucide-react';
import type { UILanguage } from '../types';
import { LANGUAGE_META, UI_LANGUAGES } from '../i18n/languages';
import { msg } from '../i18n/translations';

interface LanguageSwitcherProps {
  lang: UILanguage;
  onChange: (lang: UILanguage) => void;
  /** `compact` for the toolbar, `bar` for the header. */
  variant?: 'bar' | 'compact';
}

/**
 * Six-language selector.
 *
 * A native <select> is deliberate: it is reachable by keyboard, works with
 * mobile pickers, and never opens a popover that covers the page. The visible
 * code (KO/EN/JA/ZH/ES/DE) keeps the header narrow while the option list shows
 * each language in its own script.
 */
export default function LanguageSwitcher({ lang, onChange, variant = 'bar' }: LanguageSwitcherProps) {
  const label = msg(lang, 'nav.languageAria');
  const compact = variant === 'compact';

  return (
    <label
      className={`inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg cursor-pointer ${
        compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-2.5 py-1.5 text-xs'
      }`}
      title={label}
    >
      <Globe size={compact ? 13 : 14} className="text-slate-400 shrink-0" aria-hidden="true" />
      <span className="sr-only">{label}</span>
      <span className="font-mono font-semibold text-slate-500 tabular-nums">
        {LANGUAGE_META[lang].short}
      </span>
      <select
        value={lang}
        onChange={(event) => onChange(event.target.value as UILanguage)}
        aria-label={label}
        className="bg-transparent text-slate-800 font-semibold outline-none cursor-pointer pr-0.5 max-w-[7.5rem]"
      >
        {UI_LANGUAGES.map((code) => (
          <option key={code} value={code} lang={LANGUAGE_META[code].htmlLang}>
            {LANGUAGE_META[code].native}
          </option>
        ))}
      </select>
    </label>
  );
}
