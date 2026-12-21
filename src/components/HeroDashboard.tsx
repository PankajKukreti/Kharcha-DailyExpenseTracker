import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMoney } from '../lib/currencies';
import { formatMonthLabel } from '../lib/store';

interface HeroDashboardProps {
  currency: string;
  monthPrefix: string;
  isCurrentMonth: boolean;
  onShiftMonth: (delta: number) => void;
  onJumpToCurrentMonth: () => void;
  spentToday: number;
  spentThisMonth: number;
  monthlyBudget: number;
  remainingBalance: number;
}

export function HeroDashboard({
  currency,
  monthPrefix,
  isCurrentMonth,
  onShiftMonth,
  onJumpToCurrentMonth,
  spentToday,
  spentThisMonth,
  monthlyBudget,
  remainingBalance,
}: HeroDashboardProps) {
  const hasBudget = monthlyBudget > 0;
  const spentRatio = hasBudget ? Math.min(1, spentThisMonth / monthlyBudget) : 0;
  const isOverBudget = hasBudget && remainingBalance < 0;

  return (
    <section
      aria-label="Monthly spending summary"
      className="relative rounded-[28px] border border-white/[0.08] bg-[#11141B]/90 p-5 shadow-[0_18px_48px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      {/* Top row: label + subtle < Month > switcher */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-[#94A3B8]">
          {isCurrentMonth ? 'Spent this month' : `Spent in ${formatMonthLabel(monthPrefix)}`}
        </p>

        <div className="flex items-center gap-0.5 rounded-full border border-white/[0.08] bg-white/[0.04] p-0.5">
          <button
            type="button"
            onClick={() => onShiftMonth(-1)}
            aria-label="Previous month"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-white/[0.1] hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[68px] text-center text-[11.5px] font-medium text-[#E2E8F0]">
            {formatMonthLabel(monthPrefix)}
          </span>
          <button
            type="button"
            onClick={() => onShiftMonth(1)}
            disabled={isCurrentMonth}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-white/[0.1] hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!isCurrentMonth && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={onJumpToCurrentMonth}
            style={{ color: 'var(--accent-text)', backgroundColor: 'var(--accent-soft)' }}
            className="min-h-[28px] rounded-full px-3 text-[11.5px] font-semibold transition-opacity hover:opacity-90 active:scale-95"
          >
            Back to this month
          </button>
        </div>
      )}

      {/* Primary Hero Figure: Spent */}
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <p
          className={`text-[clamp(2rem,8.5vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.03em] tabular-nums ${
            isOverBudget ? 'text-[#FB7185]' : 'text-[#F8FAFC]'
          }`}
        >
          {formatMoney(spentThisMonth, currency, { compact: true })}
        </p>
        {hasBudget && (
          <span className="text-[14px] font-medium text-[#94A3B8] tabular-nums">
            of {formatMoney(monthlyBudget, currency, { compact: true })}
          </span>
        )}
      </div>

      {spentThisMonth === 0 && !hasBudget && (
        <p className="mt-1.5 text-[12.5px] text-[#64748B]">
          {isCurrentMonth
            ? 'No spending logged yet — tap the orb below to start.'
            : 'No spending logged during this month.'}
        </p>
      )}

      {/* Slim visual spending meter ONLY when an optional budget is set */}
      {hasBudget && (
        <div
          aria-hidden="true"
          className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
        >
          <div
            className="h-full rounded-full transition-[width,background-color] duration-500 ease-out"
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

      {/* Clean Secondary Figures (100% expense-only) */}
      {(isCurrentMonth || hasBudget) && (
        <div
          className={`mt-4 grid gap-2 border-t border-white/[0.07] pt-3.5 ${
            isCurrentMonth && hasBudget ? 'grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {isCurrentMonth && (
            <div className="min-w-0">
              <p className="truncate text-[12px] text-[#94A3B8]">Today</p>
              <p className="mt-0.5 truncate text-[16px] font-semibold text-[#F1F5F9] tabular-nums">
                {formatMoney(spentToday, currency, { compact: true })}
              </p>
            </div>
          )}

          {hasBudget && (
            <div className="min-w-0">
              <p className="truncate text-[12px] text-[#94A3B8]">
                {isOverBudget ? 'Over budget' : 'Budget left'}
              </p>
              <p
                className={`mt-0.5 truncate text-[16px] font-semibold tabular-nums ${
                  isOverBudget ? 'text-[#FB7185]' : 'text-[#FDBA74]'
                }`}
              >
                {formatMoney(Math.abs(remainingBalance), currency, { compact: true })}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
