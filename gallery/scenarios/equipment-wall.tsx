import { useMapView } from "./use-map-view";
import { useEffect, useRef, useState } from "react";
import { Activity, ImagePlus, RotateCcw, Box, Layers, LayoutGrid } from "lucide-react";
import { toast } from "sonner";
import { MonitorLayout } from "@/components/layouts/MonitorLayout";
import { EquipmentBoard } from "@/components/ui/equipment-board";
import { FactoryFloor, positionOf } from "./factory-floor";
import { Button, Card, ViewToggle, EquipmentMap, StatusBadge } from "@/components/ui";
import { PeriodTrend } from "@/components/charts/period-trend";
import { Segmented } from "@/components/kit/ui/segmented";
import { EquipmentMedia, type EquipmentSource } from "@/components/kit/ui/equipment-media";
import "./equipment-wall.css";
import { parts } from "./parts";

const labels = [
  "17:30",
  "17:33",
  "17:36",
  "17:39",
  "17:42",
  "17:45",
  "17:48",
  "17:51",
  "17:54",
  "17:57",
  "18:00",
];
const stations = [
  {
    id: "M03",
    name: "高速贴片机",
    line: "SMT-03",
    position: "贴装位",
    image: parts.placement,
    status: "停机",
    tone: "error",
    metric: "吸嘴真空度",
    unit: "kPa",
    values: [67, 68, 66, 61, 34, 32, 31, 32, 30, 31, 30],
    condition: "2 号吸嘴真空不足",
    since: "17:42",
  },
  {
    id: "P06",
    name: "锡膏印刷机",
    line: "SMT-06",
    position: "印刷位",
    image: parts.printer,
    status: "换线",
    tone: "paused",
    metric: "印刷速度",
    unit: "mm/s",
    values: [45, 48, 46, 50, 44, 46, 41, 0, 0, 0, 0],
    condition: "等待首件确认",
    since: "17:51",
  },
  {
    id: "R01",
    name: "回流焊炉",
    line: "SMT-01",
    position: "焊接位",
    image: parts.oven,
    status: "运行",
    tone: "running",
    metric: "第 8 温区",
    unit: "°C",
    values: [232, 236, 238, 240, 238, 241, 243, 246, 244, 242, 243],
  },
  {
    id: "A02",
    name: "AOI 检测机",
    line: "SMT-02",
    position: "炉后检测",
    image: parts.aoi,
    status: "运行",
    tone: "running",
    metric: "检测节拍",
    unit: "s/板",
    values: [9, 10, 10, 11, 10, 9, 8, 8, 10, 9, 8],
  },
  {
    id: "L04",
    name: "自动上板机",
    line: "SMT-04",
    position: "上板位",
    image: parts.loader,
    status: "运行",
    tone: "running",
    metric: "剩余板数",
    unit: "片",
    values: [12, 6, 48, 42, 36, 30, 24, 18, 12, 6, 46],
  },
  {
    id: "S05",
    name: "SPI 检测机",
    line: "SMT-05",
    position: "印后检测",
    image: parts.spi,
    status: "运行",
    tone: "running",
    metric: "锡膏厚度",
    unit: "µm",
    values: [115, 114, 112, 116, 119, 121, 120, 117, 115, 114, 118],
  },
] as const;
type Station = (typeof stations)[number];

const filters = ["全部", "运行", "停机", "换线"].map((value) => ({
  value,
  label: value + " " + stations.filter((s) => value === "全部" || s.status === value).length,
}));
const formats = ["image/png", "image/jpeg", "image/webp", "video/mp4", "video/webm"];

