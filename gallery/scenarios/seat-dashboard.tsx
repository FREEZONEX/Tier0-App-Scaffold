import { useState } from "react";
import { Armchair, ChartNoAxesCombined, CircleGauge, Layers3, Users } from "lucide-react";
import { CategoryMix, ComparisonTile, ContributionPanel } from "@/components/charts/comparison-panels";
import { Segmented } from "@/components/kit/ui/segmented";
import { Card } from "@/components/ui/card";
import { PageHeader, ResponsivePage } from "@/components/ui";
import { PeriodTrend } from "@/components/charts/period-trend";
import { MetricHistory } from "@/components/ui/metric-history";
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
  const [mixView, setMixView] = useState("环形");
  const current = snapshots[time];
  const used = Object.values(current.used).reduce((a, b) => a + b, 0);
  const rate = (used / capacity) * 100;
  const peak = Math.max(...current.hourly);
  const peakHour = 8 + current.hourly.indexOf(peak);
  const sources = [
    { id: "reserved", label: "提前预约", color: "var(--tier0-highlight)" },
    { id: "walk-in", label: "现场签到", color: "var(--tier0-cat-2)" },
    { id: "guest", label: "访客登记", color: "var(--tier0-cat-3)" },
  ].map((source, i) => ({ ...source, value: current.bookings[i] }));

  return (
    <ResponsivePage
      aria-label="席位运营仪表板"
      className="@container min-h-dvh space-y-3 bg-workspace text-foreground"
    >
      <PageHeader
        title="席位运营仪表板"
        className="flex-row flex-wrap items-center justify-between gap-2 pb-0"
        actions={
          <Segmented
            size="sm"
            aria-label="统计截至时刻"
            options={["11:00", "16:00"]}
            value={time}
            onChange={setTime}
          />
        }
      />
      <div data-metrics="grouped" className="grid">
        <StatCard
          surface="featured"
          label="当前使用率"
          value={rate}
          unit="%"
          icon={<CircleGauge />}
          history={
            <MetricHistory
              variant="bars"
              values={current.hourly}
              label={"逐时在用席位 " + current.hourly.join("、")}
            />
          }
          footer={"在用 " + used + " / " + capacity + " 席"}
        />
        <StatCard
          label="可用席位"
          value={capacity - used}
          unit="席"
          icon={<Armchair />}
          footer={
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
              <span>
                工位 {zones[0].capacity + zones[1].capacity - current.used.north - current.used.south}
              </span>
              <span>专注 {zones[2].capacity - current.used.focus}</span>
              <span>协作 {zones[3].capacity - current.used.collab}</span>
            </div>
          }
        />
        <StatCard
          label="今日占用峰值"
          value={peak}
          unit="席"
          icon={<ChartNoAxesCombined />}
          footer={peakHour + ":00 达峰 · 使用率 " + ((peak / capacity) * 100).toFixed(0) + "%"}
          history={
            <MetricHistory values={current.hourly} label={"08:00 起在用席位 " + current.hourly.join("、")} />
          }
          accent="blue"
        />
      </div>
      <div className="grid gap-3 @[46rem]:grid-cols-[minmax(0,3fr)_minmax(19rem,2fr)]">
        <Card
          title={
            <>
              <ChartNoAxesCombined />
              逐时使用情况
            </>
          }
          actions={<span className="text-xs text-muted-foreground tabular-nums">08:00 – {time}</span>}
        >
          <PeriodTrend
            key={time}
            guides
            label="选择使用时刻"
            unit="席"
            labels={current.hourly.map((_, i) => String(i + 8).padStart(2, "0") + ":00")}
            series={[
              {
                id: "in-use",
                label: "在用",
                color: "var(--chart-1)",
                appearance: "area",
                areaColor: "var(--tier0-highlight)",
                values: current.hourly,
              },
            ]}
          />
        </Card>
        <Card
          title={
            <>
              <Users />
              在用席位来源
            </>
          }
          actions={
            <Segmented
              size="sm"
              aria-label="来源图形"
              options={["分段条", "环形"]}
              value={mixView}
              onChange={setMixView}
            />
          }
          className="[&>[data-slot=card-content]]:my-auto"
        >
          <CategoryMix
            layout={mixView === "分段条" ? "stacked" : "ring"}
            label="在用席位来源占比"
            items={sources}
            unit="席"
          />
        </Card>
      </div>
      <div className="grid gap-3 @[58rem]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Card
          title={
            <>
              <Layers3 />
              分区使用率
            </>
          }
        >
          <div className="grid gap-2 @xs:grid-cols-2 @[44rem]:grid-cols-4 @[58rem]:grid-cols-2">
            {zones.map((zone) => (
              <ComparisonTile
                compact
                key={zone.id}
                item={{ ...zone, value: current.used[zone.id] / zone.capacity }}
                format={{ style: "percent", maximumFractionDigits: 1 }}
                unit={`${current.used[zone.id]} / ${zone.capacity} 席`}
              />
            ))}
          </div>
        </Card>
        <ContributionPanel
          title="累计使用席时"
          items={zones.map((zone) => ({ ...zone, value: current.hours[zone.id] }))}
          unit="席时"
          target={current.targetHours}
          targetLabel="时段目标完成率"
        />
      </div>
    </ResponsivePage>
  );
}
