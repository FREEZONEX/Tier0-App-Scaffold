import { hours, lines, plan } from "./shift-snapshot";
import industrialIcon from "@/assets/app-icons/industrial.png";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  useRouterState,
} from "@tanstack/react-router";
import {
  Boxes,
  ChartNoAxesCombined,
  CircleCheckBig,
  ClipboardCheck,
  Clock3,
  BellRing,
  Ruler,
  ArrowRight,
  CircleAlert,
  ListChecks,
  Truck,
  ChevronLeft,
  ChevronRight,
  Download,
  Factory,
  Gauge,
  LayoutDashboard,
  Monitor,
  PackageCheck,
  ScanLine,
  Search,
  Users,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import { LocaleContext } from "@/lib/locale";
import catalog from "../integrated-catalog.json";
import { Shell } from "@/components/Shell";
import { Toaster } from "@/components/toaster";
import { StationLayout } from "@/components/layouts/StationLayout";
import { ReviewLayout } from "@/components/layouts/ReviewLayout";
import { TaskSplit } from "@/components/layouts/task-layout";
import { Wall, useWallView } from "./equipment-wall";
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  RecordDetails,
  RecordSummary,
  RiskBanner,
  StatCard,
  StatusBadge,
  WorkbenchLayout,
  measureTolerance,
  ToleranceBar,
} from "@/components/ui";
import { DataTable } from "@/components/data";
import { ProgressBar } from "@/components/kit/ui/feedback";
import { Segmented } from "@/components/kit/ui/segmented";
import { Input } from "@/components/kit/ui/input";
import { Select } from "@/components/kit/ui/select";
import { Drawer } from "@/components/overlays/drawer";
import { ConfirmDialog } from "@/components/overlays/confirm-dialog";
import { MetricHistory } from "@/components/ui/metric-history";
import { PeriodTrend } from "@/components/charts/period-trend";
import type { NavModule } from "@/components/shell-modules";
import { InspectionImage } from "@/components/kit/ui/inspection-image";
import { StockLocation } from "./stock-location";
import { parts } from "./parts";
import "./industrial.css";

const modules = [
  { key: "SceneLineDispatch", workspace: "dispatch", label: "生产调度", href: "/", icon: LayoutDashboard },
  { key: "SceneStockStation", workspace: "station", label: "仓储工位", href: "/stock", icon: Warehouse },
  { key: "SceneQualityReview", workspace: "review", label: "质量判定", href: "/quality", icon: ClipboardCheck },
  { key: "SceneIndustrial", workspace: "monitor", label: "设备大屏", href: "/wall", icon: Monitor },
] satisfies NavModule[];
const industrial = catalog.find((app) => app.name === "SceneIndustrial")!;
const role = industrial.role!;
const user = { id: "example", username: "operator", displayName: "林晓峰", roles: [role], primaryRole: role };
type Line = (typeof lines)[number];
type Owners = Record<string, string>;
const statuses: Partial<
  Record<string, { status: string; tone: "paused" | "error"; progress: "exception" | "warning" }>
> = {
  "SMT-03": { status: "故障停机", tone: "error", progress: "exception" },
  "SMT-06": { status: "换线中", tone: "paused", progress: "warning" },
} as const;
const state = (line: Line) =>
  statuses[line.id] ?? ({ status: "运行中", tone: "running", progress: "normal" } as const);
const n = (value: number) => value.toLocaleString("zh-CN");
const yieldOf = (line: Line) => ((1 - line.bad / line.done) * 100).toFixed(2) + "%";
const sum = (key: "done" | "bad" | "plan" | "staff") => lines.reduce((v, r) => v + r[key], 0);
const output = sum("done");
const gap = output - plan.reduce((a, b) => a + b, 0);
const quality = ((1 - sum("bad") / output) * 100).toFixed(2) + "%";
// Hourly samples belong to the gallery only. Daily totals use the same denominator as the line table.
const rejects = [12, 20, 15, 11, 13, 15, 18, 14, 19, 17];
const metrics = [
  {
    label: "当班产量",
    value: n(output),
    unit: "PCS",
    detail: "班次计划 " + n(sum("plan")),
    icon: Boxes,
    accent: "brand" as const,
    variant: "bars" as const,
    history: hours,
  },
  {
    label: "计划达成率",
    value: ((output / sum("plan")) * 100).toFixed(1) + "%",
    detail: (
      <>
        较时段计划 <strong className="text-state-error-fg">{n(gap)} PCS</strong>
      </>
    ),
    icon: Gauge,
    accent: "blue" as const,
    variant: "area" as const,
    history: hours.map(
      (_, index) => (hours.slice(0, index + 1).reduce((a, b) => a + b, 0) / sum("plan")) * 100,
    ),
  },
  {
    label: "一次直通率",
    value: quality,
    detail: "首检不良 " + sum("bad") + " PCS",
    icon: CircleCheckBig,
    accent: "teal" as const,
    variant: "line" as const,
    history: hours.map((total, i) => 100 - (100 * rejects[i]) / total),
  },
  {
    label: "在岗人员",
    value: String(sum("staff")),
    unit: "/ 48 人",
    detail: (
      <>
        缺岗 <b className="text-state-paused-fg">{48 - sum("staff")}</b> 人
      </>
    ),
    icon: Users,
    accent: "violet" as const,
    variant: "step" as const,
    history: [45, 47, 48, 48, 43, 45, 48, 47, 47, sum("staff")],
  },
];

