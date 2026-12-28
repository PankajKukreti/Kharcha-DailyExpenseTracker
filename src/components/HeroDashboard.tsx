import { useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { formatMoney } from '../lib/currencies';
import { AppLanguage, t } from '../lib/i18n';
import { formatMonthLabel } from '../lib/store';

interface HeroDashboardProps {
  currency: string;
  language?: AppLanguage;
  monthPrefix: string;
  isCurrentMonth: boolean;
  canGoPrev?: boolean;
  canGoNext?: boolean;
  monthSlideDir?: 'prev' | 'next' | null;
  onShiftMonth: (delta: number) => void;
  onJumpToCurrentMonth: () => void;
  spentToday: number;
  spentThisMonth: number;
  spentLastMonth?: number;
  estimatedNextMonth?: number | null;
  estimatedMonthsCount?: number;
  monthlyBudget: number;
  remainingBalance: number;
  mobileExpanded?: boolean;
  onToggleMobileExpand?: () => void;
  categoryBarSlot?: React.ReactNode;
}

export function HeroDashboard({
  currency,
  language = 'en',
  monthPrefix,
  isCurrentMonth,
  canGoPrev = true,
  canGoNext = !isCurrentMonth,
  monthSlideDir = null,
  onShiftMonth,
  onJumpToCurrentMonth,
  spentToday,
  spentThisMonth,
  spentLastMonth = 0,
  estimatedNextMonth = null,
  estimatedMonthsCount = 0,
  monthlyBudget,
  remainingBalance,
  mobileExpanded = false,
  onToggleMobileExpand,
  categoryBarSlot,
}: HeroDashboardProps) {
  const hasBudget = monthlyBudget > 0;
  const spentRatio = hasBudget ? Math.min(1, spentThisMonth / monthlyBudget) : 0;
  const isOverBudget = hasBudget && remainingBalance < 0;
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const bumpTimerRef = useRef<number | null>(null);
  const [bumpClass, setBumpClass] = useState<'animate-bump-right' | 'animate-bump-left' | ''>('');

  const triggerEdgeBump = (dir: 'right' | 'left') => {
    if (bumpTimerRef.current !== null) {
      window.clearTimeout(bumpTimerRef.current);
    }
    setBumpClass('');
    window.requestAnimationFrame(() => {
      setBumpClass(dir === 'right' ? 'animate-bump-right' : 'animate-bump-left');
    });
    bumpTimerRef.current = window.setTimeout(() => {
      bumpTimerRef.current = null;
      setBumpClass('');
    }, 280);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx > 0) {
        if (canGoPrev) {
          onShiftMonth(-1);
        } else {
          triggerEdgeBump('right');
        }
      } else if (canGoNext) {
        onShiftMonth(1);
      } else {
        triggerEdgeBump('left');
      }
    }
  };

  const slideClass =
    monthSlideDir === 'prev'
      ? 'animate-slide-from-left'
      : monthSlideDir === 'next'
        ? 'animate-slide-from-right'
        : '';

  return (
    <section
      aria-label="Monthly spending summary"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative overflow-hidden rounded-[24px] border bg-[#11141B]/90 px-4 py-3.5 shadow-[0_18px_48px_rgba(0,0,0,0.45)] backdrop-blur-md sm:rounded-[28px] sm:p-5 ${
        isCurrentMonth ? 'border-white/[0.08]' : 'border-[var(--accent-ring)]/40'
      } ${bumpClass}`}
    >
      {/* Row 1: Label on left + visible Back to this month (when on past month) + Details toggle */}
      <div className="flex items-center justify-between gap-2">
        <p
          key={`lbl-${monthPrefix}`}
          className={`min-w-0 truncate text-[12.5px] font-medium ${
            isCurrentMonth ? 'text-[#94A3B8]' : 'text-[var(--accent-text)]'
          } ${slideClass}`}
        >
          {isCurrentMonth
            ? t(language, 'spentThisMonth')
            : `${t(language, 'spentIn')} ${formatMonthLabel(monthPrefix)}`}
        </p>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={onJumpToCurrentMonth}
              style={{ color: 'var(--accent-text)', backgroundColor: 'var(--accent-soft)' }}
              className="inline-flex min-h-[34px] shrink-0 items-center rounded-full px-3 text-[11.5px] font-semibold hover:opacity-90 active:scale-95 lg:hidden"
            >
              {t(language, 'backToThisMonth')}
            </button>
          )}
          {onToggleMobileExpand && (
            <button
              type="button"
              onClick={onToggleMobileExpand}
              aria-expanded={mobileExpanded}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full bg-white/[0.07] px-3 text-[12px] font-medium text-[#CBD5E1] hover:bg-white/[0.13] active:scale-95 lg:hidden"
            >
              <span>{mobileExpanded ? t(language, 'hideDetails') : t(language, 'details')}</span>
              {mobileExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Hero Spent amount (left) + tappable < Month > switcher (right) */}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div
          key={`amt-${monthPrefix}`}
          className={`flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 ${slideClass}`}
        >
          <p
            className={`font-bold leading-[1.08] tracking-[-0.03em] tabular-nums ${
              mobileExpanded
                ? 'text-[clamp(1.85rem,7.5vw,2.5rem)]'
                : 'text-[clamp(1.45rem,6vw,2.5rem)] lg:text-[2.5rem]'
            } ${isOverBudget ? 'text-[#FB7185]' : 'text-[#F8FAFC]'}`}
          >
            {formatMoney(spentThisMonth, currency, { compact: true })}
          </p>
          {hasBudget && (
            <span className="whitespace-nowrap text-[13px] font-medium text-[#94A3B8] tabular-nums">
              {t(language, 'ofLabel')} {formatMoney(monthlyBudget, currency, { compact: true })}
            </span>
          )}
        </div>

        {/* Tapping month label on past month jumps straight back to current month */}
        <div
          className={`${
            mobileExpanded ? 'flex' : 'hidden lg:flex'
          } shrink-0 items-center gap-0.5 rounded-full border border-white/[0.08] bg-white/[0.04] p-0.5`}
        >
          <button
            type="button"
            onClick={() => (canGoPrev ? onShiftMonth(-1) : triggerEdgeBump('right'))}
            disabled={!canGoPrev}
            aria-label="Previous month"
            title={canGoPrev ? 'Previous month' : 'No older entries'}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#94A3B8] hover:bg-white/[0.1] hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isCurrentMonth) onJumpToCurrentMonth();
            }}
            disabled={isCurrentMonth}
            title={isCurrentMonth ? undefined : 'Tap to return to this month'}
            className={`min-w-[68px] rounded-full px-1.5 text-center text-[11.5px] font-medium tabular-nums ${
              isCurrentMonth
                ? 'cursor-default text-[#E2E8F0]'
                : 'text-[var(--accent-text)] hover:bg-white/[0.08]'
            }`}
          >
            {formatMonthLabel(monthPrefix)}
          </button>
          <button
            type="button"
            onClick={() => (canGoNext ? onShiftMonth(1) : triggerEdgeBump('left'))}
            disabled={!canGoNext}
            aria-label="Next month"
            title={canGoNext ? 'Next month' : 'Already on this month'}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#94A3B8] hover:bg-white/[0.1] hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Subtle, non-distracting comparison with last month (only when both have real data) */}
      {isCurrentMonth && spentLastMonth > 0 && spentThisMonth > 0 && spentThisMonth !== spentLastMonth && (
        <p className="mt-1 text-[11.5px] font-medium tabular-nums text-[#94A3B8]">
          <span
            className={spentThisMonth < spentLastMonth ? 'text-[#34D399]' : 'text-[#CBD5E1]'}
          >
            {formatMoney(Math.abs(spentThisMonth - spentLastMonth), currency, { compact: true })}
          </span>{' '}
          {spentThisMonth < spentLastMonth ? 'less than last month' : 'more than last month'}
        </p>
      )}

      {/* Collapsible details section smoothly squeezed/expanded inside the SAME card */}
      <div className="summary-accordion" data-open={mobileExpanded}>
        <div className="summary-accordion-inner">
          {spentThisMonth === 0 && !hasBudget && (
            <p className="mt-2 text-[12.5px] text-[#64748B]">
              {isCurrentMonth ? t(language, 'noSpendingYet') : t(language, 'noSpendingMonth')}
            </p>
          )}

          {hasBudget && (
            <div
              aria-hidden="true"
              className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(spentRatio > 0 ? 4 : 0, Math.round(spentRatio * 100))}%`,
                  background: isOverBudget
                    ? 'linear-gradient(90deg, #F43F5E, #FB7185)'
                    : spentRatio > 0.78
                      ? 'linear-gradient(90deg, #F97316, #FBBF24)'
                      : 'linear-gradient(90deg, var(--orb-1), var(--orb-2))',
                }}
              />
            </div>
          )}

          {/* Clean uncrowded bottom row: Budget left sits cleanly opposite Today OR Back to this month */}
          {(isCurrentMonth || hasBudget || !isCurrentMonth) && (
            <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
              {isCurrentMonth ? (
                <div className="min-w-0">
                  <p className="truncate text-[12px] text-[#94A3B8]">{t(language, 'today')}</p>
                  {spentToday > 0 ? (
                    <p className="mt-0.5 truncate text-[16px] font-semibold text-[#F1F5F9] tabular-nums">
                      {formatMoney(spentToday, currency, { compact: true })}
                    </p>
                  ) : (
                    <p className="mt-0.5 truncate text-[13.5px] font-medium text-[#94A3B8]">
                      Nothing yet
                    </p>
                  )}
                </div>
              ) : hasBudget ? (
                <div className="min-w-0 text-left">
                  <p className="truncate text-[12px] text-[#94A3B8]">
                    {isOverBudget ? t(language, 'overBudget') : t(language, 'budgetLeft')}
                  </p>
                  <p
                    className={`mt-0.5 truncate text-[16px] font-semibold tabular-nums ${
                      isOverBudget ? 'text-[#FB7185]' : 'text-[var(--accent-text)]'
                    }`}
                  >
                    {formatMoney(Math.abs(remainingBalance), currency, { compact: true })}
                  </p>
                </div>
              ) : (
                <span className="text-[12.5px] text-[#64748B]">Viewing past month</span>
              )}

              {isCurrentMonth ? (
                hasBudget && (
                  <div className="min-w-0 text-right">
                    <p className="truncate text-[12px] text-[#94A3B8]">
                      {isOverBudget ? t(language, 'overBudget') : t(language, 'budgetLeft')}
                    </p>
                    <p
                      className={`mt-0.5 truncate text-[16px] font-semibold tabular-nums ${
                        isOverBudget ? 'text-[#FB7185]' : 'text-[var(--accent-text)]'
                      }`}
                    >
                      {formatMoney(Math.abs(remainingBalance), currency, { compact: true })}
                    </p>
                  </div>
                )
              ) : (
                <button
                  type="button"
                  onClick={onJumpToCurrentMonth}
                  style={{ color: 'var(--accent-text)', backgroundColor: 'var(--accent-soft)' }}
                  className="hidden min-h-[34px] shrink-0 items-center rounded-full px-3.5 text-[12px] font-semibold hover:opacity-90 active:scale-95 lg:inline-flex"
                >
                  {t(language, 'backToThisMonth')}
                </button>
              )}
            </div>
          )}

          {categoryBarSlot && <div className="mt-3.5">{categoryBarSlot}</div>}

          {isCurrentMonth && estimatedNextMonth !== null && estimatedNextMonth > 0 && estimatedMonthsCount >= 2 && (
            <p className="mt-3 border-t border-white/[0.06] pt-2.5 text-[11.5px] font-medium text-[#94A3B8] tabular-nums">
              Est. next month{' '}
              <span className="font-semibold text-[#E2E8F0]">
                ~{formatMoney(estimatedNextMonth, currency, { compact: true })}
              </span>{' '}
              · {estimatedMonthsCount >= 3 ? 'median of last 3 months' : 'avg of last 2 months'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
