/**
 * Thin, dependency-free wrappers over the two speech APIs every current browser
 * ships: SpeechRecognition (dictation) and speechSynthesis (read-aloud).
 *
 * Both run entirely on the visitor's device, so voice search and the spoken
 * summary cost the service nothing and send no audio to this server. The types
 * below describe only the surface this app uses, which keeps the build free of
 * `any` and makes an unsupported browser a value, not an exception.
 */

interface SpeechAlternative {
  transcript: string;
  confidence?: number;
}

interface SpeechResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: SpeechAlternative;
}

interface SpeechResultList {
  readonly length: number;
  readonly [index: number]: SpeechResult;
}

export interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: SpeechResultList;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/** Error codes this app tells apart when it explains a failed dictation. */
export type VoiceErrorCode =
  | 'unsupported'
  | 'denied'
  | 'no-speech'
  | 'network'
  | 'language'
  | 'busy'
  | 'failed';

function recognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return scope.SpeechRecognition || scope.webkitSpeechRecognition || null;
}

/** True when the browser can dictate (Chrome, Edge, Safari; not all mobile webviews). */
export function isVoiceSearchSupported(): boolean {
  return Boolean(recognitionCtor());
}

/** True when the browser can read text out loud. */
export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

function mapError(raw: string): VoiceErrorCode {
  switch (raw) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'denied';
    case 'no-speech':
      return 'no-speech';
    case 'network':
      return 'network';
    case 'language-not-supported':
      return 'language';
    case 'aborted':
      return 'busy';
    case 'audio-capture':
      return 'denied';
    default:
      return 'failed';
  }
}

export interface VoiceSessionOptions {
  /** BCP-47 tag of the interface language, e.g. ko-KR. */
  lang: string;
  /** Interim text, so the search box fills as the visitor speaks. */
  onInterim: (text: string) => void;
  /** Final text: the caller runs the search with it. */
  onFinal: (text: string) => void;
  onError: (code: VoiceErrorCode) => void;
  onEnd: () => void;
}

/**
 * Start one dictation session. Returns a stop function, or null when the
 * browser has no SpeechRecognition at all.
 */
export function startVoiceSession(options: VoiceSessionOptions): (() => void) | null {
  const Ctor = recognitionCtor();
  if (!Ctor) {
    options.onError('unsupported');
    return null;
  }

  let lastHeard = '';
  let finalised = false;

  let recognition: SpeechRecognitionLike;
  try {
    recognition = new Ctor();
  } catch {
    options.onError('failed');
    return null;
  }

  recognition.lang = options.lang;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let finalText = '';
    let interimText = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const transcript = result?.[0]?.transcript ?? '';
      if (result?.isFinal) finalText += transcript;
      else interimText += transcript;
    }

    const heard = (finalText || interimText).trim();
    if (heard) {
      lastHeard = heard;
      options.onInterim(heard);
    }

    if (finalText.trim() && !finalised) {
      finalised = true;
      options.onFinal(finalText.trim());
    }
  };

  recognition.onerror = (event) => {
    options.onError(mapError(event.error));
  };

  recognition.onend = () => {
    // Some engines end without a final result (a short word, a manual stop).
    // The last thing heard is still what the visitor meant to search for.
    if (!finalised && lastHeard) {
      finalised = true;
      options.onFinal(lastHeard);
    }
    options.onEnd();
  };

  try {
    recognition.start();
  } catch {
    // start() throws when a previous session is still open in some browsers.
    options.onError('busy');
    options.onEnd();
    return null;
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      /* already stopped */
    }
  };
}

/** Cancel any read-aloud in progress (leaving a page, switching language). */
export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* nothing queued */
  }
}

/** Long sentences are split so no engine silently truncates the summary. */
function speechChunks(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const sentences = cleaned.match(/[^.!?。！？\n]+[.!?。！？]*\s*/g) || [cleaned];
  const chunks: string[] = [];
  let buffer = '';
  for (const sentence of sentences) {
    if ((buffer + sentence).length > 180 && buffer.trim()) {
      chunks.push(buffer.trim());
      buffer = sentence;
    } else {
      buffer += sentence;
    }
  }
  if (buffer.trim()) chunks.push(buffer.trim());
  return chunks;
}

function preferredVoice(langTag: string): SpeechSynthesisVoice | null {
  const synth = window.speechSynthesis;
  const voices = synth.getVoices?.() || [];
  if (voices.length === 0) return null;
  const lower = langTag.toLowerCase();
  const primary = lower.split('-')[0];
  return (
    voices.find((voice) => voice.lang?.toLowerCase() === lower) ||
    voices.find((voice) => voice.lang?.toLowerCase().startsWith(`${primary}-`)) ||
    voices.find((voice) => voice.lang?.toLowerCase() === primary) ||
    null
  );
}

/**
 * Read `text` aloud in `lang`. Returns false when the browser cannot synthesise
 * speech, so the caller can explain that instead of doing nothing.
 */
export function speakText(
  text: string,
  langTag: string,
  handlers: { onEnd: () => void; onError: () => void }
): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const chunks = speechChunks(text);
  if (chunks.length === 0) return false;

  const synth = window.speechSynthesis;
  synth.cancel();

  let finished = 0;
  let failed = false;

  chunks.forEach((chunk, index) => {
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = langTag;
    utterance.rate = 0.98;
    utterance.pitch = 1;
    const voice = preferredVoice(langTag);
    if (voice) utterance.voice = voice;

    utterance.onend = () => {
      finished += 1;
      if (!failed && finished === chunks.length) handlers.onEnd();
    };
    utterance.onerror = (event) => {
      // stopSpeaking() (the visitor's Stop, a page change, a language switch)
      // ends the utterance with "canceled"/"interrupted": that is the feature
      // working, not a browser without speech, so it must not raise a notice.
      const reason = (event as SpeechSynthesisErrorEvent).error;
      if (reason === 'canceled' || reason === 'interrupted') return;
      if (failed) return;
      failed = true;
      handlers.onError();
    };

    if (index === 0) {
      // Voices load asynchronously in Chrome; a fresh utterance after the list
      // arrives is the only reliable way to use them on the first tap.
      if (synth.getVoices?.().length === 0) {
        window.setTimeout(() => synth.speak(utterance), 160);
        return;
      }
    }
    synth.speak(utterance);
  });

  return true;
}
