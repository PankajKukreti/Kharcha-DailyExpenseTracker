import { useEffect, useRef, useState, type FormEvent, type TouchEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { CATEGORIES, CategoryId } from '../data/catalog';
import { ExpenseEntry } from '../lib/storage';

interface EditEntrySheetProps {
  entry: ExpenseEntry;
  currency: string;
  onSave: (id: string, updates: { category: CategoryId; item: string; amount: number }) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function EditEntrySheet({ entry, currency, onSave, onDelete, onClose }: EditEntrySheetProps) {
  const [category, setCategory] = useState<CategoryId>(entry.category);
  const [item, setItem] = useState(entry.item);
  const [amount, setAmount] = useState(String(entry.amount));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  const touchStartYRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) {
      return;
    }
    const updateOffset = () => {
      const gap = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardOffset(gap);
    };
    updateOffset();
    vv.addEventListener('resize', updateOffset);
    vv.addEventListener('scroll', updateOffset);
    return () => {
      vv.removeEventListener('resize', updateOffset);
      vv.removeEventListener('scroll', updateOffset);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const handleDeleteClick = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
      // Auto-reset Confirm back to Delete after 3.5s (Rule #16 safety)
      confirmTimerRef.current = window.setTimeout(() => {
        confirmTimerRef.current = null;
        setConfirmDelete(false);
      }, 3500);
      return;
    }
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
    }
    onDelete(entry.id);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0 || !item.trim()) {
      return;
    }
    onSave(entry.id, {
      category,
      item: item.trim().slice(0, 32),
      amount: Math.min(Math.round(numeric), 10_000_000),
    });
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null) {
      return;
    }
    const deltaY = e.changedTouches[0].clientY - touchStartYRef.current;
    touchStartYRef.current = null;
    if (deltaY > 60) {
      onClose();
    }
  };

  const dateLabel = new Date(entry.timestamp).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-[440px] flex-col justify-end sm:absolute">
      <button
        type="button"
        aria-label="Close edit sheet"
        onClick={onClose}
        className="animate-backdrop-in absolute inset-0 bg-black/65 backdrop-blur-[2px]"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Edit expense"
        style={keyboardOffset > 0 ? { marginBottom: `${keyboardOffset}px` } : undefined}
        className="animate-sheet-up relative z-10 w-full rounded-t-[28px] border-t border-white/[0.08] bg-[#16171B] px-5 pb-[max(26px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-16px_48px_rgba(0,0,0,0.8)] transition-[margin] duration-500 ease-in-out"
      >
        <div
          className="touch-pan-y"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="mb-3 flex justify-center">
            <div className="h-1 w-9 rounded-full bg-[#6B7280]" />
          </div>

          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[19px] font-semibold text-[#F1F3F4]">Edit expense</h2>
              <p className="mt-0.5 text-[13px] text-[#A3AAB3]">{dateLabel}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-full px-4 text-[14px] font-medium text-[#C5CBD3] transition-colors duration-500 ease-in-out hover:bg-white/[0.08] hover:text-white"
            >
              Close
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[46px] rounded-xl text-[14px] font-medium transition-all duration-500 ease-in-out ${
                  category === cat
                    ? 'bg-[#293241] text-white ring-2 ring-[#60A5FA]'
                    : 'bg-[#212328] text-[#C5CBD3] hover:bg-[#292C33]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-5 gap-2.5">
            <div className="col-span-3">
              <label className="mb-1.5 block text-[12.5px] font-medium text-[#A3AAB3]">
                Item
              </label>
              <input
                type="text"
                maxLength={32}
                value={item}
                onChange={(e) => setItem(e.target.value)}
                className="h-[50px] w-full rounded-xl border border-white/[0.12] bg-[#212328] px-3.5 text-[15.5px] text-white focus:border-[#60A5FA] focus:outline-none"
              />
            </div>

            <div className="col-span-2">
              <label className="mb-1.5 block text-[12.5px] font-medium text-[#A3AAB3]">
                Amount
              </label>
              <div className="relative">
                {currency && (
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-[#A3AAB3]">
                    {currency}
                  </span>
                )}
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  maxLength={8}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/\D+/g, '').slice(0, 8))}
                  className={`h-[50px] w-full rounded-xl border border-white/[0.12] bg-[#212328] pr-3 text-[16px] font-semibold tabular-nums text-white focus:border-[#60A5FA] focus:outline-none ${
                    currency ? (currency.length > 1 ? 'pl-11' : 'pl-7') : 'pl-3.5'
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleDeleteClick}
              className={`flex h-[50px] items-center justify-center gap-1.5 rounded-xl px-4 text-[14px] font-medium transition-colors duration-500 ease-in-out ${
                confirmDelete
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#23252B] text-[#F87171] hover:bg-[#2F2124]'
              }`}
            >
              <Trash2 className="h-4 w-4" />
              <span>{confirmDelete ? 'Confirm' : 'Delete'}</span>
            </button>

            <button
              type="submit"
              disabled={!item.trim() || !amount || Number(amount) <= 0}
              className="h-[50px] flex-1 rounded-xl bg-[#2563EB] text-[15px] font-semibold text-white transition-colors duration-500 ease-in-out hover:bg-[#1D4ED8] disabled:bg-[#2A2D34] disabled:text-[#6B7280]"
            >
              Save changes
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
