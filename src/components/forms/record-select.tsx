"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type SelectHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { FLOATING_PANEL_CLASS, optionRowClass } from "@/components/kit/ui/control-styles";
import { cn } from "@/lib/utils";

// Keep the hidden native control and its change event in sync for form consumers.
function commitSelection(element: HTMLSelectElement, next: string[]) {
  for (const item of element.options) item.selected = next.includes(item.value);
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

export interface RecordSelectOption {
  value: string;
  label: string;
  /** Consecutive records in the same group share a heading in the popup. */
  group?: string;
  /** Decorative 16px symbol. The label remains the accessible name. */
  icon?: ReactNode;
  description?: string;
  status?: string;
  quantity?: string | number;
  location?: string;
  date?: string;
  disabled?: boolean;
}

export interface RecordSelectMetaLabels {
  status?: string;
  quantity?: string;
  location?: string;
  date?: string;
}

export interface RecordSelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  options: RecordSelectOption[];
  placeholder?: string;
  metaLabels?: RecordSelectMetaLabels;
}

const DEFAULT_META_LABELS: Required<RecordSelectMetaLabels> = {
  status: "status",
  quantity: "qty",
  location: "location",
  date: "date",
};

export function formatRecordOptionLabel(
  option: RecordSelectOption,
  metaLabels: RecordSelectMetaLabels = {},
) {
  const labels = { ...DEFAULT_META_LABELS, ...metaLabels };
  const meta = [
    option.description,
    option.status ? `${labels.status} ${option.status}` : undefined,
    option.quantity !== undefined
      ? `${labels.quantity} ${option.quantity}`
      : undefined,
    option.location ? `${labels.location} ${option.location}` : undefined,
    option.date ? `${labels.date} ${option.date}` : undefined,
  ].filter(Boolean);

  return meta.length > 0 ? `${option.label} - ${meta.join(" / ")}` : option.label;
}

