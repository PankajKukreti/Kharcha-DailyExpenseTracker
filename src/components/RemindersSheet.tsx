import { useEffect, useRef } from 'react';
import { Bell, CalendarPlus, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { getSmartEmoji } from '../data/categories';
import { formatMoney } from '../lib/currencies';
import { toLocalDateISO } from '../lib/parser';
import {
  buildGoogleCalendarUrl,
  formatReminderDateLabel,
  getRepeatLabel,
  Reminder,
} from '../lib/reminders';
import { SheetShell } from './SheetShell';

interface RemindersSheetProps {
  reminders: Reminder[];
  currency: string;
  highlightedReminderId?: string | null;
  onAddNew: () => void;
  onEditReminder: (reminder: Reminder) => void;
  onTogglePause: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function EmptyRemindersCard({
  onAddNew,
  variant = 'primary',
}: {
  onAddNew: () => void;
  variant?: 'quiet' | 'primary';
}) {
  const isQuiet = variant === 'quiet';
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-[var(--border-subtle)] bg-[var(--surface-inset)] px-5 py-8 text-center">
      <p className="text-body font-semibold text-ink-primary">No reminders yet</p>
      <p className="mt-1 text-meta text-ink-muted">
        Track upcoming bills and recurring expenses.
      </p>
      <button
        type="button"
        onClick={onAddNew}
        style={isQuiet ? undefined : { backgroundColor: 'var(--accent)' }}
        className={
          isQuiet
            ? 'mt-4 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white/[0.05] px-4 text-ui font-medium text-ink-secondary transition-all duration-150 hover:border-white/[0.2] hover:bg-white/[0.1] hover:text-ink-primary active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-bright)]'
            : 'mt-5 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[14px] px-5 text-ui font-semibold text-white transition-all hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]'
        }
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>Add reminder</span>
      </button>
    </div>
  );
}

// Standardized sheet: clean header (no competing +Add button), honest empty state with centered CTA,
// pinned bottom primary button when reminders exist.
export function RemindersSheet({
  reminders,
  currency,
  highlightedReminderId = null,
  onAddNew,
  onEditReminder,
  onTogglePause,
  onDelete,
  onClose,
}: RemindersSheetProps) {
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const todayISO = toLocalDateISO();

  useEffect(() => {
    if (!highlightedReminderId) return;
    const timer = window.setTimeout(() => {
      rowRefs.current[highlightedReminderId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [highlightedReminderId]);

  const footer =
    reminders.length > 0 ? (
      <button
        type="button"
        onClick={onAddNew}
        style={{ backgroundColor: 'var(--accent)' }}
        className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-[14px] text-body font-semibold text-white transition-opacity hover:opacity-90 active:scale-[0.99]"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>Add reminder</span>
      </button>
    ) : undefined;

  return (
    <SheetShell
      ariaLabel="Reminders"
      title="Reminders"
      titleMeta={reminders.length > 0 ? String(reminders.length) : undefined}
      icon={<Bell className="h-4 w-4" />}
      footer={footer}
      onClose={onClose}
    >
      {reminders.length === 0 ? (
        <EmptyRemindersCard onAddNew={onAddNew} />
      ) : (
        <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
          {reminders.map((r) => {
            const isHighlighted = highlightedReminderId === r.id;
            const isOverdue = !r.paused && r.dueDate < todayISO;
            return (
              <div
                key={r.id}
                ref={(el) => {
                  rowRefs.current[r.id] = el;
                }}
                style={
                  isHighlighted
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
                      }
                    : undefined
                }
                className={`flex items-center gap-2 px-3 py-2.5 transition-colors hover:bg-white/[0.03] ${
                  r.paused ? 'opacity-55' : 'opacity-100'
                } ${isHighlighted ? 'animate-entry-highlight' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => onEditReminder(r)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/[0.05] text-title"
                    aria-hidden="true"
                  >
                    {getSmartEmoji(r.note, r.category)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="truncate text-body font-semibold text-ink-primary">
                        {r.note}
                      </p>
                      {isHighlighted && (
                        <span
                          className="shrink-0 rounded-full px-1.5 py-0.5 text-badge font-semibold"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          Saved
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-meta text-ink-muted">
                      <span className="text-ink-secondary">{getRepeatLabel(r.repeat)}</span>
                      <span> · {formatReminderDateLabel(r.dueDate)}</span>
                      {isOverdue ? (
                        <span className="text-[#FBBF24]"> · Overdue</span>
                      ) : null}
                      {r.paused ? ' · Paused' : ''}
                    </p>
                  </div>
                  <p className="shrink-0 pr-1 text-body font-semibold text-ink-primary tabular-nums">
                    {formatMoney(r.amount, currency, { compact: true })}
                  </p>
                </button>

                <div className="flex shrink-0 items-center gap-0.5">
                  <a
                    href={buildGoogleCalendarUrl(r, currency)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Add ${r.note} to Google Calendar`}
                    title="Add to Google Calendar"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink-primary"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onTogglePause(r.id)}
                    aria-label={r.paused ? `Resume ${r.note}` : `Pause ${r.note}`}
                    title={r.paused ? 'Resume' : 'Pause'}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink-primary"
                  >
                    {r.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(r.id)}
                    aria-label={`Delete ${r.note} reminder`}
                    title="Delete"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-[#DC2626]/20 hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </SheetShell>
  );
}
