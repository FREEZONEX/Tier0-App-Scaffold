"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { sourceProps } from "@/lib/source-location";
import { CONTROL_HEIGHT, type ControlSize } from "@/components/kit/ui/control-styles";
import { moveChoice, useSelectionTrack } from "./selection-track";
import { useControllableState } from "@/components/kit/ui/floating";
import type { OptionItem } from "@/components/kit/ui/types";

export interface SegmentedProps<V extends string | number = string | number> {
  /** Options, or plain values used as their own labels. */
  options: (OptionItem<V> | V)[];
  value?: V;
  defaultValue?: V;
  onChange?: (value: V) => void;
  size?: ControlSize;
  /** Stretch to the container width with equal segments. */
  block?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

const ITEM_STYLE: Record<ControlSize, string> = { sm: "px-2 text-sm", md: "px-3 text-sm", lg: "px-3 text-base" };

function normalize<V extends string | number>(option: OptionItem<V> | V): OptionItem<V> {
  return typeof option === "object" ? option : { value: option, label: String(option) };
}

/** Segmented — compact single choice with a sliding thumb (e.g. 「A → Z / Z → A」). */
export function Segmented<V extends string | number = string | number>({
  options,
  value,
  defaultValue,
  onChange,
  size = "md",
  block = false,
  disabled = false,
  className,
  "aria-label": ariaLabel,
  ...rest
}: SegmentedProps<V>) {
  const items = options.map(normalize);
  const [selected, setSelected] = useControllableState<V | undefined>(value, defaultValue ?? items.find((item) => !item.disabled)?.value);
  const trackRef = useRef<HTMLDivElement>(null);
  useSelectionTrack(trackRef, '[data-segment-index][aria-checked="true"]');
  const selectedIndex = items.findIndex((item) => item.value === selected);

  const focusIndex = items.findIndex((item, index) => !item.disabled && (index === selectedIndex || selectedIndex < 0 || items[selectedIndex]?.disabled));
  const choose = (index: number) => {
    const item = items[index];
    if (!item || disabled || item.disabled || item.value === selected) return;
    setSelected(item.value);
    onChange?.(item.value);
  };

  return (
    <div
      {...sourceProps(rest)}
      ref={trackRef}
      data-track-wrap=""
      role="radiogroup"
      onKeyDown={(event) => moveChoice(event, "[data-segment-index]")}
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={cn(
        "tier0-track relative inline-flex min-w-0 max-w-full flex-wrap items-stretch gap-0.5 rounded-[4px] border border-border bg-muted/60 p-0.5",
        CONTROL_HEIGHT[size],
        block ? "flex w-full" : "w-fit",
        disabled && "pointer-events-none opacity-50",
        className,
      )}
    >
      <span className="tier0-track-fill" aria-hidden="true" />
      {items.map((item, index) => {
        const isSelected = index === selectedIndex;
        const isDisabled = disabled || item.disabled;
        return (
          <button
            type="button"
            key={String(item.value)}
            role="radio"
            aria-checked={isSelected}
            data-switch-item=""
            data-segment-index={index}
            disabled={isDisabled}
            tabIndex={!isDisabled && index === focusIndex ? 0 : -1}
            className={cn(
              "relative z-10 inline-flex min-w-0 items-center justify-center gap-1.5 max-w-full whitespace-normal [overflow-wrap:anywhere] rounded-[4px] transition-colors outline-none focus-visible:text-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11",
              ITEM_STYLE[size],
              "min-h-[calc(var(--tier0-control-height-sm)-6px)]",
              block ? "flex-1 basis-auto" : "shrink-0",
              isSelected ? "font-semibold text-foreground" : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
              isDisabled && "pointer-events-none opacity-50",
            )}
            onClick={() => choose(index)}
          >
            {item.icon ? <span className="flex shrink-0 [&>svg]:size-4">{item.icon}</span> : null}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
