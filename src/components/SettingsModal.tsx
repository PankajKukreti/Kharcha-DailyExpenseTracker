import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Download,
  FileSpreadsheet,
  HelpCircle,
  Loader2,
  LogOut,
  MessageSquare,
  Mic,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import { CURRENCIES, formatGroupedNumberInput, getCurrencySpec } from '../lib/currencies';
import type { User } from '../lib/firebase';
import { AppLanguage, LANGUAGE_OPTIONS, t } from '../lib/i18n';
import { AccentTheme, AppSettings } from '../lib/store';
import { InstallStatus } from '../lib/useInstallPrompt';
import { OptionPickerList } from './OptionPickerSheet';
import { SheetShell } from './SheetShell';

interface SettingsModalProps {
  settings: AppSettings;
  isDemo: boolean;
  entryCount: number;
  installStatus: InstallStatus;
  user: User | null;
  authBusy?: boolean;
  authError?: string | null;
  syncStatus?: 'idle' | 'syncing' | 'synced' | 'offline';
  autoFocusBudget?: boolean;
  onSignIn: () => void;
  onSignInRedirect: () => void;
  onSignOut: () => void;
  onDeleteCloudData: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportSheet: () => void;
  onImportBackup: (raw: string) => void;
  onShare: () => void;
  onReplayGuide: () => void;
  onOpenFeedback: () => void;
  onOpenMicHelp: () => void;
  onOpenPrivacy: () => void;
  reminderCount?: number;
  highlightReminders?: boolean;
  highlightSetting?: SettingSearchId | null;
  latestSnapshotLabel?: string | null;
  onRecoverSnapshot?: () => void;
  onOpenReminders: () => void;
  onOpenImportHelper: () => void;
  onOpenVersionHistory: () => void;
  onInstallApp: () => void;
  onResetAll: () => void;
  onClose: () => void;
}

export type SettingSearchId =
  | 'account'
  | 'budget'
  | 'currency'
  | 'reminders'
  | 'language'
  | 'theme'
  | 'voice'
  | 'backup'
  | 'install'
  | 'guide'
  | 'share'
  | 'feedback'
  | 'privacy'
  | 'version'
  | 'danger';

export interface SettingSearchItem {
  id: SettingSearchId;
  label: string;
  section: string;
  keywords: readonly string[];
}

export const SETTINGS_SEARCH_ITEMS: ReadonlyArray<SettingSearchItem> = [
  {
    id: 'language',
    label: 'Language',
    section: 'Preferences',
    keywords: [
      'language', 'lang', 'hindi', 'punjabi', 'english', 'marathi', 'bengali',
      'tamil', 'telugu', 'gujarati', 'kannada', 'malayalam', 'odia', 'urdu',
      'assamese', 'bhasha', 'translate', 'भाषा', 'ਭਾਸ਼ਾ',
    ],
  },
  { id: 'currency', label: 'Currency', section: 'Money', keywords: ['currency', 'money', 'rupee', 'inr', 'usd', 'dollar', 'eur', 'euro', 'gbp', 'symbol', 'मुद्रा'] },
  { id: 'budget', label: 'Monthly budget', section: 'Money', keywords: ['budget', 'limit', 'target', 'monthly', 'turn off budget', 'hide budget', 'बजट'] },
  { id: 'reminders', label: 'Reminders', section: 'Money', keywords: ['reminder', 'reminders', 'recurring', 'upcoming', 'due', 'alert', 'repeat', 'bill reminder'] },
  { id: 'theme', label: 'Theme color', section: 'Preferences', keywords: ['theme', 'color', 'colour', 'accent', 'amber', 'blue', 'green', 'appearance', 'dark'] },
  { id: 'voice', label: 'Voice & sound', section: 'Voice & sound', keywords: ['voice', 'mic', 'microphone', 'listen', 'sound', 'chime', 'chimes', 'audio', 'reply', 'replies', 'speak', 'unsure', 'ask when unsure'] },
  { id: 'backup', label: 'Data & backup', section: 'Data & backup', keywords: ['backup', 'export', 'sheet', 'excel', 'csv', 'restore', 'import', 'recover', 'download data', 'google sheets', 'data'] },
  { id: 'account', label: 'Account & sync', section: 'Account', keywords: ['account', 'google', 'sign in', 'login', 'sync', 'cloud', 'phone', 'laptop'] },
  { id: 'install', label: 'Install app', section: 'App', keywords: ['install', 'home screen', 'pwa', 'app', 'download app', 'shortcut'] },
  { id: 'guide', label: 'How to use Kharcha', section: 'Help & about', keywords: ['guide', 'help', 'how to', 'tutorial', 'tips', 'instructions'] },
  { id: 'share', label: 'Share Kharcha', section: 'Help & about', keywords: ['share', 'send app', 'friends', 'link', 'invite'] },
  { id: 'feedback', label: 'Feedback', section: 'Help & about', keywords: ['feedback', 'bug', 'suggestion', 'idea', 'report', 'problem', 'issue'] },
  { id: 'privacy', label: 'Privacy & FAQ', section: 'Help & about', keywords: ['privacy', 'faq', 'safe', 'security', 'private', 'questions'] },
  { id: 'version', label: 'Version history', section: 'About', keywords: ['version', 'update', 'updates', 'changelog', 'history', 'whats new', "what's new"] },
  { id: 'danger', label: 'Reset & sign out', section: 'Danger zone', keywords: ['reset', 'clear', 'delete', 'erase', 'wipe', 'danger', 'sign out', 'logout', 'log out'] },
];

