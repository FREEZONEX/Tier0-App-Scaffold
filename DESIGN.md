---
version: alpha
name: Tier0-design-system
description: "A readable enterprise product design system for Tier0: calm operational surfaces, signal-green primary actions, a theme-aware application sidebar with neutral selected fills, white KPI cards with neutral icon tiles and optional status accents, and density chosen by layout (workspace / station / review / monitor). Management workspaces are product-focused; station, review, and monitor keep purpose-built density and chrome."

colors:
  primary: "var(--tier0-primary)"
  primary-hover: "var(--tier0-primary-hover)"
  on-primary: "var(--tier0-on-primary)"
  highlight: "var(--tier0-highlight)"
  highlight-foreground: "var(--tier0-highlight-foreground)"
  highlight-text: "var(--tier0-highlight-text)"
  highlight-deep: "var(--tier0-highlight-deep)"
  highlight-bg-primary: "var(--tier0-highlight-bg-primary)"
  highlight-bg-accent: "var(--tier0-highlight-bg-accent)"
  ink: "var(--tier0-text-color)"
  ink-secondary: "var(--tier0-text-secondary)"
  ink-tertiary: "var(--tier0-text-tertiary)"
  ink-placeholder: "var(--tier0-text-placeholder)"
  canvas: "var(--tier0-canvas)"  # page background (pure white by user decision; depth via card border+shadow)
  canvas-raised: "var(--card)"
  canvas-offwhite: "var(--tier0-bg-secondary)"
  surface-1: "var(--tier0-bg-tertiary)"
  surface-2: "var(--tier0-bg-accent)"
  surface-3: "var(--tier0-surface-muted)"
  hairline: "var(--tier0-border)"
  hairline-subtle: "var(--tier0-border-secondary)"
  input-fill: "var(--tier0-input-bg)"
  input-border: "var(--tier0-input-border)"
  focus: "var(--ring)"
  field-focus: "var(--tier0-field-focus)"
  field-halo: "var(--tier0-field-halo)"
  workspace: "var(--workspace)"
  semantic-success: "var(--tier0-success-color)"
  semantic-success-soft: "var(--tier0-success-tertiary)"
  semantic-error: "var(--tier0-error-color)"
  semantic-error-soft: "var(--tier0-error-tertiary)"
  semantic-warning: "var(--tier0-warning-color)"
  semantic-warning-soft: "var(--tier0-warning-tertiary)"
  semantic-info: "var(--state-info-fg)"
  semantic-info-soft: "var(--state-info-bg)"

typography:
  display:
    fontFamily: "var(--font-display-sans)"
    fontSize: "var(--tier0-text-display-size)"
    fontWeight: "var(--tier0-text-display-weight)"
    lineHeight: "var(--tier0-text-display-line)"
    letterSpacing: 0
  heading-lg:
    fontFamily: "var(--font-display-sans)"
    fontSize: "var(--tier0-text-heading-lg-size)"
    fontWeight: "var(--tier0-text-heading-lg-weight)"
    lineHeight: "var(--tier0-text-heading-lg-line)"
    letterSpacing: 0
  heading-md:
    fontFamily: "var(--font-display-sans)"
    fontSize: "var(--tier0-text-heading-md-size)"
    fontWeight: "var(--tier0-text-heading-md-weight)"
    lineHeight: "var(--tier0-text-heading-md-line)"
    letterSpacing: 0
  heading-sm:
    fontFamily: "var(--font-app-sans)"
    fontSize: "var(--tier0-text-heading-sm-size)"
    fontWeight: "var(--tier0-text-heading-sm-weight)"
    lineHeight: "var(--tier0-text-heading-sm-line)"
    letterSpacing: 0
  body:
    fontFamily: "var(--font-app-sans)"
    fontSize: "var(--tier0-text-body-size)"
    fontWeight: "var(--tier0-text-body-weight)"
    lineHeight: "var(--tier0-text-body-line)"
    letterSpacing: 0
  body-lg:
    fontFamily: "var(--font-app-sans)"
    fontSize: "var(--tier0-text-body-lg-size)"
    fontWeight: "var(--tier0-text-body-lg-weight)"
    lineHeight: "var(--tier0-text-body-lg-line)"
    letterSpacing: 0
  label:
    fontFamily: "var(--font-app-sans)"
    fontSize: "var(--tier0-text-label-size)"
    fontWeight: "var(--tier0-text-label-weight)"
    lineHeight: "var(--tier0-text-label-line)"
    letterSpacing: 0
  caption:
    fontFamily: "var(--font-app-sans)"
    fontSize: "var(--tier0-text-caption-size)"
    fontWeight: "var(--tier0-text-caption-weight)"
    lineHeight: "var(--tier0-text-caption-line)"
    letterSpacing: 0
  mono:
    fontFamily: "var(--font-geist-mono)"
    fontSize: "var(--tier0-text-mono-size)"
    fontWeight: "var(--tier0-text-mono-weight)"
    lineHeight: "var(--tier0-text-mono-line)"
    letterSpacing: 0

