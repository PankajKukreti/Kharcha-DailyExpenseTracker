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
            <h2 className="text-title font-semibold tracking-[-0.01em] text-ink-primary">
              {phase === 'loading' ? 'Loading your preferences…' : 'Everything is set!'}
            </h2>
            <p className="mt-1.5 text-ui text-ink-muted">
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
    <div className="fixed inset-0 z-[90] flex flex-col bg-[#080A0E] text-ink-primary">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(249,115,22,0.14)_0%,rgba(15,23,42,0.28)_30%,#080A0E_70%)]"
      />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-[480px] flex-col px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(14px,env(safe-area-inset-top))] sm:max-w-[700px] sm:px-6 md:max-w-[900px]">
        <div className="flex items-center justify-between">
          <span className="text-body font-semibold text-ink-primary">
            Personalize Kharcha
          </span>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Go back without hiding personalize"
            className="min-h-[36px] rounded-full px-3 text-ui font-medium text-ink-muted hover:text-ink-primary"
          >
            Back
          </button>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <h1 className="text-[clamp(1.25rem,4.5vw,1.6rem)] font-bold leading-tight tracking-[-0.02em] text-ink-primary">
            What do you spend on most?
          </h1>
          {selected.length > 0 && (
            <span className="shrink-0 text-meta font-semibold text-[var(--accent-text)] tabular-nums">
              {selected.length} selected
            </span>
          )}
        </div>
        <p className="mt-0.5 text-meta text-ink-muted sm:text-ui">
          Pick a few to tailor quick items — change anytime in Settings.
        </p>

        <div className="mt-2.5 min-h-0 flex-1 overflow-y-auto no-scrollbar pb-2">
          <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 sm:grid-cols-3 sm:gap-2.5 md:grid-cols-5">
            {INTEREST_PRESETS.map((preset) => {
              const active = selected.includes(preset.id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle(preset.id)}
                  className={`relative flex flex-col items-start rounded-[var(--radius-card)] border p-2 text-left transition-colors duration-150 sm:p-3 ${
                    active
                      ? 'border-[var(--accent-bright)] bg-[var(--accent-soft)] shadow-[0_6px_18px_var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-white/[0.2]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-[20px] leading-none sm:text-[24px]" aria-hidden="true">
                      {preset.emoji}
                    </span>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors duration-150 ${
                        active
                          ? 'border-transparent text-white'
                          : 'border-white/[0.14] bg-transparent text-transparent'
                      }`}
                      style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                      aria-hidden="true"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  </div>
                  <p className="mt-1.5 text-ui font-semibold leading-snug text-ink-primary sm:mt-2">
                    {preset.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-meta text-ink-muted">
                    {preset.suggestedItems.slice(0, 3).join(' · ')}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={selected.length === 0}
          onClick={() => setPhase('loading')}
          style={selected.length > 0 ? { backgroundColor: 'var(--accent)' } : undefined}
          className="mt-2 min-h-[46px] w-full shrink-0 rounded-[14px] text-body font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-white/[0.1] disabled:text-ink-muted sm:mx-auto sm:max-w-[360px]"
        >
          {selected.length === 0 ? 'Select at least 1' : `Set up my tracker (${selected.length})`}
        </button>
      </div>
    </div>
  );
}
