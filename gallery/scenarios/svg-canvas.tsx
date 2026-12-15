import { RecordDetails } from "@/components/ui/record-summary";
import { DataTable } from "@/components/data/table-layout";
import { AxonometricBlock as Block, AxonometricModule, AxonometricLabel } from "@/components/visualization/axonometric";
import { ResponsivePage } from "@/components/ui/responsive-page";
import { PageHeader } from "@/components/ui/page-header";
import { CanvasLayoutEditor } from "@/components/visualization/canvas-layout-editor";
import { useLocalData } from "./local-data";
import { Segmented } from "@/components/kit/ui/segmented";
import { StatCard } from "@/components/ui/stat-card";
import { ProcessFlow } from "@/components/visualization/process-flow";
import { CanvasMetricNode } from "@/components/visualization/canvas-metric-node";
import { branchLayout } from "@/components/visualization/branch-layout";
import { CanvasControls, ZoomControls } from "@/components/ui/zoom-controls";
import { Activity, ChevronsDownUp, ChevronsUpDown, Cog, Database, Factory, Gauge, Monitor, Scissors, ScanLine, RadioTower, Workflow, Wind } from "lucide-react";
import { useId, useRef, useState } from "react";
import { CanvasEdgeLegend, SvgCanvas, type CanvasScene } from "@/components/visualization/svg-canvas";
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
type Reading = {
  id: string;
  label: string;
  reading: number;
  kind: "meter" | "loss" | "device";
  parent?: Reading;
};
const rootMeter: Reading = {id:"main",label:"全厂用电总表",reading:total,kind:"meter"};
const meterBranches = meters.map(meter => {
  const node: Reading = { ...meter, kind: "meter", parent: rootMeter };
  const children: Reading[] = meter.measured != null && meter.equipment ? [
    {id: meter.id+"-device", label: meter.equipment, reading: meter.measured, kind: "device", parent: node},
    {id: meter.id+"-loss", label: meter.label+"损耗差额", reading: meter.reading-meter.measured, kind: "loss", parent: node},
  ] : [];
  return {node, children};
});

function branchId(node?: Reading) {
  if (!node?.parent) return;
  return node.kind === "meter" ? node.id : node.parent.id;
}

export function EnergyDrawing({ active, inspect }: { active?: string; inspect?: (id?: string) => void } = {}) {
  const [expanded, setExpanded] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [detail, setDetail] = useState<Reading>();
  const [local, setLocal] = useState<string>();
  const viewport = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(viewport);
  const controlId = useId();
  const scene = branchLayout<Reading>(Math.min(900, width || 650), rootMeter,
    expanded ? meterBranches : meterBranches.map(({node}) => ({node})),
    node => node.kind === "loss" ? {tone: "warning", dashed: true} : {tone: "accent"});
  const branch = active ?? local;
  const highlighted = branch
    ? new Set(scene.nodes.filter(n => !n.parent || branchId(n) === branch).map(n => n.id))
    : undefined;
  function setScale(next: number) {
    const el = viewport.current;
    const center = el ? (el.scrollLeft + el.clientWidth / 2) / zoom : 0;
    setZoom(next);
    if (el) requestAnimationFrame(() => {
      el.scrollLeft = next === 1 ? 0 : center * next - el.clientWidth / 2;
    });
  }
  return <Card title={<><Workflow/>电力计量拓扑</>} actions={
    <CanvasControls>
      <Button variant="outline" size="sm" aria-expanded={expanded} aria-controls={controlId}
        onClick={() => setExpanded(!expanded)}>
        {expanded ? <ChevronsDownUp/> : <ChevronsUpDown/>}
        {expanded ? "收起设备支路" : "展开设备支路"}
      </Button>
      <ZoomControls controls={controlId} value={zoom} inlineReset onChange={setScale}/>
    </CanvasControls>
  }>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
      <CanvasEdgeLegend scene={scene} name={edge => edge.tone === "warning" ? "计量差额" : "供电流向"}/>
      <span>占上级用电比例</span>
    </div>
    <div data-canvas-viewport ref={viewport} id={controlId} className="tier0-diagram overflow-x-auto">
      <div className="mx-auto" style={{width: scene.width*zoom}}>
        <SvgCanvas label="全厂用电计量与损耗分解" scene={scene}
          description={scene.nodes.map(n => n.label + " " + n.reading + " kWh").join("，")}
          highlightedNodes={highlighted}
          onInspectNode={n => (inspect ?? setLocal)(branchId(n))}
          onActivateNode={setDetail} renderNode={n => (
          <CanvasMetricNode width={n.width} height={n.height} primary={!n.parent}
            tone={n.kind === "loss" ? "warning" : "normal"}
            label={n.kind === "loss" ? "损耗差额" : n.label}
            icon={!n.parent ? Factory : n.kind === "device" ? (n.label === "空压机" ? Wind : Cog) : n.kind === "loss" ? Activity : Gauge}
            value={n.reading.toLocaleString("zh-CN")} unit="kWh"
            share={n.parent?.reading ? n.reading / n.parent.reading * 100 : undefined}/>
        )}/>
      </div>
    </div>
    <Dialog open={!!detail} onOpenChange={open => { if (!open) setDetail(undefined); }} size="sm" title={detail?.label ?? "计量明细"}>
      {detail && <RecordDetails items={[
        { label: detail.kind === "loss" ? "未计入设备的用电" : "计量读数", value: detail.reading.toLocaleString() + " kWh" },
        ...(detail.parent ? [
          { label: "上级电表", value: detail.parent.label },
          { label: "占上级用电", value: (100 * detail.reading / detail.parent.reading).toFixed(1) + "%" },
        ] : []),
        { label: "占全厂用电", value: (100 * detail.reading / total).toFixed(1) + "%" },
      ]} />}
    </Dialog>
  </Card>;
}

