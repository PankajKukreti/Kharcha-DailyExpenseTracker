import { useMemo } from 'react';
import { CalendarClock, Check, Plus } from 'lucide-react';
import { getSmartEmoji } from '../data/categories';
import { formatMoney } from '../lib/currencies';
import { toLocalDateISO } from '../lib/parser';
import {
  formatReminderDateLabel,
  getRepeatLabel,
  getUpcomingRemindersWithinDays,
  isReminderUpcomingWithinDays,
  Reminder,
} from '../lib/reminders';
import { EmptyRemindersCard } from './RemindersSheet';

interface DesktopInsightsPanelProps {
  currency: string;
  reminders: Reminder[];
  onOpenReminder: (reminderId?: string) => void;
  onAddReminder: () => void;
  onQuickAddReminder: (reminder: Reminder) => void;
}

/**
 * Calm desktop-only panel below HeroDashboard (hidden on mobile).
 * Shows upcoming reminders (with 3-day lookahead + 1-click Add), or the exact
 * same EmptyRemindersCard used in RemindersSheet when no reminders exist yet.
 */
export function DesktopInsightsPanel({
  currency,
  reminders,
  onOpenReminder,
  onAddReminder,
  onQuickAddReminder,
}: DesktopInsightsPanelProps) {
  const todayISO = toLocalDateISO();

  const { soonReminders, laterReminders } = useMemo(() => {
    const active = [...reminders]
      .filter((r) => !r.paused && r.lastHandledDate !== r.dueDate)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt);

    const soon = getUpcomingRemindersWithinDays(active, todayISO, 3).slice(0, 4);
    const soonIds = new Set(soon.map((r) => r.id));
    const later = active.filter((r) => !soonIds.has(r.id)).slice(0, 3);
    return { soonReminders: soon, laterReminders: later };
  }, [reminders, todayISO]);

  const hasAny = soonReminders.length > 0 || laterReminders.length > 0;
  const rows = soonReminders.length > 0 ? soonReminders : laterReminders;

  if (!hasAny) {
    return (
      <aside aria-label="Reminders" className="mt-3 hidden flex-col lg:flex">
        <EmptyRemindersCard variant="quiet" onAddNew={onAddReminder} />
      </aside>
    );
  }

  return (
    <aside aria-label="Upcoming reminders" className="mt-3 hidden flex-col gap-3 lg:flex">
      <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-card)]/90 p-3.5 backdrop-blur-md">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-meta font-medium text-ink-secondary">
            <CalendarClock className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
            <span>{soonReminders.length > 0 ? 'Due soon' : 'Upcoming'}</span>
          </h2>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onAddReminder}
              className="inline-flex items-center gap-1 text-meta font-medium text-[var(--accent-text)] transition-opacity hover:opacity-80"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Add</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenReminder()}
              className="text-meta font-medium text-ink-muted transition-colors hover:text-ink-primary"
            >
              Manage
            </button>
          </div>
        </div>

        <div className="divide-y divide-[var(--border-subtle)]">
          {rows.map((r) => {
            const isOverdue = r.dueDate < todayISO;
            const isSoon = isReminderUpcomingWithinDays(r, todayISO, 3);
            return (
              <div key={r.id} className="flex items-center justify-between gap-2 py-2">
                <button
                  type="button"
                  onClick={() => onOpenReminder(r.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition-opacity hover:opacity-85"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-[15px]">
                    {getSmartEmoji(r.note, r.category)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-ui font-medium text-ink-primary">{r.note}</p>
                    <p className="truncate text-meta text-ink-muted">
                      {formatReminderDateLabel(r.dueDate, todayISO)} · {getRepeatLabel(r.repeat)}
                      {isOverdue ? <span className="text-[#FBBF24]"> · Overdue</span> : null}
                    </p>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-ui font-semibold text-ink-primary tabular-nums">
                    {formatMoney(r.amount, currency, { compact: true })}
                  </span>
                  {isSoon && (
                    <button
                      type="button"
                      onClick={() => onQuickAddReminder(r)}
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-text)',
                        boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
                      }}
                      className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-full px-2.5 text-badge font-semibold transition-all hover:brightness-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-bright)]"
                    >
                      <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