// Local preview is scoped to this machine. Never label a file or a drawing as a live feed.
function Detail({ station, owner }: { station: Station; owner?: string }) {
  const file = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ url: string; video: boolean; name: string }>();
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  const source: EquipmentSource = !preview
    ? { kind: "illustration", image: station.image }
    : preview.video
      ? { kind: "recording", url: preview.url }
      : { kind: "local", image: { uid: preview.url, name: preview.name, url: preview.url } };
  return (
    <Card
      className="equipment-focus h-full"
      title={
        <>
          <Activity />
          {station.name}
        </>
      }
      actions={
        <Button
          size="sm"
          variant="outline"
          onClick={() => (preview ? setPreview(undefined) : file.current?.click())}
          title={preview ? "清除本地预览" : "选择本地图片或录像，仅在此设备预览"}
        >
          {preview ? (
            <>
              <RotateCcw />
              恢复示意
            </>
          ) : (
            <>
              <ImagePlus />
              本地预览
            </>
          )}
        </Button>
      }
    >
      <input
        hidden
        type="file"
        accept={formats.join(",")}
        ref={file}
        aria-label="选择设备图片或录像"
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (!f) return;
          if (!formats.includes(f.type)) {
            toast.error("请选择 PNG、JPEG、WebP 图片或 MP4、WebM 录像");
            return;
          }
          setPreview({ url: URL.createObjectURL(f), video: f.type.startsWith("video/"), name: f.name });
        }}
      />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-1 text-muted-foreground">
        <span>
          {station.line} · {station.position} · {station.id}
        </span>
        <StatusBadge tone={station.tone} status={station.status} />
      </div>
      <EquipmentMedia name={station.name} source={source} frameClassName="equipment-frame" />
      {"condition" in station && (
        <div className="flex flex-wrap items-center justify-between gap-1 py-3">
          <strong className={station.tone === "error" ? "text-state-error-fg" : "text-state-paused-fg"}>
            {station.since} · {station.condition}
          </strong>
          <span className="text-muted-foreground">{owner ? "跟进人 " + owner : "待指派"}</span>
        </div>
      )}
      <div className="mt-1 space-y-3 border-t pt-4">
        <p className="font-semibold">最近 30 分钟</p>
        <PeriodTrend
          label={station.name + " · " + station.metric}
          guides
          labels={labels}
          unit={station.unit}
          series={[
            {
              id: station.id,
              label: station.metric,
              values: station.values,
              appearance: "area",
              color:
                station.tone === "error"
                  ? "var(--state-error-fg)"
                  : station.tone === "paused"
                    ? "var(--state-paused-fg)"
                    : "var(--chart-1)",
            },
          ]}
        />
      </div>
    </Card>
  );
}

export function EquipmentPreview() {
  return (
    <div className="w-full max-w-xl">
      <Detail station={stations[0]} />
    </div>
  );
}

export function useWallView(initialView?: "floor" | "wireframe" | "cards") {
  const [view, setView] = useMapView("floor", "cards", initialView);
  const [filter, setFilter] = useState("全部");
  const [id, select] = useState<string>(stations[0].id);
  return { view, setView, filter, setFilter, id, select };
}

export function WallExample({ initialView }: { initialView: "floor" | "wireframe" | "cards" }) {
  const controls = useWallView(initialView);
  return <Wall owners={{}} controls={controls} />;
}

export function Wall({
  owners,
  controls,
}: {
  owners: Record<string, string>;
  controls: ReturnType<typeof useWallView>;
}) {
  const { view, setView, filter, setFilter, id, select } = controls;
  const visible = stations.filter((s) => filter === "全部" || s.status === filter);
  const current = visible.find((s) => s.id === id) ?? visible[0];
  const items = visible.map((s) => ({
    ...s,
    location: s.line + " · " + s.position,
    thumbnail: s.image.url,
    reading: s.values.at(-1) + " " + s.unit,
  }));
  return (
    <MonitorLayout
      title="设备大屏"
      subtitle="一车间 · 重点设备 · 样例快照"
      updatedAt="2026-12-14T18:00:00"
      dataState="stale"
      filters={
        <>
          <ViewToggle
            showLabels
            value={view}
            onChange={setView}
            label="设备视图"
            items={[
              { value: "floor", label: "实物模型", icon: <Box /> },
              { value: "wireframe", label: "线框轴测", icon: <Layers /> },
              { value: "cards", label: "设备卡片", icon: <LayoutGrid /> },
            ]}
          />
          <Segmented
            options={filters}
            value={filter}
            onChange={(v) => {
              setFilter(v);
              if (v !== "全部" && current.status !== v) select(stations.find((s) => s.status === v)?.id ?? "");
              else select(current.id);
            }}
            aria-label="设备状态"
          />
        </>
      }
    >
      <div className="monitor-board">
        <EquipmentBoard
          label="重点设备"
          selectedId={current.id}
          onSelect={select}
          items={items}
          overview={
            view !== "cards" ? (
              <EquipmentMap
                label="一车间设备布局示意"
                appearance={view === "wireframe" ? "wireframe" : "model"}
                background={(id) => (
                  <FactoryFloor selectedId={id} visible={visible} wireframe={view === "wireframe"} />
                )}
                items={items.map((item) => ({
                  ...item,
                  ...positionOf(item.id),
                  tag: item.line,
                  compactTag: item.id,
                }))}
                selectedId={current.id}
                onSelect={select}
              />
            ) : undefined
          }
        >
          <Detail key={current.id} station={current} owner={owners[current.line]} />
        </EquipmentBoard>
      </div>
    </MonitorLayout>
  );
}
