import { CATEGORIES, CategoryId, getCategoryMeta } from '../data/categories';
import { formatMoney } from './currencies';
import { AppLanguage, getSpeechLang } from './i18n';
import { classifySearchMatch } from './parser';
import { isInCurrentWeek, Transaction } from './store';

export interface VoiceQAStats {
  spentToday: number;
  spentThisMonth: number;
  monthlyBudget: number;
  remainingBalance: number;
  daysLeft: number;
  breakdown: Array<{ category: CategoryId; amount: number; share: number }>;
}

export interface VoiceQAResult {
  answer: string;
  shouldExpandSummary?: boolean;
  isOffTopic?: boolean;
  searchQueryToApply?: string;
}

export function stopSpeaking(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore unsupported browsers
  }
}

export function speakText(text: string, language: AppLanguage, currencyCode: string): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = getSpeechLang(language, currencyCode);
    utterance.rate = 0.98;
    utterance.pitch = 1;
    synth.speak(utterance);
  } catch {
    // Never crash on speech synthesis failure
  }
}

function moneySpeech(amount: number, currency: string): string {
  return formatMoney(Math.abs(amount), currency, { compact: true });
}

function findCategoryFromQuery(q: string): { id: CategoryId; label: string } | null {
  for (const cat of CATEGORIES) {
    if (cat.id === 'Income') continue;
    const terms = [cat.id, cat.label, cat.shortLabel].filter(Boolean) as string[];
    for (const term of terms) {
      const escaped = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(q)) {
        return { id: cat.id, label: cat.label };
      }
    }
  }
  return null;
}

