import { AxonometricBlock as Block } from "@/components/visualization/axonometric";
import { ModelScene } from "@/components/visualization/model-scene";
import { FactoryMachine, type MachineId } from "./factory-machine";
import floorArtwork from "@/assets/industrial/workshop.webp";

// Project the labels, model contact centres and schematic from the same bay plan.
const bays: Record<MachineId, [number, number]> = {
  L04: [97, 89],
  P06: [282, 89],
  S05: [467, 89],
  M03: [97, 300],
  R01: [282, 300],
  A02: [467, 300],
};
const axes = [0.925, 0.48] as const;
const [a, b] = axes;
// Origin on top of the raised pads (2.45 world units = 2.74 screen units).
const matrix = [a, b, -a, b, 417, 96 - 2.74] as const;

function contact(id: MachineId) {
  const [u, v] = bays[id];
  return { x: matrix[4] + a * (u - v), y: matrix[5] + b * (u + v) };
}
export function positionOf(id: MachineId) {
  const center = contact(id);
  return { x: center.x / 10, y: center.y / 6.5 };
}

export function FactoryFloor({
  selectedId,
  visible,
  wireframe,
}: {
  selectedId: string;
  visible: readonly { id: MachineId; image: { url: string } }[];
  wireframe: boolean;
}) {
  if (!wireframe)
    return (
      <ModelScene
        width={1000}
        height={650}
        axes={axes}
        floor={floorArtwork}
        selectedId={selectedId}
        models={visible.map(({ id, image }) => ({
          id,
          src: image.url,
          ...contact(id),
          anchor: [86, 101],
          width: 172,
          height: 152,
          footprint: [114, 88],
        }))}
      />
    );

  return (
    <svg viewBox="0 0 1000 650" className="size-full" aria-hidden="true">
      <g transform={`matrix(${matrix.join(" ")})`}>
        {/* Build the two support layers down from the contact plane. */}
        <g transform="translate(9 9)">
          <Block x={-21 + 15} y={-21 + 15} width={602} depth={428} height={15} radius={17}>
            <rect x={12} y={12} width={578} height={404} rx={12} fill="none" stroke="var(--ax-line)" />
          </Block>
          {[89, 300].map((y) => (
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
                  <Block x={x - 5} y={57 + (i % 2) * 9} width={11} depth={11} height={10} radius={2} />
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
              <Block x={24} y={-49} width={518} depth={98} height={9} radius={11}>
                <path d="M165 12v74M350 12v74" fill="none" stroke="var(--ax-line)" strokeDasharray="4 5" />
              </Block>
              <g transform="translate(546 -52)">
                {[0, 1, 2].map((i) => (
                  <Block key={i} x={-i * 9} y={-i * 9} width={27} depth={27} height={7} radius={4} />
                ))}
              </g>
            </g>
          ))}
        </g>
        {visible.map(({ id }) => {
          const [u, v] = bays[id];
          return (
            <g key={id} transform={`translate(${u} ${v})`}>
              <FactoryMachine id={id} active={id === selectedId} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
