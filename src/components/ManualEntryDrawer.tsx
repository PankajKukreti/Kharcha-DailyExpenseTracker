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
  EXPENSE_CATEGORY_ORDER,
  getCategoryMeta,
  getCategoryShortLabel,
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
import { AppLanguage, getSpeechLang, t } from '../lib/i18n';
import { getRecentPriceForItem, Transaction } from '../lib/store';
import {
  getDayOfMonthFromISO,
  isRecurringRepeat,
  Reminder,
  REMINDER_REPEAT_OPTIONS,
  ReminderRepeat,
} from '../lib/reminders';
import { OptionPickerList } from './OptionPickerSheet';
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

type DrawerSubView = 'form' | 'category' | 'date';

const RECURRING_INTERVAL_OPTIONS = REMINDER_REPEAT_OPTIONS.filter((o) => o.value !== 'once');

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
  onSaveReminder,
  onDelete,
  onDeleteReminder,
  onClose,
}: ManualEntryDrawerProps) {
  const spec = getCurrencySpec(currency);
  const dateLocale = getSpeechLang(language, currency);
  const isEditingReminder = Boolean(initialReminder?.id);
  const isEditing = Boolean(initialEntry?.id) || isEditingReminder;
  const entryType: TransactionType = isEditing ? initialEntry?.type ?? 'expense' : 'expense';
  const isIncomeEntry = entryType === 'income';
  const startsAsReminder = isEditingReminder || forceReminderMode;

  const [subView, setSubView] = useState<DrawerSubView>('form');
  const [digits, setDigits] = useState(
    formatInitialAmount(initialReminder?.amount ?? initialEntry?.amount)
  );
  const [category, setCategory] = useState<CategoryId>(
    initialReminder?.category ??
      initialEntry?.category ??
      (isIncomeEntry ? 'Income' : startsAsReminder ? 'Bills' : 'Food')
  );
  const [categoryManuallyPicked, setCategoryManuallyPicked] = useState(isEditing);

  const [date, setDate] = useState(
    initialReminder?.dueDate ?? initialEntry?.date ?? toLocalDateISO()
  );
  // Reminders default to Monthly (1 mo) so recurring bills work out of the box without babysitting.
  // Tapping the active repeat pill again toggles it off for rare one-time reminders.
  const [repeat, setRepeat] = useState<ReminderRepeat>(
    initialReminder?.repeat ?? (startsAsReminder ? 'monthly' : 'once')
  );
  const [note, setNote] = useState(initialReminder?.note ?? initialEntry?.note ?? '');
  const [memo, setMemo] = useState(initialEntry?.memo ?? '');
  const [noteFocused, setNoteFocused] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addedAgainDone, setAddedAgainDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aliasDismissed, setAliasDismissed] = useState(false);

  const todayISO = toLocalDateISO();
  const tomorrowISO = useMemo(() => shiftLocalDateISO(1), []);
  const yesterdayISO = useMemo(() => shiftLocalDateISO(-1), []);

  const isFutureDate = Boolean(date && date > todayISO);
  const willSaveAsReminder =
    !isIncomeEntry &&
    Boolean(onSaveReminder) &&
    (isEditingReminder || forceReminderMode || isFutureDate || isRecurringRepeat(repeat));

  // Show only 3 smart categories inline (active/detected + 2 logical companions) + More › drill-down.
  // Zero mid-keystroke expansion, zero 11-emoji visual wall!
  const smartThreeCategories = useMemo((): CategoryId[] => {
    const defaults: CategoryId[] = willSaveAsReminder
      ? ['Bills', 'Subscriptions', 'Investments']
      : ['Food', 'Transport', 'Groceries'];
    const picked: CategoryId[] = [category];
    for (const candidate of defaults) {
      if (!picked.includes(candidate) && picked.length < 3) picked.push(candidate);
    }
    for (const candidate of EXPENSE_CATEGORY_ORDER) {
      if (!picked.includes(candidate) && picked.length < 3) picked.push(candidate);
    }
    return picked;
  }, [category, willSaveAsReminder]);

  const allCategoryPickerOptions = useMemo(
    () =>
      [...EXPENSE_CATEGORY_ORDER]
        .sort((a, b) => {
          if (a === 'Other') return 1;
          if (b === 'Other') return -1;
          return getCategoryMeta(a).label.localeCompare(getCategoryMeta(b).label);
        })
        .map((id) => {
          const meta = getCategoryMeta(id);
          return {
            value: id,
            label: meta.label,
            leading: meta.emoji,
            searchText: `${meta.label} ${meta.shortLabel ?? ''} ${id}`,
          };
        }),
    []
  );

  const dateDisplay = useMemo(() => {
    const [y, m, d] = (date || todayISO).split('-').map(Number);
    if (!y || !m || !d) return date || todayISO;
    const dt = new Date(y, m - 1, d);
    try {
      return dt.toLocaleDateString(dateLocale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dt.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }, [date, dateLocale, todayISO]);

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
    return getRememberedSuggestions(note, transactions, customQuickItems, 4);
  }, [customQuickItems, isIncomeEntry, note, noteFocused, transactions]);

  const inferredCategoryMeta = useMemo(() => {
    if (isIncomeEntry || !note.trim()) return { category: null as CategoryId | null, aliasMatch: undefined };
    return inferCategoryAndAlias(note, currency, transactions);
  }, [currency, isIncomeEntry, note, transactions]);

  // Subtle inline hint ONLY — never auto-expands or shifts layout while typing!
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

  const numericAmount = Number(digits);
  const hasValidAmount = Number.isFinite(numericAmount) && numericAmount > 0;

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
    const trimmedMemo = memo.trim().slice(0, 120);
    onSave(
      {
        amount: finalAmount,
        type: entryType,
        category: isIncomeEntry ? 'Income' : category,
        paymentMode: initialEntry?.paymentMode,
        date: chosenDate,
        note: cleanNote.slice(0, 60),
        ...(trimmedMemo ? { memo: trimmedMemo } : {}),
      },
      initialEntry?.id
    );
  };

  const hasChanges = useMemo(() => {
    if (!isEditing) return true;
    if (isEditingReminder && initialReminder) {
      return (
        note.trim() !== initialReminder.note.trim() ||
        formatInitialAmount(Number(digits)) !== formatInitialAmount(initialReminder.amount) ||
        category !== initialReminder.category ||
        date !== initialReminder.dueDate ||
        repeat !== initialReminder.repeat
      );
    }
    if (initialEntry?.id) {
      return (
        note.trim() !== (initialEntry.note ?? '').trim() ||
        memo.trim() !== (initialEntry.memo ?? '').trim() ||
        formatInitialAmount(Number(digits)) !== formatInitialAmount(initialEntry.amount) ||
        category !== (initialEntry.category ?? 'Food') ||
        date !== (initialEntry.date ?? todayISO)
      );
    }
    return true;
  }, [category, date, digits, initialEntry, initialReminder, isEditing, isEditingReminder, memo, note, repeat, todayISO]);

  const canDelete =
    (isEditing && onDelete && initialEntry?.id) ||
    (isEditingReminder && onDeleteReminder && initialReminder?.id);

  const handleDeleteClick = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      window.setTimeout(() => setConfirmDelete(false), 3200);
      return;
    }
    if (isEditingReminder && initialReminder?.id && onDeleteReminder) {
      onDeleteReminder(initialReminder.id);
    } else if (initialEntry?.id && onDelete) {
      onDelete(initialEntry.id);
    }
  };

  const showAddAgain = Boolean(
    isEditing && !isEditingReminder && !isIncomeEntry && initialEntry?.id && onAddAgainToday
  );

  // Quiet disabled primary button when editing with no changes OR on new entries with no valid amount yet
  const isPrimaryDisabled = isEditing ? !hasChanges : !hasValidAmount;

  const drawerTitle =
    subView === 'category'
      ? 'Category'
      : subView === 'date'
        ? 'Select date'
        : isEditing
          ? isEditingReminder
            ? 'Edit reminder'
            : t(language, 'editEntry')
          : willSaveAsReminder
            ? 'Add reminder'
            : t(language, 'addExpense');

  const backIcon =
    subView !== 'form' ? (
      <button
        type="button"
        onClick={() => setSubView('form')}
        aria-label="Back"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-primary transition-colors hover:bg-white/[0.12] active:scale-95"
      >
        <ChevronLeft className="h-[18px] w-[18px]" />
      </button>
    ) : isEditing ? (
      <Pencil className="h-4 w-4" />
    ) : undefined;

  const footerContent =
    subView === 'form' ? (
      <div className="space-y-2">
        <button
          type="button"
          disabled={isPrimaryDisabled}
          onClick={handleSubmit}
          style={
            isPrimaryDisabled
              ? undefined
              : { backgroundColor: isIncomeEntry ? '#059669' : 'var(--accent)' }
          }
          className={`min-h-[46px] w-full rounded-[14px] text-body font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
            isPrimaryDisabled
              ? 'cursor-not-allowed border border-[var(--border-subtle)] bg-white/[0.05] text-ink-muted'
              : 'text-white hover:opacity-90 active:scale-[0.98]'
          }`}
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
                disabled={addedAgainDone}
                onClick={() => {
                  const finalAmount = parseFinalAmount();
                  if (finalAmount === null) return;
                  triggerHaptic(12);
                  setAddedAgainDone(true);
                  const cleanNote = note.trim() || getCategoryMeta(category).label;
                  const trimmedMemo = memo.trim().slice(0, 120);
                  window.setTimeout(() => {
                    onAddAgainToday({
                      amount: finalAmount,
                      type: entryType,
                      category,
                      paymentMode: initialEntry?.paymentMode,
                      date: todayISO,
                      note: cleanNote.slice(0, 60),
                      ...(trimmedMemo ? { memo: trimmedMemo } : {}),
                    });
                  }, 480);
                }}
                style={addedAgainDone ? { backgroundColor: 'var(--accent)' } : undefined}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[14px] border px-3 text-ui font-medium transition-all duration-200 active:scale-[0.97] ${
                  addedAgainDone
                    ? 'border-transparent text-white animate-check-pop'
                    : 'border-[var(--border-subtle)] bg-white/[0.05] text-ink-primary hover:bg-white/[0.1]'
                }`}
              >
                {addedAgainDone ? (
                  <>
                    <Check className="h-4 w-4 stroke-[3] text-white" aria-hidden="true" />
                    <span>Added today</span>
                  </>
                ) : (
                  <span>Add again today</span>
                )}
              </button>
            )}

            {canDelete && (
              <button
                type="button"
                onClick={handleDeleteClick}
                aria-label={isEditingReminder ? 'Delete reminder' : 'Delete entry'}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[14px] border px-3 text-ui font-medium transition-all duration-200 active:scale-[0.97] ${
                  confirmDelete
                    ? 'border-transparent bg-[#DC2626] text-white'
                    : 'border-[var(--border-subtle)] bg-transparent text-ink-secondary hover:border-[#FB7185]/40 hover:text-[#FB7185]'
                }`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>{confirmDelete ? 'Tap to confirm' : t(language, 'deleteBtn')}</span>
              </button>
            )}
          </div>
        )}
      </div>
    ) : undefined;

  return (
    <SheetShell
      ariaLabel={drawerTitle}
      title={drawerTitle}
      headerMeta={subView === 'form' ? editSubtitle : undefined}
      icon={backIcon}
      maxWidthClass="sm:max-w-[500px] lg:max-w-[540px]"
      zIndexClass="z-50"
      footer={footerContent}
      onClose={onClose}
    >
      {subView === 'category' ? (
        <div className="animate-slide-from-right pb-1">
          <OptionPickerList
            ariaLabel="Choose category"
            options={allCategoryPickerOptions}
            selectedValue={category}
            onSelect={(nextCat) => {
              setCategory(nextCat);
              setCategoryManuallyPicked(true);
              setSubView('form');
            }}
          />
        </div>
      ) : subView === 'date' ? (
        <div className="animate-slide-from-right pb-2">
          <InlineDatePicker
            value={date || todayISO}
            todayISO={todayISO}
            quickOptions={
              willSaveAsReminder
                ? [
                    { label: 'Today', iso: todayISO },
                    { label: 'Tomorrow', iso: tomorrowISO },
                  ]
                : [
                    { label: 'Today', iso: todayISO },
                    { label: 'Yesterday', iso: yesterdayISO },
                  ]
            }
            locale={dateLocale}
            onSelect={(nextISO) => {
              setDate(nextISO);
              setSubView('form');
            }}
          />
        </div>
      ) : (
        <div className="space-y-3">
          {/* Item / Bill input */}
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
              placeholder={
                willSaveAsReminder
                  ? 'Bill or reminder (e.g. Rent, Wi-Fi)'
                  : t(language, 'whatSpentOn')
              }
              aria-label="Short note"
              className="min-h-[56px] w-full rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4 text-[clamp(1.125rem,4.2vw,1.3rem)] font-medium tracking-[-0.01em] text-ink-primary placeholder:text-body placeholder:font-normal placeholder:text-ink-muted focus:border-white/30 focus:outline-none"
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

          {/* Amount input — balanced height with Name input, calm neutral border */}
          <div>
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4 py-2 focus-within:border-white/30">
              <div className="flex min-h-[40px] items-center gap-2">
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
                  className="min-w-0 flex-1 bg-transparent text-right text-[clamp(1.4rem,5.2vw,1.75rem)] font-bold tracking-[-0.02em] text-ink-primary tabular-nums placeholder:text-ink-muted/50 focus:outline-none"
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
                    className={`min-h-[32px] shrink-0 rounded-full px-3 text-meta font-semibold tabular-nums transition-colors active:scale-95 ${
                      opt.isLastPrice
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] hover:opacity-90'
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

          {/* Optional searchable note / tag */}
          {!isIncomeEntry && !willSaveAsReminder && (
            <input
              type="text"
              name="kharcha-memo-entry"
              maxLength={80}
              autoComplete="off"
              enterKeyHint="done"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="Note or tag (optional, e.g. for party)"
              aria-label="Note or tag"
              className="min-h-[42px] w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 text-ui text-ink-primary placeholder:text-meta placeholder:text-ink-muted focus:border-white/30 focus:outline-none"
            />
          )}

          {/* Steady 3-category row + in-place More › drill-down (zero jump while typing, zero color wall!) */}
          {!isIncomeEntry && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-meta font-medium text-ink-muted">
                  {t(language, 'categoryLabel')}
                </span>
                {isUnsureCategory && (
                  <span className="text-badge text-ink-muted">Tap one to remember it</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {smartThreeCategories.map((id) => {
                  const meta = getCategoryMeta(id);
                  const active = id === category;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setCategory(id);
                        setCategoryManuallyPicked(true);
                      }}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
                            }
                          : undefined
                      }
                      className={`flex min-h-[40px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-meta transition-all duration-150 active:scale-[0.97] ${
                        active
                          ? 'font-semibold text-ink-primary'
                          : 'border border-[var(--border-subtle)] bg-[var(--surface-inset)] font-medium text-ink-secondary hover:bg-white/[0.06] hover:text-ink-primary'
                      }`}
                    >
                      {active ? (
                        <span
                          style={{ backgroundColor: 'var(--accent)' }}
                          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                          aria-hidden="true"
                        >
                          <Check className="h-2.5 w-2.5 stroke-[3] text-white" />
                        </span>
                      ) : (
                        <span className="text-[13px] leading-none" aria-hidden="true">
                          {meta.emoji}
                        </span>
                      )}
                      <span className="truncate">{getCategoryShortLabel(id)}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSubView('category')}
                  aria-label="More categories"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 text-meta font-medium text-ink-muted transition-colors hover:bg-white/[0.06] hover:text-ink-primary active:scale-[0.97]"
                >
                  <span>More</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* Single-line Date row pushing cleanly in-place inside the same sheet */}
          <button
            type="button"
            onClick={() => setSubView('date')}
            aria-label={`Change date, currently ${dateDisplay}`}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-1.5 text-left transition-colors hover:border-white/[0.2] focus-visible:border-white/35 focus-visible:outline-none"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Calendar className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <span className="truncate text-ui font-medium text-ink-primary">
                {dateDisplay}
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-0.5 text-meta text-ink-muted">
              <span>{date === todayISO ? 'Today' : date === tomorrowISO ? 'Tomorrow' : 'Change'}</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>

          {/* Clean 4-option Repeat bar (NO "Off" pill — defaults to 1 mo on reminders; tap active pill to toggle off for one-time) */}
          {!isIncomeEntry && onSaveReminder && (!isEditing || isEditingReminder) && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="inline-flex items-center gap-1.5 text-meta font-medium text-ink-muted">
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Repeat</span>
                </span>
                {repeat === 'once' && (
                  <span className="text-badge text-ink-muted">One-time</span>
                )}
              </div>
              <div
                role="radiogroup"
                aria-label="Repeat frequency"
                className="grid grid-cols-4 gap-1.5"
              >
                {RECURRING_INTERVAL_OPTIONS.map((opt) => {
                  const selected = repeat === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setRepeat(selected ? 'once' : opt.value)}
                      style={
                        selected
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-text)',
                              boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
                            }
                          : undefined
                      }
                      className={`min-h-[40px] rounded-xl text-meta font-semibold transition-all duration-150 active:scale-[0.97] ${
                        selected
                          ? ''
                          : 'border border-[var(--border-subtle)] bg-[var(--surface-inset)] text-ink-secondary hover:bg-white/[0.06] hover:text-ink-primary'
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

function InlineDatePicker({
  value,
  todayISO,
  quickOptions,
  locale,
  onSelect,
}: {
  value: string;
  todayISO: string;
  quickOptions: Array<{ label: string; iso: string }>;
  locale: string;
  onSelect: (iso: string) => void;
}) {
  const initial = parseISODate(value);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);

  const monthLabel = useMemo(() => {
    const dt = new Date(viewYear, viewMonth, 1);
    try {
      return dt.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    } catch {
      return dt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    }
  }, [locale, viewYear, viewMonth]);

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
    <div className="space-y-3 pt-1">
      <div className="grid grid-cols-2 gap-2">
        {quickOptions.map((quick) => {
          const active = value === quick.iso;
          return (
            <button
              key={quick.iso}
              type="button"
              onClick={() => onSelect(quick.iso)}
              style={
                active
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                      boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
                    }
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

      <div className="grid grid-cols-7 gap-1 pb-2 text-center">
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
  );
}
