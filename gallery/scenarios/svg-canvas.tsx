import { CanvasLayoutEditor } from "@/components/visualization/canvas-layout-editor";
import { useLocalData } from "./local-data";
import { StatCard } from "@/components/ui/stat-card";
import { CanvasNodeSurface } from "@/components/visualization/canvas-node-surface";
import { Activity, Minus, Plus, TriangleAlert, Database, Factory, Gauge, Monitor, RadioTower, Workflow, Wind } from "lucide-react";
import { useId, useRef, useState } from "react";
import { CanvasEdgeLegend, SvgCanvas, type CanvasEdge, type CanvasScene, type CanvasNode } from "@/components/visualization/svg-canvas";
import { ProgressBar } from "@/components/kit/ui/feedback";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import { useElementSize } from "@/lib/component-kit/use-element-size";
import { Dialog } from "@/components/overlays/dialog";

const meters = [
  { id: "power", label: "动力车间", reading: 6850 },
  { id: "utility", label: "公用工程", reading: 5100, equipment: "空压机", measured: 2800 },
  { id: "west", label: "一车间", reading: 12350, equipment: "一号电机", measured: 4250 },
  { id: "east", label: "二车间", reading: 10280, equipment: "二号电机", measured: 3580 },
  { id: "third", label: "三车间", reading: 8650 },
];
const total = meters.reduce((sum, meter) => sum + meter.reading, 0);
type MeterNode = CanvasNode & {
  reading: number;
  kind: "meter" | "branch" | "loss" | "device";
  parent?: MeterNode;
};

function energyScene(expanded: boolean, compact: boolean, width: number): CanvasScene<MeterNode> {
  const lateral = compact && width >= 490;
  const root: MeterNode = {
    id: "main", label: "全厂用电总表", reading: total, kind: "meter",
    x: lateral ? 8 : compact ? 28 : width / 2 - 72, y: 12, width: 144, height: 58,
  };
  const nodes = [root];
  const edges: CanvasEdge[] = [];
  let top = lateral ? 8 : 94;
  const gap = 12;
  const widths = meters.map(m => expanded && m.measured !== undefined ? 202 : 118);
  const rowWidth = widths.reduce((a, b) => a + b, 0) + (meters.length - 1) * gap;
  let left = (width - rowWidth) / 2;
  const branchWidth = compact ? Math.min(160, (width - 90) / (lateral ? 3 : 2)) : 118;
  const branchX = lateral ? (width - branchWidth) / 2 : 28;
  const detailX = compact ? width - branchWidth - 12 : 0;

  function connect(child: MeterNode, parent: MeterNode, isSplit: boolean) {
    const cx = child.x + child.width / 2;
    const px = parent.x + parent.width / 2;
    const cy = child.y + child.height / 2;
    const py = parent.y + parent.height / 2;
    const busY = (parent.y + parent.height + child.y) / 2;
    const busX = isSplit || lateral ? (parent.x + parent.width + child.x) / 2 : 12;
    edges.push({
      id: isSplit ? "detail-" + child.id : "supply-" + child.id,
      from: { node: parent.id, anchor: compact ? (isSplit || lateral ? "right" : "left") : "bottom" },
      to: { node: child.id, anchor: compact ? "left" : "top" },
      via: compact ? [[busX, py], [busX, cy]] : [[px, busY], [cx, busY]],
      arrow: true, dashed: child.kind === "loss", tone: child.kind === "loss" ? "warning" : "accent",
      label: compact ? undefined : {
        text: (child.reading / parent.reading * 100).toFixed(1) + "%",
        at: [cx + 5, child.y - 11],
      },
    });
  }

  if (lateral) {
    const rowHeights = meters.map(m => expanded && m.measured !== undefined ? 136 : 74);
    root.y = (rowHeights.reduce((a, b) => a + b, 0) - root.height) / 2;
  }
  meters.forEach((m, index) => {
    const split = expanded && m.measured !== undefined;
    const blockHeight = compact && split ? 124 : 62;
    const cx = left + widths[index] / 2;
    const branch: MeterNode = {
      ...m, parent: root, kind: m.measured !== undefined && m.measured < m.reading ? "branch" : "meter",
      width: branchWidth, height: compact ? 60 : 56,
      x: compact ? branchX : cx - branchWidth / 2, y: compact ? top + (blockHeight - 60) / 2 : 143,
    };
    nodes.push(branch);
    connect(branch, root, false);
    if (split && m.equipment && m.measured !== undefined) {
      for (const loss of [false, true]) {
        const child: MeterNode = {
          id: m.id + (loss ? "-loss" : "-device"), label: loss ? `${m.label}损耗差额` : m.equipment,
          reading: loss ? m.reading - m.measured : m.measured, kind: loss ? "loss" : "device", parent: branch,
          x: compact ? detailX : cx + (loss ? 4 : -100), y: compact ? top + (loss ? 66 : 0) : 272,
          width: compact ? branchWidth : 96, height: compact ? 58 : 56,
        };
        nodes.push(child);
        connect(child, branch, true);
      }
    }
    left += widths[index] + gap;
    top += blockHeight + 12;
  });
  return { width, height: compact ? top : expanded ? 342 : 214, nodes, edges };
}

