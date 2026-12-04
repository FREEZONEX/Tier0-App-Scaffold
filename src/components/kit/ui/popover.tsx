"use client";

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { FLOATING_PANEL_CLASS } from "@/components/kit/ui/control-styles";
import {
  useControllableState,
  useFloatingPosition,
  useHoverIntent,
  useLayerDismiss,
  type Placement,
} from "@/components/kit/ui/floating";
import { FloatingLayer } from "@/components/kit/ui/layer";

export interface PopoverProps {
  /** Panel content; the function form receives `close()`. */
  content: ReactNode | ((api: { close: () => void }) => ReactNode);
  /** Optional bold title above the content. */
  title?: ReactNode;
  /** The trigger (wrapped in an inline-flex span). */
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** click (default) · hover · manual (only `open` controls it). */
  trigger?: "click" | "hover" | "manual";
  followPointer?: boolean;
  placement?: Placement;
  offset?: number;
  /** Panel width follows the trigger (true) or is at least as wide ("min"). */
  sameWidth?: boolean | "min";
  disabled?: boolean;
  closeOnOutsideClick?: boolean;
  closeOnEscape?: boolean;
  /** Panel class (padding defaults to p-3). */
  className?: string;
  /** Trigger wrapper class, e.g. "w-full" for block triggers. */
  anchorClassName?: string;
  /** Accessible name of the panel. */
  "aria-label"?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableIn(panel: HTMLElement | null): HTMLElement[] {
  if (!panel) return [];
  return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => !element.closest("[aria-hidden='true']") && element.getClientRects().length > 0,
  );
}

export function Popover({
  content,
  title,
  children,
  open,
  defaultOpen = false,
  onOpenChange,
  trigger = "click",
  followPointer = false,
  placement = "bottom-start",
  offset = 8,
  sameWidth = false,
  disabled = false,
  closeOnOutsideClick = true,
  closeOnEscape = true,
  className,
  anchorClassName,
  "aria-label": ariaLabel,
}: PopoverProps) {
  const layerId = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const pointer = useRef<DOMRect | null>(null);
  const floatingRef = useRef<HTMLDivElement>(null);
  const [isOpen, setOpen] = useControllableState(open, defaultOpen, onOpenChange);
  const visible = isOpen && !disabled;
  const hover = useHoverIntent(setOpen);
  const position = useFloatingPosition({
    open: visible,
    anchorRef,
    floatingRef,
    placement,
    pointerAnchor: followPointer ? pointer : undefined,
    offset,
    sameWidth,
  });

  useLayerDismiss({
    open: visible,
    layerId,
    anchorRef,
    closeOnOutside: closeOnOutsideClick && trigger !== "manual",
    closeOnEscape,
    onDismiss: (reason) => {
      hover.clearTimers();
      setOpen(false);
      if (reason === "escape" && trigger !== "hover") anchorRef.current?.querySelector<HTMLElement>("button, [tabindex], a, input")?.focus();
    },
  });

  const close = () => setOpen(false);

  const triggerElement = () =>
    anchorRef.current?.querySelector<HTMLElement>("button, [tabindex], a, input") ?? null;

  // Popup semantics on the focusable trigger (not the wrapper span). When the
  // popover is disabled (e.g. expanded sidebar group flyout off), leave the
  // child's own aria-expanded / haspopup alone — do not set or strip them.
  // Overwriting marks an open submenu as collapsed; stripping haspopup would
  // erase a child that already declares menu/tree semantics.
  useEffect(() => {
    const element = triggerElement();
    if (!element || disabled) return;
    element.setAttribute("aria-haspopup", "dialog");
    element.setAttribute("aria-expanded", String(visible));
    return () => {
      element.removeAttribute("aria-haspopup");
    };
  }, [disabled, visible]);

  // The panel is portaled to the end of <body>: move focus into it when it opens so
  // keyboard users can reach its controls (hover popovers are previews and keep focus).
  const positioned = position.style.visibility !== "hidden";
  useEffect(() => {
    if (!visible || !positioned || trigger === "hover") return;
    const panel = floatingRef.current;
    if (!panel || panel.contains(document.activeElement)) return;
    focusableIn(panel)[0]?.focus({ preventScroll: true });
  }, [visible, positioned, trigger]);

  function handlePanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab" || trigger === "hover") return;
    const items = focusableIn(floatingRef.current);
    if (items.length === 0) return;
    const leavingEnd = !event.shiftKey && document.activeElement === items[items.length - 1];
    const leavingStart = event.shiftKey && document.activeElement === items[0];
    if (leavingEnd || leavingStart) {
      // Leaving the panel closes it and returns to the trigger, never to the end of the page.
      event.preventDefault();
      setOpen(false);
      triggerElement()?.focus();
    }
  }

  return (
    <>
      <span
        ref={anchorRef}
        onPointerMoveCapture={followPointer ? event => {
          pointer.current = event.pointerType === "mouse" ? new DOMRect(event.clientX, event.clientY, 0, 0) : null;
        } : undefined}
        onPointerDownCapture={followPointer ? event => {
          pointer.current = new DOMRect(event.clientX, event.clientY, 0, 0);
        } : undefined}
        onKeyDownCapture={followPointer ? () => { pointer.current = null; } : undefined}
        onFocusCapture={followPointer ? event => {
          if (event.target.matches(":focus-visible")) pointer.current = event.target.getBoundingClientRect();
        } : undefined}
        className={cn("inline-flex max-w-full", anchorClassName)}
        onClick={trigger === "click" && !disabled ? () => setOpen(!isOpen) : undefined}
        onMouseEnter={trigger === "hover" && !disabled ? hover.onEnter : undefined}
        onMouseLeave={trigger === "hover" && !disabled ? hover.onLeave : undefined}
        onKeyDown={(event: KeyboardEvent<HTMLSpanElement>) => {
          if (trigger === "hover" && !disabled && (event.key === "Enter" || event.key === " ")) {
            setOpen(!isOpen);
          }
        }}
      >
        {children}
      </span>
      <FloatingLayer
        open={visible}
        layerId={layerId}
        floatingRef={floatingRef}
        style={position.style}
        placement={position.placement}
        role="dialog"
        aria-label={ariaLabel}
        className={cn(FLOATING_PANEL_CLASS, "max-w-[calc(100vw-16px)] p-3", className)}
        onMouseEnter={trigger === "hover" ? hover.onEnter : undefined}
        onMouseLeave={trigger === "hover" ? hover.onLeave : undefined}
        onKeyDown={handlePanelKeyDown}
      >
        {title ? (
          <div className="mb-2 text-sm font-semibold leading-[22px] text-foreground">{title}</div>
        ) : null}
        {typeof content === "function" ? content({ close }) : content}
      </FloatingLayer>
    </>
  );
}
