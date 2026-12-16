import type { Anchor, CanvasNode, Point } from "./canvas-scene";

const outward: Record<Anchor, Point> = {
  top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0],
};

export function anchorPoint(node: CanvasNode, side: Anchor): Point {
  const [dx, dy] = outward[side];
  return [node.x + node.width * (1 + dx) / 2, node.y + node.height * (1 + dy) / 2];
}

function offset(p: Point, direction: Point, distance: number): Point {
  return [p[0] + direction[0] * distance, p[1] + direction[1] * distance];
}

/** A smooth connection that leaves and enters parallel to the ports. */
export function curveRoute(a: Point, from: Anchor, b: Point, to: Anchor) {
  const dx = Math.abs(b[0] - a[0]);
  const dy = Math.abs(b[1] - a[1]);
  const lead = (side: Anchor) => (outward[side][0] ? dx : dy) * 0.55;
  const first = offset(a, outward[from], lead(from));
  const last = offset(b, outward[to], lead(to));
  return "M" + a + " C" + first + " " + last + " " + b;
}

function entersNode(a: Point, b: Point, n: CanvasNode) {
  if (a[0] === b[0]) {
    return a[0] > n.x && a[0] < n.x + n.width &&
      Math.min(a[1], b[1]) < n.y + n.height && Math.max(a[1], b[1]) > n.y;
  }
  return a[1] > n.y && a[1] < n.y + n.height &&
    Math.min(a[0], b[0]) < n.x + n.width && Math.max(a[0], b[0]) > n.x;
}

/** Keep elbows, discarding duplicate points and intermediate points on the same ray. */
function simplify(points: Point[]) {
  const result: Point[] = [];
  for (const point of points) {
    const last = result.at(-1);
    if (last && last[0] === point[0] && last[1] === point[1]) continue;
    const previous = result.at(-2);
    if (previous && last) {
      const dx = last[0] - previous[0], dy = last[1] - previous[1];
      const nextX = point[0] - last[0], nextY = point[1] - last[1];
      if (dx * nextX + dy * nextY > 0 && dx * nextY === dy * nextX) result.pop();
    }
    result.push(point);
  }
  return result;
}

function faces(port: Point, next: Point, side: Anchor) {
  const [dx, dy] = outward[side];
  return (next[0] - port[0]) * dx + (next[1] - port[1]) * dy > 0;
}

/** Route between two port faces. Explicit waypoints are handled by the caller. */
export function orthogonalRoute(from: CanvasNode, fromSide: Anchor, to: CanvasNode, toSide: Anchor): Point[] {
  const a = anchorPoint(from, fromSide), b = anchorPoint(to, toSide);
  const horizontal = outward[fromSide][0] !== 0;
  const midX = (a[0] + b[0]) / 2, midY = (a[1] + b[1]) / 2;
  const bends: Point[] = horizontal !== (outward[toSide][0] !== 0)
    ? [horizontal ? [b[0], a[1]] : [a[0], b[1]]]
    : horizontal ? [[midX, a[1]], [midX, b[1]]] : [[a[0], midY], [b[0], midY]];
  const direct = simplify([a, ...bends, b]);
  function clear(path: Point[]) {
    return path.length >= 2 && faces(a, path[1], fromSide) && faces(b, path[path.length - 2], toSide) &&
      path.slice(1).every((point, i) => !entersNode(path[i], point, from) && !entersNode(path[i], point, to));
  }
  if (clear(direct)) return direct;

  // Cap the lead length when the two cards leave only a narrow corridor.
  function lead(node: CanvasNode, side: Anchor, other: CanvasNode) {
    const gap = {
      top: node.y - other.y - other.height,
      bottom: other.y - node.y - node.height,
      left: node.x - other.x - other.width,
      right: other.x - node.x - node.width,
    }[side];
    return gap > 0 ? Math.min(20, gap / 2) : 20;
  }
  const start = offset(a, outward[fromSide], lead(from, fromSide, to));
  const end = offset(b, outward[toSide], lead(to, toSide, from));
  const xs = [midX, Math.min(from.x, to.x) - 20, Math.max(from.x + from.width, to.x + to.width) + 20];
  const ys = [midY, Math.min(from.y, to.y) - 20, Math.max(from.y + from.height, to.y + to.height) + 20];
  let best = direct;
  let bestCost = Infinity;
  function consider(...corners: Point[]) {
    const path = simplify([a, start, ...corners, end, b]);
    if (!clear(path)) return;
    const length = path.slice(1).reduce((sum, point, i) =>
      sum + Math.abs(path[i][0] - point[0]) + Math.abs(path[i][1] - point[1]), 0);
    const cost = length + path.length * 2;
    if (cost < bestCost) { best = path; bestCost = cost; }
  }
  consider([start[0], end[1]]);
  consider([end[0], start[1]]);
  for (const x of xs) consider([x, start[1]], [x, end[1]]);
  for (const y of ys) consider([start[0], y], [end[0], y]);
  for (const x of xs) for (const y of ys) {
    consider([x, start[1]], [x, y], [end[0], y]);
    consider([start[0], y], [x, y], [x, end[1]]);
  }
  return best;
}

/** Prefer the final leg, stepping back an elbow when the arrow leaves too little room. */
export function edgeTagAnchor(points: readonly Point[], arrow: boolean): Point {
  let reserve = arrow ? 13 : 0;
  for (let i = points.length - 1; i > 0; i--) {
    const [x, y] = points[i-1];
    const dx = points[i][0] - x, dy = points[i][1] - y;
    const length = Math.hypot(dx, dy);
    if (!length) continue;
    const usable = Math.max(0, length - reserve);
    if (usable >= 24 || i === 1) {
      const fraction = usable / (2 * length);
      return [x + dx * fraction, y + dy * fraction];
    }
    reserve = 0;
  }
  return points[0];
}
