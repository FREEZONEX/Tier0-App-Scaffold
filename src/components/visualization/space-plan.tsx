import { useId } from "react";
import { sourceProps } from "@/lib/source-location";

export interface SpaceZone {
  id: string; label: string; x: number; y: number; width: number; depth: number;
}

/** Room footprints in one coordinate system. Both projections preserve selection and labels. */
export function SpacePlan({ zones, raised = false, selected, onSelect, label, ...rest }: {
  zones: readonly SpaceZone[]; raised?: boolean; selected?: string; onSelect: (id: string) => void; label: string;
}) {
  const title = useId();
  const project = (x: number, y: number, z = 0) => raised ? [x - y * .68, x * .36 + y * .56 - z] : [x, y];
  const rooms = zones.map(zone => {
    const { x, y, width, depth } = zone;
    const corners = [[x,y],[x+width,y],[x+width,y+depth],[x,y+depth]];
    return { zone, top: corners.map(([a,b]) => project(a,b,12)), base: corners.map(([a,b]) => project(a,b)), center: project(x+width/2,y+depth/2,12) };
  }).sort((a,b) => a.center[1]-b.center[1]);
  if (!rooms.length) return null;
  const pts = rooms.flatMap(r => [...r.top,...r.base]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const left = Math.min(...xs)-12, top = Math.min(...ys)-12;
  return <svg {...sourceProps(rest)} role="group" aria-labelledby={title} viewBox={[left,top,Math.max(...xs)-left+12,Math.max(...ys)-top+12].join(" ")} className="mx-auto block max-h-80 w-full">
    <title id={title}>{label}</title>
    {rooms.map(({zone,top,base,center}) => <g key={zone.id} role="button" tabIndex={0} aria-label={zone.label} aria-pressed={selected===zone.id}
      className="cursor-pointer outline-none focus-visible:stroke-ring" onClick={() => onSelect(zone.id)}
      onKeyDown={e => { if(e.key==="Enter" || e.key===" ") { e.preventDefault(); onSelect(zone.id); } }}>
      {raised && [1,2].map(i => <polygon key={i} points={[top[i],top[i+1],base[i+1],base[i]].join(" ")} fill={i===1?"var(--border)":"var(--muted)"} stroke="var(--muted-foreground)" strokeWidth=".8"/>)}
      <polygon points={top.join(" ")} fill={selected===zone.id?"var(--tier0-highlight-20)":"var(--card)"} stroke={selected===zone.id?"var(--chart-1)":"currentColor"} strokeWidth={selected===zone.id?2.5:1}/>
      <text x={center[0]} y={center[1]} textAnchor="middle" dominantBaseline="middle" fontSize="12" fill="var(--foreground)">{zone.label}</text>
    </g>)}
  </svg>;
}
