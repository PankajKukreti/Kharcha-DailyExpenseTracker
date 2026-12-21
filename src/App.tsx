import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Keyboard,
  Mic,
  Search,
  Settings,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { CategoryId, getCategoryMeta, INTEREST_PRESETS } from './data/categories';
import { formatMoney, getCurrencySpec } from './lib/currencies';
import { triggerHaptic } from './lib/haptics';
import {
  checkUnusuallyHighAmount,
  formatReadableDate,
  getRememberedSuggestions,
  inferCategoryAndAlias,
  ParsedTransaction,
  parseLiveTokens,
  parseVoiceInput,
  smartSearchMatches,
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
  createTransaction,
  exportTransactionsCSV,
  formatMonthLabel,
  getMonthPrefix,
  isWithinLast7Days,
  loadAppState,
  mergeTransactions,
  parseBackupOrCSV,
  saveAppState,
  shiftMonthPrefix,
  Transaction,
} from './lib/store';
import { useInstallPrompt } from './lib/useInstallPrompt';
import { useVoiceRecognition } from './lib/useVoiceRecognition';
import { CategoryBar } from './components/CategoryBar';
import { HeroDashboard } from './components/HeroDashboard';
import { InterestOnboarding } from './components/InterestOnboarding';
import { ManualEntryDrawer } from './components/ManualEntryDrawer';
import { OpeningSplash } from './components/OpeningSplash';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { QuickGuideOverlay } from './components/QuickGuideOverlay';
import { RotateNotice } from './components/RotateNotice';
import { SettingsModal } from './components/SettingsModal';
import { VoiceConfirmSheet } from './components/VoiceConfirmSheet';
import { VoiceDock, VoiceOrbState } from './components/VoiceDock';

const CATEGORY_FILTER_ORDER: ReadonlyArray<{ tab: string; category: CategoryId }> = [
  { tab: 'Plans', category: 'Subscriptions' },
  { tab: 'Food', category: 'Food' },
  { tab: 'Health', category: 'Health' },
  { tab: 'Fun', category: 'Entertainment' },
  { tab: 'Shopping', category: 'Shopping' },
  { tab: 'Transport', category: 'Transport' },
  { tab: 'Groceries', category: 'Groceries' },
  { tab: 'Bills', category: 'Bills' },
  { tab: 'Other', category: 'Other' },
] as const;

const UNDO_WINDOW_MS = 5000;
const PAGE_SIZE = 12;
const HIGHLIGHT_DURATION_MS = 6000;

