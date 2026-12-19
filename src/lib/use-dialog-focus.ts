"use client";
import { useEffect, useRef, type RefObject } from "react";

/** Keep keyboard navigation in a modal and return focus to its opener. */
export function useDialogFocus(active: boolean, container: RefObject<HTMLElement | null>, onClose: () => void, initialFocus?: RefObject<HTMLElement | null>) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!active) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const timer = window.setTimeout(() => (initialFocus?.current ?? container.current)?.focus(), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (dialogs.length && dialogs[dialogs.length - 1] !== container.current) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeRef.current(); return; }
      if (event.key !== "Tab" || !container.current) return;
      const items = Array.from(container.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((el) => el.getClientRects().length > 0);
      if (!items.length) { event.preventDefault(); container.current.focus(); return; }
      const first = items[0], last = items[items.length - 1], current = document.activeElement;
      if (event.shiftKey && (current === first || !container.current.contains(current))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (current === last || !container.current.contains(current))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => { window.clearTimeout(timer); document.removeEventListener("keydown", onKeyDown, true); if (previous?.isConnected) previous.focus(); };
  }, [active, container, initialFocus]);
}
