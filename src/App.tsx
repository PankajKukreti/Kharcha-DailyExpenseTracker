import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUp,
  Clock,
  Coffee,
  Home,
  Mic,
  MoreHorizontal,
  ShoppingBag,
  Square,
  X,
  Zap,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_COLORS,
  CategoryId,
  formatAmount,
  formatSavedPopup,
  parseExpenseInput,
} from './data/catalog';
import { triggerHaptic } from './lib/haptics';
import {
  createDemoState,
  createEmptyState,
  deleteExpenseEntry,
  exportBackupJSON,
  getTodaySavedCount,
  loadTrackerState,
  parseBackupJSON,
  recordExpenses,
  SaveExpensePayload,
  saveTrackerState,
  TrackerState,
  updateCurrencyPreference,
  updateExpenseEntry,
} from './lib/storage';
import { ExpenseSheet } from './components/ExpenseSheet';
import { HistoryView } from './components/HistoryView';
import { InfoSheet } from './components/InfoSheet';
import { PopupMessage, PopupTone, TopPopup } from './components/TopPopup';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { TypewriterHeadline } from './components/TypewriterHeadline';
import { VoiceCategorySheet } from './components/VoiceCategorySheet';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous?: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const CATEGORY_ICONS: Record<CategoryId, typeof Home> = {
  Household: Home,
  Shopping: ShoppingBag,
  Utility: Zap,
  Extra: Coffee,
};

interface UnknownItemEntry {
  itemLabel: string;
  amount: number;
}

const VOICE_REVIEW_DELAY_MS = 2000;
const VOICE_WORD_STEP_MS = 200;

