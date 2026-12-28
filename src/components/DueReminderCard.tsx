import { useEffect, useState } from 'react';
import { Bell, Check, Pencil } from 'lucide-react';
import { getSmartEmoji } from '../data/categories';
import { formatGroupedNumberInput, formatMoney, getCurrencySpec } from '../lib/currencies';
import { getRepeatLabel, isRecurringRepeat, Reminder } from '../lib/reminders';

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
  const [digits, setDigits] = useState(String(Math.round(reminder.amount)));
  const [keepAsUsual, setKeepAsUsual] = useState(false);

  useEffect(() => {
    setEditingAmount(false);
    setDigits(String(Math.round(reminder.amount)));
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
      className="rounded-2xl border border-white/[0.1] bg-[#131823]/95 px-3.5 py-3 shadow-[0_8px_28px_rgba(0,0,0,0.35)] animate-fade-in"
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-[18px]"
            aria-hidden="true"
          >
            {getSmartEmoji(reminder.note, reminder.category)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-white">
              Add {reminder.note} today?
            </p>
            <p className="flex items-center gap-1.5 text-[11.5px] text-[#94A3B8]">
              <Bell className="h-3 w-3 shrink-0 text-[var(--accent-text)]" />
              <span className="tabular-nums">
                {formatMoney(reminder.amount, currency, { compact: true })}
              </span>
              <span>· {isRecurringRepeat(reminder.repeat) ? getRepeatLabel(reminder.repeat) : 'Reminder'}</span>
            </p>
          </div>
        </div>
      </div>

      {editingAmount ? (
        <form onSubmit={handleCustomSubmit} className="mt-2.5 space-y-2">
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-white/[0.14] bg-[#0B0E15] px-3 py-1.5 focus-within:border-[var(--accent-bright)]">
              <span className="text-[14px] font-medium text-[#94A3B8]">{spec.symbol}</span>
              <input
                type="text"
                inputMode="decimal"
                enterKeyHint="done"
                autoFocus
                aria-label="New amount"
                value={formatGroupedNumberInput(digits, currency)}
                onChange={(e) => setDigits(e.target.value.replace(/[^0-9.]/g, '').slice(0, 9))}
                className="min-w-0 flex-1 bg-transparent text-right text-[16px] font-semibold text-white tabular-nums focus:outline-none"
              />
            </div>
            <button
              type="submit"
              style={{ backgroundColor: 'var(--accent)' }}
              className="min-h-[38px] shrink-0 rounded-full px-4 text-[13px] font-semibold text-white hover:opacity-90 active:scale-95"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingAmount(false);
                setDigits(String(Math.round(reminder.amount)));
              }}
              className="min-h-[38px] shrink-0 rounded-full bg-white/[0.06] px-3 text-[12.5px] font-medium text-[#CBD5E1] hover:bg-white/[0.12]"
            >
              Cancel
            </button>
          </div>
          {isRecurringRepeat(reminder.repeat) && (
            <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[#CBD5E1]">
              <input
                type="checkbox"
                checked={keepAsUsual}
                onChange={(e) => setKeepAsUsual(e.target.checked)}
                className="h-4 w-4 rounded accent-[#F59E0B]"
              />
              <span>Save as new usual amount</span>
            </label>
          )}
        </form>
      ) : (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onConfirmAdd(reminder, reminder.amount, false)}
            style={{ backgroundColor: 'var(--accent)' }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold text-white hover:opacity-90 active:scale-95"
          >
            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>OK, add {formatMoney(reminder.amount, currency, { compact: true })}</span>
          </button>
          <button
            type="button"
            onClick={() => setEditingAmount(true)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-white/[0.08] px-3 text-[12.5px] font-medium text-[#E2E8F0] hover:bg-white/[0.14] active:scale-95"
          >
            <Pencil className="h-3 w-3" />
            <span>Change</span>
          </button>
          <button
            type="button"
            onClick={() => onSnoozeTomorrow(reminder)}
            className="min-h-[36px] rounded-full px-2.5 text-[12px] font-medium text-[#94A3B8] hover:bg-white/[0.06] hover:text-white"
          >
            Tomorrow
          </button>
          <button
            type="button"
            onClick={() => onSkip(reminder)}
            className="min-h-[36px] rounded-full px-2.5 text-[12px] font-medium text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#FB7185]"
          >
            Skip
          </button>
        </div>
      )}
    </section>
  );
}
