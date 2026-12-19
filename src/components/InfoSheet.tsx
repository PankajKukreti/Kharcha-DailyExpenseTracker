import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type TouchEvent } from 'react';
import { ChevronDown, Download, RotateCcw, Share2, Trash2, Upload } from 'lucide-react';
import { CURRENCY_OPTIONS } from '../data/catalog';
import { usePWAInstall } from '../lib/usePWAInstall';

type InfoTab = 'about' | 'guide' | 'feedback' | 'faq';

interface InfoSheetProps {
  isDemo: boolean;
  entryCount: number;
  currency: string;
  onChangeCurrency: (currency: string) => void;
  onShare: () => void;
  onBackup: () => void;
  onRestoreFile: (rawText: string) => void;
  onLoadDemo: () => void;
  onClearAll: () => void;
  onClose: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'Is Kharcha free to use every day?',
    a: 'Yes. Everything runs locally on your phone with zero paid AI APIs, so everyday tracking stays free with no login.',
  },
  {
    q: 'Where is my expense data stored?',
    a: 'Your expenses stay privately inside your browser storage on this device. Use Backup JSON or Export CSV in History before clearing browser data or switching phones.',
  },
  {
    q: 'Does Kharcha work offline?',
    a: 'Yes. Tapping categories, typing entries, viewing History, and exporting CSV all work offline. Only voice input needs internet.',
  },
  {
    q: 'How do I edit or delete a past expense?',
    a: 'Open History, tap the pencil icon beside any entry in All entries or expanded By item rows, then save changes or delete.',
  },
];

const FEEDBACK_MAX_LENGTH = 400;
const FEEDBACK_COOLDOWN_MS = 8000;

