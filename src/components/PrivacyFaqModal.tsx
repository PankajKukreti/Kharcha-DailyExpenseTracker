import { useState } from 'react';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { SheetShell } from './SheetShell';

interface PrivacyFaqModalProps {
  onClose: () => void;
}

const FAQS: ReadonlyArray<{ q: string; a: string }> = [
  {
    q: 'Do I have to sign in to use Kharcha?',
    a: 'No. Kharcha works 100% offline on your device without an account. Sign in with Google only if you want your expenses synced live between your phone and laptop.',
  },
  {
    q: 'Who can see my expenses?',
    a: 'Only you. When signed in, your data is stored privately under your own Google account ID and protected by strict database rules. Nobody else can read or edit it.',
  },
  {
    q: 'How does voice recognition work?',
    a: 'Voice uses your browser’s built-in microphone and speech engine — no paid AI APIs. Answers like “What is my monthly spend?” are calculated locally inside the app.',
  },
  {
    q: 'What happens when I sign out?',
    a: 'Signing out clears the account entries from this device’s view so the next person cannot see them. Signing back in reloads your saved cloud data automatically.',
  },
  {
    q: 'Can I delete my cloud data?',
    a: 'Yes. In Settings, tap “Delete cloud copy” twice to permanently remove your synced data from the cloud.',
  },
];

export function PrivacyFaqModal({ onClose }: PrivacyFaqModalProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <SheetShell
      ariaLabel="Privacy and FAQ"
      title="Privacy & FAQ"
      icon={<ShieldCheck className="h-[18px] w-[18px] text-[#34D399]" />}
      maxWidthClass="max-w-[440px]"
      zIndexClass="z-[75]"
      onClose={onClose}
    >
      <div className="space-y-2.5">
        <div className="rounded-[var(--radius-card)] border border-[#34D399]/25 bg-[#34D399]/8 p-3 text-ui leading-relaxed">
          <p className="font-semibold text-ink-primary">
            Zero ads. Zero tracking. Zero selling data.
          </p>
          <p className="mt-1 text-meta text-[#A7F3D0]">
            Guest mode stays strictly inside this device&apos;s storage. Signing in with Google
            only syncs your own expenses privately between your phone and laptop.
          </p>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
          {FAQS.map((item, idx) => {
            const open = openIdx === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenIdx(open ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-ui font-semibold text-ink-primary hover:bg-white/[0.03]"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-300 ease-in-out ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <div className="summary-accordion" data-open={open}>
                  <div className="summary-accordion-inner px-4 pb-3.5 text-ui leading-relaxed text-ink-secondary">
                    {item.a}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SheetShell>
  );
}
