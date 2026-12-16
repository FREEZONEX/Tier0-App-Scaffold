import { ShipmentIntake } from "./shipment-intake";
import facilityIcon from "@/assets/app-icons/facility.png";
import dispatchIcon from "@/assets/app-icons/dispatch.png";
import productionIcon from "@/assets/app-icons/production.png";
import workflowIcon from "@/assets/app-icons/workflow.png";
import energyIcon from "@/assets/app-icons/energy.png";
import warehouseIcon from "@/assets/app-icons/warehouse.png";
import { Activity, useEffect, useState } from "react";
import {
  Activity as Pulse,
  Check,
  Boxes,
  ClipboardList,
  Factory,
  Gauge,
  History,
  List,
  Network,
  Building2,
  CalendarDays,
  FileText,
  Truck,
  Briefcase,
  Receipt,
  Warehouse,
  Workflow,
} from "lucide-react";
import catalog from "../integrated-catalog.json";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { Shell } from "@/components/Shell";
import { SeatDashboard } from "./seat-dashboard";
import { LocaleContext } from "@/lib/locale";

import { FacilityWorkspace } from "./facility";
import { DispatchWorkspace } from "./dispatch";
import { TaskWorkspace } from "./task-workspace";
import { BatchWorkspace } from "./batch-workspace";
import { SceneOpsMonitor } from "./business-scenes";
import { SceneWorkflowHub, SceneAuditTimeline, SceneAgentSpend } from "./template-scenes";
import { EnergyOverview, MeterLedger } from "./svg-canvas";
import { WarehouseCount } from "./warehouse-count";
import { useLocalData } from "./local-data";

const views = {
  SeatDashboard: [Gauge, "dispatch", () => <SeatDashboard />],
  SceneFacility: [Building2, "dispatch", () => <FacilityWorkspace view="overview" />],
  SceneFloor: [Boxes, "monitor", () => <FacilityWorkspace view="assets" />],
  SceneRooms: [CalendarDays, "review", () => <FacilityWorkspace view="rooms" />],
  SceneVendors: [Briefcase, "ledger", () => <FacilityWorkspace view="partners" />],
  SceneDocuments: [FileText, "ledger", () => <FacilityWorkspace view="documents" />],
  SceneDispatch: [Truck, "dispatch", () => <DispatchWorkspace />],
  SceneShipmentIntake: [ClipboardList, "dispatch", () => <ShipmentIntake />],
  SceneShipping: [List, "ledger", () => <DispatchWorkspace ledger />],
  SceneTaskOps: [ClipboardList, "dispatch", () => <TaskWorkspace />],
  SceneOpsMonitor: [Factory, "monitor", () => <SceneOpsMonitor />],
  SceneBatchFlow: [Workflow, "dispatch", () => <BatchWorkspace />],
  SceneWorkflowHub: [Pulse, "dispatch", () => <SceneWorkflowHub />],
  SceneAuditTimeline: [History, "ledger", () => <SceneAuditTimeline />],
  SceneAgentSpend: [Receipt, "ledger", () => <SceneAgentSpend />],
  SceneEnergyNetwork: [Network, "dispatch", () => <EnergyOverview networkFirst />],
  SceneMeterLedger: [Gauge, "ledger", () => <MeterLedger />],
  SceneWarehouseCount: [Warehouse, "station", (english: boolean) => <WarehouseCount english={english} />],
  SceneCountLedger: [List, "ledger", (english: boolean) => <WarehouseCount english={english} ledger />],
} as const;
type View = keyof typeof views;
type Destination = { name: string; label: string };
export const isScene = (name: string) => Object.hasOwn(views, name) && name !== "SeatDashboard";
const businessApps = catalog.filter((item) => item.layer === "business");

// The application owns its identity across navigation, locale and viewport changes.
const appIcons: Record<string, string> = {
  SceneFacility: facilityIcon,
  SceneDispatch: dispatchIcon,
  SceneTaskOps: productionIcon,
  SceneWorkflowHub: workflowIcon,
  SceneEnergyNetwork: energyIcon,
  SceneWarehouseCount: warehouseIcon,
};

// The portal switcher, the independent page and Shell links share the same route.
// Keep examples inside a memory router so they never leave the portal.
export function SceneShell({ initial }: { initial: string }) {
  const [router] = useState(() => {
    const showcase = initial === "Shell" || initial === "ShellTop";
    const first = showcase ? "SceneFacility" : initial;
    const app = businessApps.find((item) => item.samples.some((sample) => sample.name === first))!;
    const samples =
      initial === "Shell"
        ? [...app.samples, { name: "SeatDashboard", label: "席位运营" }]
        : initial === "ShellTop"
          ? app.samples.slice(0, 3)
          : app.samples;
    const root = createRootRoute({
      component: () => <Workspace app={app} samples={samples} showcase={showcase} />,
    });
    const routes = samples.map(({ name }) => createRoute({ getParentRoute: () => root, path: "/" + name }));
    return createRouter({
      routeTree: root.addChildren(routes),
      history: createMemoryHistory({ initialEntries: ["/" + first] }),
    });
  });
  return <RouterProvider router={router} />;
}

