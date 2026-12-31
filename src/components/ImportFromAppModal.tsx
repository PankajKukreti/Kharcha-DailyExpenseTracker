import { useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { formatMoney } from '../lib/currencies';
import {
  applyCsvMapping,
  CsvColumnMapping,
  downloadKharchaCsvTemplate,
  guessCsvMapping,
  KHARCHA_AI_CSV_PROMPT,
  parseCsvTable,
  ParsedCsvTable,
} from '../lib/csvImport';
import { Transaction } from '../lib/store';
import { OptionPickerList } from './OptionPickerSheet';
import { SheetShell } from './SheetShell';

interface ImportFromAppModalProps {
  currency: string;
  onImportTransactions: (transactions: Transaction[], skippedCount: number) => void;
  onClose: () => void;
}

export function ImportFromAppModal({
  currency,
  onImportTransactions,
  onClose,
}: ImportFromAppModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [table, setTable] = useState<ParsedCsvTable | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [activeColPicker, setActiveColPicker] = useState<{
    key: 'dateIdx' | 'amountIdx' | 'noteIdx' | 'categoryIdx' | 'modeIdx';
    label: string;
    allowNone: boolean;
  } | null>(null);

  const preview = useMemo(() => {
    if (!table || !mapping) return null;
    return applyCsvMapping(table, mapping);
  }, [mapping, table]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    const lowerName = file.name.toLowerCase();
    if (/\.(xlsx|xls|pdf)$/i.test(lowerName)) {
      setError('Save this file as .CSV in Excel or Google Sheets first, then upload it here.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const parsed = parseCsvTable(reader.result);
      if (!parsed) {
        setError('Could not read rows from that file. Try saving it as a standard .CSV.');
        return;
      }
      setTable(parsed);
      setMapping(guessCsvMapping(parsed));
    };
    reader.readAsText(file);
  };

  const handleCopyPrompt = async () => {
    const markCopied = () => {
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2200);
    };
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(KHARCHA_AI_CSV_PROMPT);
        markCopied();
        return;
      }
    } catch {
      // Fallback below
    }
    try {
      const el = document.createElement('textarea');
      el.value = KHARCHA_AI_CSV_PROMPT;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      markCopied();
    } catch {
      setError('Could not copy automatically. Select and copy the prompt manually.');
    }
  };

  const columnOptions = table ? table.headers : [];

  return (
    <SheetShell
      ariaLabel={activeColPicker ? `Choose ${activeColPicker.label} column` : 'Import from another app'}
      title={activeColPicker ? `${activeColPicker.label} column` : 'Import from another app'}
      icon={
        activeColPicker ? (
          <button
            type="button"
            onClick={() => setActiveColPicker(null)}
            aria-label="Back to import"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-primary hover:bg-white/[0.12]"
          >
            <ChevronLeft className="h-[18px] w-[18px]" />
          </button>
        ) : (
          <FileSpreadsheet className="h-[18px] w-[18px]" />
        )
      }
      maxWidthClass="sm:max-w-[540px] lg:max-w-[600px]"
      zIndexClass="z-[72]"
      onClose={onClose}
    >
      {activeColPicker && mapping ? (
        <div className="animate-slide-from-right">
          <OptionPickerList
            ariaLabel={`Choose ${activeColPicker.label} column`}
            selectedValue={String(mapping[activeColPicker.key])}
            options={[
              ...(activeColPicker.allowNone ? [{ value: '-1', label: 'Skip / auto' }] : []),
              ...columnOptions.map((col, idx) => ({ value: String(idx), label: col })),
            ]}
            onSelect={(val) => {
              setMapping((prev) =>
                prev ? { ...prev, [activeColPicker.key]: Number(val) } : prev
              );
              setActiveColPicker(null);
            }}
          />
        </div>
      ) : (
      <div className="space-y-2.5">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv,.tsv"
          className="hidden"
          onChange={handleFileChange}
        />

        {!table || !mapping || !preview ? (
          <>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                style={{ backgroundColor: 'var(--accent)' }}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[14px] px-4 text-body font-semibold text-white transition-opacity duration-300 ease-in-out hover:opacity-90"
              >
                <Upload className="h-4 w-4" />
                <span>Choose CSV file</span>
              </button>

              <button
                type="button"
                onClick={downloadKharchaCsvTemplate}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[14px] bg-white/[0.07] px-4 text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.12] hover:text-ink-primary"
              >
                <Download className="h-4 w-4 text-[var(--accent-text)]" />
                <span>Download sample template (.csv)</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyPrompt()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[14px] border border-[var(--border-subtle)] bg-transparent px-4 text-ui font-medium text-ink-secondary transition-colors hover:bg-white/[0.05] hover:text-ink-primary"
              >
                {copiedPrompt ? (
                  <Check className="h-4 w-4 text-[var(--accent-text)]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>{copiedPrompt ? 'Copied AI prompt!' : 'Copy AI helper prompt'}</span>
              </button>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-meta text-[#FDE68A]"
              >
                {error}
              </p>
            )}

            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3 text-meta leading-relaxed text-ink-muted">
              <p>Everything stays on your device — nothing is uploaded anywhere to be analyzed.</p>
              <p>
                Using an AI tool privately? Paste the copied prompt with your own file to turn it
                into a clean Kharcha CSV first.
              </p>
              <p>
                Rules: <strong className="text-ink-secondary">YYYY-MM-DD</strong> dates,
                positive numbers only, expenses only (income rows are skipped).
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5">
              <p className="text-body font-semibold text-ink-primary tabular-nums">
                {preview.transactions.length}{' '}
                {preview.transactions.length === 1 ? 'expense' : 'expenses'} ready
                {(preview.skippedIncome > 0 || preview.skippedInvalid > 0) && (
                  <span className="ml-2 text-meta font-normal text-ink-muted">
                    · {preview.skippedIncome + preview.skippedInvalid} skipped
                  </span>
                )}
              </p>
              {preview.transactions.slice(0, 3).map((tx) => (
                <div
                  key={tx.id}
                  className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2 text-ui"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-primary">{tx.note}</p>
                    <p className="text-meta text-ink-muted">
                      {tx.category} · {tx.date}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-ink-primary tabular-nums">
                    {formatMoney(tx.amount, currency, { compact: true })}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={preview.transactions.length === 0}
                onClick={() => {
                  onImportTransactions(
                    preview.transactions,
                    preview.skippedIncome + preview.skippedInvalid
                  );
                  onClose();
                }}
                style={{ backgroundColor: 'var(--accent)' }}
                className="min-h-[46px] flex-1 rounded-[14px] px-4 text-body font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-45"
              >
                Import &amp; merge {preview.transactions.length}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTable(null);
                  setMapping(null);
                  setError(null);
                }}
                className="min-h-[46px] rounded-[14px] bg-white/[0.07] px-4 text-ui font-medium text-ink-secondary hover:bg-white/[0.12] hover:text-ink-primary"
              >
                Change file
              </button>
            </div>

            <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
              <p className="text-meta font-medium text-ink-muted">
                Match columns (if needed)
              </p>
              {[
                { label: 'Date', key: 'dateIdx' as const, allowNone: false },
                { label: 'Amount', key: 'amountIdx' as const, allowNone: false },
                { label: 'Item / Note', key: 'noteIdx' as const, allowNone: true },
                { label: 'Category', key: 'categoryIdx' as const, allowNone: true },
                { label: 'Payment mode', key: 'modeIdx' as const, allowNone: true },
              ].map(({ label, key, allowNone }) => {
                const currentIdx = mapping[key];
                const currentLabel =
                  currentIdx === -1 ? 'Skip / auto' : columnOptions[currentIdx] ?? 'Choose';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveColPicker({ key, label, allowNone })}
                    className="flex min-h-[42px] w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 text-ui transition-colors hover:bg-white/[0.04]"
                  >
                    <span className="text-ink-secondary">{label}</span>
                    <span className="inline-flex min-w-0 items-center gap-1 text-meta font-medium text-ink-primary">
                      <span className="max-w-[160px] truncate">{currentLabel}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}

              {table.hasAmbiguousDates && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-meta text-ink-muted">Date order</span>
                  <div className="flex items-center gap-1 rounded-full bg-white/[0.06] p-0.5">
                    {(['dmy', 'mdy'] as const).map((order) => (
                      <button
                        key={order}
                        type="button"
                        aria-pressed={mapping.dateOrder === order}
                        onClick={() =>
                          setMapping((prev) => (prev ? { ...prev, dateOrder: order } : prev))
                        }
                        className={`min-h-[30px] rounded-full px-3 text-badge font-medium transition-colors ${
                          mapping.dateOrder === order
                            ? 'bg-white text-[#0F172A]'
                            : 'text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        {order === 'dmy' ? 'DD/MM/YYYY' : 'MM/DD/YYYY'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(preview.skippedIncome > 0 || preview.skippedInvalid > 0) && (
                <p className="pt-1 text-meta text-ink-muted">
                  Skipped: {preview.skippedIncome} income/credit · {preview.skippedInvalid}{' '}
                  blank/invalid.
                </p>
              )}
            </div>
          </>
        )}
      </div>
      )}
    </SheetShell>
  );
}
