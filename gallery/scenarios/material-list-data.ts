import type { ComponentKitAdapter } from "@/components/kit/provider";
import { applyColumnPrefs } from "@/lib/component-kit/list-columns";
import { matchesFilters } from "@/lib/component-kit/list-search";
import type {
  ExportRequest,
  FieldDef,
  QueryRequest,
  UserListPrefs,
  ViewDef,
  ExcelLog,
} from "@/lib/component-kit/types";
import { orderRows } from "./list-order";

export type Material = {
  id: string;
  code: string;
  name: string;
  spec: string;
  qty: number;
  status: string;
};
const statuses = ["启用", "待复核", "停用"];
export const materialFields: FieldDef[] = [
  {
    code: "code",
    name: "物料编码",
    type: "TEXT",
    width: 152,
    widget: { required: true },
  },
  {
    code: "name",
    name: "物料名称",
    type: "TEXT",
    width: 168,
    widget: { required: true },
  },
  { code: "spec", name: "规格型号", type: "TEXT", width: 150, widget: {} },
  {
    code: "qty",
    name: "包装件数",
    type: "NUMBER",
    width: 108,
    widget: { minValue: 1, required: true },
  },
  {
    code: "status",
    name: "档案状态",
    type: "SINGLE_SELECT",
    width: 116,
    widget: { required: true },
    options: statuses.map((value, i) => ({
      value,
      label: value,
      color: ["#268050", "#ad6710", "#757575"][i],
    })),
  },
];
const parts = [
  ["深沟球轴承", "6205-2RS"],
  ["密封圈", "NBR 45×3"],
  ["液压接头", "G1/2"],
  ["轴承座", "UCP 205"],
  ["接近开关", "M12"],
  ["控制继电器", "DC 24V"],
];
const seeds: Material[] = Array.from({ length: 18 }, (_, i) => ({
  id: "material-" + i,
  code: "MAT-" + (2101 + i),
  name: parts[i % 6][0],
  spec: parts[i % 6][1] + ["", " / B型", " / C型"][Math.floor(i / 6)],
  qty: [20, 100, 10, 4, 12, 8][i % 6],
  status: statuses[[0, 0, 1, 0, 2][i % 5]],
}));
const baseView: ViewDef = {
  code: "all",
  objectCode: "material",
  name: "全部物料",
  icon: "dark",
  builtIn: true,
  groupingField: null,
  rowHeight: "MID",
  scope: { all: true },
  visibleFields: null,
  columns: {},
  filters: [],
  sorts: [{ field: "code", direction: "asc" }],
  sortOrder: 0,
};
const basePrefs: UserListPrefs = {
  columns: {},
  sorts: [],
  pageSize: 10,
  rowHeight: "MID",
};
function read<T>(name: string, fallback: T): T {
  const raw = localStorage.getItem("gallery-material-list-" + name);
  return raw ? JSON.parse(raw) : fallback;
}
function write(name: string, value: unknown) {
  localStorage.setItem("gallery-material-list-" + name, JSON.stringify(value));
}
export const materials = () => read("records", seeds);
const views = () =>
  read("views", [
    baseView,
    {
      ...baseView,
      code: "review",
      name: "待复核物料",
      icon: "orange" as const,
      sortOrder: 1,
      filters: [{ field: "status", operator: "EQ" as const, value: "待复核" }],
    },
  ]);

export function saveMaterial(material: Material) {
  const list = materials();
  if (list.some((row) => row.id !== material.id && row.code === material.code))
    throw new Error("物料编码已存在");
  write("records", [material, ...list.filter((row) => row.id !== material.id)]);
}

