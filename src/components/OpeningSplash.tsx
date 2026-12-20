import { useCallback, useEffect, useRef, useState } from 'react';

interface OpeningSplashProps {
  onDone: () => void;
}

// Single clean opening splash (~1.25s fresh open only) — real Kharcha icon framed inside glowing morphing amber/orange orb aura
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
    const fadeTimer = window.setTimeout(() => setFading(true), 880);
    const doneTimer = window.setTimeout(finish, 1280);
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
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(249,115,22,0.16)_0%,rgba(15,23,42,0.28)_30%,#080A0E_68%)]"
      />
      <div className="relative z-10 flex flex-col items-center gap-5">
        <div className="relative flex h-24 w-24 items-center justify-center">
          {/* Soft expanding pulse ring */}
          <span
            aria-hidden="true"
            className="animate-orb-ring pointer-events-none absolute inset-[-6px] rounded-full border border-[#F59E0B]/45"
          />
          {/* Glowing morphing warm amber/orange orb shell */}
          <div
            aria-hidden="true"
            className="animate-orb-morph absolute inset-0 overflow-hidden shadow-[0_14px_42px_rgba(234,88,12,0.42)] ring-1 ring-[#FDE68A]/25"
            style={{
              background: 'linear-gradient(145deg, #F59E0B 0%, #D97706 42%, #C2410C 100%)',
            }}
          >
            <div className="animate-shimmer-sweep absolute inset-0 w-1/2 bg-[linear-gradient(90deg,transparent,rgba(254,243,199,0.4),transparent)]" />
          </div>
          {/* Crisp Kharcha app icon centered inside the orb */}
          <img
            src="/pwa-192x192.png"
            alt=""
            className="relative z-10 h-14 w-14 rounded-2xl shadow-lg ring-1 ring-white/25"
          />
        </div>

        <span className="text-[24px] font-semibold tracking-[-0.02em] text-white">Kharcha</span>

        {/* Subtle moving skeleton-style shimmer bar */}
        <div className="relative h-1 w-28 overflow-hidden rounded-full bg-white/[0.1]">
          <div className="animate-splash-bar h-full w-full rounded-full bg-[linear-gradient(90deg,#F59E0B,#EA580C,#FBBF24)]" />
        </div>
      </div>
    </div>
  );
}
