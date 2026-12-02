import { useState, type ReactNode } from "react";
import { EllipsisVertical } from "lucide-react";
import { DropdownMenu, type DropdownMenuProps } from "@/components/kit/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/kit/ui/avatar";
import { Dialog } from "@/components/overlays/dialog";
import { cn } from "@/lib/utils";

export function AccountSummary({ name, avatar, role, compact, title, menu, children }: {
  name: string; avatar?: string | null; role?: string; compact?: boolean;
  menu?: { label: string; items: DropdownMenuProps["items"] };
  title: string; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <div className={cn("flex min-w-0 items-center", compact && "flex-col")}>
    <button type="button" aria-label={title} title={compact ? name : title} aria-haspopup="dialog"
      onClick={() => setOpen(true)} className={cn("flex w-full min-w-0 items-center gap-2 rounded p-1.5 text-left hover:bg-muted focus-visible:outline-ring", compact && "justify-center")}>
      <Avatar name={name} src={avatar}/>
      {!compact && <><span className="min-w-0 flex-1"><strong className="block truncate text-sm font-medium">{name}</strong>
        {role && <span data-account-role="" title={role} className="block truncate text-xs text-muted-foreground">{role}</span>}</span></>}
    </button>
    {menu && <DropdownMenu aria-label={menu.label} items={menu.items} placement="top-end" anchorClassName="shrink-0">
      <Button type="button" size="icon" variant="ghost" aria-label={menu.label} title={menu.label} className="text-muted-foreground">
        <EllipsisVertical/>
      </Button>
    </DropdownMenu>}
    </div>
    <Dialog open={open} onOpenChange={setOpen} title={title} size="sm">
      <div className="mb-4 flex items-center gap-3 border-b pb-4"><Avatar size="lg" name={name} src={avatar}/><div><strong>{name}</strong><p className="text-sm text-muted-foreground">{role}</p></div></div>
      {children}
    </Dialog>
  </>;
}
