import { useEffect, useRef, useState } from 'react';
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
  hasReminders?: boolean;
  onAddReminder?: () => void;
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
  hasReminders = true,
  onAddReminder,
}: HeroDashboardProps) {
  const hasBudget = monthlyBudget > 0;
  const rawPct = hasBudget ? Math.round((spentThisMonth / monthlyBudget) * 100) : 0;
  const spentRatio = hasBudget ? Math.min(1, spentThisMonth / monthlyBudget) : 0;
  const isOverBudget = hasBudget && remainingBalance < 0;
  const leftPct = Math.max(0, 100 - rawPct);
  const overPct = Math.max(1, rawPct - 100);

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const bumpTimerRef = useRef<number | null>(null);
  const pctHideTimerRef = useRef<number | null>(null);
  const budgetBarRef = useRef<HTMLDivElement | null>(null);
  const [bumpClass, setBumpClass] = useState<'animate-bump-right' | 'animate-bump-left' | ''>('');
  const [showBudgetPct, setShowBudgetPct] = useState(false);

  useEffect(() => {
    return () => {
      if (bumpTimerRef.current !== null) window.clearTimeout(bumpTimerRef.current);
      if (pctHideTimerRef.current !== null) window.clearTimeout(pctHideTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showBudgetPct) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (budgetBarRef.current && target && budgetBarRef.current.contains(target)) return;
      clearPctTimer();
      setShowBudgetPct(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearPctTimer();
        setShowBudgetPct(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showBudgetPct]);

  const clearPctTimer = () => {
    if (pctHideTimerRef.current !== null) {
      window.clearTimeout(pctHideTimerRef.current);
      pctHideTimerRef.current = null;
    }
  };

  const handleToggleBudgetPct = () => {
    clearPctTimer();
    setShowBudgetPct((prev) => {
      const next = !prev;
      if (next) {
        pctHideTimerRef.current = window.setTimeout(() => {
          pctHideTimerRef.current = null;
          setShowBudgetPct(false);
        }, 4000);
      }
      return next;
    });
  };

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
      className={`relative overflow-hidden rounded-[var(--radius-card)] border bg-[var(--surface-card)]/90 px-4 py-3.5 shadow-[0_18px_48px_rgba(0,0,0,0.45)] backdrop-blur-md sm:rounded-[var(--radius-sheet)] sm:p-4 ${
        isCurrentMonth ? 'border-[var(--border-subtle)]' : 'border-[var(--accent-ring)]/40'
      } ${bumpClass}`}
    >
      {/* Row 1: Label on left (tappable on mobile to expand/collapse Details) + Back to this month + Details toggle */}
      <div className="flex items-center justify-between gap-2">
        {onToggleMobileExpand ? (
          <button
            type="button"
            onClick={onToggleMobileExpand}
            aria-expanded={mobileExpanded}
            className={`min-w-0 flex-1 cursor-pointer truncate text-left text-meta font-medium lg:pointer-events-none lg:cursor-default ${
              isCurrentMonth ? 'text-ink-muted' : 'text-[var(--accent-text)]'
            } ${slideClass}`}
          >
            {isCurrentMonth
              ? t(language, 'spentThisMonth')
              : `${t(language, 'spentIn')} ${formatMonthLabel(monthPrefix)}`}
          </button>
        ) : (
          <p
            key={`lbl-${monthPrefix}`}
            className={`min-w-0 truncate text-meta font-medium ${
              isCurrentMonth ? 'text-ink-muted' : 'text-[var(--accent-text)]'
            } ${slideClass}`}
          >
            {isCurrentMonth
              ? t(language, 'spentThisMonth')
              : `${t(language, 'spentIn')} ${formatMonthLabel(monthPrefix)}`}
          </p>
        )}

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Desktop month switcher lives cleanly in Row 1 opposite label */}
          <div className="hidden shrink-0 items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-white/[0.04] p-0.5 lg:flex">
            <button
              type="button"
              onClick={() => (canGoPrev ? onShiftMonth(-1) : triggerEdgeBump('right'))}
              disabled={!canGoPrev}
              aria-label="Previous month"
              title={canGoPrev ? 'Previous month' : 'No older entries'}
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-white/[0.1] hover:text-ink-primary disabled:opacity-30 disabled:hover:bg-transparent"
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
              className={`min-w-[68px] rounded-full px-1.5 text-center text-meta font-medium tabular-nums ${
                isCurrentMonth
                  ? 'cursor-default text-ink-secondary'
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
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-white/[0.1] hover:text-ink-primary disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {!isCurrentMonth && (
            <button
              type="button"
              onClick={onJumpToCurrentMonth}
              style={{ color: 'var(--accent-text)', backgroundColor: 'var(--accent-soft)' }}
              className="inline-flex min-h-[32px] shrink-0 items-center rounded-full px-2.5 text-meta font-semibold hover:opacity-90 active:scale-95 lg:hidden"
            >
              <span className="sm:hidden">This mo</span>
              <span className="hidden sm:inline">{t(language, 'backToThisMonth')}</span>
            </button>
          )}
          {onToggleMobileExpand && (
            <button
              type="button"
              onClick={onToggleMobileExpand}
              aria-expanded={mobileExpanded}
              aria-label={mobileExpanded ? t(language, 'hideDetails') : t(language, 'details')}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full bg-white/[0.07] px-2.5 text-meta font-medium text-ink-secondary hover:bg-white/[0.13] active:scale-95 lg:hidden"
            >
              {!isCurrentMonth ? (
                <span className="hidden sm:inline">
                  {mobileExpanded ? t(language, 'hideDetails') : t(language, 'details')}
                </span>
              ) : (
                <span>{mobileExpanded ? t(language, 'hideDetails') : t(language, 'details')}</span>
              )}
              {mobileExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Hero Spent amount (tappable on mobile to toggle Details, single-line with budget) + reserved right slot */}
      <div className="mt-1 flex items-center justify-between gap-2">
        {onToggleMobileExpand ? (
          <button
            type="button"
            key={`amt-${monthPrefix}`}
            onClick={onToggleMobileExpand}
            aria-expanded={mobileExpanded}
            className={`flex min-w-0 cursor-pointer flex-nowrap items-baseline gap-x-1.5 text-left lg:pointer-events-none lg:cursor-default ${slideClass}`}
          >
            <span className="whitespace-nowrap text-[clamp(1.375rem,5.4vw,2.5rem)] font-bold leading-[1.08] tracking-[-0.03em] text-ink-primary tabular-nums lg:text-[2.5rem]">
              {formatMoney(spentThisMonth, currency, { compact: true })}
            </span>
            {hasBudget && (
              <span className="whitespace-nowrap text-meta font-medium text-ink-muted tabular-nums sm:text-ui">
                {t(language, 'ofLabel')} {formatMoney(monthlyBudget, currency, { compact: true })}
              </span>
            )}
          </button>
        ) : (
          <div
            key={`amt-${monthPrefix}`}
            className={`flex min-w-0 flex-nowrap items-baseline gap-x-1.5 ${slideClass}`}
          >
            <p className="whitespace-nowrap text-[clamp(1.375rem,5.4vw,2.5rem)] font-bold leading-[1.08] tracking-[-0.03em] text-ink-primary tabular-nums lg:text-[2.5rem]">
              {formatMoney(spentThisMonth, currency, { compact: true })}
            </p>
            {hasBudget && (
              <span className="whitespace-nowrap text-meta font-medium text-ink-muted tabular-nums sm:text-ui">
                {t(language, 'ofLabel')} {formatMoney(monthlyBudget, currency, { compact: true })}
              </span>
            )}
          </div>
        )}

        {/* Desktop reserved right-side readout for budget % — fades in without shifting ANY line */}
        {hasBudget && (
          <div
            aria-hidden={!showBudgetPct}
            className={`pointer-events-none hidden shrink-0 flex-col items-end justify-center text-right leading-tight tabular-nums transition-opacity duration-150 lg:flex ${
              showBudgetPct ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span
              className={`text-body font-bold ${
                isOverBudget ? 'text-[#FBBF24]' : 'text-ink-primary'
              }`}
            >
              {rawPct}% used
            </span>
            <span
              className={`text-meta font-medium ${
                isOverBudget ? 'text-[#FBBF24]' : 'text-[var(--accent-text)]'
              }`}
            >
              {isOverBudget ? `${overPct}% over` : `${leftPct}% left`}
            </span>
          </div>
        )}

        {/* Mobile-only month switcher inside expanded Details (cross-fades in place with budget % on tap) */}
        <div
          className={`relative shrink-0 items-center justify-end ${
            mobileExpanded ? 'flex lg:hidden' : 'hidden'
          }`}
        >
          <div
            className={`flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-white/[0.04] p-0.5 transition-opacity duration-150 ${
              hasBudget && showBudgetPct ? 'pointer-events-none opacity-0' : 'opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={() => (canGoPrev ? onShiftMonth(-1) : triggerEdgeBump('right'))}
              disabled={!canGoPrev}
              aria-label="Previous month"
              title={canGoPrev ? 'Previous month' : 'No older entries'}
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-white/[0.1] hover:text-ink-primary disabled:opacity-30 disabled:hover:bg-transparent"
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
              className={`min-w-[68px] rounded-full px-1.5 text-center text-meta font-medium tabular-nums ${
                isCurrentMonth
                  ? 'cursor-default text-ink-secondary'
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
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-white/[0.1] hover:text-ink-primary disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {hasBudget && (
            <div
              aria-hidden={!showBudgetPct}
              className={`pointer-events-none absolute inset-0 flex flex-col items-end justify-center text-right leading-tight tabular-nums transition-opacity duration-150 ${
                showBudgetPct ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <span
                className={`whitespace-nowrap text-ui font-bold ${
                  isOverBudget ? 'text-[#FBBF24]' : 'text-ink-primary'
                }`}
              >
                {rawPct}% used
              </span>
              <span
                className={`whitespace-nowrap text-meta font-medium ${
                  isOverBudget ? 'text-[#FBBF24]' : 'text-[var(--accent-text)]'
                }`}
              >
                {isOverBudget ? `${overPct}% over` : `${leftPct}% left`}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Always-visible slim budget progress bar (gives mobile calm color & anchor even when Details is collapsed) */}
      {hasBudget && (
        <div
          ref={budgetBarRef}
          className="group relative mt-2"
          onMouseEnter={() => {
            clearPctTimer();
            setShowBudgetPct(true);
          }}
          onMouseLeave={() => {
            clearPctTimer();
            setShowBudgetPct(false);
          }}
        >
          <button
            type="button"
            onClick={handleToggleBudgetPct}
            onFocus={() => {
              clearPctTimer();
              setShowBudgetPct(true);
            }}
            onBlur={() => {
              clearPctTimer();
              setShowBudgetPct(false);
            }}
            aria-label={
              isOverBudget
                ? `Budget ${rawPct}% used, ${overPct}% over. Tap to show above`
                : `Budget ${rawPct}% used, ${leftPct}% left. Tap to show above`
            }
            className="flex w-full cursor-pointer items-center py-1 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-ring)] rounded-full"
          >
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${Math.max(spentRatio > 0 ? 4 : 0, Math.round(spentRatio * 100))}%`,
                  background: isOverBudget
                    ? 'linear-gradient(90deg, #F59E0B, #FBBF24)'
                    : spentRatio > 0.78
                      ? 'linear-gradient(90deg, #F97316, #FBBF24)'
                      : 'linear-gradient(90deg, var(--orb-1), var(--orb-2))',
                }}
              />
            </div>
          </button>
        </div>
      )}

      {/* Collapsible details section smoothly squeezed/expanded inside the SAME card */}
      <div className="summary-accordion" data-open={mobileExpanded}>
        <div className="summary-accordion-inner">
          {isCurrentMonth &&
            spentLastMonth > 0 &&
            spentThisMonth > 0 &&
            (new Date().getDate() > 5 || spentThisMonth >= spentLastMonth) && (
              <p className="mt-1.5 text-meta font-medium tabular-nums text-ink-muted">
                {spentThisMonth === spentLastMonth ? (
                  'Same as last month'
                ) : (
                  <>
                    <span
                      className={spentThisMonth < spentLastMonth ? 'text-[#34D399]' : 'text-ink-secondary'}
                    >
                      {formatMoney(Math.abs(spentThisMonth - spentLastMonth), currency, { compact: true })}
                    </span>{' '}
                    {spentThisMonth < spentLastMonth ? 'less than last month' : 'more than last month'}
                  </>
                )}
              </p>
            )}

          {spentThisMonth === 0 && !hasBudget && (
            <p className="mt-2 text-meta text-ink-muted">
              {isCurrentMonth ? t(language, 'noSpendingYet') : t(language, 'noSpendingMonth')}
            </p>
          )}

          {/* Clean uncrowded bottom row: compact single-line Today & Budget left pairs */}
          {(isCurrentMonth || hasBudget || !isCurrentMonth) && (
            <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-2">
              {isCurrentMonth ? (
                <div className="flex min-w-0 items-baseline gap-1.5">
                  <span className="truncate text-meta text-ink-muted">{t(language, 'today')}</span>
                  {spentToday > 0 ? (
                    <span className="truncate text-ui font-semibold text-ink-primary tabular-nums">
                      {formatMoney(spentToday, currency, { compact: true })}
                    </span>
                  ) : (
                    <span className="truncate text-meta font-medium text-ink-muted">
                      Nothing yet
                    </span>
                  )}
                </div>
              ) : hasBudget ? (
                <div className="flex min-w-0 items-baseline gap-1.5 text-left">
                  <span className="truncate text-meta text-ink-muted">
                    {isOverBudget ? t(language, 'overBudget') : t(language, 'budgetLeft')}
                  </span>
                  <span
                    className={`truncate text-ui font-semibold tabular-nums ${
                      isOverBudget ? 'text-[#FBBF24]' : 'text-[var(--accent-text)]'
                    }`}
                  >
                    {formatMoney(Math.abs(remainingBalance), currency, { compact: true })}
                  </span>
                </div>
              ) : (
                <span className="text-meta text-ink-muted">Viewing past month</span>
              )}

              {isCurrentMonth ? (
                hasBudget && (
                  <div className="flex min-w-0 items-baseline gap-1.5 text-right">
                    <span className="truncate text-meta text-ink-muted">
                      {isOverBudget ? t(language, 'overBudget') : t(language, 'budgetLeft')}
                    </span>
                    <span
                      className={`truncate text-ui font-semibold tabular-nums ${
                        isOverBudget ? 'text-[#FBBF24]' : 'text-[var(--accent-text)]'
                      }`}
                    >
                      {formatMoney(Math.abs(remainingBalance), currency, { compact: true })}
                    </span>
                  </div>
                )
              ) : (
                <button
                  type="button"
                  onClick={onJumpToCurrentMonth}
                  style={{ color: 'var(--accent-text)', backgroundColor: 'var(--accent-soft)' }}
                  className="hidden min-h-[32px] shrink-0 items-center rounded-full px-3 text-meta font-semibold hover:opacity-90 active:scale-95 lg:inline-flex"
                >
                  {t(language, 'backToThisMonth')}
                </button>
              )}
            </div>
          )}

          {categoryBarSlot && <div className="mt-2.5">{categoryBarSlot}</div>}

          {isCurrentMonth && estimatedNextMonth !== null && estimatedNextMonth > 0 && estimatedMonthsCount >= 2 && (
            <p className="mt-2 border-t border-[var(--border-subtle)] pt-2 text-meta font-medium text-ink-muted tabular-nums">
              Est. next month{' '}
              <span className="font-semibold text-ink-secondary">
                ~{formatMoney(estimatedNextMonth, currency, { compact: true })}
              </span>
            </p>
          )}

          {isCurrentMonth && !hasReminders && onAddReminder && (
            <button
              type="button"
              onClick={onAddReminder}
              className="mt-2 flex w-full items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2 text-meta lg:hidden"
            >
              <span className="text-ink-muted">Reminders</span>
              <span className="font-semibold text-[var(--accent-text)]">+ Add</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
