import { RecordDetails, RecordSummary } from "@/components/ui/record-summary";
import { DataTable } from "@/components/data/table-layout";
import { PageToolbar } from "@/components/ui/responsive-page";
import { ResponsivePage } from "@/components/ui/responsive-page";
import { PageHeader } from "@/components/ui/page-header";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { CalendarClock, Clock, PackageCheck, Truck } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { MetricTarget } from "@/components/ui/metric-history";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/kit/ui/segmented";
import { ContributionPanel, CategoryMix } from "@/components/charts/comparison-panels";
import { CountMatrix } from "@/components/charts/count-matrix";
import { PeriodTrend } from "@/components/charts/period-trend";
import { RowActions } from "@/components/kit/meta/row-actions";
import { Input } from "@/components/kit/ui/input";
import { Dialog } from "@/components/overlays/dialog";
import { downloadCsv, useLocalData } from "./local-data";

const stages = ["待提货","已排程","运输中","已签收"];
const seed = [
  {id:"SH-101",hub:"东区站",cargo:"阀门组件",stage:0}, {id:"SH-102",hub:"北区站",cargo:"电机备件",stage:1},
  {id:"SH-103",hub:"东区站",cargo:"周转托盘",stage:2}, {id:"SH-104",hub:"南区站",cargo:"轴承总成",stage:3},
  {id:"SH-105",hub:"南区站",cargo:"包装材料",stage:0}, {id:"SH-106",hub:"北区站",cargo:"控制柜",stage:2},
];
// Keep site colours stable when the ledger is filtered. Use a higher contrast green for thin strokes.
const hubs = [
  { name: "东区站", color: "var(--tier0-highlight)", stroke: "var(--chart-1)" },
  { name: "北区站", color: "var(--chart-2)" },
  { name: "南区站", color: "var(--chart-3)" },
];
const windows = ["08:00","10:00","12:00","14:00","16:00","18:00"];
const manifests: Record<string,{pieces:number;slot:number}> = {
  "SH-101":{pieces:36,slot:0},"SH-102":{pieces:18,slot:1},"SH-103":{pieces:12,slot:1},
  "SH-104":{pieces:64,slot:2},"SH-105":{pieces:48,slot:4},"SH-106":{pieces:6,slot:5},
};
export function DispatchWorkspace({ledger=false}:{ledger?:boolean}) {
  const [orders,update] = useLocalData("gallery-dispatch-orders-v1",seed);
  const search = useRef<HTMLInputElement>(null);
  const [filter,setFilter] = useState("全部");
  const counts = stages.map((_,i)=>orders.filter(o=>o.stage===i).length);
  const visible = orders.filter(o=>filter==="全部" || stages[o.stage]===filter);
  const [hub,setHub] = useState("");
  const [keyword,setKeyword] = useState("");
  const [detail,inspect] = useState<string | null>(null);
  const matches = visible.filter(o=>(!hub || o.hub===hub) && (o.id+o.cargo+o.hub).toLowerCase().includes(keyword.trim().toLowerCase()));
  const selected = orders.find(o=>o.id===detail);
  const exportOrders = (rows:typeof orders)=>downloadCsv("配送清单",rows.map(o=>({单号:o.id,货物:o.cargo,站点:o.hub,件数:manifests[o.id]?.pieces,状态:stages[o.stage]})));
  function selectCell(site: string, stage: string) {
    setHub(site);
    setFilter(stage);
    setKeyword("");
    search.current?.focus({preventScroll: true});
    search.current?.closest("[data-slot=card]")?.scrollIntoView({block: "start"});
  }
  function clearFilters() {
    setHub("");
    setKeyword("");
    setFilter("全部");
  }
  function advance(order: (typeof orders)[number]) {
    if (order.stage >= stages.length - 1) return;
    if (update((list) => list.map((item) => item.id === order.id && item.stage === order.stage
      ? { ...item, stage: item.stage + 1 }
      : item))) {
      toast.success(order.id + " · " + stages[order.stage + 1]);
    }
  }
  const icons = [Clock,CalendarClock,Truck,PackageCheck];
  return <ResponsivePage className="@container">
    <PageHeader title={ledger?"运输作业台账":"配送调度总览"} context={hubs.length+" 个站点 · "+orders.length+" 单"} />
    {!ledger && <><div data-metrics="grouped" className="grid">{stages.map((label,i)=>{const Icon=icons[i];return <StatCard key={label} surface={i === 0 ? "featured" : "default"} accent={(["blue","violet","teal","brand"] as const)[i]} label={label} value={counts[i]} unit="单" icon={<Icon/>}
      footer={i === 3 ? <MetricTarget value={counts[i]} target={orders.length} unit="单" showTarget targetLabel="总计"/> :
        orders.filter(o => o.stage === i).reduce((sum, o) => sum + (manifests[o.id]?.pieces ?? 0), 0) + " 件"}/>})}</div>
      <div className="grid gap-3 @[42rem]:grid-cols-2"><ContributionPanel layout="bars" title="各阶段货量" unit="件" items={stages.map((label,i)=>({id:label,label,value:orders.filter(o=>o.stage===i).reduce((sum,o)=>sum+(manifests[o.id]?.pieces??0),0),color:"var(--chart-1)"}))}/><Card title="站点运量" className="[&>[data-slot=card-content]]:my-auto"><CategoryMix layout="ring" label="站点运量分布" unit="单" items={hubs.map(({name,color})=>({id:name,label:name,color,value:orders.filter(o=>o.hub===name).length}))}/></Card></div></>}
    <Card className="scroll-mt-4" title="配送单" actions={<span role="status" className="text-sm tabular-nums text-muted-foreground">{matches.length} 单</span>}>
      <PageToolbar className="mb-3" actions={<Button variant="outline" size="sm" disabled={!matches.length} onClick={()=>exportOrders(matches)}>导出结果</Button>}>
        <div className="max-w-full overflow-x-auto"><Segmented className="min-w-max" size="sm" aria-label="配送状态" options={["全部",...stages]} value={filter} onChange={setFilter}/></div>
        <Input ref={search} wrapperClassName="max-w-xs" size="sm" aria-label="搜索配送单" placeholder="搜索单号、货物或站点" value={keyword} onChange={setKeyword} allowClear/>
        {hub && <Button size="sm" variant="ghost" onClick={()=>setHub("")}>{hub} ×</Button>}
        {(keyword || hub || filter!=="全部") && <Button variant="ghost" size="sm" onClick={clearFilters}>清空筛选</Button>}
      </PageToolbar>
      <DataTable bare aria-label="配送单" className="whitespace-nowrap text-sm"><thead><tr>{["单号","货物","站点",...(ledger?["计划提货","件数"]:[]),"状态","操作"].map(s=><th className={s === "件数" ? "text-right" : ""} key={s}>{s}</th>)}</tr></thead><tbody>{matches.map(order=><tr key={order.id}><th scope="row" className="font-mono">{order.id}</th><td>{order.cargo}</td><td>{order.hub}</td>
        {ledger && <><td>{windows[manifests[order.id]?.slot]??"—"}</td><td className="text-right tabular-nums">{manifests[order.id]?.pieces??"—"}</td></>}
        <td><StatusBadge tone={order.stage === 3 ? "running" : order.stage === 0 ? "paused" : "info"}>{stages[order.stage]}</StatusBadge></td>
        <td><RowActions inlineCount={1} actions={[
          {key:"advance",label:["安排提货","确认发车","登记签收"][order.stage],hidden:order.stage>=3,onClick:()=>advance(order)},
          {key:"details",label:"查看运单",onClick:()=>inspect(order.id)},
          {key:"export",label:"导出此单",onClick:()=>exportOrders([order])}
        ]}/></td></tr>)}</tbody></DataTable>
      {!matches.length && <EmptyState size="sm" title="没有符合条件的配送单" action={<Button size="sm" variant="outline" onClick={clearFilters}>清空筛选</Button>}/>}
    </Card>
    {ledger && <div className="grid min-w-0 gap-4 @2xl:grid-cols-2">
      <Card title="计划提货时段"><PeriodTrend guides labels={windows} label="按计划提货时段统计件数" unit="件" series={hubs.map(({name,color,stroke})=>({id:name,label:name,color:stroke ?? color,values:windows.map((_,slot)=>matches.filter(o=>o.hub===name && manifests[o.id]?.slot===slot).reduce((n,o)=>n+manifests[o.id].pieces,0))}))}/></Card>
      <Card title="站点货量占比"><CategoryMix label="站点货量占比" unit="件" items={hubs.map(({name,color})=>({id:name,label:name,color,value:matches.filter(o=>o.hub===name).reduce((n,o)=>n+(manifests[o.id]?.pieces??0),0)}))}/></Card>
      <Card title="站点调度矩阵"><CountMatrix
        label="站点调度矩阵" rowLabel="站点" unit="单"
        rows={hubs.map(({name}) => ({id:name, label:name}))}
        columns={stages.map(id => ({id, label:id}))}
        read={(name, stage) => orders.filter(o => o.hub === name && stages[o.stage] === stage).length}
        selected={{row:hub, column:filter}} onSelect={selectCell}
      /></Card>
      <ContributionPanel layout="bars" title="各阶段件数" unit="件" items={stages.map((label,i)=>({id:label,label,color:"var(--chart-1)",value:matches.filter(o=>o.stage===i).reduce((n,o)=>n+(manifests[o.id]?.pieces??0),0)}))}/>
    </div>}
    <Dialog title={selected?.id ?? "运单"} size="sm" open={!!selected} onOpenChange={open => { if (!open) inspect(null); }}>
      {selected && <>
        <RecordSummary title={selected.cargo} status={
          <StatusBadge tone={selected.stage === 3 ? "running" : selected.stage === 0 ? "paused" : "info"}>{stages[selected.stage]}</StatusBadge>
        } />
        <RecordDetails items={[
          { label: "站点", value: selected.hub },
          { label: "计划提货", value: windows[manifests[selected.id]?.slot] },
          { label: "货物件数", value: manifests[selected.id]?.pieces + " 件" },
        ]} />
      </>}
    </Dialog>
  </ResponsivePage>;
}
