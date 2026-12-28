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
import {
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

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '00'] as const;

export function ManualEntryDrawer({
  currency,
  language = 'en',
  selectedInterests = [],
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
    initialReminder?.amount
      ? String(Math.round(initialReminder.amount))
      : initialEntry?.amount
        ? String(Math.round(initialEntry.amount))
        : ''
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

  const catStripRef = useRef<HTMLDivElement | null>(null);
  const swipeDownStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragStateRef = useRef<{ down: boolean; startX: number; scrollLeft: number }>({
    down: false,
    startX: 0,
    scrollLeft: 0,
  });

  const todayISO = toLocalDateISO();

  const visibleCategories = useMemo(() => {
    if (isIncomeEntry) {
      return [getCategoryMeta('Income')];
    }
    return EXPENSE_CATEGORY_ORDER.map((id) => getCategoryMeta(id));
  }, [isIncomeEntry]);

  const dateDisplay = useMemo(() => {
    const [y, m, d] = (date || todayISO).split('-').map(Number);
    if (!y || !m || !d) return { day: '--', meta: date || todayISO };
    const dt = new Date(y, m - 1, d);
    return {
      day: String(d).padStart(2, '0'),
      meta: dt.toLocaleDateString('en-US', { month: 'short', weekday: 'short', year: 'numeric' }),
    };
  }, [date, todayISO]);

  // Remembered smart suggestions combining real user history + presets + old catalog.ts
  const typedSuggestions = useMemo(() => {
    if (!noteFocused || !note.trim() || isIncomeEntry) return [];
    return getRememberedSuggestions(note, transactions, customQuickItems, 5);
  }, [customQuickItems, isIncomeEntry, note, noteFocused, transactions]);

  // Live alias detection (e.g. "Chai" -> "Tea")
  const aliasInfo = useMemo(() => {
    if (isIncomeEntry || aliasDismissed || !note.trim()) return undefined;
    const inferred = inferCategoryAndAlias(note, currency, transactions);
    if (
      inferred.aliasMatch &&
      inferred.aliasMatch.canonical.toLowerCase() !== note.trim().toLowerCase()
    ) {
      return inferred.aliasMatch;
    }
    return undefined;
  }, [aliasDismissed, currency, isIncomeEntry, note, transactions]);

  // Last-price 1x / 2x / 3x quick-pick chips for Manual Add ONLY
  const quickPriceOptions = useMemo(() => {
    if (isEditing || isIncomeEntry || !note.trim()) return [];
    const trimmed = note.trim();
    const lastPrice =
      getRecentPriceForItem(transactions, trimmed) ??
      (aliasInfo ? getRecentPriceForItem(transactions, aliasInfo.canonical) : null);
    if (lastPrice === null) {
      // Only show starter amounts for recognized items (avoid noise on arbitrary words)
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
    if (key === 'C') {
      setDigits('');
      return;
    }
    setDigits((prev) => {
      if (prev.length >= 9) return prev;
      if (!prev && (key === '0' || key === '00')) return prev;
      return (prev + key).slice(0, 9);
    });
  };

  const handleBackspace = () => {
    setErrorMsg(null);
    setDigits((prev) => prev.slice(0, -1));
  };

  const isFutureDate = Boolean(date && date > todayISO);
  const willSaveAsReminder =
    !isIncomeEntry &&
    Boolean(onSaveReminder) &&
    (isEditingReminder || forceReminderMode || isFutureDate || isRecurringRepeat(repeat));

  const handleSubmit = () => {
    const finalAmount = Number(digits);
    if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
      setErrorMsg(t(language, 'enterPositiveAmount'));
      return;
    }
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

  const handleCatWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = catStripRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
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
              className="min-h-[30px] rounded-full bg-[#1E293B] px-3 text-[12px] font-medium transition-transform hover:bg-[#334155] active:scale-95"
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
        className="min-h-[46px] w-full rounded-xl border border-white/[0.1] bg-[#090C12] px-4 text-[14.5px] text-white placeholder:text-[#64748B] focus:border-[var(--accent-bright)] focus:outline-none"
      />
      {aliasInfo && (
        <div
          className="mt-1.5 flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[12px]"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          <span className="truncate">
            Matched &ldquo;{aliasInfo.spoken}&rdquo; &rarr; <strong>{aliasInfo.canonical}</strong>
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => applyNoteAndAutoCategory(aliasInfo.canonical)}
              className="font-semibold text-white underline-offset-2 hover:underline"
            >
              Use {aliasInfo.canonical}
            </button>
            <button
              type="button"
              onClick={() => setAliasDismissed(true)}
              className="text-[#CBD5E1] hover:text-white"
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
      {/* Last-price 1x / 2x / 3x quick-pick chips for Add Expense only */}
      {quickPriceOptions.length > 0 && (
        <div className="mb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {quickPriceOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setDigits(String(Math.round(opt.value)));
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
              className={`min-h-[34px] shrink-0 rounded-full px-3 text-[12.5px] font-semibold tabular-nums transition-all active:scale-95 ${
                opt.isLastPrice
                  ? 'hover:opacity-90'
                  : 'bg-white/[0.06] text-[#E2E8F0] hover:bg-white/[0.12]'
              }`}
            >
              {formatMoney(opt.value, currency, { compact: true })}
              {opt.isLastPrice ? ' · last' : ''}
            </button>
          ))}
        </div>
      )}

      {/* Real tappable amount box + bold Backspace right beside it (above 1 2 3) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className="rounded-2xl border border-white/[0.12] bg-[#090C12] px-3.5 py-2 focus-within:border-[var(--accent-bright)]"
      >
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-[18px] font-semibold text-[#94A3B8]">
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
              const cleaned = e.target.value.replace(/[^0-9.]/g, '').slice(0, 9);
              setDigits(cleaned);
            }}
            className="min-w-0 flex-1 bg-transparent text-right text-[28px] font-bold tracking-[-0.02em] text-white tabular-nums placeholder:text-[#475569] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleBackspace}
            disabled={!digits}
            aria-label="Backspace"
            title="Backspace"
            className="flex h-10 w-11 shrink-0 items-center justify-center rounded-xl bg-white/[0.12] text-white transition-all hover:bg-white/[0.2] active:scale-95 disabled:opacity-30"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
        {errorMsg && <p className="mt-1 text-left text-[12px] text-[#FB7185]">{errorMsg}</p>}
      </form>

      {/* Clean 3-column number pad (C / 0 / 00 on bottom row) */}
      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        {KEYPAD_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => handleKeyPress(key)}
            aria-label={key === 'C' ? 'Clear amount' : key}
            className={`flex min-h-[44px] items-center justify-center rounded-xl text-[18px] font-semibold tabular-nums transition-transform active:scale-95 ${
              key === 'C'
                ? 'bg-white/[0.04] text-[#94A3B8] hover:bg-white/[0.1] hover:text-white'
                : 'bg-white/[0.06] text-[#F1F5F9] hover:bg-white/[0.12]'
            }`}
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  );

  const categorySection = !isIncomeEntry && (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="text-[12px] font-medium text-[#94A3B8]">{t(language, 'categoryLabel')}</p>
        {!categoryManuallyPicked && note.trim() && (
          <p className="text-[11px] text-[#FDBA74]">{t(language, 'autoPicked')}</p>
        )}
      </div>
      <div
        ref={catStripRef}
        onWheel={handleCatWheel}
        onPointerDown={(e) => {
          const el = catStripRef.current;
          if (!el) return;
          dragStateRef.current = { down: true, startX: e.clientX, scrollLeft: el.scrollLeft };
        }}
        onPointerMove={(e) => {
          const el = catStripRef.current;
          if (!el || !dragStateRef.current.down) return;
          const dx = e.clientX - dragStateRef.current.startX;
          if (Math.abs(dx) > 4) {
            el.scrollLeft = dragStateRef.current.scrollLeft - dx;
          }
        }}
        onPointerUp={() => {
          dragStateRef.current.down = false;
        }}
        onPointerCancel={() => {
          dragStateRef.current.down = false;
        }}
        className="no-scrollbar -mx-4 flex touch-pan-x overscroll-x-contain gap-1.5 overflow-x-auto px-4 pb-0.5 [-webkit-overflow-scrolling:touch]"
      >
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
                      boxShadow: '0 0 16px var(--accent-soft)',
                    }
                  : undefined
              }
              className={`flex min-h-[54px] min-w-[74px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-1 transition-all active:scale-95 ${
                selected
                  ? 'text-white'
                  : 'border-white/[0.06] bg-white/[0.03] text-[#94A3B8] hover:bg-white/[0.08]'
              }`}
            >
              <span className="text-[18px] leading-none" aria-hidden="true">
                {selected && note.trim() ? getSmartEmoji(note, cat.id) : cat.emoji}
              </span>
              <span className="whitespace-nowrap text-[11px] font-medium">{cat.label}</span>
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[92dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[28px] border border-white/[0.1] bg-[#10141C] shadow-[0_-20px_64px_rgba(0,0,0,0.72)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header with swipe-down handle */}
        <div
          className="shrink-0 border-b border-white/[0.06] px-5 pb-2.5 pt-2"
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
            <h2 className="flex min-w-0 items-center gap-2 text-[16.5px] font-semibold text-white">
              {isEditing ? (
                <>
                  <Pencil className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <span className="truncate">
                    {note.trim() ? `Edit ${note.trim()}` : t(language, 'editEntry')}
                  </span>
                </>
              ) : (
                <span>{t(language, 'addExpense')}</span>
              )}
            </h2>
            <div className="flex shrink-0 items-center gap-1.5">
              {((isEditing && onDelete && initialEntry?.id) ||
                (isEditingReminder && onDeleteReminder && initialReminder?.id)) && (
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingReminder && initialReminder?.id && onDeleteReminder) {
                      onDeleteReminder(initialReminder.id);
                    } else if (initialEntry?.id && onDelete) {
                      onDelete(initialEntry.id);
                    }
                  }}
                  aria-label="Delete entry"
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#DC2626]/15 px-3 text-[12.5px] font-semibold text-[#FB7185] transition-colors hover:bg-[#DC2626] hover:text-white active:scale-95"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t(language, 'deleteBtn')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.12] hover:text-white"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Unified layout for BOTH Add and Edit so the screen always feels familiar */}
        <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-4 py-3">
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
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-3 text-[12px] font-medium text-[#E2E8F0] transition-colors hover:bg-white/[0.12] active:scale-95"
                  >
                    <span aria-hidden="true">{getSmartEmoji(item.note, item.category)}</span>
                    <span className="max-w-[92px] truncate">{item.note}</span>
                    <span className="text-[#94A3B8] tabular-nums">
                      · {formatMoney(item.amount, currency, { compact: true })}
                    </span>
                  </button>
                ))}
              </div>
            )}
          {noteSection}
          {amountAndPadSection}
          {categorySection}
          <label
            htmlFor="entry-date"
            className="relative flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/[0.1] bg-[#090C12] px-4 py-2.5 transition-colors hover:border-white/[0.2] focus-within:border-[var(--accent-bright)]"
          >
            <div className="flex items-center gap-3">
              <span className="text-[28px] font-bold leading-none text-white tabular-nums">
                {dateDisplay.day}
              </span>
              <div className="leading-tight">
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#94A3B8]">
                  {t(language, 'dateLabel')}
                </p>
                <p className="text-[13.5px] font-semibold text-[#E2E8F0]">{dateDisplay.meta}</p>
              </div>
            </div>
            <Calendar className="h-5 w-5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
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
            <div className="rounded-xl border border-white/[0.08] bg-[#090C12] px-3 py-2.5">
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-[#94A3B8]">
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
                      className={`min-h-[34px] rounded-lg text-[11.5px] font-semibold transition-colors ${
                        selected
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-white/[0.05] text-[#94A3B8] hover:bg-white/[0.1] hover:text-white'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="shrink-0 border-t border-white/[0.06] bg-[#10141C] px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-2.5">
          {isEditing && !isEditingReminder && !isIncomeEntry && initialEntry?.id && onAddAgainToday ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const finalAmount = Number(digits);
                  if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
                    setErrorMsg(t(language, 'enterPositiveAmount'));
                    return;
                  }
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
                className="min-h-[48px] shrink-0 rounded-2xl border border-white/[0.14] bg-white/[0.07] px-3.5 text-[13px] font-semibold text-[#F1F5F9] transition-colors hover:bg-white/[0.14] active:scale-[0.98]"
              >
                Add again today
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                style={{ backgroundColor: 'var(--accent)' }}
                className="min-h-[48px] flex-1 rounded-2xl text-[15px] font-semibold text-white transition-all hover:opacity-90 active:scale-[0.99]"
              >
                {willSaveAsReminder ? 'Set reminder' : t(language, 'updateEntry')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              style={{ backgroundColor: isIncomeEntry ? '#059669' : 'var(--accent)' }}
              className="min-h-[48px] w-full rounded-2xl text-[15px] font-semibold text-white transition-all hover:opacity-90 active:scale-[0.99]"
            >
              {willSaveAsReminder
                ? isEditingReminder
                  ? 'Update reminder'
                  : 'Set reminder'
                : isEditing
                  ? t(language, 'updateEntry')
                  : t(language, 'saveExpense')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
