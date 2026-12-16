# 通用组件接入

从任务出发选择组件。可直接使用现有实现，也可以组合、扩展或新增业务组件。用户设定的主题、圆角、交互语义和数据契约在不同布局中保持一致。

## 选择组件

| 需求 | 入口与职责 |
| --- | --- |
| 现有基础能力 | 继续使用 `components/ui`、`components/forms`、`components/data`、`components/overlays`；Button、Dialog、Drawer 为原实现的兼容扩充 |
| 输入与展示 | `components/kit/ui`：输入、数字、选择、日期、复选、单选、开关、分段、图标按钮、文字按钮、文本/链接、标签、头像、提示、树、预览、上传等 |
| 表单 | `components/kit/meta/meta-form`：字段元数据驱动，分区、校验、只读、关联回填、明细表；不同业务表单复用此实现 |
| 表格 | `DataGrid` 负责展示；`DetailTable` 负责受控明细编辑、增删、批量修改、合计；`MetaListPage` 组合查询、分页、列配置、排序、视图、导入导出 |
| 列表搜索 | `KeywordSearch`（关键词搜索 · 多字段模糊搜索）与 `AdvancedFilter`（高级筛选 · 多条件组合筛选）是两个独立组件，规则在 `@/lib/component-kit/list-search`，见下文「关键词搜索与高级筛选」 |
| 选择与辅助面板 | 关联选择、人员选择、查询条件、视图编辑、打印、导入导出、移动记录卡片及其配置 |
| 通用编辑器 | `components/editors`：自定义字段、表达式/变量、编码规则、打印模板；对象与属性目录由应用提供 |
| 布局与图表 | `components/kit/shell/page-layout`、`components/ui/responsive-page`、`workbench-layout`、`operational-list`、`components/charts/board-charts` |
| 应用内 AI | 对话布局可选 `ChatPanel`、`ChatDock`、`ChatLauncher`。消息与会话可组合 `ChatThread`、`ChatMessage`、`ChatComposer` 和 `ChatHistorySelect`。生成与核对按需使用 `StreamText`、`ChatStatus`、`ChatRetrieval`、`ChatReasoning`、`ChatToolCall` 或 `ChatToolGroup`。结果与操作可用 `ChatMetricRow`、`ChatMetricCard`、`ChatCodeBlock` 和 `ChatActionPanel`。门户使用本地样例，实际问答走 App SSE。 |

可从 `@/components/kit` 导入公开能力（`PrintSheet` 除外，见「打印与附件」）；实际页面优先按文件导入。类型在 `@/lib/component-kit/types`。可视图库覆盖 56 个非业务组件分类（含原有能力，并非新增 56 个组件）。

生成或修改控件前，先查阅内置组件的类型与示例，优先通过现有属性、数据和回调完成组合。这里的“内置组件”指脚手架随模板提供的组件，不是浏览器原生控件。输入、按钮、选择器、菜单和弹层均沿用这一选型顺序。

### 选择与操作菜单

| 场景 | 组件与导入路径 | 数据与回调 |
| --- | --- | --- |
| 指标、时间范围预设、枚举等选项值 | `Select`：`@/components/kit/ui/select` | 传 `options`；单选 `onChange(value, option)` 接收值或 `null`，多选传 `multiple` 后回调接收数组 |
| 已加载的业务记录，需保留表单字段语义 | `RecordSelect`：`@/components/forms/record-select` | 传记录选项，`group` 合并相邻同名组，`icon` 可附带装饰图标。支持 `name`、`required`，`onChange(event)` 读取 `event.target.value`；多选读取 `selectedOptions` |
| 需要远程查找的业务记录 | `ReferenceSelect` / `ReferencePicker`：`@/components/kit/meta/reference-select` / `@/components/kit/meta/reference-picker` | 按各自类型接入引用值和回填；需要下文的 `ComponentKitProvider` 与真实数据适配器 |
| 查看、编辑等操作菜单 | `DropdownMenu`：`@/components/kit/ui/dropdown-menu` | 传 `items`，使用条目的 `onClick` 或菜单的 `onSelect(key)` 接业务动作 |

普通下拉选择优先使用上述组件，以便触发控件和展开内容都沿用应用主题；仅为可见原生 `<select>` 设置边框、背景和尺寸，不能替代内置浮层。组件内部用于语义、提交或事件兼容的原生元素仍需保留，例如 `RecordSelect` 的隐藏 `<select>`。

这是生成指引，不新增扫描器、lint 规则、构建检查或运行时拦截。业务确有差异或用户明确要求时可采用其他实现；已有页面的局部修改不扩大为批量迁移。

#### 指标与时间范围

`Select` 的回调接收选中值，不接收原生 change 事件。下面的筛选值由页面持有，`onChange` 接入页面查询；时间范围预设使用数字值，具体起止日期选择使用 `DateRangePicker`（`@/components/kit/ui/date-picker`）。

```tsx
import { FieldGroup } from '@/components/forms/form-layout';
import { Select } from '@/components/kit/ui/select';

type EnvironmentFilterValue = { metric: string | null; hours: number | null };

export function EnvironmentFilters({ value, onChange }: {
  value: EnvironmentFilterValue;
  onChange: (next: EnvironmentFilterValue) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <FieldGroup label="指标" htmlFor="metric" className="w-full max-w-xs">
        <Select<string>
          id="metric" value={value.metric}
          options={[
            { value: 'temperature', label: '温度（°C）' },
            { value: 'tvoc', label: 'TVOC 指数' },
          ]}
          onChange={(metric) => onChange({ ...value, metric })}
        />
      </FieldGroup>
      <FieldGroup label="时间范围" htmlFor="hours" className="w-full max-w-xs">
        <Select<number>
          id="hours" value={value.hours}
          options={[
            { value: 24, label: '最近 24 小时' },
            { value: 168, label: '最近 7 天' },
          ]}
          onChange={(hours) => onChange({ ...value, hours })}
        />
      </FieldGroup>
    </div>
  );
}
```

#### 已加载的记录

由业务接口提供 `options`，用名称及必要的状态、位置等信息帮助识别记录；选中值仍为记录 ID。需要搜索或分页时按上表选择远程参照组件，不将截断的数据当作完整列表。

