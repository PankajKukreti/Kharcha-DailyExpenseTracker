import { useMemo } from 'react';
import { ArrowUpRight, Bell, CalendarClock } from 'lucide-react';
import { getSmartEmoji } from '../data/categories';
import { formatMoney } from '../lib/currencies';
import { formatReadableDate, toLocalDateISO } from '../lib/parser';
import { formatReminderDateLabel, getRepeatLabel, Reminder } from '../lib/reminders';
import { Transaction } from '../lib/store';

interface DesktopInsightsPanelProps {
  monthPrefix: string;
  isCurrentMonth: boolean;
  transactions: Transaction[];
  currency: string;
  monthlyBudget: number;
  remainingBalance: number;
  reminders: Reminder[];
  onJumpToEntry: (tx: Transaction) => void;
  onOpenReminder: (reminderId?: string) => void;
}

function getDaysInMonth(monthPrefix: string): number {
  const [y, m] = monthPrefix.split('-').map(Number);
  if (!y || !m) return 30;
  return new Date(y, m, 0).getDate();
}

/**
 * Subtle desktop-only panel tucked under Spent this month (hidden on mobile).
 * Surfaces only non-repeated signals: daily pace, safe daily allowance, biggest entry,
 * and up to 3 upcoming reminders (omits empty cards automatically).
 */
export function DesktopInsightsPanel({
  monthPrefix,
  isCurrentMonth,
  transactions,
  currency,
  monthlyBudget,
  remainingBalance,
  reminders,
  onJumpToEntry,
  onOpenReminder,
}: DesktopInsightsPanelProps) {
  const todayISO = toLocalDateISO();

  const insights = useMemo(() => {
    const monthExpenses = transactions.filter(
      (tx) => tx.type === 'expense' && tx.date.startsWith(monthPrefix) && tx.amount > 0
    );
    if (monthExpenses.length === 0) return null;

    const total = monthExpenses.reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
    const daysInMonth = getDaysInMonth(monthPrefix);
    const dayOfMonth = Number(todayISO.slice(8, 10)) || 1;
    const elapsedDays = isCurrentMonth ? Math.min(daysInMonth, Math.max(1, dayOfMonth)) : daysInMonth;
    const daysLeft = isCurrentMonth ? Math.max(0, daysInMonth - elapsedDays) : 0;

    const dailyAvg = Math.round(total / elapsedDays);
    const safeDailyPace =
      isCurrentMonth && monthlyBudget > 0 && remainingBalance > 0 && daysLeft > 0
        ? Math.floor(remainingBalance / daysLeft)
        : null;

    const biggest = monthExpenses.reduce((max, tx) =>
      Math.abs(tx.amount) > Math.abs(max.amount) ? tx : max
    );

    return {
      count: monthExpenses.length,
      daysInMonth,
      elapsedDays,
      daysLeft,
      dailyAvg,
      safeDailyPace,
      biggest,
    };
  }, [isCurrentMonth, monthPrefix, monthlyBudget, remainingBalance, todayISO, transactions]);

  const upcomingReminders = useMemo(
    () =>
      [...reminders]
        .filter((r) => !r.paused)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt)
        .slice(0, 3),
    [reminders]
  );

  if (!insights && upcomingReminders.length === 0) return null;

  return (
    <aside
      aria-label="Monthly insights"
      className="mt-3 hidden flex-col gap-3 lg:flex"
    >
      {insights && (
        <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-card)]/90 p-4 backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-meta font-medium text-ink-secondary">Month pace</h2>
            <span className="text-meta font-medium text-ink-muted tabular-nums">
              {isCurrentMonth
                ? insights.daysLeft === 0
                  ? 'Last day'
                  : `${insights.daysLeft} ${insights.daysLeft === 1 ? 'day' : 'days'} left`
                : `${insights.daysInMonth} days`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="min-w-0">
              <p className="text-meta text-ink-muted">Daily avg</p>
              <p className="mt-0.5 truncate text-title font-semibold text-ink-primary tabular-nums">
                {formatMoney(insights.dailyAvg, currency, { compact: true })}
              </p>
            </div>

            <div className="min-w-0 text-right">
              {insights.safeDailyPace !== null ? (
                <>
                  <p className="text-meta text-ink-muted">Per day left</p>
                  <p
                    className="mt-0.5 truncate text-title font-semibold tabular-nums"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {formatMoney(insights.safeDailyPace, currency, { compact: true })}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-meta text-ink-muted">Logged</p>
                  <p className="mt-0.5 truncate text-title font-semibold text-ink-primary tabular-nums">
                    {insights.count}
                  </p>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onJumpToEntry(insights.biggest)}
            className="mt-3.5 flex w-full items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] pt-3 text-left transition-opacity hover:opacity-85"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-body">
                {getSmartEmoji(insights.biggest.note, insights.biggest.category)}
              </span>
              <div className="min-w-0">
                <p className="text-meta text-ink-muted">Biggest</p>
                <p className="truncate text-ui font-medium text-ink-primary">
                  {insights.biggest.note}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-right">
              <div>
                <p className="text-ui font-semibold text-ink-primary tabular-nums">
                  {formatMoney(Math.abs(insights.biggest.amount), currency, { compact: true })}
                </p>
                <p className="text-meta text-ink-muted">
                  {formatReadableDate(insights.biggest.date)}
                </p>
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            </div>
          </button>
        </section>
      )}

      {upcomingReminders.length > 0 && (
        <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-card)]/90 p-4 backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-meta font-medium text-ink-secondary">
              <CalendarClock className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
              <span>Upcoming</span>
            </h2>
            <button
              type="button"
              onClick={() => onOpenReminder()}
              className="text-meta font-medium text-ink-muted transition-colors hover:text-ink-primary"
            >
              Manage
            </button>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {upcomingReminders.map((r) => {
              const isOverdue = r.dueDate < todayISO;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onOpenReminder(r.id)}
                  className="flex w-full items-center justify-between gap-2.5 py-2.5 text-left transition-opacity hover:opacity-85"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.05]">
                      <Bell
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: isOverdue ? '#FBBF24' : 'var(--accent-text)' }}
                        aria-hidden="true"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-ui font-medium text-ink-primary">{r.note}</p>
                      <p className="truncate text-meta text-ink-muted">
                        {formatReminderDateLabel(r.dueDate)} · {getRepeatLabel(r.repeat)}
                        {isOverdue ? <span className="text-[#FBBF24]"> · Overdue</span> : null}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-ui font-semibold text-ink-primary tabular-nums">
                    {formatMoney(r.amount, currency, { compact: true })}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </aside>
  );
}
