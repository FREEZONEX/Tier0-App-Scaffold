import { Boxes, Factory, Gauge, PencilRuler, ScanLine, Wrench, Wind } from "lucide-react";
import { useState } from "react";
import { CanvasLayoutEditor } from "@/components/visualization/canvas-layout-editor";
import { useLocalData } from "./local-data";
import { Button } from "@/components/ui/button";
import { patchCanvasScene, type Point } from "@/components/visualization/canvas-scene";
import { CanvasNodeSurface } from "@/components/visualization/canvas-node-surface";
import { Dialog } from "@/components/overlays/dialog";
import { CanvasEdgeLegend, SvgCanvas, type CanvasEdge, type CanvasNode, type CanvasScene } from "@/components/visualization/svg-canvas";

type Meter = CanvasNode & { reading: number };
const meterWidth = 144;
const meterHeight = 60;
const meter = (id: string, label: string, x: number, y: number, reading: number): Meter =>
  ({ id, label, x, y, width: meterWidth, height: meterHeight, reading });

const initial: CanvasScene<Meter> = {
  width: 348, height: 207,
  nodes: [
    meter("plant", "全厂用电总表", 102, 8, 18420),
    meter("workshop-1", "一车间电表", 12, 132, 10420),
    meter("workshop-2", "二车间电表", 192, 132, 8000),
  ],
  edges: [
    { id: "supply-1", from: { node: "plant", anchor: "bottom" }, to: { node: "workshop-1", anchor: "top" }, routing: "orthogonal", tone: "accent", arrow: true },
    { id: "supply-2", from: { node: "plant", anchor: "bottom" }, to: { node: "workshop-2", anchor: "top" }, routing: "orthogonal", tone: "accent", arrow: true },
  ],
};

const lossEdge: CanvasEdge = {
  id: "supply-compressor", from: { node: "workshop-1", anchor: "bottom" }, to: { node: "compressor", anchor: "top" },
  arrow: true, dashed: true, tone: "danger", label: { text: "损耗偏高", at: [94, 229] },
};
const revised = {
  ...patchCanvasScene(initial, {
    nodes: { put: [meter("compressor", "空压机", 12, 254, 3160)] },
    edges: { put: [lossEdge] },
  }),
  height: 326,
};

