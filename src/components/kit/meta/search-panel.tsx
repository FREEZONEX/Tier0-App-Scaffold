"use client";

/**
 * SearchPanel — 查询区 of generic lists and reference pickers.
 * Collapsed: the first 3 conditions in one row + 查询 / 重置 / 展开;
 * expanded: fields wrap at their preferred widths, with a wider date range
 * and right-aligned actions. Controls follow the field type; Enter in a text box
 * runs the query, other edits wait for 查询. 查询 first commits a half-typed input
 * (e.g. a typed date); 重置 also clears whatever is still typed in the controls.
 */
import { ChevronsDown, ChevronsUp, Search } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/kit/ui/date-picker";
import { Input } from "@/components/kit/ui/input";
import { NumberInput, NumberRangeInput } from "@/components/kit/ui/number-input";
import { Select } from "@/components/kit/ui/select";
import type { OptionItem } from "@/components/kit/ui/types";
import { isHiddenSearchCondition, isMultiValueCondition, searchControlKind, type SearchValues } from "@/lib/component-kit/query-model";
import type { FieldDef, RefValue } from "@/lib/component-kit/types";
import { cn } from "@/lib/utils";
import { PersonInput, ReferenceInput } from "@/components/kit/meta/reference-input";

export interface SearchPanelProps {
  conditions: readonly FieldDef[];
  values: SearchValues;
  onValueChange: (code: string, value: unknown) => void;
  onSearch: () => void;
  onReset: () => void;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  /** Conditions shown while collapsed (default 3). */
  collapsedCount?: number;
  /** Use narrower field widths in picker dialogs. */
  compact?: boolean;
  loading?: boolean;
  /** Use outline when the page already has a primary task. */
  queryVariant?: "primary" | "outline";
  className?: string;
}

type SelectValue = string | number;

function toOptions(field: FieldDef): OptionItem<SelectValue>[] {
  return (field.options ?? []).map((option) => ({ value: option.value, label: option.label, color: option.color ?? undefined }));
}

/** writes「请输入XX」; dictionary placeholders that are just the field name get the prefix. */
function placeholderOf(field: FieldDef, verb: "输入" | "选择"): string {
  const own = field.widget?.placeholder?.trim();
  if (own && own.startsWith("请") && !/忽略将自动生成|不填则自动生成|自动带出/.test(own)) return own;
  return `请${verb}${field.name}`;
}

export interface SearchFieldControlProps {
  field: FieldDef;
  value: unknown;
  onChange: (value: unknown) => void;
  onEnter?: () => void;
}

/** One search condition control, chosen by field type. */
export function SearchFieldControl({ field, value, onChange, onEnter }: SearchFieldControlProps) {
  const kind = searchControlKind(field);
  const label = field.name;
  switch (kind) {
    case "text":
      return (
        <Input
          aria-label={label}
          allowClear
          value={typeof value === "string" ? value : ""}
          placeholder={placeholderOf(field, "输入")}
          onChange={(next) => onChange(next)}
          onPressEnter={() => onEnter?.()}
        />
      );
    case "number":
      return (
        <NumberInput
          aria-label={label}
          value={typeof value === "number" ? value : null}
          precision={field.widget?.decimalPlaces}
          placeholder={placeholderOf(field, "输入")}
          onChange={(next) => onChange(next)}
          onPressEnter={() => onEnter?.()}
        />
      );
    case "number-range":
      return (
        <NumberRangeInput
          aria-label={label}
          value={Array.isArray(value) ? (value as [number | null, number | null]) : null}
          precision={field.widget?.decimalPlaces}
          onChange={(next) => onChange(next ?? [null, null])}
        />
      );
    case "date-range": {
      const range = Array.isArray(value) ? (value as [string | null, string | null]) : null;
      return (
        <DateRangePicker
          aria-label={label}
          precision="DATE"
          valueFormat="date"
          value={range && (range[0] || range[1]) ? range : null}
          placeholder={["开始日期", "结束日期"]}
          onChange={(next) => onChange(next ?? [null, null])}
        />
      );
    }
    case "select":
      return (
        <Select<SelectValue>
          aria-label={label}
          allowClear
          showSearch={(field.options?.length ?? 0) > 8}
          options={toOptions(field)}
          value={value === null || value === undefined || value === "" ? null : (value as SelectValue)}
          placeholder={`请选择${field.name}`}
          onChange={(next) => onChange(next)}
        />
      );
    case "multi-select":
      return (
        <Select<SelectValue>
          aria-label={label}
          multiple
          allowClear
          options={toOptions(field)}
          value={Array.isArray(value) ? (value as SelectValue[]) : []}
          placeholder={`请选择${field.name}`}
          onChange={(next) => onChange(next)}
        />
      );
    case "person":
      return (
        <PersonInput
          aria-label={label}
          multiple={isMultiValueCondition(field)}
          value={(value as RefValue | RefValue[] | null) ?? null}
          placeholder="请选择人员"
          onChange={(next) => onChange(next)}
        />
      );
    case "reference":
      return (
        <ReferenceInput
          aria-label={label}
          field={field}
          multiple={isMultiValueCondition(field)}
          value={(value as RefValue | RefValue[] | null) ?? null}
          placeholder={`请选择${field.name}`}
          onChange={(next) => onChange(next)}
        />
      );
    default:
      return null;
  }
}

