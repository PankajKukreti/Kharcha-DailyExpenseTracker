import { CategoryId } from '../data/categories';
import { formatMoney } from './currencies';
import { AppLanguage, getSpeechLang } from './i18n';
import { isWithinLast7Days, Transaction } from './store';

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

const CATEGORY_WORDS: ReadonlyArray<{ id: CategoryId; label: string; regex: RegExp }> = [
  { id: 'Food', label: 'Food', regex: /\b(food|dining|tea|chai|coffee|lunch|dinner|snacks?|sweet|laddu)\b/i },
  { id: 'Transport', label: 'Transport', regex: /\b(transport|travel|commute|uber|ola|auto|cab|fuel|petrol|parking|metro|bus)\b/i },
  { id: 'Groceries', label: 'Groceries', regex: /\b(grocer(?:y|ies)|vegetables?|milk|fruits?|ration)\b/i },
  { id: 'Bills', label: 'Bills', regex: /\b(bills?|electricity|wifi|internet|rent|water|gas|utility)\b/i },
  { id: 'Shopping', label: 'Shopping', regex: /\b(shopping|clothes|shoes|amazon|flipkart)\b/i },
  { id: 'Health', label: 'Health', regex: /\b(health|medicine|doctor|hospital|pharmacy|gym)\b/i },
  { id: 'Entertainment', label: 'Fun', regex: /\b(entertainment|fun|movie|cinema|games?|party)\b/i },
  { id: 'Subscriptions', label: 'Plans', regex: /\b(subscriptions?|plans?|netflix|spotify|prime|hotstar|recharge)\b/i },
  { id: 'Other', label: 'Other', regex: /\bother\b/i },
];

// 100% local in-app voice Q&A — answers ONLY Kharcha app questions, nothing leaves the device.
export function tryAnswerInAppQuestion(
  rawTranscript: string,
  stats: VoiceQAStats,
  transactions: Transaction[],
  currency: string
): VoiceQAResult | null {
  const q = rawTranscript.trim().toLowerCase();
  if (!q) return null;

  // If the utterance contains a clear number + item word AND doesn't look like a question, let expense parser handle it!
  const looksLikeQuestion =
    /\?|\b(what|what's|whats|how much|show|tell|check|summary|overview|report|total|average|avg|left|remaining|budget|top|most|highest|last|latest|recent|count|many entries|this week|today's|month(?:ly)?)\b/i.test(
      q
    );
  const hasDigit = /\d/.test(q);
  if (hasDigit && !looksLikeQuestion) return null;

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

  // 5. This week's spend
  if (/this week|last 7 days|weekly/.test(q)) {
    const weekTotal = transactions
      .filter((tx) => isWithinLast7Days(tx.date))
      .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
    return {
      answer: `You spent ${moneySpeech(weekTotal, currency)} in the last 7 days.`,
    };
  }

  // 6. Top / highest spending category
  if (/top category|most spent|highest category|where.*most/.test(q)) {
    if (stats.breakdown.length === 0) {
      return { answer: `No expenses recorded yet this month.` };
    }
    const top = stats.breakdown[0];
    return {
      answer: `Your top category is ${top.category} at ${moneySpeech(top.amount, currency)}.`,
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

  // 9. Specific category spend ("how much on food?")
  if (/how much|spent on|total on|spend on/.test(q)) {
    const cat = CATEGORY_WORDS.find((c) => c.regex.test(q));
    if (cat) {
      const found = stats.breakdown.find((b) => b.category === cat.id);
      const amt = found ? found.amount : 0;
      return {
        answer:
          amt > 0
            ? `You spent ${moneySpeech(amt, currency)} on ${cat.label} this month.`
            : `No ${cat.label} expenses this month.`,
      };
    }
  }

  // 10. Off-topic question / random speech without any number
  if (!hasDigit) {
    return {
      answer: `I only track expenses — try saying "Tea 20" or "My monthly spend".`,
      isOffTopic: true,
    };
  }

  return null;
}
