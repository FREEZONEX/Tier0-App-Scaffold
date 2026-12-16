import { Gauge } from "lucide-react";
import { CategoryMix } from "../src/components/charts/comparison-panels";
import { CountMatrix } from "../src/components/charts/count-matrix";
import { PeriodTrend } from "../src/components/charts/period-trend";
import { CanvasMetricNode } from "../src/components/visualization/canvas-metric-node";
import { ProcessFlow } from "../src/components/visualization/process-flow";
import { RackElevation } from "../src/components/visualization/rack-elevation";
import { ProgressBar } from "../src/components/kit/ui/feedback";
import { ResourceSchedule } from "../src/components/ui/resource-schedule";
import { branchLayout } from "../src/components/visualization/branch-layout";
import { SvgCanvas } from "../src/components/visualization/svg-canvas";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Segmented } from "../src/components/kit/ui/segmented";
import { ViewToggle } from "../src/components/ui/toolbar-controls";
import { Button } from "../src/components/ui/button";
import { CapsuleGroup, Tabs } from "../src/components/kit/ui/tabs";
import { controlFrameClass } from "../src/components/kit/ui/control-styles";
import { ZoomControls } from "../src/components/ui/zoom-controls";
import { AccountSummary } from "../src/components/ui/account-summary";
import { Card } from "../src/components/ui/card";
import { PageHeader } from "../src/components/ui/page-header";
import { WorkbenchLayout } from "../src/components/ui/workbench-layout";
import { EquipmentMap } from "../src/components/ui/equipment-map";
import { ResponsivePage } from "../src/components/ui/responsive-page";
import { PageContainer } from "../src/components/kit/shell/page-layout";
import { WorkspaceContent } from "../src/components/layouts/workspace-content";
import { StationLayout } from "../src/components/layouts/StationLayout";
import { ReviewLayout } from "../src/components/layouts/ReviewLayout";
import { MonitorLayout } from "../src/components/layouts/MonitorLayout";
import { StatCard } from "../src/components/ui/stat-card";
import { MetricTarget } from "../src/components/ui/metric-history";
import { filterVisibleModules, resolveWorkspaceDensity, usesTopNavigation, workspaceDensityFor, type WorkspaceKind } from "../src/components/shell-modules";
import { RecordDetails, RecordSummary } from "../src/components/ui/record-summary";
import { OverlayHeader } from "../src/components/overlays/overlay-frame";
import { LocaleContext } from "../src/lib/locale";

test("the wide form header keeps a single accessible title and close action alongside section navigation", () => {
  const html = renderToStaticMarkup(
    <LocaleContext.Provider value="zh-CN">
      <OverlayHeader
        title="编辑任务" titleId="title" descriptionId="description" description="MO-102"
        actions={<button>全屏</button>} navigation={<nav>基础信息</nav>}
        onClose={() => {}} closeButtonRef={{ current: null }}
      />
    </LocaleContext.Provider>,
  );
  assert.equal(html.match(/<h2\b/g)?.length, 1);
  assert.match(html, /id="title"/);
  assert.match(html, /id="description"/);
  assert.equal(html.match(/aria-label="关闭"/g)?.length, 1);
  assert.match(html, /全屏.*关闭.*基础信息/);
});

test("record details preserve zero readings and share accessible fields with summaries", () => {
  const items = [{ label: "上下级差额", value: 0 }];
  for (const view of [<RecordDetails key="list" items={items} />, <RecordSummary key="summary" title="分表" items={items} />]) {
    const html = renderToStaticMarkup(view);
    assert.match(html, /<dl .*<dt[^>]*>上下级差额<\/dt><dd[^>]*>0<\/dd>/);
  }
  assert.equal(renderToStaticMarkup(<RecordDetails items={[]} />), "");
});

