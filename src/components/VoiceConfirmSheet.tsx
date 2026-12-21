import { useEffect, useRef, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import {
  CategoryId,
  EXPENSE_CATEGORY_ORDER,
  getCategoryMeta,
  PAYMENT_MODES,
  PaymentMode,
} from '../data/categories';
import { formatMoney } from '../lib/currencies';
import { formatReadableDate, ParsedTransaction } from '../lib/parser';

interface VoiceConfirmSheetProps {
  parsed: ParsedTransaction;
  currency: string;
  typicalAmount?: number | null;
  queueIndex?: number;
  queueTotal?: number;
  onConfirm: (entry: ParsedTransaction) => void;
  onEditFull: (entry: ParsedTransaction) => void;
  onCancel: () => void;
}

const AUTO_SAVE_MS = 3000;

export function VoiceConfirmSheet({
  parsed,
  currency,
  typicalAmount,
  queueIndex = 0,
  queueTotal = 1,
  onConfirm,
  onEditFull,
  onCancel,
}: VoiceConfirmSheetProps) {
  const hasTypoWarning = typeof typicalAmount === 'number' && typicalAmount > 0;
  const hasExtraNotice = Boolean(parsed.hadExtraDetails);
  const [draft, setDraft] = useState<ParsedTransaction>(parsed);
  const [paused, setPaused] = useState(hasTypoWarning || hasExtraNotice || queueTotal > 1);
  const [keptSpokenAlias, setKeptSpokenAlias] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraft(parsed);
    setKeptSpokenAlias(false);
    setPaused(
      Boolean(typicalAmount && typicalAmount > 0) ||
        Boolean(parsed.hadExtraDetails) ||
        queueTotal > 1
    );
  }, [parsed, queueTotal, typicalAmount]);

  useEffect(() => {
    if (paused) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onConfirm(draft);
    }, AUTO_SAVE_MS);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [paused, draft, onConfirm]);

  const meta = getCategoryMeta(draft.category);
  const isIncome = draft.type === 'income';

  const pauseAndCycleType = () => {
    setPaused(true);
    setDraft((prev) => ({
      ...prev,
      type: prev.type === 'income' ? 'expense' : 'income',
      category: prev.type === 'income' ? 'Other' : 'Income',
    }));
  };

  const pauseAndCycleMode = () => {
    setPaused(true);
    const idx = draft.paymentMode ? PAYMENT_MODES.indexOf(draft.paymentMode) : -1;
    const next: PaymentMode = PAYMENT_MODES[(idx + 1) % PAYMENT_MODES.length];
    setDraft((prev) => ({ ...prev, paymentMode: next }));
  };

  const quickCategories: readonly CategoryId[] = isIncome
    ? ['Income', 'Other']
    : EXPENSE_CATEGORY_ORDER;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirm voice entry"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] animate-fade-in"
      onClick={onCancel}
    >
      <div
        className="animate-sheet-up relative w-full max-w-[460px] overflow-hidden rounded-t-[28px] border border-white/[0.1] bg-[#131720] pb-[max(20px,env(safe-area-inset-bottom))] shadow-[0_-18px_60px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 3-second auto-save countdown bar */}
        <div className="h-1 w-full bg-white/[0.08]">
          <div
            key={`${parsed.rawText}-${queueIndex}-${paused ? 'paused' : 'run'}`}
            style={{ backgroundColor: isIncome ? '#10B981' : 'var(--accent-bright)' }}
            className={`h-full ${paused ? 'w-full opacity-40' : 'animate-countdown-shrink'}`}
          />
        </div>

        <div className="px-5 pt-4">
          {hasTypoWarning && (
            <div className="mb-3 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-3.5 py-2 text-[12.5px] font-medium text-[#FDE68A]">
              Unusually high — usually {formatMoney(typicalAmount!, currency, { compact: true })}. Double-check before saving.
            </div>
          )}

          {hasExtraNotice && (
            <div className="mb-3 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3.5 py-2 text-[12.5px] text-[#CBD5E1]">
              Saved item &amp; amount only — extra notes &amp; reminders aren&apos;t supported yet.
            </div>
          )}

          {draft.aliasMatch && !keptSpokenAlias && (
            <div
              className="mb-3 flex items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-[12px]"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <span className="truncate">
                Matched &ldquo;{draft.aliasMatch.spoken}&rdquo; &rarr; <strong>{draft.aliasMatch.canonical}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setPaused(true);
                  setKeptSpokenAlias(true);
                  setDraft((prev) => ({
                    ...prev,
                    note: prev.aliasMatch?.spoken ?? prev.note,
                  }));
                }}
                className="shrink-0 font-semibold text-white underline-offset-2 hover:underline"
              >
                Keep &ldquo;{draft.aliasMatch.spoken}&rdquo;
              </button>
            </div>
          )}

          {!isIncome && draft.category === 'Other' && (
            <p className="mb-2.5 text-[12px] text-[#94A3B8]">
              Tap <strong className="text-white">✨ Other</strong> below if you&apos;d like to pick a category.
            </p>
          )}

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-[#94A3B8]">
                {queueTotal > 1 ? `Entry ${queueIndex + 1} of ${queueTotal} · ` : ''}
                {paused
                  ? hasTypoWarning
                    ? 'Double-check · tap Save or Edit'
                    : 'Tap Save when ready'
                  : 'Saving automatically in 3s…'}
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  className={`text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums ${
                    isIncome ? 'text-[#34D399]' : 'text-white'
                  }`}
                >
                  {formatMoney(draft.amount, currency, {
                    compact: true,
                    signed: isIncome,
                  })}
                </span>
                <span className="truncate text-[15px] font-medium text-[#CBD5E1]">
                  {draft.note}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label="Cancel entry"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.12] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Large tap target adjustment controls */}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={pauseAndCycleType}
              className={`min-h-[40px] rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
                isIncome
                  ? 'bg-[#10B981]/20 text-[#6EE7B7] ring-1 ring-[#34D399]/40'
                  : 'bg-[#F97316]/20 text-[#FDBA74] ring-1 ring-[#FB923C]/40'
              }`}
            >
              {isIncome ? 'Income' : 'Expense'}
            </button>

            <button
              type="button"
              onClick={() => {
                setPaused(true);
                const nextIdx =
                  (quickCategories.indexOf(draft.category) + 1) % quickCategories.length;
                setDraft((prev) => ({ ...prev, category: quickCategories[nextIdx] }));
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/[0.08] px-3.5 text-[13px] font-medium text-[#F1F5F9] hover:bg-white/[0.14]"
            >
              <span aria-hidden="true">{meta.emoji}</span>
              <span>{meta.label}</span>
            </button>

            <button
              type="button"
              onClick={pauseAndCycleMode}
              className="min-h-[40px] rounded-full bg-white/[0.08] px-3.5 text-[13px] font-medium text-[#CBD5E1] hover:bg-white/[0.14]"
            >
              {draft.paymentMode ?? 'Payment mode'}
            </button>

            <span className="inline-flex min-h-[40px] items-center rounded-full bg-white/[0.05] px-3.5 text-[13px] text-[#94A3B8]">
              {formatReadableDate(draft.date)}
            </span>
          </div>

          {/* Primary Actions */}
          <div className="mt-5 grid grid-cols-[1fr_auto_auto] gap-2.5">
            <button
              type="button"
              onClick={() => onConfirm(draft)}
              style={{ backgroundColor: isIncome ? '#059669' : 'var(--accent)' }}
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl px-4 text-[15px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Check className="h-4.5 w-4.5 stroke-[2.5]" />
              <span>{queueTotal > 1 && queueIndex + 1 < queueTotal ? 'Save & next' : 'Save now'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPaused(true);
                onEditFull(draft);
              }}
              aria-label="Edit details manually"
              className="flex h-[50px] items-center justify-center gap-1.5 rounded-2xl bg-white/[0.08] px-4 text-[14px] font-medium text-[#E2E8F0] hover:bg-white/[0.14]"
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="flex h-[50px] items-center justify-center rounded-2xl bg-white/[0.06] px-4 text-[14px] font-medium text-[#94A3B8] hover:bg-white/[0.12] hover:text-white"
            >
              {queueTotal > 1 ? 'Skip' : 'Cancel'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
