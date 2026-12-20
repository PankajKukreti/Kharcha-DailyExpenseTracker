import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  AudioLines,
  Clock,
  Coffee,
  Home,
  Mic,
  MoreHorizontal,
  ShoppingBag,
  Square,
  Zap,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_COLORS,
  CategoryId as ClassicCatId,
  formatAmount,
  formatSavedPopup,
  getItemSuggestions,
  ItemSuggestion,
  parseExpenseInput,
} from '../data/catalog';
import { getCurrencySpec } from '../lib/currencies';
import { triggerHaptic } from '../lib/haptics';
import { parseVoiceInput, toLocalDateISO } from '../lib/parser';
import { playListenStartChime, playSaveSuccessChime, playUndoChime } from '../lib/sound';
import { useVoiceRecognition } from '../lib/useVoiceRecognition';
import {
  AddCustomItemResult,
  ExpenseEntry,
  getTimeBucket,
  makeItemKey,
  TimeBucket,
  TrackerState,
} from '../lib/storage';
import {
  mapV10ToV9Category,
  mapV9ToV10Category,
  Transaction,
} from '../lib/store';
import { ExpenseSheet } from './ExpenseSheet';
import { HistoryView } from './HistoryView';
import { InfoSheet } from './InfoSheet';
import { StatusSlot, StatusSlotState } from './StatusSlot';
import { TypewriterHeadline } from './TypewriterHeadline';
import { VoiceCategorySheet } from './VoiceCategorySheet';

const CATEGORY_ICONS: Record<ClassicCatId, typeof Home> = {
  Household: Home,
  Shopping: ShoppingBag,
  Utility: Zap,
  Extra: Coffee,
};

interface ClassicViewProps {
  transactions: Transaction[];
  currencyCode: string;
  isDemo: boolean;
  onAddTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => Transaction;
  onUpdateTransaction: (id: string, patch: Partial<Transaction>) => void;
  onDeleteTransactions: (ids: string[]) => void;
  onExportBackup: () => void;
  onImportBackup: (raw: string) => void;
  onLoadSample: () => void;
  onClearAll: () => void;
  onChangeCurrencyCode: (currencyCode: string) => void;
  onSwitchToVoiceStyle: () => void;
}

const CUSTOM_ITEMS_KEY = 'kharcha_classic_custom_items';

