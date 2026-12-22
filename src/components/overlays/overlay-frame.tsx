"use client";

import { type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { defineCopy } from "@/lib/app-chrome";
import { useCopy } from "@/lib/locale";

const overlayCopy = defineCopy({ "en-US": { close: "Close" }, "zh-CN": { close: "关闭" } });

export type { OverlaySize } from "./overlay-lifecycle";

export interface OverlayAction {
  label: string;
  onClick?: () => void;
  type?: "button" | "submit";
  form?: string;
  variant?:
    | "primary"
    | "highlight"
    | "secondary"
    | "outline"
    | "ghost"
    | "destructive";
  disabled?: boolean;
  loading?: boolean;
}

export interface OverlayFrameProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** Optional record navigation, layout switch, or other local tools. */
  headerActions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  initialFocusRef?: RefObject<HTMLElement | null>;
  closeOnOverlayClick?: boolean;
  closeOnEsc?: boolean;
  className?: string;
  contentClassName?: string;
  overlayClassName?: string;
  labelledById?: string;
  describedById?: string;
}

export function OverlayPortal({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  if (!open || typeof document === "undefined") return null;
  return createPortal(children, document.body);
}

export function OverlayHeader({
  actions,
  navigation,
  title,
  description,
  titleId,
  descriptionId,
  onClose,
  closeButtonRef,
}: {
  actions?: ReactNode;
  navigation?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  titleId: string;
  descriptionId: string;
  onClose: () => void;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
}) {
  const t = useCopy(overlayCopy);
  return (
    <div data-slot="overlay-header" className="min-w-0 shrink-0 border-b border-border bg-popover">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={titleId} className="min-w-0 flex-1 basis-24 text-base font-semibold leading-6 tracking-tight text-foreground [overflow-wrap:anywhere]">
          {title}
        </h2>
        {actions && <div data-slot="overlay-actions" className="ml-auto flex min-w-0 max-w-full flex-wrap items-center gap-1">{actions}</div>}
        <Button
          ref={closeButtonRef}
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("close")}
          title={t("close")}
          data-overlay-close=""
          className="shrink-0 text-muted-foreground hover:text-foreground"
          onClick={onClose}
          icon={<X className="size-4" />}
        />
      </div>
      {description && (
        <div id={descriptionId} className="mt-1 text-sm leading-5 text-muted-foreground [overflow-wrap:anywhere]">
          {description}
        </div>
      )}
      {navigation && <div data-slot="overlay-navigation" className="min-w-0">{navigation}</div>}
    </div>
  );
}

export function OverlayFooter({ children }: { children: ReactNode }) {
  return (
    <div data-slot="overlay-footer" className="flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-popover">
      {children}
    </div>
  );
}

export function OverlayActionButton({
  action,
  onDefaultClick,
}: {
  action: OverlayAction;
  onDefaultClick?: () => void;
}) {
  const variant =
    action.variant === "destructive"
      ? "danger"
      : action.variant === "primary"
        ? "primary"
        : action.variant === "highlight"
          ? "highlight"
          : action.variant === "secondary"
            ? "secondary"
            : action.variant === "ghost"
              ? "ghost"
              : "outline";

  return (
    <Button
      type={action.type ?? "button"}
      form={action.form}
      variant={variant}
      size="md"
      className="h-auto min-h-[var(--tier0-control-height-md)] min-w-20 max-w-full whitespace-normal py-1.5 [overflow-wrap:anywhere]"
      disabled={action.disabled}
      loading={action.loading}
      onClick={action.onClick ?? onDefaultClick}
    >
      {action.label}
    </Button>
  );
}
