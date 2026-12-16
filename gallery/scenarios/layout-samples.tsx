import { useState } from "react";
import { Boxes, Clock3, PackageCheck } from "lucide-react";
import { DataTable } from "@/components/data/table-layout";
import { PageCard, PageContainer } from "@/components/kit/shell/page-layout";
import { Segmented } from "@/components/kit/ui/segmented";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { StatCard } from "@/components/ui/stat-card";
import { PageToolbar, ResponsivePage } from "@/components/ui/responsive-page";
import { WorkbenchLayout } from "@/components/ui/workbench-layout";

const materials = [
  { code: "MAT-204", name: "铝合金支架", count: 120, pending: true },
  { code: "MAT-208", name: "贴片电容", count: 340, pending: false },
  { code: "MAT-211", name: "连接端子", count: 150, pending: true },
  { code: "MAT-219", name: "屏蔽罩", count: 64, pending: false },
];

export function LayoutSample({ name }: { name: string }) {
  const [scope, setScope] = useState("全部");
  const list = materials.filter((row) => scope === "全部" || row.pending === (scope === "待检"));
  const pending = list.filter((row) => row.pending);
  const filters = (
    <Segmented
      aria-label="检验状态"
      size="sm"
      options={["全部", "待检", "已检"]}
      value={scope}
      onChange={setScope}
    />
  );
  const title = "物料收货";
  const actions =
    name === "PageHeader" ? (
      <Button
        variant="outline"
        size="sm"
        aria-pressed={scope === "待检"}
        onClick={() => setScope(scope === "全部" ? "待检" : "全部")}
      >
        {scope === "全部" ? "仅看待检" : "查看全部"}
      </Button>
    ) : (
      filters
    );
  const metrics = (
    <>
      <StatCard
        label="收货数量"
        value={list.reduce((sum, row) => sum + row.count, 0)}
        unit="件"
        icon={<Boxes />}
      />
      <StatCard label="待检批次" value={pending.length} unit="批" icon={<Clock3 />} />
      <StatCard
        label="完成检验"
        value={list.length - pending.length}
        unit="批"
        icon={<PackageCheck />}
      />
    </>
  );
  const table = (
    <DataTable bare aria-label="收货批次" className="text-sm">
      <thead>
        <tr>
          <th>物料</th>
          <th className="text-right">数量（件）</th>
          <th>检验状态</th>
        </tr>
      </thead>
      <tbody>
        {list.map((row) => (
          <tr key={row.code}>
            <th scope="row">
              <span className="block font-medium">{row.name}</span>
              <span className="font-mono text-xs font-normal text-muted-foreground">{row.code}</span>
            </th>
            <td className="text-right tabular-nums">{row.count}</td>
            <td>
              <StatusBadge tone={row.pending ? "paused" : "running"}>
                {row.pending ? "待检" : "已检"}
              </StatusBadge>
            </td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  );
  const panel = (
    <Card title="收货批次" flush actions={<span className="text-muted-foreground">{list.length} 批</span>}>
      {table}
    </Card>
  );
  const header = (
    <PageHeader
      title={title}
      context={name === "PageHeader" ? "原料仓 · 白班" : undefined}
      actions={name === "PageToolbar" ? undefined : actions}
    />
  );
  if (name === "WorkbenchLayout")
    return (
      <WorkbenchLayout
        className="min-h-dvh bg-workspace"
        header={header}
        metrics={metrics}
        metricLayout="grouped"
        aside={
          <Card title="等待检验">
            {pending.length ? (
              <ul className="space-y-2">
                {pending.map((row) => (
                  <li className="flex justify-between gap-2" key={row.code}>
                    {row.name}
                    <span className="tabular-nums">{row.count} 件</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">没有待检批次</p>
            )}
          </Card>
        }
      >
        {panel}
      </WorkbenchLayout>
    );
  if (name === "PageContainer")
    return (
      <PageContainer title={title} extra={filters}>
        {panel}
      </PageContainer>
    );
  return (
    <ResponsivePage className="@container min-h-dvh bg-workspace">
      {header}
      {name === "PageToolbar" && <PageToolbar actions={filters}>原料仓 · 白班</PageToolbar>}
      {name === "ResponsivePage" && (
        <div className="grid" data-metrics="grouped">
          {metrics}
        </div>
      )}
      {name === "PageCard" ? <PageCard padding="none">{table}</PageCard> : panel}
    </ResponsivePage>
  );
}