type Meter = (typeof meters)[number];

function meterGap(meter: Meter) {
  return meter.measured === undefined ? undefined : meter.reading - meter.measured;
}

const differences = meters
  .filter((meter) => (meterGap(meter) ?? 0) > 0)
  .sort((a, b) => meterGap(b)! - meterGap(a)!);

function MeterDetails({ meter, close }: { meter?: Meter; close: () => void }) {
  return (
    <Dialog open={!!meter} onOpenChange={(open) => { if (!open) close(); }} title={meter?.label ?? "分表明细"} size="sm">
      {meter && <RecordDetails items={[
        { label: "分表读数", value: meter.reading.toLocaleString() + " kWh" },
        { label: "占总表", value: (meter.reading / total * 100).toFixed(1) + "%" },
        ...(meter.measured !== undefined ? [
          { label: meter.equipment ?? "下级设备", value: meter.measured.toLocaleString() + " kWh" },
          { label: "上下级差额", value: meterGap(meter)?.toLocaleString() + " kWh" },
        ] : []),
      ]} />}
    </Dialog>
  );
}

export function MeterLedger() {
  const [selected, select] = useState<Meter>();
  const [scope, setScope] = useState("全部分表");
  const rows = scope === "全部分表" ? meters : differences;
  return (
    <ResponsivePage>
      <PageHeader title="分表台账" />
      <Segmented aria-label="分表范围" value={scope} options={["全部分表", "仅看差额"]} onChange={setScope} />
      <DataTable aria-label="分表台账" className="whitespace-nowrap text-sm">
        <thead><tr>
          <th>分表</th><th className="text-right">读数（kWh）</th><th>下级设备</th>
          <th className="text-right">差额（kWh）</th><th>操作</th>
        </tr></thead>
        <tbody>{rows.map((meter) => (
          <tr key={meter.id} className="border-t">
            <th scope="row" className="text-sm">{meter.label}</th>
            <td className="text-right tabular-nums">{meter.reading.toLocaleString()}</td>
            <td>{meter.equipment ?? "—"}</td>
            <td className="text-right tabular-nums">{meterGap(meter)?.toLocaleString() ?? "—"}</td>
            <td><Button size="sm" variant="outline" aria-label={"核对读数 · " + meter.label} onClick={() => select(meter)}>核对读数</Button></td>
          </tr>
        ))}</tbody>
      </DataTable>
      <MeterDetails meter={selected} close={() => select(undefined)} />
    </ResponsivePage>
  );
}

