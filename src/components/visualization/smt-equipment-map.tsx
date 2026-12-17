import { EquipmentMap, type EquipmentPin } from "@/components/ui/equipment-map";
import { AxonometricBlock as Block, AxonometricModule } from "./axonometric";
import { ModelScene } from "./model-scene";
import floorArtwork from "@/assets/industrial/workshop.webp";
import placement from "@/assets/industrial/placement.webp";
import printer from "@/assets/industrial/printer.webp";
import oven from "@/assets/industrial/oven.webp";
import aoi from "@/assets/industrial/aoi.webp";
import loader from "@/assets/industrial/loader.webp";
import spi from "@/assets/industrial/spi.webp";

const models = { loader, printer, spi, placement, oven, aoi };
const footprints = {
  loader: [76, 62],
  printer: [96, 62],
  spi: [88, 62],
  placement: [102, 64],
  oven: [120, 48],
  aoi: [82, 58],
} as const;

export type SmtStation = Omit<EquipmentPin, "x" | "y"> & {
  kind: keyof typeof models;
  /** Stable zero-based bay, assigned before filtering. */
  bay: number;
};

const axes = [0.925, 0.48] as const;
const [a, b] = axes;

/** Place directly in a fluid grid cell or Card. The map reserves its own height.
 * Fixed-view illustration. Supply the full bay count even when filtering.
 * Use EquipmentMap directly for surveyed floor plans or non-SMT assets. */
export function SmtEquipmentMap({
  items,
  selectedId,
  onSelect,
  label,
  appearance = "model",
  bayCount = 6,
  ...rest
}: {
  items: readonly SmtStation[];
  selectedId: string;
  onSelect: (id: string) => void;
  label: string;
  appearance?: "model" | "wireframe";
  bayCount?: number;
}) {
  // The six-bay artwork has two rows. Extend the same pitch for larger lines.
  const count = items.reduce((n, item) => Math.max(n, item.bay + 1), bayCount);
  const cols = Math.max(3, Math.ceil(Math.sqrt(count * 1.5)));
  const rows = Math.max(2, Math.ceil(count / cols));
  const extraWidth = (cols - 3) * 185;
  const extraDepth = (rows - 2) * 211;
  const width = 1000 + a * (extraWidth + extraDepth);
  const height = 650 + b * (extraWidth + extraDepth);
  const tx = 417 + extraDepth * a;
  const ty = 96 - 2.74;
  const matrix = `matrix(${a} ${b} ${-a} ${b} ${tx} ${ty})`;
  const placed = items
    .map((item) => {
      const u = 97 + (item.bay % cols) * 185;
      const v = 89 + Math.floor(item.bay / cols) * 211;
      return { item, u, v, x: tx + a * (u - v), y: ty + b * (u + v) };
    })
    .sort((left, right) => left.y - right.y);

  const base = (
    <g transform={matrix}>
      {/* Build the two support layers down from the contact plane. */}
      <g transform="translate(9 9)">
        <Block
          x={-21 + 15}
          y={-21 + 15}
          width={602 + extraWidth}
          depth={428 + extraDepth}
          height={15}
          radius={17}
        >
          <rect
            x={12}
            y={12}
            width={578 + extraWidth}
            height={404 + extraDepth}
            rx={12}
            fill="none"
            stroke="var(--ax-line)"
          />
        </Block>
        {Array.from({ length: rows }, (_, row) => 89 + row * 211).map((y) => (
          <g key={y} transform={`translate(0 ${y})`}>
            {[59, 84, 109, 134].map((x, i) => (
              <g key={x}>
                <path
                  d={`M${x} 38v${i % 2 ? 43 : 51}`}
                  fill="none"
                  stroke="var(--ax-line)"
                  strokeWidth="1.5"
                  strokeDasharray="6 5"
                />
                <Block
                  x={x - 5}
                  y={57 + (i % 2) * 9}
                  width={11}
                  depth={11}
                  height={10}
                  radius={2}
                />
              </g>
            ))}
            {[258, 285, 312, 440, 467, 494].map((x) => (
              <path
                key={x}
                d={`M${x} 10v76`}
                fill="none"
                stroke="var(--ax-line)"
                strokeWidth="1.4"
                strokeDasharray="5 5"
              />
            ))}
            <Block
              x={24}
              y={-49}
              width={518 + extraWidth}
              depth={98}
              height={9}
              radius={11}
            >
              {Array.from({ length: cols - 1 }, (_, i) => (
                <path
                  key={i}
                  d={`M${165 + i * 185} 12v74`}
                  fill="none"
                  stroke="var(--ax-line)"
                  strokeDasharray="4 5"
                />
              ))}
            </Block>
            <g transform={`translate(${546 + extraWidth} -52)`}>
              {[0, 1, 2].map((i) => (
                <Block
                  key={i}
                  x={-i * 9}
                  y={-i * 9}
                  width={27}
                  depth={27}
                  height={7}
                  radius={4}
                />
              ))}
            </g>
          </g>
        ))}
      </g>
    </g>
  );
  return (
    <EquipmentMap
      {...rest}
      label={label}
      selectedId={selectedId}
      onSelect={onSelect}
      appearance={appearance}
      aspect={width / height}
      items={placed.map(({ item, x, y }) => ({
        ...item,
        compactTag: item.compactTag ?? String(item.bay + 1).padStart(2, "0"),
        x: (x * 100) / width,
        y: (y * 100) / height,
      }))}
      background={(active) =>
        appearance === "model" ? (
          <ModelScene
            width={width}
            height={height}
            axes={axes}
            floor={count <= 6 ? floorArtwork : base}
            selectedId={active}
            models={placed.map(({ item, x, y }) => ({
              id: item.id,
              src: models[item.kind],
              x,
              y,
              anchor: [86, 101],
              width: 172,
              height: 152,
              footprint: [114, 88],
            }))}
          />
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="size-full"
            aria-hidden="true"
          >
            {base}
            <g transform={matrix}>
              {placed.map(({ item, u, v }) => {
                const [w, d] = footprints[item.kind];
                return (
                  <g
                    key={item.id}
                    data-machine={item.id}
                    transform={`translate(${u} ${v})`}
                  >
                    <AxonometricModule
                      x={-w / 2}
                      y={-d / 2}
                      width={w}
                      depth={d}
                      height={28}
                      active={item.id === active}
                    />
                  </g>
                );
              })}
            </g>
          </svg>
        )
      }
    />
  );
}
