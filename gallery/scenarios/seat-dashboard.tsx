import { useState } from "react";
import {
  Armchair,
  ChartNoAxesCombined,
  CircleGauge,
  Layers3,
  Users,
} from "lucide-react";
import {
  CategoryMix,
  ComparisonTile,
  ContributionPanel,
} from "@/components/charts/comparison-panels";
import { Segmented } from "@/components/kit/ui/segmented";
import { Card } from "@/components/ui/card";
import { MetricHistory, MetricTarget } from "@/components/ui/metric-history";
import { StatCard } from "@/components/ui/stat-card";

const zones = [
  { id: "north", label: "北区工位", capacity: 80, color: "var(--tier0-cat-1)" },
  { id: "south", label: "南区工位", capacity: 60, color: "var(--tier0-cat-2)" },
  { id: "focus", label: "专注区", capacity: 36, color: "var(--tier0-cat-3)" },
  { id: "collab", label: "协作区", capacity: 24, color: "var(--tier0-cat-5)" },
] as const;
const capacity = zones.reduce((sum, z) => sum + z.capacity, 0);
const snapshots = {
  "11:00": {
    used: { north: 62, south: 48, focus: 26, collab: 18 },
    hourly: [48, 115, 148, 154],
    bookings: [116, 30, 8],
    hours: { north: 176, south: 128, focus: 65, collab: 44 },
    targetHours: 480,
  },
  "16:00": {
    used: { north: 68, south: 46, focus: 28, collab: 14 },
    hourly: [48, 115, 148, 154, 107, 132, 168, 172, 156],
    bookings: [111, 34, 11],
    hours: { north: 428, south: 319, focus: 165, collab: 101 },
    targetHours: 1200,
  },
};
type Snapshot = keyof typeof snapshots;

export function SeatDashboard() {
  const [time, setTime] = useState<Snapshot>("16:00");
  const [mixView, setMixView] = useState("分段条");
  const current = snapshots[time];
  const used = Object.values(current.used).reduce((a, b) => a + b, 0);
  const rate = (used / capacity) * 100;
  const peak = Math.max(...current.hourly);
  const peakHour = 8 + current.hourly.indexOf(peak);
  const sources = [
    { id: "reserved", label: "提前预约", color: "var(--tier0-cat-1)" },
    { id: "walk-in", label: "现场签到", color: "var(--tier0-cat-2)" },
    { id: "guest", label: "访客登记", color: "var(--tier0-cat-3)" },
  ].map((source, i) => ({ ...source, value: current.bookings[i] }));

  return (
    <section
      aria-label="席位运营仪表板"
      className="@container min-w-0 space-y-4 bg-workspace p-4 text-foreground"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">席位运营仪表板</h1>
        <Segmented
          size="sm"
          aria-label="统计截至时刻"
          options={["11:00", "16:00"]}
          value={time}
          onChange={setTime}
        />
      </header>
      <div className="grid gap-3 @2xl:grid-cols-3">
        <StatCard
          surface="featured"
          tone="running"
          label="当前使用率"
          value={rate}
          unit="%"
          icon={<CircleGauge />}
          footer={<MetricTarget value={used} target={capacity} unit="席" targetLabel="总席位"/>}
        />
        <StatCard
          label="可用席位"
          value={capacity - used}
          unit="席"
          icon={<Armchair />}
          footer={
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>
                工位区{" "}
                {zones[0].capacity +
                  zones[1].capacity -
                  current.used.north -
                  current.used.south}
              </span>
              <span>专注区 {zones[2].capacity - current.used.focus}</span>
              <span>协作区 {zones[3].capacity - current.used.collab}</span>
            </div>
          }
        />
        <StatCard
          surface="muted"
          label="今日占用峰值"
          value={peak}
          unit="席"
          icon={<ChartNoAxesCombined />}
          footer={
            <div>
              <p className="text-xs text-muted-foreground">
                {peakHour}:00 达峰
              </p>
              <MetricHistory
                values={current.hourly}
                label={`08:00 起逐小时在用席位：${current.hourly.join("、")}`}
              />
            </div>
          }
        />
      </div>
      <Card
        title={
          <>
            <Layers3 />
            分区使用率
          </>
        }
      >
        <div className="grid gap-2 @xs:grid-cols-2 @2xl:grid-cols-4">
          {zones.map((zone) => (
            <ComparisonTile
              key={zone.id}
              surface="tinted"
              item={{ ...zone, value: current.used[zone.id] / zone.capacity }}
              format={{ style: "percent", maximumFractionDigits: 1 }}
              unit={`在用 ${current.used[zone.id]} / ${zone.capacity} 席`}
            />
          ))}
        </div>
      </Card>
      <div className="grid gap-3 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ContributionPanel
          title="累计使用席时"
          items={zones.map((zone) => ({
            ...zone,
            value: current.hours[zone.id],
          }))}
          unit="席时"
          target={current.targetHours}
          targetLabel="时段目标完成率"
        />
        <Card
          title={
            <>
              <Users />
              在用席位来源
            </>
          }
          actions={<Segmented size="sm" aria-label="来源图形" options={["分段条", "环形"]} value={mixView} onChange={setMixView}/>}
          className="[&>[data-slot=card-content]]:my-auto"
        >
          <CategoryMix layout={mixView === "分段条" ? "stacked" : "ring"} label="在用席位来源占比" items={sources} unit="席" />
        </Card>
      </div>
    </section>
  );
}
