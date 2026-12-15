import { useEffect, useRef, type RefObject } from "react";

export type OverlaySize = "sm" | "md" | "lg" | "xl" | "2xl" | "full";

const widthBySize: Record<OverlaySize, string> = {
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-3xl",
  xl: "max-w-5xl",
  "2xl": "max-w-7xl",
  full: "max-w-none",
};

export function overlayWidthClass(size: OverlaySize) {
  return widthBySize[size];
}

const openModal = '[role="dialog"][aria-modal="true"][data-state="open"]';
const tabStops = 'a[href],button,input,select,textarea,summary,iframe,[contenteditable="true"],[tabindex]';

// Closing a confirmation can dismiss its parent in the same render. Restore
// document scrolling only after the final layer releases the lock.
let activeLayers = 0;
let previousOverflow = "";

export function useOverlayLifecycle({
  open,
  onOpenChange,
  initialFocusRef,
  closeOnEsc = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFocusRef?: RefObject<HTMLElement | null>;
  closeOnEsc?: boolean;
}) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  // The open/close lifecycle must run exactly once per open, no matter how
  // often the parent re-renders. Controlled forms re-render on every
  // keystroke, and an inline onOpenChange gets a new identity each time — if
  // the effect depended on it, its cleanup would run mid-typing and steal
  // focus back to the trigger element (issue #22). Latest callback/config
  // values are read through refs instead.
  const latestRef = useRef({ onOpenChange, initialFocusRef, closeOnEsc });
  useEffect(() => {
    latestRef.current = { onOpenChange, initialFocusRef, closeOnEsc };
  });

  useEffect(() => {
    if (!open) return;

    const trigger = document.activeElement;

    if (activeLayers === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    activeLayers += 1;

    const focusTimeoutId = window.setTimeout(() => {
      const target =
        latestRef.current.initialFocusRef?.current ?? closeButtonRef.current;
      target?.focus();
    }, 0);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || (event.key !== "Tab" && event.key !== "Escape")) return;
      const panel = closeButtonRef.current?.closest(openModal);
      const panels = document.querySelectorAll(openModal);
      if (!panel || panel !== panels[panels.length - 1]) return;
      if (event.key === "Escape" && latestRef.current.closeOnEsc) {
        event.preventDefault();
        latestRef.current.onOpenChange(false);
      }
      // Nested portaled pickers own their Tab handling while focus is in the picker.
      if (event.key !== "Tab" || !panel.contains(document.activeElement)) return;
      const stops = Array.from(panel.querySelectorAll<HTMLElement | SVGElement>(tabStops))
        .filter(el => el.tabIndex >= 0 && !el.matches(":disabled") && !el.closest("[inert]")
          && el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible");
      const boundary = event.shiftKey ? stops[0] : stops.at(-1);
      if (document.activeElement === boundary) {
        event.preventDefault();
        (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimeoutId);
      activeLayers -= 1;
      if (activeLayers === 0) document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      if (trigger?.isConnected && (trigger instanceof HTMLElement || trigger instanceof SVGElement)) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [open]);

  return { closeButtonRef };
}
