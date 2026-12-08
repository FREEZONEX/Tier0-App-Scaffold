import { useState, type ReactNode } from "react";
import { Download, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataGrid, type DataGridColumn } from "@/components/kit/ui/data-grid";
import { DataTable } from "@/components/data/table-layout";
import { Pagination } from "@/components/kit/ui/pagination";
import { Input } from "@/components/kit/ui/input";
import { Segmented } from "@/components/kit/ui/segmented";
import { FieldTypeIcon } from "@/components/kit/ui/field-type-icon";
import { RowActions } from "@/components/kit/meta/row-actions";
import { ListTableSettings } from "@/components/kit/meta/list-table-settings";
import { SearchPanel } from "@/components/kit/meta/search-panel";
import { matchesFilters } from "@/lib/component-kit/list-search";
import { buildQueryFilters, type SearchValues } from "@/lib/component-kit/query-model";
import { orderRows } from "./list-order";
import type { FieldDef, RowHeight, SortSpec } from "@/lib/component-kit/types";
import { downloadCsv, useLocalData } from "./local-data";
import { cargoNames, pieces, receiptCode, receiptFields, statusLabel, summarizeReceipts, type Receipt } from "./shipment-records";

const conditions: FieldDef[] = [
  {code:"keyword", name:"单号或货物", type:"TEXT", widget:{placeholder:"交接单号或货物名称"}},
  {code:"consignee", name:"收货单位", type:"TEXT", widget:{}},
  {code:"date", name:"交接日期", type:"DATETIME", widget:{}},
  {code:"pieces", name:"交接件数", type:"NUMBER", widget:{}},
];
const defaultSort: SortSpec[] = [{field:"date", direction:"desc"}];

function fieldValue(row: Receipt, field: string) {
  switch (field) {
    case "keyword": return receiptCode(row) + " " + cargoNames(row);
    case "code": return receiptCode(row);
    case "cargo": return cargoNames(row);
    case "pieces": return pieces(row);
    case "lines": return row.lines.length;
    case "status": return statusLabel(row);
    case "consignee": return row.consignee;
    case "date": return row.date;
  }
}

function exportReceipts(records: Receipt[]) {
  downloadCsv("装运交接单.csv", records.map(row => ({
    交接单号: receiptCode(row), 收货单位: row.consignee, 交接日期: row.date, 核对状态: statusLabel(row),
    货物明细: row.lines.map(line => line.cargo + " × " + line.quantity).join("、"), 交接件数: pieces(row),
  })));
}

interface Props {
  records: Receipt[];
  onCreate: () => void;
  onInspect: (row: Receipt) => void;
  onEdit: (row: Receipt) => void;
  onCheck: (row: Receipt) => void;
}

