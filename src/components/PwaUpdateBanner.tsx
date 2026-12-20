import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const DISMISS_KEY = 'kharcha_pwa_update_dismissed';

export function PwaUpdateBanner() {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  // Never nag during development/preview or after user dismissed it once this session
  if (import.meta.env.DEV || dismissed || !needRefresh) {
    return null;
  }

  const handleDismiss = () => {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setDismissed(true);
    setNeedRefresh(false);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 top-[max(12px,env(safe-area-inset-top))] z-[80] flex w-[calc(100%-24px)] max-w-[408px] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-white/[0.14] bg-[#161B26]/95 px-4 py-2.5 text-[13.5px] text-[#F1F5F9] shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md"
    >
      <span>New version ready</span>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={handleDismiss}
          className="min-h-[36px] rounded-xl px-3 text-[13px] font-medium text-[#94A3B8] transition-colors hover:text-white"
        >
          Later
        </button>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="min-h-[36px] rounded-xl bg-[#EA580C] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#C2410C]"
        >
          Update
        </button>
      </div>
    </div>
  );
}
