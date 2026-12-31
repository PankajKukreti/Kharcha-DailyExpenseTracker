import { ReactNode, useRef } from 'react';
import { X } from 'lucide-react';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';

interface SheetShellProps {
  ariaLabel: string;
  title: string;
  titleMeta?: string;
  subtitle?: string;
  headerMeta?: string;
  icon?: ReactNode;
  iconStyle?: React.CSSProperties;
  iconClassName?: string;
  headerRight?: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
  zIndexClass?: string;
  onClose: () => void;
  children: ReactNode;
  scrollBodyRef?: React.MutableRefObject<HTMLDivElement | null>;
}

/**
 * Reusable bottom-sheet / modal shell enforcing one unified standard across every screen:
 * locked background scroll, touch-safe backdrop/header, bottom-anchored on every viewport,
 * optional inline titleMeta or right-aligned headerMeta, and pinned footer.
 */
export function SheetShell({
  ariaLabel,
  title,
  titleMeta,
  subtitle,
  headerMeta,
  icon,
  iconStyle,
  iconClassName,
  headerRight,
  footer,
  maxWidthClass = 'sm:max-w-[500px] lg:max-w-[560px]',
  zIndexClass = 'z-[70]',
  onClose,
  children,
  scrollBodyRef,
}: SheetShellProps) {
  useBodyScrollLock(true);

  const internalScrollRef = useRef<HTMLDivElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; canDismiss: boolean } | null>(null);

  const assignScrollRef = (node: HTMLDivElement | null) => {
    internalScrollRef.current = node;
    if (scrollBodyRef) scrollBodyRef.current = node;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>, forceAllow: boolean) => {
    if (e.touches.length !== 1) return;
    const atTop = (internalScrollRef.current?.scrollTop ?? 0) <= 2;
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      canDismiss: forceAllow || atTop,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || !start.canDismiss || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (dy > 75 && Math.abs(dy) > Math.abs(dx) * 1.2) onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      className={`fixed inset-0 ${zIndexClass} flex items-end justify-center touch-none overscroll-none bg-black/72 animate-fade-in`}
      onClick={onClose}
    >
      <div
        className={`animate-sheet-up flex max-h-[92dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-[var(--radius-sheet)] border-x border-t border-[var(--border-subtle)] bg-[var(--surface-sheet)] shadow-2xl sm:max-h-[90dvh]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="shrink-0 touch-none border-b border-[var(--border-subtle)] px-4 pb-2.5 pt-2.5 sm:px-5 sm:pb-3 sm:pt-3"
          onTouchStart={(e) => handleTouchStart(e, true)}
          onTouchEnd={handleTouchEnd}
        >
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-white/[0.18] sm:mb-2.5" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {icon && (
                <span
                  className={
                    iconClassName ??
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full'
                  }
                  style={
                    iconStyle ??
                    (iconClassName
                      ? undefined
                      : { backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' })
                  }
                >
                  {icon}
                </span>
              )}
              <div className="min-w-0">
                <div className="flex min-w-0 items-baseline gap-2">
                  <h2 className="truncate text-title font-semibold tracking-[-0.01em] text-ink-primary">
                    {title}
                  </h2>
                  {titleMeta && (
                    <span className="shrink-0 text-meta font-medium text-ink-muted tabular-nums">
                      · {titleMeta}
                    </span>
                  )}
                </div>
                {subtitle && (
                  <p className="truncate text-meta text-ink-muted">{subtitle}</p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {headerMeta && (
                <span className="max-w-[175px] truncate text-right text-meta font-medium text-ink-muted tabular-nums sm:max-w-[230px]">
                  {headerMeta}
                </span>
              )}
              {headerRight}
              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-ink-muted hover:bg-white/[0.12] hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
              >
                <X className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={assignScrollRef}
          onTouchStart={(e) => handleTouchStart(e, false)}
          onTouchEnd={handleTouchEnd}
          className={`no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y px-4 pt-3 sm:px-5 sm:pt-4 ${
            footer ? 'pb-3 sm:pb-4' : 'pb-[max(18px,env(safe-area-inset-bottom))]'
          }`}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 touch-none border-t border-[var(--border-subtle)] bg-[var(--surface-sheet)] px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2.5 sm:px-5 sm:pb-[max(16px,env(safe-area-inset-bottom))] sm:pt-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
