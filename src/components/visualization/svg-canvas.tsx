import { useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { defineCopy } from "@/lib/app-chrome";
import { UiText, useCopy } from "@/lib/locale";
import { sourceProps } from "@/lib/source-location";

import type { Anchor, CanvasEdge, CanvasNode, CanvasScene, Point } from "./canvas-scene";
export type { CanvasEdge, CanvasNode, CanvasScene } from "./canvas-scene";

const canvasCopy = defineCopy({
  en: { missing: "Connections hidden because an endpoint is missing: {count}." },
  "zh-CN": { missing: "有 {count} 条连线缺少端点，暂未显示。" },
});

const colors = { neutral: "var(--muted-foreground)", accent: "var(--tier0-highlight-deep, #73b200)", danger: "var(--destructive)", warning: "var(--state-paused-fg)" };

/** Names come from the domain; symbols follow the actual visible connections. */
export function CanvasEdgeLegend({ scene, name }: { scene: CanvasScene; name: (edge: CanvasEdge) => string }) {
  const ids = new Set(scene.nodes.map(node => node.id));
  const entries = new Map<string, CanvasEdge>();
  for (const edge of scene.edges ?? []) {
    if (ids.has(edge.from.node) && ids.has(edge.to.node)) {
      entries.set(JSON.stringify([name(edge), edge.tone ?? "neutral", !!edge.dashed, !!edge.arrow]), edge);
    }
  }
  if (!entries.size) return null;
  return <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
    {Array.from(entries, ([key, edge]) => <li key={key} className="inline-flex items-center gap-1">
      <svg aria-hidden="true" width="26" height="10" style={{ color: colors[edge.tone ?? "neutral"] }}>
        <path d={edge.arrow ? "M1 5H21" : "M1 5H25"} stroke="currentColor" strokeWidth="1.5" strokeDasharray={edge.dashed ? "6 4" : undefined}/>
        {edge.arrow && <path d="M19 1L26 5L19 9Z" fill="currentColor"/>}
      </svg>{name(edge)}
    </li>)}
  </ul>;
}

function anchorPoint(node: CanvasNode, side: Anchor): Point {
  const { x, y, width, height } = node;
  switch (side) {
    case "top": return [x + width / 2, y];
    case "bottom": return [x + width / 2, y + height];
    case "left": return [x, y + height / 2];
    case "right": return [x + width, y + height / 2];
  }
}

function orthogonalBends(a: Point, b: Point, from: Anchor, to: Anchor): Point[] {
  const horizontal = (anchor: Anchor) => anchor === "left" || anchor === "right";
  if (horizontal(from) !== horizontal(to)) return [horizontal(from) ? [b[0], a[1]] : [a[0], b[1]]];
  const x = (a[0] + b[0]) / 2;
  const y = (a[1] + b[1]) / 2;
  return horizontal(from) ? [[x, a[1]], [x, b[1]]] : [[a[0], y], [b[0], y]];
}

type TagMove = (edgeId: string, offset: Point) => void;

function EdgeTag({ edge, anchor, width, height, onMove }: {
  edge: CanvasEdge; anchor: Point; width: number; height: number; onMove?: TagMove;
}) {
  const [preview, setPreview] = useState<Point>();
  const grab = useRef<{ id: number; x: number; y: number; inverse: DOMMatrix; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  function bound([dx, dy]: Point): Point {
    return [Math.max(0, Math.min(width, anchor[0] + dx)) - anchor[0],
      Math.max(0, Math.min(height, anchor[1] + dy)) - anchor[1]];
  }
  const offset = bound(edge.tag?.offset ?? [0, 0]);
  function offsetAt(x: number, y: number): Point {
    const start = grab.current!;
    const shift = new DOMPoint(x - start.x, y - start.y, 0, 0).matrixTransform(start.inverse);
    return bound([offset[0] + shift.x, offset[1] + shift.y]);
  }
  const [dx, dy] = preview ?? offset;
  const tone = edge.tone ?? "neutral";
  return <g transform={`translate(${anchor[0] + dx} ${anchor[1] + dy})`} data-edge-tag={edge.id}>
    <foreignObject width={1} height={1} overflow="visible">
      <span className={`block w-max -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded border bg-card px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums select-none ${onMove ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
        style={{ color: tone === "accent" ? "var(--tier0-brand)" : "var(--foreground)", borderColor: colors[tone] }}
        tabIndex={onMove ? 0 : undefined}
        onKeyDown={onMove && (e => {
          const steps: Record<string, Point> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
          const step = steps[e.key];
          if (step) { e.preventDefault(); onMove(edge.id, bound([offset[0] + step[0], offset[1] + step[1]])); }
        })}
        onPointerDown={onMove && (e => {
          if (!e.isPrimary || e.button !== 0) return;
          const matrix = e.currentTarget.closest("svg")?.getScreenCTM();
          if (!matrix) return;
          e.stopPropagation();
          suppressClick.current = false;
          grab.current = { id: e.pointerId, x: e.clientX, y: e.clientY, inverse: matrix.inverse(), moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        })}
        onPointerMove={onMove && (e => {
          const start = grab.current;
          if (!start || start.id !== e.pointerId) return;
          const x = e.clientX - start.x, y = e.clientY - start.y;
          if (!start.moved && Math.hypot(x, y) < 4) return;
          start.moved = true;
          setPreview(offsetAt(e.clientX, e.clientY));
        })}
        onPointerUp={onMove && (e => {
          if (grab.current?.id !== e.pointerId) return;
          suppressClick.current = grab.current.moved;
          if (grab.current.moved) onMove(edge.id, offsetAt(e.clientX, e.clientY));
          grab.current = null;
          setPreview(undefined);
        })}
        onLostPointerCapture={() => { grab.current = null; setPreview(undefined); }}
        onClick={e => { if (suppressClick.current) { e.stopPropagation(); suppressClick.current = false; } }}
      >{edge.tag?.text}</span>
    </foreignObject>
  </g>;
}

interface SvgCanvasProps<N extends CanvasNode> {
  label: string;
  /** A short text equivalent when the layout or readings carry meaning. */
  description?: string;
  /** Fit wider panels; narrow panels keep scene units readable and scroll internally. */
  fitWidth?: boolean;
  /** Node artwork supplies its own focusable controls. */
  interactiveContent?: boolean;
  scene: CanvasScene<N>;
  /** Local coordinates start at the node's top-left corner. */
  renderNode: (node: N) => ReactNode;
  onActivateEdge?: (edge: CanvasEdge) => void;
  selectedEdgeId?: string;
  /** Clear the controlled selection when the user taps the canvas background. */
  onClearEdgeSelection?: () => void;
  onMoveEdgeTag?: TagMove;
  onActivateNode?: (node: N) => void;
  /** Optional native SVG artwork beneath the semantic scene. */
  children?: ReactNode;
}

export function SvgCanvas<N extends CanvasNode>({
  label, description, scene, renderNode, onActivateNode, onActivateEdge, selectedEdgeId, onClearEdgeSelection, onMoveEdgeTag, children, interactiveContent, fitWidth = false, ...rest
}: SvgCanvasProps<N>) {
  const pan = useRef<{x:number;left:number;viewport:HTMLElement} | null>(null);
  const backgroundPress = useRef<{ id: number; x: number; y: number } | null>(null);
  const arrowId = useId();
  const t = useCopy(canvasCopy);

  const nodes = new Map(scene.nodes.map(node => [node.id, node]));
  const edges = scene.edges ?? [];
  const connections = edges.flatMap(edge => {
    const from = nodes.get(edge.from.node);
    const to = nodes.get(edge.to.node);
    return from && to ? [{ edge, from, to }] : [];
  });
  const missing = edges.length - connections.length;
  if (!nodes.size && !children && !scene.annotations?.length) {
    return <EmptyState {...sourceProps(rest)} size="sm" title={missing ? t("missing", { count: missing }) : <UiText id="empty" />} />;
  }
  return (
    <div {...sourceProps(rest)} className="@container/canvas min-w-0 max-w-full overflow-x-auto" onPointerDown={e=>{
      if (!e.isPrimary || e.button !== 0) return;
      const onBackground = e.target instanceof SVGSVGElement && e.target.parentElement === e.currentTarget;
      backgroundPress.current = onBackground && selectedEdgeId && onClearEdgeSelection
        ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
      if (e.pointerType !== "mouse") return;
      if ((e.target as Element).closest('button, a, input, [role="button"]')) return;
      const inner = e.currentTarget;
      const viewport = inner.scrollWidth > inner.clientWidth ? inner : inner.closest<HTMLElement>("[data-canvas-viewport]");
      if (!viewport || viewport.scrollWidth <= viewport.clientWidth) return;
      pan.current = { x: e.clientX, left: viewport.scrollLeft, viewport };
      inner.setPointerCapture(e.pointerId);
    }} onPointerMove={e => {
      const press = backgroundPress.current;
      if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 4) backgroundPress.current = null;
      if (pan.current) pan.current.viewport.scrollLeft = pan.current.left + pan.current.x - e.clientX;
    }} onPointerUp={e => {
      const press = backgroundPress.current;
      if (press?.id !== e.pointerId) return;
      backgroundPress.current = null;
      const hit = e.currentTarget.ownerDocument.elementFromPoint(e.clientX, e.clientY);
      if (hit instanceof SVGSVGElement && hit.parentElement === e.currentTarget &&
          Math.hypot(e.clientX - press.x, e.clientY - press.y) <= 4) onClearEdgeSelection?.();
    }} onPointerCancel={() => { backgroundPress.current = null; }}
      onLostPointerCapture={() => { pan.current = null; }}>
      {missing > 0 && <p role="status" className="mb-2 text-xs text-muted-foreground">{t("missing", { count: missing })}</p>}
      <svg aria-label={label} aria-describedby={description ? `${arrowId}-description` : undefined} role={onActivateEdge || onActivateNode || interactiveContent ? "group" : "img"}
        viewBox={`0 0 ${scene.width} ${scene.height}`}
        style={{ "--canvas-width": `${scene.width}px` } as CSSProperties}
        className={`block h-auto w-full min-w-(--canvas-width) fill-current text-sm text-foreground ${fitWidth ? "@min-[30rem]/canvas:min-w-0" : ""}`}>
        <title>{label}</title>
        {description && <desc id={`${arrowId}-description`}>{description}</desc>}
        <defs>
          {Object.entries(colors).map(([tone, color]) => <marker key={tone} id={`${arrowId}-${tone}`} viewBox="0 0 8 8" refX="8" refY="4" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto">
            <path d="M0 0 L8 4 L0 8 Z" fill={color} />
          </marker>)}
        </defs>
        {children}
        {connections.map(({ edge, from, to }) => {
          const source = anchorPoint(from, edge.from.anchor);
          const dest = anchorPoint(to, edge.to.anchor);
          const points = [source, ...(edge.via ?? (edge.routing === "orthogonal"
            ? orthogonalBends(source, dest, edge.from.anchor, edge.to.anchor) : [])), dest];
          const end = points[points.length - 1];
          const previous = points.slice(0, -1).reverse().find(p => p[0] !== end[0] || p[1] !== end[1]) ?? end;
          const dx = end[0] - previous[0];
          const dy = end[1] - previous[1];
          const length = Math.hypot(dx, dy);
          // Center on the usable part of the branch, before its arrowhead.
          const fraction = edge.arrow && length ? Math.max(0, (length - 13) / (2 * length)) : 0.5;
          const at: Point = edge.tag?.at ?? [previous[0] + dx * fraction, previous[1] + dy * fraction];
          const route = points.map(point => point.join(",")).join(" ");
          const selected = selectedEdgeId === edge.id;
          const tone = edge.tone ?? "neutral";
          return (
            <g key={edge.id} data-edge-id={edge.id} data-from={edge.from.node} data-to={edge.to.node} color={colors[tone]} role={onActivateEdge ? "button" : undefined}
              tabIndex={onActivateEdge ? 0 : undefined} aria-pressed={onActivateEdge && selected}
              aria-label={onActivateEdge ? [from.label + " → " + to.label, edge.tag?.text, edge.label?.text].filter(Boolean).join(" · ") : undefined}
              className={onActivateEdge ? "canvas-edge cursor-pointer" : undefined}
              onClick={onActivateEdge && (() => onActivateEdge(edge))}
              onKeyDown={onActivateEdge && (event => {
                if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (!event.repeat) onActivateEdge(edge); }
              })}>
              <polyline className="canvas-edge-line" data-selected={selected || undefined} points={route}
                stroke="currentColor" strokeWidth={1.5} fill="none" strokeDasharray={edge.dashed ? "6 4" : undefined}
                markerEnd={edge.arrow ? `url(#${arrowId}-${tone})` : undefined} />
              {onActivateEdge && <polyline points={route} fill="none" stroke="transparent" strokeWidth="14" pointerEvents="stroke"/>}
              {edge.flow && <polyline aria-hidden="true" className="canvas-flow" points={route} fill="none" stroke="currentColor"
                strokeWidth="3" strokeLinecap="round" strokeDasharray="2 16" pointerEvents="none"/>}
              {edge.tag && <EdgeTag edge={edge} anchor={at} width={scene.width} height={scene.height} onMove={onMoveEdgeTag}/>}
              {edge.label && <text data-edge-label={edge.id} fill="var(--foreground)" fontSize="12" x={edge.label.at[0]} y={edge.label.at[1]}>{edge.label.text}</text>}
            </g>
          );
        })}
        {scene.nodes.map(node => (
          <g key={node.id} data-node-id={node.id} transform={`translate(${node.x} ${node.y})`}
            role={onActivateNode ? "button" : undefined} aria-label={node.label}
            tabIndex={onActivateNode ? 0 : undefined}
            className={onActivateNode ? "canvas-node-control cursor-pointer hover:brightness-95 focus-visible:outline-2 focus-visible:outline-ring" : undefined}
            onClick={onActivateNode && (() => onActivateNode(node))}
            onKeyDown={onActivateNode && (event => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                if (!event.repeat) onActivateNode(node);
              }
            })}>
            <title>{node.label}</title>
            {onActivateNode && <rect width={node.width} height={node.height} fill="transparent" />}
            {renderNode(node)}
          </g>
        ))}
        {scene.annotations?.map(note => <text key={note.id} data-annotation-id={note.id} x={note.at[0]} y={note.at[1]}>{note.text}</text>)}
      </svg>
    </div>
  );
}
