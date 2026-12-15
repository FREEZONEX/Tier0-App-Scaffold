import { DataTable } from "@/components/data/table-layout";
import { StationLayout } from "@/components/layouts/StationLayout";
import { TaskSplit } from "@/components/layouts/task-layout";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { FieldGroup } from "@/components/forms/form-layout";
import { ResponsivePage } from "@/components/ui/responsive-page";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented } from "@/components/kit/ui/segmented";
import { ProgressBar } from "@/components/kit/ui/feedback";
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
  const [drafts, setDrafts] = useState<Record<string, number | null>>({});
  const draft = location.bin in drafts ? drafts[location.bin] : counts[location.bin] ?? null;
  const completed = locations.filter(row => counts[row.bin] !== undefined).length;
  const differences = locations.filter(row => counts[row.bin] !== undefined && counts[row.bin] !== row.book);
  const valid = draft !== null && Number.isSafeInteger(draft) && draft >= 0;
  const quantity = (amount: number) => amount.toLocaleString(english ? "en" : "zh-CN", { signDisplay: "exceptZero" });
  const progress = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm tabular-nums">
      <span>{t("已盘", "Counted")} {completed} / {locations.length}</span>
      <ProgressBar
        className="w-32" segments={locations.length}
        percent={100 * completed / locations.length}
        label={t("盘点进度", "Count progress")}
        showInfo={false}
      />
      <span className={differences.length ? "text-state-paused-fg" : "text-muted-foreground"}>{t("差异", "Variance")} {differences.length}</span>
    </div>
  );

  if (ledger) {
    const visible = differencesOnly ? differences : locations;
    return (
      <ResponsivePage>
        <PageHeader title={t("盘点台账", "Count ledger")} actions={progress} />
        <Segmented
          aria-label={t("盘点范围", "Count filter")}
          options={[t("全部库位", "All bins"), t("仅看差异", "Discrepancies only")]}
          value={differencesOnly ? t("仅看差异", "Discrepancies only") : t("全部库位", "All bins")}
          onChange={(value) => filter(value === t("仅看差异", "Discrepancies only"))}
        />
        <DataTable aria-label={t("盘点台账", "Count ledger")} className="whitespace-nowrap text-sm">
          <thead><tr>
            <th>{t("库位","Bin")}</th><th>{t("物料","Material")}</th>
            <th className="text-right">{t("账面","Book")}</th>
            <th className="text-right">{t("实盘","Counted")}</th>
            <th className="text-right">{t("差异","Variance")}</th>
          </tr></thead>
          <tbody>{visible.map((row) => {
            const count = counts[row.bin];
            return (
              <tr key={row.bin} className="border-t">
                <th scope="row" className="font-mono">{row.bin}</th>
                <td>{english ? row.english : row.material}</td>
                <td className="text-right tabular-nums">{row.book}</td>
                <td className="text-right tabular-nums">{count ?? "—"}</td>
                <td className="text-right tabular-nums">
                  {count === undefined ? "—" : <StatusBadge tone={count === row.book ? "running" : "paused"}>{quantity(count - row.book)}</StatusBadge>}
                </td>
              </tr>
            );
          })}</tbody>
        </DataTable>
        {!visible.length && <EmptyState size="sm" title={t("没有盘点差异","No discrepancies")} />}
      </ResponsivePage>
    );
  }

  return (
    <StationLayout title={t("库位盘点", "Bin count")} actions={progress}>
      <TaskSplit>
        <Card title={t("原料库", "Materials warehouse")}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {locations.map((row, index) => {
              const counted = counts[row.bin];
              const state = counted === undefined ? t("待盘", "Pending") : counted === row.book ? t("账实相符", "Matched") : t("有差异", "Variance");
              return (
                <button
                  key={row.bin}
                  type="button"
                  aria-pressed={index === selected}
                  className="flex min-w-0 flex-col items-start gap-2 rounded-lg border border-border/80 bg-card p-3 text-left shadow-card hover:bg-fill-hover transition-colors focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-[var(--tier0-selection-border)] aria-pressed:bg-[var(--state-running-bg)]"
                  onClick={() => select(index)}
                >
                  <span className="flex w-full items-center justify-between gap-1">
                    <strong className="font-mono">{row.bin}</strong>
                    {index === selected && <Check size={16} />}
                  </span>
                  <span className="text-sm">{english ? row.english : row.material}</span>
                  <span className="flex w-full flex-wrap justify-between gap-1 text-xs text-muted-foreground tabular-nums">
                    <span>{t("账面","Book")} {row.book}</span>
                    <span>{t("实盘","Counted")} <strong className="text-foreground">{counted ?? "—"}</strong></span>
                  </span>
                  <StatusBadge tone={counted === undefined ? "idle" : counted === row.book ? "running" : "paused"}>{state}{counted != null && counted !== row.book ? " " + quantity(counted - row.book) : ""}</StatusBadge>
                </button>
              );
            })}
          </div>
        </Card>
        <Card title={location.bin + " · " + (english ? location.english : location.material)}>
          <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            if (!valid || counts[location.bin] === draft) return;
            if (!setCounts((current) => ({ ...current, [location.bin]: draft }))) return;
            const next = { ...drafts };
            delete next[location.bin];
            setDrafts(next);
            toast.success(location.bin + t(" 盘点已保存", " count saved"));
          }}>
            <p className="text-muted-foreground">{t("账面数量","Book quantity")} <strong className="text-xl text-foreground">{location.book}</strong> {t("件","pcs")}</p>
            <FieldGroup label={t("实盘数量（件）","Counted quantity (pcs)")} htmlFor="count-actual" required
              error={draft !== null && !valid ? t("请输入非负整数", "Enter a non-negative integer") : undefined}>
              <NumberInput
                key={location.bin}
                id="count-actual"
                min={0}
                step={1}
                size="lg"
                allowClear
                value={draft}
                onChange={(value) => setDrafts((previous) => ({ ...previous, [location.bin]: value }))}
              />
            </FieldGroup>
            <p aria-live="polite" className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground">{t("差异","Variance")} <strong className={valid && draft !== location.book ? "tabular-nums text-state-paused-fg" : "tabular-nums text-foreground"}>{valid ? quantity(draft - location.book) + t(" 件"," pcs") : "—"}</strong></p>
            <Button className="min-h-12 w-full" type="submit" disabled={!valid || counts[location.bin] === draft}>
              {t("保存盘点","Save count")}
            </Button>
          </form>
        </Card>
      </TaskSplit>
    </StationLayout>
  );
}
