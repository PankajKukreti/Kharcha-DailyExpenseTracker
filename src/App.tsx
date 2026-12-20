import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Repeat,
  Search,
  Settings,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { CategoryId, getCategoryMeta } from './data/categories';
import { CURRENCIES, formatMoney, getCurrencySpec } from './lib/currencies';
import { triggerHaptic } from './lib/haptics';
import {
  checkUnusuallyHighAmount,
  formatReadableDate,
  ParsedTransaction,
  parseLiveTokens,
  parseVoiceInput,
  toLocalDateISO,
} from './lib/parser';
import { playListenStartChime, playSaveSuccessChime, playUndoChime } from './lib/sound';
import {
  AppSettings,
  AppState,
  computeDashboardStats,
  createDefaultSettings,
  createSampleTransactions,
  createTransaction,
  exportBackupJSON,
  exportTransactionsCSV,
  isWithinLast7Days,
  loadAppState,
  parseBackupJSON,
  saveAppState,
  Transaction,
} from './lib/store';
import { CategoryBar } from './components/CategoryBar';
import { ClassicView } from './components/ClassicView';
import { HeroDashboard } from './components/HeroDashboard';
import { InterestOnboarding } from './components/InterestOnboarding';
import { ManualEntryDrawer } from './components/ManualEntryDrawer';
import { OpeningSplash } from './components/OpeningSplash';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { RotateNotice } from './components/RotateNotice';
import { SettingsModal } from './components/SettingsModal';
import { VoiceConfirmSheet } from './components/VoiceConfirmSheet';
import { VoiceDock, VoiceOrbState } from './components/VoiceDock';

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
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognition(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const FILTER_TABS: readonly string[] = [
  'All',
  'Today',
  'This Week',
  'Food',
  'Transport',
  'Groceries',
  'Bills',
  'Shopping',
  'Subscriptions',
  'Health',
  'Entertainment',
  'Income',
] as const;

const SILENCE_AFTER_SPEECH_MS = 1700;
const SILENCE_INITIAL_MS = 4000;

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [showSplash, setShowSplash] = useState(() => !loadAppState().settings.autoListenOnOpen);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [manualDraft, setManualDraft] = useState<(Partial<Transaction> & { id?: string }) | null>(
    null
  );
  const [pendingVoice, setPendingVoice] = useState<ParsedTransaction | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Voice runtime state
  const [orbState, setOrbState] = useState<VoiceOrbState>('idle');
  const [interimText, setInterimText] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [statusHint, setStatusHint] = useState<string | null>(null);
  const [lastDeleted, setLastDeleted] = useState<Transaction | null>(null);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
    saveAppState(state);
  }, [state]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef('');
  const silenceTimerRef = useRef<number | null>(null);
  const finishHandledRef = useRef(false);
  const hintTimerRef = useRef<number | null>(null);
  const successTimerRef = useRef<number | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const batchReopenRef = useRef<number | null>(null);
  const holdModeRef = useRef(false);
  const autoListenAttemptedRef = useRef(false);

  const currencySpec = getCurrencySpec(state.settings.currency);

  const showHint = useCallback((msg: string, ms = 3200) => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
    }
    setStatusHint(msg);
    if (ms > 0) {
      hintTimerRef.current = window.setTimeout(() => {
        hintTimerRef.current = null;
        setStatusHint(null);
      }, ms);
    }
  }, []);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {
        // Ignore close failure
      });
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          sum += data[i];
        }
        const avg = sum / data.length;
        setAudioLevel(Math.min(1, avg / 75));
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Fall back quietly to gentle animation if microphone meter stream is blocked
      setAudioLevel(0.28);
    }
  }, []);

  const flashSuccess = useCallback((msg: string, isIncome = false) => {
    setOrbState('success');
    playSaveSuccessChime(isIncome);
    triggerHaptic([12, 26, 12]);
    showHint(msg, 3000);
    if (successTimerRef.current !== null) {
      window.clearTimeout(successTimerRef.current);
    }
    successTimerRef.current = window.setTimeout(() => {
      setOrbState('idle');
    }, 950);
  }, [showHint]);

  const stopRecognitionSafe = useCallback(() => {
    clearSilenceTimer();
    stopAudioMeter();
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // Already stopped
      }
    }
  }, [clearSilenceTimer, stopAudioMeter]);

  // Ref holder so batch re-open always invokes the latest startListening
  const startListeningRef = useRef<((fromHold?: boolean) => void) | null>(null);

  const scheduleBatchReopen = useCallback(() => {
    if (!stateRef.current.settings.batchMode) return;
    if (batchReopenRef.current !== null) {
      window.clearTimeout(batchReopenRef.current);
    }
    batchReopenRef.current = window.setTimeout(() => {
      batchReopenRef.current = null;
      if (stateRef.current.settings.batchMode && !pendingVoice && !manualDraft) {
        startListeningRef.current?.(false);
      }
    }, 1150);
  }, [manualDraft, pendingVoice]);

  const processTranscript = useCallback(
    (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) {
        setOrbState('idle');
        showHint("Didn't catch that — tap the orb or type manually.", 2800);
        return;
      }

      setOrbState('processing');
      setInterimText('');

      window.setTimeout(() => {
        const result = parseVoiceInput(cleaned, stateRef.current.settings.currency);

        if (result.kind === 'command_done') {
          setOrbState('idle');
          setState((prev) => ({
            ...prev,
            settings: { ...prev.settings, batchMode: false },
          }));
          showHint('Batch mode finished.', 2400);
          return;
        }

        if (result.kind === 'command_delete_last') {
          const sorted = [...stateRef.current.transactions].sort(
            (a, b) => b.createdAt - a.createdAt
          );
          if (sorted.length === 0) {
            setOrbState('idle');
            showHint('No recent entry to delete.', 2600);
            return;
          }
          const target = sorted[0];
          setLastDeleted(target);
          setState((prev) => ({
            ...prev,
            transactions: prev.transactions.filter((t) => t.id !== target.id),
          }));
          playUndoChime();
          triggerHaptic(12);
          setOrbState('idle');
          showHint(
            `Deleted ${target.note} (${formatMoney(target.amount, stateRef.current.settings.currency, { compact: true })}).`,
            3800
          );
          return;
        }

        if (result.kind === 'command_update_amount') {
          const sorted = [...stateRef.current.transactions].sort(
            (a, b) => b.createdAt - a.createdAt
          );
          if (sorted.length === 0) {
            setOrbState('idle');
            showHint('No recent entry to update.', 2600);
            return;
          }
          const target = sorted[0];
          setState((prev) => ({
            ...prev,
            transactions: prev.transactions.map((t) =>
              t.id === target.id ? { ...t, amount: result.amount } : t
            ),
          }));
          flashSuccess(
            `Updated ${target.note} to ${formatMoney(result.amount, stateRef.current.settings.currency, { compact: true })}`,
            target.type === 'income'
          );
          return;
        }

        if (result.kind === 'transaction') {
          setOrbState('idle');
          setPendingVoice(result.data);
          return;
        }

        setOrbState('idle');
        showHint(`Try saying “Spent 180 on Uber” or “Received 5000 salary”.`, 3800);
      }, 280);
    },
    [flashSuccess, showHint]
  );

  const finalizeListening = useCallback(() => {
    if (finishHandledRef.current) return;
    finishHandledRef.current = true;
    const spoken = transcriptRef.current.trim();
    stopRecognitionSafe();
    processTranscript(spoken);
  }, [processTranscript, stopRecognitionSafe]);

  const startListening = useCallback(
    (fromHold = false) => {
      if (recognitionRef.current) {
        finalizeListening();
        return;
      }

      if (batchReopenRef.current !== null) {
        window.clearTimeout(batchReopenRef.current);
        batchReopenRef.current = null;
      }
      setPendingVoice(null);
      setManualDraft(null);
      setLastDeleted(null);

      const SpeechRec = getSpeechRecognition();
      if (!navigator.onLine || !SpeechRec) {
        showHint('Voice needs internet and a supported browser — tap keyboard to type.', 4000);
        return;
      }

      try {
        const rec = new SpeechRec();
        rec.lang = navigator.language || 'en-US';
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        recognitionRef.current = rec;
        transcriptRef.current = '';
        finishHandledRef.current = false;
        holdModeRef.current = fromHold;

        setInterimText('');
        setOrbState('listening');
        playListenStartChime();
        triggerHaptic(8);
        void startAudioMeter();

        if (!fromHold) {
          silenceTimerRef.current = window.setTimeout(() => {
            finalizeListening();
          }, SILENCE_INITIAL_MS);
        }

        rec.onresult = (event) => {
          const chunks: string[] = [];
          for (let i = 0; i < event.results.length; i++) {
            const part = (event.results[i][0]?.transcript ?? '').trim();
            if (part) chunks.push(part);
          }
          const combined = chunks.join(' ').replace(/\s+/g, ' ').trim();
          transcriptRef.current = combined;
          setInterimText(combined);

          if (!holdModeRef.current) {
            clearSilenceTimer();
            silenceTimerRef.current = window.setTimeout(() => {
              finalizeListening();
            }, SILENCE_AFTER_SPEECH_MS);
          }
        };

        rec.onerror = (event) => {
          stopRecognitionSafe();
          finishHandledRef.current = true;
          setOrbState('idle');
          setInterimText('');
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            showHint('Allow microphone access in browser settings, or type manually.', 4200);
          } else if (event.error === 'no-speech') {
            showHint("Didn't hear anything — tap the orb to try again.", 2800);
          } else if (event.error !== 'aborted') {
            showHint('Voice unavailable right now — tap keyboard to type.', 3400);
          }
        };

        rec.onend = () => {
          if (!finishHandledRef.current) {
            finalizeListening();
          }
        };

        rec.start();
      } catch {
        stopRecognitionSafe();
        setOrbState('idle');
        showHint('Could not start voice — tap keyboard to type.', 3400);
      }
    },
    [clearSilenceTimer, finalizeListening, showHint, startAudioMeter, stopRecognitionSafe]
  );

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  // Optional Auto-Listen on Open
  useEffect(() => {
    if (
      state.settings.autoListenOnOpen &&
      !autoListenAttemptedRef.current &&
      !showSplash
    ) {
      autoListenAttemptedRef.current = true;
      const t = window.setTimeout(() => startListening(false), 300);
      return () => window.clearTimeout(t);
    }
  }, [showSplash, startListening, state.settings.autoListenOnOpen]);

  // Keyboard Escape closes open overlays cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pendingVoice) setPendingVoice(null);
      else if (manualDraft) setManualDraft(null);
      else if (showSettings) setShowSettings(false);
      else if (showOnboarding) setShowOnboarding(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [manualDraft, pendingVoice, showOnboarding, showSettings]);

  // Clean up voice resources on unmount
  useEffect(() => {
    return () => {
      stopRecognitionSafe();
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (successTimerRef.current !== null) window.clearTimeout(successTimerRef.current);
      if (batchReopenRef.current !== null) window.clearTimeout(batchReopenRef.current);
    };
  }, [stopRecognitionSafe]);

  const handleConfirmVoiceEntry = useCallback(
    (entry: ParsedTransaction) => {
      setPendingVoice(null);
      const tx = createTransaction({
        amount: entry.amount,
        type: entry.type,
        category: entry.category,
        paymentMode: entry.paymentMode,
        note: entry.note,
        date: entry.date,
      });
      setState((prev) => ({
        ...prev,
        isDemo: false,
        transactions: [tx, ...prev.transactions],
      }));
      flashSuccess(
        `Saved ${tx.note} · ${formatMoney(tx.amount, stateRef.current.settings.currency, { compact: true })}`,
        tx.type === 'income'
      );
      if (stateRef.current.settings.batchMode) {
        scheduleBatchReopen();
      }
    },
    [flashSuccess, scheduleBatchReopen]
  );

  const handleSaveManual = useCallback(
    (payload: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => {
      setManualDraft(null);
      if (existingId) {
        setState((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === existingId ? { ...t, ...payload } : t
          ),
        }));
        flashSuccess('Entry updated', payload.type === 'income');
        return;
      }
      const tx = createTransaction(payload);
      setState((prev) => ({
        ...prev,
        isDemo: false,
        transactions: [tx, ...prev.transactions],
      }));
      flashSuccess(
        `Saved ${tx.note} · ${formatMoney(tx.amount, stateRef.current.settings.currency, { compact: true })}`,
        tx.type === 'income'
      );
    },
    [flashSuccess]
  );

  const handleDeleteEntry = useCallback(
    (id: string) => {
      const target = stateRef.current.transactions.find((t) => t.id === id) ?? null;
      setManualDraft(null);
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      if (target) setLastDeleted(target);
      playUndoChime();
      triggerHaptic(10);
      showHint('Entry deleted.', 3800);
    },
    [showHint]
  );

  const handleUndoDelete = useCallback(() => {
    if (!lastDeleted) return;
    const restored = lastDeleted;
    setLastDeleted(null);
    setState((prev) => ({
      ...prev,
      transactions: [restored, ...prev.transactions],
    }));
    showHint('Entry restored.', 2200);
  }, [lastDeleted, showHint]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const stats = useMemo(
    () => computeDashboardStats(state.transactions, state.settings.monthlyBudget),
    [state.transactions, state.settings.monthlyBudget]
  );

  const livePills = useMemo(
    () => parseLiveTokens(interimText, currencySpec.symbol, state.settings.currency),
    [currencySpec.symbol, interimText, state.settings.currency]
  );

  const detectedVoiceType: 'expense' | 'income' = useMemo(() => {
    if (!interimText.trim()) return 'expense';
    return livePills.some((p) => p.kind === 'type' && p.label === 'Income') ||
      livePills.some((p) => p.kind === 'category' && p.label === 'Income')
      ? 'income'
      : 'expense';
  }, [interimText, livePills]);

  const filteredTransactions = useMemo(() => {
    const todayISO = toLocalDateISO();
    const q = searchQuery.trim().toLowerCase();

    return [...state.transactions]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
      .filter((tx) => {
        if (activeFilter === 'Today' && tx.date !== todayISO) return false;
        if (activeFilter === 'This Week' && !isWithinLast7Days(tx.date)) return false;
        if (
          activeFilter !== 'All' &&
          activeFilter !== 'Today' &&
          activeFilter !== 'This Week'
        ) {
          const filterMatch =
            activeFilter === 'Fun'
              ? tx.category === 'Entertainment'
              : activeFilter === 'Plans'
                ? tx.category === 'Subscriptions'
                : tx.category === activeFilter;
          if (!filterMatch) return false;
        }
        if (q) {
          const hay = `${tx.note} ${tx.category} ${tx.paymentMode ?? ''} ${tx.amount}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [activeFilter, searchQuery, state.transactions]);

  const pendingTypoWarning = useMemo(() => {
    if (!pendingVoice || pendingVoice.type !== 'expense') return null;
    const check = checkUnusuallyHighAmount(
      pendingVoice.note,
      pendingVoice.category,
      pendingVoice.amount,
      state.transactions
    );
    return check.unusual ? check.typical : null;
  }, [pendingVoice, state.transactions]);

  if (state.settings.uiStyle === 'classic') {
    return (
      <>
        <PwaUpdateBanner />
        <ClassicView
          transactions={state.transactions}
          currencyCode={state.settings.currency}
          isDemo={Boolean(state.isDemo)}
          onAddTransaction={(partial) => {
            const tx = createTransaction(partial);
            setState((prev) => ({
              ...prev,
              isDemo: false,
              transactions: [tx, ...prev.transactions],
            }));
            return tx;
          }}
          onUpdateTransaction={(id, patch) => {
            setState((prev) => ({
              ...prev,
              transactions: prev.transactions.map((t) =>
                t.id === id ? { ...t, ...patch } : t
              ),
            }));
          }}
          onDeleteTransactions={(ids) => {
            const set = new Set(ids);
            setState((prev) => ({
              ...prev,
              transactions: prev.transactions.filter((t) => !set.has(t.id)),
            }));
          }}
          onExportBackup={() => exportBackupJSON(state)}
          onImportBackup={(raw) => {
            const restored = parseBackupJSON(raw);
            if (restored) setState(restored);
          }}
          onLoadSample={() => {
            setState((prev) => ({
              ...prev,
              isDemo: true,
              transactions: createSampleTransactions(prev.settings.currency),
            }));
          }}
          onClearAll={() => {
            setState((prev) => ({
              ...prev,
              transactions: [],
              isDemo: false,
            }));
          }}
          onSwitchToVoiceStyle={() => handleUpdateSettings({ uiStyle: 'voice' })}
        />
        <RotateNotice />
        {showSplash && <OpeningSplash onDone={() => setShowSplash(false)} />}
      </>
    );
  }

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#080A0E] text-[#F1F5F9]">
      {/* Calm full-width ambient edge wash (shifts subtly coral/amber ↔ emerald when listening) */}
      <div
        aria-hidden="true"
        className="animate-edge-wash pointer-events-none fixed inset-0 z-0 transition-all duration-700"
        style={{
          background:
            orbState === 'listening' && detectedVoiceType === 'income'
              ? 'linear-gradient(to top, rgba(16,185,129,0.22) 0%, rgba(15,23,42,0.28) 32%, #080A0E 70%)'
              : orbState === 'listening'
                ? 'linear-gradient(to top, rgba(249,115,22,0.2) 0%, rgba(15,23,42,0.28) 32%, #080A0E 70%)'
                : 'linear-gradient(to top, rgba(249,115,22,0.12) 0%, rgba(79,70,229,0.11) 24%, #080A0E 58%)',
        }}
      />

      <PwaUpdateBanner />

      {/* Main Responsive Shell: Thumb-friendly mobile + balanced 2-column desktop */}
      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col px-4 pb-[168px] pt-[max(14px,env(safe-area-inset-top))] sm:px-6 lg:pb-[156px]">
        {/* Top Bar: ISO Currency Dropdown (left) | CSV Export + Batch Toggle + Settings (right) */}
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="relative">
              <select
                aria-label="Select currency"
                value={state.settings.currency}
                onChange={(e) => {
                  const nextCode = e.target.value;
                  handleUpdateSettings({ currency: nextCode });
                  showHint(`Currency set to ${nextCode}`, 2000);
                }}
                className="min-h-[42px] appearance-none rounded-full border border-white/[0.1] bg-[#121620]/90 pl-3.5 pr-8 text-[13.5px] font-semibold text-white transition-colors hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code} className="bg-[#0F131C] text-white">
                    {c.symbol} {c.code}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                aria-hidden="true"
              />
            </div>

            {state.isDemo && (
              <span className="hidden text-[12px] text-[#94A3B8] sm:inline">Sample data</span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({ batchMode: !state.settings.batchMode })
              }
              aria-pressed={state.settings.batchMode}
              title="Continuous Batch Mode"
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                state.settings.batchMode
                  ? 'border-[#FBBF24]/60 bg-[#F97316]/20 text-[#FDBA74]'
                  : 'border-white/[0.1] bg-[#121620]/90 text-[#CBD5E1] hover:border-white/25 hover:text-white'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Batch</span>
            </button>

            <button
              type="button"
              onClick={() => {
                exportTransactionsCSV(state.transactions, state.settings.currency);
                showHint('CSV downloaded.', 2200);
              }}
              aria-label="Export transactions to CSV"
              title="Export CSV"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#121620]/90 px-3 text-[12.5px] font-medium text-[#CBD5E1] whitespace-nowrap transition-colors hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              aria-label="Open settings"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-[#121620]/90 text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
            >
              <Settings className="h-[17px] w-[17px]" />
            </button>
          </div>
        </header>

        {/* Responsive Content Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-start lg:gap-8">
          {/* Left Column (or Top on Mobile): Hero Dashboard + Category Breakdown + Optional Personalize Strip */}
          <div className="space-y-4 lg:sticky lg:top-6">
            <HeroDashboard
              currency={state.settings.currency}
              remainingBalance={stats.remainingBalance}
              dailySafeAllowance={stats.dailySafeAllowance}
              daysLeft={stats.daysLeft}
              spentToday={stats.spentToday}
              spentThisMonth={stats.spentThisMonth}
              monthlyBudget={state.settings.monthlyBudget}
              incomeThisMonth={stats.incomeThisMonth}
              onSaveBudget={(nextBudget) => {
                handleUpdateSettings({ monthlyBudget: nextBudget });
                showHint('Monthly budget updated.', 2200);
              }}
            />

            <CategoryBar
              breakdown={stats.breakdown}
              currency={state.settings.currency}
              activeCategory={activeFilter}
              onSelectCategory={setActiveFilter}
            />

            {!state.settings.hasCompletedOnboarding && (
              <button
                type="button"
                onClick={() => setShowOnboarding(true)}
                className="flex min-h-[46px] w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#121620]/75 px-4 text-left text-[13.5px] text-[#CBD5E1] transition-colors hover:border-[#F97316]/40 hover:text-white"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#FDBA74]" aria-hidden="true" />
                  <span>Personalize your categories</span>
                </span>
                <span className="text-[12px] font-medium text-[#FDBA74]">Set up</span>
              </button>
            )}

            {lastDeleted && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.1] bg-[#151A26] px-4 py-2.5 text-[13px] text-[#E2E8F0]">
                <span className="truncate">Removed {lastDeleted.note}</span>
                <button
                  type="button"
                  onClick={handleUndoDelete}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/[0.1] px-3 py-1 text-[12.5px] font-semibold text-[#FDBA74] hover:bg-white/[0.16]"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>Undo</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Column (or Middle Feed on Mobile): Search + Filter Bar + Scrollable Transaction Feed */}
          <div className="space-y-3.5">
            {/* Search input — STRICTLY NO microphone icon inside */}
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes, categories, or amounts…"
                aria-label="Search transactions"
                className="min-h-[44px] w-full rounded-2xl border border-white/[0.08] bg-[#11141C]/90 pl-10 pr-4 text-[14px] text-white placeholder:text-[#64748B] focus:border-[#F97316]/60 focus:outline-none"
              />
            </div>

            {/* Interactive Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter transactions"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
            >
              {FILTER_TABS.map((tab) => {
                const active = activeFilter === tab;
                const display =
                  tab === 'Entertainment'
                    ? 'Fun'
                    : tab === 'Subscriptions'
                      ? 'Plans'
                      : tab;
                return (
                  <button
                    key={tab}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveFilter(tab)}
                    className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                      active
                        ? 'bg-white text-[#0F172A]'
                        : 'bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.11] hover:text-white'
                    }`}
                  >
                    {display}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Transaction Feed */}
            <section aria-label="Recent transactions" className="divide-y divide-white/[0.06] rounded-[24px] border border-white/[0.08] bg-[#10141C]/85 px-2 backdrop-blur-sm">
              {filteredTransactions.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-[15px] font-medium text-[#CBD5E1]">No matching entries</p>
                  <p className="mt-1 text-[13px] text-[#64748B]">
                    Tap the orb below and say something like “Spent 180 on Uber”.
                  </p>
                </div>
              ) : (
                filteredTransactions.map((tx) => {
                  const meta = getCategoryMeta(tx.category as CategoryId);
                  const isIncome = tx.type === 'income';
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => setManualDraft(tx)}
                      className="flex min-h-[66px] w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
                    >
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[20px]"
                        style={{ backgroundColor: meta.bgTint }}
                        aria-hidden="true"
                      >
                        {meta.emoji}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14.5px] font-semibold text-[#F1F5F9]">
                          {tx.note}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#94A3B8]">
                          <span className="truncate">{meta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">{formatReadableDate(tx.date)}</span>
                          {tx.paymentMode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="whitespace-nowrap">{tx.paymentMode}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p
                          className={`text-[15px] font-semibold tabular-nums ${
                            isIncome ? 'text-[#34D399]' : 'text-[#F8FAFC]'
                          }`}
                        >
                          {formatMoney(tx.amount, state.settings.currency, {
                            compact: true,
                            signed: isIncome,
                          })}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </section>
          </div>
        </div>
      </div>

      {/* Unified Bottom Voice Dock */}
      <VoiceDock
        orbState={orbState}
        detectedType={detectedVoiceType}
        audioLevel={audioLevel}
        interimText={interimText}
        livePills={livePills}
        batchMode={state.settings.batchMode}
        statusHint={statusHint}
        onTapStartStop={() => startListening(false)}
        onHoldStart={() => startListening(true)}
        onHoldEnd={() => {
          if (holdModeRef.current) {
            finalizeListening();
          }
        }}
        onOpenManual={() => setManualDraft({})}
        onToggleBatch={() => {
          const next = !state.settings.batchMode;
          handleUpdateSettings({ batchMode: next });
          showHint(
            next
              ? 'Batch mode ON — say “Done” when finished.'
              : 'Batch mode OFF.',
            2600
          );
        }}
      />

      {/* Voice Confirmation Card (3s auto-save countdown + shared 5x+ typo guard) */}
      {pendingVoice && (
        <VoiceConfirmSheet
          parsed={pendingVoice}
          currency={state.settings.currency}
          typicalAmount={pendingTypoWarning}
          onConfirm={handleConfirmVoiceEntry}
          onEditFull={(entry) => {
            setPendingVoice(null);
            setManualDraft(entry);
          }}
          onCancel={() => {
            setPendingVoice(null);
            showHint('Cancelled.', 1800);
          }}
        />
      )}

      {/* Secondary Manual Entry / Edit Drawer (5 fields + +/- calculator keypad) */}
      {manualDraft !== null && (
        <ManualEntryDrawer
          currency={state.settings.currency}
          initialEntry={manualDraft}
          onSave={handleSaveManual}
          onDelete={handleDeleteEntry}
          onClose={() => setManualDraft(null)}
        />
      )}

      {/* Optional Pinterest-style First-Time Personalization */}
      {showOnboarding && (
        <InterestOnboarding
          initialSelected={state.settings.selectedInterests}
          onComplete={(selectedIds, quickItems) => {
            handleUpdateSettings({
              hasCompletedOnboarding: true,
              selectedInterests: selectedIds,
              customQuickItems: quickItems,
            });
            setShowOnboarding(false);
            showHint('Preferences saved!', 2400);
          }}
          onSkip={() => {
            handleUpdateSettings({ hasCompletedOnboarding: true });
            setShowOnboarding(false);
          }}
        />
      )}

      {/* Settings Sheet */}
      {showSettings && (
        <SettingsModal
          settings={state.settings}
          isDemo={Boolean(state.isDemo)}
          entryCount={state.transactions.length}
          onUpdateSettings={handleUpdateSettings}
          onReopenPersonalize={() => {
            setShowSettings(false);
            setShowOnboarding(true);
          }}
          onExportBackup={() => {
            exportBackupJSON(state);
            showHint('Backup downloaded.', 2400);
          }}
          onImportBackup={(raw) => {
            const restored = parseBackupJSON(raw);
            if (!restored) {
              showHint("Couldn't read that backup file.", 3200);
              return;
            }
            setState(restored);
            setShowSettings(false);
            showHint(`Restored ${restored.transactions.length} entries.`, 2800);
          }}
          onLoadSample={() => {
            setState((prev) => ({
              ...prev,
              isDemo: true,
              transactions: createSampleTransactions(prev.settings.currency),
            }));
            setShowSettings(false);
            showHint('Sample entries loaded.', 2400);
          }}
          onResetAll={() => {
            const fresh = createDefaultSettings(state.settings.currency);
            setState({
              transactions: [],
              settings: fresh,
              isDemo: false,
            });
            setShowSettings(false);
            showHint('All data cleared.', 2600);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Calm portrait-only message for sideways phones */}
      <RotateNotice />

      {/* Single clean opening splash */}
      {showSplash && <OpeningSplash onDone={() => setShowSplash(false)} />}
    </div>
  );
}
