import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { SheetShell } from './SheetShell';

export interface PickerOption<T extends string> {
  value: T;
  label: string;
  sublabel?: string;
  leading?: string;
  searchText?: string;
}

interface OptionPickerSheetProps<T extends string> {
  title: string;
  options: ReadonlyArray<PickerOption<T>>;
  selectedValue: T;
  onSelect: (value: T) => void;
  onClose: () => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  zIndexClass?: string;
}

export function OptionPickerList<T extends string>({
  ariaLabel,
  options,
  selectedValue,
  onSelect,
  searchable = false,
  searchPlaceholder = 'Search…',
}: {
  ariaLabel: string;
  options: ReadonlyArray<PickerOption<T>>;
  selectedValue: T;
  onSelect: (value: T) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    const isWordStart = (opt: PickerOption<T>): boolean => {
      const fields = [opt.label, opt.sublabel ?? '', opt.searchText ?? ''];
      return fields.some((f) => {
        const lower = f.toLowerCase();
        return (
          lower.startsWith(q) ||
          lower.split(/[\s,&/+()-]+/).some((word) => word.startsWith(q))
        );
      });
    };
    const starts: PickerOption<T>[] = [];
    const contains: PickerOption<T>[] = [];
    for (const opt of options) {
      if (isWordStart(opt)) {
        starts.push(opt);
      } else if (q.length >= 2) {
        const haystack = `${opt.label} ${opt.sublabel ?? ''} ${opt.leading ?? ''} ${opt.searchText ?? ''}`.toLowerCase();
        if (haystack.includes(q)) contains.push(opt);
      }
    }
    return [...starts, ...contains];
  }, [options, query]);

  return (
    <div className="space-y-3">
      {searchable && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="min-h-[44px] w-full rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] pl-10 pr-3.5 text-ui text-ink-primary placeholder:text-ink-muted focus:border-[var(--accent-bright)] focus:outline-none"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-ui text-ink-muted">No matching options</p>
      ) : (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]"
        >
          {filtered.map((opt) => {
            const active = opt.value === selectedValue;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => onSelect(opt.value)}
                style={active ? { backgroundColor: 'var(--accent-soft)' } : undefined}
                className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.05] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-ring)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {opt.leading && (
                    <span className="w-8 shrink-0 text-center text-ui font-semibold text-ink-secondary tabular-nums">
                      {opt.leading}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p
                      className={`truncate text-ui ${
                        active ? 'font-semibold text-ink-primary' : 'font-medium text-ink-secondary'
                      }`}
                    >
                      {opt.label}
                    </p>
                    {opt.sublabel && (
                      <p className="truncate text-meta text-ink-muted">{opt.sublabel}</p>
                    )}
                  </div>
                </div>
                {active && (
                  <span
                    style={{ backgroundColor: 'var(--accent)' }}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                    aria-hidden="true"
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3] text-white" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Standardized dark in-app picker sheet replacing native OS <select> popups.
 * Stays cleanly inside the viewport on every browser and device.
 */
export function OptionPickerSheet<T extends string>({
  title,
  options,
  selectedValue,
  onSelect,
  onClose,
  searchable = false,
  searchPlaceholder = 'Search…',
  zIndexClass = 'z-[80]',
}: OptionPickerSheetProps<T>) {
  return (
    <SheetShell
      ariaLabel={title}
      title={title}
      maxWidthClass="sm:max-w-[480px] lg:max-w-[520px]"
      zIndexClass={zIndexClass}
      onClose={onClose}
    >
      <OptionPickerList
        ariaLabel={title}
        options={options}
        selectedValue={selectedValue}
        searchable={searchable}
        searchPlaceholder={searchPlaceholder}
        onSelect={(val) => {
          onSelect(val);
          onClose();
        }}
      />
    </SheetShell>
  );
}
