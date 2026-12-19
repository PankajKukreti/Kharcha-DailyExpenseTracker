import { useRegisterSW } from 'virtual:pwa-register/react';

export function PwaUpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-popup-down fixed bottom-24 left-1/2 z-[55] flex w-[calc(100%-24px)] max-w-[408px] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-white/[0.12] bg-[#1E222B] px-4 py-3 text-[13.5px] text-[#E8EAED] shadow-[0_12px_28px_rgba(0,0,0,0.65)] sm:absolute"
    >
      <span>New version ready</span>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="min-h-[38px] rounded-xl px-3 text-[13px] font-medium text-[#A3AAB3] transition-colors duration-500 ease-in-out hover:text-white"
        >
          Later
        </button>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="min-h-[38px] rounded-xl bg-[#2563EB] px-3.5 text-[13px] font-semibold text-white transition-colors duration-500 ease-in-out hover:bg-[#1D4ED8]"
        >
          Update
        </button>
      </div>
    </div>
  );
}
