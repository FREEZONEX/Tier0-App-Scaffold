import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DndProvider, useDrag, useDragLayer, useDrop } from "react-dnd";
import { TouchBackend } from "react-dnd-touch-backend";
import type { Point } from "./canvas-scene";
import { SvgCanvas, type CanvasEdge, type CanvasNode, type CanvasScene } from "./svg-canvas";

const portSides = ["top", "bottom"] as const;
type Port = { nodeId: string; side: typeof portSides[number] };

type Move = (id: string, x: number, y: number) => void;
interface EditorProps<N extends CanvasNode> {
  scene: CanvasScene<N>;
  label: string;
  renderNode: (node: N) => ReactNode;
  onMove: Move;
  onActivateNode?: (node: N) => void;
  description?: string;
  fitWidth?: boolean;
  onConnect?: (fromId: string, toId: string) => void;
  onMoveEdgeTag?: (edgeId: string, offset: Point) => void;
  onActivateEdge?: (edge: CanvasEdge) => void;
  selectedEdgeId?: string;
  onClearEdgeSelection?: () => void;
  children?: ReactNode;
}

interface Grab { id: string; x: number; y: number; svg: SVGSVGElement }
const backendOptions = { enableMouseEvents: true, touchSlop: 4 };

function Handle({ node, kind, move, activate, children }: {
  node: CanvasNode; kind: string; move: Move; activate?: () => void; children: ReactNode;
}) {
  const element = useRef<SVGGElement>(null);
  const dragged = useRef(false);
  const [, drag] = useDrag(() => ({
    type: kind,
    item: (): Grab => {
      dragged.current = true;
      return { id: node.id, x: node.x, y: node.y, svg: element.current!.ownerSVGElement! };
    },
  }), [kind, node.id, node.x, node.y]);
  const arrows: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  };
  return <g ref={el => { element.current = el; drag(el); }} role="button" tabIndex={0}
    aria-label={node.label} aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown" className="canvas-node-control cursor-grab touch-none select-none focus-visible:outline-ring active:cursor-grabbing"
    onPointerDown={() => { dragged.current = false; }}
    onClick={() => { if (!dragged.current) activate?.(); }}
    onKeyDown={event => {
      if (activate && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        if (!event.repeat) activate();
        return;
      }
      const delta = arrows[event.key];
      if (!delta) return;
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      move(node.id, node.x + delta[0] * step, node.y + delta[1] * step);
    }}>
    <rect width={node.width} height={node.height} fill="transparent"/>{children}
  </g>;
}