rounded:
  none: 0
  xs: "var(--tier0-radius-xs)"
  sm: "var(--tier0-radius-sm)"
  md: "var(--tier0-radius-md)"
  lg: "var(--tier0-radius-lg)"
  xl: "var(--tier0-radius-xl)"
  panel: "var(--tier0-panel-radius)"
  pill: "var(--tier0-radius-pill)"
  full: "var(--tier0-radius-pill)"

shadow:
  sm: "var(--shadow-sm)"

spacing:
  xxs: "var(--tier0-space-xxs)"
  xs: "var(--tier0-space-xs)"
  sm: "var(--tier0-space-sm)"
  md: "var(--tier0-space-md)"
  lg: "var(--tier0-space-lg)"
  xl: "var(--tier0-space-xl)"
  xxl: "var(--tier0-space-xxl)"
  section: "var(--tier0-space-section)"

# The recipes below are implemented as scaffold primitives in
# src/components/ui/ (Button variants, StatusBadge≈tag-status, Card≈panel,
# PageHeader, StatusFilterChips, RiskBanner, EmptyState, StatCard,
# ChatThread / ChatMessage / ChatComposer / StreamText /
# ChatPanel / ChatDock / ChatLauncher /
# ChatHistorySelect / ChatToolCall / ChatMetricCard / ChatActionPanel) and
# src/components/forms/FileUpload — compose
# those instead of re-deriving styles from this file. Usage rules:
# - identifiers (doc/lot/location codes) render in font-mono
# - highlight lime is a fill / ring / primary-button color; text accents use brand (≥4.5:1)
# - status = StatusBadge; card accent bar is for a single status object, not a list shell
# - KPI cards stay white. Use a neutral icon tile by default and tint the icon tile for an explicit status tone.
# - exception rows use a left bar (red / amber / graphite) without a nested ring
# - routine work cards stay white
# - StatCard: tabular number, optional icon, measured history and comparison
# - Card headers stay compact, unfilled, no hairline; the pane right of the rail uses --workspace (near-white neutral gray)
# - available where useful: .text-link (inline links), StatCard tone + trend props
components:
  button-highlight:
    backgroundColor: "{colors.highlight-bg-primary}"
    textColor: "{colors.highlight-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    minHeight: "var(--tier0-control-height-md)"
    padding: "0 var(--tier0-space-md)"
  button-primary:
    backgroundColor: "{colors.highlight-bg-primary}"
    textColor: "{colors.highlight-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    minHeight: "var(--tier0-control-height-md)"
    padding: "0 var(--tier0-space-md)"
  button-secondary:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink-secondary}"
    borderColor: "{colors.hairline}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    minHeight: "var(--tier0-control-height-md)"
    padding: "0 var(--tier0-space-md)"
  button-outline:
    backgroundColor: "{colors.canvas-raised}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    minHeight: "var(--tier0-control-height-md)"
    padding: "0 var(--tier0-space-md)"
  button-ghost:
    backgroundColor: transparent
    textColor: "{colors.ink-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    minHeight: "var(--tier0-control-height-md)"
    padding: "0 var(--tier0-space-sm)"
  input:
    backgroundColor: "{colors.input-fill}"
    textColor: "{colors.ink}"
    borderColor: "{colors.input-border}"
    focusColor: "{colors.field-focus}"
    # Enabled fields use the card surface. The border and halo indicate focus.
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    minHeight: "var(--tier0-control-height-md)"
    padding: "0 var(--tier0-space-sm)"
  file-upload:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    borderColor: "{colors.input-border}"
    borderStyle: dashed
    rounded: "{rounded.md}"
    minHeight: "7rem"
    padding: "{spacing.lg}"
  dialog:
    backgroundColor: "{colors.canvas-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xxl}"
  panel:
    backgroundColor: "{colors.canvas-raised}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    boxShadow: "{shadow.sm}"  # raised surfaces carry subtle elevation on the canvas
    rounded: "{rounded.panel}"
    padding: "{spacing.md}"
  table:
    backgroundColor: "{colors.canvas-raised}"
    textColor: "{colors.ink}"
    headerTextColor: "{colors.ink-tertiary}"
    borderColor: "{colors.hairline}"
    hoverBackgroundColor: "{colors.surface-1}"
    selectedBackgroundColor: "{colors.surface-2}"
    rounded: "{rounded.sm}"
  tag-neutral:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.sm}"
  tag-highlight:
    backgroundColor: "{colors.highlight-bg-accent}"
    textColor: "{colors.highlight-foreground}"
    borderColor: "{colors.highlight-bg-primary}"
    rounded: "{rounded.sm}"

