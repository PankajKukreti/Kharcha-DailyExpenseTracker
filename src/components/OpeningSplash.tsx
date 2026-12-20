import { useCallback, useEffect, useRef, useState } from 'react';

interface OpeningSplashProps {
  onDone: () => void;
}

// Single clean opening splash (~1.1s fresh open only) — warm amber/orange orb matching app icon, fail-open exit
export function OpeningSplash({ onDone }: OpeningSplashProps) {
  const [fading, setFading] = useState(false);
  const doneRef = useRef(false);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  }, [onDone]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      finish();
      return;
    }
    const fadeTimer = window.setTimeout(() => setFading(true), 850);
    const doneTimer = window.setTimeout(finish, 1250);
    const hardExit = window.setTimeout(finish, 2400);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.clearTimeout(hardExit);
    };
  }, [finish]);

  return (
    <div
      role="status"
      aria-label="Opening Kharcha"
      onClick={finish}
      className={`fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-[#080A0E] transition-opacity duration-400 ease-out ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(249,115,22,0.14)_0%,rgba(15,23,42,0.28)_28%,#080A0E_66%)]"
      />
      <div className="relative z-10 flex flex-col items-center gap-4">
        <div
          aria-hidden="true"
          className="animate-orb-morph h-16 w-16 shadow-[0_12px_36px_rgba(234,88,12,0.32)] ring-1 ring-[#FDE68A]/20"
          style={{
            background: 'linear-gradient(145deg, #F59E0B 0%, #D97706 42%, #C2410C 100%)',
          }}
        />
        <span className="text-[22px] font-semibold tracking-[-0.02em] text-white">Kharcha</span>
        <div className="h-1 w-24 overflow-hidden rounded-full bg-white/[0.1]">
          <div className="animate-splash-bar h-full w-full rounded-full bg-[#F59E0B]" />
        </div>
      </div>
    </div>
  );
}