export function SearchPanel({
  conditions,
  values,
  onValueChange,
  onSearch,
  onReset,
  expanded,
  onExpandedChange,
  collapsedCount = 3,
  compact = false,
  loading = false,
  queryVariant = "primary",
  className,
}: SearchPanelProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const onSearchRef = useRef(onSearch);
  useLayoutEffect(() => {
    onSearchRef.current = onSearch;
  });
  // Remounts the controls on 重置 so typed-but-uncommitted text (date inputs) goes away too.
  const [resetToken, setResetToken] = useState(0);

  const usable = conditions.filter((field) => !isHiddenSearchCondition(field) && searchControlKind(field) !== "none");
  if (usable.length === 0) return null;
  const canExpand = usable.length > collapsedCount;
  const shown = expanded ? usable : usable.slice(0, collapsedCount);

  const runSearch = () => {
    // Blur first: inputs commit on blur (a typed date range), then search with the fresh values.
    const active = typeof document === "undefined" ? null : document.activeElement;
    if (active instanceof HTMLElement && rootRef.current?.contains(active)) active.blur();
    window.setTimeout(() => onSearchRef.current(), 0);
  };

  const toggleLabel = expanded ? "收起筛选" : "更多筛选";
  const ToggleIcon = expanded ? ChevronsUp : ChevronsDown;

  return (
    <div
      ref={rootRef}
      role="search"
      aria-label={expanded ? "筛选条件" : "查询条件"}
      className={cn("@container/search min-w-0", className)}
    >
      <div className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2",
        expanded && "rounded border border-border-secondary bg-muted/45 p-3",
      )}>
        {shown.map((field) => (
          <div
            key={`${field.code}:${resetToken}`}
            className={cn(
              "flex max-w-full min-w-0 items-center gap-2 @max-sm/search:w-full",
              searchControlKind(field) === "date-range"
                ? "w-[21rem]"
                : compact ? "w-60" : "w-64",
            )}
          >
            <span className="w-[6em] shrink-0 text-right text-sm leading-tight break-words" title={field.name}>
              {field.name}：
            </span>
            <div className="min-w-0 flex-1">
              <SearchFieldControl
                field={field}
                value={values[field.code]}
                onChange={(next) => onValueChange(field.code, next)}
                onEnter={runSearch}
              />
            </div>
          </div>
        ))}
        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
          <Button variant={queryVariant} icon={<Search />} loading={loading} onClick={runSearch}>查询</Button>
          <Button variant="outline" onClick={() => {
            setResetToken((token) => token + 1);
            onReset();
          }}>重置</Button>
          {canExpand && (
            <Button variant="outline" size="icon" className="size-[var(--tier0-control-height-md)]"
              aria-label={toggleLabel} title={toggleLabel} aria-expanded={expanded}
              onClick={() => onExpandedChange(!expanded)}>
              <ToggleIcon />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
