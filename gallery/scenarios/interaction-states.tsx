import { useState } from "react";
import { Checkbox } from "@/components/kit/ui/checkbox";
import { Pagination } from "@/components/kit/ui/pagination";
import { RadioGroup } from "@/components/kit/ui/radio";
import { Segmented } from "@/components/kit/ui/segmented";
import { Select } from "@/components/kit/ui/select";
import { Switch } from "@/components/kit/ui/switch";
import { Tooltip } from "@/components/kit/ui/tooltip";
import { Button, Card } from "@/components/ui";

const lines = ["SMT-01", "SMT-02", "SMT-03"].map((label) => ({ label, value: label }));
const shifts = ["白班", "夜班", "休班"].map((label, index) => ({ label, value: label, disabled: index === 2 }));

export function InteractionStates() {
  const [line, setLine] = useState(lines[0].value);
  const [page, setPage] = useState(1);
  const [alerts, setAlerts] = useState(true);
  return (
    <Card className="w-full max-w-xl" title="产线筛选" actions={
      <Tooltip title="仅显示需要处理的设备">
        <Button variant="outline" aria-pressed={alerts} onClick={() => setAlerts(!alerts)}>仅看异常</Button>
      </Tooltip>
    }>
      <div className="grid gap-4 text-sm">
        <Segmented block aria-label="车间" options={["一车间", "二车间", "三车间"]} defaultValue="一车间"/>
        <div className="grid gap-2"><span>产线</span>
          <Select aria-label="产线" options={lines} value={line} onChange={v=>v && setLine(v)}/>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <RadioGroup options={shifts} defaultValue="白班" optionType="button" buttonStyle="solid"/>
          <RadioGroup options={[{label:"当日",value:"day"},{label:"本周",value:"week"}]} defaultValue="day"/>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Checkbox defaultChecked>包含换线设备</Checkbox>
          <label className="flex items-center gap-2">自动刷新<Switch aria-label="自动刷新" defaultChecked/></label>
        </div>
        <div className="border-t pt-3">
          <Pagination current={page} pageSize={10} total={40} showQuickJumper={false} showTotal={false} showSizeChanger={false} onChange={setPage}/>
        </div>
      </div>
    </Card>
  );
}
