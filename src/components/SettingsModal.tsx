import { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  HelpCircle,
  MessageSquare,
  RotateCcw,
  Search,
  Share2,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { CURRENCIES, formatGroupedNumberInput, getCurrencySpec } from '../lib/currencies';
import { LANGUAGE_OPTIONS, t } from '../lib/i18n';
import { AccentTheme, AppSettings } from '../lib/store';
import { InstallStatus } from '../lib/useInstallPrompt';

interface SettingsModalProps {
  settings: AppSettings;
  isDemo: boolean;
  entryCount: number;
  installStatus: InstallStatus;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportSheet: () => void;
  onImportBackup: (raw: string) => void;
  onShare: () => void;
  onReplayGuide: () => void;
  onOpenFeedback: () => void;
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
  onUpdateSettings,
  onExportSheet,
  onImportBackup,
  onShare,
  onReplayGuide,
  onOpenFeedback,
  onInstallApp,
  onResetAll,
  onClose,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const swipeDownStartRef = useRef<{ x: number; y: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [langQuery, setLangQuery] = useState('');
  const lang = settings.language ?? 'en';
  const currencySpec = getCurrencySpec(settings.currency);

  const filteredLanguages = useMemo(() => {
    const q = langQuery.trim().toLowerCase();
    if (!q) return LANGUAGE_OPTIONS;
    return LANGUAGE_OPTIONS.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.id.toLowerCase().includes(q) ||
        (opt.id === 'hi' && 'hindi'.includes(q)) ||
        (opt.id === 'pa' && 'punjabi'.includes(q)) ||
        (opt.id === 'en' && 'english'.includes(q))
    );
  }, [langQuery]);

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
        {/* Pinned Header with swipe-down handle */}
        <div
          className="shrink-0 border-b border-white/[0.08] px-5 pb-3.5 pt-2.5"
          onTouchStart={(e) => {
            if (e.touches.length !== 1) return;
            swipeDownStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }}
          onTouchEnd={(e) => {
            const start = swipeDownStartRef.current;
            swipeDownStartRef.current = null;
            if (!start || e.changedTouches.length !== 1) return;
            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            if (dy > 75 && Math.abs(dy) > Math.abs(dx) * 1.2) {
              onClose();
            }
          }}
        >
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/[0.18]" aria-hidden="true" />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[18px] font-semibold text-white">{t(lang, 'settings')}</h2>
              <p className="text-[12.5px] text-[#94A3B8]">
                {entryCount === 0
                  ? t(lang, 'noEntriesYet')
                  : `${entryCount} ${entryCount === 1 ? t(lang, 'entrySingular') : t(lang, 'entryPlural')} ${t(lang, 'savedOnDevice')}${isDemo ? ' · Sample' : ''}`}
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

        {/* Clean Scrollable Body: Everyday items FIRST, one-time setup smaller below, Version tiny at bottom */}
        <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-4">
          {/* 1. EVERYDAY: Monthly Budget (prominent primary card) */}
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
                id="settings-budget"
                type="text"
                inputMode="decimal"
                value={
                  settings.monthlyBudget > 0
                    ? formatGroupedNumberInput(String(settings.monthlyBudget), settings.currency)
                    : ''
                }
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
            </div>
            <p className="mt-1.5 text-[11.5px] text-[#64748B]">
              {t(lang, 'budgetHelper')}
            </p>
          </div>

          {/* 2. EVERYDAY: Download your data & Restore backup (first fold!) */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExportSheet}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white/[0.1] px-2 text-[13px] font-semibold text-white transition-colors hover:bg-white/[0.16] active:scale-[0.98]"
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#34D399]" />
                <span className="truncate">{t(lang, 'downloadYourData')}</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white/[0.06] px-2 text-[13px] font-medium text-white transition-colors hover:bg-white/[0.12] active:scale-[0.98]"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span className="truncate">{t(lang, 'restoreBackup')}</span>
              </button>
            </div>
            <p className="text-center text-[11.5px] text-[#64748B]">
              {t(lang, 'dataHelper')}
            </p>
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

          {/* 3. ONE-TIME / OCCASIONAL: Language (3 options), compact Currency, Theme */}
          <div className="space-y-4 border-t border-white/[0.07] pt-4">
            {/* 3-option Language Switcher with search bar */}
            <div className="space-y-2">
              <p className="text-[12px] font-medium text-[#94A3B8]">{t(lang, 'language')}</p>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={langQuery}
                  onChange={(e) => setLangQuery(e.target.value)}
                  placeholder="Search language…"
                  aria-label="Search language"
                  className="min-h-[38px] w-full rounded-xl border border-white/[0.1] bg-[#0B0E15] pl-8 pr-3 text-[13px] text-white placeholder:text-[#64748B] focus:border-[var(--accent-bright)] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {filteredLanguages.map((opt) => {
                  const active = lang === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ language: opt.id })}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-text)',
                              boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
                            }
                          : undefined
                      }
                      className={`min-h-[42px] rounded-full text-[13px] font-medium transition-all active:scale-95 ${
                        active
                          ? 'font-semibold'
                          : 'bg-white/[0.04] text-[#94A3B8] hover:bg-white/[0.09] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {filteredLanguages.length === 0 && (
                <p className="text-center text-[11.5px] text-[#64748B]">
                  No matching language found.
                </p>
              )}
            </div>

            {/* Compact Currency Row (lower visual weight since it's a one-time setup) */}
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
                  onChange={(e) => onUpdateSettings({ currency: e.target.value })}
                  className="min-h-[36px] w-full appearance-none rounded-xl border border-white/[0.08] bg-[#0B0E15] pl-3 pr-8 text-[13px] font-medium text-[#E2E8F0] focus:border-[var(--accent-bright)] focus:outline-none"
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

            {/* Theme Color Picker */}
            <div className="space-y-1.5">
              <p className="text-[12px] font-medium text-[#94A3B8]">{t(lang, 'themeColor')}</p>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((opt) => {
                  const active = settings.accentTheme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ accentTheme: opt.id })}
                      className={`flex min-h-[40px] items-center justify-center gap-2 rounded-xl border text-[12.5px] font-medium transition-all active:scale-95 ${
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

          {/* 4. Voice & Sound */}
          <div className="space-y-2 border-t border-white/[0.07] pt-4">
            <p className="text-[12px] font-medium text-[#94A3B8]">{t(lang, 'voiceAndSound')}</p>

            <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-2">
              <div>
                <p className="text-[13.5px] font-medium text-white">{t(lang, 'autoListen')}</p>
                <p className="text-[11.5px] text-[#94A3B8]">{t(lang, 'autoListenDesc')}</p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoListenOnOpen}
                onChange={(e) => onUpdateSettings({ autoListenOnOpen: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-5 w-5"
              />
            </label>

            <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-2">
              <div>
                <p className="text-[13.5px] font-medium text-white">{t(lang, 'soundChimes')}</p>
                <p className="text-[11.5px] text-[#94A3B8]">{t(lang, 'soundChimesDesc')}</p>
              </div>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-5 w-5"
              />
            </label>
          </div>

          {/* 5. Install on phone (hidden completely once already installed) */}
          {!installStatus.isInstalled && (
            <div className="space-y-2 border-t border-white/[0.07] pt-4">
              <p className="text-[12px] font-medium text-[#94A3B8]">{t(lang, 'phoneApp')}</p>
              {installStatus.canPrompt ? (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-[13.5px] font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Download className="h-4 w-4" />
                  <span>{t(lang, 'installApp')}</span>
                </button>
              ) : (
                <div className="flex items-start gap-2.5 rounded-2xl bg-white/[0.04] px-4 py-3 text-[12.5px] leading-relaxed text-[#CBD5E1]">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#94A3B8]" />
                  <span>
                    {installStatus.isIOS
                      ? 'Tap Share in Safari → Add to Home Screen.'
                      : 'Open your browser menu (⋮) → Install app / Add to Home screen.'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 6. Help, Share & Feedback */}
          <div className="space-y-2 border-t border-white/[0.07] pt-4">
            <div className="grid grid-cols-2 gap-2">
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
            </div>
            <button
              type="button"
              onClick={onOpenFeedback}
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-white/[0.06] px-3 text-[12.5px] font-medium text-[#E2E8F0] hover:bg-white/[0.12] hover:text-white"
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
              <span>Send feedback</span>
            </button>
          </div>

          {/* 7. Reset */}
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
              className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-[13px] font-semibold transition-colors ${
                confirmReset
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#DC2626]/10 text-[#FB7185] hover:bg-[#DC2626]/20'
              }`}
            >
              <RotateCcw className="h-4 w-4" />
              <span>
                {confirmReset ? t(lang, 'tapAgainClear') : t(lang, 'clearAllData')}
              </span>
            </button>
          </div>

          {/* 8. Quiet footer & Version at the very bottom */}
          <div className="space-y-1 text-center">
            <p className="text-[11.5px] text-[#64748B]">{t(lang, 'savedPrivately')}</p>
            <p className="text-[10.5px] text-[#475569] tabular-nums">
              Version {__APP_VERSION__} · Updated {__BUILD_DATE__}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
