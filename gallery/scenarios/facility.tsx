import { ResourceSchedule, ScheduleSlot } from "@/components/ui/resource-schedule";
import { RecordDetails, RecordSummary } from "@/components/ui/record-summary";
import { DataTable } from "@/components/data/table-layout";
import { ResponsivePage } from "@/components/ui/responsive-page";
import { PageHeader } from "@/components/ui/page-header";
import { useState } from "react";
import { toast } from "sonner";
import { ChartNoAxesCombined, ChartPie, Building2, CalendarDays, Clock, Users, FileText, Armchair } from "lucide-react";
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
import { RoomFloor } from "./room-floor";
import { useLocalData } from "./local-data";

const rooms = [
  {id:"201",label:"协作间", floor:2, seats:6},
  {id:"202",label:"培训厅", floor:2, seats:32},
  {id:"203",label:"评审室", floor:2, seats:12},
  {id:"204",label:"访谈室", floor:2, seats:4},
  {id:"301",label:"会议厅", floor:3, seats:24},
  {id:"302",label:"讨论间", floor:3, seats:8},
];
const hours = [9,10,11,13,14,15,16,17];
const periods = hours.map((hour, i) => ({ id: String(hour), hour, label: hourText(hour), breakBefore: i > 0 && hour > hours[i-1] + 1 }));
type Reservation = { room: string; hour: number };
const initial = [{room:"202",hour:10},{room:"203",hour:14},{room:"301",hour:15}];
function hourText(hour: number) { return hour + ":00"; }

const agreements = [
  {id:"FM-026", vendor:"云栖设施服务", title:"会议设备维保协议", category:"设备维保", contact:"林澈", scope:"显示器、投影与音频设备", response:"2 小时", until:"2027-12-31"},
  {id:"FM-031", vendor:"清源环境服务", title:"公共空间保洁协议", category:"环境服务", contact:"周宁", scope:"会议室及公共走廊保洁", response:"30 分钟", until:"2027-06-30"},
  {id:"FM-034", vendor:"和风楼宇技术", title:"空调巡检服务协议", category:"设施巡检", contact:"江远", scope:"新风机组与空调末端巡检", response:"1 小时", until:"2027-09-30"},
];