test("task and list layouts share the workspace without duplicating its landmark or heading", () => {
  const pages = {
    dispatch: <WorkbenchLayout header={<PageHeader title="调度" />}>异常队列</WorkbenchLayout>,
    ledger: <PageContainer title="台账" extra={<Button>导出</Button>}>明细</PageContainer>,
    station: <StationLayout title="工位">扫码</StationLayout>,
    review: <ReviewLayout title="判定">证据</ReviewLayout>,
    monitor: <MonitorLayout title="监控">设备</MonitorLayout>,
  };
  for (const kind of Object.keys(pages) as WorkspaceKind[]) {
    const html = renderToStaticMarkup(<WorkspaceContent density={workspaceDensityFor(kind)}>{pages[kind]}</WorkspaceContent>);
    assert.equal(html.match(/<main\b/g)?.length, 1, kind);
    assert.equal(html.match(/<h1\b/g)?.length, 1, kind);
    assert.equal(html.match(/\bpage-shell\b/g)?.length, 1, kind);
  }
});

test("navigation and previews agree on task density while allowing deliberate overrides", () => {
  const defaults: Record<WorkspaceKind, string> = {
    dispatch: "compact", ledger: "compact", station: "touch", review: "comfortable", monitor: "comfortable",
  };
  for (const workspace of Object.keys(defaults) as WorkspaceKind[]) {
    const branch = [{ key: "parent", label: "模块", workspace, children: [{ key: "detail", label: "明细" }] }];
    assert.equal(workspaceDensityFor(workspace), defaults[workspace]);
    assert.equal(resolveWorkspaceDensity(branch, "detail"), defaults[workspace]);
    assert.equal(resolveWorkspaceDensity(branch, "detail", "comfortable"), "comfortable");
  }
  const html = renderToStaticMarkup(<ResponsivePage className="grid gap-6 space-y-0">拓扑</ResponsivePage>);
  assert.match(html, /grid gap-6 space-y-0/);
  assert.doesNotMatch(html, /--tier0-page-gap/);
});

test("rail is the default, auto caps at three and explicit top supports flat groups of four", () => {
  const links = ["总览", "台账", "报表", "档案"].map((label, index) => ({key: String(index), label, href: "/" + index}));
  assert.equal(usesTopNavigation(links.slice(0, 2)), false);
  for (const mode of ["auto", "top"] as const) {
    assert.equal(usesTopNavigation([], mode), false);
    assert.equal(usesTopNavigation(links.slice(0, 3), mode), true);
    assert.equal(usesTopNavigation(links, mode), mode === "top");
    assert.equal(usesTopNavigation([{key: "group", label: "数据", children: links}], mode), false);
  }
});

test("automatic navigation counts authorized links and keeps visible groups in the rail", () => {
  const links = ["overview", "orders", "plan", "settings"].map(key => ({
    key, label: key, href: "/" + key,
  }));
  const visible = filterVisibleModules(links, []);
  assert.deepEqual(visible.map(link => link.key), ["overview", "orders", "plan"]);
  assert.equal(usesTopNavigation(visible, "auto"), true);
  assert.equal(usesTopNavigation(visible), false);
  const grouped = filterVisibleModules([{ key: "work", label: "工作", children: links }], []);
  assert.equal(usesTopNavigation(grouped, "top"), false);
});

test("metrics use a corner icon by default and preserve a leading option", () => {
  const render = (placement?: "corner" | "leading") => renderToStaticMarkup(
    <StatCard label="已测支路差额" value={17100} icon={<Gauge />} iconPlacement={placement} />
  );
  assert.match(render(), /data-stat-icon="corner"/);
  assert.match(render("leading"), /data-stat-icon="leading"/);
});

test("card actions have their own type scale independent of small input text", () => {
  const markup = renderToStaticMarkup(
    <Card title="电力计量拓扑" actions={<Button variant="outline" size="sm">展开设备支路</Button>} />
  );
  assert.match(markup, /data-slot="card-title"[^>]*>电力计量拓扑/);
  assert.match(markup, /data-slot="card-action".*--tier0-action-text-sm/);
  assert.match(controlFrameClass({ size: "sm" }), /--tier0-control-text-sm/);
});

