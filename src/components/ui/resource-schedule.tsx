import { Fragment, useEffect, useRef, useState, type ReactNode, type KeyboardEvent } from "react";
import { Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "./button";
import { sourceProps } from "@/lib/source-location";
import { cn } from "@/lib/utils";
import { defineCopy } from "@/lib/app-chrome";
import { useCopy } from "@/lib/locale";

const copy = defineCopy({
  "en-US": { available: "Available", booked: "Booked", earlier: "Earlier times", later: "Later times" },
  "zh-CN": { available: "可约", booked: "已约", earlier: "查看更早时段", later: "查看更晚时段" },
});

type SlotProps = {
  label: string;
  booked: boolean;
  onSelect: () => void;
  /** Omit inside a matrix where the time already appears in the column heading. */
  children?: ReactNode;
  className?: string;
};

/** A booking request opens the caller's review step. Occupied slots remain operable. */
export function ScheduleSlot({ label, booked, onSelect, children, className, ...rest }: SlotProps) {
  return (
    <button
      {...sourceProps(rest)}
      type="button"
      className={cn("tier0-slot", className)}
      data-booked={booked || undefined}
      aria-label={label}
      title={label}
      onClick={onSelect}
    >
      {booked ? <Check aria-hidden size={15} strokeWidth={2.5} /> : <Plus aria-hidden size={15} />}
      {children}
    </button>
  );
}

type Resource = { id: string; label: string; detail?: ReactNode };
type Period = { id: string; label: string; breakBefore?: boolean };
export type ResourceScheduleProps<R extends Resource, P extends Period> = {
  label: string;
  resourceLabel: string;
  resources: readonly R[];
  periods: readonly P[];
  isBooked: (resource: R, period: P) => boolean;
  onSelect: (resource: R, period: P) => void;
  bookedLabel?: string;
  availableLabel?: string;
};

/** Binary availability at the intersection of a resource and a period.
 * Provide only the visible range. Keep reservation validation and persistence in the caller. */
export function ResourceSchedule<R extends Resource, P extends Period>({
  label,
  resources,
  periods,
  resourceLabel,
  isBooked,
  onSelect,
  bookedLabel,
  availableLabel,
  ...rest
}: ResourceScheduleProps<R, P>) {
  const t = useCopy(copy);
  const booked = bookedLabel ?? t("booked");
  const available = availableLabel ?? t("available");
  const [active, setActive] = useState<string>();
  const [focus, setFocus] = useState<string>();
  const viewport = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ left: true, right: true });
  const breaks = periods.filter((p) => p.breakBefore).length;
  const gap = 18;
  const extra = breaks * gap;

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    function update() {
      if (!el) return;
      const left = el.scrollLeft < 1;
      const right = el.scrollWidth - el.clientWidth - el.scrollLeft < 1;
      setEnds((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    }
    update();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : undefined;
    observer?.observe(el);
    if (el.firstElementChild) observer?.observe(el.firstElementChild);
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      observer?.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, []);

  function shift(direction: number) {
    const el = viewport.current;
    const headings = el?.querySelectorAll("thead th");
    if (!el || !headings?.length) return;
    const edge = headings[0].getBoundingClientRect().right;
    const offsets = Array.from(headings)
      .slice(1)
      .map((h) => h.getBoundingClientRect().left - edge);
    const next = direction > 0 ? offsets.find((x) => x > 1) : offsets.reverse().find((x) => x < -1);
    if (next != null) el.scrollBy({ left: next });
  }

  // Keep normal Tab behaviour. Arrows let the user compare the same time across rows.
  function move(event: KeyboardEvent<HTMLTableCellElement>, row: number, col: number) {
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key];
    if (!step || event.metaKey || event.ctrlKey || event.altKey) return;
    const next = event.currentTarget
      .closest("tbody")
      ?.rows[row + step[0]]?.querySelectorAll<HTMLButtonElement>("td button")[col + step[1]];
    if (next) {
      event.preventDefault();
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  return (
    <div
      {...sourceProps(rest)}
      ref={viewport}
      data-table-scroll="true"
      className="tier0-schedule min-w-0 max-w-full overflow-x-auto"
      onPointerLeave={() => setActive(undefined)}
    >
      <table
        aria-label={label}
        style={{ minWidth: `calc(var(--schedule-label) + ${periods.length * 4}rem + ${extra}px)` }}
      >
        <colgroup>
          <col style={{ width: "var(--schedule-label)" }} />
          {periods.map((period) => (
            <Fragment key={period.id}>
              {period.breakBefore && <col style={{ width: gap }} />}
              <col />
            </Fragment>
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col">
              {ends.left && ends.right ? (
                resourceLabel
              ) : (
                <div className="flex">
                  <span className="sr-only">{resourceLabel}</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t("earlier")}
                    disabled={ends.left}
                    onClick={() => shift(-1)}
                  >
                    <ChevronLeft />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t("later")}
                    disabled={ends.right}
                    onClick={() => shift(1)}
                  >
                    <ChevronRight />
                  </Button>
                </div>
              )}
            </th>
            {periods.map((period) => (
              <Fragment key={period.id}>
                {period.breakBefore && <td aria-hidden="true" data-break="" />}
                <th scope="col" data-active={(active ?? focus) === period.id || undefined}>
                  {period.label}
                </th>
              </Fragment>
            ))}
          </tr>
        </thead>
        <tbody>
          {resources.map((resource, row) => (
            <tr key={resource.id}>
              <th scope="row">
                <span>{resource.label}</span>
                {resource.detail != null && <small>{resource.detail}</small>}
              </th>
              {periods.map((period, col) => {
                const taken = isBooked(resource, period);
                const state = taken ? booked : available;
                return (
                  <Fragment key={period.id}>
                    {period.breakBefore && <td aria-hidden="true" data-break="" />}
                    <td
                      data-active={(active ?? focus) === period.id || undefined}
                      onPointerEnter={(e) => {
                        if (e.pointerType !== "touch") setActive(period.id);
                      }}
                      onFocus={() => {
                        setActive(undefined);
                        setFocus(period.id);
                      }}
                      onBlur={() => setFocus(undefined)}
                      onKeyDown={(e) => move(e, row, col)}
                    >
                      <ScheduleSlot
                        label={[resource.label, period.label, state].join(" ")}
                        booked={taken}
                        onSelect={() => onSelect(resource, period)}
                      >
                        {taken ? <span>{state}</span> : null}
                      </ScheduleSlot>
                    </td>
                  </Fragment>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