function loadClassicCustomItems(): Record<ClassicCatId, string[]> {
  try {
    const raw = window.localStorage.getItem(CUSTOM_ITEMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<ClassicCatId, string[]>>;
      return {
        Household: Array.isArray(parsed.Household) ? parsed.Household : [],
        Shopping: Array.isArray(parsed.Shopping) ? parsed.Shopping : [],
        Utility: Array.isArray(parsed.Utility) ? parsed.Utility : [],
        Extra: Array.isArray(parsed.Extra) ? parsed.Extra : [],
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { Household: [], Shopping: [], Utility: [], Extra: [] };
}

export function ClassicView({
  transactions,
  currencyCode,
  isDemo,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransactions,
  onExportBackup,
  onImportBackup,
  onLoadSample,
  onClearAll,
  onChangeCurrencyCode,
  onSwitchToVoiceStyle,
}: ClassicViewProps) {
  const currencySymbol = getCurrencySpec(currencyCode).symbol;
  const [customItems, setCustomItems] = useState<Record<ClassicCatId, string[]>>(loadClassicCustomItems);
  const [activeCategory, setActiveCategory] = useState<ClassicCatId | null>(null);
  const [focusItem, setFocusItem] = useState<string | null>(null);
  const [highlightToken, setHighlightToken] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [inputText, setInputText] = useState('');
  const [amountText, setAmountText] = useState('');
  const [isItemFocused, setIsItemFocused] = useState(false);
  const [notice, setNotice] = useState<Extract<StatusSlotState, { kind: 'saved' | 'info' }> | null>(null);
  const [pendingWarning, setPendingWarning] = useState<{
    id: number;
    category: ClassicCatId;
    item: string;
    amount: number;
    typical: number;
    dayOffset: 0 | -1;
  } | null>(null);
  const [unknownQueue, setUnknownQueue] = useState<
    Array<{ itemLabel: string; amount: number; dayOffset: 0 | -1 }>
  >([]);
  const lastSavedIdsRef = useRef<string[]>([]);
  const noticeTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const amountRef = useRef<HTMLInputElement | null>(null);

  // Project shared live transactions into classic TrackerState derived metrics
  const derived = useMemo<TrackerState>(() => {
    const expenses: ExpenseEntry[] = transactions
      .filter((t) => t.type === 'expense')
      .map((t) => ({
        id: t.id,
        category: mapV10ToV9Category(t.category),
        item: t.note,
        amount: t.amount,
        timestamp: t.createdAt,
      }));

    const lastPrices: Record<string, number> = {};
    const itemCounts: Record<string, number> = {};
    const timeCounts: Record<string, Partial<Record<TimeBucket, number>>> = {};

    const sorted = [...expenses].sort((a, b) => a.timestamp - b.timestamp);
    for (const e of sorted) {
      const key = makeItemKey(e.category, e.item);
      lastPrices[key] = e.amount;
      itemCounts[key] = (itemCounts[key] ?? 0) + 1;
      const bucket = getTimeBucket(new Date(e.timestamp));
      timeCounts[key] = { ...(timeCounts[key] ?? {}), [bucket]: (timeCounts[key]?.[bucket] ?? 0) + 1 };
    }

    return {
      expenses,
      lastPrices,
      itemCounts,
      timeCounts,
      customItems,
      currency: currencySymbol,
      isDemo,
    };
  }, [transactions, customItems, currencySymbol, isDemo]);

  const showNotice = useCallback((kind: 'saved' | 'info', text: string, canUndo = false) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setNotice({ id: Date.now(), kind, text, ...(kind === 'saved' ? { canUndo } : {}) });
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
      if (canUndo) lastSavedIdsRef.current = [];
    }, 3800);
  }, []);

  const commitShared = useCallback(
    (entries: Array<{ category: ClassicCatId; item: string; amount: number; dayOffset?: 0 | -1 }>) => {
      const ids: string[] = [];
      for (const e of entries) {
        const d = new Date();
        if (e.dayOffset === -1) d.setDate(d.getDate() - 1);
        const created = onAddTransaction({
          amount: e.amount,
          type: 'expense',
          category: mapV9ToV10Category(e.category, e.item),
          note: e.item,
          date: toLocalDateISO(d),
        });
        ids.push(created.id);
      }
      lastSavedIdsRef.current = ids;
      playSaveSuccessChime(false);
      triggerHaptic([12, 24, 12]);
      showNotice('saved', formatSavedPopup(entries, currencySymbol), ids.length > 0);
    },
    [currencySymbol, onAddTransaction, showNotice]
  );

  const requestSave = useCallback(
    (category: ClassicCatId, item: string, amount: number, dayOffset: 0 | -1 = 0) => {
      // Shared 5x+ typo guard
      const lower = item.toLowerCase();
      const prevAmounts = derived.expenses
        .filter((e) => e.category === category && e.item.toLowerCase() === lower)
        .map((e) => e.amount)
        .sort((a, b) => a - b);
      if (prevAmounts.length > 0) {
        const typical = prevAmounts[Math.floor(prevAmounts.length / 2)];
        if (typical > 0 && amount >= typical * 5 && amount - typical >= 100) {
          setPendingWarning({ id: Date.now(), category, item, amount, typical, dayOffset });
          return;
        }
      }
      commitShared([{ category, item, amount, dayOffset }]);
    },
    [commitShared, derived.expenses]
  );

  const handleAddCustomItem = useCallback(
    (category: ClassicCatId, rawName: string): AddCustomItemResult => {
      const clean = rawName.trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!clean) {
        return { status: 'invalid', state: derived, category, itemName: null, saved: true };
      }
      const lower = clean.toLowerCase();
      for (const c of CATEGORIES) {
        const found = customItems[c].find((i) => i.toLowerCase() === lower);
        if (found) {
          return { status: 'exists', state: derived, category: c, itemName: found, saved: true };
        }
      }
      const formatted = clean
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      const next = { ...customItems, [category]: [...customItems[category], formatted] };
      setCustomItems(next);
      try {
        window.localStorage.setItem(CUSTOM_ITEMS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return { status: 'added', state: derived, category, itemName: formatted, saved: true };
    },
    [customItems, derived]
  );

  const processRawText = useCallback(
    (rawText: string) => {
      const combined = rawText.trim();
      if (!combined) return;
      const sharedResult = parseVoiceInput(combined, currencyCode);
      const classicParsed = parseExpenseInput(combined, customItems, currencySymbol);

      if (sharedResult.kind === 'command_delete_last') {
        const latest = [...transactions].sort((a, b) => b.createdAt - a.createdAt)[0];
        if (!latest) {
          showNotice('info', 'No recent entry to delete.');
          return;
        }
        onDeleteTransactions([latest.id]);
        playUndoChime();
        showNotice('info', `Deleted ${latest.note}.`);
        return;
      }

      if (sharedResult.kind === 'command_update_amount') {
        const latest = [...transactions].sort((a, b) => b.createdAt - a.createdAt)[0];
        if (!latest) {
          showNotice('info', 'No recent entry to update.');
          return;
        }
        onUpdateTransaction(latest.id, { amount: sharedResult.amount });
        playSaveSuccessChime(latest.type === 'income');
        showNotice('saved', `Updated ${latest.note} to ${formatAmount(sharedResult.amount, currencySymbol)}.`);
        return;
      }

      if (classicParsed.length > 0) {
        const matched = classicParsed.filter((p) => p.type === 'matched');
        const unknowns = classicParsed.filter((p) => p.type === 'unknown');
        if (matched.length === 1 && unknowns.length === 0) {
          requestSave(matched[0].category, matched[0].item, matched[0].amount, matched[0].dayOffset);
          return;
        }
        if (matched.length > 0) {
          commitShared(matched);
        }
        if (unknowns.length > 0) {
          setUnknownQueue(unknowns);
        }
        return;
      }

      if (sharedResult.kind === 'transaction') {
        const classicCat = mapV10ToV9Category(sharedResult.data.category);
        requestSave(classicCat, sharedResult.data.note, sharedResult.data.amount);
        return;
      }

      showNotice('info', 'Try "Butter at 20" or "milk 28".');
    },
    [commitShared, currencyCode, currencySymbol, customItems, onDeleteTransactions, onUpdateTransaction, requestSave, showNotice, transactions]
  );

  const handleSubmitBar = useCallback(() => {
    const combined = `${inputText.trim()} ${amountText.trim()}`.trim();
    if (!combined) return;
    setInputText('');
    setAmountText('');
    inputRef.current?.blur();
    amountRef.current?.blur();
    setIsItemFocused(false);
    processRawText(combined);
  }, [amountText, inputText, processRawText]);

  const voice = useVoiceRecognition({
    currencyCode,
    onFinalTranscript: (spoken) => {
      processRawText(spoken);
    },
    onNoSpeech: () => {
      showNotice('info', "Didn't hear anything — tap the mic or type below.");
    },
    onUnavailable: (_reason, message) => {
      showNotice('info', message);
      window.setTimeout(() => inputRef.current?.focus(), 80);
    },
  });

  const handleMicClick = () => {
    if (voice.isActive) {
      voice.stop();
      return;
    }
    const started = voice.start(false);
    if (started) {
      playListenStartChime();
      triggerHaptic(8);
    }
  };

  const liveSuggestions = useMemo(() => {
    if (!isItemFocused || activeCategory || unknownQueue.length > 0 || voice.isActive) return [];
    return getItemSuggestions(inputText, customItems, derived.itemCounts, 4);
  }, [activeCategory, customItems, derived.itemCounts, inputText, isItemFocused, unknownQueue.length, voice.isActive]);

  const slotState: StatusSlotState | null = voice.isActive
    ? {
        kind: 'info',
        id: 1,
        text: voice.interimText
          ? `“${voice.interimText}”`
          : voice.isStarting
            ? 'Opening mic…'
            : 'Listening… speak now (e.g. "Tea 20")',
      }
    : pendingWarning
      ? {
          kind: 'warning',
          id: pendingWarning.id,
          text: `Did you mean ${formatAmount(pendingWarning.amount, currencySymbol)} for ${pendingWarning.item}? (usually ${formatAmount(pendingWarning.typical, currencySymbol)})`,
          secondaryLabel: 'Cancel',
          primaryLabel: 'Yes, save',
        }
      : liveSuggestions.length > 0
        ? { kind: 'suggestions', items: liveSuggestions }
        : notice;

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#000000] sm:bg-[#050608] sm:p-4">
      <main className="relative flex h-[100dvh] w-full max-w-[440px] flex-col overflow-hidden bg-[#000000] text-[#E8EAED] sm:h-[min(860px,94dvh)] sm:rounded-[32px] sm:border sm:border-white/[0.08]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(to_top,rgba(30,64,175,0.42)_0%,rgba(23,37,84,0.22)_20%,rgba(0,0,0,0)_52%)]"
        />

        {/* Quiet top bar with quick switch back to Style B (Voice Orb) */}
        <header className="relative z-10 flex items-center justify-between px-4 pb-2 pt-[max(16px,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2">
            <img src="/pwa-192x192.png" alt="" className="h-7 w-7 rounded-[8px] border border-white/[0.12]" />
            <h1 className="text-[16px] font-medium text-[#E3E5E8]">Kharcha</h1>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onSwitchToVoiceStyle}
              className="flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#EA580C]/20 px-3 text-[12.5px] font-semibold text-[#FDBA74] ring-1 ring-[#F97316]/35 hover:bg-[#EA580C]/30"
            >
              <AudioLines className="h-3.5 w-3.5" />
              <span>Voice Orb</span>
            </button>
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="flex min-h-[40px] items-center gap-1 rounded-full px-2.5 text-[13px] font-medium text-[#C5CBD3] hover:bg-white/[0.08]"
            >
              <Clock className="h-4 w-4" />
              <span>History</span>
            </button>
            <button
              type="button"
              onClick={() => setShowInfo(true)}
              aria-label="Settings and FAQ"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#C5CBD3] hover:bg-white/[0.08]"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
          <TypewriterHeadline />
          <p className="mt-2 text-[12px] text-[#93C5FD]/80">Style A · Classic Tap</p>
        </div>

        <section className="relative z-10 px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-2">
          <div className="grid grid-cols-2 gap-3">
            {CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category];
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setFocusItem(null);
                    setActiveCategory(category);
                  }}
                  className="flex min-h-[82px] flex-col items-center justify-center gap-2 rounded-[22px] bg-[#17181C]/95 px-4 py-3.5 text-[#F1F3F4] transition-colors hover:bg-[#21242B]"
                >
                  <Icon className="h-[22px] w-[22px]" style={{ color: CATEGORY_COLORS[category] }} />
                  <span className="text-[15px] font-medium">{category}</span>
                </button>
              );
            })}
          </div>

          {slotState && !activeCategory && (
            <div className="mt-2.5">
              <StatusSlot
                state={slotState}
                onSelectSuggestion={(s: ItemSuggestion) => {
                  setInputText(s.item);
                  window.setTimeout(() => amountRef.current?.focus(), 40);
                }}
                onWarningSecondary={() => setPendingWarning(null)}
                onWarningPrimary={() => {
                  if (!pendingWarning) return;
                  const p = pendingWarning;
                  setPendingWarning(null);
                  commitShared([{ category: p.category, item: p.item, amount: p.amount, dayOffset: p.dayOffset }]);
                }}
                onUndo={() => {
                  const ids = lastSavedIdsRef.current;
                  if (ids.length > 0) {
                    onDeleteTransactions(ids);
                    lastSavedIdsRef.current = [];
                    showNotice('info', 'Removed.');
                  }
                }}
                onDismiss={() => setNotice(null)}
              />
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitBar();
            }}
            className="mt-2.5 flex min-h-[56px] items-center rounded-full border border-white/[0.12] bg-[#16181D]/95 pl-4 pr-1.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onFocus={() => setIsItemFocused(true)}
              onBlur={() => window.setTimeout(() => setIsItemFocused(false), 120)}
              onChange={(e) => setInputText(e.target.value)}
              placeholder='Item (e.g. Butter 20)'
              className="min-w-0 flex-1 bg-transparent pr-2 text-[14.5px] text-white placeholder:text-[#8E959E] focus:outline-none"
            />
            <span className="h-7 w-px bg-white/[0.12]" />
            <input
              ref={amountRef}
              type="text"
              inputMode="numeric"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value.replace(/\D+/g, '').slice(0, 8))}
              placeholder={currencySymbol}
              className="w-[64px] shrink-0 bg-transparent px-2 text-center text-[15px] font-semibold tabular-nums text-white placeholder:text-[#8E959E] focus:outline-none"
            />
            {voice.isActive ? (
              <button
                type="button"
                onClick={handleMicClick}
                aria-label="Stop listening"
                aria-pressed={true}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EA580C] text-white ring-2 ring-[#FDBA74]/60 transition-colors"
              >
                <Square className="h-3.5 w-3.5 fill-white stroke-white" />
              </button>
            ) : inputText.trim() || amountText.trim() ? (
              <button
                type="submit"
                aria-label="Add expense"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleMicClick}
                aria-label="Speak an expense"
                aria-pressed={false}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors"
              >
                <Mic className="h-5 w-5" />
              </button>
            )}
          </form>
        </section>

        {activeCategory && (
          <ExpenseSheet
            category={activeCategory}
            initialItem={focusItem}
            highlightToken={highlightToken}
            currency={currencySymbol}
            expenses={derived.expenses}
            lastPrices={derived.lastPrices}
            itemCounts={derived.itemCounts}
            timeCounts={derived.timeCounts}
            customItems={customItems}
            onRequestSave={(cat, item, amount) => requestSave(cat, item, amount)}
            onAddCustomItem={handleAddCustomItem}
            onDuplicateJump={(targetCat, itemName) => {
              setActiveCategory(targetCat);
              setFocusItem(itemName);
              setHighlightToken(Date.now());
              showNotice('info', `Already in ${targetCat} — opened it for you.`);
            }}
            onCancelPending={() => {}}
            onClose={() => {
              setActiveCategory(null);
              setFocusItem(null);
            }}
          />
        )}

        {unknownQueue[0] && (
          <VoiceCategorySheet
            itemLabel={unknownQueue[0].itemLabel}
            amount={unknownQueue[0].amount}
            currency={currencySymbol}
            onSelectCategory={(cat) => {
              const cur = unknownQueue[0];
              setUnknownQueue((prev) => prev.slice(1));
              handleAddCustomItem(cat, cur.itemLabel);
              commitShared([{ category: cat, item: cur.itemLabel, amount: cur.amount, dayOffset: cur.dayOffset }]);
            }}
            onClose={() => setUnknownQueue([])}
          />
        )}

        {showHistory && (
          <HistoryView
            expenses={derived.expenses}
            currency={currencySymbol}
            isDemo={isDemo}
            onClose={() => setShowHistory(false)}
            onUpdateEntry={(id, updates) => {
              onUpdateTransaction(id, {
                amount: updates.amount,
                category: mapV9ToV10Category(updates.category, updates.item),
                note: updates.item,
              });
              showNotice('saved', 'Updated.');
            }}
            onDeleteEntry={(id) => {
              onDeleteTransactions([id]);
              showNotice('info', 'Entry deleted.');
            }}
            onNotify={(msg) => showNotice('info', msg)}
          />
        )}

        {showInfo && (
          <InfoSheet
            isDemo={isDemo}
            entryCount={transactions.length}
            currency={currencySymbol}
            onChangeCurrency={(sym) => {
              const codeMap: Record<string, string> = {
                '₹': 'INR',
                $: 'USD',
                '€': 'EUR',
                '£': 'GBP',
                '¥': 'JPY',
                AED: 'AED',
              };
              const nextCode = codeMap[sym] ?? currencyCode;
              onChangeCurrencyCode(nextCode);
              showNotice('saved', `Currency updated to ${nextCode}.`);
            }}
            onShare={() => {
              navigator.clipboard?.writeText(window.location.href).catch(() => {});
              showNotice('saved', 'Link copied!');
            }}
            onBackup={onExportBackup}
            onRestoreFile={onImportBackup}
            onLoadDemo={onLoadSample}
            onClearAll={onClearAll}
            onClose={() => setShowInfo(false)}
          />
        )}
      </main>
    </div>
  );
}