export function FacilityWorkspace({view}: {view:"overview"|"schedule"|"rooms"|"assets"|"partners"|"documents"}) {
  const [bookings, save] = useLocalData<Reservation[]>("gallery-facility-day-v1",initial);
  const [pending, confirm] = useState<Reservation | null>(null);
  const [scope, setScope] = useState("全部楼层");
  const [partner, inspect] = useState<(typeof agreements)[number] | null>(null);
  const [query,search] = useState("");
  const [folder,setFolder] = useState("全部文档");
  const matches = agreements.filter(r=>view!=="documents" || folder==="全部文档" || r.category===folder).filter(record=>[record.vendor,record.title,record.category,record.id].some(value=>value.includes(query.trim())));
  const scopedRooms = rooms.filter((item) => scope === "全部楼层" || scope === item.floor + " 层");
  const reservations = bookings.filter((item) => scopedRooms.some((room) => item.room === room.id));
  const occupied = hours.map((hour) => reservations.filter((item) => item.hour === hour).length);
  const byFloor = [2,3].filter(f => scopedRooms.some(r => r.floor === f)).map(f => {
    const used = scopedRooms.filter(r => r.floor === f && reservations.some(b => b.room === r.id));
    return {
      id: String(f), label: f + " 层",
      value: reservations.filter(b => used.some(r => r.id === b.room)).length,
      detail: used.map(r => r.label).join("、") || "暂无预约",
      color: f === 2 ? "var(--tier0-highlight)" : "var(--chart-2)",
    };
  });
  const booked = (r: Reservation) => bookings.some(b => b.room===r.room && b.hour===r.hour);
  function apply() {
    if (!pending) return;
    const cancel = booked(pending);
    const next = cancel ? bookings.filter(b => b.room !== pending.room || b.hour !== pending.hour) : [...bookings, pending];
    if (!save(next)) return;
    toast.success(cancel ? "预约已取消" : "预约已登记");
    confirm(null);
  }
  return <ResponsivePage className="@container">
    {view==="schedule" ? null : view==="assets" ? <RoomFloor rooms={rooms} hours={hours} booked={booked} onSlot={confirm} /> :
      <PageHeader title={{overview:"空间运营总览",rooms:"会议室预约",partners:"服务商档案",documents:"文档中心"}[view]}
        context={view==="overview" || view==="rooms" ? "云栖中心 · 12 月 2 日" : "云栖中心"}
        actions={(view==="overview" || view==="rooms") && <Segmented aria-label="楼层范围" options={["全部楼层", "2 层", "3 层"]} value={scope} onChange={setScope} />}/>}
    {view==="overview" && <>
      <div data-metrics="grouped" className="grid">
        <StatCard accent="blue" label="开放空间" value={scopedRooms.length} unit="间" icon={<Building2/>} footer={scope === "全部楼层" ? "覆盖 2 个楼层" : scope}/>
        <StatCard accent="brand" label="预约时长" value={reservations.length} unit="小时" icon={<CalendarDays/>}
          history={<MetricTarget variant="ring" value={reservations.length} target={scopedRooms.length*hours.length} unit="小时" targetLabel="开放时长"/>}
          footer={"共开放 " + scopedRooms.length*hours.length + " 小时"}/>
        <StatCard accent="teal" label="可接待人数" value={scopedRooms.reduce((n,r)=>n+r.seats,0)} unit="人" icon={<Users/>} footer={"单间最多 " + Math.max(...scopedRooms.map(room=>room.seats)) + " 人"} />
        <StatCard accent="brand" label="同时使用峰值" value={Math.max(...occupied)} unit="间" icon={<Clock/>} footer={Math.max(...occupied) ? hourText(hours[occupied.indexOf(Math.max(...occupied))]) + " 首次达到" : "暂无预约"} history={<MetricHistory values={occupied} label="逐时使用间数"/>}/>
      </div>
      <div className="grid gap-3 @[43rem]:grid-cols-[minmax(0,3fr)_minmax(20rem,2fr)]">
        <Card title={<><ChartNoAxesCombined/>逐时预约</>}>
          <PeriodTrend guides integerTicks labels={hours.map(hourText)} label="逐时预约数量" unit="间"
            series={[{id:"booked",label:"已预约",appearance:"area",values:occupied,
              color:"var(--chart-1)",areaColor:"var(--tier0-highlight)"}]}/>
        </Card>
        <Card title={<><ChartPie/>楼层预约分布</>} className="[&>[data-slot=card-content]]:my-auto">
          {reservations.length ? <CategoryMix label="楼层预约分布" unit="小时" items={byFloor}/> : <p>尚无预约</p>}
        </Card>
      </div>
    </>}
    {(view==="overview" || view==="schedule") && (
      <Card className="@container" title={<><CalendarDays/>空间时段调度</>} actions={
        <div className="flex items-center gap-4 text-xs tabular-nums text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[2px] border border-border-strong bg-muted"/>可约 {scopedRooms.length * hours.length - reservations.length}</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[2px] border border-[var(--tier0-selection-border)] bg-[var(--state-running-bg)]"/>已约 {reservations.length}</span>
        </div>
      }>
        <ResourceSchedule label="空间时段调度" resourceLabel="空间" periods={periods}
          resources={scopedRooms.map(r => ({...r, detail: r.id + " · " + r.seats + " 席"}))}
          isBooked={(room, period) => booked({room: room.id, hour: period.hour})}
          onSelect={(room, period) => confirm({room: room.id, hour: period.hour})}/>
      </Card>
    )}
    {view==="rooms" && <div className="grid gap-3 @lg:grid-cols-2 @4xl:grid-cols-3">{scopedRooms.map(r => <Card key={r.id} title={r.label} actions={<span className="text-xs text-muted-foreground">{r.id}</span>}>
      <p className="mb-4 flex items-center gap-2 text-sm text-muted-foreground"><Armchair size={16}/>{r.seats} 席 · {r.floor} 层</p>
      <div className="grid grid-cols-4 gap-1.5">{hours.map(hour => { const taken=booked({room:r.id,hour}); return <ScheduleSlot key={hour} booked={taken} label={r.label+" "+hourText(hour)+(taken?" 已约":" 可约")} onSelect={()=>confirm({room:r.id,hour})}>{hourText(hour)}</ScheduleSlot> })}</div>
    </Card>)}</div>}
    {(view==="overview" || view==="rooms") && <Card title="当日预约"><DataTable bare aria-label="当日预约" className="whitespace-nowrap text-sm"><thead><tr>{["空间","楼层","时段","操作"].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead><tbody>
      {[...reservations].sort((a,b)=>a.hour-b.hour).map(b=>{const r=rooms.find(r=>r.id===b.room)!;return <tr key={b.room+"-"+b.hour} className="border-b"><th scope="row">{r.label}</th><td>{r.floor}F</td><td>{hourText(b.hour)}–{hourText(b.hour+1)}</td><td><Button size="sm" variant="ghost" onClick={()=>confirm(b)}>取消预约</Button></td></tr>})}
    </tbody></DataTable>{!reservations.length && <p className="p-3 text-muted-foreground">当日暂无预约</p>}</Card>}
    {(view==="partners" || view==="documents") && <div className={view==="documents"?"grid items-start gap-4 @xl:grid-cols-[9rem_minmax(0,1fr)]":""}>
      {view==="documents" && <aside className="flex flex-wrap gap-1 rounded border bg-card p-2 @xl:flex-col">{["全部文档",...agreements.map(a=>a.category)].map(name=><button key={name} aria-pressed={folder===name} onClick={()=>setFolder(name)} className="flex items-center justify-between gap-2 rounded px-2 py-2 text-sm text-muted-foreground transition-colors hover:bg-fill-hover focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-muted aria-pressed:font-medium aria-pressed:text-foreground">{name}<span>{name==="全部文档"?agreements.length:agreements.filter(a=>a.category===name).length}</span></button>)}</aside>}
      <ResourceBrowser gridLabel="卡片视图" listLabel="列表视图" toolbar={<Input aria-label="搜索档案" placeholder="搜索服务商、协议或编号" wrapperClassName="max-w-xs" allowClear value={query} onChange={search}/>}
        cards={matches.map(record=>view==="documents"?<button key={record.id} onClick={()=>inspect(record)} className="flex min-w-0 flex-col items-center gap-2 rounded border border-border/80 bg-card px-4 py-5 shadow-card transition-colors hover:border-hover-line hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring"><span className="grid size-12 place-items-center rounded bg-muted text-muted-foreground"><FileText/></span><strong className="max-w-full truncate text-sm">{record.title}</strong><span className="text-xs text-muted-foreground">{record.id} · 有效至 {record.until}</span></button>:<Card key={record.id} title={<><FileText/>{view==="partners"?record.vendor:record.title}</>}>
          <div className="space-y-3 text-sm"><span className="inline-flex rounded bg-muted px-2 py-1 text-xs">{record.category}</span>
          <div className="rounded bg-muted/40 p-3"><p className="text-xs text-muted-foreground">{view==="partners"?"现场联系人":"协议编号"}</p><strong>{view==="partners"?record.contact:record.id}</strong></div>
          <p className="text-muted-foreground">有效期至 {record.until}</p><Button variant="outline" size="sm" onClick={()=>inspect(record)}>查看协议</Button></div>
        </Card>)}
        table={<table className="w-full whitespace-nowrap text-left text-sm"><thead><tr>{["服务商","协议","到期日","操作"].map(h=><th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{matches.map(r=><tr className="border-t" key={r.id}><th scope="row">{r.vendor}</th><td>{r.title}</td><td>{r.until}</td><td><Button size="sm" variant="ghost" onClick={()=>inspect(r)}>查看协议</Button></td></tr>)}</tbody></table>}/>
      {!matches.length && <p className="text-sm text-muted-foreground">没有匹配的档案</p>}
    </div>}
    <Dialog open={!!partner} onOpenChange={open=>{if(!open)inspect(null)}} title={partner?.title ?? "服务协议"} size="sm">
      {partner && <>
        <RecordSummary title={partner.vendor} subtitle={partner.id} />
        <RecordDetails items={[
          { label: "服务范围", value: partner.scope },
          { label: "响应时限", value: partner.response },
          { label: "联系人", value: partner.contact },
          { label: "有效期至", value: partner.until },
        ]} />
      </>}
    </Dialog>
    <Dialog open={!!pending} onOpenChange={open=>{if(!open)confirm(null)}} title={pending && booked(pending)?"取消此预约？":"预约会议室"} size="sm" footer={pending && <>
      <Button variant="outline" onClick={() => confirm(null)}>返回</Button>
      <Button variant={booked(pending) ? "danger" : "primary"} onClick={apply}>{booked(pending) ? "确认取消" : "确认预约"}</Button>
    </>}>
      {pending && <RecordDetails items={[
        { label: "会议室", value: rooms.find(r => r.id === pending.room)?.label },
        { label: "预约日期", value: "12 月 2 日" },
        { label: "时段", value: hourText(pending.hour) + "–" + hourText(pending.hour + 1) },
      ]} />}
    </Dialog>

  </ResponsivePage>;
}
