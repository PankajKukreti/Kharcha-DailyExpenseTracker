import { useState } from 'react';
import { Keyboard, Mic, Settings, X } from 'lucide-react';

interface QuickGuideOverlayProps {
  onDone: () => void;
}

const STEPS = [
  {
    icon: Mic,
    title: 'Tap the glowing orb to speak',
    body: 'Say "Tea 20" or even two items like "Burger 20 and Pastry 20" — we save them cleanly in seconds.',
  },
  {
    icon: Keyboard,
    title: 'Prefer typing? Name first',
    body: 'Tap the keyboard button, type the item name, and Kharcha auto-picks its category and last price.',
  },
  {
    icon: Settings,
    title: 'Customize anytime in Settings',
    body: 'Switch theme colors (Amber, Blue, Green), set an optional budget, install the app, or download your Excel sheet.',
  },
] as const;

export function QuickGuideOverlay({ onDone }: QuickGuideOverlayProps) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick guide"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/72 px-5 backdrop-blur-xs animate-fade-in"
      onClick={onDone}
    >
      <div
        className="w-full max-w-[360px] rounded-[28px] border border-white/[0.12] bg-[#121620] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold text-[var(--accent-text)]">
            Step {step + 1} of {STEPS.length}
          </span>
          <button
            type="button"
            onClick={onDone}
            aria-label="Skip guide"
            className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-medium text-[#94A3B8] hover:bg-white/[0.08] hover:text-white"
          >
            <span>Skip</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div
          className="mt-5 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg"
          style={{
            background: 'linear-gradient(145deg, var(--orb-1), var(--orb-2), var(--orb-3))',
          }}
        >
          <Icon className="h-6 w-6 stroke-[2.2]" />
        </div>

        <h2 className="mt-4 text-[19px] font-semibold leading-snug text-white">{current.title}</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-[#CBD5E1]">{current.body}</p>

        {/* Step dots */}
        <div className="mt-5 flex items-center justify-between">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {STEPS.map((_, idx) => (
              <span
                key={idx}
                className="h-1.5 rounded-full transition-all duration-200"
                style={{
                  width: idx === step ? '22px' : '6px',
                  backgroundColor: idx === step ? 'var(--accent-bright)' : 'rgba(255,255,255,0.18)',
                }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (isLast) onDone();
              else setStep((s) => s + 1);
            }}
            className="min-h-[42px] rounded-xl px-5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {isLast ? 'Got it' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
