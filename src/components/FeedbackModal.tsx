import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Send, X } from 'lucide-react';

interface FeedbackModalProps {
  onSent: () => void;
  onClose: () => void;
}

type FeedbackType = 'Suggestion' | 'Bug' | 'Other';
const FEEDBACK_EMAIL = 'pdygsp@gmail.com';
const COOLDOWN_MS = 30_000;
let lastFeedbackSentAt = 0;

export function FeedbackModal({ onSent, onClose }: FeedbackModalProps) {
  const [kind, setKind] = useState<FeedbackType>('Suggestion');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [captchaInput, setCaptchaInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentOk, setSentOk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const challenge = useMemo(() => {
    const a = 2 + Math.floor(Math.random() * 7);
    const b = 1 + Math.floor(Math.random() * 6);
    return { a, b, answer: a + b };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || sentOk) return;
    setError(null);

    // Silent bot honeypot check
    if (honeypot.trim()) {
      onClose();
      return;
    }

    const now = Date.now();
    if (now - lastFeedbackSentAt < COOLDOWN_MS) {
      setError('Please wait a few seconds before sending again.');
      return;
    }

    const cleanMsg = message.trim();
    if (cleanMsg.length < 4) {
      setError('Please write a short note first.');
      return;
    }

    if (Number(captchaInput.trim()) !== challenge.answer) {
      setError('Please solve the quick math check correctly.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`https://formsubmit.co/ajax/${FEEDBACK_EMAIL}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          _subject: `Kharcha Feedback — ${kind}`,
          _captcha: 'false',
          type: kind,
          message: cleanMsg,
        }),
      });
      if (!res.ok) {
        throw new Error('send_failed');
      }
      lastFeedbackSentAt = now;
      setSentOk(true);
      window.setTimeout(() => {
        onSent();
      }, 1100);
    } catch {
      setError('Could not send right now. Check your internet and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Send feedback"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 backdrop-blur-xs animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex w-full max-w-[420px] flex-col rounded-t-[28px] border border-white/[0.1] bg-[#11151E] p-5 pb-[max(22px,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="touch-none"
          onTouchStart={(e) => {
            if (e.touches.length !== 1) return;
            swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }}
          onTouchEnd={(e) => {
            const start = swipeStartRef.current;
            swipeStartRef.current = null;
            if (!start || e.changedTouches.length !== 1) return;
            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            if (dy > 80 && Math.abs(dy) > Math.abs(dx) * 1.25) onClose();
          }}
        >
          {/* Subtle drag handle for swipe-down dismiss */}
          <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/[0.18]" />

          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[18px] font-semibold text-white">Send feedback</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close feedback"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.12] hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {sentOk ? (
          <div className="flex flex-col items-center justify-center py-8 text-center animate-fade-in">
            <CheckCircle2 className="h-11 w-11 text-[#34D399]" />
            <p className="mt-3 text-[16px] font-semibold text-white">Feedback sent!</p>
            <p className="mt-1 text-[13px] text-[#94A3B8]">Thank you for helping improve Kharcha.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {/* Field 1: Suggestion / Bug / Other */}
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Feedback type">
              {(['Suggestion', 'Bug', 'Other'] as const).map((item) => {
                const active = kind === item;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setKind(item)}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent)',
                            color: '#FFFFFF',
                          }
                        : undefined
                    }
                    className={`min-h-[42px] rounded-full text-[13px] font-semibold transition-all duration-300 ease-in-out active:scale-95 ${
                      active ? '' : 'bg-white/[0.06] text-[#94A3B8] hover:bg-white/[0.12] hover:text-white'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>

            {/* Hidden honeypot against automated bots */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
            />

            {/* Field 2: Write anything */}
            <textarea
              value={message}
              maxLength={600}
              rows={4}
              onChange={(e) => {
                setMessage(e.target.value);
                setError(null);
              }}
              placeholder="Write your suggestion, issue, or idea…"
              aria-label="Your feedback message"
              className="w-full resize-none rounded-2xl border border-white/[0.14] bg-[#0B0E15] p-3.5 text-[14.5px] text-white placeholder:text-[#64748B] focus:border-[var(--accent-bright)] focus:outline-none"
            />

            {/* Simple human CAPTCHA (zero paid APIs) */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.1] bg-[#0B0E15] px-3.5 py-2.5">
              <label htmlFor="feedback-captcha" className="text-[13.5px] font-medium text-[#CBD5E1]">
                Quick check: <strong className="text-white">{challenge.a} + {challenge.b} = ?</strong>
              </label>
              <input
                id="feedback-captcha"
                type="text"
                inputMode="numeric"
                maxLength={3}
                enterKeyHint="done"
                value={captchaInput}
                onChange={(e) => {
                  setCaptchaInput(e.target.value.replace(/[^0-9]/g, ''));
                  setError(null);
                }}
                placeholder="?"
                className="min-h-[38px] w-16 rounded-xl border border-white/[0.16] bg-[#161B26] text-center text-[15px] font-bold text-white tabular-nums focus:border-[var(--accent-bright)] focus:outline-none"
              />
            </div>

            {error && <p className="text-[12.5px] font-medium text-[#FB7185]">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: 'var(--accent)' }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold text-white transition-opacity hover:opacity-90 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>{submitting ? 'Sending…' : 'Send'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
