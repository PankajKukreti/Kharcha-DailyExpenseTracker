import { useRef } from 'react';
import { Check, Keyboard, Mic, Repeat, Square } from 'lucide-react';
import { LiveTokenPill } from '../lib/parser';

export type VoiceOrbState = 'idle' | 'starting' | 'listening' | 'processing' | 'success';

interface VoiceDockProps {
  orbState: VoiceOrbState;
  detectedType: 'expense' | 'income';
  interimText: string;
  livePills: LiveTokenPill[];
  batchMode: boolean;
  statusHint: string | null;
  onTapStartStop: () => void;
  onHoldStart: () => void;
  onHoldEnd: () => void;
  onStopBatch: () => void;
  onOpenManual: () => void;
  onToggleBatch: () => void;
}

const WAVE_DELAYS = ['0ms', '140ms', '280ms', '120ms', '240ms'];

export function VoiceDock({
  orbState,
  detectedType,
  interimText,
  livePills,
  batchMode,
  statusHint,
  onTapStartStop,
  onHoldStart,
  onHoldEnd,
  onStopBatch,
  onOpenManual,
  onToggleBatch,
}: VoiceDockProps) {
  const holdTimerRef = useRef<number | null>(null);
  const isHoldActiveRef = useRef(false);
  const pointerDownActiveRef = useRef(false);

  const isStarting = orbState === 'starting';
  const isListening = orbState === 'listening';
  const isLive = isStarting || isListening;
  const isProcessing = orbState === 'processing';
  const isSuccess = orbState === 'success';
  const isIncomeTone = detectedType === 'income';

  // Option 1: Warm Amber -> Deep Orange at rest & expense listening; Emerald Green for income
  const orbGradient = isSuccess
    ? 'linear-gradient(145deg, #059669 0%, #10B981 55%, #047857 100%)'
    : isLive
      ? isIncomeTone
        ? 'linear-gradient(145deg, #059669 0%, #10B981 52%, #34D399 100%)'
        : 'linear-gradient(145deg, #F59E0B 0%, #EA580C 58%, #C2410C 100%)'
      : isProcessing
        ? 'linear-gradient(145deg, #D97706 0%, #EA580C 50%, #F59E0B 100%)'
        : 'linear-gradient(145deg, #F59E0B 0%, #D97706 38%, #C2410C 100%)';

  const auraColor = isSuccess
    ? 'rgba(16, 185, 129, 0.36)'
    : isLive
      ? isIncomeTone
        ? 'rgba(16, 185, 129, 0.44)'
        : 'rgba(249, 115, 22, 0.46)'
      : isProcessing
        ? 'rgba(245, 158, 11, 0.36)'
        : 'rgba(234, 88, 12, 0.22)';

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

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center px-4 pb-[max(18px,env(safe-area-inset-bottom))] pt-8">
      {/* Subtle scrim so feed text softly dissolves under dock */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#080A0E_48%,rgba(8,10,14,0.88)_74%,rgba(8,10,14,0)_100%)]"
      />

      {/* Live floating pills, animated wave bars & unmistakable Batch Done button */}
      <div className="pointer-events-none relative z-10 mb-3 flex min-h-[36px] w-full max-w-[440px] flex-col items-center gap-2">
        {livePills.length > 0 && (isLive || isProcessing) && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {livePills.map((pill) => (
              <span
                key={pill.id}
                className={`animate-pill-pop inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold shadow-lg backdrop-blur-md ${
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

        {isLive && (
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-full bg-[#11151E]/95 px-3.5 py-1.5 ring-1 ring-[#F59E0B]/35 backdrop-blur-md">
            <div className="flex h-4 items-center gap-[3px]" aria-hidden="true">
              {WAVE_DELAYS.map((delay, i) => (
                <span
                  key={i}
                  style={{ animationDelay: delay }}
                  className={`animate-voice-wave w-[3px] rounded-full ${
                    isIncomeTone ? 'bg-[#34D399]' : 'bg-[#FBBF24]'
                  } ${i === 2 ? 'h-4' : i === 1 || i === 3 ? 'h-3' : 'h-2'}`}
                />
              ))}
            </div>
            <span className="max-w-[210px] truncate text-[12.5px] font-medium text-[#F1F5F9]">
              {interimText
                ? `“${interimText}”`
                : isStarting
                  ? 'Opening mic…'
                  : batchMode
                    ? 'Batch listening…'
                    : 'Listening… speak now'}
            </span>
            {batchMode && (
              <button
                type="button"
                onClick={onStopBatch}
                className="rounded-full bg-[#EA580C] px-2.5 py-0.5 text-[11.5px] font-semibold text-white hover:bg-[#C2410C]"
              >
                Done
              </button>
            )}
          </div>
        )}

        {!isLive && batchMode && (
          <button
            type="button"
            onClick={onStopBatch}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#1E1B18]/95 px-3.5 py-1.5 text-[12.5px] font-medium text-[#FDBA74] ring-1 ring-[#F59E0B]/40"
          >
            <span>Batch mode active</span>
            <span className="rounded-full bg-[#EA580C] px-2 py-0.5 text-[11px] font-semibold text-white">
              Done
            </span>
          </button>
        )}

        {!isLive && !batchMode && statusHint && (
          <p className="animate-fade-in rounded-full bg-[#11141B]/90 px-3.5 py-1 text-[12.5px] font-medium text-[#CBD5E1] ring-1 ring-white/[0.08] backdrop-blur-md">
            {statusHint}
          </p>
        )}
      </div>

      {/* Main Dock Row: Batch toggle (left) | Fluid Amber/Orange Voice Orb (center) | Manual Keyboard (right) */}
      <div className="pointer-events-auto relative z-10 flex w-full max-w-[340px] items-center justify-between">
        {/* Continuous Batch Mode button (starts listening immediately when toggled ON) */}
        <button
          type="button"
          onClick={onToggleBatch}
          aria-label={batchMode ? 'Stop continuous batch mode' : 'Start continuous batch mode'}
          aria-pressed={batchMode}
          className={`flex h-12 w-12 items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${
            batchMode
              ? 'border-[#FBBF24]/70 bg-[#EA580C]/25 text-[#FDE68A] ring-2 ring-[#F59E0B]/25'
              : 'border-white/[0.1] bg-[#141821]/90 text-[#94A3B8] hover:border-white/20 hover:text-white'
          }`}
          title="Batch mode (starts listening)"
        >
          <Repeat className="h-[19px] w-[19px]" />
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
                  style={{ borderColor: isIncomeTone ? '#34D399' : '#F59E0B' }}
                />
                <span
                  aria-hidden="true"
                  className="animate-orb-ring-delayed pointer-events-none absolute inset-0 rounded-full border"
                  style={{ borderColor: isIncomeTone ? '#6EE7B7' : '#FB923C' }}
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
                  : 'Tap or hold to speak an expense or income'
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

          <span className="mt-1 whitespace-nowrap text-[11.5px] font-medium text-[#94A3B8]">
            {isStarting
              ? 'Opening mic…'
              : isListening
                ? batchMode
                  ? 'Speak · tap Done to stop'
                  : 'Listening… tap to stop'
                : isProcessing
                  ? 'Understanding…'
                  : isSuccess
                    ? 'Saved'
                    : 'Tap or hold to speak'}
          </span>
        </div>

        {/* Manual entry drawer trigger */}
        <button
          type="button"
          onClick={onOpenManual}
          aria-label="Open manual entry form"
          className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.1] bg-[#141821]/90 text-[#CBD5E1] transition-colors duration-200 hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
          title="Type manually"
        >
          <Keyboard className="h-[19px] w-[19px]" />
        </button>
      </div>
    </div>
  );
}