function Editor<N extends CanvasNode>({ scene, label, description, fitWidth, renderNode, onActivateNode, onMove, onConnect, onMoveEdgeTag, onActivateEdge, selectedEdgeId, onClearEdgeSelection, children }: EditorProps<N>) {
  const kind = useId();
  const surface = useRef<HTMLDivElement>(null);
  const portsEnabled = !!onConnect;
  useEffect(() => {
    const host = surface.current;
    if (!host || !portsEnabled) return;
    // SVG groups do not consistently suppress native touch panning on their hit areas.
    const keepPortGesture = (event: TouchEvent) => {
      if (event.cancelable && event.target instanceof Element && event.target.closest("[data-port-side]")) event.preventDefault();
    };
    host.addEventListener("touchstart", keepPortGesture, { passive: false });
    return () => host.removeEventListener("touchstart", keepPortGesture);
  }, [portsEnabled]);
  const [sourcePort, setSourcePort] = useState<Port>();
  const [pointer, setPointer] = useState<{ x: number; y: number }>();
  const start = scene.nodes.find(node => node.id === sourcePort?.nodeId);
  function finish(target?: Port) {
    if (sourcePort && target && sourcePort.nodeId !== target.nodeId && sourcePort.side !== target.side) {
      if (sourcePort.side === "bottom") onConnect?.(sourcePort.nodeId, target.nodeId);
      else onConnect?.(target.nodeId, sourcePort.nodeId);
    }
    setSourcePort(undefined);
    setPointer(undefined);
  }
  function bounded(node: CanvasNode, x: number, y: number) {
    return { x: Math.max(0, Math.min(scene.width - node.width, Math.round(x))),
      y: Math.max(0, Math.min(scene.height - node.height, Math.round(y))) };
  }
  function move(id: string, x: number, y: number) {
    const node = scene.nodes.find(n => n.id === id);
    if (!node) return;
    const position = bounded(node, x, y);
    onMove(id, position.x, position.y);
  }
  const drag = useDragLayer(monitor => ({
    item: monitor.getItemType() === kind ? monitor.getItem<Grab>() : null,
    delta: monitor.getDifferenceFromInitialOffset(),
  }));
  const matrix = drag.item?.svg.getScreenCTM();
  const preview = drag.item && drag.delta && matrix ? {
    ...scene, nodes: scene.nodes.map(node => node.id === drag.item?.id ? {
      ...node, ...bounded(node, drag.item.x + drag.delta!.x / matrix.a, drag.item.y + drag.delta!.y / matrix.d),
    } : node),
  } : scene;
  const [, drop] = useDrop<Grab>(() => ({
    accept: kind,
    drop(item, monitor) {
      const delta = monitor.getDifferenceFromInitialOffset();
      const matrix = item.svg.getScreenCTM();
      if (delta && matrix) move(item.id, item.x + delta.x / matrix.a, item.y + delta.y / matrix.d);
    },
  }), [kind, scene, onMove]);
  return <div ref={el => { surface.current = el; drop(el); }} onKeyDown={e => { if (e.key === "Escape") finish(); }}
    onPointerCancel={() => finish()}
    onPointerMove={e => {
      if (!start) return;
      const matrix = e.currentTarget.querySelector<SVGSVGElement>("svg[viewBox]")?.getScreenCTM();
      if (matrix) setPointer(new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()));
    }}
    onPointerUp={e => {
      if (!sourcePort) return;
      const hit = e.currentTarget.ownerDocument.elementFromPoint(e.clientX, e.clientY);
      const target = hit?.closest("[data-node-id]");
      const nodeId = target?.getAttribute("data-node-id");
      if (!target || !nodeId || !e.currentTarget.contains(target)) { finish(); return; }
      if (nodeId === sourcePort.nodeId) return;
      const side = hit?.closest("[data-port-side]")?.getAttribute("data-port-side");
      // Dropping on the node body connects to the complementary port.
      finish({ nodeId, side: side === "top" || side === "bottom" ? side : sourcePort.side === "bottom" ? "top" : "bottom" });
    }}>
    <SvgCanvas label={label} description={description} fitWidth={fitWidth} scene={preview} interactiveContent onMoveEdgeTag={onMoveEdgeTag} onActivateEdge={onActivateEdge} selectedEdgeId={selectedEdgeId}
      onClearEdgeSelection={onClearEdgeSelection}
      renderNode={node => <>
        <Handle node={node} kind={kind} move={move} activate={onActivateNode && (() => onActivateNode(node))}>{renderNode(node)}</Handle>
        {onConnect && portSides.map(side => {
          const port = { nodeId: node.id, side };
          const active = sourcePort?.nodeId === node.id && sourcePort.side === side;
          const name = node.label + (side === "top" ? " · 顶部输入点" : " · 底部输出点");
          return <g key={side} data-port-side={side} role="button" tabIndex={0} aria-label={name} aria-pressed={active}
            className="cursor-crosshair touch-none" transform={`translate(${node.width / 2} ${side === "top" ? 0 : node.height})`}
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0) return;
              e.preventDefault();
              if (!sourcePort) {
                e.currentTarget.setPointerCapture(e.pointerId);
                setSourcePort(port);
              }
            }}
            onKeyDown={e => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              if (!e.repeat) { if (sourcePort) finish(port); else setSourcePort(port); }
            }}>
            <title>{name}</title>
            <circle r="10" fill="transparent"/><circle r="4" stroke="var(--tier0-selection-border)" strokeWidth="2"
              fill={active ? "var(--tier0-selection-border)" : "var(--card)"} />
          </g>;
        })}
      </>}>
      {children}
      {sourcePort && start && pointer && <line x1={start.x + start.width / 2} y1={start.y + (sourcePort.side === "bottom" ? start.height : 0)} x2={pointer.x} y2={pointer.y}
        stroke="var(--tier0-selection-border)" strokeDasharray="4 3" pointerEvents="none"/>}
    </SvgCanvas>
  </div>;
}

/** Controlled editing surface. The caller owns draft positions and save/cancel. */
export function CanvasLayoutEditor<N extends CanvasNode>(props: EditorProps<N>) {
  return <DndProvider backend={TouchBackend} options={backendOptions}><Editor key={props.onConnect ? "connect" : "move"} {...props}/></DndProvider>;
}
