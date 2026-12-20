import { useMemo, useState } from 'react';
import { Delete, Trash2, X } from 'lucide-react';
import { CATEGORIES, CategoryId, TransactionType } from '../data/categories';
import { getItemSuggestions } from '../data/catalog';
import { getCurrencySpec } from '../lib/currencies';
import { evaluateQuickMath, shiftLocalDateISO, toLocalDateISO } from '../lib/parser';
import { Transaction } from '../lib/store';

interface ManualEntryDrawerProps {
  currency: string;
  initialEntry?: Partial<Transaction> & { id?: string };
  recentTransactions?: Transaction[];
  customQuickItems?: Record<string, string[]>;
  onSave: (payload: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

const KEYPAD_KEYS = ['7', '8', '9', '+', '4', '5', '6', '-', '1', '2', '3', 'C', '.', '0', '00', 'DEL'] as const;

const DEFAULT_QUICK_ITEMS: Record<CategoryId, string[]> = {
  Food: ['Tea', 'Coffee', 'Lunch', 'Snacks', 'Dinner', 'Breakfast'],
  Transport: ['Auto', 'Uber', 'Fuel', 'Metro', 'Bus', 'Parking'],
  Groceries: ['Milk', 'Bread', 'Butter', 'Eggs', 'Veggies', 'Fruits'],
  Bills: ['Electricity', 'Internet', 'Rent', 'Water', 'Mobile Plan'],
  Shopping: ['Clothes', 'Shoes', 'Gadgets', 'Gifts'],
  Health: ['Medicine', 'Doctor', 'Gym', 'Vitamins'],
  Entertainment: ['Movie', 'Gaming', 'Outing', 'Event'],
  Subscriptions: ['Netflix', 'Spotify', 'Hotstar', 'Prime Video'],
  Income: ['Salary', 'Freelance', 'Refund', 'Bonus'],
  Other: ['Tip', 'Donation', 'Misc'],
};

export function ManualEntryDrawer({
  currency,
  initialEntry,
  recentTransactions = [],
  customQuickItems = {},
  onSave,
  onDelete,
  onClose,
}: ManualEntryDrawerProps) {
  const spec = getCurrencySpec(currency);
  const isEditing = Boolean(initialEntry?.id);

  const [expr, setExpr] = useState(
    initialEntry?.amount ? String(initialEntry.amount) : ''
  );
  const [type, setType] = useState<TransactionType>(initialEntry?.type ?? 'expense');
  const [category, setCategory] = useState<CategoryId>(
    initialEntry?.category ?? (initialEntry?.type === 'income' ? 'Income' : 'Food')
  );
  const [date, setDate] = useState(initialEntry?.date ?? toLocalDateISO());
  const [note, setNote] = useState(initialEntry?.note ?? '');
  const [noteFocused, setNoteFocused] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const previewAmount = evaluateQuickMath(expr, currency);
  const hasMathOp = /[+-]/.test(expr.slice(1));

  const todayISO = toLocalDateISO();
  const yesterdayISO = shiftLocalDateISO(-1);

  // Build quick-tap row: most-used saved items -> Personalize picks -> smart category defaults
  const quickItems = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const tx of recentTransactions) {
      if (tx.category !== category) continue;
      const clean = tx.note.trim();
      if (!clean || clean.length > 16 || clean.split(/\s+/).length > 2) continue;
      const key = clean.toLowerCase();
      const prev = counts.get(key);
      counts.set(key, { label: prev?.label ?? clean, count: (prev?.count ?? 0) + 1 });
    }
    const frequent = [...counts.values()]
      .sort((a, b) => b.count - a.count)
      .map((x) => x.label);

    const personalized = customQuickItems[category] ?? [];
    const defaults = DEFAULT_QUICK_ITEMS[category] ?? [];

    const seen = new Set<string>();
    const merged: string[] = [];
    for (const item of [...frequent, ...personalized, ...defaults]) {
      const k = item.trim().toLowerCase();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      merged.push(item.trim());
      if (merged.length >= 10) break;
    }
    return merged;
  }, [category, customQuickItems, recentTransactions]);

  // Shared cleaned-up prefix suggestions (e.g. "Te" -> "Tea" only)
  const typedSuggestions = useMemo(() => {
    if (!noteFocused || !note.trim() || type === 'income') return [];
    const emptyCustom = { Household: [], Shopping: [], Utility: [], Extra: [] };
    return getItemSuggestions(note, emptyCustom, {}, 4).map((s) => s.item);
  }, [note, noteFocused, type]);

  const handleKeyPress = (key: (typeof KEYPAD_KEYS)[number]) => {
    setErrorMsg(null);
    if (key === 'C') {
      setExpr('');
      return;
    }
    if (key === 'DEL') {
      setExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '+' || key === '-') {
      setExpr((prev) => {
        if (!prev) return prev;
        if (prev.endsWith('+') || prev.endsWith('-')) {
          return prev.slice(0, -1) + key;
        }
        return prev + key;
      });
      return;
    }
    if (key === '.') {
      const parts = expr.split(/[+-]/);
      if (parts[parts.length - 1]?.includes('.')) return;
      setExpr((prev) => (prev ? `${prev}.` : '0.'));
      return;
    }
    setExpr((prev) => (prev.length >= 22 ? prev : prev + key));
  };

  const handleSubmit = () => {
    const finalAmount = evaluateQuickMath(expr, currency);
    if (finalAmount === null || finalAmount <= 0) {
      setErrorMsg('Enter an amount greater than zero.');
      return;
    }
    const cleanNote = note.trim() || (type === 'income' ? 'Income' : category);
    onSave(
      {
        amount: finalAmount,
        type,
        category: type === 'income' ? 'Income' : category,
        paymentMode: initialEntry?.paymentMode,
        date: date || todayISO,
        note: cleanNote.slice(0, 60),
      },
      initialEntry?.id
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit entry' : 'Add entry manually'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[90dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-t-[28px] border border-white/[0.1] bg-[#10141C] shadow-[0_-20px_64px_rgba(0,0,0,0.72)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.06] px-5 pb-2 pt-3">
          <h2 className="text-[16px] font-semibold text-white">
            {isEditing ? 'Edit entry' : 'Quick manual entry'}
          </h2>
          <div className="flex items-center gap-1.5">
            {isEditing && onDelete && initialEntry?.id && (
              <button
                type="button"
                onClick={() => {
                  if (confirmDelete) {
                    onDelete(initialEntry.id!);
                  } else {
                    setConfirmDelete(true);
                    window.setTimeout(() => setConfirmDelete(false), 3500);
                  }
                }}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors ${
                  confirmDelete
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-white/[0.06] text-[#FB7185] hover:bg-[#DC2626]/20'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{confirmDelete ? 'Tap to delete' : 'Delete'}</span>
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

        {/* Scrollable Body — compact enough to show Date & Short note without scrolling on phones */}
        <div className="no-scrollbar flex-1 overflow-y-auto px-4 py-2">
          {/* Type toggle (Expense / Income) */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/40 p-1">
            <button
              type="button"
              onClick={() => {
                setType('expense');
                if (category === 'Income') setCategory('Food');
              }}
              className={`min-h-[34px] rounded-lg text-[13.5px] font-semibold transition-colors ${
                type === 'expense'
                  ? 'bg-[#EA580C] text-white shadow-sm'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => {
                setType('income');
                setCategory('Income');
              }}
              className={`min-h-[34px] rounded-lg text-[13.5px] font-semibold transition-colors ${
                type === 'income'
                  ? 'bg-[#059669] text-white shadow-sm'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Income
            </button>
          </div>

          {/* Amount display + compact built-in + / - calculator keypad */}
          <div className="mt-1.5 rounded-xl border border-white/[0.08] bg-[#090C12] px-3.5 py-1.5 text-right">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-medium text-[#64748B]">{spec.code}</span>
              <span className="text-[22px] font-bold tracking-[-0.02em] text-white tabular-nums">
                {spec.symbol} {expr || '0'}
              </span>
            </div>
            {hasMathOp && previewAmount !== null && (
              <p className="text-[11.5px] font-medium text-[#34D399] tabular-nums">
                = {spec.symbol}{previewAmount}
              </p>
            )}
            {errorMsg && <p className="mt-0.5 text-left text-[11.5px] text-[#FB7185]">{errorMsg}</p>}
          </div>

          <div className="mt-1.5 grid grid-cols-4 gap-1">
            {KEYPAD_KEYS.map((key) => {
              const isOp = key === '+' || key === '-';
              const isClear = key === 'C';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeyPress(key)}
                  className={`flex min-h-[34px] items-center justify-center rounded-lg text-[15px] font-semibold tabular-nums transition-transform active:scale-95 ${
                    isOp
                      ? 'bg-[#1E293B] text-[#FDBA74] hover:bg-[#334155]'
                      : isClear
                        ? 'bg-white/[0.06] text-[#FB7185] hover:bg-white/[0.12]'
                        : 'bg-white/[0.06] text-[#F1F5F9] hover:bg-white/[0.12]'
                  }`}
                >
                  {key === 'DEL' ? <Delete className="h-4 w-4" /> : key}
                </button>
              );
            })}
          </div>

          {/* Category — single horizontal scrollable row so full names never truncate */}
          <div className="mt-2">
            <p className="mb-1 text-[11.5px] font-medium text-[#94A3B8]">Category</p>
            <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5">
              {CATEGORIES.map((cat) => {
                const selected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategory(cat.id);
                      if (cat.id === 'Income') setType('income');
                      else setType('expense');
                    }}
                    className={`flex min-h-[48px] min-w-[68px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-1 transition-colors ${
                      selected
                        ? 'border-white/40 bg-white/[0.14] text-white'
                        : 'border-white/[0.06] bg-white/[0.03] text-[#94A3B8] hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="text-[16px] leading-none" aria-hidden="true">
                      {cat.emoji}
                    </span>
                    <span className="whitespace-nowrap text-[10.5px] font-medium">
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick-tap item chips (short 1-2 word frequent -> Personalize picks -> defaults) */}
          {quickItems.length > 0 && (
            <div className="mt-1.5">
              <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5">
                {quickItems.map((label) => {
                  const active = note.trim().toLowerCase() === label.toLowerCase();
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setNote(label)}
                      className={`min-h-[30px] shrink-0 whitespace-nowrap rounded-full px-3 text-[12px] font-medium transition-colors ${
                        active
                          ? 'bg-[#F97316] text-white'
                          : 'bg-white/[0.07] text-[#E2E8F0] hover:bg-white/[0.14]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Date (1-tap Today / Yesterday pills + date picker) */}
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDate(todayISO)}
              className={`min-h-[34px] shrink-0 rounded-full px-3 text-[12.5px] font-medium transition-colors ${
                date === todayISO
                  ? 'bg-white text-[#0F172A]'
                  : 'bg-white/[0.07] text-[#CBD5E1] hover:bg-white/[0.12]'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setDate(yesterdayISO)}
              className={`min-h-[34px] shrink-0 rounded-full px-3 text-[12.5px] font-medium transition-colors ${
                date === yesterdayISO
                  ? 'bg-white text-[#0F172A]'
                  : 'bg-white/[0.07] text-[#CBD5E1] hover:bg-white/[0.12]'
              }`}
            >
              Yesterday
            </button>
            <input
              type="date"
              value={date}
              max={todayISO}
              onChange={(e) => setDate(e.target.value || todayISO)}
              aria-label="Pick date"
              className="min-h-[34px] min-w-0 flex-1 rounded-full border border-white/[0.1] bg-[#090C12] px-2.5 text-[12.5px] text-[#E2E8F0] focus:border-[#F97316] focus:outline-none"
            />
          </div>

          {/* Short Note (with prefix suggestions when typing) */}
          <div className="mt-2">
            {typedSuggestions.length > 0 && (
              <div className="mb-1 flex flex-wrap gap-1.5">
                {typedSuggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setNote(sug);
                    }}
                    className="min-h-[28px] rounded-full bg-[#1E293B] px-2.5 text-[11.5px] font-medium text-[#FDBA74] ring-1 ring-[#F97316]/30 hover:bg-[#334155]"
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
              onChange={(e) => setNote(e.target.value)}
              placeholder="Short note (e.g. Tea, Coffee)"
              aria-label="Short note"
              className="min-h-[38px] w-full rounded-xl border border-white/[0.1] bg-[#090C12] px-3.5 text-[14px] text-white placeholder:text-[#64748B] focus:border-[#F97316] focus:outline-none"
            />
          </div>
        </div>

        {/* Sticky Footer — Save button ALWAYS stays reachable without scrolling */}
        <div className="shrink-0 border-t border-white/[0.06] bg-[#10141C] px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2.5">
          <button
            type="button"
            onClick={handleSubmit}
            className={`min-h-[46px] w-full rounded-2xl text-[15px] font-semibold text-white transition-colors ${
              type === 'income'
                ? 'bg-[#059669] hover:bg-[#047857]'
                : 'bg-[#EA580C] hover:bg-[#C2410C]'
            }`}
          >
            {isEditing ? 'Update entry' : `Save ${type}`}
          </button>
        </div>
      </div>
    </div>
  );
}
