import { AxonometricModule } from "@/components/visualization/axonometric";

const footprints = {
  L04: [76, 62],
  P06: [96, 62],
  S05: [88, 62],
  M03: [102, 64],
  R01: [120, 48],
  A02: [82, 58],
} as const;
export type MachineId = keyof typeof footprints;

export function FactoryMachine({ id, active }: { id: MachineId; active: boolean }) {
  const [w, d] = footprints[id];
  return (
    <g data-machine={id}>
      <AxonometricModule x={-w / 2} y={-d / 2} width={w} depth={d} height={28} active={active} />
    </g>
  );
}