test("a featured card keeps its full target, unit and zero reading", () => {
  const html = renderToStaticMarkup(<StatCard surface="featured" label="产量" value={0} unit="件"
    footer={<MetricTarget showTarget value={0} target={100} unit="件" />} />);
  assert.match(html, /data-stat-footer=""/);
  assert.match(html, /aria-valuenow="0"/);
  assert.match(html, /目标 100 件/);
});

test("a workbench can group related readings or leave the summary layout to its caller", () => {
  const render = (metricLayout?: "cards" | "grouped" | "custom") => renderToStaticMarkup(
    <WorkbenchLayout header="调度" metricLayout={metricLayout} metrics={<div className="grid gap-6">产量</div>}>
      产线状态
    </WorkbenchLayout>,
  );
  assert.match(render(), /data-metrics="cards"/);
  assert.match(render("grouped"), /data-metrics="grouped" class="grid"/);
  const custom = render("custom");
  assert.doesNotMatch(custom, /data-metrics/);
  assert.match(custom, /调度<div class="grid gap-6">产量<\/div>.*产线状态/);
});

test("the equipment grid sits on the viewport and can be omitted for supplied artwork", () => {
  const render = (showGrid?: boolean) => renderToStaticMarkup(
    <EquipmentMap label="车间" background={<svg />} items={[]} selectedId="" onSelect={() => {}}
      appearance="model" showGrid={showGrid} />,
  );
  assert.match(render(), /class="tier0-map-view"[^>]*data-dot-grid="true"/);
  assert.doesNotMatch(render(false), /data-dot-grid/);
  assert.match(render(), /tier0-map relative w-full min-w-0/);
});

test("field focus stays separate from error, warning and disabled states", () => {
  assert.match(controlFrameClass(), /focus-within:ring-field-halo/);
  assert.match(controlFrameClass({ active: true }), /\bring-field-halo\b/);
  assert.doesNotMatch(controlFrameClass({ disabled: true }), /field-halo/);
  for (const status of ["warning", "error"] as const) {
    const frame = controlFrameClass({ status, active: true });
    assert.doesNotMatch(frame, /field-halo/);
    assert.doesNotMatch(controlFrameClass({ status, variant: "borderless" }), /field-halo/);
    assert.match(frame, status === "error" ? /ring-destructive/ : /ring-warning/);
  }
});

test("map zoom targets a single viewport and disables only the limit reached", () => {
  for (const value of [1, 1.25, 1.5, 1.75, 2]) {
    const html = renderToStaticMarkup(
      <ZoomControls controls="layout" value={value} onChange={() => {}} />,
    );
    const controls = html.match(/<button\b[^>]*>/g) ?? [];
    assert.equal(controls.length, 3);
    assert.ok(controls.every(button => button.includes('aria-controls="layout"')));
    assert.deepEqual(controls.map(button => /\sdisabled=/.test(button)), [value === 1, value === 2, false]);
    assert.ok(html.includes(String(value * 100) + "%"));
  }
});

test("the account summary announces assigned roles and omits an empty role line", () => {
  const account = (role?: string) => renderToStaticMarkup(
    <AccountSummary title="角色详情" name="林晓峰" role={role}>岗位权限</AccountSummary>,
  );
  assert.match(account("现场主管"), /林晓峰.*data-account-role.*现场主管/);
  assert.doesNotMatch(account(), /data-account-role/);
});

test("workspace sections follow the page heading without skipping a level", () => {
  const html = renderToStaticMarkup(
    <><PageHeader title="仓储工位" /><Card title="备料复核"><Card title="物料" headingLevel={3} /></Card></>,
  );
  assert.match(html, /<h1\b.*仓储工位.*<h2\b.*备料复核.*<h3\b.*物料/);
});