```tsx
import { FieldGroup } from '@/components/forms/form-layout';
import { RecordSelect, type RecordSelectOption } from '@/components/forms/record-select';

export function EquipmentField({ value, options, onChange }: {
  value: string;
  options: RecordSelectOption[];
  onChange: (id: string) => void;
}) {
  return (
    <FieldGroup label="设备" htmlFor="equipment" required>
      <RecordSelect
        id="equipment" name="equipmentId" required
        placeholder="选择设备" value={value} options={options}
        metaLabels={{ status: '状态', quantity: '数量', location: '位置', date: '日期' }}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldGroup>
  );
}
```

#### 操作菜单

菜单项执行动作，不作为筛选值。由页面传入实际操作与权限结果；服务端继续校验权限。

```tsx
import { DropdownMenu } from '@/components/kit/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

export function RecordActions({ canEdit, onOpen, onEdit }: {
  canEdit: boolean;
  onOpen: () => void;
  onEdit: () => void;
}) {
  return (
    <DropdownMenu aria-label="记录操作" trigger="click" items={[
      { key: 'open', label: '查看详情', onClick: onOpen },
      { key: 'edit', label: '编辑', disabled: !canEdit, onClick: onEdit },
    ]}>
      <Button type="button" variant="outline">更多操作</Button>
    </DropdownMenu>
  );
}
```

生成样本后，实际展开指标、时间范围、记录选择和操作菜单，检查主题、选中值、禁用态与键盘操作；记录选择还需核验必填和表单提交。这些是人工验收场景，不加入构建或发布门禁。

## 必填标记

必填字段只在标题右侧显示一个红色 `*`，输入框下方不显示星号；下方保留帮助或校验错误文案。横向、纵向表单及可编辑明细表使用相同规则。

使用 `FieldGroup required` 或 `FieldLabel required`，标题文本不手写 `*`，不反转标题排列方向。`FieldLabel` 只放标题，不包住输入框。`MetaForm` 使用字段的 `widget.required`，明细表使用列的 `required`。自定义标题可在文本后使用一次 `RequiredMark`。控件自身的 `required` / `aria-required` 和业务校验仍需保留。

```tsx
import { FieldGroup } from '@/components/forms/form-layout';
import { Input } from '@/components/kit/ui/input';

<FieldGroup label="设备名称" htmlFor="equipment-name" required>
  <Input id="equipment-name" required />
</FieldGroup>
```

升级已有应用时，将手写星号和包住输入框的旧标签结构改为上述组件；全局 CSS 不再根据输入框属性自动追加星号。

## 列表类型页面默认使用 MetaListPage

档案、台账、单据、任务及其他以记录查询和列表操作为主的页面，默认以 `@/components/kit/meta/meta-list-page` 的 `MetaListPage` 为基础。先配置对象字段、查询条件和列，再接入业务动作，复用组件已有的查询区、视图、列配置、排序和分页，不重新拼装一套页面壳。列表内容默认直接铺在页面上，页签、查询区、工具栏、表格和分页外不再套装饰性 `Card` / `PageCard`；仅保留 `PageContainer` 的页面留白及列表内部间距。生产业务页面默认铺满侧边栏之外的可用宽度，工作区四周默认留 16px，不在列表外添加居中限宽容器。简单表单和长文本可在自身内容块按需限宽；多列表单、明细表及页面标题不随之统一收窄。

- 页面以 `objectCode` 和 `title` 标识业务对象；创建、打开详情、行操作和批量操作分别通过 `onCreate`、`onOpenRecord`、`rowActions`、`batchActions` 接入。详情包含多个业务字段、长文本或明细表时，从记录编码和「查看详情」打开同一个右侧 `Drawer`，保留列表筛选与分页；短信息可使用 `Dialog`。差异化展示使用 `cellRenderers`，额外入口使用 `headerExtra` / `toolbarExtra`。
- 操作列优先给每个 `RowAction` 配 `icon`（标签仍作无障碍名称 / tooltip）；`RowActions` 用固定尺寸的图标按钮，并始终预留 ⋯ 槽位，保证各行对齐。运行、恢复用绿色图标，暂停用警示色图标；固定两项操作可传 `reserveOverflow={false}`。没有图标时使用无边框文字操作（`Button variant="ghost" size="sm"`），不要用绿色 `TextButton`。溢出「⋯」菜单默认 `trigger="click"`（触控与键盘可打开）；不要用纯 hover。
- 在应用范围内配置 `ComponentKitProvider`，将 `meta/config` 与 `meta/query` 等逻辑请求映射到真实服务，并提供 `canObject`。业务接口仍执行服务端权限校验；图库适配器不能用于应用数据。
- 只开启业务需要且已完成接入的视图保存、导入导出、打印等能力。组件存在不代表相应后端接口已经提供。
- `DataGrid` / `DataTable` 用于局部表格展示，`DetailTable` 用于表单中的受控可编辑明细，不作为普通列表页面的默认替代。

若其他方案更有利于核对、比较或执行任务，可以直接采用。例如证据和决策并排、地图与详情联动、扫码后连续复核。保留业务需要的查询、选中状态、校验和错误恢复行为。

卡片“查看工单”等辅助操作用常规字重和次要色，悬停或键盘聚焦时加深。表头保留浅灰填充和分隔线。`DataTable bare` 只去外层卡片。单元格用 `TableCellText` 排列名称和次行状态，进度环与状态标签作为 `secondary` 中的并列元素，留 8px 间距。窄列优先保证状态完整，可换行或让表格局部滚动。

### 列表页操作区规范

下表给出 `MetaListPage` 的常用组织方式。自定义组合可根据任务调整分组与顺序，让筛选、结果和对应操作容易关联。

| 层级 | 内容 |
|---|---|
| 页头和视图 | 标题左对齐，必要范围用 `context` 放在标题旁。右侧先放 `headerExtra` 次要入口，再放 `onCreate` 生成的唯一新建按钮。按需启用视图页签。 |
| 查询区 | 使用 `SearchPanel`，列表默认显示前三个条件，窄选择器可配置为两个。展开后在浅灰面板内按列对齐，普通输入框使用固定适宜宽度，日期范围略宽，空间不足时整项换行。查询、重置和双箭头开关始终成组靠右。查询或回车应用条件，重置恢复默认条件。 |
| 操作栏 | 导入、导出和作用于当前结果的 `toolbarExtra` 靠近表格，右侧是 `ListTableSettings` 的「字段配置 / 排序 / 行高」。三项均使用绿色图标和文字。 |
| 批量操作 | 勾选后显示已选数量、可用批量动作和撤销多选。 |
| 表格与分页 | 表格内横向滚动，固定操作列；数值靠右，分页置于表格下方。 |

