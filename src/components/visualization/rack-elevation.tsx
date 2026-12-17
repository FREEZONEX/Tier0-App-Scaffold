import { sourceProps } from "@/lib/source-location";

/** Front elevation, with levels supplied from floor to top. Only draw bins
 * from known stock data. A highlighted location does not imply occupancy. */
export function RackElevation({
  label,
  bays,
  levels,
  active,
  bins,
  ...rest
}: {
  label: string;
  bays: readonly string[];
  levels: readonly string[];
  active: { bay: string; level: string; label: string };
  bins?: (bay: string, level: string) => readonly boolean[];
}) {
  if (!bays.length || !levels.length) return null;
  const height = levels.length * 28;
  const width = bays.length * 86 + 32;
  return (
    <div {...sourceProps(rest)} className="overflow-x-auto rounded bg-muted/50 p-2">
      <svg
        role="img"
        aria-label={label}
        viewBox={"0 0 " + width + " " + (height + 36)}
        style={{ minWidth: width * 0.64 }}
        className="mx-auto block max-h-36 w-full tabular-nums"
      >
        <title>{label}</title>
        {levels.map((level, i) => (
          <text
            key={level}
            x="13"
            y={height - 4 - 28 * i}
            textAnchor="middle"
            fontSize="13"
            fill={level === active.level ? "var(--foreground)" : "var(--muted-foreground)"}
            fontWeight={level === active.level ? 650 : 400}
          >
            {level}
          </text>
        ))}
        {bays.map((bay, i) => (
          <g key={bay} transform={"translate(" + (26 + 86 * i) + " 5)"}>
            <rect
              width="82"
              height={height}
              rx="3"
              fill="var(--card)"
              stroke="var(--border-strong)"
              strokeWidth="1.5"
            />
            {levels.map((level, j) => {
              const selected = bay === active.bay && level === active.level;
              const slots = bins?.(bay, level) ?? [];
              const pitch = 76 / Math.max(1, slots.length);
              return (
                <g key={level} transform={"translate(0 " + (height - 28 * (j + 1)) + ")"}>
                  {j > 0 && <path d="M0 28H82" stroke="var(--border-strong)" strokeWidth="1.5" />}
                  {selected ? (
                    <>
                      <rect
                        x="2"
                        y="2"
                        width="78"
                        height="24"
                        rx="4"
                        fill="var(--tier0-cta)"
                        stroke="var(--tier0-selection-border)"
                      />
                      <text
                        x="41"
                        y="19"
                        textAnchor="middle"
                        fontWeight="700"
                        fontSize="14"
                        fill="var(--tier0-cta-foreground)"
                        textLength={active.label.length > 8 ? 70 : undefined}
                        lengthAdjust="spacingAndGlyphs"
                      >
                        {active.label}
                      </text>
                    </>
                  ) : (
                    slots.map(
                      (full, k) =>
                        full && (
                          <g key={k} transform={"translate(" + (3 + pitch * k) + " 6)"}>
                            <rect
                              x="1"
                              width={Math.max(1, pitch - 2)}
                              height="19"
                              rx="2"
                              fill="var(--muted)"
                              stroke="var(--border-strong)"
                            />
                            <path d={"M1 4h" + Math.max(1, pitch - 2)} stroke="var(--border-strong)" />
                            <rect
                              x={pitch * 0.32}
                              y="7"
                              width={pitch * 0.36}
                              height="4"
                              rx="1"
                              fill="var(--muted-foreground)"
                              opacity=".38"
                            />
                          </g>
                        ),
                    )
                  )}
                </g>
              );
            })}
            <text
              x="41"
              y={height + 21}
              textAnchor="middle"
              fontSize="13"
              fontWeight={bay === active.bay ? 700 : 400}
              fill={bay === active.bay ? "var(--foreground)" : "var(--muted-foreground)"}
            >
              {bay}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
