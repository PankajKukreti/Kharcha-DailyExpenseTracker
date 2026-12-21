import { useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  HelpCircle,
  RotateCcw,
  Share2,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { CURRENCIES } from '../lib/currencies';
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
  onInstallApp,
  onResetAll,
  onClose,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[88dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[28px] border border-white/[0.1] bg-[#11151E] sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-5 pb-3.5 pt-4">
          <div>
            <h2 className="text-[18px] font-semibold text-white">Settings</h2>
            <p className="text-[12.5px] text-[#94A3B8]">
              {entryCount === 0
                ? 'No entries yet — ready when you are'
                : `${entryCount} ${entryCount === 1 ? 'entry' : 'entries'} saved on this device${isDemo ? ' · Sample' : ''}`}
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

        {/* Clean Scrollable Body */}
        <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-4">
          {/* Currency */}
          <div>
            <label
              htmlFor="settings-currency"
              className="mb-1.5 block text-[12px] font-medium text-[#94A3B8]"
            >
              Currency
            </label>
            <div className="relative">
              <select
                id="settings-currency"
                value={settings.currency}
                onChange={(e) => onUpdateSettings({ currency: e.target.value })}
                className="min-h-[46px] w-full appearance-none rounded-2xl border border-white/[0.1] bg-[#0B0E15] pl-4 pr-10 text-[14.5px] font-medium text-white focus:border-[var(--accent-bright)] focus:outline-none"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code} className="bg-[#0F131C] text-white">
                    {c.symbol} {c.code} — {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Optional Monthly budget */}
          <div>
            <label
              htmlFor="settings-budget"
              className="mb-1.5 block text-[12px] font-medium text-[#94A3B8]"
            >
              Monthly budget <span className="text-[#64748B]">(optional)</span>
            </label>
            <input
              id="settings-budget"
              type="text"
              inputMode="decimal"
              value={settings.monthlyBudget > 0 ? String(settings.monthlyBudget) : ''}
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
              placeholder="No budget set"
              className="min-h-[46px] w-full rounded-2xl border border-white/[0.1] bg-[#0B0E15] px-4 text-[14.5px] font-medium text-white tabular-nums placeholder:text-[#64748B] focus:border-[var(--accent-bright)] focus:outline-none"
            />
            <p className="mt-1 text-[11.5px] text-[#64748B]">
              Leave blank to just track how much you&apos;ve spent.
            </p>
          </div>

          {/* Theme Color Picker (3 calm accents) */}
          <div className="space-y-2 border-t border-white/[0.07] pt-4">
            <p className="text-[12px] font-medium text-[#94A3B8]">Theme color</p>
            <div className="grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map((opt) => {
                const active = settings.accentTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ accentTheme: opt.id })}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border text-[13px] font-medium transition-all active:scale-95 ${
                      active
                        ? 'border-white/40 bg-white/[0.12] text-white'
                        : 'border-white/[0.08] bg-white/[0.03] text-[#94A3B8] hover:bg-white/[0.08]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 rounded-full shadow-sm"
                      style={{ background: opt.swatch }}
                    />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Voice & Sound */}
          <div className="space-y-2 border-t border-white/[0.07] pt-4">
            <p className="text-[12px] font-medium text-[#94A3B8]">Voice &amp; sound</p>

            <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-2.5">
              <div>
                <p className="text-[14px] font-medium text-white">Auto-listen on open</p>
                <p className="text-[12px] text-[#94A3B8]">Opens mic once when the app starts</p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoListenOnOpen}
                onChange={(e) => onUpdateSettings({ autoListenOnOpen: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-5 w-5"
              />
            </label>

            <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-2.5">
              <div>
                <p className="text-[14px] font-medium text-white">Sound chimes</p>
                <p className="text-[12px] text-[#94A3B8]">Soft tones when listening or saving</p>
              </div>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                style={{ accentColor: 'var(--accent-bright)' }}
                className="h-5 w-5"
              />
            </label>

            <button
              type="button"
              onClick={onReplayGuide}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.04] text-[13px] font-medium text-[#CBD5E1] hover:bg-white/[0.09] hover:text-white"
            >
              <HelpCircle className="h-4 w-4 text-[var(--accent-text)]" />
              <span>Replay quick guide</span>
            </button>
          </div>

          {/* Your Data: SINGLE Download button (Excel/Sheets) + Restore (.csv or .json) */}
          <div className="space-y-2.5 border-t border-white/[0.07] pt-4">
            <p className="text-[12px] font-medium text-[#94A3B8]">Your data</p>

            <div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onExportSheet}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-white/[0.08] text-[13.5px] font-semibold text-white hover:bg-white/[0.14]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#34D399]" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-white/[0.06] text-[13.5px] font-medium text-white hover:bg-white/[0.12]"
                >
                  <Upload className="h-4 w-4" />
                  <span>Restore</span>
                </button>
              </div>
              <p className="mt-1.5 text-center text-[11.5px] text-[#64748B]">
                Opens in Excel / Sheets or moves data to a new phone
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

            <button
              type="button"
              onClick={onShare}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.06] text-[13.5px] font-medium text-[#E2E8F0] hover:bg-white/[0.12]"
            >
              <Share2 className="h-4 w-4" style={{ color: 'var(--accent-text)' }} />
              <span>Share with friends</span>
            </button>
          </div>

          {/* App Install Status */}
          <div className="space-y-2 border-t border-white/[0.07] pt-4">
            <p className="text-[12px] font-medium text-[#94A3B8]">Phone app</p>
            {installStatus.isInstalled ? (
              <div className="flex items-start gap-2.5 rounded-2xl bg-[#10B981]/10 px-4 py-3 text-[12.5px] leading-relaxed text-[#A7F3D0]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
                <span>
                  Installed on this device. To uninstall, long-press the Kharcha icon on your home screen.
                </span>
              </div>
            ) : installStatus.canPrompt ? (
              <button
                type="button"
                onClick={onInstallApp}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-[13.5px] font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Download className="h-4 w-4" />
                <span>Install Kharcha</span>
              </button>
            ) : (
              <div className="flex items-start gap-2.5 rounded-2xl bg-white/[0.04] px-4 py-3 text-[12.5px] leading-relaxed text-[#CBD5E1]">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#94A3B8]" />
                <span>
                  {installStatus.isIOS
                    ? 'Tap Share in Safari → Add to Home Screen.'
                    : 'Open your browser menu (⋮) → Install app / Add to Home screen. Note: Incognito hides automatic install prompts.'}
                </span>
              </div>
            )}
          </div>

          {/* Danger Zone */}
          <div className="space-y-2 border-t border-[#DC2626]/25 pt-4">
            <p className="text-[12px] font-semibold text-[#FB7185]">Danger zone</p>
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
              className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-[13.5px] font-semibold transition-colors ${
                confirmReset
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#DC2626]/12 text-[#FB7185] hover:bg-[#DC2626]/20'
              }`}
            >
              <RotateCcw className="h-4 w-4" />
              <span>{confirmReset ? 'Tap again to clear everything' : 'Clear all data'}</span>
            </button>
          </div>

          <div className="space-y-1 text-center">
            <p className="text-[11.5px] text-[#64748B]">
              All expenses stay privately on this device.
            </p>
            <p className="text-[11px] text-[#475569] tabular-nums">
              Version {__APP_VERSION__} · Updated {__BUILD_DATE__}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
