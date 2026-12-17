import type { ReactNode } from "react";
import { Minus, Plus, Scan, RotateCcw } from "lucide-react";
import { defineCopy } from "@/lib/app-chrome";
import { useCopy } from "@/lib/locale";
import { sourceProps } from "@/lib/source-location";
import { cn } from "@/lib/utils";
import { Button } from "./button";

const copy = defineCopy({
  "en-US": {
    group: "Map zoom",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fit: "Reset map",
  },
  "zh-CN": {
    group: "布局图缩放",
    zoomIn: "放大布局图",
    zoomOut: "缩小布局图",
    fit: "还原布局图",
  },
});

/** Equal control sizes even when a companion action changes its label. */
export function CanvasControls({ children, ...rest }: { children: ReactNode }) {
  return (
    <div {...sourceProps(rest)} className="tier0-canvas-controls">
      {children}
    </div>
  );
}

/** Shared by scrollable plans and diagrams. Scale is relative to the fitted view. */
export function ZoomControls({
  value,
  onChange,
  controls,
  inlineReset,
  className,
  ...rest
}: {
  value: number;
  onChange: (scale: number) => void;
  controls: string;
  /** The percentage itself resets the fitted view in a paired toolbar. */
  inlineReset?: boolean;
  className?: string;
}) {
  const t = useCopy(copy);
  function zoomButton(action: "zoomIn" | "zoomOut" | "fit", Icon: typeof Plus) {
    const increment = action === "zoomIn" ? 0.25 : -0.25;
    const next = action === "fit" ? 1 : Math.min(2, Math.max(1, value + increment));
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        data-bare-control=""
        aria-controls={controls}
        aria-label={t(action)}
        title={t(action)}
        disabled={action !== "fit" && next === value}
        onClick={() => onChange(next)}
      >
        {inlineReset && action === "fit" ? (
          <>
            <RotateCcw aria-hidden />
            <span aria-live="polite" className="text-xs tabular-nums">
              {Math.round(value * 100)}%
            </span>
          </>
        ) : (
          <Icon aria-hidden="true" />
        )}
      </Button>
    );
  }
  return (
    <div
      {...sourceProps(rest)}
      role="group"
      aria-label={t("group")}
      className={cn(
        "tier0-zoom inline-flex shrink-0 items-center rounded border bg-card text-foreground shadow-sm",
        className,
      )}
    >
      {zoomButton("zoomOut", Minus)}
      {inlineReset ? (
        zoomButton("fit", Scan)
      ) : (
        <span
          className="w-11 text-center text-xs font-medium tabular-nums"
          aria-live="polite"
          aria-atomic="true"
        >
          {Math.round(value * 100)}%
        </span>
      )}
      {zoomButton("zoomIn", Plus)}
      {!inlineReset && (
        <>
          <span className="h-4 w-px bg-border" aria-hidden="true" />
          {zoomButton("fit", Scan)}
        </>
      )}
    </div>
  );
}
