import type { SortSpec } from "@/lib/component-kit/types";

const collator = new Intl.Collator("zh-CN", { numeric: true });

export function orderRows<Row>(
  rows: Row[],
  sorts: readonly SortSpec[],
  value: (row: Row, field: string) => unknown,
) {
  return rows.slice().sort((a, b) => {
    for (const rule of sorts) {
      const left = value(a, rule.field);
      const right = value(b, rule.field);
      const comparison =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : collator.compare(String(left ?? ""), String(right ?? ""));
      if (comparison)
        return rule.direction === "desc" ? -comparison : comparison;
    }
    return 0;
  });
}
