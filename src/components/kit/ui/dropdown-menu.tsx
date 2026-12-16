"use client";

import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { FLOATING_PANEL_CLASS, optionRowClass } from "@/components/kit/ui/control-styles";
import {
  useControllableState,
  useFloatingPosition,
  useHoverIntent,
  useLayerDismiss,
  type Placement,
} from "@/components/kit/ui/floating";
import { FloatingLayer } from "@/components/kit/ui/layer";
import type { MenuItem } from "@/components/kit/ui/types";

export interface DropdownMenuProps {
  items: MenuItem[];
  /** The trigger (wrapped in an inline-flex span). */
  children: ReactNode;
  /** hover  or click (default). */
  trigger?: "hover" | "click";
  placement?: Placement;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Called with the item key after the item's own onClick. */
  onSelect?: (key: string) => void;
  disabled?: boolean;
  /** Minimum panel width in px (default 120). */
  minWidth?: number;
  /** Content above / below the items (e.g. user info). */
  header?: ReactNode;
  footer?: ReactNode;
  className?: string;
  anchorClassName?: string;
  "aria-label"?: string;
  /**
   * Where focus returns when the menu closes (default: the trigger). Use it
   * when the visible trigger is pointer-only and keyboard users opened the
   * menu from another element (e.g. a tab's Shift+F10).
   */
  returnFocus?: () => void;
  /** Move focus to the first item whenever the menu opens (keyboard-opened controlled menus). */
  focusFirstOnOpen?: boolean;
}

function enabledItems(panel: HTMLElement | null): HTMLElement[] {
  if (!panel) return [];
  return Array.from(
    panel.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])'),
  );
}

