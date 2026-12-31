import {
  CategoryId,
  PaymentMode,
  resolveCategoryFromLabelOrId,
} from '../data/categories';
import { Transaction } from './store';

export interface ParsedCsvTable {
  delimiter: ',' | ';' | '\t';
  headers: string[];
  rows: string[][];
  hasAmbiguousDates: boolean;
}

export interface CsvColumnMapping {
  dateIdx: number;
  amountIdx: number;
  debitIdx: number;
  creditIdx: number;
  noteIdx: number;
  categoryIdx: number;
  modeIdx: number;
  typeIdx: number;
  dateOrder: 'dmy' | 'mdy';
}

export interface MappedCsvResult {
  transactions: Transaction[];
  skippedIncome: number;
  skippedInvalid: number;
}

export const KHARCHA_AI_CSV_PROMPT = `Convert my attached/pasted expense data into a clean CSV file for my expense tracker using these exact rules:
1. Header row (exact names): Date,Type,Category,Note,Payment Mode,Amount
2. Expenses ONLY — skip any Income, Salary, Credit, Refund, Deposit, or Transfer rows.
3. Date format: YYYY-MM-DD (example: 2026-12-23).
4. Type: always "expense".
5. Category: pick ONE from: Food, Groceries, Transport, Bills, Shopping, Health, Subscriptions, Entertainment, Other.
6. Note: short item name (max 60 characters, no commas if possible or wrapped in quotes).
7. Payment Mode: Cash, Card, UPI/Online, Bank, or leave blank.
8. Amount: positive plain number only (no currency symbol, no commas, e.g. 250 or 149.50).
9. Return ONLY the clean CSV block — no extra commentary. Tell me afterwards how many rows were converted and how many income/blank rows were skipped.`;



const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function detectDelimiter(lines: string[]): ',' | ';' | '\t' {
  const sample = lines.slice(0, 8).join('\n');
  const count = (ch: string) => (sample.match(new RegExp(ch === '\t' ? '\t' : `\\${ch}`, 'g')) ?? []).length;
  const commas = count(',');
  const semis = count(';');
  const tabs = count('\t');
  if (tabs > commas && tabs >= semis) return '\t';
  if (semis > commas && semis > tabs) return ';';
  return ',';
}

function splitCsvRow(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delim && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseCsvTable(raw: string): ParsedCsvTable | null {
  const cleaned = raw.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return null;
  const allLines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (allLines.length < 2) return null;

  const delimiter = detectDelimiter(allLines);

  // Locate real header row inside the first 10 lines (skips bank banner rows)
  let headerRowIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < Math.min(10, allLines.length - 1); i++) {
    const cols = splitCsvRow(allLines[i], delimiter);
    if (cols.length < 2) continue;
    const joined = cols.join(' ').toLowerCase();
    let score = cols.length;
    if (/date|time|day|txn/.test(joined)) score += 6;
    if (/amount|cost|price|debit|spend|total|value|inr|usd|rs/.test(joined)) score += 6;
    if (/note|item|desc|merchant|title|particular|category|mode|payment/.test(joined)) score += 4;
    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = i;
    }
  }

  const headers = splitCsvRow(allLines[headerRowIdx], delimiter).map(
    (h, idx) => h.trim() || `Column ${idx + 1}`
  );
  if (headers.length < 2) return null;

  const rows = allLines
    .slice(headerRowIdx + 1)
    .map((line) => splitCsvRow(line, delimiter))
    .filter((cols) => cols.some((c) => c.trim().length > 0));

  if (rows.length === 0) return null;

  // Check whether slash dates are ambiguous (never > 12 in either first or second position)
  let sawFirstGt12 = false;
  let sawSecondGt12 = false;
  let sawSlashDate = false;
  for (const r of rows.slice(0, 80)) {
    for (const cell of r) {
      const m = cell.match(/^(\d{1,2})[/-](\d{1,2})[/-]\d{2,4}/);
      if (!m) continue;
      sawSlashDate = true;
      const a = Number(m[1]);
      const b = Number(m[2]);
      if (a > 12) sawFirstGt12 = true;
      if (b > 12) sawSecondGt12 = true;
    }
  }
  const hasAmbiguousDates = sawSlashDate && !sawFirstGt12 && !sawSecondGt12;

  return { delimiter, headers, rows, hasAmbiguousDates };
}

