import { useEffect, useMemo, useRef, useState, type FormEvent, type TouchEvent } from 'react';
import { Plus } from 'lucide-react';
import {
  CategoryId,
  formatAmount,
  getAmountOptions,
  getItemIcon,
  isEmojiIcon,
} from '../data/catalog';
import { triggerHaptic } from '../lib/haptics';
import {
  AddCustomItemResult,
  ExpenseEntry,
  getLastPrice,
  getMostRecentItemKey,
  getSortedItems,
  makeItemKey,
  TimeBucket,
} from '../lib/storage';

interface ExpenseSheetProps {
  category: CategoryId;
  initialItem?: string | null;
  highlightToken?: number;
  currency: string;
  expenses: ExpenseEntry[];
  lastPrices: Record<string, number>;
  itemCounts: Record<string, number>;
  timeCounts: Record<string, Partial<Record<TimeBucket, number>>>;
  customItems: Record<CategoryId, string[]>;
  pendingItem?: string | null;
  pendingAmount?: number | null;
  pendingId?: number | null;
  onRequestSave: (category: CategoryId, item: string, amount: number) => void;
  onAddCustomItem: (category: CategoryId, rawName: string) => AddCustomItemResult;
  onDuplicateJump: (targetCategory: CategoryId, itemName: string) => void;
  onCancelPending: () => void;
  onClose: () => void;
}

