import { useId, useRef, type ReactNode } from "react";
import { EllipsisVertical, X } from "lucide-react";
import {
  DropdownMenu,
  type DropdownMenuProps,
} from "@/components/kit/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/kit/ui/avatar";
import { Popover } from "@/components/kit/ui/popover";
import { useUiText } from "@/lib/locale";
import { cn } from "@/lib/utils";

export function AccountSummary({
  name,
  avatar,
  role,
  compact,
  placement = compact ? "right-end" : "top-start",
  title,
  menu,
  children,
}: {
  name: string;
  avatar?: string | null;
  role?: string;
  compact?: boolean;
  placement?: "right-end" | "top-start" | "bottom-end";
  menu?: { label: string; items: DropdownMenuProps["items"] };
  title: string;
  children: ReactNode;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const uiText = useUiText();
  const identityId = useId();
  const menuButton = menu && (
    <DropdownMenu
      aria-label={menu.label}
      items={menu.items}
      placement={placement === "bottom-end" ? "bottom-end" : "top-end"}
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
  );
  return (
    <div className="flex min-w-0 items-center">
      <Popover
        placement={placement}
        aria-label={title}
        anchorClassName="flex min-w-0 flex-1"
        className="w-72 max-h-[min(24rem,calc(100dvh-5rem))] overflow-y-auto p-1.5"
        content={({ close }) => (
          <>
            <div className="flex items-center gap-2.5 p-2">
              <Avatar size="lg" name={name} src={avatar} />
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <strong className="block text-sm font-semibold">{name}</strong>
                {role && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{role}</p>
                )}
              </div>
              {compact && menuButton}
              <Button
                size="icon-sm"
                variant="ghost"
                className="text-muted-foreground"
                aria-label={uiText("closeAccount")}
                onClick={() => {
                  close();
                  trigger.current?.focus({ preventScroll: true });
                }}
              >
                <X />
              </Button>
            </div>
            {children && (
              <div className="mx-2 mt-1 border-t py-3 text-sm leading-relaxed [overflow-wrap:anywhere]">
                {children}
              </div>
            )}
          </>
        )}
      >
        <button
          ref={trigger}
          type="button"
          aria-label={title}
          aria-describedby={identityId}
          title={compact ? name : title}
          aria-haspopup="dialog"
          className={cn(
            "flex w-full min-w-0 items-center gap-2 rounded p-1.5 text-left transition-colors hover:bg-muted aria-expanded:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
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
      </Popover>
      {!compact && menuButton}
    </div>
  );
}
