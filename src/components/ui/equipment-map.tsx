"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { sourceProps } from "@/lib/source-location";
import { isSafeFileUrl } from "@/components/kit/ui/file-utils";
import { ZoomControls } from "./zoom-controls";
import type { EquipmentTile } from "./equipment-board";

/** Pin coordinates use percentages of the supplied plan. Keep positions fixed across filters. */
export type EquipmentPin = EquipmentTile & {
  x: number;
  y: number;
  tag: string;
  /** Short, identifiable code for the unzoomed mobile overview. */
  compactTag?: string;
};

export function EquipmentMap({
  label,
  background,
  items,
  selectedId,
  onSelect,
  appearance,
  showGrid = true,
  aspect = 1000 / 650,
  ...rest
}: {
  label: string;
  /** A renderer owns the selected footprint inside its floor projection. */
  background: ReactNode | ((selectedId: string) => ReactNode);
  items: readonly EquipmentPin[];
  selectedId: string;
  onSelect: (id: string) => void;
  /** Projected model and schematic layers own their graphics. Pins only carry labels. */
  appearance?: "model" | "wireframe";
  /** Turn off the backdrop when a supplied drawing already includes a grid. */
  showGrid?: boolean;
  aspect?: number;
}) {
  const viewportId = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [scale, setScale] = useState(1);

  // Measure the rendered pin, including the margin on a vertically centered floor.
  // Constrain scrolling to the map so selecting equipment never moves the outer page.
  useLayoutEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const center = () => {
      const pin = plane.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!pin || (scale === 1 && appearance)) {
        box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
        box.scrollTop = (box.scrollHeight - box.clientHeight) / 2;
        return;
      }
      const area = box.getBoundingClientRect();
      const bounds = pin.getBoundingClientRect();
      box.scrollLeft += bounds.left + bounds.width / 2 - area.left - box.clientWidth / 2;
      box.scrollTop += bounds.top + bounds.height / 2 - area.top - box.clientHeight / 2;
    };
    center();
    const resize = new ResizeObserver(center);
    resize.observe(box);
    return () => resize.disconnect();
  }, [scale, selectedId, aspect, appearance]);

  return (
    <div
      {...sourceProps(rest)}
      data-appearance={appearance}
      className="tier0-map relative w-full min-w-0 overflow-hidden rounded-xl border bg-card shadow-card"
    >
      {/* Reserve the unzoomed plane even outside EquipmentBoard. */}
      {appearance && <div aria-hidden="true" className="pointer-events-none w-full" style={{ aspectRatio: aspect }} />}
      <div
        id={viewportId}
        className="tier0-map-view"
        data-dot-grid={showGrid || undefined}
        data-zoomed={scale > 1 || undefined}
        ref={viewport}
        role="group"
        aria-label={label}
        tabIndex={scale > 1 ? 0 : -1}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0 || (e.target as HTMLElement).closest("button"))
            return;
          const box = e.currentTarget;
          if (box.scrollWidth <= box.clientWidth && box.scrollHeight <= box.clientHeight) return;
          box.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, left: box.scrollLeft, top: box.scrollTop };
        }}
        onPointerMove={(e) => {
          const origin = drag.current;
          if (!origin) return;
          e.currentTarget.scrollLeft = origin.left + origin.x - e.clientX;
          e.currentTarget.scrollTop = origin.top + origin.y - e.clientY;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <div
          ref={plane}
          className="tier0-map-plane"
          data-projected={typeof background === "function" || undefined}
          style={{
            // Fit both axes at 100%. Only this plane grows when zoomed.
            width: appearance
              ? `calc(min(100cqw, 100cqh * ${aspect}) * ${scale})`
              : scale * 100 + "%",
            aspectRatio: aspect,
            minWidth: `calc(var(--map-min-width, 610px) * ${scale})`,
          }}
        >
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {typeof background === "function" ? background(selectedId) : background}
          </div>
          {items.map((item) => (
            <button
              key={item.id}
              className="tier0-map-pin"
              type="button"
              aria-pressed={selectedId === item.id}
              data-tone={item.tone}
              style={{ left: item.x + "%", top: item.y + "%" }}
              title={appearance ? [item.name, item.tag, item.status].join(" · ") : undefined}
              aria-label={[item.name, item.location, item.status, item.metric, item.reading, item.condition]
                .filter(Boolean)
                .join("，")}
              onClick={() => onSelect(item.id)}
            >
              <span className="tier0-map-tag">
                <span className="tier0-pin-label flex items-center gap-1.5">
                  <i className="size-2 shrink-0 rounded-full" />
                  <strong>{appearance === "wireframe" ? "#" + item.tag : item.name}</strong>
                  {appearance && item.compactTag && (
                    <strong className="tier0-pin-compact">{item.compactTag}</strong>
                  )}
                </span>
                {!appearance && (
                  <span className="flex w-full items-center justify-between gap-1">
                    <span>{item.tag}</span>
                    <span>{item.status}</span>
                  </span>
                )}
              </span>
              {!appearance && item.thumbnail && isSafeFileUrl(item.thumbnail) && (
                <img
                  alt=""
                  draggable={false}
                  key={item.thumbnail}
                  src={item.thumbnail}
                  onError={(e) => {
                    e.currentTarget.hidden = true;
                  }}
                />
              )}
            </button>
          ))}
        </div>
      </div>
      <ZoomControls
        className="tier0-map-tools absolute right-3 bottom-3"
        controls={viewportId}
        value={scale}
        onChange={(next) => {
          const box = viewport.current;
          if (next === scale && box) {
            box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
            box.scrollTop = (box.scrollHeight - box.clientHeight) / 2;
          }
          setScale(next);
        }}
      />
    </div>
  );
}
