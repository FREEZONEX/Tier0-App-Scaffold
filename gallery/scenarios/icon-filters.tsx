import { useState } from "react";
import { Factory, CalendarDays, Moon, Sun } from "lucide-react";
import { Select } from "@/components/kit/ui/select";
import { DatePicker } from "@/components/kit/ui/date-picker";
import { Card } from "@/components/ui";

const workshops = ["SMT 一车间", "SMT 二车间"];
const shifts = ["白班", "夜班"];
const options = (names: string[]) =>
  names.map((label, value) => ({ label, value }));
// Sample counts by date, workshop and shift.
const counts: Record<string, number[][]> = {
  "2026-12-13": [
    [14620, 13500],
    [15220, 14350],
  ],
  "2026-12-14": [
    [14920, 13820],
    [15810, 14940],
  ],
};

export function IconFilters() {
  const [shop, setShop] = useState(1);
  const [date, setDate] = useState<string | null>("2026-12-14");
  const [shift, setShift] = useState(1);
  const done = date ? counts[date]?.[shop][shift] : undefined;
  return (
    <Card title="当班产量" className="w-full max-w-2xl">
      <div className="flex flex-wrap gap-3" role="group" aria-label="生产筛选">
        <Select
          aria-label="车间"
          className="w-full sm:w-40"
          filterIcon={<Factory />}
          options={options(workshops)}
          value={shop}
          onChange={(v) => v != null && setShop(v)}
        />
        <DatePicker
          aria-label="生产日期"
          className="w-full sm:w-44"
          filterIcon={<CalendarDays />}
          allowClear={false}
          value={date}
          onChange={setDate}
        />
        <Select
          aria-label="班次"
          className="w-full sm:w-28"
          filterIcon={shift ? <Moon /> : <Sun />}
          options={options(shifts)}
          value={shift}
          onChange={(v) => v != null && setShift(v)}
        />
      </div>
      <div
        aria-live="polite"
        className="mt-5 border-t pt-4 text-sm text-muted-foreground tabular-nums"
      >
        {done === undefined ? (
          "暂无记录，样例覆盖 2026-12-13 至 2026-12-14"
        ) : (
          <>
            <strong className="text-2xl text-foreground">
              {done.toLocaleString("zh-CN")}
            </strong>{" "}
            PCS <span className="block sm:inline">· 计划 16,000 · 达成率 {(done / 160).toFixed(1)}%</span>
          </>
        )}
      </div>
    </Card>
  );
}
