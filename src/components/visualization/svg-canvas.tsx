import { useId, useRef, type CSSProperties, type ReactNode } from "react";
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
  onActivateNode?: (node: N) => void;
  /** Optional native SVG artwork beneath the semantic scene. */
  children?: ReactNode;
}

export function SvgCanvas<N extends CanvasNode>({
  label, description, scene, renderNode, onActivateNode, children, interactiveContent, fitWidth = false, ...rest
}: SvgCanvasProps<N>) {
  const pan = useRef<{x:number;left:number;viewport:HTMLElement} | null>(null);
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
      if (e.button !== 0 || e.pointerType !== "mouse") return;
      if ((e.target as Element).closest('button, a, input, [role="button"]')) return;
      const inner = e.currentTarget;
      const viewport = inner.scrollWidth > inner.clientWidth ? inner : inner.closest<HTMLElement>("[data-canvas-viewport]");
      if (!viewport || viewport.scrollWidth <= viewport.clientWidth) return;
      pan.current = { x: e.clientX, left: viewport.scrollLeft, viewport };
      inner.setPointerCapture(e.pointerId);
    }} onPointerMove={e => {
      if (pan.current) pan.current.viewport.scrollLeft = pan.current.left + pan.current.x - e.clientX;
    }} onLostPointerCapture={() => { pan.current = null; }}>
      {missing > 0 && <p role="status" className="mb-2 text-xs text-muted-foreground">{t("missing", { count: missing })}</p>}
      <svg aria-label={label} aria-describedby={description ? `${arrowId}-description` : undefined} role={onActivateNode || interactiveContent ? "group" : "img"}
        viewBox={`0 0 ${scene.width} ${scene.height}`}
        style={{ "--canvas-width": `${scene.width}px` } as CSSProperties}
        className={`block h-auto w-full min-w-(--canvas-width) fill-current text-sm text-foreground ${fitWidth ? "@min-[30rem]/canvas:min-w-0" : ""}`}>
        <title>{label}</title>
        {description && <desc id={`${arrowId}-description`}>{description}</desc>}
        <defs>
          {Object.entries(colors).map(([tone, color]) => <marker key={tone} id={`${arrowId}-${tone}`} viewBox="0 0 8 8" refX="8" refY="4" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0 0 L8 4 L0 8 Z" fill={color} />
          </marker>)}
        </defs>
        {children}
        {connections.map(({ edge, from, to }) => {
          const points = [anchorPoint(from, edge.from.anchor), ...(edge.via ?? []), anchorPoint(to, edge.to.anchor)];
          const tone = edge.tone ?? "neutral";
          return (
            <g key={edge.id} data-edge-id={edge.id} data-from={edge.from.node} data-to={edge.to.node} color={colors[tone]}>
              <polyline points={points.map(point => point.join(",")).join(" ")}
                stroke="currentColor" strokeWidth="1.5" fill="none" strokeDasharray={edge.dashed ? "6 4" : undefined}
                markerEnd={edge.arrow ? `url(#${arrowId}-${tone})` : undefined} />
              {edge.label && <text data-edge-label={edge.id} fill="var(--foreground)" fontSize="12" x={edge.label.at[0]} y={edge.label.at[1]}>{edge.label.text}</text>}
            </g>
          );
        })}
        {scene.nodes.map(node => (
          <g key={node.id} data-node-id={node.id} transform={`translate(${node.x} ${node.y})`}
            role={onActivateNode ? "button" : undefined} aria-label={node.label}
            tabIndex={onActivateNode ? 0 : undefined}
            className={onActivateNode ? "cursor-pointer hover:brightness-95 focus-visible:outline-2 focus-visible:outline-ring" : undefined}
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
