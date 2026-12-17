"use client";

import { useRef, useState, type ReactNode } from "react";
import { ImageOff, Maximize2, ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCopy } from "@/lib/locale";
import { defineCopy } from "@/lib/app-chrome";
import { sourceProps } from "@/lib/source-location";
import { isSafeFileUrl, type FileValue } from "./file-utils";
import { ImagePreview } from "./preview";

const copy = defineCopy({
  "en-US": {
    inspect: "Magnify {name}",
    open: "Open {name}",
    unavailable: "Image unavailable",
    hint: "Select to magnify. Drag or use arrow keys, Escape to reset.",
  },
  "zh-CN": {
    inspect: "局部放大{name}",
    open: "查看大图{name}",
    unavailable: "图片不可用",
    hint: "点击放大，拖动或按方向键移动，Esc 退出",
  },
});

export interface InspectionImageProps {
  image: FileValue;
  /** Describe the object and identify reference artwork separately from captured evidence. */
  alt: string;
  caption?: ReactNode;
  className?: string;
  /** Size the image pane without affecting the caption. */
  frameClassName?: string;
  /** Keep transparent renderings on the same neutral surface when enlarged. */
  modelSurface?: boolean;
}

/** Local detail inspection. Both layers share object-fit and a percentage coordinate system. */
export function InspectionImage(props: InspectionImageProps) {
  return (
    <ImagePane
      key={props.image.uid + ":" + (props.image.url.startsWith("data:") ? "local" : props.image.url)}
      {...props}
    />
  );
}

function ImagePane({
  image,
  alt,
  caption,
  frameClassName,
  className,
  modelSurface,
  ...rest
}: InspectionImageProps) {
  const t = useCopy(copy);
  const [lens, setLens] = useState(false);
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState(false);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const point = useRef({ x: 50, y: 50 });
  const valid = !failed && isSafeFileUrl(image.url);
  // Avoid rerendering the workspace or allocating pointer listeners for each movement.
  function move(target: HTMLElement, x: number, y: number) {
    point.current = { x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) };
    target.style.setProperty("--inspect-x", point.current.x + "%");
    target.style.setProperty("--inspect-y", point.current.y + "%");
  }
  function moveToPointer(e: React.PointerEvent<HTMLButtonElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    move(
      e.currentTarget,
      ((e.clientX - box.left) / box.width) * 100,
      ((e.clientY - box.top) / box.height) * 100,
    );
  }
  return (
    <figure {...sourceProps(rest)} className={cn("min-w-0", className)}>
      <div
        className={cn(
          "relative isolate h-48 overflow-hidden rounded-lg bg-muted",
          modelSurface && "tier0-model-surface",
          frameClassName,
        )}
      >
        {valid ? (
          <>
            <button
              type="button"
              aria-label={t("inspect", { name: alt })}
              aria-pressed={lens}
              title={t("hint")}
              data-inspection=""
              className={cn(
                "absolute inset-0 block size-full overflow-hidden rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                lens ? "touch-none cursor-crosshair" : "cursor-zoom-in",
              )}
              onClick={(e) => {
                if (e.detail !== 0 && drag.current?.moved) return;
                if (e.detail === 0) move(e.currentTarget, 50, 50);
                setLens((v) => !v);
              }}
              onPointerDown={(e) => {
                drag.current = { x: e.clientX, y: e.clientY, moved: false };
                moveToPointer(e);
                if (lens) e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!lens) return;
                const start = drag.current;
                if (start && e.buttons && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4)
                  start.moved = true;
                moveToPointer(e);
              }}
              onKeyDown={(e) => {
                if (!lens) return;
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  setLens(false);
                  return;
                }
                if (!["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(e.key)) return;
                e.preventDefault();
                move(
                  e.currentTarget,
                  point.current.x + (e.key === "ArrowRight" ? 5 : e.key === "ArrowLeft" ? -5 : 0),
                  point.current.y + (e.key === "ArrowDown" ? 5 : e.key === "ArrowUp" ? -5 : 0),
                );
              }}
            >
              <img
                alt={alt}
                src={image.url}
                loading="lazy"
                decoding="async"
                draggable={false}
                onError={() => setFailed(true)}
                className="block size-full select-none object-contain"
              />
              {lens ? (
                <span className="tier0-loupe" aria-hidden="true">
                  <img alt="" src={image.url} draggable={false} />
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className="absolute bottom-2 left-2 rounded-md bg-card/90 p-1.5 text-foreground shadow-xs"
                >
                  <ZoomIn className="size-4" />
                </span>
              )}
            </button>
            <button
              type="button"
              title={t("open", { name: alt })}
              aria-label={t("open", { name: alt })}
              className="absolute right-1 top-1 grid size-11 place-items-center rounded-lg text-foreground focus-visible:outline-ring"
              onClick={() => {
                setLens(false);
                setFull(true);
              }}
            >
              <span className="rounded-md bg-card/90 p-2 shadow-sm transition-colors hover:bg-card">
                <Maximize2 className="size-4" />
              </span>
            </button>
            {full && (
              <ImagePreview
                modelSurface={modelSurface}
                images={[image]}
                index={0}
                onIndexChange={(index) => setFull(index != null)}
              />
            )}
          </>
        ) : (
          <div
            role="status"
            className="flex size-full flex-col items-center justify-center gap-1 p-2 text-center text-xs text-muted-foreground"
          >
            <ImageOff className="size-5" />
            <span>
              {alt} · {t("unavailable")}
            </span>
          </div>
        )}
      </div>
      {caption && <figcaption className="mt-1.5 text-xs text-muted-foreground">{caption}</figcaption>}
    </figure>
  );
}
