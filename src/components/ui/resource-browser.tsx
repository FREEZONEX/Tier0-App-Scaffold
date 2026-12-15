import type { ReactNode } from "react";
import { useState } from "react";
import { Grid2X2, List } from "lucide-react";
import { sourceProps } from "@/lib/source-location";

/** One result set, shared filters, two densities. Callers supply their native table layout. */
export function ResourceBrowser({ toolbar, cards, table, gridLabel, listLabel, ...rest }: {
  toolbar?: ReactNode; cards: ReactNode; table: ReactNode; gridLabel: string; listLabel: string;
}) {
  const [grid, showGrid] = useState(true);
  return <div {...sourceProps(rest)} className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">{toolbar}
      <div className="ml-auto inline-flex rounded border bg-card p-0.5">
        {[{value:true,Icon:Grid2X2,label:gridLabel},{value:false,Icon:List,label:listLabel}].map(({value,Icon,label}) =>
          <button key={label} type="button" aria-label={label} title={label} aria-pressed={grid===value} onClick={()=>showGrid(value)}
            className="grid size-8 place-items-center rounded-sm hover:bg-muted aria-pressed:bg-selected-surface aria-pressed:hover:bg-selected-surface"><Icon size={16}/></button>)}
      </div>
    </div>
    {grid ? <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr))]">{cards}</div> : <div className="overflow-auto rounded border bg-card">{table}</div>}
  </div>;
}
