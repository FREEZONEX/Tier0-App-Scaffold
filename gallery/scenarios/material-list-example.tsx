import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { ComponentKitProvider } from "@/components/kit/provider";
import { MetaListPage } from "@/components/kit/meta/meta-list-page";
import { Input } from "@/components/kit/ui/input";
import { Select } from "@/components/kit/ui/select";
import { OperationalList } from "@/components/ui/operational-list";
import { Drawer } from "@/components/overlays/drawer";
import { Dialog } from "@/components/overlays/dialog";
import { FieldGroup } from "@/components/forms/form-layout";
import { Button } from "@/components/ui/button";
import type { ListRow } from "@/lib/component-kit/use-list-controller";
import { downloadCsv } from "./local-data";
import {
  materialAdapter,
  materialFields,
  materials,
  saveMaterial,
  type Material,
} from "./material-list-data";

const blank: Material = {
  id: "",
  code: "",
  name: "",
  spec: "",
  qty: 1,
  status: "启用",
};

function exportSelected(rows: ListRow[]) {
  downloadCsv(
    "物料档案.csv",
    rows.map((row) =>
      Object.fromEntries(materialFields.map((f) => [f.name, row[f.code]])),
    ),
  );
}

export function MaterialListExample({ queue = false }: { queue?: boolean }) {
  const [record, setRecord] = useState<Material | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const RecordOverlay = detailOpen ? Drawer : Dialog;
  const [editable, setEditable] = useState(false);
  const [revision, refresh] = useState(0);
  const open = (row: ListRow | Material, edit: boolean) => {
    setRecord({ ...row } as Material);
    setEditable(edit);
    setDetailOpen(!edit);
  };
  return (
    <ComponentKitProvider adapter={materialAdapter}>
      {queue ? (
        <div className="page-shell">
          <OperationalList
            title="待复核物料"
            empty="当前没有待复核物料"
            items={materials()
              .filter((row) => row.status === "待复核")
              .map((row) => ({
                id: row.id,
                title: row.name,
                code: row.code,
                detail: row.spec,
                meta: "每包 " + row.qty + " 件",
                status: row.status,
                tone: "paused",
                action: (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => open(row, true)}
                  >
                    复核
                  </Button>
                ),
              }))}
          />
        </div>
      ) : (
        <MetaListPage
          objectCode="material"
          title="物料档案"
          createLabel="新建物料"
          onCreate={() => open(blank, true)}
          onOpenRecord={(row) => open(row, false)}
          importable
          exportable
          reloadKey={revision}
          columnAlignments={{ qty: "left" }}
          inlineActionCount={1}
          rowActions={(row) => [
            { key: "edit", label: "编辑", onClick: () => open(row, true) },
            { key: "view", label: "查看详情", onClick: () => open(row, false) },
            {
              key: "export",
              label: "导出此项",
              onClick: () => exportSelected([row]),
            },
          ]}
          batchActions={(rows) => [
            {
              key: "export",
              label: "导出所选",
              icon: <Download />,
              onClick: () => exportSelected(rows),
            },
          ]}
        />
      )}
      <RecordOverlay
        open={!!record}
        onOpenChange={(open) => {
          if (!open) setRecord(null);
        }}
        title={editable ? (record?.id ? "编辑物料" : "新建物料") : "物料详情"}
        footer={
          editable ? (
            <Button form="material-editor" type="submit">
              保存
            </Button>
          ) : (
            <Button key="edit" type="button" onClick={() => setEditable(true)}>编辑</Button>
          )
        }
      >
        {record &&
          (editable ? (
            <form
              id="material-editor"
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                try {
                  saveMaterial({
                    ...record,
                    id: record.id || crypto.randomUUID(),
                    code: record.code.trim(),
                    name: record.name.trim(),
                  });
                  setRecord(null);
                  refresh((value) => value + 1);
                  toast.success("物料档案已保存");
                } catch (error) {
                  toast.error(
                    error instanceof Error ? error.message : "保存失败",
                  );
                }
              }}
            >
              {(["code", "name", "spec"] as const).map((key, i) => (
                <FieldGroup
                  key={key}
                  label={materialFields[i].name}
                  required={key !== "spec"}
                >
                  <Input
                    aria-label={materialFields[i].name}
                    required={key !== "spec"}
                    pattern={key === "spec" ? undefined : ".*\\S.*"}
                    value={record[key]}
                    onChange={(value) => setRecord({ ...record, [key]: value })}
                  />
                </FieldGroup>
              ))}
              <FieldGroup label="包装件数" required>
                <input
                  className="h-9 w-full rounded border bg-card px-3 text-sm"
                  aria-label="包装件数"
                  type="number"
                  value={record.qty || ""}
                  min={1}
                  step={1}
                  required
                  onChange={(event) =>
                    setRecord({ ...record, qty: Number(event.target.value) })
                  }
                />
              </FieldGroup>
              <FieldGroup label="档案状态" required>
                <Select
                  aria-label="档案状态"
                  options={(materialFields[4].options ?? []).map((option) => ({
                    value: String(option.value),
                    label: option.label,
                  }))}
                  value={record.status}
                  onChange={(value) =>
                    setRecord({ ...record, status: String(value) })
                  }
                />
              </FieldGroup>
            </form>
          ) : (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 text-sm">
              {materialFields.map((f) => (
                <div key={f.code} className="contents">
                  <dt className="text-muted-foreground">{f.name}</dt>
                  <dd className="whitespace-pre-wrap break-words">{record[f.code as keyof Material] || "—"}</dd>
                </div>
              ))}
            </dl>
          ))}
      </RecordOverlay>
    </ComponentKitProvider>
  );
}
