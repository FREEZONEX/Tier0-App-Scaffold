import type { KeyboardEvent, RefObject } from "react";
import { useIsoLayoutEffect } from "./floating";

/**
 * Keep one marker mounted through selection, translated labels and late fonts.
 * Use layout pixels, since the gallery can scale the entire preview.
 */
export function useSelectionTrack(root: RefObject<HTMLElement | null>, selector: string) {
  useIsoLayoutEffect(() => {
    const container = root.current;
    if (!container) return;
    const measure = () => {
      const target = container.querySelector<HTMLElement>(selector);
      if (!target || !target.offsetWidth) {
        container.removeAttribute("data-track-ready");
        return;
      }
      let left = target.offsetLeft;
      let top = target.offsetTop;
      // A positioned tooltip or a menu trigger can own the selected button.
      for (let parent = target.offsetParent; parent instanceof HTMLElement && parent !== container; parent = parent.offsetParent) {
        left += parent.offsetLeft + parent.clientLeft;
        top += parent.offsetTop + parent.clientTop;
      }
      container.style.setProperty("--track-x", left + "px");
      container.style.setProperty("--track-width", target.offsetWidth + "px");
      if (container.hasAttribute("data-track-wrap")) {
        container.style.setProperty("--track-y", top + "px");
        container.style.setProperty("--track-height", target.offsetHeight + "px");
      }
      container.setAttribute("data-track-ready", "");
    };
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    const observeItems = () => {
      sizes?.disconnect();
      sizes?.observe(container);
      for (const item of container.children) {
        if (!item.hasAttribute("aria-hidden")) sizes?.observe(item);
      }
      measure();
    };
    observeItems();
    const changes = new MutationObserver((records) => {
      if (records.some((r) => r.type === "childList")) observeItems();
      else measure();
    });
    changes.observe(container, {
      subtree: true, childList: true,
      attributeFilter: ["aria-pressed", "aria-checked", "aria-selected"],
    });
    return () => {
      sizes?.disconnect();
      changes.disconnect();
    };
  }, [root, selector]);
}

/** Segmented radio groups also use Up/Down. Horizontal tabs leave those keys to page scrolling. */
export function moveChoice(event: KeyboardEvent<HTMLElement>, selector: string) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return;
  const group = event.currentTarget;
  const verticalKey = group.getAttribute("role") === "radiogroup" && (event.key === "ArrowUp" || event.key === "ArrowDown");
  if (!verticalKey && !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>(selector)).filter(
    (button) => !button.disabled && button.getAttribute("aria-disabled") !== "true",
  );
  const current = buttons.findIndex((item) => item === event.target);
  if (current < 0) return;
  event.preventDefault();
  const backwards = event.key === "ArrowUp" || event.key === (getComputedStyle(group).direction === "rtl" ? "ArrowRight" : "ArrowLeft");
  const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
    : (current + (backwards ? -1 : 1) + buttons.length) % buttons.length;
  const button = buttons[next];
  if (next === current || !button) return;
  button.focus({ preventScroll: true });
  button.click();
  const viewport = group.parentElement;
  const strip = group.scrollWidth > group.clientWidth ? group : viewport;
  if (!strip || strip.scrollWidth <= strip.clientWidth) return;
  const bounds = strip.getBoundingClientRect();
  const rect = button.getBoundingClientRect();
  strip.scrollLeft += Math.min(0, rect.left - bounds.left) + Math.max(0, rect.right - bounds.right);
}
