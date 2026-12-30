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
      } else if (q.length >= 3) {
        const haystack = `${opt.label} ${opt.sublabel ?? ''} ${opt.leading ?? ''} ${opt.searchText ?? ''}`.toLowerCase();
        if (haystack.includes(q)) contains.push(opt);
      }
    }
    return [...starts, ...contains];
  }, [options, query]);

  return (
    <SheetShell
      ariaLabel={title}
      title={title}
      maxWidthClass="max-w-[400px]"
      zIndexClass={zIndexClass}
      onClose={onClose}
    >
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
            aria-label={title}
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
                  onClick={() => {
                    onSelect(opt.value);
                    onClose();
                  }}
                  style={active ? { backgroundColor: 'var(--accent-soft)' } : undefined}
                  className="flex min-h-[50px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.04]"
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
                    <Check
                      className="h-4 w-4 shrink-0 text-[var(--accent-text)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </SheetShell>
  );
}
