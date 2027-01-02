import { useEffect, useState } from 'react';
import { Bell, Check, Pencil } from 'lucide-react';
import { getSmartEmoji } from '../data/categories';
import { formatGroupedNumberInput, formatMoney, getCurrencySpec } from '../lib/currencies';
import { toLocalDateISO } from '../lib/parser';
import {
  formatReminderDateLabel,
  getRepeatLabel,
  isRecurringRepeat,
  Reminder,
} from '../lib/reminders';

interface DueReminderCardProps {
  reminder: Reminder;
  currency: string;
  onConfirmAdd: (reminder: Reminder, amount: number, keepAsUsual: boolean) => void;
  onSnoozeTomorrow: (reminder: Reminder) => void;
  onSkip: (reminder: Reminder) => void;
}

export function DueReminderCard({
  reminder,
  currency,
  onConfirmAdd,
  onSnoozeTomorrow,
  onSkip,
}: DueReminderCardProps) {
  const spec = getCurrencySpec(currency);
  const [editingAmount, setEditingAmount] = useState(false);
  const [digits, setDigits] = useState(String(reminder.amount));
  const [keepAsUsual, setKeepAsUsual] = useState(false);

  useEffect(() => {
    setEditingAmount(false);
    setDigits(String(reminder.amount));
    setKeepAsUsual(false);
  }, [reminder.id, reminder.amount, reminder.dueDate]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.abs(Number(digits));
    if (!Number.isFinite(val) || val <= 0) return;
    onConfirmAdd(reminder, val, keepAsUsual);
  };

  return (
    <section
      aria-label="Due reminder"
      className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-card)]/95 px-3 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.35)] animate-fade-in"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-ui"
            aria-hidden="true"
          >
            {getSmartEmoji(reminder.note, reminder.category)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-ui font-semibold text-ink-primary">
              {reminder.dueDate <= toLocalDateISO()
                ? `Add ${reminder.note} today?`
                : `Upcoming: ${reminder.note}`}
            </p>
            <p className="flex items-center gap-1.5 text-meta text-ink-muted">
              <Bell className="h-3 w-3 shrink-0 text-[var(--accent-text)]" />
              <span className="tabular-nums">
                {formatMoney(reminder.amount, currency, { compact: true })}
              </span>
              <span>
                ·{' '}
                {reminder.dueDate <= toLocalDateISO()
                  ? isRecurringRepeat(reminder.repeat)
                    ? getRepeatLabel(reminder.repeat)
                    : 'Reminder'
                  : formatReminderDateLabel(reminder.dueDate)}
              </span>
            </p>
          </div>
        </div>
        {!editingAmount && (
          <button
            type="button"
            onClick={() => onConfirmAdd(reminder, reminder.amount, false)}
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-text)',
              boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
            }}
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full px-3 text-meta font-semibold transition-all hover:brightness-110 active:scale-95"
          >
            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Add</span>
          </button>
        )}
      </div>

      {editingAmount ? (
        <form autoComplete="off" onSubmit={handleCustomSubmit} className="mt-2.5 space-y-2">
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-1.5 focus-within:border-[var(--accent-bright)]">
              <span className="text-ui font-medium text-ink-muted">{spec.symbol}</span>
              <input
                type="text"
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                spellCheck={false}
                autoFocus
                aria-label="New amount"
                value={formatGroupedNumberInput(digits, currency)}
                onChange={(e) => setDigits(e.target.value.replace(/[^0-9.]/g, '').slice(0, 9))}
                className="min-w-0 flex-1 bg-transparent text-right text-body font-semibold text-ink-primary tabular-nums focus:outline-none"
              />
            </div>
            <button
              type="submit"
              style={{ backgroundColor: 'var(--accent)' }}
              className="min-h-[38px] shrink-0 rounded-full px-4 text-meta font-semibold text-white hover:opacity-90 active:scale-95"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingAmount(false);
                setDigits(String(reminder.amount));
              }}
              className="min-h-[38px] shrink-0 rounded-full bg-white/[0.06] px-3 text-meta font-medium text-ink-secondary hover:bg-white/[0.12]"
            >
              Cancel
            </button>
          </div>
          {isRecurringRepeat(reminder.repeat) && (
            <div className="flex items-center justify-between gap-2 pt-0.5 text-meta text-ink-secondary">
              <span>Save as new usual amount</span>
              <button
                type="button"
                role="switch"
                aria-checked={keepAsUsual}
                aria-label="Save as new usual amount"
                onClick={() => setKeepAsUsual((v) => !v)}
                style={keepAsUsual ? { backgroundColor: 'var(--accent)' } : undefined}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                  keepAsUsual ? '' : 'bg-white/[0.16]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    keepAsUsual ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          )}
        </form>
      ) : (
        <div className="mt-1.5 flex items-center justify-end gap-1.5 border-t border-[var(--border-subtle)] pt-1.5">
          <button
            type="button"
            onClick={() => setEditingAmount(true)}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-white/[0.06] px-2.5 text-badge font-medium text-ink-secondary hover:bg-white/[0.12] hover:text-ink-primary active:scale-95"
          >
            <Pencil className="h-3 w-3" />
            <span>Change</span>
          </button>
          <button
            type="button"
            onClick={() => onSnoozeTomorrow(reminder)}
            className="min-h-[30px] rounded-full px-2.5 text-badge font-medium text-ink-muted hover:bg-white/[0.06] hover:text-ink-primary"
          >
            Tomorrow
          </button>
          <button
            type="button"
            onClick={() => onSkip(reminder)}
            className="min-h-[30px] rounded-full px-2.5 text-badge font-medium text-ink-muted hover:bg-white/[0.06] hover:text-[#FB7185]"
          >
            Skip
          </button>
        </div>
      )}
    </section>
  );
}
