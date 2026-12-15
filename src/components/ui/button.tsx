import { forwardRef, type ReactNode, type ButtonHTMLAttributes } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { FOCUS_FILL } from "@/lib/interaction";

/**
 * Button — ReUI (@base-ui/react + CVA) recipe.
 * Keeps the Tier0 control geometry, colors and business variants.
 *
 * Secondary chrome (card headers, row "处理", banner jumps) uses `outline`.
 * `link` is for in-copy links only — not a stand-in for outline.
 */
export type ButtonVariant =
  | "highlight"
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "link";

/** icon-* sizes keep shadcn/ReUI registry components compatible with this Button. */
export type ButtonSize = "sm" | "md" | "lg" | "icon-xs" | "icon-sm" | "icon" | "icon-lg";

const buttonVariants = cva(
  [
    "group/button inline-flex shrink-0 items-center justify-center rounded-[4px] border border-transparent",
    "bg-clip-padding text-sm font-medium whitespace-nowrap outline-none select-none",
    "transition-[color,background-color,border-color,box-shadow,translate,scale,filter] duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
    FOCUS_FILL,
    "motion-safe:enabled:active:not-aria-[haspopup]:scale-[0.985]",
    "disabled:pointer-events-none disabled:opacity-50",
    "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ].join(" "),
  {
    variants: {
      variant: {
        highlight:
          "bg-[color:var(--tier0-cta)] text-[color:var(--tier0-cta-foreground)] hover:bg-[color:var(--tier0-cta-hover)] focus-visible:bg-[color:var(--tier0-cta-hover)] focus-visible:text-[color:var(--tier0-cta-foreground)] active:bg-[color:var(--tier0-cta-active)]",
        primary:
          "bg-[color:var(--tier0-cta)] text-[color:var(--tier0-cta-foreground)] hover:bg-[color:var(--tier0-cta-hover)] focus-visible:bg-[color:var(--tier0-cta-hover)] focus-visible:text-[color:var(--tier0-cta-foreground)] active:bg-[color:var(--tier0-cta-active)]",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_srgb,var(--secondary),var(--foreground)_5%)] focus-visible:bg-[color-mix(in_srgb,var(--secondary),var(--foreground)_5%)] focus-visible:text-secondary-foreground",
        outline:
          "border-border bg-card text-foreground hover:border-hover-line hover:bg-fill-hover focus-visible:border-selection-line aria-pressed:border-selection-line aria-pressed:bg-selected-surface aria-pressed:text-foreground aria-pressed:hover:bg-selected-surface aria-pressed:hover:border-selection-line",
        ghost: "hover:bg-fill-hover hover:text-foreground aria-pressed:bg-selected-surface aria-pressed:hover:bg-selected-surface",
        danger:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:bg-destructive/20 focus-visible:text-destructive",
        link: "text-primary underline-offset-4 hover:underline focus-visible:bg-muted focus-visible:text-primary",
      },
      size: {
        sm: "h-[var(--tier0-control-height-sm)] gap-1 px-2.5 text-[length:var(--tier0-action-text-sm)] leading-5 [&_svg:not([class*='size-'])]:size-3.5",
        md: "h-[var(--tier0-control-height-md)] gap-1.5 px-2.5",
        lg: "h-[var(--tier0-control-height-lg)] gap-1.5 px-3",
        "icon-xs": "size-6 pointer-coarse:min-h-11 pointer-coarse:min-w-11 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 [&_svg:not([class*='size-'])]:size-3.5",
        icon: "size-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        "icon-lg": "size-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  loading?: boolean;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      type = "button",
      className,
      icon,
      loading = false,
      block = false,
      disabled,
      children,
      ...props
    },
    ref,
  ) {
    return (
      <ButtonPrimitive
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={cn(
          buttonVariants({ variant, size }),
          block && "w-full",
          loading && "relative",
          className,
        )}
        {...props}
      >
        {loading && (
          <span aria-hidden className="absolute inset-0 grid place-items-center">
            <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
          </span>
        )}
        {loading ? <span className="inline-flex items-center gap-[inherit] opacity-0">{icon}{children}</span> : <>{icon}{children}</>}
      </ButtonPrimitive>
    );
  },
);

export { buttonVariants };
