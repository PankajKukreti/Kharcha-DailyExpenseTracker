import { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';

// Shows calm portrait-only prompt ONLY on sideways phones — never blocks laptops/desktops or open keyboards
export function RotateNotice() {
  const [isSidewaysPhone, setIsSidewaysPhone] = useState(false);

  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const hasCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
      const isLandscape = w > h;
      // Ignore keyboard-open portrait shrinkage by checking actual physical screen orientation when available
      const screenAngle =
        typeof screen !== 'undefined' && screen.orientation ? screen.orientation.angle : null;
      const phoneSidewaysByAngle = screenAngle === 90 || screenAngle === 270;
      const phoneSidewaysBySize = hasCoarsePointer && isLandscape && h < 500 && w < 960;
      setIsSidewaysPhone(hasCoarsePointer && (phoneSidewaysByAngle || phoneSidewaysBySize));
    };

    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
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
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-4 bg-[#080A0E] px-8 text-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(249,115,22,0.16)_0%,rgba(15,23,42,0.28)_30%,#080A0E_70%)]"
      />
      <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/[0.12] bg-[#141821]">
        <Smartphone className="h-8 w-8 text-[#FDBA74]" />
      </div>
      <h2 className="relative z-10 text-[20px] font-semibold text-white">
        Please turn your phone upright
      </h2>
      <p className="relative z-10 max-w-[280px] text-[14px] leading-relaxed text-[#94A3B8]">
        Kharcha is designed for quick one-handed portrait use.
      </p>
    </div>
  );
}
