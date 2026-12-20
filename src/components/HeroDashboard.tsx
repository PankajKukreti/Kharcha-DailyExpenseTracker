import { useEffect, useRef, useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import { formatMoney, getCurrencySpec } from '../lib/currencies';

interface HeroDashboardProps {
  currency: string;
  remainingBalance: number;
  dailySafeAllowance: number;
  daysLeft: number;
  spentToday: number;
  spentThisMonth: number;
  monthlyBudget: number;
  incomeThisMonth: number;
  onSaveBudget: (nextBudget: number) => void;
}

export function HeroDashboard({
  currency,
  remainingBalance,
  dailySafeAllowance,
  daysLeft,
  spentToday,
  spentThisMonth,
  monthlyBudget,
  incomeThisMonth,
  onSaveBudget,
}: HeroDashboardProps) {
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(monthlyBudget));
  const inputRef = useRef<HTMLInputElement | null>(null);
  const spec = getCurrencySpec(currency);

  useEffect(() => {
    setBudgetDraft(String(monthlyBudget));
  }, [monthlyBudget]);

  useEffect(() => {
    if (editingBudget) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingBudget]);

  const effectivePool = Math.max(monthlyBudget, incomeThisMonth);
  const spentRatio = effectivePool > 0 ? Math.min(1, spentThisMonth / effectivePool) : 0;
  const isOverBudget = remainingBalance < 0;

  const commitBudget = () => {
    const cleaned = Number(budgetDraft.replace(/[^0-9.]/g, ''));
    if (Number.isFinite(cleaned) && cleaned > 0 && cleaned <= 100_000_000) {
      onSaveBudget(Math.round(cleaned * 10 ** spec.decimals) / 10 ** spec.decimals);
    } else {
      setBudgetDraft(String(monthlyBudget));
    }
    setEditingBudget(false);
  };

  return (
    <section
      aria-label="Monthly balance summary"
      className="relative rounded-[28px] border border-white/[0.08] bg-[#11141B]/90 p-5 shadow-[0_18px_48px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      {/* Primary Hero Figure: Remaining Balance / Safe-to-Spend */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-[#94A3B8]">
            {isOverBudget ? 'Over monthly budget' : 'Safe to spend'}
          </p>
          <p
            className={`mt-1 truncate text-[clamp(2rem,8.5vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.03em] tabular-nums ${
              isOverBudget ? 'text-[#FB7185]' : 'text-[#F8FAFC]'
            }`}
          >
            {formatMoney(remainingBalance, currency, { compact: true })}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[#94A3B8]">
            <span className="tabular-nums font-medium text-[#34D399]">
              {isOverBudget
                ? 'Pause spending to reset'
                : `${formatMoney(dailySafeAllowance, currency, { compact: true })}/day`}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
            </span>
          </div>
        </div>
      </div>

      {/* Slim visual spending pace meter */}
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
                : 'linear-gradient(90deg, #10B981, #38BDF8)',
          }}
        />
      </div>

      {/* 3 Secondary Essential Numbers */}
      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/[0.07] pt-4">
        <div className="min-w-0">
          <p className="truncate text-[12px] text-[#94A3B8]">Today</p>
          <p className="mt-0.5 truncate text-[16px] font-semibold text-[#F1F5F9] tabular-nums">
            {formatMoney(spentToday, currency, { compact: true })}
          </p>
        </div>

        <div className="min-w-0">
          <p className="truncate text-[12px] text-[#94A3B8]">This month</p>
          <p className="mt-0.5 truncate text-[16px] font-semibold text-[#FDBA74] tabular-nums">
            {formatMoney(spentThisMonth, currency, { compact: true })}
          </p>
        </div>

        <div className="min-w-0">
          {editingBudget ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitBudget();
              }}
              className="flex flex-col gap-1"
            >
              <label htmlFor="hero-budget-input" className="text-[11px] text-[#34D399]">
                Monthly budget
              </label>
              <div className="flex items-center gap-1">
                <input
                  id="hero-budget-input"
                  ref={inputRef}
                  type="text"
                  inputMode="decimal"
                  value={budgetDraft}
                  onChange={(e) => setBudgetDraft(e.target.value.replace(/[^0-9.]/g, ''))}
                  onBlur={commitBudget}
                  className="w-full min-w-0 rounded-lg border border-[#34D399]/60 bg-black/40 px-2 py-1 text-[14px] font-semibold text-white tabular-nums focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Save monthly budget"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#10B981] text-[#052E16]"
                >
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingBudget(true)}
              aria-label="Edit monthly budget or income"
              className="group flex w-full min-w-0 flex-col items-start rounded-xl text-left transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]"
            >
              <span className="flex items-center gap-1 text-[12px] text-[#94A3B8]">
                <span className="truncate">
                  {incomeThisMonth > monthlyBudget ? 'Income' : 'Budget'}
                </span>
                <Pencil
                  className="h-3 w-3 shrink-0 text-[#64748B] transition-colors group-hover:text-[#34D399]"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-0.5 truncate text-[16px] font-semibold text-[#34D399] tabular-nums">
                {formatMoney(effectivePool, currency, { compact: true })}
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
