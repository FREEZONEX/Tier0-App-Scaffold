import { useState, type ReactNode } from "react";
import { Popover } from "@/components/kit/ui/popover";

/** Read-only inspection for a focusable plot, range input or chart row. */
export function ChartDetail({ title, rows, children, block = false }: {
  title: string;
  rows: readonly { label: string; value: string; color?: string }[];
  children: ReactNode;
  block?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return <Popover className="pointer-events-none" trigger="hover" followPointer placement="top" offset={12} open={open} onOpenChange={setOpen}
    title={title} aria-label={title} anchorClassName={block ? "flex w-full" : undefined}
    content={<dl className="grid min-w-36 grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
      {rows.map((row, i) => <div key={i} className="contents">
        <dt className="flex items-center gap-2 text-muted-foreground">
          {row.color && <i aria-hidden="true" className="size-2 shrink-0" style={{backgroundColor: row.color}}/>}
          {row.label}
        </dt><dd className="text-right font-medium tabular-nums">{row.value}</dd>
      </div>)}
    </dl>}>
    <span className="block w-full min-w-0" onFocus={()=>setOpen(true)}
      onBlur={event=>{if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)}}
      onPointerUp={event=>{if (event.pointerType !== "mouse") setOpen(true)}}>
      {children}
    </span>
  </Popover>;
}