export function InfoSheet({
  isDemo,
  entryCount,
  currency,
  onChangeCurrency,
  onShare,
  onBackup,
  onRestoreFile,
  onLoadDemo,
  onClearAll,
  onClose,
}: InfoSheetProps) {
  const [tab, setTab] = useState<InfoTab>('about');
  const [confirmClear, setConfirmClear] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Feedback form (Rule #10: honeypot + cooldown + length cap + safe text, no persistent saving yet)
  const [feedbackText, setFeedbackText] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [feedbackStatus, setFeedbackStatus] = useState<'idle' | 'entered' | 'cooldown'>('idle');
  const lastFeedbackAtRef = useRef<number>(0);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null) {
      return;
    }
    const deltaY = e.changedTouches[0].clientY - touchStartYRef.current;
    touchStartYRef.current = null;
    if (deltaY > 60) {
      onClose();
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onRestoreFile(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
      confirmTimerRef.current = window.setTimeout(() => {
        confirmTimerRef.current = null;
        setConfirmClear(false);
      }, 3500);
      return;
    }
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
    }
    setConfirmClear(false);
    onClearAll();
  };

  const handleFeedbackSubmit = (e: FormEvent) => {
    e.preventDefault();
    // Silent bot honeypot check (Rule #10)
    if (honeypot.trim().length > 0) {
      setFeedbackText('');
      setFeedbackStatus('entered');
      return;
    }

    const sanitized = feedbackText.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, FEEDBACK_MAX_LENGTH);
    if (!sanitized) {
      return;
    }

    const now = Date.now();
    if (now - lastFeedbackAtRef.current < FEEDBACK_COOLDOWN_MS) {
      setFeedbackStatus('cooldown');
      return;
    }

    lastFeedbackAtRef.current = now;
    setFeedbackText('');
    setFeedbackStatus('entered');
  };

  const tabs: Array<{ id: InfoTab; label: string }> = [
    { id: 'about', label: 'App' },
    { id: 'guide', label: 'Guide' },
    { id: 'feedback', label: 'Feedback' },
    { id: 'faq', label: 'FAQ' },
  ];

  return (
    <div className="fixed inset-0 z-40 mx-auto flex max-w-[440px] flex-col justify-end sm:absolute">
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className="animate-backdrop-in absolute inset-0 bg-black/65 backdrop-blur-[2px]"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Kharcha menu"
        className="animate-sheet-up relative z-10 flex max-h-[84dvh] w-full flex-col rounded-t-[28px] border-t border-white/[0.08] bg-[#16171B] shadow-[0_-16px_48px_rgba(0,0,0,0.8)]"
      >
        <div
          className="touch-pan-y px-5 pt-3"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="mb-3 flex justify-center">
            <div className="h-1 w-9 rounded-full bg-[#6B7280]" />
          </div>

          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src="/pwa-192x192.png"
                alt="Kharcha icon"
                className="h-10 w-10 rounded-[12px] border border-white/[0.1]"
              />
              <div>
                <h2 className="text-[17px] font-semibold leading-tight text-[#F1F3F4]">
                  Kharcha
                </h2>
                <p className="text-[12.5px] text-[#A3AAB3]">
                  v7 · {isDemo ? 'Demo data' : `${entryCount} saved`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-full px-4 text-[14px] font-medium text-[#C5CBD3] transition-colors duration-500 ease-in-out hover:bg-white/[0.08] hover:text-white"
            >
              Close
            </button>
          </div>

          <div className="mb-3 flex items-center gap-1 rounded-xl bg-[#0F1115] p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`h-10 flex-1 rounded-lg text-[12.5px] font-medium whitespace-nowrap transition-colors duration-500 ease-in-out ${
                  tab === t.id
                    ? 'bg-[#262A33] text-white'
                    : 'text-[#A3AAB3] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-[max(26px,env(safe-area-inset-bottom))] pt-1">
          {tab === 'about' && (
            <div className="space-y-3">
              {/* Currency selector (Global plain-numbers default) */}
              <div className="rounded-2xl bg-[#212328] p-3.5">
                <p className="mb-2 text-[12.5px] font-medium text-[#A3AAB3]">
                  Currency symbol (optional)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CURRENCY_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => onChangeCurrency(opt.value)}
                      aria-pressed={currency === opt.value}
                      className={`min-h-[40px] min-w-[48px] rounded-xl px-3 text-[13px] font-medium transition-colors duration-500 ease-in-out ${
                        currency === opt.value
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#17191D] text-[#D8DBE0] hover:bg-[#2A2E37]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#2563EB] px-4 text-[15px] font-semibold text-white transition-colors duration-500 ease-in-out hover:bg-[#1D4ED8]"
                >
                  <Download className="h-4 w-4" />
                  Install on home screen
                </button>
              )}

              {!isInstalled && !isInstallable && isIOS && (
                <div className="rounded-2xl bg-[#212328] p-3.5 text-[13.5px] text-[#D8DBE0]">
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide((v) => !v)}
                    className="w-full text-left font-medium text-white"
                  >
                    Install on iPhone / iPad
                  </button>
                  {showIOSGuide && (
                    <p className="mt-2 leading-relaxed text-[#A3AAB3]">
                      Tap Share in Safari, then choose Add to Home Screen.
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={onShare}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#212328] text-[14.5px] font-medium text-[#F1F3F4] transition-colors duration-500 ease-in-out hover:bg-[#2A2D34]"
              >
                <Share2 className="h-4 w-4" />
                Share with a friend
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onBackup}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#212328] text-[13.5px] font-medium text-[#E8EAED] transition-colors duration-500 ease-in-out hover:bg-[#2A2D34]"
                >
                  <Download className="h-4 w-4" />
                  Backup JSON
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#212328] text-[13.5px] font-medium text-[#E8EAED] transition-colors duration-500 ease-in-out hover:bg-[#2A2D34]"
                >
                  <Upload className="h-4 w-4" />
                  Restore JSON
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              <div className="border-t border-white/[0.08] pt-3">
                <p className="mb-2 text-[12.5px] font-medium text-[#A3AAB3]">
                  Testing controls
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onLoadDemo}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#1E232D] text-[13.5px] font-medium text-[#93C5FD] transition-colors duration-500 ease-in-out hover:bg-[#262E3C]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Load demo data
                  </button>
                  <button
                    type="button"
                    onClick={handleClearClick}
                    className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl text-[13.5px] font-medium transition-colors duration-500 ease-in-out ${
                      confirmClear
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-[#23252B] text-[#F87171] hover:bg-[#2F2124]'
                    }`}
                  >
                    <Trash2 className="h-4 w-4" />
                    {confirmClear ? 'Confirm clear' : 'Start blank'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'guide' && (
            <div className="space-y-4 text-[13.5px] leading-relaxed text-[#A3AAB3]">
              <div>
                <h3 className="font-semibold text-white">Quick tap entry</h3>
                <p className="mt-0.5">
                  Tap Household, Shopping, Utility, or Extra. Pick an item and an amount — it saves automatically after 2 seconds.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-white">Type or speak</h3>
                <p className="mt-0.5">
                  Tap the mic and say &ldquo;milk 28 ride 40&rdquo;. Words appear smoothly and pause ~2 seconds so you can tap to edit before saving. Tap the square Stop button anytime to finish early.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-white">Gestures &amp; keyboard</h3>
                <p className="mt-0.5">
                  Swipe down to close sheets. Swipe left or right inside History to switch months. Press Escape on a keyboard to close any sheet.
                </p>
              </div>
              <div className="rounded-2xl bg-[#212328] p-3.5">
                <p className="font-semibold text-white">What&rsquo;s new in v7</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  <li>New Royal Blue 3D universal icon &amp; Kharcha branding.</li>
                  <li>Currency-neutral plain numbers by default with optional currency picker.</li>
                  <li>Renamed Auto to Ride; local dates in CSV export.</li>
                  <li>Compact keyboard view, word-by-word voice preview, and pencil edit icons in History.</li>
                </ul>
              </div>
              <p className="text-[12.5px] text-[#8E959E]">
                Terms &amp; Privacy: Data stays locally in your browser with zero trackers, zero logins, and zero paid APIs.
              </p>
            </div>
          )}

          {tab === 'feedback' && (
            <form onSubmit={handleFeedbackSubmit} className="space-y-3">
              <p className="text-[13.5px] text-[#A3AAB3]">
                Write down your feedback below for review during testing.
              </p>

              {/* Hidden honeypot field against bots (Rule #10) */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                aria-hidden="true"
                className="hidden"
              />

              <textarea
                rows={4}
                maxLength={FEEDBACK_MAX_LENGTH}
                value={feedbackText}
                onChange={(e) => {
                  setFeedbackText(e.target.value);
                  if (feedbackStatus !== 'idle') {
                    setFeedbackStatus('idle');
                  }
                }}
                placeholder="Write down your feedback"
                aria-label="Write down your feedback"
                className="w-full resize-none rounded-2xl border border-white/[0.12] bg-[#212328] p-3.5 text-[14.5px] text-white placeholder:text-[#8E959E] focus:border-[#60A5FA] focus:outline-none"
              />

              <div className="flex items-center justify-between text-[12px] text-[#8E959E]">
                <span className="tabular-nums">
                  {feedbackText.length}/{FEEDBACK_MAX_LENGTH}
                </span>
                {feedbackStatus === 'entered' && (
                  <span className="animate-gentle-in font-medium text-[#93C5FD]">
                    Feedback entered
                  </span>
                )}
                {feedbackStatus === 'cooldown' && (
                  <span className="font-medium text-[#FBBF24]">
                    Please wait a few seconds
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={!feedbackText.trim()}
                className="min-h-[50px] w-full rounded-2xl bg-[#2563EB] text-[15px] font-semibold text-white transition-colors duration-500 ease-in-out hover:bg-[#1D4ED8] disabled:bg-[#2A2D34] disabled:text-[#6B7280]"
              >
                Submit feedback
              </button>
            </form>
          )}

          {tab === 'faq' && (
            <div className="space-y-2">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="overflow-hidden rounded-2xl bg-[#212328]">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-[14px] font-medium text-[#F1F3F4]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#A3AAB3] transition-transform duration-500 ease-in-out ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="animate-gentle-in border-t border-white/[0.06] px-4 py-3 text-[13.5px] leading-relaxed text-[#A3AAB3]">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