/** Custom listbox; the visually hidden select preserves native form and change-event contracts. */
export function RecordSelect({
  options, placeholder = "Select record", metaLabels, className,
  id, disabled, multiple, value, defaultValue, onChange, onInvalid, ...props
}: RecordSelectProps) {
  const uid = useId();
  const listId = `${uid}-options`;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [popupStyle, setPopupStyle] = useState<CSSProperties>({ visibility: "hidden" });
  const [validationMessage, setValidationMessage] = useState("");
  const selectRef = useRef<HTMLSelectElement>(null);
  const [localValue, setLocalValue] = useState(defaultValue ?? (multiple ? [] : placeholder ? "" : options.find(o => !o.disabled)?.value ?? ""));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const current = value ?? localValue;
  const values = (Array.isArray(current) ? current : [current]).map(String);
  const items: RecordSelectOption[] = placeholder && !multiple ? [{ value: "", label: placeholder }, ...options] : options;
  const selected = options.filter(option => values.includes(option.value));
  const hasIcons = options.some(option => option.icon != null);
  const grouped = options.some(option => option.group);
  // Keep indices aligned with the hidden select, including disabled records.
  const sections: { label?: string; start: number; rows: RecordSelectOption[] }[] = [];
  if (open) items.forEach((option, index) => {
    const previous = sections.at(-1);
    if (previous && previous.label === option.group) previous.rows.push(option);
    else sections.push({ label: option.group, start: index, rows: [option] });
  });

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node) && !popupRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const position = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const below = window.innerHeight - rect.bottom - 8;
      const above = rect.top - 8;
      const upward = below < 180 && above > below;
      const width = Math.min(Math.max(rect.width, grouped || hasIcons ? 236 : 0), window.innerWidth - 16);
      setPopupStyle({
        position: "fixed", zIndex: 1000,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
        width,
        maxHeight: Math.max(40, Math.min(grouped ? 360 : 304, (upward ? above : below) - 4)),
        ...(upward ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
      });
    };
    position();
    const scroll = (event: Event) => { if (!popupRef.current?.contains(event.target as Node)) position(); };
    const observer = new ResizeObserver(position);
    if (triggerRef.current) observer.observe(triggerRef.current);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", scroll, true);
    return () => { observer.disconnect(); window.removeEventListener("resize", position); window.removeEventListener("scroll", scroll, true); };
  }, [open, grouped, hasIcons]);

  useEffect(() => {
    const form = selectRef.current?.form;
    const reset = () => { setLocalValue(defaultValue ?? (multiple ? [] : placeholder ? "" : options.find(o => !o.disabled)?.value ?? "")); setOpen(false); setValidationMessage(""); };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [defaultValue, multiple, placeholder, options]);

  useEffect(() => {
    if (!open || popupStyle.visibility === "hidden") return;
    // Scroll only the popup. Opening a long list must not move the underlying page.
    const box = popupRef.current;
    const row = document.getElementById(`${listId}-${active}`);
    if (!box || !row) return;
    const bounds = box.getBoundingClientRect();
    const target = row.getBoundingClientRect();
    if (target.top < bounds.top + 4) box.scrollTop += target.top - bounds.top - 4;
    else if (target.bottom > bounds.bottom - 4) box.scrollTop += target.bottom - bounds.bottom + 4;
  }, [open, active, listId, popupStyle]);

  function choose(option: RecordSelectOption) {
    if (option.disabled || disabled) return;
    const next = multiple
      ? values.includes(option.value) ? values.filter(v => v !== option.value) : [...values, option.value]
      : [option.value];
    const element = selectRef.current;
    if (element) commitSelection(element, next);
    if (!multiple) setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div ref={rootRef} className="relative min-w-0" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <select {...props} ref={selectRef} disabled={disabled} multiple={multiple}
        value={current} tabIndex={-1} aria-hidden="true"
        style={{ position: "absolute", width: 1, height: 1, minHeight: 0, padding: 0, opacity: 0, pointerEvents: "none" }}
        onChange={event => {
          setValidationMessage("");
          setLocalValue(multiple ? Array.from(event.target.selectedOptions, option => option.value) : event.target.value);
          onChange?.(event);
        }}
        onInvalid={event => { onInvalid?.(event); if (!event.defaultPrevented) { event.preventDefault(); setValidationMessage(event.currentTarget.validationMessage); triggerRef.current?.focus(); } }}
      >
        {items.map(option => <option key={option.value} value={option.value} disabled={option.disabled}>{formatRecordOptionLabel(option, metaLabels)}</option>)}
      </select>
      <button ref={triggerRef} id={id} type="button" role="combobox" disabled={disabled}
        aria-label={props["aria-label"]} aria-labelledby={props["aria-labelledby"]}
        aria-describedby={[props["aria-describedby"], validationMessage ? `${uid}-error` : ""].filter(Boolean).join(" ") || undefined} aria-invalid={validationMessage ? true : props["aria-invalid"]}
        aria-required={props.required} aria-expanded={open && !disabled} aria-haspopup="listbox"
        aria-controls={listId} aria-activedescendant={open && items[active] ? `${listId}-${active}` : undefined}
        className={cn(
          "flex h-10 w-full min-w-0 items-center gap-2 rounded-[4px] border border-input bg-card px-3 text-left text-sm text-foreground shadow-sm outline-none transition-[border-color,box-shadow] duration-150 enabled:hover:border-hover-line disabled:bg-surface-inset disabled:text-muted-foreground focus-visible:border-field-focus/85 focus-visible:ring-3 focus-visible:ring-field-halo aria-invalid:border-destructive aria-invalid:ring-destructive/20 pointer-coarse:min-h-11",
          open && "border-field-focus/85 ring-3 ring-field-halo",
          className,
        )}
        onClick={() => {
          const currentIndex = items.findIndex(o => !o.disabled && values.includes(o.value));
          setActive(currentIndex === -1 ? items.findIndex(o => !o.disabled) : currentIndex);
          setOpen(!open);
        }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
          if (event.key === "Escape") { if (open) event.stopPropagation(); setOpen(false); return; }
          if (event.key === "Tab") { setOpen(false); return; }
          if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
            event.preventDefault();
            const enabled = items.map((o, i) => o.disabled ? -1 : i).filter(i => i >= 0);
            const offset = event.key === "ArrowUp" ? -1 : 1;
            if (!enabled.length) return;
            const currentIndex = enabled.indexOf(open ? active : items.findIndex(o => values.includes(o.value)));
            const position = currentIndex < 0 && offset < 0 ? 0 : currentIndex;
            const next = event.key === "Home" ? enabled[0] : event.key === "End" ? enabled.at(-1) : enabled[(position + offset + enabled.length) % enabled.length];
            setActive(next ?? 0); setOpen(true);
          } else if (open && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault(); if (items[active]) choose(items[active]);
          } else if (event.key.length === 1 && event.key !== " ") {
            const index = items.findIndex(o => !o.disabled && o.label.toLocaleLowerCase().startsWith(event.key.toLocaleLowerCase()));
            if (index >= 0) { event.preventDefault(); setActive(index); setOpen(true); }
          }
        }}>
        {!multiple && selected[0]?.icon && <span aria-hidden="true" className="shrink-0 text-muted-foreground [&>svg]:size-4">{selected[0].icon}</span>}
        <span className="min-w-0 flex-1 truncate">{selected.length ? selected.map(o => formatRecordOptionLabel(o, metaLabels)).join(", ") : placeholder}</span>
        <ChevronDown aria-hidden="true" className={cn("pointer-events-none block size-4 shrink-0 self-center transition-transform", open && "rotate-180")} />
      </button>
      {validationMessage && <p id={`${uid}-error`} role="alert" className="mt-1 text-sm text-destructive">{validationMessage}</p>}
      {open && !disabled && createPortal(<div ref={popupRef} style={popupStyle} id={listId} role="listbox" aria-multiselectable={multiple || undefined}
        aria-label={props["aria-label"] ?? placeholder}
        className={cn(FLOATING_PANEL_CLASS, "min-w-0 overflow-y-auto p-1 text-sm")}
        onMouseDown={event => { event.preventDefault(); event.stopPropagation(); }} onClick={event => event.stopPropagation()}>
        {sections.map(section => (
          <div key={section.start} role={section.label ? "group" : "presentation"} aria-label={section.label}
            className="space-y-0.5 [&+div]:mt-1 [&+div]:border-t [&+div]:border-border [&+div]:pt-1">
            {section.label && <div aria-hidden="true" className="px-2.5 py-1 text-xs font-medium leading-5 text-muted-foreground">{section.label}</div>}
            {section.rows.map((option, offset) => {
              const index = section.start + offset;
              const checked = values.includes(option.value);
              return (
                <div key={option.value} id={`${listId}-${index}`} role="option"
                  aria-selected={checked} aria-disabled={option.disabled || undefined}
                  className={cn(optionRowClass({ active: index === active, selected: checked, disabled: option.disabled }), "min-h-9")}
                  onMouseMove={() => { if (!option.disabled && index !== active) setActive(index); }} onClick={() => choose(option)}>
                  {hasIcons && <span aria-hidden="true" className={cn("size-4 shrink-0 [&>svg]:size-4", !checked && "text-muted-foreground")}>{option.icon}</span>}
                  <span className="min-w-0 flex-1 leading-5 [overflow-wrap:anywhere]">{formatRecordOptionLabel(option, metaLabels)}</span>
                  <Check aria-hidden="true" className={cn("size-4 shrink-0 text-foreground", !checked && "invisible")} />
                </div>
              );
            })}
          </div>
        ))}
      </div>, document.body)}
    </div>
  );
}
