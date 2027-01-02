import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, Pencil, X } from 'lucide-react';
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
import { useBodyScrollLock } from '../lib/useBodyScrollLock';
import { OptionPickerList, PickerOption } from './OptionPickerSheet';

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
  const [draft, setDraft] = useState<ParsedTransaction>(parsed);
  const [paused, setPaused] = useState(hasTypoWarning || queueTotal > 1);
  const [keptSpokenAlias, setKeptSpokenAlias] = useState(false);
  const [editingField, setEditingField] = useState<'amount' | 'note' | null>(null);
  const [openPicker, setOpenPicker] = useState<'category' | 'payment' | null>(null);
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
    setOpenPicker(null);
    setKeptSpokenAlias(false);
    setPaused(Boolean(typicalAmount && typicalAmount > 0) || queueTotal > 1);
  }, [parsed, queueTotal, typicalAmount]);

  useBodyScrollLock(true);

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

  const categoryOptions = useMemo<ReadonlyArray<PickerOption<CategoryId>>>(
    () =>
      [...EXPENSE_CATEGORY_ORDER]
        .sort((a, b) => {
          if (a === 'Other') return 1;
          if (b === 'Other') return -1;
          return getCategoryMeta(a).label.localeCompare(getCategoryMeta(b).label);
        })
        .map((id) => {
          const c = getCategoryMeta(id);
          return { value: id, label: c.label, leading: c.emoji };
        }),
    []
  );

  const paymentOptions = useMemo<ReadonlyArray<PickerOption<PaymentMode | ''>>>(
    () => [
      { value: '', label: 'Not set' },
      ...PAYMENT_MODES.map((mode) => ({ value: mode, label: mode })),
    ],
    []
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirm voice entry"
      className="fixed inset-0 z-50 flex items-end justify-center touch-none overscroll-none bg-black/55 backdrop-blur-[2px] animate-fade-in"
      onClick={onCancel}
    >
      <div
        className="animate-sheet-up relative w-full max-w-[min(540px,100vw)] overflow-hidden rounded-t-[var(--radius-sheet)] border-x border-t border-[var(--border-subtle)] bg-[var(--surface-sheet)] pb-[max(20px,env(safe-area-inset-bottom))] shadow-[0_-18px_60px_rgba(0,0,0,0.65)] sm:max-w-[500px] lg:max-w-[540px]"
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
        {/* Auto-save countdown bar */}
        <div className="h-1 w-full bg-white/[0.08]">
          <div
            key={`${parsed.rawText}-${queueIndex}-${paused ? 'paused' : 'run'}`}
            style={{ backgroundColor: 'var(--accent-bright)' }}
            className={`h-full ${paused ? 'w-full opacity-35' : 'animate-countdown-shrink'}`}
          />
        </div>
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/[0.16]" aria-hidden="true" />

        <div className="px-4 pt-3 sm:px-5">
          {openPicker ? (
            <div className="animate-slide-from-right max-h-[68dvh] overflow-y-auto no-scrollbar pb-2">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenPicker(null)}
                    aria-label="Back to confirmation"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-primary hover:bg-white/[0.12] active:scale-95"
                  >
                    <ChevronLeft className="h-[18px] w-[18px]" />
                  </button>
                  <h3 className="text-title font-semibold text-ink-primary">
                    {openPicker === 'category' ? 'Category' : 'Payment mode'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenPicker(null)}
                  aria-label="Close picker"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-muted hover:bg-white/[0.12] hover:text-ink-primary"
                >
                  <X className="h-[18px] w-[18px]" />
                </button>
              </div>
              {openPicker === 'category' ? (
                <OptionPickerList
                  ariaLabel="Category"
                  options={categoryOptions}
                  selectedValue={draft.category === 'Income' ? 'Other' : draft.category}
                  onSelect={(val) => {
                    setDraft((prev) => ({ ...prev, category: val }));
                    setOpenPicker(null);
                  }}
                />
              ) : (
                <OptionPickerList
                  ariaLabel="Payment mode"
                  options={paymentOptions}
                  selectedValue={draft.paymentMode ?? ''}
                  onSelect={(val) => {
                    setDraft((prev) => ({
                      ...prev,
                      paymentMode: val === '' ? undefined : val,
                    }));
                    setOpenPicker(null);
                  }}
                />
              )}
            </div>
          ) : (
          <>
          {/* 1. IMPORTANT DATA FIRST: Amount + Item name */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-2.5">
              {editingField === 'amount' ? (
                <form
                  autoComplete="off"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSave();
                  }}
                  className="inline-flex items-center rounded-xl border border-[var(--accent-bright)] bg-[var(--surface-inset)] px-2.5 py-1"
                >
                  <span className="mr-1 text-title font-semibold text-ink-muted">
                    {spec.symbol}
                  </span>
                  <input
                    ref={amountInputRef}
                    type="text"
                    inputMode="decimal"
                    enterKeyHint="done"
                    autoComplete="off"
                    spellCheck={false}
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
                    className="w-[116px] bg-transparent text-[clamp(1.4rem,5vw,1.7rem)] font-bold leading-none text-ink-primary tabular-nums focus:outline-none"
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
                  className="rounded-lg border-b border-dashed border-white/25 pb-0.5 text-hero font-bold leading-none tracking-[-0.03em] text-ink-primary tabular-nums transition-colors duration-300 ease-in-out hover:border-white/60"
                >
                  {formatMoney(Math.abs(draft.amount), currency, { compact: true })}
                </button>
              )}

              {editingField === 'note' ? (
                <form
                  autoComplete="off"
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
                    autoComplete="off"
                    spellCheck={false}
                    aria-label="Edit item name"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    onBlur={() => {
                      commitInlineNote(noteInput);
                      setEditingField(null);
                    }}
                    className="w-full rounded-xl border border-[var(--accent-bright)] bg-[var(--surface-inset)] px-2.5 py-1.5 text-body font-medium text-ink-primary focus:outline-none"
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
                  className="min-w-0 truncate rounded-lg border-b border-dashed border-white/20 pb-0.5 text-title font-medium text-ink-secondary transition-colors duration-300 ease-in-out hover:border-white/50 hover:text-ink-primary"
                >
                  {draft.note}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label="Cancel entry"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-ink-muted hover:bg-white/[0.12] hover:text-ink-primary"
            >
              <X className="h-[18px] w-[18px]" />
            </button>
          </div>

          {/* 2. Category, Date & Payment Mode immediately below (direct pickers — no blind cycling) */}
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPaused(true);
                setOpenPicker('category');
              }}
              aria-haspopup="listbox"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/[0.08] px-3.5 text-meta font-medium text-ink-primary hover:bg-white/[0.14]"
            >
              <span aria-hidden="true">{getSmartEmoji(draft.note, draft.category)}</span>
              <span>{meta.label}</span>
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            </button>

            <span className="inline-flex min-h-[38px] items-center rounded-full bg-white/[0.06] px-3.5 text-meta font-medium text-ink-secondary">
              {formatReadableDate(draft.date)}
            </span>

            <button
              type="button"
              onClick={() => {
                setPaused(true);
                setOpenPicker('payment');
              }}
              aria-haspopup="listbox"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-white/[0.06] px-3.5 text-meta font-medium text-ink-muted hover:bg-white/[0.14] hover:text-ink-primary"
            >
              <span>{draft.paymentMode ?? 'Payment mode'}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
            </button>
          </div>
          {draft.memo && (
            <p className="mt-2 truncate px-0.5 text-meta text-ink-secondary">
              Note: <span className="text-ink-primary">{draft.memo}</span>
            </p>
          )}

          {/* 3. Primary Actions */}
          <div className="mt-3.5 grid grid-cols-[1fr_auto_auto] gap-2">
            <button
              type="button"
              onClick={handleSave}
              style={{ backgroundColor: 'var(--accent)' }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] px-4 text-body font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Check className="h-4 w-4 stroke-[2.5]" />
              <span>{queueTotal > 1 && queueIndex + 1 < queueTotal ? 'Save & next' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPaused(true);
                const latest =
                  editingField === 'amount'
                    ? commitInlineAmount(amountInput)
                    : editingField === 'note'
                      ? commitInlineNote(noteInput)
                      : draft;
                onEditFull(latest);
              }}
              aria-label="Edit details manually"
              className="flex h-[48px] items-center justify-center gap-1.5 rounded-[14px] bg-white/[0.08] px-4 text-ui font-medium text-ink-secondary hover:bg-white/[0.14] hover:text-ink-primary"
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="flex h-[48px] items-center justify-center rounded-[14px] bg-white/[0.06] px-4 text-ui font-medium text-ink-muted hover:bg-white/[0.12] hover:text-ink-primary"
            >
              {queueTotal > 1 ? 'Skip' : 'Cancel'}
            </button>
          </div>

          {/* 4. Secondary info quietly BELOW buttons (only when relevant) */}
          {(hasTypoWarning || (draft.aliasMatch && !keptSpokenAlias) || queueTotal > 1) && (
            <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-2.5 text-meta text-ink-muted">
              {hasTypoWarning && (
                <p className="text-[#FDE68A]">
                  Usually {formatMoney(typicalAmount!, currency, { compact: true })} — please double-check.
                </p>
              )}
              {draft.aliasMatch && !keptSpokenAlias && (
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    Matched &ldquo;{draft.aliasMatch.spoken}&rdquo; &rarr; {draft.aliasMatch.canonical}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPaused(true);
                      setKeptSpokenAlias(true);
                      const nextNote = draft.aliasMatch?.spoken ?? draft.note;
                      setNoteInput(nextNote);
                      setDraft((prev) => ({ ...prev, note: nextNote }));
                    }}
                    className="shrink-0 font-medium text-ink-secondary underline-offset-2 hover:text-ink-primary hover:underline"
                  >
                    Keep &ldquo;{draft.aliasMatch.spoken}&rdquo;
                  </button>
                </div>
              )}
              {queueTotal > 1 && (
                <p className="tabular-nums">
                  Entry {queueIndex + 1} of {queueTotal}
                </p>
              )}
            </div>
          )}
          </>
          )}
        </div>
      </div>
    </div>
  );
}
