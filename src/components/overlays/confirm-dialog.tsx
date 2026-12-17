"use client";

import { useId } from "react";
import { useUiText } from "@/lib/locale";
import { Dialog } from "@/components/overlays/dialog";
import { OverlayActionButton } from "@/components/overlays/overlay-frame";
import { TriangleAlert } from "lucide-react";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /**
   * Disables footer actions only. Esc, backdrop and header-close dismissal
   * remain controlled by onOpenChange. Guard closing there while pending when
   * the workflow requires it; otherwise retain operation state after dismissal.
   * Closing does not cancel a submitted request. The caller handles async errors.
   */
  pending?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  pending = false,
  onConfirm,
}: ConfirmDialogProps) {
  const descriptionId = useId();
  const uiText = useUiText();

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={destructive ? (
        <span className="flex items-center gap-2">
          <TriangleAlert aria-hidden="true" className="size-[18px] shrink-0 text-state-error-fg" />
          {title}
        </span>
      ) : title}
      size="sm"
      describedById={descriptionId}
      footer={
        <>
          <OverlayActionButton
            action={{ label: cancelLabel ?? uiText("cancel"), variant: "outline", disabled: pending }}
            onDefaultClick={() => onOpenChange(false)}
          />
          <OverlayActionButton
            action={{
              label: confirmLabel ?? uiText("confirm"),
              variant: destructive ? "destructive" : "primary",
              loading: pending,
            }}
            onDefaultClick={() => void onConfirm()}
          />
        </>
      }
    >
      <p id={descriptionId} className="text-sm leading-6 text-foreground [overflow-wrap:anywhere]">
        {description}
      </p>
    </Dialog>
  );
}
