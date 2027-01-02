import { CategoryId, VALID_EXPENSE_CATEGORY_SET } from '../data/categories';
import { formatMoney } from './currencies';
import { shiftLocalDateISO, toLocalDateISO } from './parser';

export type ReminderRepeat = 'once' | 'monthly' | 'quarterly' | 'half_yearly' | 'yearly';

export const REMINDER_REPEAT_OPTIONS: ReadonlyArray<{
  value: ReminderRepeat;
  shortLabel: string;
  label: string;
  months: number;
}> = [
  { value: 'once', shortLabel: 'Off', label: 'Does not repeat', months: 0 },
  { value: 'monthly', shortLabel: '1 mo', label: 'Monthly', months: 1 },
  { value: 'quarterly', shortLabel: '3 mo', label: 'Every 3 months', months: 3 },
  { value: 'half_yearly', shortLabel: '6 mo', label: 'Every 6 months', months: 6 },
  { value: 'yearly', shortLabel: '1 yr', label: 'Yearly', months: 12 },
] as const;

export function normalizeReminderRepeat(raw: unknown): ReminderRepeat {
  if (
    raw === 'monthly' ||
    raw === 'quarterly' ||
    raw === 'half_yearly' ||
    raw === 'yearly'
  ) {
    return raw;
  }
  return 'once';
}

export function isRecurringRepeat(repeat: ReminderRepeat): boolean {
  return repeat !== 'once';
}

export function getRepeatMonths(repeat: ReminderRepeat): number {
  switch (repeat) {
    case 'monthly':
      return 1;
    case 'quarterly':
      return 3;
    case 'half_yearly':
      return 6;
    case 'yearly':
      return 12;
    default:
      return 0;
  }
}

export function getRepeatLabel(repeat: ReminderRepeat): string {
  switch (repeat) {
    case 'monthly':
      return 'Monthly';
    case 'quarterly':
      return 'Every 3 mo';
    case 'half_yearly':
      return 'Every 6 mo';
    case 'yearly':
      return 'Yearly';
    default:
      return 'One-time';
  }
}

export interface Reminder {
  id: string;
  note: string;
  amount: number;
  category: CategoryId;
  dueDate: string; // YYYY-MM-DD
  anchorDay: number; // 1..31 so Jan 31 -> Feb 28/29 -> Mar 31 never drifts
  repeat: ReminderRepeat;
  paused?: boolean;
  lastHandledDate?: string; // YYYY-MM-DD handled (prevents duplicate logging across devices)
  createdAt: number;
}

const VALID_CATEGORIES = VALID_EXPENSE_CATEGORY_SET;

