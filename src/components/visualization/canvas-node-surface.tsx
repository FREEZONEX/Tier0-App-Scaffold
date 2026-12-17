export type NodeTone = "normal" | "warning" | "error";
export const nodeStroke: Record<NodeTone, string> = {
  normal: "var(--border-strong)",
  warning: "var(--state-paused-fg)",
  error: "var(--destructive)",
};

/** Optional background for rectangular telemetry nodes, drawn in local coordinates. */
export function CanvasNodeSurface({
  width,
  height,
  tone = "normal",
  emphasis = "standard",
  dashed,
}: {
  width: number;
  height: number;
  tone?: NodeTone;
  emphasis?: "primary" | "standard" | "subtle";
  dashed?: boolean;
}) {
  const primary = tone === "normal" && emphasis === "primary";
  const stroke = primary ? "var(--tier0-selection-border)" : nodeStroke[tone];
  const fill =
    tone !== "normal"
      ? `color-mix(in srgb, ${stroke} 5%, var(--card))`
      : primary
        ? "var(--state-running-bg)"
        : emphasis === "subtle"
          ? "var(--background)"
          : "var(--card)";
  return (
    <rect
      className="canvas-node-surface"
      width={width}
      height={height}
      rx="4"
      stroke={stroke}
      strokeDasharray={dashed ? "4 3" : undefined}
      fill={fill}
    />
  );
}
