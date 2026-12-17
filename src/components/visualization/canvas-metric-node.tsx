import type { LucideIcon } from "lucide-react";
import { CanvasNodeSurface, type NodeTone } from "./canvas-node-surface";
import { sourceProps } from "@/lib/source-location";

type Props = {
  width: number;
  height: number;
  label: string;
  value: string;
  unit: string;
  icon: LucideIcon;
  primary?: boolean;
  tone?: NodeTone;
  /** Percentage of the immediate parent. Omit when incomparable or the parent is zero. */
  share?: number;
};

/** Metric artwork for SvgCanvas and CanvasLayoutEditor, in node-local coordinates.
 * Use a short label and a formatted value. The 50px compact layout omits the share bar. */
export function CanvasMetricNode({
  width,
  height,
  label,
  value,
  unit,
  icon: Icon,
  primary,
  share,
  tone = "normal",
  ...rest
}: Props) {
  const percent = share != null && Number.isFinite(share) ? share : undefined;
  const x = width < 135 ? 8 : 11;
  const bar = percent != null && height >= 68;
  const head = (height - (bar ? 10 : 0)) / 2 - (height >= 60 ? 12 : 10);
  const large = height >= 68;
  const size = width < 132 ? 15 : large ? (primary ? 20 : 18) : 16;
  const color =
    tone === "warning"
      ? "var(--state-paused-fg)"
      : tone === "error"
        ? "var(--state-error-fg)"
        : "var(--muted-foreground)";
  const compact = width < 147 && percent != null;
  const iconSize = compact ? 13 : 15;
  const showIcon = !compact || width >= 134;
  const titleWidth = width - x * 2 - (showIcon ? iconSize + 5 : 0) - (percent != null ? 41 : 0);
  const labelSize = compact ? 11.5 : 13;
  const labelLength = label.length * labelSize > titleWidth ? Math.max(1, titleWidth) : undefined;
  const valueWidth = Math.max(1, width - 2 * x - unit.length * 7 - 5);
  return (
    <g
      {...sourceProps(rest)}
      className="tier0-metric-node"
      data-primary={primary || undefined}
      data-tone={tone}
    >
      <CanvasNodeSurface
        width={width}
        height={height}
        tone={tone}
        emphasis={primary ? "primary" : "standard"}
      />
      {showIcon && (
        <Icon
          aria-hidden
          x={x}
          y={head - iconSize / 2}
          size={iconSize}
          strokeWidth={1.7}
          color={primary ? "var(--state-running-fg)" : color}
        />
      )}
      <text
        x={x + (showIcon ? iconSize + 5 : 0)}
        y={head + 4}
        fontSize={labelSize}
        fontWeight="500"
        textLength={labelLength}
        lengthAdjust="spacingAndGlyphs"
      >
        {label}
      </text>
      {percent != null && (
        <text x={width - x} y={head + 4} textAnchor="end" fill={color} fontSize={compact ? 10.5 : 11.5}>
          {percent.toFixed(1)}%
        </text>
      )}
      <text x={x} y={head + (large ? 30 : 25)} fontWeight="650" fontSize={size}>
        <tspan
          textLength={value.length * size * 0.63 > valueWidth ? valueWidth : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {value}
        </tspan>
        <tspan
          dx="4"
          fontWeight="400"
          fontSize="11"
          fill={primary ? "currentColor" : "var(--muted-foreground)"}
          opacity={primary ? 0.8 : 1}
        >
          {unit}
        </tspan>
      </text>
      {bar && (
        <g aria-hidden transform={`translate(${x} ${height - 11})`}>
          <rect width={width - x * 2} height="3" rx="1.5" fill="var(--border)" />
          <rect
            width={((width - x * 2) * Math.min(100, Math.max(0, percent))) / 100}
            height="3"
            rx="1.5"
            fill={tone === "normal" ? "var(--progress-fill)" : color}
          />
        </g>
      )}
    </g>
  );
}
