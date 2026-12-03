export type NodeTone = "normal" | "warning" | "error";
export const nodeStroke: Record<NodeTone, string> = {
  normal: "var(--tier0-highlight-deep, #73b200)",
  warning: "var(--state-paused-fg)",
  error: "var(--destructive)",
};

/** Optional background for rectangular telemetry nodes, drawn in local coordinates. */
export function CanvasNodeSurface({ width, height, tone = "normal", emphasis = "standard", dashed }: {
  width: number;
  height: number;
  tone?: NodeTone;
  emphasis?: "primary" | "standard" | "subtle";
  dashed?: boolean;
}) {
  const amount = { primary: 18, standard: 12, subtle: 8 }[emphasis];
  const stroke = nodeStroke[tone];
  const tint = tone === "normal" ? "var(--tier0-highlight, #b2ed1d)" : stroke;
  return <rect className="canvas-node-surface" width={width} height={height} rx="2" stroke={stroke}
    strokeDasharray={dashed ? "4 3" : undefined}
    fill={`color-mix(in srgb, ${tint} ${tone === "normal" ? amount : 5}%, var(--card, white))`}/>;
}
