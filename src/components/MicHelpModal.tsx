import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Keyboard,
  Laptop,
  Mic,
  MicOff,
  SlidersHorizontal,
  Smartphone,
  Volume2,
} from 'lucide-react';
import { SheetShell } from './SheetShell';

interface MicHelpModalProps {
  reason: 'permission' | 'no-mic' | 'unsupported' | 'muted' | 'error';
  soundEnabled: boolean;
  voiceRepliesEnabled: boolean;
  onEnableSound: () => void;
  onRetryMic: () => void;
  onClose: () => void;
}

const APP_SHARE_URL = 'https://kharchatracker.pages.dev/';

function detectEmbeddedPreview(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function MicHelpModal({
  reason,
  soundEnabled,
  voiceRepliesEnabled,
  onEnableSound,
  onRetryMic,
  onClose,
}: MicHelpModalProps) {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isEmbeddedPreview = detectEmbeddedPreview();
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isLikelyMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as { standalone?: boolean }).standalone));

  const [device, setDevice] = useState<'phone' | 'laptop'>(isLikelyMobile ? 'phone' : 'laptop');
  const [step, setStep] = useState<1 | 2>(reason === 'no-mic' || isStandalone ? 2 : 1);
  const [copiedLink, setCopiedLink] = useState(false);

  const isUnsupported = reason === 'unsupported';
  const showArrowPointer = !isEmbeddedPreview && !isUnsupported && !isStandalone && step === 1;

  const onCloseRef = useRef(onClose);
  const onRetryMicRef = useRef(onRetryMic);
  onCloseRef.current = onClose;
  onRetryMicRef.current = onRetryMic;

  useEffect(() => {
    if (
      isEmbeddedPreview ||
      reason !== 'permission' ||
      typeof navigator === 'undefined' ||
      !navigator.permissions?.query
    ) {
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
  }, [isEmbeddedPreview, reason]);

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(APP_SHARE_URL);
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2200);
        return;
      }
    } catch {
      // Ignore clipboard failures in restricted previews
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  const phonePath = isIOS
    ? ['Settings', 'Safari', 'Microphone', 'Allow']
    : ['Settings', 'Apps', 'Chrome', 'Mic', 'Allow'];
  const laptopPath = ['Settings', 'Privacy', 'Microphone', 'On'];
  const path = device === 'phone' ? phonePath : laptopPath;

  return (
    <>
      {showArrowPointer && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-6 top-[max(12px,env(safe-area-inset-top))] z-[80] flex flex-col items-start gap-1.5 sm:left-12"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F59E0B] text-[#0F172A] shadow-[0_0_24px_rgba(245,158,11,0.75)] animate-bounce">
            <ArrowUp className="h-5 w-5 stroke-[2.6]" />
          </div>
          <span className="rounded-full bg-[var(--surface-sheet)]/95 px-3 py-1 text-meta font-semibold text-[#FDE68A] ring-1 ring-[#F59E0B]/50 shadow-lg">
            Tap here
          </span>
        </div>
      )}

      <SheetShell
        ariaLabel="Microphone help"
        title={
          isEmbeddedPreview
            ? 'Voice unavailable in preview'
            : isUnsupported
              ? 'Use Chrome or Safari'
              : 'Mic is off'
        }
        subtitle={
          !isEmbeddedPreview && !isUnsupported && !isStandalone ? `Step ${step} of 2` : undefined
        }
        icon={<MicOff className="h-[18px] w-[18px]" />}
        maxWidthClass="max-w-[390px]"
        zIndexClass="z-[75]"
        onClose={onClose}
      >
        <div className="space-y-4">
          {!isEmbeddedPreview && (!soundEnabled || !voiceRepliesEnabled) && (
            <div className="flex items-center justify-between gap-2 rounded-[var(--radius-card)] border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3.5 py-2.5">
              <span className="flex items-center gap-2 text-meta font-medium text-[#FDE68A]">
                <Volume2 className="h-4 w-4 shrink-0" />
                Sound is muted
              </span>
              <button
                type="button"
                onClick={onEnableSound}
                className="rounded-full bg-[#F59E0B] px-3 py-1 text-meta font-semibold text-[#0F172A] hover:opacity-90"
              >
                Turn on
              </button>
            </div>
          )}

          {isEmbeddedPreview ? (
            <div className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
              <p className="text-center text-ui text-ink-secondary">
                This preview blocks microphone access. Open Kharcha in your browser to speak, or type manually.
              </p>
              <div className="flex items-center justify-center gap-1.5 text-meta text-ink-muted">
                <Keyboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Tip: you can also use your keyboard&apos;s mic key.</span>
              </div>
            </div>
          ) : isUnsupported ? (
            <div className="space-y-2.5 rounded-[var(--radius-card)] bg-white/[0.04] px-4 py-3.5 text-center">
              <p className="text-ui text-ink-secondary">
                Voice works best in <strong className="text-ink-primary">Chrome</strong> or{' '}
                <strong className="text-ink-primary">Safari</strong>.
              </p>
              {isLikelyMobile && (
                <p className="text-meta text-ink-muted">
                  Tip: tap the mic key on your phone&apos;s keyboard inside the note box.
                </p>
              )}
            </div>
          ) : step === 1 ? (
            <div className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
              <div className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[#161B26] px-2.5 py-2">
                <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F59E0B] text-[#0F172A] shadow-[0_0_16px_rgba(245,158,11,0.65)]">
                  <SlidersHorizontal className="h-4 w-4 stroke-[2.4]" />
                </span>
                <span className="truncate text-ui font-medium text-ink-muted">
                  kharchatracker.pages.dev
                </span>
              </div>

              <div className="flex items-center justify-center gap-2 pt-0.5 text-ui font-semibold text-ink-primary">
                <span>Tap icon</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Mic</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span className="text-[#34D399]">Allow</span>
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
              <div className="flex items-center justify-center gap-1.5 text-meta font-medium text-ink-muted">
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
                      className={`rounded-full px-2.5 py-1 text-meta font-semibold ${
                        idx === path.length - 1
                          ? 'bg-[#34D399]/15 text-[#34D399] ring-1 ring-[#34D399]/35'
                          : 'bg-white/[0.08] text-ink-primary'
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

              <p className="text-center text-meta text-ink-muted">
                {device === 'laptop'
                  ? 'Also check your keyboard mute key.'
                  : 'Or tap the mic key on your phone keyboard to speak offline.'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {isEmbeddedPreview ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] rounded-[14px] bg-white/[0.07] text-ui font-medium text-ink-secondary hover:bg-white/[0.13] hover:text-ink-primary active:scale-95"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  style={{ backgroundColor: 'var(--accent)' }}
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-[14px] text-ui font-semibold text-white hover:opacity-90 active:scale-95"
                >
                  {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedLink ? 'Copied' : 'Copy link'}</span>
                </button>
              </>
            ) : isUnsupported ? (
              <button
                type="button"
                onClick={onClose}
                style={{ backgroundColor: 'var(--accent)' }}
                className="col-span-2 min-h-[46px] rounded-[14px] text-ui font-semibold text-white hover:opacity-90 active:scale-95"
              >
                Got it
              </button>
            ) : step === 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[46px] rounded-[14px] bg-white/[0.07] text-ui font-medium text-ink-secondary hover:bg-white/[0.13] hover:text-ink-primary active:scale-95"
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
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-[14px] text-ui font-semibold text-white hover:opacity-90 active:scale-95"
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
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-[14px] bg-white/[0.07] text-ui font-medium text-ink-secondary hover:bg-white/[0.13] hover:text-ink-primary active:scale-95"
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
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-[14px] text-ui font-semibold text-white hover:opacity-90 active:scale-95"
                >
                  <Mic className="h-4 w-4" />
                  <span>Try mic</span>
                </button>
              </>
            )}
          </div>

          {!isEmbeddedPreview && !isUnsupported && step === 2 && (
            <button
              type="button"
              onClick={() => setDevice((d) => (d === 'phone' ? 'laptop' : 'phone'))}
              className="mx-auto block text-meta text-ink-muted underline decoration-white/15 underline-offset-2 hover:text-ink-secondary"
            >
              {device === 'phone' ? 'Using a computer?' : 'Using a phone?'}
            </button>
          )}
        </div>
      </SheetShell>
    </>
  );
}