export function EnergyDrawing() {
  const [expanded, setExpanded] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [detail, setDetail] = useState<MeterNode>();
  const viewport = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(viewport);
  const compact = width > 0 && width < 810;
  const scene = energyScene(expanded, compact, compact ? width : 908);
  const controlId = useId();
  return <Card title={<><Workflow/>电力计量拓扑</>}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <CanvasEdgeLegend scene={scene} name={edge => edge.tone === "warning" ? "损耗差额" : "供电流向"}/>
        <span className="inline-flex items-center gap-1"><TriangleAlert size={13} className="text-state-error-fg"/>平衡差异</span>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="outline" size="sm" aria-expanded={expanded} aria-controls={controlId}
          onClick={() => setExpanded(!expanded)}>{expanded ? "收起设备支路" : "展开设备支路"}</Button>
        <Button variant="outline" size="icon" aria-label="缩小" disabled={zoom <= 1} onClick={() => setZoom(zoom - .25)}><Minus/></Button>
        <span className="w-11 text-center text-xs tabular-nums" aria-live="polite">{zoom * 100}%</span>
        <Button variant="outline" size="icon" aria-label="放大" disabled={zoom >= 2} onClick={() => setZoom(zoom + .25)}><Plus/></Button>
        {zoom > 1 && <Button variant="outline" size="sm" onClick={() => setZoom(1)}>适应宽度</Button>}
      </div>
    </div>
    <div data-canvas-viewport ref={viewport} id={controlId} className="overflow-x-auto rounded-[4px] bg-muted/20">
      <div className="mx-auto" style={{width: `${zoom * 100}%`, maxWidth: scene.width * zoom}}>
        <SvgCanvas label="全厂用电计量与损耗分解" scene={scene} fitWidth onActivateNode={setDetail} renderNode={n => {
          const loss = n.kind === "loss";
          const Icon = loss ? Activity : n.kind === "device" ? Wind : n.id === "main" ? Factory : Gauge;
          const tone = loss ? "warning" : n.kind === "branch" ? "error" : "normal";
          return <>
            <CanvasNodeSurface width={n.width} height={n.height} tone={tone} dashed={loss}
              emphasis={n.id === "main" ? "primary" : n.kind === "device" ? "subtle" : "standard"}/>
            <Icon x="8" y="8" size={13} color="var(--foreground)" strokeWidth={1.6}/>
            <text x="26" y="19" fontSize="12">{loss ? "损耗差额" : n.label}</text>
            {n.kind === "branch" && <TriangleAlert x={n.width - 17} y="8" size="11" color="var(--state-error-fg)"/>}
            <text x="8" y={compact && n.parent ? 36 : 43} fontSize="14" fontWeight="650">{n.reading.toLocaleString("en-US")} <tspan fontSize="10" fontWeight="400">kWh</tspan></text>
            {compact && n.parent && <text x="8" y="51" fontSize="11" className="fill-muted-foreground">占上级 {(100 * n.reading / n.parent.reading).toFixed(1)}%</text>}
          </>;
        }}/>
      </div>
    </div>
    <Dialog open={!!detail} onOpenChange={open => { if (!open) setDetail(undefined); }} size="sm" title={detail?.label ?? "计量明细"}>
      {detail && <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm [&_dt]:text-muted-foreground [&_dd]:text-right [&_dd]:tabular-nums">
        <dt>{detail.kind === "loss" ? "未计入设备的用电" : "计量读数"}</dt><dd>{detail.reading.toLocaleString()} kWh</dd>
        {detail.parent && <><dt>上级电表</dt><dd>{detail.parent.label}</dd><dt>占上级用电</dt><dd>{(100 * detail.reading / detail.parent.reading).toFixed(1)}%</dd></>}
        <dt>占全厂用电</dt><dd>{(100 * detail.reading / total).toFixed(1)}%</dd>
      </dl>}
    </Dialog>
  </Card>;
}

