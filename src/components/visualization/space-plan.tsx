import { useId } from "react";
import { sourceProps } from "@/lib/source-location";
import { AxonometricBlock, AxonometricLabel } from "./axonometric";

export interface SpaceZone {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  depth: number;
}

/** Room footprints in one coordinate system. Both projections preserve selection and labels. */
export function SpacePlan({
  zones,
  raised = false,
  selected,
  onSelect,
  label,
  ...rest
}: {
  zones: readonly SpaceZone[];
  raised?: boolean;
  selected?: string;
  onSelect: (id: string) => void;
  label: string;
}) {
  const title = useId();
  if (!zones.length) return null;
  const project = (x: number, y: number) => (raised ? [x - y, (x + y) * 0.52] : [x, y]);
  const rooms = zones
    .map((zone) => {
      const { x, y, width: w, depth: d } = zone;
      const corners = [
        [x, y],
        [x + w, y],
        [x + w, y + d],
        [x, y + d],
      ].map(([u, v]) => project(u, v));
      return { zone, corners, center: project(x + w / 2, y + d / 2) };
    })
    .sort((a, b) => a.center[1] - b.center[1]);
  const pts = rooms.flatMap((r) => r.corners);
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const left = Math.min(...xs) - 16,
    top = Math.min(...ys) - 32;
  return (
    <svg
      {...sourceProps(rest)}
      role="group"
      aria-labelledby={title}
      viewBox={[left, top, Math.max(...xs) - left + 16, Math.max(...ys) - top + 16].join(" ")}
      className="mx-auto block max-h-80 w-full rounded-lg bg-[var(--ax-canvas)]"
    >
      <title id={title}>{label}</title>
      {rooms.map(({ zone, center }) => {
        const active = selected === zone.id;
        const lift = raised && active ? 8 : 0;
        return (
          <g
            key={zone.id}
            role="button"
            tabIndex={0}
            aria-label={zone.label}
            aria-pressed={active}
            className="cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
            onClick={() => onSelect(zone.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(zone.id);
              }
            }}
          >
            <g transform={raised ? "matrix(1 .52 -1 .52 0 0)" : undefined}>
              <AxonometricBlock
                x={zone.x}
                y={zone.y}
                width={zone.width}
                depth={zone.depth}
                height={raised ? 8 : 0}
                radius={6}
                lift={lift}
                tone={active ? "accent" : "paper"}
              >
                <rect
                  x={zone.width * 0.05}
                  y={zone.depth * 0.06}
                  width={zone.width * 0.9}
                  height={zone.depth * 0.88}
                  rx={4}
                  fill="none"
                  stroke="var(--ax-edge)"
                  opacity=".6"
                />
              </AxonometricBlock>
            </g>
            <AxonometricLabel
              x={center[0]}
              y={center[1] - (raised ? 8 + lift : 0)}
              text={zone.label}
              size={12}
            />
          </g>
        );
      })}
    </svg>
  );
}
