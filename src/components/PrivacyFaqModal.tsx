import { useRef, useState } from 'react';
import { ChevronDown, ShieldCheck, X } from 'lucide-react';

interface PrivacyFaqModalProps {
  onClose: () => void;
}

const FAQS: ReadonlyArray<{ q: string; a: string }> = [
  {
    q: 'Do I have to sign in to use Kharcha?',
    a: 'No. Kharcha works 100% offline on your device without an account. Sign in with Google only if you want your expenses synced live between your phone and laptop.',
  },
  {
    q: 'Who can see my expenses?',
    a: 'Only you. When signed in, your data is stored privately under your own Google account ID and protected by strict database rules. Nobody else can read or edit it.',
  },
  {
    q: 'How does voice recognition work?',
    a: 'Voice uses your browser’s built-in microphone and speech engine — no paid AI APIs. Answers like “What is my monthly spend?” are calculated locally inside the app.',
  },
  {
    q: 'What happens when I sign out?',
    a: 'Signing out clears the account entries from this device’s view so the next person cannot see them. Signing back in reloads your saved cloud data automatically.',
  },
  {
    q: 'Can I delete my cloud data?',
    a: 'Yes. In Settings, tap “Delete cloud copy” twice to permanently remove your synced data from the cloud.',
  },
];

export function PrivacyFaqModal({ onClose }: PrivacyFaqModalProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const swipeStartRef = useRef<{ x: number; y: number; canDismiss: boolean } | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>, forceAllow: boolean) => {
    if (e.touches.length !== 1) return;
    const atTop = (scrollBodyRef.current?.scrollTop ?? 0) <= 2;
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      canDismiss: forceAllow || atTop,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || !start.canDismiss || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (dy > 75 && Math.abs(dy) > Math.abs(dx) * 1.2) onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Privacy and FAQ"
      className="fixed inset-0 z-[75] flex items-end justify-center bg-black/70 backdrop-blur-xs animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[88dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[28px] border border-white/[0.1] bg-[#11151E] shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="shrink-0 touch-none border-b border-white/[0.08] px-5 pb-3 pt-2.5"
          onTouchStart={(e) => handleTouchStart(e, true)}
          onTouchEnd={handleTouchEnd}
        >
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/[0.18]" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#34D399]" />
              <h2 className="text-[17px] font-semibold text-white">Privacy &amp; FAQ</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close privacy and FAQ"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.12] hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div
          ref={scrollBodyRef}
          onTouchStart={(e) => handleTouchStart(e, false)}
          onTouchEnd={handleTouchEnd}
          className="no-scrollbar flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-4"
        >
          <div className="rounded-2xl border border-[#34D399]/25 bg-[#34D399]/8 p-3.5 text-[13px] leading-relaxed text-[#D1FAE5]">
            <p className="font-semibold text-white">Zero ads. Zero tracking. Zero selling data.</p>
            <p className="mt-1 text-[#A7F3D0]">
              Guest mode stays strictly inside this device&apos;s storage. Signing in with Google only syncs your own expenses privately between your phone and laptop.
            </p>
          </div>

          <div className="space-y-2">
            {FAQS.map((item, idx) => {
              const open = openIdx === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03]"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenIdx(open ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[13.5px] font-semibold text-white"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#94A3B8] transition-transform duration-300 ease-in-out ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <div className="summary-accordion" data-open={open}>
                    <div className="summary-accordion-inner px-4 pb-3 text-[13px] leading-relaxed text-[#CBD5E1]">
                      {item.a}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