export function MeterLedger() {
  const [selected, select] = useState<(typeof meters)[number]>();
  return <section className="space-y-5 p-4 sm:p-6">
    <h1 className="text-2xl font-semibold">分表台账</h1>
    <div className="overflow-auto rounded border bg-card"><table className="w-full whitespace-nowrap text-left text-sm">
      <thead className="bg-muted/40"><tr>{["分表", "读数（kWh）", "下级设备", "操作"].map(label => <th className="p-3" key={label}>{label}</th>)}</tr></thead>
      <tbody>{meters.map(m => <tr key={m.id} className="border-t"><th className="p-3">{m.label}</th><td>{m.reading.toLocaleString()}</td><td>{m.equipment ?? "—"}</td><td className="p-2"><Button size="sm" variant="ghost" onClick={() => select(m)}>核对读数</Button></td></tr>)}</tbody>
    </table></div>
    <Dialog open={!!selected} onOpenChange={open => { if (!open) select(undefined); }} title={selected?.label ?? "分表明细"} size="sm">
      {selected && <dl className="grid grid-cols-2 gap-3 text-sm"><dt>分表读数</dt><dd>{selected.reading.toLocaleString()} kWh</dd><dt>占总表</dt><dd>{(selected.reading / total * 100).toFixed(1)}%</dd>
        {selected.measured !== undefined && <><dt>设备读数</dt><dd>{selected.measured.toLocaleString()} kWh</dd><dt>上下级差额</dt><dd>{(selected.reading - selected.measured).toLocaleString()} kWh</dd></>}
      </dl>}
    </Dialog>
  </section>;
}

