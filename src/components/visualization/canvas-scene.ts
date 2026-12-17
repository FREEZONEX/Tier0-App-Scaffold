export interface CanvasNode {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Anchor = "top" | "right" | "bottom" | "left";
export type Point = readonly [number, number];

export interface CanvasEdge {
  id: string;
  from: { node: string; anchor: Anchor };
  to: { node: string; anchor: Anchor };
  via?: readonly Point[];
  /** Curve is for flow diagrams with a clear corridor. Explicit waypoints take precedence. */
  routing?: "orthogonal" | "curve";
  arrow?: boolean;
  dashed?: boolean;
  /** A compact badge placed centrally on the final segment with clearance for the arrowhead unless an anchor is supplied. */
  tag?: { text: string; at?: Point; offset?: Point };
  flow?: boolean;
  tone?: "neutral" | "accent" | "danger" | "warning";
  label?: { text: string; at: Point };
}

export interface CanvasAnnotation {
  id: string;
  at: Point;
  text: string;
}

export interface CanvasScene<N extends CanvasNode = CanvasNode> {
  width: number;
  height: number;
  nodes: readonly N[];
  edges?: readonly CanvasEdge[];
  annotations?: readonly CanvasAnnotation[];
}

type Changes<T extends { id: string }> = {
  /** Complete items. New IDs append; existing IDs keep their position in draw order. */
  put?: readonly T[];
  /** Change individual fields on an existing item. Nested fields are replaced as a unit. */
  update?: readonly (Partial<Omit<T, "id">> & { id: string })[];
  remove?: readonly string[];
};

function revise<T extends { id: string }>(items: readonly T[], changes: Changes<T>) {
  const byId = new Map(items.map(item => [item.id, item]));
  for (const item of changes.put ?? []) byId.set(item.id, item);
  for (const fields of changes.update ?? []) {
    const item = byId.get(fields.id);
    if (!item) throw new Error(`Cannot update missing canvas item: ${fields.id}`);
    byId.set(fields.id, { ...item, ...fields });
  }
  for (const id of changes.remove ?? []) byId.delete(id);
  return Array.from(byId.values());
}

/** Apply a local revision to a source-defined scene without mutating the previous revision. */
export function patchCanvasScene<N extends CanvasNode>(
  scene: CanvasScene<N>,
  changes: { nodes?: Changes<NoInfer<N>>; edges?: Changes<CanvasEdge>; annotations?: Changes<CanvasAnnotation> },
): CanvasScene<N> {
  const next = { ...scene };
  if (changes.nodes) next.nodes = revise(scene.nodes, changes.nodes);
  if (changes.edges) next.edges = revise(scene.edges ?? [], changes.edges);
  if (changes.annotations) next.annotations = revise(scene.annotations ?? [], changes.annotations);
  if (changes.nodes?.remove?.length && next.edges) {
    const removed = new Set(changes.nodes.remove);
    next.edges = next.edges.filter(edge => !removed.has(edge.from.node) && !removed.has(edge.to.node));
  }
  return next;
}
