import { useState } from "react";
import { Building2, CalendarDays, Clock, Users, Monitor, Layers, FileText, Armchair } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { MetricHistory, MetricTarget } from "@/components/ui/metric-history";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/overlays/dialog";
import { ResourceBrowser } from "@/components/ui/resource-browser";
import { Input } from "@/components/kit/ui/input";
import { Segmented } from "@/components/kit/ui/segmented";
import { PeriodTrend } from "@/components/charts/period-trend";
import { CategoryMix } from "@/components/charts/comparison-panels";
import { SpacePlan } from "@/components/visualization/space-plan";
import { useLocalData } from "./local-data";

const rooms = [
  {id:"201",label:"协作间", floor:2, seats:6, x:0,y:0,width:100,depth:80},
  {id:"202",label:"培训厅", floor:2, seats:32, x:108,y:0,width:170,depth:80},
  {id:"203",label:"评审室", floor:2, seats:12, x:0,y:88,width:170,depth:72},
  {id:"204",label:"访谈室", floor:2, seats:4, x:178,y:88,width:100,depth:72},
  {id:"301",label:"会议厅", floor:3, seats:24, x:0,y:0,width:160,depth:110},
  {id:"302",label:"讨论间", floor:3, seats:8, x:168,y:0,width:110,depth:110},
];
const hours = [9,10,11,13,14,15,16,17];
type Reservation = { room: string; hour: number };
const initial = [{room:"202",hour:10},{room:"203",hour:14},{room:"301",hour:15}];
const hourText = (hour: number) => hour + ":00";

const agreements = [
  {id:"FM-026", vendor:"云栖设施服务", title:"会议设备维保协议", category:"设备维保", contact:"林澈", scope:"显示器、投影与音频设备", response:"2 小时", until:"2027-12-31"},
  {id:"FM-031", vendor:"清源环境服务", title:"公共空间保洁协议", category:"环境服务", contact:"周宁", scope:"会议室及公共走廊保洁", response:"30 分钟", until:"2027-06-30"},
  {id:"FM-034", vendor:"和风楼宇技术", title:"空调巡检服务协议", category:"设施巡检", contact:"江远", scope:"新风机组与空调末端巡检", response:"1 小时", until:"2027-09-30"},
];