layout:
  workspace-container: "full available width"  # Forms/prose may opt into local width limits
  workspace-page-inset: "Shell workspace: 16px on all sides across densities"
  table-actions-column: "table-col-fit"   # trailing action/badge columns shrink to content

motion:
  fast: "var(--tier0-motion-fast)"
  normal: "var(--tier0-motion-base)"
  slow: "var(--tier0-motion-slow)"
---

# Tier0 Frontend Design Contract

`src/styles/globals.css` is the executable source for color, type, spacing,
radius, motion, Tailwind aliases, and safe base styling. The YAML above is its
compact map. Existing primitives under `src/components/**` expose the same
system at point of use; platform-injected Builder guidance may choose concrete
page compositions. Keep this scaffold Skill-name agnostic.

Treat the following layouts as examples. Keep explicit visual choices and
interaction semantics consistent. Choose or invent the composition that best
supports the current task, including custom controls and visualizations when
they improve comprehension, comparison or operation.

## Visual Character

Preserve 4px corners on controls, dialogs and status labels and 8px on grouped panels. Use the existing circular shapes for indicators, switches and avatars. Use a pale gray application sidebar in light mode and charcoal in dark mode. Use a quiet neutral fill for the current destination. Use Tier0 lime sparingly for primary actions and checked controls. Default metric icons share a neutral tint. Give green accents their own saturated colors in each theme. Keep gray for neutral surfaces. Keep meaningful series and status colors legible.

Tier0 is precise, calm, technical enterprise software: readable through long
shifts and on shared terminals without becoming a dark control-room theme.

- Workspace: neutral canvas, raised white surfaces, compact information rhythm.
- Primary actions: signal green (`Button` `primary` and `highlight` — CTA lime
  fill with ink text). Navigation selection: `bg-muted text-foreground` with
  no border or shadow. Progress bars use a solid brand-green fill on a neutral gray track. An explicit
  domain alarm can switch the fill to red.
  Text and icon accents on the canvas: `--tier0-brand` / `text-brand` (≥4.5:1);
  never use `--tier0-highlight`, `--tier0-highlight-text`, or
  `--tier0-highlight-deep` for body or label text on white. Urgency: semantic
  status colors. Give routine readings a white surface and reserve color for meaningful states.
- Station: larger touch targets. Review: evidence-first. Monitor: fixed,
  distance-readable composition.
- Hierarchy comes from typography, borders, restrained surface changes, and
  stable spacing rather than decoration.

Use semantic tokens and Tailwind aliases instead of local color systems.
Enabled controls remain visibly editable on white surfaces. Normal panels use
hairline borders and a subtle `shadow-sm`; overlays may use stronger, restrained
elevation. IDs, lot/document/location
codes, and tabular technical values suit `font-mono` / `tabular-nums`.

## App Icons

App identity icons use a softly dimensional app-store style. Apply these rules
to the app icon asset; navigation and action icons remain simple UI glyphs.

Choose the symbol for the application's core business when generating it. The
512px originals in [src/assets/app-icons](src/assets/app-icons/) cover dispatch,
facilities, production, industrial operations, inventory, automation and power.
Use a matching design or create a new one when another symbol communicates the
task better. Keep its identity stable across pages, themes, and languages.

- Shape: use a rounded-square tile with generous, consistent corner radii.
  Center one recognizable business symbol with balanced padding and visual weight.
