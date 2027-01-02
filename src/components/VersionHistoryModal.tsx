import { History, Sparkles } from 'lucide-react';
import { formatBuildDateTime, FUTURE_LIST, VERSION_HISTORY } from '../data/versionHistory';
import { SheetShell } from './SheetShell';

interface VersionHistoryModalProps {
  onClose: () => void;
}

export function VersionHistoryModal({ onClose }: VersionHistoryModalProps) {
  return (
    <SheetShell
      ariaLabel="Version history and future list"
      title="Version History"
      subtitle={`Current: v${__APP_VERSION__} · Updated ${formatBuildDateTime()}`}
      icon={<History className="h-4 w-4" />}
      zIndexClass="z-[80]"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="space-y-2.5">
          {VERSION_HISTORY.map((entry, idx) => (
            <section
              key={entry.version}
              className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <h3 className="text-ui font-semibold text-ink-primary tabular-nums">
                  v{entry.version}
                </h3>
                {idx === 0 && (
                  <span
                    className="rounded-[var(--radius-pill)] px-2 py-0.5 text-badge font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    Latest
                  </span>
                )}
              </div>
              <ul className="space-y-1 text-meta leading-relaxed text-ink-secondary">
                {entry.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-ink-muted" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="rounded-[var(--radius-card)] border border-dashed border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-ui font-semibold text-ink-primary">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <h3>Future List</h3>
          </div>
          <p className="mb-2 text-badge text-ink-muted">
            Planned for upcoming updates based on feedback.
          </p>
          <ul className="space-y-1 text-meta leading-relaxed text-ink-secondary">
            {FUTURE_LIST.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-ink-muted" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </SheetShell>
  );
}
