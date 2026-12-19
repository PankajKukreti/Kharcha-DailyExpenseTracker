import { Check, Info, Mic } from 'lucide-react';

export type PopupTone = 'saved' | 'info' | 'listening';

export interface PopupMessage {
  id: number;
  text: string;
  tone: PopupTone;
}

interface TopPopupProps {
  message: PopupMessage | null;
  onDismiss: () => void;
}

export function TopPopup({ message, onDismiss }: TopPopupProps) {
  if (!message) {
    return null;
  }

  return (
    <div
      key={message.id}
      className="fixed left-1/2 top-0 z-[60] w-full max-w-[440px] -translate-x-1/2 px-3 pt-[max(12px,env(safe-area-inset-top))] pointer-events-none sm:absolute sm:inset-x-0 sm:left-0 sm:translate-x-0"
      role="status"
      aria-live="polite"
    >
      <button
        type="button"
        onClick={onDismiss}
        className="animate-popup-down pointer-events-auto flex w-full items-center gap-3 rounded-2xl border border-white/[0.12] bg-[#1E2128] px-4 py-3.5 text-left text-[14.5px] font-medium leading-snug text-[#F3F4F6] shadow-[0_12px_32px_rgba(0,0,0,0.65)] transition-colors duration-500 ease-in-out hover:bg-[#252A33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
            message.tone === 'saved'
              ? 'bg-[#2563EB] text-white'
              : message.tone === 'listening'
                ? 'bg-[#2D3340] text-[#93C5FD]'
                : 'bg-[#2A2D34] text-[#D1D5DB]'
          }`}
          aria-hidden="true"
        >
          {message.tone === 'saved' ? (
            <Check className="h-4 w-4 stroke-[2.5]" />
          ) : message.tone === 'listening' ? (
            <Mic className="h-4 w-4" />
          ) : (
            <Info className="h-4 w-4" />
          )}
        </span>
        <span className="flex-1">{message.text}</span>
      </button>
    </div>
  );
}
