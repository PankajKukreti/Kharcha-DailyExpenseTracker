import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Delete,
  Pencil,
  Repeat,
  Trash2,
} from 'lucide-react';
import {
  CategoryId,
  getCategoryMeta,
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
  shiftLocalDateISO,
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
import { SheetShell } from './SheetShell';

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

// Keep "Other" cleanly in the top-right slot when all 9 categories are expanded
const EXPANDED_CATEGORY_ORDER: ReadonlyArray<CategoryId> = [
  'Food',
  'Transport',
  'Other',
  'Groceries',
  'Bills',
  'Health',
  'Shopping',
  'Entertainment',
  'Subscriptions',
];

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
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aliasDismissed, setAliasDismissed] = useState(false);

  const todayISO = toLocalDateISO();

  const categoryOptions = useMemo(
    () => (isIncomeEntry ? [] : EXPANDED_CATEGORY_ORDER.map((id) => getCategoryMeta(id))),
    [isIncomeEntry]
  );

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

  const editSubtitle = useMemo(() => {
    if (!isEditing || isEditingReminder || !initialEntry?.createdAt) return undefined;
    const dt = new Date(initialEntry.createdAt);
    const isNeutralMidday =
      dt.getHours() === 12 && dt.getMinutes() === 0 && dt.getSeconds() === 0;
    const label = isNeutralMidday
      ? formatReadableDate(initialEntry.date ?? date)
      : formatReadableDateTime(initialEntry.date ?? date, initialEntry.createdAt);
    const modeLabel = initialEntry.paymentMode
      ? ` · ${initialEntry.paymentMode === 'UPI/Online' ? 'UPI' : initialEntry.paymentMode}`
      : '';
    return `Added ${label}${modeLabel}`;
  }, [date, initialEntry, isEditing, isEditingReminder]);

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

  const showAddAgain = Boolean(
    isEditing && !isEditingReminder && !isIncomeEntry && initialEntry?.id && onAddAgainToday
  );

  const footerContent = (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleSubmit}
        style={{ backgroundColor: isIncomeEntry ? '#059669' : 'var(--accent)' }}
        className="min-h-[46px] w-full rounded-[14px] text-body font-semibold text-white transition-opacity hover:opacity-90 active:scale-[0.99]"
      >
        {willSaveAsReminder
          ? isEditingReminder
            ? 'Update reminder'
            : 'Set reminder'
          : isEditing
            ? t(language, 'updateEntry')
            : t(language, 'saveExpense')}
      </button>

      {(showAddAgain || canDelete) && (
        <div className={`grid gap-2 ${showAddAgain && canDelete ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {showAddAgain && onAddAgainToday && (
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
  );

  return (
    <SheetShell
      ariaLabel={isEditing ? 'Edit entry' : 'Add expense'}
      title={
        isEditing
          ? isEditingReminder
            ? 'Edit reminder'
            : t(language, 'editEntry')
          : t(language, 'addExpense')
      }
      subtitle={editSubtitle}
      icon={isEditing ? <Pencil className="h-4 w-4" /> : undefined}
      maxWidthClass="max-w-[440px]"
      zIndexClass="z-50"
      footer={footerContent}
      onClose={onClose}
    >
      <div className="space-y-2.5">
        {/* Item / Note input (suggestions sit BELOW so typing never shifts the input under your finger) */}
        <div>
          <input
            type="text"
            name="kharcha-note-entry"
            maxLength={60}
            autoComplete="off"
            autoCorrect="on"
            enterKeyHint="next"
            value={note}
            onFocus={() => setNoteFocused(true)}
            onBlur={() => window.setTimeout(() => setNoteFocused(false), 120)}
            onChange={(e) => applyNoteAndAutoCategory(e.target.value)}
            placeholder={t(language, 'whatSpentOn')}
            aria-label="Short note"
            className="min-h-[46px] w-full rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4 text-body text-ink-primary placeholder:text-ink-muted focus:border-[var(--accent-bright)] focus:outline-none"
          />
          {typedSuggestions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {typedSuggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyNoteAndAutoCategory(sug);
                  }}
                  className="min-h-[30px] rounded-full bg-white/[0.07] px-3 text-meta font-medium text-ink-secondary transition-colors hover:bg-white/[0.14] hover:text-ink-primary active:scale-95"
                >
                  {sug}
                </button>
              ))}
            </div>
          )}
          {aliasInfo && (
            <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl bg-white/[0.05] px-3 py-1.5 text-meta text-ink-secondary">
              <span className="truncate">
                Matched &ldquo;{aliasInfo.spoken}&rdquo; &rarr;{' '}
                <strong className="text-ink-primary">{aliasInfo.canonical}</strong>
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyNoteAndAutoCategory(aliasInfo.canonical)}
                  className="font-semibold text-[var(--accent-text)] hover:underline"
                >
                  Use {aliasInfo.canonical}
                </button>
                <button
                  type="button"
                  onClick={() => setAliasDismissed(true)}
                  className="text-ink-muted hover:text-ink-primary"
                >
                  Keep
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Amount input (quick prices sit BELOW so the box never shifts up/down while typing) */}
        <div>
          <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4 py-2.5 focus-within:border-[var(--accent-bright)]">
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-title font-semibold text-ink-muted">
                {spec.symbol}
              </span>
              <input
                type="text"
                name="kharcha-amount-entry"
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                spellCheck={false}
                aria-label="Amount"
                value={formatGroupedNumberInput(digits, currency)}
                placeholder="0"
                onFocus={(e) => e.currentTarget.select()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                onChange={(e) => {
                  setErrorMsg(null);
                  setDigits(sanitizeAmountInput(e.target.value));
                }}
                className="min-w-0 flex-1 bg-transparent text-right text-[clamp(1.6rem,6vw,2rem)] font-bold tracking-[-0.02em] text-ink-primary tabular-nums placeholder:text-ink-muted/50 focus:outline-none"
              />
              {digits && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setDigits('');
                  }}
                  aria-label="Clear amount"
                  title="Clear amount"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-ink-secondary transition-colors hover:bg-white/[0.14] hover:text-ink-primary active:scale-95"
                >
                  <Delete className="h-4 w-4" />
                </button>
              )}
            </div>
            {errorMsg && <p className="mt-1 text-left text-meta text-[#FB7185]">{errorMsg}</p>}
          </div>

          {quickPriceOptions.length > 0 && (
            <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto">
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
                        }
                      : undefined
                  }
                  className={`min-h-[32px] shrink-0 rounded-full px-3 text-meta font-semibold tabular-nums transition-opacity active:scale-95 ${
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
        </div>

        {/* Fixed-order 3×3 Category grid: tapping NEVER swaps, reorders, or jumps any button */}
        {!isIncomeEntry && (
          <div
            className={`-mx-2 rounded-[14px] p-2 transition-colors ${
              isUnsureCategory
                ? 'bg-[var(--accent-soft)]/30 ring-1 ring-[var(--accent-ring)]/50'
                : 'bg-transparent ring-0'
            }`}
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
                <p className="text-badge font-medium text-ink-muted">
                  {t(language, 'autoPicked')}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {categoryOptions.map((cat) => {
                const active = cat.id === category;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCategory(cat.id);
                      setCategoryManuallyPicked(true);
                    }}
                    style={
                      active
                        ? {
                            borderColor: 'var(--accent-bright)',
                            backgroundColor: 'var(--accent-soft)',
                          }
                        : undefined
                    }
                    className={`flex min-h-[38px] min-w-0 items-center justify-between gap-1 rounded-xl border px-2 py-1.5 text-left transition-colors duration-150 ${
                      active
                        ? 'text-ink-primary'
                        : 'border-[var(--border-subtle)] bg-transparent text-ink-secondary hover:bg-white/[0.06] hover:text-ink-primary'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="inline-flex h-[16px] w-[16px] shrink-0 items-center justify-center text-[14px] leading-none"
                        aria-hidden="true"
                      >
                        {cat.emoji}
                      </span>
                      <span
                        className={`truncate text-meta leading-none ${
                          active ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        {cat.id === 'Bills' ? 'Bills' : cat.label}
                      </span>
                    </span>
                    {active && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Single-line Date picker button opening in-app dark calendar sheet (works in every browser & iframe) */}
        <button
          type="button"
          onClick={() => setShowDatePicker(true)}
          aria-label={`Change date, currently ${dateDisplay}`}
          className="flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-1.5 text-left transition-colors hover:border-white/[0.2] focus-visible:border-[var(--accent-bright)] focus-visible:outline-none"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Calendar className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            <span className="truncate text-ui font-medium text-ink-primary">
              {dateDisplay}
            </span>
          </div>
          <span className="shrink-0 text-meta text-ink-muted">
            {date === todayISO ? 'Today' : 'Change'}
          </span>
        </button>

        {/* Compact inline Repeat selector for new entries or editing reminders */}
        {!isIncomeEntry && onSaveReminder && (!isEditing || isEditingReminder) && (
          <div className="flex items-center gap-2 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-1.5">
            <div className="flex shrink-0 items-center gap-1 text-meta font-medium text-ink-muted">
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Repeat</span>
            </div>
            <div
              role="radiogroup"
              aria-label="Repeat frequency"
              className="grid min-w-0 flex-1 grid-cols-5 gap-1"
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
                        ? 'bg-white/[0.14] text-ink-primary'
                        : 'bg-transparent text-ink-muted hover:bg-white/[0.06] hover:text-ink-secondary'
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

      {showDatePicker && (
        <DatePickerSheet
          value={date || todayISO}
          todayISO={todayISO}
          onSelect={(nextISO) => {
            setDate(nextISO);
            setShowDatePicker(false);
          }}
          onClose={() => setShowDatePicker(false)}
        />
      )}
    </SheetShell>
  );
}

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

function parseISODate(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map(Number);
  if (y && m && d) return { year: y, month: m - 1, day: d };
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
}

function buildISODate(year: number, monthZeroIdx: number, day: number): string {
  const mm = String(monthZeroIdx + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function DatePickerSheet({
  value,
  todayISO,
  onSelect,
  onClose,
}: {
  value: string;
  todayISO: string;
  onSelect: (iso: string) => void;
  onClose: () => void;
}) {
  const initial = parseISODate(value);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);

  const yesterdayISO = useMemo(() => shiftLocalDateISO(-1), []);

  const monthLabel = useMemo(
    () =>
      new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    [viewYear, viewMonth]
  );

  const cells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const out: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) out.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) out.push(d);
    return out;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <SheetShell
      ariaLabel="Select date"
      title="Select date"
      maxWidthClass="max-w-[360px]"
      zIndexClass="z-[80]"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: 'Today', iso: todayISO },
            { label: 'Yesterday', iso: yesterdayISO },
          ].map((quick) => {
            const active = value === quick.iso;
            return (
              <button
                key={quick.iso}
                type="button"
                onClick={() => onSelect(quick.iso)}
                style={
                  active
                    ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }
                    : undefined
                }
                className={`min-h-[38px] rounded-xl text-ui font-medium transition-colors active:scale-95 ${
                  active
                    ? 'font-semibold'
                    : 'bg-white/[0.06] text-ink-secondary hover:bg-white/[0.12] hover:text-ink-primary'
                }`}
              >
                {quick.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-secondary hover:bg-white/[0.12] hover:text-ink-primary"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="text-body font-semibold text-ink-primary tabular-nums">{monthLabel}</p>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-secondary hover:bg-white/[0.12] hover:text-ink-primary"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAY_LABELS.map((wd) => (
            <span key={wd} className="py-1 text-badge font-medium text-ink-muted">
              {wd}
            </span>
          ))}
          {cells.map((day, idx) => {
            if (day === null) return <span key={`blank_${idx}`} aria-hidden="true" />;
            const cellISO = buildISODate(viewYear, viewMonth, day);
            const isSelected = cellISO === value;
            const isToday = cellISO === todayISO;
            return (
              <button
                key={cellISO}
                type="button"
                aria-pressed={isSelected}
                aria-label={formatReadableDate(cellISO)}
                onClick={() => onSelect(cellISO)}
                style={
                  isSelected
                    ? { backgroundColor: 'var(--accent)', color: '#FFFFFF' }
                    : isToday
                      ? { boxShadow: 'inset 0 0 0 1px var(--accent-ring)', color: 'var(--accent-text)' }
                      : undefined
                }
                className={`flex min-h-[40px] items-center justify-center rounded-xl text-ui tabular-nums transition-colors active:scale-95 ${
                  isSelected
                    ? 'font-semibold'
                    : isToday
                      ? 'font-semibold hover:bg-white/[0.08]'
                      : 'text-ink-secondary hover:bg-white/[0.08] hover:text-ink-primary'
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>
    </SheetShell>
  );
}
