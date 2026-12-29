import { useMemo, useRef, useState } from 'react';
import { Calendar, Delete, Pencil, Repeat, Trash2, X } from 'lucide-react';
import {
  CategoryId,
  EXPENSE_CATEGORY_ORDER,
  getCategoryMeta,
  getSmartEmoji,
  TransactionType,
} from '../data/categories';
import { getAmountOptions } from '../data/catalog';
import { formatGroupedNumberInput, formatMoney, getCurrencySpec } from '../lib/currencies';
import { triggerHaptic } from '../lib/haptics';
import {
  formatReadableDate,
  formatReadableDateTime,
  getRememberedSuggestions,
  inferCategoryAndAlias,
  toLocalDateISO,
} from '../lib/parser';
import { AppLanguage, t } from '../lib/i18n';
import { getRecentPriceForItem, Transaction } from '../lib/store';
import {
  getDayOfMonthFromISO,
  isRecurringRepeat,
  Reminder,
  REMINDER_REPEAT_OPTIONS,
  ReminderRepeat,
} from '../lib/reminders';

interface ManualEntryDrawerProps {
  currency: string;
  language?: AppLanguage;
  askWhenUnsure?: boolean;
  selectedInterests?: string[];
  transactions: Transaction[];
  customQuickItems: Record<string, string[]>;
  initialEntry?: Partial<Transaction> & { id?: string };
  initialReminder?: Reminder | null;
  forceReminderMode?: boolean;
  onSave: (payload: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => void;
  onAddAgainToday?: (payload: Omit<Transaction, 'id' | 'createdAt'>) => void;
  frequentItems?: ReadonlyArray<{
    note: string;
    amount: number;
    category: CategoryId;
    paymentMode?: Transaction['paymentMode'];
  }>;
  onQuickRepeat?: (item: {
    note: string;
    amount: number;
    category: CategoryId;
    paymentMode?: Transaction['paymentMode'];
  }) => void;
  onSaveReminder?: (
    payload: Omit<Reminder, 'id' | 'createdAt'>,
    existingReminderId?: string
  ) => void;
  onDelete?: (id: string) => void;
  onDeleteReminder?: (id: string) => void;
  onClose: () => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '00'] as const;

function formatInitialAmount(amount?: number): string {
  if (!amount || !Number.isFinite(amount) || amount <= 0) return '';
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0+$/, '');
}

function sanitizeAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx === -1) return cleaned.slice(0, 9);
  const intPart = cleaned.slice(0, dotIdx).slice(0, 7) || '0';
  const decPart = cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2);
  return `${intPart}.${decPart}`;
}