export function ExpenseSheet({
  category,
  initialItem,
  highlightToken,
  currency,
  expenses,
  lastPrices,
  itemCounts,
  timeCounts,
  customItems,
  pendingItem,
  pendingAmount,
  pendingId,
  onRequestSave,
  onAddCustomItem,
  onDuplicateJump,
  onCancelPending,
  onClose,
}: ExpenseSheetProps) {
  const orderedItems = useMemo(
    () => getSortedItems(category, itemCounts, timeCounts, customItems),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [category, customItems]
  );

  const recentItemKey = useMemo(
    () => getMostRecentItemKey(expenses, category),
    [expenses, category]
  );

  const [selectedItem, setSelectedItem] = useState<string>(
    initialItem && orderedItems.includes(initialItem) ? initialItem : orderedItems[0]
  );
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [returnToCustomAfterPick, setReturnToCustomAfterPick] = useState(false);
  const [isCreatingItem, setIsCreatingItem] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [customValue, setCustomValue] = useState('');
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const newItemInputRef = useRef<HTMLInputElement | null>(null);
  const itemButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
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

  // Switch cleanly when category changes OR when duplicate auto-jump points to an existing item
  useEffect(() => {
    setIsAddingCustom(false);
    setReturnToCustomAfterPick(false);
    setIsCreatingItem(false);
    setNewItemName('');
    setCustomValue('');

    const target =
      initialItem && orderedItems.some((i) => i.toLowerCase() === initialItem.toLowerCase())
        ? orderedItems.find((i) => i.toLowerCase() === initialItem.toLowerCase()) ?? orderedItems[0]
        : orderedItems[0];

    setSelectedItem(target);

    if (initialItem) {
      window.setTimeout(() => {
        const el = itemButtonRefs.current[target];
        el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }, 120);
    } else if (scrollRowRef.current) {
      scrollRowRef.current.scrollLeft = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, initialItem, highlightToken]);

  useEffect(() => {
    if (isAddingCustom && inputRef.current) {
      inputRef.current.focus();
      window.setTimeout(() => {
        inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 240);
    }
  }, [isAddingCustom, selectedItem]);

  useEffect(() => {
    if (isCreatingItem && newItemInputRef.current) {
      newItemInputRef.current.focus();
    }
  }, [isCreatingItem]);

  const currentLastPrice = getLastPrice(category, selectedItem, lastPrices);
  const amountOptions = useMemo(
    () => getAmountOptions(currentLastPrice, selectedItem),
    [currentLastPrice, selectedItem]
  );

  const selectedIcon = getItemIcon(selectedItem);
  const selectedIsEmoji = isEmojiIcon(selectedIcon);
  const wordCount = newItemName.trim() ? newItemName.trim().split(/\s+/).length : 0;

  const handleSelectItem = (item: string) => {
    onCancelPending();
    setIsCreatingItem(false);
    setSelectedItem(item);
    triggerHaptic(6);

    if (returnToCustomAfterPick) {
      setIsAddingCustom(true);
      setReturnToCustomAfterPick(false);
    } else {
      setIsAddingCustom(false);
      setCustomValue('');
    }
  };

  const handleChangeItemFromCustom = () => {
    setReturnToCustomAfterPick(true);
    setIsAddingCustom(false);
    inputRef.current?.blur();
  };

  const handleOpenCustom = () => {
    onCancelPending();
    setIsCreatingItem(false);
    setReturnToCustomAfterPick(false);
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
    inputRef.current?.blur();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setIsAddingCustom(false);
    setReturnToCustomAfterPick(false);
    setCustomValue('');
    onRequestSave(category, selectedItem, Math.min(Math.round(parsed), 10_000_000));
  };

  const handleCreateItemSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = onAddCustomItem(category, newItemName);
    if (res.status === 'invalid' || !res.itemName) {
      return;
    }

    setNewItemName('');
    setIsCreatingItem(false);

    if (res.status === 'exists') {
      // Automatically switch to existing category, scroll, and highlight item (zero extra taps)
      onDuplicateJump(res.category, res.itemName);
      return;
    }

    setSelectedItem(res.itemName);
    setCustomValue('');
    setIsAddingCustom(true);
    triggerHaptic(8);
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
    inputRef.current?.blur();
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
        className="animate-sheet-up relative z-10 flex max-h-[86dvh] w-full flex-col rounded-t-[28px] border-t border-white/[0.08] bg-[#16171B] shadow-[0_-16px_48px_rgba(0,0,0,0.75)] transition-all duration-500 ease-in-out"
      >
        <div
          className="touch-pan-y"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="flex justify-center pb-1.5 pt-3">
            <div className="h-1 w-9 rounded-full bg-[#6B7280]" />
          </div>

          <div className="flex items-center justify-between px-5 pb-2.5 pt-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-[19px] font-semibold tracking-[-0.01em] text-[#F1F3F4]">
                {category}
              </h2>
              {returnToCustomAfterPick && (
                <span className="text-[12.5px] font-medium text-[#93C5FD]">
                  · Choose item
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleBackdropClose}
              className="min-h-[44px] rounded-full px-4 text-[14px] font-medium text-[#C5CBD3] transition-colors duration-500 ease-in-out hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
            >
              Close
            </button>
          </div>
        </div>

        {/* Add new item inline form (checks duplicates across all 4 categories) */}
        {isCreatingItem ? (
          <form onSubmit={handleCreateItemSubmit} className="space-y-2 px-5 pb-5">
            <div className="flex items-center gap-2">
              <input
                ref={newItemInputRef}
                type="text"
                maxLength={40}
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder={`New item (e.g. Car Service)`}
                aria-label={`New item name in ${category}`}
                className="h-[50px] flex-1 rounded-2xl border border-[#60A5FA]/60 bg-[#212328] px-4 text-[15px] text-white placeholder:text-[#8E959E] focus:border-[#60A5FA] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newItemName.trim()}
                className="h-[50px] rounded-2xl bg-[#2563EB] px-4 text-[14px] font-semibold text-white transition-colors duration-500 ease-in-out hover:bg-[#1D4ED8] disabled:bg-[#2A2D34] disabled:text-[#6B7280]"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCreatingItem(false);
                  setNewItemName('');
                }}
                className="h-[50px] rounded-2xl bg-[#23252B] px-3 text-[13.5px] font-medium text-[#C5CBD3]"
              >
                Back
              </button>
            </div>
            {wordCount > 3 && (
              <p className="animate-gentle-in px-1 text-[12px] text-[#93C5FD]">
                Short names (1–3 words) fit best on buttons.
              </p>
            )}
          </form>
        ) : isAddingCustom ? (
          <div className="px-5 pb-3">
            <button
              type="button"
              onClick={handleChangeItemFromCustom}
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
          <div className="pb-3.5">
            <div
              ref={scrollRowRef}
              className="no-scrollbar flex gap-2.5 overflow-x-auto px-5 py-1 scroll-smooth"
            >
              {orderedItems.map((item) => {
                const icon = getItemIcon(item);
                const isEmoji = isEmojiIcon(icon);
                const isSelected = item === selectedItem;
                const isRecent = recentItemKey === makeItemKey(category, item);

                return (
                  <button
                    key={item}
                    ref={(el) => {
                      itemButtonRefs.current[item] = el;
                    }}
                    type="button"
                    onClick={() => handleSelectItem(item)}
                    aria-pressed={isSelected}
                    className={`relative flex h-[96px] w-[92px] shrink-0 flex-col items-center justify-start gap-1.5 rounded-[22px] px-2 pt-3.5 pb-2.5 text-center transition-all duration-500 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] ${
                      isSelected
                        ? 'bg-[#293241] ring-2 ring-[#60A5FA] text-white'
                        : 'bg-[#212328] text-[#D8DBE0] hover:bg-[#282B31]'
                    }`}
                  >
                    {isRecent && (
                      <span
                        title="Most recent"
                        aria-label="Most recent"
                        className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#60A5FA] ring-2 ring-[#16171B]"
                      />
                    )}
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center leading-none ${
                        isEmoji
                          ? 'text-[26px]'
                          : 'rounded-full bg-white/[0.09] text-[17px] font-semibold text-[#F1F3F4]'
                      }`}
                      aria-hidden="true"
                    >
                      {icon}
                    </span>
                    <span className="flex min-h-[28px] items-center justify-center">
                      <span className="line-clamp-2 text-[12px] font-medium leading-[1.15]">
                        {item}
                      </span>
                    </span>
                  </button>
                );
              })}

              {/* + Add new tile */}
              <button
                type="button"
                onClick={() => {
                  onCancelPending();
                  setIsCreatingItem(true);
                }}
                className="flex h-[96px] w-[84px] shrink-0 flex-col items-center justify-start gap-1.5 rounded-[22px] border border-dashed border-white/[0.18] bg-[#1B1D22] px-2 pt-3.5 pb-2.5 text-center text-[#93C5FD] transition-colors duration-500 ease-in-out hover:border-[#60A5FA]/60 hover:bg-[#232732] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#60A5FA]/15">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="flex min-h-[28px] items-center justify-center text-[12px] font-medium leading-[1.15]">
                  Add new
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Plain English label "Add amount" + preset buttons + "Other" (no repeated labels) */}
        {!isCreatingItem && (
          <div className="px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-0.5">
            {!isAddingCustom && (
              <p className="mb-2 text-[12.5px] font-medium text-[#A3AAB3]">
                Add amount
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
                    placeholder="Type amount"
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
                  Save
                </button>
              </form>
            ) : (
              <div className="flex items-stretch gap-2">
                {amountOptions.map((opt) => {
                  const isPendingThis =
                    pendingId !== null &&
                    pendingItem === selectedItem &&
                    pendingAmount === opt.value;

                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onRequestSave(category, selectedItem, opt.value)}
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
                          key={pendingId}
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
                  className="flex h-[54px] shrink-0 items-center justify-center rounded-2xl border border-white/[0.12] bg-[#1C1E23] px-4 text-[14px] font-medium whitespace-nowrap text-[#E8EAED] transition-colors duration-500 ease-in-out hover:bg-[#262930] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
                >
                  Other
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
