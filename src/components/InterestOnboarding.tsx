import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { INTEREST_PRESETS } from '../data/categories';
import { Transaction } from '../lib/store';

interface InterestOnboardingProps {
  initialSelected?: string[];
  transactions?: Transaction[];
  onComplete: (selectedIds: string[], quickItems: Record<string, string[]>) => void;
  onSkip: () => void;
}

// Optional Pinterest-style first-time category picker sorted habit-first (A -> Z fallback)
export function InterestOnboarding({
  initialSelected = [],
  transactions = [],
  onComplete,
  onSkip,
}: InterestOnboardingProps) {
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [phase, setPhase] = useState<'pick' | 'loading' | 'settled'>('pick');
  // Snapshot habit order once on mount so tapping cards never shifts positions
  const [orderedPresets] = useState(() => {
    const counts = new Map<string, number>();
    for (const tx of transactions) {
      counts.set(tx.category, (counts.get(tx.category) ?? 0) + 1);
    }
    return [...INTEREST_PRESETS].sort((a, b) => {
      const ca = counts.get(a.category) ?? 0;
      const cb = counts.get(b.category) ?? 0;
      if (cb !== ca) return cb - ca;
      return a.title.localeCompare(b.title);
    });
  });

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
          style={{
            background:
              'linear-gradient(to top, var(--wash-live) 0%, var(--wash-accent) 30%, #080A0E 70%)',
          }}
          className="pointer-events-none absolute inset-0"
        />
        <div className="relative z-10 flex max-w-[min(420px,92vw)] flex-col items-center gap-5">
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
            <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/[0.1]">
              <div
                style={{ backgroundColor: 'var(--accent-bright)' }}
                className="animate-splash-bar h-full w-full rounded-full"
              />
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
        style={{
          background:
            'linear-gradient(to top, var(--wash-accent) 0%, rgba(15,23,42,0.24) 32%, #080A0E 72%)',
        }}
        className="pointer-events-none absolute inset-0"
      />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-[min(1160px,94vw)] flex-col px-2 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))] sm:px-5 lg:justify-center lg:py-8">
        <div className="flex shrink-0 items-center justify-between">
          <span className="text-body font-semibold text-ink-primary">
            Personalize Kharcha
          </span>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Go back without hiding personalize"
            className="min-h-[38px] rounded-full px-3.5 text-ui font-medium text-ink-muted hover:bg-white/[0.06] hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
          >
            Back
          </button>
        </div>

        <div className="mt-2 shrink-0 sm:mt-4">
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="text-[clamp(1.3rem,4.2vw,1.75rem)] font-bold leading-tight tracking-[-0.02em] text-ink-primary">
              What do you spend on most?
            </h1>
            {selected.length > 0 && (
              <span className="shrink-0 text-meta font-semibold text-[var(--accent-text)] tabular-nums sm:text-ui">
                {selected.length} selected
              </span>
            )}
          </div>
          <p className="mt-1 text-meta text-ink-muted sm:text-ui">
            Pick a few to tailor quick items — change anytime in Settings.
          </p>
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto no-scrollbar pb-2 lg:mt-6 lg:flex-none">
          <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5 lg:gap-3.5">
            {orderedPresets.map((preset) => {
              const active = selected.includes(preset.id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle(preset.id)}
                  className={`relative flex min-h-[104px] flex-col items-start rounded-[var(--radius-card)] border p-3 text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] sm:min-h-[120px] sm:p-4 lg:min-h-[132px] lg:p-5 ${
                    active
                      ? 'border-[var(--accent-bright)] bg-[var(--accent-soft)] shadow-[0_6px_20px_var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-white/[0.22] hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-[22px] leading-none sm:text-[26px]" aria-hidden="true">
                      {preset.emoji}
                    </span>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors duration-150 ${
                        active
                          ? 'border-transparent text-white'
                          : 'border-white/[0.18] bg-transparent text-transparent'
                      }`}
                      style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                      aria-hidden="true"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3] text-white" />
                    </span>
                  </div>
                  <p className="mt-2.5 text-ui font-semibold leading-snug text-ink-primary sm:mt-3">
                    {preset.title}
                  </p>
                  <p className="mt-1 text-meta leading-snug text-ink-muted">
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
          className="mt-3 min-h-[48px] w-full shrink-0 rounded-[14px] text-body font-semibold text-white transition-all hover:opacity-90 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] disabled:cursor-not-allowed disabled:bg-white/[0.1] disabled:text-ink-muted sm:mx-auto sm:max-w-[380px] lg:mt-6"
        >
          {selected.length === 0 ? 'Select at least 1' : `Set up my tracker (${selected.length})`}
        </button>
      </div>
    </div>
  );
}
