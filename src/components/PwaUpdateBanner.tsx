import { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const DISMISS_KEY = 'kharcha_pwa_update_dismissed';
const UPDATE_CHECK_THROTTLE_MS = 5 * 60 * 1000;
const APPLY_FAIL_OPEN_MS = 3500;

export function PwaUpdateBanner() {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [applying, setApplying] = useState(false);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const lastCheckRef = useRef<number>(0);
  const failOpenTimerRef = useRef<number | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        registrationRef.current = registration;
        lastCheckRef.current = Date.now();
        if (!import.meta.env.DEV) {
          void registration.update().catch(() => {
            // Offline or transient network error — ignore quietly
          });
        }
      }
    },
  });

  // Quietly check for a newer build in the background when the user returns to the app
  useEffect(() => {
    if (import.meta.env.DEV) return;

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const reg = registrationRef.current;
      if (!reg) return;
      const now = Date.now();
      if (now - lastCheckRef.current < UPDATE_CHECK_THROTTLE_MS) return;
      lastCheckRef.current = now;
      void reg.update().catch(() => {
        // Offline or transient network error — ignore quietly
      });
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (failOpenTimerRef.current !== null) {
        window.clearTimeout(failOpenTimerRef.current);
      }
    };
  }, []);

  // Show sleek full-screen loading overlay while applying an update
  if (applying) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Applying update"
        className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#080A0E]/95 px-6 backdrop-blur-md animate-fade-in"
      >
        <div className="flex w-full max-w-[280px] flex-col items-center text-center">
          <img
            src="/pwa-192x192.png"
            alt=""
            className="h-14 w-14 rounded-2xl border border-white/[0.18] shadow-xl animate-pinterest-float"
          />
          <p className="mt-4 text-title font-semibold tracking-[-0.01em] text-ink-primary">
            Applying update…
          </p>
          <p className="mt-1 text-ui text-ink-muted">
            Getting the latest version ready.
          </p>
          <div className="relative mt-5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.1]">
            <div
              className="animate-shimmer-sweep absolute inset-y-0 w-1/2 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, transparent, var(--accent-bright), transparent)',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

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

  const handleApplyUpdate = () => {
    setApplying(true);
    try {
      window.sessionStorage.removeItem(DISMISS_KEY);
    } catch {
      // Ignore storage errors
    }
    if (failOpenTimerRef.current !== null) {
      window.clearTimeout(failOpenTimerRef.current);
    }
    // Fail-open safety timer so the user can never get stuck on the loading screen
    failOpenTimerRef.current = window.setTimeout(() => {
      failOpenTimerRef.current = null;
      setApplying(false);
      setNeedRefresh(false);
    }, APPLY_FAIL_OPEN_MS);

    void updateServiceWorker(true).catch(() => {
      if (failOpenTimerRef.current !== null) {
        window.clearTimeout(failOpenTimerRef.current);
        failOpenTimerRef.current = null;
      }
      setApplying(false);
    });
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 top-[max(12px,env(safe-area-inset-top))] z-[80] flex w-[calc(100%-24px)] max-w-[min(480px,92vw)] -translate-x-1/2 items-center justify-between gap-3 rounded-[var(--radius-card)] border border-white/[0.14] bg-[#161B26]/95 px-4 py-2.5 text-ui text-ink-primary shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md"
    >
      <span className="font-medium">New version ready</span>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={handleDismiss}
          className="min-h-[36px] rounded-xl px-3 text-ui font-medium text-ink-muted transition-colors hover:text-ink-primary"
        >
          Later
        </button>
        <button
          type="button"
          onClick={handleApplyUpdate}
          style={{ backgroundColor: 'var(--accent)' }}
          className="min-h-[36px] rounded-xl px-3.5 text-ui font-semibold text-white transition-opacity hover:opacity-90"
        >
          Update
        </button>
      </div>
    </div>
  );
}
