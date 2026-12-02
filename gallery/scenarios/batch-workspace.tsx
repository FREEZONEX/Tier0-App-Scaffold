import { useState } from "react";
import { Boxes, Factory, PackageCheck, RotateCcw } from "lucide-react";
import { Button, StatCard } from "@/components/ui";
import { SvgCanvas, type CanvasScene } from "@/components/visualization/svg-canvas";
import { useLocalData } from "./local-data";
import { StationDrawing } from "./svg-canvas";

const batches = [
  { id: "BT-2417", product: "泵体支架", quantity: 120, rework: 4 },
  { id: "BT-2418", product: "阀座组件", quantity: 80, rework: 2 },
];

export function BatchWorkspace() {
  const [index, setIndex] = useState(0);
  const [stageByBatch, setStages] = useLocalData("gallery-batch-stages-v1", [0, 0]);
  const [spatial, setSpatial] = useState(false);
  const [selected, setSelected] = useState("inspection");
  const batch = batches[index];
  const stage = stageByBatch[index];
  const steps = ["下料", "精加工", "检验", "入库"];
  const counts = [batch.quantity, batch.quantity, batch.quantity, batch.quantity - (stage === 2 ? 0 : batch.rework)];
  const ids = ["cut", "mill", "inspection", "stock"];
  const scene: CanvasScene = {
    width: 600, height: 210,
    nodes: steps.map((label, i) => ({ id: ids[i], label, x: 16 + i * 153, y: 43, width: 108, height: 62 })),
    edges: ids.slice(1).map((id, i) => ({ id: ids[i] + id, from: { node: ids[i], anchor: "right" }, to: { node: id, anchor: "left" }, arrow: true, tone: "accent" })),
  };
  if (stage > 0) scene.edges = [...(scene.edges ?? []), { id: "rework", from: { node: "inspection", anchor: "bottom" }, to: { node: "mill", anchor: "bottom" }, via: [[376,151],[223,151]], dashed: true, arrow: true, tone: "accent", label: { text: stage === 2 ? "复检合格" : "返工中", at: [274,178] } }];
  const status = ["待返工", "待复检", "已结清"][stage];
  return <main className="min-h-screen bg-muted/40 p-4 text-foreground sm:p-8">
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <h1 className="flex items-center gap-3 text-2xl font-semibold"><Factory size={24}/>批次流转工作台</h1>
        <label className="text-sm">生产批次 <select className="ml-2 rounded border bg-card p-2" value={index} onChange={e => setIndex(Number(e.target.value))}>{batches.map((b,i) => <option key={b.id} value={i}>{b.id} · {b.product}</option>)}</select></label>
      </header>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="批次数量" value={batch.quantity} unit="件" icon={<Boxes/>}/>
        <StatCard label="已入库" value={counts[3]} unit="件" icon={<PackageCheck/>}/>
        <StatCard label="待处理件数" value={batch.quantity-counts[3]} unit="件" tone={stage === 2 ? "default" : "paused"} icon={<RotateCcw/>}/>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_270px]">
        <section className="min-w-0 rounded border bg-card p-4">
          <div className="mb-4 flex gap-2">{["工序流转","工位布局"].map((t,i) => <Button key={t} variant={spatial === Boolean(i) ? "primary" : "outline"} onClick={() => setSpatial(Boolean(i))}>{t}</Button>)}</div>
          {spatial ? <StationDrawing/> : <SvgCanvas label="批次流转关系" scene={scene} onActivateNode={n => setSelected(n.id)} renderNode={n => <>
            <rect width={n.width} height={n.height} fill="var(--card)" stroke={n.id === selected ? "var(--chart-1)" : "var(--border)"} strokeWidth={n.id === selected ? 2 : 1}/>
            <text x="12" y="25" fontWeight="600">{n.label}</text><text x="12" y="47">{counts[ids.indexOf(n.id)]} 件</text>
          </>}/>}
        </section>
        <aside className="space-y-4 rounded border bg-card p-5">
          <h2 className="font-semibold">{batch.product} · {batch.id}</h2>
          <p className="text-sm">{steps[ids.indexOf(selected)]}累计 {counts[ids.indexOf(selected)]} 件</p>
          <div className="space-y-3 border-t pt-4" aria-live="polite">
            <strong>{status}</strong>
            <p className="text-sm text-muted-foreground">孔径偏差 · {batch.rework} 件</p>
            {stage < 2 && <Button onClick={() => setStages(prev => prev.map((s,i) => i === index ? Math.min(2,s+1) : s))}>{stage === 0 ? "转入返工" : "复检合格并入库"}</Button>}
          </div>
        </aside>
      </div>
    </div>
  </main>;
}
