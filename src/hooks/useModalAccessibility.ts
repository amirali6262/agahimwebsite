import {RefObject, useEffect, useRef} from 'react';

const modalStack: symbol[] = [];

function getFocusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter(
    (el) =>
      !el.hasAttribute('aria-hidden') &&
      (el.offsetParent !== null || el.getClientRects().length > 0),
  );
}

/**
 * Shared modal accessibility:
 * - Moves focus into the dialog when it opens.
 * - Traps Tab / Shift+Tab inside the dialog.
 * - Closes the top-most dialog on Escape.
 * - Restores focus to the previously focused element when it closes.
 */
export function useModalAccessibility<T extends HTMLElement>(
  isOpen: boolean,
  onClose?: () => void,
): RefObject<T | null> {
  const containerRef = useRef<T>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const token = Symbol('modal');
    modalStack.push(token);
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusInside = () => {
      const container = containerRef.current;
      if (!container) return;
      if (container.contains(document.activeElement)) return;
      const items = getFocusableElements(container);
      (items[0] ?? container).focus({preventScroll: true});
    };
    const rafId = requestAnimationFrame(focusInside);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (modalStack[modalStack.length - 1] !== token) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const container = containerRef.current;
      if (!container) return;
      const items = getFocusableElements(container);
      if (items.length === 0) {
        event.preventDefault();
        container.focus({preventScroll: true});
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !container.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !container.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleKeyDown, true);
      const index = modalStack.indexOf(token);
      if (index !== -1) modalStack.splice(index, 1);
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({preventScroll: true});
      }
    };
  }, [isOpen]);

  return containerRef;
}