export function FacilityWorkspace({view}: {view:"overview"|"rooms"|"assets"|"partners"|"documents"}) {
  const [bookings, save] = useLocalData<Reservation[]>("gallery-facility-day-v1",initial);
  const [selected, select] = useState(rooms[0].id);
  const [floor, setFloor] = useState(2);
  const [projection, project] = useState("轴测");
  const [pending, confirm] = useState<Reservation | null>(null);
  const [notice, notify] = useState("");
  const [partner, inspect] = useState<(typeof agreements)[number] | null>(null);
  const [query,search] = useState("");
  const [folder,setFolder] = useState("全部文档");
  const matches = agreements.filter(r=>view!=="documents" || folder==="全部文档" || r.category===folder).filter(record=>[record.vendor,record.title,record.category,record.id].some(value=>value.includes(query.trim())));
  const room = rooms.find(r => r.id===selected)!;
  const activeRooms = rooms.filter(r => r.floor===floor);
  const occupied = hours.map(hour => bookings.filter(b => b.hour===hour).length);
  const booked = (r: Reservation) => bookings.some(b => b.room===r.room && b.hour===r.hour);
  function apply() {
    if (!pending) return;
    const cancel = booked(pending);
    save(cancel ? bookings.filter(b => b.room!==pending.room || b.hour!==pending.hour) : [...bookings,pending]);
    notify(cancel ? "预约已取消" : "预约已登记"); confirm(null);
  }
  return <section className="@container min-w-0 space-y-5 p-4 sm:p-6">
    <header className="flex flex-wrap items-baseline justify-between gap-2"><h1 className="text-2xl font-semibold">{ {overview:"空间运营总览",rooms:"会议室预约",assets:"楼层资产",partners:"服务商档案",documents:"文档中心"}[view]}</h1><span className="text-sm text-muted-foreground">云栖中心 · 12 月 2 日</span></header>
    {view==="overview" && <>
      <div className="grid gap-3 @sm:grid-cols-2 @xl:grid-cols-4">
        <StatCard label="开放空间" value={rooms.length} unit="间" icon={<Building2/>} footer="覆盖 2 个楼层"/>
        <StatCard label="预约时长" value={bookings.length} unit="小时" icon={<CalendarDays/>} tone="info" footer={<MetricTarget value={bookings.length} target={rooms.length*hours.length} unit="小时" targetLabel="可预约时长"/>}/>
        <StatCard label="可接待人数" value={rooms.reduce((n,r)=>n+r.seats,0)} unit="人" icon={<Users/>} tone="running" footer="按会议室额定席位统计"/>
        <StatCard label="同时使用峰值" value={Math.max(...occupied)} unit="间" icon={<Clock/>} footer={<MetricHistory values={occupied} label="逐时使用间数"/>}/>
      </div>
      <div className="grid gap-4 @xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"><Card title="逐时预约"><PeriodTrend labels={hours.map(hourText)} label="逐时预约数量" unit="间" series={[{id:"booked",label:"已预约",appearance:"area",values:occupied,color:"var(--chart-1)"}]}/></Card>
      <Card title="楼层预约分布">{bookings.length ? <CategoryMix label="楼层预约分布" unit="小时" items={[2,3].map((f,i)=>({id:String(f),label:f+" 层",value:bookings.filter(b=>rooms.find(r=>r.id===b.room)?.floor===f).length,color:"var(--chart-"+(i+1)+")"}))}/> : <p>尚无预约</p>}</Card></div>
      <Card title="空间时段调度" actions={<span className="text-xs text-muted-foreground">空格可约 · ✓ 已约</span>}>
        <div className="overflow-x-auto"><table className="w-full min-w-[32rem] border-separate border-spacing-1 text-center text-xs tabular-nums">
          <thead><tr><th className="text-left font-medium">空间</th>{hours.map(hour=><th className="font-normal text-muted-foreground" key={hour}>{hourText(hour)}</th>)}</tr></thead>
          <tbody>{rooms.map(r=><tr key={r.id}><th scope="row" className="whitespace-nowrap pr-2 text-left font-medium">{r.label}</th>
            {hours.map(hour=>{const slot={room:r.id,hour};const taken=booked(slot);const label=r.label+" "+hourText(hour)+(taken?" 已约":" 可约");
              return <td key={hour}><button type="button" title={label} aria-label={label} onClick={()=>confirm(slot)}
                className={"block h-7 w-full rounded border hover:border-ring focus-visible:outline-ring "+(taken?"border-transparent bg-[var(--chart-1)]":"border-border bg-card")}>{taken?<span aria-hidden="true">✓</span>:null}</button></td>;
            })}
          </tr>)}</tbody>
        </table></div>
      </Card>
    </>}
    {view==="rooms" && <div className="grid gap-3 @lg:grid-cols-2 @4xl:grid-cols-3">{rooms.map(r => <Card key={r.id} title={r.label} actions={<span className="text-xs text-muted-foreground">{r.id}</span>}>
      <p className="mb-4 flex items-center gap-2 text-sm text-muted-foreground"><Armchair size={16}/>{r.seats} 席 · {r.floor} 层</p>
      <div className="grid grid-cols-4 gap-1.5">{hours.map(hour => { const taken=booked({room:r.id,hour}); return <button key={hour} aria-label={r.label+" "+hourText(hour)+(taken?" 已约":" 可约")} onClick={()=>confirm({room:r.id,hour})}
        className={"rounded border px-1 py-2 text-xs tabular-nums hover:border-ring "+(taken?"border-border bg-muted text-muted-foreground":"border-transparent bg-[var(--tier0-highlight-20)]")}>{hourText(hour)}</button> })}</div>
    </Card>)}</div>}
    {(view==="overview" || view==="rooms") && <Card title="当日预约"><div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm"><thead><tr>{["空间","楼层","时段","操作"].map(h=><th key={h} className="border-b p-2">{h}</th>)}</tr></thead><tbody>
      {[...bookings].sort((a,b)=>a.hour-b.hour).map(b=>{const r=rooms.find(r=>r.id===b.room)!;return <tr key={b.room+"-"+b.hour} className="border-b"><th className="p-2">{r.label}</th><td>{r.floor}F</td><td>{hourText(b.hour)}–{hourText(b.hour+1)}</td><td><Button size="sm" variant="ghost" onClick={()=>confirm(b)}>取消预约</Button></td></tr>})}
    </tbody></table>{!bookings.length && <p className="p-3 text-muted-foreground">当日暂无预约</p>}</div></Card>}
    {view==="assets" && <div className="grid items-start gap-4 @2xl:grid-cols-[12rem_minmax(0,1fr)]"><Card title={<><Building2/>云栖中心</>}>{[2,3].map(f=><div key={f}><button className="flex w-full items-center gap-2 rounded p-2 text-sm hover:bg-muted" aria-expanded={floor===f} onClick={()=>{setFloor(f);select(rooms.find(r=>r.floor===f)!.id)}}><Layers size={16}/>{f} 层</button>{floor===f && activeRooms.map(r=><button key={r.id} aria-pressed={selected===r.id} className="block w-full rounded py-2 pl-9 text-left text-sm aria-pressed:bg-sidebar-accent" onClick={()=>select(r.id)}>{r.label}</button>)}</div>)}</Card>
      <div className="space-y-4"><Card title={floor+" 层空间图"} actions={<Segmented size="sm" value={projection} onChange={project} options={["平面","轴测"]}/>}>
        <SpacePlan zones={activeRooms} selected={selected} onSelect={select} raised={projection==="轴测"} label="楼层空间示意"/>
      </Card><Card title={room.label}><p className="flex items-center gap-2 text-sm"><Monitor size={16}/>{room.id} · {room.seats} 席 · 当日预约 {bookings.filter(b=>b.room===room.id).length} 小时</p></Card></div></div>}
    {(view==="partners" || view==="documents") && <div className={view==="documents"?"grid items-start gap-4 @xl:grid-cols-[9rem_minmax(0,1fr)]":""}>
      {view==="documents" && <aside className="flex flex-wrap gap-1 rounded border bg-card p-2 @xl:flex-col">{["全部文档",...agreements.map(a=>a.category)].map(name=><button key={name} aria-pressed={folder===name} onClick={()=>setFolder(name)} className="flex items-center justify-between gap-2 rounded px-2 py-2 text-sm text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground">{name}<span>{name==="全部文档"?agreements.length:agreements.filter(a=>a.category===name).length}</span></button>)}</aside>}
      <ResourceBrowser gridLabel="卡片视图" listLabel="列表视图" toolbar={<Input aria-label="搜索档案" placeholder="搜索服务商、协议或编号" className="max-w-xs" value={query} onChange={search}/>}
        cards={matches.map(record=>view==="documents"?<button key={record.id} onClick={()=>inspect(record)} className="flex min-w-0 flex-col items-center gap-2 rounded border bg-card px-4 py-5 hover:bg-muted/40"><span className="grid size-12 place-items-center rounded bg-red-500/10 text-red-500"><FileText/></span><strong className="max-w-full truncate text-sm">{record.title}</strong><span className="text-xs text-muted-foreground">{record.id} · 有效至 {record.until}</span></button>:<Card key={record.id} title={<><FileText/>{view==="partners"?record.vendor:record.title}</>}>
          <div className="space-y-3 text-sm"><span className="inline-flex rounded bg-muted px-2 py-1 text-xs">{record.category}</span>
          <div className="rounded bg-muted/40 p-3"><p className="text-xs text-muted-foreground">{view==="partners"?"现场联系人":"协议编号"}</p><strong>{view==="partners"?record.contact:record.id}</strong></div>
          <p className="text-muted-foreground">有效期至 {record.until}</p><Button variant="outline" size="sm" onClick={()=>inspect(record)}>查看协议</Button></div>
        </Card>)}
        table={<table className="w-full whitespace-nowrap text-left text-sm"><thead><tr>{["服务商","协议","到期日","操作"].map(h=><th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{matches.map(r=><tr className="border-t" key={r.id}><th className="p-3">{r.vendor}</th><td>{r.title}</td><td>{r.until}</td><td><Button size="sm" variant="ghost" onClick={()=>inspect(r)}>查看协议</Button></td></tr>)}</tbody></table>}/>
      {!matches.length && <p className="text-sm text-muted-foreground">没有匹配的档案</p>}
    </div>}
    <Dialog open={!!partner} onOpenChange={open=>{if(!open)inspect(null)}} title={partner?.title ?? "服务协议"} size="sm">
      {partner && <div className="space-y-3 text-sm"><strong>{partner.vendor} · {partner.id}</strong><p>{partner.scope}</p><p>响应时限 {partner.response} · 联系人 {partner.contact}</p><p>有效期至 {partner.until}</p></div>}
    </Dialog>
    <Dialog open={!!pending} onOpenChange={open=>{if(!open)confirm(null)}} title={pending && booked(pending)?"取消此预约？":"预约会议室"} size="sm" footer={pending && <Button onClick={apply}>{booked(pending)?"确认取消":"确认预约"}</Button>}>
      {pending && <div className="space-y-4"><p>{rooms.find(r=>r.id===pending.room)?.label} · 12 月 2 日 · {hourText(pending.hour)}–{hourText(pending.hour+1)}</p></div>}
    </Dialog>
    <p role="status" className={notice?"text-sm text-muted-foreground":"sr-only"}>{notice}</p>
  </section>;
}