function matchesWordStart(text: string, query: string): boolean {
  const lower = text.toLowerCase();
  if (lower.startsWith(query)) return true;
  const words = lower.split(/[\s,&/+()-]+/).filter(Boolean);
  return words.some((w) => w.startsWith(query));
}

export function matchSettingsSearch(query: string): SettingSearchItem[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return SETTINGS_SEARCH_ITEMS.filter((item) => {
    if (matchesWordStart(item.label, q)) return true;
    if (matchesWordStart(item.section, q)) return true;
    return item.keywords.some((kw) => {
      const kwLower = kw.toLowerCase();
      if (matchesWordStart(kwLower, q)) return true;
      if (q.length >= 3 && kwLower.length >= 3) {
        const qWords = q.split(/[\s,&/+()-]+/).filter(Boolean);
        return qWords.includes(kwLower);
      }
      return false;
    });
  }).slice(0, 4);
}

type UpdateCheckState = 'idle' | 'checking' | 'up-to-date' | 'updating' | 'offline';

const THEME_OPTIONS: ReadonlyArray<{ id: AccentTheme; label: string; swatch: string }> = [
  { id: 'amber', label: 'Amber', swatch: 'linear-gradient(135deg, #F59E0B, #EA580C)' },
  { id: 'blue', label: 'Blue', swatch: 'linear-gradient(135deg, #38BDF8, #2563EB)' },
  { id: 'emerald', label: 'Green', swatch: 'linear-gradient(135deg, #34D399, #059669)' },
];

