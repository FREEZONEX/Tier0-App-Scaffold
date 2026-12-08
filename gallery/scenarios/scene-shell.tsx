import { SidebarRail, SidebarRailHeader, SidebarRailMenu } from "@/components/layouts/sidebar-rail";
import { ShipmentIntake } from "./shipment-intake";
import { useState } from "react";
import { Activity, Boxes, ClipboardList, Factory, Gauge, History, List, Menu, Network, ChevronLeft, ChevronRight, Building2, CalendarDays, FileText, Truck, Briefcase, Receipt, Warehouse, Workflow } from "lucide-react";
import catalog from "../integrated-catalog.json";
import { Button } from "@/components/ui/button";
import { AccountSummary } from "@/components/ui/account-summary";
import { Check } from "lucide-react";
import { NavigationSearch } from "@/components/ui/navigation-search";
import { FacilityWorkspace } from "./facility";
import { DispatchWorkspace } from "./dispatch";
import { Drawer } from "@/components/overlays/drawer";
import { TaskWorkspace } from "./task-workspace";
import { BatchWorkspace } from "./batch-workspace";
import { SceneOpsMonitor } from "./business-scenes";
import { SceneWorkflowHub, SceneAuditTimeline, SceneAgentSpend } from "./template-scenes";
import { EnergyOverview, MeterLedger } from "./svg-canvas";
import { WarehouseCount } from "./warehouse-count";
import { useLocalData } from "./local-data";

const views = {
  SceneFacility: [Building2, () => <FacilityWorkspace view="overview"/>],
  SceneFloor: [Boxes, () => <FacilityWorkspace view="assets"/>],
  SceneRooms: [CalendarDays, () => <FacilityWorkspace view="rooms"/>],
  SceneVendors: [Briefcase, () => <FacilityWorkspace view="partners"/>],
  SceneDocuments: [FileText, () => <FacilityWorkspace view="documents"/>],
  SceneDispatch: [Truck, () => <DispatchWorkspace/>],
  SceneShipmentIntake: [ClipboardList, () => <ShipmentIntake/>],
  SceneShipping: [List, () => <DispatchWorkspace ledger/>],
  SceneTaskOps: [ClipboardList, () => <TaskWorkspace/>],
  SceneOpsMonitor: [Factory, () => <SceneOpsMonitor/>],
  SceneBatchFlow: [Workflow, () => <BatchWorkspace/>],
  SceneWorkflowHub: [Activity, () => <SceneWorkflowHub/>],
  SceneAuditTimeline: [History, () => <SceneAuditTimeline/>],
  SceneAgentSpend: [Receipt, () => <SceneAgentSpend/>],
  SceneEnergyNetwork: [Network, () => <EnergyOverview networkFirst/>],
  SceneMeterLedger: [Gauge, () => <MeterLedger/>],
  SceneWarehouseCount: [Warehouse, (english: boolean) => <WarehouseCount english={english}/>],
  SceneCountLedger: [List, (english: boolean) => <WarehouseCount english={english} ledger/>],
} as const;
type View = keyof typeof views;
const facilityGroups: Record<string,string> = {
  SceneFacility:"运营",SceneFloor:"场地服务",SceneRooms:"场地服务",SceneVendors:"服务保障",SceneDocuments:"服务保障"
};

