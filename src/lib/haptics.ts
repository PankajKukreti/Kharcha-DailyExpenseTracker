let reducedMotionCache: boolean | null = null;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  if (reducedMotionCache === null) {
    reducedMotionCache = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return reducedMotionCache;
}

export function triggerHaptic(pattern: number | number[] = 12): void {
  if (prefersReducedMotion()) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration API errors (e.g., iOS Safari / desktop)
  }
}

/**
 * Adapts animation weight to the current device and pauses ambient effects
 * whenever the app/tab moves to the background.
 */
export function initAdaptiveMotion(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }

  const root = document.documentElement;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const isLowMemory = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2;
  const isLowCpu =
    typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 4;
  root.dataset.motion = isLowMemory || isLowCpu ? 'lite' : 'full';

  const syncVisibility = () => {
    root.dataset.appHidden = document.hidden ? 'true' : 'false';
  };
  syncVisibility();
  document.addEventListener('visibilitychange', syncVisibility);

  const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
  const syncReduced = () => {
    reducedMotionCache = Boolean(mq?.matches);
  };
  syncReduced();
  mq?.addEventListener?.('change', syncReduced);

  return () => {
    document.removeEventListener('visibilitychange', syncVisibility);
    mq?.removeEventListener?.('change', syncReduced);
  };
}
