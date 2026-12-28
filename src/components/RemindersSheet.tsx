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

  return (
    <SheetShell
      ariaLabel="Reminders"
      title="Reminders"
      subtitle="Future entries & recurring bills"
      icon={<Bell className="h-4 w-4" />}
      headerRight={
        <button
          type="button"
          onClick={onAddNew}
          style={{ backgroundColor: 'var(--accent)' }}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold text-white hover:opacity-90 active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add</span>
        </button>
      }
      onClose={onClose}
    >
      <div className="space-y-2.5">
        {reminders.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-dashed border-white/[0.12] bg-[var(--surface-inset)] px-4 py-8 text-center">
            <p className="text-[13.5px] font-medium text-[#CBD5E1]">No reminders yet</p>
            <p className="mt-1 text-[12px] text-[#64748B]">
              Say &ldquo;Netflix 649 every month&rdquo; or pick a future date when adding.
            </p>
          </div>
        ) : (
          reminders.map((r) => {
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
                        borderColor: 'var(--accent-bright)',
                        boxShadow: '0 0 0 1px var(--accent-ring)',
                      }
                    : undefined
                }
                className={`rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-3 transition-opacity ${
                  r.paused ? 'opacity-55' : 'opacity-100'
                } ${isHighlighted ? 'animate-entry-highlight' : ''}`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onEditReminder(r)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-[18px]">
                      {getSmartEmoji(r.note, r.category)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <p className="truncate text-[14px] font-semibold text-white">{r.note}</p>
                        {isHighlighted && (
                          <span
                            className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-text)',
                            }}
                          >
                            Saved
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[var(--text-meta)] text-[#94A3B8]">
                        {formatReminderDateLabel(r.dueDate)} · {getRepeatLabel(r.repeat)}
                        {isOverdue ? (
                          <span className="text-[#FBBF24]"> · Overdue</span>
                        ) : null}
                        {r.paused ? ' · Paused' : ''}
                      </p>
                    </div>
                  </button>
                  <p className="shrink-0 text-[14.5px] font-semibold text-white tabular-nums">
                    {formatMoney(r.amount, currency, { compact: true })}
                  </p>
                </div>

                <div className="mt-2.5 flex items-center justify-end gap-1.5 border-t border-white/[0.06] pt-2">
                  <a
                    href={buildGoogleCalendarUrl(r, currency)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-white/[0.05] px-2.5 text-[11.5px] font-medium text-[#CBD5E1] hover:bg-white/[0.12] hover:text-white"
                    title="Add phone alarm in Google Calendar"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    <span>Calendar</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onTogglePause(r.id)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-white/[0.05] px-2.5 text-[11.5px] font-medium text-[#CBD5E1] hover:bg-white/[0.12] hover:text-white"
                  >
                    {r.paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                    <span>{r.paused ? 'Resume' : 'Pause'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(r.id)}
                    aria-label={`Delete ${r.note} reminder`}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.05] text-[#94A3B8] hover:bg-[#DC2626]/20 hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </SheetShell>
  );
}
