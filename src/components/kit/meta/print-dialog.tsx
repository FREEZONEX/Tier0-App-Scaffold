"use client";

import { useKitApi, type KitApi } from "@/components/kit/provider";


/**
 * PrintDialog — 选择打印模板 (151 / 152): template cards with a lime radio
 * circle (`--tier0-highlight-deep`) on the right. Cards are optional toggles
 * (`aria-pressed`, not radiogroup) so the operator can clear the choice.
 * Empty list → 「请先配置打印模板」; 取消 / 确认 → 「打印渲染中，请稍候」 →
 * POST /api/system/print/render → 打印预览（PrintSheet：A4、12 mm 页边距）→ window.print().
 *
 * Row 打印 passes one id; 批量打印 passes up to 20 ids (one page per record).
 */
import { ArrowLeft, FileText, Printer, Tag as TagIcon } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";
import { toast } from "sonner";
import { AsyncView } from "@/components/data/async-view";
import { Dialog } from "@/components/overlays/dialog";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/kit/ui/feedback";
import { errorMessage } from "@/lib/component-kit/api-client";
import { useRequest } from "@/lib/hooks";
import type { PrintPage, PrintTemplate } from "@/lib/component-kit/types";
import { cn } from "@/lib/utils";
import { FOCUS_FILL } from "@/lib/interaction";
import { resourcePath as apiUrl } from "@/lib/component-kit/api-client";

export interface PrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  objectCode: string;
  /** Records to print (≤ 20). */
  ids: string[];
}

// PrintSheet draws QR codes with qrcode, which bundlers cannot tree-shake:
// load it with the first preview, not with every page that has a list.
const loadPrintSheet = () => import("@/components/kit/ui/print-sheet");
const PrintSheet = lazy(() => loadPrintSheet().then((module) => ({ default: module.PrintSheet })));

/** 批量打印上限. */
export const PRINT_LIMIT = 20;

/** Build a localized limit message for the configured object. */
export function printLimitMessage(objectName: string): string {
  return `最多只能选择${PRINT_LIMIT}条${objectName}！`;
}

/**
 * 模板列表：网络层失败（浏览器抛 TypeError「Failed to fetch」，例如开发服务器正在重载）时重试一次，
 * 避免第一次打开打印弹窗偶发报错还要用户自己重试。
 */
async function loadTemplates(api: KitApi, objectCode: string, signal: AbortSignal): Promise<PrintTemplate[]> {
  const url = apiUrl(`/api/system/print-templates`) + `?objectCode=${encodeURIComponent(objectCode)}`;
  try {
    return await api.getJson<PrintTemplate[]>(url, { signal });
  } catch (error) {
    if (signal.aborted || !(error instanceof TypeError)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (signal.aborted) throw error;
    return api.getJson<PrintTemplate[]>(url, { signal });
  }
}

interface PreviewState {
  template: PrintTemplate;
  pages: PrintPage[];
}

function PrintBody({
  objectCode,
  ids,
  preview,
  onPreview,
  onClose,
}: {
  objectCode: string;
  ids: string[];
  preview: PreviewState | null;
  onPreview: (preview: PreviewState | null) => void;
  onClose: () => void;
}) {
  const api = useKitApi();
  const templates = useRequest(`print-templates:${objectCode}`, (signal) => loadTemplates(api, objectCode, signal));
  const [selected, setSelected] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  const available = useMemo(() => (templates.data ?? []).filter((template) => template.enabled !== false), [templates.data]);
  const template = available.find((item) => item.code === selected) ?? null;

  const render = async () => {
    if (!template) {
      toast.warning("请选择打印模板");
      return;
    }
    setRendering(true);
    try {
      const [result] = await Promise.all([
        api.sendJson<{ pages: PrintPage[] }>(apiUrl(`/api/system/print/render`), {
          method: "POST",
          body: { templateCode: template.code, objectCode, ids },
        }),
        loadPrintSheet(),
      ]);
      if (!result.pages.length) {
        toast.warning("没有可打印的数据");
        return;
      }
      onPreview({ template, pages: result.pages });
    } catch (error) {
      toast.error(errorMessage(error, "打印渲染失败"));
    } finally {
      setRendering(false);
    }
  };

  if (preview) {
    const { pages, template: previewTemplate } = preview;
    // The sheet module was loaded with the pages; 打印 shows together with it.
    return (
      <Suspense fallback={null}>
        <div className="flex min-h-full min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="outline" icon={<ArrowLeft />} onClick={() => onPreview(null)}>
              重新选择模板
            </Button>
            <span className="text-sm text-text-secondary">
              {previewTemplate.name} · 共 {pages.length} 页
            </span>
            <Button variant="primary" icon={<Printer />} onClick={() => window.print()}>
              打印
            </Button>
          </div>
          <PrintSheet pages={pages} layout={previewTemplate.layout} className="flex-1" />
        </div>
      </Suspense>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <AsyncView
        result={templates}
        isEmpty={(list) => list.filter((item) => item.enabled !== false).length === 0}
        empty={<Empty description="请先配置打印模板" />}
      >
        {() => (
          <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="打印模板">
            {available.map((item) => {
              const isSelected = selected === item.code;
              return (
              <button
                type="button"
                key={item.code}
                aria-pressed={isSelected}
                title={item.name}
                className={cn(
                  "flex min-w-0 items-center gap-3 rounded-[4px] border border-border bg-card px-3 py-3 text-left text-foreground transition-colors",
                  FOCUS_FILL,
                  "hover:border-border-strong",
                  isSelected && "border-border-strong bg-muted",
                )}
                onClick={() => setSelected(isSelected ? null : item.code)}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-[4px] bg-muted text-muted-foreground">
                  {item.layout === "LABEL" ? <TagIcon className="size-4" /> : <FileText className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.name}</span>
                  <span className="mt-0.5 block text-xs text-text-tertiary">{item.layout === "LABEL" ? "标签" : "单据"}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                    isSelected
                      ? "border-[color:var(--tier0-highlight-deep)] bg-[color:var(--tier0-highlight-deep)]"
                      : "border-border-strong bg-card",
                  )}
                >
                  {isSelected ? <span className="size-1.5 rounded-full bg-card" /> : null}
                </span>
              </button>
              );
            })}
          </div>
        )}
      </AsyncView>
      <p className="text-xs text-text-tertiary">已选择 {ids.length} 条数据，每条数据打印一页</p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={rendering}>
          取消
        </Button>
        <Button variant="primary" loading={rendering} disabled={!template} onClick={() => void render()}>
          {rendering ? "打印渲染中，请稍候" : "确认"}
        </Button>
      </div>
    </div>
  );
}

export function PrintDialog({ open, onOpenChange, objectCode, ids }: PrintDialogProps) {
  const [preview, setPreview] = useState<PreviewState | null>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setPreview(null);
        onOpenChange(next);
      }}
      title={preview ? "打印预览" : "选择打印模板"}
      size={preview ? "full" : "sm"}
      className={preview ? undefined : "h-auto"}
      contentClassName={preview ? "flex flex-col" : "!flex-none"}
    >
      {open ? (
        <PrintBody
          objectCode={objectCode}
          ids={ids}
          preview={preview}
          onPreview={setPreview}
          onClose={() => {
            setPreview(null);
            onOpenChange(false);
          }}
        />
      ) : null}
    </Dialog>
  );
}
