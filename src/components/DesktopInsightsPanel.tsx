import { useMemo } from 'react';
import { Bell, CalendarClock } from 'lucide-react';
import { formatMoney } from '../lib/currencies';
import { toLocalDateISO } from '../lib/parser';
import { formatReminderDateLabel, getRepeatLabel, Reminder } from '../lib/reminders';

interface DesktopInsightsPanelProps {
  currency: string;
  reminders: Reminder[];
  onOpenReminder: (reminderId?: string) => void;
}

/**
 * Calm desktop-only panel below HeroDashboard (hidden on mobile).
 * Shows ONLY upcoming reminders when active — redundant Month pace math was removed.
 */
export function DesktopInsightsPanel({
  currency,
  reminders,
  onOpenReminder,
}: DesktopInsightsPanelProps) {
  const todayISO = toLocalDateISO();

  const upcomingReminders = useMemo(
    () =>
      [...reminders]
        .filter((r) => !r.paused)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt)
        .slice(0, 3),
    [reminders]
  );

  if (upcomingReminders.length === 0) return null;

  return (
    <aside aria-label="Upcoming reminders" className="mt-3 hidden flex-col gap-3 lg:flex">
      <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-card)]/90 p-3 backdrop-blur-md">
        <div className="mb-1.5 flex items-center justify-between gap-2">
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
                className="flex w-full items-center justify-between gap-2.5 py-2 text-left transition-opacity hover:opacity-85"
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
    </aside>
  );
}
