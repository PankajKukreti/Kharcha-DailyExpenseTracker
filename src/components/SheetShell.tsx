import { ReactNode, useRef } from 'react';
import { X } from 'lucide-react';

interface SheetShellProps {
  ariaLabel: string;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  headerRight?: ReactNode;
  maxWidthClass?: string;
  zIndexClass?: string;
  onClose: () => void;
  children: ReactNode;
  scrollBodyRef?: React.MutableRefObject<HTMLDivElement | null>;
}

/**
 * Reusable Figma-style bottom-sheet / modal shell powered by shared CSS design tokens
 * (backdrop, rounded corners, drag handle, scrollTop <= 2 swipe-down-to-close, safe area).
 */
export function SheetShell({
  ariaLabel,
  title,
  subtitle,
  icon,
  headerRight,
  maxWidthClass = 'max-w-[420px]',
  zIndexClass = 'z-[70]',
  onClose,
  children,
  scrollBodyRef,
}: SheetShellProps) {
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
      className={`fixed inset-0 ${zIndexClass} flex items-end justify-center bg-black/72 animate-fade-in sm:items-center sm:p-4`}
      onClick={onClose}
    >
      <div
        className={`animate-sheet-up flex max-h-[85dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)] shadow-2xl sm:rounded-[var(--radius-sheet)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="shrink-0 touch-none border-b border-[var(--border-subtle)] px-5 pb-3 pt-3"
          onTouchStart={(e) => handleTouchStart(e, true)}
          onTouchEnd={handleTouchEnd}
        >
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/[0.18]" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {icon && (
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  {icon}
                </span>
              )}
              <div className="min-w-0">
                <h2 className="truncate text-title font-semibold tracking-[-0.01em] text-ink-primary">
                  {title}
                </h2>
                {subtitle && (
                  <p className="truncate text-meta text-ink-muted">{subtitle}</p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {headerRight}
              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-ink-muted hover:bg-white/[0.12] hover:text-ink-primary"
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
          className="no-scrollbar flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-4"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
