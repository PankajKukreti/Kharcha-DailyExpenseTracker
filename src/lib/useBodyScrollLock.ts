import { useEffect } from 'react';

let activeLocks = 0;
let savedScrollY = 0;
let savedBodyStyles: {
  overflow: string;
  position: string;
  top: string;
  left: string;
  right: string;
  width: string;
} | null = null;

/**
 * Reference-counted background scroll lock for stacked modals/sheets.
 * Prevents iOS Safari & Android Chrome touch-scroll bleed behind drawers and restores exact scrollY.
 */
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    if (activeLocks === 0) {
      savedScrollY = window.scrollY;
      const body = document.body;
      savedBodyStyles = {
        overflow: body.style.overflow,
        position: body.style.position,
        top: body.style.top,
        left: body.style.left,
        right: body.style.right,
        width: body.style.width,
      };
      body.style.overflow = 'hidden';
      body.style.position = 'fixed';
      body.style.top = `-${savedScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
    }

    activeLocks += 1;

    return () => {
      activeLocks = Math.max(0, activeLocks - 1);
      if (activeLocks === 0 && savedBodyStyles) {
        const body = document.body;
        body.style.overflow = savedBodyStyles.overflow;
        body.style.position = savedBodyStyles.position;
        body.style.top = savedBodyStyles.top;
        body.style.left = savedBodyStyles.left;
        body.style.right = savedBodyStyles.right;
        body.style.width = savedBodyStyles.width;
        savedBodyStyles = null;
        window.scrollTo(0, savedScrollY);
      }
    };
  }, [locked]);
}
