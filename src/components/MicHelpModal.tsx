import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Laptop,
  Mic,
  MicOff,
  SlidersHorizontal,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react';

interface MicHelpModalProps {
  reason: 'permission' | 'no-mic' | 'unsupported' | 'muted' | 'error';
  soundEnabled: boolean;
  voiceRepliesEnabled: boolean;
  onEnableSound: () => void;
  onRetryMic: () => void;
  onClose: () => void;
}

export function MicHelpModal({
  reason,
  soundEnabled,
  voiceRepliesEnabled,
  onEnableSound,
  onRetryMic,
  onClose,
}: MicHelpModalProps) {
  const isLikelyMobile =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as { standalone?: boolean }).standalone));
  const [device, setDevice] = useState<'phone' | 'laptop'>(isLikelyMobile ? 'phone' : 'laptop');
  const [step, setStep] = useState<1 | 2>(reason === 'no-mic' || isStandalone ? 2 : 1);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const isUnsupported = reason === 'unsupported';
  const showArrowPointer = !isUnsupported && !isStandalone && step === 1;

  const onCloseRef = useRef(onClose);
  const onRetryMicRef = useRef(onRetryMic);
  onCloseRef.current = onClose;
  onRetryMicRef.current = onRetryMic;

  // Auto-detect when the user turns Microphone to Allow so they don't have to tap twice
  useEffect(() => {
    if (reason !== 'permission' || typeof navigator === 'undefined' || !navigator.permissions?.query) {
      return;
    }
    let active = true;
    let statusObj: PermissionStatus | null = null;
    const handleChange = () => {
      if (active && statusObj?.state === 'granted') {
        active = false;
        onCloseRef.current();
        onRetryMicRef.current();
      }
    };
    navigator.permissions
      .query({ name: 'microphone' as PermissionName })
      .then((status) => {
        if (!active) return;
        statusObj = status;
        if (status.state === 'granted') {
          active = false;
          onCloseRef.current();
          onRetryMicRef.current();
          return;
        }
        status.addEventListener?.('change', handleChange);
      })
      .catch(() => {
        // Safari/older browsers may not support microphone permission queries
      });
    return () => {
      active = false;
      statusObj?.removeEventListener?.('change', handleChange);
    };
  }, [reason]);

  const phonePath = ['Settings', 'Apps', 'Chrome', 'Mic', 'Allow'];
  const laptopPath = ['Settings', 'Privacy', 'Microphone', 'On'];
  const path = device === 'phone' ? phonePath : laptopPath;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Turn on microphone"
      className="fixed inset-0 z-[75] flex flex-col items-center justify-end bg-black/75 backdrop-blur-xs animate-fade-in sm:justify-center sm:p-4"
      onClick={onClose}
    >
      {/* Floating arrow pointing directly up at the browser address bar icon */}
      {showArrowPointer && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-6 top-[max(12px,env(safe-area-inset-top))] z-[80] flex flex-col items-start gap-1.5 sm:left-12"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F59E0B] text-[#0F172A] shadow-[0_0_24px_rgba(245,158,11,0.75)] animate-bounce">
            <ArrowUp className="h-5 w-5 stroke-[2.6]" />
          </div>
          <span className="rounded-full bg-[#11151E]/95 px-3 py-1 text-[12px] font-semibold text-[#FDE68A] ring-1 ring-[#F59E0B]/50 shadow-lg">
            Tap here
          </span>
        </div>
      )}

      <div
        className="animate-sheet-up w-full max-w-[390px] overflow-hidden rounded-t-[28px] border border-white/[0.12] bg-[#11151E] shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          swipeStartRef.current = {
            x: e.touches[0]?.clientX ?? 0,
            y: e.touches[0]?.clientY ?? 0,
          };
        }}
        onTouchEnd={(e) => {
          const start = swipeStartRef.current;
          swipeStartRef.current = null;
          if (!start) return;
          const dx = (e.changedTouches[0]?.clientX ?? 0) - start.x;
          const dy = (e.changedTouches[0]?.clientY ?? 0) - start.y;
          if (dy > 75 && Math.abs(dy) > Math.abs(dx) * 1.2) onClose();
        }}
      >
        {/* Minimal header */}
        <div className="flex items-center justify-between px-5 pb-3 pt-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <MicOff className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-[16px] font-semibold leading-tight text-white">
                {isUnsupported ? 'Use Chrome or Safari' : 'Mic is off'}
              </h2>
              {!isUnsupported && !isStandalone && (
                <p className="text-[11.5px] text-[#94A3B8]">Step {step} of 2</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.12] hover:text-white"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="space-y-4 px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-1">
          {/* Quick sound toggle — only when actually muted */}
          {(!soundEnabled || !voiceRepliesEnabled) && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3.5 py-2">
              <span className="flex items-center gap-2 text-[12.5px] font-medium text-[#FDE68A]">
                <Volume2 className="h-4 w-4 shrink-0" />
                Sound is muted
              </span>
              <button
                type="button"
                onClick={onEnableSound}
                className="rounded-full bg-[#F59E0B] px-3 py-1 text-[12px] font-semibold text-[#0F172A] hover:opacity-90"
              >
                Turn on
              </button>
            </div>
          )}

          {isUnsupported ? (
            <p className="rounded-2xl bg-white/[0.04] px-4 py-3.5 text-center text-[13.5px] text-[#CBD5E1]">
              Voice works best in <strong className="text-white">Chrome</strong> or{' '}
              <strong className="text-white">Safari</strong>.
            </p>
          ) : step === 1 ? (
            /* Step 1 ONLY: Visual mini address bar pointing straight to the icon */
            <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B0E15] p-4">
              <div className="flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#161B26] px-2.5 py-2">
                <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F59E0B] text-[#0F172A] shadow-[0_0_16px_rgba(245,158,11,0.65)]">
                  <SlidersHorizontal className="h-4 w-4 stroke-[2.4]" />
                </span>
                <span className="truncate text-[13px] font-medium text-[#94A3B8]">
                  kharchatracker.pages.dev
                </span>
              </div>

              <div className="flex items-center justify-center gap-2 pt-0.5 text-[13.5px] font-semibold text-white">
                <span>Tap icon</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Mic</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span className="text-[#34D399]">Allow</span>
              </div>
            </div>
          ) : (
            /* Step 2 ONLY: One clean arrow trail for Phone or Laptop Settings */
            <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B0E15] p-4">
              <div className="flex items-center justify-center gap-1.5 text-[12px] font-medium text-[#94A3B8]">
                {device === 'phone' ? (
                  <Smartphone className="h-3.5 w-3.5" />
                ) : (
                  <Laptop className="h-3.5 w-3.5" />
                )}
                <span>{device === 'phone' ? 'Phone Settings' : 'Computer Settings'}</span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {path.map((label, idx) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${
                        idx === path.length - 1
                          ? 'bg-[#34D399]/15 text-[#34D399] ring-1 ring-[#34D399]/35'
                          : 'bg-white/[0.08] text-white'
                      }`}
                    >
                      {label}
                    </span>
                    {idx < path.length - 1 && (
                      <ArrowRight className="h-3.5 w-3.5 text-[#F59E0B]" />
                    )}
                  </span>
                ))}
              </div>

              {device === 'laptop' && (
                <p className="text-center text-[11.5px] text-[#94A3B8]">
                  Also check your keyboard mute key.
                </p>
              )}
            </div>
          )}

          {/* Action buttons — strictly max 2 */}
          <div className="grid grid-cols-2 gap-2.5">
            {isUnsupported ? (
              <button
                type="button"
                onClick={onClose}
                style={{ backgroundColor: 'var(--accent)' }}
                className="col-span-2 min-h-[46px] rounded-full text-[14px] font-semibold text-white hover:opacity-90"
              >
                Got it
              </button>
            ) : step === 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[46px] rounded-full bg-white/[0.07] text-[13.5px] font-medium text-[#CBD5E1] hover:bg-white/[0.13] hover:text-white"
                >
                  Still off?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRetryMic();
                  }}
                  style={{ backgroundColor: 'var(--accent)' }}
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold text-white hover:opacity-90"
                >
                  <Mic className="h-4 w-4" />
                  <span>Try mic</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => (isStandalone ? onClose() : setStep(1))}
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-white/[0.07] text-[13.5px] font-medium text-[#CBD5E1] hover:bg-white/[0.13] hover:text-white"
                >
                  {!isStandalone && <ArrowLeft className="h-4 w-4" />}
                  <span>{isStandalone ? 'Close' : 'Back'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRetryMic();
                  }}
                  style={{ backgroundColor: 'var(--accent)' }}
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold text-white hover:opacity-90"
                >
                  <Mic className="h-4 w-4" />
                  <span>Try mic</span>
                </button>
              </>
            )}
          </div>

          {/* Quiet switch link — never competes for attention */}
          {!isUnsupported && step === 2 && (
            <button
              type="button"
              onClick={() => setDevice((d) => (d === 'phone' ? 'laptop' : 'phone'))}
              className="mx-auto block text-[11.5px] text-[#64748B] underline decoration-white/15 underline-offset-2 hover:text-[#CBD5E1]"
            >
              {device === 'phone' ? 'Using a computer?' : 'Using a phone?'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