export function makeReminderId(): string {
  return `rem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function clampDayToMonth(year: number, monthIndex0: number, desiredDay: number): string {
  const lastDay = new Date(year, monthIndex0 + 1, 0).getDate();
  const safeDay = Math.min(Math.max(1, Math.round(desiredDay)), lastDay);
  const y = String(year).padStart(4, '0');
  const m = String(monthIndex0 + 1).padStart(2, '0');
  const d = String(safeDay).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayOfMonthFromISO(iso: string): number {
  const parts = iso.split('-').map(Number);
  return parts[2] >= 1 && parts[2] <= 31 ? parts[2] : new Date().getDate();
}

/**
 * Advances a recurring reminder (1/3/6/12 months) to the next upcoming date strictly after
 * referenceISO while keeping the original anchorDay (so Jan 31 -> Feb 28/29 -> Mar 31,
 * and Feb 29 yearly -> Feb 28 in non-leap years -> Feb 29 in leap years).
 */
export function computeNextDueDate(
  currentDueISO: string,
  anchorDay: number,
  repeat: ReminderRepeat,
  referenceISO: string = toLocalDateISO()
): string {
  const stepMonths = getRepeatMonths(repeat);
  if (stepMonths <= 0) return currentDueISO;
  const [y0, m0] = currentDueISO.split('-').map(Number);
  let year = y0 || new Date().getFullYear();
  let month0 = (m0 || new Date().getMonth() + 1) - 1;
  const safeAnchor = Math.min(31, Math.max(1, Math.round(anchorDay || 1)));

  let candidate = clampDayToMonth(year, month0, safeAnchor);
  let guard = 0;
  // Move strictly ahead of BOTH currentDueISO and today (avoids flooding missed cycles)
  while ((candidate <= currentDueISO || candidate <= referenceISO) && guard < 120) {
    month0 += stepMonths;
    while (month0 > 11) {
      month0 -= 12;
      year += 1;
    }
    candidate = clampDayToMonth(year, month0, safeAnchor);
    guard += 1;
  }
  return candidate;
}

export function computeNextMonthlyDate(
  currentDueISO: string,
  anchorDay: number,
  referenceISO: string = toLocalDateISO()
): string {
  return computeNextDueDate(currentDueISO, anchorDay, 'monthly', referenceISO);
}

export function isReminderDue(r: Reminder, todayISO: string = toLocalDateISO()): boolean {
  if (r.paused) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.dueDate)) return false;
  if (r.lastHandledDate === r.dueDate) return false;
  return r.dueDate <= todayISO;
}

export function isReminderUpcomingWithinDays(
  r: Reminder,
  todayISO: string = toLocalDateISO(),
  daysAhead = 3
): boolean {
  if (r.paused) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.dueDate)) return false;
  if (r.lastHandledDate === r.dueDate) return false;
  const maxISO = shiftLocalDateISO(Math.max(0, daysAhead));
  return r.dueDate <= maxISO;
}

export function getNextDueReminder(
  reminders: Reminder[],
  todayISO: string = toLocalDateISO(),
  lookaheadDays = 3
): Reminder | null {
  const due = reminders.filter((r) => isReminderUpcomingWithinDays(r, todayISO, lookaheadDays));
  if (due.length === 0) return null;
  due.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt);
  return due[0];
}

export function getUpcomingRemindersWithinDays(
  reminders: Reminder[],
  todayISO: string = toLocalDateISO(),
  daysAhead = 3
): Reminder[] {
  return reminders
    .filter((r) => isReminderUpcomingWithinDays(r, todayISO, daysAhead))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt);
}

export function formatReminderDateLabel(dueDate: string, todayISO: string = toLocalDateISO()): string {
  if (dueDate === todayISO) return 'Today';
  if (dueDate === shiftLocalDateISO(1)) return 'Tomorrow';
  const [y, m, d] = dueDate.split('-').map(Number);
  if (!y || !m || !d) return dueDate;
  const dt = new Date(y, m - 1, d);
  const currentYear = Number(todayISO.slice(0, 4));
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(y !== currentYear ? { year: 'numeric' } : {}),
  });
}

export function normalizeReminders(raw: unknown): Reminder[] {
  if (!Array.isArray(raw)) return [];
  const out: Reminder[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<Reminder>;
    const rawAmount = Number(r.amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) continue;
    const amount = rawAmount;
    if (typeof r.dueDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.dueDate)) continue;
    const dueDate = r.dueDate;
    const category: CategoryId =
      typeof r.category === 'string' && VALID_CATEGORIES.has(r.category)
        ? (r.category as CategoryId)
        : 'Other';
    const note =
      typeof r.note === 'string' && r.note.trim() ? r.note.trim().slice(0, 80) : category;
    const anchorDay =
      typeof r.anchorDay === 'number' && Number.isFinite(r.anchorDay)
        ? Math.min(31, Math.max(1, Math.round(r.anchorDay)))
        : getDayOfMonthFromISO(dueDate);
    out.push({
      id: typeof r.id === 'string' && r.id.trim() ? r.id : makeReminderId(),
      note,
      amount: Math.min(100_000_000, amount),
      category,
      dueDate,
      anchorDay,
      repeat: normalizeReminderRepeat(r.repeat),
      paused: Boolean(r.paused),
      lastHandledDate:
        typeof r.lastHandledDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.lastHandledDate)
          ? r.lastHandledDate
          : undefined,
      createdAt:
        typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) && r.createdAt > 0
          ? Math.round(r.createdAt)
          : Date.now(),
    });
  }
  return out.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt);
}

/**
 * Generates a free 1-tap Google Calendar URL so users can set a real phone alarm
 * for any reminder without needing paid push servers.
 */
export function buildGoogleCalendarUrl(r: Reminder, currency: string): string {
  const [y, m, d] = r.dueDate.split('-').map(Number);
  const startDt = new Date(y, m - 1, d);
  const endDt = new Date(y, m - 1, d + 1);
  const fmt = (dt: Date) =>
    `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}`;
  const title = `Kharcha: ${r.note} (${formatMoney(r.amount, currency, { compact: true })})`;
  const details =
    `Expense reminder from Kharcha.\nOpen to log it: https://kharchatracker.pages.dev/`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${fmt(startDt)}/${fmt(endDt)}`,
    details,
  });
  if (r.repeat === 'monthly') {
    params.set('recur', 'RRULE:FREQ=MONTHLY');
  } else if (r.repeat === 'quarterly') {
    params.set('recur', 'RRULE:FREQ=MONTHLY;INTERVAL=3');
  } else if (r.repeat === 'half_yearly') {
    params.set('recur', 'RRULE:FREQ=MONTHLY;INTERVAL=6');
  } else if (r.repeat === 'yearly') {
    params.set('recur', 'RRULE:FREQ=YEARLY');
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

export interface FutureReminderCue {
  dueDate: string; // YYYY-MM-DD
  anchorDay: number;
  repeat: ReminderRepeat;
  cleanedText: string;
}

/**
 * Conservatively detects future dates or monthly recurring intent in voice/text input
 * so normal past/today expenses like "Tea 20" or "Milk 50" never become reminders by mistake.
 */
export function detectFutureOrRecurringCue(rawText: string): FutureReminderCue | null {
  const original = rawText.trim();
  if (!original) return null;
  const lower = original.toLowerCase();
  const todayISO = toLocalDateISO();
  const now = new Date();

  let detectedRepeat: ReminderRepeat = 'once';
  if (/\b(every\s+year|each\s+year|yearly|annually|annual|per\s+year|every\s+12\s+months?)\b/i.test(lower)) {
    detectedRepeat = 'yearly';
  } else if (
    /\b(every\s+6\s+months?|every\s+six\s+months?|half[\s-]?yearly|semi[\s-]?annual(?:ly)?|bi[\s-]?annual(?:ly)?)\b/i.test(
      lower
    )
  ) {
    detectedRepeat = 'half_yearly';
  } else if (
    /\b(every\s+3\s+months?|every\s+three\s+months?|quarterly|per\s+quarter)\b/i.test(lower)
  ) {
    detectedRepeat = 'quarterly';
  } else if (
    /\b(every\s+month|each\s+month|monthly|per\s+month|every\s+1st|every\s+\d{1,2}(?:st|nd|rd|th))\b/i.test(
      lower
    )
  ) {
    detectedRepeat = 'monthly';
  }
  const isRecurring = detectedRepeat !== 'once';

  let dueDate: string | null = null;
  let anchorDay: number | null = null;
  let matchedSnippet: string | null = null;

  const explicitRemind = /\b(remind\s+me|reminder|remind)\b/i.test(lower);
  const PAST_WINDOW_MS = 92 * 24 * 60 * 60 * 1000;
  const isWithinPast3Months = (iso: string): boolean => {
    const [yy, mm, dd] = iso.split('-').map(Number);
    if (!yy || !mm || !dd) return false;
    const candidateMs = new Date(yy, mm - 1, dd).getTime();
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return candidateMs <= todayMs && todayMs - candidateMs <= PAST_WINDOW_MS;
  };

  // 1. Explicit ISO date: 2027-01-15
  const isoMatch = original.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch && isoMatch[1] > todayISO) {
    dueDate = isoMatch[1];
    anchorDay = getDayOfMonthFromISO(dueDate);
    matchedSnippet = isoMatch[0];
  }

  // 2. Day Month [Year]: "1 Jan 2027", "15 January", "on 5th feb 2027"
  if (!dueDate) {
    const dmy = original.match(
      /\b(?:on|for|from|in)?\s*(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{4}))?\b/i
    );
    if (dmy) {
      const day = Number(dmy[1]);
      const month0 = MONTH_INDEX[dmy[2].toLowerCase()];
      const explicitYear = dmy[3] ? Number(dmy[3]) : null;
      if (month0 !== undefined && day >= 1 && day <= 31) {
        let year = explicitYear ?? now.getFullYear();
        let candidate = clampDayToMonth(year, month0, day);
        // Without explicit year/remind cue, recent past dates (<= 3 months ago, including Dec/Nov spoken in Jan-Mar) are past expenses!
        const prevYearCandidate = clampDayToMonth(year - 1, month0, day);
        if (
          !explicitYear &&
          !explicitRemind &&
          !isRecurring &&
          (isWithinPast3Months(candidate) || isWithinPast3Months(prevYearCandidate))
        ) {
          return null;
        }
        if (!explicitYear && candidate <= todayISO) {
          year += 1;
          candidate = clampDayToMonth(year, month0, day);
        }
        if (candidate > todayISO) {
          dueDate = candidate;
          anchorDay = day;
          matchedSnippet = dmy[0];
        }
      }
    }
  }

  // 3. Month [Day] [Year]: "Jan 1 2027", "January 2027", "for January 2027"
  if (!dueDate) {
    const mdy = original.match(
      /\b(?:on|for|from|in)?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{1,2})(?:st|nd|rd|th)?)?(?:,?\s*(\d{4}))?\b/i
    );
    if (mdy && (mdy[2] || mdy[3])) {
      const month0 = MONTH_INDEX[mdy[1].toLowerCase()];
      const day = mdy[2] ? Number(mdy[2]) : 1;
      const explicitYear = mdy[3] ? Number(mdy[3]) : null;
      if (month0 !== undefined && day >= 1 && day <= 31) {
        let year = explicitYear ?? now.getFullYear();
        let candidate = clampDayToMonth(year, month0, day);
        const prevYearCandidate = clampDayToMonth(year - 1, month0, day);
        if (
          !explicitYear &&
          !explicitRemind &&
          !isRecurring &&
          (isWithinPast3Months(candidate) || isWithinPast3Months(prevYearCandidate))
        ) {
          return null;
        }
        if (!explicitYear && candidate <= todayISO) {
          year += 1;
          candidate = clampDayToMonth(year, month0, day);
        }
        if (candidate > todayISO) {
          dueDate = candidate;
          anchorDay = day;
          matchedSnippet = mdy[0];
        }
      }
    }
  }

  // 4. Relative future keywords: "tomorrow", "next week", "next month"
  if (!dueDate) {
    if (/\btomorrow\b/i.test(lower)) {
      dueDate = shiftLocalDateISO(1);
      anchorDay = getDayOfMonthFromISO(dueDate);
      matchedSnippet = 'tomorrow';
    } else if (/\bnext\s+week\b/i.test(lower)) {
      dueDate = shiftLocalDateISO(7);
      anchorDay = getDayOfMonthFromISO(dueDate);
      matchedSnippet = 'next week';
    } else if (/\bnext\s+month\b/i.test(lower)) {
      const nextMonth0 = now.getMonth() + 1;
      const year = now.getFullYear() + (nextMonth0 > 11 ? 1 : 0);
      const m0 = nextMonth0 % 12;
      dueDate = clampDayToMonth(year, m0, now.getDate());
      anchorDay = now.getDate();
      matchedSnippet = 'next month';
    }
  }

  // 5. Pure recurring cue without explicit date: start on next month's same day (or explicit "every 5th")
  if (!dueDate && isRecurring) {
    const dayMatch = lower.match(/\bevery\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
    const desiredDay = dayMatch ? Number(dayMatch[1]) : now.getDate();
    if (desiredDay >= 1 && desiredDay <= 31) {
      let candidate = clampDayToMonth(now.getFullYear(), now.getMonth(), desiredDay);
      if (candidate <= todayISO) {
        const nextM = now.getMonth() + 1;
        candidate = clampDayToMonth(
          now.getFullYear() + (nextM > 11 ? 1 : 0),
          nextM % 12,
          desiredDay
        );
      }
      dueDate = candidate;
      anchorDay = desiredDay;
    }
  }

  if (!dueDate || (!isRecurring && dueDate <= todayISO)) return null;

  // Strip the matched date/recurring words so the note stays clean (e.g. "Netflix", "Rent")
  let cleanedText = original;
  if (matchedSnippet) {
    cleanedText = cleanedText.replace(matchedSnippet, ' ');
  }
  cleanedText = cleanedText
    .replace(
      /\b(every\s+year|each\s+year|yearly|annually|annual|per\s+year|every\s+12\s+months?|every\s+6\s+months?|every\s+six\s+months?|half[\s-]?yearly|semi[\s-]?annual(?:ly)?|bi[\s-]?annual(?:ly)?|every\s+3\s+months?|every\s+three\s+months?|quarterly|per\s+quarter|every\s+month|each\s+month|monthly|per\s+month|every\s+\d{1,2}(?:st|nd|rd|th)?|remind\s+me|reminder|remind)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  return {
    dueDate,
    anchorDay: anchorDay ?? getDayOfMonthFromISO(dueDate),
    repeat: detectedRepeat,
    cleanedText: cleanedText || original,
  };
}
