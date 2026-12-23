import { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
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
  const swipeStartRef = useRef<{ x: number; y: number; canDismiss: boolean } | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>, forceAllow: boolean) => {
    if (e.touches.length !== 1) return;
    const atTop = (scrollBodyRef.current?.scrollTop ?? 0) <= 2;
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      canDismiss: forceAllow || atTop,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || !start.canDismiss || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (dy > 75 && Math.abs(dy) > Math.abs(dx) * 1.2) onClose();
  };
  const [table, setTable] = useState<ParsedCsvTable | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import from another app"
      className="fixed inset-0 z-[72] flex items-end justify-center bg-black/70 backdrop-blur-xs animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[88dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[28px] border border-white/[0.1] bg-[#11151E] shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="shrink-0 touch-none border-b border-white/[0.08] px-5 pb-3 pt-3"
          onTouchStart={(e) => handleTouchStart(e, true)}
          onTouchEnd={handleTouchEnd}
        >
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/[0.18]" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <h2 className="text-[16.5px] font-semibold text-white">Import from another app</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close import helper"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.12] hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div
          ref={scrollBodyRef}
          onTouchStart={(e) => handleTouchStart(e, false)}
          onTouchEnd={handleTouchEnd}
          className="no-scrollbar flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-4"
        >
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv,.tsv"
            className="hidden"
            onChange={handleFileChange}
          />

          {!table || !mapping || !preview ? (
            <>
              {/* Priority-first actions */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  style={{ backgroundColor: 'var(--accent)' }}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-[14.5px] font-semibold text-white transition-opacity duration-500 ease-in-out hover:opacity-90"
                >
                  <Upload className="h-4 w-4" />
                  <span>Choose CSV file</span>
                </button>

                <button
                  type="button"
                  onClick={downloadKharchaCsvTemplate}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.08] px-4 text-[13.5px] font-medium text-[#E2E8F0] transition-colors duration-500 ease-in-out hover:bg-white/[0.14]"
                >
                  <Download className="h-4 w-4 text-[#34D399]" />
                  <span>Download sample template (.csv)</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyPrompt()}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-white/[0.12] bg-transparent px-4 text-[13.5px] font-medium text-[#CBD5E1] transition-colors duration-500 ease-in-out hover:bg-white/[0.06] hover:text-white"
                >
                  {copiedPrompt ? (
                    <Check className="h-4 w-4 text-[#34D399]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{copiedPrompt ? 'Copied AI prompt!' : 'Copy AI helper prompt'}</span>
                </button>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-[12.5px] text-[#FDE68A]"
                >
                  {error}
                </p>
              )}

              {/* Quiet instructions below buttons */}
              <div className="space-y-1.5 border-t border-white/[0.08] pt-3 text-[12px] leading-relaxed text-[#94A3B8]">
                <p>
                  Everything stays on your device — nothing is uploaded anywhere to be analyzed.
                </p>
                <p>
                  Using an AI tool privately? Paste the copied prompt with your own file to turn it
                  into a clean Kharcha CSV first.
                </p>
                <p>
                  Rules: <strong className="text-[#CBD5E1]">YYYY-MM-DD</strong> dates, positive
                  numbers only, expenses only (income rows are skipped).
                </p>
              </div>
            </>
          ) : (
            <>
              {/* Priority-first summary & sample rows */}
              <div className="rounded-2xl border border-white/[0.1] bg-[#0B0E15] p-3.5">
                <p className="text-[15px] font-semibold text-white tabular-nums">
                  {preview.transactions.length}{' '}
                  {preview.transactions.length === 1 ? 'expense' : 'expenses'} ready
                  {(preview.skippedIncome > 0 || preview.skippedInvalid > 0) && (
                    <span className="ml-2 text-[12.5px] font-normal text-[#94A3B8]">
                      · {preview.skippedIncome + preview.skippedInvalid} skipped
                    </span>
                  )}
                </p>
                {preview.transactions.slice(0, 3).map((tx) => (
                  <div
                    key={tx.id}
                    className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[13px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#E2E8F0]">{tx.note}</p>
                      <p className="text-[11.5px] text-[#94A3B8]">
                        {tx.category} · {tx.date}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-white tabular-nums">
                      {formatMoney(tx.amount, currency, { compact: true })}
                    </span>
                  </div>
                ))}
              </div>

              {/* Action button right after data */}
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
                  className="min-h-[48px] flex-1 rounded-2xl px-4 text-[14.5px] font-semibold text-white transition-opacity duration-500 ease-in-out hover:opacity-90 disabled:opacity-45"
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
                  className="min-h-[48px] rounded-2xl bg-white/[0.08] px-4 text-[13.5px] font-medium text-[#CBD5E1] hover:bg-white/[0.14]"
                >
                  Change file
                </button>
              </div>

              {/* Column mapping controls quietly below */}
              <div className="space-y-2.5 border-t border-white/[0.08] pt-3">
                <p className="text-[12px] font-medium text-[#94A3B8]">Match columns (if needed)</p>
                {[
                  { label: 'Date', key: 'dateIdx' as const, allowNone: false },
                  { label: 'Amount', key: 'amountIdx' as const, allowNone: false },
                  { label: 'Item / Note', key: 'noteIdx' as const, allowNone: true },
                  { label: 'Category', key: 'categoryIdx' as const, allowNone: true },
                  { label: 'Payment mode', key: 'modeIdx' as const, allowNone: true },
                ].map(({ label, key, allowNone }) => (
                  <label key={key} className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="text-[#CBD5E1]">{label}</span>
                    <select
                      value={mapping[key]}
                      onChange={(e) =>
                        setMapping((prev) =>
                          prev ? { ...prev, [key]: Number(e.target.value) } : prev
                        )
                      }
                      className="min-h-[38px] max-w-[200px] flex-1 rounded-xl border border-white/[0.1] bg-[#0B0E15] px-2.5 text-[12.5px] text-white focus:border-[var(--accent-bright)] focus:outline-none"
                    >
                      {allowNone && <option value={-1}>Skip / auto</option>}
                      {columnOptions.map((col, idx) => (
                        <option key={`${col}-${idx}`} value={idx}>
                          {col}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}

                {table.hasAmbiguousDates && (
                  <div className="flex items-center justify-between gap-3 pt-1 text-[12.5px]">
                    <span className="text-[#CBD5E1]">Date order</span>
                    <button
                      type="button"
                      onClick={() =>
                        setMapping((prev) =>
                          prev
                            ? { ...prev, dateOrder: prev.dateOrder === 'dmy' ? 'mdy' : 'dmy' }
                            : prev
                        )
                      }
                      className="min-h-[36px] rounded-full bg-white/[0.08] px-3 font-medium text-[#E2E8F0] hover:bg-white/[0.14]"
                    >
                      {mapping.dateOrder === 'dmy' ? 'DD/MM/YYYY' : 'MM/DD/YYYY'}
                    </button>
                  </div>
                )}

                {(preview.skippedIncome > 0 || preview.skippedInvalid > 0) && (
                  <p className="pt-1 text-[11.5px] text-[#94A3B8]">
                    Skipped: {preview.skippedIncome} income/credit · {preview.skippedInvalid}{' '}
                    blank/invalid.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
