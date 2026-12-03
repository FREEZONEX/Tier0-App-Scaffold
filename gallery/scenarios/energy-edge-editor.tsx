import { useState } from "react";
import { Factory, Gauge } from "lucide-react";
import { CanvasLayoutEditor } from "@/components/visualization/canvas-layout-editor";
import { CanvasNodeSurface } from "@/components/visualization/canvas-node-surface";
import type { CanvasNode, CanvasEdge } from "@/components/visualization/svg-canvas";
import { Input } from "@/components/kit/ui/input";
import { Button } from "@/components/ui/button";
import { useLocalData } from "./local-data";

type Meter = CanvasNode & { reading: number };
type Branch = { from: string; to: string; note?: string; warning?: boolean };
interface Drawing { nodes: Meter[]; branches: Branch[] }
const meter = (id: string, label: string, x: number, y: number, reading: number): Meter =>
  ({ id, label, x, y, reading, width: 148, height: 60 });
const initial: Drawing = {
  nodes: [meter("plant", "全厂总表", 226, 18, 18600), meter("press", "冲压车间", 76, 158, 11200),
    meter("weld", "焊装车间", 376, 158, 7400), meter("air", "空压机", 76, 290, 2350)],
  branches: [{ from: "plant", to: "press" }, { from: "plant", to: "weld" }, { from: "press", to: "air", note: "损耗偏高", warning: true }],
};
function renderMeter(n: Meter) {
  const Icon = n.id === "plant" ? Factory : Gauge;
  return <><CanvasNodeSurface width={n.width} height={n.height} emphasis={n.id === "plant" ? "primary" : "subtle"}/>
    <Icon x={12} y={10} size={16}/><text x={35} y={23} fontSize={13}>{n.label}</text>
    <text x={12} y={47} fontWeight={650}>{n.reading.toLocaleString("zh-CN")} kWh</text></>;
}
const key = (b: Branch) => b.from + "-" + b.to;

export function EnergyEdgeEditor() {
  const [saved, save] = useLocalData("gallery.energy.branches.v1", initial);
  const [draft, setDraft] = useState<Drawing | null>(null);
  const [selected, select] = useState("");
  const [error, setError] = useState("");
  const drawing = draft ?? saved;
  const nodes = new Map(drawing.nodes.map(n => [n.id, n]));
  const branch = drawing.branches.find(b => key(b) === selected);
  const edges = drawing.branches.map((b): CanvasEdge => ({
    id: key(b), from: { node: b.from, anchor: "bottom" }, to: { node: b.to, anchor: "top" },
    arrow: true, routing: "orthogonal", flow: true, dashed: b.warning, tone: b.warning ? "danger" : "accent",
    tag: { text: b.note || (100 * nodes.get(b.to)!.reading / nodes.get(b.from)!.reading).toFixed(1) + "%" },
  }));
  function updateDrawing(next: Drawing) {
    if (draft) setDraft(next);
    else save(next);
  }
  function connect(from: string, to: string) {
    if (!draft) return;
    if (to === "plant" || draft.branches.some(b => b.to === to)) {
      setError("目标必须是没有上级的分表。请先选中并移除原支路。"); return;
    }
    for (let id: string | undefined = from; id; id = draft.branches.find(b => b.to === id)?.from) {
      if (id === to) { setError("这条支路会形成供电回路。"); return; }
    }
    setDraft({ ...draft, branches: [...draft.branches, { from, to }] });
    select(key({ from, to })); setError("");
  }
  const props = { label: "配电支路图", scene: { width: 600, height: 370, nodes: drawing.nodes, edges },
    renderNode: renderMeter, onActivateEdge: (edge: CanvasEdge) => { select(edge.id); setError(""); }, selectedEdgeId: selected,
    onClearEdgeSelection: () => { select(""); setError(""); } };
  return <section className="@container/branch mx-auto w-full max-w-3xl space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">配电支路图</h2>
      <div className="flex gap-2">{draft ? <>
        <Button size="sm" variant="ghost" onClick={() => { setDraft(null); select(""); setError(""); }}>取消</Button>
        <Button size="sm" onClick={() => { if (save(draft)) { setDraft(null); setError(""); } }}>保存图纸</Button>
      </> : <Button size="sm" variant="outline" onClick={() => setDraft(saved)}>编辑图纸</Button>}</div>
    </div>
    {draft && <p className="text-sm text-muted-foreground">从上级的底部输出点连到下级的顶部输入点。点选支路可编辑标签。</p>}
    <div className="rounded border bg-card">
      <CanvasLayoutEditor {...props} onConnect={draft ? connect : undefined} onMove={(id, x, y) => {
        updateDrawing({ ...drawing, nodes: drawing.nodes.map(n => n.id === id ? { ...n, x, y } : n) });
      }}/>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {branch && <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded border bg-card p-3 text-sm @min-[34rem]/branch:grid-cols-[auto_minmax(0,1fr)_auto]">
      <strong>{nodes.get(branch.from)?.label} → {nodes.get(branch.to)?.label}</strong>
      {draft ? <>
        <label className="col-span-full row-start-2 flex min-w-0 items-center gap-2 @min-[34rem]/branch:col-span-1 @min-[34rem]/branch:col-start-2 @min-[34rem]/branch:row-start-1">
          <span className="shrink-0">支路标签</span>
          <Input className="min-w-0 max-w-64 flex-1" maxLength={20} placeholder="自动显示占比"
            value={branch.note ?? ""} onChange={note => setDraft({ ...draft, branches: draft.branches.map(b =>
              b === branch ? { ...b, note } : b) })}/>
        </label>
        <Button className="col-start-2 row-start-1 justify-self-end @min-[34rem]/branch:col-start-3" variant="outline"
          onClick={() => { setDraft({ ...draft, branches: draft.branches.filter(b=>b!==branch) }); select(""); setError(""); }}>移除支路</Button>
      </> : <span>{nodes.get(branch.to)?.reading.toLocaleString("zh-CN")} kWh · {edges.find(e=>e.id===selected)?.tag?.text}</span>}
    </div>}
  </section>;
}
