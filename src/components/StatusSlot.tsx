import { AlertTriangle, Check, Info, Mic, RotateCcw, Square, X } from 'lucide-react';
import { ItemSuggestion } from '../data/catalog';

export type StatusSlotState =
  | {
      kind: 'suggestions';
      items: ItemSuggestion[];
    }
  | {
      kind: 'listening';
      text: string;
    }
  | {
      kind: 'preview';
      id: number;
      text: string;
      progressDurationMs?: number;
    }
  | {
      kind: 'warning';
      id: number;
      text: string;
      secondaryLabel: string;
      primaryLabel: string;
    }
  | {
      kind: 'saved';
      id: number;
      text: string;
      canUndo?: boolean;
    }
  | {
      kind: 'info';
      id: number;
      text: string;
    };

interface StatusSlotProps {
  state: StatusSlotState | null;
  onSelectSuggestion?: (item: ItemSuggestion) => void;
  onStopListening?: () => void;
  onCancelPreview?: () => void;
  onWarningSecondary?: () => void;
  onWarningPrimary?: () => void;
  onUndo?: () => void;
  onDismiss?: () => void;
}

// Single consistent slot sitting right above the active bottom control / keyboard (zero fluctuating positions)
export function StatusSlot({
  state,
  onSelectSuggestion,
  onStopListening,
  onCancelPreview,
  onWarningSecondary,
  onWarningPrimary,
  onUndo,
  onDismiss,
}: StatusSlotProps) {
  if (!state) {
    return null;
  }

  if (state.kind === 'suggestions') {
    if (state.items.length === 0) {
      return null;
    }
    return (
      <div
        className="animate-popup-up no-scrollbar flex items-center gap-2 overflow-x-auto px-0.5 py-0.5"
        role="listbox"
        aria-label="Matching items"
      >
        {state.items.map((suggestion) => (
          <button
            key={`${suggestion.category}-${suggestion.item}`}
            type="button"
            role="option"
            aria-selected={false}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onSelectSuggestion?.(suggestion)}
            className="flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl border border-white/[0.12] bg-[#1E2128]/95 px-3 text-[13.5px] font-medium text-[#F3F4F6] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md transition-colors duration-500 ease-in-out hover:border-[#60A5FA]/60 hover:bg-[#272D39]"
          >
            <span aria-hidden="true" className={suggestion.isEmoji ? 'text-[16px]' : 'text-[12px] font-semibold'}>
              {suggestion.icon}
            </span>
            <span className="whitespace-nowrap">{suggestion.item}</span>
          </button>
        ))}
      </div>
    );
  }

  if (state.kind === 'warning') {
    return (
      <div
        key={state.id}
        role="alert"
        className="animate-popup-up rounded-2xl border border-[#F59E0B]/45 bg-[#2A2215]/95 px-3.5 py-3 text-[13.5px] text-[#FDE68A] shadow-[0_12px_32px_rgba(0,0,0,0.72)] backdrop-blur-md"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
          <p className="flex-1 leading-snug text-[#FEF3C7]">{state.text}</p>
        </div>
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={onWarningSecondary}
            className="h-10 flex-1 rounded-xl bg-white/[0.1] text-[13px] font-medium text-white transition-colors duration-500 ease-in-out hover:bg-white/[0.16]"
          >
            {state.secondaryLabel}
          </button>
          <button
            type="button"
            onClick={onWarningPrimary}
            className="h-10 flex-1 rounded-xl bg-[#D97706] text-[13px] font-semibold text-white transition-colors duration-500 ease-in-out hover:bg-[#B45309]"
          >
            {state.primaryLabel}
          </button>
        </div>
      </div>
    );
  }

  if (state.kind === 'preview') {
    return (
      <div
        key={state.id}
        role="status"
        aria-live="polite"
        className="animate-popup-up relative overflow-hidden rounded-2xl border border-[#60A5FA]/35 bg-[#1B2230]/95 px-3.5 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.72)] backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2.5 text-[14px] font-medium text-[#F1F3F4]">
          <span className="min-w-0 flex-1 truncate">{state.text}</span>
          {onCancelPreview && (
            <button
              type="button"
              onClick={onCancelPreview}
              className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-white/[0.09] px-3 text-[13px] font-semibold text-[#FCA5A5] transition-colors duration-500 ease-in-out hover:bg-white/[0.16] hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </button>
          )}
        </div>
        <span
          key={state.id}
          aria-hidden="true"
          className="animate-countdown-bar absolute inset-x-0 bottom-0 h-[3px] bg-[#60A5FA]"
        />
      </div>
    );
  }

  if (state.kind === 'listening') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="animate-popup-up flex items-center justify-between gap-2.5 rounded-2xl border border-[#60A5FA]/45 bg-[#1A2130]/95 px-3.5 py-3 text-[14px] font-medium text-[#F1F3F4] shadow-[0_12px_32px_rgba(0,0,0,0.72)] backdrop-blur-md"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2563EB]/25 text-[#93C5FD]">
            <Mic className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="truncate">{state.text}</span>
        </span>
        {onStopListening && (
          <button
            type="button"
            onClick={onStopListening}
            className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-[#DC2626] px-3 text-[13px] font-semibold text-white transition-colors duration-500 ease-in-out hover:bg-[#B91C1C]"
          >
            <Square className="h-3 w-3 fill-white" aria-hidden="true" />
            Stop
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      key={state.id}
      role="status"
      aria-live="polite"
      className="animate-popup-up flex items-center gap-2.5 rounded-2xl border border-white/[0.12] bg-[#1E2128]/95 px-3.5 py-3 text-[14px] font-medium leading-snug text-[#F3F4F6] shadow-[0_12px_32px_rgba(0,0,0,0.72)] backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onDismiss}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
            state.kind === 'saved' ? 'bg-[#2563EB] text-white' : 'bg-[#2A2D34] text-[#D1D5DB]'
          }`}
          aria-hidden="true"
        >
          {state.kind === 'saved' ? (
            <Check className="h-4 w-4 stroke-[2.5]" />
          ) : (
            <Info className="h-4 w-4" />
          )}
        </span>
        <span className="flex-1 truncate">{state.text}</span>
      </button>

      {state.kind === 'saved' && state.canUndo && onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-[#2B3342] px-3 text-[13px] font-semibold text-[#93C5FD] transition-colors duration-500 ease-in-out hover:bg-[#364156] hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Undo
        </button>
      )}
    </div>
  );
}