/** DropdownMenu — vertical action menu; items may be danger / disabled / dividers. */
export function DropdownMenu({
  items,
  children,
  trigger = "click",
  placement = "bottom-end",
  open,
  defaultOpen = false,
  onOpenChange,
  onSelect,
  disabled = false,
  minWidth = 120,
  header,
  footer,
  className,
  anchorClassName,
  "aria-label": ariaLabel,
  returnFocus,
  focusFirstOnOpen = false,
}: DropdownMenuProps) {
  const layerId = useId();
  const menuId = `${layerId}-menu`;
  const anchorRef = useRef<HTMLSpanElement>(null);
  const floatingRef = useRef<HTMLDivElement>(null);
  const focusFirstRef = useRef(false);
  const focusLastRef = useRef(false);
  const search = useRef({ prefix: "", time: 0 });
  const [isOpen, setOpen] = useControllableState(open, defaultOpen, onOpenChange);
  const visible = isOpen && !disabled;
  const hover = useHoverIntent(setOpen, { openDelay: 60, closeDelay: 150 });
  const position = useFloatingPosition({ open: visible, anchorRef, floatingRef, placement, offset: 4 });

  useLayerDismiss({
    open: visible,
    layerId,
    anchorRef,
    onDismiss: (reason) => {
      setOpen(false);
      if (reason === "escape") focusTrigger();
    },
  });

  useEffect(() => {
    if (!visible || position.style.visibility === "hidden") return;
    if (!focusFirstRef.current && !focusLastRef.current && !focusFirstOnOpen) return;
    const list = enabledItems(floatingRef.current);
    list[focusLastRef.current ? list.length - 1 : 0]?.focus();
    focusFirstRef.current = focusLastRef.current = false;
  }, [visible, position.style.visibility, focusFirstOnOpen]);

  function triggerElement(): HTMLElement | null {
    return anchorRef.current?.querySelector<HTMLElement>("button, a, [tabindex]") ?? null;
  }

  // Menu-button semantics belong on the focusable trigger, not on the wrapper span,
  // so screen readers announce 「has popup, expanded/collapsed」.
  useEffect(() => {
    const element = triggerElement();
    if (!element) return;
    element.setAttribute("aria-haspopup", "menu");
    element.setAttribute("aria-expanded", String(visible));
    if (visible) element.setAttribute("aria-controls", menuId);
    else element.removeAttribute("aria-controls");
  });

  function focusTrigger() {
    if (returnFocus) {
      returnFocus();
      return;
    }
    anchorRef.current
      ?.querySelector<HTMLElement>("button, a, [tabindex]:not([tabindex='-1'])")
      ?.focus();
  }

  function activate(item: MenuItem) {
    if (item.disabled || item.type === "divider" || item.type === "group") return;
    setOpen(false);
    focusTrigger();
    item.onClick?.();
    onSelect?.(item.key);
  }

  function handlePanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable]"))) return;
    const list = enabledItems(floatingRef.current);
    const index = list.findIndex((element) => element === document.activeElement);
    if (!list.length && event.key !== "Tab") return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      list[(index + 1) % list.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      list[index <= 0 ? list.length - 1 : index - 1]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      list[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      list[list.length - 1]?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
      focusTrigger();
    } else if (event.key.length === 1 && event.key !== " " && !event.metaKey && !event.altKey && !event.ctrlKey) {
      const letter = event.key.toLocaleLowerCase();
      const previous = event.timeStamp - search.current.time < 650 ? search.current.prefix : "";
      const prefix = previous === letter ? letter : previous + letter;
      search.current = { prefix, time: event.timeStamp };
      const candidates = [...list.slice(index + 1), ...list.slice(0, index + 1)];
      const match = candidates.find((item) => item.textContent?.trim().toLocaleLowerCase().startsWith(prefix));
      if (match) {
        event.preventDefault();
        match.focus();
      }
    }
  }

  return (
    <>
      <span
        ref={anchorRef}
        className={cn("inline-flex w-fit max-w-full items-center self-center", anchorClassName)}
        onClick={
          disabled
            ? undefined
            : trigger === "click"
              ? () => setOpen(!isOpen)
              : () => setOpen(true)
        }
        onMouseEnter={trigger === "hover" && !disabled ? hover.onEnter : undefined}
        onMouseLeave={trigger === "hover" && !disabled ? hover.onLeave : undefined}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const last = event.key === "ArrowUp";
            if (visible) {
              const list = enabledItems(floatingRef.current);
              list[last ? list.length - 1 : 0]?.focus();
            } else {
              focusFirstRef.current = !last;
              focusLastRef.current = last;
              setOpen(true);
            }
          } else if ((event.key === "Enter" || event.key === " ") && trigger === "click" && !visible) {
            // The following click opens the menu; keyboard users land on its first item.
            focusFirstRef.current = true;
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
        className={cn(FLOATING_PANEL_CLASS, "p-1", className)}
        onMouseEnter={trigger === "hover" ? hover.onEnter : undefined}
        onMouseLeave={trigger === "hover" ? hover.onLeave : undefined}
        onKeyDown={handlePanelKeyDown}
      >
        {header}
        <div
          id={menuId}
          role="menu"
          data-bare-control=""
          aria-label={ariaLabel}
          className="flex flex-col gap-0.5"
          style={{ minWidth }}
        >
          {items.map((item) => {
            if (item.type === "divider") {
              return <div key={item.key} role="separator" className="my-1 h-px bg-border-secondary" />;
            }
            if (item.type === "group") {
              return (
                <div key={item.key} className="px-3 pb-1 pt-2 text-xs leading-5 text-text-tertiary">
                  {item.label}
                </div>
              );
            }
            return (
              <button
                type="button"
                key={item.key}
                role="menuitem"
                title={item.title}
                aria-disabled={item.disabled || undefined}
                tabIndex={-1}
                className={cn(
                  optionRowClass({ danger: item.danger, disabled: item.disabled }),
                  "gap-2.5",
                )}
                onClick={() => activate(item)}
              >
                {item.icon ? (
                  <span className="flex shrink-0 items-center [&>svg]:size-4">{item.icon}</span>
                ) : null}
                <span className="min-w-0 flex-1 whitespace-normal [overflow-wrap:anywhere]">{item.label}</span>
                {item.extra ? <span className="ml-auto max-w-[40%] shrink-0 truncate text-xs text-muted-foreground">{item.extra}</span> : null}
              </button>
            );
          })}
        </div>
        {footer}
      </FloatingLayer>
    </>
  );
}
