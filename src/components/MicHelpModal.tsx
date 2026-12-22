import { useRef, useState } from 'react';
import { Laptop, Mic, Smartphone, Volume2, X } from 'lucide-react';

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
  const [tab, setTab] = useState<'phone' | 'laptop'>(isLikelyMobile ? 'phone' : 'laptop');
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const title =
    reason === 'permission'
      ? 'Allow Microphone Access'
      : reason === 'no-mic'
        ? 'Microphone Not Detected'
        : reason === 'unsupported'
          ? 'Voice Needs Chrome or Safari'
          : 'Fix Mic & Voice Sound';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[75] flex items-end justify-center bg-black/70 backdrop-blur-xs animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[88dvh] w-full max-w-[420px] flex-col overflow-hidden rounded-t-[28px] border border-white/[0.1] bg-[#11151E] shadow-2xl sm:rounded-[28px]"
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
        <div className="shrink-0 border-b border-white/[0.08] px-5 pb-3 pt-2.5">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/[0.18]" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <Mic className="h-4.5 w-4.5" />
              </span>
              <h2 className="text-[16.5px] font-semibold text-white">{title}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close mic help"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.12] hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-5 pb-5 pt-4">
          {/* Quick sound/voice-reply check */}
          {(!soundEnabled || !voiceRepliesEnabled) && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-[12.5px] text-[#FDE68A]">
                <Volume2 className="h-4 w-4 shrink-0" />
                <span>App sound or voice replies are turned off.</span>
              </div>
              <button
                type="button"
                onClick={onEnableSound}
                className="shrink-0 rounded-full bg-[#F59E0B] px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:opacity-90"
              >
                Turn on
              </button>
            </div>
          )}

          {/* Device tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-white/[0.05] p-1">
            <button
              type="button"
              onClick={() => setTab('phone')}
              className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold transition-all duration-300 ease-in-out ${
                tab === 'phone' ? 'bg-white/[0.14] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              <span>Phone</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('laptop')}
              className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold transition-all duration-300 ease-in-out ${
                tab === 'laptop' ? 'bg-white/[0.14] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Laptop className="h-4 w-4" />
              <span>Laptop</span>
            </button>
          </div>

          {tab === 'phone' ? (
            <ol className="space-y-2.5 text-[13.5px] leading-relaxed text-[#CBD5E1]">
              <li className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
                <strong className="text-white">1. Browser lock icon:</strong> Tap the tune/lock icon left of the address bar → turn <strong className="text-white">Microphone</strong> to <strong className="text-white">Allow</strong>.
              </li>
              <li className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
                <strong className="text-white">2. Phone Settings:</strong> Open Settings → Apps → Chrome/Safari → Permissions → <strong className="text-white">Microphone → Allow</strong>.
              </li>
              <li className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
                <strong className="text-white">3. Check volume:</strong> Turn up media volume so you hear voice replies clearly.
              </li>
            </ol>
          ) : (
            <ol className="space-y-2.5 text-[13.5px] leading-relaxed text-[#CBD5E1]">
              <li className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
                <strong className="text-white">1. Browser site settings:</strong> Click the lock/settings icon in the address bar → set <strong className="text-white">Microphone</strong> to <strong className="text-white">Allow</strong>, then refresh.
              </li>
              <li className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
                <strong className="text-white">2. System privacy:</strong> Windows Settings → Privacy → Microphone, or Mac System Settings → Privacy &amp; Security → Microphone → enable your browser.
              </li>
              <li className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
                <strong className="text-white">3. Mic mute key:</strong> Make sure your headset or laptop mute switch isn&apos;t turned on.
              </li>
            </ol>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-full bg-white/[0.06] text-[13.5px] font-medium text-[#CBD5E1] hover:bg-white/[0.12] hover:text-white"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRetryMic();
              }}
              style={{ backgroundColor: 'var(--accent)' }}
              className="min-h-[44px] rounded-full text-[13.5px] font-semibold text-white hover:opacity-90"
            >
              Try mic again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
