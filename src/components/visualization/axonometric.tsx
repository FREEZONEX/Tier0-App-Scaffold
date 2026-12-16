import type { ReactNode } from "react";
import { sourceProps } from "@/lib/source-location";

export interface AxonometricBlockProps {
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  radius?: number;
  tone?: "paper" | "ink" | "accent";
  /** Distance above the footprint, in the same units as height. */
  lift?: number;
  /** Drawings are placed on the top face, relative to its rear corner. */
  children?: ReactNode;
}

/** Compose inside an SVG matrix(a b -a b tx ty). A vertical lift of h
 * moves the two plan coordinates together, preserving the footprint centre. */
export function AxonometricBlock({
  x,
  y,
  width: w,
  depth: d,
  height: h,
  radius = 4,
  tone = "paper",
  lift = 0,
  children,
  ...rest
}: AxonometricBlockProps) {
  const r = Math.min(w / 2, d / 2, radius);
  // The side silhouette meets each round corner at its 45° tangent.
  const t = r * (1 - Math.SQRT1_2);
  const arc = `A${r} ${r} 0 0 0`;
  const outline = `M${t} ${d - t} ${arc} ${r} ${d} H${w - r} ${arc} ${w} ${d - r} V${r} ${arc} ${w - t} ${t}`;
  return (
    <g
      {...sourceProps(rest)}
      data-axon-block={tone}
      transform={`translate(${x} ${y})`}
      stroke="var(--ax-edge)"
      strokeWidth="1.25"
      strokeLinejoin="round"
    >
      {lift > 0 && (
        <g fill="none" stroke="var(--ax-guide)" strokeDasharray="4 4" strokeWidth="1.5">
          <rect width={w} height={d} rx={r} />
          {[
            [r, d],
            [w - r, d],
            [w, r],
            [r, 0],
          ].map(([a, b]) => (
            <path key={a + "," + b} d={`M${a} ${b}l${-lift} ${-lift}`} />
          ))}
        </g>
      )}
      <g className="tier0-axon-lift" transform={`translate(${-lift} ${-lift})`}>
        {h > 0 && (
          <>
            <path d={`${outline} l${-h} ${-h} L${t - h} ${d - t - h} Z`} fill="var(--ax-front)" />
            <path
              d={`M${w - t} ${d - t} ${arc} ${w} ${d - r} V${r} ${arc} ${w - t} ${t} l${-h} ${-h} V${d - t - h} Z`}
              fill="var(--ax-side)"
              stroke="none"
            />
            <path d={outline} fill="none" />
          </>
        )}
        <g transform={`translate(${-h} ${-h})`}>
          <rect width={w} height={d} rx={r} fill="var(--ax-top)" />
          <g stroke="none">{children}</g>
        </g>
      </g>
    </g>
  );
}

/** A compact schematic device. The dashed footprint marks the selected object. */
export function AxonometricModule({
  x,
  y,
  width: w,
  depth: d,
  height: h,
  active = false,
  ...rest
}: Pick<AxonometricBlockProps, "x" | "y" | "width" | "depth" | "height"> & { active?: boolean }) {
  const lift = active ? h * 0.8 : 0;
  return (
    <g {...sourceProps(rest)} transform={`translate(${x} ${y})`}>
      <AxonometricBlock
        x={0}
        y={0}
        width={w}
        depth={d}
        height={h}
        radius={d * 0.13}
        lift={lift}
        tone={active ? "accent" : "ink"}
      >
        <g stroke="var(--ax-etch)" strokeWidth={d * 0.032} fill="none" strokeLinecap="round">
          <rect x={w * 0.12} y={d * 0.24} width={w * 0.31} height={d * 0.52} rx={d * 0.06} />
          {[0.6, 0.71, 0.82].map((k) => (
            <path key={k} d={`M${w * k} ${d * 0.26}v${d * 0.48}`} />
          ))}
        </g>
      </AxonometricBlock>
      <path
        className="tier0-axon-lift"
        transform={`translate(${-lift} ${-lift})`}
        d={`M${w * 0.18 - h * 0.27} ${d - h * 0.27}h${w * 0.19}`}
        stroke={active ? "var(--tier0-cta-foreground)" : "var(--tier0-cta)"}
        strokeWidth={d * 0.045}
        strokeLinecap="round"
      />
    </g>
  );
}

/** Screen-aligned ID badge, outside the projection group. */
export function AxonometricLabel({
  x,
  y,
  text,
  active = false,
  size = 13,
  ...rest
}: {
  x: number;
  y: number;
  text: string;
  active?: boolean;
  size?: number;
}) {
  const width = size * (Array.from(text).reduce((n, c) => n + (c.charCodeAt(0) > 127 ? 1 : 0.64), 0) + 1.5);
  return (
    <g {...sourceProps(rest)} pointerEvents="none" transform={`translate(${x} ${y})`}>
      <rect
        x={-width / 2}
        y={-size * 0.88}
        rx={size * 0.88}
        width={width}
        height={size * 1.76}
        stroke={active ? "var(--tier0-cta-active)" : "var(--ax-label-edge)"}
        fill={active ? "var(--tier0-cta)" : "var(--ax-badge)"}
      />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={size}
        fontWeight="600"
        fill={active ? "var(--tier0-cta-foreground)" : "var(--ax-label)"}
      >
        {text}
      </text>
    </g>
  );
}
