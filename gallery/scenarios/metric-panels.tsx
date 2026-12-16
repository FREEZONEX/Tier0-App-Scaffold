import { useState } from "react";
import { Activity, Factory, Gauge, Scale, TrendingUp } from "lucide-react";
import { PeriodTrend } from "@/components/charts/period-trend";
import { ChartSkeleton } from "@/components/charts/chart-skeleton";
import {
  CategoryMix,
  ComparisonTile,
  ContributionPanel,
} from "@/components/charts/comparison-panels";
import { AsyncView } from "@/components/data/async-view";
import { Segmented } from "@/components/kit/ui/segmented";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricHistory, MetricTarget } from "@/components/ui/metric-history";
import { StatCard } from "@/components/ui/stat-card";

const workshops = [
  { id: "machining", name: "精加工", actual: 1860, target: 2100, color: "var(--tier0-cat-1)" },
  { id: "assembly", name: "装配", actual: 1240, target: 1500, color: "var(--tier0-cat-2)" },
  { id: "finishing", name: "表面处理", actual: 980, target: 1200, color: "var(--tier0-cat-3)" },
];
const actual = workshops.reduce((sum, w) => sum + w.actual, 0);
const target = workshops.reduce((sum, w) => sum + w.target, 0);
const history = [3580, 3710, 3660, 3900, 3820, 3950, actual];

const standard = {
  id: "standard",
  label: "标准工况",
  value: 142.7241,
  color: "var(--tier0-cat-1)",
};
const conditions = [
  standard,
  {
    id: "heavy",
    label: "高负荷",
    value: 159.0397,
    color: "var(--tier0-cat-2)",
  },
  {
    id: "light",
    label: "低负荷",
    value: 124.2193,
    color: "var(--tier0-cat-5)",
  },
  { id: "summer", label: "夏季", value: 163.2447, color: "var(--tier0-cat-3)" },
];
const gains = [
  {
    id: "energy",
    label: "节能收益",
    value: 12.85,
    color: "var(--tier0-cat-1)",
  },
  {
    id: "carbon",
    label: "碳配额收益",
    value: 4.52,
    color: "var(--tier0-cat-2)",
  },
  { id: "peak", label: "谷电收益", value: 3.28, color: "var(--tier0-cat-3)" },
  {
    id: "service",
    label: "维护节省",
    value: 1.86,
    color: "var(--tier0-cat-4)",
  },
];

export function MetricPanels() {
  const [trendView, setTrendView] = useState("面积");
  return (
    <section className="@container min-w-0 space-y-3 bg-workspace p-4">
      <h1 className="text-xl font-semibold tracking-tight">车间能效分析</h1>
      <div data-metrics="grouped" className="grid">
        <StatCard
          surface="featured"
          label="今日用电"
          value={actual}
          unit="kWh"
          icon={<Gauge />}
          history={<MetricTarget variant="ring" value={actual} target={target} unit="kWh" />}
          footer={"计划用量 " + target.toLocaleString() + " kWh"}
        />
        <StatCard
          label="近七日平均用电"
          value={Math.round(
            history.reduce((a, b) => a + b, 0) / history.length,
          )}
          unit="kWh"
          icon={<TrendingUp />}
          footer={
            <MetricHistory compact
              values={history}
              label={`近七日用电量（kWh）：${history.join("、")}`}
            />
          }
        />
        <StatCard
          label="今日剩余计划用量"
          value={target - actual}
          unit="kWh"
          icon={<Activity />}
          footer={"计划用量 " + target.toLocaleString() + " kWh"}
        />
      </div>
      <Card
        title={
          <>
            <Factory />
            各车间用电进度
          </>
        }
      >
        <div className="grid gap-3 @xl:grid-cols-3">
          {workshops.map((w) => (
            <Card key={w.name} variant="plain" headingLevel={3} title={w.name}>
              <p className="text-xl font-semibold tabular-nums">
                {w.actual.toLocaleString()}{" "}
                <small className="text-xs font-normal text-muted-foreground">
                  kWh
                </small>
              </p>
              <div className="mt-2">
                <MetricTarget value={w.actual} target={w.target} showTarget unit="kWh" />
              </div>
            </Card>
          ))}
        </div>
      </Card>
      <Card title="近七日用电对比" actions={<Segmented size="sm" aria-label="趋势图形" options={["折线", "面积"]} value={trendView} onChange={setTrendView} />}>
        <PeriodTrend guides summaryFor="current" label="选择用电统计日" unit="kWh" labels={["第1日","第2日","第3日","第4日","第5日","第6日","第7日"]}
          series={[
            { id: "current", label: "本期", appearance: trendView === "面积" ? "area" : "line", values: history, color: "var(--tier0-cat-1)", areaColor:"var(--tier0-highlight)" },
            { id: "prior", label: "去年同期", appearance: "reference", values: [3450, 3690, 3740, 3810, 3660, 3870, 3920], color: "var(--tier0-cat-2)" },
          ]}/>
      </Card>
      <ComparisonSections />
    </section>
  );
}

