import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Cloud,
  CloudOff,
  Download,
  FileSpreadsheet,
  HelpCircle,
  LogOut,
  MessageSquare,
  Mic,
  RotateCcw,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CURRENCIES, formatGroupedNumberInput, getCurrencySpec } from '../lib/currencies';
import type { User } from '../lib/firebase';
import { AppLanguage, LANGUAGE_OPTIONS, t } from '../lib/i18n';
import { AccentTheme, AppSettings } from '../lib/store';
import { InstallStatus } from '../lib/useInstallPrompt';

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
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const swipeStartRef = useRef<{ y: number; x: number; canDismiss: boolean } | null>(null);

  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteCloud, setConfirmDeleteCloud] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [budgetFocused, setBudgetFocused] = useState(false);
  const [themeNotice, setThemeNotice] = useState<string | null>(null);
  const [currencyNotice, setCurrencyNotice] = useState<string | null>(null);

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

  const handleSheetTouchStart = (e: React.TouchEvent<HTMLDivElement>, forceAllow = false) => {
    if (e.touches.length !== 1) return;
    const atTop = (scrollBodyRef.current?.scrollTop ?? 0) <= 2;
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      canDismiss: forceAllow || atTop,
    };
  };

  const handleSheetTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || !start.canDismiss || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (dy > 70 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'settings')}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[88dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[28px] border border-white/[0.1] bg-[#11151E] sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header with reliable swipe-down handle */}
        <div
          className="shrink-0 touch-none border-b border-white/[0.08] px-5 pb-3 pt-2.5 select-none"
          onTouchStart={(e) => handleSheetTouchStart(e, true)}
          onTouchEnd={handleSheetTouchEnd}
        >
          <div className="mx-auto mb-2.5 h-1.5 w-11 rounded-full bg-white/[0.2]" aria-hidden="true" />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[18px] font-semibold text-white">{t(lang, 'settings')}</h2>
              <p className="text-[12.5px] text-[#94A3B8]">
                {entryCount === 0
                  ? t(lang, 'noEntriesYet')
                  : `${entryCount} ${entryCount === 1 ? t(lang, 'entrySingular') : t(lang, 'entryPlural')}${isDemo ? ' · Sample' : ''}`}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.12] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Clean Scrollable Body — minimal copy, everyday controls first */}
        <div
          ref={scrollBodyRef}
          onTouchStart={(e) => handleSheetTouchStart(e, false)}
          onTouchEnd={handleSheetTouchEnd}
          className="no-scrollbar flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-4"
        >
          {/* 1. Google Account & Live Sync (optional) */}
          <div className="rounded-2xl border border-white/[0.1] bg-[#0B0E15] p-3.5">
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
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.12] text-[15px] font-bold text-white">
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-white">
                    {user.displayName || 'Google Account'}
                  </p>
                  <p className="truncate text-[12px] text-[#94A3B8]">{user.email}</p>
                </div>
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1]"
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
                    <p className="text-[14px] font-semibold text-white">Sync phone &amp; laptop</p>
                    <p className="text-[12px] text-[#94A3B8]">Optional free Google sign-in</p>
                  </div>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onSignIn}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-[#0F172A] hover:bg-[#F1F5F9] active:scale-95 disabled:opacity-60"
                  >
                    <span>{authBusy ? 'Signing in…' : 'Sign in'}</span>
                  </button>
                </div>
                {authError && (
                  <div className="mt-3 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-2.5 text-[12px] text-[#FDE68A]">
                    <p className="leading-snug">{authError}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={onSignInRedirect}
                        className="inline-flex items-center rounded-full border border-[#FDE68A]/35 bg-white/[0.08] px-3 py-1 text-[11.5px] font-semibold text-white hover:bg-white/[0.15] active:scale-95 disabled:opacity-60"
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
                        className="inline-flex items-center rounded-full border border-white/[0.18] bg-white/[0.05] px-3 py-1 text-[11.5px] font-medium text-[#E2E8F0] hover:bg-white/[0.12] active:scale-95"
                      >
                        {copiedLink ? 'Copied!' : 'Copy link for browser'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Monthly Budget — Enter blurs cleanly + Done pill */}
          <div className="rounded-2xl border border-white/[0.12] bg-[#0B0E15] p-3.5">
            <label
              htmlFor="settings-budget"
              className="mb-1.5 flex items-center justify-between text-[13px] font-semibold text-white"
            >
              <span>{t(lang, 'monthlyBudget')}</span>
              <span className="text-[11.5px] font-normal text-[#64748B]">
                {t(lang, 'optional')}
              </span>
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#131823] px-3 focus-within:border-[var(--accent-bright)]">
              <span className="text-[16px] font-semibold text-[#94A3B8]">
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
                className="min-h-[44px] w-full bg-transparent text-[17px] font-bold text-white tabular-nums placeholder:text-[#64748B] focus:outline-none"
              />
              {budgetFocused && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    budgetRef.current?.blur();
                  }}
                  style={{ backgroundColor: 'var(--accent)' }}
                  className="shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold text-white"
                >
                  Done
                </button>
              )}
            </div>
          </div>

          {/* 3. Save as sheet & Restore (clean minimal labels, zero clutter) */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onExportSheet}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white/[0.1] px-2 text-[13px] font-semibold text-white hover:bg-white/[0.16] active:scale-[0.98]"
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#34D399]" />
              <span className="truncate">Save as sheet</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white/[0.06] px-2 text-[13px] font-medium text-white hover:bg-white/[0.12] active:scale-[0.98]"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span className="truncate">Restore backup</span>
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
          </div>

          <button
            type="button"
            onClick={onOpenImportHelper}
            className="flex min-h-[42px] w-full items-center justify-between rounded-2xl bg-white/[0.04] px-3.5 text-[13px] font-medium text-[#CBD5E1] transition-colors duration-500 ease-in-out hover:bg-white/[0.08] hover:text-white"
          >
            <span className="inline-flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[var(--accent-text)]" />
              <span>Import from another app</span>
            </span>
            <span className="text-[11.5px] text-[#94A3B8]">Template &amp; CSV</span>
          </button>

          {latestSnapshotLabel && onRecoverSnapshot && (
            <button
              type="button"
              onClick={onRecoverSnapshot}
              className="flex min-h-[40px] w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 text-[12px] text-[#CBD5E1] transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
                <span className="truncate">Recover: {latestSnapshotLabel}</span>
              </span>
              <span className="shrink-0 font-semibold text-[var(--accent-text)]">Restore</span>
            </button>
          )}

          {/* Quiet Reminders row (keeps home screen uncluttered) */}
          <button
            type="button"
            onClick={onOpenReminders}
            style={
              highlightReminders
                ? {
                    backgroundColor: 'var(--accent-soft)',
                    boxShadow: '0 0 0 1px var(--accent-ring)',
                  }
                : undefined
            }
            className={`flex min-h-[44px] w-full items-center justify-between rounded-2xl px-3.5 text-[13px] font-medium text-[#E2E8F0] transition-colors ${
              highlightReminders ? 'animate-breadcrumb-pulse' : 'bg-white/[0.04] hover:bg-white/[0.08]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Bell className="h-4 w-4 text-[var(--accent-text)]" />
              <span>Reminders</span>
              {highlightReminders && (
                <span
                  className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  New
                </span>
              )}
            </span>
            <span className="text-[12px] text-[#94A3B8] tabular-nums">
              {reminderCount > 0 ? `${reminderCount} active` : 'Add future or recurring'}
            </span>
          </button>

          {/* 4. Language dropdown, Currency dropdown, and Smooth Theme picker */}
          <div className="space-y-3 border-t border-white/[0.07] pt-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.03] px-3.5 py-2">
              <label
                htmlFor="settings-language"
                className="shrink-0 text-[13px] font-medium text-[#94A3B8]"
              >
                {t(lang, 'language')}
              </label>
              <div className="relative min-w-0 flex-1 max-w-[200px]">
                <select
                  id="settings-language"
                  value={lang}
                  onChange={(e) => onUpdateSettings({ language: e.target.value as AppLanguage })}
                  className="min-h-[38px] w-full appearance-none rounded-xl border border-white/[0.08] bg-[#0B0E15] pl-3 pr-8 text-[13px] font-medium text-[#E2E8F0] focus:border-[var(--accent-bright)] focus:outline-none"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-[#0F131C] text-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.03] px-3.5 py-2">
                <label
                  htmlFor="settings-currency"
                  className="shrink-0 text-[13px] font-medium text-[#94A3B8]"
                >
                  {t(lang, 'currency')}
                </label>
                <div className="relative min-w-0 flex-1 max-w-[200px]">
                  <select
                    id="settings-currency"
                    value={settings.currency}
                    onChange={(e) => {
                      const nextCode = e.target.value;
                      onUpdateSettings({ currency: nextCode });
                      setCurrencyNotice(`Updated to ${nextCode}`);
                      window.setTimeout(() => setCurrencyNotice(null), 2600);
                    }}
                    className="min-h-[38px] w-full appearance-none rounded-xl border border-white/[0.08] bg-[#0B0E15] pl-3 pr-8 text-[13px] font-medium text-[#E2E8F0] focus:border-[var(--accent-bright)] focus:outline-none"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code} className="bg-[#0F131C] text-white">
                        {c.symbol} {c.code} — {c.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]"
                    aria-hidden="true"
                  />
                </div>
              </div>
              {currencyNotice && (
                <p
                  className="animate-fade-in pr-3.5 text-right text-[11.5px] font-semibold"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {currencyNotice}
                </p>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-medium text-[#94A3B8]">{t(lang, 'themeColor')}</p>
                {themeNotice && (
                  <span
                    className="animate-fade-in text-[11.5px] font-semibold"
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
                      className={`flex min-h-[40px] items-center justify-center gap-2 rounded-full border text-[12.5px] font-medium active:scale-95 ${
                        active
                          ? 'border-white/40 bg-white/[0.12] text-white'
                          : 'border-white/[0.08] bg-white/[0.03] text-[#94A3B8] hover:bg-white/[0.08]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-3.5 w-3.5 rounded-full shadow-sm"
                        style={{ background: opt.swatch }}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 5. Voice & Sound + Voice Replies + Mic Help */}
          <div className="space-y-2 border-t border-white/[0.07] pt-4">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-medium text-[#94A3B8]">{t(lang, 'voiceAndSound')}</p>
              <button
                type="button"
                onClick={onOpenMicHelp}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--accent-text)] hover:underline"
              >
                <Mic className="h-3 w-3" />
                <span>Mic help</span>
              </button>
            </div>

            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-2">
              <span className="text-[13.5px] font-medium text-white">{t(lang, 'autoListen')}</span>
              <input
                type="checkbox"
                checked={settings.autoListenOnOpen}
                onChange={(e) => onUpdateSettings({ autoListenOnOpen: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-5 w-5"
              />
            </label>

            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-2">
              <span className="text-[13.5px] font-medium text-white">{t(lang, 'soundChimes')}</span>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-5 w-5"
              />
            </label>

            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-2">
              <span className="text-[13.5px] font-medium text-white">Voice replies</span>
              <input
                type="checkbox"
                checked={settings.voiceRepliesEnabled ?? true}
                onChange={(e) => onUpdateSettings({ voiceRepliesEnabled: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-5 w-5"
              />
            </label>
          </div>

          {/* 6. Install on phone (hidden once installed) */}
          {!installStatus.isInstalled && (
            <div className="space-y-2 border-t border-white/[0.07] pt-4">
              {installStatus.canPrompt ? (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full text-[13.5px] font-semibold text-white hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Download className="h-4 w-4" />
                  <span>{t(lang, 'installApp')}</span>
                </button>
              ) : (
                <div className="flex items-start gap-2.5 rounded-2xl bg-white/[0.04] px-4 py-3 text-[12.5px] text-[#CBD5E1]">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#94A3B8]" />
                  <span>
                    {installStatus.isIOS
                      ? 'Share → Add to Home Screen'
                      : 'Browser menu (⋮) → Install app'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 7. Help, Share, Feedback & Privacy */}
          <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-4">
            <button
              type="button"
              onClick={onReplayGuide}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-white/[0.04] px-2 text-[12.5px] font-medium text-[#CBD5E1] hover:bg-white/[0.09] hover:text-white"
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
              <span className="truncate">{t(lang, 'replayGuide')}</span>
            </button>
            <button
              type="button"
              onClick={onShare}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-white/[0.04] px-2 text-[12.5px] font-medium text-[#CBD5E1] hover:bg-white/[0.09] hover:text-white"
            >
              <Share2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
              <span className="truncate">{t(lang, 'shareWithFriends')}</span>
            </button>
            <button
              type="button"
              onClick={onOpenFeedback}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-white/[0.06] px-2 text-[12.5px] font-medium text-[#E2E8F0] hover:bg-white/[0.12] hover:text-white"
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
              <span>Feedback</span>
            </button>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-white/[0.06] px-2 text-[12.5px] font-medium text-[#E2E8F0] hover:bg-white/[0.12] hover:text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
              <span>Privacy &amp; FAQ</span>
            </button>
          </div>

          {/* 8. Reset & Cloud Delete */}
          <div className="space-y-2 border-t border-[#DC2626]/20 pt-4">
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
              className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full text-[13px] font-semibold ${
                confirmReset
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#DC2626]/10 text-[#FB7185] hover:bg-[#DC2626]/20'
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
                className={`flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full text-[12.5px] font-medium ${
                  confirmDeleteCloud
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-white/[0.04] text-[#94A3B8] hover:text-[#FB7185]'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{confirmDeleteCloud ? 'Tap again to delete cloud copy' : 'Delete cloud copy'}</span>
              </button>
            )}
          </div>

          {/* 9. Sign out tucked at bottom of Settings + tiny Version */}
          <div className="space-y-3 border-t border-white/[0.07] pt-3 text-center">
            {user && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-white/[0.06] px-5 text-[13px] font-medium text-[#CBD5E1] hover:bg-white/[0.12] hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            )}
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10.5px] text-[#475569] tabular-nums">
              <button
                type="button"
                onClick={onOpenVersionHistory}
                className="underline decoration-white/15 underline-offset-2 transition-colors hover:text-[#94A3B8]"
              >
                Version {__APP_VERSION__} · Updated {__BUILD_DATE__}
              </button>
              <button
                type="button"
                onClick={() => {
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
                }}
                className="underline decoration-white/20 underline-offset-2 transition-colors hover:text-[#94A3B8]"
              >
                Check for update
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
