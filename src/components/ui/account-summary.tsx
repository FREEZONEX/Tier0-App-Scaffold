import { useId, useState, type ReactNode } from "react";
import { EllipsisVertical } from "lucide-react";
import {
  DropdownMenu,
  type DropdownMenuProps,
} from "@/components/kit/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/kit/ui/avatar";
import { Dialog } from "@/components/overlays/dialog";
import { cn } from "@/lib/utils";

export function AccountSummary({
  name,
  avatar,
  role,
  compact,
  title,
  menu,
  children,
}: {
  name: string;
  avatar?: string | null;
  role?: string;
  compact?: boolean;
  menu?: { label: string; items: DropdownMenuProps["items"] };
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const identityId = useId();
  return (
    <>
      <div className="flex min-w-0 items-center">
        <button
          type="button"
          aria-label={title}
          aria-describedby={identityId}
          title={compact ? name : title}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className={cn(
            "flex w-full min-w-0 items-center gap-2 rounded p-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
            compact && "justify-center",
          )}
        >
          <Avatar name={name} src={avatar} />
          <span
            id={identityId}
            className={compact ? "sr-only" : "min-w-0 flex-1"}
          >
            <strong className="block truncate text-sm font-medium">
              {name}
            </strong>
            {role && (
              <span
                data-account-role=""
                title={role}
                className="block truncate text-xs text-muted-foreground"
              >
                {role}
              </span>
            )}
          </span>
        </button>
        {!compact && menu && (
          <DropdownMenu
            aria-label={menu.label}
            items={menu.items}
            placement="top-end"
            anchorClassName="shrink-0"
          >
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={menu.label}
              title={menu.label}
              className="text-muted-foreground"
            >
              <EllipsisVertical />
            </Button>
          </DropdownMenu>
        )}
      </div>
      <Dialog open={open} onOpenChange={setOpen} title={title} size="sm">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar size="lg" name={name} src={avatar} />
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <strong className="text-base font-semibold">{name}</strong>
            {role && <p className="text-sm text-muted-foreground">{role}</p>}
          </div>
        </div>
        {children && <div className="min-w-0 border-t pt-4 [overflow-wrap:anywhere]">{children}</div>}
      </Dialog>
    </>
  );
}