export function EnergyOverview({ networkFirst = false }: { networkFirst?: boolean } = {}) {
  const devices = meters.filter(m => m.measured !== undefined);
  const differences = devices.filter(m => m.reading > (m.measured ?? 0));
  const metrics = [
    ["计量点位", 1 + meters.length + devices.length, Gauge],
    ["厂区总表", 1, Factory],
    ["车间分表", meters.length, Workflow],
    ["设备电表", devices.length, Wind],
    ["平衡差异", differences.length, Activity],
  ] as const;
  return <section className="min-w-0 w-full space-y-4 bg-muted/40 p-4 text-foreground">
    <h1 className="text-2xl font-semibold">{networkFirst ? "配电损耗追踪" : "能源流向"}</h1>
    {networkFirst && <EnergyDrawing/>}
    <div style={{display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(125px,1fr))",gap:12}}>
      {metrics.map(([label, value, Icon]) => <StatCard key={label} label={label} value={value} icon={<Icon/>} tone={label === "平衡差异" ? "default" : "running"}/>)}
    </div>
    <Card title={<span className="flex items-center gap-2"><Activity size={18} className="text-muted-foreground"/>计量差额（{differences.length}）</span>}>
      <div style={{display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12}}>
        {differences.map(m => <div key={m.id} className="rounded-[4px] bg-muted/40 p-3">
          <div className="flex items-center gap-2 font-semibold"><Activity size={22} className="text-muted-foreground"/>{m.label}电表</div>
          <p className="mt-2 text-sm text-muted-foreground">上下级差额 <strong className="text-foreground">{(m.reading - (m.measured ?? 0)).toLocaleString("en-US")} kWh</strong></p>
          <ProgressBar className="my-2" label={`${m.label}差额占比`} percent={(1 - (m.measured ?? 0) / m.reading) * 100}
            size="sm" showInfo={false} />
          <p className="text-sm text-muted-foreground">占分表读数 {((1 - (m.measured ?? 0) / m.reading) * 100).toFixed(1)}%</p>
        </div>)}
      </div>
    </Card>
    {!networkFirst && <EnergyDrawing/>}
  </section>;
}

const layout: CanvasScene = {
  width: 480, height: 246,
  nodes: [
    { id: "prep", label: "备料", x: 32, y: 36, width: 108, height: 74 },
    { id: "assembly", label: "装配", x: 186, y: 36, width: 108, height: 74 },
    { id: "pack", label: "包装", x: 340, y: 36, width: 108, height: 74 },
  ],
};

export function StationDrawing() {
  const [raised, setRaised] = useState(false);
  // Project the same floor coordinates and lift equipment along the screen Z axis.
  const floor = raised ? "matrix(.86 .40 -.72 .48 171 18)" : "translate(0 0)";
  function labelAt(x: number, y: number, height = 0) {
    return raised ? [171 + .86 * x - .72 * y, 18 + .40 * x + .48 * y - height] : [x, y];
  }
  function solid(x: number, y: number, w: number, d: number, h: number) {
    const corners = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
    const top = corners.map(([u, v]) => labelAt(u, v, h).join(","));
    const base = corners.map(([u, v]) => labelAt(u, v).join(","));
    return <g stroke="var(--muted-foreground)" strokeWidth=".8">
      {raised && <>
        <polygon points={[top[1], top[2], base[2], base[1]].join(" ")} fill="var(--border)" />
        <polygon points={[top[2], top[3], base[3], base[2]].join(" ")} fill="var(--muted)" />
      </>}
      <polygon points={top.join(" ")} fill="var(--card)" />
    </g>;
  }
  return <div className="min-w-0 w-full max-w-3xl">
    <div className="flex gap-1" role="group" aria-label="空间视角">
      {["平面图", "轴测图"].map((name, i) => <Button key={name} variant="outline" aria-pressed={raised === Boolean(i)}
        className="aria-pressed:bg-muted" onClick={() => setRaised(Boolean(i))}>{name}</Button>)}
    </div>
    <SvgCanvas label={raised ? "工位轴测布局" : "工位平面布局"} scene={{ ...layout, width: raised ? 600 : 480, height: raised ? 334 : 246, nodes: [] }} renderNode={() => null}>
      <g transform={floor}>
        <rect x="12" y="15" width="456" height="208" fill="var(--card)" />
        <path d="M14 122 H466 V161 H89 V220 H46 V161 H14 Z" fill="var(--tier0-highlight-20)" />
        <path d="M14 220 V18 H466 V220 H90 M14 220 H46" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M61 211 V142 H421 m-8 -4 8 4 -8 4" fill="none" stroke="var(--chart-1)" strokeWidth="2" />
      </g>
      {raised && solid(14, 17, 452, 3, 13)}
      {layout.nodes.map(n => {
        const [lx, ly] = labelAt(n.x + n.width / 2, n.y + 68);
        return <g key={n.id}>
          {n.id === "prep" && [0, 32, 64].map(dx => <g key={dx}>{solid(n.x + dx, n.y, 24, 34, 23)}</g>)}
          {n.id === "assembly" && <>{solid(n.x + 8, n.y, 86, 28, 16)}{solid(n.x + 34, n.y + 33, 28, 12, 9)}</>}
          {n.id === "pack" && [0, 20, 40, 60, 80].map(dx => <g key={dx}>{solid(n.x + dx, n.y, 19, 32, 12)}</g>)}
          <text x={lx} y={ly} textAnchor="middle" fontWeight="600">{n.label}</text>
        </g>;
      })}
      <g transform={floor}>
        <rect x="186" y="171" width="108" height="36" fill="var(--tier0-highlight-20)" stroke="var(--chart-1)" strokeDasharray="4 3" />
      </g>
      <text x={labelAt(240, 194)[0]} y={labelAt(240, 194)[1]} textAnchor="middle">质检区</text>
      <text x={labelAt(100, 184)[0]} y={labelAt(100, 184)[1]} fontSize="12">南侧进料</text>
    </SvgCanvas>
  </div>;
}

const process: CanvasScene = {
  width: 460, height: 204,
  nodes: [
    { id: "cut", label: "下料", x: 16, y: 57, width: 108, height: 58 },
    { id: "finish", label: "精加工", x: 176, y: 57, width: 108, height: 58 },
    { id: "check", label: "检验", x: 336, y: 57, width: 108, height: 58 },
  ],
  edges: [
    { id: "cut-finish", from: { node: "cut", anchor: "right" }, to: { node: "finish", anchor: "left" }, tone: "accent", arrow: true },
    { id: "finish-check", from: { node: "finish", anchor: "right" }, to: { node: "check", anchor: "left" }, tone: "accent", arrow: true },
    { id: "rework", from: { node: "check", anchor: "bottom" }, to: { node: "finish", anchor: "bottom" },
      via: [[390, 152], [230, 152]], tone: "accent", arrow: true, dashed: true, label: { at: [273, 177], text: "返工 · 2 件" } },
  ],
};

export function ProcessDrawing() {
  const [selected, setSelected] = useState<CanvasNode>(process.nodes[0]);
  const details: Record<string, string> = { cut: "已完成 · 120 件", finish: "待返工 · 2 件", check: "已检验 · 120 件" };
  return <div className="w-full max-w-md">
    <SvgCanvas label="批次 B-17 工序流转" scene={process} onActivateNode={setSelected} renderNode={n => <>
      <rect width={n.width} height={n.height} fill={selected.id === n.id ? "var(--tier0-highlight-20)" : "var(--card)"} stroke="var(--chart-1)" />
      <path d="M1 1 H107" stroke="var(--chart-1)" strokeWidth={selected.id === n.id ? 4 : 1} />
      <text x="12" y="24" fontWeight="600">{n.label}</text>
      <text x="12" y="45" fontSize="12" className="fill-muted-foreground">{details[n.id]}</text>
    </>}>
      <text x="16" y="32" fontWeight="600">批次 B-17</text>
    </SvgCanvas>
    <p aria-live="polite">B-17 · {selected.label} · {details[selected.id]}</p>
  </div>;
}

export function LetterDrawing() {
  return <SvgCanvas label="折带字母 M" scene={{ width: 320, height: 160, nodes: [] }} renderNode={() => null}>
    <path d="M66 128 V30 H88 L160 96 L232 30 H254 V128 H230 V64 L160 127 L90 64 V128 Z" fill="currentColor" />
  </SvgCanvas>;
}

const architectureNodes = [
  { id: "operator", label: "操作终端", icon: Monitor, x: 30, y: 68 },
  { id: "gateway", label: "边缘网关", icon: RadioTower, x: 30, y: 166 },
  { id: "hub", label: "事件服务", icon: Workflow, x: 238, y: 117 },
  { id: "stream", label: "实时订阅", icon: Activity, x: 446, y: 68 },
  { id: "store", label: "历史存储", icon: Database, x: 446, y: 166 },
].map(node => ({ ...node, width: 136, height: 54 }));

const architecture: CanvasScene<typeof architectureNodes[number]> = {
  width: 612, height: 252, nodes: architectureNodes,
  edges: [
    ...architectureNodes.slice(0, 2).map(n => ({
      id: n.id + "-hub", from: { node: n.id, anchor: "right" as const }, to: { node: "hub", anchor: "left" as const },
      via: [[202, n.y + 27], [202, 144]] as const, tone: "accent" as const, arrow: true,
    })),
    ...architectureNodes.slice(3).map(n => ({
      id: "hub-" + n.id, from: { node: "hub", anchor: "right" as const }, to: { node: n.id, anchor: "left" as const },
      via: [[410, 144], [410, n.y + 27]] as const, tone: "accent" as const, arrow: true,
    })),
  ],
};

export function ArchitectureDrawing() {
  type Positions = Record<string, { x: number; y: number }>;
  const [saved, save] = useLocalData<Positions>("gallery.architecture.positions.v1", {});
  const [draft, setDraft] = useState<Positions | null>(null);
  const nodes = architectureNodes.map(n => ({ ...n, ...(draft ?? saved)[n.id] }));
  const positions = new Map(nodes.map(n => [n.id, n]));
  const scene = { ...architecture, nodes, edges: architecture.edges?.map(edge => {
    const from = positions.get(edge.from.node)!;
    const to = positions.get(edge.to.node)!;
    const bend = (from.x + from.width + to.x) / 2;
    return { ...edge, via: [[bend, from.y + from.height / 2], [bend, to.y + to.height / 2]] as const };
  }) };
  const renderNode = (n: typeof nodes[number]) => {
    const Icon = n.icon;
    const neutral = n.id === "operator" || n.id === "gateway";
    const inset = 14;
    const iconSize = 20;
    const gap = 10;
    const ink = "var(--foreground)";
    return <>
      <rect width={n.width} height={n.height} rx="1"
        fill="var(--card)"
        stroke={neutral ? "var(--muted-foreground)" : "var(--chart-1)"} />
      <Icon x={inset} y={(n.height - iconSize) / 2} size={iconSize} strokeWidth={1.6}
        color={neutral ? "var(--muted-foreground)" : "var(--chart-1)"} />
      <text x={inset + iconSize + gap} y={n.height / 2} dominantBaseline="central" fill={ink} fontWeight="600">{n.label}</text>
    </>;
  };
  const backdrop = <>
    <rect x="12" y="14" width="172" height="224" rx="1" className="fill-muted" />
    <rect x="220" y="14" width="380" height="224" rx="1" fill="var(--tier0-highlight-20)" />
    <text x="30" y="44" fontWeight="600">现场接入</text>
    <text x="238" y="44" fontWeight="600">事件处理</text>
  </>;
  return <div className="min-w-0 space-y-2">
    <div className="flex items-center justify-end gap-2">
      {draft ? <>
        <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>取消</Button>
        <Button size="sm" onClick={() => { if (save(draft)) setDraft(null); }}>保存布局</Button>
      </> : <Button size="sm" variant="outline" onClick={() => setDraft(saved)}>编辑布局</Button>}
    </div>
    {draft ? <CanvasLayoutEditor label="编辑边缘事件架构" scene={scene} renderNode={renderNode}
      onMove={(id, x, y) => setDraft(prev => ({ ...prev, [id]: { x, y } }))}>{backdrop}</CanvasLayoutEditor>
      : <SvgCanvas label="边缘事件架构" scene={scene} renderNode={renderNode}>{backdrop}</SvgCanvas>}
  </div>;
}