- 例如工单管理传 `title="工单管理" createLabel="新建工单" onCreate={openCreate}`。无需手写第二个新建按钮。批量选择时组件自动隐藏新建，取消选择后恢复。
- 日期、班次、产线等即时筛选用 `toolbarFilters`，通过片段传入并列控件。需要确认才生效的条件放在 `searchConditions`。每个条件只提供一次，搜索框用字段名或可访问名称，避免孤立的“关键词”按钮。自定义组合给每组设置合理宽度和 `max-w-full`，按整组换行。
- 条件和按钮依可用宽度换行，375px 下保留设置按钮的文字；超宽列只在表格内滚动。
- `toolbarNote` 放与当前列表有关的一句说明，位于工具栏之下、表格之上。
- `MetaListPage` 自带 `PageContainer`（含 `page-shell` 留白），路由页面不要再包一层 `page-shell`。
- 下拉框里的计数紧跟在选项文字后面（灰色小字），不右对齐到行尾；勾选标记仍在最右。

### 表头

- 表头使用灰字（`text-muted-foreground`，字重 500），不使用全大写；`<table>` 的基础样式与 `DataGrid` 一致。
- 元数据列表按字段类型显示浅灰图标；使用工具栏「排序」设置多字段顺序。
- `DataGrid` 的 `headerIcon` 仅在图标本身传达业务信息时使用，颜色为浅灰（`text-text-placeholder`）。

### 手写 DataTable 对齐

- 文本 / 标识列左对齐；主文案 + 编码用 `TableCellText` 的 `secondary`。
- 数量 / 范围列用 `TableNumericHeader` + `TableNumericCell`（右对齐），并给列宽上限（如 `w-28` / `w-44`），避免短数字漂在过宽列中间。
- DataGrid 中短状态标签列设置 `ellipsis: false` 并为圆点、文字和内边距预留宽度。状态 / 操作列用 `TableStatusCell` 或 `table-col-fit`，垂直居中，与同行多行单元格对齐。
- 详情页区块标题用 `Card title`（表格可 `flush` + `bare`），不要单独挂一个 `<h2>` 小标题；应用壳内直接用 `PageHeader` 显示任务标题和操作，省去第二条页眉、面包屑栏和装饰性小标签。

### 返回上一级

- 侧边栏入口之下的每一个页面（详情页、子页面、工位任务页）都在标题左侧提供返回按钮：`PageHeader` / `PageContainer` / `MetaListPage` 传 `back={{ to, label }}`，工位布局 `StationLayout` 同样传 `back`。
- `to` 指向明确的上一级路由，不用 `history.back()`，从链接直接打开或刷新后也能回到正确的上一级；`label` 是上一级名称，读作「返回{label}」。
- 一个页面只有一个返回入口，不在内容区再手写返回链接；工位等多层页面按当前层级切换返回目标。

- 数据范围页签（`topTabs`）与状态胶囊（`CapsuleGroup` / `StatusFilter`）是分段切换样式：浅灰托盘和选中项都不使用描边，选中项以白底、轻阴影和加粗文字区分；计数直接使用统一的次要文字，不再额外套小标签。选中态不使用黑底，避免与「创建」等主按钮混淆；托盘高度与同排按钮一致（md 36px），长名称在选项内换行。
- 表格设置（字段配置 / 排序 / 行高）在工具栏右侧以主题文字色（`--tier0-brand`）文字按钮呈现，不加托盘，不与页签外观相同；悬停只加下划线、不变色；三者的图标、字号、间距和反馈保持一致。
- 排序按钮直接显示第一条规则（「排序：计划数量 降序」，更多规则显示「+N」，悬停列出全部）。方向统一写作「升序 / 降序」，不使用只适合文本的「A → Z」。个人未保存排序时，按钮和查询使用当前视图的「默认排序」，按钮标注「（默认）」；清空全部条件即立即恢复视图默认排序，刷新前后一致。需要无排序时去掉视图的默认排序。

## 关键词搜索与高级筛选

两者解决不同问题，不要合并成一个含义模糊的「组合搜索」：

- **关键词搜索（`KeywordSearch`，多字段模糊搜索）**：只有一个输入框；同一关键词不区分大小写、按包含关系同时匹配业务配置的多个字段（如编码、名称、规格，可用 `value` 读取子表等派生文本），任一字段包含即返回。范围是当前列表的字段，不是跨应用或全平台搜索。
- **高级筛选（`AdvancedFilter`，多条件组合筛选）**：每个字段一个独立控件（文本、选择、日期范围等，沿用 `SearchPanel` 的控件选择），点「查询」后已填写的条件同时满足（AND），未填写的条件不参与；已应用条件以标签展示，关闭单个标签只移除该条件，「清空条件」移除全部。组件受控于已应用的值（`value` / `onChange`），输入中的草稿在查询前不影响列表。
- 同一列表同时启用两者时，结果需同时满足关键词与全部已填写条件（AND）：`filterListRows(rows, { keyword, keywordFields, conditions, values })`。服务端分页列表应把关键词与 `buildQueryFilters(conditions, values)` 一并下发，由接口执行相同语义。

业务示例：组件门户「业务场景 → 任务运营台」在任务列表上同时演示两者，任务抽屉内用 `DetailTable` 维护领料明细并展示数量、金额合计。

## 受控表单与明细表

```tsx
import { useRef, useState } from 'react';
import { MetaForm, type MetaFormHandle } from '@/components/kit/meta/meta-form';
import type { SectionDef } from '@/lib/component-kit/types';

const sections: SectionDef[] = [{
  key: 'basic', label: '基本信息', type: 'form', zone: 'FORM_HEADER',
  items: [{code: 'name', name: '名称', type: 'TEXT', widget: {required: true}}],
}];
function RecordForm() {
  const [value, setValue] = useState<Record<string, unknown>>({name: ''});
  const formRef = useRef<MetaFormHandle>(null);
  return <MetaForm sections={sections} value={value} onChange={setValue} formRef={formRef} />;
}
```

提交前调用 `formRef.current?.validate()`；通过后由应用保存。表格区块使用 `type: 'table'`，数据放在 `value[section.key]`。明细行的 `__key` 只用于界面，提交时用 `stripRowKeys()` 去除。业务字段计算、提交事务和后端校验仍由应用负责。

## 打印与附件