function extractSearchTermFromVoice(raw: string): string {
  return raw
    .trim()
    .replace(
      /^(?:show(?:\s+me)?|find|search(?:\s+for)?|look\s+up|filter(?:\s+by)?|how\s+much(?:\s+did\s+i\s+spend|\s+spent|\s+on|\s+for)?|total(?:\s+spent)?(?:\s+on|\s+for)?|what(?:'s|s|\s+is)?(?:\s+my)?(?:\s+spend|\s+total)?(?:\s+on|\s+for)?)\s+/i,
      ''
    )
    .replace(/^(?:(?:with\s+(?:a\s+|the\s+)?(?:note|memo|tag)|tagged|note|memo|tag)\s+)/i, '')
    .replace(/\b(?:this\s+month|expenses?|entries?|items?|please|in\s+kharcha)\b/gi, '')
    .replace(/[?!.]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// 100% local in-app voice Q&A + unified search — uses the exact same CATEGORIES & classifySearchMatch
// engine as the Search bar, so Voice Orb and Search always return consistent results.
export function tryAnswerInAppQuestion(
  rawTranscript: string,
  stats: VoiceQAStats,
  transactions: Transaction[],
  currency: string
): VoiceQAResult | null {
  const q = rawTranscript.trim().toLowerCase();
  if (!q) return null;

  // If the utterance contains a clear number + item word AND doesn't look like a question/search,
  // let the expense parser handle adding it!
  const looksLikeQuestionOrSearch =
    /\?|\b(what|what's|whats|how much|show|find|search|look up|filter|tell|check|summary|overview|report|total|average|avg|left|remaining|budget|top|most|highest|last|latest|recent|count|many entries|this week|today's|month(?:ly)?)\b/i.test(
      q
    );
  const hasDigit = /\d/.test(q);
  if (hasDigit && !looksLikeQuestionOrSearch) return null;

  // 1. Month overview / monthly spend
  if (/(month|monthly).*(spend|spent|total|overview|summary|expense)|show.*(month|overview|summary)/.test(q)) {
    const spent = moneySpeech(stats.spentThisMonth, currency);
    if (stats.monthlyBudget > 0) {
      const rem = moneySpeech(stats.remainingBalance, currency);
      const status =
        stats.remainingBalance >= 0
          ? `${rem} left in your budget.`
          : `${rem} over your budget.`;
      return {
        answer: `Your monthly spend is ${spent} — ${status}`,
        shouldExpandSummary: true,
      };
    }
    return {
      answer: `Your monthly spend is ${spent}.`,
      shouldExpandSummary: true,
    };
  }

  // 2. Remaining / budget left
  if (/(budget|remaining|left).*(budget|left|month)?|how much.*left/.test(q)) {
    if (stats.monthlyBudget <= 0) {
      return {
        answer: `No monthly budget is set yet. Your monthly spend is ${moneySpeech(stats.spentThisMonth, currency)}.`,
        shouldExpandSummary: true,
      };
    }
    const rem = moneySpeech(stats.remainingBalance, currency);
    return {
      answer:
        stats.remainingBalance >= 0
          ? `You have ${rem} left from your ${moneySpeech(stats.monthlyBudget, currency)} budget.`
          : `You are ${rem} over your ${moneySpeech(stats.monthlyBudget, currency)} budget.`,
      shouldExpandSummary: true,
    };
  }

  // 3. Daily average spend
  if (/average|avg|per day|daily spend/.test(q)) {
    const dayOfMonth = Math.max(1, new Date().getDate());
    const avg = stats.spentThisMonth / dayOfMonth;
    return {
      answer: `Your daily average this month is ${moneySpeech(avg, currency)}.`,
      shouldExpandSummary: true,
    };
  }

  // 4. Today's spend
  if (/today'?s?\s*(spend|spent|total|expense)|spent today|how much today/.test(q)) {
    return {
      answer:
        stats.spentToday > 0
          ? `You spent ${moneySpeech(stats.spentToday, currency)} today.`
          : `You have no expenses recorded today.`,
    };
  }

  // 5. This week's spend (aligned with the "This Week" filter pill: Mon–Sun!)
  if (/this week|current week|weekly/.test(q)) {
    const weekTotal = transactions
      .filter((tx) => isInCurrentWeek(tx.date))
      .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
    return {
      answer: `You spent ${moneySpeech(weekTotal, currency)} this week.`,
    };
  }

  // 6. Top / highest spending category
  if (/top category|most spent|highest category|where.*most/.test(q)) {
    if (stats.breakdown.length === 0) {
      return { answer: `No expenses recorded yet this month.` };
    }
    const top = stats.breakdown[0];
    const label = getCategoryMeta(top.category).label;
    return {
      answer: `Your top category is ${label} at ${moneySpeech(top.amount, currency)}.`,
      shouldExpandSummary: true,
    };
  }

  // 7. Entry count
  if (/how many (entries|expenses|items)|entry count|total entries/.test(q)) {
    const count = transactions.length;
    return {
      answer: `You have ${count} ${count === 1 ? 'entry' : 'entries'} saved.`,
    };
  }

  // 8. Last / recent entry
  if (/(last|latest|recent) (entry|expense|purchase|item)/.test(q)) {
    if (transactions.length === 0) {
      return { answer: `No entries saved yet.` };
    }
    const sorted = [...transactions].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
    );
    const last = sorted[0];
    return {
      answer: `Your last entry is ${last.note}, ${moneySpeech(last.amount, currency)}.`,
    };
  }

  // 9. Explicit category spend ("how much on investments?", "spent on household")
  if (/how much|spent on|total on|spend on/.test(q)) {
    const cat = findCategoryFromQuery(q);
    if (cat) {
      const found = stats.breakdown.find((b) => b.category === cat.id);
      const amt = found ? found.amount : 0;
      return {
        answer:
          amt > 0
            ? `You spent ${moneySpeech(amt, currency)} on ${cat.label} this month.`
            : `No ${cat.label} expenses this month.`,
        searchQueryToApply: amt > 0 ? cat.label : undefined,
      };
    }
  }

  // 10. Unified search fallback — run the exact same classifySearchMatch engine as the Search bar!
  const candidateQuery = extractSearchTermFromVoice(rawTranscript);
  if (candidateQuery.length >= 2) {
    const directMatches = transactions.filter((tx) => classifySearchMatch(tx, candidateQuery) === 'direct');
    const relatedMatches =
      directMatches.length === 0
        ? transactions.filter((tx) => classifySearchMatch(tx, candidateQuery) === 'related')
        : [];
    const matched = directMatches.length > 0 ? directMatches : relatedMatches;
    if (matched.length > 0) {
      const total = matched.reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
      const label = directMatches.length > 0 ? 'matching' : 'related';
      return {
        answer: `Found ${matched.length} ${label} ${matched.length === 1 ? 'entry' : 'entries'} for “${candidateQuery}” totaling ${moneySpeech(total, currency)}.`,
        searchQueryToApply: candidateQuery,
      };
    }
  }

  // 11. Off-topic / unmatched speech without any number
  if (!hasDigit) {
    return {
      answer: `I didn't find “${candidateQuery || rawTranscript.trim()}” — try “Tea 20” or “Monthly spend”.`,
      isOffTopic: true,
    };
  }

  return null;
}
