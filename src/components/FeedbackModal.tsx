import { useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Send } from 'lucide-react';
import { SheetShell } from './SheetShell';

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

  const challenge = useMemo(() => {
    const a = 2 + Math.floor(Math.random() * 7);
    const b = 1 + Math.floor(Math.random() * 6);
    return { a, b, answer: a + b };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || sentOk) return;
    setError(null);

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

  const footer = !sentOk ? (
    <button
      type="submit"
      form="feedback-form"
      disabled={submitting}
      style={{ backgroundColor: 'var(--accent)' }}
      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[14px] text-body font-semibold text-white transition-opacity hover:opacity-90 active:scale-[0.99] disabled:opacity-60"
    >
      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
      <span>{submitting ? 'Sending…' : 'Send'}</span>
    </button>
  ) : undefined;

  return (
    <SheetShell
      ariaLabel="Send feedback"
      title="Send feedback"
      maxWidthClass="sm:max-w-[520px] lg:max-w-[560px]"
      zIndexClass="z-[70]"
      footer={footer}
      onClose={onClose}
    >
      {sentOk ? (
        <div className="flex flex-col items-center justify-center py-8 text-center animate-fade-in">
          <CheckCircle2 className="h-11 w-11 text-[#34D399]" />
          <p className="mt-3 text-body font-semibold text-ink-primary">
            Feedback sent!
          </p>
          <p className="mt-1 text-meta text-ink-muted">
            Thank you for helping improve Kharcha.
          </p>
        </div>
      ) : (
        <form
          id="feedback-form"
          autoComplete="off"
          onSubmit={handleSubmit}
          className="space-y-3.5"
        >
          {/* Single calm segmented track so Send stays the only primary orange button */}
          <div
            className="grid grid-cols-3 gap-1 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-1"
            role="radiogroup"
            aria-label="Feedback type"
          >
            {(['Suggestion', 'Bug', 'Other'] as const).map((item) => {
              const active = kind === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setKind(item)}
                  className={`min-h-[38px] rounded-[10px] text-ui font-medium transition-colors ${
                    active
                      ? 'bg-white/[0.12] text-ink-primary'
                      : 'text-ink-muted hover:text-ink-secondary'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            name="company-website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="hidden"
          />

          <textarea
            name="feedback-message"
            value={message}
            maxLength={600}
            rows={4}
            autoComplete="off"
            onChange={(e) => {
              setMessage(e.target.value);
              setError(null);
            }}
            placeholder="Write your suggestion, issue, or idea…"
            aria-label="Your feedback message"
            className="w-full resize-none rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3.5 text-body text-ink-primary placeholder:text-ink-muted focus:border-[var(--accent-bright)] focus:outline-none"
          />

          <div className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4 py-2.5">
            <label
              htmlFor="feedback-captcha"
              className="text-ui font-medium text-ink-secondary"
            >
              Human check:{' '}
              <strong className="text-ink-primary tabular-nums">
                {challenge.a} + {challenge.b} =
              </strong>
            </label>
            <input
              id="feedback-captcha"
              name="human-check"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              maxLength={3}
              enterKeyHint="done"
              value={captchaInput}
              onChange={(e) => {
                setCaptchaInput(e.target.value.replace(/[^0-9]/g, ''));
                setError(null);
              }}
              placeholder="Answer"
              className="min-h-[40px] w-24 rounded-xl border border-[var(--border-subtle)] bg-white/[0.06] px-3 text-center text-ui font-semibold text-ink-primary tabular-nums placeholder:text-ink-muted/70 focus:border-[var(--accent-bright)] focus:outline-none"
            />
          </div>

          {error && <p className="text-meta font-medium text-[#FB7185]">{error}</p>}
        </form>
      )}
    </SheetShell>
  );
}
