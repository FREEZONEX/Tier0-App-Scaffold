import type { ReactElement } from "react";
import { isSafeFileUrl } from "@/components/kit/ui/file-utils";
import { sourceProps } from "@/lib/source-location";

export type ModelPlacement = {
  id: string;
  src: string;
  /** Projected centre of the contact surface in the scene's viewBox. */
  x: number;
  y: number;
  /** Location of that same point in the transparent model artwork. */
  anchor: readonly [number, number];
  width: number;
  height: number;
  footprint: readonly [number, number];
};

/** Orthographic artwork supplied by the caller. Keep the floor and object
 * projections identical. Labels and interactions belong to EquipmentMap. */
export function ModelScene({
  width,
  height,
  floor,
  models,
  selectedId,
  axes,
  ...rest
}: {
  width: number;
  height: number;
  floor: string | ReactElement;
  models: readonly ModelPlacement[];
  selectedId?: string;
  /** Screen x/y increments for one unit of diagonal travel. */
  axes: readonly [number, number];
}) {
  const [a, b] = axes;
  return (
    <svg
      {...sourceProps(rest)}
      viewBox={`0 0 ${width} ${height}`}
      className="tier0-model-scene size-full"
      aria-hidden="true"
    >
      {typeof floor === "string"
        ? isSafeFileUrl(floor) && <image width={width} height={height} href={floor} />
        : floor}
      {[...models]
        .sort((left, right) => left.y - right.y)
        .map((model) => {
          const [w, d] = model.footprint;
          return (
            <g key={model.id} data-machine={model.id} transform={`translate(${model.x} ${model.y})`}>
              {selectedId === model.id && (
                <rect
                  transform={`matrix(${a} ${b} ${-a} ${b} 0 0)`}
                  x={-w / 2}
                  y={-d / 2}
                  width={w}
                  height={d}
                  rx="3"
                  fill="var(--tier0-cta)"
                  fillOpacity=".78"
                  stroke="var(--tier0-highlight-deep)"
                  strokeWidth="2"
                />
              )}
              {isSafeFileUrl(model.src) && (
                <image
                  x={-model.anchor[0]}
                  y={-model.anchor[1]}
                  width={model.width}
                  height={model.height}
                  href={model.src}
                />
              )}
            </g>
          );
        })}
    </svg>
  );
}
