import { useRef } from 'react';
import { Bell, CalendarPlus, Pause, Play, Plus, Trash2, X } from 'lucide-react';
import { getSmartEmoji } from '../data/categories';
import { formatMoney } from '../lib/currencies';
import { buildGoogleCalendarUrl, formatReminderDateLabel, Reminder } from '../lib/reminders';

interface RemindersSheetProps {
  reminders: Reminder[];
  currency: string;
  onAddNew: () => void;
  onEditReminder: (reminder: Reminder) => void;
  onTogglePause: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function RemindersSheet({
  reminders,
  currency,
  onAddNew,
  onEditReminder,
  onTogglePause,
  onDelete,
  onClose,
}: RemindersSheetProps) {
  const swipeStartRef = useRef<{ x: number; y: number; canDismiss: boolean } | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>, forceAllow: boolean) => {
    if (e.touches.length !== 1) return;
    const atTop = (scrollBodyRef.current?.scrollTop ?? 0) <= 2;
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      canDismiss: forceAllow || atTop,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || !start.canDismiss || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (dy > 75 && Math.abs(dy) > Math.abs(dx) * 1.2) onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reminders"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 backdrop-blur-xs animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[85dvh] w-full max-w-[420px] flex-col overflow-hidden rounded-t-[28px] border border-white/[0.1] bg-[#11151E] shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="shrink-0 touch-none border-b border-white/[0.08] px-5 pb-3 pt-3"
          onTouchStart={(e) => handleTouchStart(e, true)}
          onTouchEnd={handleTouchEnd}
        >
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/[0.18]" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <Bell className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[16.5px] font-semibold text-white">Reminders</h2>
                <p className="text-[11.5px] text-[#94A3B8]">Future entries &amp; monthly bills</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onAddNew}
                style={{ backgroundColor: 'var(--accent)' }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold text-white hover:opacity-90 active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close reminders"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.12] hover:text-white"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={scrollBodyRef}
          onTouchStart={(e) => handleTouchStart(e, false)}
          onTouchEnd={handleTouchEnd}
          className="no-scrollbar flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-4"
        >
          {reminders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[#0B0E15] px-4 py-8 text-center">
              <p className="text-[13.5px] font-medium text-[#CBD5E1]">No reminders yet</p>
              <p className="mt-1 text-[12px] text-[#64748B]">
                Say &ldquo;Netflix 649 every month&rdquo; or pick a future date when adding.
              </p>
            </div>
          ) : (
            reminders.map((r) => (
              <div
                key={r.id}
                className={`rounded-2xl border border-white/[0.08] bg-[#0B0E15] px-3.5 py-3 transition-opacity ${
                  r.paused ? 'opacity-55' : 'opacity-100'
                }`}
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
                      <p className="truncate text-[14px] font-semibold text-white">{r.note}</p>
                      <p className="truncate text-[11.5px] text-[#94A3B8]">
                        {formatReminderDateLabel(r.dueDate)} · {r.repeat === 'monthly' ? 'Monthly' : 'Once'}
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
            ))
          )}
        </div>
      </div>
    </div>
  );
}
