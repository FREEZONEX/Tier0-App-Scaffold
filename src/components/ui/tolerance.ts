export interface ToleranceReading {
  lower: number;
  upper: number;
  value: number | null;
}

/** The tolerance includes both limits. Invalid specs and absent readings have no result. */
export function measureTolerance({ lower, upper, value }: ToleranceReading) {
  if (
    value == null ||
    !Number.isFinite(value) ||
    !Number.isFinite(lower) ||
    !Number.isFinite(upper) ||
    upper <= lower
  ) {
    return undefined;
  }

  if (value < lower) return "low";
  if (value > upper) return "high";
  return "within";
}
