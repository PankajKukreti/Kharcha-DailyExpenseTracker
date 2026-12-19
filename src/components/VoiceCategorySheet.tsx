import { useRef, type TouchEvent } from 'react';
import { CATEGORIES, CategoryId, formatAmount } from '../data/catalog';

interface VoiceCategorySheetProps {
  itemLabel: string;
  amount: number;
  currency: string;
  onSelectCategory: (category: CategoryId) => void;
  onClose: () => void;
}

export function VoiceCategorySheet({
  itemLabel,
  amount,
  currency,
  onSelectCategory,
  onClose,
}: VoiceCategorySheetProps) {
  const touchStartYRef = useRef<number | null>(null);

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

  return (
    <div className="fixed inset-0 z-40 mx-auto flex max-w-[440px] flex-col justify-end sm:absolute">
      <button
        type="button"
        aria-label="Cancel category selection"
        onClick={onClose}
        className="animate-backdrop-in absolute inset-0 bg-black/60 backdrop-blur-[2px]"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Which category?"
        className="animate-sheet-up relative z-10 w-full rounded-t-[28px] border-t border-white/[0.08] bg-[#16171B] px-5 pb-[max(26px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-16px_48px_rgba(0,0,0,0.75)]"
      >
        <div
          className="touch-pan-y"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="mb-4 flex justify-center">
            <div className="h-1 w-9 rounded-full bg-[#6B7280]" />
          </div>

          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[19px] font-semibold text-[#F1F3F4]">
                Which category?
              </h2>
              <p className="mt-1 text-[14.5px] text-[#A3AAB3]">
                {itemLabel}{' '}
                <span className="tabular-nums text-[#E8EAED]">
                  {formatAmount(amount, currency)}
                </span>
              </p>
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

        <div className="grid grid-cols-2 gap-3">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              className="flex min-h-[58px] items-center justify-center rounded-2xl bg-[#23252B] px-4 text-[15.5px] font-medium text-[#F1F3F4] transition-colors duration-500 ease-in-out hover:bg-[#2C2F37] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
            >
              {category}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
