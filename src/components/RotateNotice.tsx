import { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';

function isTextInputFocused(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return el instanceof HTMLElement && el.isContentEditable;
}

// Shows calm portrait-only prompt ONLY on truly rotated phones — NEVER on open keyboards,
// locked-portrait phones, tablets, or desktops.
export function RotateNotice() {
  const [isSidewaysPhone, setIsSidewaysPhone] = useState(false);
  useBodyScrollLock(isSidewaysPhone);

  useEffect(() => {
    const check = () => {
      // Never block while user is typing (soft keyboard shrinks viewport height!)
      if (isTextInputFocused()) {
        setIsSidewaysPhone(false);
        return;
      }

      const hasCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
      if (!hasCoarsePointer) {
        setIsSidewaysPhone(false);
        return;
      }

      // Trust actual hardware orientation API first so keyboard resize NEVER triggers falsely
      const orientation = typeof screen !== 'undefined' ? screen.orientation : undefined;
      if (orientation && typeof orientation.type === 'string') {
        const isLandscapeAngle =
          orientation.type.startsWith('landscape') ||
          orientation.angle === 90 ||
          orientation.angle === 270;
        const shortestPhysicalSide = Math.min(window.screen.width, window.screen.height);
        setIsSidewaysPhone(isLandscapeAngle && shortestPhysicalSide < 600);
        return;
      }

      // Safe fallback using physical screen dimensions (unaffected by soft keyboard)
      const physW = window.screen?.width ?? window.innerWidth;
      const physH = window.screen?.height ?? window.innerHeight;
      setIsSidewaysPhone(physW > physH && Math.min(physW, physH) < 600);
    };

    check();
    window.addEventListener('orientationchange', check);
    window.addEventListener('focusin', check);
    window.addEventListener('focusout', check);
    screen?.orientation?.addEventListener?.('change', check);
    return () => {
      window.removeEventListener('orientationchange', check);
      window.removeEventListener('focusin', check);
      window.removeEventListener('focusout', check);
      screen?.orientation?.removeEventListener?.('change', check);
    };
  }, []);

  if (!isSidewaysPhone) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Portrait mode only"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-4 touch-none overscroll-none bg-[#080A0E] px-8 text-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(249,115,22,0.16)_0%,rgba(15,23,42,0.28)_30%,#080A0E_70%)]"
      />
      <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/[0.12] bg-[#141821]">
        <Smartphone className="h-8 w-8 text-[#FDBA74]" />
      </div>
      <h2 className="relative z-10 text-title font-semibold text-ink-primary">
        Please turn your phone upright
      </h2>
      <p className="relative z-10 max-w-[280px] text-ui leading-relaxed text-ink-muted">
        Kharcha is designed for quick one-handed portrait use.
      </p>
    </div>
  );
}