function Workspace({
  app,
  samples,
  showcase,
}: {
  app: (typeof businessApps)[number];
  samples: readonly Destination[];
  showcase: boolean;
}) {
  const active = useRouterState({ select: (state) => state.location.pathname.slice(1) as View });
  const navigate = useNavigate();
  const [visited, setVisited] = useState<View[]>([active]);
  if (!visited.includes(active)) setVisited([...visited, active]);

  const [language, setLanguage] = useLocalData("gallery-warehouse-language", "zh");
  const bilingual = app.name === "SceneWarehouseCount";
  const en = bilingual && language === "en";
  const title = en ? "Inventory control" : app.label;
  const role = en ? "Inventory clerk" : app.role;
  const label = (sample: { name: string; label: string }) =>
    en ? (sample.name === "SceneCountLedger" ? "Count ledger" : "Bin count") : sample.label;
  useEffect(() => {
    if (showcase) return;
    const url = new URL(location.href);
    if (url.searchParams.get("sample") !== active) {
      url.searchParams.set("sample", active);
      if (parent === window) history.pushState(null, "", url);
      else {
        history.replaceState(null, "", url);
        parent.postMessage({ type: "gallery-sample-revision", sample: active }, location.origin);
      }
    }
    function select(key: string | null) {
      if (key && key !== active && samples.some((s) => s.name === key)) {
        void navigate({ to: ("/" + key) as never, replace: true });
      }
    }
    const restore = () => select(new URL(location.href).searchParams.get("sample"));
    function onViewChange(event: MessageEvent) {
      if (
        event.origin === location.origin &&
        event.source === parent &&
        event.data?.type === "gallery-open-view"
      )
        select(event.data.sample);
    }
    window.addEventListener("popstate", restore);
    window.addEventListener("message", onViewChange);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("message", onViewChange);
    };
  }, [active, navigate, samples, showcase]);

  const modules = samples.map((sample) => {
    const key = sample.name as View;
    const [icon, workspace] = views[key];
    return { key, href: "/" + key, label: label(sample), icon, workspace };
  });
  const permissions: Record<string, string> = {
    SceneFacility: "浏览楼层资产、预约及取消会议室、查阅服务协议",
    SceneDispatch: "安排提货、确认发车、登记签收",
    SceneTaskOps: "调度任务、处理批次返工与复检",
    SceneWorkflowHub: "管理工作流、重试失败任务、调整预算",
    SceneEnergyNetwork: "查看计量拓扑、核对上下级读数",
    SceneWarehouseCount: en ? "Record counts and review discrepancies" : "录入实盘数、核对盘点差异",
  };
  const languageMenu = bilingual
    ? {
        label: en ? "Language" : "界面语言",
        items: [
          { key: "zh", label: "中文" },
          { key: "en", label: "English" },
        ].map((item) => ({
          ...item,
          extra:
            language === item.key ? <Check size={14} aria-label={en ? "Selected" : "已选"} /> : undefined,
          onClick: () => setLanguage(item.key),
        })),
      }
    : undefined;
  // Counting and metering pair an operation with its own ledger. The other
  // groups bring independent workspaces together, even at three destinations.
  const lightweight = showcase || bilingual || app.name === "SceneEnergyNetwork";
  return (
    <LocaleContext.Provider value={en ? "en-US" : "zh-CN"}>
      <div data-scene-shell="" lang={en ? "en-US" : "zh-CN"}>
        <Shell
          navigation={lightweight ? "auto" : "sidebar"}
          modules={modules}
          name={title}
          brandIcon={appIcons[app.name]}
          user={{
            id: "example",
            username: "operator",
            displayName: en ? "Lin Chen" : "林辰",
            primaryRole: role ?? "",
            roles: role ? [role] : [],
          }}
          accountMenu={languageMenu}
          accountDetails={
            <>
              <p className="mb-1 text-sm font-medium">{en ? "Permissions" : "岗位权限"}</p>
              <p className="text-sm text-muted-foreground">{permissions[app.name]}</p>
            </>
          }
        >
          {visited.map((key) => (
            <Activity key={key} mode={key === active ? "visible" : "hidden"}>
              <div data-view={key}>{views[key][2](en)}</div>
            </Activity>
          ))}
        </Shell>
      </div>
    </LocaleContext.Provider>
  );
}
