import { useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { useElementSize } from "@/lib/component-kit/use-element-size";
import { sourceProps } from "@/lib/source-location";
import { CanvasMetricNode } from "./canvas-metric-node";
import { SvgCanvas, type CanvasEdge } from "./svg-canvas";

type Step = { id: string; label: string; icon: LucideIcon; value: string; unit: string };

/** Linear sequence with an optional return path. On a phone, turn the sequence
 * vertically so that values and interaction targets stay at their original size. */
export function ProcessFlow({
  label,
  steps,
  selected,
  onSelect,
  returnPath,
  flowing = false,
  ...rest
}: {
  label: string;
  steps: readonly Step[];
  selected?: string;
  onSelect?: (id: string) => void;
  returnPath?: { from: string; to: string; label: string; active: boolean };
  flowing?: boolean;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const width = Math.max(248, useElementSize(viewport).width || 600);
  const vertical = width < 140 * steps.length;
  const span = (width - 32) / Math.max(1, steps.length);
  const nodeWidth = vertical ? Math.min(200, width - 104) : Math.min(170, span - 26);
  const height = vertical ? Math.max(1, steps.length) * 94 : returnPath ? 152 : 118;
  const nodes = steps.map((step, i) => ({
    ...step,
    width: nodeWidth,
    height: 64,
    x: vertical ? (width - nodeWidth - (returnPath ? 74 : 0)) / 2 : 16 + (i + 0.5) * span - nodeWidth / 2,
    y: vertical ? 15 + i * 94 : returnPath ? 18 : 27,
  }));
  const edges: CanvasEdge[] = nodes.slice(1).map((n, i) => ({
    id: "next-" + n.id,
    arrow: true,
    tone: "accent",
    flow: flowing,
    routing: "orthogonal",
    from: { node: nodes[i].id, anchor: vertical ? "bottom" : "right" },
    to: { node: n.id, anchor: vertical ? "top" : "left" },
  }));
  const from = nodes.find((n) => n.id === returnPath?.from);
  const to = nodes.find((n) => n.id === returnPath?.to);
  if (returnPath && from && to && from !== to) {
    const anchor = vertical ? "right" : "bottom";
    const right = from.x + nodeWidth + 44;
    edges.push({
      id: "return",
      from: { node: from.id, anchor },
      to: { node: to.id, anchor },
      via: vertical
        ? [
            [right, from.y + 32],
            [right, to.y + 32],
          ]
        : [
            [from.x + nodeWidth / 2, 112],
            [to.x + nodeWidth / 2, 112],
          ],
      tone: returnPath.active ? "warning" : "accent",
      dashed: true,
      arrow: true,
      flow: returnPath.active,
      tag: {
        text: returnPath.label,
        at: vertical ? [right, (from.y + to.y) / 2 + 32] : [(from.x + to.x + nodeWidth) / 2, 112],
      },
    });
  }
  return (
    <div ref={viewport} {...sourceProps(rest)} className="tier0-diagram min-w-0">
      <SvgCanvas
        label={label}
        scene={{ width, height, nodes, edges }}
        onActivateNode={onSelect && ((n) => onSelect(n.id))}
        renderNode={(n) => (
          <CanvasMetricNode
            width={n.width}
            height={n.height}
            label={n.label}
            icon={n.icon}
            value={n.value}
            unit={n.unit}
            primary={selected === n.id}
          />
        )}
      />
    </div>
  );
}
