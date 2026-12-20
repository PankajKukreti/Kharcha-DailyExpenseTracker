import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { INTEREST_PRESETS } from '../data/categories';

interface InterestOnboardingProps {
  initialSelected?: string[];
  onComplete: (selectedIds: string[], quickItems: Record<string, string[]>) => void;
  onSkip: () => void;
}

// Optional Pinterest-style first-time category picker with animated settling transition
export function InterestOnboarding({
  initialSelected = [],
  onComplete,
  onSkip,
}: InterestOnboardingProps) {
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [phase, setPhase] = useState<'pick' | 'loading' | 'settled'>('pick');

  const toggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  useEffect(() => {
    if (phase !== 'loading') return;
    const t1 = window.setTimeout(() => setPhase('settled'), 1800);
    return () => window.clearTimeout(t1);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'settled') return;
    const quickItems: Record<string, string[]> = {};
    for (const preset of INTEREST_PRESETS) {
      if (selected.includes(preset.id)) {
        quickItems[preset.category] = [
          ...(quickItems[preset.category] ?? []),
          ...preset.suggestedItems,
        ];
      }
    }
    const t2 = window.setTimeout(() => {
      onComplete(selected, quickItems);
    }, 950);
    return () => window.clearTimeout(t2);
  }, [phase, selected, onComplete]);

  if (phase === 'loading' || phase === 'settled') {
    const chosen = INTEREST_PRESETS.filter((p) => selected.includes(p.id));
    return (
      <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#080A0E] px-6 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(16,185,129,0.14)_0%,rgba(249,115,22,0.12)_28%,#080A0E_68%)]"
        />
        <div className="relative z-10 flex max-w-[360px] flex-col items-center gap-5">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {chosen.map((item, idx) => (
              <div
                key={item.id}
                style={{ animationDelay: `${idx * 110}ms` }}
                className={`flex h-16 w-16 flex-col items-center justify-center rounded-2xl border border-white/[0.14] bg-[#141821] text-[26px] shadow-xl ${
                  phase === 'loading' ? 'animate-pinterest-float' : 'animate-pinterest-settle'
                }`}
              >
                <span>{item.emoji}</span>
              </div>
            ))}
          </div>

          <div>
            <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-white">
              {phase === 'loading' ? 'Loading your preferences…' : 'Everything is set!'}
            </h2>
            <p className="mt-1.5 text-[14px] text-[#94A3B8]">
              {phase === 'loading'
                ? 'Preparing quick items like Netflix, Coffee & Rides'
                : 'Your tracker is ready for voice and quick taps.'}
            </p>
          </div>

          {phase === 'loading' && (
            <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/[0.1]">
              <div className="animate-splash-bar h-full w-full rounded-full bg-[#34D399]" />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-[#080A0E] text-[#F1F5F9]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(249,115,22,0.14)_0%,rgba(15,23,42,0.28)_30%,#080A0E_70%)]"
      />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-[460px] flex-col px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(24px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <span className="text-[16px] font-semibold text-white">Personalize Kharcha</span>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Go back without hiding personalize"
            className="min-h-[40px] rounded-full px-3 text-[13.5px] font-medium text-[#94A3B8] hover:text-white"
          >
            Back
          </button>
        </div>

        <h1 className="mt-4 text-[26px] font-bold leading-tight tracking-[-0.02em] text-white">
          What do you spend on most?
        </h1>
        <p className="mt-1.5 text-[14px] text-[#94A3B8]">
          Pick a few to tailor quick items — you can edit or reset anytime in Settings.
        </p>

        <div className="mt-5 grid flex-1 grid-cols-2 content-start gap-2.5 overflow-y-auto no-scrollbar pb-4">
          {INTEREST_PRESETS.map((preset) => {
            const active = selected.includes(preset.id);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => toggle(preset.id)}
                className={`relative flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                  active
                    ? 'border-[#F97316] bg-[#F97316]/15 shadow-[0_8px_24px_rgba(249,115,22,0.18)]'
                    : 'border-white/[0.08] bg-[#12161F] hover:border-white/[0.2]'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-[24px] leading-none" aria-hidden="true">
                    {preset.emoji}
                  </span>
                  {active && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#F97316] text-white">
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-[14.5px] font-semibold text-white">{preset.title}</p>
                <p className="mt-0.5 line-clamp-1 text-[11.5px] text-[#94A3B8]">
                  {preset.suggestedItems.slice(0, 3).join(' · ')}
                </p>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={selected.length === 0}
          onClick={() => setPhase('loading')}
          className="mt-2 min-h-[52px] w-full rounded-2xl bg-[#EA580C] text-[15px] font-semibold text-white transition-colors hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:bg-white/[0.1] disabled:text-[#64748B]"
        >
          {selected.length === 0 ? 'Select at least 1' : `Set up my tracker (${selected.length})`}
        </button>
      </div>
    </div>
  );
}
