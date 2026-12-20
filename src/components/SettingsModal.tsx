import { useRef, useState } from 'react';
import { Download, RotateCcw, Sparkles, Upload, X } from 'lucide-react';
import { AppSettings } from '../lib/store';

interface SettingsModalProps {
  settings: AppSettings;
  isDemo: boolean;
  entryCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onReopenPersonalize: () => void;
  onExportBackup: () => void;
  onImportBackup: (raw: string) => void;
  onLoadSample: () => void;
  onResetAll: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  isDemo,
  entryCount,
  onUpdateSettings,
  onReopenPersonalize,
  onExportBackup,
  onImportBackup,
  onLoadSample,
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
        className="animate-sheet-up max-h-[88dvh] w-full max-w-[440px] overflow-y-auto no-scrollbar rounded-t-[28px] border border-white/[0.1] bg-[#11151E] px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-5 sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-[18px] font-semibold text-white">Settings</h2>
            <p className="text-[12.5px] text-[#94A3B8]">
              {entryCount} {entryCount === 1 ? 'entry' : 'entries'} saved locally
              {isDemo ? ' · Sample data' : ''}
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

        {/* App Style Switcher (A/B Testing Demo) */}
        <div className="space-y-2 border-b border-white/[0.08] pb-4">
          <p className="text-[12px] font-medium text-[#94A3B8]">App style (A/B test)</p>
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-black/40 p-1">
            <button
              type="button"
              onClick={() => onUpdateSettings({ uiStyle: 'classic' })}
              className={`min-h-[42px] rounded-xl px-2 text-[13px] font-semibold transition-colors ${
                settings.uiStyle === 'classic'
                  ? 'bg-[#2563EB] text-white shadow-sm'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Style A · Classic Tap
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ uiStyle: 'voice' })}
              className={`min-h-[42px] rounded-xl px-2 text-[13px] font-semibold transition-colors ${
                settings.uiStyle === 'voice'
                  ? 'bg-[#EA580C] text-white shadow-sm'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Style B · Voice Orb
            </button>
          </div>
          <p className="text-[11.5px] text-[#64748B]">
            Both styles share the exact same expenses and smart logic.
          </p>
        </div>

        {/* Voice Preferences */}
        <div className="space-y-2.5 border-b border-white/[0.08] py-4">
          <p className="text-[12px] font-medium text-[#94A3B8]">Voice options</p>

          <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-2.5">
            <div>
              <p className="text-[14px] font-medium text-white">Auto-Listen on Open</p>
              <p className="text-[12px] text-[#94A3B8]">Opens the mic right when the app loads</p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoListenOnOpen}
              onChange={(e) => onUpdateSettings({ autoListenOnOpen: e.target.checked })}
              className="h-5 w-5 accent-[#F97316]"
            />
          </label>

          <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-2.5">
            <div>
              <p className="text-[14px] font-medium text-white">Continuous Batch Mode</p>
              <p className="text-[12px] text-[#94A3B8]">Keeps listening until you tap or say “Done”</p>
            </div>
            <input
              type="checkbox"
              checked={settings.batchMode}
              onChange={(e) => onUpdateSettings({ batchMode: e.target.checked })}
              className="h-5 w-5 accent-[#F97316]"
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
              className="h-5 w-5 accent-[#F97316]"
            />
          </label>
        </div>

        {/* Personalization */}
        <div className="border-b border-white/[0.08] py-4">
          <button
            type="button"
            onClick={onReopenPersonalize}
            className="flex min-h-[48px] w-full items-center justify-between rounded-2xl bg-white/[0.05] px-4 text-[14px] font-medium text-[#F1F5F9] hover:bg-white/[0.1]"
          >
            <span className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-[#FDBA74]" />
              <span>Edit interests & quick items</span>
            </span>
            <span className="text-[12px] text-[#94A3B8]">
              {settings.selectedInterests.length > 0
                ? `${settings.selectedInterests.length} picked`
                : 'Choose'}
            </span>
          </button>
        </div>

        {/* Backup & Data */}
        <div className="space-y-2.5 pt-4">
          <p className="text-[12px] font-medium text-[#94A3B8]">Backup & reset</p>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onExportBackup}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-white/[0.07] text-[13.5px] font-medium text-white hover:bg-white/[0.12]"
            >
              <Download className="h-4 w-4" />
              <span>Save backup</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-white/[0.07] text-[13.5px] font-medium text-white hover:bg-white/[0.12]"
            >
              <Upload className="h-4 w-4" />
              <span>Load backup</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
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
            onClick={onLoadSample}
            className="flex min-h-[44px] w-full items-center justify-center rounded-2xl bg-white/[0.04] text-[13.5px] font-medium text-[#CBD5E1] hover:bg-white/[0.08]"
          >
            Load sample entries
          </button>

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
            <span>{confirmReset ? 'Tap again to reset everything' : 'Reset all data'}</span>
          </button>
        </div>

        <p className="mt-4 text-center text-[11.5px] text-[#64748B]">
          All expenses stay privately on this device. Works offline.
        </p>
      </div>
    </div>
  );
}