export function ManualEntryDrawer({
  currency,
  language = 'en',
  askWhenUnsure = true,
  transactions,
  customQuickItems,
  initialEntry,
  initialReminder = null,
  forceReminderMode = false,
  onSave,
  onAddAgainToday,
  frequentItems = [],
  onQuickRepeat,
  onSaveReminder,
  onDelete,
  onDeleteReminder,
  onClose,
}: ManualEntryDrawerProps) {
  const spec = getCurrencySpec(currency);
  const isEditingReminder = Boolean(initialReminder?.id);
  const isEditing = Boolean(initialEntry?.id) || isEditingReminder;
  const entryType: TransactionType = isEditing ? initialEntry?.type ?? 'expense' : 'expense';
  const isIncomeEntry = entryType === 'income';

  const [digits, setDigits] = useState(
    formatInitialAmount(initialReminder?.amount ?? initialEntry?.amount)
  );
  const [category, setCategory] = useState<CategoryId>(
    initialReminder?.category ?? initialEntry?.category ?? (isIncomeEntry ? 'Income' : 'Food')
  );
  const [categoryManuallyPicked, setCategoryManuallyPicked] = useState(isEditing);
  const [date, setDate] = useState(
    initialReminder?.dueDate ?? initialEntry?.date ?? toLocalDateISO()
  );
  const [repeat, setRepeat] = useState<ReminderRepeat>(
    initialReminder?.repeat ?? 'once'
  );
  const [note, setNote] = useState(initialReminder?.note ?? initialEntry?.note ?? '');
  const [noteFocused, setNoteFocused] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aliasDismissed, setAliasDismissed] = useState(false);

  const swipeDownStartRef = useRef<{ x: number; y: number } | null>(null);
  const backspaceHoldRef = useRef<number | null>(null);
  const backspaceClearedRef = useRef(false);

  const todayISO = toLocalDateISO();

  const visibleCategories = useMemo(() => {
    if (isIncomeEntry) {
      return [getCategoryMeta('Income')];
    }
    return EXPENSE_CATEGORY_ORDER.map((id) => getCategoryMeta(id));
  }, [isIncomeEntry]);

  const dateDisplay = useMemo(() => {
    const [y, m, d] = (date || todayISO).split('-').map(Number);
    if (!y || !m || !d) return date || todayISO;
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [date, todayISO]);

  const typedSuggestions = useMemo(() => {
    if (!noteFocused || !note.trim() || isIncomeEntry) return [];
    return getRememberedSuggestions(note, transactions, customQuickItems, 5);
  }, [customQuickItems, isIncomeEntry, note, noteFocused, transactions]);

  const inferredCategoryMeta = useMemo(() => {
    if (isIncomeEntry || !note.trim()) return { category: null as CategoryId | null, aliasMatch: undefined };
    return inferCategoryAndAlias(note, currency, transactions);
  }, [currency, isIncomeEntry, note, transactions]);

  const isUnsureCategory =
    askWhenUnsure &&
    !isEditing &&
    !isIncomeEntry &&
    !categoryManuallyPicked &&
    note.trim().length >= 3 &&
    inferredCategoryMeta.category === null;

  const aliasInfo = useMemo(() => {
    if (isIncomeEntry || aliasDismissed || !note.trim()) return undefined;
    if (
      inferredCategoryMeta.aliasMatch &&
      inferredCategoryMeta.aliasMatch.canonical.toLowerCase() !== note.trim().toLowerCase()
    ) {
      return inferredCategoryMeta.aliasMatch;
    }
    return undefined;
  }, [aliasDismissed, inferredCategoryMeta, isIncomeEntry, note]);

  const quickPriceOptions = useMemo(() => {
    if (isEditing || isIncomeEntry || !note.trim()) return [];
    const trimmed = note.trim();
    const lastPrice =
      getRecentPriceForItem(transactions, trimmed) ??
      (aliasInfo ? getRecentPriceForItem(transactions, aliasInfo.canonical) : null);
    if (lastPrice === null) {
      const inferred = inferCategoryAndAlias(trimmed, currency, transactions);
      if (!inferred.category) return [];
    }
    return getAmountOptions(lastPrice, aliasInfo?.canonical ?? trimmed);
  }, [aliasInfo, currency, isEditing, isIncomeEntry, note, transactions]);

  const applyNoteAndAutoCategory = (nextNote: string) => {
    setNote(nextNote);
    setAliasDismissed(false);
    if (!isIncomeEntry && !categoryManuallyPicked) {
      const inferred = inferCategoryAndAlias(nextNote, currency, transactions);
      if (inferred.category) {
        setCategory(inferred.category);
      }
    }
  };

  const handleKeyPress = (key: (typeof KEYPAD_KEYS)[number]) => {
    setErrorMsg(null);
    setDigits((prev) => {
      if (key === '.') {
        if (prev.includes('.')) return prev;
        return prev ? `${prev}.` : '0.';
      }
      if (prev.includes('.')) {
        const [, dec = ''] = prev.split('.');
        if (dec.length >= 2) return prev;
        const append = key === '00' ? '00'.slice(0, 2 - dec.length) : key;
        return `${prev}${append}`;
      }
      if (prev.length >= 9) return prev;
      if (!prev && (key === '0' || key === '00')) return prev;
      if (prev === '0') return key === '0' || key === '00' ? '0' : key;
      return (prev + key).slice(0, 9);
    });
  };

  const handleBackspace = () => {
    setErrorMsg(null);
    setDigits((prev) => prev.slice(0, -1));
  };

  const clearBackspaceTimer = () => {
    if (backspaceHoldRef.current !== null) {
      window.clearTimeout(backspaceHoldRef.current);
      backspaceHoldRef.current = null;
    }
  };

  const handleBackspacePointerDown = () => {
    if (!digits) return;
    backspaceClearedRef.current = false;
    clearBackspaceTimer();
    backspaceHoldRef.current = window.setTimeout(() => {
      backspaceHoldRef.current = null;
      backspaceClearedRef.current = true;
      setErrorMsg(null);
      setDigits('');
      triggerHaptic(18);
    }, 450);
  };

  const handleBackspacePointerUp = () => {
    clearBackspaceTimer();
    if (!backspaceClearedRef.current) {
      handleBackspace();
    }
    backspaceClearedRef.current = false;
  };

  const isFutureDate = Boolean(date && date > todayISO);
  const willSaveAsReminder =
    !isIncomeEntry &&
    Boolean(onSaveReminder) &&
    (isEditingReminder || forceReminderMode || isFutureDate || isRecurringRepeat(repeat));

  const parseFinalAmount = (): number | null => {
    const val = Math.round(Number(digits) * 100) / 100;
    if (!Number.isFinite(val) || val <= 0) {
      setErrorMsg(t(language, 'enterPositiveAmount'));
      return null;
    }
    return val;
  };

  const handleSubmit = () => {
    const finalAmount = parseFinalAmount();
    if (finalAmount === null) return;
    triggerHaptic(10);
    const cleanNote = note.trim() || (isIncomeEntry ? 'Income' : getCategoryMeta(category).label);
    const chosenDate = date || todayISO;
    if (willSaveAsReminder && onSaveReminder) {
      onSaveReminder(
        {
          note: cleanNote.slice(0, 60),
          amount: finalAmount,
          category,
          dueDate: chosenDate,
          anchorDay: initialReminder?.anchorDay ?? getDayOfMonthFromISO(chosenDate),
          repeat,
          paused: initialReminder?.paused ?? false,
          lastHandledDate: initialReminder?.lastHandledDate,
        },
        initialReminder?.id
      );
      return;
    }
    onSave(
      {
        amount: finalAmount,
        type: entryType,
        category: isIncomeEntry ? 'Income' : category,
        paymentMode: initialEntry?.paymentMode,
        date: chosenDate,
        note: cleanNote.slice(0, 60),
      },
      initialEntry?.id
    );
  };

  const canDelete =
    (isEditing && onDelete && initialEntry?.id) ||
    (isEditingReminder && onDeleteReminder && initialReminder?.id);

  const handleDeleteClick = () => {
    if (isEditingReminder && initialReminder?.id && onDeleteReminder) {
      onDeleteReminder(initialReminder.id);
    } else if (initialEntry?.id && onDelete) {
      onDelete(initialEntry.id);
    }
  };

  const noteSection = (
    <div>
      {typedSuggestions.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {typedSuggestions.map((sug) => (
            <button
              key={sug}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applyNoteAndAutoCategory(sug);
              }}
              className="min-h-[30px] rounded-full bg-[#1E293B] px-3 text-meta font-medium transition-transform hover:bg-[#334155] active:scale-95"
              style={{ color: 'var(--accent-text)', boxShadow: '0 0 0 1px var(--accent-soft)' }}
            >
              {sug}
            </button>
          ))}
        </div>
      )}
      <input
        type="text"
        maxLength={60}
        value={note}
        onFocus={() => setNoteFocused(true)}
        onBlur={() => window.setTimeout(() => setNoteFocused(false), 120)}
        onChange={(e) => applyNoteAndAutoCategory(e.target.value)}
        placeholder={t(language, 'whatSpentOn')}
        aria-label="Short note"
        className="min-h-[44px] w-full rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4 text-body text-ink-primary placeholder:text-ink-muted focus:border-[var(--accent-bright)] focus:outline-none"
      />
      {aliasInfo && (
        <div
          className="mt-1.5 flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-meta"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          <span className="truncate">
            Matched &ldquo;{aliasInfo.spoken}&rdquo; &rarr; <strong>{aliasInfo.canonical}</strong>
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => applyNoteAndAutoCategory(aliasInfo.canonical)}
              className="font-semibold text-ink-primary underline-offset-2 hover:underline"
            >
              Use {aliasInfo.canonical}
            </button>
            <button
              type="button"
              onClick={() => setAliasDismissed(true)}
              className="text-ink-secondary hover:text-ink-primary"
            >
              Keep
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const amountAndPadSection = (
    <div>
      {quickPriceOptions.length > 0 && (
        <div className="mb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {quickPriceOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setDigits(formatInitialAmount(opt.value));
              }}
              style={
                opt.isLastPrice
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                      boxShadow: '0 0 0 1px var(--accent-ring)',
                    }
                  : undefined
              }
              className={`min-h-[32px] shrink-0 rounded-full px-3 text-meta font-semibold tabular-nums transition-all active:scale-95 ${
                opt.isLastPrice
                  ? 'hover:opacity-90'
                  : 'bg-white/[0.06] text-ink-secondary hover:bg-white/[0.12]'
              }`}
            >
              {formatMoney(opt.value, currency, { compact: true })}
              {opt.isLastPrice ? ' · last' : ''}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2 focus-within:border-[var(--accent-bright)]"
      >
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-title font-semibold text-ink-muted">
            {spec.symbol}
          </span>
          <input
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            aria-label="Amount"
            value={formatGroupedNumberInput(digits, currency)}
            placeholder="0"
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              setErrorMsg(null);
              setDigits(sanitizeAmountInput(e.target.value));
            }}
            className="min-w-0 flex-1 bg-transparent text-right text-[clamp(1.55rem,6vw,1.85rem)] font-bold tracking-[-0.02em] text-ink-primary tabular-nums placeholder:text-ink-muted/50 focus:outline-none"
          />
          <button
            type="button"
            onPointerDown={handleBackspacePointerDown}
            onPointerUp={handleBackspacePointerUp}
            onPointerLeave={clearBackspaceTimer}
            onPointerCancel={clearBackspaceTimer}
            onContextMenu={(e) => e.preventDefault()}
            disabled={!digits}
            aria-label="Backspace (hold to clear)"
            title="Tap to erase, hold to clear"
            className="flex h-10 w-11 shrink-0 select-none items-center justify-center rounded-xl bg-white/[0.1] text-ink-primary transition-all hover:bg-white/[0.18] active:scale-95 disabled:opacity-30"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
        {errorMsg && <p className="mt-1 text-left text-meta text-[#FB7185]">{errorMsg}</p>}
      </form>

      {/* Compact 3-column number pad (. / 0 / 00 on bottom row; hold Backspace to clear) */}
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {KEYPAD_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => handleKeyPress(key)}
            aria-label={key === '.' ? 'Decimal point' : key}
            className="flex min-h-[40px] items-center justify-center rounded-xl bg-white/[0.06] text-title font-semibold text-ink-primary tabular-nums transition-transform hover:bg-white/[0.12] active:scale-95"
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  );

  const categorySection = !isIncomeEntry && (
    <div
      className={
        isUnsureCategory
          ? 'rounded-[14px] border border-[var(--accent-ring)]/55 bg-[var(--accent-soft)]/35 p-2 transition-colors'
          : ''
      }
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="text-meta font-medium text-ink-muted">
          {t(language, 'categoryLabel')}
        </p>
        {isUnsureCategory ? (
          <p className="text-badge font-medium text-[var(--accent-text)]">
            Pick once — I&apos;ll remember it
          </p>
        ) : !categoryManuallyPicked && note.trim() ? (
          <p className="text-badge font-medium text-[var(--accent-text)]">
            {t(language, 'autoPicked')}
          </p>
        ) : null}
      </div>
      {/* Compact 3x3 grid so every single category stays visible without horizontal clipping */}
      <div className="grid grid-cols-3 gap-1.5">
        {visibleCategories.map((cat) => {
          const selected = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategory(cat.id);
                setCategoryManuallyPicked(true);
              }}
              style={
                selected
                  ? {
                      borderColor: 'var(--accent-bright)',
                      backgroundColor: 'var(--accent-soft)',
                    }
                  : undefined
              }
              className={`flex min-h-[40px] min-w-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition-all active:scale-95 ${
                selected
                  ? 'text-ink-primary'
                  : 'border-[var(--border-subtle)] bg-white/[0.03] text-ink-secondary hover:bg-white/[0.07]'
              }`}
            >
              <span className="shrink-0 text-body leading-none" aria-hidden="true">
                {selected && note.trim() ? getSmartEmoji(note, cat.id) : cat.emoji}
              </span>
              <span className="truncate text-meta font-medium">{cat.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit entry' : 'Add expense'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/68 backdrop-blur-xs animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[92dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)] shadow-[0_-20px_64px_rgba(0,0,0,0.72)] sm:rounded-[var(--radius-sheet)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header with plain title (no duplicate item name) */}
        <div
          className="shrink-0 border-b border-[var(--border-subtle)] px-5 pb-2.5 pt-2.5"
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
            if (dy > 75 && Math.abs(dy) > Math.abs(dx) * 1.2) {
              onClose();
            }
          }}
        >
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-white/[0.18]" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex min-w-0 items-center gap-2 text-title font-semibold tracking-[-0.01em] text-ink-primary">
              {isEditing ? (
                <>
                  <Pencil className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <span className="truncate">
                    {isEditingReminder ? 'Edit reminder' : t(language, 'editEntry')}
                  </span>
                </>
              ) : (
                <span>{t(language, 'addExpense')}</span>
              )}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-muted hover:bg-white/[0.12] hover:text-ink-primary"
            >
              <X className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="no-scrollbar flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
          {!isEditing &&
            !isEditingReminder &&
            !isIncomeEntry &&
            !forceReminderMode &&
            frequentItems.length > 0 &&
            onQuickRepeat && (
              <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5">
                {frequentItems.slice(0, 4).map((item) => (
                  <button
                    key={`${item.note}_${item.amount}`}
                    type="button"
                    onClick={() => onQuickRepeat(item)}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white/[0.05] px-3 text-meta font-medium text-ink-secondary transition-colors hover:bg-white/[0.12] active:scale-95"
                  >
                    <span aria-hidden="true">{getSmartEmoji(item.note, item.category)}</span>
                    <span className="max-w-[92px] truncate">{item.note}</span>
                    <span className="text-ink-muted tabular-nums">
                      · {formatMoney(item.amount, currency, { compact: true })}
                    </span>
                  </button>
                ))}
              </div>
            )}
          {noteSection}
          {amountAndPadSection}
          {categorySection}

          {/* Slim single-line Date picker row */}
          <label
            htmlFor="entry-date"
            className="relative flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2 transition-colors hover:border-white/[0.2] focus-within:border-[var(--accent-bright)]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Calendar className="h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
              <span className="truncate text-ui font-medium text-ink-primary">
                {dateDisplay}
              </span>
            </div>
            <span className="shrink-0 text-meta text-ink-muted">
              {date === todayISO ? 'Today' : 'Change'}
            </span>
            <input
              id="entry-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value || todayISO)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>

          {/* Compact recurring interval selector: Once / 1 mo / 3 mo / 6 mo / 1 yr */}
          {!isIncomeEntry && onSaveReminder && (!isEditing || isEditingReminder) && (
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-2.5">
              <div className="mb-2 flex items-center gap-1.5 text-meta font-medium text-ink-muted">
                <Repeat className="h-3.5 w-3.5" />
                <span>Repeat</span>
              </div>
              <div
                role="radiogroup"
                aria-label="Repeat frequency"
                className="grid grid-cols-5 gap-1"
              >
                {REMINDER_REPEAT_OPTIONS.map((opt) => {
                  const selected = repeat === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setRepeat(opt.value)}
                      className={`min-h-[34px] rounded-lg text-badge font-semibold transition-colors ${
                        selected
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-white/[0.05] text-ink-muted hover:bg-white/[0.1] hover:text-ink-primary'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Subtle background metadata shown ONLY when editing an existing entry */}
          {isEditing && !isEditingReminder && initialEntry?.createdAt && (() => {
            const dt = new Date(initialEntry.createdAt);
            const isNeutralMidday =
              dt.getHours() === 12 && dt.getMinutes() === 0 && dt.getSeconds() === 0;
            const label = isNeutralMidday
              ? formatReadableDate(initialEntry.date ?? date)
              : formatReadableDateTime(initialEntry.date ?? date, initialEntry.createdAt);
            return (
              <p className="px-1 pt-0.5 text-center text-meta text-ink-muted tabular-nums">
                Added {label}
                {initialEntry.paymentMode
                  ? ` · ${initialEntry.paymentMode === 'UPI/Online' ? 'UPI' : initialEntry.paymentMode}`
                  : ''}
              </p>
            );
          })()}
        </div>

        {/* Pinned Footer: Full-width primary + balanced secondary actions below when editing */}
        <div className="shrink-0 space-y-2 border-t border-[var(--border-subtle)] bg-[var(--surface-sheet)] px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-2.5">
          <button
            type="button"
            onClick={handleSubmit}
            style={{ backgroundColor: isIncomeEntry ? '#059669' : 'var(--accent)' }}
            className="min-h-[46px] w-full rounded-[14px] text-body font-semibold text-white transition-all hover:opacity-90 active:scale-[0.99]"
          >
            {willSaveAsReminder
              ? isEditingReminder
                ? 'Update reminder'
                : 'Set reminder'
              : isEditing
                ? t(language, 'updateEntry')
                : t(language, 'saveExpense')}
          </button>

          {isEditing &&
            (Boolean(
              !isEditingReminder && !isIncomeEntry && initialEntry?.id && onAddAgainToday
            ) ||
              canDelete) && (
              <div
                className={`grid gap-2 ${
                  !isEditingReminder && !isIncomeEntry && initialEntry?.id && onAddAgainToday && canDelete
                    ? 'grid-cols-2'
                    : 'grid-cols-1'
                }`}
              >
                {!isEditingReminder && !isIncomeEntry && initialEntry?.id && onAddAgainToday && (
                  <button
                    type="button"
                    onClick={() => {
                      const finalAmount = parseFinalAmount();
                      if (finalAmount === null) return;
                      const cleanNote = note.trim() || getCategoryMeta(category).label;
                      onAddAgainToday({
                        amount: finalAmount,
                        type: entryType,
                        category,
                        paymentMode: initialEntry?.paymentMode,
                        date: todayISO,
                        note: cleanNote.slice(0, 60),
                      });
                    }}
                    className="flex min-h-[44px] items-center justify-center rounded-[14px] bg-white/[0.06] px-3 text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.12] hover:text-ink-primary active:scale-[0.98]"
                  >
                    Add again today
                  </button>
                )}

                {canDelete && (
                  <button
                    type="button"
                    onClick={handleDeleteClick}
                    aria-label="Delete entry"
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[14px] bg-[#DC2626]/10 px-3 text-ui font-medium text-[#FB7185] transition-colors hover:bg-[#DC2626]/20 active:scale-[0.98]"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>{t(language, 'deleteBtn')}</span>
                  </button>
                )}
              </div>
            )}
        </div>
      </div>
    </div>
  );
}