- Color: choose one vivid dominant hue, such as orange, blue, or violet. Use
  a restrained light-to-dark gradient within that hue, with a white or pale
  tinted foreground. The app identity hue may differ from the UI's semantic colors.
- Depth: give the symbol gentle tonal shading, a fine edge highlight, and a
  short soft shadow. A few overlapping shapes can suggest cards, boards, or
  messages. Keep the result crisp and shallow, without photorealistic texture,
  exaggerated extrusion, heavy gloss, or a glass panel behind every symbol.
- Meaning: simplify a concrete domain object, such as a helmet, contact card,
  task board, or chat bubble. A familiar object may fill the tile, such as a
  white notepad with a colored header, while retaining the same rounded silhouette.
- Legibility: check the exported icon at 32px and 64px. Preserve the main
  silhouette and foreground/background contrast; remove tiny lettering, dense
  linework, decorative badges, and details that disappear when reduced.

Use the asset dimensions, root/public copy, and registration workflow in
`AGENTS.md` → App Identity and Product Copy.

## Composition

**Avoid unnecessary secondary labels and descriptions. Let the layout do the explaining.**

Use grouping, alignment, spacing, and visual hierarchy before explanatory copy.
Omit subtitles, helper paragraphs, and labels that repeat an already clear
layout. Preserve necessary field/action labels, accessible names, and guidance
about conditions, errors, or consequences.

Choose layout and density from the workflow. Keep the persistent page body
focused on current state, primary work, and useful decisions; secondary detail
can live behind an explicit control or focused tab.

Start with a single task title inside the Shell. Omit extra mastheads, breadcrumb strips, decorative dots and uppercase category labels. Page-wide scope controls can sit beside it. Place
other actions near the content they affect. Wide content owns its scroll region, long values wrap or truncate
intentionally, and interactive pages remain usable at 375px.

Use `page-shell` on the root of every ordinary workspace page. `Shell` fills
all available width beside the sidebar, with no global maximum or centered
container. Production lists, ledgers, quality review, planning and operational
boards use that width by default. `page-shell` owns the responsive page inset:
16px in the Shell at every width. Keep this single inset. Station, review, and monitor layouts keep their purpose-built spacing.

Limit width locally when the content needs it: a simple form can use
`w-full min-w-0 max-w-3xl`, and a long-text block `w-full min-w-0 max-w-prose`.
These are opt-in examples, not limits on every form: multi-column forms and
editable line-item tables may need the full width. Keep the page header and
operational tables outside these local wrappers; use `mx-auto` only when that
specific content benefits from centering. Keep search controls and status/action
columns bounded; let business content columns use the remaining space. Wide
tables and boards retain their own horizontal scroll region.

List pages place tabs, filters, toolbars, tables, and pagination directly on
the page canvas. Do not add an outer decorative card around `MetaListPage`;
use its page inset and internal spacing. Cards remain available for distinct
content groups in other compositions.

### Navigation and cards

Default to the sidebar for multi-module work or more than three visible links. Keep grouped navigation in the sidebar. Use Shell navigation="auto" for a lightweight workflow with up to three visible links. An explicit navigation="top" supports any flat list in the same Shell. Make space for the rail before deciding how many cards or task columns fit. A featured reading can emphasize its label or chart. Keep ordinary metric icons on matching neutral tiles. Preserve the existing corner radii and keep the target and unit available beside progress when they affect the decision.

### Workbench hierarchy

Choose the regions and order that support the task. A queue may start with
the next exception, a review can put evidence beside the decision, and a
monitor can lead with the equipment map. These regions are optional.

1. **Title row** — `PageHeader` with a short scope and relevant actions.
2. **Summary** — `StatCard` in `WorkbenchLayout` `metrics`. Default cards
   stay white; ordinary icons share a neutral tile and muted ink. When a
   card maps 1:1 to a status/tag below
   (`error` / `paused` / `info` / `running`), you can tint the icon tile with that family’s pastel
   wash and use its main color on the icon — do not invent a
   rainbow cycle. The number is the largest type on the tile (32–36px,
   tabular, neutral ink). Period deltas render as a Tag beside the number:
   use green and red for directional changes and graphite for neutral values.
   RiskBanner and exception rows share `--state-*-wash`. Do not put
   filters on StatCards. Only add a `trend` / `spark` when the metric has
   a real series.
