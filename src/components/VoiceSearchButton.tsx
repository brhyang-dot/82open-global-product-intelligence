import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import type { UILanguage } from '../types';
import { LANGUAGE_META } from '../i18n/languages';
import { msg } from '../i18n/translations';
import {
  isVoiceSearchSupported,
  startVoiceSession,
  type VoiceErrorCode,
} from '../speech/browserSpeech';

interface VoiceSearchButtonProps {
  lang: UILanguage;
  /** Interim transcript: fills the search box while the visitor is speaking. */
  onInterim: (text: string) => void;
  /** Final transcript: the caller runs the search with it. */
  onFinal: (text: string) => void;
  onError: (code: VoiceErrorCode) => void;
  onListeningChange?: (listening: boolean) => void;
}

/**
 * Microphone button for the instant model search.
 *
 * Dictation happens in the browser (SpeechRecognition), so it works on the free
 * plan with no server cost and is available in the visitor's own language: the
 * recognition language follows the interface language, exactly as the rest of
 * the page does. Browsers without the API keep a visible, explained button
 * rather than a silently missing control.
 */
export default function VoiceSearchButton({
  lang,
  onInterim,
  onFinal,
  onError,
  onListeningChange,
}: VoiceSearchButtonProps) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const stopRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    setSupported(isVoiceSearchSupported());
    return () => {
      mountedRef.current = false;
      stopRef.current?.();
      stopRef.current = null;
    };
  }, []);

  // A language change ends the session: dictation cannot switch mid-stream.
  useEffect(() => {
    stopRef.current?.();
    stopRef.current = null;
    setListening(false);
    onListeningChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const finish = useCallback(() => {
    if (!mountedRef.current) return;
    setListening(false);
    onListeningChange?.(false);
  }, [onListeningChange]);

  const toggle = () => {
    if (listening) {
      stopRef.current?.();
      stopRef.current = null;
      finish();
      return;
    }

    const session = startVoiceSession({
      lang: LANGUAGE_META[lang].speechLang,
      onInterim,
      onFinal,
      onError,
      onEnd: finish,
    });

    if (session) {
      stopRef.current = session;
      setListening(true);
      onListeningChange?.(true);
    } else {
      setListening(false);
      onListeningChange?.(false);
    }
  };

  const label = listening ? msg(lang, 'speech.micStop') : msg(lang, 'speech.micStart');

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-pressed={listening}
      title={label}
      data-testid="voice-search-button"
      className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer shrink-0 ${
        listening
          ? 'bg-red-50 border-red-300 text-red-700'
          : supported
          ? 'bg-white border-slate-200 text-slate-600 hover:text-blue-700 hover:border-blue-200'
          : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600'
      }`}
    >
      {listening && (
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-lg bg-red-400/20 animate-ping"
        />
      )}
      {supported ? <Mic size={16} className="relative" /> : <MicOff size={16} className="relative" />}
    </button>
  );
}