export function MeterTopology({ revisedView = false }: { revisedView?: boolean }) {
  const [showCompressor, setShowCompressor] = useState(revisedView);
  const [detail, setDetail] = useState<Meter>();
  const drawing = showCompressor ? revised : initial;
  const [positions, savePositions] = useLocalData<Record<string, { x: number; y: number }>>("gallery.meter-topology.positions.v1", {});
  const [tagOffsets, saveTagOffsets] = useLocalData<Record<string, Point>>("gallery.meter-topology.tags.v1", {});
  const placed = drawing.nodes.map(node => {
    const pos = positions[node.id];
    return pos ? { ...node, x: pos.x, y: Math.min(pos.y, drawing.height - node.height) } : node;
  });
  const nodes = new Map(placed.map(node => [node.id, node]));
  const scene = { ...drawing, nodes: placed, edges: drawing.edges?.map(edge => {
    const parent = nodes.get(edge.from.node)!;
    const child = nodes.get(edge.to.node)!;
    return { ...edge, label: edge.label && { ...edge.label, at: [child.x + child.width / 2 + 10, (parent.y + parent.height + child.y) / 2 + 6] as const }, flow: true, tag: edge.label || !parent.reading ? undefined :
      { offset: tagOffsets[edge.id], text: (child.reading / parent.reading * 100).toFixed(1) + "%" } };
  }) };
  const readings = scene.nodes.map(n => `${n.label} ${n.reading.toLocaleString("zh-CN")} kWh`).join("，");
  const description = `${readings}。总表向两个车间供电。${showCompressor ? "一车间通往空压机的支路损耗偏高。" : ""}`;
  function switchRevision() {
    const next = !showCompressor;
    const sample = next ? "MeterTopologyRevised" : "MeterTopologyInitial";
    const url = new URL(window.location.href);
    url.searchParams.set("sample", sample);
    setShowCompressor(next);
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    window.history.replaceState(window.history.state, "", url);
    if (window.parent !== window) {
      window.parent.postMessage({ type: "gallery-sample-revision", sample }, url.origin);
    }
  }
  return <div className="mx-auto w-full max-w-[30rem]">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <CanvasEdgeLegend scene={scene} name={edge => edge.label?.text ?? "供电流向"}/>
      <Button type="button" size="sm" variant="outline" onClick={switchRevision}>
        {showCompressor ? "查看初稿" : "追加空压机"}
      </Button>
    </div>
    <CanvasLayoutEditor onMove={(id, x, y) => savePositions(prev => ({ ...prev, [id]: { x, y } }))}
      onMoveEdgeTag={(id, offset) => saveTagOffsets(prev => ({ ...prev, [id]: offset }))}
      label="车间用电拓扑" description={description} scene={scene} onActivateNode={setDetail} fitWidth renderNode={node => {
      const Icon = node.id === "plant" ? Factory : node.id === "compressor" ? Wind : Gauge;
      return <>
        <CanvasNodeSurface width={node.width} height={node.height} emphasis={node.id === "plant" ? "primary" : "subtle"} />
        <Icon x={11} y={10} width={15} height={15} aria-hidden="true" />
        <text x={32} y={22} fontSize={13}>{node.label}</text>
        <text x={11} y={46} fontSize={17} fontWeight={650}>
          {node.reading.toLocaleString("zh-CN")}<tspan dx={4} fontSize={11} fontWeight={400}>kWh</tspan>
        </text>
      </>;
    }}/>
    <Dialog title={detail?.label ?? "计量明细"} open={!!detail} size="sm" onOpenChange={open => { if (!open) setDetail(undefined); }}>
      {detail && <div className="space-y-2"><strong>{detail.reading.toLocaleString("zh-CN")} kWh</strong>
        {(scene.edges ?? []).filter(edge => edge.from.node === detail.id || edge.to.node === detail.id).map(edge => {
          const downstream = edge.from.node === detail.id;
          const peer = scene.nodes.find(node => node.id === (downstream ? edge.to.node : edge.from.node));
          return <p key={edge.id}>{downstream ? "下游" : "上游"} · {peer?.label} {peer?.reading.toLocaleString("zh-CN")} kWh {edge.label?.text}</p>;
        })}
      </div>}
    </Dialog>
  </div>;
}

const workcellIcons = { prepare: Boxes, assemble: Wrench, pack: ScanLine, "qc-area": PencilRuler };
const layout: CanvasScene<CanvasNode & { id: keyof typeof workcellIcons }> = {
  width: 348, height: 207,
  nodes: [
    { id: "prepare", label: "备料工位", x: 12, y: 32, width: 96, height: 62 },
    { id: "assemble", label: "装配工位", x: 126, y: 32, width: 96, height: 62 },
    { id: "pack", label: "包装工位", x: 240, y: 32, width: 96, height: 62 },
    { id: "qc-area", label: "质检区", x: 126, y: 132, width: 96, height: 58 },
  ],
  annotations: [{ id: "qc-note", text: "留样台在东侧", at: [235, 163] }],
};

export function WorkcellLayout() {
  return <div className="mx-auto w-full max-w-[30rem]">
    <SvgCanvas label="装配产线工位布局" description="从左到右依次为备料、装配、包装工位。质检区位于装配工位下方，留样台在质检区东侧。" scene={layout} fitWidth renderNode={node => {
      const quality = node.id === "qc-area";
      const Icon = workcellIcons[node.id];
      return <>
        <rect width={node.width} height={node.height} rx={2} stroke={quality ? "var(--chart-1)" : "var(--muted-foreground)"}
          fill={quality ? "var(--tier0-highlight-20)" : "var(--card)"} strokeDasharray={quality ? "4 3" : undefined} />
        <Icon x={node.width / 2 - 9} y={10} width={18} height={18} aria-hidden="true" />
        <text x={node.width / 2} y={46} textAnchor="middle" fontWeight={600}>{node.label}</text>
      </>;
    }}>
      <path d="M5 12 H343 M5 114 H343" stroke="var(--border)" fill="none" />
    </SvgCanvas>
  </div>;
}
