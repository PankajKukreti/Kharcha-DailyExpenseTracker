import { useEffect, useRef } from 'react';
import { Check, Keyboard, Mic, Sparkles, Square } from 'lucide-react';
import { AppLanguage, t } from '../lib/i18n';
import { LiveTokenPill } from '../lib/parser';

export type VoiceOrbState = 'idle' | 'starting' | 'listening' | 'processing' | 'success';

interface VoiceDockProps {
  orbState: VoiceOrbState;
  language?: AppLanguage;
  detectedType: 'expense' | 'income';
  interimText: string;
  livePills: LiveTokenPill[];
  statusHint: string | null;
  onTapStartStop: () => void;
  onHoldStart: () => void;
  onHoldEnd: () => void;
  onOpenPersonalize: () => void;
  onOpenManual: () => void;
  hideIdleLabel?: boolean;
  onHeightChange?: (heightPx: number) => void;
}

const WAVE_DELAYS = ['0ms', '140ms', '280ms', '120ms', '240ms'];

export function VoiceDock({
  orbState,
  language = 'en',
  detectedType,
  interimText,
  livePills,
  statusHint,
  onTapStartStop,
  onHoldStart,
  onHoldEnd,
  onOpenPersonalize,
  onOpenManual,
  hideIdleLabel = false,
  onHeightChange,
}: VoiceDockProps) {
  const dockRef = useRef<HTMLDivElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const isHoldActiveRef = useRef(false);
  const pointerDownActiveRef = useRef(false);

  const isStarting = orbState === 'starting';
  const isListening = orbState === 'listening';
  const isLive = isStarting || isListening;
  const isProcessing = orbState === 'processing';
  const isSuccess = orbState === 'success';
  const isIncomeTone = detectedType === 'income';

  const orbGradient = isSuccess
    ? 'linear-gradient(145deg, #059669 0%, #10B981 55%, #047857 100%)'
    : isLive
      ? isIncomeTone
        ? 'linear-gradient(145deg, #059669 0%, #10B981 52%, #34D399 100%)'
        : 'linear-gradient(145deg, var(--orb-1) 0%, var(--orb-2) 58%, var(--orb-3) 100%)'
      : isProcessing
        ? 'linear-gradient(145deg, var(--orb-idle-2) 0%, var(--orb-2) 50%, var(--orb-1) 100%)'
        : 'linear-gradient(145deg, var(--orb-1) 0%, var(--orb-idle-2) 38%, var(--orb-3) 100%)';

  const auraColor = isSuccess
    ? 'rgba(16, 185, 129, 0.36)'
    : isLive
      ? isIncomeTone
        ? 'rgba(16, 185, 129, 0.44)'
        : 'var(--orb-glow-live)'
      : isProcessing
        ? 'var(--orb-glow-live)'
        : 'var(--orb-glow)';

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const handlePointerDown = () => {
    clearHoldTimer();
    pointerDownActiveRef.current = true;
    isHoldActiveRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      if (!pointerDownActiveRef.current) return;
      isHoldActiveRef.current = true;
      onHoldStart();
    }, 320);
  };

  const handlePointerUp = () => {
    if (!pointerDownActiveRef.current) return;
    pointerDownActiveRef.current = false;
    clearHoldTimer();
    if (isHoldActiveRef.current) {
      isHoldActiveRef.current = false;
      onHoldEnd();
    } else {
      onTapStartStop();
    }
  };

  const handlePointerCancel = () => {
    pointerDownActiveRef.current = false;
    clearHoldTimer();
    if (isHoldActiveRef.current) {
      isHoldActiveRef.current = false;
      onHoldEnd();
    }
  };

  const skipMeasureRef = useRef(false);
  skipMeasureRef.current = isLive || isProcessing || Boolean(statusHint);

  useEffect(() => {
    if (!onHeightChange) return;
    const node = dockRef.current;
    if (!node) return;
    const report = () => {
      if (skipMeasureRef.current) return;
      onHeightChange(Math.ceil(node.getBoundingClientRect().height));
    };
    report();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', report);
      return () => {
        window.removeEventListener('resize', report);
        onHeightChange(0);
      };
    }
    const ro = new ResizeObserver(report);
    ro.observe(node);
    return () => {
      ro.disconnect();
      onHeightChange(0);
    };
  }, [onHeightChange]);

  return (
    <div
      ref={dockRef}
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center px-4 pb-[max(12px,env(safe-area-inset-bottom))] ${
        isLive || isProcessing || statusHint ? 'pt-6' : 'pt-3'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#080A0E_48%,rgba(8,10,14,0.88)_74%,rgba(8,10,14,0)_100%)]"
      />

      {/* Live floating pills & animated wave bars (collapses cleanly when idle to save space) */}
      {(isLive || isProcessing || Boolean(statusHint)) && (
      <div className="pointer-events-none relative z-10 mb-2 flex w-full max-w-[min(480px,92vw)] flex-col items-center gap-1.5">
        {livePills.length > 0 && (isLive || isProcessing) && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {livePills.map((pill) => (
              <span
                key={pill.id}
                className={`animate-pill-pop inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-ui font-semibold shadow-lg backdrop-blur-md ${
                  pill.kind === 'amount'
                    ? 'bg-white text-[#0F172A] tabular-nums'
                    : pill.kind === 'type'
                      ? pill.label === 'Income'
                        ? 'bg-[#10B981]/25 text-[#6EE7B7] ring-1 ring-[#34D399]/40'
                        : 'bg-[#F97316]/25 text-[#FDBA74] ring-1 ring-[#FB923C]/40'
                      : 'bg-[#1E293B]/90 text-[#F1F5F9] ring-1 ring-white/[0.14]'
                }`}
              >
                {pill.emoji && <span aria-hidden="true">{pill.emoji}</span>}
                <span>{pill.label}</span>
              </span>
            ))}
          </div>
        )}

        {isLive ? (
          <div
            className="flex items-center gap-2.5 rounded-full bg-[#11151E]/95 px-3.5 py-1.5 backdrop-blur-md"
            style={{ boxShadow: '0 0 0 1px var(--accent-ring)' }}
          >
            <div className="flex h-4 items-center gap-[3px]" aria-hidden="true">
              {WAVE_DELAYS.map((delay, i) => (
                <span
                  key={i}
                  style={{
                    animationDelay: delay,
                    backgroundColor: isIncomeTone ? '#34D399' : 'var(--wave-bar)',
                  }}
                  className={`animate-voice-wave w-[3px] rounded-full ${
                    i === 2 ? 'h-4' : i === 1 || i === 3 ? 'h-3' : 'h-2'
                  }`}
                />
              ))}
            </div>
            <span className="max-w-[300px] truncate text-body font-semibold text-ink-primary">
              {interimText
                ? `“${interimText}”`
                : isStarting
                  ? t(language, 'openingMic')
                  : t(language, 'listeningStop')}
            </span>
          </div>
        ) : statusHint ? (
          <p className="animate-fade-in rounded-full bg-[var(--surface-card)]/90 px-3.5 py-1 text-meta font-medium text-ink-secondary ring-1 ring-white/[0.08] backdrop-blur-md">
            {statusHint}
          </p>
        ) : null}
      </div>
      )}

      {/* Balanced Dock: Personalize (left) | Voice Orb (center) | Keyboard (right) */}
      <div className="pointer-events-auto relative z-10 flex w-full max-w-[min(400px,92vw)] items-center justify-between">
        <button
          type="button"
          onClick={onOpenPersonalize}
          aria-label="Personalize categories and preferences"
          style={{ color: 'var(--accent-text)' }}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.1] bg-[#141821]/90 transition-colors duration-200 hover:border-white/25 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          title="Personalize"
        >
          <Sparkles className="h-[19px] w-[19px]" />
        </button>

        {/* Central Morphing Fluid Voice Orb */}
        <div className="relative flex flex-col items-center">
          <div className="relative flex h-[86px] w-[86px] items-center justify-center">
            <div
              aria-hidden="true"
              className={`absolute inset-[-8px] rounded-full blur-xl transition-[background-color,transform] duration-200 ${
                isLive ? 'scale-110' : 'animate-orb-breathe'
              }`}
              style={{ backgroundColor: auraColor }}
            />

            {isLive && (
              <>
                <span
                  aria-hidden="true"
                  className="animate-orb-ring pointer-events-none absolute inset-0 rounded-full border-2"
                  style={{ borderColor: isIncomeTone ? '#34D399' : 'var(--orb-ring-a)' }}
                />
                <span
                  aria-hidden="true"
                  className="animate-orb-ring-delayed pointer-events-none absolute inset-0 rounded-full border"
                  style={{ borderColor: isIncomeTone ? '#6EE7B7' : 'var(--orb-ring-b)' }}
                />
              </>
            )}

            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-[4px] overflow-hidden shadow-[0_12px_30px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(254,243,199,0.28)] ring-1 ring-[#FDE68A]/20 transition-[transform,background] duration-200 ${
                isLive ? 'animate-orb-morph-fast scale-105' : 'animate-orb-morph'
              }`}
              style={{ background: orbGradient }}
            >
              {isProcessing && (
                <div className="animate-shimmer-sweep absolute inset-0 w-1/2 bg-[linear-gradient(90deg,transparent,rgba(254,243,199,0.38),transparent)]" />
              )}
            </div>

            <button
              type="button"
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerCancel}
              onPointerCancel={handlePointerCancel}
              onContextMenu={(e) => e.preventDefault()}
              aria-label={
                isLive
                  ? 'Stop listening and save expense'
                  : 'Tap or hold to speak an expense'
              }
              aria-pressed={isLive}
              className="relative z-10 flex h-[76px] w-[76px] select-none items-center justify-center rounded-full text-white touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A]"
            >
              {isSuccess ? (
                <Check className="animate-check-pop h-8 w-8 stroke-[2.8]" />
              ) : isLive ? (
                <Square className="h-6 w-6 fill-white stroke-white" />
              ) : (
                <Mic className="h-7 w-7 stroke-[2.2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]" />
              )}
            </button>
          </div>

          {(isStarting || isListening || isProcessing || isSuccess || !hideIdleLabel) && (
            <span className="mt-1 whitespace-nowrap text-meta font-medium text-ink-muted">
              {isStarting
                ? t(language, 'openingMic')
                : isListening
                  ? t(language, 'listeningStop')
                  : isProcessing
                    ? t(language, 'understanding')
                    : isSuccess
                      ? t(language, 'saved')
                      : t(language, 'tapOrHold')}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenManual}
          aria-label="Add expense manually"
          className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.1] bg-[#141821]/90 text-[#CBD5E1] transition-colors duration-200 hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
          title="Type manually"
        >
          <Keyboard className="h-[19px] w-[19px]" />
        </button>
      </div>
    </div>
  );
}