export function guessCsvMapping(table: ParsedCsvTable): CsvColumnMapping {
  const lower = table.headers.map((h) => h.toLowerCase());
  const find = (re: RegExp) => lower.findIndex((h) => re.test(h));

  const dateIdx = find(/\b(date|txn.?date|value.?date|timestamp|day)\b/);
  const debitIdx = find(/\b(debit|withdrawal|dr|spent|outflow)\b/);
  const creditIdx = find(/\b(credit|deposit|cr|inflow)\b/);
  const amountIdx = find(/\b(amount|cost|price|expense|total|value|inr|usd|eur|gbp)\b/);
  const noteIdx = find(/\b(note|item|desc|description|merchant|particulars?|title|memo|payee|narration)\b/);
  const categoryIdx = find(/\b(category|group|tag|kind|bucket)\b/);
  const modeIdx = find(/\b(mode|payment|method|account|source|wallet)\b/);
  const typeIdx = find(/\b(type|txn.?type|dr.?cr|direction)\b/);

  // Detect default DMY vs MDY from data
  let firstGt12 = 0;
  let secondGt12 = 0;
  if (dateIdx >= 0) {
    for (const r of table.rows.slice(0, 120)) {
      const m = (r[dateIdx] ?? '').match(/^(\d{1,2})[/-](\d{1,2})[/-]\d{2,4}/);
      if (!m) continue;
      if (Number(m[1]) > 12) firstGt12++;
      if (Number(m[2]) > 12) secondGt12++;
    }
  }

  return {
    dateIdx: dateIdx >= 0 ? dateIdx : 0,
    amountIdx: amountIdx >= 0 ? amountIdx : debitIdx >= 0 ? debitIdx : 1,
    debitIdx,
    creditIdx,
    noteIdx,
    categoryIdx,
    modeIdx,
    typeIdx,
    dateOrder: secondGt12 > firstGt12 ? 'mdy' : 'dmy',
  };
}

