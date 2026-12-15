import { RackElevation } from "@/components/visualization/rack-elevation";

const bays = ["A-01", "A-02", "A-03", "A-04", "A-05"];
const levels = ["1", "2", "3"];

export function StockLocation({ bay, level }: { bay: number; level: number }) {
  const id = bays[bay - 1];
  return (
    <RackElevation
      label={id + " 第 " + level + " 层 · CAP-100"}
      bays={bays}
      levels={levels}
      active={{ bay: id, level: String(level), label: "CAP-100" }}
      bins={(column, row) => [0, 1, 2].map(i => ((bays.indexOf(column) + 1) * Number(row) + i) % 7 !== 0)}
    />
  );
}