export default function App() {
  const initialLoad = useMemo(() => loadTrackerState(), []);
  const [tracker, setTracker] = useState<TrackerState>(initialLoad.state);
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [unknownQueue, setUnknownQueue] = useState<UnknownItemEntry[]>([]);
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceReviewId, setVoiceReviewId] = useState<number | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [popup, setPopup] = useState<PopupMessage | null>(
    initialLoad.storageUnavailable
      ? {
          id: Date.now(),
          text: 'Browser storage is full or blocked. Changes may not persist.',
          tone: 'info',
        }
      : null
  );

  const popupTimerRef = useRef<number | null>(null);
  const voiceDelayRef = useRef<number | null>(null);
  const voiceRevealTimerRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef('');
  const voiceFinishedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const showPopup = useCallback((text: string, tone: PopupTone = 'info', durationMs = 3800) => {
    if (popupTimerRef.current !== null) {
      window.clearTimeout(popupTimerRef.current);
      popupTimerRef.current = null;
    }

    setPopup({ id: Date.now(), text, tone });

    if (durationMs > 0) {
      popupTimerRef.current = window.setTimeout(() => {
        popupTimerRef.current = null;
        setPopup(null);
      }, durationMs);
    }
  }, []);

  const dismissPopup = useCallback(() => {
    if (popupTimerRef.current !== null) {
      window.clearTimeout(popupTimerRef.current);
      popupTimerRef.current = null;
    }
    setPopup(null);
  }, []);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const clearVoiceRevealTimer = useCallback(() => {
    if (voiceRevealTimerRef.current !== null) {
      window.clearInterval(voiceRevealTimerRef.current);
      voiceRevealTimerRef.current = null;
    }
  }, []);

  const cancelVoiceReview = useCallback(() => {
    clearSilenceTimer();
    clearVoiceRevealTimer();
    if (voiceDelayRef.current !== null) {
      window.clearTimeout(voiceDelayRef.current);
      voiceDelayRef.current = null;
    }
    setVoiceReviewId(null);
  }, [clearSilenceTimer, clearVoiceRevealTimer]);

  // Rule #14: Full keyboard Escape support to close open overlays cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') {
        return;
      }
      if (unknownQueue.length > 0) {
        setUnknownQueue([]);
      } else if (activeCategory) {
        setActiveCategory(null);
      } else if (showInfo) {
        setShowInfo(false);
      } else if (showHistory) {
        setShowHistory(false);
      } else if (voiceReviewId !== null) {
        cancelVoiceReview();
        setInputText('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCategory, showInfo, showHistory, unknownQueue.length, voiceReviewId, cancelVoiceReview]);

  useEffect(() => {
    return () => {
      if (popupTimerRef.current !== null) {
        window.clearTimeout(popupTimerRef.current);
      }
      if (voiceDelayRef.current !== null) {
        window.clearTimeout(voiceDelayRef.current);
      }
      if (voiceRevealTimerRef.current !== null) {
        window.clearInterval(voiceRevealTimerRef.current);
      }
      if (silenceTimerRef.current !== null) {
        window.clearTimeout(silenceTimerRef.current);
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const saveEntries = useCallback(
    (entries: SaveExpensePayload[]) => {
      if (entries.length === 0) {
        return;
      }
      triggerHaptic([12, 28, 12]);
      let storageOk = true;
      setTracker((prev) => {
        const result = recordExpenses(prev, entries);
        storageOk = result.saved;
        return result.state;
      });
      if (!storageOk) {
        showPopup('Could not save to browser storage. Check free space.', 'info', 4200);
        return;
      }
      showPopup(formatSavedPopup(entries, tracker.currency), 'saved', 3800);
    },
    [showPopup, tracker.currency]
  );

  const handleSaveFromSheet = useCallback(
    (category: CategoryId, item: string, amount: number) => {
      saveEntries([{ category, item, amount }]);
    },
    [saveEntries]
  );

  const processSmartText = useCallback(
    (rawText: string) => {
      const parsed = parseExpenseInput(rawText, tracker.customItems);
      if (parsed.length === 0) {
        showPopup('Try an item and amount, like "milk 28" or "milk 28 ride 40".', 'info', 3800);
        return;
      }

      const matched: SaveExpensePayload[] = [];
      const unknowns: UnknownItemEntry[] = [];

      for (const entry of parsed) {
        if (entry.type === 'matched') {
          matched.push({
            category: entry.category,
            item: entry.item,
            amount: entry.amount,
          });
        } else {
          unknowns.push({ itemLabel: entry.itemLabel, amount: entry.amount });
        }
      }

      if (matched.length > 0) {
        saveEntries(matched);
      }

      if (unknowns.length > 0) {
        if (matched.length === 0) {
          dismissPopup();
        }
        setActiveCategory(null);
        setUnknownQueue(unknowns);
      }
    },
    [tracker.customItems, saveEntries, showPopup, dismissPopup]
  );

  // Reveal heard words naturally word-by-word, then pause ~2s before saving
  const scheduleVoiceAutoSubmit = useCallback(
    (finalTranscript: string) => {
      cancelVoiceReview();
      const cleaned = finalTranscript.trim();
      if (!cleaned) {
        return;
      }
      dismissPopup();

      const words = cleaned.split(/\s+/).filter(Boolean);
      const startCountdown = () => {
        const id = Date.now();
        setVoiceReviewId(id);
        voiceDelayRef.current = window.setTimeout(() => {
          voiceDelayRef.current = null;
          setVoiceReviewId(null);
          setInputText('');
          processSmartText(cleaned);
        }, VOICE_REVIEW_DELAY_MS);
      };

      if (words.length <= 1) {
        setInputText(cleaned);
        startCountdown();
        return;
      }

      let index = 1;
      setInputText(words.slice(0, index).join(' '));
      voiceRevealTimerRef.current = window.setInterval(() => {
        index += 1;
        if (index >= words.length) {
          clearVoiceRevealTimer();
          setInputText(cleaned);
          startCountdown();
          return;
        }
        setInputText(words.slice(0, index).join(' '));
      }, VOICE_WORD_STEP_MS);
    },
    [cancelVoiceReview, clearVoiceRevealTimer, dismissPopup, processSmartText]
  );

  const handleUnknownCategorySelect = useCallback(
    (category: CategoryId) => {
      if (unknownQueue.length === 0) {
        return;
      }
      const [current, ...rest] = unknownQueue;
      setUnknownQueue(rest);
      saveEntries([
        {
          category,
          item: current.itemLabel,
          amount: current.amount,
          learnAsCustom: true,
        },
      ]);
    },
    [unknownQueue, saveEntries]
  );

  const handleTypedSubmit = useCallback(
    (e?: FormEvent) => {
      if (e) {
        e.preventDefault();
      }
      cancelVoiceReview();
      const trimmed = inputText.trim();
      if (!trimmed) {
        return;
      }
      if (inputRef.current) {
        inputRef.current.blur();
      }
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setInputText('');
      processSmartText(trimmed);
    },
    [cancelVoiceReview, inputText, processSmartText]
  );

  const finishListeningNow = useCallback(() => {
    clearSilenceTimer();
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // Ignore already stopped error
      }
    }
    if (!voiceFinishedRef.current) {
      voiceFinishedRef.current = true;
      setIsListening(false);
      recognitionRef.current = null;
      if (transcriptRef.current) {
        scheduleVoiceAutoSubmit(transcriptRef.current);
      } else {
        showPopup('No speech heard. Try again or type below.', 'info', 3000);
      }
    }
  }, [clearSilenceTimer, scheduleVoiceAutoSubmit, showPopup]);

  const handleVoicePress = useCallback(() => {
    if (isListening) {
      finishListeningNow();
      return;
    }

    cancelVoiceReview();

    const SpeechRec = getSpeechRecognition();
    if (!navigator.onLine || !SpeechRec) {
      showPopup('Voice needs internet. Tap a category or type.', 'info', 3600);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = navigator.language || 'en-US';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;
      transcriptRef.current = '';
      voiceFinishedRef.current = false;

      setInputText('');
      setIsListening(true);
      triggerHaptic(8);
      showPopup('Listening… tap Stop when finished.', 'listening', 0);

      silenceTimerRef.current = window.setTimeout(() => {
        finishListeningNow();
      }, 7000);

      recognition.onresult = (event) => {
        const parts: string[] = [];
        let lastFinal = '';

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = (result[0]?.transcript ?? '').trim();
          if (!text) {
            continue;
          }
          if (result.isFinal) {
            if (text.toLowerCase() === lastFinal.toLowerCase()) {
              continue;
            }
            lastFinal = text;
          }
          parts.push(text);
        }

        const combined = parts.join(' ').replace(/\s+/g, ' ').trim();
        transcriptRef.current = combined;
        setInputText(combined);

        clearSilenceTimer();
        silenceTimerRef.current = window.setTimeout(() => {
          finishListeningNow();
        }, 2400);
      };

      recognition.onerror = (event) => {
        clearSilenceTimer();
        if (event.error === 'network') {
          showPopup('Voice needs internet. Tap a category or type.', 'info', 3600);
        } else if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          showPopup('Allow microphone in browser settings, or type below.', 'info', 4200);
        } else if (event.error === 'no-speech') {
          showPopup('No speech heard. Try again or type below.', 'info', 3200);
        } else if (event.error !== 'aborted') {
          showPopup('Voice needs internet. Tap a category or type.', 'info', 3600);
        }
      };

      recognition.onend = () => {
        clearSilenceTimer();
        setIsListening(false);
        recognitionRef.current = null;
        if (!voiceFinishedRef.current && transcriptRef.current) {
          voiceFinishedRef.current = true;
          scheduleVoiceAutoSubmit(transcriptRef.current);
        }
      };

      recognition.start();
    } catch {
      clearSilenceTimer();
      setIsListening(false);
      recognitionRef.current = null;
      showPopup('Voice needs internet. Tap a category or type.', 'info', 3600);
    }
  }, [cancelVoiceReview, clearSilenceTimer, finishListeningNow, isListening, scheduleVoiceAutoSubmit, showPopup]);

  const handleUpdateEntry = useCallback(
    (id: string, updates: { category: CategoryId; item: string; amount: number }) => {
      let saved = true;
      setTracker((prev) => {
        const result = updateExpenseEntry(prev, id, updates);
        saved = result.saved;
        return result.state;
      });
      if (!saved) {
        showPopup('Could not update storage.', 'info', 3200);
        return;
      }
      showPopup(`${updates.item} ${formatAmount(updates.amount, tracker.currency)} updated.`, 'saved', 2800);
    },
    [showPopup, tracker.currency]
  );

  const handleDeleteEntry = useCallback(
    (id: string) => {
      setTracker((prev) => deleteExpenseEntry(prev, id).state);
      showPopup('Expense deleted.', 'info', 2600);
    },
    [showPopup]
  );

  const handleChangeCurrency = useCallback(
    (currency: string) => {
      setTracker((prev) => updateCurrencyPreference(prev, currency).state);
      showPopup(
        currency ? `Showing ${currency} amounts.` : 'Showing plain numbers.',
        'saved',
        2600
      );
    },
    [showPopup]
  );

  const handleShare = useCallback(async () => {
    const shareUrl = window.location.href;
    const shareData = {
      title: 'Kharcha: Daily Expense Tracker',
      text: 'Log daily expenses in 2–3 taps or by voice.',
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      showPopup('App link copied. Ready to share.', 'saved', 3000);
    } catch {
      // User cancelled share dialog
    }
  }, [showPopup]);

  const handleBackup = useCallback(() => {
    exportBackupJSON(tracker);
    showPopup('Backup file downloaded.', 'saved', 3000);
  }, [tracker, showPopup]);

  const handleRestoreFile = useCallback(
    (rawText: string) => {
      const restored = parseBackupJSON(rawText);
      if (!restored) {
        showPopup('That backup file could not be read.', 'info', 3400);
        return;
      }
      setTracker(restored);
      setShowInfo(false);
      showPopup(`Restored ${restored.expenses.length} expenses.`, 'saved', 3400);
    },
    [showPopup]
  );

  const handleLoadDemo = useCallback(() => {
    const demo = createDemoState(tracker.currency);
    saveTrackerState(demo);
    setTracker(demo);
    setShowInfo(false);
    showPopup('Demo data loaded for testing.', 'saved', 3000);
  }, [showPopup, tracker.currency]);

  const handleClearAll = useCallback(() => {
    const empty = createEmptyState(tracker.currency);
    saveTrackerState(empty);
    setTracker(empty);
    setShowInfo(false);
    showPopup('Cleared. Showing blank first-open screen.', 'info', 3200);
  }, [showPopup, tracker.currency]);

  const isFirstOpen = tracker.expenses.length === 0;
  const hasTypedText = inputText.trim().length > 0;
  const currentUnknown = unknownQueue[0] ?? null;

  // Rule #19: lightweight earned daily encouragement (hidden until earned)
  const todayCount = useMemo(() => getTodaySavedCount(tracker.expenses), [tracker.expenses]);
  const encouragement =
    todayCount >= 5
      ? 'Great habit — keep it simple.'
      : todayCount >= 2
        ? 'Nice momentum today.'
        : null;

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#000000] sm:bg-[#050608] sm:p-4">
      <main className="relative flex h-[100dvh] w-full max-w-[440px] flex-col overflow-hidden bg-[#000000] text-[#E8EAED] sm:h-[min(860px,94dvh)] sm:rounded-[32px] sm:border sm:border-white/[0.08] sm:shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        <TopPopup message={popup} onDismiss={dismissPopup} />
        <PwaUpdateBanner />

        {/* Quiet minimal top bar */}
        <header className="relative z-10 flex items-center justify-between px-4 pb-2 pt-[max(16px,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt=""
              className="h-7 w-7 shrink-0 rounded-[8px] border border-white/[0.12]"
              aria-hidden="true"
            />
            <h1 className="truncate text-[17px] font-medium tracking-[-0.01em] text-[#E3E5E8] whitespace-nowrap">
              Kharcha
            </h1>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[13.5px] font-medium text-[#C5CBD3] transition-colors duration-500 ease-in-out hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span className="whitespace-nowrap">History</span>
            </button>
            <button
              type="button"
              onClick={() => setShowInfo(true)}
              aria-label="App info, settings, feedback, and FAQ"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#C5CBD3] transition-colors duration-500 ease-in-out hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Calm center headline with fixed 2-line typewriter & subtle ambient glow */}
        <div className="relative flex flex-1 flex-col items-center justify-center gap-3 px-7 text-center">
          <div
            aria-hidden="true"
            className="animate-ambient-breathe pointer-events-none absolute h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(59,130,246,0.45)_0%,rgba(59,130,246,0.08)_50%,transparent_75%)] blur-2xl"
          />

          <div className="relative z-10 flex flex-col items-center gap-2.5">
            <TypewriterHeadline />
            {isFirstOpen ? (
              <p className="text-[14px] text-[#A3AAB3]">
                Tap a category to add an expense
              </p>
            ) : !isOnline ? (
              <p className="text-[13px] text-[#A3AAB3]">
                Offline mode · Tap or type works normally
              </p>
            ) : encouragement ? (
              <p className="animate-gentle-in text-[13px] font-medium text-[#93C5FD]/90">
                {encouragement}
              </p>
            ) : null}
          </div>
        </div>

        {/* Lower thumb zone: 4 fixed category boxes + prominent voice/type bar */}
        <section
          aria-label="Add expense"
          className="relative z-10 px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-2"
        >
          <div className="grid grid-cols-2 gap-3">
            {CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category];
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    cancelVoiceReview();
                    setUnknownQueue([]);
                    setActiveCategory(category);
                  }}
                  className="flex min-h-[82px] flex-col items-center justify-center gap-2 rounded-[22px] bg-[#17181C] px-4 py-3.5 text-[#F1F3F4] transition-colors duration-500 ease-in-out hover:bg-[#21242B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
                >
                  <Icon
                    className="h-[22px] w-[22px] stroke-[1.9]"
                    style={{ color: CATEGORY_COLORS[category] }}
                    aria-hidden="true"
                  />
                  <span className="text-[15px] font-medium whitespace-nowrap">
                    {category}
                  </span>
                </button>
              );
            })}
          </div>

          {voiceReviewId !== null && (
            <div className="animate-gentle-in mt-2.5 flex items-center justify-between px-2 text-[12.5px] text-[#A3AAB3]">
              <span>Checking what you said · Tap bar to edit</span>
              <button
                type="button"
                onClick={() => {
                  cancelVoiceReview();
                  setInputText('');
                }}
                className="flex min-h-[32px] items-center gap-1 font-medium text-[#E8EAED] transition-colors duration-500 ease-in-out hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            </div>
          )}

          <form
            onSubmit={handleTypedSubmit}
            className={`relative mt-2.5 flex min-h-[58px] items-center gap-2 overflow-hidden rounded-full border bg-[#16181D] pl-5 pr-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-colors duration-500 ease-in-out focus-within:border-[#60A5FA]/70 ${
              voiceReviewId !== null || isListening
                ? 'border-[#60A5FA]/80'
                : 'border-white/[0.12]'
            }`}
          >
            <input
              ref={inputRef}
              type="text"
              maxLength={240}
              value={inputText}
              onFocus={() => {
                if (voiceReviewId !== null) {
                  cancelVoiceReview();
                }
              }}
              onChange={(e) => {
                if (voiceReviewId !== null) {
                  cancelVoiceReview();
                }
                setInputText(e.target.value);
              }}
              placeholder={isListening ? 'Listening…' : 'Type or say "milk 20"'}
              enterKeyHint="send"
              aria-label="Type or say an expense"
              className="min-w-0 flex-1 bg-transparent text-[15.5px] text-[#F1F3F4] placeholder:text-[#8E959E] focus:outline-none"
            />
            {hasTypedText && !isListening ? (
              <button
                type="submit"
                aria-label="Add expense"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white transition-colors duration-500 ease-in-out hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD]"
              >
                <ArrowUp className="h-5 w-5 stroke-[2.2]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleVoicePress}
                aria-label={isListening ? 'Stop listening' : 'Speak an expense'}
                aria-pressed={isListening}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors duration-500 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD] ${
                  isListening
                    ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                    : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                }`}
              >
                {isListening ? (
                  <Square className="h-4 w-4 fill-white" />
                ) : (
                  <Mic className="h-5 w-5 stroke-[2]" />
                )}
              </button>
            )}

            {voiceReviewId !== null && (
              <span
                key={voiceReviewId}
                aria-hidden="true"
                className="animate-countdown-voice absolute inset-x-0 bottom-0 h-[3px] bg-[#60A5FA]"
              />
            )}
          </form>
        </section>

        {activeCategory && (
          <ExpenseSheet
            category={activeCategory}
            currency={tracker.currency}
            expenses={tracker.expenses}
            lastPrices={tracker.lastPrices}
            itemCounts={tracker.itemCounts}
            timeCounts={tracker.timeCounts}
            customItems={tracker.customItems}
            onSave={handleSaveFromSheet}
            onClose={() => setActiveCategory(null)}
          />
        )}

        {currentUnknown && (
          <VoiceCategorySheet
            itemLabel={currentUnknown.itemLabel}
            amount={currentUnknown.amount}
            currency={tracker.currency}
            onSelectCategory={handleUnknownCategorySelect}
            onClose={() => setUnknownQueue([])}
          />
        )}

        {showHistory && (
          <HistoryView
            expenses={tracker.expenses}
            currency={tracker.currency}
            isDemo={Boolean(tracker.isDemo)}
            onClose={() => setShowHistory(false)}
            onUpdateEntry={handleUpdateEntry}
            onDeleteEntry={handleDeleteEntry}
            onNotify={(msg) => showPopup(msg, 'info', 3000)}
          />
        )}

        {showInfo && (
          <InfoSheet
            isDemo={Boolean(tracker.isDemo)}
            entryCount={tracker.expenses.length}
            currency={tracker.currency}
            onChangeCurrency={handleChangeCurrency}
            onShare={() => void handleShare()}
            onBackup={handleBackup}
            onRestoreFile={handleRestoreFile}
            onLoadDemo={handleLoadDemo}
            onClearAll={handleClearAll}
            onClose={() => setShowInfo(false)}
          />
        )}
      </main>
    </div>
  );
}
