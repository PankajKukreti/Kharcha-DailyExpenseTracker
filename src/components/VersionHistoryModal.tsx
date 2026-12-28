import { History, Sparkles } from 'lucide-react';
import { FUTURE_LIST, VERSION_HISTORY } from '../data/versionHistory';
import { SheetShell } from './SheetShell';

interface VersionHistoryModalProps {
  onClose: () => void;
}

export function VersionHistoryModal({ onClose }: VersionHistoryModalProps) {
  return (
    <SheetShell
      ariaLabel="Version history and future list"
      title="Version History"
      subtitle={`Current: v${__APP_VERSION__} · Updated ${__BUILD_DATE__}`}
      icon={<History className="h-4 w-4" />}
      zIndexClass="z-[80]"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="space-y-3">
          {VERSION_HISTORY.map((entry, idx) => (
            <section
              key={entry.version}
              className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-3"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <h3 className="text-[var(--text-body)] font-semibold text-white tabular-nums">
                  v{entry.version}
                </h3>
                {idx === 0 && (
                  <span
                    className="rounded-[var(--radius-pill)] px-2 py-0.5 text-[10.5px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    Latest
                  </span>
                )}
              </div>
              <ul className="space-y-1 text-[var(--text-meta)] leading-relaxed text-[#CBD5E1]">
                {entry.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[#64748B]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="rounded-[var(--radius-card)] border border-dashed border-white/[0.14] bg-[var(--surface-inset)] px-3.5 py-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[var(--text-body)] font-semibold text-white">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <h3>Future List</h3>
          </div>
          <p className="mb-2 text-[11px] text-[#64748B]">
            Planned for upcoming updates based on feedback.
          </p>
          <ul className="space-y-1 text-[var(--text-meta)] leading-relaxed text-[#94A3B8]">
            {FUTURE_LIST.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[#475569]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </SheetShell>
  );
}
