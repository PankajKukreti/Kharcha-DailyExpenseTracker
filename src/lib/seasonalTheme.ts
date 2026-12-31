export type SeasonalEffect =
  | 'christmas'
  | 'new_year'
  | 'lohri'
  | 'republic_day'
  | 'holi'
  | 'eid'
  | 'independence_day'
  | 'dussehra'
  | 'diwali'
  | 'gurpurab'
  | 'winter'
  | 'monsoon'
  | 'none';

export interface ActiveSeasonalTheme {
  effect: SeasonalEffect;
  label: string;
  greeting: string | null;
  isPreview: boolean;
}

const EFFECT_LABELS: Record<SeasonalEffect, string> = {
  christmas: 'Christmas',
  new_year: 'New Year',
  lohri: 'Lohri & Sankranti',
  republic_day: 'Republic Day',
  holi: 'Holi',
  eid: 'Eid',
  independence_day: 'Independence Day',
  dussehra: 'Dussehra',
  diwali: 'Diwali',
  gurpurab: 'Gurpurab',
  winter: 'Winter',
  monsoon: 'Monsoon',
  none: 'Plain',
};

const EFFECT_GREETINGS: Record<SeasonalEffect, string | null> = {
  christmas: 'Merry Christmas',
  new_year: 'Happy New Year',
  lohri: 'Happy Lohri & Sankranti',
  republic_day: 'Happy Republic Day',
  holi: 'Happy Holi',
  eid: 'Eid Mubarak',
  independence_day: 'Happy Independence Day',
  dussehra: 'Happy Dussehra',
  diwali: 'Happy Diwali',
  gurpurab: 'Happy Gurpurab',
  winter: null,
  monsoon: null,
  none: null,
};

// Verified 2026–2028 major moving Indian festival peak dates (YYYY-MM-DD).
// Each automatically runs as a subtle 3-day event: day - 1, peak day, day + 1.
const MOVING_FESTIVAL_PEAKS: ReadonlyArray<{ date: string; effect: SeasonalEffect }> = [
  // 2026
  { date: '2026-03-04', effect: 'holi' },
  { date: '2026-03-21', effect: 'eid' },
  { date: '2026-05-27', effect: 'eid' },
  { date: '2026-10-20', effect: 'dussehra' },
  { date: '2026-11-08', effect: 'diwali' },
  { date: '2026-11-24', effect: 'gurpurab' },
  // 2027
  { date: '2027-03-10', effect: 'eid' },
  { date: '2027-03-23', effect: 'holi' },
  { date: '2027-05-17', effect: 'eid' },
  { date: '2027-10-09', effect: 'dussehra' },
  { date: '2027-10-29', effect: 'diwali' },
  { date: '2027-11-14', effect: 'gurpurab' },
  // 2028
  { date: '2028-02-27', effect: 'eid' },
  { date: '2028-03-11', effect: 'holi' },
  { date: '2028-05-06', effect: 'eid' },
  { date: '2028-09-27', effect: 'dussehra' },
  { date: '2028-10-17', effect: 'diwali' },
  { date: '2028-11-02', effect: 'gurpurab' },
];

const VALID_EFFECTS = new Set<string>(Object.keys(EFFECT_LABELS));

function daysBetweenUTC(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / 86_400_000);
}

function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function makeTheme(effect: SeasonalEffect, isPreview: boolean): ActiveSeasonalTheme {
  return {
    effect,
    label: EFFECT_LABELS[effect],
    greeting: EFFECT_GREETINGS[effect],
    isPreview,
  };
}

export function isYearInReviewWindow(now: Date = new Date()): boolean {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  return (m === 12 && d >= 18) || (m === 1 && d <= 15);
}

