import { useEffect, useMemo, useRef, useState, type FormEvent, type TouchEvent } from 'react';
import {
  CategoryId,
  formatAmount,
  getAmountOptions,
  getItemIcon,
  isEmojiIcon,
} from '../data/catalog';
import { triggerHaptic } from '../lib/haptics';
import {
  ExpenseEntry,
  getLastPrice,
  getPastPrices,
  getSortedItems,
  TimeBucket,
} from '../lib/storage';

interface ExpenseSheetProps {
  category: CategoryId;
  currency: string;
  expenses: ExpenseEntry[];
  lastPrices: Record<string, number>;
  itemCounts: Record<string, number>;
  timeCounts: Record<string, Partial<Record<TimeBucket, number>>>;
  customItems: Record<CategoryId, string[]>;
  onSave: (category: CategoryId, item: string, amount: number) => void;
  onClose: () => void;
}

interface PendingSave {
  id: number;
  item: string;
  amount: number;
  source: 'preset' | 'custom';
}

export function ExpenseSheet({
  category,
  currency,
  expenses,
  lastPrices,
  itemCounts,
  timeCounts,
  customItems,
  onSave,
  onClose,
}: ExpenseSheetProps) {
  const orderedItems = useMemo(
    () => getSortedItems(category, itemCounts, timeCounts, customItems),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [category]
  );

  const [selectedItem, setSelectedItem] = useState<string>(orderedItems[0]);
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customValue, setCustomValue] = useState('');
  const [pending, setPending] = useState<PendingSave | null>(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  const timerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRowRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);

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

  const clearPendingTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPendingTimer();
    };
  }, []);

  useEffect(() => {
    clearPendingTimer();
    setPending(null);
    setIsAddingCustom(false);
    setCustomValue('');
    setSelectedItem(orderedItems[0]);
    if (scrollRowRef.current) {
      scrollRowRef.current.scrollLeft = 0;
    }
  }, [category, orderedItems]);

  useEffect(() => {
    if (isAddingCustom && inputRef.current) {
      inputRef.current.focus();
      window.setTimeout(() => {
        inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 280);
    }
  }, [isAddingCustom]);

  const currentLastPrice = getLastPrice(category, selectedItem, lastPrices);
  const pastPrices = useMemo(
    () => getPastPrices(category, selectedItem, expenses, currentLastPrice),
    [category, selectedItem, expenses, currentLastPrice]
  );
  const amountOptions = useMemo(
    () => getAmountOptions(currentLastPrice, selectedItem, pastPrices),
    [currentLastPrice, selectedItem, pastPrices]
  );

  const selectedIcon = getItemIcon(selectedItem);
  const selectedIsEmoji = isEmojiIcon(selectedIcon);

  const startAutoSave = (amount: number, source: 'preset' | 'custom') => {
    if (!Number.isFinite(amount) || amount <= 0) {
      return;
    }
    const roundedAmount = Math.min(Math.round(amount), 10_000_000);
    clearPendingTimer();
    triggerHaptic(10);

    const saveId = Date.now();
    const itemToSave = selectedItem;
    setPending({ id: saveId, item: itemToSave, amount: roundedAmount, source });

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setPending(null);
      setIsAddingCustom(false);
      setCustomValue('');
      triggerHaptic([12, 30, 12]);
      onSave(category, itemToSave, roundedAmount);
    }, 2000);
  };

  const handleSelectItem = (item: string) => {
    clearPendingTimer();
    setPending(null);
    setIsAddingCustom(false);
    setCustomValue('');
    setSelectedItem(item);
    triggerHaptic(6);
  };

  const handleOpenCustom = () => {
    clearPendingTimer();
    setPending(null);
    setCustomValue('');
    setIsAddingCustom(true);
  };

  const handleCustomSubmit = (e?: FormEvent) => {
    if (e) {
      e.preventDefault();
    }
    const parsed = Number(customValue);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    if (inputRef.current) {
      inputRef.current.blur();
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setIsAddingCustom(false);
    setCustomValue('');
    startAutoSave(parsed, 'custom');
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

  const handleBackdropClose = () => {
    if (inputRef.current) {
      inputRef.current.blur();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 mx-auto flex max-w-[440px] flex-col justify-end sm:absolute">
      <button
        type="button"
        aria-label="Close sheet"
        onClick={handleBackdropClose}
        className="animate-backdrop-in absolute inset-0 bg-black/60 backdrop-blur-[2px]"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label={category}
        style={keyboardOffset > 0 ? { paddingBottom: `${keyboardOffset}px` } : undefined}
        className={`animate-sheet-up relative z-10 flex w-full flex-col rounded-t-[28px] border-t border-white/[0.08] bg-[#16171B] shadow-[0_-16px_48px_rgba(0,0,0,0.75)] transition-all duration-500 ease-in-out ${
          isAddingCustom ? 'max-h-[90dvh]' : 'min-h-[44dvh] max-h-[62dvh]'
        }`}
      >
        <div
          className="touch-pan-y"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="flex justify-center pt-3 pb-2">
            <div className="h-1 w-9 rounded-full bg-[#6B7280]" />
          </div>

          <div className="flex items-center justify-between px-5 pb-3 pt-1">
            <h2 className="text-[19px] font-semibold tracking-[-0.01em] text-[#F1F3F4]">
              {category}
            </h2>
            <button
              type="button"
              onClick={handleBackdropClose}
              className="min-h-[44px] rounded-full px-4 text-[14px] font-medium text-[#C5CBD3] transition-colors duration-500 ease-in-out hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
            >
              Close
            </button>
          </div>
        </div>

        {/* When typing custom amount, collapse tile row so nothing ever clips under the keyboard */}
        {isAddingCustom ? (
          <div className="px-5 pb-3">
            <button
              type="button"
              onClick={() => {
                inputRef.current?.blur();
                setIsAddingCustom(false);
              }}
              className="flex min-h-[46px] w-full items-center justify-between rounded-2xl bg-[#212328] px-4 text-left text-[14.5px] font-medium text-[#F1F3F4] transition-colors duration-500 ease-in-out hover:bg-[#2A2D35]"
            >
              <span className="flex items-center gap-2.5 truncate">
                <span aria-hidden="true" className={selectedIsEmoji ? 'text-[20px]' : 'text-[14px]'}>
                  {selectedIcon}
                </span>
                <span className="truncate">{selectedItem}</span>
              </span>
              <span className="ml-3 shrink-0 text-[13px] font-medium text-[#93C5FD]">
                Change
              </span>
            </button>
          </div>
        ) : (
          <div className="pb-4">
            <div
              ref={scrollRowRef}
              className="no-scrollbar flex gap-2.5 overflow-x-auto px-5 py-1 scroll-smooth"
            >
              {orderedItems.map((item) => {
                const icon = getItemIcon(item);
                const isEmoji = isEmojiIcon(icon);
                const isSelected = item === selectedItem;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleSelectItem(item)}
                    aria-pressed={isSelected}
                    className={`flex h-[96px] w-[88px] shrink-0 flex-col items-center justify-center gap-2 rounded-[22px] px-2 text-center transition-all duration-500 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] ${
                      isSelected
                        ? 'bg-[#293241] ring-2 ring-[#60A5FA] text-white'
                        : 'bg-[#212328] text-[#D8DBE0] hover:bg-[#282B31]'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 items-center justify-center leading-none ${
                        isEmoji
                          ? 'text-[26px]'
                          : 'rounded-full bg-white/[0.09] text-[17px] font-semibold text-[#F1F3F4]'
                      }`}
                      aria-hidden="true"
                    >
                      {icon}
                    </span>
                    <span className="line-clamp-2 text-[12.5px] font-medium leading-[1.2]">
                      {item}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quiet helper label + Amount row */}
        <div className="mt-auto px-5 pb-[max(26px,env(safe-area-inset-bottom))] pt-1">
          {currentLastPrice !== null && !isAddingCustom && (
            <p className="mb-2 text-[12.5px] font-medium text-[#A3AAB3]">
              From your last rate
            </p>
          )}

          {isAddingCustom ? (
            <form onSubmit={handleCustomSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                {currency && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] font-medium text-[#A3AAB3]"
                  >
                    {currency}
                  </span>
                )}
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  enterKeyHint="done"
                  maxLength={8}
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value.replace(/\D+/g, '').slice(0, 8))}
                  placeholder="Enter amount"
                  aria-label={`Amount for ${selectedItem}`}
                  className={`h-[52px] w-full rounded-2xl border border-[#60A5FA]/60 bg-[#212328] pr-3 text-[17px] font-semibold tabular-nums text-white placeholder:font-normal placeholder:text-[#8E959E] focus:border-[#60A5FA] focus:outline-none ${
                    currency ? (currency.length > 1 ? 'pl-14' : 'pl-9') : 'pl-4'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={!customValue || Number(customValue) <= 0}
                className="h-[52px] shrink-0 rounded-2xl bg-[#2563EB] px-6 text-[15px] font-semibold text-white transition-colors duration-500 ease-in-out hover:bg-[#1D4ED8] disabled:bg-[#2A2D34] disabled:text-[#6B7280] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
              >
                OK
              </button>
            </form>
          ) : (
            <div className="flex items-stretch gap-2">
              {amountOptions.map((opt) => {
                const isPendingThis =
                  pending !== null &&
                  pending.item === selectedItem &&
                  pending.amount === opt.value &&
                  pending.source === 'preset';

                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => startAutoSave(opt.value, 'preset')}
                    className={`relative flex h-[54px] flex-1 items-center justify-center overflow-hidden rounded-2xl px-1.5 text-[16px] font-semibold tabular-nums whitespace-nowrap transition-all duration-500 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] ${
                      isPendingThis
                        ? 'bg-[#1D4ED8] text-white ring-2 ring-[#93C5FD]'
                        : opt.isLastPrice
                          ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                          : 'bg-[#23252B] text-[#E8EAED] hover:bg-[#2C2F37]'
                    }`}
                  >
                    <span className="relative z-10">{formatAmount(opt.value, currency)}</span>
                    {isPendingThis && (
                      <span
                        key={pending.id}
                        aria-hidden="true"
                        className="animate-countdown-bar absolute inset-x-0 bottom-0 h-1 bg-[#93C5FD]"
                      />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleOpenCustom}
                className="flex h-[54px] shrink-0 items-center justify-center rounded-2xl border border-white/[0.12] bg-[#1C1E23] px-3.5 text-[13.5px] font-medium whitespace-nowrap text-[#E8EAED] transition-colors duration-500 ease-in-out hover:bg-[#262930] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
              >
                Add amount
              </button>
            </div>
          )}

          {pending && (
            <div className="animate-gentle-in mt-3 overflow-hidden rounded-xl bg-[#20242C] px-3.5 py-2.5">
              <div className="flex items-center justify-between text-[13.5px] text-[#E5E7EB]">
                <span>
                  Saving <strong className="font-semibold text-white">{pending.item}</strong>{' '}
                  <span className="tabular-nums font-semibold text-[#93C5FD]">
                    {formatAmount(pending.amount, currency)}
                  </span>
                  …
                </span>
              </div>
              {pending.source === 'custom' && (
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    key={pending.id}
                    className="animate-countdown-bar h-full w-full bg-[#60A5FA]"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