function hasSpeakShortcutParam(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('action') === 'speak';
  } catch {
    return false;
  }
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const installStatus = useInstallPrompt();
  const launchedFromShortcutRef = useRef(hasSpeakShortcutParam());
  const [showSplash, setShowSplash] = useState(
    () => !loadAppState().settings.autoListenOnOpen && !launchedFromShortcutRef.current
  );
  const [showGuide, setShowGuide] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showExportConfirm, setShowExportConfirm] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<AppState | null>(null);
  const [showPersonalizeHighlight, setShowPersonalizeHighlight] = useState(false);
  const [mobileSummaryExpanded, setMobileSummaryExpanded] = useState(false);
  const [manualDraft, setManualDraft] = useState<(Partial<Transaction> & { id?: string }) | null>(
    null
  );
  const [voiceQueue, setVoiceQueue] = useState<ParsedTransaction[]>([]);
  const [voiceQueueIndex, setVoiceQueueIndex] = useState(0);
  const [duplicateCandidate, setDuplicateCandidate] = useState<Omit<
    Transaction,
    'id' | 'createdAt'
  > | null>(null);

  // Multi-select delete state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Stacked non-flickering Undo queue (keeps ALL recent deletes within 5s window)
  const [deletedStack, setDeletedStack] = useState<Transaction[]>([]);

  const [selectedMonth, setSelectedMonth] = useState<string>(() => getMonthPrefix());
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [selectedPills, setSelectedPills] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);

  const [overrideOrbState, setOverrideOrbState] = useState<'idle' | 'processing' | 'success'>('idle');
  const [statusHint, setStatusHint] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'restoring' | 'clearing' | null>(null);

  const stateRef = useRef(state);
  const manualDraftRef = useRef(manualDraft);
  const hintTimerRef = useRef<number | null>(null);
  const successTimerRef = useRef<number | null>(null);
  const processTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const busyTimerRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);
  const rowNodesRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const scrollTimerRef = useRef<number | null>(null);
  const personalizeBannerTimerRef = useRef<number | null>(null);
  const holdModeRef = useRef(false);
  const autoListenAttemptedRef = useRef(false);
  const guideCheckedRef = useRef(false);
  const filterStripRef = useRef<HTMLDivElement | null>(null);
  const filterDragRef = useRef<{ down: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    down: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const currentMonth = getMonthPrefix();
  const pendingVoice = voiceQueue[voiceQueueIndex] ?? null;

  useEffect(() => {
    stateRef.current = state;
    setSoundEnabled(state.settings.soundEnabled);
    saveAppState(state);
  }, [state]);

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

  const highlightNewEntry = useCallback((id: string) => {
    setActiveFilter('All');
    setSelectedPills([]);
    setSearchQuery('');
    setSelectedMonth(getMonthPrefix());
    setVisibleLimit(PAGE_SIZE);
    setHighlightedId(id);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      highlightTimerRef.current = null;
      setHighlightedId(null);
    }, HIGHLIGHT_DURATION_MS);

    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      scrollTimerRef.current = null;
      const node = rowNodesRef.current[id];
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 120);
  }, []);

  // Reset pagination back to 12 whenever filter, selected pills, search, or month changes
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [activeFilter, searchQuery, selectedMonth, selectedPills]);

  const queueDeletedEntries = useCallback((entries: Transaction[]) => {
    if (entries.length === 0) return;
    setDeletedStack((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const fresh = entries.filter((t) => !existingIds.has(t.id));
      return [...prev, ...fresh];
    });
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => {
      undoTimerRef.current = null;
      setDeletedStack([]);
    }, UNDO_WINDOW_MS);
  }, []);

  const handleUndoDelete = useCallback(() => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setDeletedStack((prev) => {
      if (prev.length === 0) return prev;
      const toRestore = prev;
      setState((cur) => {
        const existingIds = new Set(cur.transactions.map((t) => t.id));
        const restored = toRestore.filter((t) => !existingIds.has(t.id));
        return {
          ...cur,
          transactions: [...restored, ...cur.transactions],
        };
      });
      showHint(
        toRestore.length === 1
          ? `Restored ${toRestore[0].note}.`
          : `Restored ${toRestore.length} entries.`,
        2400
      );
      return [];
    });
  }, [showHint]);

  const commitNewTransaction = useCallback(
    (payload: Omit<Transaction, 'id' | 'createdAt'>) => {
      const tx = createTransaction(payload);
      setState((prev) => ({
        ...prev,
        isDemo: false,
        transactions: prev.isDemo ? [tx] : [tx, ...prev.transactions],
      }));
      highlightNewEntry(tx.id);
      flashSuccess(
        `Saved ${tx.note} · ${formatMoney(tx.amount, stateRef.current.settings.currency, { compact: true })}`,
        tx.type === 'income'
      );
    },
    [flashSuccess, highlightNewEntry]
  );

  const isRecentDuplicate = useCallback((payload: Omit<Transaction, 'id' | 'createdAt'>): boolean => {
    if (stateRef.current.isDemo) return false;
    const now = Date.now();
    const normNote = payload.note.trim().toLowerCase();
    return stateRef.current.transactions.some(
      (tx) =>
        now - tx.createdAt <= 15_000 &&
        tx.type === payload.type &&
        tx.amount === payload.amount &&
        tx.note.trim().toLowerCase() === normNote
    );
  }, []);

  const saveOrGuardDuplicate = useCallback(
    (payload: Omit<Transaction, 'id' | 'createdAt'>) => {
      if (isRecentDuplicate(payload)) {
        setDuplicateCandidate(payload);
        return;
      }
      commitNewTransaction(payload);
    },
    [commitNewTransaction, isRecentDuplicate]
  );

  const processTranscript = useCallback(
    (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;

      setOverrideOrbState('processing');
      if (processTimerRef.current !== null) {
        window.clearTimeout(processTimerRef.current);
      }

      processTimerRef.current = window.setTimeout(() => {
        processTimerRef.current = null;
        const result = parseVoiceInput(
          cleaned,
          stateRef.current.settings.currency,
          stateRef.current.transactions
        );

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
          setState((prev) => ({
            ...prev,
            transactions: prev.transactions.filter((t) => t.id !== target.id),
          }));
          queueDeletedEntries([target]);
          playUndoChime();
          triggerHaptic(12);
          setOverrideOrbState('idle');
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
          highlightNewEntry(target.id);
          flashSuccess(
            `Updated ${target.note} to ${formatMoney(result.amount, stateRef.current.settings.currency, { compact: true })}`,
            target.type === 'income'
          );
          return;
        }

        if (result.kind === 'transactions') {
          setOverrideOrbState('idle');
          setVoiceQueue(result.items);
          setVoiceQueueIndex(0);
          return;
        }

        if (result.kind === 'transaction') {
          setOverrideOrbState('idle');
          setVoiceQueue([result.data]);
          setVoiceQueueIndex(0);
          return;
        }

        setOverrideOrbState('idle');
        showHint('Try saying “Tea 20”, “Burger 20 and Pastry 20”, or “Salary 5000”.', 3800);
      }, 220);
    },
    [flashSuccess, highlightNewEntry, queueDeletedEntries, showHint]
  );

  const voice = useVoiceRecognition({
    currencyCode: state.settings.currency,
    onFinalTranscript: processTranscript,
    onNoSpeech: () => {
      setOverrideOrbState('idle');
      showHint("Didn't hear anything — tap the orb or type manually.", 3000);
    },
    onUnavailable: (_reason, message) => {
      setOverrideOrbState('idle');
      showHint(message, 3600);
      window.setTimeout(() => {
        if (!manualDraftRef.current) {
          setManualDraft({});
        }
      }, 320);
    },
  });

  const startVoiceRef = useRef<((fromHold?: boolean) => boolean) | null>(null);

  const startVoice = useCallback(
    (fromHold = false): boolean => {
      setVoiceQueue([]);
      setVoiceQueueIndex(0);
      setManualDraft(null);
      setSelectMode(false);
      setSelectedIds([]);
      holdModeRef.current = fromHold;
      const started = voice.start(fromHold);
      if (started) {
        playListenStartChime();
        triggerHaptic(8);
      }
      return started;
    },
    [voice]
  );

  useEffect(() => {
    startVoiceRef.current = startVoice;
  }, [startVoice]);

  const orbState: VoiceOrbState = voice.isStarting
    ? 'starting'
    : voice.isListening
      ? 'listening'
      : overrideOrbState;

  // Single-shot Auto-listen on open OR home-screen shortcut /?action=speak
  useEffect(() => {
    const shouldAutoListen = launchedFromShortcutRef.current || state.settings.autoListenOnOpen;
    if (shouldAutoListen && !autoListenAttemptedRef.current && !showSplash) {
      autoListenAttemptedRef.current = true;
      if (launchedFromShortcutRef.current) {
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete('action');
          window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        } catch {
          // Ignore history error
        }
      }
      const t = window.setTimeout(() => {
        startVoiceRef.current?.(false);
      }, 280);
      return () => window.clearTimeout(t);
    }
  }, [showSplash, state.settings.autoListenOnOpen]);

  // Show 3-step quick guide once ever after splash for brand-new users
  useEffect(() => {
    if (showSplash || guideCheckedRef.current) return;
    guideCheckedRef.current = true;
    if (
      !stateRef.current.settings.hasSeenGuide &&
      !launchedFromShortcutRef.current &&
      !stateRef.current.settings.autoListenOnOpen
    ) {
      const t = window.setTimeout(() => setShowGuide(true), 240);
      return () => window.clearTimeout(t);
    }
  }, [showSplash]);

  // Escape closes open overlays cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showGuide) {
        setShowGuide(false);
        setState((prev) => ({ ...prev, settings: { ...prev.settings, hasSeenGuide: true } }));
      } else if (pendingRestore) setPendingRestore(null);
      else if (duplicateCandidate) setDuplicateCandidate(null);
      else if (showExportConfirm) setShowExportConfirm(false);
      else if (pendingVoice) {
        setVoiceQueue([]);
        setVoiceQueueIndex(0);
      } else if (manualDraft) setManualDraft(null);
      else if (showSettings) setShowSettings(false);
      else if (showOnboarding) setShowOnboarding(false);
      else if (selectMode) {
        setSelectMode(false);
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    duplicateCandidate,
    manualDraft,
    pendingRestore,
    pendingVoice,
    selectMode,
    showExportConfirm,
    showGuide,
    showOnboarding,
    showSettings,
  ]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (successTimerRef.current !== null) window.clearTimeout(successTimerRef.current);
      if (processTimerRef.current !== null) window.clearTimeout(processTimerRef.current);
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
      if (busyTimerRef.current !== null) window.clearTimeout(busyTimerRef.current);
      if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
      if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
      if (personalizeBannerTimerRef.current !== null) {
        window.clearTimeout(personalizeBannerTimerRef.current);
      }
    };
  }, []);

  const runWithBusyOverlay = useCallback(
    (action: 'restoring' | 'clearing', durationMs: number, work: () => void) => {
      if (busyTimerRef.current !== null) {
        window.clearTimeout(busyTimerRef.current);
      }
      setBusyAction(action);
      work();
      busyTimerRef.current = window.setTimeout(() => {
        busyTimerRef.current = null;
        setBusyAction(null);
      }, durationMs);
    },
    []
  );

  const advanceVoiceQueue = useCallback(() => {
    setVoiceQueue((prev) => {
      if (voiceQueueIndex + 1 < prev.length) {
        setVoiceQueueIndex((i) => i + 1);
        return prev;
      }
      setVoiceQueueIndex(0);
      return [];
    });
  }, [voiceQueueIndex]);

  const handleConfirmVoiceEntry = useCallback(
    (entry: ParsedTransaction) => {
      advanceVoiceQueue();
      saveOrGuardDuplicate({
        amount: entry.amount,
        type: entry.type,
        category: entry.category,
        paymentMode: entry.paymentMode,
        note: entry.note,
        date: entry.date,
      });
    },
    [advanceVoiceQueue, saveOrGuardDuplicate]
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
        highlightNewEntry(existingId);
        flashSuccess('Entry updated', payload.type === 'income');
        return;
      }
      saveOrGuardDuplicate(payload);
    },
    [flashSuccess, highlightNewEntry, saveOrGuardDuplicate]
  );

  const handleDeleteEntry = useCallback(
    (id: string) => {
      const target = stateRef.current.transactions.find((t) => t.id === id) ?? null;
      setManualDraft(null);
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      if (target) queueDeletedEntries([target]);
      playUndoChime();
      triggerHaptic(10);
    },
    [queueDeletedEntries]
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    const removed = stateRef.current.transactions.filter((t) => idSet.has(t.id));
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => !idSet.has(t.id)),
    }));
    setSelectMode(false);
    setSelectedIds([]);
    queueDeletedEntries(removed);
    playUndoChime();
    triggerHaptic(12);
  }, [queueDeletedEntries, selectedIds]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleShare = useCallback(async () => {
    const shareData = {
      title: 'Kharcha — Daily Expense Tracker',
      text: 'Simple voice-first daily expense tracker that works privately on your phone.',
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // User cancelled or share failed — fall back quietly to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      showHint('Link copied — share with friends!', 2600);
    } catch {
      showHint('Copy the page link from your browser to share.', 3000);
    }
  }, [showHint]);

  const handleRestoreFile = useCallback(
    (raw: string) => {
      const restored = parseBackupOrCSV(raw, stateRef.current.settings);
      if (!restored) {
        showHint("Couldn't read that file. Use a Kharcha Download (.csv) or backup.", 3600);
        return;
      }
      setShowSettings(false);
      // If empty or only sample data, replace cleanly without asking
      if (stateRef.current.isDemo || stateRef.current.transactions.length === 0) {
        runWithBusyOverlay('restoring', 650, () => {
          setState(restored);
        });
        showHint(`Restored ${restored.transactions.length} entries.`, 2800);
        return;
      }
      setPendingRestore(restored);
    },
    [runWithBusyOverlay, showHint]
  );

  const stats = useMemo(
    () => computeDashboardStats(state.transactions, state.settings.monthlyBudget, selectedMonth),
    [selectedMonth, state.settings.monthlyBudget, state.transactions]
  );

  const livePills = useMemo(
    () => parseLiveTokens(voice.interimText, currencySpec.symbol, state.settings.currency),
    [currencySpec.symbol, state.settings.currency, voice.interimText]
  );

  const detectedVoiceType: 'expense' = 'expense';

  // Smart personalized filter tabs: always All / Today / This Week, plus ONLY categories the user picked or already has entries in
  const visibleFilterTabs = useMemo(() => {
    const allowedCategories = new Set<CategoryId>();
    for (const preset of INTEREST_PRESETS) {
      if (state.settings.selectedInterests.includes(preset.id)) {
        allowedCategories.add(preset.category);
      }
    }
    for (const tx of state.transactions) {
      if (tx.category !== 'Income') {
        allowedCategories.add(tx.category as CategoryId);
      }
    }
    const tabs: string[] = ['All', 'Today', 'This Week'];
    for (const item of CATEGORY_FILTER_ORDER) {
      if (allowedCategories.has(item.category)) {
        tabs.push(item.tab);
      }
    }
    return tabs;
  }, [state.settings.selectedInterests, state.transactions]);

  // If user narrows Personalize (e.g. only Subscriptions) and old tab vanishes, snap cleanly back to All
  useEffect(() => {
    if (!visibleFilterTabs.includes(activeFilter)) {
      setActiveFilter('All');
    }
  }, [activeFilter, visibleFilterTabs]);

  // Flat deduplicated list of user's personalized quick items so Personalize visibly pays off!
  const personalizedChips = useMemo(() => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const items of Object.values(state.settings.customQuickItems)) {
      for (const item of items) {
        const key = item.trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(item.trim());
        if (out.length >= 8) return out;
      }
    }
    return out;
  }, [state.settings.customQuickItems]);

  // Smart remembered suggestions under the Search box
  const searchSuggestions = useMemo(() => {
    if (!searchFocused || !searchQuery.trim()) return [];
    return getRememberedSuggestions(
      searchQuery,
      state.transactions,
      state.settings.customQuickItems,
      5
    );
  }, [searchFocused, searchQuery, state.settings.customQuickItems, state.transactions]);

  const filteredTransactions = useMemo(() => {
    const todayISO = toLocalDateISO();
    const isViewingPastMonth = selectedMonth !== currentMonth;

    return [...state.transactions]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
      .filter((tx) => {
        if (isViewingPastMonth && !tx.date.startsWith(selectedMonth)) return false;
        if (!isViewingPastMonth && activeFilter === 'Today' && tx.date !== todayISO) return false;
        if (!isViewingPastMonth && activeFilter === 'This Week' && !isWithinLast7Days(tx.date)) {
          return false;
        }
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
        if (selectedPills.length > 0) {
          const matchesAnyPill = selectedPills.some((pill) => smartSearchMatches(tx, pill));
          if (!matchesAnyPill) return false;
        }
        if (searchQuery.trim()) {
          return smartSearchMatches(tx, searchQuery);
        }
        return true;
      });
  }, [activeFilter, currentMonth, searchQuery, selectedMonth, selectedPills, state.transactions]);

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

  const handleShiftMonth = useCallback(
    (delta: number) => {
      setSelectedMonth((prev) => {
        const next = shiftMonthPrefix(prev, delta);
        return next > currentMonth ? currentMonth : next;
      });
      if (activeFilter === 'Today' || activeFilter === 'This Week') {
        setActiveFilter('All');
      }
    },
    [activeFilter, currentMonth]
  );

  const handleFilterWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = filterStripRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  const handleRemovePill = useCallback((item: string) => {
    const key = item.trim().toLowerCase();
    setSelectedPills((prev) => prev.filter((p) => p.trim().toLowerCase() !== key));
    setState((prev) => {
      const nextCustom: Record<string, string[]> = {};
      for (const [cat, items] of Object.entries(prev.settings.customQuickItems)) {
        nextCustom[cat] = items.filter((entry) => entry.trim().toLowerCase() !== key);
      }
      return {
        ...prev,
        settings: {
          ...prev.settings,
          customQuickItems: nextCustom,
        },
      };
    });
  }, []);

  const openQuickChip = (itemName: string) => {
    const inferred = inferCategoryAndAlias(itemName, state.settings.currency, state.transactions);
    setManualDraft({
      note: itemName,
      category: inferred.category ?? 'Other',
      type: 'expense',
    });
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (next.length === 0) {
        setSelectMode(false);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    const visibleIds = filteredTransactions.map((t) => t.id);
    if (visibleIds.length === 0) return;
    const allSelected = visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds([]);
      setSelectMode(false);
    } else {
      setSelectedIds(visibleIds);
      setSelectMode(true);
    }
  };

  const cancelRowLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  };

  const startRowLongPress = (id: string, clientX: number, clientY: number) => {
    if (selectMode) return;
    cancelRowLongPress();
    longPressFiredRef.current = false;
    longPressStartRef.current = { x: clientX, y: clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      longPressStartRef.current = null;
      longPressFiredRef.current = true;
      triggerHaptic(18);
      setSelectMode(true);
      setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }, 480);
  };

  const moveRowLongPress = (clientX: number, clientY: number) => {
    const start = longPressStartRef.current;
    if (!start) return;
    if (Math.hypot(clientX - start.x, clientY - start.y) > 10) {
      cancelRowLongPress();
    }
  };

  return (
    <div
      data-theme={state.settings.accentTheme ?? 'amber'}
      className="relative min-h-[100dvh] w-full bg-[#080A0E] text-[#F1F5F9]"
    >
      {/* Calm full-width ambient edge wash synced to selected theme color */}
      <div
        aria-hidden="true"
        className="animate-edge-wash pointer-events-none fixed inset-0 z-0 transition-all duration-700"
        style={{
          background:
            voice.isStarting || voice.isListening
              ? 'linear-gradient(to top, var(--wash-live) 0%, rgba(15,23,42,0.28) 32%, #080A0E 70%)'
              : 'linear-gradient(to top, var(--wash-accent) 0%, rgba(15,23,42,0.18) 26%, #080A0E 58%)',
        }}
      />

      <PwaUpdateBanner />

      {/* Thin subtle yellow hairline ONLY while viewing sample data */}
      {state.isDemo && (
        <div
          role="status"
          className="relative z-20 w-full border-b border-[#F59E0B]/25 bg-[#F59E0B]/12 px-4 py-1 text-center text-[11.5px] font-medium text-[#FDE68A]"
        >
          Sample data — clears when you add your first expense
        </div>
      )}

      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col px-4 pb-[184px] pt-[max(14px,env(safe-area-inset-top))] sm:px-6 lg:pb-[168px]">
        {/* Clean Minimal Top Bar — swaps into WhatsApp-style contextual action bar while selecting */}
        {selectMode ? (
          <header className="animate-fade-in sticky top-[max(8px,env(safe-area-inset-top))] z-30 mb-4 flex min-h-[52px] items-center justify-between gap-2 rounded-2xl border border-white/[0.14] bg-[#161B26]/95 px-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.5)] backdrop-blur-md">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSelectMode(false);
                  setSelectedIds([]);
                }}
                aria-label="Cancel selection"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#E2E8F0] transition-colors hover:bg-white/[0.1] active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <span className="min-w-[20px] text-[18px] font-semibold text-white tabular-nums">
                {selectedIds.length}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleSelectAll}
                aria-label={
                  filteredTransactions.length > 0 &&
                  filteredTransactions.every((t) => selectedIds.includes(t.id))
                    ? 'Deselect all'
                    : 'Select all'
                }
                title="Select all"
                style={
                  filteredTransactions.length > 0 &&
                  filteredTransactions.every((t) => selectedIds.includes(t.id))
                    ? { color: 'var(--accent-text)', backgroundColor: 'var(--accent-soft)' }
                    : undefined
                }
                className="flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#E2E8F0] transition-colors hover:bg-white/[0.1] active:scale-95"
              >
                <CheckCheck className="h-[18px] w-[18px]" />
                <span>All</span>
              </button>

              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={handleDeleteSelected}
                aria-label={`Delete ${selectedIds.length} selected`}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#DC2626]/18 text-[#FB7185] transition-colors hover:bg-[#DC2626] hover:text-white active:scale-95 disabled:opacity-35"
              >
                <Trash2 className="h-[18px] w-[18px]" />
              </button>
            </div>
          </header>
        ) : (
          <header className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/pwa-192x192.png"
                alt=""
                className="h-8 w-8 rounded-[10px] border border-white/[0.18] shadow-md"
              />
              <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-white">Kharcha</h1>
            </div>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              aria-label="Open settings"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-[#121620]/90 text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <Settings className="h-[18px] w-[18px]" />
            </button>
          </header>
        )}

        {/* Responsive Content Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-start lg:gap-8">
          <div className="min-w-0 space-y-3 lg:sticky lg:top-6">
            {/* Mobile compact toggle — shows Spent (never repeats the amount when expanded) */}
            <button
              type="button"
              onClick={() => setMobileSummaryExpanded((v) => !v)}
              aria-expanded={mobileSummaryExpanded}
              className={`flex w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#121620]/90 px-4 text-left transition-all active:scale-[0.99] lg:hidden ${
                mobileSummaryExpanded ? 'min-h-[38px]' : 'min-h-[48px]'
              }`}
            >
              {mobileSummaryExpanded ? (
                <span className="text-[12.5px] font-medium text-[#94A3B8]">Hide details</span>
              ) : (
                <div className="flex min-w-0 items-baseline gap-2">
                  <span className="text-[12px] font-medium text-[#94A3B8]">
                    {stats.isCurrentMonth ? 'Spent' : formatMonthLabel(selectedMonth)}
                  </span>
                  <span className="truncate text-[17px] font-bold tracking-[-0.02em] text-white tabular-nums">
                    {formatMoney(stats.spentThisMonth, state.settings.currency, { compact: true })}
                  </span>
                  {state.settings.monthlyBudget > 0 && (
                    <span className="truncate text-[12px] text-[#64748B] tabular-nums">
                      of{' '}
                      {formatMoney(state.settings.monthlyBudget, state.settings.currency, {
                        compact: true,
                      })}
                    </span>
                  )}
                </div>
              )}
              <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[#94A3B8]">
                {!mobileSummaryExpanded && <span>Details</span>}
                {mobileSummaryExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </span>
            </button>

            {/* Silky compositor-friendly accordion summary (always open on desktop) */}
            <div className="summary-accordion" data-open={mobileSummaryExpanded}>
              <div className="summary-accordion-inner space-y-4">
                <HeroDashboard
                  currency={state.settings.currency}
                  monthPrefix={selectedMonth}
                  isCurrentMonth={stats.isCurrentMonth}
                  onShiftMonth={handleShiftMonth}
                  onJumpToCurrentMonth={() => {
                    setSelectedMonth(currentMonth);
                    setActiveFilter('All');
                  }}
                  spentToday={stats.spentToday}
                  spentThisMonth={stats.spentThisMonth}
                  monthlyBudget={state.settings.monthlyBudget}
                  remainingBalance={stats.remainingBalance}
                />

                <CategoryBar
                  breakdown={stats.breakdown}
                  currency={state.settings.currency}
                  activeCategory={activeFilter}
                  onSelectCategory={(cat) => {
                    setSelectedPills([]);
                    setActiveFilter(cat);
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right column: min-w-0 ensures horizontal filter strip scrolls smoothly */}
          <div className="min-w-0 space-y-3.5">
            {/* Search bar */}
            <div>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search items, categories, or amounts…"
                  aria-label="Search transactions"
                  className="min-h-[44px] w-full rounded-2xl border border-white/[0.08] bg-[#11141C]/90 pl-10 pr-4 text-[14px] text-white placeholder:text-[#64748B] focus:border-[var(--accent-bright)] focus:outline-none"
                />
              </div>

              {searchSuggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 px-1">
                  {searchSuggestions.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSearchQuery(sug);
                      }}
                      style={{ color: 'var(--accent-text)', boxShadow: '0 0 0 1px var(--accent-soft)' }}
                      className="min-h-[30px] rounded-full bg-[#1E293B] px-3 text-[12px] font-medium transition-transform hover:bg-[#334155] active:scale-95"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Filter pills (full width — no crowded Select pill clipping Plans) */}
            <div
              ref={filterStripRef}
              role="tablist"
              aria-label="Filter transactions"
              onWheel={handleFilterWheel}
              onPointerDown={(e) => {
                const el = filterStripRef.current;
                if (!el) return;
                filterDragRef.current = {
                  down: true,
                  startX: e.clientX,
                  scrollLeft: el.scrollLeft,
                  moved: false,
                };
              }}
              onPointerMove={(e) => {
                const el = filterStripRef.current;
                if (!el || !filterDragRef.current.down) return;
                const dx = e.clientX - filterDragRef.current.startX;
                if (Math.abs(dx) > 5) {
                  filterDragRef.current.moved = true;
                  el.scrollLeft = filterDragRef.current.scrollLeft - dx;
                }
              }}
              onPointerUp={() => {
                filterDragRef.current.down = false;
              }}
              onPointerCancel={() => {
                filterDragRef.current.down = false;
              }}
              className="no-scrollbar flex w-full min-w-0 touch-pan-x overscroll-x-contain items-center gap-1.5 overflow-x-auto pb-0.5 [-webkit-overflow-scrolling:touch]"
            >
              {visibleFilterTabs.map((tab) => {
                const active =
                  activeFilter === tab && !searchQuery.trim() && selectedPills.length === 0;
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
                    onClick={() => {
                      if (filterDragRef.current.moved) return;
                      setSearchQuery('');
                      setSelectedPills([]);
                      setActiveFilter(tab);
                    }}
                    className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                      active
                        ? 'bg-white text-[#0F172A]'
                        : 'bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.11] hover:text-white'
                    }`}
                  >
                    {display}
                  </button>
                );
              })}

              {/* Personalized item pills: tap 1 or many to filter together, or tap × to remove */}
              {personalizedChips.map((item) => {
                const active = selectedPills.some(
                  (p) => p.trim().toLowerCase() === item.toLowerCase()
                );
                return (
                  <div
                    key={`chip:${item}`}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent)',
                            color: '#FFFFFF',
                          }
                        : {
                            boxShadow: 'inset 0 0 0 1px var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }
                    }
                    className={`inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-full transition-all ${
                      active ? '' : 'bg-white/[0.04] hover:bg-white/[0.1]'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        if (filterDragRef.current.moved) return;
                        setActiveFilter('All');
                        setSearchQuery('');
                        setSelectedPills((prev) =>
                          prev.some((p) => p.trim().toLowerCase() === item.toLowerCase())
                            ? prev.filter((p) => p.trim().toLowerCase() !== item.toLowerCase())
                            : [...prev, item]
                        );
                      }}
                      className="min-h-[36px] rounded-l-full pl-3.5 pr-1 text-[13px] font-medium transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    >
                      {item}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${item}`}
                      title={`Remove ${item}`}
                      onClick={() => {
                        if (filterDragRef.current.moved) return;
                        handleRemovePill(item);
                      }}
                      className={`mr-1 flex h-6 w-6 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                        active
                          ? 'text-white/80 hover:bg-white/20 hover:text-white'
                          : 'text-[#94A3B8] hover:bg-white/[0.14] hover:text-white'
                      }`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}

              {selectedPills.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (filterDragRef.current.moved) return;
                    setSelectedPills([]);
                  }}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.06] px-3 text-[12.5px] font-medium text-[#CBD5E1] transition-colors hover:bg-white/[0.12] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>
                    Clear{selectedPills.length > 1 ? ` (${selectedPills.length})` : ''}
                  </span>
                </button>
              )}
            </div>

            {/* Main Transaction List / Warm Empty States */}
            <section
              key={`${activeFilter}|${selectedMonth}|${selectedPills.join(',')}`}
              aria-label="Recent transactions"
              className="animate-filter-slide divide-y divide-white/[0.06] rounded-[24px] border border-white/[0.08] bg-[#10141C]/85 px-2 backdrop-blur-sm"
            >
              {state.transactions.length === 0 ? (
                <div className="px-5 py-11 text-center">
                  <div
                    className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    <Mic className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-[16px] font-semibold text-white">
                    Start tracking in seconds
                  </p>
                  <p className="mx-auto mt-1.5 max-w-[290px] text-[13px] leading-relaxed text-[#94A3B8]">
                    Tap the glowing mic below and say <strong className="text-white">&ldquo;Tea 20&rdquo;</strong>, or tap the keyboard button to type manually.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => startVoice(false)}
                      style={{ backgroundColor: 'var(--accent)' }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>Speak first entry</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualDraft({})}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/[0.08] px-4 text-[13px] font-medium text-[#E2E8F0] hover:bg-white/[0.14]"
                    >
                      <Keyboard className="h-3.5 w-3.5" />
                      <span>Type manually</span>
                    </button>
                  </div>
                </div>
              ) : filteredTransactions.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-[15px] font-medium text-[#CBD5E1]">
                    {stats.isCurrentMonth
                      ? 'No matching entries'
                      : `No entries in ${formatMonthLabel(selectedMonth)}`}
                  </p>
                  <p className="mt-1 text-[13px] text-[#64748B]">
                    {stats.isCurrentMonth ? (
                      <>
                        Try another word or switch back to <strong className="text-[#E2E8F0]">All</strong>.
                      </>
                    ) : (
                      'Jump straight back to this month to see your latest entries.'
                    )}
                  </p>
                  {!stats.isCurrentMonth && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMonth(currentMonth);
                        setActiveFilter('All');
                      }}
                      style={{ backgroundColor: 'var(--accent)' }}
                      className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-full px-5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 active:scale-95"
                    >
                      Back to this month
                    </button>
                  )}
                </div>
              ) : (
                filteredTransactions.slice(0, visibleLimit).map((tx, idx, list) => {
                  const meta = getCategoryMeta(tx.category as CategoryId);
                  const isIncome = tx.type === 'income';
                  const isHighlighted = highlightedId === tx.id;
                  const isChecked = selectedIds.includes(tx.id);
                  const showEarlierDivider =
                    stats.isCurrentMonth &&
                    activeFilter === 'All' &&
                    !searchQuery.trim() &&
                    selectedPills.length === 0 &&
                    idx > 0 &&
                    isWithinLast7Days(list[idx - 1].date) &&
                    !isWithinLast7Days(tx.date);

                  return (
                    <Fragment key={tx.id}>
                      {showEarlierDivider && (
                        <div
                          aria-hidden="true"
                          className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]"
                        >
                          Earlier
                        </div>
                      )}
                      <button
                        ref={(el) => {
                          rowNodesRef.current[tx.id] = el;
                        }}
                        type="button"
                        aria-pressed={selectMode ? isChecked : undefined}
                        onPointerDown={(e) => {
                          if (e.button === 0 || e.pointerType !== 'mouse') {
                            startRowLongPress(tx.id, e.clientX, e.clientY);
                          }
                        }}
                        onPointerMove={(e) => moveRowLongPress(e.clientX, e.clientY)}
                        onPointerUp={cancelRowLongPress}
                        onPointerCancel={cancelRowLongPress}
                        onPointerLeave={cancelRowLongPress}
                        onContextMenu={(e) => {
                          e.preventDefault();
                        }}
                        onClick={() => {
                          if (longPressFiredRef.current) {
                            longPressFiredRef.current = false;
                            return;
                          }
                          if (selectMode) {
                            toggleSelectRow(tx.id);
                          } else {
                            setManualDraft(tx);
                          }
                        }}
                        style={
                          isChecked
                            ? {
                                backgroundColor: 'var(--accent-soft)',
                                boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
                              }
                            : undefined
                        }
                        className={`flex min-h-[66px] w-full select-none items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                          isHighlighted ? 'animate-entry-highlight' : ''
                        }`}
                      >
                        {selectMode && (
                          <span
                            aria-hidden="true"
                            style={
                              isChecked
                                ? { backgroundColor: 'var(--accent)', borderColor: 'var(--accent)' }
                                : undefined
                            }
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              isChecked ? 'text-white' : 'border-white/30 bg-transparent'
                            }`}
                          >
                            {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                          </span>
                        )}

                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[20px]"
                          style={{ backgroundColor: meta.bgTint }}
                          aria-hidden="true"
                        >
                          {meta.emoji}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-2">
                            <p className="truncate text-[14.5px] font-semibold text-[#F1F5F9]">
                              {tx.note}
                            </p>
                            {isHighlighted && (
                              <span
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent-text)',
                                }}
                                className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                              >
                                Just added
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#94A3B8]">
                            <span className="shrink-0">{meta.label}</span>
                            <span aria-hidden="true" className="shrink-0">·</span>
                            <span className="shrink-0 whitespace-nowrap">{formatReadableDate(tx.date)}</span>
                            {tx.paymentMode && (
                              <>
                                <span aria-hidden="true" className="shrink-0">·</span>
                                <span className="min-w-0 truncate">
                                  {tx.paymentMode === 'UPI/Online' ? 'UPI' : tx.paymentMode}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <p className="text-[15px] font-semibold text-[#F8FAFC] tabular-nums">
                            {formatMoney(Math.abs(tx.amount), state.settings.currency, {
                              compact: true,
                            })}
                          </p>
                        </div>
                      </button>
                    </Fragment>
                  );
                })
              )}
            </section>

            {/* Clean pagination button — only shown when more than visibleLimit entries exist */}
            {filteredTransactions.length > visibleLimit && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
                  className="min-h-[42px] rounded-full border border-white/[0.1] bg-white/[0.06] px-5 text-[13px] font-medium text-[#E2E8F0] transition-colors hover:bg-white/[0.12] active:scale-95"
                >
                  Show {Math.min(PAGE_SIZE, filteredTransactions.length - visibleLimit)} more
                  <span className="ml-1.5 text-[#64748B]">
                    ({filteredTransactions.length - visibleLimit} left)
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pinned non-flickering 5-second stacked Undo toast (list never jumps!) */}
      {deletedStack.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[148px] z-40 flex justify-center px-4">
          <div
            role="status"
            className="animate-toast-in pointer-events-auto flex w-full max-w-[360px] items-center justify-between gap-3 rounded-2xl border border-white/[0.14] bg-[#161B26]/95 px-4 py-2.5 shadow-2xl backdrop-blur-md"
          >
            <span className="truncate text-[13px] text-[#E2E8F0]">
              {deletedStack.length === 1
                ? `Deleted ${deletedStack[0].note}`
                : `Deleted ${deletedStack.length} entries`}
            </span>
            <button
              type="button"
              onClick={handleUndoDelete}
              style={{ color: 'var(--accent-text)' }}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full bg-white/[0.1] px-3 text-[12.5px] font-semibold hover:bg-white/[0.16]"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
            </button>
          </div>
        </div>
      )}

      {/* Unified Calm Bottom Voice Dock */}
      <VoiceDock
        orbState={orbState}
        detectedType={detectedVoiceType}
        interimText={voice.interimText}
        livePills={livePills}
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
        onOpenPersonalize={() => setShowOnboarding(true)}
        onOpenManual={() => {
          voice.cancel();
          setManualDraft({});
        }}
      />

      {/* Voice Confirmation Card (supports multi-item queue, extra-details notice, alias hint, Other hint & typo guard) */}
      {pendingVoice && (
        <VoiceConfirmSheet
          parsed={pendingVoice}
          currency={state.settings.currency}
          typicalAmount={pendingTypoWarning}
          queueIndex={voiceQueueIndex}
          queueTotal={voiceQueue.length}
          onConfirm={handleConfirmVoiceEntry}
          onEditFull={(entry) => {
            advanceVoiceQueue();
            setManualDraft(entry);
          }}
          onCancel={() => {
            if (voiceQueue.length > 1) {
              advanceVoiceQueue();
              showHint('Skipped entry.', 1600);
            } else {
              setVoiceQueue([]);
              setVoiceQueueIndex(0);
              showHint('Cancelled.', 1800);
            }
          }}
        />
      )}

      {/* Name-first Add Expense / Amount-first Edit Drawer */}
      {manualDraft !== null && (
        <ManualEntryDrawer
          currency={state.settings.currency}
          transactions={state.transactions}
          customQuickItems={state.settings.customQuickItems}
          initialEntry={manualDraft}
          onSave={handleSaveManual}
          onDelete={handleDeleteEntry}
          onClose={() => setManualDraft(null)}
        />
      )}

      {/* Personalization Sheet */}
      {showOnboarding && (
        <InterestOnboarding
          initialSelected={state.settings.selectedInterests}
          onComplete={(selectedIds, quickItems) => {
            handleUpdateSettings({
              hasCompletedOnboarding: true,
              selectedInterests: selectedIds,
              customQuickItems: quickItems,
            });
            const allowedKeys = new Set(
              Object.values(quickItems)
                .flat()
                .map((x) => x.trim().toLowerCase())
            );
            setSelectedPills((prev) =>
              prev.filter((p) => allowedKeys.has(p.trim().toLowerCase()))
            );
            setShowOnboarding(false);
            setShowPersonalizeHighlight(true);
            if (personalizeBannerTimerRef.current !== null) {
              window.clearTimeout(personalizeBannerTimerRef.current);
            }
            const addedCount = Object.values(quickItems).reduce((n, list) => n + list.length, 0);
            showHint(`Added ${addedCount} smart suggestions for you!`, 3200);
          }}
          onSkip={() => setShowOnboarding(false)}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={state.settings}
          isDemo={Boolean(state.isDemo)}
          entryCount={state.transactions.length}
          installStatus={installStatus}
          onUpdateSettings={(patch) => {
            handleUpdateSettings(patch);
            if (patch.currency) {
              showHint(`Currency set to ${patch.currency}`, 2000);
            } else if (patch.accentTheme) {
              const name =
                patch.accentTheme === 'blue'
                  ? 'Blue'
                  : patch.accentTheme === 'emerald'
                    ? 'Green'
                    : 'Amber';
              showHint(`Theme set to ${name}`, 1800);
            }
          }}
          onExportSheet={() => {
            setShowSettings(false);
            if (state.transactions.length === 0) {
              showHint('No expenses to download yet.', 2600);
              return;
            }
            setShowExportConfirm(true);
          }}
          onImportBackup={handleRestoreFile}
          onShare={() => {
            void handleShare();
          }}
          onReplayGuide={() => {
            setShowSettings(false);
            setShowGuide(true);
          }}
          onInstallApp={async () => {
            const outcome = await installStatus.promptInstall();
            if (outcome === 'accepted') {
              showHint('Kharcha installed!', 2600);
            } else if (outcome === 'unavailable') {
              showHint('Use your browser menu → Add to Home screen.', 3200);
            }
          }}
          onResetAll={() => {
            const fresh = createDefaultSettings(state.settings.currency);
            setShowSettings(false);
            runWithBusyOverlay('clearing', 500, () => {
              setState({
                transactions: [],
                settings: { ...fresh, accentTheme: state.settings.accentTheme, hasSeenGuide: true },
                isDemo: false,
              });
            });
            showHint('All data cleared.', 2600);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Restore Choice Modal (Merge vs Replace when real entries already exist) */}
      {pendingRestore && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Restore entries"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-5 backdrop-blur-xs animate-fade-in"
          onClick={() => setPendingRestore(null)}
        >
          <div
            className="w-full max-w-[360px] rounded-[24px] border border-white/[0.1] bg-[#121620] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-semibold text-white">Restore {pendingRestore.transactions.length} entries</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#94A3B8]">
              You already have {state.transactions.length} saved{' '}
              {state.transactions.length === 1 ? 'entry' : 'entries'}. Would you like to merge them
              or replace everything with the backup?
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  const { merged, addedCount } = mergeTransactions(
                    state.transactions,
                    pendingRestore.transactions
                  );
                  setPendingRestore(null);
                  runWithBusyOverlay('restoring', 650, () => {
                    setState((prev) => ({
                      ...prev,
                      transactions: merged,
                      isDemo: false,
                    }));
                  });
                  showHint(
                    addedCount > 0
                      ? `Merged — added ${addedCount} new entries.`
                      : 'All entries from backup were already saved.',
                    3000
                  );
                }}
                style={{ backgroundColor: 'var(--accent)' }}
                className="min-h-[44px] w-full rounded-xl text-[14px] font-semibold text-white hover:opacity-90"
              >
                Merge with current entries
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = pendingRestore;
                  setPendingRestore(null);
                  runWithBusyOverlay('restoring', 650, () => {
                    setState(next);
                  });
                  showHint(`Replaced with ${next.transactions.length} entries.`, 2800);
                }}
                className="min-h-[44px] w-full rounded-xl bg-white/[0.08] text-[14px] font-medium text-[#E2E8F0] hover:bg-white/[0.14]"
              >
                Replace with backup only
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="min-h-[40px] w-full rounded-xl text-[13.5px] text-[#94A3B8] hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Friendly Duplicate-entry guard modal */}
      {duplicateCandidate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Possible duplicate entry"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-5 backdrop-blur-xs animate-fade-in"
          onClick={() => setDuplicateCandidate(null)}
        >
          <div
            className="w-full max-w-[360px] rounded-[24px] border border-white/[0.1] bg-[#121620] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-semibold text-white">Already added just now</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#94A3B8]">
              You saved <strong className="text-white">{duplicateCandidate.note}</strong> (
              {formatMoney(duplicateCandidate.amount, state.settings.currency, { compact: true })})
              a moment ago. Add it again?
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDuplicateCandidate(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-white/[0.08] text-[14px] font-medium text-[#E2E8F0] hover:bg-white/[0.14]"
              >
                Skip
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = duplicateCandidate;
                  setDuplicateCandidate(null);
                  commitNewTransaction(next);
                }}
                style={{ backgroundColor: 'var(--accent)' }}
                className="min-h-[44px] flex-1 rounded-xl text-[14px] font-semibold text-white hover:opacity-90"
              >
                Add again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Friendly Export confirmation modal */}
      {showExportConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Download your expenses"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-5 backdrop-blur-xs animate-fade-in"
          onClick={() => setShowExportConfirm(false)}
        >
          <div
            className="w-full max-w-[360px] rounded-[24px] border border-white/[0.1] bg-[#121620] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-semibold text-white">Download your expenses?</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#94A3B8]">
              Save all {state.transactions.length}{' '}
              {state.transactions.length === 1 ? 'entry' : 'entries'} as a spreadsheet that opens in
              Excel or Google Sheets — and can be restored anytime.
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowExportConfirm(false)}
                className="min-h-[44px] flex-1 rounded-xl bg-white/[0.08] text-[14px] font-medium text-[#E2E8F0] hover:bg-white/[0.14]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExportConfirm(false);
                  exportTransactionsCSV(state.transactions, state.settings.currency);
                  showHint('Spreadsheet downloaded.', 2400);
                }}
                style={{ backgroundColor: 'var(--accent)' }}
                className="min-h-[44px] flex-1 rounded-xl text-[14px] font-semibold text-white hover:opacity-90"
              >
                Download
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Once-ever 3-step quick guide */}
      {showGuide && (
        <QuickGuideOverlay
          onDone={() => {
            setShowGuide(false);
            handleUpdateSettings({ hasSeenGuide: true });
          }}
        />
      )}

      {/* Calm skeleton loading transition on Restore / Clear all data */}
      {busyAction && (
        <div
          role="status"
          aria-live="polite"
          aria-label={busyAction === 'restoring' ? 'Restoring your entries' : 'Clearing data'}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-[#080A0E]/88 px-6 backdrop-blur-md animate-fade-in"
        >
          <div className="w-full max-w-[340px] rounded-[26px] border border-white/[0.1] bg-[#11151E]/95 p-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <img
                src="/pwa-192x192.png"
                alt=""
                className="h-9 w-9 shrink-0 rounded-xl border border-white/[0.15]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-white">
                  {busyAction === 'restoring' ? 'Restoring your entries…' : 'Clearing data…'}
                </p>
                <p className="text-[12px] text-[#94A3B8]">Just a moment</p>
              </div>
            </div>

            <div className="relative mt-4 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="animate-shimmer-sweep absolute inset-y-0 w-1/2 rounded-full"
                style={{
                  background:
                    'linear-gradient(90deg, transparent, var(--accent-bright), transparent)',
                }}
              />
            </div>

            <div className="mt-4 space-y-2.5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="animate-skeleton-pulse flex items-center gap-3 rounded-2xl bg-white/[0.04] px-3 py-2.5"
                  style={{ animationDelay: `${i * 140}ms` }}
                >
                  <div className="h-9 w-9 shrink-0 rounded-xl bg-white/[0.08]" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="h-3 w-3/5 rounded-full bg-white/[0.1]" />
                    <div className="h-2.5 w-2/5 rounded-full bg-white/[0.06]" />
                  </div>
                  <div className="h-3.5 w-12 shrink-0 rounded-full bg-white/[0.09]" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <RotateNotice />
      {showSplash && <OpeningSplash onDone={() => setShowSplash(false)} />}
    </div>
  );
}
