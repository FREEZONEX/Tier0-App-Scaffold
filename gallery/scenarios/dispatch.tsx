import { useState } from "react";
import { CalendarClock, Clock, PackageCheck, Truck } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { MetricTarget } from "@/components/ui/metric-history";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/kit/ui/segmented";
import { ContributionPanel, CategoryMix } from "@/components/charts/comparison-panels";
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
const hubs = ["东区站","北区站","南区站"];
const windows = ["08:00","10:00","12:00","14:00","16:00","18:00"];
const manifests: Record<string,{pieces:number;slot:number}> = {
  "SH-101":{pieces:36,slot:0},"SH-102":{pieces:18,slot:1},"SH-103":{pieces:12,slot:1},
  "SH-104":{pieces:64,slot:2},"SH-105":{pieces:48,slot:4},"SH-106":{pieces:6,slot:5},
};
export function DispatchWorkspace({ledger=false}:{ledger?:boolean}) {
  const [orders,update] = useLocalData("gallery-dispatch-orders-v1",seed);
  const [filter,setFilter] = useState("全部");
  const counts = stages.map((_,i)=>orders.filter(o=>o.stage===i).length);
  const visible = orders.filter(o=>filter==="全部" || stages[o.stage]===filter);
  const [hub,setHub] = useState("");
  const [keyword,setKeyword] = useState("");
  const [detail,inspect] = useState<string | null>(null);
  const matches = visible.filter(o=>(!hub || o.hub===hub) && (o.id+o.cargo+o.hub).toLowerCase().includes(keyword.trim().toLowerCase()));
  const selected = orders.find(o=>o.id===detail);
  const exportOrders = (rows:typeof orders)=>downloadCsv("配送清单",rows.map(o=>({单号:o.id,货物:o.cargo,站点:o.hub,件数:manifests[o.id]?.pieces,状态:stages[o.stage]})));
  const icons = [Clock,CalendarClock,Truck,PackageCheck];
  return <section className="@container min-w-0 space-y-4 p-4 sm:p-6">
    <h1 className="text-2xl font-semibold">{ledger?"运输作业台账":"配送调度总览"}</h1>
    {!ledger && <><div className="grid gap-3 @sm:grid-cols-2 @2xl:grid-cols-4">{stages.map((label,i)=>{const Icon=icons[i];return <StatCard key={label} label={label} value={counts[i]} unit="单" icon={<Icon/>} tone={i===1?"info":i===3?"running":"default"}
      footer={i===3?<MetricTarget value={counts[i]} target={orders.length} unit="单"/>:["等待分配提货时段","已安排车辆与时段","已离站，等待收货"][i]}/>})}</div>
      <div className="grid gap-4 @xl:grid-cols-2"><ContributionPanel layout="bars" title="配送阶段分布" unit="单" items={stages.map((label,i)=>({id:label,label,value:counts[i],color:"var(--chart-"+(i+1)+")"}))}/><Card title="站点运量"><CategoryMix layout="stacked" label="站点运量分布" unit="单" items={["东区站","北区站","南区站"].map((hub,i)=>({id:hub,label:hub,value:orders.filter(o=>o.hub===hub).length,color:"var(--chart-"+(i+1)+")"}))}/></Card></div></>}
    {ledger && <div className="grid min-w-0 gap-4 @2xl:grid-cols-2">
      <Card title="计划提货时段"><PeriodTrend labels={windows} label="按计划提货时段统计件数" unit="件" series={hubs.map((name,i)=>({id:name,label:name,color:"var(--chart-"+(i+1)+")",values:windows.map((_,slot)=>matches.filter(o=>o.hub===name && manifests[o.id]?.slot===slot).reduce((n,o)=>n+manifests[o.id].pieces,0))}))}/></Card>
      <Card title="站点货量占比"><CategoryMix label="站点货量占比" unit="件" items={hubs.map((name,i)=>({id:name,label:name,color:"var(--chart-"+(i+1)+")",value:matches.filter(o=>o.hub===name).reduce((n,o)=>n+(manifests[o.id]?.pieces??0),0)}))}/></Card>
      <Card title="站点调度矩阵"><div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-sm"><thead><tr><th>站点</th>{stages.map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{hubs.map(name=><tr key={name}><th>{name}</th>{stages.map((s,i)=>{const n=orders.filter(o=>o.hub===name && o.stage===i).length;return <td key={s}><button type="button" aria-label={name+" "+s+" "+n+"单"} aria-pressed={hub===name && filter===s} onClick={()=>{setHub(name);setFilter(s);setKeyword("");}} className="min-w-8 rounded bg-muted p-1 tabular-nums hover:bg-accent aria-pressed:ring-1">{n}</button></td>})}</tr>)}</tbody></table></div></Card>
      <ContributionPanel layout="bars" title="当前结果 · 阶段件数" unit="件" items={stages.map((label,i)=>({id:label,label,color:"var(--chart-"+(i+1)+")",value:matches.filter(o=>o.stage===i).reduce((n,o)=>n+(manifests[o.id]?.pieces??0),0)}))}/>
    </div>}
    <Card title="配送单" actions={<span className="text-xs text-muted-foreground">{matches.length} 单</span>}>
      <div className="mb-3 overflow-x-auto"><Segmented size="sm" aria-label="配送状态" options={["全部",...stages]} value={filter} onChange={setFilter}/></div>
      {ledger && <div className="mb-3 flex flex-wrap items-center gap-2"><Input wrapperClassName="max-w-xs" aria-label="搜索配送单" placeholder="搜索单号、货物或站点" value={keyword} onChange={setKeyword} allowClear/>
        {hub && <Button size="sm" variant="ghost" onClick={()=>setHub("")}>{hub} ×</Button>}
        {(keyword || hub || filter!=="全部") && <Button variant="ghost" size="sm" onClick={()=>{setHub("");setKeyword("");setFilter("全部");}}>清空筛选</Button>}
        <Button className="ml-auto" variant="outline" size="sm" disabled={!matches.length} onClick={()=>exportOrders(matches)}>导出结果</Button></div>}
      <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm"><thead><tr>{["单号","货物","站点",...(ledger?["计划提货","件数"]:[]),"状态","操作"].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{matches.map(order=><tr key={order.id}><th>{order.id}</th><td>{order.cargo}</td><td>{order.hub}</td>
        {ledger && <><td>{windows[manifests[order.id]?.slot]??"—"}</td><td className="text-right tabular-nums">{manifests[order.id]?.pieces??"—"}</td></>}
        <td><span className="rounded bg-muted px-2 py-1 text-xs">{stages[order.stage]}</span></td>
        <td><RowActions inlineCount={1} actions={[
          {key:"advance",label:["安排提货","确认发车","登记签收"][order.stage],hidden:order.stage>=3,onClick:()=>update(list=>list.map(o=>o.id===order.id && o.stage===order.stage?{...o,stage:o.stage+1}:o))},
          {key:"details",label:"查看运单",onClick:()=>inspect(order.id)},
          {key:"export",label:"导出此单",onClick:()=>exportOrders([order])}
        ]}/></td></tr>)}</tbody></table>
      {!matches.length && <p className="p-3 text-sm text-muted-foreground">没有符合条件的配送单</p>}</div>
    </Card>
    <Dialog title={selected?.id??"运单"} open={!!selected} onOpenChange={open=>{if(!open)inspect(null)}}>{selected && <div className="space-y-2 text-sm"><strong>{selected.cargo}</strong><p>{selected.hub} · {stages[selected.stage]}</p><p>计划提货 {windows[manifests[selected.id]?.slot]} · {manifests[selected.id]?.pieces} 件</p></div>}</Dialog>
  </section>;
}
