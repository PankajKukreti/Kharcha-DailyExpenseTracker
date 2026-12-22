export interface CurrencySpec {
  code: string;
  symbol: string;
  name: string;
  locale: string;
  decimals: number;
  position: 'prefix' | 'suffix';
}

export const CURRENCIES: readonly CurrencySpec[] = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN', decimals: 2, position: 'prefix' },
  { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US', decimals: 2, position: 'prefix' },
  { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE', decimals: 2, position: 'suffix' },
  { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB', decimals: 2, position: 'prefix' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP', decimals: 0, position: 'prefix' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', locale: 'en-AE', decimals: 2, position: 'prefix' },
  { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', locale: 'en-SA', decimals: 2, position: 'prefix' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', locale: 'en-CA', decimals: 2, position: 'prefix' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU', decimals: 2, position: 'prefix' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG', decimals: 2, position: 'prefix' },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', locale: 'de-CH', decimals: 2, position: 'prefix' },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', locale: 'zh-CN', decimals: 2, position: 'prefix' },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar', locale: 'en-HK', decimals: 2, position: 'prefix' },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won', locale: 'ko-KR', decimals: 0, position: 'prefix' },
  { code: 'KWD', symbol: 'KD', name: 'Kuwaiti Dinar', locale: 'en-KW', decimals: 3, position: 'prefix' },
  { code: 'BHD', symbol: 'BD', name: 'Bahraini Dinar', locale: 'en-BH', decimals: 3, position: 'prefix' },
  { code: 'OMR', symbol: 'RO', name: 'Omani Rial', locale: 'en-OM', decimals: 3, position: 'prefix' },
  { code: 'QAR', symbol: 'QR', name: 'Qatari Riyal', locale: 'en-QA', decimals: 2, position: 'prefix' },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', locale: 'pt-BR', decimals: 2, position: 'prefix' },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', locale: 'es-MX', decimals: 2, position: 'prefix' },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', locale: 'en-ZA', decimals: 2, position: 'prefix' },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', locale: 'tr-TR', decimals: 2, position: 'suffix' },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', locale: 'th-TH', decimals: 2, position: 'prefix' },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', locale: 'id-ID', decimals: 0, position: 'prefix' },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', locale: 'en-PH', decimals: 2, position: 'prefix' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', locale: 'en-MY', decimals: 2, position: 'prefix' },
  { code: 'VND', symbol: '₫', name: 'Vietnamese Dong', locale: 'vi-VN', decimals: 0, position: 'suffix' },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', locale: 'en-NZ', decimals: 2, position: 'prefix' },
  { code: 'PLN', symbol: 'zł', name: 'Polish Zloty', locale: 'pl-PL', decimals: 2, position: 'suffix' },
  { code: 'SEK', symbol: 'kr', name: 'Swedish Krona', locale: 'sv-SE', decimals: 2, position: 'suffix' },
  { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone', locale: 'nb-NO', decimals: 2, position: 'suffix' },
  { code: 'DKK', symbol: 'kr', name: 'Danish Krone', locale: 'da-DK', decimals: 2, position: 'suffix' },
  { code: 'PKR', symbol: 'Rs', name: 'Pakistani Rupee', locale: 'en-PK', decimals: 2, position: 'prefix' },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', locale: 'bn-BD', decimals: 2, position: 'prefix' },
  { code: 'LKR', symbol: 'Rs', name: 'Sri Lankan Rupee', locale: 'en-LK', decimals: 2, position: 'prefix' },
  { code: 'NPR', symbol: 'Rs', name: 'Nepalese Rupee', locale: 'en-NP', decimals: 2, position: 'prefix' },
] as const;

export function getCurrencySpec(code: string): CurrencySpec {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function detectDefaultCurrency(): string {
  try {
    const lang = (navigator.language || '').toLowerCase();
    const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').toLowerCase();
    if (lang.includes('en-in') || lang.includes('hi') || tz.includes('kolkata') || tz.includes('calcutta')) {
      return 'INR';
    }
    if (lang.includes('en-gb') || tz.includes('london')) return 'GBP';
    if (lang.includes('ja') || tz.includes('tokyo')) return 'JPY';
    if (lang.includes('ko') || tz.includes('seoul')) return 'KRW';
    if (tz.includes('dubai')) return 'AED';
    if (lang.includes('de') || lang.includes('fr') || lang.includes('es-es') || lang.includes('it')) return 'EUR';
    if (lang.includes('en-ca') || tz.includes('toronto')) return 'CAD';
    if (lang.includes('en-au') || tz.includes('sydney')) return 'AUD';
    if (lang.includes('en-sg') || tz.includes('singapore')) return 'SGD';
    return 'USD';
  } catch {
    return 'USD';
  }
}

export function formatMoney(
  amount: number,
  currencyCode: string,
  options?: { compact?: boolean; hideZeroDecimals?: boolean; signed?: boolean }
): string {
  const spec = getCurrencySpec(currencyCode);
  const absVal = Math.abs(Number.isFinite(amount) ? amount : 0);
  const sign = amount < 0 ? '-' : options?.signed && amount > 0 ? '+' : '';

  const isWhole = Math.abs(absVal - Math.round(absVal)) < 0.001;
  const maxFrac = options?.compact && isWhole ? 0 : spec.decimals;
  const minFrac =
    options?.hideZeroDecimals && isWhole ? 0 : options?.compact && isWhole ? 0 : spec.decimals;

  let formatted: string;
  try {
    formatted = new Intl.NumberFormat(spec.locale, {
      minimumFractionDigits: minFrac,
      maximumFractionDigits: maxFrac,
    }).format(absVal);
  } catch {
    formatted = absVal.toFixed(maxFrac);
  }

  const withSymbol =
    spec.position === 'suffix' ? `${formatted} ${spec.symbol}` : `${spec.symbol}${formatted}`;

  return `${sign}${withSymbol}`;
}

export function roundForCurrency(amount: number, currencyCode: string): number {
  const spec = getCurrencySpec(currencyCode);
  const factor = 10 ** spec.decimals;
  return Math.round(amount * factor) / factor;
}

// Formats a numeric input string with consistent locale commas (e.g. "15000" -> "15,000", "150000" -> "1,50,000" for INR)
export function formatGroupedNumberInput(raw: string, currencyCode: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return '';
  const dotIdx = cleaned.indexOf('.');
  const intPart = dotIdx >= 0 ? cleaned.slice(0, dotIdx) : cleaned;
  const fracPart = dotIdx >= 0 ? cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 3) : null;
  if (!intPart && fracPart !== null) return `0.${fracPart}`;
  const num = Number(intPart || '0');
  if (!Number.isFinite(num)) return cleaned;
  const spec = getCurrencySpec(currencyCode);
  let grouped: string;
  try {
    grouped = new Intl.NumberFormat(spec.locale, { maximumFractionDigits: 0 }).format(num);
  } catch {
    grouped = num.toLocaleString('en-US');
  }
  return fracPart !== null ? `${grouped}.${fracPart}` : grouped;
}

