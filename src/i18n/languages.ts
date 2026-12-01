/**
 * The site's language set, in one place for the browser, the router and the
 * Express server.
 *
 * Korean is the default and has no path prefix. Every other language is served
 * from `/{prefix}` so each translation has a stable, crawlable address:
 *
 *   /            /en            /ja        /zh        /es        /de
 *   /p/:id       /en/p/:id      /ja/p/:id  ...
 *
 * `ja`, `zh`, `es` and `de` dossier bodies are AI translation drafts that are
 * cached per product, so the same record is never translated twice.
 */
import type { AiTranslationLanguage, UILanguage } from '../types';

export interface LanguageMeta {
  /** BCP-47 tag for <html lang> and schema.org inLanguage. */
  htmlLang: string;
  /** hreflang value. A bare tag is used where the script is unambiguous. */
  hreflang: string;
  /** Path prefix, '' for the default language. */
  prefix: string;
  /** Two-letter code shown in the switcher. */
  short: string;
  /** Endonym shown in the switcher and menus. */
  native: string;
  /** English name used in prompts and reports. */
  english: string;
  /** Open Graph locale. */
  ogLocale: string;
  /** BCP-47 tag handed to the browser's SpeechRecognition / speechSynthesis. */
  speechLang: string;
  /** True when the dossier text comes from the AI translation cache. */
  ai: boolean;
}

export const DEFAULT_LANGUAGE: UILanguage = 'ko';

export const UI_LANGUAGES: UILanguage[] = ['ko', 'en', 'ja', 'zh', 'es', 'de'];

export const AI_TRANSLATION_LANGUAGES: AiTranslationLanguage[] = ['ja', 'zh', 'es', 'de'];

export const LANGUAGE_META: Record<UILanguage, LanguageMeta> = {
  ko: {
    htmlLang: 'ko',
    hreflang: 'ko',
    prefix: '',
    short: 'KO',
    native: '한국어',
    english: 'Korean',
    ogLocale: 'ko_KR',
    speechLang: 'ko-KR',
    ai: false,
  },
  en: {
    htmlLang: 'en',
    hreflang: 'en',
    prefix: '/en',
    short: 'EN',
    native: 'English',
    english: 'English',
    ogLocale: 'en_US',
    speechLang: 'en-US',
    ai: false,
  },
  ja: {
    htmlLang: 'ja',
    hreflang: 'ja',
    prefix: '/ja',
    short: 'JA',
    native: '日本語',
    english: 'Japanese',
    ogLocale: 'ja_JP',
    speechLang: 'ja-JP',
    ai: true,
  },
  zh: {
    htmlLang: 'zh-Hans',
    hreflang: 'zh-Hans',
    prefix: '/zh',
    short: 'ZH',
    native: '简体中文',
    english: 'Simplified Chinese',
    ogLocale: 'zh_CN',
    speechLang: 'zh-CN',
    ai: true,
  },
  es: {
    htmlLang: 'es',
    hreflang: 'es',
    prefix: '/es',
    short: 'ES',
    native: 'Español',
    english: 'Spanish',
    ogLocale: 'es_ES',
    speechLang: 'es-ES',
    ai: true,
  },
  de: {
    htmlLang: 'de',
    hreflang: 'de',
    prefix: '/de',
    short: 'DE',
    native: 'Deutsch',
    english: 'German',
    ogLocale: 'de_DE',
    speechLang: 'de-DE',
    ai: true,
  },
};

export function isUILanguage(value: unknown): value is UILanguage {
  return typeof value === 'string' && (UI_LANGUAGES as string[]).includes(value);
}

export function isAiTranslationLanguage(value: unknown): value is AiTranslationLanguage {
  return typeof value === 'string' && (AI_TRANSLATION_LANGUAGES as string[]).includes(value);
}

/** `ko` → '/', `ja` → '/ja'. */
export function langPrefix(lang: UILanguage): string {
  return LANGUAGE_META[lang].prefix;
}

/** Path prefix for a piece of page copy, e.g. `/es`, or '' for Korean. */
export function langPath(lang: UILanguage, path = ''): string {
  return `${langPrefix(lang)}${path}` || '/';
}