function download(owners: Owners) {
  const rows = lines.map((r) => [
    r.id,
    state(r).status,
    r.product,
    r.order,
    r.done,
    r.plan,
    r.bad,
    r.staff,
    owners[r.id] ?? "",
  ]);
  const csv = ["产线,状态,产品,工单,产量,计划,不良,在岗,跟进人", ...rows.map((r) => r.join(","))].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  link.download = "一车间-白班-样例.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function ShiftMetrics() {
  return (
    <>
      {metrics.map((m) => (
        <StatCard
          key={m.label}
          surface={m.label === "当班产量" ? "featured" : "default"}
          label={m.label}
          value={m.value}
          unit={m.unit}
          icon={<m.icon />}
          footer={m.detail}
          accent={m.accent}
          history={<MetricHistory variant={m.variant} values={m.history} label={"近十小时 · " + m.label} />}
        />
      ))}
    </>
  );
}

type Field = [string, (value: string) => void];

function Dispatch({
  owners,
  assign,
  filterState,
  searchState,
}: {
  owners: Owners;
  assign: (id: string, name: string) => void;
  filterState: Field;
  searchState: Field;
}) {
  const [filter, setFilter] = filterState;
  const [search, setSearch] = searchState;
  const [line, select] = useState<Line>();
  const [person, setPerson] = useState("");
  const [confirm, setConfirm] = useState(false);
  function open(row: Line) {
    select(row);
    setPerson(owners[row.id] ?? "");
  }
  const rows = lines.filter(
    (r) =>
      (filter === "全部" || (filter === "需关注" ? r.issue : !r.issue)) &&
      [r.id, r.product, r.order].join(" ").toLowerCase().includes(search.trim().toLowerCase()),
  );
  const issues = lines.filter((r) => r.issue);
  const index = rows.findIndex((r) => r.id === line?.id);
  const dirty = !!line && person !== (owners[line.id] ?? "");
  return (
    <WorkbenchLayout
      layout="split"
      header={
        <PageHeader
          title="生产调度"
          context={
            <>
              <Factory className="size-4" />
              一车间 · 白班
            </>
          }
          actions={
            <>
              <span className="mr-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <Clock3 className="size-4" />
                样例班次 · 18:00
              </span>
              <Button icon={<Download />} onClick={() => download(owners)}>
                导出班报
              </Button>
            </>
          }
        />
      }
      metricLayout="grouped"
      metrics={<ShiftMetrics />}
      priority={
        issues.length > 0 && (
          <Card
            title={
              <>
                <BellRing />
                异常跟进
              </>
            }
            actions={
              <span className="text-sm text-muted-foreground" role="status">
                {issues.filter((r) => !owners[r.id]).length} 项待指派
              </span>
            }
          >
            <div className="issue-queue divide-y divide-border-secondary">
              {issues.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 py-3 first:pt-1 last:pb-0">
                  {r.visual && <img className="issue-art" src={r.visual.url} alt="" aria-hidden="true" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong>{r.id}</strong>
                      <StatusBadge tone={state(r).tone} status={state(r).status} />
                    </div>
                    <p className="mt-1.5">{r.issue}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {r.time} 起 · {owners[r.id] || "待指派"}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={r.id + (owners[r.id] ? " 改派" : " 指派")}
                    onClick={() => open(r)}
                  >
                    {owners[r.id] ? "改派" : "指派"}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )
      }
      aside={
        <Card
          title={
            <>
              <ChartNoAxesCombined />
              小时产量
            </>
          }
        >
          <PeriodTrend
            guides
            labels={hours.map((_, i) => String(8 + i).padStart(2, "0") + ":00")}
            label="查看各时段产量"
            unit="PCS"
            series={[
              {
                id: "output",
                label: "实际",
                color: "var(--progress-fill)",
                appearance: "area",
                areaColor: "var(--tier0-highlight)",
                values: hours,
              },
              {
                id: "plan",
                label: "计划",
                color: "var(--muted-foreground)",
                appearance: "reference",
                values: plan,
              },
            ]}
          />
        </Card>
      }
    >
      <Card
        title={
          <>
            产线状态<span className="text-sm font-normal text-muted-foreground">{rows.length} 条</span>
          </>
        }
        flush
        actions={
          <>
            <Input
              size="sm"
              aria-label="搜索产线"
              placeholder="搜索产线、工单或产品"
              className="w-full sm:w-56"
              value={search}
              onChange={setSearch}
              prefix={<Search />}
              allowClear
            />
            <Segmented
              size="sm"
              aria-label="产线筛选"
              options={["全部", "需关注", "运行中"]}
              value={filter}
              onChange={setFilter}
            />
          </>
        }
      >
        {rows.length ? (
          <DataTable bare stackOnNarrow aria-label="产线状态" className="shift-queue">
            <thead>
              <tr>
                <th>产线</th>
                <th>状态</th>
                <th>产品 / 工单</th>
                <th className="text-right">实际 / 计划 (PCS)</th>
                <th>达成率</th>
                <th className="text-right">直通率</th>
                <th className="text-right">在岗 / 定员</th>
                <th className="text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong className="inline-flex items-center gap-2 whitespace-nowrap font-semibold">
                      {r.id}
                    </strong>
                  </td>
                  <td>
                    <StatusBadge status={state(r).status} tone={state(r).tone} />
                  </td>
                  <td data-label="产品 / 工单">
                    <div>
                      <span>{r.product}</span>
                      <div className="font-mono text-xs text-muted-foreground">{r.order}</div>
                    </div>
                  </td>
                  <td data-label="实际 / 计划" className="text-right tabular-nums">
                    <span>
                      {n(r.done)} <span className="text-muted-foreground">/ {n(r.plan)}</span>
                    </span>
                  </td>
                  <td data-label="达成率">
                    <ProgressBar
                      label={r.id + " " + state(r).status + " 达成率"}
                      percent={(r.done / r.plan) * 100}
                      format={(v) => v.toFixed(1) + "%"}
                      className="min-w-28 max-w-48"
                      status={state(r).progress}
                    />
                  </td>
                  <td data-label="直通率" className="text-right">
                    {yieldOf(r)}
                  </td>
                  <td data-label="在岗 / 定员" className="text-right">
                    <span className={r.staff < 6 ? "font-medium text-state-paused-fg" : ""}>{r.staff} / 6</span>
                  </td>
                  <td className="text-right">
                    <Button variant="ghost" size="sm" aria-label={r.id + " 详情"} onClick={() => open(r)}>
                      详情
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        ) : (
          <EmptyState
            title="没有匹配的产线"
            size="sm"
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setFilter("全部");
                  setSearch("");
                }}
              >
                清除筛选
              </Button>
            }
          />
        )}
      </Card>
      <Drawer
        title={line ? line.id + " · 产线详情" : "产线详情"}
        headerActions={line && index >= 0 && rows.length > 1 && (
          <div role="group" aria-label="切换产线" className="flex shrink-0 items-center gap-1 text-sm">
            <button type="button" data-bare-control="" className="grid size-8 min-h-[var(--tier0-target,2rem)] min-w-[var(--tier0-target,2rem)] place-items-center rounded transition-colors hover:bg-muted disabled:text-text-placeholder disabled:hover:bg-transparent"
              aria-label="上一条产线" disabled={dirty || index === 0} onClick={() => open(rows[index - 1])}>
              <ChevronLeft size={16} />
            </button>
            <span aria-live="polite" className="tabular-nums text-muted-foreground">{index + 1} / {rows.length}</span>
            <button type="button" data-bare-control="" className="grid size-8 min-h-[var(--tier0-target,2rem)] min-w-[var(--tier0-target,2rem)] place-items-center rounded transition-colors hover:bg-muted disabled:text-text-placeholder disabled:hover:bg-transparent"
              aria-label="下一条产线" disabled={dirty || index === rows.length - 1} onClick={() => open(rows[index + 1])}>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
        open={!!line}
        onOpenChange={(v) => {
          if (!v) select(undefined);
        }}
        size="md"
        footer={
          line?.issue && (
            <Button disabled={!person || person === owners[line.id]} onClick={() => setConfirm(true)}>
              指派跟进
            </Button>
          )
        }
      >
        {line && (
          <div className="space-y-4">
            <RecordSummary
              title={line.product}
              subtitle={"当前工单 · " + line.order}
              status={<StatusBadge tone={state(line).tone} status={state(line).status} />}
              media={
                line.visual && (
                  <InspectionImage
                    image={line.visual}
                    alt={line.visual.name.replace(/\.\w+$/, "")}
                    modelSurface
                    frameClassName="h-28"
                  />
                )
              }
              items={[
                { label: "当班产量 · PCS", value: n(line.done) },
                { label: "一次直通率", value: yieldOf(line) },
                { label: "在岗 / 定员", value: line.staff + " / 6" },
              ]}
            />
            <div className="space-y-2">
              <p className="flex justify-between gap-3">
                <span>计划达成率</span>
                <span className="text-muted-foreground">计划 {n(line.plan)} PCS</span>
              </p>
              <ProgressBar
                label={line.id + " 计划达成率"}
                percent={(line.done / line.plan) * 100}
                status={state(line).progress}
                format={(v) => v.toFixed(1) + "%"}
              />
            </div>
            {line.issue && (
              <RiskBanner severity={state(line).tone === "error" ? "error" : "warning"}>
                {line.time} · {line.issue}
              </RiskBanner>
            )}
            {line.issue && (
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <label className="font-medium" htmlFor="owner">跟进人</label>
                  {dirty && <Button variant="ghost" size="sm" onClick={() => setPerson(owners[line.id] ?? "")}>撤销选择</Button>}
                </div>
                <Select<string>
                  id="owner"
                  aria-label="跟进人"
                  placeholder="选择跟进人"
                  value={person || null}
                  onChange={(v) => setPerson(v ?? "")}
                  options={["陈立", "李工", "周晓宁"].map((value) => ({ value, label: value }))}
                />
              </div>
            )}
          </div>
        )}
      </Drawer>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={"指派 " + line?.id + " 异常"}
        description={`由${person}跟进「${line?.issue}」。仅修改样例跟进人，产线状态保持不变。`}
        confirmLabel="确认指派"
        onConfirm={() => {
          if (!line) return;
          assign(line.id, person);
          setConfirm(false);
          select(undefined);
          toast.success(line.id + " 已指派给" + person);
        }}
      />
    </WorkbenchLayout>
  );
}

function Stock({
  count,
  change,
  codeState,
}: {
  count: number;
  change: (value: number) => void;
  codeState: Field;
}) {
  const [code, setCode] = codeState;
  const scan = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const target = 12;
  // A hardware scanner types like a keyboard. Avoid opening a software keyboard on touch.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) scan.current?.focus();
  }, [count]);
  return (
    <StationLayout title="仓储工位" context="原料仓 · A-03 · 样例任务">
      <TaskSplit>
        <Card
          title={
            <>
              <PackageCheck />
              备料复核
            </>
          }
          actions={
            <StatusBadge tone={count === target ? "running" : "info"}>
              {count === target ? "已备齐" : "待复核"}
            </StatusBadge>
          }
        >
          <div className="grid gap-4 text-base">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-3">
                <p className="text-lg sm:text-xl font-semibold">贴片电容 100 nF · 0603</p>
                <p>
                  目标物料 <strong className="font-mono">CAP-100</strong>
                </p>
              </div>
              <InspectionImage
                image={parts.reel}
                alt="贴片电容料盘示意"
                className="w-1/3 max-w-52"
                modelSurface
                frameClassName="h-24 sm:h-28"
              />
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <b className="tabular-nums">
                已复核 {count} / {target} 盘
              </b>
              {count < target && <span className="text-muted-foreground">还需 {target - count} 盘</span>}
            </div>
            <ProgressBar
              label="备料进度"
              segments={target}
              percent={(count / target) * 100}
              showInfo={false}
              status={count === target ? "success" : "normal"}
            />
            {count < target ? (
              <form
                className="grid gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  scan.current?.focus();
                  if (code.trim().toUpperCase() !== "CAP-100") {
                    scan.current?.select();
                    setError("物料不符，请核对 CAP-100 后重新扫描");
                    return;
                  }
                  change(count + 1);
                  setCode("");
                  setError("");
                }}
              >
                <label htmlFor="scan" className="flex items-center gap-2">
                  <ScanLine />
                  扫描或输入物料码
                </label>
                <Input
                  id="scan"
                  placeholder="输入物料码，按回车确认"
                  ref={scan}
                  size="lg"
                  value={code}
                  autoComplete="off"
                  aria-invalid={!!error}
                  aria-describedby={error ? "scan-error" : undefined}
                  status={error ? "error" : undefined}
                  onChange={(v) => {
                    setCode(v);
                    setError("");
                  }}
                />
                {error && (
                  <div id="scan-error" role="alert">
                    <RiskBanner severity="error">{error}</RiskBanner>
                  </div>
                )}
                <Button type="submit" size="lg" disabled={!code.trim()}>
                  确认 1 盘
                </Button>
              </form>
            ) : (
              <p className="text-state-running-fg">本次备料已完成</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span role="status" className="text-state-running-fg">
                {count > 9 && "已复核 " + count + " 盘"}
              </span>
              <Button
                variant="outline"
                disabled={count <= 9}
                onClick={() => {
                  change(count - 1);
                  setError("");
                }}
              >
                撤回上一盘
              </Button>
            </div>
          </div>
        </Card>
        <Card
          title={
            <>
              <Truck />
              配送任务
            </>
          }
          actions={<span className="text-muted-foreground">PK-0318</span>}
        >
          <div className="flex items-center justify-between gap-3 pb-3">
            <div>
              <p className="text-muted-foreground">原料仓库位</p>
              <b className="text-lg">A-03-02</b>
            </div>
            <ArrowRight className="size-5 text-muted-foreground" />
            <div className="text-right">
              <p className="text-muted-foreground">目标产线</p>
              <b className="text-lg">{lines[0].id}</b>
            </div>
          </div>
          <StockLocation bay={3} level={2} />
          <RecordDetails className="py-4" items={[
            { label: "关联工单", value: lines[0].order },
            { label: "生产产品", value: lines[0].product },
            { label: "物料批次", value: "LOT-1214-07" },
            { label: "交接时已核对", value: "9 盘" },
          ]} />
          <section className="border-t pt-4">
            <h4 className="mb-2 font-semibold">本次复核</h4>
            <ol className="grid grid-cols-3 gap-2">
              {[10, 11, 12].map((i) => (
                <li key={i} className="flex flex-col items-start gap-1">
                  第 {i} 盘
                  {i <= count ? (
                    <span className="inline-flex items-center gap-1 text-state-running-fg">
                      <CircleCheckBig className="size-4" />
                      已核对
                    </span>
                  ) : i === count + 1 ? (
                    <span className="font-medium">等待扫码</span>
                  ) : (
                    <span className="text-muted-foreground">待复核</span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </Card>
      </TaskSplit>
    </StationLayout>
  );
}

const inspection = [
  { name: "针脚间距", lower: 1.95, upper: 2.05, value: 2.02 },
  { name: "端子高度", lower: 3.1, upper: 3.2, value: 3.26 },
  { name: "接触宽度", lower: 0.48, upper: 0.52, value: 0.49 },
];
const limitLabels = { within: "合格", high: "超上限", low: "低于下限" };

function Quality({
  decision,
  save,
  draftState,
}: {
  decision: string;
  save: (v: string) => void;
  draftState: Field;
}) {
  const [draft, setDraft] = draftState;
  const [pending, setPending] = useState(false);
  return (
    <ReviewLayout title="质量判定" context="来料检验 · 样例批次 IQ-1286 · 600 件">
      <TaskSplit>
        <Card
          title={
            <>
              <Ruler />
              连接器端子 · 抽检证据
            </>
          }
          flush
          actions={<span className="text-sm text-muted-foreground">单位 mm</span>}
          footer={
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <i className="h-2 w-6 border-x border-brand bg-[var(--tier0-highlight-bg-accent)]" />
              规格范围
              <i className="ml-3 h-3 w-1 bg-foreground" />
              实测
              <i className="ml-3 size-2 rotate-45 bg-state-error-fg" />
              超差
            </span>
          }
        >
          <DataTable bare aria-label="尺寸检验" className="inspection-table">
            <thead>
              <tr>
                <th>检验项 / 规格</th>
                <th className="text-right">实测</th>
                <th>公差位置</th>
                <th className="text-right">结果</th>
              </tr>
            </thead>
            <tbody>
              {inspection.map((item) => {
                const result = measureTolerance(item);
                const out = result && result !== "within";
                const range = item.lower.toFixed(2) + "–" + item.upper.toFixed(2);
                const actual = item.value.toFixed(2);
                const label = result ? limitLabels[result] : "待测";
                return (
                  <tr key={item.name}>
                    <td>
                      <strong className="font-medium">{item.name}</strong>
                      <div className="text-xs text-muted-foreground">{range}</div>
                    </td>
                    <td
                      className={
                        out ? "text-right font-semibold text-state-error-fg" : "text-right font-medium"
                      }
                    >
                      {actual}
                    </td>
                    <td className="w-1/3">
                      <ToleranceBar
                        lower={item.lower}
                        upper={item.upper}
                        value={item.value}
                        label={item.name + " " + actual + " mm，规格 " + range + " mm，" + label}
                      />
                    </td>
                    <td className="text-right">
                      <StatusBadge tone={!result ? "idle" : out ? "error" : "running"}>{label}</StatusBadge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        </Card>
        <Card
          title={
            <>
              <ListChecks />
              处置结论
            </>
          }
        >
          <div className="grid gap-4">
            <InspectionImage
              image={parts.terminal}
              alt="连接器测量位置示意"
              frameClassName="aspect-[680/212] h-auto bg-card"
              caption="测量位置示意 · 尺寸以检验记录为准"
            />
            <p className="flex items-start gap-2 text-sm">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-state-error-fg" />
              <span>
                端子高度超出上限 <strong className="text-state-error-fg">0.06 mm</strong>，批次暂缓入库。
              </span>
            </p>
            {decision ? (
              <p role="status">已判定 · {decision}</p>
            ) : (
              <>
                <Segmented
                  block
                  options={["隔离复检", "退货评审"]}
                  value={draft}
                  onChange={setDraft}
                  aria-label="处置方式"
                />
                <Button onClick={() => setPending(true)}>提交判定</Button>
              </>
            )}
          </div>
        </Card>
      </TaskSplit>
      <ConfirmDialog
        open={pending}
        onOpenChange={setPending}
        title="确认处置 IQ-1286"
        description={`本批 600 件将进入${draft}，本次样例判定提交后锁定。`}
        confirmLabel={"确认" + draft}
        onConfirm={() => {
          save(draft);
          setPending(false);
        }}
      />
    </ReviewLayout>
  );
}

function Scenarios() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    if (parent === window) return;
    const current = modules.find(item => item.href === path);
    if (current) parent.postMessage({ type: "gallery-sample-revision", sample: current.key }, location.origin);
    function navigate(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== parent || event.data?.type !== "gallery-open-view") return;
      const target = modules.find(item => item.key === event.data.sample);
      if (target && target.href !== path) void router.navigate({ to: target.href, replace: true });
    }
    window.addEventListener("message", navigate);
    return () => window.removeEventListener("message", navigate);
  }, [path]);
  const [owners, setOwners] = useState<Owners>({});
  const controls = useWallView();
  const [count, setCount] = useState(9);
  const [decision, save] = useState("");
  const search = useState("");
  const filter = useState("全部");
  const code = useState("");
  const draft = useState("隔离复检");
  useEffect(() => {
    document.title = (modules.find((item) => item.href === path)?.label ?? "生产调度") + " · Tier0 工业现场";
  }, [path]);
  return (
    <Shell
      modules={modules}
      name="Tier0 工业现场"
      brandIcon={industrialIcon}
      user={user}
      accountDetails={
        <>
          <p className="mb-1 text-sm font-medium">岗位权限</p>
          <p className="text-sm text-muted-foreground">{industrial.detail}</p>
        </>
      }
    >
      {path === "/stock" ? (
        <Stock count={count} change={setCount} codeState={code} />
      ) : path === "/quality" ? (
        <Quality decision={decision} save={save} draftState={draft} />
      ) : path === "/wall" ? (
        <Wall owners={owners} controls={controls} />
      ) : (
        <Dispatch
          owners={owners}
          filterState={filter}
          searchState={search}
          assign={(id, name) => setOwners((old) => ({ ...old, [id]: name }))}
        />
      )}
    </Shell>
  );
}

const root = createRootRoute({ component: Scenarios });
const routes = modules.map((m) => createRoute({ getParentRoute: () => root, path: m.href }));
const router = createRouter({ routeTree: root.addChildren(routes), history: createHashHistory() });
createRoot(document.getElementById("root")!).render(
  <LocaleContext.Provider value="zh-CN">
    <RouterProvider router={router} />
    <Toaster />
  </LocaleContext.Provider>,
);