export function EnergyOverview({ networkFirst = false }: { networkFirst?: boolean } = {}) {
  const [selected, select] = useState<Meter>();
  const [active, inspect] = useState<string>();
  const devices = meters.filter((meter) => meter.measured !== undefined);
  const pointCount = 1 + meters.length + devices.length;
  const gapTotal = differences.reduce((sum, meter) => sum + meterGap(meter)!, 0);
  const ranking = (
    <Card title="计量差额">
      <div className="grid divide-y @[40rem]:@max-[960px]:gap-x-6 @[40rem]:@max-[960px]:grid-cols-3 @[40rem]:@max-[960px]:divide-y-0">
        {differences.map((meter) => {
          const gap = meterGap(meter)!;
          const ratio = gap / meter.reading * 100;
          return (
            <div key={meter.id} onPointerEnter={e => { if (e.pointerType !== "touch") inspect(meter.id); }} onPointerLeave={() => inspect(undefined)}
              onFocus={() => inspect(meter.id)} onBlur={() => inspect(undefined)}
              className={"-mx-2 grid items-center gap-2 px-2 py-3 transition-colors first:pt-0 last:pb-0 @[40rem]:@max-[960px]:py-0 max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:gap-y-1 " + (active === meter.id ? "bg-muted/70" : "")}>
              <div className="flex flex-wrap items-center justify-between gap-2 max-sm:contents">
                <strong className="font-semibold max-sm:text-[length:var(--tier0-text-label-size)]">{meter.label}</strong>
                <Button size="sm" variant="outline" className="max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1"
                  aria-label={"核对读数 · " + meter.label} onClick={() => select(meter)}>核对读数</Button>
              </div>
              <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm tabular-nums max-sm:justify-start max-sm:text-xs">
                <span><strong className="text-lg tracking-tight">{gap.toLocaleString()}</strong> kWh</span>
                <span className="text-muted-foreground">占分表 {ratio.toFixed(1)}%</span>
              </p>
              <div className="col-span-full mt-1"><ProgressBar label={meter.label + "差额占比"} percent={ratio} size="sm" showInfo={false} /></div>
            </div>
          );
        })}
      </div>
    </Card>
  );
  return (
    <ResponsivePage className="@container">
      <PageHeader title={networkFirst ? "配电损耗追踪" : "能源流向"} />
      <div data-metrics="grouped" className="grid">
        <StatCard accent="blue" label="厂区总表" value={total} unit="kWh" icon={<Factory />} />
        <StatCard accent="violet" label="计量点位" value={pointCount} unit="个" icon={<Gauge />} />
        <StatCard accent="teal" label="差额支路" value={differences.length} unit="条" icon={<Workflow />} />
        <StatCard accent="brand" label="已测支路差额" value={gapTotal} unit="kWh" icon={<Activity />} />
      </div>
      <div className={networkFirst ? "grid items-start gap-3 @[960px]:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]" : "grid gap-3 sm:gap-4"}>
        {networkFirst ? <EnergyDrawing active={active} inspect={inspect}/> : ranking}
        {networkFirst ? ranking : <EnergyDrawing active={active} inspect={inspect}/>}
      </div>
      <MeterDetails meter={selected} close={() => select(undefined)} />
    </ResponsivePage>
  );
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
  const [projection, setProjection] = useState("轴测图");
  const raised = projection === "轴测图";
  const height = raised ? 1 : 0;
  const [selected, select] = useState("assembly");
  const project = (x: number, y: number) => (raised ? [201 + 0.82 * (x - y), 60 + 0.43 * (x + y)] : [x, y]);
  const scene = { ...layout, width: raised ? 632 : 480, height: raised ? 372 : 246, nodes: [] };
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <Segmented
          aria-label="空间视角"
          options={["轴测图", "平面图"]}
          value={projection}
          onChange={setProjection}
        />
        <Segmented
          aria-label="当前工位"
          options={layout.nodes.map((n) => ({ value: n.id, label: n.label }))}
          value={selected}
          onChange={select}
        />
      </div>
      <div className="overflow-hidden rounded-xl bg-[var(--ax-canvas)] [&_svg]:min-w-0">
        <SvgCanvas
          label={raised ? "工位轴测布局" : "工位平面布局"}
          interactiveContent
          fitWidth
          scene={scene}
          renderNode={() => null}
        >
          <g transform={raised ? "matrix(.82 .43 -.82 .43 201 60)" : undefined}>
            <Block x={12} y={15} width={456} depth={208} height={12 * height} radius={12}>
              <rect x={10} y={10} width={436} height={188} rx={7} stroke="var(--ax-line)" fill="none" />
              <path
                d="M53 195V133H399m-9 -5 9 5 -9 5"
                fill="none"
                stroke="var(--tier0-brand)"
                strokeWidth="1.6"
                strokeDasharray="6 4"
              />
              <Block x={164} y={153} width={124} depth={38} height={5 * height} radius={6}>
                <rect
                  x={3}
                  y={3}
                  width={118}
                  height={32}
                  rx={5}
                  fill="var(--tier0-highlight-20)"
                  stroke="var(--tier0-brand)"
                  strokeDasharray="4 3"
                />
              </Block>
              {[0, 1, 2].map((k) => (
                <Block
                  key={k}
                  x={370 - 8 * k * height}
                  y={160 - 8 * k * height}
                  width={27}
                  depth={25}
                  height={6 * height}
                />
              ))}
            </Block>
            <g transform={`translate(${-12 * height} ${-12 * height})`}>
              <Block x={29} y={34} width={422} depth={80} height={8 * height} radius={8} />
              {layout.nodes.map((n) => (
                <g
                  key={n.id}
                  role="button"
                  aria-pressed={selected === n.id}
                  aria-label={n.label}
                  tabIndex={0}
                  onClick={() => select(n.id)}
                  onKeyDown={(e) => {
                    if (e.key === " " || e.key === "Enter") {
                      e.preventDefault();
                      select(n.id);
                    }
                  }}
                  className="cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {[0, 1, 2].map((i) => (
                    <g key={i}>
                      <path d={`M${n.x + 27 + i * 24} 114v31`} stroke="var(--ax-line)" strokeDasharray="4 3" />
                      <Block
                        x={n.x + 22 + i * 24}
                        y={125}
                        width={10}
                        depth={10}
                        height={8 * height}
                        radius={2}
                      />
                    </g>
                  ))}
                  <AxonometricModule
                    x={n.x + 6 - 8 * height}
                    y={48 - 8 * height}
                    width={96}
                    depth={52}
                    height={26 * height}
                    active={selected === n.id}
                  />
                </g>
              ))}
            </g>
          </g>
          {layout.nodes.map((n) => {
            const active = selected === n.id;
            const [x, y] = project(n.x + 54, 74);
            return (
              <AxonometricLabel
                key={n.id}
                text={n.label}
                active={active}
                size={raised ? 16 : 14}
                x={x}
                y={raised ? y - (active ? 106 : 87) : y}
              />
            );
          })}
          <text
            x={project(238, 187)[0]}
            y={project(238, 187)[1] - 14 * height}
            textAnchor="middle"
            fontWeight="600"
            fill="var(--foreground)"
          >
            质检区
          </text>
          <text
            x={project(108, 186)[0]}
            y={project(108, 186)[1] - 10 * height}
            textAnchor="middle"
            fontSize="12"
          >
            南侧进料
          </text>
        </SvgCanvas>
      </div>
    </div>
  );
}

const processSteps = [
  { id: "cut", label: "下料", icon: Scissors, value:"120", unit:"件", status:"已完成" },
  { id: "finish", label: "精加工", icon: Cog, value:"2", unit:"件", status:"待返工" },
  { id: "check", label: "检验", icon: ScanLine, value:"120", unit:"件", status:"已检验" },
];

export function ProcessDrawing() {
  const [selected, setSelected] = useState("cut");
  const step = processSteps.find(s => s.id === selected)!;
  return <div className="w-full max-w-md space-y-3">
    <ProcessFlow label="批次 B-17 工序流转" steps={processSteps} selected={selected} onSelect={setSelected}
      returnPath={{ from:"check", to:"finish", active:true, label:"返工 · 2 件" }}/>
    <p aria-live="polite">B-17 · {step.label} · {step.status} · {step.value} {step.unit}</p>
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
