import { Card } from "@/components/ui/card";
import { ResponsivePage } from "@/components/ui/responsive-page";
import { PageHeader } from "@/components/ui/page-header";
import { useState } from "react";
import { Boxes, PackageCheck, RotateCcw, Scissors, Cog, ScanLine } from "lucide-react";
import { Button, StatCard, StatusBadge } from "@/components/ui";
import { Segmented } from "@/components/kit/ui/segmented";
import { Select } from "@/components/kit/ui/select";
import { ConfirmDialog } from "@/components/overlays/confirm-dialog";
import { toast } from "sonner";
import { ProcessFlow } from "@/components/visualization/process-flow";
import { useLocalData } from "./local-data";
import { StationDrawing } from "./svg-canvas";

const batches = [
  { id: "BT-2417", product: "泵体支架", quantity: 120, rework: 4 },
  { id: "BT-2418", product: "阀座组件", quantity: 80, rework: 2 },
];

export function BatchWorkspace() {
  const [index, setIndex] = useState(0);
  const [stageByBatch, setStages] = useLocalData("gallery-batch-stages-v1", [0, 0]);
  const [display, setDisplay] = useState("工序流转");
  const [confirming, setConfirming] = useState(false);
  const [selected, setSelected] = useState("inspection");
  const batch = batches[index];
  const stage = stageByBatch[index];
  const steps = ["下料", "精加工", "检验", "入库"];
  const counts = [batch.quantity, batch.quantity, batch.quantity, batch.quantity - (stage === 2 ? 0 : batch.rework)];
  const ids = ["cut", "mill", "inspection", "stock"];
  const icons = [Scissors, Cog, ScanLine, PackageCheck];
  const status = ["待返工", "待复检", "已结清"][stage];
  const command = stage === 0 ? "转入返工" : "复检合格并入库";
  return <ResponsivePage className="@container">
      <PageHeader title="批次流转工作台" actions={
        <Select<number>
          aria-label="生产批次"
          className="w-full max-w-xs"
          value={index}
          onChange={(value) => { if (value !== null) setIndex(value); }}
          options={batches.map((item, i) => ({ value: i, label: item.id + " · " + item.product }))}
        />
      }/>
      <div data-metrics="grouped" className="grid">
        <StatCard accent="blue" label="批次数量" value={batch.quantity} unit="件" icon={<Boxes/>}/>
        <StatCard accent="violet" label="已入库" value={counts[3]} unit="件" icon={<PackageCheck/>}/>
        <StatCard accent="teal" label="待处理件数" value={batch.quantity-counts[3]} unit="件" tone={stage === 2 ? "default" : "paused"} icon={<RotateCcw/>}/>
      </div>
      <div className="grid items-start gap-3 @[53rem]:grid-cols-[minmax(0,1fr)_17rem]">
        <Card>
          <div className="mb-4">
            <Segmented aria-label="展示方式" options={["工序流转", "工位布局"]} value={display} onChange={setDisplay} />
          </div>
          {display === "工位布局" ? <StationDrawing/> : <ProcessFlow
            label="批次流转关系" selected={selected} onSelect={setSelected}
            steps={steps.map((label,i) => ({id:ids[i], label, icon:icons[i], value:String(counts[i]), unit:"件"}))}
            returnPath={stage > 0 ? {from:"inspection", to:"mill", label:stage === 2 ? "复检合格" : "返工中", active:stage === 1} : undefined}
          />}
        </Card>
        <Card title={batch.product + " · " + batch.id}>
          <p className="text-sm">{steps[ids.indexOf(selected)]}累计 {counts[ids.indexOf(selected)]} 件</p>
          <div className="mt-4 space-y-3 border-t pt-4" aria-live="polite">
            <StatusBadge tone={stage === 2 ? "running" : "paused"}>{status}</StatusBadge>
            <p className="text-sm text-muted-foreground">孔径偏差 · {batch.rework} 件</p>
            {stage < 2 && <Button onClick={() => setConfirming(true)}>{command}</Button>}
            <ConfirmDialog
              open={confirming}
              onOpenChange={setConfirming}
              title={batch.id + " · " + command}
              description={stage === 0
                ? batch.rework + " 件孔径偏差品将转入返工，完成后需要复检。"
                : batch.rework + " 件将按复检合格入库，本批共 " + batch.quantity + " 件结清。"}
              confirmLabel={command}
              onConfirm={() => {
                if (setStages((previous) => previous.map((step, i) => i === index && step === stage ? step + 1 : step))) {
                  toast.success(batch.id + (stage === 0 ? " 已转入返工" : " 已结清"));
                  setConfirming(false);
                }
              }}
            />
          </div>
        </Card>
      </div>
  </ResponsivePage>;
}
