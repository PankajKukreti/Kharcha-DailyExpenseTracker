import { useMemo, useRef, useState } from 'react';
import { Globe, Mic, Search, SlidersHorizontal, X } from 'lucide-react';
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
  const [langQuery, setLangQuery] = useState('');
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const filteredLanguages = useMemo(() => {
    const q = langQuery.trim().toLowerCase();
    if (!q) return LANGUAGE_OPTIONS;
    return LANGUAGE_OPTIONS.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.id.toLowerCase().includes(q) ||
        (opt.id === 'hi' && 'hindi'.includes(q)) ||
        (opt.id === 'pa' && 'punjabi'.includes(q)) ||
        (opt.id === 'en' && 'english'.includes(q))
    );
  }, [langQuery]);

  const isLast = step === TOTAL_STEPS - 1;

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
            if (dx < 0 && step < TOTAL_STEPS - 1) setStep((s) => s + 1);
            if (dx > 0 && step > 0) setStep((s) => s - 1);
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
          <div className="animate-filter-slide">
            <div
              className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg"
              style={{
                background: 'linear-gradient(145deg, var(--orb-1), var(--orb-2), var(--orb-3))',
              }}
            >
              <Globe className="h-6 w-6 stroke-[2.2]" />
            </div>
            <h2 className="mt-4 text-[19px] font-semibold leading-snug text-white">
              Choose your language
            </h2>
            <p className="mt-1.5 text-[13.5px] text-[#94A3B8]">
              Change anytime later in Settings.
            </p>

            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={langQuery}
                onChange={(e) => setLangQuery(e.target.value)}
                placeholder="Search language…"
                aria-label="Search language"
                className="min-h-[42px] w-full rounded-xl border border-white/[0.14] bg-[#0B0E15] pl-9 pr-3 text-[13.5px] text-white placeholder:text-[#64748B] focus:border-[var(--accent-bright)] focus:outline-none"
              />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {filteredLanguages.map((opt) => {
                const active = language === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectLanguage(opt.id)}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent)',
                            color: '#FFFFFF',
                          }
                        : undefined
                    }
                    className={`min-h-[44px] rounded-full text-[13.5px] font-semibold transition-all duration-300 ease-in-out active:scale-95 ${
                      active
                        ? ''
                        : 'bg-white/[0.06] text-[#CBD5E1] hover:bg-white/[0.12] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {filteredLanguages.length === 0 && (
              <p className="mt-2 text-center text-[12px] text-[#64748B]">
                No matching language found.
              </p>
            )}
          </div>
        )}

        {/* Step 2 of 3: Speak or type fast */}
        {step === 1 && (
          <div className="animate-filter-slide">
            <div
              className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg"
              style={{
                background: 'linear-gradient(145deg, var(--orb-1), var(--orb-2), var(--orb-3))',
              }}
            >
              <Mic className="h-6 w-6 stroke-[2.2]" />
            </div>
            <h2 className="mt-4 text-[19px] font-semibold leading-snug text-white">
              Speak or type in seconds
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#CBD5E1]">
              Tap the glowing mic and say <strong className="text-white">&ldquo;Tea 20&rdquo;</strong> or{' '}
              <strong className="text-white">&ldquo;Sweet laddu 150&rdquo;</strong> — Kharcha auto-picks the right emoji, category, and commas.
            </p>
          </div>
        )}

        {/* Step 3 of 3: Swipe & customize */}
        {step === 2 && (
          <div className="animate-filter-slide">
            <div
              className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg"
              style={{
                background: 'linear-gradient(145deg, var(--orb-1), var(--orb-2), var(--orb-3))',
              }}
            >
              <SlidersHorizontal className="h-6 w-6 stroke-[2.2]" />
            </div>
            <h2 className="mt-4 text-[19px] font-semibold leading-snug text-white">
              Swipe &amp; customize anytime
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#CBD5E1]">
              Swipe left/right on the spending card to switch months, swipe the list to switch filters, and open <strong className="text-white">Settings</strong> for budget, backups, or feedback.
            </p>
          </div>
        )}

        {/* Step dots & Next */}
        <div className="mt-6 flex items-center justify-between">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className="h-1.5 rounded-full transition-all duration-500 ease-in-out"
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
              else setStep((s) => s + 1);
            }}
            className="min-h-[44px] rounded-full px-6 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 active:scale-95"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {isLast ? 'Start' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
