import { useRef, useState } from 'react';
import { BellRing, Check, Globe, ShieldCheck, X } from 'lucide-react';
import { AppLanguage, LANGUAGE_OPTIONS } from '../lib/i18n';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';

interface QuickGuideOverlayProps {
  language: AppLanguage;
  onSelectLanguage: (lang: AppLanguage) => void;
  onDone: () => void;
}

const TOTAL_STEPS = 3;

export function QuickGuideOverlay({
  language,
  onSelectLanguage,
  onDone,
}: QuickGuideOverlayProps) {
  const [step, setStep] = useState(0);
  const [stepDir, setStepDir] = useState<'next' | 'prev' | null>(null);
  const [showMoreLangs, setShowMoreLangs] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  useBodyScrollLock(true);

  const isLast = step === TOTAL_STEPS - 1;
  const slideClass =
    stepDir === 'prev'
      ? 'animate-slide-from-left'
      : stepDir === 'next'
        ? 'animate-slide-from-right'
        : 'animate-fade-in';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick start guide"
      className="fixed inset-0 z-[80] flex items-center justify-center touch-none overscroll-none bg-black/75 px-5 backdrop-blur-xs animate-fade-in"
      onClick={onDone}
    >
      <div
        className="animate-sheet-up w-full max-w-[min(480px,92vw)] rounded-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)] p-6 shadow-2xl sm:p-7"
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
          if (dy > 80 && Math.abs(dy) > Math.abs(dx)) {
            onDone();
            return;
          }
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            if (dx < 0 && step < TOTAL_STEPS - 1) {
              setStepDir('next');
              setStep((s) => s + 1);
            }
            if (dx > 0 && step > 0) {
              setStepDir('prev');
              setStep((s) => s - 1);
            }
          }
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-meta font-semibold text-[var(--accent-text)]">
            Step {step + 1} of {TOTAL_STEPS}
          </span>
          <button
            type="button"
            onClick={onDone}
            aria-label="Skip guide"
            className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-meta font-medium text-ink-muted hover:bg-white/[0.08] hover:text-ink-primary"
          >
            <span>Skip</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Step 1 of 3: Language preference FIRST (with search bar!) */}
        {step === 0 && (
          <div className={slideClass}>
            <div
              className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg"
              style={{
                background: 'linear-gradient(145deg, var(--orb-1), var(--orb-2), var(--orb-3))',
              }}
            >
              <Globe className="h-6 w-6 stroke-[2.2]" />
            </div>
            <h2 className="mt-4 text-title font-semibold leading-snug text-ink-primary">
              Welcome to Kharcha
            </h2>
            <p className="mt-1.5 text-ui leading-relaxed text-ink-muted">
              Track daily expenses in 2 seconds by voice or tap. Pick your language to start.
            </p>

            <div
              role="radiogroup"
              aria-label="Language"
              className="mt-4 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]"
            >
              {LANGUAGE_OPTIONS.filter(
                (opt) => opt.id === 'en' || opt.id === 'hi' || opt.id === language
              ).map((opt) => {
                const active = language === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onSelectLanguage(opt.id as AppLanguage)}
                    style={active ? { backgroundColor: 'var(--accent-soft)' } : undefined}
                    className="flex min-h-[48px] w-full items-center justify-between px-4 text-left transition-colors hover:bg-white/[0.04]"
                  >
                    <div className="min-w-0">
                      <p className={`text-ui ${active ? 'font-semibold text-ink-primary' : 'font-medium text-ink-secondary'}`}>
                        {opt.label}
                      </p>
                      <p className="text-badge text-ink-muted">{opt.englishName}</p>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />}
                  </button>
                );
              })}

              {showMoreLangs && (
                <div className="max-h-[180px] divide-y divide-[var(--border-subtle)] overflow-y-auto overscroll-contain border-t border-[var(--border-subtle)]">
                  {LANGUAGE_OPTIONS.filter(
                    (opt) => opt.id !== 'en' && opt.id !== 'hi' && opt.id !== language
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={false}
                      onClick={() => onSelectLanguage(opt.id as AppLanguage)}
                      className="flex min-h-[44px] w-full items-center justify-between px-4 text-left transition-colors hover:bg-white/[0.04]"
                    >
                      <div className="min-w-0">
                        <p className="text-ui font-medium text-ink-secondary">{opt.label}</p>
                        <p className="text-badge text-ink-muted">{opt.englishName}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowMoreLangs((v) => !v)}
                className="flex min-h-[42px] w-full items-center justify-center px-4 text-meta font-medium text-ink-muted transition-colors hover:bg-white/[0.04] hover:text-ink-primary"
              >
                {showMoreLangs
                  ? 'Show fewer languages'
                  : `More languages (${LANGUAGE_OPTIONS.length - (language === 'en' || language === 'hi' ? 2 : 3)})`}
              </button>
            </div>
            <p className="mt-2.5 text-center text-badge text-ink-muted">
              Voice &amp; menus are complete in English &amp; Hindi; other languages are partial.
            </p>
          </div>
        )}

        {/* Step 2 of 3: Smart reminders & instant multi-year search */}
        {step === 1 && (
          <div className={slideClass}>
            <div
              className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg"
              style={{
                background: 'linear-gradient(145deg, var(--orb-1), var(--orb-2), var(--orb-3))',
              }}
            >
              <BellRing className="h-6 w-6 stroke-[2.2]" />
            </div>
            <h2 className="mt-4 text-title font-semibold leading-snug text-ink-primary">
              Bills, reminders &amp; instant search
            </h2>
            <p className="mt-2 text-ui leading-relaxed text-ink-secondary">
              Say <strong className="text-ink-primary">&ldquo;Milk 60&rdquo;</strong> or{' '}
              <strong className="text-ink-primary">&ldquo;Insurance 12000 every year&rdquo;</strong> — set
              1 mo to 1 yr reminders and find any past bill in seconds (even{' '}
              <strong className="text-ink-primary">&ldquo;cylinder 2025&rdquo;</strong>).
            </p>
          </div>
        )}

        {/* Step 3 of 3: Private & offline-first storage + optional Google backup + CSV/Excel export */}
        {step === 2 && (
          <div className={slideClass}>
            <div
              className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg"
              style={{
                background: 'linear-gradient(145deg, var(--orb-1), var(--orb-2), var(--orb-3))',
              }}
            >
              <ShieldCheck className="h-6 w-6 stroke-[2.2]" />
            </div>
            <h2 className="mt-4 text-title font-semibold leading-snug text-ink-primary">
              Private on this device
            </h2>
            <p className="mt-2 text-ui leading-relaxed text-ink-secondary">
              Saved on this device until you sign in. Sign in with Google for automatic cloud
              backup — export to <strong className="text-ink-primary">Excel (CSV)</strong> or{' '}
              <strong className="text-ink-primary">JSON</strong> anytime. No ads, no bank logins.
            </p>
          </div>
        )}

        {/* Step dots & Next */}
        <div className="mt-6 flex items-center justify-between">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className="h-1.5 rounded-full transition-all duration-200 ease-out"
                style={{
                  width: idx === step ? '22px' : '6px',
                  backgroundColor:
                    idx === step ? 'var(--accent-bright)' : 'rgba(255,255,255,0.18)',
                }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (isLast) onDone();
              else {
                setStepDir('next');
                setStep((s) => s + 1);
              }
            }}
            className="min-h-[44px] rounded-full px-6 text-ui font-semibold text-white transition-opacity hover:opacity-90 active:scale-95"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {isLast ? 'Get Started' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