export function SceneShell({ initial }: { initial: string }) {
  const app = catalog.find(item => item.layer === "business" && item.samples.some(s => s.name === initial))!;
  const [active, select] = useState(initial as View);
  const [collapsed, collapse] = useState(false);
  const [menu, showMenu] = useState(false);
  const [language, setLanguage] = useLocalData("gallery-warehouse-language", "zh");
  const bilingual = app.name === "SceneWarehouseCount";
  const en = bilingual && language === "en";
  const title = en ? "Inventory control" : app.label;
  const role = en ? "Inventory clerk" : app.role;
  const label = (sample: { name: string; label: string }) => en ? (sample.name === "SceneCountLedger" ? "Count ledger" : "Bin count") : sample.label;
  const renderPage = views[active][1];
  function navigate(key: View) {
    select(key);
    showMenu(false);
    const url = new URL(location.href);
    url.searchParams.set("sample", key);
    history.replaceState(null, "", url);
    if (parent !== window) parent.postMessage({ type: "gallery-sample-revision", sample: key }, location.origin);
  }
  function navigation(compact: boolean) {
    const groups = new Map<string, typeof app.samples>();
    for (const sample of app.samples) {
      const heading = facilityGroups[sample.name] ?? (en ? "Workspace" : "工作空间");
      groups.set(heading,[...(groups.get(heading) ?? []),sample]);
    }
    return <nav aria-label={en ? "Work views" : "工作视图"} className="space-y-3">
      <NavigationSearch english={en} compact={compact} destinations={app.samples.map(sample=>({
        id:sample.name,label:label(sample),group:facilityGroups[sample.name],open:()=>navigate(sample.name as View)
      }))}/>
      {[...groups].map(([heading,items])=><section key={heading} aria-label={heading}>
        {!compact && <p className="px-2 pb-1 text-xs text-muted-foreground">{heading}</p>}
        {items.map(sample => {
          const key = sample.name as View;
          const Icon = views[key][0];
          return <button key={key} type="button" aria-current={active === key ? "page" : undefined}
            aria-label={label(sample)} title={label(sample)} onClick={() => navigate(key)}
            className={(compact ? "mx-auto size-10 justify-center [&>span]:hidden " : "")+"flex min-h-10  items-center gap-2.5 rounded px-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/60 focus-visible:outline-ring aria-[current=page]:bg-muted aria-[current=page]:font-normal aria-[current=page]:text-black dark:aria-[current=page]:text-foreground "+(compact?"":"w-full")}>
            <Icon size={16} className="shrink-0 text-muted-foreground"/><span className={"truncate whitespace-nowrap motion-safe:transition-opacity "+(compact?"opacity-0":"opacity-100")}>{label(sample)}</span>
          </button>;
        })}
      </section>)}
    </nav>;
  }
  const permissions: Record<string,string> = {
    SceneFacility:"浏览楼层资产、预约及取消会议室、查阅服务协议",
    SceneDispatch:"安排提货、确认发车、登记签收",
    SceneTaskOps:"调度任务、处理批次返工与复检",
    SceneWorkflowHub:"管理工作流、重试失败任务、调整预算",
    SceneEnergyNetwork:"查看计量拓扑、核对上下级读数",
    SceneWarehouseCount:en ? "Record counts and review discrepancies" : "录入实盘数、核对盘点差异",
  };
  const languageMenu = bilingual ? {
    label: en ? "Language" : "界面语言",
    items: [{ key: "zh", label: "中文" }, { key: "en", label: "English" }].map(item => ({
      ...item,
      extra: language === item.key ? <Check size={14} aria-label={en ? "Selected" : "已选"}/> : undefined,
      onClick: () => setLanguage(item.key),
    })),
  } : undefined;
  const account = (compact: boolean) => <AccountSummary compact={compact} menu={languageMenu} name={en ? "Lin Chen" : "林辰"} role={role}
    title={en ? "Role details" : "角色详情"}><p className="mb-1 text-sm font-medium">{en ? "Permissions" : "岗位权限"}</p><p className="text-sm text-muted-foreground">{permissions[app.name]}</p></AccountSummary>;
  const Brand = views[app.samples[0].name as View]?.[0] ?? Boxes;
  return <div data-scene-shell lang={en ? "en" : "zh-CN"} className="flex h-dvh min-w-0 overflow-hidden bg-workspace">
    <SidebarRail as="aside" collapsed={collapsed} className="hidden md:flex">
      <SidebarRailHeader collapsed={collapsed}>
        {!collapsed && <strong className="flex items-center gap-2 whitespace-nowrap text-sm"><span className="grid size-7 shrink-0 place-items-center rounded bg-sidebar-primary text-sidebar-primary-foreground"><Brand size={16}/></span>{title}</strong>}
        <Button className={collapsed ? undefined : "ml-auto"} variant="ghost" size="icon" aria-expanded={!collapsed} aria-label={collapsed ? (en ? "Expand sidebar" : "展开侧栏") : (en ? "Collapse sidebar" : "收起侧栏")} onClick={() => collapse(!collapsed)}>{collapsed ? <ChevronRight/> : <ChevronLeft/>}</Button>
      </SidebarRailHeader>
      <SidebarRailMenu>{navigation(collapsed)}</SidebarRailMenu>
      <div className="mt-auto border-t p-2">{account(collapsed)}</div>
    </SidebarRail>
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex min-h-12 items-center gap-2 bg-card px-3 md:hidden">
        <Button variant="ghost" size="icon" aria-label={en ? "Open navigation" : "打开导航"} onClick={() => showMenu(true)}><Menu/></Button>
        <strong className="mr-auto text-sm">{title}</strong><div>{account(false)}</div>
      </header>
      <div key={active} className="motion-safe:animate-tier0-fade min-h-0 min-w-0 flex-1 overflow-auto">{renderPage(en)}</div>
    </div>
    <Drawer side="left" contentClassName="scrollbar-none" open={menu} onOpenChange={showMenu} title={title}>{navigation(false)}</Drawer>

  </div>;
}
