import { useId, useRef, type ReactNode } from "react";
import { DndProvider, useDrag, useDragLayer, useDrop } from "react-dnd";
import { TouchBackend } from "react-dnd-touch-backend";
import { SvgCanvas, type CanvasNode, type CanvasScene } from "./svg-canvas";

type Move = (id: string, x: number, y: number) => void;
interface EditorProps<N extends CanvasNode> {
  scene: CanvasScene<N>;
  label: string;
  renderNode: (node: N) => ReactNode;
  onMove: Move;
  children?: ReactNode;
}

interface Grab { id: string; x: number; y: number; svg: SVGSVGElement }
const backendOptions = { enableMouseEvents: true, touchSlop: 4 };

function Handle({ node, kind, move, children }: {
  node: CanvasNode; kind: string; move: Move; children: ReactNode;
}) {
  const element = useRef<SVGGElement>(null);
  const [, drag] = useDrag(() => ({
    type: kind,
    item: (): Grab => ({ id: node.id, x: node.x, y: node.y, svg: element.current!.ownerSVGElement! }),
  }), [kind, node.id, node.x, node.y]);
  const arrows: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  };
  return <g ref={el => { element.current = el; drag(el); }} role="button" tabIndex={0}
    aria-label={node.label} aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown" className="cursor-grab touch-none select-none focus-visible:outline-ring active:cursor-grabbing"
    onKeyDown={event => {
      const delta = arrows[event.key];
      if (!delta) return;
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      move(node.id, node.x + delta[0] * step, node.y + delta[1] * step);
    }}>
    <rect width={node.width} height={node.height} fill="transparent"/>{children}
  </g>;
}

function Editor<N extends CanvasNode>({ scene, label, renderNode, onMove, children }: EditorProps<N>) {
  const kind = useId();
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
  return <div ref={el => { drop(el); }}>
    <SvgCanvas label={label} scene={preview} interactiveContent renderNode={node =>
      <Handle node={node} kind={kind} move={move}>{renderNode(node)}</Handle>}>{children}</SvgCanvas>
  </div>;
}

/** Controlled editing surface. The caller owns draft positions and save/cancel. */
export function CanvasLayoutEditor<N extends CanvasNode>(props: EditorProps<N>) {
  return <DndProvider backend={TouchBackend} options={backendOptions}><Editor {...props}/></DndProvider>;
}
