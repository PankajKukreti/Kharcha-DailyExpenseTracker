import { Fragment, lazy, type ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Bell,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Keyboard,
  Loader2,
  Mic,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  CATEGORY_MAP,
  CategoryId,
  EXPENSE_CATEGORY_ORDER,
  getCategoryMeta,
  getSmartEmoji,
  resolveCategoryFromLabelOrId,
} from './data/categories';
import {
  isYearInReviewWindow,
  resolveRegionalGreeting,
  resolveSeasonalTheme,
} from './lib/seasonalTheme';
import { formatMoney, getCurrencySpec } from './lib/currencies';
import { t } from './lib/i18n';
import { initAdaptiveMotion, triggerHaptic } from './lib/haptics';
import { clearOfflineQueue, loadOfflineQueue, saveOfflineQueue } from './lib/offlineQueue';
import {
  checkUnusuallyHighAmount,
  classifySearchMatch,
  formatReadableDate,
  inferCategoryAndAlias,
  ParsedTransaction,
  parseLiveTokens,
  parseVoiceInput,
  shiftLocalDateISO,
  smartSearchMatches,
  toLocalDateISO,
} from './lib/parser';
import { recordActionBreadcrumb } from './lib/diagnostics';
import {
  playListenStartChime,
  playSaveSuccessChime,
  playUndoChime,
  setSoundEnabled,
} from './lib/sound';
import {
  AppSettings,
  AppState,
  buildSmartSearchSuggestions,
  computeDashboardStats,
  createDefaultSettings,
  createTransaction,
  exportTransactionsCSV,
  formatMonthLabel,
  getMonthPrefix,
  isInCurrentWeek,
  loadAppState,
  loadSafetySnapshots,
  loadSearchHistory,
  mergeSafeSettings,
  mergeTransactions,
  parseBackupOrCSV,
  recordSuccessfulSearch,
  SafetySnapshot,
  saveAppState,
  saveSafetySnapshot,
  SearchHistoryEntry,
  shiftMonthPrefix,
  Transaction,
} from './lib/store';
import {
  auth,
  batchUploadExpensesToCloud,
  batchUploadRemindersToCloud,
  completeRedirectSignIn,
  deleteAllCloudUserData,
  deleteExpenseInCloud,
  fetchCloudSnapshot,
  getReadableAuthError,
  onAuthStateChanged,
  replaceCloudBackupData,
  saveUserProfileToCloud,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutFromGoogle,
  subscribeToCloudExpenses,
  subscribeToCloudReminders,
  testConnection,
  upsertExpenseInCloud,
  upsertReminderInCloud,
  deleteReminderInCloud,
  User,
} from './lib/firebase';
import {
  computeNextDueDate,
  detectFutureOrRecurringCue,
  formatReminderDateLabel,
  getNextDueReminder,
  getRepeatLabel,
  isRecurringRepeat,
  makeReminderId,
  Reminder,
} from './lib/reminders';
import { useBodyScrollLock } from './lib/useBodyScrollLock';
import { useInstallPrompt } from './lib/useInstallPrompt';
import { useVoiceRecognition } from './lib/useVoiceRecognition';
import { speakText, stopSpeaking, tryAnswerInAppQuestion } from './lib/voiceAssistant';
import { CategoryBar } from './components/CategoryBar';
import { CategoryFilterSheet } from './components/CategoryFilterSheet';
import { DesktopInsightsPanel } from './components/DesktopInsightsPanel';
import { DueReminderCard } from './components/DueReminderCard';
import { HeroDashboard } from './components/HeroDashboard';
import { InterestOnboarding } from './components/InterestOnboarding';
import { ManualEntryDrawer } from './components/ManualEntryDrawer';
import { OpeningSplash } from './components/OpeningSplash';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { QuickGuideOverlay } from './components/QuickGuideOverlay';
import { FestiveLogoMark } from './components/SeasonalBackdrop';
import { SheetShell } from './components/SheetShell';
import { ToastBanner } from './components/ToastBanner';
import { VoiceConfirmSheet } from './components/VoiceConfirmSheet';
import { VoiceDock, VoiceOrbState } from './components/VoiceDock';

import { matchSettingsSearch, type SettingSearchId } from './components/SettingsModal';

const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const ImportFromAppModal = lazy(() =>
  import('./components/ImportFromAppModal').then((m) => ({ default: m.ImportFromAppModal }))
);
const PrivacyFaqModal = lazy(() =>
  import('./components/PrivacyFaqModal').then((m) => ({ default: m.PrivacyFaqModal }))
);
const FeedbackModal = lazy(() =>
  import('./components/FeedbackModal').then((m) => ({ default: m.FeedbackModal }))
);
const MicHelpModal = lazy(() =>
  import('./components/MicHelpModal').then((m) => ({ default: m.MicHelpModal }))
);
const RemindersSheet = lazy(() =>
  import('./components/RemindersSheet').then((m) => ({ default: m.RemindersSheet }))
);
const VersionHistoryModal = lazy(() =>
  import('./components/VersionHistoryModal').then((m) => ({ default: m.VersionHistoryModal }))
);

const UNDO_WINDOW_MS = 5000;
const PAGE_SIZE = 14;
const SEARCH_PAGE_SIZE = 6;
const RELATED_PAGE_SIZE = 6;
const HIGHLIGHT_DURATION_MS = 15000;
const MAX_TOTAL_PILLS = 12;

/** Progressive step expansion: 1 click <=28 entries, 2 clicks <=56, 3 clicks max even on huge months. */
function getNextExpandLimit(currentLimit: number, total: number, initialSize: number): number {
  const remaining = total - currentLimit;
  if (remaining <= 0) return total;
  if (initialSize <= SEARCH_PAGE_SIZE) {
    if (remaining <= 14) return total;
    if (currentLimit <= initialSize) return currentLimit + 12;
    return total;
  }
  if (remaining <= 18) return total;
  if (currentLimit <= initialSize) return currentLimit + 16;
  if (remaining <= 32) return total;
  return currentLimit + 28;
}