3. **Work surface** — one primary `Card` (queue, board, table) plus an
   optional aside, on `--workspace` (near-white neutral gray in light mode).
   Card/Frame headers are compact (`min-h-10`, a little extra top
   padding), unfilled, and have no divider under the title. Nested board tiles sit on a
   gray well (`bg-fill-hover`); each tile is `bg-card`. Exception lists
   (需要关注 / 未确认告警 / 需要处理) keep a plain outer Card — no accent
   bar on the shell — and each row uses `exceptionItemClass` (red / amber /
   graphite left bar, no gray ring). Use `Card variant="frame"` when a
   toolbar-heavy table needs a muted shell around a white inset.

Actions: one primary `Button` per band; row actions stay icon-only or a
single **outline** control on the tile. Card header extras (维保中心 /
全部模具) are outline `sm` buttons, not green underline `TextButton`s.
`TextButton` is only for sparse chrome (toolbar 字段配置 / 排序 / 行高,
in-form "delete field") and in-copy links. Empty, filter-miss and 403
share `EmptyState` (nested cards use `size="sm"`; 403 has no Retry).
Status color lives on tags, chips, and chart series — not on the page
canvas or every card.

The shipped component families are a discoverable toolkit, not a mandatory
screen recipe:

- `ui/`: buttons, status, cards, headers, filters, risk, empty and KPI states.
- `forms/`: field/grid composition, record selection, uploads, line items.
- `overlays/`: dialogs, forms, confirmation, drawers.
- `data/`: asynchronous state and dense-table layout helpers.
- `actions/`: visible basis/impact for recommended, automatic, or bulk changes.

Keep app-specific components local until repetition justifies
`src/components/<domain>/`. Do not create a parallel design system.

## Copy and Motion

Visible copy names work, data, state, action, risk, or consequence. Keep route
explanations, token commentary, and implementation notes out of product UI.
Use one locale per surface unless bilingual output is requested.

Motion clarifies state. On application surfaces, avoid animated ornaments, broad decorative gradients,
background blobs, glass effects, and heavy shadows. Import shared motion through
`@/lib/motion`.

## Review

