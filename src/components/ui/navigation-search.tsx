import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Dialog } from "@/components/overlays/dialog";

/** Searches only destinations already available in the caller's navigation. */
export function NavigationSearch({
  destinations,
  compact,
  english = false,
}: {
  destinations: readonly { id: string; label: string; group?: string; open: () => void }[];
  compact?: boolean;
  english?: boolean;
}): React.ReactElement | null {
  return destinations.length > 5 ? (
    <SearchDialog destinations={destinations} compact={compact} english={english} />
  ) : null;
}

function SearchDialog({ destinations, compact, english }: Parameters<typeof NavigationSearch>[0]) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const title = english ? "Search navigation" : "搜索导航";
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        open ||
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "k" ||
        !trigger.current?.getClientRects().length
      )
        return;
      event.preventDefault();
      setQuery("");
      setOpen(true);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [open]);
  const results = destinations.filter((d) =>
    [d.group, d.label].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  function select(d: (typeof destinations)[number]) {
    setOpen(false);
    d.open();
  }
  return (
    <>
      <button
        ref={trigger}
        type="button"
        title={title}
        aria-label={title}
        aria-haspopup="dialog"
        className={
          (compact ? "mx-auto size-9 justify-center " : "w-full ") +
          "flex min-h-9 items-center gap-2 rounded border border-border bg-workspace px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:min-h-11"
        }
        onClick={() => {
          setQuery("");
          setOpen(true);
        }}
      >
        <Search size={15} className="shrink-0" />
        {!compact && (
          <>
            <span className="flex-1 truncate text-left">{english ? "Search" : "搜索"}</span>
            <kbd
              aria-hidden
              className="whitespace-nowrap rounded border bg-card px-1.5 text-xs pointer-coarse:hidden"
            >
              ⌘/Ctrl K
            </kbd>
          </>
        )}
      </button>
      <Dialog open={open} onOpenChange={setOpen} title={title} initialFocusRef={input} size="sm">
        <input
          ref={input}
          aria-label={title}
          placeholder={english ? "Find a view" : "输入工作视图名称"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && results[0]) {
              e.preventDefault();
              select(results[0]);
            }
          }}
          className="mb-2 h-10 w-full rounded border bg-card px-3"
        />
        <ul className="max-h-72 overflow-y-auto">
          {results.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => select(d)}
                className="flex w-full items-center justify-between gap-2 rounded p-2 text-left text-sm hover:bg-muted"
              >
                {d.label}
                <span className="text-xs text-muted-foreground">{d.group}</span>
              </button>
            </li>
          ))}
        </ul>
        {!results.length && (
          <p className="p-2 text-sm text-muted-foreground">
            {english ? "No matching views" : "没有匹配的工作视图"}
          </p>
        )}
      </Dialog>
    </>
  );
}