- **打印**一律用 `PrintSheet`，按路径 `@/components/kit/ui/print-sheet` 引入（它不在 `@/components/kit`、`@/components/kit/ui` 的汇总导出里：二维码库无法按需裁剪，放进汇总导出会让所有页面的入口包变大）：A4 纸、12 mm 页边距、每条记录一页，只打印传入的页面，不带页面背景或周围内容。`layout="LABEL"` 是带二维码的标签（`qrValue` 即二维码内容，比如设备编号），`layout="CARD"` 是字段表格加明细表。它不需要数据服务：传 `pages`，再由打印按钮调用 `window.print()`；`preview={false}` 时页面上不显示，只出现在打印输出里。二维码在渲染时同步生成，客户端挂载完成即可打印（例如点击后挂载、随后的 effect 里调用 `window.print()`），无需等待。同一时间只渲染一个 `PrintSheet`。按打印模板批量打印用 `PrintDialog`，它在打开预览时才加载 `PrintSheet`，并需要下文适配器提供 `print-templates` / `print/render`。不要自己写打印 CSS。

```tsx
import { PrintSheet } from '@/components/kit/ui/print-sheet';
import { Button } from '@/components/ui/button';

const pages = [{title: '设备标签', qrValue: device.code, header: [{label: '设备编号', value: device.code}, {label: '设备名称', value: device.name}], detail: null}];
<PrintSheet pages={pages} layout="LABEL" />
<Button variant="primary" onClick={() => window.print()}>打印标签</Button>
```

- **附件查看**用 `AttachmentUpload readOnly`（`@/components/kit/ui/upload`）：点文件名时图片打开 `ImagePreview`、PDF 打开 `FilePreview`，其他类型直接下载，每行另有下载按钮。每个附件的 `url` 指向 App 自己的服务端路由，由它按 App 角色检查读取权限后从平台文件存储取文件，预览和下载共用这一个路由；不要把文件存储路径交给浏览器。路由写法见 `docs/platform-integration.md` → Attachments。解除关联、删除等管理操作放在列表之外，按权限显示。

## 数据与权限适配

纯展示/受控组件不需要服务。关联选择、列表、配置、导入导出与打印等组件需要 `ComponentKitProvider`：

```tsx
import { ComponentKitProvider, type ComponentKitAdapter } from '@/components/kit/provider';

// 在应用内实现，显式把组件请求映射到真实服务；不得使用图库 mock。
const adapter: ComponentKitAdapter = {
  request: ({path, method, body, signal}) => appComponentService({path, method, body, signal}),
  canObject: (objectCode, operation) => appPermissions.can(objectCode, operation),
  printableObjects: [{value: 'record', label: '记录'}],
  codeRuleTypes: [{value: 'RECORD', label: '记录编号'}],
  codeRuleProperties: {RECORD: [{key: 'code', label: '记录编码'}]},
};
// <ComponentKitProvider adapter={adapter}>{children}</ComponentKitProvider>
```

`appComponentService` 和 `appPermissions` 是宿主应用实现示意，不是脚手架自带服务。请求中的 `/api/meta/...`、`/api/system/...` 是保留的逻辑契约标识：组件不会自动 fetch，脚手架不因此新增这些后端路由。根据 `types.ts` 与调用组件映射请求/响应并传递取消信号，使用脚手架原有认证请求工具。未配置适配器时数据操作报错；未配置 `canObject` 时对象操作默认不授权。客户端检查仅控制 UI，真实服务必须继续执行角色合并和权限校验。

主要契约：`meta/config` 返回字段/视图配置，`meta/query` 返回分页数据；`meta/views` 与 `meta/prefs` 保存视图；`reference-options`、`org/tree`、`org/persons` 返回选择项；`meta/import-template`、`meta/import`、`meta/export` 处理 Excel；`print-templates`、`print/render` 返回打印配置/页面。完整字段以 TypeScript 类型和调用点为准，宿主只需实现实际使用的能力。

移动卡片的 key、状态字段、详情布局和自定义内容均由应用传入；内置 `progress` 内容接收显式 `progress` 值，业务指标计算由应用负责。上传组件产生前端文件值，应用需对接文件持久化、大小/类型限制及权限。日期格式工具当前沿用 UTC+8 显示约定，多时区应用应先调整格式适配。


### 工作台指标卡

先判断汇总数据是否会影响当前操作。可以省略汇总，也可以通过 `WorkbenchLayout` 的 `metrics` 传入所需内容。

- 默认 `metricLayout="cards"` 适合独立指标，卡片间保留常规留白。
- `metricLayout="grouped"` 适合同一班次或对象的读数。白底面板内用 1px 细线分隔，窄屏换行时保持细线。
- `metricLayout="custom"` 直接渲染传入的内容，自行决定列宽、间距和窄屏排列。例如把当前批次产量与目标差额并列，再为趋势图留足宽度。

指标值用中性文字，单位紧随数值。趋势来自真实观测并标明比较范围。异常保留状态文字和相应操作，严重程度可用红、橙和石墨灰辅助区分。

### 进度条

`ProgressBar` / `ProgressRing`：默认沿用亮绿色实色和浅中性灰轨道（`--progress-fill`、`--progress-track`）。线性进度、贡献条及其骨架共用 6px 厚度（`--progress-thickness`），`size` 调整读数字号。有报警 / 危险语义时由业务传入 `alarmThreshold`（没有全局默认值），越过阈值变红；低于某线才危险时用 `alarmDirection="below"`。

### 单选与打印选中圆

- 表单 `RadioGroup`（圆点 / 按钮组）：选中用品牌色填充或描边（`--tier0-brand`），保证文字对比度。
- 打印模板卡片右侧选中圆：用 `--tier0-highlight-deep`（`#73B200`），与表单单选区分；卡片可取消选中，用 `aria-pressed` 而非 `radiogroup`。
- 文字链与 `TextButton` 悬停只加下划线、不变字色。它们只用于工具栏表格设置（字段配置 / 排序 / 行高）和表单内稀疏操作；卡片表头次要入口、横幅「查看台账」、导入导出结果里的「查看日志」一律用描边按钮。列表主字段打开记录用 `TextButton tone="default"`（前景色，不是品牌绿）。视图列表、自定义字段、明细表、导入导出日志的操作列走 `RowActions`（优先图标）。
- 主工作区空态用 `EmptyState`；卡片内 / 看板列用 `EmptyState size="sm"`。`AsyncView` 遇到 403 渲染无权限 EmptyState，不提供「重新加载」。

## 图标

导航与操作图标统一使用 `lucide-react`（ISC 许可，24px 网格、2px 描边，与脚手架现有图标同一风格），不引入第二套图标库，不使用 emoji 作图标。

