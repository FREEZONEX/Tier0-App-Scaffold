import { useRef, type ReactNode } from "react";
import { sourceProps } from "@/lib/source-location";
import { isSafeFileUrl } from "@/components/kit/ui/file-utils";
import { StatusBadge, type StatusBadgeProps } from "./status-badge";

export type EquipmentTile = {
  id: string;
  name: string;
  location: string;
  thumbnail?: string;
  status: string;
  tone: StatusBadgeProps["tone"];
  metric: string;
  reading: string;
  /** Short condition visible even when this machine is not selected. */
  condition?: string;
};

/** Read-only overview. Selection never writes to the machine. */
export function EquipmentBoard({
  items,
  selectedId,
  onSelect,
  label,
  overview,
  children,
  ...rest
}: {
  items: readonly EquipmentTile[];
  selectedId: string;
  onSelect: (id: string) => void;
  label: string;
  overview?: ReactNode;
  children: ReactNode;
}) {
  const detail = useRef<HTMLDivElement>(null);
  return (
    <div {...sourceProps(rest)} className="tier0-equipment">
      <div className="tier0-equipment-grid">
        {overview ?? (
          <div role="group" aria-label={label} className="tier0-machines" data-count={items.length}>
            {items.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={item.id === selectedId}
                className="tier0-machine rounded-xl border bg-card text-left text-card-foreground shadow-card"
                onClick={() => {
                  onSelect(item.id);
                  const panel = detail.current;
                  if (panel && panel.getBoundingClientRect().top >= window.innerHeight - 80) {
                    panel.scrollIntoView({ block: "start" });
                  }
                }}
              >
                <span className="flex flex-wrap items-center justify-between gap-1">
                  <strong>{item.name}</strong>
                  <StatusBadge tone={item.tone} status={item.status} />
                </span>
                <span data-machine-location="" className="text-muted-foreground">{item.location}</span>
                {item.thumbnail && isSafeFileUrl(item.thumbnail) && (
                  <img
                    key={item.thumbnail}
                    alt=""
                    src={item.thumbnail}
                    onError={(event) => {
                      event.currentTarget.hidden = true;
                    }}
                  />
                )}
                <span data-machine-reading="" className="mt-auto flex flex-wrap items-baseline justify-between gap-1 border-t pt-2 tabular-nums">
                  <span className="text-muted-foreground">{item.metric}</span>
                  <strong>{item.reading}</strong>
                </span>
                {item.condition && <span data-machine-condition="" className="text-sm">{item.condition}</span>}
              </button>
            ))}
          </div>
        )}
        <div ref={detail} className="min-w-0 scroll-mt-4">
          {children}
        </div>
      </div>
    </div>
  );
}
