import { useState } from 'react';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { SheetShell } from './SheetShell';

interface PrivacyFaqModalProps {
  onClose: () => void;
}

const FAQ_GROUPS: ReadonlyArray<{
  heading: string;
  items: ReadonlyArray<{ q: string; a: string }>;
}> = [
  {
    heading: 'Your Data',
    items: [
      {
        q: 'Who can see my expenses?',
        a: 'Only you. Guest entries stay strictly on this device. When signed in, your copy is stored privately under your own Google account ID so nobody else can read or edit it.',
      },
      {
        q: 'Can I delete my cloud data?',
        a: 'Yes. In Settings → Danger zone, tap “Delete cloud copy” twice to permanently remove your synced copy.',
      },
    ],
  },
  {
    heading: 'Account & Sync',
    items: [
      {
        q: 'Do I have to sign in to use Kharcha?',
        a: 'No. Kharcha works 100% offline without an account. Sign in with Google only if you want your expenses synced live between your phone and laptop.',
      },
      {
        q: 'What happens when I sign out?',
        a: 'Signing out clears this device’s view so the next person cannot see your expenses. Signing back in reloads your cloud copy automatically.',
      },
    ],
  },
  {
    heading: 'Voice & App',
    items: [
      {
        q: 'How does voice recognition work?',
        a: 'Voice uses your browser’s built-in microphone and speech recognition. Questions like “What is my monthly spend?” are answered right inside the app.',
      },
    ],
  },
];

export function PrivacyFaqModal({ onClose }: PrivacyFaqModalProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);

  return (
    <SheetShell
      ariaLabel="Privacy and FAQ"
      title="Privacy & FAQ"
      icon={<ShieldCheck className="h-[18px] w-[18px]" />}
      maxWidthClass="sm:max-w-[540px] lg:max-w-[600px]"
      zIndexClass="z-[75]"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="rounded-[var(--radius-card)] bg-[var(--surface-inset)] px-4 py-3.5">
          <p className="text-body font-semibold text-ink-primary">
            Zero ads. Zero tracking. Zero selling data.
          </p>
          <p className="mt-1 text-meta leading-relaxed text-ink-secondary">
            Your expenses stay private on this device — or sync only to your own Google account if you sign in.
          </p>
        </div>

        {FAQ_GROUPS.map((group) => (
          <section key={group.heading} className="space-y-1.5">
            <h3 className="px-1 text-meta font-medium text-ink-muted">{group.heading}</h3>
            <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              {group.items.map((item) => {
                const open = openKey === item.q;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenKey(open ? null : item.q)}
                      className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-ui font-medium text-ink-primary transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-ring)]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-300 ease-in-out ${
                          open ? 'rotate-180 text-[var(--accent-text)]' : ''
                        }`}
                        aria-hidden="true"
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
          </section>
        ))}
      </div>
    </SheetShell>
  );
}
