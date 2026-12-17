"use client";

import { useState } from "react";
import { defineCopy } from "@/lib/app-chrome";
import { useCopy } from "@/lib/locale";
import { sourceProps } from "@/lib/source-location";
import { type FileValue, isSafeFileUrl } from "./file-utils";
import { InspectionImage } from "./inspection-image";

const copy = defineCopy({
  "en-US": {
    illustration: "Illustration",
    photo: "Equipment photo",
    snapshot: "Camera snapshot",
    camera: "Camera feed",
    recording: "Recording",
    local: "Local image",
    unavailable: "Video unavailable",
  },
  "zh-CN": {
    illustration: "设备示意",
    photo: "设备实拍",
    snapshot: "现场抓拍",
    camera: "现场监控",
    recording: "本地录像",
    local: "本地图片",
    unavailable: "视频不可用",
  },
});

export type EquipmentSource =
  | { kind: "illustration" | "photo" | "local"; image: FileValue }
  | { kind: "snapshot"; image: FileValue; capturedAt: string }
  | { kind: "camera" | "recording"; url: string };

/** The caller supplies only media this viewer may see. The player does not poll or autoplay. */
export function EquipmentMedia({
  source,
  name,
  frameClassName,
  ...rest
}: {
  source?: EquipmentSource | null;
  name: string;
  frameClassName?: string;
}) {
  const t = useCopy(copy);
  if (!source || (source.kind === "snapshot" && !source.capturedAt.trim())) return null;
  const label = t(source.kind) + (source.kind === "snapshot" ? " · " + source.capturedAt : "");
  if ("image" in source) {
    return (
      <InspectionImage
        {...sourceProps(rest)}
        image={source.image}
        modelSurface={source.kind === "illustration"}
        frameClassName={frameClassName}
        alt={name + " · " + label}
        caption={label}
      />
    );
  }
  return (
    <VideoPane
      {...sourceProps(rest)}
      key={source.url}
      url={source.url}
      name={name}
      label={label}
      frameClassName={frameClassName}
    />
  );
}

function VideoPane({
  url,
  name,
  label,
  frameClassName,
  ...rest
}: {
  url: string;
  name: string;
  label: string;
  frameClassName?: string;
}) {
  const t = useCopy(copy);
  const [failed, setFailed] = useState(false);
  if (failed || !isSafeFileUrl(url) || /^data:/i.test(url.trim())) {
    return (
      <p role="status" className="py-4 text-sm text-muted-foreground">
        {name} · {t("unavailable")}
      </p>
    );
  }
  return (
    <figure {...sourceProps(rest)}>
      <div className={frameClassName ?? "h-48"}>
        <video
          controls
          playsInline
          muted
          preload="none"
          src={url}
          aria-label={name + " · " + label}
          className="size-full rounded-lg bg-black object-contain"
          onError={() => setFailed(true)}
        />
      </div>
      <figcaption className="mt-1.5 text-xs text-muted-foreground">{label}</figcaption>
    </figure>
  );
}