export function SettingsModal({
  settings,
  isDemo,
  entryCount,
  installStatus,
  user,
  authBusy = false,
  authError = null,
  syncStatus = 'idle',
  autoFocusBudget = false,
  onSignIn,
  onSignInRedirect,
  onSignOut,
  onDeleteCloudData,
  onUpdateSettings,
  onExportSheet,
  onImportBackup,
  onShare,
  onReplayGuide,
  onOpenFeedback,
  onOpenMicHelp,
  onOpenPrivacy,
  reminderCount = 0,
  highlightReminders = false,
  highlightSetting = null,
  latestSnapshotLabel = null,
  onRecoverSnapshot,
  onOpenReminders,
  onOpenImportHelper,
  onOpenVersionHistory,
  onInstallApp,
  onResetAll,
  onClose,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const budgetRef = useRef<HTMLInputElement | null>(null);
  const lastBudgetRef = useRef<number>(settings.monthlyBudget > 0 ? settings.monthlyBudget : 20000);

  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteCloud, setConfirmDeleteCloud] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [budgetSaveState, setBudgetSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const budgetSaveTimerRef = useRef<number | null>(null);
  const budgetClearTimerRef = useRef<number | null>(null);
  const [themeTransition, setThemeTransition] = useState<{
    theme: AccentTheme;
    label: string;
    phase: 'applying' | 'ready';
  } | null>(null);
  const [currencyNotice, setCurrencyNotice] = useState<string | null>(null);
  const [activeSubView, setActiveSubView] = useState<'main' | 'language' | 'currency'>('main');
  const [updateCheckState, setUpdateCheckState] = useState<UpdateCheckState>('idle');
  const [activeHighlightId, setActiveHighlightId] = useState<SettingSearchId | null>(null);

  const lang = settings.language ?? 'en';
  const currencySpec = getCurrencySpec(settings.currency);
  const budgetEnabled = settings.monthlyBudget > 0;
  const currentLangLabel =
    LANGUAGE_OPTIONS.find((opt) => opt.id === lang)?.label ?? 'English';

  useEffect(() => {
    return () => {
      if (budgetSaveTimerRef.current) window.clearTimeout(budgetSaveTimerRef.current);
      if (budgetClearTimerRef.current) window.clearTimeout(budgetClearTimerRef.current);
    };
  }, []);

  const triggerBudgetAutoSaveFeedback = () => {
    if (budgetSaveTimerRef.current) window.clearTimeout(budgetSaveTimerRef.current);
    if (budgetClearTimerRef.current) window.clearTimeout(budgetClearTimerRef.current);
    setBudgetSaveState('saving');
    budgetSaveTimerRef.current = window.setTimeout(() => {
      setBudgetSaveState('saved');
      budgetClearTimerRef.current = window.setTimeout(() => {
        setBudgetSaveState('idle');
      }, 1500);
    }, 320);
  };

  const applyThemeWithTransition = (nextTheme: AccentTheme, label: string) => {
    if (nextTheme === settings.accentTheme) return;
    setThemeTransition({ theme: nextTheme, label, phase: 'applying' });
    window.setTimeout(() => {
      onUpdateSettings({ accentTheme: nextTheme });
    }, 280);
    window.setTimeout(() => {
      setThemeTransition((prev) => (prev ? { ...prev, phase: 'ready' } : null));
    }, 900);
    window.setTimeout(() => {
      setThemeTransition(null);
    }, 1500);
  };

  const getHighlightClass = (id: SettingSearchId) =>
    activeHighlightId === id
      ? 'ring-2 ring-inset ring-[var(--accent-bright)] bg-[var(--accent-soft)] transition-colors duration-300'
      : '';

  useEffect(() => {
    if (!highlightSetting) {
      setActiveHighlightId(null);
      return;
    }
    setActiveHighlightId(highlightSetting);
    const scrollTimer = window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(`[data-setting-id="${highlightSetting}"]`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 90);
    const clearTimer = window.setTimeout(() => {
      setActiveHighlightId(null);
    }, 3200);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [highlightSetting]);

  useEffect(() => {
    if (settings.monthlyBudget > 0) {
      lastBudgetRef.current = settings.monthlyBudget;
    }
  }, [settings.monthlyBudget]);

  useEffect(() => {
    if (autoFocusBudget && budgetEnabled) {
      window.setTimeout(() => {
        budgetRef.current?.focus();
        budgetRef.current?.select();
      }, 120);
    }
  }, [autoFocusBudget, budgetEnabled]);

  const languagePickerOptions = useMemo(
    () =>
      LANGUAGE_OPTIONS.map((opt) => ({
        value: opt.id as AppLanguage,
        label: opt.label,
        sublabel: opt.englishName,
        searchText: `${opt.label} ${opt.englishName} ${opt.id}`,
      })),
    []
  );

  const currencyPickerOptions = useMemo(
    () =>
      CURRENCIES.map((c) => ({
        value: c.code,
        label: c.name,
        sublabel: c.code,
        leading: c.symbol,
        searchText: `${c.code} ${c.name} ${c.symbol}`,
      })),
    []
  );

  const handleCheckUpdate = () => {
    if (updateCheckState !== 'idle') return;
    setUpdateCheckState('checking');
    const startedAt = Date.now();

    const waitMin = async (minMs = 700) => {
      const elapsed = Date.now() - startedAt;
      if (elapsed < minMs) {
        await new Promise((r) => window.setTimeout(r, minMs - elapsed));
      }
    };

    void (async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        await waitMin(600);
        setUpdateCheckState('offline');
        window.setTimeout(() => setUpdateCheckState('idle'), 1800);
        return;
      }

      let foundUpdate = false;
      try {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          if (regs.length > 0) {
            await Promise.all(regs.map((r) => r.update()));
            foundUpdate = regs.some((r) => Boolean(r.waiting || r.installing));
          }
        }
      } catch {
        // Offline or preview restriction — treat gracefully without sudden reload
      }

      await waitMin(750);

      if (foundUpdate) {
        setUpdateCheckState('updating');
        try {
          if ('caches' in window) {
            const keys = await window.caches.keys();
            await Promise.all(keys.map((k) => window.caches.delete(k)));
          }
        } catch {
          // Ignore cache cleanup errors
        }
        window.setTimeout(() => {
          window.location.reload();
        }, 700);
      } else {
        setUpdateCheckState('up-to-date');
        window.setTimeout(() => setUpdateCheckState('idle'), 1600);
      }
    })();
  };

  const titleMeta =
    entryCount === 0
      ? undefined
      : `${entryCount} ${entryCount === 1 ? t(lang, 'entrySingular') : t(lang, 'entryPlural')}${
          isDemo ? ' · Sample' : ''
        }`;

  const refreshButton = (
    <button
      type="button"
      onClick={handleCheckUpdate}
      aria-label="Check for update"
      title="Check for update"
      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-muted hover:bg-white/[0.12] hover:text-ink-primary"
    >
      <RefreshCw
        className={`h-4 w-4 ${updateCheckState === 'checking' || updateCheckState === 'updating' ? 'animate-spin' : ''}`}
      />
    </button>
  );

  const isSubView = activeSubView !== 'main';
  const sheetTitle =
    activeSubView === 'language'
      ? t(lang, 'language')
      : activeSubView === 'currency'
        ? t(lang, 'currency')
        : t(lang, 'settings');

  const backIcon = isSubView ? (
    <button
      type="button"
      onClick={() => setActiveSubView('main')}
      aria-label="Back to Settings"
      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-primary transition-colors hover:bg-white/[0.12] active:scale-95"
    >
      <ChevronLeft className="h-[18px] w-[18px]" />
    </button>
  ) : undefined;

  return (
    <>
      <SheetShell
        ariaLabel={sheetTitle}
        title={sheetTitle}
        titleMeta={isSubView ? undefined : titleMeta}
        icon={backIcon}
        headerRight={isSubView ? undefined : refreshButton}
        maxWidthClass="sm:max-w-[540px] lg:max-w-[600px]"
        zIndexClass="z-50"
        onClose={onClose}
      >
        {activeSubView === 'language' ? (
          <div className="animate-slide-from-right space-y-2.5">
            <OptionPickerList
              ariaLabel={t(lang, 'language')}
              options={languagePickerOptions}
              selectedValue={lang}
              searchable
              searchPlaceholder="Search language (e.g. Hindi, Tamil, Marathi)"
              onSelect={(nextLang) => {
                onUpdateSettings({ language: nextLang });
                setActiveSubView('main');
              }}
            />
            <p className="px-1 text-center text-badge text-ink-muted">
              Full menus in English &amp; Hindi · Other languages show partial menus; voice works best in English or Hinglish.
            </p>
          </div>
        ) : activeSubView === 'currency' ? (
          <div className="animate-slide-from-right space-y-2.5">
            <OptionPickerList
              ariaLabel={t(lang, 'currency')}
              options={currencyPickerOptions}
              selectedValue={settings.currency}
              searchable
              searchPlaceholder="Search currency (e.g. INR, USD)"
              onSelect={(nextCode) => {
                onUpdateSettings({ currency: nextCode });
                setCurrencyNotice(`Updated to ${nextCode}`);
                window.setTimeout(() => setCurrencyNotice(null), 2600);
                setActiveSubView('main');
              }}
            />
            <p className="px-1 text-center text-badge text-ink-muted">
              Changes the symbol only — saved numbers stay the same.
            </p>
          </div>
        ) : (
        <div className="space-y-2.5">
          {/* 1. Account & Live Sync (optional) */}
          <section
            data-setting-id="account"
            className={`rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 ${getHighlightClass('account')}`}
          >
            {user ? (
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 shrink-0 rounded-full border border-white/[0.15] object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.12] text-body font-bold text-ink-primary">
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-ui font-semibold text-ink-primary">
                    {user.displayName || 'Google Account'}
                  </p>
                  <p className="truncate text-meta text-ink-muted">{user.email}</p>
                </div>
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-badge font-medium text-ink-secondary"
                  title="Cloud sync status"
                >
                  {syncStatus === 'offline' ? (
                    <CloudOff className="h-3.5 w-3.5 text-[#FBBF24]" />
                  ) : (
                    <Cloud className="h-3.5 w-3.5 text-[#34D399]" />
                  )}
                  <span>
                    {syncStatus === 'syncing'
                      ? 'Syncing'
                      : syncStatus === 'offline'
                        ? 'Offline'
                        : 'Synced'}
                  </span>
                </span>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-ui font-semibold text-ink-primary">
                      Sync phone &amp; laptop
                    </p>
                    <p className="text-meta text-ink-muted">
                      Optional free Google sign-in
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onSignIn}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-full bg-white px-4 text-ui font-semibold text-[#0F172A] hover:bg-[#F1F5F9] active:scale-95 disabled:opacity-60"
                  >
                    <span>{authBusy ? 'Signing in…' : 'Sign in'}</span>
                  </button>
                </div>
                {authError && (
                  <div className="mt-3 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-2.5 text-meta text-[#FDE68A]">
                    <p className="leading-snug">{authError}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={onSignInRedirect}
                        className="inline-flex items-center rounded-full border border-[#FDE68A]/35 bg-white/[0.08] px-3 py-1 text-meta font-semibold text-white hover:bg-white/[0.15] active:scale-95 disabled:opacity-60"
                      >
                        Try full-page sign-in
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const targetUrl = 'https://kharchatracker.pages.dev/';
                          const markCopied = () => {
                            setCopiedLink(true);
                            window.setTimeout(() => setCopiedLink(false), 2000);
                          };
                          if (navigator.clipboard?.writeText) {
                            void navigator.clipboard
                              .writeText(targetUrl)
                              .then(markCopied)
                              .catch(() => {});
                          }
                        }}
                        className="inline-flex items-center rounded-full border border-white/[0.18] bg-white/[0.05] px-3 py-1 text-meta font-medium text-ink-secondary hover:bg-white/[0.12] active:scale-95"
                      >
                        {copiedLink ? 'Copied!' : 'Copy link for browser'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. Money (all financial settings together: Monthly budget + On/Off, Currency, Reminders) */}
          <section className="space-y-1.5">
            <h3 className="px-1 text-meta font-medium text-ink-muted">Money</h3>
            <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              {/* Monthly budget with explicit On / Off toggle */}
              <div data-setting-id="budget" className={`px-3.5 py-2.5 ${getHighlightClass('budget')}`}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-ui font-medium text-ink-primary">
                      {t(lang, 'monthlyBudget')}
                    </p>
                    <p className="text-meta text-ink-muted">
                      {budgetEnabled ? 'Shows progress & budget left' : 'Off — hidden everywhere'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={budgetEnabled}
                    aria-label="Toggle monthly budget"
                    onClick={() => {
                      if (budgetEnabled) {
                        lastBudgetRef.current = settings.monthlyBudget;
                        onUpdateSettings({ monthlyBudget: 0 });
                      } else {
                        const restored = lastBudgetRef.current > 0 ? lastBudgetRef.current : 20000;
                        onUpdateSettings({ monthlyBudget: restored });
                        window.setTimeout(() => {
                          budgetRef.current?.focus();
                          budgetRef.current?.select();
                        }, 80);
                      }
                    }}
                    style={budgetEnabled ? { backgroundColor: 'var(--accent)' } : undefined}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      budgetEnabled ? '' : 'bg-white/[0.14]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        budgetEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {budgetEnabled && (
                  <div className="mt-2.5 flex items-center gap-2 border-t border-[var(--border-subtle)] pt-2.5">
                    <span className="text-title font-semibold text-ink-muted">
                      {currencySpec.symbol}
                    </span>
                    <input
                      ref={budgetRef}
                      id="settings-budget"
                      name="kharcha-monthly-budget"
                      type="text"
                      inputMode="decimal"
                      enterKeyHint="done"
                      autoComplete="off"
                      spellCheck={false}
                      value={formatGroupedNumberInput(String(settings.monthlyBudget), settings.currency)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                      }}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                        if (!cleaned) {
                          onUpdateSettings({ monthlyBudget: 0 });
                          triggerBudgetAutoSaveFeedback();
                          return;
                        }
                        const num = Number(cleaned);
                        if (Number.isFinite(num) && num >= 0 && num <= 100_000_000) {
                          onUpdateSettings({ monthlyBudget: num });
                          triggerBudgetAutoSaveFeedback();
                        }
                      }}
                      placeholder={t(lang, 'noBudgetSet')}
                      className="min-h-[38px] w-full bg-transparent text-[clamp(1.35rem,5vw,1.6rem)] font-bold tracking-[-0.02em] text-ink-primary tabular-nums placeholder:text-ink-muted/55 focus:outline-none"
                    />
                    {budgetSaveState !== 'idle' && (
                      <span
                        role="status"
                        aria-live="polite"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-meta font-medium text-ink-secondary animate-fade-in"
                      >
                        {budgetSaveState === 'saving' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-text)]" />
                        ) : (
                          <span
                            style={{ backgroundColor: 'var(--accent)' }}
                            className="flex h-4 w-4 items-center justify-center rounded-full"
                          >
                            <Check className="h-2.5 w-2.5 stroke-[3] text-white" />
                          </span>
                        )}
                        <span>{budgetSaveState === 'saving' ? 'Saving' : 'Saved'}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Currency (in-place push drill-down — no stacked popup) */}
              <button
                type="button"
                data-setting-id="currency"
                onClick={() => setActiveSubView('currency')}
                className={`flex min-h-[50px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.04] ${getHighlightClass('currency')}`}
              >
                <span className="text-ui font-medium text-ink-primary">
                  {t(lang, 'currency')}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-ui font-medium text-ink-secondary">
                  {currencyNotice ? (
                    <span style={{ color: 'var(--accent-text)' }} className="text-meta font-semibold">
                      {currencyNotice}
                    </span>
                  ) : (
                    <span className="tabular-nums">
                      {currencySpec.symbol} {settings.currency}
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                </span>
              </button>

              {/* Reminders (grouped with money, away from theme) */}
              <button
                type="button"
                data-setting-id="reminders"
                onClick={onOpenReminders}
                style={highlightReminders ? { backgroundColor: 'var(--accent-soft)' } : undefined}
                className={`flex min-h-[50px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.04] ${
                  highlightReminders ? 'animate-breadcrumb-pulse' : ''
                } ${getHighlightClass('reminders')}`}
              >
                <span className="inline-flex min-w-0 items-center gap-2.5 text-ui font-medium text-ink-primary">
                  <Bell className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <span className="truncate">Reminders</span>
                  {highlightReminders && (
                    <span
                      className="rounded-full px-1.5 py-0.5 text-badge font-semibold leading-none text-white"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      New
                    </span>
                  )}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-meta text-ink-muted tabular-nums">
                  <span>{reminderCount > 0 ? `${reminderCount} active` : 'Manage'}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </button>
            </div>
          </section>

          {/* 3. Preferences: Language (in-app picker) + Theme color */}
          <section className="space-y-1.5">
            <h3 className="px-1 text-meta font-medium text-ink-muted">Preferences</h3>
            <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              <button
                type="button"
                data-setting-id="language"
                onClick={() => setActiveSubView('language')}
                className={`flex min-h-[50px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.04] ${getHighlightClass('language')}`}
              >
                <span className="text-ui font-medium text-ink-primary">
                  {t(lang, 'language')}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-ui font-medium text-ink-secondary">
                  <span>{currentLangLabel}</span>
                  <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                </span>
              </button>

              <div data-setting-id="theme" className={`px-3.5 py-2.5 ${getHighlightClass('theme')}`}>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-ui font-medium text-ink-primary">
                    {t(lang, 'themeColor')}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {THEME_OPTIONS.map((opt) => {
                    const active = settings.accentTheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyThemeWithTransition(opt.id, opt.label)}
                        className={`flex min-h-[40px] items-center justify-center gap-2 rounded-full border text-meta font-medium active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                          active
                            ? 'border-[var(--accent-bright)] bg-[var(--accent-soft)] font-semibold text-ink-primary'
                            : 'border-[var(--border-subtle)] bg-transparent text-ink-muted hover:border-white/[0.2] hover:bg-white/[0.05] hover:text-ink-secondary'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-full"
                          style={{ background: opt.swatch }}
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 4. Voice & Smart Input */}
          <section
            data-setting-id="voice"
            className={`space-y-1.5 rounded-[var(--radius-card)] ${activeHighlightId === 'voice' ? 'p-1 ring-2 ring-[var(--accent-bright)] bg-[var(--accent-soft)]' : ''}`}
          >
            <div className="flex items-center justify-between px-1">
              <h3 className="text-meta font-medium text-ink-muted">
                {t(lang, 'voiceAndSound')}
              </h3>
              <button
                type="button"
                onClick={onOpenMicHelp}
                className="inline-flex items-center gap-1 text-meta font-medium text-[var(--accent-text)] hover:underline"
              >
                <Mic className="h-3.5 w-3.5" />
                <span>Mic help</span>
              </button>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              {(
                [
                  {
                    label: t(lang, 'autoListen'),
                    checked: Boolean(settings.autoListenOnOpen),
                    onToggle: () =>
                      onUpdateSettings({ autoListenOnOpen: !settings.autoListenOnOpen }),
                  },
                  {
                    label: t(lang, 'soundChimes'),
                    checked: Boolean(settings.soundEnabled),
                    onToggle: () => onUpdateSettings({ soundEnabled: !settings.soundEnabled }),
                  },
                  {
                    label: 'Voice replies',
                    checked: settings.voiceRepliesEnabled ?? true,
                    onToggle: () =>
                      onUpdateSettings({
                        voiceRepliesEnabled: !(settings.voiceRepliesEnabled ?? true),
                      }),
                  },
                  {
                    label: 'Ask when unsure',
                    desc: 'Prompt category for new words once & remember it',
                    checked: settings.askWhenUnsure ?? true,
                    onToggle: () =>
                      onUpdateSettings({ askWhenUnsure: !(settings.askWhenUnsure ?? true) }),
                  },
                ] as const
              ).map((item) => (
                <div
                  key={item.label}
                  className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <span className="block text-ui font-medium text-ink-primary">
                      {item.label}
                    </span>
                    {'desc' in item && item.desc && (
                      <span className="block text-meta text-ink-muted">{item.desc}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.checked}
                    aria-label={item.label}
                    onClick={item.onToggle}
                    style={item.checked ? { backgroundColor: 'var(--accent)' } : undefined}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                      item.checked ? '' : 'bg-white/[0.14]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        item.checked ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Data & Backup (matching font size on Recover & Restore) */}
          <section
            data-setting-id="backup"
            className={`space-y-1.5 rounded-[var(--radius-card)] ${activeHighlightId === 'backup' ? 'p-1 ring-2 ring-[var(--accent-bright)] bg-[var(--accent-soft)]' : ''}`}
          >
            <h3 className="px-1 text-meta font-medium text-ink-muted">
              Data &amp; backup
            </h3>
            <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              <button
                type="button"
                onClick={onExportSheet}
                className="flex min-h-[48px] w-full items-center justify-between px-4 py-2.5 text-left transition-colors hover:bg-white/[0.04]"
                style={{ backgroundColor: 'var(--accent-soft)' }}
              >
                <span className="inline-flex items-center gap-2.5 text-ui font-semibold text-ink-primary">
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <span>Save as sheet</span>
                </span>
                <ChevronRight className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex min-h-[48px] w-full items-center justify-between px-4 py-2.5 text-left text-ui font-medium text-ink-primary transition-colors hover:bg-white/[0.04]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Upload className="h-4 w-4 shrink-0 text-ink-muted" />
                  <span>Restore backup</span>
                </span>
                <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      onImportBackup(reader.result);
                    }
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={onOpenImportHelper}
                className="flex min-h-[48px] w-full items-center justify-between px-4 py-2.5 text-left text-ui font-medium text-ink-primary transition-colors hover:bg-white/[0.04]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-ink-muted" />
                  <span>Import from another app</span>
                </span>
                <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              </button>

              {latestSnapshotLabel && onRecoverSnapshot && (
                <button
                  type="button"
                  onClick={onRecoverSnapshot}
                  className="flex min-h-[48px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.04]"
                >
                  <span className="inline-flex min-w-0 items-center gap-2.5 text-ui font-medium text-ink-secondary">
                    <RotateCcw className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                    <span className="truncate">Recover: {latestSnapshotLabel}</span>
                  </span>
                  <span className="shrink-0 text-ui font-semibold text-[var(--accent-text)]">
                    Restore
                  </span>
                </button>
              )}
            </div>
          </section>

          {/* 6. Standalone Install row (kept separate from Help & about) */}
          {!installStatus.isInstalled && (
            <section
              data-setting-id="install"
              className={`overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] ${getHighlightClass('install')}`}
            >
              {installStatus.canPrompt ? (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="flex min-h-[48px] w-full items-center justify-between px-4 py-2.5 text-left text-ui font-medium text-[var(--accent-text)] transition-colors hover:bg-white/[0.04]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Download className="h-4 w-4 shrink-0" />
                    <span>{t(lang, 'installApp')}</span>
                  </span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <div className="flex min-h-[48px] items-center gap-2.5 px-4 py-2.5 text-ui text-ink-secondary">
                  <Smartphone className="h-4 w-4 shrink-0 text-ink-muted" />
                  <span>
                    {installStatus.isIOS
                      ? 'Share → Add to Home Screen'
                      : 'Browser menu (⋮) → Install app'}
                  </span>
                </div>
              )}
            </section>
          )}

          {/* 7. Help & about */}
          <section className="space-y-1.5">
            <h3 className="px-1 text-meta font-medium text-ink-muted">
              Help &amp; about
            </h3>
            <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              <button
                type="button"
                data-setting-id="guide"
                onClick={onReplayGuide}
                className={`flex min-h-[46px] w-full items-center justify-between px-4 py-2 text-left text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.04] hover:text-ink-primary ${getHighlightClass('guide')}`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <HelpCircle className="h-4 w-4 shrink-0 text-ink-muted" />
                  <span>{t(lang, 'replayGuide')}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-setting-id="share"
                onClick={onShare}
                className={`flex min-h-[46px] w-full items-center justify-between px-4 py-2 text-left text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.04] hover:text-ink-primary ${getHighlightClass('share')}`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Share2 className="h-4 w-4 shrink-0 text-ink-muted" />
                  <span>{t(lang, 'shareWithFriends')}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-setting-id="feedback"
                onClick={onOpenFeedback}
                className={`flex min-h-[46px] w-full items-center justify-between px-4 py-2 text-left text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.04] hover:text-ink-primary ${getHighlightClass('feedback')}`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <MessageSquare className="h-4 w-4 shrink-0 text-ink-muted" />
                  <span>Feedback</span>
                </span>
                <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-setting-id="privacy"
                onClick={onOpenPrivacy}
                className={`flex min-h-[46px] w-full items-center justify-between px-4 py-2 text-left text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.04] hover:text-ink-primary ${getHighlightClass('privacy')}`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <span>Privacy &amp; FAQ</span>
                </span>
                <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* 8. Session (neutral Sign out, separated from Danger Zone per M3 & iOS HIG) */}
          {user && (
            <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 px-4 py-2 text-ui font-medium text-ink-primary transition-colors hover:bg-white/[0.05]"
              >
                <LogOut className="h-4 w-4 text-ink-muted" />
                <span>Sign out</span>
              </button>
            </section>
          )}

          {/* 9. Danger zone (isolated at bottom with honest severity: caution vs permanent red) */}
          <section
            data-setting-id="danger"
            className={`space-y-1.5 pt-1 rounded-[var(--radius-card)] ${activeHighlightId === 'danger' ? 'p-1 ring-2 ring-[var(--accent-bright)] bg-[var(--accent-soft)]' : ''}`}
          >
            <h3 className="px-1 text-meta font-medium text-ink-muted">Danger zone</h3>
            <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              <button
                type="button"
                onClick={() => {
                  if (confirmReset) {
                    onResetAll();
                    setConfirmReset(false);
                  } else {
                    setConfirmReset(true);
                    window.setTimeout(() => setConfirmReset(false), 3500);
                  }
                }}
                className={`flex min-h-[46px] w-full items-center justify-center gap-2 px-4 py-2 text-ui font-medium transition-colors ${
                  confirmReset
                    ? 'bg-[#D97706] text-white'
                    : 'text-[#FBBF24] hover:bg-[#F59E0B]/10'
                }`}
              >
                <RotateCcw className="h-4 w-4" />
                <span>
                  {confirmReset
                    ? user
                      ? 'Tap again to clear this device & sign out'
                      : t(lang, 'tapAgainClear')
                    : user
                      ? 'Clear this device (keeps cloud)'
                      : t(lang, 'clearAllData')}
                </span>
              </button>

              {user && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirmDeleteCloud) {
                      onDeleteCloudData();
                      setConfirmDeleteCloud(false);
                    } else {
                      setConfirmDeleteCloud(true);
                      window.setTimeout(() => setConfirmDeleteCloud(false), 3500);
                    }
                  }}
                  className={`flex min-h-[46px] w-full items-center justify-center gap-2 px-4 py-2 text-ui font-medium transition-colors ${
                    confirmDeleteCloud
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#FB7185] hover:bg-[#DC2626]/12'
                  }`}
                >
                  <Trash2 className="h-4 w-4" />
                  <span>
                    {confirmDeleteCloud
                      ? 'Tap again to permanently delete cloud copy'
                      : 'Delete cloud copy'}
                  </span>
                </button>
              )}
            </div>
          </section>

          <div className="pt-1 text-center">
            <button
              type="button"
              data-setting-id="version"
              onClick={onOpenVersionHistory}
              className={`rounded-full px-3 py-1 text-meta font-medium text-ink-muted underline decoration-white/15 underline-offset-4 tabular-nums transition-colors hover:text-ink-secondary ${getHighlightClass('version')}`}
            >
              Version {__APP_VERSION__} · Updated {__BUILD_DATE__}
            </button>
          </div>
        </div>
        )}
      </SheetShell>

      {/* Smooth theme-switching overlay so color changes feel deliberate and clear */}
      {themeTransition && (
        <div
          data-theme={themeTransition.theme}
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[115] flex flex-col items-center justify-center touch-none overscroll-none bg-[#080A0E]/96 px-6 text-center backdrop-blur-md animate-fade-in"
        >
          <div
            aria-hidden="true"
            style={{
              background:
                'radial-gradient(circle at 50% 55%, var(--wash-live) 0%, var(--wash-accent) 36%, transparent 72%)',
            }}
            className="pointer-events-none absolute inset-0"
          />
          <div className="relative z-10 flex w-full max-w-[min(320px,90vw)] flex-col items-center">
            <span
              style={{
                background:
                  THEME_OPTIONS.find((tOpt) => tOpt.id === themeTransition.theme)?.swatch,
                boxShadow: '0 0 36px var(--orb-glow-live)',
              }}
              className={`flex h-16 w-16 items-center justify-center rounded-full ${
                themeTransition.phase === 'applying'
                  ? 'animate-pinterest-float'
                  : 'animate-check-pop'
              }`}
            >
              {themeTransition.phase === 'ready' && (
                <Check className="h-7 w-7 stroke-[3] text-white" aria-hidden="true" />
              )}
            </span>
            <p className="mt-5 text-title font-semibold tracking-[-0.01em] text-ink-primary">
              {themeTransition.phase === 'applying'
                ? `Applying ${themeTransition.label} theme…`
                : `${themeTransition.label} theme applied`}
            </p>
            <div className="relative mt-4 h-1.5 w-44 overflow-hidden rounded-full bg-white/[0.1]">
              <div
                style={{ backgroundColor: 'var(--accent-bright)' }}
                className="animate-splash-bar h-full w-full rounded-full"
              />
            </div>
          </div>
        </div>
      )}

      {/* Calm full-screen Update Check overlay (never suddenly flash-reloads!) */}
      {updateCheckState !== 'idle' && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Checking for updates"
          className="fixed inset-0 z-[110] flex flex-col items-center justify-center touch-none overscroll-none bg-[#080A0E]/95 px-6 backdrop-blur-md animate-fade-in"
        >
          <div className="flex w-full max-w-[280px] flex-col items-center text-center">
            {updateCheckState === 'up-to-date' ? (
              <CheckCircle2 className="h-12 w-12 text-[#34D399]" />
            ) : updateCheckState === 'offline' ? (
              <WifiOff className="h-12 w-12 text-[#FBBF24]" />
            ) : (
              <img
                src="/pwa-192x192.png"
                alt=""
                className="h-14 w-14 rounded-2xl border border-white/[0.18] shadow-xl"
              />
            )}

            <p className="mt-4 text-title font-semibold tracking-[-0.01em] text-ink-primary">
              {updateCheckState === 'checking'
                ? 'Checking for updates…'
                : updateCheckState === 'updating'
                  ? 'Updating to latest version…'
                  : updateCheckState === 'offline'
                    ? "You're offline"
                    : "You're up to date"}
            </p>
            <p className="mt-1 text-ui text-ink-muted tabular-nums">
              {updateCheckState === 'offline'
                ? 'Try again when connected.'
                : updateCheckState === 'up-to-date'
                  ? `Version ${__APP_VERSION__} is the latest.`
                  : 'Just a moment.'}
            </p>

            {(updateCheckState === 'checking' || updateCheckState === 'updating') && (
              <div className="relative mt-5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.1]">
                <div
                  className="animate-shimmer-sweep absolute inset-y-0 w-1/2 rounded-full"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent, var(--accent-bright), transparent)',
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
