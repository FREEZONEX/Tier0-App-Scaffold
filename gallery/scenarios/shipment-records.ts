import type { ColumnState } from "@/lib/component-kit/list-columns";
import type { FieldType } from "@/lib/component-kit/types";

export type Line = { cargo: string; quantity: string };
export type Receipt = { id: string; consignee: string; date: string; lines: Line[]; checked?: boolean };
export const pieces = (record: Receipt) => record.lines.reduce((sum, line) => sum + Number(line.quantity), 0);
export const cargoNames = (record: Receipt) => record.lines.map(line => line.cargo).join("、");
export const receiptCode = (record: Receipt) => record.id.startsWith("JJ-") ? record.id : "JJ-" + record.id.slice(0, 8).toUpperCase();
export const statusLabel = (record: Receipt) => record.checked ? "已核对" : "待核对";

const partners = ["华东备件中心", "滨江装配厂", "远航设备服务部", "嘉禾物流中心", "城北维修站"];
const goods = ["精密轴承", "液压接头", "密封组件", "传动轴", "控制面板", "装配支架"];
export const initialReceipts: Receipt[] = Array.from({ length: 18 }, (_, i) => ({
  id: "JJ-2612-" + String(i + 1).padStart(4, "0"),
  consignee: partners[i % partners.length],
  date: "2026-12-" + String(1 + Math.floor(i / 3)).padStart(2, "0"),
  checked: i % 3 !== 2,
  lines: Array.from({ length: 1 + i % 3 }, (_, j) => ({
    cargo: goods[(i + j) % goods.length], quantity: String(4 + (i * 7 + j * 5) % 36),
  })),
}));

const fields: [string, string, FieldType, number][] = [
  ["code", "交接单号", "TEXT", 154], ["consignee", "收货单位", "TEXT", 158],
  ["status", "核对状态", "SINGLE_SELECT", 96], ["date", "交接日期", "DATETIME", 124],
  ["cargo", "货物名称", "TEXT", 204], ["lines", "明细行数", "NUMBER", 96], ["pieces", "交接件数", "NUMBER", 100],
];
export const receiptFields: ColumnState[] = fields.map(([code, name, type, width]) => ({
  code, name, field: { code, name, type, widget: {} }, width, fixed: null, hidden: false,
}));

export function summarizeReceipts(records: Receipt[]) {
  const groups = new Map<string, { consignee: string; count: number; total: number; checked: number; latest: string }>();
  for (const record of records) {
    const row = groups.get(record.consignee) ?? { consignee: record.consignee, count: 0, total: 0, checked: 0, latest: "" };
    row.count++;
    row.total += pieces(record);
    row.checked += Number(Boolean(record.checked));
    if (record.date > row.latest) row.latest = record.date;
    groups.set(record.consignee, row);
  }
  return [...groups.values()].sort((a, b) => b.total - a.total || a.consignee.localeCompare(b.consignee));
}
