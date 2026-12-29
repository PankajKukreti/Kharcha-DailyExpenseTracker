import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Cloud,
  CloudOff,
  Download,
  FileSpreadsheet,
  HelpCircle,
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
} from 'lucide-react';
import { CURRENCIES, formatGroupedNumberInput, getCurrencySpec } from '../lib/currencies';
import type { User } from '../lib/firebase';
import { AppLanguage, LANGUAGE_OPTIONS, t } from '../lib/i18n';
import { AccentTheme, AppSettings } from '../lib/store';
import { InstallStatus } from '../lib/useInstallPrompt';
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
  latestSnapshotLabel?: string | null;
  onRecoverSnapshot?: () => void;
  onOpenReminders: () => void;
  onOpenImportHelper: () => void;
  onOpenVersionHistory: () => void;
  onInstallApp: () => void;
  onResetAll: () => void;
  onClose: () => void;
}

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

  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteCloud, setConfirmDeleteCloud] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [budgetFocused, setBudgetFocused] = useState(false);
  const [themeNotice, setThemeNotice] = useState<string | null>(null);
  const [currencyNotice, setCurrencyNotice] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const lang = settings.language ?? 'en';
  const currencySpec = getCurrencySpec(settings.currency);

  useEffect(() => {
    if (autoFocusBudget) {
      window.setTimeout(() => {
        budgetRef.current?.focus();
        budgetRef.current?.select();
      }, 120);
    }
  }, [autoFocusBudget]);

  const handleCheckUpdate = () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    void (async () => {
      try {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update()));
        }
        if ('caches' in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        }
      } catch {
        // Ignore cache cleanup errors — still reload latest
      }
      window.location.reload();
    })();
  };

  const subtitle =
    entryCount === 0
      ? t(lang, 'noEntriesYet')
      : `${entryCount} ${entryCount === 1 ? t(lang, 'entrySingular') : t(lang, 'entryPlural')}${isDemo ? ' · Sample' : ''}`;

  const refreshButton = (
    <button
      type="button"
      onClick={handleCheckUpdate}
      aria-label="Check for update"
      title="Check for update"
      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-muted hover:bg-white/[0.12] hover:text-ink-primary"
    >
      <RefreshCw className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
    </button>
  );

  return (
    <SheetShell
      ariaLabel={t(lang, 'settings')}
      title={t(lang, 'settings')}
      subtitle={subtitle}
      headerRight={refreshButton}
      maxWidthClass="max-w-[440px]"
      zIndexClass="z-50"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* 1. Account & Live Sync (optional) */}
        <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5">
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
                <p className="truncate text-meta text-ink-muted">
                  {user.email}
                </p>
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
                            .catch(() => {
                              try {
                                const el = document.createElement('textarea');
                                el.value = targetUrl;
                                el.setAttribute('readonly', '');
                                el.style.position = 'fixed';
                                el.style.opacity = '0';
                                document.body.appendChild(el);
                                el.select();
                                document.execCommand('copy');
                                document.body.removeChild(el);
                                markCopied();
                              } catch {
                                // Ignore clipboard restriction
                              }
                            });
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

        {/* 2. Everyday: Language -> Monthly budget (larger) -> Reminders -> Theme */}
        <section className="space-y-1.5">
          <h3 className="px-1 text-meta font-medium text-ink-muted">
            Everyday
          </h3>
          <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
            {/* Language */}
            <div className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2">
              <label
                htmlFor="settings-language"
                className="shrink-0 text-ui font-medium text-ink-primary"
              >
                {t(lang, 'language')}
              </label>
              <div className="relative min-w-0 max-w-[180px] flex-1">
                <select
                  id="settings-language"
                  value={lang}
                  onChange={(e) => onUpdateSettings({ language: e.target.value as AppLanguage })}
                  className="min-h-[36px] w-full appearance-none rounded-lg bg-transparent pl-2 pr-6 text-right text-ui font-medium text-ink-secondary focus:outline-none"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-[#0F131C] text-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Monthly budget (bigger 24px bold tabular figure) */}
            <div className="px-4 py-3">
              <label
                htmlFor="settings-budget"
                className="flex items-center justify-between text-meta font-medium text-ink-muted"
              >
                <span>{t(lang, 'monthlyBudget')}</span>
                <span>{t(lang, 'optional')}</span>
              </label>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-title font-semibold text-ink-muted">
                  {currencySpec.symbol}
                </span>
                <input
                  ref={budgetRef}
                  id="settings-budget"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  value={
                    settings.monthlyBudget > 0
                      ? formatGroupedNumberInput(String(settings.monthlyBudget), settings.currency)
                      : ''
                  }
                  onFocus={() => setBudgetFocused(true)}
                  onBlur={() => setBudgetFocused(false)}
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
                      return;
                    }
                    const num = Number(cleaned);
                    if (Number.isFinite(num) && num >= 0 && num <= 100_000_000) {
                      onUpdateSettings({ monthlyBudget: num });
                    }
                  }}
                  placeholder={t(lang, 'noBudgetSet')}
                  className="min-h-[38px] w-full bg-transparent text-[clamp(1.35rem,5vw,1.6rem)] font-bold tracking-[-0.02em] text-ink-primary tabular-nums placeholder:text-ink-muted/55 focus:outline-none"
                />
                {budgetFocused && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      budgetRef.current?.blur();
                    }}
                    style={{ backgroundColor: 'var(--accent)' }}
                    className="shrink-0 rounded-full px-3 py-1.5 text-meta font-semibold text-white"
                  >
                    Done
                  </button>
                )}
              </div>
            </div>

            {/* Reminders */}
            <button
              type="button"
              onClick={onOpenReminders}
              style={
                highlightReminders
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                    }
                  : undefined
              }
              className={`flex min-h-[50px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.04] ${
                highlightReminders ? 'animate-breadcrumb-pulse' : ''
              }`}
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
                <span>{reminderCount > 0 ? `${reminderCount} active` : 'Add future or recurring'}</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>

            {/* Theme swatches */}
            <div className="px-4 py-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-ui font-medium text-ink-primary">
                  {t(lang, 'themeColor')}
                </p>
                {themeNotice && (
                  <span
                    className="animate-fade-in text-meta font-semibold"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {themeNotice}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((opt) => {
                  const active = settings.accentTheme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        onUpdateSettings({ accentTheme: opt.id });
                        setThemeNotice(`Updated to ${opt.label}`);
                        window.setTimeout(() => setThemeNotice(null), 2600);
                      }}
                      className={`flex min-h-[38px] items-center justify-center gap-2 rounded-full border text-meta font-medium active:scale-95 ${
                        active
                          ? 'border-white/35 bg-white/[0.1] text-ink-primary'
                          : 'border-[var(--border-subtle)] bg-transparent text-ink-muted hover:bg-white/[0.05] hover:text-ink-secondary'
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

        {/* 3. Voice & Sound */}
        <section className="space-y-1.5">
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
            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 px-4 py-2 hover:bg-white/[0.03]">
              <span className="text-ui font-medium text-ink-primary">
                {t(lang, 'autoListen')}
              </span>
              <input
                type="checkbox"
                checked={settings.autoListenOnOpen}
                onChange={(e) => onUpdateSettings({ autoListenOnOpen: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-[18px] w-[18px]"
              />
            </label>

            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 px-4 py-2 hover:bg-white/[0.03]">
              <span className="text-ui font-medium text-ink-primary">
                {t(lang, 'soundChimes')}
              </span>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-[18px] w-[18px]"
              />
            </label>

            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 px-4 py-2 hover:bg-white/[0.03]">
              <span className="text-ui font-medium text-ink-primary">
                Voice replies
              </span>
              <input
                type="checkbox"
                checked={settings.voiceRepliesEnabled ?? true}
                onChange={(e) => onUpdateSettings({ voiceRepliesEnabled: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-[18px] w-[18px]"
              />
            </label>

            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 px-4 py-2.5 hover:bg-white/[0.03]">
              <span className="min-w-0">
                <span className="block text-ui font-medium text-ink-primary">
                  Ask when unsure
                </span>
                <span className="block text-meta text-ink-muted">
                  Prompt category for new words once &amp; remember it
                </span>
              </span>
              <input
                type="checkbox"
                checked={settings.askWhenUnsure ?? true}
                onChange={(e) => onUpdateSettings({ askWhenUnsure: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-[18px] w-[18px] shrink-0"
              />
            </label>
          </div>
        </section>

        {/* 4. Data & Backup (one subtle primary row + quiet borderless rows) */}
        <section className="space-y-1.5">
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

            <div className="px-4 py-2">
              <div className="flex min-h-[34px] items-center justify-between gap-3">
                <label
                  htmlFor="settings-currency"
                  className="shrink-0 text-ui font-medium text-ink-primary"
                >
                  {t(lang, 'currency')}
                </label>
                <div className="relative min-w-0 max-w-[190px] flex-1">
                  <select
                    id="settings-currency"
                    value={settings.currency}
                    onChange={(e) => {
                      const nextCode = e.target.value;
                      onUpdateSettings({ currency: nextCode });
                      setCurrencyNotice(`Updated to ${nextCode}`);
                      window.setTimeout(() => setCurrencyNotice(null), 2600);
                    }}
                    className="min-h-[34px] w-full appearance-none rounded-lg bg-transparent pl-2 pr-6 text-right text-ui font-medium text-ink-secondary focus:outline-none"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code} className="bg-[#0F131C] text-white">
                        {c.symbol} {c.code} — {c.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                </div>
              </div>
              {currencyNotice && (
                <p
                  className="animate-fade-in pb-1 text-right text-meta font-semibold"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {currencyNotice}
                </p>
              )}
            </div>

            {latestSnapshotLabel && onRecoverSnapshot && (
              <button
                type="button"
                onClick={onRecoverSnapshot}
                className="flex min-h-[46px] w-full items-center justify-between gap-2 px-4 py-2 text-left transition-colors hover:bg-white/[0.04]"
              >
                <span className="inline-flex min-w-0 items-center gap-2.5 text-ui font-medium text-ink-secondary">
                  <RotateCcw className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <span className="truncate">Recover: {latestSnapshotLabel}</span>
                </span>
                <span className="shrink-0 text-meta font-semibold text-[var(--accent-text)]">
                  Restore
                </span>
              </button>
            )}
          </div>
        </section>

        {/* 5. Help & About — uniform borderless 14px rows with hover & chevron */}
        <section className="space-y-1.5">
          <h3 className="px-1 text-meta font-medium text-ink-muted">
            Help &amp; about
          </h3>
          <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
            <button
              type="button"
              onClick={onReplayGuide}
              className="flex min-h-[46px] w-full items-center justify-between px-4 py-2 text-left text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.04] hover:text-ink-primary"
            >
              <span className="inline-flex items-center gap-2.5">
                <HelpCircle className="h-4 w-4 shrink-0 text-ink-muted" />
                <span>{t(lang, 'replayGuide')}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onShare}
              className="flex min-h-[46px] w-full items-center justify-between px-4 py-2 text-left text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.04] hover:text-ink-primary"
            >
              <span className="inline-flex items-center gap-2.5">
                <Share2 className="h-4 w-4 shrink-0 text-ink-muted" />
                <span>{t(lang, 'shareWithFriends')}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenFeedback}
              className="flex min-h-[46px] w-full items-center justify-between px-4 py-2 text-left text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.04] hover:text-ink-primary"
            >
              <span className="inline-flex items-center gap-2.5">
                <MessageSquare className="h-4 w-4 shrink-0 text-ink-muted" />
                <span>Feedback</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenPrivacy}
              className="flex min-h-[46px] w-full items-center justify-between px-4 py-2 text-left text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.04] hover:text-ink-primary"
            >
              <span className="inline-flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#34D399]" />
                <span>Privacy &amp; FAQ</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            </button>

            {!installStatus.isInstalled &&
              (installStatus.canPrompt ? (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="flex min-h-[46px] w-full items-center justify-between px-4 py-2 text-left text-ui font-medium text-[var(--accent-text)] transition-colors hover:bg-white/[0.04]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Download className="h-4 w-4 shrink-0" />
                    <span>{t(lang, 'installApp')}</span>
                  </span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <div className="flex min-h-[46px] items-center gap-2.5 px-4 py-2 text-ui text-ink-muted">
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>
                    {installStatus.isIOS
                      ? 'Share → Add to Home Screen'
                      : 'Browser menu (⋮) → Install app'}
                  </span>
                </div>
              ))}
          </div>
        </section>

        {/* 6. Quiet danger links + Sign out + readable 12px Version footer */}
        <section className="space-y-1 pt-2">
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
            className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl text-ui font-medium transition-colors ${
              confirmReset
                ? 'bg-[#DC2626] text-white'
                : 'text-[#FB7185]/90 hover:bg-[#DC2626]/10 hover:text-[#FB7185]'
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
              className={`flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl text-ui font-medium transition-colors ${
                confirmDeleteCloud
                  ? 'bg-[#DC2626] text-white'
                  : 'text-ink-muted hover:bg-[#DC2626]/10 hover:text-[#FB7185]'
              }`}
            >
              <Trash2 className="h-4 w-4" />
              <span>{confirmDeleteCloud ? 'Tap again to delete cloud copy' : 'Delete cloud copy'}</span>
            </button>
          )}

          {user && (
            <button
              type="button"
              onClick={onSignOut}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.06] hover:text-ink-primary"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          )}

          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={onOpenVersionHistory}
              className="text-meta font-medium text-ink-muted underline decoration-white/15 underline-offset-4 tabular-nums transition-colors hover:text-ink-secondary"
            >
              Version {__APP_VERSION__} · Updated {__BUILD_DATE__}
            </button>
          </div>
        </section>
      </div>
    </SheetShell>
  );
}