test("scope filters expose selected state and retain zero counts", () => {
  const html = renderToStaticMarkup(<CapsuleGroup value="cancelled" items={[
    { key: "mine", label: "我负责的", count: 0 },
    { key: "cancelled", label: "已取消", count: 1 },
  ]} />);
  assert.equal((html.match(/aria-pressed="true"/g) ?? []).length, 1);
  assert.equal((html.match(/aria-pressed="false"/g) ?? []).length, 1);
  assert.match(html, />0<\/span>/);
  assert.match(html, />1<\/span>/);
  assert.match(html, /max-w-full/);
});

test("single-choice filters skip disabled defaults and expose one focusable segment", () => {
  const options = [
    { key: "closed", value: "closed", label: "已关闭", disabled: true },
    { key: "active", value: "active", label: "运行中" },
    { key: "idle", value: "idle", label: "空闲" },
  ];
  const chips = renderToStaticMarkup(<CapsuleGroup items={options} />);
  assert.match(chips, /aria-pressed="true"[^>]*><span[^>]*>运行中/);
  const segments = renderToStaticMarkup(<Segmented options={options} />);
  assert.match(segments, /data-track-wrap/);
  assert.match(segments, /flex-wrap/);
  assert.equal((segments.match(/tabindex="0"/gi) ?? []).length, 1);
  assert.match(segments, /aria-checked="true"[^>]*>运行中/);
});

test("the active tab names its panel and links to it", () => {
  const html = renderToStaticMarkup(<Tabs items={[
    { key: "draft", label: "草稿", disabled: true },
    { key: "open", label: "待处理", children: "工单" },
  ]} />);
  const panel = html.match(/<div[^>]*role="tabpanel"[^>]*>/)?.[0];
  const tab = html.match(/<button[^>]*aria-selected="true"[^>]*>/)?.[0];
  assert.ok(panel && tab);
  const id = (markup: string, name: string) => markup.match(new RegExp(name + '="([^"]+)"'))?.[1];
  assert.ok(id(tab, "id") && id(panel, "id"));
  assert.equal(id(tab, "aria-controls"), id(panel, "id"));
  assert.equal(id(panel, "aria-labelledby"), id(tab, "id"));
});

test("a pending primary action retains its label and blocks duplicate submission", () => {
  const html = renderToStaticMarkup(<Button loading>保存排程</Button>);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /disabled/);
  assert.match(html, /保存排程/);
});

test("viewport choices render the selected device and keep all labels", () => {
  const html = renderToStaticMarkup(<ViewToggle label="预览宽度" value="tablet" onChange={() => {}} items={[
    { value: "wide", label: "桌面", icon: null },
    { value: "tablet", label: "平板", icon: null },
    { value: "small", label: "手机", icon: null },
  ]} />);
  assert.equal((html.match(/aria-pressed="true"/g) ?? []).length, 1);
  assert.equal((html.match(/aria-pressed="false"/g) ?? []).length, 2);
  assert.match(html, /aria-label="平板"[^>]*aria-pressed="true"/);
});

test("schedule exposes resource, time and state on every actionable cell", () => {
  const markup = renderToStaticMarkup(
    <LocaleContext.Provider value="zh-CN">
      <ResourceSchedule
        label="空间时段调度" resourceLabel="会议室"
        resources={[{id:"a",label:"培训厅"},{id:"b",label:"协作间"}]}
        periods={[{id:"am",label:"11:00"},{id:"pm",label:"13:00",breakBefore:true}]}
        isBooked={(room,time) => room.id === "a" && time.id === "pm"}
        onSelect={() => {}}
      />
    </LocaleContext.Provider>,
  );
  assert.equal(markup.match(/<button\b/g)?.length, 4);
  assert.match(markup, /aria-label="培训厅 13:00 已约"/);
  assert.match(markup, /aria-label="协作间 13:00 可约"/);
  assert.equal(markup.match(/data-break=/g)?.length, 3);
});

