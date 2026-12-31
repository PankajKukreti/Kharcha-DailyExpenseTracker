import { useCallback, useEffect, useRef, useState } from 'react';
import { ActiveSeasonalTheme } from '../lib/seasonalTheme';
import { FestiveLogoMark, SeasonalBackdrop } from './SeasonalBackdrop';

interface OpeningSplashProps {
  theme: ActiveSeasonalTheme;
  greeting?: string | null;
  appName?: string;
  onDone: () => void;
}

// Single clean opening splash (~1.25s plain, ~1.8s during 3-day festival windows)
// Keeps the main home screen 100% pure, calm, and distraction-free.
export function OpeningSplash({ theme, greeting, appName = 'Kharcha', onDone }: OpeningSplashProps) {
  const [fading, setFading] = useState(false);
  const doneRef = useRef(false);
  const activeGreeting = greeting ?? theme.greeting;
  const hasGreeting = Boolean(activeGreeting);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  }, [onDone]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced && !theme.isPreview) {
      finish();
      return;
    }
    const fadeDelay = hasGreeting || theme.effect !== 'none' ? 1450 : 880;
    const doneDelay = hasGreeting || theme.effect !== 'none' ? 1850 : 1280;
    const fadeTimer = window.setTimeout(() => setFading(true), fadeDelay);
    const doneTimer = window.setTimeout(finish, doneDelay);
    const hardExit = window.setTimeout(finish, 2800);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.clearTimeout(hardExit);
    };
  }, [finish, hasGreeting, theme.effect, theme.isPreview]);

  return (
    <div
      role="status"
      aria-label={activeGreeting ? `${activeGreeting} — Opening ${appName}` : `Opening ${appName}`}
      onClick={finish}
      className={`fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-[#080A0E] transition-opacity duration-400 ease-out ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(to top, var(--wash-accent) 0%, rgba(15,23,42,0.28) 30%, #080A0E 68%)',
        }}
      />
      <SeasonalBackdrop effect={theme.effect} />
      <div className="relative z-10 flex flex-col items-center gap-4 px-6 text-center">
        <div className="relative flex h-24 w-24 items-center justify-center">
          {/* Soft expanding pulse ring synced to active theme */}
          <span
            aria-hidden="true"
            className="animate-orb-ring pointer-events-none absolute inset-[-6px] rounded-full border"
            style={{ borderColor: 'var(--accent-ring)' }}
          />
          {/* Glowing morphing orb shell synced to active theme */}
          <div
            aria-hidden="true"
            className="animate-orb-morph absolute inset-0 overflow-hidden shadow-2xl ring-1 ring-white/20"
            style={{
              background:
                'linear-gradient(145deg, var(--orb-1) 0%, var(--orb-2) 45%, var(--orb-3) 100%)',
            }}
          >
            <div className="animate-shimmer-sweep absolute inset-0 w-1/2 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.35),transparent)]" />
          </div>
          {/* Crisp app icon centered inside the orb (+ tiny festival cap/badge when active) */}
          <div className="relative z-10 h-14 w-14">
            <img
              src="/pwa-192x192.png"
              alt=""
              className="h-14 w-14 rounded-2xl shadow-lg ring-1 ring-white/25"
            />
            <FestiveLogoMark effect={theme.effect} size="lg" />
          </div>
        </div>

        <div className="space-y-1">
          <span className="block text-[clamp(1.35rem,4.5vw,1.6rem)] font-semibold tracking-[-0.02em] text-ink-primary">
            {appName}
          </span>
          {activeGreeting && (
            <p
              className="animate-fade-in text-body font-medium"
              style={{ color: 'var(--accent-text)' }}
            >
              {activeGreeting}
            </p>
          )}
        </div>

        {/* Subtle moving shimmer bar synced to active theme */}
        <div className="relative h-1 w-28 overflow-hidden rounded-full bg-white/[0.1]">
          <div
            className="animate-splash-bar h-full w-full rounded-full"
            style={{
              background:
                'linear-gradient(90deg, var(--accent-bright), var(--accent), var(--accent-bright))',
            }}
          />
        </div>
      </div>
    </div>
  );
}
