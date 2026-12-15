import { sourceProps } from "@/lib/source-location";

type Axis = { id: string; label: string };

/** Counts on one linear scale. Keep zero selectable and distinguish it from missing data. */
export function CountMatrix({
  label,
  rowLabel,
  rows,
  columns,
  unit,
  read,
  selected,
  onSelect,
  ...rest
}: {
  label: string;
  rowLabel: string;
  rows: readonly Axis[];
  columns: readonly Axis[];
  unit: string;
  read: (row: string, column: string) => number | undefined;
  selected?: { row: string; column: string };
  onSelect?: (row: string, column: string) => void;
}) {
  const values = rows.map((row) =>
    columns.map((column) => {
      const n = read(row.id, column.id);
      if (n == null || !Number.isFinite(n) || n < 0) return null;
      return n;
    }),
  );
  const peak = values.reduce((max, row) => row.reduce<number>((m, n) => Math.max(m, n ?? 0), max), 0);
  return (
    <div {...sourceProps(rest)} className="min-w-0 overflow-x-auto">
      <table
        aria-label={label}
        className="w-full table-fixed border-separate border-spacing-1 text-sm tabular-nums"
        style={{ minWidth: 4.25 + columns.length * 3.75 + "rem" }}
      >
        <thead className="bg-card text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="sticky left-0 z-10 w-16 border-0 bg-card px-0 py-1.5 text-left font-medium">
              {rowLabel}
            </th>
            {columns.map((c) => (
              <th key={c.id} scope="col" className="border-0 px-0 text-center font-medium whitespace-normal [overflow-wrap:anywhere]">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id} className="group">
              <th
                scope="row"
                className="sticky left-0 z-10 border-0 bg-card px-0 pr-1 text-left font-medium whitespace-normal [overflow-wrap:anywhere]"
              >
                {row.label}
              </th>
              {columns.map((c, j) => {
                const value = values[i][j];
                const ratio = peak && value ? value / peak : 0;
                const active = selected?.row === row.id && selected.column === c.id;
                const Element = onSelect && value != null ? "button" : "span";
                return (
                  <td key={c.id} className="border-0 p-0">
                    <Element
                      type={Element === "button" ? "button" : undefined}
                      aria-label={row.label + " " + c.label + " " + (value == null ? "—" : value + unit)}
                      aria-pressed={Element === "button" ? active : undefined}
                      onClick={Element === "button" ? () => onSelect?.(row.id, c.id) : undefined}
                      className="relative flex min-h-[var(--tier0-target,2.5rem)] w-full items-center justify-center overflow-hidden rounded font-medium group-hover:inset-ring group-hover:inset-ring-border enabled:hover:inset-ring enabled:hover:inset-ring-[var(--tier0-selection-border)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:inset-ring-2 aria-pressed:inset-ring-[var(--tier0-selection-border)]"
                      style={{
                        backgroundColor: ratio
                          ? "color-mix(in srgb, var(--tier0-highlight) " +
                            (6 + ratio * 25) +
                            "%, var(--card))"
                          : "var(--muted)",
                        color: ratio ? "var(--foreground)" : "var(--muted-foreground)",
                      }}
                    >
                      {value?.toLocaleString() ?? "—"}
                      {ratio > 0 && (
                        <span aria-hidden className="absolute inset-x-2 bottom-1.5">
                          <span
                            className="block h-0.5 rounded-full bg-[var(--progress-fill)] motion-safe:transition-[width]"
                            style={{ width: ratio * 100 + "%" }}
                          />
                        </span>
                      )}
                    </Element>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