// Existing standalone links open directly on the same comparison panels.
export function ComparisonPanels() {
  return (
    <section className="@container min-w-0 space-y-3 bg-workspace p-4">
      <h1 className="text-xl font-semibold tracking-tight">产品单耗与收益</h1>
      <ComparisonSections />
    </section>
  );
}

export function ChartStates() {
  const [state, setState] = useState("加载中");
  const total = state === "全部为零" ? 0 : actual;
  const pending = state === "加载中";
  const absent = state === "无记录";
  // Hold each request snapshot for inspection. Generated apps pass useRequest's real result.
  const rows = workshops.map((w) => ({
    id: w.id, label: w.name, color: w.color, value: state === "全部为零" ? 0 : w.actual,
  }));
  const data = state === "加载中" ? null : state === "无记录" ? [] : rows;
  return (
    <section className="@container min-w-0 space-y-3 bg-workspace p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">车间用电</h1>
        <Segmented size="sm" aria-label="图表数据状态" options={["加载中", "有数据", "全部为零", "无记录"]} value={state} onChange={setState} />
      </header>
      <div className="grid gap-3 @xl:grid-cols-2">
        <StatCard label="今日用电" icon={<Gauge/>} tone="running" surface="featured"
          value={pending ? <ChartSkeleton variant="metric" label="正在加载今日用电"/> : absent ? "—" : total}
          unit={pending || absent ? undefined : "kWh"}/>
        <StatCard label="计量车间" icon={<Factory/>} value={pending ? <ChartSkeleton variant="metric" label="正在加载车间数"/> : absent ? "—" : rows.length}
          unit={pending || absent ? undefined : "个"}/>
      </div>
      <div className="grid gap-3 @3xl:grid-cols-2">
        <AsyncView
          result={{ data, error: null, isLoading: state === "加载中", refresh: () => setState("有数据") }}
          loading={<>
            <Card title="近七日用电" className="col-span-full"><ChartSkeleton variant="trend"/></Card>
            <Card title="各车间用电量"><ChartSkeleton label="正在加载各车间用电量" /></Card>
            <Card title="用电构成"><ChartSkeleton variant="ring" label="正在加载用电构成" /></Card>
          </>}
          empty={<Card className="col-span-full"><EmptyState size="sm" title="当前时段暂无用电记录" /></Card>}
        >
          {(items) => <>
            <Card title="近七日用电" className="col-span-full"><PeriodTrend label="用电统计日" unit="kWh"
              labels={history.map((_, i) => `第${i + 1}日`)}
              series={[{id:"usage", label:"用电量", color:"var(--tier0-cat-1)", values: total ? history : history.map(() => 0)}]}/></Card>
            <ContributionPanel title="各车间用电量" items={items} unit="kWh" />
            <Card title="用电构成"><CategoryMix label="车间用电占比" items={items} unit="kWh" /></Card>
          </>}
        </AsyncView>
      </div>
    </section>
  );
}

function ComparisonSections() {
  return (
    <>
      <Card
        title={
          <>
            <Scale />
            工况单耗对比
          </>
        }
        actions={<span className="text-sm text-muted-foreground">tce / 单位产品</span>}
      >
        <div className="grid gap-2 @xs:grid-cols-2 @2xl:grid-cols-4">
          {conditions.map((item) => (
            <ComparisonTile
              key={item.id}
              item={item}
              surface="tinted"
              baseline={item.id === standard.id ? undefined : standard}
              better="lower"
            />
          ))}
        </div>
      </Card>
      <ContributionPanel
        title="年度经济效益"
        items={gains}
        unit="万元"
        target={50}
        targetLabel="年度目标完成率"
      />
    </>
  );
}
