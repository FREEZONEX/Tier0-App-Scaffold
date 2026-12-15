import { useState } from "react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { ToleranceBar } from "@/components/ui/tolerance-bar";
import { measureTolerance } from "@/components/ui/tolerance";
import { NumberInput } from "@/components/kit/ui/number-input";

const labels = { low: "低于下限", high: "超上限", within: "合格" } as const;

export function ToleranceSample() {
  const [value, setValue] = useState<number | null>(3.26);
  const reading = { lower: 3.1, upper: 3.2, value };
  const state = measureTolerance(reading);
  const result = state ? labels[state] : "待测";
  const specification = "规格 3.10–3.20 mm";

  return (
    <Card
      title="端子高度"
      className="w-full max-w-md"
      actions={
        <span role="status">
          <StatusBadge tone={!state ? "idle" : state === "within" ? "running" : "error"}>
            {result}
          </StatusBadge>
        </span>
      }
    >
      <div className="grid gap-5">
        <p>{specification}</p>
        <ToleranceBar
          {...reading}
          label={value === null ? result : `实测 ${value.toFixed(2)} mm，${specification}，${result}`}
        />
        <NumberInput
          aria-label="实测高度"
          value={value}
          precision={2}
          fixedDecimals
          suffix="mm"
          step={0.01}
          allowClear
          onChange={setValue}
        />
      </div>
    </Card>
  );
}
