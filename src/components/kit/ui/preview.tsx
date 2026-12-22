"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, RotateCw, X, ZoomIn, ZoomOut } from "lucide-react";
import { useCopy } from "@/lib/locale";
import { defineCopy } from "@/lib/app-chrome";
import { useOverlayLifecycle } from "@/components/overlays/overlay-lifecycle";
import { cn } from "@/lib/utils";
import { downloadFileValue, objectUrlFor, type FileValue } from "@/components/kit/ui/file-utils";

const viewerCopy = defineCopy({
  "en-US": {
    preview: "Image preview",
    document: "File preview",
    out: "Zoom out",
    zoom: "Zoom in",
    reset: "Reset view",
    rotate: "Rotate",
    download: "Download",
    close: "Close",
    previous: "Previous image",
    next: "Next image",
  },
  "zh-CN": {
    preview: "图片预览",
    document: "文件预览",
    out: "缩小",
    zoom: "放大",
    reset: "还原图片",
    rotate: "旋转",
    download: "下载",
    close: "关闭",
    previous: "上一张",
    next: "下一张",
  },
});

const VIEWER = "fixed inset-0 z-[1100] flex animate-tier0-fade flex-col bg-workspace text-foreground";
const VIEWER_HEADER = "flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-popover px-4 py-2";
const TOOL_BUTTON =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-fill-hover focus-visible:bg-muted sm:pointer-fine:size-9 disabled:cursor-not-allowed disabled:opacity-40";