export function parseFlexibleDateISO(raw: string, order: 'dmy' | 'mdy' = 'dmy'): string | null {
  const s = raw.trim();
  if (!s) return null;

  // ISO YYYY-MM-DD (optionally with timestamp)
  const iso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]);
    const d = Number(iso[3]);
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or MM/DD/YYYY (2- or 4-digit year)
  const slash = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (slash) {
    let a = Number(slash[1]);
    let b = Number(slash[2]);
    let y = Number(slash[3]);
    if (y < 100) y += 2000;
    let d = order === 'mdy' ? b : a;
    let m = order === 'mdy' ? a : b;
    if (m > 12 && d <= 12) {
      const tmp = m;
      m = d;
      d = tmp;
    }
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // "23 Dec 2026" / "23-Dec-26"
  const dMonY = s.match(/^(\d{1,2})[\s\-,.]+([a-zA-Z]{3,9})[\s\-,.]+(\d{2,4})/);
  if (dMonY) {
    const d = Number(dMonY[1]);
    const m = MONTH_MAP[dMonY[2].toLowerCase()];
    let y = Number(dMonY[3]);
    if (y < 100) y += 2000;
    if (m && d >= 1 && d <= 31 && y >= 1990 && y <= 2100) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // "Dec 23, 2026"
  const monDY = s.match(/^([a-zA-Z]{3,9})[\s\-,.]+(\d{1,2})[\s\-,.]+(\d{2,4})/);
  if (monDY) {
    const m = MONTH_MAP[monDY[1].toLowerCase()];
    const d = Number(monDY[2]);
    let y = Number(monDY[3]);
    if (y < 100) y += 2000;
    if (m && d >= 1 && d <= 31 && y >= 1990 && y <= 2100) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return null;
}

export function parseFlexibleAmount(raw: string): { value: number | null; isCredit: boolean } {
  const s = raw.trim();
  if (!s) return { value: null, isCredit: false };
  const isCredit = /\b(cr|credit)\b/i.test(s);
  const parenNeg = /^\(.*\)$/.test(s);
  const cleaned = s.replace(/[^0-9.\-]/g, '');
  if (!cleaned) return { value: null, isCredit };
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num === 0) return { value: null, isCredit };
  const abs = Math.abs(parenNeg ? -num : num);
  if (abs <= 0 || abs > 100_000_000) return { value: null, isCredit };
  return { value: Math.round(abs * 100) / 100, isCredit };
}

function normalizeCategory(raw: string): CategoryId {
  const resolved = resolveCategoryFromLabelOrId(raw);
  if (resolved) return resolved;
  const l = raw.trim().toLowerCase();
  if (/invest|sip|nps|mutual\s*fund|stock|share|broker|zerodha|groww|upstox|demat|ppf|etf|\bfd\b/.test(l)) return 'Investments';
  if (/kid|kids|baby|infant|diaper|school|tuition|uniform|daycare|toy|toys/.test(l)) return 'Kids';
  if (/food|dining|meal|lunch|dinner|breakfast|cafe|restaurant|tea|coffee|snack/.test(l)) return 'Food';
  if (/grocer|supermarket|veg|fruit|milk|household|mart|kirana/.test(l)) return 'Groceries';
  if (/transport|travel|fuel|petrol|diesel|uber|cab|taxi|auto|metro|bus|flight|parking/.test(l)) return 'Transport';
  if (/bill|utility|electric|water|internet|wifi|rent|gas|cylinder|phone|recharge|emi|insurance/.test(l)) return 'Bills';
  if (/shop|amazon|flipkart|cloth|order|gift|mall|myntra|meesho/.test(l)) return 'Shopping';
  if (/health|med|doctor|hospital|gym|pharmacy|clinic/.test(l)) return 'Health';
  if (/sub|netflix|spotify|prime|hotstar|plan|membership/.test(l)) return 'Subscriptions';
  if (/ent|movie|cinema|game|party|trip|concert|fun/.test(l)) return 'Entertainment';
  return 'Other';
}

function normalizePaymentMode(raw: string): PaymentMode | undefined {
  const l = raw.trim().toLowerCase();
  if (!l) return undefined;
  if (/upi|gpay|phonepe|paytm|online|wallet|venmo|zelle|paypal/.test(l)) return 'UPI/Online';
  if (/card|visa|master|credit|debit|amex/.test(l)) return 'Card';
  if (/cash|nakad/.test(l)) return 'Cash';
  if (/bank|neft|imps|rtgs|transfer|wire|ach/.test(l)) return 'Bank';
  return undefined;
}

export function applyCsvMapping(
  table: ParsedCsvTable,
  mapping: CsvColumnMapping
): MappedCsvResult {
  const baseTime = Date.now();
  const transactions: Transaction[] = [];
  let skippedIncome = 0;
  let skippedInvalid = 0;

  for (let i = 0; i < table.rows.length; i++) {
    const row = table.rows[i];

    // Check explicit Type column for income/credit/transfer
    if (mapping.typeIdx >= 0) {
      const tVal = (row[mapping.typeIdx] ?? '').toLowerCase();
      if (/\b(income|credit|cr|salary|deposit|refund|transfer)\b/.test(tVal)) {
        skippedIncome++;
        continue;
      }
    }

    const date = parseFlexibleDateISO(row[mapping.dateIdx] ?? '', mapping.dateOrder);
    if (!date) {
      skippedInvalid++;
      continue;
    }

    // Support separate Debit / Credit bank statement columns
    let amount: number | null = null;
    if (mapping.debitIdx >= 0 && mapping.creditIdx >= 0 && mapping.debitIdx !== mapping.creditIdx) {
      const debit = parseFlexibleAmount(row[mapping.debitIdx] ?? '');
      const credit = parseFlexibleAmount(row[mapping.creditIdx] ?? '');
      if (debit.value && debit.value > 0) {
        amount = debit.value;
      } else if (credit.value && credit.value > 0) {
        skippedIncome++;
        continue;
      } else {
        skippedInvalid++;
        continue;
      }
    } else {
      const parsed = parseFlexibleAmount(row[mapping.amountIdx] ?? '');
      if (parsed.isCredit) {
        skippedIncome++;
        continue;
      }
      amount = parsed.value;
    }

    if (!amount || amount <= 0) {
      skippedInvalid++;
      continue;
    }

    const rawCat = mapping.categoryIdx >= 0 ? row[mapping.categoryIdx] ?? '' : '';
    const rawNote = mapping.noteIdx >= 0 ? (row[mapping.noteIdx] ?? '').trim() : '';
    const category = normalizeCategory(rawCat || rawNote);
    const note = (rawNote || category).slice(0, 60);
    const paymentMode =
      mapping.modeIdx >= 0 ? normalizePaymentMode(row[mapping.modeIdx] ?? '') : undefined;

    transactions.push({
      id: `imp_${baseTime}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      amount,
      type: 'expense',
      category,
      paymentMode,
      note,
      date,
      createdAt: baseTime - i * 10,
    });
  }

  return { transactions, skippedIncome, skippedInvalid };
}

export function downloadKharchaCsvTemplate(): void {
  const csv = [
    'Date,Type,Category,Note,Payment Mode,Amount',
    '2026-12-22,expense,Food,Lunch,UPI/Online,250',
    '2026-12-21,expense,Transport,Auto ride,Cash,80',
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Kharcha-Import-Template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
