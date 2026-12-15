import type { CanvasEdge, CanvasNode, CanvasScene } from "./canvas-scene";

type Item = Pick<CanvasNode, "id" | "label">;
type Branch<T> = { node: T; children?: readonly T[] };

/** Flow from a shared source to branches and optional readings. Keep label sizes
 * stable, placing the source above the branches when a third lane won't fit. */
export function branchLayout<T extends Item>(
  width: number,
  root: T,
  branches: readonly Branch<T>[],
  connection: (item: T) => Pick<CanvasEdge, "tone" | "dashed">,
): CanvasScene<T & CanvasNode> {
  width = Math.max(286, Math.floor(width));
  const split = branches.some((b) => b.children?.length);
  const stacked = width < (split ? 555 : 360);
  const inset = stacked ? 8 : 16;
  const mainWidth = Math.min(182, Math.max(136, width * 0.23));
  const rootNode = {
    ...root,
    width: mainWidth,
    height: 68,
    x: stacked ? (width - mainWidth) / 2 : inset,
    y: 12,
  };
  const nodes = [rootNode];
  const edges: CanvasEdge[] = [];
  const branchWidth = split
    ? stacked
      ? Math.min(188, (width - 54) / 2)
      : Math.min(210, (width - 2 * inset - mainWidth) * 0.37)
    : Math.min(212, width - 2 * inset - (stacked ? 24 : mainWidth + 40));
  const leafWidth = stacked ? branchWidth : Math.min(226, branchWidth + 12);
  const gap = (width - 2 * inset - mainWidth - branchWidth - (split ? leafWidth : 0)) / (split ? 2 : 1);
  const branchX = stacked ? (split ? 24 : (width - branchWidth) / 2) : inset + mainWidth + gap;
  const leafX = width - inset - leafWidth;
  const leafHeight = 50;
  const rowGap = 14;
  let top = stacked ? 102 : inset;
  for (const { node, children = [] } of branches) {
    const height = Math.max(72, children.length * (leafHeight + 6) - 6);
    const center = top + height / 2;
    nodes.push({ ...node, x: branchX, y: center - 36, width: branchWidth, height: 72 });
    edges.push({
      id: "supply-" + node.id,
      from: { node: root.id, anchor: stacked ? "left" : "right" },
      to: { node: node.id, anchor: "left" },
      via: stacked
        ? [
            [8, rootNode.y + rootNode.height / 2],
            [8, center],
          ]
        : undefined,
      routing: "orthogonal",
      flow: true,
      arrow: true,
      ...connection(node),
    });
    children.forEach((child, i) => {
      nodes.push({
        ...child,
        x: leafX,
        y: center - leafHeight / 2 + (i - (children.length - 1) / 2) * (leafHeight + 6),
        width: leafWidth,
        height: leafHeight,
      });
      edges.push({
        id: "detail-" + child.id,
        from: { node: node.id, anchor: "right" },
        to: { node: child.id, anchor: "left" },
        routing: "orthogonal",
        flow: true,
        arrow: true,
        ...connection(child),
      });
    });
    top += height + rowGap;
  }
  const height = branches.length ? top - rowGap + inset : rootNode.height + 24;
  if (!stacked) rootNode.y = (height - rootNode.height) / 2;
  return { width, height, nodes, edges };
}