export interface ImagePreviewProps {
  images: FileValue[];
  /** Opaque studio background for transparent model artwork only. */
  modelSurface?: boolean;
  /** Index of the image shown; null = closed. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
}

/** ImagePreview — full-screen image viewer with prev / next, zoom, rotate and download. */
export function ImagePreview({ images, index, onIndexChange, modelSurface }: ImagePreviewProps) {
  const t = useCopy(viewerCopy);
  const pan = useRef<{ x: number; y: number } | null>(null);
  const open = index !== null && images.length > 0;
  const safeIndex = open ? Math.min(Math.max(index ?? 0, 0), images.length - 1) : 0;
  const image = open ? images[safeIndex] : null;
  const [transform, setTransform] = useState({ key: "", scale: 1, rotate: 0 });
  const imageKey = image ? `${image.uid}-${safeIndex}` : "";
  const scale = transform.key === imageKey ? transform.scale : 1;
  const rotate = transform.key === imageKey ? transform.rotate : 0;

  const { closeButtonRef } = useOverlayLifecycle({
    open,
    onOpenChange: (next) => {
      if (!next) onIndexChange(null);
    },
  });

  if (!open || !image || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("preview")}
      data-state="open"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" && safeIndex > 0) onIndexChange(safeIndex - 1);
        if (event.key === "ArrowRight" && safeIndex < images.length - 1) onIndexChange(safeIndex + 1);
      }}
      className={VIEWER}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onIndexChange(null);
      }}
    >
      <div className={VIEWER_HEADER}>
        <div className="min-w-0 flex-1 basis-32 truncate text-sm font-medium">
          {image.name}
          {images.length > 1 ? (
            <span className="ml-3 tabular-nums text-muted-foreground">
              {safeIndex + 1} / {images.length}
            </span>
          ) : null}
        </div>
        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1">
          <button
            type="button"
            aria-label={t("out")}
            disabled={scale <= 0.25}
            title={t("out")}
            className={TOOL_BUTTON}
            onClick={() => setTransform({ key: imageKey, scale: Math.max(0.25, scale - 0.25), rotate })}
          >
            <ZoomOut className="size-4" />
          </button>
          <button
            type="button"
            aria-label={t("zoom")}
            disabled={scale >= 4}
            title={t("zoom")}
            className={TOOL_BUTTON}
            onClick={() => setTransform({ key: imageKey, scale: Math.min(4, scale + 0.25), rotate })}
          >
            <ZoomIn className="size-4" />
          </button>
          <button
            type="button"
            className={cn(TOOL_BUTTON, "min-w-12 text-xs tabular-nums")}
            aria-label={t("reset")}
            title={t("reset")}
            onClick={() => setTransform({ key: imageKey, scale: 1, rotate: 0 })}
          >
            {Math.round(scale * 100)}%
          </button>
          <button
            type="button"
            aria-label={t("rotate")}
            title={t("rotate")}
            className={TOOL_BUTTON}
            onClick={() => setTransform({ key: imageKey, scale, rotate: (rotate + 90) % 360 })}
          >
            <RotateCw className="size-4" />
          </button>
          <button
            type="button"
            aria-label={t("download")}
            title={t("download")}
            className={TOOL_BUTTON}
            onClick={() => downloadFileValue(image)}
          >
            <Download className="size-4" />
          </button>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label={t("close")}
            title={t("close")}
            className={TOOL_BUTTON}
            onClick={() => onIndexChange(null)}
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div
        className={cn(
          "relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-3 py-6 sm:px-14",
          modelSurface && "tier0-model-surface",
        )}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onIndexChange(null);
        }}
      >
        <img
          key={imageKey + ":" + rotate + ":" + scale}
          src={image.url}
          onPointerDown={(event) => {
            if (scale <= 1 && rotate % 180 === 0) return;
            const target = event.currentTarget;
            pan.current = {
              x: event.clientX - (parseFloat(target.style.getPropertyValue("--image-x")) || 0),
              y: event.clientY - (parseFloat(target.style.getPropertyValue("--image-y")) || 0),
            };
            target.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const target = event.currentTarget;
            if (!pan.current || !target.hasPointerCapture(event.pointerId)) return;
            const rect = target.getBoundingClientRect();
            const clamp = (value: number, extent: number) =>
              Math.max(-extent / 2, Math.min(extent / 2, value)) + "px";
            target.style.setProperty("--image-x", clamp(event.clientX - pan.current.x, rect.width));
            target.style.setProperty("--image-y", clamp(event.clientY - pan.current.y, rect.height));
          }}
          onLostPointerCapture={() => {
            pan.current = null;
          }}
          alt={image.name}
          className={cn(
            "max-h-full max-w-full select-none object-contain",
            !modelSurface && "shadow-lg",
            (scale > 1 || rotate % 180 !== 0) && "touch-none cursor-grab active:cursor-grabbing",
          )}
          style={{
            translate: "var(--image-x, 0px) var(--image-y, 0px)",
            transform: `scale(${scale}) rotate(${rotate}deg)`,
          }}
          draggable={false}
        />
        {images.length > 1 ? (
          <>
            <button
              type="button"
              aria-label={t("previous")}
              disabled={safeIndex === 0}
              className={cn(TOOL_BUTTON, "absolute left-3 top-1/2 -translate-y-1/2 border bg-popover shadow-sm")}
              onClick={() => onIndexChange(safeIndex - 1)}
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              aria-label={t("next")}
              disabled={safeIndex === images.length - 1}
              className={cn(TOOL_BUTTON, "absolute right-3 top-1/2 -translate-y-1/2 border bg-popover shadow-sm")}
              onClick={() => onIndexChange(safeIndex + 1)}
            >
              <ChevronRight className="size-5" />
            </button>
          </>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export interface FilePreviewProps {
  /** File to show (PDF or any browser-viewable type); null = closed. */
  file: FileValue | null;
  onClose: () => void;
}

/** FilePreview — full-screen document viewer (PDF) with download. */
export function FilePreview({ file, onClose }: FilePreviewProps) {
  const open = file !== null;
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return;
    const { url, release } = objectUrlFor(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setObjectUrl(url);
    return () => {
      release();
      setObjectUrl(null);
    };
  }, [file]);

  const t = useCopy(viewerCopy);
  const { closeButtonRef } = useOverlayLifecycle({ open, onOpenChange: (next) => { if (!next) onClose(); } });

  if (!file || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      data-state="open"
      aria-label={t("document")}
      className={VIEWER}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
    >
      <div className={VIEWER_HEADER}>
        <div className="min-w-0 flex-1 basis-32 truncate text-sm font-medium">{file.name}</div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-label={t("download")}
            title={t("download")}
            className={TOOL_BUTTON}
            onClick={() => downloadFileValue(file)}
          >
            <Download className="size-4" />
          </button>
          <button ref={closeButtonRef} type="button" aria-label={t("close")} title={t("close")} className={TOOL_BUTTON} onClick={onClose}>
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 p-4">
        {objectUrl ? (
          <iframe title={file.name} src={objectUrl} className="size-full rounded-[4px] border-0 bg-white" />
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
