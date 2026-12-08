import { useState } from "react";
import { Plus, Trash2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/data/table-layout";
import { FieldGroup, FormGrid, LineItemSection } from "@/components/forms/form-layout";
import { Input } from "@/components/kit/ui/input";
import { FormDialog } from "@/components/overlays/form-dialog";
import { Dialog } from "@/components/overlays/dialog";
import { toast } from "sonner";
import { ShipmentRegister } from "./shipment-register";
import { initialReceipts, receiptCode, type Line, type Receipt } from "./shipment-records";
import { useLocalData } from "./local-data";

const emptyLine = (): Line => ({ cargo: "", quantity: "1" });
const pieces = (lines: Line[]) => lines.reduce((sum, line) => sum + Number(line.quantity), 0);
export function ShipmentIntake() {
  const [saved, save] = useLocalData<Receipt[]>("gallery-shipment-intakes", []);
  const [lines, setLines] = useState([emptyLine()]);
  const records = [...new Map([...initialReceipts, ...saved].map(row => [row.id, row])).values()].reverse();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Receipt | null>(null);
  const [detail, setDetail] = useState<Receipt | null>(null);
  function edit(record: Receipt | null) {
    setEditing(record);
    setLines(record ? record.lines.map(line => ({ ...line })) : [emptyLine()]);
    setOpen(true);
  }
  function store(record: Receipt) {
    return save(previous => [...previous.filter(item => item.id !== record.id), record]);
  }
  function change(index: number, patch: Partial<Line>) {
    setLines(current => current.map((line, i) => i === index ? {...line, ...patch} : line));
  }

  return <section className="@container min-w-0 space-y-5 p-4 sm:p-6">
    <header className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-muted"><Truck size={21}/></span><h1 className="text-2xl font-semibold">装运交接登记</h1></header>
    <ShipmentRegister records={records} onCreate={()=>edit(null)} onEdit={edit} onInspect={setDetail}
      onCheck={record=>{if(store({...record, checked:true})) toast.success("交接单已核对");}}/>
    <FormDialog title={editing ? "编辑交接单" : "新建交接单"} size="lg" open={open} onOpenChange={setOpen}
      submitLabel={editing ? "保存修改" : "登记交接"} cancelLabel="取消"
      summary={<>{lines.length} 行 · 合计 <strong className="text-foreground">{pieces(lines)}</strong> 件</>}
      onSubmit={event=>{
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      if (!store({id: editing?.id ?? crypto.randomUUID(), consignee: String(data.get("consignee")).trim(), date: String(data.get("date")), lines: lines.map(line=>({...line,cargo:line.cargo.trim()}))})) return;
      setOpen(false);
      toast.success(editing ? "交接单已更新" : "交接单已登记");
      form.reset();
      setLines([emptyLine()]);
    }}>
      <FormGrid className="sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <FieldGroup label="收货单位" htmlFor="shipment-consignee" required>
          <Input id="shipment-consignee" name="consignee" defaultValue={editing?.consignee}
            placeholder="输入收货单位名称" required pattern={String.raw`.*\S.*`}/>
        </FieldGroup>
        <FieldGroup label="交接日期" htmlFor="shipment-date" required>
          <Input id="shipment-date" name="date" type="date" defaultValue={editing?.date} required/>
        </FieldGroup>
      </FormGrid>
      <LineItemSection title="货物明细" flush actions={
        <Button type="button" size="sm" variant="outline" onClick={() => setLines(current => [...current, emptyLine()])}>
          <Plus/>添加货物
        </Button>
      }>
        <DataTable bare className="table-fixed [&_td]:px-2 [&_th]:px-2">
          <colgroup><col/><col className="w-20"/><col className="w-11"/></colgroup>
          <thead><tr><th>货物名称</th><th className="text-center">件数</th><th><span className="sr-only">操作</span></th></tr></thead>
          <tbody>{lines.map((line,i) => <tr key={i}>
            <td><Input aria-label={`货物名称 ${i+1}`} placeholder="货物名称" required pattern={String.raw`.*\S.*`}
              value={line.cargo} onChange={cargo => change(i,{cargo})}/></td>
            <td><Input aria-label={`件数 ${i+1}`} inputClassName="text-center tabular-nums" type="number" min="1" required
              value={line.quantity} onChange={quantity => change(i,{quantity})}/></td>
            <td>{lines.length > 1 && <Button type="button" size="icon-sm" variant="ghost" aria-label={`移除第 ${i+1} 行`}
              onClick={() => setLines(current => current.filter((_,j) => i !== j))}><Trash2/></Button>}</td>
          </tr>)}</tbody>
        </DataTable>
      </LineItemSection>
    </FormDialog>
    <Dialog title={detail ? receiptCode(detail) : "交接明细"} open={!!detail} onOpenChange={value=>{if(!value)setDetail(null);}}>
      {detail && <div className="space-y-4"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{detail.consignee}</strong><time>{detail.date}</time></div>
        <DataTable bare><thead><tr><th>货物名称</th><th className="text-right">件数</th></tr></thead><tbody>{detail.lines.map((line,i)=><tr key={i}><td>{line.cargo}</td><td className="text-right tabular-nums">{line.quantity}</td></tr>)}</tbody></DataTable></div>}
    </Dialog>
  </section>;
}
