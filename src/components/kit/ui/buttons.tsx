"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { FOCUS_FILL } from "@/lib/interaction";
import { Button, type ButtonSize } from "@/components/ui/button";
import { DropdownMenu } from "@/components/kit/ui/dropdown-menu";
import { Tooltip } from "@/components/kit/ui/tooltip";
import type { MenuItem } from "@/components/kit/ui/types";

// On touch screens every icon button reaches the 44px target; the glyph keeps its size.
const ICON_BUTTON_SIZE = {
  sm: "size-6 rounded-sm [&_svg]:size-3 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
  md: "size-8 rounded-[4px] [&_svg]:size-4 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
  lg: "size-9 rounded-[4px] [&_svg]:size-[18px] pointer-coarse:min-h-11 pointer-coarse:min-w-11",
} as const;

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: ReactNode;
  label: string;
  size?: "sm" | "md" | "lg";
  variant?: "ghost" | "outline";
  active?: boolean;
  danger?: boolean;
  tooltip?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    {
      icon,
      label,
      size = "md",
      variant = "ghost",
      active = false,
      danger = false,
      tooltip = true,
      className,
      disabled,
      ...rest
    },
    ref,
  ) {
    const button = (
      <button
        type="button"
        ref={ref}
        data-slot="icon-button"
        aria-label={label}
        aria-pressed={active || undefined}
        disabled={disabled}
        className={cn(
          "inline-flex shrink-0 items-center justify-center border select-none outline-none",
          "transition-[color,background-color,border-color,box-shadow,scale] duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
          FOCUS_FILL,
          "motion-safe:enabled:active:scale-95 disabled:pointer-events-none disabled:opacity-50",
          ICON_BUTTON_SIZE[size],
          variant === "outline"
            ? "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:border-border-strong"
            : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
          active && "border-selection-line bg-selected-surface text-foreground hover:bg-selected-surface",
          danger && "text-destructive hover:bg-destructive/10 hover:text-destructive",
          className,
        )}
        {...rest}
      >
        {icon}
      </button>
    );
    if (!tooltip || disabled) return button;
    // self-center: Tooltip's default self-start would misalign icon rows when
    // some buttons are disabled (no wrapper) and others are wrapped.
    return (
      <Tooltip title={label} anchorClassName="inline-flex shrink-0 self-center">
        {button}
      </Tooltip>
    );
  },
);

const TEXT_TONE = {
  /* Hover keeps the same color; TextButton underline is the only hover cue. */
  primary: "text-brand",
  success: "text-success-deep",
  warning: "text-warning-deep",
  danger: "text-destructive",
  default: "text-muted-foreground",
} as const;

/**
 * TextButton — sparse text action (toolbar table settings, an in-form
 * "delete field"). Brand-green, underline on hover, no box.
 *
 * Do not use it as the default secondary control. Card headers, repeating
 * row actions ("处理"), banners, and "view ledger" jumps use
 * `Button variant="outline" size="sm"` instead. Opening a record from a
 * list primary field uses `tone="default"` plus `text-foreground`, never
 * brand green.
 */
export interface TextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: keyof typeof TEXT_TONE;
  icon?: ReactNode;
  size?: "sm" | "md";
}

export const TextButton = forwardRef<HTMLButtonElement, TextButtonProps>(
  function TextButton(
    { tone = "primary", icon, size = "md", className, children, disabled, ...rest },
    ref,
  ) {
    return (
      <button
        type="button"
        ref={ref}
        data-slot="text-button"
        data-tone={tone}
        disabled={disabled}
        className={cn(
          "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[4px] select-none outline-none pointer-coarse:min-h-11",
          "transition-[color,background-color,text-decoration-color,opacity] duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
          "underline decoration-transparent underline-offset-4 hover:decoration-current focus-visible:decoration-current",
          FOCUS_FILL,
          "active:opacity-70",
          size === "sm" ? "text-xs leading-5" : "text-sm leading-5",
          TEXT_TONE[tone],
          "disabled:pointer-events-none disabled:opacity-50 disabled:no-underline",
          className,
        )}
        {...rest}
      >
        {icon ? (
          <span className="flex shrink-0 items-center [&>svg]:size-3.5">{icon}</span>
        ) : null}
        {children}
      </button>
    );
  },
);

export interface SplitButtonProps {
  children: ReactNode;
  icon?: ReactNode;
  onClick?: () => void;
  menuItems: MenuItem[];
  variant?: "outline" | "primary";
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  /** Optional accessible name. By default the visible button label is used. */
  menuLabel?: string;
  className?: string;
}

export function SplitButton({
  children,
  icon,
  onClick,
  menuItems,
  variant = "outline",
  size = "md",
  disabled = false,
  loading = false,
  menuLabel,
  className,
}: SplitButtonProps) {
  const items: MenuItem[] = onClick
    ? [
        { key: "__primary_action__", label: children, icon, onClick },
        ...(menuItems.length ? [{ key: "__primary_divider__", type: "divider" as const }, ...menuItems] : []),
      ]
    : menuItems;

  return (
    <DropdownMenu
      items={items}
      placement="bottom-end"
      disabled={disabled || loading}
      aria-label={menuLabel}
      anchorClassName={className}
    >
      <Button
        variant={variant}
        size={size}
        icon={icon}
        disabled={disabled}
        loading={loading}
      >
        {children}
        <ChevronDown className="size-3.5 shrink-0 text-current opacity-70" aria-hidden="true" />
      </Button>
    </DropdownMenu>
  );
}
