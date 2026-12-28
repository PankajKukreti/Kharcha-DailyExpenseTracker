import { useRef, useState } from 'react';
import { BellRing, ChevronDown, Globe, ShieldCheck, X } from 'lucide-react';
import { AppLanguage, LANGUAGE_OPTIONS } from '../lib/i18n';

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
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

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
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 px-5 backdrop-blur-xs animate-fade-in"
      onClick={onDone}
    >
      <div
        className="animate-sheet-up w-full max-w-[368px] rounded-[28px] border border-white/[0.12] bg-[#121620] p-6 shadow-2xl"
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
          <span className="text-[12px] font-semibold text-[var(--accent-text)]">
            Step {step + 1} of {TOTAL_STEPS}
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
            <h2 className="mt-4 text-[20px] font-semibold leading-snug text-white">
              Welcome to Kharcha
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#94A3B8]">
              Track daily expenses in 2 seconds by voice or tap. Pick your language to start.
            </p>

            <div className="relative mt-4">
              <label htmlFor="guide-language" className="sr-only">
                Language
              </label>
              <select
                id="guide-language"
                value={language}
                onChange={(e) => onSelectLanguage(e.target.value as AppLanguage)}
                className="min-h-[48px] w-full appearance-none rounded-2xl border border-white/[0.16] bg-[#0B0E15] pl-4 pr-10 text-[15px] font-semibold text-white focus:border-[var(--accent-bright)] focus:outline-none"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-[#0F131C] text-white">
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#94A3B8]"
                aria-hidden="true"
              />
            </div>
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
            <h2 className="mt-4 text-[20px] font-semibold leading-snug text-white">
              Bills, reminders &amp; instant search
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#CBD5E1]">
              Say <strong className="text-white">&ldquo;Milk 60&rdquo;</strong> or{' '}
              <strong className="text-white">&ldquo;Insurance 12000 every year&rdquo;</strong> — set
              1 mo to 1 yr reminders and find any past bill in seconds (even{' '}
              <strong className="text-white">&ldquo;cylinder 2025&rdquo;</strong>).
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
            <h2 className="mt-4 text-[20px] font-semibold leading-snug text-white">
              Private on your phone
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#CBD5E1]">
              Saved on your phone until you sign in. Sign in with Google for automatic cloud
              backup — export to <strong className="text-white">Excel (CSV)</strong> or{' '}
              <strong className="text-white">JSON</strong> anytime. No ads, no bank logins.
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
            className="min-h-[44px] rounded-full px-6 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 active:scale-95"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {isLast ? 'Get Started' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
