import { useMemo, useRef, useState, type TouchEvent } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_COLORS,
  CategoryId,
  formatAmount,
  getDisplayItemName,
  getItemIcon,
  isEmojiIcon,
} from '../data/catalog';
import { ExpenseEntry, exportMonthCSV } from '../lib/storage';
import { EditEntrySheet } from './EditEntrySheet';

interface HistoryViewProps {
  expenses: ExpenseEntry[];
  currency: string;
  isDemo: boolean;
  onClose: () => void;
  onUpdateEntry: (id: string, updates: { category: CategoryId; item: string; amount: number }) => void;
  onDeleteEntry: (id: string) => void;
  onNotify: (text: string) => void;
}

function formatEntryDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function HistoryView({
  expenses,
  currency,
  isDemo,
  onClose,
  onUpdateEntry,
  onDeleteEntry,
  onNotify,
}: HistoryViewProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [mode, setMode] = useState<'byItem' | 'all'>('byItem');
  const [openCategories, setOpenCategories] = useState<Partial<Record<CategoryId, boolean>>>({
    Household: true,
  });
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [editingEntry, setEditingEntry] = useState<ExpenseEntry | null>(null);

  const swipeStartXRef = useRef<number | null>(null);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDay(null);
  };

  const isCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth();

  const jumpToCurrentMonth = () => {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDay(null);
  };

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const shortMonthLabel = new Date(viewYear, viewMonth, 1).toLocaleString(undefined, {
    month: 'short',
  });

  const monthEntries = useMemo(
    () =>
      expenses
        .filter((e) => {
          const d = new Date(e.timestamp);
          return d.getFullYear() === viewYear && d.getMonth() === viewMonth;
        })
        .sort((a, b) => b.timestamp - a.timestamp),
    [expenses, viewYear, viewMonth]
  );

  const monthTotal = useMemo(
    () => monthEntries.reduce((sum, e) => sum + e.amount, 0),
    [monthEntries]
  );

  const categoryTotals = useMemo(() => {
    const totals: Record<CategoryId, number> = {
      Household: 0,
      Shopping: 0,
      Utility: 0,
      Extra: 0,
    };
    for (const e of monthEntries) {
      totals[e.category] += e.amount;
    }
    return totals;
  }, [monthEntries]);

  const categoryGroups = useMemo(() => {
    const groups: Record<CategoryId, ExpenseEntry[]> = {
      Household: [],
      Shopping: [],
      Utility: [],
      Extra: [],
    };
    for (const e of monthEntries) {
      groups[e.category].push(e);
    }
    return groups;
  }, [monthEntries]);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const dailyTotals = useMemo(() => {
    const arr = Array.from({ length: daysInMonth }, () => 0);
    for (const e of monthEntries) {
      const dayIndex = new Date(e.timestamp).getDate() - 1;
      if (dayIndex >= 0 && dayIndex < arr.length) {
        arr[dayIndex] += e.amount;
      }
    }
    return arr;
  }, [monthEntries, daysInMonth]);

  const maxDaily = Math.max(...dailyTotals, 1);

  const recentEntries = useMemo(() => monthEntries.slice(0, 3), [monthEntries]);

  const dateTicks = useMemo(() => {
    const ticks = [1, 5, 10, 15, 20, 25, daysInMonth];
    return [...new Set(ticks.filter((d) => d <= daysInMonth))];
  }, [daysInMonth]);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    swipeStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (swipeStartXRef.current === null) {
      return;
    }
    const deltaX = e.changedTouches[0].clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (Math.abs(deltaX) > 65) {
      shiftMonth(deltaX > 0 ? -1 : 1);
    }
  };

  const handleExport = () => {
    const count = exportMonthCSV(expenses, viewYear, viewMonth, currency);
    if (count === 0) {
      onNotify('No expenses in this month to export.');
    } else {
      onNotify(`Exported ${count} entries as CSV.`);
    }
  };

  const toggleCategory = (cat: CategoryId) => {
    setOpenCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const toggleItem = (key: string) => {
    setOpenItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="animate-view-in fixed inset-0 z-30 mx-auto flex max-w-[440px] flex-col bg-[#000000] text-[#E8EAED] sm:absolute">
      <header className="flex items-center justify-between border-b border-white/[0.08] px-3 pb-3 pt-[max(14px,env(safe-area-inset-top))]">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to tracker"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#E3E5E8] transition-colors duration-500 ease-in-out hover:bg-white/[0.08]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="truncate text-[18px] font-semibold tracking-[-0.01em] text-[#F1F3F4]">
            History
          </h1>
          {isDemo && (
            <span className="text-[12.5px] font-medium text-[#A3AAB3] whitespace-nowrap">
              · Sample
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#191C22] px-3.5 text-[13px] font-medium text-[#E8EAED] transition-colors duration-500 ease-in-out hover:bg-[#232730]"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">Export sheet</span>
        </button>
      </header>

      <div className="no-scrollbar flex-1 overflow-y-auto px-4 pb-[max(28px,env(safe-area-inset-bottom))] pt-4">
        {/* Month switcher with swipe left/right support */}
        <div
          className="rounded-[24px] bg-[#14161A] p-4"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1E2128] text-[#D8DBE0] transition-colors duration-500 ease-in-out hover:bg-[#292D36]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="text-center">
              <p className="text-[14px] font-medium text-[#A3AAB3]">{monthLabel}</p>
              <p className="mt-0.5 text-[30px] font-semibold tracking-[-0.02em] tabular-nums text-white">
                {formatAmount(monthTotal, currency)}
              </p>
              <p className="text-[12.5px] text-[#8E959E] tabular-nums">
                {monthEntries.length === 0
                  ? 'No entries yet'
                  : `${monthEntries.length} ${monthEntries.length === 1 ? 'entry' : 'entries'}`}
              </p>
              {!isCurrentMonth && (
                <button
                  type="button"
                  onClick={jumpToCurrentMonth}
                  className="mt-2 inline-flex h-8 items-center rounded-full bg-[#2563EB]/20 px-3 text-[12px] font-semibold text-[#93C5FD] transition-colors duration-500 ease-in-out hover:bg-[#2563EB]/35 hover:text-white"
                >
                  This month
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1E2128] text-[#D8DBE0] transition-colors duration-500 ease-in-out hover:bg-[#292D36]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {monthTotal > 0 && (
            <div className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-4">
              {CATEGORIES.map((cat) => {
                const value = categoryTotals[cat];
                const pct = monthTotal > 0 ? Math.round((value / monthTotal) * 100) : 0;
                const widthPct = value > 0 ? Math.max(pct, 3) : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#D8DBE0]">{cat}</span>
                      <span className="tabular-nums text-[#A3AAB3]">
                        {formatAmount(value, currency)} · {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-in-out"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: CATEGORY_COLORS[cat],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {monthTotal > 0 && (
            <div className="mt-5 border-t border-white/[0.06] pt-3.5">
              <div className="mb-2 flex items-center justify-between text-[12px] text-[#A3AAB3]">
                <span>Daily spending</span>
                <span className="tabular-nums text-[#E8EAED]">
                  {selectedDay !== null
                    ? `${selectedDay} ${shortMonthLabel}: ${formatAmount(dailyTotals[selectedDay - 1], currency)}`
                    : 'Tap a bar'}
                </span>
              </div>
              <div className="flex h-14 items-end gap-[2px]">
                {dailyTotals.map((val, idx) => {
                  const day = idx + 1;
                  const heightPct = val > 0 ? Math.max((val / maxDaily) * 100, 12) : 4;
                  const isSelected = selectedDay === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-label={`${day} ${shortMonthLabel}: ${formatAmount(val, currency)}`}
                      onClick={() => setSelectedDay(isSelected ? null : day)}
                      className="flex h-full flex-1 items-end focus:outline-none focus-visible:ring-1 focus-visible:ring-[#60A5FA]"
                    >
                      <span
                        className="w-full rounded-t-[2px] transition-all duration-500 ease-in-out"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor:
                            val === 0
                              ? 'rgba(255,255,255,0.08)'
                              : isSelected
                                ? '#93C5FD'
                                : '#3B82F6',
                        }}
                      />
                    </button>
                  );
                })}
              </div>
              <div className="mt-1.5 flex items-center justify-between px-0.5 text-[10.5px] font-medium tabular-nums text-[#7A818B]">
                {dateTicks.map((d) => (
                  <span
                    key={d}
                    className={selectedDay === d ? 'text-[#93C5FD]' : undefined}
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent 1-tap quick edit strip (fixes 3-click edit on recent items like Milk) */}
        {recentEntries.length > 0 && (
          <div className="mt-4 overflow-hidden rounded-[20px] bg-[#14161A]">
            <p className="px-4 pb-1 pt-3 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E959E]">
              Recent
            </p>
            <div className="divide-y divide-white/[0.05]">
              {recentEntries.map((entry) => {
                const label = getDisplayItemName(entry.item, currency);
                const icon = getItemIcon(label);
                const emoji = isEmojiIcon(icon);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setEditingEntry(entry)}
                    aria-label={`Edit ${label} ${formatAmount(entry.amount, currency)}`}
                    className="flex min-h-[52px] w-full items-center justify-between px-4 py-2 text-left transition-colors duration-500 ease-in-out hover:bg-white/[0.04]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#20232A] text-[16px]">
                        {emoji ? icon : <span className="text-[13px] font-semibold">{icon}</span>}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-[#E8EAED]">
                          {label}
                        </p>
                        <p className="text-[11.5px] text-[#8E959E]">
                          {formatEntryDateTime(entry.timestamp)}
                        </p>
                      </div>
                    </div>
                    <span className="flex shrink-0 items-center gap-2.5 pl-2">
                      <span className="text-[14px] font-semibold tabular-nums text-white">
                        {formatAmount(entry.amount, currency)}
                      </span>
                      <Pencil className="h-3.5 w-3.5 text-[#93C5FD]" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {monthEntries.length > 0 ? (
          <>
            <div className="mt-4 flex items-center gap-1 rounded-xl bg-[#14161A] p-1">
              <button
                type="button"
                onClick={() => setMode('byItem')}
                className={`h-10 flex-1 rounded-lg text-[13px] font-medium transition-colors duration-500 ease-in-out ${
                  mode === 'byItem'
                    ? 'bg-[#252932] text-white'
                    : 'text-[#A3AAB3] hover:text-white'
                }`}
              >
                By item
              </button>
              <button
                type="button"
                onClick={() => setMode('all')}
                className={`h-10 flex-1 rounded-lg text-[13px] font-medium transition-colors duration-500 ease-in-out ${
                  mode === 'all'
                    ? 'bg-[#252932] text-white'
                    : 'text-[#A3AAB3] hover:text-white'
                }`}
              >
                All entries
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              {CATEGORIES.map((cat) => {
                const entries = categoryGroups[cat];
                if (entries.length === 0) {
                  return null;
                }
                const isOpen = Boolean(openCategories[cat]);

                const itemMap = new Map<string, { label: string; total: number; list: ExpenseEntry[] }>();
                for (const entry of entries) {
                  const key = entry.item.toLowerCase();
                  const existing = itemMap.get(key);
                  if (existing) {
                    existing.total += entry.amount;
                    existing.list.push(entry);
                  } else {
                    itemMap.set(key, { label: entry.item, total: entry.amount, list: [entry] });
                  }
                }
                const groupedItems = [...itemMap.entries()].sort((a, b) => b[1].total - a[1].total);

                return (
                  <div key={cat} className="overflow-hidden rounded-[20px] bg-[#14161A]">
                    <button
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className="flex min-h-[58px] w-full items-center justify-between px-4 py-3 text-left transition-colors duration-500 ease-in-out hover:bg-white/[0.03]"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: CATEGORY_COLORS[cat] }}
                          aria-hidden="true"
                        />
                        <div>
                          <p className="text-[15.5px] font-semibold text-[#F1F3F4]">{cat}</p>
                          <p className="text-[12px] text-[#8E959E] tabular-nums">
                            {entries.length} {entries.length === 1 ? 'item' : 'items'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[15.5px] font-semibold tabular-nums text-white">
                          {formatAmount(categoryTotals[cat], currency)}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-[#8E959E] transition-transform duration-500 ease-in-out ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {isOpen && (
                      <div className="divide-y divide-white/[0.05] border-t border-white/[0.06]">
                        {mode === 'byItem'
                          ? groupedItems.map(([key, group]) => {
                              const fullKey = `${cat}::${key}`;
                              const itemOpen = Boolean(openItems[fullKey]);
                              const displayLabel = getDisplayItemName(group.label, currency);
                              const icon = getItemIcon(displayLabel);
                              const emoji = isEmojiIcon(icon);
                              const isSingle = group.list.length === 1;

                              if (isSingle) {
                                const onlyEntry = group.list[0];
                                return (
                                  <button
                                    key={fullKey}
                                    type="button"
                                    onClick={() => setEditingEntry(onlyEntry)}
                                    aria-label={`Edit ${displayLabel} ${formatAmount(onlyEntry.amount, currency)}`}
                                    className="flex min-h-[54px] w-full items-center justify-between px-4 py-2.5 text-left transition-colors duration-500 ease-in-out hover:bg-white/[0.03]"
                                  >
                                    <div className="flex items-center gap-3">
                                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#20232A] text-[16px]">
                                        {emoji ? icon : <span className="text-[13px] font-semibold">{icon}</span>}
                                      </span>
                                      <div>
                                        <p className="text-[14.5px] font-medium text-[#E8EAED]">
                                          {displayLabel}
                                        </p>
                                        <p className="text-[12px] text-[#8E959E]">
                                          {formatEntryDateTime(onlyEntry.timestamp)}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2.5">
                                      <span className="text-[14.5px] font-semibold tabular-nums text-[#E8EAED]">
                                        {formatAmount(onlyEntry.amount, currency)}
                                      </span>
                                      <Pencil className="h-3.5 w-3.5 text-[#8E959E]" aria-hidden="true" />
                                    </div>
                                  </button>
                                );
                              }

                              return (
                                <div key={fullKey}>
                                  <button
                                    type="button"
                                    onClick={() => toggleItem(fullKey)}
                                    className="flex min-h-[54px] w-full items-center justify-between px-4 py-2.5 text-left transition-colors duration-500 ease-in-out hover:bg-white/[0.03]"
                                  >
                                    <div className="flex items-center gap-3">
                                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#20232A] text-[16px]">
                                        {emoji ? icon : <span className="text-[13px] font-semibold">{icon}</span>}
                                      </span>
                                      <div>
                                        <p className="text-[14.5px] font-medium text-[#E8EAED]">
                                          {displayLabel}
                                        </p>
                                        <p className="text-[12px] text-[#8E959E] tabular-nums">
                                          {group.list.length} times
                                        </p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-[14.5px] font-semibold tabular-nums text-[#E8EAED]">
                                        {formatAmount(group.total, currency)}
                                      </span>
                                      <ChevronDown
                                        className={`h-3.5 w-3.5 text-[#7A818B] transition-transform duration-500 ease-in-out ${
                                          itemOpen ? 'rotate-180' : ''
                                        }`}
                                      />
                                    </div>
                                  </button>

                                  {itemOpen && (
                                    <div className="divide-y divide-white/[0.04] bg-[#0E1014]">
                                      {group.list.map((entry) => (
                                        <button
                                          key={entry.id}
                                          type="button"
                                          onClick={() => setEditingEntry(entry)}
                                          aria-label={`Edit ${displayLabel} ${formatAmount(entry.amount, currency)}`}
                                          className="flex min-h-[48px] w-full items-center justify-between pl-14 pr-4 py-2 text-left text-[13.5px] transition-colors duration-500 ease-in-out hover:bg-white/[0.04]"
                                        >
                                          <span className="text-[#A3AAB3]">
                                            {formatEntryDateTime(entry.timestamp)}
                                          </span>
                                          <span className="flex items-center gap-2.5">
                                            <span className="font-medium tabular-nums text-[#E8EAED]">
                                              {formatAmount(entry.amount, currency)}
                                            </span>
                                            <Pencil
                                              className="h-3.5 w-3.5 text-[#8E959E]"
                                              aria-hidden="true"
                                            />
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          : entries.map((entry) => {
                              const displayLabel = getDisplayItemName(entry.item, currency);
                              const icon = getItemIcon(displayLabel);
                              const emoji = isEmojiIcon(icon);
                              return (
                                <button
                                  key={entry.id}
                                  type="button"
                                  onClick={() => setEditingEntry(entry)}
                                  aria-label={`Edit ${displayLabel} ${formatAmount(entry.amount, currency)}`}
                                  className="flex min-h-[54px] w-full items-center justify-between px-4 py-2.5 text-left transition-colors duration-500 ease-in-out hover:bg-white/[0.03]"
                                >
                                  <div className="flex items-center gap-3">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#20232A] text-[16px]">
                                      {emoji ? icon : <span className="text-[13px] font-semibold">{icon}</span>}
                                    </span>
                                    <div>
                                      <p className="text-[14.5px] font-medium text-[#E8EAED]">
                                        {displayLabel}
                                      </p>
                                      <p className="text-[12px] text-[#8E959E]">
                                        {formatEntryDateTime(entry.timestamp)}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="flex items-center gap-2.5">
                                    <span className="text-[14.5px] font-semibold tabular-nums text-[#E8EAED]">
                                      {formatAmount(entry.amount, currency)}
                                    </span>
                                    <Pencil
                                      className="h-3.5 w-3.5 text-[#8E959E]"
                                      aria-hidden="true"
                                    />
                                  </span>
                                </button>
                              );
                            })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="mt-8 rounded-[24px] bg-[#14161A] px-6 py-10 text-center">
            <p className="text-[15.5px] font-medium text-[#D8DBE0]">
              No expenses in {monthLabel}
            </p>
            <p className="mt-1.5 text-[13.5px] text-[#8E959E]">
              Swipe left or right to check another month.
            </p>
          </div>
        )}
      </div>

      {editingEntry && (
        <EditEntrySheet
          entry={editingEntry}
          currency={currency}
          onSave={(id, updates) => {
            onUpdateEntry(id, updates);
            setEditingEntry(null);
          }}
          onDelete={(id) => {
            onDeleteEntry(id);
            setEditingEntry(null);
          }}
          onClose={() => setEditingEntry(null)}
        />
      )}
    </div>
  );
}
