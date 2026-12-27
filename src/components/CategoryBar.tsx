import { CategoryId, getCategoryMeta } from '../data/categories';
import { formatMoney } from '../lib/currencies';

interface BreakdownItem {
  category: CategoryId;
  amount: number;
  share: number;
}

interface CategoryBarProps {
  breakdown: BreakdownItem[];
  currency: string;
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
}

export function CategoryBar({
  breakdown,
  currency,
  activeCategory,
  onSelectCategory,
}: CategoryBarProps) {
  if (breakdown.length === 0) {
    return (
      <section aria-label="Monthly category breakdown" className="px-1">
        <p className="text-[12px] text-[#64748B]">
          Top spending breakdown appears once you add an expense.
        </p>
      </section>
    );
  }

  const top = breakdown.slice(0, 5);

  return (
    <section aria-label="Monthly category breakdown" className="px-1">
      <div className="mb-2 flex items-center justify-between text-[12px] text-[#94A3B8]">
        <span className="font-medium text-[#CBD5E1]">Top spending this month</span>
        <span>Tap a category to filter</span>
      </div>

      {/* Compact horizontal stacked breakdown bar */}
      <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
        {breakdown.map((item) => {
          const meta = getCategoryMeta(item.category);
          const normalizedActive =
            activeCategory === 'Fun'
              ? 'Entertainment'
              : activeCategory === 'Plans'
                ? 'Subscriptions'
                : activeCategory;
          const isFilteringByCategory =
            normalizedActive !== 'All' &&
            normalizedActive !== 'Today' &&
            normalizedActive !== 'This Week';
          const isMuted = isFilteringByCategory && normalizedActive !== item.category;
          return (
            <button
              key={item.category}
              type="button"
              onClick={() =>
                onSelectCategory(normalizedActive === item.category ? 'All' : item.category)
              }
              title={`${meta.label}: ${formatMoney(item.amount, currency, { compact: true })}`}
              aria-label={`Filter by ${meta.label}`}
              className="h-full cursor-pointer transition-opacity duration-200 focus-visible:outline-none"
              style={{
                width: `${Math.max(item.share * 100, 5)}%`,
                backgroundColor: meta.color,
                opacity: isMuted ? 0.2 : 1,
              }}
            />
          );
        })}
      </div>

      {/* Unboxed clean typographic breakdown row (no pill soup) */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-[#CBD5E1]">
        {top.map((item) => {
          const meta = getCategoryMeta(item.category);
          const normalizedActive =
            activeCategory === 'Fun'
              ? 'Entertainment'
              : activeCategory === 'Plans'
                ? 'Subscriptions'
                : activeCategory;
          const isFilteringByCategory =
            normalizedActive !== 'All' &&
            normalizedActive !== 'Today' &&
            normalizedActive !== 'This Week';
          const isActive = normalizedActive === item.category;
          const isMuted = isFilteringByCategory && !isActive;
          return (
            <button
              key={item.category}
              type="button"
              onClick={() =>
                onSelectCategory(isActive ? 'All' : item.category)
              }
              style={{ opacity: isMuted ? 0.32 : 1 }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-1 py-0.5 transition-opacity duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 ${
                isActive ? 'font-semibold text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: meta.color }}
                aria-hidden="true"
              />
              <span>{meta.label}</span>
              <span
                className={`tabular-nums ${
                  isActive ? 'text-white' : isMuted ? 'text-[#94A3B8]' : 'text-[#E2E8F0]'
                }`}
              >
                {formatMoney(item.amount, currency, { compact: true })}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
