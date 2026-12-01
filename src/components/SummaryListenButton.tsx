import { useEffect, useRef, useState } from 'react';
import { Volume2, Square } from 'lucide-react';
import type { UILanguage } from '../types';
import { LANGUAGE_META } from '../i18n/languages';
import { msg } from '../i18n/translations';
import { isSpeechSynthesisSupported, speakText, stopSpeaking } from '../speech/browserSpeech';

interface SummaryListenButtonProps {
  lang: UILanguage;
  /** Name, summary and key specifications, already in the language on screen. */
  text: string;
  /** Called when the browser has no speech synthesis, so the page can explain. */
  onUnsupported?: () => void;
  className?: string;
}

/**
 * Read-aloud for a dossier summary.
 *
 * The text is what the page already shows (name, summary, first specifications)
 * in the language the reader chose, spoken by the browser's own voice engine.
 * Leaving the page or switching language stops it, so a phone never keeps
 * talking behind a screen the reader has moved on from.
 */
export default function SummaryListenButton({
  lang,
  text,
  onUnsupported,
  className = '',
}: SummaryListenButtonProps) {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    setSupported(isSpeechSynthesisSupported());
    return () => {
      mountedRef.current = false;
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    stopSpeaking();
    setSpeaking(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, lang]);

  const toggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (!supported) {
      onUnsupported?.();
      return;
    }
    const started = speakText(text, LANGUAGE_META[lang].speechLang, {
      onEnd: () => {
        if (mountedRef.current) setSpeaking(false);
      },
      onError: () => {
        if (mountedRef.current) {
          setSpeaking(false);
          onUnsupported?.();
        }
      },
    });
    if (!started) {
      onUnsupported?.();
      return;
    }
    setSpeaking(true);
  };

  const label = speaking
    ? `${msg(lang, 'tts.playing')} · ${msg(lang, 'tts.stop')}`
    : msg(lang, 'tts.listen');

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-pressed={speaking}
      title={label}
      data-testid="summary-listen-button"
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        speaking
          ? 'bg-blue-50 border-blue-200 text-blue-700'
          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
      } ${className}`}
    >
      {speaking ? <Square size={12} fill="currentColor" /> : <Volume2 size={13} />}
      <span>{speaking ? msg(lang, 'tts.stop') : msg(lang, 'tts.listen')}</span>
      {speaking && <span className="sr-only">{msg(lang, 'tts.playing')}</span>}
    </button>
  );
}
