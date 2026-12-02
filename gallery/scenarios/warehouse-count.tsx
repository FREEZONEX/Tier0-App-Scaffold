import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NumberInput } from "@/components/kit/ui/number-input";
import { StatusBadge } from "@/components/ui/status-badge";
import { useLocalData } from "./local-data";

const locations = [
  { bin: "A-01", material: "泵体毛坯", english: "Pump blank", book: 120 },
  { bin: "A-02", material: "泵盖", english: "Pump cover", book: 86 },
  { bin: "A-03", material: "支撑座", english: "Support base", book: 54 },
  { bin: "B-01", material: "定位销", english: "Locator pin", book: 300 },
  { bin: "B-02", material: "传动轴", english: "Drive shaft", book: 45 },
  { bin: "B-03", material: "轴承座", english: "Bearing housing", book: 72 },
];

export function WarehouseCount({ english = false, ledger = false }: { english?: boolean; ledger?: boolean }) {
  const t = (zh: string, en: string) => english ? en : zh;
  const [differencesOnly, filter] = useState(false);
  const [counts, setCounts] = useLocalData<Record<string, number>>("gallery-bin-counts-v1", {"A-01":120,"B-01":296});
  const [selected, select] = useState(0);
  const location = locations[selected];
  const [draft, setDraft] = useState<number | null>(counts[location.bin] ?? null);
  const completed = locations.filter(row => counts[row.bin] !== undefined).length;
  const valid = draft !== null && Number.isSafeInteger(draft) && draft >= 0;
  if (ledger) {
    const visible = locations.filter(row => !differencesOnly || (counts[row.bin] !== undefined && counts[row.bin] !== row.book));
    return <section className="space-y-5 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">{t("盘点台账", "Count ledger")}</h1>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={differencesOnly} onChange={e => filter(e.target.checked)}/>{t("仅看差异", "Discrepancies only")}</label>
      <div className="overflow-auto rounded border bg-card"><table className="w-full text-left text-sm">
        <thead className="bg-muted/40"><tr>{[t("库位","Bin"),t("物料","Material"),t("账面","Book"),t("实盘","Counted"),t("差异","Variance")].map(label => <th className="p-3" key={label}>{label}</th>)}</tr></thead>
        <tbody>{visible.map(row => <tr key={row.bin} className="border-t"><th className="p-3">{row.bin}</th><td>{english ? row.english : row.material}</td><td>{row.book}</td><td>{counts[row.bin] ?? "—"}</td><td>{counts[row.bin] === undefined ? "—" : counts[row.bin] - row.book}</td></tr>)}</tbody>
      </table>{!visible.length && <p className="p-4">{t("没有盘点差异","No discrepancies")}</p>}</div>
    </section>;
  }
  return <main className="@container min-h-screen space-y-5 bg-workspace p-4 text-foreground sm:p-6">
    <header><h1 className="text-2xl font-semibold">{t("库位盘点","Bin count")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("原料库 · 已盘","Materials warehouse · Counted")} {completed} / {locations.length}</p></header>
    <div className="grid items-start gap-4 @2xl:grid-cols-[minmax(0,3fr)_minmax(15rem,2fr)]">
      <Card title={t("库位分布","Storage bins")}><div className="grid grid-cols-3 gap-2">
        {locations.map((row,index) => {
          const counted = counts[row.bin];
          const state = counted === undefined ? t("待盘","Pending") : counted === row.book ? t("账实相符","Matched") : t("有差异","Variance");
          return <button key={row.bin} type="button" aria-pressed={index === selected}
            className="min-w-0 space-y-2 rounded border border-border bg-card p-2 text-left aria-pressed:border-ring aria-pressed:bg-[var(--tier0-cat-1-soft)] sm:p-4"
            onClick={()=>{select(index);setDraft(counted ?? null)}}>
            <strong className="block tabular-nums">{row.bin}</strong><span className="block text-sm">{english ? row.english : row.material}</span>
            <StatusBadge tone={counted === undefined ? "idle" : counted === row.book ? "running" : "paused"}>{state}</StatusBadge>
          </button>;
        })}
      </div></Card>
      <Card title={location.bin+" · "+(english ? location.english : location.material)}><form className="space-y-4" onSubmit={e=>{e.preventDefault();if(valid)setCounts({...counts,[location.bin]:draft!})}}>
        <p className="text-muted-foreground">{t("账面数量","Book quantity")} <strong className="text-xl text-foreground">{location.book}</strong> {t("件","pcs")}</p>
        <label htmlFor="count-actual" className="block">{t("实盘数量（件）","Counted quantity (pcs)")}</label>
        <NumberInput id="count-actual" min={0} step={1} value={draft} onChange={setDraft}/>
        <p aria-live="polite" className="text-sm">{t("差异","Variance")} {valid ? (draft! - location.book).toLocaleString(undefined,{signDisplay:"exceptZero"})+t(" 件"," pcs") : "—"}</p>
        <Button type="submit" disabled={!valid || counts[location.bin] === draft}>{t("保存盘点","Save count")}</Button>
      </form></Card>
    </div>
  </main>;
}
