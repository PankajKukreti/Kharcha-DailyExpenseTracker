import { useCallback, useEffect, useRef, useState } from 'react';
import { AppLanguage, getSpeechLang } from './i18n';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export function isVoiceSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export type VoicePhase = 'idle' | 'starting' | 'listening';

export type VoiceUnavailableReason =
  | 'offline'
  | 'unsupported'
  | 'permission'
  | 'no-mic'
  | 'error';

interface UseVoiceRecognitionOptions {
  currencyCode: string;
  language?: AppLanguage;
  onFinalTranscript: (text: string) => void;
  onUnavailable: (reason: VoiceUnavailableReason, message: string) => void;
  onNoSpeech: () => void;
  initialSilenceMs?: number;
  afterSpeechSilenceMs?: number;
}

// Single shared mobile-safe speech hook used by BOTH Style A (Classic Tap) and Style B (Voice Orb).
// Intentionally avoids opening a second getUserMedia stream so Android Chrome & iOS Safari never
// fight over the hardware microphone (the #1 cause of empty transcripts with a lit green mic dot).
export function useVoiceRecognition({
  currencyCode,
  language = 'en',
  onFinalTranscript,
  onUnavailable,
  onNoSpeech,
  initialSilenceMs = 6000,
  afterSpeechSilenceMs = 3200,
}: UseVoiceRecognitionOptions) {
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [interimText, setInterimText] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef('');
  const holdModeRef = useRef(false);
  const handledEndRef = useRef(false);
  const stopRequestedRef = useRef(false);
  const silenceTimerRef = useRef<number | null>(null);
  const startSafetyRef = useRef<number | null>(null);

  const callbacksRef = useRef({
    currencyCode,
    language,
    onFinalTranscript,
    onUnavailable,
    onNoSpeech,
    initialSilenceMs,
    afterSpeechSilenceMs,
  });

  useEffect(() => {
    callbacksRef.current = {
      currencyCode,
      language,
      onFinalTranscript,
      onUnavailable,
      onNoSpeech,
      initialSilenceMs,
      afterSpeechSilenceMs,
    };
  }, [
    afterSpeechSilenceMs,
    currencyCode,
    language,
    initialSilenceMs,
    onFinalTranscript,
    onNoSpeech,
    onUnavailable,
  ]);

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (startSafetyRef.current !== null) {
      window.clearTimeout(startSafetyRef.current);
      startSafetyRef.current = null;
    }
  }, []);

  const detachAndReset = useCallback(() => {
    clearTimers();
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore already-stopped instance
      }
    }
    setPhase('idle');
  }, [clearTimers]);

  const finishOnce = useCallback(
    (forceEmptyAsNoSpeech = true) => {
      if (handledEndRef.current) return;
      handledEndRef.current = true;
      const text = transcriptRef.current.trim();
      transcriptRef.current = '';
      setInterimText('');
      detachAndReset();

      if (text) {
        callbacksRef.current.onFinalTranscript(text);
      } else if (forceEmptyAsNoSpeech) {
        callbacksRef.current.onNoSpeech();
      }
    },
    [detachAndReset]
  );

  const stop = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) {
      setPhase('idle');
      return;
    }
    stopRequestedRef.current = true;
    clearTimers();
    try {
      rec.stop();
    } catch {
      finishOnce(true);
      return;
    }
    // Give the browser up to 350ms to flush the last recognized word into onresult/onend
    startSafetyRef.current = window.setTimeout(() => {
      finishOnce(true);
    }, 350);
  }, [clearTimers, finishOnce]);

  const cancel = useCallback(() => {
    handledEndRef.current = true;
    transcriptRef.current = '';
    setInterimText('');
    clearTimers();
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        if (rec.abort) rec.abort();
        else rec.stop();
      } catch {
        // Ignore
      }
    }
    setPhase('idle');
  }, [clearTimers]);

  const start = useCallback(
    (fromHold = false): boolean => {
      if (recognitionRef.current) {
        stop();
        return false;
      }

      const Ctor = getSpeechRecognitionCtor();
      if (!navigator.onLine) {
        callbacksRef.current.onUnavailable(
          'offline',
          'Voice needs internet — opening quick entry instead.'
        );
        return false;
      }
      if (!Ctor) {
        callbacksRef.current.onUnavailable(
          'unsupported',
          'Voice is not supported in this browser — opening quick entry instead.'
        );
        return false;
      }

      try {
        const rec = new Ctor();
        // Match selected language (English / Hindi / Punjabi) for accurate speech capture
        const lang = getSpeechLang(
          callbacksRef.current.language,
          callbacksRef.current.currencyCode
        );

        rec.lang = lang;
        // Continuous listening prevents abrupt cutoffs on natural 1-2s pauses;
        // tapping the orb again stops immediately, and 3.2s silence auto-stops safely.
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        recognitionRef.current = rec;
        transcriptRef.current = '';
        handledEndRef.current = false;
        stopRequestedRef.current = false;
        holdModeRef.current = fromHold;

        setInterimText('');
        setPhase('starting');

        // Fail-open guard if browser hangs while requesting permission / connecting
        startSafetyRef.current = window.setTimeout(() => {
          if (recognitionRef.current === rec && !transcriptRef.current.trim()) {
            finishOnce(true);
          }
        }, 12000);

        rec.onstart = () => {
          if (recognitionRef.current !== rec) return;
          setPhase('listening');
          clearTimers();
          if (!holdModeRef.current) {
            silenceTimerRef.current = window.setTimeout(() => {
              stop();
            }, callbacksRef.current.initialSilenceMs);
          }
        };

        rec.onresult = (event) => {
          if (recognitionRef.current !== rec) return;
          const parts: string[] = [];
          for (let i = 0; i < event.results.length; i++) {
            const phrase = (event.results[i]?.[0]?.transcript ?? '').trim();
            if (!phrase) continue;
            const prev = parts.length > 0 ? parts[parts.length - 1] : '';
            const pLow = phrase.toLowerCase();
            const prevLow = prev.toLowerCase();
            // Guard against Android Chrome repeating or cumulatively re-emitting segments
            if (prevLow && pLow === prevLow) continue;
            if (prevLow && pLow.startsWith(prevLow)) {
              parts[parts.length - 1] = phrase;
              continue;
            }
            if (prevLow && prevLow.endsWith(pLow)) continue;
            parts.push(phrase);
          }
          const combined = parts.join(' ').replace(/\s+/g, ' ').trim();
          transcriptRef.current = combined;
          setInterimText(combined);

          if (!holdModeRef.current && !stopRequestedRef.current) {
            clearTimers();
            silenceTimerRef.current = window.setTimeout(() => {
              stop();
            }, callbacksRef.current.afterSpeechSilenceMs);
          }
        };

        rec.onerror = (event) => {
          if (recognitionRef.current !== rec || handledEndRef.current) return;
          handledEndRef.current = true;
          const err = event?.error ?? '';
          const savedText = transcriptRef.current.trim();
          transcriptRef.current = '';
          setInterimText('');
          detachAndReset();

          if (err === 'aborted') {
            return;
          }
          if (err === 'not-allowed' || err === 'service-not-allowed') {
            callbacksRef.current.onUnavailable(
              'permission',
              'Mic blocked — allow access or use quick entry below.'
            );
            return;
          }
          if (err === 'network') {
            callbacksRef.current.onUnavailable(
              'offline',
              'Voice connection dropped — opening quick entry instead.'
            );
            return;
          }
          if (err === 'no-speech') {
            if (savedText) {
              callbacksRef.current.onFinalTranscript(savedText);
            } else {
              callbacksRef.current.onNoSpeech();
            }
            return;
          }
          if (err === 'audio-capture') {
            callbacksRef.current.onUnavailable(
              'no-mic',
              'No microphone found or mic is muted.'
            );
            return;
          }
          callbacksRef.current.onUnavailable(
            'error',
            'Voice unavailable right now — check mic settings or type below.'
          );
        };

        rec.onend = () => {
          if (recognitionRef.current !== rec) return;
          finishOnce(true);
        };

        rec.start();
        return true;
      } catch {
        detachAndReset();
        callbacksRef.current.onUnavailable(
          'error',
          'Could not start mic — opening quick entry instead.'
        );
        return false;
      }
    },
    [clearTimers, detachAndReset, finishOnce, stop]
  );

  useEffect(() => {
    return () => {
      cancel();
    };
  }, [cancel]);

  return {
    phase,
    isActive: phase !== 'idle',
    isStarting: phase === 'starting',
    isListening: phase === 'listening',
    interimText,
    start,
    stop,
    cancel,
  };
}
