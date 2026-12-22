import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

declare const __APP_BUILD_ID__: string | undefined;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PWAUpdateBannerProps {
  /** Notifies parent when the browser can install the app */
  onInstallAvailabilityChange?: (triggerInstall: (() => void) | null) => void;
}

const LOCAL_BUILD_ID = typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__ : '';

/** Safe manual cache refresh: updates only code cache, NEVER touches saved family trees or preferences */
export async function checkForAppUpdate(): Promise<'updated' | 'latest' | 'offline'> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'offline';
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg?.update();
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    }
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) {
      return typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'latest';
    }
    const data = (await res.json()) as { buildId?: string };
    const hasNew = Boolean(LOCAL_BUILD_ID && data.buildId && data.buildId !== LOCAL_BUILD_ID);
    if (hasNew) {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      window.setTimeout(() => window.location.reload(), 450);
      return 'updated';
    }
    return 'latest';
  } catch {
    return typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'latest';
  }
}

export function PWAUpdateBanner({ onInstallAvailabilityChange }: PWAUpdateBannerProps) {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissedUpdate, setDismissedUpdate] = useState(false);
  const [updating, setUpdating] = useState(false);

  const checkVersionStamp = useCallback(async () => {
    if (!import.meta.env.PROD || !LOCAL_BUILD_ID) return;
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { buildId?: string; version?: string };
      if (data.buildId && data.buildId !== LOCAL_BUILD_ID) {
        setRemoteVersion(data.version || 'latest');
        setDismissedUpdate(false);
      }
    } catch {
      // Offline — stay quiet
    }
  }, []);

  useEffect(() => {
    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onInstall);

    let regRef: ServiceWorkerRegistration | null = null;
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register('./sw.js')
        .then((reg) => {
          regRef = reg;
          if (reg.waiting) setWaitingWorker(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(newWorker);
                setDismissedUpdate(false);
              }
            });
          });
        })
        .catch(() => undefined);
    }

    void checkVersionStamp();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkVersionStamp();
        void regRef?.update().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.removeEventListener('beforeinstallprompt', onInstall);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [checkVersionStamp]);

  useEffect(() => {
    if (!onInstallAvailabilityChange) return;
    if (!installEvent) {
      onInstallAvailabilityChange(null);
      return;
    }
    onInstallAvailabilityChange(() => {
      void (async () => {
        await installEvent.prompt();
        setInstallEvent(null);
      })();
    });
  }, [installEvent, onInstallAvailabilityChange]);

  const applyUpdate = async () => {
    setUpdating(true);
    try {
      if (waitingWorker) {
        waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      window.location.reload();
    }, 900);
  };

  if (updating) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-0 z-[90] bg-[#F7F7F5]/95 backdrop-blur-[4px] flex items-center justify-center p-6 no-print"
      >
        <div className="w-full max-w-xs bg-white border border-[#E5E5E0] rounded-3xl p-7 shadow-2xl text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EEF5F0] text-[#14532D] flex items-center justify-center mx-auto">
            <RefreshCw className="w-6 h-6 animate-spin" />
          </div>
          <div className="space-y-1">
            <p className="font-display text-lg font-semibold text-[#1C1917]">
              Updating ApnaParivar…
            </p>
            <p className="text-xs text-[#66635E] leading-relaxed">
              Getting the latest version ready. Your family tree stays completely safe.
            </p>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#EFECE6] overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-[#14532D] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  const updateReady = Boolean(waitingWorker || remoteVersion);
  if (!updateReady || dismissedUpdate) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 md:left-auto md:bottom-20 md:right-4 z-50 flex flex-col items-center md:items-end gap-2 md:max-w-xs no-print pointer-events-none">
      <div className="pointer-events-auto bg-[#1C1917] text-[#FBF9F5] rounded-2xl px-4 py-3 shadow-xl flex items-center justify-between gap-3 w-full max-w-sm">
        <div className="min-w-0">
          <p className="text-xs font-semibold leading-snug">
            New version ready{remoteVersion && remoteVersion !== 'latest' ? ` (${remoteVersion.split(' · ')[0]})` : ''}
          </p>
          <p className="text-[11px] text-[#CFCBC4] leading-snug">
            Tap when you&rsquo;re done editing.
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void applyUpdate()}
            className="min-h-[36px] px-3 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Update now
          </button>
          <button
            type="button"
            onClick={() => setDismissedUpdate(true)}
            aria-label="Later"
            className="min-w-[32px] min-h-[32px] flex items-center justify-center text-[#A8A29E] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
