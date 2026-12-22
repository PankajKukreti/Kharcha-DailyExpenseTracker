import { useEffect, useRef, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import {
  CategoryId,
  EXPENSE_CATEGORY_ORDER,
  getCategoryMeta,
  getSmartEmoji,
  PAYMENT_MODES,
  PaymentMode,
} from '../data/categories';
import { formatGroupedNumberInput, formatMoney, getCurrencySpec } from '../lib/currencies';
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
  const spec = getCurrencySpec(currency);
  const hasTypoWarning = typeof typicalAmount === 'number' && typicalAmount > 0;
  const hasExtraNotice = Boolean(parsed.hadExtraDetails);
  const [draft, setDraft] = useState<ParsedTransaction>(parsed);
  const [paused, setPaused] = useState(hasTypoWarning || hasExtraNotice || queueTotal > 1);
  const [keptSpokenAlias, setKeptSpokenAlias] = useState(false);
  const [editingField, setEditingField] = useState<'amount' | 'note' | null>(null);
  const [amountInput, setAmountInput] = useState(String(parsed.amount));
  const [noteInput, setNoteInput] = useState(parsed.note);
  const timerRef = useRef<number | null>(null);
  const swipeDownStartRef = useRef<{ x: number; y: number } | null>(null);
  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const noteInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(parsed);
    setAmountInput(String(parsed.amount));
    setNoteInput(parsed.note);
    setEditingField(null);
    setKeptSpokenAlias(false);
    setPaused(
      Boolean(typicalAmount && typicalAmount > 0) ||
        Boolean(parsed.hadExtraDetails) ||
        queueTotal > 1
    );
  }, [parsed, queueTotal, typicalAmount]);

  useEffect(() => {
    if (editingField === 'amount') {
      const el = amountInputRef.current;
      if (el) {
        el.focus();
        el.select();
      }
    } else if (editingField === 'note') {
      const el = noteInputRef.current;
      if (el) {
        el.focus();
        el.select();
      }
    }
  }, [editingField]);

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

  const meta = getCategoryMeta(draft.category === 'Income' ? 'Other' : draft.category);

  const commitInlineAmount = (raw: string): ParsedTransaction => {
    const cleaned = Number(raw);
    if (Number.isFinite(cleaned) && cleaned > 0) {
      const next = { ...draft, amount: cleaned };
      setDraft(next);
      setAmountInput(String(cleaned));
      return next;
    }
    setAmountInput(String(draft.amount));
    return draft;
  };

  const commitInlineNote = (raw: string): ParsedTransaction => {
    const cleaned = raw.trim().slice(0, 60);
    if (cleaned) {
      const next = { ...draft, note: cleaned };
      setDraft(next);
      setNoteInput(cleaned);
      return next;
    }
    setNoteInput(draft.note);
    return draft;
  };

  const handleSave = () => {
    let finalEntry = draft;
    if (editingField === 'amount') {
      finalEntry = commitInlineAmount(amountInput);
    } else if (editingField === 'note') {
      finalEntry = commitInlineNote(noteInput);
    }
    setEditingField(null);
    onConfirm(finalEntry);
  };

  const pauseAndCycleMode = () => {
    setPaused(true);
    const idx = draft.paymentMode ? PAYMENT_MODES.indexOf(draft.paymentMode) : -1;
    const next: PaymentMode = PAYMENT_MODES[(idx + 1) % PAYMENT_MODES.length];
    setDraft((prev) => ({ ...prev, paymentMode: next }));
  };

  const quickCategories: readonly CategoryId[] = EXPENSE_CATEGORY_ORDER;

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
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          swipeDownStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          const start = swipeDownStartRef.current;
          swipeDownStartRef.current = null;
          if (!start || e.changedTouches.length !== 1) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (dy > 80 && Math.abs(dy) > Math.abs(dx) * 1.25) {
            onCancel();
          }
        }}
      >
        {/* 3-second auto-save countdown bar */}
        <div className="h-1 w-full bg-white/[0.08]">
          <div
            key={`${parsed.rawText}-${queueIndex}-${paused ? 'paused' : 'run'}`}
            style={{ backgroundColor: 'var(--accent-bright)' }}
            className={`h-full ${paused ? 'w-full opacity-40' : 'animate-countdown-shrink'}`}
          />
        </div>
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/[0.16]" aria-hidden="true" />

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
                  const nextNote = draft.aliasMatch?.spoken ?? draft.note;
                  setNoteInput(nextNote);
                  setDraft((prev) => ({
                    ...prev,
                    note: nextNote,
                  }));
                }}
                className="shrink-0 font-semibold text-white underline-offset-2 hover:underline"
              >
                Keep &ldquo;{draft.aliasMatch.spoken}&rdquo;
              </button>
            </div>
          )}

          {draft.category === 'Other' && (
            <p className="mb-2.5 text-[12px] text-[#94A3B8]">
              Tap <strong className="text-white">✨ Other</strong> below if you&apos;d like to pick a category.
            </p>
          )}

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium text-[#94A3B8]">
                {queueTotal > 1 ? `Entry ${queueIndex + 1} of ${queueTotal} · ` : ''}
                {paused
                  ? hasTypoWarning
                    ? 'Double-check · tap Save or Edit'
                    : editingField
                      ? 'Press Done or Save'
                      : 'Tap amount or name to edit'
                  : 'Saving in 3s · tap amount to edit'}
              </p>

              {/* Inline tap-to-edit amount & note */}
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {editingField === 'amount' ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSave();
                    }}
                    className="inline-flex items-center rounded-xl border border-[var(--accent-bright)] bg-[#0B0E15] px-2.5 py-1"
                  >
                    <span className="mr-1 text-[20px] font-semibold text-[#94A3B8]">
                      {spec.symbol}
                    </span>
                    <input
                      ref={amountInputRef}
                      type="text"
                      inputMode="decimal"
                      enterKeyHint="done"
                      aria-label="Edit amount"
                      value={formatGroupedNumberInput(amountInput, currency)}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                        setAmountInput(cleaned);
                        const num = Number(cleaned);
                        if (Number.isFinite(num) && num > 0) {
                          setDraft((prev) => ({ ...prev, amount: num }));
                        }
                      }}
                      onBlur={() => {
                        commitInlineAmount(amountInput);
                        setEditingField(null);
                      }}
                      className="w-[104px] bg-transparent text-[26px] font-bold leading-none text-white tabular-nums focus:outline-none"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    aria-label="Tap to edit amount"
                    onClick={() => {
                      setPaused(true);
                      setAmountInput(String(draft.amount));
                      setEditingField('amount');
                    }}
                    className="rounded-lg border-b border-dashed border-white/25 pb-0.5 text-[32px] font-bold leading-none tracking-[-0.03em] text-white tabular-nums transition-colors hover:border-white/60"
                  >
                    {formatMoney(Math.abs(draft.amount), currency, {
                      compact: true,
                    })}
                  </button>
                )}

                {editingField === 'note' ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitInlineNote(noteInput);
                      setEditingField(null);
                    }}
                    className="min-w-0 flex-1"
                  >
                    <input
                      ref={noteInputRef}
                      type="text"
                      maxLength={60}
                      enterKeyHint="done"
                      aria-label="Edit item name"
                      value={noteInput}
                      onChange={(e) => {
                        setNoteInput(e.target.value);
                      }}
                      onBlur={() => {
                        commitInlineNote(noteInput);
                        setEditingField(null);
                      }}
                      className="w-full rounded-xl border border-[var(--accent-bright)] bg-[#0B0E15] px-2.5 py-1.5 text-[15px] font-medium text-white focus:outline-none"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    aria-label="Tap to edit item name"
                    onClick={() => {
                      setPaused(true);
                      setNoteInput(draft.note);
                      setEditingField('note');
                    }}
                    className="min-w-0 truncate rounded-lg border-b border-dashed border-white/20 pb-0.5 text-[15px] font-medium text-[#CBD5E1] transition-colors hover:border-white/50 hover:text-white"
                  >
                    {draft.note}
                  </button>
                )}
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

          {/* Large tap target adjustment controls (100% expense-only) */}
          <div className="mt-4 flex flex-wrap gap-2">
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
              <span aria-hidden="true">{getSmartEmoji(draft.note, draft.category)}</span>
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
              onClick={handleSave}
              style={{ backgroundColor: 'var(--accent)' }}
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl px-4 text-[15px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Check className="h-4.5 w-4.5 stroke-[2.5]" />
              <span>{queueTotal > 1 && queueIndex + 1 < queueTotal ? 'Save & next' : 'Save now'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPaused(true);
                const latest = editingField === 'amount' ? commitInlineAmount(amountInput) : editingField === 'note' ? commitInlineNote(noteInput) : draft;
                onEditFull(latest);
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