export function resolveRegionalGreeting(
  now: Date = new Date(),
  currencyCode = 'INR',
  baseTheme?: ActiveSeasonalTheme
): string | null {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const code = (currencyCode || 'INR').toUpperCase();

  // Universal fixed holidays first
  if ((m === 12 && d >= 31) || (m === 1 && d <= 3)) return 'Happy New Year';
  if (m === 12 && d >= 24 && d <= 26) return 'Merry Christmas';
  if (m === 10 && d === 31 && ['USD', 'CAD', 'GBP', 'AUD', 'EUR', 'NZD'].includes(code)) {
    return 'Happy Halloween';
  }
  if (m === 7 && d === 4 && code === 'USD') return 'Happy 4th of July';
  if (m === 7 && d === 1 && code === 'CAD') return 'Happy Canada Day';
  if (m === 1 && d === 26 && code === 'AUD') return 'Happy Australia Day';
  if (m === 11 && d >= 22 && d <= 28 && now.getDay() === 4 && code === 'USD') {
    return 'Happy Thanksgiving';
  }
  if (m === 10 && d >= 8 && d <= 14 && now.getDay() === 1 && code === 'CAD') {
    return 'Happy Thanksgiving';
  }
  // Lunar New Year window (verified 2026-2028) for East/SE Asia currencies
  if (['CNY', 'SGD', 'HKD', 'MYR', 'TWD', 'VND', 'KRW'].includes(code)) {
    const lnyPeaks = ['2026-02-17', '2027-02-06', '2028-01-26'];
    for (const iso of lnyPeaks) {
      const diff = daysBetweenUTC(now, parseISODate(iso));
      if (diff >= -1 && diff <= 2) return 'Happy Lunar New Year';
    }
  }
  if (code === 'INR') {
    return baseTheme?.greeting ?? null;
  }
  if (baseTheme?.effect === 'eid' && ['AED', 'SAR', 'QAR', 'KWD', 'MYR', 'IDR', 'PKR', 'BDT'].includes(code)) {
    return 'Eid Mubarak';
  }
  return baseTheme?.effect === 'christmas' || baseTheme?.effect === 'new_year'
    ? baseTheme.greeting
    : null;
}

export function resolveSeasonalTheme(now: Date = new Date(), search = ''): ActiveSeasonalTheme {
  // Optional preview override: ?season=new_year | christmas | lohri | holi | diwali | eid | republic_day | independence_day | dussehra | gurpurab | winter | monsoon | off
  if (search) {
    try {
      const params = new URLSearchParams(search);
      const raw = (params.get('season') ?? '').trim().toLowerCase();
      if (raw === 'off' || raw === 'none') {
        return makeTheme('none', true);
      }
      if (VALID_EFFECTS.has(raw)) {
        return makeTheme(raw as SeasonalEffect, true);
      }
    } catch {
      // Ignore malformed query string
    }
  }

  const m = now.getMonth() + 1;
  const d = now.getDate();

  // Fixed-date 3-day festival windows
  if ((m === 12 && d >= 31) || (m === 1 && d <= 2)) {
    return makeTheme('new_year', false);
  }
  if (m === 12 && d >= 25 && d <= 27) {
    return makeTheme('christmas', false);
  }
  if (m === 1 && d >= 13 && d <= 15) {
    return makeTheme('lohri', false);
  }
  if (m === 1 && d >= 25 && d <= 27) {
    return makeTheme('republic_day', false);
  }
  if (m === 8 && d >= 14 && d <= 16) {
    return makeTheme('independence_day', false);
  }

  // Verified 2026–2028 moving festival 3-day windows (peak - 1 through peak + 1)
  for (const item of MOVING_FESTIVAL_PEAKS) {
    const diff = daysBetweenUTC(now, parseISODate(item.date));
    if (diff >= -1 && diff <= 1) {
      return makeTheme(item.effect, false);
    }
  }

  // Quiet seasonal fallback when no festival is active
  if (m === 12 || m === 1 || m === 2) {
    return makeTheme('winter', false);
  }
  if (m >= 7 && m <= 9) {
    return makeTheme('monsoon', false);
  }

  return makeTheme('none', false);
}