test("branch layouts fit available space without overlapping adjacent readings", () => {
  const point = (id: string) => ({id, label: id});
  for (const width of [298, 309, 360, 415, 554, 555, 655, 910]) {
    for (const expanded of [true, false]) {
      const scene = branchLayout(width, point("root"), [
        {node: point("a")},
        {node: point("b"), children: expanded ? [point("c"),point("d")] : []},
        {node: point("e")},
      ], () => ({tone: "accent"}));
      assert.equal(scene.width, width);
      assert.equal(scene.edges?.length, scene.nodes.length - 1);
      assert.ok(scene.edges?.every(edge => edge.routing === "orthogonal" && edge.flow && edge.arrow));
      scene.nodes.forEach((a, i) => {
        assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.width <= scene.width && a.y + a.height <= scene.height);
        for (const b of scene.nodes.slice(i+1)) {
          assert.ok(a.x+a.width <= b.x || b.x+b.width <= a.x || a.y+a.height <= b.y || b.y+b.height <= a.y);
        }
      });
    }
  }
});

test("path emphasis preserves explicit routes and accessible node names", () => {
  const scene = branchLayout(650, {id:"s",label:"总表"}, [
    {node:{id:"a",label:"分表一"}}, {node:{id:"b",label:"分表二"}},
  ], () => ({tone: "accent"}));
  const markup = renderToStaticMarkup(<SvgCanvas
    scene={{...scene,edges:scene.edges?.map((edge,i) => ({...edge,routing:"curve",via:i ? [[256,12]] : undefined}))}}
    label="拓扑" onActivateNode={() => {}} highlightedNodes={new Set(["s","a"])}
    renderNode={node => <text>{node.label}</text>}
  />);
  assert.match(markup, /data-edge-id="supply-a" data-traced="true"/);
  assert.match(markup, /data-edge-id="supply-b" data-traced="false"/);
  assert.match(markup, /class="canvas-edge-line" d="M[^"]+ C/);
  assert.match(markup, / L256,12 L/);
  assert.match(markup, /aria-label="分表一"/);
});

test("metering uses elbow connectors, a light primary node and green ratio bars", () => {
  const scene = branchLayout(650, {id:"s",label:"总表"}, [
    {node:{id:"a",label:"一车间"}}, {node:{id:"b",label:"二车间"}},
  ], () => ({tone: "accent"}));
  const markup = renderToStaticMarkup(<>
    <SvgCanvas scene={scene} label="能耗" renderNode={n =>
      <CanvasMetricNode {...n} primary={n.id === "s"} share={n.id !== "s" ? 50 : undefined}
        icon={Gauge} value={n.id === "s" ? "100" : "50"} unit="kWh" />
    } />
    <ProgressBar percent={50} label="差额占比" />
  </>);
  assert.equal(markup.match(/class="canvas-flow"/g)?.length, 2);
  assert.equal(markup.match(/class="canvas-node-surface"[^>]*rx="4"/g)?.length, 3);
  assert.match(markup, /class="canvas-node-surface"[^>]*fill="var\(--state-running-bg\)"/);
  assert.match(markup, /fill="var\(--progress-fill\)"/);
  assert.match(markup, /background-color:var\(--progress-fill\)/);
  const paths = [...markup.matchAll(/class="canvas-edge-line" d="M([^"]+)"/g)];
  assert.equal(paths.length, 2);
  for (const [, d] of paths) {
    const points = d.split(" L").map(p => p.split(",").map(Number));
    assert.equal(points.length, 4);
    points.slice(1).forEach(([x,y], i) => assert.ok(x === points[i][0] || y === points[i][1]));
  }
});

test("count cells distinguish zero, unavailable and selected values", () => {
  const markup = renderToStaticMarkup(<CountMatrix
    rowLabel="站点" label="调度" rows={[{id:"r",label:"东区"}]} unit="单"
    columns={["空","缺","满"].map(id => ({id,label:id}))}
    read={(_,c) => c === "缺" ? undefined : c === "空" ? 0 : 8}
    selected={{row:"r",column:"空"}} onSelect={() => {}}
  />);
  assert.equal(markup.match(/<button\b/g)?.length, 2);
  assert.match(markup, /aria-label="东区 空 0单" aria-pressed="true"/);
  assert.match(markup, /aria-label="东区 缺 —"/);
  assert.match(markup, /width:100%/);
});

