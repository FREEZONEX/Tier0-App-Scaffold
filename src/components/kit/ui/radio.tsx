"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { sourceProps } from "@/lib/source-location";
import { CONTROL_FIXED_HEIGHT, CONTROL_TEXT, type ControlSize } from "@/components/kit/ui/control-styles";
import { useControllableState } from "@/components/kit/ui/floating";
import type { OptionItem } from "@/components/kit/ui/types";

export interface RadioGroupProps<V extends string | number = string | number> {
  options: OptionItem<V>[];
  value?: V | null;
  defaultValue?: V | null;
  onChange?: (value: V) => void;
  /** default = round radios; button = joined buttons (「低 / 中 / 高」). */
  optionType?: "default" | "button";
  /** Button style: outline or pale selected surface. */
  buttonStyle?: "outline" | "solid";
  /** Selected button tone. Use neutral for settings such as row density. */
  selectedTone?: "brand" | "neutral";
  size?: ControlSize;
  disabled?: boolean;
  direction?: "horizontal" | "vertical";
  /** Buttons stretch to fill the width. */
  block?: boolean;
  name?: string;
  className?: string;
  "aria-label"?: string;
}

export function RadioGroup<V extends string | number = string | number>({
  options,
  value,
  defaultValue = null,
  onChange,
  optionType = "default",
  buttonStyle = "outline",
  selectedTone = "brand",
  size = "md",
  disabled = false,
  direction = "horizontal",
  block = false,
  name,
  className,
  "aria-label": ariaLabel,
  ...rest
}: RadioGroupProps<V>) {
  const generatedName = useId();
  const groupName = name ?? generatedName;
  const [selected, setSelected] = useControllableState<V | null>(value, defaultValue);

  function choose(next: V) {
    setSelected(next);
    onChange?.(next);
  }

  if (optionType === "button") {
    return (
      <div
        {...sourceProps(rest)}
        role="radiogroup"
        aria-label={ariaLabel}
        className={cn("inline-flex max-w-full items-stretch", block && "flex w-full", className)}
      >
        {options.map((option, index) => {
          const isSelected = selected !== null && String(selected) === String(option.value);
          const isDisabled = disabled || option.disabled;
          return (
            <label
              key={String(option.value)}
              data-required-rendered="true"
              className={cn(
                "relative inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap border px-[15px] transition-[color,background-color,border-color] duration-150",
                CONTROL_FIXED_HEIGHT[size],
                CONTROL_TEXT[size],
                size === "sm" && "px-[7px]",
                block && "flex-1",
                index > 0 && "-ml-px",
                index === 0 && (size === "lg" ? "rounded-l-lg" : size === "sm" ? "rounded-l-sm" : "rounded-l-md"),
                index === options.length - 1 &&
                  (size === "lg" ? "rounded-r-lg" : size === "sm" ? "rounded-r-sm" : "rounded-r-md"),
                isSelected
                  ? buttonStyle === "solid"
                    ? selectedTone === "neutral"
                      ? "z-10 border-selection-line bg-selected-surface font-semibold text-foreground"
                      : "z-10 border-selection-line bg-selected-surface font-semibold text-brand"
                    : selectedTone === "neutral"
                      ? "z-10 border-selection-line bg-card font-semibold text-foreground"
                      : "z-10 border-selection-line bg-card font-semibold text-brand"
                  : "border-border-strong bg-card text-foreground hover:bg-fill-hover hover:border-hover-line",
                isDisabled && "cursor-not-allowed border-border-strong bg-input-disabled text-text-placeholder hover:bg-input-disabled hover:border-border-strong hover:text-text-placeholder",
                !isDisabled && "cursor-pointer",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/60",
              )}
            >
              <input
                data-bare-control=""
                type="radio"
                name={groupName}
                className="absolute inset-0 m-0 cursor-[inherit] opacity-0"
                checked={isSelected}
                disabled={isDisabled}
                onChange={() => choose(option.value)}
              />
              {option.icon ? <span className="flex shrink-0 [&>svg]:size-4">{option.icon}</span> : null}
              {option.label}
            </label>
          );
        })}
      </div>
    );
  }

  return (
    <div
      {...sourceProps(rest)}
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "flex min-w-0",
        direction === "vertical" ? "flex-col gap-2" : "flex-wrap items-center gap-x-6 gap-y-2",
        className,
      )}
    >
      {options.map((option) => {
        const isSelected = selected !== null && String(selected) === String(option.value);
        const isDisabled = disabled || option.disabled;
        return (
          <label
            key={String(option.value)}
            data-required-rendered="true"
            className={cn(
              "group inline-flex items-center gap-2 text-sm leading-[22px]",
              isDisabled ? "cursor-not-allowed text-text-placeholder" : "cursor-pointer text-foreground",
            )}
          >
            <span className="relative inline-flex size-4 shrink-0">
              <input
                data-bare-control=""
                type="radio"
                name={groupName}
                className="peer absolute inset-0 z-10 m-0 size-full cursor-[inherit] opacity-0"
                checked={isSelected}
                disabled={isDisabled}
                onChange={() => choose(option.value)}
              />
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-4 items-center justify-center rounded-full border transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-ring/60",
                  isSelected ? "border-selection-line bg-selected-surface" : "border-border-strong bg-card",
                  !isDisabled && !isSelected && "group-hover:border-hover-line",
                  isDisabled && "border-border-strong bg-input-disabled",
                )}
              >
                {isSelected ? (
                  <span className={cn("size-1.5 rounded-full animate-in zoom-in-0 duration-150", isDisabled ? "bg-text-placeholder" : "bg-brand")} />
                ) : null}
              </span>
            </span>
            <span className="min-w-0">{option.label}</span>
          </label>
        );
      })}
    </div>
  );
}