Remove secondary copy whose absence does not reduce understanding or correct
use. Apply the global interface constraint in [AGENTS.md](AGENTS.md#global-interface-constraint)
to every surface, including cards, forms, dialogs, and empty states.

Check semantic-token use, control affordance, status readability, density,
responsive overflow, text fitting, page-header discipline, and consistency with
the chosen app chrome. Prefer improving primitives or base fallbacks over adding
new global prescriptions for individual layouts.

Toolbar controls read best at a deliberate width. A search field stretched to
fill every pixel of a wide toolbar looks unresolved and drags its placeholder far
from the results it filters; give it a ceiling — `max-w-xs` is a good default —
and let the empty space carry the layout. The build catches known unbounded
control-growth patterns; it does not verify rendered mobile usability. See the
static-check and viewport-review boundaries in [docs/ui-rules.md](docs/ui-rules.md#responsive-layout).

## 通用组件扩充

组件类型与主题独立管理。新增组件沿用本文件及 `src/styles/globals.css` 的主题；启用状态输入框使用白底，浅灰填充保留给禁用状态，不用灰底表示普通可操作控件。参见 [通用组件接入](docs/component-kit.md)。

## 工作区信息层级

布局依任务选择，运行时组件与验收样例共用主题。切换导航位置时保留内容区宽度策略、字号、间距和账户交互。

- 同一页面保留一个主标题。地点、班次和批次放在标题旁。右侧保留主操作，筛选与导出靠近作用的表格。窄屏先显示对象、状态和可执行操作，比较图表排在后面。
- 工作区沿用 `--workspace` 近白中性灰底（亮色 #fdfdfd），`--card` 承载输入、表格和面板。控件圆角 4px，分组面板圆角 8px。沿用各密度的控件高度。
- 常规指标图标用中性色。底色、边框和阴影使用等量 RGB 的中性灰。同组图标统一中性底色。可用 `--tier0-highlight`（#B2ED1D）突出目标环或构成图的首个色块。趋势线使用 `--chart-1`，次系列用 `--chart-2` 蓝色，筛选后颜色跟随分类。状态图按运行、等待、异常和信息语义取色，并保留文字或形状提示。
- 并列分类的第三系列用紫色 `--chart-3`，更多系列按需加入青色、玫红。灰色数据标记表示停用、缺测等明确语义。网格、进度槽和参考线可用中性灰。
- 计量与工序图使用 4px 圆角节点，浅色主题为白底深字、浅绿主节点。供给方向沿绿色直角连线流动，差额用琥珀色虚线。偏好减少动态效果时保留箭头。进度条使用 `--progress-fill` 和 `--progress-track`，告警色仅在有业务阈值时使用。
- 实物模型和轴测图使用中性灰白底图、白底深字标签和亮绿选中标记。布局图可加低对比度点阵，单机图片、照片和检验原图保持干净。

## 二级界面

详情页、抽屉、对话框和预览沿用同一套中性色和状态语义。标题与工具对齐，细线分开标题、可滚动的正文和常驻操作区。常规浮层左右留白 20px，宽表单 24px，手机 16px。透明遮罩保留来源页面的轮廓。窄屏按浮层的可用空间排列字段，宽表自行横向滚动。图片和文档预览沿用当前主题。

## 本地组件体验评审补充（2026-11-03）

- 标题、大号指标及关键内容文字使用中性色；颜色仅用于状态标签、必要的小字及图标。
- 门户和预览画布使用白色或中性灰，禁用灰绿色底色与灰绿色正文。
- 卡片选中状态不得增加描边或边框强调；键盘 focus-visible 指示仍保留。
- 删除重复标题、解释设计实现、无行动价值的说明文字。
- 保持现有组件职责和接口，以参考库的对应组件逐项匹配，避免新增平行组件体系。
- 完整改造后按 ui-skills 走查排版、间距、布局、点击目标、反馈、字号、信息层级及弹层尺寸；发现问题后修复并复查。

## UI acceptance criteria

Operator-facing principles, device baselines (phone, station touch console, desktop,
wall screen) and the delivery checklist live in [docs/operator-ux.md](docs/operator-ux.md).

- Body text, labels and enabled placeholders must have at least 4.5:1 contrast against their actual background in both themes. Test the composited color, including opacity. Enabled placeholders use `--tier0-text-placeholder` (`#707070` light / `#8e8e8e` dark).
- Links and `TextButton` use readable `--tier0-brand` (`#2d7100` light / `#adf22f` dark). Do not use `#73b200` for text on light surfaces (2.6:1). Text-button hover adds underline only — no color shift. Do not use `TextButton` for card headers, banners, or repeating row actions — those are outline buttons.
- Use the theme-aware `--ring` for keyboard focus. Buttons and tabs use a single outline. Text fields and pickers use the field-focus border at 85% and a 3px field-halo (26% lime in light mode, 20% in dark mode). Validation takes precedence. Only line-style content tabs use an underline. Shell links use the same neutral selection fill in both navigation positions.
- Keep press feedback short. Use the shared sliding marker for single-choice groups. Honor reduced motion and expose actions on touch without requiring hover.
- On phones and touch screens (`max-width: 639px`, `pointer: coarse`) keep body and input text at least 16px. A panel title defaults to 17px semibold and small actions use `--tier0-action-text-sm` (14px medium). Preserve 44px touch targets and 48px primary actions. Keep small action text independent of input sizing.
- Use `SidebarRail` for the application sidebar, including the collapsed rail, mobile drawer and account strip. In light mode, use a #fafafa rail, #f4f4f5 selection, dark current label and neutral icons. Dark mode keeps the charcoal rail and lime current icon. Top navigation follows the workspace theme. Keep the current destination free of decorative stripes. Nested child links (only when a group of 3+ related destinations is justified) use a short, light vertical guide line instead of a second icon. Do not nest one or two items under a folder. The account strip role line is title case, not all caps.
- Same-row form controls and buttons use matching size tokens: sm 32px, md 36px, lg 40px.
- Sorting supports selecting, changing direction, deleting and reordering using both pointer and keyboard. At 375px, field labels must retain a readable width.
- Use `CheckboxIndicator` across forms, grids and multi-select options. Checked and mixed states use `--tier0-highlight` with a dark check or minus. Disabled squares are neutral. Row selection has its own neutral fill.
- Empty role sets hide the sidebar role line entirely; keep the account avatar and name, without `未分配角色`, `No role assigned`, or role-loading placeholders.
