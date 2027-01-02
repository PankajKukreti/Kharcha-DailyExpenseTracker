import { useMemo, useState } from 'react';
import { Check, EyeOff } from 'lucide-react';
import { CategoryId, getCategoryMeta } from '../data/categories';
import { formatMoney } from '../lib/currencies';
import { Transaction } from '../lib/store';
import { SheetShell } from './SheetShell';

interface CategoryFilterSheetProps {
  transactions: Transaction[];
  currency: string;
  scopeLabel?: string;
  includedCategories: CategoryId[];
  excludedCategories: CategoryId[];
  onApply: (included: CategoryId[], excluded: CategoryId[]) => void;
  onClose: () => void;
}

export function CategoryFilterSheet({
  transactions,
  currency,
  scopeLabel,
  includedCategories,
  excludedCategories,
  onApply,
  onClose,
}: CategoryFilterSheetProps) {
  const [included, setIncluded] = useState<CategoryId[]>(includedCategories);
  const [excluded, setExcluded] = useState<CategoryId[]>(excludedCategories);

  // Only show categories that actually have saved entries, sorted A -> Z with Other last.
  const usedCategories = useMemo(() => {
    const map = new Map<CategoryId, { count: number; total: number }>();
    for (const tx of transactions) {
      const prev = map.get(tx.category) ?? { count: 0, total: 0 };
      map.set(tx.category, { count: prev.count + 1, total: prev.total + Math.abs(tx.amount) });
    }
    // Keep any currently active filter visible even if count just dropped
    for (const c of [...includedCategories, ...excludedCategories]) {
      if (!map.has(c)) map.set(c, { count: 0, total: 0 });
    }
    return Array.from(map.entries())
      .map(([id, stats]) => ({ id, ...stats }))
      .sort((a, b) => {
        if (a.id === 'Other') return 1;
        if (b.id === 'Other') return -1;
        return getCategoryMeta(a.id).label.localeCompare(getCategoryMeta(b.id).label);
      });
  }, [excludedCategories, includedCategories, transactions]);

  const previewStats = useMemo(() => {
    const filtered = transactions.filter((tx) => {
      if (included.length > 0 && !included.includes(tx.category)) return false;
      if (excluded.includes(tx.category)) return false;
      return true;
    });
    const total = filtered.reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
    return { count: filtered.length, total };
  }, [excluded, included, transactions]);

  const hasSelection = included.length > 0 || excluded.length > 0;

  const toggleInclude = (id: CategoryId) => {
    setExcluded((prev) => prev.filter((c) => c !== id));
    setIncluded((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const toggleExclude = (id: CategoryId) => {
    setIncluded((prev) => prev.filter((c) => c !== id));
    setExcluded((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const footer = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={!hasSelection}
        onClick={() => {
          setIncluded([]);
          setExcluded([]);
        }}
        className={`min-h-[46px] shrink-0 rounded-[14px] border px-4 text-ui font-medium transition-colors ${
          hasSelection
            ? 'border-[var(--border-subtle)] bg-white/[0.05] text-ink-primary hover:bg-white/[0.1]'
            : 'cursor-not-allowed border-[var(--border-subtle)] bg-transparent text-ink-muted opacity-50'
        }`}
      >
        Reset
      </button>
      <button
        type="button"
        onClick={() => {
          onApply(included, excluded);
          onClose();
        }}
        style={{ backgroundColor: 'var(--accent)' }}
        className="min-h-[46px] flex-1 rounded-[14px] px-4 text-ui font-semibold text-white tabular-nums transition-opacity hover:opacity-90 active:scale-[0.98]"
      >
        Show {previewStats.count} {previewStats.count === 1 ? 'entry' : 'entries'} ·{' '}
        {formatMoney(previewStats.total, currency, { compact: true })}
      </button>
    </div>
  );

  return (
    <SheetShell
      ariaLabel="Filter categories"
      title="Filter categories"
      headerMeta={scopeLabel ? `${scopeLabel}` : 'Show only or hide'}
      maxWidthClass="sm:max-w-[480px]"
      zIndexClass="z-50"
      footer={footer}
      onClose={onClose}
    >
      <div className="space-y-2 pb-1">
        {usedCategories.length === 0 ? (
          <p className="py-6 text-center text-ui text-ink-muted">
            Add an expense to filter by category.
          </p>
        ) : (
          <>
            <p className="px-0.5 text-meta text-ink-muted">
              Pick one or more to show only, or tap Hide to exclude.
            </p>
            <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              {usedCategories.map((item, idx) => {
                const meta = getCategoryMeta(item.id);
                const isIncluded = included.includes(item.id);
                const isExcluded = excluded.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`flex min-h-[54px] items-center justify-between gap-2 px-3 py-2 ${
                      idx > 0 ? 'border-t border-[var(--border-subtle)]' : ''
                    } ${isExcluded ? 'opacity-70' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleInclude(item.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-ui font-medium ${
                            isExcluded
                              ? 'text-ink-muted line-through'
                              : isIncluded
                                ? 'text-ink-primary'
                                : 'text-ink-primary'
                          }`}
                        >
                          {meta.label}
                        </span>
                        <span className="block truncate text-badge text-ink-muted tabular-nums">
                          {item.count} {item.count === 1 ? 'entry' : 'entries'} ·{' '}
                          {formatMoney(item.total, currency, { compact: true })}
                        </span>
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-pressed={isIncluded}
                        onClick={() => toggleInclude(item.id)}
                        style={
                          isIncluded
                            ? {
                                backgroundColor: 'var(--accent-soft)',
                                color: 'var(--accent-text)',
                                boxShadow: 'inset 0 0 0 1px var(--accent-ring)',
                              }
                            : undefined
                        }
                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 text-badge font-semibold transition-colors active:scale-95 ${
                          isIncluded
                            ? ''
                            : 'bg-white/[0.06] text-ink-secondary hover:bg-white/[0.12] hover:text-ink-primary'
                        }`}
                      >
                        {isIncluded && <Check className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />}
                        <span>Only</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={isExcluded}
                        aria-label={`Hide ${meta.label}`}
                        onClick={() => toggleExclude(item.id)}
                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 text-badge font-semibold transition-colors active:scale-95 ${
                          isExcluded
                            ? 'bg-[#FB7185]/18 text-[#FDA4AF] ring-1 ring-[#FB7185]/40'
                            : 'bg-white/[0.06] text-ink-muted hover:bg-white/[0.12] hover:text-ink-primary'
                        }`}
                      >
                        <EyeOff className="h-3 w-3" aria-hidden="true" />
                        <span>Hide</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </SheetShell>
  );
}
