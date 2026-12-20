import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  LayoutGrid,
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
import {
  playListenStartChime,
  playSaveSuccessChime,
  playUndoChime,
  setSoundEnabled,
} from './lib/sound';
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
import { useVoiceRecognition } from './lib/useVoiceRecognition';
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

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [showSplash, setShowSplash] = useState(
    () => !(loadAppState().settings.autoListenOnOpen && loadAppState().settings.uiStyle === 'voice')
  );
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [manualDraft, setManualDraft] = useState<(Partial<Transaction> & { id?: string }) | null>(
    null
  );
  const [pendingVoice, setPendingVoice] = useState<ParsedTransaction | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Transient UI states (voice phase comes directly from useVoiceRecognition)
  const [overrideOrbState, setOverrideOrbState] = useState<'idle' | 'processing' | 'success'>('idle');
  const [statusHint, setStatusHint] = useState<string | null>(null);
  const [lastDeleted, setLastDeleted] = useState<Transaction | null>(null);

  const stateRef = useRef(state);
  const pendingVoiceRef = useRef(pendingVoice);
  const manualDraftRef = useRef(manualDraft);
  const hintTimerRef = useRef<number | null>(null);
  const successTimerRef = useRef<number | null>(null);
  const processTimerRef = useRef<number | null>(null);
  const batchReopenRef = useRef<number | null>(null);
  const emptyBatchCountRef = useRef(0);
  const holdModeRef = useRef(false);
  const autoListenAttemptedRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
    setSoundEnabled(state.settings.soundEnabled);
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    pendingVoiceRef.current = pendingVoice;
  }, [pendingVoice]);

  useEffect(() => {
    manualDraftRef.current = manualDraft;
  }, [manualDraft]);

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

  const clearBatchReopen = useCallback(() => {
    if (batchReopenRef.current !== null) {
      window.clearTimeout(batchReopenRef.current);
      batchReopenRef.current = null;
    }
  }, []);

  const flashSuccess = useCallback(
    (msg: string, isIncome = false) => {
      setOverrideOrbState('success');
      playSaveSuccessChime(isIncome);
      triggerHaptic([12, 26, 12]);
      showHint(msg, 3000);
      if (successTimerRef.current !== null) {
        window.clearTimeout(successTimerRef.current);
      }
      successTimerRef.current = window.setTimeout(() => {
        setOverrideOrbState('idle');
      }, 950);
    },
    [showHint]
  );

  // Ref holder so callbacks can cleanly invoke latest startVoice without circular deps
  const startVoiceRef = useRef<((fromHold?: boolean) => boolean) | null>(null);

  const scheduleBatchReopen = useCallback(
    (delayMs = 1150) => {
      clearBatchReopen();
      if (!stateRef.current.settings.batchMode || stateRef.current.settings.uiStyle !== 'voice') {
        return;
      }
      batchReopenRef.current = window.setTimeout(() => {
        batchReopenRef.current = null;
        if (
          stateRef.current.settings.batchMode &&
          stateRef.current.settings.uiStyle === 'voice' &&
          !pendingVoiceRef.current &&
          !manualDraftRef.current
        ) {
          startVoiceRef.current?.(false);
        }
      }, delayMs);
    },
    [clearBatchReopen]
  );

  const stopBatchMode = useCallback(
    (cancelVoice: () => void, message = 'Batch mode finished.') => {
      clearBatchReopen();
      emptyBatchCountRef.current = 0;
      cancelVoice();
      setOverrideOrbState('idle');
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, batchMode: false },
      }));
      showHint(message, 2600);
    },
    [clearBatchReopen, showHint]
  );

  const processTranscript = useCallback(
    (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;

      emptyBatchCountRef.current = 0;
      setOverrideOrbState('processing');

      if (processTimerRef.current !== null) {
        window.clearTimeout(processTimerRef.current);
      }

      processTimerRef.current = window.setTimeout(() => {
        processTimerRef.current = null;
        const result = parseVoiceInput(cleaned, stateRef.current.settings.currency);

        if (result.kind === 'command_done') {
          clearBatchReopen();
          emptyBatchCountRef.current = 0;
          setOverrideOrbState('idle');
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
            setOverrideOrbState('idle');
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
          setOverrideOrbState('idle');
          showHint(
            `Deleted ${target.note} (${formatMoney(target.amount, stateRef.current.settings.currency, { compact: true })}).`,
            3800
          );
          if (stateRef.current.settings.batchMode) scheduleBatchReopen(1200);
          return;
        }

        if (result.kind === 'command_update_amount') {
          const sorted = [...stateRef.current.transactions].sort(
            (a, b) => b.createdAt - a.createdAt
          );
          if (sorted.length === 0) {
            setOverrideOrbState('idle');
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
          if (stateRef.current.settings.batchMode) scheduleBatchReopen(1250);
          return;
        }

        if (result.kind === 'transaction') {
          setOverrideOrbState('idle');
          setPendingVoice(result.data);
          return;
        }

        setOverrideOrbState('idle');
        showHint(`Try saying “Tea 20”, “Butter at 20”, or “Salary 5000”.`, 3800);
        if (stateRef.current.settings.batchMode) scheduleBatchReopen(1600);
      }, 220);
    },
    [clearBatchReopen, flashSuccess, scheduleBatchReopen, showHint]
  );

  const voice = useVoiceRecognition({
    currencyCode: state.settings.currency,
    onFinalTranscript: processTranscript,
    onNoSpeech: () => {
      setOverrideOrbState('idle');
      if (stateRef.current.settings.batchMode) {
        emptyBatchCountRef.current += 1;
        if (emptyBatchCountRef.current >= 2) {
          emptyBatchCountRef.current = 0;
          clearBatchReopen();
          setState((prev) => ({
            ...prev,
            settings: { ...prev.settings, batchMode: false },
          }));
          showHint('Batch paused — no speech heard. Tap orb anytime.', 3600);
          return;
        }
        showHint("Didn't hear that — listening again (say “Done” to stop)…", 2200);
        scheduleBatchReopen(900);
        return;
      }
      showHint("Didn't hear anything — tap the orb or type manually.", 3000);
    },
    onUnavailable: (_reason, message) => {
      clearBatchReopen();
      emptyBatchCountRef.current = 0;
      setOverrideOrbState('idle');
      if (stateRef.current.settings.batchMode) {
        setState((prev) => ({
          ...prev,
          settings: { ...prev.settings, batchMode: false },
        }));
      }
      showHint(message, 3800);
      // Suggestion #1: Open quick-tap manual entry automatically when voice is unavailable on phones
      window.setTimeout(() => {
        if (!manualDraftRef.current && stateRef.current.settings.uiStyle === 'voice') {
          setManualDraft({});
        }
      }, 320);
    },
  });

  const startVoice = useCallback(
    (fromHold = false): boolean => {
      clearBatchReopen();
      setPendingVoice(null);
      setManualDraft(null);
      setLastDeleted(null);
      holdModeRef.current = fromHold;
      const started = voice.start(fromHold);
      if (started) {
        playListenStartChime();
        triggerHaptic(8);
      }
      return started;
    },
    [clearBatchReopen, voice]
  );

  useEffect(() => {
    startVoiceRef.current = startVoice;
  }, [startVoice]);

  const orbState: VoiceOrbState = voice.isStarting
    ? 'starting'
    : voice.isListening
      ? 'listening'
      : overrideOrbState;

  // Optional Auto-Listen on Open (Style B only)
  useEffect(() => {
    if (
      state.settings.uiStyle === 'voice' &&
      state.settings.autoListenOnOpen &&
      !autoListenAttemptedRef.current &&
      !showSplash
    ) {
      autoListenAttemptedRef.current = true;
      const t = window.setTimeout(() => {
        startVoiceRef.current?.(false);
      }, 320);
      return () => window.clearTimeout(t);
    }
  }, [showSplash, state.settings.autoListenOnOpen, state.settings.uiStyle]);

  // Escape closes open overlays cleanly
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

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      clearBatchReopen();
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (successTimerRef.current !== null) window.clearTimeout(successTimerRef.current);
      if (processTimerRef.current !== null) window.clearTimeout(processTimerRef.current);
    };
  }, [clearBatchReopen]);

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
        scheduleBatchReopen(1100);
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

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      if (patch.uiStyle && patch.uiStyle !== stateRef.current.settings.uiStyle) {
        clearBatchReopen();
        voice.cancel();
        setOverrideOrbState('idle');
      }
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [clearBatchReopen, voice]
  );

  const handleToggleBatch = useCallback(() => {
    if (stateRef.current.settings.batchMode) {
      stopBatchMode(voice.cancel, 'Batch mode OFF.');
      return;
    }
    emptyBatchCountRef.current = 0;
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, batchMode: true },
    }));
    // Immediately begin listening so the user is never left wondering if Batch is active!
    const started = startVoice(false);
    if (!started) {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, batchMode: false },
      }));
    }
  }, [startVoice, stopBatchMode, voice.cancel]);

  const stats = useMemo(
    () => computeDashboardStats(state.transactions, state.settings.monthlyBudget),
    [state.transactions, state.settings.monthlyBudget]
  );

  const livePills = useMemo(
    () => parseLiveTokens(voice.interimText, currencySpec.symbol, state.settings.currency),
    [currencySpec.symbol, state.settings.currency, voice.interimText]
  );

  const detectedVoiceType: 'expense' | 'income' = useMemo(() => {
    if (!voice.interimText.trim()) return 'expense';
    return livePills.some((p) => p.kind === 'type' && p.label === 'Income') ||
      livePills.some((p) => p.kind === 'category' && p.label === 'Income')
      ? 'income'
      : 'expense';
  }, [livePills, voice.interimText]);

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
          onChangeCurrencyCode={(code) => handleUpdateSettings({ currency: code })}
          onSwitchToVoiceStyle={() => handleUpdateSettings({ uiStyle: 'voice' })}
        />
        <RotateNotice />
        {showSplash && <OpeningSplash onDone={() => setShowSplash(false)} />}
      </>
    );
  }

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#080A0E] text-[#F1F5F9]">
      {/* Calm full-width ambient edge wash */}
      <div
        aria-hidden="true"
        className="animate-edge-wash pointer-events-none fixed inset-0 z-0 transition-all duration-700"
        style={{
          background:
            (voice.isStarting || voice.isListening) && detectedVoiceType === 'income'
              ? 'linear-gradient(to top, rgba(16,185,129,0.22) 0%, rgba(15,23,42,0.28) 32%, #080A0E 70%)'
              : voice.isStarting || voice.isListening
                ? 'linear-gradient(to top, rgba(249,115,22,0.2) 0%, rgba(15,23,42,0.28) 32%, #080A0E 70%)'
                : 'linear-gradient(to top, rgba(249,115,22,0.12) 0%, rgba(79,70,229,0.11) 24%, #080A0E 58%)',
        }}
      />

      <PwaUpdateBanner />

      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col px-4 pb-[176px] pt-[max(14px,env(safe-area-inset-top))] sm:px-6 lg:pb-[160px]">
        {/* Clean Top Bar: Currency (left) | Classic toggle + CSV + Personalize + Settings (right) */}
        <header className="mb-4 flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <div className="relative">
              <select
                aria-label="Select currency"
                value={state.settings.currency}
                onChange={(e) => {
                  const nextCode = e.target.value;
                  handleUpdateSettings({ currency: nextCode });
                  showHint(`Currency set to ${nextCode}`, 2000);
                }}
                className="min-h-[40px] appearance-none rounded-full border border-white/[0.1] bg-[#121620]/90 pl-3.5 pr-8 text-[13.5px] font-semibold text-white transition-colors hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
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
              onClick={() => handleUpdateSettings({ uiStyle: 'classic' })}
              aria-label="Switch to Classic Tap style"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#3B82F6]/35 bg-[#2563EB]/15 px-3 text-[12.5px] font-semibold text-[#93C5FD] whitespace-nowrap transition-colors hover:bg-[#2563EB]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Classic</span>
            </button>

            <button
              type="button"
              onClick={() => {
                exportTransactionsCSV(state.transactions, state.settings.currency);
                showHint('CSV downloaded.', 2200);
              }}
              aria-label="Export transactions to CSV"
              title="Export CSV"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-[#121620]/90 text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white sm:w-auto sm:gap-1.5 sm:px-3"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden text-[12.5px] font-medium sm:inline">CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              aria-label="Personalize categories and quick items"
              title="Personalize"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-[#121620]/90 text-[#FDBA74] transition-colors hover:border-[#F97316]/40 hover:bg-[#F97316]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
            >
              <Sparkles className="h-[16px] w-[16px]" />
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

          <div className="space-y-3.5">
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

            <section
              aria-label="Recent transactions"
              className="divide-y divide-white/[0.06] rounded-[24px] border border-white/[0.08] bg-[#10141C]/85 px-2 backdrop-blur-sm"
            >
              {filteredTransactions.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-[15px] font-medium text-[#CBD5E1]">No matching entries</p>
                  <p className="mt-1 text-[13px] text-[#64748B]">
                    Tap the orb below and say something like “Tea 20” or “Uber 180”.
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
        interimText={voice.interimText}
        livePills={livePills}
        batchMode={state.settings.batchMode}
        statusHint={statusHint}
        onTapStartStop={() => {
          if (voice.isActive) {
            voice.stop();
          } else {
            startVoice(false);
          }
        }}
        onHoldStart={() => {
          if (!voice.isActive) {
            startVoice(true);
          }
        }}
        onHoldEnd={() => {
          if (holdModeRef.current && voice.isActive) {
            voice.stop();
          }
        }}
        onStopBatch={() => stopBatchMode(voice.cancel, 'Batch mode finished.')}
        onOpenManual={() => {
          clearBatchReopen();
          voice.cancel();
          setManualDraft({});
        }}
        onToggleBatch={handleToggleBatch}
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
            if (stateRef.current.settings.batchMode) scheduleBatchReopen(1000);
          }}
        />
      )}

      {/* Manual Entry / Edit Drawer with quick-tap items row & smart prefix suggestions */}
      {manualDraft !== null && (
        <ManualEntryDrawer
          currency={state.settings.currency}
          initialEntry={manualDraft}
          recentTransactions={state.transactions}
          customQuickItems={state.settings.customQuickItems}
          onSave={handleSaveManual}
          onDelete={handleDeleteEntry}
          onClose={() => setManualDraft(null)}
        />
      )}

      {/* Personalization Sheet (backing out keeps the card visible until actually saved!) */}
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
            showHint('Preferences saved! Quick items updated.', 2600);
          }}
          onSkip={() => {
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
          onUpdateSettings={(patch) => {
            if (patch.batchMode === true && !stateRef.current.settings.batchMode) {
              setShowSettings(false);
              handleToggleBatch();
              return;
            }
            if (patch.batchMode === false && stateRef.current.settings.batchMode) {
              stopBatchMode(voice.cancel, 'Batch mode OFF.');
              return;
            }
            handleUpdateSettings(patch);
          }}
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

      <RotateNotice />
      {showSplash && <OpeningSplash onDone={() => setShowSplash(false)} />}
    </div>
  );
}