test("trend gaps do not turn into invented measurements or invalid coordinates", () => {
  const markup = renderToStaticMarkup(<PeriodTrend guides label="测量" labels={["A","B","C","D","E"]}
    series={[{id:"m", label:"读数", color:"var(--chart-1)", values:[-3,0,null,Number.NaN,4]}]} unit="件" />);
  assert.doesNotMatch(markup, /NaN|Infinity/);
  assert.match(markup, /aria-valuetext="E，读数 4 件"/);
  assert.match(markup, /<circle[^>]*r="2"/);
});

test("process and storage diagrams preserve direction and identify specific locations", () => {
  const markup = renderToStaticMarkup(<>
    <ProcessFlow label="流转" steps={["a","b"].map(id => ({id,label:id,value:"1",unit:"件",icon:Gauge}))}
      returnPath={{from:"b",to:"a",active:true,label:"返工"}} />
    <RackElevation label="A 库位" bays={["A"]} levels={["1","2"]}
      active={{bay:"A",level:"2",label:"X-10"}} />
  </>);
  assert.match(markup, /data-from="b" data-to="a"/);
  assert.equal(markup.match(/class="canvas-flow"/g)?.length, 1);
  assert.match(markup, /返工/);
  assert.equal(markup.match(/>X-10</g)?.length, 1);
});

test("a floor keeps its category color and context when it is the only slice", () => {
  const floor = {id:"3", label:"3 层", value:1, color:"var(--chart-2)", detail:"会议厅"};
  const render = (items: typeof floor[]) => renderToStaticMarkup(
    <CategoryMix items={items} label="楼层预约分布" unit="小时" />,
  );
  const both = render([{id:"2",label:"2 层",value:2,color:"var(--tier0-highlight)",detail:"培训厅、评审室"},floor]);
  assert.match(both, /fill="var\(--chart-2\)"/);
  assert.match(both, /fill="var\(--tier0-highlight\)"/);
  assert.match(both, /33.3%/);
  assert.match(both, /培训厅、评审室/);
  const single = render([floor]);
  assert.match(single, /stroke="var\(--chart-2\)"/);
  assert.match(single, /会议厅/);
  assert.match(single, /100%/);
});

test("ratio dials distinguish zero from an absent target and keep the numeric ratio", () => {
  const ring = (value:number,target:number) => renderToStaticMarkup(
    <MetricTarget value={value} target={target} unit="小时" variant="ring" />,
  );
  assert.match(ring(3,48), /aria-valuenow="6.25"/);
  assert.match(ring(0,48), /aria-valuenow="0"/);
  assert.equal(ring(3,0), "");
  assert.match(ring(26712,32000), />83\.5%<\/span>/);
  assert.match(ring(99999,100000), />&lt;100%<\/span>/);
});

test("trend summaries ignore missing readings and observations outside the time window", () => {
  const markup = renderToStaticMarkup(
    <LocaleContext.Provider value="zh-CN">
      <PeriodTrend label="用电量" guides summaryFor="power" labels={["一","二","三","四"]} unit="kWh"
        series={[{id:"power",label:"本期",color:"var(--chart-1)",values:[0, null, 12, 18, 200]}]} />
    </LocaleContext.Provider>,
  );
  assert.match(markup, /本期平均值<\/dt><dd[^>]*>10 /);
  assert.match(markup, /本期最低值<\/dt><dd[^>]*>0 /);
  assert.match(markup, /本期最高值<\/dt><dd[^>]*>18 /);
});

test("ledger heading keeps scope next to the title and page actions before filters", () => {
  const html = renderToStaticMarkup(
    <PageContainer title="工单管理" context="白班" extra={<Button>新建工单</Button>}>
      <div role="search">全部产线</div>
    </PageContainer>,
  );
  assert.match(html, /<h1[^>]*>工单管理<\/h1>.*白班.*ml-auto.*新建工单.*role="search"/);
  assert.equal(html.match(/新建工单/g)?.length, 1);
});