- **应用图标**取最能辨识核心业务的主体。多应用门户按应用 ID 传入 `Shell brandIcon`，侧栏、移动抽屉和顶部导航共用。单应用使用 `APP_ICON`。首版可从 `src/assets/app-icons` 选取符合实际业务的 512px PNG，也可按业务重新绘制。保存为根目录 `icon.png` 并逐字节复制到 `public/app-icon.png`，按[平台约定](platform-integration.md#agent-registered-visual-assets)登记。
- **按名称导入**：`import { Wrench } from "lucide-react"`，只打包用到的图标。禁止 `import { icons } from "lucide-react"` 或按字符串动态取整个图标表：整表约 1700 个图标，会让应用主包增加约 480 kB（gzip 约 125 kB）。
- **侧栏菜单**：默认扁平，每个叶子自己带图标。只有同一业务域有足够多的并列入口（通常 3 个以上）才用 `children`；不要把「巡检记录 / 不合格品」收进「质量管理」这种两级文件夹。嵌套时引导线上下留白、颜色用 `--sidebar-border`。每个分组和叶子都配置与业务含义匹配的图标，优先传组件；也可以写 `src/components/nav-icons.ts` 中 `NAV_ICON_LIBRARY` 的名称（`"Wrench"`）。库外的字符串名称会在类型检查时报错，改为直接导入对应组件；运行时读到的未知名称不会报错，开发环境控制台给出提示。未配置或名称不在库中时，Shell 依次按菜单名称关键词匹配（「报修单」→ Wrench、「库存台账」→ Warehouse，见 `NAV_ICON_KEYWORDS`），仍无匹配则显示名称首字的方框标记。侧栏折叠后每项都有可见标识，悬停或键盘聚焦显示菜单名称（锁定项附原因），当前页使用与顶栏一致的中性选中底色和加粗文字，浅色主题用中性图标，深色主题用亮绿图标。
- **尺寸与颜色**：侧栏一级 16px、二级 14px；按钮与工具栏 14–16px（`[&>svg]:size-3.5` / `size-4`）。图标跟随文字颜色：未选中为 `text-muted-foreground`，选中、悬停为 `text-foreground`；只有状态和危险操作使用语义色。图标与文字同一行垂直居中，间距 8–10px（`gap-2` / `gap-2.5`）。
- **常用操作对照**：新增 `Plus` / `CirclePlus`，编辑 `Pencil`，删除 `Trash2`，搜索 `Search`，筛选 `Funnel`，排序 `ArrowDownUp`，导入 `FileInput`，导出 `FileOutput`，打印 `Printer`，刷新 `RefreshCw`，更多 `EllipsisVertical`，设置 `Settings`。同一含义在整个应用只用同一个图标。
- 新增业务概念需要库外图标时，直接按名称导入组件即可；常用于菜单的再补进 `NAV_ICON_LIBRARY` 和关键词表，并同步 `tests/nav-icons.test.tsx`。

## 样式与验证

启用状态输入框为白底，浅灰填充仅用于禁用状态；沿用根 `globals.css` 的主题变量。交互组件保留 hover、focus、error、disabled 的区分。键盘焦点使用随主题变化的 `--ring`。按钮、页签和分段用清晰的单层轮廓，输入框与选择器通过 `controlFrameClass` 使用 `--tier0-field-focus` 边框和 3px 的 `--tier0-field-halo` 半透明浅绿外圈。状态色优先于焦点色。

- 沿用 Tier0 既有圆角。常规控件、弹窗和状态标签为 4px，分组面板为 8px。圆形指示灯、开关和设备图标沿用原有形状。
- 标签页和分段切换支持左右方向键及 Home / End，跳过禁用项。可操作数据行按 Enter 打开，行内控件独立处理按键。触屏提供直接可见的操作入口。
- 短反馈使用 `--motion-fast`，滑块和弹层使用 `--motion-spring`。开启减少动态效果时保留选中态和焦点，省去位移动画。
- 在组件门户按 `/` 聚焦搜索框，Enter 打开匹配项，Esc 清空搜索。

## 标签、拖拽与浮层一致性

- 独立详情页由 `PageHeader back` 返回上级。短详情按需组合 `RecordSummary` 与 `RecordDetails`，后者默认按行对齐名称和取值，短指标可选 `layout="columns"`。长值允许换行，零值照常显示。
- `Dialog` 和 `Drawer` 的 `headerActions` 放记录切换等局部工具，`footer` 放操作。抽屉可通过 `headerNavigation` 和 `scrollRef` 把分区导航连到正文。使用单个标题和关闭入口，保留键盘焦点与独立的正文滚动。表单的 `summary` 在窄屏移到操作按钮上方。
- 普通确认直接陈述操作结果。危险确认使用 `destructive` 与明确的动作名称。退出键只关闭最上层，取消后核对焦点和原有输入。
- 生命周期状态统一使用 `StatusTag` / `StatusBadge` 的 22px 高度、4px 圆角、12px 字号和语义色；普通分类或可移除条件使用 `Tag`。同一信息不在不同页面分别手写圆角标签。
- 所有排序和字段编排使用共享 `DragHandle`：16px、灰色六点柄、可拖时 `grab`，拖动项降低透明度；落点统一用 2px 前景色横线，不使用品牌绿或只改变整行底色。
- 短表单、确认、模板选择和少量选项使用 `Dialog` / `FormDialog`，内容高度自适应；多分区配置、长列表和连续编辑流程使用 `Drawer`。不要为短内容预留大面积空白。
- 同一流程只保留一层浮层。后续步骤在当前 Dialog / Drawer 内切换内容和标题；从列表进入编辑时，取消应回到上一步。危险操作可用确认弹窗，但不得同时打开两个 Drawer，也不得在 Dialog 中再打开同类 Dialog。

新增 Excel 依赖按需动态加载；二维码由 `PrintSheet` 同步生成（打印时不能等异步加载），因此 `PrintSheet` 只按路径引入、不进汇总导出，`PrintDialog` / `MetaListPage` 在打开打印预览时才加载它；二维码只打包进直接引入 `PrintSheet` 的页面和打印预览的分包。`npm run build` 包含原有构建、认证、运行时检查及新增组件回归测试；`npm run gallery:build` 构建直接引用本仓源码的独立图库。图库的适配器仅使用本地演示数据，不能视为后端接入验证。

视图切换（例如“我负责的”“已取消”）使用 `MetaListPage.topTabs`，每项分别设置 `label`、`count`、`scope` 或 `filters`，由列表统一切换查询并重置分页。不要将视图项或计数作为普通文字放进 `toolbarExtra`。

## 资源时段调度

同一时段的可用与占用可用 `ResourceSchedule`（`@/components/ui/resource-schedule`）。传入带稳定 id、label 的 resources 和 periods，资源可带 detail，时段可用 breakBefore 标出午休等断点。通过 isBooked(resource, period) 读取当前状态，通过 onSelect 进入业务确认。窄屏首列固定，箭头切换时段，键盘方向键切换单元格。单个资源的预约面板可复用 `ScheduleSlot`。组件只展示状态，提交前由业务端校验冲突及权限。

## 自由 SVG 画布（按需）

当用户指定空间位置、形状、连接关系或图上操作时，可局部引入
`SvgCanvas`（`@/components/visualization/svg-canvas`）。仅要求统计、记录列表或表单时沿用对应组件。
先从本次描述提取对象、几何关系与操作，再决定构图。Gallery 场景仅供验证能力；
其中的行业名词、读数、节点数量、拓扑和配色均不作为生成默认值。

- 将场景声明保存在应用源码中。节点使用稳定业务 ID、左上角坐标和宽高；连线有独立 ID，以节点 ID 和边缘锚点定位，可指定折点、方向、线型和标签。
- Builder 收到续改请求时，先读取当前草稿的场景源码，把变更写回同一份源码。局部变更可用 `patchCanvasScene(scene, changes)`（`@/components/visualization/canvas-scene`）：对 nodes、edges、annotations 分别按稳定 ID 传 `put`（完整图元）、`update`（指定字段）或 `remove`（ID）。删节点会移除相连的边；重复追加同 ID 不产生副本。图中实时读数由页面数据传入。
- 用 renderNode 在局部坐标中绘制自定义 SVG；任意背景图形通过 children 绘制。纯图形可传空节点数组。只在业务需要时添加连接、标注和点选。颜色使用主题令牌。
- 静态图用 description 提供关键关系或读数的文字等价信息。点选通过 onActivateNode 交给页面处理；图元尺寸应容纳标签和触控目标。宽图在画布内滚动。
- 架构图可选品牌绿色：节点统一使用卡片表面色（浅色主题为白色），分区用浅色 wash，关系线用 accent。由业务决定分区数量和节点布局；普通工序和告警沿用各自语义。
- 图标优先从已安装的 lucide-react 具名导入需要的图标，放入 renderNode 并继承当前文字颜色。只有需拖拽连线的编辑页才评估按页面懒加载 React Flow；固定布局直接用 SVG。
- 当需求涉及空间层次，可用同一组平面坐标和设备高度绘制固定视角的 SVG 轴测图。地面做仿射投影，设备按高度绘制顶面与可见侧面，文字投影到锚点后保持正向。墙线使用前景色，设备以中性色区分受光面，浅绿用于强调业务区域或动线。坐标、几何和视角按实际场景确定。

图例可复用同模块的 `CanvasEdgeLegend`，传入当前 scene 和业务名称函数。图例会按可见连接生成，并沿用箭头、线型和语义色。节点点选、触控与键盘激活共用同一个明细入口。

画布回归验收（Builder）：从本次描述生成一张图，记录节点 ID、位置和连接端点；在同一对话只改一个局部，重开预览核对原关系、读数与新增内容。再用一个 Gallery 未收录的空间描述验证自由构图。含图标的同组节点共用内边距、图标尺寸和图文间距，按节点高度垂直居中；架构节点的边框和图标跟随分区色，卡片统一使用卡片表面色，文字使用可读前景色。

同一组资源需要卡片和表格两种密度时，用 `ResourceBrowser`（`@/components/ui/resource-browser`）共享筛选和记录集。楼层或库区已有坐标时，用 `SpacePlan`（`@/components/visualization/space-plan`）按业务 ID 联动树、平面、轴测和详情。

**分析卡片组合。** 根据用户描述选择信息层级。单值用 StatCard；有同单位目标时，将 MetricTarget 放入 footer，可用 showTarget 直接显示目标值和单位；有时间序列时，可用 MetricHistory 显示趋势。两者均从 `@/components/ui/metric-history` 具名导入。跨时间或类别的详细比较用 Card 包裹带单位和图例的折线或柱图，需要查值时配同源明细表。异常用语义图标、数值与说明；普通卡面保持白色。

当用户描述流向、空间位置或增量改线时用 SvgCanvas。用户需要直接拖动节点时，打开画布即挂载同目录的 `CanvasLayoutEditor`（React DnD，鼠标、触屏及方向键）。传入 `scene`、`renderNode` 和 `onMove(id, x, y)`，松手时将新坐标写入布局。需要点选详情时传入 `onActivateNode`。需要集中确认的修改由业务页管理草稿、取消和保存；正式应用通过有权限校验的业务 API 持久化。只读图使用 SvgCanvas。连线可配 `tag: { text }`，标签默认在末段预留箭头空间后居中，`at` 可指定坐标。需要拖动标签时传入 `onMoveEdgeTag(id, offset)`，将偏移量存回 `edge.tag.offset`，标签随连线一起移动；`flow: true` 显示沿源到目标移动的流向标记。设置 `routing: "orthogonal"` 自动生成正交折点。通过 `onActivateEdge` 与 `selectedEdgeId` 控制点选，点击画布空白处时在 `onClearEdgeSelection` 中清空所选 ID。编辑器传入 `onConnect(fromId, toId)` 开启顶部输入点和底部输出点，可从任一端开始连接，回调参数始终按输出节点、输入节点排列。业务端验证连线并更新草稿。图内节点可用品牌绿与卡面混色填充，主节点较浓、末端较淡；异常及差额配语义浅底、文字和虚线。外层卡面和节点填充分开控制。统计、异常和图上读数由同一业务数据计算，门户的布局和行业样例仅供验收。
矩形计量节点可直接在 renderNode 中使用 CanvasNodeSurface（@/components/visualization/canvas-node-surface）；通过 tone、emphasis 和 dashed 控制语义、层级和虚线轮廓。
数值拓扑优先选用 `CanvasMetricNode`（`@/components/visualization/canvas-metric-node`）。主节点用 primary，分支展示短名称、读数和单位，share 为上级占比百分数。分母为零时省略比例。差额用虚线与语义色，未核实的差异不直接标成故障。

总表、分表、设备三级关系可用 `branchLayout(width, root, branches, connection)`（`@/components/visualization/branch-layout`）。width 取容器实测宽度，每项 branch 包含 node 和可选 children，connection 返回语义色和线型。配合 `SvgCanvas` 的 onInspectNode 和 highlightedNodes 联动读数列表。默认沿共用直角干线显示流向，追踪时只让当前路径流动，减少动态效果时保留静态箭头。用 CanvasMetricNode 呈现读数，节点圆角 4px，主节点浅绿、普通节点白底，差额用琥珀虚线，数值占比条沿用 ProgressBar 的绿色。需要平滑关系图时可以单独传入 routing 为 curve 的连线。

折叠按钮和 `ZoomControls inlineReset` 一起放入 `CanvasControls`（`@/components/ui/zoom-controls`）共享尺寸。点击百分比恢复适配。

比例条与目标进度复用上文的 ProgressBar。普通明细卡用白色或浅中性灰底，四边一致；数量差额、百分比、所在分区均不单独构成告警依据。exceptionItemClass 仅用于已有严重级别的异常记录。
工况、产品或方案相对同一基准的比较可用 ComparisonTile；仅在业务已定义高低优劣时传入 better。非负分类贡献与同单位总目标可用 ContributionPanel（均从 @/components/charts/comparison-panels 引入）。小方块标识类别，水平条采用同一尺度，完成环以总目标为分母。

**两轮对话验收（仅用于测试）。** 第一轮要求绘制「下料 → 精加工 → 检验 → 入库」。在目标 SVG 内读取每个 `[data-node-id]` 的 ID、名称和 transform，以及每个 `[data-edge-id]` 的 ID、data-from、data-to 和折线 points，保存基线。第二轮只要求从检验到精加工追加一条带箭头的返工虚线。通过条件：原 4 个节点和 3 条主线逐项相同，新增线方向正确且有虚线和返工标注；关闭 App 并重新打开同一草稿后，再比对一次。检查画布和页面没有擅自加入能源设备、损耗或 KPI。门户的交互切换不能代替 Builder 对话验收。

驾驶舱按数据关系选卡。总量用大数字，时间序列用微趋势，同单位的非负分类构成用 `CategoryMix({ items, unit, label })`（与 ContributionPanel 同模块）。同一类别跨图共享稳定 ID 和 `--tier0-cat-*` 色。环形图的分母是分类合计，目标环的分母是业务目标；零总量显示零和灰环，无记录显示空态。工况或区域并排对比可选 `ComparisonTile.surface="tinted"`，仅在分类小块上使用淡底。门户「卡片 → 席位运营仪表板」可切换统计时刻验收。示例的分类数量、排布和数据仅用于门户；生成时根据可用字段选择，缺少时序或目标时省略对应图形。

异步图表将 `useRequest` 的结果传给 `AsyncView`，在 `loading` 槽内保留卡片标题，放入 `ChartSkeleton`（`@/components/charts/chart-skeleton`，`variant="metric" | "trend" | "bars" | "ring"`）。首次取数时显示轮廓，后台刷新时保留已读数值。门户「分析卡片组合 → 图表加载与数据状态」可对照加载、零值与无记录。

可将 `MetricTarget variant="ring"` 放入 StatCard 的 history 槽，主数字为实际用量，右侧小环展示占比，footer 给出目标及单位。默认条形进度仍然适用于台账和排行。可用 `CategoryMix` 的 item.detail 放一行有业务价值的分项信息，长内容在聚焦时查看。跨视图的分类色按稳定对象 ID 分配，例如楼层一旦过滤不要重新编号取色。

同组普通指标图标统一用中性底，`StatCard` 的 `accent` 只区分图表系列。`surface="featured"` 可加强标题和小图，`muted` 提供近白中性底，默认白底。业务状态由 `tone` 表达。

对话内的 `ChatMetricCard` 可通过 `visual` 组合 `MetricHistory`、`MetricTarget` 或更适合该业务的紧凑图形。单独展示数值时省略此属性。用 `ChatMetricRow` 并列同口径指标，在窄栏按可用宽度换行。读数、单位、目标与说明沿用同一数据源和精度。

- `CountMatrix`（`@/components/charts/count-matrix`）适合站点 × 阶段等交叉统计。给出带 id 和 label 的 rows、columns 及 read(rowId, columnId)。零可选、缺测返回 undefined。短条以当前矩阵最大值为尺度。通过 selected 和 onSelect 同步下方列表的筛选。
- `ProcessFlow`（`@/components/visualization/process-flow`）以 steps 中的 id、label、icon、value 和 unit 排列工序。selected 与 onSelect 同步详情。可通过 returnPath 指定返工的 from、to、label 和 active。工序在窄屏纵向排列，已结束的回路保留静态方向。
- `RackElevation`（`@/components/visualization/rack-elevation`）按 bays、levels 定位货架，levels 从低到高，active 给出 bay、level 和 label。仅在有库存信息时用 bins 返回该层的占用情况。

同单位的多序列趋势可按需引入 `PeriodTrend`（`@/components/charts/period-trend`）。有空间时传入 guides 展示自适应刻度。离散计数可使用 integerTicks，面积图可将 areaColor 设置为 var(--tier0-highlight)。summaryFor 可传入一个系列 id 展示最低、平均和最高值，统计仅涵盖有读数的时点。各系列按同一组时点对齐，缺测用 null，读数支持指针、触控及方向键。指标卡的小趋势可用 `MetricHistory compact` 突出最后一次观测；峰值及其时间由业务数据单独计算。

需要按数据点查看明细时，`PeriodTrend` 的浮层跟随时点，`CategoryMix` 按分类显示，`ContributionPanel` 区分分项占比与目标余额。其他只读图表可用 `ChartDetail`（`@/components/charts/chart-detail`）包住可聚焦的按钮或输入控件，传入当前对象的 `title` 和 `rows`（标签、格式化读数、可选系列色）。关键操作仍放在可见控件里。

组合仪表板前先确定使用者当下的决策。连续比较优先给趋势图横向空间，构成与目标作为辅助读数；值班处置优先露出异常及处理入口。重点指标可用 StatCard 的 featured，普通计数保留简洁表面。只在数据有意义时加趋势、对照或目标，按可用宽度重排。图表明细在指针旁避让边缘，触屏点按，键盘聚焦查看。

短任务队列（如报工）可用 `DataTable stackOnNarrow`，首列标识、第二列状态、数值单元格带 `data-label`，末列操作。窄屏复用同一行控件。多列对比表保留表内滚动。状态筛选用 `Segmented` 自动换行，选项多时可用 `Select`。

Shell 默认侧栏。轻量工作流可用 `navigation="auto"`，可见入口超过 3 个时自动使用侧栏。明确要求顶部导航时直接在原有 `Shell` 传 `navigation="top"`，支持四项及更多平铺入口，分组仍走侧栏。保留原路由、内容组件、密度和账户区，空间不足时由 `WorkspaceHeader` 换行或展示菜单。侧栏按可访问的导航目的地计数，超过 5 个时显示搜索入口。表格操作列用 `RowActions` 组织图标和更多菜单，独立的「处理」按钮用小号描边样式。弹窗确认操作放在 footer 的右端。业务预览由工作区正文承担纵向滚动。

密集表格中，状态用简短标签，日期时间用不换行的本地格式，数量与金额用单位明确的右对齐等宽数字。长名称保留完整详情。固定操作列默认展示至多两个高频操作，其余收入更多菜单。

### 质检公差带

用 `ToleranceBar`（`@/components/ui/tolerance-bar`）对照实测值与规格上下限。图形旁保留读数、单位和文字结论，`label` 包含这些信息以供读屏。用 `measureTolerance`（`@/components/ui/tolerance`）计算同一结论，上下限都算合格，缺测或无效规格不生成判定。组件门户「数据展示 → 公差带」可输入读数或清空。

### 工作区的阅读顺序

普通页面可用 `ResponsivePage` 直接组合标题和业务内容。`PageContainer`、`WorkbenchLayout` 和 `MetaListPage` 自带页面留白。控件密度由导航项的 `workspace` 决定，台账、调度、工位、审核和监控共享视觉标准。

- `PageHeader` 放页面主标题、当前范围和主要操作。面板标题 `Card` 默认为二级标题，嵌套区块可传 `headingLevel={3}`。窄屏会自然换行。
- 查询和导出放进作用对象上方的 `PageToolbar`。表格用 `DataTable`，已在面板内时传 `bare`。各台账以对象标识作为行标题，工作区保留单一纵向滚动，宽表在内部横向滚动。
- 账户区用 `AccountSummary` 显示姓名和角色，收起后仍向读屏提供身份信息。角色来自当前访问者，验收样例从场景目录取展示角色。无角色时省略第二行。点击头像用就近的非模态浮层查看账户信息，侧栏展开时向上、折叠时向右，顶栏向下。通过 `accountDetails` 放入真实业务信息，按需提供 `accountMenu`。

### 工业现场与设备视图

门户「业务场景 → 工业现场」提供设备大屏、生产调度、仓储工位和质量判定。生产调度里指派的跟进人会同步到当前预览的设备详情。

- 设备图直接放在卡片正文或可伸缩的网格列中，由组件按比例预留高度。避免给外层套固定高度或居中限宽。窄屏优先传入可识别的 compactTag，未传时 SMT 图使用固定工位序号。
- SMT 产线固定视角优先使用 `@/components/visualization/smt-equipment-map` 的 `SmtEquipmentMap`，与工业现场验收共用设备图、接地坐标、点阵、标签与缩放。传 `label`、`items`、`selectedId`、`onSelect` 和 `appearance="model"` 或 `"wireframe"`。`SmtStation` 在 `EquipmentTile` 上增加 `tag`（短编号）、`compactTag`（手机短码）、`kind`（loader / printer / spi / placement / oven / aoi）和从 0 开始的唯一 `bay`。先按完整布局分配固定工位，再筛选。传入未筛选的 `bayCount`，默认六工位，七台及以上自动扩展底板。图示不代替实测位置。设备类型不匹配时使用专用渲染图，实测布局按下文自定坐标。
- 用 `EquipmentBoard` 组织设备卡片和选中项详情。有明确工位坐标时，可把 `EquipmentMap` 放在 `overview`。地图与卡片共用选中 ID 和筛选结果，位置按底图百分比计算，筛选后保留原位。
- 实物视图将 `EquipmentMap` 的 `appearance` 设为 `"model"`，由 `@/components/visualization/model-scene` 的 `ModelScene` 叠放底图与带透明阴影的设备渲染图。底图、设备与选中底座使用同一组投影轴。用设备接地中心定位 `x`、`y`，用 `anchor` 指明它在设备图内的坐标，均按 SVG 视框单位计算。设备示意使用白色金属、石墨色结构和少量 Tier0 绿，实拍与质检证据保留原图。
- 按需导入 `@/assets/industrial/` 中的 WebP 素材。车间底图 `workshop.webp` 的视框为 1000 × 650，投影轴为 `[0.925, 0.48]`。六台设备的图层尺寸为 172 × 152，接地中心均为 `[86, 101]`。单独展示时使用 `EquipmentMedia` 的 `illustration` 类型，或用 `InspectionImage modelSurface` 保持预览、放大镜和大图底色一致。
- 线框视图使用 `appearance="wireframe"`，在同一投影矩阵内复用 `@/components/visualization/axonometric` 的 `AxonometricBlock` 和 `AxonometricModule`。浅色分层底板配深色设备，选中项用品牌绿抬起，虚线指回原位。地图标签由 `EquipmentMap` 定位，独立 SVG 可在投影组外绘制 `AxonometricLabel`。门户的设备布局、楼层资产和工位布局可分别验收。
- 实物和轴测视图使用近白中性灰背景与无色阴影。设备布局的点阵固定在视口底层，缩放时保持间距。自带网格的底图可传 `showGrid={false}`，单机图片和检验证据保持原图。未选标签白底深字，选中标签用 Tier0 亮绿，状态另用色点和可访问名称表达。
- 地图与计量拓扑共用 `ZoomControls`。用 `controls` 关联实际视口，`value` 从 1 到 2，每次递增或递减 0.25。地图放大时跟随选中设备，还原时回到整图。
- 用 `ViewToggle` 切换展示方式，`Segmented` 筛选状态。窄屏优先显示卡片，仍可切换到地图缩放、拖动。设备示意图和本地预览应标明来源。
- 同一范围的只读指标可用 `WorkbenchLayout metricLayout="grouped"`。普通 `StatCard` 默认左侧对齐文字和读数，图标在右上角。列表式入口可用 `iconPlacement="leading"`。有历史观测时把 `MetricHistory` 放在 `history` 槽，目标值或时间范围放在 `footer`。
- 工位和复核页用 `TaskSplit` 并排放置操作与证据。用 `RecordSummary` 汇总当前对象，用 `InspectionImage` 放大核对图像。