function query(request: QueryRequest) {
  const view =
    views().find((item) => item.code === request.viewCode) ?? baseView;
  const filters = [...view.filters, ...(request.filters ?? [])];
  const matches = materials().filter(
    (row) =>
      (!request.ids || request.ids.includes(row.id)) &&
      matchesFilters(row, filters),
  );
  return orderRows(
    matches,
    request.sorts ?? view.sorts,
    (row, key) => row[key as keyof Material],
  );
}
function log(
  type: ExcelLog["type"],
  fileName: string,
  detail: string,
  result: ExcelLog["result"],
) {
  const id = crypto.randomUUID();
  write("logs", [
    {
      id,
      type,
      objectCode: "material",
      userName: "当前用户",
      createdAt: new Date().toISOString(),
      result,
      detail,
      fileName,
      hasFile: false,
    },
    ...read<ExcelLog[]>("logs", []),
  ]);
  return id;
}
export const materialAdapter: ComponentKitAdapter = {
  canObject: () => true,
  async request({ path, body, method }) {
    const url = new URL(path, "http://gallery.local");
    const [, , , resource, , id, operation] = url.pathname.split("/");
    const list = views();
    const view =
      list.find(
        (item) =>
          item.code === (url.searchParams.get("view") ?? read("active", "all")),
      ) ?? baseView;
    switch (resource) {
      case "config": {
        const prefs = read("prefs-" + view.code, {
          ...basePrefs,
          rowHeight: view.rowHeight,
        });
        const columns = materialFields.filter(
          (field) =>
            !view.visibleFields || view.visibleFields.includes(field.code),
        );
        return {
          objectCode: "material",
          objectName: "物料",
          module: "warehouse",
          primaryField: "code",
          statusField: "status",
          capabilities: { views: true },
          listColumns: applyColumnPrefs(
            applyColumnPrefs(columns, view.columns),
            prefs.columns,
          ),
          searchConditions: materialFields,
          formSections: [],
          views: list,
          activeView: view,
          prefs,
          groupingField:
            materialFields.find((f) => f.code === view.groupingField) ?? null,
        };
      }
      case "query": {
        const request = body as QueryRequest;
        const rows = query(request);
        const field = list.find(
          (v) => v.code === request.viewCode,
        )?.groupingField;
        const groups = new Map<string, number>();
        if (field)
          for (const row of rows) {
            const label = String(row[field as keyof Material]);
            groups.set(label, (groups.get(label) ?? 0) + 1);
          }
        const matches =
          field && request.groupValue != null
            ? rows.filter(
                (row) =>
                  String(row[field as keyof Material]) ===
                  String(request.groupValue),
              )
            : rows;
        const page = request.page ?? { current: 1, pageSize: 10 };
        const start = (page.current - 1) * page.pageSize;
        return {
          list: matches.slice(start, start + page.pageSize),
          total: matches.length,
          page,
          groups: [
            { value: "__ALL__", label: "全部", count: rows.length },
            ...Array.from(groups, ([value, count]) => ({
              value,
              label: value,
              count,
            })),
          ],
        };
      }
      case "prefs": {
        const { viewCode, ...patch } = body as Partial<UserListPrefs> & {
          viewCode?: string;
        };
        const key = "prefs-" + (viewCode ?? view.code);
        const next = { ...read(key, basePrefs), ...patch };
        write(key, next);
        return next;
      }
      case "active-view":
        write("active", (body as { viewCode: string }).viewCode);
        return {};
      case "view-options":
        return {
          columnCandidates: materialFields,
          filterCandidates: materialFields,
          sortCandidates: materialFields,
          groupingCandidates: [materialFields[4]],
        };
      case "views": {
        if (method === "GET") return list;
        const original = list.find((item) => item.code === id);
        if (method === "DELETE") {
          if (!original || original.builtIn)
            throw new Error("内置视图不能删除");
          write(
            "views",
            list.filter((v) => v.code !== id),
          );
          return {};
        }
        const creating = method === "POST";
        const next = {
          ...(original ?? baseView),
          ...(body as Partial<ViewDef>),
          ...(operation === "copy" ? { name: original?.name + " 副本" } : {}),
          ...(creating
            ? {
                code: crypto.randomUUID(),
                builtIn: false,
                sortOrder: list.length,
              }
            : {}),
        };
        write(
          "views",
          [...list.filter((v) => v.code !== next.code), next].sort(
            (a, b) => a.sortOrder - b.sortOrder,
          ),
        );
        return next;
      }
      case "import-template":
        return {
          objectCode: "material",
          objectName: "物料",
          fileName: "物料导入模板.xlsx",
          columns: materialFields.map((f) => ({
            ...f,
            required: !!f.widget.required,
            options: f.options?.map((o) => o.label),
          })),
        };
      case "import": {
        const input = body as {
          mode: string;
          rows: Record<string, unknown>[];
          fileName: string;
        };
        const next = materials();
        const rows = input.rows.map((raw, index) => {
          const code = String(raw["物料编码"] ?? "").trim(),
            name = String(raw["物料名称"] ?? "").trim(),
            qty = Number(raw["包装件数"]),
            status = String(raw["档案状态"] ?? "");
          const position = next.findIndex((row) => row.code === code);
          const message =
            !code || !name
              ? "请填写编码和名称"
              : !Number.isSafeInteger(qty) || qty < 1
                ? "包装件数须为正整数"
                : !statuses.includes(status)
                  ? "档案状态无效"
                  : position >= 0 && input.mode === "ADD_ONLY"
                    ? "编码已存在"
                    : "";
          if (!message) {
            const row = {
              id: next[position]?.id ?? crypto.randomUUID(),
              code,
              name,
              qty,
              status,
              spec: String(raw["规格型号"] ?? ""),
            };
            if (position < 0) next.push(row);
            else next[position] = row;
          }
          return { row: index + 2, ok: !message, message, code };
        });
        const succeeded = rows.filter((r) => r.ok).length;
        write("records", next);
        return {
          logId: log(
            "IMPORT",
            input.fileName,
            "导入 " + succeeded + " 条",
            succeeded === rows.length
              ? "SUCCESS"
              : succeeded
                ? "PARTIAL"
                : "FAILED",
          ),
          rows,
          total: rows.length,
          succeeded,
          failed: rows.length - succeeded,
        };
      }
      case "export": {
        const request = body as ExportRequest;
        let rows = query(request);
        const field = list.find(
          (v) => v.code === request.viewCode,
        )?.groupingField;
        if (field && request.groupValue != null)
          rows = rows.filter(
            (row) =>
              String(row[field as keyof Material]) ===
              String(request.groupValue),
          );
        const size = request.page?.pageSize ?? 10;
        if (request.pageFrom && request.pageTo)
          rows = rows.slice(
            (request.pageFrom - 1) * size,
            request.pageTo * size,
          );
        const columns = request.fieldCodes.flatMap((code) =>
          materialFields.filter((f) => f.code === code),
        );
        const fileName = "物料档案.xlsx";
        return {
          logId: log(
            "EXPORT",
            fileName,
            "导出 " + rows.length + " 条",
            "SUCCESS",
          ),
          fileName,
          columns,
          rows: rows.map((row) =>
            columns.map((f) => String(row[f.code as keyof Material])),
          ),
        };
      }
      case "excel-logs": {
        const from = url.searchParams.get("from"),
          to = url.searchParams.get("to");
        const logs = read<ExcelLog[]>("logs", []).filter((l) => {
          const date = l.createdAt.slice(0, 10);
          return (
            l.type === url.searchParams.get("type") &&
            (!from || date >= from) &&
            (!to || date <= to)
          );
        });
        const current = Number(url.searchParams.get("current") ?? 1),
          pageSize = Number(url.searchParams.get("pageSize") ?? 10);
        return {
          list: logs.slice((current - 1) * pageSize, current * pageSize),
          total: logs.length,
          page: { current, pageSize },
        };
      }
      default:
        throw new Error("不支持的物料操作 " + url.pathname);
    }
  },
};