/** Safely highlight matched query text in direct search results (no HTML injection). */
function renderHighlightedMatch(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const idx = lowerText.indexOf(lowerQ);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark
        style={{
          backgroundColor: 'var(--accent-soft)',
          color: 'var(--accent-text)',
        }}
        className="rounded-[4px] px-0.5 font-semibold"
      >
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

function isNotFoundPath(): boolean {
  try {
    const p = window.location.pathname || '/';
    return p !== '/' && p !== '/index.html';
  } catch {
    return false;
  }
}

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
  const [showGuide, setShowGuide] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [autoFocusBudget, setAutoFocusBudget] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showImportHelper, setShowImportHelper] = useState(false);
  const [showReminders, setShowReminders] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showYearReview, setShowYearReview] = useState(false);
  const [yearReviewStep, setYearReviewStep] = useState(0);
  const [yearReviewHideAmounts, setYearReviewHideAmounts] = useState(false);
  const yearReviewSwipeRef = useRef<{ x: number; y: number } | null>(null);
  const [pendingReminderHighlightId, setPendingReminderHighlightId] = useState<string | null>(null);
  const [activeReminderHighlightId, setActiveReminderHighlightId] = useState<string | null>(null);
  const [reminderSavedBanner, setReminderSavedBanner] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>(() =>
    typeof window === 'undefined' ? [] : loadSearchHistory()
  );
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [forceReminderMode, setForceReminderMode] = useState(false);
  const [micHelpReason, setMicHelpReason] = useState<
    'permission' | 'no-mic' | 'unsupported' | 'muted' | 'error' | null
  >(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline'>('idle');
  const [pendingCloudMerge, setPendingCloudMerge] = useState<{
    user: User;
    cloudSettings: Partial<AppSettings> | null;
    cloudTransactions: Transaction[];
    cloudReminders: Reminder[];
  } | null>(null);
  const [cloudUploadText, setCloudUploadText] = useState<string | null>(null);
  const [safetySnapshots, setSafetySnapshots] = useState<SafetySnapshot[]>(() =>
    typeof window === 'undefined' ? [] : loadSafetySnapshots()
  );
  const [pendingQtyItem, setPendingQtyItem] = useState<{
    unitPrice: number;
    note: string;
    category: CategoryId;
    paymentMode?: Transaction['paymentMode'];
    date: string;
    rawText: string;
  } | null>(null);
  const [customQtyInput, setCustomQtyInput] = useState('');
  const [undoEdit, setUndoEdit] = useState<Transaction | null>(null);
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
  const [monthSlideDir, setMonthSlideDir] = useState<'prev' | 'next' | null>(null);
  const [listSlideDir, setListSlideDir] = useState<'prev' | 'next' | 'none'>('none');
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [selectedPills, setSelectedPills] = useState<string[]>([]);
  const [includedCategories, setIncludedCategories] = useState<CategoryId[]>([]);
  const [excludedCategories, setExcludedCategories] = useState<CategoryId[]>([]);
  const [showCategoryFilterSheet, setShowCategoryFilterSheet] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [filterEdgeFade, setFilterEdgeFade] = useState({ left: false, right: false });
  const [highlightSetting, setHighlightSetting] = useState<SettingSearchId | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [highlightedReason, setHighlightedReason] = useState<'added' | 'updated'>('added');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);
  const [relatedLimit, setRelatedLimit] = useState<number>(RELATED_PAGE_SIZE);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [overrideOrbState, setOverrideOrbState] = useState<'idle' | 'processing' | 'success'>('idle');
  const [statusHint, setStatusHint] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'restoring' | 'clearing' | null>(null);
  useBodyScrollLock(
    Boolean(
      pendingCloudMerge ||
        pendingQtyItem ||
        showExportConfirm ||
        pendingRestore ||
        duplicateCandidate ||
        busyAction
    )
  );
  const [dockClearance, setDockClearance] = useState(156);
  const handleDockHeightChange = useCallback((heightPx: number) => {
    setDockClearance(heightPx > 0 ? heightPx : 0);
  }, []);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [queueFlushTick, setQueueFlushTick] = useState(0);

  const stateRef = useRef(state);
  const manualDraftRef = useRef(manualDraft);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const successTimerRef = useRef<number | null>(null);
  const processTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const busyTimerRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);
  const listSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const rowNodesRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const scrollTimerRef = useRef<number | null>(null);
  const personalizeBannerTimerRef = useRef<number | null>(null);
  const returnToRemindersRef = useRef(false);
  const returnToSettingsRef = useRef(false);
  const reminderBannerTimerRef = useRef<number | null>(null);
  const reminderHighlightTimerRef = useRef<number | null>(null);
  const pendingCloudUpsertsRef = useRef<Map<string, Transaction>>(new Map());
  const pendingCloudDeletesRef = useRef<Set<string>>(new Set());
  const pendingCloudRemUpsertsRef = useRef<Map<string, Reminder>>(new Map());
  const pendingCloudRemDeletesRef = useRef<Set<string>>(new Set());
  const pendingSettingsSyncRef = useRef<AppSettings | null>(null);
  const mergeFileInputRef = useRef<HTMLInputElement | null>(null);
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
  const settingsSyncTimerRef = useRef<number | null>(null);
  const editUndoTimerRef = useRef<number | null>(null);
  const userRef = useRef<User | null>(null);
  const cloudInitializedUidRef = useRef<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const lastBackPressRef = useRef<number>(0);
  const closeTopLayerRef = useRef<() => boolean>(() => false);

  const currentMonth = getMonthPrefix();
  const seasonalTheme = useMemo(
    () =>
      resolveSeasonalTheme(
        new Date(),
        typeof window !== 'undefined' ? window.location.search : ''
      ),
    []
  );
  const reviewWindowOpen = useMemo(() => isYearInReviewWindow(new Date()), []);
  const reviewYear = useMemo(() => {
    const now = new Date();
    return now.getMonth() === 0 && now.getDate() <= 15
      ? now.getFullYear() - 1
      : now.getFullYear();
  }, []);
  const regionalGreeting = useMemo(
    () => resolveRegionalGreeting(new Date(), state.settings.currency, seasonalTheme),
    [state.settings.currency, seasonalTheme]
  );
  const yearInReviewData = useMemo(() => {
    const prefix = `${reviewYear}-`;
    const txs = state.transactions.filter((tx) => tx.date.startsWith(prefix));
    if (txs.length === 0) return null;
    let totalSpent = 0;
    const catTotals = new Map<CategoryId, number>();
    const monthTotals = new Map<string, number>();
    const dayTotals = new Map<string, number>();
    const itemStats = new Map<
      string,
      { note: string; count: number; total: number; category: CategoryId; lastDate: string }
    >();

    for (const tx of txs) {
      totalSpent += tx.amount;
      catTotals.set(tx.category, (catTotals.get(tx.category) ?? 0) + tx.amount);
      const mp = tx.date.slice(0, 7);
      monthTotals.set(mp, (monthTotals.get(mp) ?? 0) + tx.amount);
      dayTotals.set(tx.date, (dayTotals.get(tx.date) ?? 0) + tx.amount);
      const key = tx.note.trim().toLowerCase();
      if (key) {
        const prev = itemStats.get(key);
        if (prev) {
          prev.count += 1;
          prev.total += tx.amount;
          if (tx.date > prev.lastDate) prev.lastDate = tx.date;
        } else {
          itemStats.set(key, {
            note: tx.note.trim(),
            count: 1,
            total: tx.amount,
            category: tx.category,
            lastDate: tx.date,
          });
        }
      }
    }

    const activeMonths = Math.max(1, monthTotals.size);
    const isSingleMonth = monthTotals.size === 1;
    const onlyMonthPrefix = Array.from(monthTotals.keys())[0] ?? `${reviewYear}-01`;
    const singleMonthLabel = formatMonthLabel(onlyMonthPrefix);
    const todayNow = new Date();
    const daysElapsedInMonth =
      onlyMonthPrefix === getMonthPrefix(todayNow)
        ? Math.max(1, todayNow.getDate())
        : new Date(
            Number(onlyMonthPrefix.slice(0, 4)),
            Number(onlyMonthPrefix.slice(5, 7)),
            0
          ).getDate();
    const dailyAvg = totalSpent / Math.max(1, daysElapsedInMonth);
    const monthlyAvg = totalSpent / activeMonths;

    const sortedCategories = Array.from(catTotals.entries())
      .map(([id, total]) => ({
        id,
        total,
        pct: totalSpent > 0 ? Math.round((total / totalSpent) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
    const topCategory = sortedCategories[0] ?? null;
    const topCategories = sortedCategories.slice(0, 4);

    let highestDay: { date: string; total: number } | null = null;
    for (const [dateStr, total] of dayTotals.entries()) {
      if (!highestDay || total > highestDay.total) {
        highestDay = { date: dateStr, total };
      }
    }

    let biggestMonth: { prefix: string; label: string; total: number } | null = null;
    let calmestMonth: { prefix: string; label: string; total: number } | null = null;
    if (!isSingleMonth) {
      for (const [mp, total] of monthTotals.entries()) {
        if (!biggestMonth || total > biggestMonth.total) {
          biggestMonth = { prefix: mp, label: formatMonthLabel(mp), total };
        }
        if (!calmestMonth || total < calmestMonth.total) {
          calmestMonth = { prefix: mp, label: formatMonthLabel(mp), total };
        }
      }
    }

    const allItems = Array.from(itemStats.values());
    const repeatedItems = allItems
      .filter((item) => item.count >= 2)
      .sort((a, b) => b.count - a.count || b.total - a.total)
      .slice(0, 3);
    const biggestItems = [...txs]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3)
      .map((tx) => ({ note: tx.note, total: tx.amount, date: tx.date, category: tx.category }));

    return {
      year: reviewYear,
      totalSpent,
      entryCount: txs.length,
      activeMonths,
      isSingleMonth,
      onlyMonthPrefix,
      singleMonthLabel,
      dailyAvg,
      monthlyAvg,
      categoriesUsed: sortedCategories.length,
      highestDay,
      topCategory,
      topCategories,
      biggestMonth,
      calmestMonth,
      repeatedItems,
      biggestItems,
    };
  }, [reviewYear, state.transactions]);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (seasonalTheme.isPreview) return true;
    try {
      return sessionStorage.getItem('kharcha_splash_seen') !== '1';
    } catch {
      return false;
    }
  });
  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
    try {
      sessionStorage.setItem('kharcha_splash_seen', '1');
    } catch {
      // Ignore storage errors in private mode
    }
  }, []);
  const pendingVoice = voiceQueue[voiceQueueIndex] ?? null;
  const lang = state.settings.language ?? 'en';

  // Keep <html> theme, language, and RTL direction (Urdu) synced globally for portals, Splash & ErrorBoundary
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = state.settings.accentTheme ?? 'amber';
    root.lang = lang;
    root.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang, state.settings.accentTheme]);

  const persistPendingQueue = useCallback(() => {
    const uid = userRef.current?.uid;
    if (!uid) return;
    saveOfflineQueue({
      uid,
      upsertTxs: Array.from(pendingCloudUpsertsRef.current.values()),
      deleteTxIds: Array.from(pendingCloudDeletesRef.current.values()),
      upsertRems: Array.from(pendingCloudRemUpsertsRef.current.values()),
      deleteRemIds: Array.from(pendingCloudRemDeletesRef.current.values()),
      pendingSettings: pendingSettingsSyncRef.current,
    });
  }, []);

  useEffect(() => {
    return initAdaptiveMotion();
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setQueueFlushTick((n) => n + 1);
    };
    const onOffline = () => setIsOnline(false);
    const onVisible = () => {
      if (!document.hidden && navigator.onLine) {
        setQueueFlushTick((n) => n + 1);
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    stateRef.current = state;
    setSoundEnabled(state.settings.soundEnabled);
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    manualDraftRef.current = manualDraft;
  }, [manualDraft]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Startup Firestore connectivity check & Auth state listener (optional Google Sign-in)
  useEffect(() => {
    void testConnection();
    void completeRedirectSignIn()
      .then((redirectUser) => {
        if (redirectUser) {
          setAuthError(null);
          showHint('Signed in — syncing your expenses!', 2400);
        }
      })
      .catch((err) => {
        const msg = getReadableAuthError(err);
        setAuthError(msg);
        setShowSettings(true);
      });
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) setAuthError(null);
      if (!nextUser) {
        cloudInitializedUidRef.current = null;
        setSyncStatus('idle');
        return;
      }
      if (cloudInitializedUidRef.current === nextUser.uid) return;
      cloudInitializedUidRef.current = nextUser.uid;
      // Hydrate any persisted offline changes saved before a reload/close
      const savedQueue = loadOfflineQueue(nextUser.uid);
      if (savedQueue.upsertTxs.length > 0) {
        savedQueue.upsertTxs.forEach((tx) => pendingCloudUpsertsRef.current.set(tx.id, tx));
      }
      if (savedQueue.deleteTxIds.length > 0) {
        savedQueue.deleteTxIds.forEach((id) => pendingCloudDeletesRef.current.add(id));
      }
      if (savedQueue.upsertRems.length > 0) {
        savedQueue.upsertRems.forEach((r) => pendingCloudRemUpsertsRef.current.set(r.id, r));
      }
      if (savedQueue.deleteRemIds.length > 0) {
        savedQueue.deleteRemIds.forEach((id) => pendingCloudRemDeletesRef.current.add(id));
      }
      if (savedQueue.pendingSettings) {
        pendingSettingsSyncRef.current = savedQueue.pendingSettings;
      }
      const hasQueuedWork =
        pendingCloudUpsertsRef.current.size > 0 ||
        pendingCloudDeletesRef.current.size > 0 ||
        pendingCloudRemUpsertsRef.current.size > 0 ||
        pendingCloudRemDeletesRef.current.size > 0 ||
        Boolean(pendingSettingsSyncRef.current);

      const applyPendingToTxs = (cloudList: Transaction[]) => {
        const merged = new Map<string, Transaction>();
        for (const tx of cloudList) {
          if (!pendingCloudDeletesRef.current.has(tx.id)) merged.set(tx.id, tx);
        }
        for (const [id, localTx] of pendingCloudUpsertsRef.current.entries()) {
          if (!pendingCloudDeletesRef.current.has(id)) merged.set(id, localTx);
        }
        return Array.from(merged.values()).sort(
          (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
        );
      };

      const applyPendingToRems = (cloudList: Reminder[]) => {
        const merged = new Map<string, Reminder>();
        for (const r of cloudList) {
          if (!pendingCloudRemDeletesRef.current.has(r.id)) merged.set(r.id, r);
        }
        for (const [id, localRem] of pendingCloudRemUpsertsRef.current.entries()) {
          if (!pendingCloudRemDeletesRef.current.has(id)) merged.set(id, localRem);
        }
        return Array.from(merged.values()).sort(
          (a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt
        );
      };

      setSyncStatus('syncing');
      try {
        const snap = await fetchCloudSnapshot(nextUser.uid);
        if (hasQueuedWork) {
          setState((prev) => ({
            ...prev,
            transactions: applyPendingToTxs(snap.transactions),
            reminders: applyPendingToRems(snap.reminders),
            settings: mergeSafeSettings(prev.settings, pendingSettingsSyncRef.current ?? snap.settings),
            isDemo: false,
          }));
          setQueueFlushTick((n) => n + 1);
          setSyncStatus(navigator.onLine ? 'syncing' : 'offline');
          return;
        }
        const localIsReal =
          !stateRef.current.isDemo &&
          (stateRef.current.transactions.length > 0 ||
            (stateRef.current.reminders?.length ?? 0) > 0);
        const cloudHasData = snap.transactions.length > 0 || snap.reminders.length > 0;

        if (localIsReal && cloudHasData) {
          const txSig = (list: Transaction[]) =>
            list
              .map(
                (t) =>
                  `${t.date}|${Math.round(t.amount * 100)}|${t.category}|${t.note.trim().toLowerCase()}`
              )
              .sort()
              .join(';;');
          const remSig = (list: Reminder[]) =>
            list
              .map(
                (r) =>
                  `${r.id}|${r.dueDate}|${Math.round(r.amount * 100)}|${r.note.trim().toLowerCase()}|${r.repeat}|${r.paused ? 1 : 0}`
              )
              .sort()
              .join(';;');
          const sameData =
            txSig(stateRef.current.transactions) === txSig(snap.transactions) &&
            remSig(stateRef.current.reminders ?? []) === remSig(snap.reminders);

          if (sameData) {
            setState((prev) => ({
              ...prev,
              transactions: snap.transactions,
              reminders: snap.reminders,
              settings: mergeSafeSettings(prev.settings, snap.settings),
              isDemo: false,
            }));
            setSyncStatus('synced');
          } else {
            // Ask user clearly: Merge both, Use cloud only, or Import backup file
            setPendingCloudMerge({
              user: nextUser,
              cloudSettings: snap.settings,
              cloudTransactions: snap.transactions,
              cloudReminders: snap.reminders,
            });
            setSyncStatus('synced');
          }
        } else if (cloudHasData) {
          // Empty or sample local -> auto-load cloud immediately (including exact categories & reminders)
          setState((prev) => ({
            ...prev,
            transactions: snap.transactions,
            reminders: snap.reminders,
            settings: mergeSafeSettings(prev.settings, snap.settings),
            isDemo: false,
          }));
          setSyncStatus('synced');
        } else if (localIsReal) {
          // Cloud empty, real local entries exist -> upload safely to user's private cloud
          setCloudUploadText(`Syncing ${stateRef.current.transactions.length} entries to Google…`);
          await saveUserProfileToCloud(nextUser, stateRef.current.settings);
          await batchUploadExpensesToCloud(
            nextUser.uid,
            stateRef.current.transactions,
            (done, total) => setCloudUploadText(`Syncing ${done}/${total} entries to Google…`)
          );
          if ((stateRef.current.reminders?.length ?? 0) > 0) {
            await batchUploadRemindersToCloud(nextUser.uid, stateRef.current.reminders ?? []);
          }
          setCloudUploadText(null);
          setSyncStatus('synced');
        } else {
          // Both empty/sample -> save initial profile settings
          await saveUserProfileToCloud(nextUser, stateRef.current.settings);
          setSyncStatus('synced');
        }
      } catch {
        setCloudUploadText(null);
        setSyncStatus(navigator.onLine ? 'idle' : 'offline');
      }
    });
    return unsub;
  }, []);

  // Re-upload pending local changes whenever internet returns
  useEffect(() => {
    if (!authReady || !user || !isOnline || pendingCloudMerge) return;
    const uid = user.uid;
    const pendingTxs = Array.from(pendingCloudUpsertsRef.current.values());
    const pendingDelTxs = Array.from(pendingCloudDeletesRef.current.values());
    const pendingRems = Array.from(pendingCloudRemUpsertsRef.current.values());
    const pendingDelRems = Array.from(pendingCloudRemDeletesRef.current.values());
    const pendingSettings = pendingSettingsSyncRef.current;

    if (
      pendingTxs.length === 0 &&
      pendingDelTxs.length === 0 &&
      pendingRems.length === 0 &&
      pendingDelRems.length === 0 &&
      !pendingSettings
    ) {
      return;
    }

    void (async () => {
      try {
        if (pendingSettings) {
          await saveUserProfileToCloud(user, pendingSettings);
          if (pendingSettingsSyncRef.current === pendingSettings) {
            pendingSettingsSyncRef.current = null;
          }
        }
        if (pendingTxs.length > 0) {
          await batchUploadExpensesToCloud(uid, pendingTxs);
          pendingTxs.forEach((tx) => pendingCloudUpsertsRef.current.delete(tx.id));
        }
        for (const id of pendingDelTxs) {
          await deleteExpenseInCloud(uid, id);
          pendingCloudDeletesRef.current.delete(id);
        }
        if (pendingRems.length > 0) {
          await batchUploadRemindersToCloud(uid, pendingRems);
          pendingRems.forEach((r) => pendingCloudRemUpsertsRef.current.delete(r.id));
        }
        for (const id of pendingDelRems) {
          await deleteReminderInCloud(uid, id);
          pendingCloudRemDeletesRef.current.delete(id);
        }
        persistPendingQueue();
        setSyncStatus('synced');
      } catch {
        persistPendingQueue();
        setSyncStatus('offline');
      }
    })();
  }, [authReady, isOnline, pendingCloudMerge, persistPendingQueue, queueFlushTick, user]);

  // Simultaneous real-time mobile <-> laptop expense & reminder sync (protects in-flight local writes!)
  useEffect(() => {
    if (!authReady || !user || pendingCloudMerge) return;
    if (!isOnline) {
      setSyncStatus('offline');
      return;
    }
    const uid = user.uid;
    const unsubExpenses = subscribeToCloudExpenses(
      uid,
      (cloudTxs, meta) => {
        setSyncStatus(meta.fromCache && !navigator.onLine ? 'offline' : 'synced');
        // Never wipe local entries from an empty offline cache
        if (cloudTxs.length === 0 && meta.fromCache) return;

        // Reconcile cloud snapshot while preserving any pending/unsynced local writes and honoring pending deletes
        const pendingUpserts = pendingCloudUpsertsRef.current;
        const pendingDeletes = pendingCloudDeletesRef.current;
        const mergedMap = new Map<string, Transaction>();
        for (const tx of cloudTxs) {
          if (!pendingDeletes.has(tx.id)) {
            mergedMap.set(tx.id, tx);
          }
        }
        for (const [id, localTx] of pendingUpserts.entries()) {
          if (!pendingDeletes.has(id)) {
            mergedMap.set(id, localTx);
          }
        }
        const reconciled = Array.from(mergedMap.values()).sort(
          (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
        );

        setState((prev) => {
          const sameLen = prev.transactions.length === reconciled.length && !prev.isDemo;
          if (sameLen) {
            const sig = (list: Transaction[]) =>
              list
                .map(
                  (t) =>
                    `${t.id}:${t.amount}:${t.note}:${t.category}:${t.date}:${t.paymentMode ?? ''}`
                )
                .sort()
                .join('|');
            if (sig(prev.transactions) === sig(reconciled)) return prev;
          }
          return {
            ...prev,
            transactions: reconciled,
            isDemo: false,
          };
        });
      },
      () => {
        setSyncStatus('offline');
      }
    );
    const unsubReminders = subscribeToCloudReminders(
      uid,
      (cloudRems, meta) => {
        if (cloudRems.length === 0 && meta.fromCache) return;
        const pendingUpserts = pendingCloudRemUpsertsRef.current;
        const pendingDeletes = pendingCloudRemDeletesRef.current;
        const mergedMap = new Map<string, Reminder>();
        for (const r of cloudRems) {
          if (!pendingDeletes.has(r.id)) {
            mergedMap.set(r.id, r);
          }
        }
        for (const [id, localRem] of pendingUpserts.entries()) {
          if (!pendingDeletes.has(id)) {
            mergedMap.set(id, localRem);
          }
        }
        const reconciled = Array.from(mergedMap.values()).sort(
          (a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt
        );
        setState((prev) => {
          const cur = prev.reminders ?? [];
          const sig = (list: Reminder[]) =>
            list
              .map(
                (r) =>
                  `${r.id}:${r.note}:${r.amount}:${r.category}:${r.dueDate}:${r.repeat}:${r.paused ? 1 : 0}:${r.lastHandledDate ?? ''}`
              )
              .sort()
              .join('|');
          if (sig(cur) === sig(reconciled)) return prev;
          return { ...prev, reminders: reconciled };
        });
      },
      () => {
        // Quietly keep local reminders if rules/network unavailable
      }
    );
    return () => {
      unsubExpenses();
      unsubReminders();
    };
  }, [authReady, isOnline, pendingCloudMerge, user]);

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
    (msg: string, isIncome = false, holdMs = 950) => {
      setOverrideOrbState('success');
      playSaveSuccessChime(isIncome);
      triggerHaptic([12, 26, 12]);
      showHint(msg, Math.max(3000, holdMs + 1000));
      if (successTimerRef.current !== null) {
        window.clearTimeout(successTimerRef.current);
      }
      successTimerRef.current = window.setTimeout(() => {
        setOverrideOrbState('idle');
      }, holdMs);
    },
    [showHint]
  );

  const highlightNewEntry = useCallback(
    (id: string, reason: 'added' | 'updated' = 'added', targetDateISO?: string) => {
      setActiveFilter('All');
      setSelectedPills([]);
      setSearchQuery('');
      setSelectedMonth(targetDateISO ? targetDateISO.slice(0, 7) : getMonthPrefix());
      setVisibleLimit(PAGE_SIZE);
      setHighlightedReason(reason);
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
    },
    []
  );

  const triggerReminderSavedFeedback = useCallback((rem: Reminder, label: string) => {
    setPendingReminderHighlightId(rem.id);
    setActiveReminderHighlightId(rem.id);
    setReminderSavedBanner({ id: rem.id, label });
    if (reminderBannerTimerRef.current !== null) {
      window.clearTimeout(reminderBannerTimerRef.current);
    }
    reminderBannerTimerRef.current = window.setTimeout(() => {
      reminderBannerTimerRef.current = null;
      setReminderSavedBanner(null);
    }, 6000);
    if (reminderHighlightTimerRef.current !== null) {
      window.clearTimeout(reminderHighlightTimerRef.current);
    }
    reminderHighlightTimerRef.current = window.setTimeout(() => {
      reminderHighlightTimerRef.current = null;
      setActiveReminderHighlightId((cur) => (cur === rem.id ? null : cur));
    }, 10000);
  }, []);

  const openRemindersWithOptionalHighlight = useCallback((remId?: string) => {
    setShowSettings(false);
    setShowReminders(true);
    setReminderSavedBanner(null);
    if (remId) {
      setActiveReminderHighlightId(remId);
      setPendingReminderHighlightId(null);
      if (reminderHighlightTimerRef.current !== null) {
        window.clearTimeout(reminderHighlightTimerRef.current);
      }
      reminderHighlightTimerRef.current = window.setTimeout(() => {
        reminderHighlightTimerRef.current = null;
        setActiveReminderHighlightId((cur) => (cur === remId ? null : cur));
      }, 6000);
    } else if (pendingReminderHighlightId) {
      const targetId = pendingReminderHighlightId;
      setActiveReminderHighlightId(targetId);
      setPendingReminderHighlightId(null);
      if (reminderHighlightTimerRef.current !== null) {
        window.clearTimeout(reminderHighlightTimerRef.current);
      }
      reminderHighlightTimerRef.current = window.setTimeout(() => {
        reminderHighlightTimerRef.current = null;
        setActiveReminderHighlightId((cur) => (cur === targetId ? null : cur));
      }, 6000);
    }
  }, [pendingReminderHighlightId]);

  // Keep scroll steady when tapping Show more / Show all (stops focus-jump & anchoring snaps)
  const expandWithoutJump = useCallback(
    (apply: () => void, e?: React.MouseEvent<HTMLButtonElement>) => {
      const prevWindowY = typeof window !== 'undefined' ? window.scrollY : 0;
      const prevListTop = listScrollRef.current?.scrollTop ?? 0;
      e?.currentTarget.blur();
      apply();
      if (typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          if (Math.abs(window.scrollY - prevWindowY) > 4) {
            window.scrollTo({ top: prevWindowY, behavior: 'auto' });
          }
          const el = listScrollRef.current;
          if (el && Math.abs(el.scrollTop - prevListTop) > 4) {
            el.scrollTop = prevListTop;
          }
        });
      }
    },
    []
  );

  // Show a subtle "↑ Top" pill only after scrolling far down a long list
  useEffect(() => {
    const syncScrollTop = () => {
      const mobileY = typeof window !== 'undefined' ? window.scrollY : 0;
      const desktopY = listScrollRef.current?.scrollTop ?? 0;
      setShowScrollTop(mobileY > 520 || desktopY > 520);
    };
    const listEl = listScrollRef.current;
    window.addEventListener('scroll', syncScrollTop, { passive: true });
    listEl?.addEventListener('scroll', syncScrollTop, { passive: true });
    syncScrollTop();
    return () => {
      window.removeEventListener('scroll', syncScrollTop);
      listEl?.removeEventListener('scroll', syncScrollTop);
    };
  }, []);

  // Reset pagination whenever filter, selected pills, search, or month changes
  useEffect(() => {
    setVisibleLimit(searchQuery.trim() ? SEARCH_PAGE_SIZE : PAGE_SIZE);
    setRelatedLimit(RELATED_PAGE_SIZE);
  }, [activeFilter, searchQuery, selectedMonth, selectedPills]);

  // Smoothly scroll pill bar back to start when returning to "All" so "All" is never stuck half-clipped
  useEffect(() => {
    if (activeFilter === 'All' && selectedPills.length === 0 && !searchQuery.trim()) {
      filterStripRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
    }
  }, [activeFilter, searchQuery, selectedPills.length]);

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
    const toRestore = deletedStack;
    if (toRestore.length === 0) return;
    setDeletedStack([]);
    setState((cur) => {
      const existingIds = new Set(cur.transactions.map((t) => t.id));
      const restored = toRestore.filter((t) => !existingIds.has(t.id));
      return {
        ...cur,
        transactions: [...restored, ...cur.transactions],
      };
    });
    // Re-upload restored entries to Google Cloud so live sync never deletes them again
    toRestore.forEach((tx) => {
      pendingCloudDeletesRef.current.delete(tx.id);
      pendingCloudUpsertsRef.current.set(tx.id, tx);
    });
    persistPendingQueue();
    if (userRef.current) {
      const uid = userRef.current.uid;
      setSyncStatus('syncing');
      void batchUploadExpensesToCloud(uid, toRestore)
        .then(() => {
          toRestore.forEach((tx) => pendingCloudUpsertsRef.current.delete(tx.id));
          persistPendingQueue();
          setSyncStatus('synced');
        })
        .catch(() => setSyncStatus('offline'));
    }
    showHint(
      toRestore.length === 1
        ? `Restored ${toRestore[0].note}.`
        : `Restored ${toRestore.length} entries.`,
      2400
    );
  }, [deletedStack, persistPendingQueue, showHint]);

  const commitNewTransaction = useCallback(
    (payload: Omit<Transaction, 'id' | 'createdAt'>) => {
      const tx = createTransaction(payload);
      pendingCloudDeletesRef.current.delete(tx.id);
      pendingCloudUpsertsRef.current.set(tx.id, tx);
      persistPendingQueue();
      setState((prev) => ({
        ...prev,
        isDemo: false,
        transactions: prev.isDemo ? [tx] : [tx, ...prev.transactions],
      }));
      if (userRef.current) {
        setSyncStatus('syncing');
        void upsertExpenseInCloud(userRef.current.uid, tx)
          .then(() => {
            pendingCloudUpsertsRef.current.delete(tx.id);
            persistPendingQueue();
            setSyncStatus('synced');
          })
          .catch(() => {
            setSyncStatus('offline');
          });
      }
      highlightNewEntry(tx.id, 'added', tx.date);
      const formattedAmt = formatMoney(tx.amount, stateRef.current.settings.currency, {
        compact: true,
      });
      const isBackdated = tx.date !== toLocalDateISO();
      flashSuccess(
        isBackdated
          ? `Saved ${tx.note} · ${formattedAmt} (${formatReadableDate(tx.date)})`
          : `Saved ${tx.note} · ${formattedAmt}`,
        tx.type === 'income'
      );
      if (stateRef.current.settings.voiceRepliesEnabled ?? true) {
        speakText(
          `Saved ${tx.note}, ${formattedAmt}.`,
          stateRef.current.settings.language ?? 'en',
          stateRef.current.settings.currency
        );
      }
    },
    [flashSuccess, highlightNewEntry, persistPendingQueue]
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
        // Detect future date / monthly recurring voice input before saving as today's expense
        const futureCue = detectFutureOrRecurringCue(cleaned);
        if (futureCue) {
          const parsedForReminder = parseVoiceInput(
            futureCue.cleanedText,
            stateRef.current.settings.currency,
            stateRef.current.transactions
          );
          if (
            parsedForReminder.kind === 'transaction' &&
            parsedForReminder.data.amount > 0
          ) {
            const newRem: Reminder = {
              id: makeReminderId(),
              note: (parsedForReminder.data.note || parsedForReminder.data.category).slice(0, 60),
              amount: Math.abs(parsedForReminder.data.amount),
              category:
                parsedForReminder.data.category === 'Income'
                  ? 'Other'
                  : parsedForReminder.data.category,
              dueDate: futureCue.dueDate,
              anchorDay: futureCue.anchorDay,
              repeat: futureCue.repeat,
              paused: false,
              createdAt: Date.now(),
            };
            pendingCloudRemDeletesRef.current.delete(newRem.id);
            pendingCloudRemUpsertsRef.current.set(newRem.id, newRem);
            persistPendingQueue();
            setState((prev) => ({
              ...prev,
              reminders: [...(prev.reminders ?? []), newRem].sort(
                (a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt
              ),
            }));
            if (userRef.current) {
              void upsertReminderInCloud(userRef.current.uid, newRem)
                .then(() => {
                  pendingCloudRemUpsertsRef.current.delete(newRem.id);
                  persistPendingQueue();
                })
                .catch(() => setSyncStatus('offline'));
            }
            const label = formatReminderDateLabel(newRem.dueDate);
            const msg = `Saved to Reminders: ${newRem.note} (${isRecurringRepeat(newRem.repeat) ? `${getRepeatLabel(newRem.repeat)} · ` : ''}${label})`;
            triggerReminderSavedFeedback(newRem, msg);
            flashSuccess(msg, false, 1900);
            if (stateRef.current.settings.voiceRepliesEnabled ?? true) {
              speakText(
                `Reminder set for ${newRem.note}, ${label}.`,
                stateRef.current.settings.language,
                stateRef.current.settings.currency
              );
            }
            return;
          }
        }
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
          pendingCloudUpsertsRef.current.delete(target.id);
          pendingCloudDeletesRef.current.add(target.id);
          persistPendingQueue();
          setState((prev) => ({
            ...prev,
            transactions: prev.transactions.filter((t) => t.id !== target.id),
          }));
          if (userRef.current) {
            void deleteExpenseInCloud(userRef.current.uid, target.id)
              .then(() => {
                pendingCloudDeletesRef.current.delete(target.id);
                persistPendingQueue();
              })
              .catch(() => setSyncStatus('offline'));
          }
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
          const updated = { ...target, amount: result.amount };
          pendingCloudDeletesRef.current.delete(target.id);
          pendingCloudUpsertsRef.current.set(target.id, updated);
          persistPendingQueue();
          setState((prev) => ({
            ...prev,
            transactions: prev.transactions.map((t) => (t.id === target.id ? updated : t)),
          }));
          if (userRef.current) {
            void upsertExpenseInCloud(userRef.current.uid, updated)
              .then(() => {
                pendingCloudUpsertsRef.current.delete(target.id);
                persistPendingQueue();
              })
              .catch(() => setSyncStatus('offline'));
          }
          highlightNewEntry(target.id, 'updated', updated.date);
          flashSuccess(
            `Updated ${target.note} to ${formatMoney(result.amount, stateRef.current.settings.currency, { compact: true })}`,
            false
          );
          return;
        }

        if (result.kind === 'transactions') {
          setOverrideOrbState('idle');
          setVoiceQueue(result.items);
          setVoiceQueueIndex(0);
          return;
        }

        if (result.kind === 'needs_quantity') {
          setOverrideOrbState('idle');
          setCustomQtyInput('');
          setPendingQtyItem({
            unitPrice: result.unitPrice,
            note: result.note,
            category: result.category,
            paymentMode: result.paymentMode,
            date: result.date,
            rawText: result.rawText,
          });
          return;
        }

        if (result.kind === 'transaction') {
          setOverrideOrbState('idle');
          setVoiceQueue([result.data]);
          setVoiceQueueIndex(0);
          return;
        }

        // Check local zero-API in-app Q&A & calm wise voice replies!
        const liveStats = computeDashboardStats(
          stateRef.current.transactions,
          stateRef.current.settings.monthlyBudget,
          getMonthPrefix()
        );
        const qa = tryAnswerInAppQuestion(
          cleaned,
          {
            spentToday: liveStats.spentToday,
            spentThisMonth: liveStats.spentThisMonth,
            monthlyBudget: stateRef.current.settings.monthlyBudget,
            remainingBalance: liveStats.remainingBalance,
            daysLeft: liveStats.daysLeft,
            breakdown: liveStats.breakdown,
          },
          stateRef.current.transactions,
          stateRef.current.settings.currency
        );
        setOverrideOrbState('idle');
        if (qa) {
          if (qa.shouldExpandSummary) {
            setMobileSummaryExpanded(true);
          }
          if (qa.searchQueryToApply) {
            setActiveFilter('All');
            setSelectedPills([]);
            setSearchQuery(qa.searchQueryToApply);
          }
          showHint(qa.answer, 4800);
          if (stateRef.current.settings.voiceRepliesEnabled ?? true) {
            speakText(
              qa.answer,
              stateRef.current.settings.language ?? 'en',
              stateRef.current.settings.currency
            );
          }
          return;
        }

        showHint('Try saying “Tea 20” or “What is my monthly spend?”.', 3800);
      }, 200);
    },
    [flashSuccess, highlightNewEntry, queueDeletedEntries, showHint]
  );

  const voice = useVoiceRecognition({
    currencyCode: state.settings.currency,
    language: lang,
    onFinalTranscript: processTranscript,
    onNoSpeech: () => {
      setOverrideOrbState('idle');
      showHint("Didn't hear anything — tap the mic or type below.", 3000);
    },
    onUnavailable: (reason, message) => {
      setOverrideOrbState('idle');
      showHint(message, 3600);
      if (reason === 'permission' || reason === 'no-mic' || reason === 'unsupported') {
        setMicHelpReason(reason);
      } else {
        window.setTimeout(() => {
          if (!manualDraftRef.current) {
            setManualDraft({});
          }
        }, 320);
      }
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
    if (shouldAutoListen && !autoListenAttemptedRef.current) {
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
  }, [state.settings.autoListenOnOpen]);

  // Show 3-step quick guide once ever for brand-new users
  useEffect(() => {
    if (guideCheckedRef.current) return;
    guideCheckedRef.current = true;
    if (
      !stateRef.current.settings.hasSeenGuide &&
      !launchedFromShortcutRef.current &&
      !stateRef.current.settings.autoListenOnOpen
    ) {
      const t = window.setTimeout(() => setShowGuide(true), 240);
      return () => window.clearTimeout(t);
    }
  }, []);

  // Escape & phone Back button close open overlays/search first, then require double-tap to exit
  const closeTopLayer = useCallback((): boolean => {
    if (showGuide) {
      setShowGuide(false);
      setState((prev) => ({ ...prev, settings: { ...prev.settings, hasSeenGuide: true } }));
      return true;
    }
    if (pendingQtyItem) {
      setPendingQtyItem(null);
      return true;
    }
    if (pendingRestore) {
      setPendingRestore(null);
      return true;
    }
    if (duplicateCandidate) {
      setDuplicateCandidate(null);
      return true;
    }
    if (showExportConfirm) {
      setShowExportConfirm(false);
      return true;
    }
    if (pendingVoice) {
      setVoiceQueue([]);
      setVoiceQueueIndex(0);
      return true;
    }
    if (manualDraft || editingReminder) {
      const shouldReturn = returnToRemindersRef.current;
      returnToRemindersRef.current = false;
      setManualDraft(null);
      setEditingReminder(null);
      setForceReminderMode(false);
      if (shouldReturn) setShowReminders(true);
      return true;
    }
    if (showYearReview) {
      setShowYearReview(false);
      return true;
    }
    if (showVersionHistory) {
      setShowVersionHistory(false);
      if (returnToSettingsRef.current) {
        returnToSettingsRef.current = false;
        setShowSettings(true);
      }
      return true;
    }
    if (micHelpReason) {
      setMicHelpReason(null);
      if (returnToSettingsRef.current) {
        returnToSettingsRef.current = false;
        setShowSettings(true);
      }
      return true;
    }
    if (showReminders) {
      setShowReminders(false);
      if (returnToSettingsRef.current) {
        returnToSettingsRef.current = false;
        setShowSettings(true);
      }
      return true;
    }
    if (showImportHelper) {
      setShowImportHelper(false);
      if (returnToSettingsRef.current) {
        returnToSettingsRef.current = false;
        setShowSettings(true);
      }
      return true;
    }
    if (showPrivacy) {
      setShowPrivacy(false);
      if (returnToSettingsRef.current) {
        returnToSettingsRef.current = false;
        setShowSettings(true);
      }
      return true;
    }
    if (showFeedback) {
      setShowFeedback(false);
      if (returnToSettingsRef.current) {
        returnToSettingsRef.current = false;
        setShowSettings(true);
      }
      return true;
    }
    if (showSettings) {
      returnToSettingsRef.current = false;
      setShowSettings(false);
      return true;
    }
    if (showOnboarding) {
      setShowOnboarding(false);
      return true;
    }
    if (selectMode) {
      setSelectMode(false);
      setSelectedIds([]);
      return true;
    }
    if (searchFocused || searchQuery.trim()) {
      searchInputRef.current?.blur();
      setSearchFocused(false);
      setSearchQuery('');
      return true;
    }
    if (activeFilter !== 'All' || selectedPills.length > 0) {
      setActiveFilter('All');
      setSelectedPills([]);
      return true;
    }
    return false;
  }, [
    activeFilter,
    duplicateCandidate,
    editingReminder,
    manualDraft,
    micHelpReason,
    pendingQtyItem,
    pendingRestore,
    pendingVoice,
    searchFocused,
    searchQuery,
    selectedPills.length,
    selectMode,
    showExportConfirm,
    showFeedback,
    showGuide,
    showOnboarding,
    showImportHelper,
    showPrivacy,
    showReminders,
    showSettings,
    showVersionHistory,
    showYearReview,
  ]);

  useEffect(() => {
    closeTopLayerRef.current = closeTopLayer;
  }, [closeTopLayer]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      closeTopLayer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeTopLayer]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.history?.pushState) return;
    try {
      window.history.pushState({ kharchaGuard: true }, '', window.location.href);
    } catch {
      return;
    }
    const onPopState = () => {
      if (closeTopLayerRef.current()) {
        try {
          window.history.pushState({ kharchaGuard: true }, '', window.location.href);
        } catch {
          // Ignore restricted history APIs
        }
        return;
      }
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        return;
      }
      lastBackPressRef.current = now;
      showHint('Press back again to exit', 2000);
      try {
        window.history.pushState({ kharchaGuard: true }, '', window.location.href);
      } catch {
        // Ignore restricted history APIs
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [showHint]);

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
        ...(entry.memo ? { memo: entry.memo } : {}),
        date: entry.date,
      });
    },
    [advanceVoiceQueue, saveOrGuardDuplicate]
  );

  const handleSaveManual = useCallback(
    (payload: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => {
      setManualDraft(null);
      if (existingId) {
        const previous = stateRef.current.transactions.find((t) => t.id === existingId) ?? null;
        const mergeUpdated = (t: Transaction): Transaction => {
          const next: Transaction = { ...t, ...payload };
          if (!payload.memo) delete next.memo;
          return next;
        };
        const updatedTx = previous ? mergeUpdated(previous) : null;
        setState((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === existingId ? mergeUpdated(t) : t
          ),
        }));
        if (updatedTx && userRef.current) {
          pendingCloudUpsertsRef.current.set(updatedTx.id, updatedTx);
          persistPendingQueue();
          void upsertExpenseInCloud(userRef.current.uid, updatedTx)
            .then(() => {
              pendingCloudUpsertsRef.current.delete(updatedTx.id);
              persistPendingQueue();
            })
            .catch(() => setSyncStatus('offline'));
        }
        if (previous) {
          if (editUndoTimerRef.current !== null) window.clearTimeout(editUndoTimerRef.current);
          setUndoEdit(previous);
          editUndoTimerRef.current = window.setTimeout(() => {
            setUndoEdit(null);
          }, UNDO_WINDOW_MS);
        }
        highlightNewEntry(existingId, 'updated', payload.date);
        flashSuccess('Entry updated', false);
        return;
      }
      saveOrGuardDuplicate(payload);
    },
    [flashSuccess, highlightNewEntry, persistPendingQueue, saveOrGuardDuplicate]
  );

  const handleDeleteEntry = useCallback(
    (id: string) => {
      const target = stateRef.current.transactions.find((t) => t.id === id) ?? null;
      setManualDraft(null);
      pendingCloudUpsertsRef.current.delete(id);
      pendingCloudDeletesRef.current.add(id);
      persistPendingQueue();
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      if (userRef.current) {
        void deleteExpenseInCloud(userRef.current.uid, id)
          .then(() => {
            pendingCloudDeletesRef.current.delete(id);
            persistPendingQueue();
          })
          .catch(() => setSyncStatus('offline'));
      }
      if (target) queueDeletedEntries([target]);
      playUndoChime();
      triggerHaptic(10);
    },
    [persistPendingQueue, queueDeletedEntries]
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    const removed = stateRef.current.transactions.filter((t) => idSet.has(t.id));
    removed.forEach((tx) => {
      pendingCloudUpsertsRef.current.delete(tx.id);
      pendingCloudDeletesRef.current.add(tx.id);
    });
    persistPendingQueue();
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => !idSet.has(t.id)),
    }));
    if (userRef.current) {
      const uid = userRef.current.uid;
      removed.forEach((tx) => {
        void deleteExpenseInCloud(uid, tx.id)
          .then(() => {
            pendingCloudDeletesRef.current.delete(tx.id);
            persistPendingQueue();
          })
          .catch(() => setSyncStatus('offline'));
      });
    }
    setSelectMode(false);
    setSelectedIds([]);
    queueDeletedEntries(removed);
    playUndoChime();
    triggerHaptic(12);
  }, [persistPendingQueue, queueDeletedEntries, selectedIds]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    const nextSettings = { ...stateRef.current.settings, ...patch };
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
    if (userRef.current) {
      pendingSettingsSyncRef.current = nextSettings;
      persistPendingQueue();
      if (settingsSyncTimerRef.current !== null) {
        window.clearTimeout(settingsSyncTimerRef.current);
      }
      const activeUser = userRef.current;
      settingsSyncTimerRef.current = window.setTimeout(() => {
        void saveUserProfileToCloud(activeUser, nextSettings)
          .then(() => {
            if (pendingSettingsSyncRef.current === nextSettings) {
              pendingSettingsSyncRef.current = null;
              persistPendingQueue();
            }
          })
          .catch(() => setSyncStatus('offline'));
      }, 800);
    }
  }, [persistPendingQueue]);

  const handleShare = useCallback(async () => {
    const shareUrl = 'https://kharchatracker.pages.dev/';
    const shareData = {
      title: 'Kharcha — Daily Expense Tracker',
      text: 'Simple voice-first daily expense tracker that works privately on your phone.',
      url: shareUrl,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Share failed or unsupported payload — fall back quietly to clipboard
      }
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showHint('Link copied — share with friends!', 2600);
        return;
      }
    } catch {
      // Fall through to gentle copy hint
    }
    showHint('Share this link: kharchatracker.pages.dev', 3200);
  }, [showHint]);

  const syncBackupToCloud = useCallback(
    async (
      mode: 'merge' | 'replace',
      txs: Transaction[],
      rems: Reminder[],
      settingsToSave?: AppSettings
    ) => {
      const activeUser = userRef.current;
      if (!activeUser) return;
      txs.forEach((tx) => {
        pendingCloudDeletesRef.current.delete(tx.id);
        pendingCloudUpsertsRef.current.set(tx.id, tx);
      });
      rems.forEach((r) => {
        pendingCloudRemDeletesRef.current.delete(r.id);
        pendingCloudRemUpsertsRef.current.set(r.id, r);
      });
      persistPendingQueue();
      setSyncStatus('syncing');
      const total = txs.length + rems.length;
      setCloudUploadText(`Syncing ${total} ${total === 1 ? 'item' : 'items'} to Google…`);
      try {
        if (settingsToSave) {
          await saveUserProfileToCloud(activeUser, settingsToSave);
        }
        if (mode === 'replace') {
          await replaceCloudBackupData(activeUser.uid, txs, rems, (done, all) => {
            setCloudUploadText(`Syncing ${done}/${all} items to Google…`);
          });
        } else {
          await batchUploadExpensesToCloud(activeUser.uid, txs, (done, all) => {
            setCloudUploadText(`Syncing ${done}/${all} entries to Google…`);
          });
          if (rems.length > 0) {
            await batchUploadRemindersToCloud(activeUser.uid, rems);
          }
        }
        txs.forEach((tx) => pendingCloudUpsertsRef.current.delete(tx.id));
        rems.forEach((r) => pendingCloudRemUpsertsRef.current.delete(r.id));
        persistPendingQueue();
        setCloudUploadText(null);
        setSyncStatus('synced');
        showHint(`Synced ${txs.length} entries to Google.`, 2600);
      } catch {
        setCloudUploadText(null);
        setSyncStatus('offline');
        showHint(`Saved ${txs.length} entries.`, 2400);
      }
    },
    [persistPendingQueue, showHint]
  );

  const handleRestoreFile = useCallback(
    (raw: string) => {
      const restored = parseBackupOrCSV(raw, stateRef.current.settings);
      if (!restored) {
        showHint("Couldn't read that file. Use a Kharcha Download (.csv) or backup.", 3600);
        return;
      }
      setShowSettings(false);
      // If a sign-in merge modal is open, merge backup directly into current flow cleanly
      if (pendingCloudMerge) {
        recordActionBreadcrumb('import_merge_backup');
        const target = pendingCloudMerge;
        setPendingCloudMerge(null);
        saveSafetySnapshot('Before backup import', stateRef.current);
        setSafetySnapshots(loadSafetySnapshots());
        const { merged } = mergeTransactions(target.cloudTransactions, restored.transactions);
        const remMap = new Map<string, Reminder>();
        target.cloudReminders.forEach((r) => remMap.set(r.id, r));
        (restored.reminders ?? []).forEach((r) => remMap.set(r.id, r));
        const mergedRems = Array.from(remMap.values());
        const nextSettings = mergeSafeSettings(stateRef.current.settings, target.cloudSettings);
        setState({ transactions: merged, reminders: mergedRems, settings: nextSettings, isDemo: false });
        void syncBackupToCloud('merge', merged, mergedRems, nextSettings);
        showHint(`Imported & merged ${restored.transactions.length} entries.`, 2800);
        return;
      }
      // If empty or only sample data, restore cleanly and upload to Google if signed in
      if (stateRef.current.isDemo || stateRef.current.transactions.length === 0) {
        saveSafetySnapshot('Before backup restore', stateRef.current);
        setSafetySnapshots(loadSafetySnapshots());
        runWithBusyOverlay('restoring', 650, () => {
          setState(restored);
        });
        void syncBackupToCloud(
          'merge',
          restored.transactions,
          restored.reminders ?? [],
          restored.settings
        );
        showHint(`Restored ${restored.transactions.length} entries.`, 2800);
        return;
      }
      setPendingRestore(restored);
    },
    [pendingCloudMerge, runWithBusyOverlay, showHint, syncBackupToCloud]
  );

  const stats = useMemo(
    () => computeDashboardStats(state.transactions, state.settings.monthlyBudget, selectedMonth),
    [selectedMonth, state.settings.monthlyBudget, state.transactions]
  );

  const spentLastMonth = useMemo(() => {
    if (!stats.isCurrentMonth) return 0;
    const prevPrefix = shiftMonthPrefix(currentMonth, -1);
    return computeDashboardStats(state.transactions, 0, prevPrefix).spentThisMonth;
  }, [currentMonth, state.transactions, stats.isCurrentMonth]);

  // Next-month estimate: median of the last 3 completed months (or avg of 2 if only 2 have data).
  // Median prevents a single unusual spike (annual bill / laptop / medical) from skewing the estimate.
  const nextMonthEstimate = useMemo((): { amount: number | null; count: number } => {
    if (!stats.isCurrentMonth) return { amount: null, count: 0 };
    const totals: number[] = [];
    for (let i = 1; i <= 3; i += 1) {
      const prefix = shiftMonthPrefix(currentMonth, -i);
      const val = computeDashboardStats(state.transactions, 0, prefix).spentThisMonth;
      if (val > 0) totals.push(val);
    }
    if (totals.length < 2) return { amount: null, count: totals.length };
    const sorted = [...totals].sort((a, b) => a - b);
    const estimate =
      sorted.length === 3
        ? sorted[1]
        : Math.round((sorted[0] + sorted[1]) / 2);
    return { amount: estimate, count: sorted.length };
  }, [currentMonth, state.transactions, stats.isCurrentMonth]);

  const activeReminders = state.reminders ?? [];
  const dueReminder = useMemo(() => getNextDueReminder(activeReminders), [activeReminders]);

  const handleSaveReminder = useCallback(
    (payload: Omit<Reminder, 'id' | 'createdAt'>, existingId?: string) => {
      const now = Date.now();
      const prevList = stateRef.current.reminders ?? [];
      const prevItem = existingId ? prevList.find((r) => r.id === existingId) : undefined;
      const saved: Reminder = existingId
        ? { ...payload, id: existingId, createdAt: prevItem?.createdAt ?? now }
        : { ...payload, id: makeReminderId(), createdAt: now };

      pendingCloudRemDeletesRef.current.delete(saved.id);
      pendingCloudRemUpsertsRef.current.set(saved.id, saved);
      persistPendingQueue();
      setState((prev) => {
        const list = prev.reminders ?? [];
        const nextList = existingId
          ? list.map((r) => (r.id === existingId ? saved : r))
          : [...list, saved];
        return {
          ...prev,
          reminders: nextList.sort(
            (a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt
          ),
        };
      });
      if (userRef.current) {
        void upsertReminderInCloud(userRef.current.uid, saved)
          .then(() => {
            pendingCloudRemUpsertsRef.current.delete(saved.id);
            persistPendingQueue();
          })
          .catch(() => setSyncStatus('offline'));
      }
      const shouldReturn = returnToRemindersRef.current;
      returnToRemindersRef.current = false;
      setManualDraft(null);
      setEditingReminder(null);
      setForceReminderMode(false);
      if (shouldReturn) {
        setShowReminders(true);
        setActiveReminderHighlightId(saved.id);
      } else {
        triggerReminderSavedFeedback(
          saved,
          `Saved to Reminders: ${saved.note} (${isRecurringRepeat(saved.repeat) ? `${getRepeatLabel(saved.repeat)} · ` : ''}${formatReminderDateLabel(saved.dueDate)})`
        );
      }
      flashSuccess(
        existingId
          ? 'Reminder updated'
          : `Reminder set for ${formatReminderDateLabel(payload.dueDate)}`,
        false,
        1900
      );
    },
    [flashSuccess, triggerReminderSavedFeedback]
  );

  const handleDeleteReminder = useCallback(
    (id: string) => {
      pendingCloudRemUpsertsRef.current.delete(id);
      pendingCloudRemDeletesRef.current.add(id);
      persistPendingQueue();
      setState((prev) => ({
        ...prev,
        reminders: (prev.reminders ?? []).filter((r) => r.id !== id),
      }));
      if (userRef.current) {
        void deleteReminderInCloud(userRef.current.uid, id)
          .then(() => {
            pendingCloudRemDeletesRef.current.delete(id);
            persistPendingQueue();
          })
          .catch(() => setSyncStatus('offline'));
      }
      const shouldReturn = returnToRemindersRef.current;
      returnToRemindersRef.current = false;
      setEditingReminder(null);
      setForceReminderMode(false);
      if (shouldReturn) setShowReminders(true);
      showHint('Reminder removed.', 2200);
    },
    [persistPendingQueue, showHint]
  );

  const handleTogglePauseReminder = useCallback((id: string) => {
    const existing = (stateRef.current.reminders ?? []).find((r) => r.id === id);
    if (!existing) return;
    const updated: Reminder = { ...existing, paused: !existing.paused };
    pendingCloudRemDeletesRef.current.delete(id);
    pendingCloudRemUpsertsRef.current.set(id, updated);
    persistPendingQueue();
    setState((prev) => ({
      ...prev,
      reminders: (prev.reminders ?? []).map((r) => (r.id === id ? updated : r)),
    }));
    if (userRef.current) {
      void upsertReminderInCloud(userRef.current.uid, updated)
        .then(() => {
          pendingCloudRemUpsertsRef.current.delete(id);
          persistPendingQueue();
        })
        .catch(() => setSyncStatus('offline'));
    }
  }, [persistPendingQueue]);

  const handleConfirmDueReminder = useCallback(
    (rem: Reminder, finalAmount: number, keepAsUsual: boolean) => {
      const todayISO = toLocalDateISO();
      // Deterministic ID prevents duplicate logs if tapped on phone & laptop simultaneously
      const txId = `rem_${rem.id}_${rem.dueDate}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      const newTx: Transaction = {
        id: txId,
        amount: Math.abs(finalAmount),
        type: 'expense',
        category: rem.category,
        note: rem.note,
        date: todayISO,
        createdAt: Date.now(),
      };
      const recurring = isRecurringRepeat(rem.repeat);
      const nextDueDate = recurring
        ? computeNextDueDate(rem.dueDate, rem.anchorDay, rem.repeat, todayISO)
        : rem.dueDate;
      const updatedRem: Reminder | null = recurring
        ? {
            ...rem,
            amount: keepAsUsual ? Math.abs(finalAmount) : rem.amount,
            dueDate: nextDueDate,
            lastHandledDate: rem.dueDate,
          }
        : null;

      setState((prev) => {
        const exists = prev.transactions.some((t) => t.id === txId);
        const nextTxs = exists ? prev.transactions : [newTx, ...prev.transactions];
        const nextRems = updatedRem
          ? (prev.reminders ?? [])
              .map((r) => (r.id === rem.id ? updatedRem : r))
              .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt)
          : (prev.reminders ?? []).filter((r) => r.id !== rem.id);
        return {
          ...prev,
          transactions: nextTxs,
          reminders: nextRems,
          isDemo: false,
        };
      });

      pendingCloudDeletesRef.current.delete(newTx.id);
      pendingCloudUpsertsRef.current.set(newTx.id, newTx);
      if (updatedRem) {
        pendingCloudRemDeletesRef.current.delete(updatedRem.id);
        pendingCloudRemUpsertsRef.current.set(updatedRem.id, updatedRem);
      } else {
        pendingCloudRemUpsertsRef.current.delete(rem.id);
        pendingCloudRemDeletesRef.current.add(rem.id);
      }
      persistPendingQueue();
      if (userRef.current) {
        void upsertExpenseInCloud(userRef.current.uid, newTx)
          .then(() => {
            pendingCloudUpsertsRef.current.delete(newTx.id);
            persistPendingQueue();
          })
          .catch(() => setSyncStatus('offline'));
        if (updatedRem) {
          void upsertReminderInCloud(userRef.current.uid, updatedRem)
            .then(() => {
              pendingCloudRemUpsertsRef.current.delete(updatedRem.id);
              persistPendingQueue();
            })
            .catch(() => setSyncStatus('offline'));
        } else {
          void deleteReminderInCloud(userRef.current.uid, rem.id)
            .then(() => {
              pendingCloudRemDeletesRef.current.delete(rem.id);
              persistPendingQueue();
            })
            .catch(() => setSyncStatus('offline'));
        }
      }
      highlightNewEntry(txId, 'added', newTx.date);
      flashSuccess(`Added ${rem.note}`, false);
      triggerHaptic(12);
    },
    [flashSuccess, highlightNewEntry, persistPendingQueue]
  );

  const handleSnoozeReminder = useCallback(
    (rem: Reminder) => {
      const updated: Reminder = { ...rem, dueDate: shiftLocalDateISO(1) };
      pendingCloudRemDeletesRef.current.delete(rem.id);
      pendingCloudRemUpsertsRef.current.set(rem.id, updated);
      persistPendingQueue();
      setState((prev) => ({
        ...prev,
        reminders: (prev.reminders ?? [])
          .map((r) => (r.id === rem.id ? updated : r))
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt),
      }));
      if (userRef.current) {
        void upsertReminderInCloud(userRef.current.uid, updated)
          .then(() => {
            pendingCloudRemUpsertsRef.current.delete(rem.id);
            persistPendingQueue();
          })
          .catch(() => setSyncStatus('offline'));
      }
      showHint('Reminder moved to tomorrow.', 2200);
    },
    [persistPendingQueue, showHint]
  );

  const handleSkipReminder = useCallback(
    (rem: Reminder) => {
      const todayISO = toLocalDateISO();
      const recurring = isRecurringRepeat(rem.repeat);
      const updated: Reminder | null = recurring
        ? {
            ...rem,
            dueDate: computeNextDueDate(rem.dueDate, rem.anchorDay, rem.repeat, todayISO),
            lastHandledDate: rem.dueDate,
          }
        : null;
      if (updated) {
        pendingCloudRemDeletesRef.current.delete(rem.id);
        pendingCloudRemUpsertsRef.current.set(rem.id, updated);
      } else {
        pendingCloudRemUpsertsRef.current.delete(rem.id);
        pendingCloudRemDeletesRef.current.add(rem.id);
      }
      persistPendingQueue();
      setState((prev) => ({
        ...prev,
        reminders: updated
          ? (prev.reminders ?? [])
              .map((r) => (r.id === rem.id ? updated : r))
              .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt)
          : (prev.reminders ?? []).filter((r) => r.id !== rem.id),
      }));
      if (userRef.current) {
        if (updated) {
          void upsertReminderInCloud(userRef.current.uid, updated)
            .then(() => {
              pendingCloudRemUpsertsRef.current.delete(rem.id);
              persistPendingQueue();
            })
            .catch(() => setSyncStatus('offline'));
        } else {
          void deleteReminderInCloud(userRef.current.uid, rem.id)
            .then(() => {
              pendingCloudRemDeletesRef.current.delete(rem.id);
              persistPendingQueue();
            })
            .catch(() => setSyncStatus('offline'));
        }
      }
      showHint(
        updated
          ? `Skipped — next reminder ${formatReminderDateLabel(updated.dueDate)}.`
          : 'Reminder skipped.',
        2400
      );
    },
    [persistPendingQueue, showHint]
  );

  const livePills = useMemo(
    () => parseLiveTokens(voice.interimText, currencySpec.symbol, state.settings.currency),
    [currencySpec.symbol, state.settings.currency, voice.interimText]
  );

  const detectedVoiceType: 'expense' = 'expense';

  // Real-data-driven filter tabs: show ONLY tabs & categories that actually have entries
  // in the displayed month (zero dead-end "0 entries" pills; newly added categories auto-appear).
  const visibleFilterTabs = useMemo(() => {
    const todayISO = toLocalDateISO();
    const isThisMonth = selectedMonth === currentMonth;
    const monthCats = new Set<CategoryId>();
    let todayCount = 0;
    let weekCount = 0;
    for (const tx of state.transactions) {
      if (!tx.date.startsWith(selectedMonth) || tx.category === 'Income') continue;
      monthCats.add(tx.category as CategoryId);
      if (isThisMonth) {
        if (tx.date === todayISO) todayCount += 1;
        if (isInCurrentWeek(tx.date)) weekCount += 1;
      }
    }
    const tabs: string[] = ['All'];
    if (isThisMonth && todayCount > 0) tabs.push('Today');
    if (isThisMonth && weekCount > todayCount) tabs.push('This Week');
    for (const catId of EXPENSE_CATEGORY_ORDER) {
      if (tabs.length >= MAX_TOTAL_PILLS) break;
      if (monthCats.has(catId)) {
        tabs.push(catId);
      }
    }
    return tabs;
  }, [currentMonth, selectedMonth, state.transactions]);

  // Snap back to All automatically if the active filter no longer has entries in this month.
  useEffect(() => {
    if (activeFilter !== 'All' && !visibleFilterTabs.includes(activeFilter)) {
      const normalized = resolveCategoryFromLabelOrId(activeFilter);
      if (normalized && visibleFilterTabs.includes(normalized)) {
        setActiveFilter(normalized);
      } else {
        setActiveFilter('All');
      }
    }
  }, [activeFilter, visibleFilterTabs]);

  // Temporary active pill shown only when a user actively selects an unpinned category.
  const tempCategoryTab = useMemo(() => {
    const normalized = resolveCategoryFromLabelOrId(activeFilter);
    if (
      normalized &&
      !visibleFilterTabs.includes(normalized) &&
      !searchQuery.trim() &&
      selectedPills.length === 0
    ) {
      return normalized;
    }
    return null;
  }, [activeFilter, searchQuery, selectedPills.length, visibleFilterTabs]);

  const updateFilterEdgeFade = useCallback(() => {
    const el = filterStripRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setFilterEdgeFade((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
  }, []);

  useEffect(() => {
    updateFilterEdgeFade();
    const el = filterStripRef.current;
    window.addEventListener('resize', updateFilterEdgeFade);
    const ro =
      typeof ResizeObserver !== 'undefined' && el
        ? new ResizeObserver(updateFilterEdgeFade)
        : null;
    if (ro && el) ro.observe(el);
    return () => {
      window.removeEventListener('resize', updateFilterEdgeFade);
      ro?.disconnect();
    };
  }, [updateFilterEdgeFade, visibleFilterTabs.length, tempCategoryTab, selectedPills.length]);

  // Keep the active filter pill centered cleanly away from edge fade gradients
  useEffect(() => {
    const strip = filterStripRef.current;
    if (!strip || searchQuery.trim() || selectedPills.length > 0) return;
    const raf = window.requestAnimationFrame(() => {
      const activeBtn = strip.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]');
      activeBtn?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      window.setTimeout(updateFilterEdgeFade, 260);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeFilter, searchQuery, selectedPills.length, tempCategoryTab, updateFilterEdgeFade]);

  // Zero-empty shortcut pills: ONLY show quick items that have >= 1 direct match in saved entries!
  const personalizedChips = useMemo(() => {
    const remainingSlots = Math.max(0, MAX_TOTAL_PILLS - visibleFilterTabs.length);
    if (remainingSlots === 0 || state.transactions.length === 0) return [];
    const out: string[] = [];
    const seen = new Set<string>();
    for (const items of Object.values(state.settings.customQuickItems ?? {})) {
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        const clean = item.trim();
        const key = clean.toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const hasRealEntry = state.transactions.some(
          (tx) => classifySearchMatch(tx, clean) === 'direct'
        );
        if (!hasRealEntry) continue;
        out.push(clean);
        if (out.length >= remainingSlots) return out;
      }
    }
    return out;
  }, [state.settings.customQuickItems, state.transactions, visibleFilterTabs.length]);

  // Auto-prune any active shortcut pill if editing/deleting its entries drops it to 0 direct matches
  useEffect(() => {
    if (selectedPills.length === 0) return;
    const valid = selectedPills.filter((pill) =>
      state.transactions.some((tx) => classifySearchMatch(tx, pill) === 'direct')
    );
    if (valid.length !== selectedPills.length) {
      setSelectedPills(valid);
    }
  }, [selectedPills, state.transactions]);

  // Parent categories linked to currently selected item pills (4th visual state: outline ring)
  const relatedParentCategories = useMemo(() => {
    const out = new Set<CategoryId>();
    for (const pill of selectedPills) {
      const key = pill.trim().toLowerCase();
      if (!key) continue;
      let matched = false;
      for (const [catKey, items] of Object.entries(state.settings.customQuickItems ?? {})) {
        if (Array.isArray(items) && items.some((x) => x.trim().toLowerCase() === key)) {
          const resolved = resolveCategoryFromLabelOrId(catKey);
          if (resolved) {
            out.add(resolved);
            matched = true;
          }
        }
      }
      if (!matched) {
        const inferred = inferCategoryAndAlias(pill.trim(), state.settings.currency).category;
        if (inferred) out.add(inferred);
      }
    }
    return out;
  }, [selectedPills, state.settings.currency, state.settings.customQuickItems]);

  // Top 4 most-repeated real expenses for 1-tap quick repeat chips inside Add Expense drawer
  const frequentQuickItems = useMemo(() => {
    const counts = new Map<
      string,
      {
        count: number;
        latestCreatedAt: number;
        note: string;
        amount: number;
        category: CategoryId;
        paymentMode?: Transaction['paymentMode'];
      }
    >();
    for (const tx of state.transactions) {
      if (tx.type !== 'expense' || !tx.note.trim()) continue;
      const key = tx.note.trim().toLowerCase();
      const prev = counts.get(key);
      if (!prev) {
        counts.set(key, {
          count: 1,
          latestCreatedAt: tx.createdAt,
          note: tx.note.trim(),
          amount: Math.abs(tx.amount),
          category: tx.category,
          paymentMode: tx.paymentMode,
        });
      } else {
        prev.count += 1;
        if (tx.createdAt >= prev.latestCreatedAt) {
          prev.latestCreatedAt = tx.createdAt;
          prev.amount = Math.abs(tx.amount);
          prev.category = tx.category;
          prev.paymentMode = tx.paymentMode;
        }
      }
    }
    return [...counts.values()]
      .sort((a, b) => b.count - a.count || b.latestCreatedAt - a.latestCreatedAt)
      .slice(0, 4)
      .map(({ note, amount, category, paymentMode }) => ({ note, amount, category, paymentMode }));
  }, [state.transactions]);

  // Smart real-data-only suggestions under the Search box:
  // 1) Most searched real terms  2) Recently added  3) Older (10+ days ago)
  const searchSuggestions = useMemo(() => {
    if (!searchFocused) return [];
    return buildSmartSearchSuggestions(state.transactions, searchQuery, searchHistory, 6);
  }, [searchFocused, searchHistory, searchQuery, state.transactions]);

  // Saved reminders matching current search query so users never think a voice reminder vanished
  const matchingReminders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!searchFocused || !q || activeReminders.length === 0) return [];
    const genericReminderQuery =
      q.startsWith('remind') || q.startsWith('recurr') || q.startsWith('schedul') || q === 'bills';
    const wordStarts = (text: string) => {
      const lower = text.toLowerCase();
      return (
        lower.startsWith(q) ||
        lower.split(/[\s,&/-]+/).some((word) => word.startsWith(q))
      );
    };
    return activeReminders
      .filter(
        (r) =>
          genericReminderQuery ||
          wordStarts(r.note) ||
          wordStarts(getRepeatLabel(r.repeat))
      )
      .slice(0, 3);
  }, [activeReminders, searchFocused, searchQuery]);

  // Matching Settings & actions so the main search bar finds settings too (e.g. "language")
  const matchingSettings = useMemo(() => {
    if (!searchFocused || !searchQuery.trim()) return [];
    return matchSettingsSearch(searchQuery);
  }, [searchFocused, searchQuery]);

  const { directTransactions: filteredTransactions, relatedTransactions: relatedSearchTransactions } =
    useMemo(() => {
      const todayISO = toLocalDateISO();
      const isViewingPastMonth = selectedMonth !== currentMonth;
      const trimmedQuery = searchQuery.trim();
      const sorted = [...state.transactions].sort(
        (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
      );

      const direct: Transaction[] = [];
      const related: Transaction[] = [];

      for (const tx of sorted) {
        if (trimmedQuery) {
          // Search scans ALL months so older entries are never silently hidden while viewing a past month
          if (selectedPills.length > 0) {
            const matchesAnyPill = selectedPills.some((pill) => smartSearchMatches(tx, pill));
            if (!matchesAnyPill) continue;
          }
          const tier = classifySearchMatch(tx, trimmedQuery);
          if (tier === 'direct') direct.push(tx);
          else if (tier === 'related') related.push(tx);
          continue;
        }
        // Shortcut chips match directly first; related category items live separately in the dashed card
        if (selectedPills.length > 0) {
          let hasDirect = false;
          let hasRelated = false;
          for (const pill of selectedPills) {
            const tier = classifySearchMatch(tx, pill);
            if (tier === 'direct') {
              hasDirect = true;
              break;
            }
            if (tier === 'related') {
              hasRelated = true;
            }
          }
          if (hasDirect) direct.push(tx);
          else if (hasRelated) related.push(tx);
          continue;
        }
        // Multi-select include / exclude filter sheet (e.g. Food + Household, or Hide Investments)
        if (includedCategories.length > 0 && !includedCategories.includes(tx.category)) {
          continue;
        }
        if (excludedCategories.includes(tx.category)) {
          continue;
        }
        // Match the Hero card month so All / Transport / Food totals always match the month summary above
        if (!tx.date.startsWith(selectedMonth)) continue;
        if (!isViewingPastMonth && activeFilter === 'Today' && tx.date !== todayISO) continue;
        if (!isViewingPastMonth && activeFilter === 'This Week' && !isInCurrentWeek(tx.date)) {
          continue;
        }
        if (
          activeFilter !== 'All' &&
          activeFilter !== 'Today' &&
          activeFilter !== 'This Week' &&
          includedCategories.length === 0
        ) {
          const resolvedFilter = resolveCategoryFromLabelOrId(activeFilter) ?? activeFilter;
          if (tx.category !== resolvedFilter) continue;
        }
        direct.push(tx);
      }

      return { directTransactions: direct, relatedTransactions: related };
    }, [
      activeFilter,
      currentMonth,
      excludedCategories,
      includedCategories,
      searchQuery,
      selectedMonth,
      selectedPills,
      state.transactions,
    ]);

  const hasCustomCategoryFilter = includedCategories.length > 0 || excludedCategories.length > 0;

  const relatedSectionLabel = useMemo(() => {
    if (relatedSearchTransactions.length === 0) return 'Related items';
    const cats = new Set(relatedSearchTransactions.map((tx) => tx.category));
    if (cats.size === 1) {
      const onlyCat = [...cats][0] as CategoryId;
      return `More in ${CATEGORY_MAP[onlyCat]?.label ?? onlyCat}`;
    }
    return 'Related items';
  }, [relatedSearchTransactions]);

  const remainingEntries = filteredTransactions.length - visibleLimit;
  const effectiveLimit =
    !searchQuery.trim() &&
    (filteredTransactions.length <= 22 || (remainingEntries > 0 && remainingEntries <= 4))
      ? filteredTransactions.length
      : visibleLimit;
  const hasInlineDirectMore =
    Boolean(searchQuery.trim()) &&
    relatedSearchTransactions.length > 0 &&
    filteredTransactions.length > effectiveLimit;

  const filteredTotal = useMemo(
    () => filteredTransactions.reduce((sum, tx) => sum + Math.abs(tx.amount), 0),
    [filteredTransactions]
  );

  const handleListTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (selectMode || e.touches.length !== 1) return;
    listSwipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleListTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = listSwipeStartRef.current;
    listSwipeStartRef.current = null;
    if (!start || selectMode || e.changedTouches.length !== 1) return;
    // Keep swipe paused only while typing a text search query
    if (searchQuery.trim()) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    // Strict dominant horizontal swipe so vertical scrolling never misfires
    if (Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (selectedPills.length > 0 || tempCategoryTab) {
      setSelectedPills([]);
      const targetTab = dx < 0 && visibleFilterTabs.length > 1 ? visibleFilterTabs[1] : 'All';
      setListSlideDir(dx < 0 ? 'next' : 'prev');
      setActiveFilter(targetTab);
      triggerHaptic(8);
      return;
    }
    const currentIdx = Math.max(0, visibleFilterTabs.indexOf(activeFilter));
    const nextIdx = dx < 0 ? currentIdx + 1 : currentIdx - 1;
    if (nextIdx >= 0 && nextIdx < visibleFilterTabs.length) {
      setListSlideDir(dx < 0 ? 'next' : 'prev');
      setActiveFilter(visibleFilterTabs[nextIdx]);
      triggerHaptic(8);
    }
  };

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

  // Sorted unique months that actually have entries (plus currentMonth) — no endless blank months
  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonth]);
    for (const tx of state.transactions) {
      if (tx.date && /^\d{4}-\d{2}/.test(tx.date)) {
        const prefix = tx.date.slice(0, 7);
        if (prefix <= currentMonth) set.add(prefix);
      }
    }
    return Array.from(set).sort();
  }, [currentMonth, state.transactions]);

  const selectedMonthIdx = availableMonths.indexOf(selectedMonth);
  const canGoPrevMonth =
    selectedMonthIdx === -1
      ? availableMonths.some((m) => m < selectedMonth)
      : selectedMonthIdx > 0;
  const canGoNextMonth =
    selectedMonth < currentMonth &&
    (selectedMonthIdx === -1
      ? availableMonths.some((m) => m > selectedMonth)
      : selectedMonthIdx < availableMonths.length - 1);

  const handleShiftMonth = useCallback(
    (delta: number) => {
      const idx = availableMonths.indexOf(selectedMonth);
      let nextMonth: string | null = null;
      if (delta < 0) {
        if (idx > 0) {
          nextMonth = availableMonths[idx - 1];
        } else if (idx === -1) {
          const older = availableMonths.filter((m) => m < selectedMonth);
          nextMonth = older.length > 0 ? older[older.length - 1] : null;
        }
      } else if (delta > 0) {
        if (idx !== -1 && idx < availableMonths.length - 1) {
          nextMonth = availableMonths[idx + 1];
        } else if (idx === -1) {
          const newer = availableMonths.filter((m) => m > selectedMonth);
          nextMonth = newer.length > 0 ? newer[0] : currentMonth;
        }
      }
      if (!nextMonth || nextMonth === selectedMonth) return;
      const dir: 'prev' | 'next' = delta < 0 ? 'prev' : 'next';
      setMonthSlideDir(dir);
      setListSlideDir(dir);
      setSelectedMonth(nextMonth);
      if (activeFilter === 'Today' || activeFilter === 'This Week') {
        setActiveFilter('All');
      }
      triggerHaptic(8);
    },
    [activeFilter, availableMonths, currentMonth, selectedMonth]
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
      for (const [cat, items] of Object.entries(prev.settings.customQuickItems ?? {})) {
        if (!Array.isArray(items)) continue;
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

  const handleBlankSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && window.getSelection()?.toString().trim()) return;
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (
      target.closest(
        'button, a, input, textarea, select, label, form, [role="dialog"], [role="listbox"], [role="switch"], [data-keep-filter], section[aria-label="Recent transactions"], section[aria-label="Upcoming reminders"]'
      )
    ) {
      return;
    }
    if (activeFilter !== 'All' || selectedPills.length > 0) {
      setActiveFilter('All');
      setSelectedPills([]);
    }
    if (selectMode) {
      setSelectMode(false);
      setSelectedIds([]);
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

  // Clean 404 Page Not Found if someone opens an invalid route
  if (isNotFoundPath()) {
    return (
      <div
        data-theme={state.settings.accentTheme ?? 'amber'}
        className="relative flex min-h-[100dvh] w-full items-center justify-center bg-[#080A0E] px-6 text-center text-[#F1F5F9]"
      >
        <div className="w-full max-w-[min(460px,92vw)] rounded-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)] p-6 shadow-2xl">
          <p className="text-[clamp(2.2rem,8vw,2.75rem)] font-bold tracking-tight text-ink-primary/90 tabular-nums">404</p>
          <h1 className="mt-1 text-title font-semibold text-ink-primary">{t(lang, 'pageNotFound')}</h1>
          <p className="mt-2 text-ui leading-relaxed text-ink-muted">
            {t(lang, 'pageNotFoundDesc')}
          </p>
          <button
            type="button"
            onClick={() => {
              window.location.href = '/';
            }}
            style={{ backgroundColor: 'var(--accent)' }}
            className="mt-5 min-h-[48px] w-full rounded-[14px] text-body font-semibold text-white transition-opacity hover:opacity-90"
          >
            {t(lang, 'backToKharcha')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-theme={state.settings.accentTheme ?? 'amber'}
      style={{ '--dock-clearance': `${dockClearance}px` } as React.CSSProperties}
      onClick={handleBlankSurfaceClick}
      className="relative flex min-h-[100dvh] w-full flex-col bg-[#080A0E] text-[#F1F5F9] lg:h-[100dvh] lg:overflow-hidden"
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

      {/* Single clean opening splash (~1.8s on festival days, ~1.25s plain) — home screen stays pure */}
      {showSplash && (
        <OpeningSplash
          theme={seasonalTheme}
          greeting={regionalGreeting}
          appName={t(lang, 'appName')}
          onDone={handleSplashDone}
        />
      )}

      <PwaUpdateBanner />

      {/* Non-blocking cloud upload indicator when syncing restored/merged backups */}
      {cloudUploadText && (
        <div
          role="status"
          aria-live="polite"
          className="relative z-20 flex w-full items-center justify-center gap-2 border-b border-[var(--border-subtle)] bg-[#111827]/95 px-4 py-1.5 text-center text-meta font-medium text-ink-secondary"
        >
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-text)]" />
          <span>{cloudUploadText}</span>
        </div>
      )}

      {/* Thin subtle yellow hairline ONLY while viewing sample data */}
      {state.isDemo && (
        <div
          role="status"
          className="relative z-20 w-full border-b border-[#F59E0B]/25 bg-[#F59E0B]/12 px-4 py-1 text-center text-badge font-medium text-[#FDE68A]"
        >
          {t(lang, 'sampleBanner')}
        </div>
      )}

      <div className="relative z-10 mx-auto flex w-full max-w-[min(1280px,95vw)] flex-1 flex-col min-h-0 px-4 pb-[calc(var(--dock-clearance,168px)+28px)] pt-[max(14px,env(safe-area-inset-top))] sm:px-6 lg:pb-0">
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
              <span className="min-w-[20px] text-ui font-semibold text-ink-primary tabular-nums">
                {selectedIds.length} selected
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={handleDeleteSelected}
                aria-label={`Delete ${selectedIds.length} selected`}
                className="flex h-10 items-center gap-1.5 rounded-full bg-[#DC2626]/18 px-3.5 text-ui font-medium text-[#FB7185] transition-colors hover:bg-[#DC2626] hover:text-white active:scale-95 disabled:opacity-35"
              >
                <Trash2 className="h-[18px] w-[18px]" />
                <span>Delete</span>
              </button>
            </div>
          </header>
        ) : (
          <header className="mb-2.5 flex items-center justify-between gap-2.5 sm:mb-3.5 sm:gap-4">
            <div className="flex shrink-0 items-center gap-2.5">
              <div className="relative h-8 w-8 shrink-0">
                <img
                  src="/pwa-192x192.png"
                  alt=""
                  className="h-8 w-8 rounded-[10px] border border-white/[0.18] shadow-md"
                />
                <FestiveLogoMark effect={seasonalTheme.effect} size="sm" />
              </div>
              <h1 className="text-title font-semibold tracking-[-0.02em] text-ink-primary">
                {t(lang, 'appName')}
              </h1>
            </div>

            {/* Calm neutral greeting / recap strip inside the header bar (Linear/Vercel restraint) */}
            {(regionalGreeting || (reviewWindowOpen && yearInReviewData)) ? (
              yearInReviewData ? (
                <button
                  type="button"
                  onClick={() => {
                    setYearReviewStep(0);
                    setShowYearReview(true);
                  }}
                  className="group flex h-9 min-w-0 flex-1 items-center justify-between gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 text-left transition-colors duration-150 hover:border-white/[0.15] hover:bg-white/[0.06] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 sm:h-10 sm:px-4"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full opacity-80"
                      style={{ backgroundColor: 'var(--accent-bright)' }}
                      aria-hidden="true"
                    />
                    <span className="hidden truncate text-meta font-medium text-ink-secondary group-hover:text-ink-primary sm:inline sm:text-ui">
                      {regionalGreeting || `${reviewYear} recap`}
                    </span>
                    <span className="truncate text-meta font-medium text-ink-secondary group-hover:text-ink-primary sm:hidden">
                      {yearInReviewData.isSingleMonth ? yearInReviewData.singleMonthLabel : reviewYear}
                    </span>
                    <span className="hidden truncate text-meta text-ink-muted md:inline">
                      · {yearInReviewData.isSingleMonth ? yearInReviewData.singleMonthLabel : `${reviewYear} recap`}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-0.5 text-meta font-medium text-ink-secondary transition-colors group-hover:text-ink-primary">
                    <span className="hidden sm:inline">View recap</span>
                    <span className="sm:hidden">Recap</span>
                    <ChevronRight className="h-3.5 w-3.5 opacity-70 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>
              ) : (
                <div className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 sm:h-10 sm:px-4">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full opacity-75"
                    style={{ backgroundColor: 'var(--accent-bright)' }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-meta font-medium text-ink-secondary sm:text-ui">
                    {regionalGreeting}
                  </span>
                </div>
              )
            ) : (
              <div className="flex-1" aria-hidden="true" />
            )}

            <button
              type="button"
              onClick={() => {
                setAutoFocusBudget(false);
                setShowSettings(true);
              }}
              aria-label={pendingReminderHighlightId ? 'Open settings (new reminder)' : 'Open settings'}
              className="relative flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-white/[0.1] bg-[#121620]/90 text-[#CBD5E1] hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 px-1.5"
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <Settings className="h-[18px] w-[18px] mx-1" />
              )}
              {pendingReminderHighlightId && (
                <span
                  aria-hidden="true"
                  className="animate-breadcrumb-pulse absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#080A0E]"
                  style={{ backgroundColor: 'var(--accent-bright)' }}
                />
              )}
            </button>
          </header>
        )}

        {/* Responsive Content Grid — fluid across mobile, tablet, laptop, and desktop */}
        <div className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(360px,430px)_minmax(0,1fr)] xl:grid-cols-[minmax(380px,460px)_minmax(0,1fr)] lg:items-stretch lg:gap-8">
          <div className="no-scrollbar min-w-0 lg:min-h-0 lg:overflow-y-auto lg:pb-[calc(var(--dock-clearance,168px)+36px)]">
            {/* Single unified summary card (no stacked Hide details + Spent boxes!) */}
            <HeroDashboard
              currency={state.settings.currency}
              language={lang}
              monthPrefix={selectedMonth}
              isCurrentMonth={stats.isCurrentMonth}
              canGoPrev={canGoPrevMonth}
              canGoNext={canGoNextMonth}
              monthSlideDir={monthSlideDir}
              onShiftMonth={handleShiftMonth}
              onJumpToCurrentMonth={() => {
                setMonthSlideDir('next');
                setListSlideDir('next');
                setSelectedMonth(currentMonth);
                setActiveFilter('All');
              }}
              spentToday={stats.spentToday}
              spentThisMonth={stats.spentThisMonth}
              spentLastMonth={spentLastMonth}
              estimatedNextMonth={nextMonthEstimate.amount}
              estimatedMonthsCount={nextMonthEstimate.count}
              monthlyBudget={state.settings.monthlyBudget}
              remainingBalance={stats.remainingBalance}
              mobileExpanded={mobileSummaryExpanded}
              onToggleMobileExpand={() => setMobileSummaryExpanded((v) => !v)}
              hasReminders={activeReminders.length > 0}
              onAddReminder={() => {
                returnToSettingsRef.current = false;
                setForceReminderMode(true);
                setManualDraft({ date: shiftLocalDateISO(1) });
              }}
              categoryBarSlot={
                <CategoryBar
                  breakdown={stats.breakdown}
                  currency={state.settings.currency}
                  activeCategory={activeFilter}
                  onSelectCategory={(cat) => {
                    setSelectedPills([]);
                    setActiveFilter(cat);
                  }}
                />
              }
            />
            {dueReminder && stats.isCurrentMonth && (
              <div className="mt-2 lg:hidden">
                <DueReminderCard
                  reminder={dueReminder}
                  currency={state.settings.currency}
                  onConfirmAdd={handleConfirmDueReminder}
                  onSnoozeTomorrow={handleSnoozeReminder}
                  onSkip={handleSkipReminder}
                />
              </div>
            )}
            <DesktopInsightsPanel
              currency={state.settings.currency}
              reminders={activeReminders}
              onOpenReminder={(remId) => {
                returnToSettingsRef.current = false;
                openRemindersWithOptionalHighlight(remId);
              }}
              onAddReminder={() => {
                returnToSettingsRef.current = false;
                setForceReminderMode(true);
                setManualDraft({ date: shiftLocalDateISO(1) });
              }}
              onQuickAddReminder={(rem) => handleConfirmDueReminder(rem, rem.amount, false)}
            />
          </div>

          {/* Right column: search & pills stay pinned on desktop while ONLY the expense list scrolls */}
          <div className="flex min-w-0 flex-col gap-2 lg:min-h-0 lg:h-full lg:gap-3">
            {/* Search focus scrim (iOS Spotlight / MD3): softly dims & blurs back entries while dropdown is open */}
            {searchFocused && (
              <div
                aria-hidden="true"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setSearchFocused(false);
                  searchInputRef.current?.blur();
                }}
                className="fixed inset-0 z-10 bg-black/45 backdrop-blur-[4px] animate-fade-in"
              />
            )}

            {/* Search bar wrapped as a true search form (prevents autofill/password strips & red underlines) */}
            <div className="relative z-20">
              <form
                role="search"
                autoComplete="off"
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = searchQuery.trim();
                  if (
                    trimmed.length >= 2 &&
                    state.transactions.some((tx) => smartSearchMatches(tx, trimmed))
                  ) {
                    recordSuccessfulSearch(trimmed);
                    setSearchHistory(loadSearchHistory());
                  }
                  setSearchFocused(false);
                  searchInputRef.current?.blur();
                }}
                className="relative"
              >
                <Search
                  className="pointer-events-none absolute left-4 top-1/2 h-[19px] w-[19px] -translate-y-1/2 text-[#94A3B8]"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  name="kharcha_search_query"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  data-lpignore="true"
                  data-form-type="other"
                  value={searchQuery}
                  onFocus={() => {
                    setSearchFocused(true);
                    setMobileSummaryExpanded(false);
                  }}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setSearchQuery(nextVal);
                    if (nextVal.trim() && (activeFilter !== 'All' || hasCustomCategoryFilter)) {
                      setActiveFilter('All');
                      setSelectedPills([]);
                      setIncludedCategories([]);
                      setExcludedCategories([]);
                    }
                  }}
                  placeholder={t(lang, 'searchPlaceholder')}
                  aria-label="Search transactions"
                  className={`min-h-[48px] w-full rounded-[14px] border bg-[#161B26] pl-12 text-body font-medium text-ink-primary placeholder:text-ink-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden ${
                    searchQuery ? 'pr-12' : 'pr-4'
                  } ${
                    searchFocused || searchQuery
                      ? 'border-white/25 shadow-2xl'
                      : 'border-white/[0.14] shadow-[0_8px_24px_rgba(0,0,0,0.34)]'
                  }`}
                />
                <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        setSearchQuery('');
                        setSearchFocused(false);
                        searchInputRef.current?.blur();
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.1] text-[#CBD5E1] hover:bg-white/[0.18] hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </form>

              {/* Multi-use Search suggestion dropdown: Settings, Reminders & real-data Expenses */}
              {searchFocused &&
                (matchingSettings.length > 0 ||
                  searchSuggestions.length > 0 ||
                  matchingReminders.length > 0 ||
                  searchQuery.trim()) && (
                  <div
                    role="listbox"
                    aria-label="Search suggestions"
                    className="no-scrollbar animate-fade-in absolute inset-x-0 top-full mt-2 max-h-[min(380px,52vh)] overflow-y-auto overscroll-contain rounded-2xl border border-white/[0.14] bg-[#151A25]/96 shadow-2xl backdrop-blur-xl"
                  >
                    {searchSuggestions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setActiveFilter('All');
                          setSelectedPills([]);
                          setSearchQuery(item);
                          setSearchFocused(false);
                          recordSuccessfulSearch(item);
                          setSearchHistory(loadSearchHistory());
                          searchInputRef.current?.blur();
                        }}
                        className="flex min-h-[44px] w-full items-center gap-3 border-b border-white/[0.05] px-4 text-left text-ui font-medium text-ink-secondary last:border-b-0 hover:bg-white/[0.07] hover:text-ink-primary"
                      >
                        <Search className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                        <span className="truncate">{item}</span>
                      </button>
                    ))}
                    {matchingReminders.map((rem) => (
                      <button
                        key={`rem_${rem.id}`}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchFocused(false);
                          searchInputRef.current?.blur();
                          returnToSettingsRef.current = false;
                          openRemindersWithOptionalHighlight(rem.id);
                        }}
                        className="flex min-h-[46px] w-full items-center justify-between gap-2.5 border-b border-white/[0.06] bg-white/[0.02] px-4 text-left last:border-b-0 hover:bg-white/[0.08]"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Bell
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: 'var(--accent-text)' }}
                          />
                          <span className="truncate text-ui font-semibold text-ink-primary">
                            {rem.note}
                          </span>
                        </span>
                        <span className="shrink-0 text-meta text-ink-muted">
                          {formatReminderDateLabel(rem.dueDate)} · {getRepeatLabel(rem.repeat)}
                        </span>
                      </button>
                    ))}
                    {matchingSettings.map((setting) => (
                      <button
                        key={`set_${setting.id}`}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchFocused(false);
                          setSearchQuery('');
                          searchInputRef.current?.blur();
                          setAutoFocusBudget(setting.id === 'budget');
                          setHighlightSetting(setting.id);
                          setShowSettings(true);
                        }}
                        className="flex min-h-[46px] w-full items-center justify-between gap-2.5 border-b border-white/[0.06] bg-white/[0.02] px-4 text-left last:border-b-0 hover:bg-white/[0.08]"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Settings
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: 'var(--accent-text)' }}
                          />
                          <span className="truncate text-ui font-semibold text-ink-primary">
                            {setting.label}
                          </span>
                        </span>
                        <span className="shrink-0 text-meta text-ink-muted">
                          Setting · {setting.section}
                        </span>
                      </button>
                    ))}
                    {searchQuery.trim() &&
                      matchingSettings.length === 0 &&
                      searchSuggestions.length === 0 &&
                      matchingReminders.length === 0 && (
                        <p className="px-4 py-3 text-meta text-ink-muted">
                          No matching items or settings for &ldquo;{searchQuery.trim()}&rdquo;
                        </p>
                      )}
                  </div>
                )}
            </div>

            {/* Pinned small Filter button (multi-select include/exclude sheet) + scrollable pills */}
            <div className="flex min-w-0 items-center gap-1.5">
              <button
                type="button"
                aria-label="Filter categories"
                aria-pressed={hasCustomCategoryFilter}
                onClick={() => {
                  setMobileSummaryExpanded(false);
                  setShowCategoryFilterSheet(true);
                }}
                style={
                  hasCustomCategoryFilter
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-text)',
                        boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
                      }
                    : undefined
                }
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full px-2.5 text-meta font-medium transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                  hasCustomCategoryFilter
                    ? 'font-semibold'
                    : 'bg-white/[0.06] text-ink-secondary hover:bg-white/[0.12] hover:text-ink-primary'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {hasCustomCategoryFilter && (
                  <span className="tabular-nums">
                    {includedCategories.length + excludedCategories.length}
                  </span>
                )}
              </button>

            <div className="relative min-w-0 flex-1">
            <div
              ref={filterStripRef}
              role="tablist"
              aria-label="Filter transactions"
              onScroll={updateFilterEdgeFade}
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
              className="no-scrollbar flex w-full min-w-0 touch-pan-x overscroll-x-contain items-center gap-1.5 overflow-x-auto pb-0.5 pr-1 [-webkit-overflow-scrolling:touch]"
            >
              {hasCustomCategoryFilter && !searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    if (filterDragRef.current.moved) return;
                    setIncludedCategories([]);
                    setExcludedCategories([]);
                  }}
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-text)',
                    boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
                  }}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full pl-3 pr-2 text-meta font-semibold active:scale-95"
                >
                  <span>
                    {includedCategories.length > 0
                      ? `${includedCategories.slice(0, 2).map((c) => getCategoryMeta(c).shortLabel ?? getCategoryMeta(c).label).join(' + ')}${includedCategories.length > 2 ? ` +${includedCategories.length - 2}` : ''}`
                      : `Hiding ${excludedCategories.slice(0, 1).map((c) => getCategoryMeta(c).shortLabel ?? getCategoryMeta(c).label).join('')}${excludedCategories.length > 1 ? ` +${excludedCategories.length - 1}` : ''}`}
                  </span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}

              {visibleFilterTabs.map((tab) => {
                const active =
                  activeFilter === tab &&
                  !searchQuery.trim() &&
                  selectedPills.length === 0 &&
                  !hasCustomCategoryFilter;
                const isRelatedParent =
                  !active &&
                  !searchQuery.trim() &&
                  tab !== 'All' &&
                  tab !== 'Today' &&
                  tab !== 'This Week' &&
                  relatedParentCategories.has(tab as CategoryId);
                const display =
                  tab === 'All'
                    ? t(lang, 'all')
                    : tab === 'Today'
                      ? t(lang, 'today')
                      : tab === 'This Week'
                        ? t(lang, 'thisWeek')
                        : getCategoryMeta(tab as CategoryId).label;
                return (
                  <Fragment key={tab}>
                    <button
                      role="tab"
                      type="button"
                      aria-selected={active}
                      data-pill-state={active ? 'selected' : isRelatedParent ? 'related' : 'default'}
                      onClick={() => {
                        if (filterDragRef.current.moved) return;
                        setSearchQuery('');
                        setSelectedPills([]);
                        setIncludedCategories([]);
                        setExcludedCategories([]);
                        setActiveFilter(active && tab !== 'All' ? 'All' : tab);
                        setMobileSummaryExpanded(false);
                      }}
                      style={
                        isRelatedParent
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-text)',
                              boxShadow: 'inset 0 0 0 1.5px var(--accent-ring)',
                            }
                          : undefined
                      }
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-meta font-medium transition-all duration-150 ease-out active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-bright)] ${
                        active
                          ? 'bg-white text-[#0F172A] shadow-sm'
                          : isRelatedParent
                            ? 'hover:opacity-90'
                            : 'bg-white/[0.06] text-ink-secondary hover:bg-white/[0.12] hover:text-ink-primary'
                      }`}
                    >
                      {!active && tab !== 'All' && tab !== 'Today' && tab !== 'This Week' && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 shrink-0 rounded-full opacity-90"
                          style={{ backgroundColor: getCategoryMeta(tab as CategoryId).color }}
                        />
                      )}
                      <span>{display}</span>
                    </button>
                  </Fragment>
                );
              })}

              {tempCategoryTab && !searchQuery.trim() && (
                <button
                  role="tab"
                  type="button"
                  aria-selected={true}
                  aria-label={`Clear ${CATEGORY_MAP[tempCategoryTab]?.label ?? tempCategoryTab} filter`}
                  onClick={() => {
                    if (filterDragRef.current.moved) return;
                    setSearchQuery('');
                    setSelectedPills([]);
                    setActiveFilter('All');
                  }}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white pl-3.5 pr-2 text-meta font-medium text-[#0F172A] transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <span>{CATEGORY_MAP[tempCategoryTab]?.label ?? tempCategoryTab}</span>
                  <X className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
                </button>
              )}

              {/* Personalized item pills: calm neutral gray when inactive, accent only when selected */}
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
                        : undefined
                    }
                    className={`inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-full transition-all ${
                      active
                        ? ''
                        : 'bg-white/[0.06] text-ink-secondary hover:bg-white/[0.11] hover:text-ink-primary'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        if (filterDragRef.current.moved) return;
                        setActiveFilter('All');
                        setSearchQuery('');
                        setMobileSummaryExpanded(false);
                        setSelectedPills((prev) =>
                          prev.some((p) => p.trim().toLowerCase() === item.toLowerCase())
                            ? prev.filter((p) => p.trim().toLowerCase() !== item.toLowerCase())
                            : [...prev, item]
                        );
                      }}
                      className="min-h-[36px] rounded-l-full pl-3.5 pr-1 text-meta font-medium transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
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
                          : 'text-ink-muted hover:bg-white/[0.14] hover:text-ink-primary'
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
                    {t(lang, 'clear')}{selectedPills.length > 1 ? ` (${selectedPills.length})` : ''}
                  </span>
                </button>
              )}
            </div>
            {filterEdgeFade.left && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-[#080A0E] to-transparent"
              />
            )}
            {filterEdgeFade.right && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#080A0E] to-transparent"
              />
            )}
            </div>
            </div>

            {/* Scrollable transaction list region (full-height swipe zone even when empty/filtered card is short) */}
            <div
              ref={listScrollRef}
              onTouchStart={handleListTouchStart}
              onTouchEnd={handleListTouchEnd}
              className="no-scrollbar min-h-[44dvh] flex-1 space-y-3 lg:min-h-0 lg:overflow-y-auto lg:pb-[calc(var(--dock-clearance,168px)+36px)]"
            >
            {/* Main Transaction List (supports left/right swipe across filter views) */}
            {(state.transactions.length === 0 ||
              filteredTransactions.length > 0 ||
              relatedSearchTransactions.length === 0) && (
            <section
              key={`${activeFilter}|${selectedMonth}|${selectedPills.join(',')}`}
              aria-label="Recent transactions"
              className={`${
                listSlideDir === 'prev'
                  ? 'animate-slide-from-left'
                  : listSlideDir === 'next'
                    ? 'animate-slide-from-right'
                    : 'animate-filter-slide'
              } overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-card)]/85 backdrop-blur-sm`}
            >
              {state.transactions.length === 0 ? (
                <div className="px-5 py-11 text-center">
                  <div
                    className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    <Mic className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-title font-semibold text-ink-primary">
                    {t(lang, 'startTracking')}
                  </p>
                  <p className="mx-auto mt-1.5 max-w-[290px] text-ui leading-relaxed text-ink-muted">
                    Tap the glowing mic below and say <strong className="font-semibold text-ink-primary">&ldquo;Tea 20&rdquo;</strong>, or tap the keyboard button to type manually.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => startVoice(false)}
                      style={{ backgroundColor: 'var(--accent)' }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-ui font-semibold text-white transition-opacity hover:opacity-90"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>{t(lang, 'speakFirst')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualDraft({})}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/[0.08] px-4 text-ui font-medium text-ink-secondary hover:bg-white/[0.14] hover:text-ink-primary"
                    >
                      <Keyboard className="h-3.5 w-3.5" />
                      <span>{t(lang, 'typeManually')}</span>
                    </button>
                  </div>
                </div>
              ) : filteredTransactions.length === 0 && relatedSearchTransactions.length === 0 ? (
                <div className="px-4 py-7 text-center">
                  <p className="mb-1 text-badge font-medium uppercase tracking-[0.06em] text-ink-muted tabular-nums">
                    {(Boolean(searchQuery.trim()) || selectedPills.length > 0) &&
                    state.transactions.some((tx) => !tx.date.startsWith(selectedMonth))
                      ? `All months · 0 ${t(lang, 'entries')}`
                      : `0 ${t(lang, 'entries')}`}
                  </p>
                  <p className="text-body font-medium text-ink-secondary">
                    {searchQuery.trim()
                      ? `0 of ${state.transactions.length} entries match “${searchQuery.trim()}”`
                      : selectedPills.length > 0
                        ? `0 of ${state.transactions.length} entries match ${selectedPills.join(', ')}`
                        : !stats.isCurrentMonth && activeFilter === 'All'
                          ? `No entries in ${formatMonthLabel(selectedMonth)}`
                          : activeFilter === 'Today'
                            ? 'Nothing logged today'
                            : activeFilter === 'This Week'
                              ? 'Nothing logged this week'
                              : activeFilter !== 'All'
                                ? `No ${CATEGORY_MAP[activeFilter as CategoryId]?.label ?? activeFilter} entries ${
                                    stats.isCurrentMonth ? 'this month' : `in ${formatMonthLabel(selectedMonth)}`
                                  }`
                                : t(lang, 'noMatching')}
                  </p>
                  <p className="mt-1 text-meta text-ink-muted">
                    {searchQuery.trim() || selectedPills.length > 0
                      ? `All ${state.transactions.length} saved entries are safe — clear the filter to see them.`
                      : !stats.isCurrentMonth
                        ? 'Jump straight back to this month to see your latest entries.'
                        : activeFilter === 'Today' || activeFilter === 'This Week'
                          ? 'Tap Show all to browse everything from this month.'
                          : `All ${state.transactions.length} saved entries are safe — clear the filter to see them.`}
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    {stats.isCurrentMonth ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveFilter('All');
                          setSelectedPills([]);
                          setIncludedCategories([]);
                          setExcludedCategories([]);
                          setSearchQuery('');
                        }}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-white/[0.16] bg-white/[0.08] px-5 text-ui font-medium text-ink-primary transition-colors hover:bg-white/[0.14] active:scale-95"
                      >
                        {searchQuery.trim()
                          ? 'Clear search'
                          : selectedPills.length > 0 || hasCustomCategoryFilter
                            ? 'Clear filter'
                            : t(lang, 'showAll')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMonth(currentMonth);
                          setActiveFilter('All');
                          setIncludedCategories([]);
                          setExcludedCategories([]);
                        }}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-white/[0.16] bg-white/[0.08] px-5 text-ui font-medium text-ink-primary transition-colors hover:bg-white/[0.14] active:scale-95"
                      >
                        {t(lang, 'backToThisMonth')}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                filteredTransactions.slice(0, effectiveLimit).map((tx, idx, list) => {
                  const meta = getCategoryMeta(tx.category as CategoryId);
                  const smartEmoji = getSmartEmoji(tx.note, tx.category as CategoryId);
                  const isIncome = tx.type === 'income';
                  const isHighlighted = highlightedId === tx.id;
                  const isChecked = selectedIds.includes(tx.id);
                  const showDayDivider = idx === 0 || list[idx - 1].date !== tx.date;

                  return (
                    <Fragment key={tx.id}>
                      {showDayDivider && (
                        <div
                          className={`flex items-center justify-between gap-2 px-4 pb-0.5 ${
                            idx === 0 ? 'pt-2' : 'border-t border-[var(--border-subtle)] pt-2'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="text-badge font-semibold uppercase tracking-[0.06em] text-ink-muted"
                          >
                            {formatReadableDate(tx.date)}
                          </span>
                          {idx === 0 && (
                            <span className="shrink-0 text-badge font-medium text-ink-muted tabular-nums">
                              {hasCustomCategoryFilter && <span className="mr-1">Filtered ·</span>}
                              {(Boolean(searchQuery.trim()) || selectedPills.length > 0) &&
                                filteredTransactions.some((item) => !item.date.startsWith(selectedMonth)) && (
                                  <span className="mr-1">All months ·</span>
                                )}
                              {filteredTransactions.length}{' '}
                              {filteredTransactions.length === 1
                                ? t(lang, 'entrySingular')
                                : t(lang, 'entries')}{' '}
                              ·{' '}
                              <strong className="font-semibold text-ink-primary">
                                {formatMoney(filteredTotal, state.settings.currency, {
                                  compact: true,
                                })}
                              </strong>
                            </span>
                          )}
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
                        className={`flex min-h-[58px] w-full select-none items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/50 ${
                          !showDayDivider ? 'border-t border-[var(--border-subtle)]' : ''
                        } ${
                          isHighlighted ? 'animate-entry-highlight' : idx >= 50 ? 'tx-row-cv' : ''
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
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-[19px]"
                          style={{ backgroundColor: meta.bgTint }}
                          aria-hidden="true"
                        >
                          {smartEmoji}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-2">
                            <p className="truncate text-body font-semibold text-ink-primary">
                              {searchQuery.trim()
                                ? renderHighlightedMatch(tx.note, searchQuery)
                                : tx.note}
                            </p>
                            {isHighlighted && (
                              <span
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent-text)',
                                }}
                                className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-badge font-semibold"
                              >
                                {highlightedReason === 'updated'
                                  ? t(lang, 'updatedEntry')
                                  : t(lang, 'justAdded')}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-meta text-ink-muted">
                            <span className="shrink-0 font-medium text-ink-secondary">
                              {searchQuery.trim()
                                ? renderHighlightedMatch(meta.label, searchQuery)
                                : meta.label}
                            </span>
                            {tx.memo && (
                              <span className="truncate text-ink-muted">
                                ·{' '}
                                {searchQuery.trim()
                                  ? renderHighlightedMatch(tx.memo, searchQuery)
                                  : tx.memo}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <p className="text-body font-semibold text-ink-primary tabular-nums">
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

              {/* Direct search pagination inside the solid direct-matches card */}
              {hasInlineDirectMore && (() => {
                const total = filteredTransactions.length;
                const rem = total - effectiveLimit;
                const nextLimit = getNextExpandLimit(effectiveLimit, total, SEARCH_PAGE_SIZE);
                const step = nextLimit - effectiveLimit;
                return (
                  <div className="flex items-center justify-center border-t border-[var(--border-subtle)] px-4 py-1.5 [overflow-anchor:none]">
                    <button
                      type="button"
                      onClick={(e) => expandWithoutJump(() => setVisibleLimit(nextLimit), e)}
                      className="inline-flex min-h-[34px] items-center justify-center rounded-full bg-white/[0.07] px-4 text-meta font-medium text-ink-secondary transition-colors hover:bg-white/[0.14] hover:text-ink-primary active:scale-95"
                    >
                      {`${t(lang, 'showMore')} ${nextLimit >= total ? rem : step}${t(lang, 'more') ? ` ${t(lang, 'more')}` : ''}`}
                    </button>
                  </div>
                );
              })()}
            </section>
            )}

            {/* Visually distinct separate dashed card for same-category suggestions (excluded from direct match total) */}
            {(Boolean(searchQuery.trim()) || selectedPills.length > 0) &&
              relatedSearchTransactions.length > 0 && (
              <section
                aria-label={relatedSectionLabel}
                className="overflow-hidden rounded-[var(--radius-card)] border border-dashed border-white/[0.14] bg-white/[0.02]"
              >
                <div className="flex items-center justify-between gap-2 border-b border-dashed border-white/[0.1] bg-white/[0.03] px-4 py-1.5">
                  <span className="min-w-0 truncate text-badge font-semibold uppercase tracking-[0.06em] text-ink-secondary">
                    {relatedSectionLabel}
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-badge font-medium text-ink-muted tabular-nums">
                    {relatedSearchTransactions.length} related
                  </span>
                </div>
                {relatedSearchTransactions.slice(0, relatedLimit).map((tx, relIdx) => {
                  const meta = getCategoryMeta(tx.category as CategoryId);
                  const smartEmoji = getSmartEmoji(tx.note, tx.category as CategoryId);
                  return (
                    <button
                      key={`rel_${tx.id}`}
                      type="button"
                      onClick={() => setManualDraft(tx)}
                      className={`flex min-h-[54px] w-full select-none items-center gap-3 px-4 py-1.5 text-left opacity-80 transition-colors hover:bg-white/[0.04] hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/50 ${
                        relIdx > 0 ? 'border-t border-white/[0.06]' : ''
                      }`}
                    >
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[17px]"
                        style={{ backgroundColor: meta.bgTint }}
                        aria-hidden="true"
                      >
                        {smartEmoji}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body font-medium text-ink-secondary">
                          {tx.note}
                        </p>
                        <p className="mt-0.5 truncate text-meta text-ink-muted">
                          {meta.label} · {formatReadableDate(tx.date)}
                        </p>
                      </div>
                      <p className="shrink-0 text-body font-medium text-ink-secondary tabular-nums">
                        {formatMoney(Math.abs(tx.amount), state.settings.currency, {
                          compact: true,
                        })}
                      </p>
                    </button>
                  );
                })}
                {relatedSearchTransactions.length > relatedLimit && (() => {
                  const total = relatedSearchTransactions.length;
                  const rem = total - relatedLimit;
                  const nextLimit = getNextExpandLimit(relatedLimit, total, RELATED_PAGE_SIZE);
                  const step = nextLimit - relatedLimit;
                  return (
                    <div className="flex items-center justify-center border-t border-white/[0.06] px-4 py-1.5 [overflow-anchor:none]">
                      <button
                        type="button"
                        onClick={(e) => expandWithoutJump(() => setRelatedLimit(nextLimit), e)}
                        className="inline-flex min-h-[34px] items-center justify-center rounded-full bg-white/[0.05] px-4 text-meta font-medium text-ink-secondary transition-colors hover:bg-white/[0.1] hover:text-ink-primary active:scale-95"
                      >
                        {`${t(lang, 'showMore')} ${nextLimit >= total ? rem : step}${t(lang, 'more') ? ` ${t(lang, 'more')}` : ''}`}
                      </button>
                    </div>
                  );
                })()}
              </section>
            )}

            {/* Fast 2–3 click max single-button pagination for main list (zero scroll jump) */}
            {!hasInlineDirectMore && filteredTransactions.length > effectiveLimit && (() => {
              const total = filteredTransactions.length;
              const rem = total - effectiveLimit;
              const initialSize = searchQuery.trim() ? SEARCH_PAGE_SIZE : PAGE_SIZE;
              const nextLimit = getNextExpandLimit(effectiveLimit, total, initialSize);
              const step = nextLimit - effectiveLimit;
              return (
                <div className="flex items-center justify-center pt-0.5 [overflow-anchor:none]">
                  <button
                    type="button"
                    onClick={(e) => expandWithoutJump(() => setVisibleLimit(nextLimit), e)}
                    className="min-h-[40px] rounded-full border border-[var(--border-subtle)] bg-white/[0.06] px-5 text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.12] hover:text-ink-primary active:scale-95"
                  >
                    {`${t(lang, 'showMore')} ${nextLimit >= total ? rem : step}${t(lang, 'more') ? ` ${t(lang, 'more')}` : ''}`}
                  </button>
                </div>
              );
            })()}
            </div>
          </div>
        </div>
      </div>

      {/* Subtle floating jump-to-top button once scrolled far down a long month */}
      {showScrollTop && !selectMode && !searchFocused && deletedStack.length === 0 && !undoEdit && (
        <button
          type="button"
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            listScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-label="Scroll back to top"
          style={{ bottom: `calc(${Math.max(dockClearance, 118)}px + 10px)` }}
          className="animate-fade-in fixed right-4 z-20 inline-flex min-h-[36px] items-center gap-1 rounded-full border border-white/[0.14] bg-[#161B26]/92 px-3 text-meta font-medium text-ink-secondary shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition-colors hover:bg-[#1E2534] hover:text-ink-primary active:scale-95"
        >
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Top</span>
        </button>
      )}

      {/* Pinned non-flickering 5-second stacked Undo toast (shared high-contrast ToastBanner) */}
      {deletedStack.length > 0 && (
        <ToastBanner
          message={
            deletedStack.length === 1
              ? `Deleted ${deletedStack[0].note}`
              : `Deleted ${deletedStack.length} entries`
          }
          actionLabel={t(lang, 'undo')}
          actionIcon={<Undo2 className="h-3.5 w-3.5" />}
          actionVariant="subtle"
          onAction={handleUndoDelete}
          bottomClassName="bottom-[148px]"
        />
      )}

      {/* 5-second Undo Edit toast */}
      {undoEdit && deletedStack.length === 0 && (
        <ToastBanner
          message={`Updated ${undoEdit.note}`}
          actionLabel={t(lang, 'undo')}
          actionIcon={<Undo2 className="h-3.5 w-3.5" />}
          actionVariant="subtle"
          bottomClassName="bottom-[140px]"
          onAction={() => {
            const prevTx = undoEdit;
            setUndoEdit(null);
            setState((prev) => ({
              ...prev,
              transactions: prev.transactions.map((t) =>
                t.id === prevTx.id ? prevTx : t
              ),
            }));
            if (userRef.current) {
              pendingCloudDeletesRef.current.delete(prevTx.id);
              pendingCloudUpsertsRef.current.set(prevTx.id, prevTx);
              persistPendingQueue();
              void upsertExpenseInCloud(userRef.current.uid, prevTx)
                .then(() => {
                  pendingCloudUpsertsRef.current.delete(prevTx.id);
                  persistPendingQueue();
                })
                .catch(() => setSyncStatus('offline'));
            }
            showHint('Change undone.', 1800);
          }}
        />
      )}

      {/* Clickable 6-second Reminder Saved action banner — wraps up to 2 lines, unmissable */}
      {reminderSavedBanner && deletedStack.length === 0 && !undoEdit && (
        <ToastBanner
          icon={<Bell className="h-4 w-4" style={{ color: 'var(--accent-text)' }} />}
          message={reminderSavedBanner.label}
          actionLabel="View"
          actionVariant="accent"
          bottomClassName="bottom-[148px]"
          onAction={() => {
            returnToSettingsRef.current = false;
            openRemindersWithOptionalHighlight(reminderSavedBanner.id);
          }}
        />
      )}

      {/* Unified Calm Bottom Voice Dock — completely hidden whenever searching so results get full screen */}
      {!searchFocused && !searchQuery.trim() && (
        <VoiceDock
          orbState={orbState}
          language={lang}
          detectedType={detectedVoiceType}
          interimText={voice.interimText}
          livePills={livePills}
          statusHint={statusHint}
          hideIdleLabel={!state.isDemo && state.transactions.length >= 2}
          onTapStartStop={() => {
            stopSpeaking();
            if (voice.isActive) {
              voice.stop();
            } else {
              startVoice(false);
            }
          }}
          onHoldStart={() => {
            stopSpeaking();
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
            stopSpeaking();
            voice.cancel();
            setManualDraft({});
          }}
          onHeightChange={handleDockHeightChange}
        />
      )}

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

      {/* Unified Add / Edit Expense & Reminder Drawer */}
      {(manualDraft !== null || editingReminder !== null) && (
        <ManualEntryDrawer
          currency={state.settings.currency}
          language={lang}
          askWhenUnsure={state.settings.askWhenUnsure ?? true}
          selectedInterests={state.settings.selectedInterests}
          transactions={state.transactions}
          customQuickItems={state.settings.customQuickItems}
          initialEntry={manualDraft ?? undefined}
          initialReminder={editingReminder}
          forceReminderMode={forceReminderMode}
          onSave={handleSaveManual}
          onAddAgainToday={(payload) => {
            setManualDraft(null);
            commitNewTransaction(payload);
          }}
          frequentItems={frequentQuickItems}
          onQuickRepeat={(item) => {
            setManualDraft(null);
            commitNewTransaction({
              amount: item.amount,
              type: 'expense',
              category: item.category,
              paymentMode: item.paymentMode,
              date: toLocalDateISO(),
              note: item.note,
            });
          }}
          onSaveReminder={handleSaveReminder}
          onDelete={handleDeleteEntry}
          onDeleteReminder={handleDeleteReminder}
          onClose={() => {
            const shouldReturn = returnToRemindersRef.current;
            returnToRemindersRef.current = false;
            setManualDraft(null);
            setEditingReminder(null);
            setForceReminderMode(false);
            if (shouldReturn) setShowReminders(true);
          }}
        />
      )}

      {/* Multi-select Include / Exclude Category Filter Sheet */}
      {showCategoryFilterSheet && (
        <CategoryFilterSheet
          transactions={state.transactions.filter((tx) => tx.date.startsWith(selectedMonth))}
          currency={state.settings.currency}
          scopeLabel={formatMonthLabel(selectedMonth)}
          includedCategories={includedCategories}
          excludedCategories={excludedCategories}
          onApply={(inc, exc) => {
            setSearchQuery('');
            setSelectedPills([]);
            setActiveFilter('All');
            setIncludedCategories(inc);
            setExcludedCategories(exc);
          }}
          onClose={() => setShowCategoryFilterSheet(false)}
        />
      )}

      {/* Personalization Sheet */}
      {showOnboarding && (
        <InterestOnboarding
          initialSelected={state.settings.selectedInterests}
          transactions={state.transactions}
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
            showHint('Categories updated', 2200);
          }}
          onSkip={() => setShowOnboarding(false)}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <Suspense fallback={null}>
        <SettingsModal
          settings={state.settings}
          isDemo={Boolean(state.isDemo)}
          entryCount={state.transactions.length}
          installStatus={installStatus}
          user={user}
          authBusy={authBusy}
          authError={authError}
          syncStatus={syncStatus}
          autoFocusBudget={autoFocusBudget}
          highlightSetting={highlightSetting}
          onSignIn={async () => {
            recordActionBreadcrumb('sign_in');
            setAuthBusy(true);
            setAuthError(null);
            try {
              await signInWithGoogle();
              showHint('Signed in — syncing your expenses!', 2400);
            } catch (err) {
              setAuthError(getReadableAuthError(err));
            } finally {
              setAuthBusy(false);
            }
          }}
          onSignInRedirect={async () => {
            recordActionBreadcrumb('sign_in_redirect');
            setAuthBusy(true);
            setAuthError(null);
            try {
              await signInWithGoogleRedirect();
            } catch (err) {
              setAuthError(getReadableAuthError(err));
              setAuthBusy(false);
            }
          }}
          onSignOut={async () => {
            recordActionBreadcrumb('sign_out');
            try {
              if (settingsSyncTimerRef.current !== null) {
                window.clearTimeout(settingsSyncTimerRef.current);
                settingsSyncTimerRef.current = null;
              }
              saveSafetySnapshot('Before sign out', stateRef.current);
              setSafetySnapshots(loadSafetySnapshots());
              await signOutFromGoogle();
              cloudInitializedUidRef.current = null;
              pendingCloudUpsertsRef.current.clear();
              pendingCloudDeletesRef.current.clear();
              pendingCloudRemUpsertsRef.current.clear();
              pendingCloudRemDeletesRef.current.clear();
              pendingSettingsSyncRef.current = null;
              clearOfflineQueue();
              setCloudUploadText(null);
              setPendingCloudMerge(null);
              setAuthError(null);
              const fresh = createDefaultSettings(state.settings.currency);
              setState({
                transactions: [],
                reminders: [],
                settings: {
                  ...fresh,
                  language: state.settings.language,
                  accentTheme: state.settings.accentTheme,
                  hasSeenGuide: true,
                },
                isDemo: false,
              });
              setShowSettings(false);
              showHint('Signed out — screen cleared. Sign in anytime to restore your account.', 3200);
            } catch {
              showHint('Could not sign out right now.', 2400);
            }
          }}
          onDeleteCloudData={async () => {
            if (!user) return;
            try {
              await deleteAllCloudUserData(user.uid);
              showHint('Cloud copy deleted.', 2600);
            } catch {
              showHint('Could not delete cloud copy right now.', 2600);
            }
          }}
          onUpdateSettings={(patch) => {
            handleUpdateSettings(patch);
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
          onOpenImportHelper={() => {
            returnToSettingsRef.current = true;
            setShowSettings(false);
            setShowImportHelper(true);
          }}
          onOpenVersionHistory={() => {
            returnToSettingsRef.current = true;
            setShowSettings(false);
            setShowVersionHistory(true);
          }}
          onShare={() => {
            void handleShare();
          }}
          onReplayGuide={() => {
            setShowSettings(false);
            setShowGuide(true);
          }}
          onOpenFeedback={() => {
            returnToSettingsRef.current = true;
            setShowSettings(false);
            setShowFeedback(true);
          }}
          onOpenMicHelp={() => {
            returnToSettingsRef.current = true;
            setShowSettings(false);
            setMicHelpReason('permission');
          }}
          onOpenPrivacy={() => {
            returnToSettingsRef.current = true;
            setShowSettings(false);
            setShowPrivacy(true);
          }}
          reminderCount={activeReminders.filter((r) => !r.paused).length}
          highlightReminders={Boolean(pendingReminderHighlightId)}
          latestSnapshotLabel={safetySnapshots[0]?.label ?? null}
          onRecoverSnapshot={() => {
            recordActionBreadcrumb('recover_snapshot');
            const latest = safetySnapshots[0];
            if (!latest) return;
            setShowSettings(false);
            runWithBusyOverlay('restoring', 550, () => {
              setState({ ...latest.state, isDemo: false });
            });
            if (userRef.current) {
              void syncBackupToCloud(
                'merge',
                latest.state.transactions,
                latest.state.reminders ?? [],
                latest.state.settings
              );
            }
            const newest = [...latest.state.transactions].sort(
              (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
            )[0];
            if (newest) {
              setSelectedMonth(newest.date.slice(0, 7));
            }
            showHint(`Recovered ${latest.state.transactions.length} entries.`, 2800);
          }}
          onOpenReminders={() => {
            returnToSettingsRef.current = true;
            openRemindersWithOptionalHighlight();
          }}
          onInstallApp={async () => {
            const outcome = await installStatus.promptInstall();
            if (outcome === 'accepted') {
              showHint('Kharcha installed!', 2600);
            } else if (outcome === 'unavailable') {
              showHint('Use your browser menu → Add to Home screen.', 3200);
            }
          }}
          onResetAll={async () => {
            saveSafetySnapshot('Before clear device', stateRef.current);
            setSafetySnapshots(loadSafetySnapshots());
            const fresh = createDefaultSettings(state.settings.currency);
            setShowSettings(false);
            const wasSignedIn = Boolean(userRef.current);
            if (wasSignedIn) {
              if (settingsSyncTimerRef.current !== null) {
                window.clearTimeout(settingsSyncTimerRef.current);
                settingsSyncTimerRef.current = null;
              }
              await signOutFromGoogle().catch(() => {});
              cloudInitializedUidRef.current = null;
              pendingCloudUpsertsRef.current.clear();
              pendingCloudDeletesRef.current.clear();
              pendingCloudRemUpsertsRef.current.clear();
              pendingCloudRemDeletesRef.current.clear();
              pendingSettingsSyncRef.current = null;
              clearOfflineQueue();
              setCloudUploadText(null);
            }
            runWithBusyOverlay('clearing', 500, () => {
              setState({
                transactions: [],
                reminders: [],
                settings: { ...fresh, accentTheme: state.settings.accentTheme, hasSeenGuide: true },
                isDemo: false,
              });
            });
            showHint(
              wasSignedIn
                ? 'Device cleared & signed out (Google Cloud copy kept safe).'
                : 'All data cleared on this device.',
              3200
            );
          }}
          onClose={() => {
            returnToSettingsRef.current = false;
            setAutoFocusBudget(false);
            setHighlightSetting(null);
            setShowSettings(false);
          }}
        />
        </Suspense>
      )}

      {/* Restore Choice Modal (Merge vs Replace when real entries already exist) */}
      {pendingRestore && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Restore entries"
          className="fixed inset-0 z-[60] flex items-center justify-center touch-none overscroll-none bg-black/70 px-5 backdrop-blur-xs animate-fade-in"
          onClick={() => setPendingRestore(null)}
        >
          <div
            className="w-full max-w-[min(460px,92vw)] rounded-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-title font-semibold text-ink-primary">Restore {pendingRestore.transactions.length} entries</h3>
            <p className="mt-1.5 text-ui leading-relaxed text-ink-muted">
              You already have {state.transactions.length} saved{' '}
              {state.transactions.length === 1 ? 'entry' : 'entries'}. Would you like to merge them
              or replace everything with the backup?
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  const backup = pendingRestore;
                  setPendingRestore(null);
                  saveSafetySnapshot('Before backup merge', stateRef.current);
                  setSafetySnapshots(loadSafetySnapshots());
                  const { merged, addedCount } = mergeTransactions(
                    stateRef.current.transactions,
                    backup.transactions
                  );
                  const remMap = new Map<string, Reminder>();
                  (stateRef.current.reminders ?? []).forEach((r) => remMap.set(r.id, r));
                  (backup.reminders ?? []).forEach((r) => remMap.set(r.id, r));
                  const mergedRems = Array.from(remMap.values());
                  runWithBusyOverlay('restoring', 650, () => {
                    setState((prev) => ({
                      ...prev,
                      transactions: merged,
                      reminders: mergedRems,
                      isDemo: false,
                    }));
                  });
                  void syncBackupToCloud('merge', merged, mergedRems);
                  showHint(
                    addedCount > 0
                      ? `Merged — added ${addedCount} new entries.`
                      : 'All entries from backup were already saved.',
                    3000
                  );
                }}
                style={{ backgroundColor: 'var(--accent)' }}
                className="min-h-[44px] w-full rounded-xl text-ui font-semibold text-white hover:opacity-90"
              >
                Merge with current entries
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = pendingRestore;
                  setPendingRestore(null);
                  saveSafetySnapshot('Before backup replace', stateRef.current);
                  setSafetySnapshots(loadSafetySnapshots());
                  runWithBusyOverlay('restoring', 650, () => {
                    setState(next);
                  });
                  void syncBackupToCloud(
                    'replace',
                    next.transactions,
                    next.reminders ?? [],
                    next.settings
                  );
                  showHint(`Replaced with ${next.transactions.length} entries.`, 2800);
                }}
                className="min-h-[44px] w-full rounded-xl bg-white/[0.08] text-ui font-medium text-ink-primary hover:bg-white/[0.14]"
              >
                Replace with backup only
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="min-h-[40px] w-full rounded-xl text-ui text-ink-muted hover:text-ink-primary"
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
          className="fixed inset-0 z-[60] flex items-center justify-center touch-none overscroll-none bg-black/70 px-5 backdrop-blur-xs animate-fade-in"
          onClick={() => setDuplicateCandidate(null)}
        >
          <div
            className="w-full max-w-[min(460px,92vw)] rounded-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-title font-semibold text-ink-primary">Already added just now</h3>
            <p className="mt-1.5 text-ui leading-relaxed text-ink-muted">
              You saved <strong className="text-ink-primary">{duplicateCandidate.note}</strong> (
              {formatMoney(duplicateCandidate.amount, state.settings.currency, { compact: true })})
              a moment ago. Add it again?
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDuplicateCandidate(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-white/[0.08] text-ui font-medium text-ink-primary hover:bg-white/[0.14]"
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
                className="min-h-[44px] flex-1 rounded-xl text-ui font-semibold text-white hover:opacity-90"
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
          className="fixed inset-0 z-[60] flex items-center justify-center touch-none overscroll-none bg-black/70 px-5 backdrop-blur-xs animate-fade-in"
          onClick={() => setShowExportConfirm(false)}
        >
          <div
            className="w-full max-w-[min(460px,92vw)] rounded-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-title font-semibold text-ink-primary">Download your expenses?</h3>
            <p className="mt-1.5 text-ui leading-relaxed text-ink-muted">
              Save all {state.transactions.length}{' '}
              {state.transactions.length === 1 ? 'entry' : 'entries'} as a spreadsheet that opens in
              Excel or Google Sheets — and can be restored anytime.
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowExportConfirm(false)}
                className="min-h-[44px] flex-1 rounded-xl bg-white/[0.08] text-ui font-medium text-ink-primary hover:bg-white/[0.14]"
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
                className="min-h-[44px] flex-1 rounded-xl text-ui font-semibold text-white hover:opacity-90"
              >
                Download
              </button>
            </div>
          </div>
        </div>
      )}

      {/* First-time Cloud Sign-in Choice Prompt (clear one-job options + Import backup) */}
      {pendingCloudMerge && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose which entries to keep"
          className="fixed inset-0 z-[85] flex items-center justify-center touch-none overscroll-none bg-black/75 px-5 backdrop-blur-xs animate-fade-in"
        >
          <div className="animate-sheet-up w-full max-w-[min(460px,92vw)] rounded-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)] p-5 shadow-2xl">
            <h2 className="text-title font-semibold text-ink-primary">Choose how to sync</h2>
            <p className="mt-2 text-ui leading-relaxed text-ink-secondary">
              <strong className="text-ink-primary">{state.transactions.length}</strong> entries on this device and{' '}
              <strong className="text-ink-primary">{pendingCloudMerge.cloudTransactions.length}</strong> in your Google account.
            </p>
            <input
              ref={mergeFileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    handleRestoreFile(reader.result);
                  }
                };
                reader.readAsText(file);
                e.target.value = '';
              }}
            />
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={async () => {
                  recordActionBreadcrumb('merge_cloud');
                  const target = pendingCloudMerge;
                  setPendingCloudMerge(null);
                  saveSafetySnapshot('Before cloud merge', stateRef.current);
                  setSafetySnapshots(loadSafetySnapshots());
                  const { merged } = mergeTransactions(
                    target.cloudTransactions,
                    stateRef.current.transactions
                  );
                  const remMap = new Map<string, Reminder>();
                  target.cloudReminders.forEach((r) => remMap.set(r.id, r));
                  (stateRef.current.reminders ?? []).forEach((r) => remMap.set(r.id, r));
                  const mergedRems = Array.from(remMap.values());
                  const mergedSettings = mergeSafeSettings(
                    stateRef.current.settings,
                    target.cloudSettings
                  );
                  setState({
                    transactions: merged,
                    settings: mergedSettings,
                    reminders: mergedRems,
                    isDemo: false,
                  });
                  await syncBackupToCloud('merge', merged, mergedRems, mergedSettings);
                }}
                style={{ backgroundColor: 'var(--accent)' }}
                className="min-h-[46px] w-full rounded-full text-ui font-semibold text-white hover:opacity-90"
              >
                Merge both (keep all)
              </button>
              <button
                type="button"
                onClick={() => {
                  recordActionBreadcrumb('use_cloud_only');
                  const target = pendingCloudMerge;
                  setPendingCloudMerge(null);
                  saveSafetySnapshot('Before use cloud only', stateRef.current);
                  setSafetySnapshots(loadSafetySnapshots());
                  setState((prev) => ({
                    ...prev,
                    transactions: target.cloudTransactions,
                    reminders: target.cloudReminders,
                    settings: mergeSafeSettings(stateRef.current.settings, target.cloudSettings),
                    isDemo: false,
                  }));
                  showHint('Loaded Google account entries.', 2400);
                }}
                className="min-h-[44px] w-full rounded-full bg-white/[0.08] text-ui font-medium text-ink-primary hover:bg-white/[0.14]"
              >
                Use Google account only
              </button>
              <button
                type="button"
                onClick={() => mergeFileInputRef.current?.click()}
                className="min-h-[42px] w-full rounded-full border border-[var(--border-subtle)] bg-transparent text-ui font-medium text-ink-secondary hover:bg-white/[0.06] hover:text-ink-primary"
              >
                Import backup file &amp; merge
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unit-price quantity prompt (e.g. "Kinder Joy 50 each") */}
      {pendingQtyItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="How many items?"
          className="fixed inset-0 z-[80] flex items-center justify-center touch-none overscroll-none bg-black/70 px-5 backdrop-blur-xs animate-fade-in"
          onClick={() => setPendingQtyItem(null)}
        >
          <div
            className="animate-sheet-up w-full max-w-[min(460px,92vw)] rounded-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-title font-semibold text-ink-primary">How many?</h3>
            <p className="mt-1 text-ui text-ink-muted">
              {pendingQtyItem.note} ·{' '}
              <span className="font-semibold text-ink-primary">
                {formatMoney(pendingQtyItem.unitPrice, state.settings.currency, { compact: true })}
              </span>{' '}
              each
            </p>
            <div className="mt-4 grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((qty) => (
                <button
                  key={qty}
                  type="button"
                  onClick={() => {
                    const item = pendingQtyItem;
                    setPendingQtyItem(null);
                    commitNewTransaction({
                      amount: Math.round(qty * item.unitPrice * 100) / 100,
                      type: 'expense',
                      category: item.category,
                      paymentMode: item.paymentMode,
                      note: `${item.note} (${qty} × ${item.unitPrice})`.slice(0, 80),
                      date: item.date,
                    });
                  }}
                  className="flex min-h-[52px] flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-white/[0.05] text-ink-primary transition-colors hover:bg-white/[0.12] active:scale-95"
                >
                  <span className="text-body font-bold">{qty}</span>
                  <span className="text-badge text-ink-muted tabular-nums">
                    {formatMoney(qty * pendingQtyItem.unitPrice, state.settings.currency, {
                      compact: true,
                    })}
                  </span>
                </button>
              ))}
            </div>
            <form
              autoComplete="off"
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const qty = Math.round(Number(customQtyInput));
                if (!Number.isFinite(qty) || qty < 1 || qty > 500) return;
                const item = pendingQtyItem;
                setPendingQtyItem(null);
                commitNewTransaction({
                  amount: Math.round(qty * item.unitPrice * 100) / 100,
                  type: 'expense',
                  category: item.category,
                  paymentMode: item.paymentMode,
                  note: `${item.note} (${qty} × ${item.unitPrice})`.slice(0, 80),
                  date: item.date,
                });
              }}
            >
              <input
                type="number"
                name="kharcha-qty"
                autoComplete="off"
                min={1}
                max={500}
                inputMode="numeric"
                value={customQtyInput}
                onChange={(e) => setCustomQtyInput(e.target.value)}
                placeholder="Other count (e.g. 6)"
                className="min-h-[42px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 text-ui text-ink-primary placeholder:text-ink-muted focus:border-white/30 focus:outline-none"
              />
              <button
                type="submit"
                style={{ backgroundColor: 'var(--accent)' }}
                className="min-h-[42px] rounded-xl px-4 text-ui font-semibold text-white hover:opacity-90"
              >
                Add
              </button>
            </form>
            <button
              type="button"
              onClick={() => setPendingQtyItem(null)}
              className="mt-2.5 min-h-[38px] w-full rounded-xl text-ui text-ink-muted hover:text-ink-primary"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Feedback Sheet (direct send — no Gmail redirect) */}
      {showFeedback && (
        <Suspense fallback={null}>
          <FeedbackModal
            onSent={() => {
              setShowFeedback(false);
              if (returnToSettingsRef.current) {
                returnToSettingsRef.current = false;
                setShowSettings(true);
              }
              showHint('Feedback sent — thank you!', 2800);
            }}
            onClose={() => {
              setShowFeedback(false);
              if (returnToSettingsRef.current) {
                returnToSettingsRef.current = false;
                setShowSettings(true);
              }
            }}
          />
        </Suspense>
      )}

      {/* Step-by-step Phone & Laptop Mic Help */}
      {micHelpReason && (
        <Suspense fallback={null}>
          <MicHelpModal
            reason={micHelpReason}
            soundEnabled={state.settings.soundEnabled}
            voiceRepliesEnabled={state.settings.voiceRepliesEnabled ?? true}
            onEnableSound={() => {
              handleUpdateSettings({ soundEnabled: true, voiceRepliesEnabled: true });
              showHint('Sound & voice replies turned on.', 2200);
            }}
            onRetryMic={() => {
              startVoice(false);
            }}
            onClose={() => {
              setMicHelpReason(null);
              if (returnToSettingsRef.current) {
                returnToSettingsRef.current = false;
                setShowSettings(true);
              }
            }}
          />
        </Suspense>
      )}

      {/* Privacy & Collapsible FAQ */}
      {showPrivacy && (
        <Suspense fallback={null}>
          <PrivacyFaqModal
            onClose={() => {
              setShowPrivacy(false);
              if (returnToSettingsRef.current) {
                returnToSettingsRef.current = false;
                setShowSettings(true);
              }
            }}
          />
        </Suspense>
      )}

      {/* Version History & Future List */}
      {showVersionHistory && (
        <Suspense fallback={null}>
          <VersionHistoryModal
            onClose={() => {
              setShowVersionHistory(false);
              if (returnToSettingsRef.current) {
                returnToSettingsRef.current = false;
                setShowSettings(true);
              }
            }}
          />
        </Suspense>
      )}

      {/* 3-step useful Recap cards: real category colors, calm neutral buttons, zero bloat, 1-tap filter & + Remind */}
      {showYearReview && yearInReviewData && (() => {
        const TOTAL_RECAP_STEPS = 3;
        const step = Math.min(TOTAL_RECAP_STEPS - 1, Math.max(0, yearReviewStep));
        const fmt = (val: number) =>
          yearReviewHideAmounts
            ? '••••'
            : formatMoney(val, state.settings.currency, { compact: true });
        const hasRepeats = yearInReviewData.repeatedItems.length > 0;
        const isLast = step === TOTAL_RECAP_STEPS - 1;

        const handleFilterFromRecap = (catId: CategoryId) => {
          setShowYearReview(false);
          setSearchQuery('');
          if (yearInReviewData.isSingleMonth) {
            setSelectedMonth(yearInReviewData.onlyMonthPrefix);
          }
          setActiveFilter(catId);
        };

        const handleRemindFromRecap = (payload: {
          note: string;
          amount: number;
          category: CategoryId;
          date: string;
        }) => {
          const base = new Date(`${payload.date}T12:00:00`);
          const now = new Date();
          const day = Number.isNaN(base.getTime()) ? now.getDate() : base.getDate();
          let targetYear = now.getFullYear();
          let targetMonth = now.getMonth() + 1; // next month
          if (targetMonth > 11) {
            targetMonth = 0;
            targetYear += 1;
          }
          const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
          const clampedDay = Math.min(day, maxDay);
          const nextDueISO = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;

          setShowYearReview(false);
          setForceReminderMode(true);
          setManualDraft({
            note: payload.note,
            amount: payload.amount,
            category: payload.category,
            date: nextDueISO,
            type: 'expense',
          });
        };

        return (
          <SheetShell
            ariaLabel={
              yearInReviewData.isSingleMonth
                ? `${yearInReviewData.singleMonthLabel} Recap`
                : `${yearInReviewData.year} Year in Review`
            }
            title={
              yearInReviewData.isSingleMonth
                ? `${yearInReviewData.singleMonthLabel} recap`
                : `${yearInReviewData.year} recap`
            }
            headerMeta={`${step + 1} / ${TOTAL_RECAP_STEPS}`}
            icon={<Sparkles className="h-[17px] w-[17px]" />}
            iconClassName="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-ink-secondary"
            headerRight={
              <button
                type="button"
                onClick={() => setYearReviewHideAmounts((v) => !v)}
                aria-label={yearReviewHideAmounts ? 'Show amounts' : 'Hide amounts'}
                title={yearReviewHideAmounts ? 'Show amounts' : 'Hide amounts'}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-secondary transition-colors hover:bg-white/[0.12] hover:text-ink-primary"
              >
                {yearReviewHideAmounts ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            }
            zIndexClass="z-[72]"
            onClose={() => setShowYearReview(false)}
            footer={
              <div className="space-y-2.5">
                <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                  {[0, 1, 2].map((idx) => (
                    <span
                      key={idx}
                      style={
                        idx === step
                          ? { backgroundColor: 'var(--accent-bright)' }
                          : undefined
                      }
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        idx === step ? 'w-5 opacity-85' : 'w-1.5 bg-white/[0.18]'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex gap-2">
                  {step > 0 && (
                    <button
                      type="button"
                      onClick={() => setYearReviewStep((s) => Math.max(0, s - 1))}
                      className="min-h-[44px] rounded-[14px] border border-[var(--border-subtle)] bg-transparent px-5 text-body font-medium text-ink-secondary transition-colors hover:bg-white/[0.07] hover:text-ink-primary"
                    >
                      Back
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (isLast) setShowYearReview(false);
                      else setYearReviewStep((s) => Math.min(TOTAL_RECAP_STEPS - 1, s + 1));
                    }}
                    className="min-h-[44px] flex-1 rounded-[14px] bg-white text-body font-semibold text-[#0B0E14] transition-colors hover:bg-white/90 active:scale-[0.98]"
                  >
                    {isLast ? 'Done' : 'Next'}
                  </button>
                </div>
              </div>
            }
          >
            <div
              className="min-h-[205px] py-2"
              onTouchStart={(e) => {
                yearReviewSwipeRef.current = {
                  x: e.touches[0]?.clientX ?? 0,
                  y: e.touches[0]?.clientY ?? 0,
                };
              }}
              onTouchEnd={(e) => {
                const start = yearReviewSwipeRef.current;
                yearReviewSwipeRef.current = null;
                if (!start) return;
                const dx = (e.changedTouches[0]?.clientX ?? 0) - start.x;
                const dy = (e.changedTouches[0]?.clientY ?? 0) - start.y;
                if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
                  if (dx < 0 && step < TOTAL_RECAP_STEPS - 1) setYearReviewStep((s) => s + 1);
                  if (dx > 0 && step > 0) setYearReviewStep((s) => s - 1);
                }
              }}
            >
              {/* Slide 1: Crisp summary + 2 real useful stats (zero filler prose) */}
              {step === 0 && (
                <div className="animate-fade-in space-y-5 text-center">
                  <div className="space-y-1 pt-1">
                    <p className="text-meta font-medium text-ink-muted">
                      {regionalGreeting ||
                        (yearInReviewData.isSingleMonth
                          ? yearInReviewData.singleMonthLabel
                          : `${yearInReviewData.activeMonths} months tracked`)}
                    </p>
                    <p className="text-[clamp(2.25rem,8vw,2.75rem)] font-bold leading-tight tracking-tight text-ink-primary tabular-nums">
                      {fmt(yearInReviewData.totalSpent)}
                    </p>
                    <p className="text-ui text-ink-secondary tabular-nums">
                      {yearInReviewData.entryCount}{' '}
                      {yearInReviewData.entryCount === 1 ? 'entry' : 'entries'} ·{' '}
                      {yearInReviewData.isSingleMonth
                        ? `${fmt(yearInReviewData.dailyAvg)}/day`
                        : `${fmt(yearInReviewData.monthlyAvg)}/mo`}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-left">
                    {!yearInReviewData.isSingleMonth &&
                    yearInReviewData.biggestMonth &&
                    yearInReviewData.calmestMonth &&
                    yearInReviewData.biggestMonth.prefix !== yearInReviewData.calmestMonth.prefix ? (
                      <>
                        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5">
                          <p className="text-meta text-ink-muted">Highest month</p>
                          <p className="mt-1 truncate text-body font-semibold text-ink-primary">
                            {yearInReviewData.biggestMonth.label}
                          </p>
                          <p className="text-meta text-ink-secondary tabular-nums">
                            {fmt(yearInReviewData.biggestMonth.total)}
                          </p>
                        </div>
                        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5">
                          <p className="text-meta text-ink-muted">Lowest month</p>
                          <p className="mt-1 truncate text-body font-semibold text-ink-primary">
                            {yearInReviewData.calmestMonth.label}
                          </p>
                          <p className="text-meta text-ink-secondary tabular-nums">
                            {fmt(yearInReviewData.calmestMonth.total)}
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        {yearInReviewData.highestDay && (
                          <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5">
                            <p className="text-meta text-ink-muted">Highest day</p>
                            <p className="mt-1 truncate text-body font-semibold text-ink-primary">
                              {formatReadableDate(yearInReviewData.highestDay.date)}
                            </p>
                            <p className="text-meta text-ink-secondary tabular-nums">
                              {fmt(yearInReviewData.highestDay.total)}
                            </p>
                          </div>
                        )}
                        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5">
                          <p className="text-meta text-ink-muted">Categories</p>
                          <p className="mt-1 text-body font-semibold text-ink-primary tabular-nums">
                            {yearInReviewData.categoriesUsed} used
                          </p>
                          <p className="text-meta text-ink-secondary">
                            {yearInReviewData.topCategory
                              ? `Top: ${getCategoryMeta(yearInReviewData.topCategory.id).label}`
                              : 'Logged'}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Slide 2: Real category colors, stacked bar, ZERO duplicate copy, 1-tap filter */}
              {step === 1 && yearInReviewData.topCategories.length > 0 && (
                <div className="animate-slide-from-right space-y-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-ui font-semibold text-ink-primary">Top categories</p>
                    <p className="text-meta text-ink-muted">Tap to filter</p>
                  </div>

                  {/* Multi-color stacked overview bar matching home CategoryBar */}
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    {yearInReviewData.topCategories.map((cat) => {
                      const meta = getCategoryMeta(cat.id);
                      return (
                        <div
                          key={cat.id}
                          style={{
                            width: `${Math.max(4, cat.pct)}%`,
                            backgroundColor: meta.color,
                          }}
                          className="h-full"
                        />
                      );
                    })}
                  </div>

                  <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
                    {yearInReviewData.topCategories.map((cat) => {
                      const meta = getCategoryMeta(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleFilterFromRecap(cat.id)}
                          className="group flex w-full flex-col gap-1.5 px-4 py-3 text-left transition-colors hover:bg-white/[0.04] active:bg-white/[0.07]"
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-2 text-ui font-medium text-ink-primary">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: meta.color }}
                                aria-hidden="true"
                              />
                              <span className="truncate">{meta.label}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5 text-meta text-ink-secondary tabular-nums">
                              <span>
                                {cat.pct}% · {fmt(cat.total)}
                              </span>
                              <ChevronRight className="h-3.5 w-3.5 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink-primary" aria-hidden="true" />
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${Math.max(4, cat.pct)}%`,
                                backgroundColor: meta.color,
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Slide 3: Smart action — ZERO apology copy, real dots + 1-tap + Remind */}
              {step === 2 && (
                <div className="animate-slide-from-right space-y-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-ui font-semibold text-ink-primary">
                      {hasRepeats ? 'Repeat favorites' : 'Worth remembering'}
                    </p>
                    <p className="text-meta text-ink-muted">Set a reminder</p>
                  </div>

                  <div className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4">
                    {(hasRepeats
                      ? yearInReviewData.repeatedItems.map((item) => ({
                          key: item.note,
                          title: item.note,
                          sub: `${item.count}× · ${getCategoryMeta(item.category).label}`,
                          amount: item.total,
                          remindAmount: Math.round(item.total / Math.max(1, item.count)),
                          category: item.category,
                          date: item.lastDate,
                        }))
                      : yearInReviewData.biggestItems.map((item, idx) => ({
                          key: `${item.note}_${idx}`,
                          title: item.note,
                          sub: `${getCategoryMeta(item.category).label} · ${formatReadableDate(item.date)}`,
                          amount: item.total,
                          remindAmount: item.total,
                          category: item.category,
                          date: item.date,
                        }))
                    ).map((row) => {
                      const meta = getCategoryMeta(row.category);
                      return (
                        <div
                          key={row.key}
                          className="flex items-center justify-between gap-2.5 py-3"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: meta.color }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-ui font-medium text-ink-primary">
                                {row.title}
                              </p>
                              <p className="truncate text-badge text-ink-muted">
                                {row.sub} · {fmt(row.amount)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleRemindFromRecap({
                                note: row.title,
                                amount: row.remindAmount,
                                category: row.category,
                                date: row.date,
                              })
                            }
                            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.05] px-2.5 text-badge font-medium text-ink-secondary transition-colors hover:border-white/[0.22] hover:bg-white/[0.11] hover:text-ink-primary active:scale-95"
                          >
                            <Bell className="h-3 w-3 opacity-80" aria-hidden="true" />
                            <span>Remind</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </SheetShell>
        );
      })()}

      {/* Import from another app (Smart on-device CSV matcher + template + AI helper prompt) */}
      {showImportHelper && (
        <Suspense fallback={null}>
          <ImportFromAppModal
            currency={state.settings.currency}
            onImportTransactions={(imported, skippedCount) => {
              recordActionBreadcrumb('csv_import_app');
              setShowImportHelper(false);
              returnToSettingsRef.current = false;
              if (imported.length === 0) {
                showHint('No expense rows found to import.', 2800);
                return;
              }
              saveSafetySnapshot('Before CSV import', stateRef.current);
              setSafetySnapshots(loadSafetySnapshots());
              const existing = stateRef.current.isDemo ? [] : stateRef.current.transactions;
              const { merged, addedCount } = mergeTransactions(existing, imported);
              setState((prev) => ({
                ...prev,
                transactions: merged,
                isDemo: false,
              }));
              if (userRef.current) {
                void syncBackupToCloud('merge', merged, stateRef.current.reminders ?? []);
              }
              const newest = [...imported].sort(
                (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
              )[0];
              if (newest && addedCount > 0) {
                highlightNewEntry(newest.id, 'added', newest.date);
              }
              const skipText = skippedCount > 0 ? ` (${skippedCount} skipped)` : '';
              showHint(
                addedCount > 0
                  ? `Imported ${addedCount} new ${addedCount === 1 ? 'entry' : 'entries'}${skipText}.`
                  : `All ${imported.length} entries were already saved${skipText}.`,
                3400
              );
            }}
            onClose={() => {
              setShowImportHelper(false);
              if (returnToSettingsRef.current) {
                returnToSettingsRef.current = false;
                setShowSettings(true);
              }
            }}
          />
        </Suspense>
      )}

      {/* Minimal Reminders Management Sheet (opened from Settings) */}
      {showReminders && (
        <Suspense fallback={null}>
          <RemindersSheet
            reminders={activeReminders}
            currency={state.settings.currency}
            highlightedReminderId={activeReminderHighlightId}
            onAddNew={() => {
              returnToRemindersRef.current = true;
              setShowReminders(false);
              setEditingReminder(null);
              setForceReminderMode(true);
              setManualDraft({ date: shiftLocalDateISO(1) });
            }}
            onEditReminder={(r) => {
              returnToRemindersRef.current = true;
              setShowReminders(false);
              setForceReminderMode(false);
              setEditingReminder(r);
            }}
            onTogglePause={handleTogglePauseReminder}
            onDelete={handleDeleteReminder}
            onClose={() => {
              setShowReminders(false);
              if (returnToSettingsRef.current) {
                returnToSettingsRef.current = false;
                setShowSettings(true);
              }
            }}
          />
        </Suspense>
      )}

      {/* Once-ever 3-step quick guide (Language first with search!) */}
      {showGuide && (
        <QuickGuideOverlay
          language={lang}
          onSelectLanguage={(next) => handleUpdateSettings({ language: next })}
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
          className="fixed inset-0 z-[95] flex items-center justify-center touch-none overscroll-none bg-[#080A0E]/88 px-6 backdrop-blur-md animate-fade-in"
        >
          <div className="w-full max-w-[min(460px,92vw)] rounded-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)]/95 p-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <img
                src="/pwa-192x192.png"
                alt=""
                className="h-9 w-9 shrink-0 rounded-xl border border-white/[0.15]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-body font-semibold text-ink-primary">
                  {busyAction === 'restoring' ? 'Restoring your entries…' : 'Clearing data…'}
                </p>
                <p className="text-meta text-ink-muted">Just a moment</p>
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

    </div>
  );
}