export function ShipmentRegister({ records, onCreate, onInspect, onEdit, onCheck }: Props) {
  const [view, setView] = useState("全部交接单");
  const [draft, setDraft] = useState<SearchValues>({});
  const [filters, setFilters] = useState<SearchValues>({});
  const [expanded, setExpanded] = useState(false);
  const [keys, setKeys] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [search, setSearch] = useState("");
  const [states, setStates] = useLocalData("gallery-shipment-columns", receiptFields);
  const [height, setHeight] = useLocalData<RowHeight>("gallery-shipment-height", "MID");
  const summary = view === "收货统计";
  const [sorts, saveSorts] = useLocalData<SortSpec[]>("gallery-shipment-sorts", []);
  const effectiveSort = sorts.length ? sorts : defaultSort;
  const applied = buildQueryFilters(conditions, filters);
  const matches = orderRows(records.filter(row => (view !== "待核对" || !row.checked) && matchesFilters(row, applied, fieldValue)), effectiveSort, fieldValue);
  const current = Math.min(page, Math.max(1, Math.ceil(matches.length / size)));
  const offset = (current - 1) * size;
  const groups = summarizeReceipts(records).filter(row => row.consignee.includes(search.trim()));
  function apply(next: SearchValues) {
    setFilters(next);
    setKeys([]);
    setPage(1);
  }
  const render: Record<string, (row: Receipt) => ReactNode> = {
    code: row => <button className="font-mono text-xs font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground" onClick={()=>onInspect(row)}>{receiptCode(row)}</button>,
    date: row => <time className="tabular-nums text-muted-foreground">{row.date}</time>,
    cargo: cargoNames,
    lines: row => row.lines.length,
    pieces,
    status: row => <span className={"inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs " + (row.checked ? "bg-success/10 text-success-deep" : "bg-warning/10 text-warning-deep")}>
      <span className="size-1.5 rounded-full bg-current"/>{statusLabel(row)}</span>,
  };
  const columns: DataGridColumn<Receipt>[] = states.filter(state=>!state.hidden).map(state=>({
    key: state.code, title: state.name, fixed: state.fixed, width: state.width,
    headerIcon: <FieldTypeIcon kind={state.code === "code" ? "CODE" : state.field.type}/>,
    align: state.field.type === "NUMBER" ? "right" : "left",
    ellipsis: state.code === "cargo" || state.code === "consignee",
    render: render[state.code], tooltip: state.code === "cargo" ? cargoNames : undefined,
  }));
  columns.push({key:"actions", title:"操作", fixed:"right", width:110, ellipsis:false, render:row=>
    <RowActions inlineCount={1} actions={[
      {key:"detail",label:"查看",onClick:()=>onInspect(row)},
      {key:"edit",label:"编辑交接单",hidden:row.checked,onClick:()=>onEdit(row)},
      {key:"check",label:"确认核对",hidden:row.checked,onClick:()=>{onCheck(row);setKeys(keys.filter(key=>key!==row.id));}},
      {key:"export",label:"导出此单",onClick:()=>exportReceipts([row])},
    ]}/>});
  return <div className="min-w-0 space-y-3">
    <div className="overflow-x-auto border-b pb-3">
      <Segmented aria-label="交接视图" options={["全部交接单","待核对","收货统计"]} value={view}
        onChange={value=>{setView(value); setKeys([]); setPage(1);}}/>
    </div>
    <div className="min-w-0 space-y-3">
      {summary ? <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Input aria-label="搜索收货单位" placeholder="搜索收货单位" prefix={<Search size={15}/>} wrapperClassName="max-w-60" value={search} onChange={setSearch}/>
          <Button variant="outline" size="sm" disabled={!groups.length} onClick={()=>downloadCsv("收货统计.csv",groups.map(row=>({收货单位:row.consignee,交接单数:row.count,已核对:row.checked,收货件数:row.total,最近交接:row.latest})))}>
            <Download/>导出统计</Button>
        </div>
        <DataTable bare className="min-w-[540px]"><thead><tr><th>收货单位</th><th className="text-right">交接单数</th><th className="text-right">已核对</th><th className="text-right">收货件数</th><th>最近交接</th></tr></thead>
          <tbody>{groups.map(row=><tr key={row.consignee}><td>{row.consignee}</td><td className="text-right tabular-nums">{row.count}</td><td className="text-right tabular-nums">{row.checked}</td><td className="text-right tabular-nums">{row.total}</td><td><time>{row.latest}</time></td></tr>)}
          {!groups.length && <tr><td colSpan={5} className="text-center text-muted-foreground">没有匹配的收货单位</td></tr>}</tbody>
        </DataTable>
      </> : <>
        <SearchPanel conditions={conditions} values={draft} onValueChange={(field,value)=>setDraft({...draft,[field]:value})}
          onSearch={()=>apply(draft)} onReset={()=>{setDraft({}); apply({});}}
          expanded={expanded} onExpandedChange={setExpanded} collapsedCount={2}/>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={onCreate}><Plus/>新建交接单</Button>
          <Button variant="outline" disabled={!matches.length} onClick={()=>exportReceipts(keys.length ? matches.filter(row=>keys.includes(row.id)) : matches)}>
            <Download/>{keys.length ? "导出所选 ("+keys.length+")" : "导出"}</Button>
          <ListTableSettings columns={{states,primaryField:"code",onChange:setStates}}
            sort={{fields:receiptFields,value:effectiveSort,isDefault:!sorts.length,onChange:next=>{saveSorts(next);setPage(1);}}}
            height={{value:height,onChange:setHeight}}/>
        </div>
        <DataGrid columns={columns} rows={matches.slice(offset,offset+size)} indexOffset={offset} rowKey={row=>row.id} rowHeight={height}
          selection={{mode:"multiple",selectedKeys:keys,onChange:setKeys}} empty="没有符合条件的交接单"/>
        <Pagination current={current} total={matches.length} pageSize={size} size="sm" onChange={(p,s)=>{setPage(p);setSize(s);}}/>
      </>}
    </div>
  </div>;
}
