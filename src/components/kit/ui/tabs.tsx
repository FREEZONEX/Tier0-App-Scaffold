"use client";

import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import { sourceProps } from "@/lib/source-location";
import { moveChoice, useSelectionTrack } from "./selection-track";
import { useControllableState } from "@/components/kit/ui/floating";
import type { TabItem } from "@/components/kit/ui/types";

/* ------------------------------------------------------------------ */
/* Tabs                                                                 */
/* ------------------------------------------------------------------ */

export interface TabsProps<K extends string = string> {
  items: TabItem<K>[];
  activeKey?: K;
  defaultActiveKey?: K;
  onChange?: (key: K) => void;
  /** line = underline ink bar (default); card = boxed tabs. */
  type?: "line" | "card";
  size?: "sm" | "md" | "lg";
  centered?: boolean;
  /** Right side of the tab bar (e.g. a ＋ button or links). */
  extra?: ReactNode;
  className?: string;
  barClassName?: string;
  "aria-label"?: string;
}

const LINE_SIZE = { sm: "py-2 text-sm", md: "py-3 text-sm", lg: "py-3.5 text-base" } as const;

export function Tabs<K extends string = string>({
  items,
  activeKey,
  defaultActiveKey,
  onChange,
  type = "line",
  size = "md",
  centered = false,
  extra,
  className,
  barClassName,
  "aria-label": ariaLabel,
  ...rest
}: TabsProps<K>) {
  const [active, setActive] = useControllableState<K | undefined>(
    activeKey,
    defaultActiveKey ?? items.find((item) => !item.disabled)?.key,
    (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const listRef = useRef<HTMLDivElement>(null);
  const activeIndex = items.findIndex((item) => item.key === active);
  useSelectionTrack(listRef, '[data-tab-index][aria-selected="true"]');
  const activeItem = items[activeIndex];
  const focusIndex = activeItem && !activeItem.disabled ? activeIndex : items.findIndex((item) => !item.disabled);
  const paneId = useId();
  const hasPanes = items.some((item) => item.children !== undefined);

  function select(index: number) {
    const item = items[index];
    if (!item || item.disabled) return;
    if (item.key !== active) setActive(item.key);
    listRef.current?.querySelector<HTMLElement>(`[data-tab-index="${index}"]`)?.focus();
  }

  return (
    <div {...sourceProps(rest)} className={cn("min-w-0", className)}>
      <div
        className={cn(
          "flex min-w-0 items-center gap-3",
          "border-b border-border-secondary",
          barClassName,
        )}
      >
        <div className="scrollbar-none min-w-0 flex-1 overflow-x-auto">
          <div
            ref={listRef}
            role="tablist"
            onKeyDown={(event) => moveChoice(event, "[data-tab-index]")}
            aria-label={ariaLabel}
            className={cn(
              "relative flex w-max min-w-full items-end",
              centered && "justify-center",
              type === "line" ? "gap-8" : "gap-1",
            )}
          >
            {items.map((item, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  type="button"
                  key={item.key}
                  role="tab"
                  id={hasPanes ? paneId + "-tab-" + index : undefined}
                  aria-controls={selected && hasPanes ? paneId : undefined}
                  data-tab-index={index}
                  aria-selected={selected}
                  tabIndex={index === focusIndex ? 0 : -1}
                  disabled={item.disabled}
                  className={cn(
                    "relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[4px] outline-none transition-colors focus-visible:bg-muted focus-visible:text-foreground",
                    type === "line"
                      ? cn(LINE_SIZE[size], selected ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground")
                      : cn(
                          "-mb-px rounded-t-lg border px-4",
                          size === "sm" ? "h-8 text-sm" : size === "lg" ? "h-10 text-sm" : "h-9 text-sm",
                          selected
                            ? "border-border border-b-popover bg-popover font-semibold text-foreground"
                            : "border-transparent bg-muted/50 text-muted-foreground hover:text-foreground",
                        ),
                    item.disabled && "pointer-events-none opacity-50",
                  )}
                  onClick={() => select(index)}
                >
                  {item.icon ? <span className="flex shrink-0 [&>svg]:size-4">{item.icon}</span> : null}
                  {item.label}
                  {item.count !== undefined ? (
                    <span className="rounded-[4px] bg-muted px-1.5 text-xs font-medium tabular-nums text-muted-foreground">{item.count}</span>
                  ) : null}
                </button>
              );
            })}
            {type === "line" && <span aria-hidden="true" className="tier0-track-line" />}
          </div>
        </div>
        {extra ? <div className="flex shrink-0 items-center gap-2">{extra}</div> : null}
      </div>
      {hasPanes && activeItem ? (
        <div role="tabpanel" id={paneId} aria-labelledby={paneId + "-tab-" + activeIndex} className="min-w-0 pt-4">
          {activeItem.children}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* CapsuleGroup                                                         */
/* ------------------------------------------------------------------ */

export interface CapsuleGroupProps<K extends string | number = string> {
  items: TabItem<K>[];
  value?: K;
  defaultValue?: K;
  onChange?: (key: K) => void;
  size?: "sm" | "md";
  className?: string;
  "aria-label"?: string;
}

/**
 * CapsuleGroup — single-choice scope / status switch with counts
 * (「全部 45」「进行中 22」), drawn as a segmented control: a soft tray the
 * height of the neighbouring buttons, with no outer or selected-item outline.
 * The selected item is raised by its card fill and subtle shadow. It never uses the filled primary-button look, so a selected scope
 * cannot be mistaken for an action such as 「创建」. Long labels wrap inside
 * their item and the tray wraps onto more rows instead of overlapping.
 */
export function CapsuleGroup<K extends string | number = string>({
  items,
  value,
  defaultValue,
  onChange,
  size = "md",
  className,
  "aria-label": ariaLabel,
}: CapsuleGroupProps<K>) {
  const [selected, setSelected] = useControllableState<K | undefined>(value, defaultValue ?? items.find((item) => !item.disabled)?.key);
  const trackRef = useRef<HTMLDivElement>(null);
  useSelectionTrack(trackRef, '[data-switch-item][aria-pressed="true"]');
  return (
    <div
      ref={trackRef}
      data-track-wrap=""
      role="group"
      onKeyDown={(event) => moveChoice(event, "[data-switch-item]")}
      aria-label={ariaLabel}
      className={cn(
        "tier0-track relative inline-flex w-fit min-w-0 max-w-full flex-wrap items-stretch gap-0.5 rounded-[4px] bg-muted/60 p-0.5",
        size === "sm" ? "min-h-[var(--tier0-control-height-sm)]" : "min-h-[var(--tier0-control-height-md)]",
        className,
      )}
    >
      <span className="tier0-track-fill" aria-hidden="true" />
      {items.map((item) => {
        const active = item.key === selected;
        return (
          <button
            type="button"
            key={String(item.key)}
            data-switch-item=""
            aria-pressed={active}
            disabled={item.disabled}
            className={cn(
              "relative z-10 inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-[3px] outline-none",
              "transition-[color,background-color,box-shadow] duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
              "focus-visible:bg-fill-hover focus-visible:text-foreground motion-reduce:transition-none",
              size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
              "pointer-coarse:min-h-10",
              active
                ? "font-semibold text-foreground"
                : "bg-transparent text-muted-foreground hover:bg-card/60 hover:text-foreground",
              item.disabled && "pointer-events-none opacity-50",
            )}
            onClick={() => {
              if (active) return;
              setSelected(item.key);
              onChange?.(item.key);
            }}
          >
            {item.icon ? <span className="flex shrink-0 [&>svg]:size-3.5">{item.icon}</span> : null}
            <span className="min-w-0 break-words text-left">{item.label}</span>
            {item.count !== undefined ? (
              <span className={cn("shrink-0 text-xs font-normal tabular-nums", active ? "text-text-secondary" : "text-text-tertiary")}>
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* AnchorTabs                                                           */
/* ------------------------------------------------------------------ */

export interface AnchorTabsProps {
  items: { key: string; label: ReactNode }[];
  /** Scroll container whose sections carry data-anchor-key="<key>". Keep the navigation outside this container (or sticky with a matching offset). Sections must size to their content. */
  containerRef: RefObject<HTMLElement | null>;
  activeKey?: string;
  onChange?: (key: string) => void;
  /** Pixels kept above a section after jumping to it. */
  offset?: number;
  size?: "sm" | "md";
  centered?: boolean;
  className?: string;
}

function findSection(container: HTMLElement, key: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[data-anchor-key="${CSS.escape(key)}"]`);
}

/** AnchorTabs — section jump tabs with scroll-spy highlight (表单分区锚点). */
export function AnchorTabs({
  items,
  containerRef,
  activeKey,
  onChange,
  offset = 0,
  size = "md",
  centered = true,
  className,
}: AnchorTabsProps) {
  const [active, setActive] = useControllableState(activeKey, items[0]?.key ?? "", onChange);
  const lockRef = useRef<number | null>(null);
  const activeRef = useRef(active);
  const listRef = useRef<HTMLDivElement>(null);
  useSelectionTrack(listRef, '[data-tab-index][aria-selected="true"]');
  const itemsKey = items.map((item) => item.key).join("|");

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const keys = itemsKey.split("|").filter(Boolean);

    function handleScroll() {
      if (!container || lockRef.current !== null) return;
      const top = container.getBoundingClientRect().top + container.clientTop + offset + 12;
      let current = keys[0];
      for (const key of keys) {
        const section = findSection(container, key);
        if (section && section.getBoundingClientRect().top <= top) current = key;
      }
      if (container.scrollHeight > container.clientHeight + 2 && container.scrollTop + container.clientHeight >= container.scrollHeight - 2) {
        current = keys[keys.length - 1];
      }
      if (current && current !== activeRef.current) {
        activeRef.current = current;
        setActive(current);
      }
    }

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", handleScroll);
      if (lockRef.current !== null) {
        window.clearTimeout(lockRef.current);
        lockRef.current = null;
      }
    };
  }, [containerRef, itemsKey, offset, setActive]);

  function jump(key: string) {
    const container = containerRef.current;
    activeRef.current = key;
    setActive(key);
    if (!container) return;
    const section = findSection(container, key);
    if (!section) return;
    const delta = section.getBoundingClientRect().top - container.getBoundingClientRect().top - container.clientTop - offset;
    if (lockRef.current !== null) window.clearTimeout(lockRef.current);
    lockRef.current = window.setTimeout(() => {
      lockRef.current = null;
    }, 700);
    container.scrollTo({ top: container.scrollTop + delta, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  return (
    <div className={cn("scrollbar-none min-w-0 overflow-x-auto", className)}>
      <div
        ref={listRef}
        role="tablist"
        onKeyDown={(event) => moveChoice(event, "[data-tab-index]")}
        className={cn("relative flex w-max min-w-full items-stretch gap-8", centered && "justify-center")}
      >
        {items.map((item, index) => {
          const selected = item.key === active;
          return (
            <button
              type="button"
              key={item.key}
              role="tab"
              data-tab-index={index}
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              className={cn(
                "relative inline-flex shrink-0 items-center whitespace-nowrap rounded-[4px] outline-none transition-colors duration-150 focus-visible:bg-muted focus-visible:text-foreground",
                size === "sm" ? "py-2 text-sm" : "py-3 text-sm",
                selected
                  ? "font-semibold text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
              onClick={() => jump(item.key)}
            >
              {item.label}
            </button>
          );
        })}
        <span aria-hidden="true" className="tier0-track-line" />
      </div>
    </div>
  );
}
