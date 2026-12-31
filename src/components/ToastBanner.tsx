import { ReactNode } from 'react';

interface ToastBannerProps {
  icon?: ReactNode;
  message: string;
  actionLabel?: string;
  actionIcon?: ReactNode;
  onAction?: () => void;
  actionVariant?: 'accent' | 'subtle';
  bottomClassName?: string;
}

// Single shared, high-contrast bottom toast banner for Undo Delete, Undo Edit & Reminder Saved.
// Wraps up to 2 lines so messages never truncate awkwardly and stay unmistakable over dark lists.
export function ToastBanner({
  icon,
  message,
  actionLabel,
  actionIcon,
  onAction,
  actionVariant = 'accent',
  bottomClassName = 'bottom-[140px]',
}: ToastBannerProps) {
  return (
    <div
      className={`pointer-events-none fixed inset-x-0 ${bottomClassName} z-40 flex justify-center px-4`}
    >
      <div
        role="status"
        aria-live="polite"
        style={{
          borderColor: 'var(--accent-ring)',
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255, 255, 255, 0.04)',
        }}
        className="animate-toast-in pointer-events-auto flex w-full max-w-[min(460px,92vw)] items-center justify-between gap-3 rounded-[var(--radius-card)] border bg-[#19202D]/98 px-4 py-3 backdrop-blur-md"
      >
        <span className="flex min-w-0 items-start gap-2.5 text-body font-medium leading-snug text-ink-primary">
          {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
          <span className="line-clamp-2 break-words">{message}</span>
        </span>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            style={
              actionVariant === 'accent'
                ? { backgroundColor: 'var(--accent)', color: '#FFFFFF' }
                : { color: 'var(--accent-text)' }
            }
            className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-ui font-semibold transition-opacity hover:opacity-90 active:scale-95 ${
              actionVariant === 'subtle' ? 'bg-white/[0.12] hover:bg-white/[0.18]' : ''
            }`}
          >
            {actionIcon}
            <span>{actionLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}
