import { LocaleContext } from "@/lib/locale";
import { ViewToggle } from "@/components/ui/toolbar-controls";
import { Segmented } from "@/components/kit/ui/segmented";
import { RecordSelect } from "@/components/forms/record-select";
import { lazy, Suspense, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  ChartNoAxesCombined,
  ChartPie,
  FilePenLine,
  Network,
  Workflow,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  Bell,
  Boxes,
  Columns2,
  Gauge,
  Layers,
  MessageSquare,
  MousePointer2,
  PanelsTopLeft,
  PencilLine,
  SquareStack,
  Table2,
  Menu,
  Monitor,
  Moon,
  RotateCw,
  Search,
  Smartphone,
  Sun,
  Tablet,
  X,
} from "lucide-react";
import catalog from "./integrated-catalog.json";
import scaffoldIndex from "./scaffold-index.json";
import {
  applyGalleryPrefs,
  categoryLabel,
  itemTitle,
  readTheme,
  syncFrameTheme,
  t,
  type GalleryLocale,
  type GalleryTheme,
} from "./i18n";
import "./gallery.css";

type SampleMeta = {
  name: string;
  label: string;
  engine: string;
  group?: string;
  importPath?: string;
  exportName?: string;
  source?: string;
};
type Item = {
  name: string;
  label: string;
  category: string;
  layer: string;
  detail?: string;
  reason?: string;
  samples: SampleMeta[];
  origin?: string;
};

const portalCatalog = catalog as Item[];
const sourceCatalog = scaffoldIndex.items as Item[];

const ai = portalCatalog.find(item => item.name === "InAppAI")!;
const aiGroups = [...new Set(ai.samples.flatMap(sample => sample.group ? [sample.group] : []))];
const analysisIcons: Record<string, typeof LayoutGrid> = {
  SeatDashboard: ChartPie, MetricPanels: ChartColumn, EnergyOverview: Network,
  ChartStates: ChartNoAxesCombined, MeterTopologyInitial: Workflow, MeterTopologyRevised: FilePenLine,
};
const componentCategories = [
  "通用",
  "布局",
  "导航",
  "数据录入",
  "数据展示",
  "反馈",
  ai.category,
  "高级组件",
  "重型组件",
];
const isComponent = (item: Item) => item.layer === "base" || item.layer === "extension";
const matches = (item: Item, key: string) => {
  if (key === "all") return isComponent(item);
  if (componentCategories.includes(key)) return isComponent(item) && item.category === key;
  return item.layer === key;
};
/**
 * One catalog: the portal entries (with written descriptions), plus anything
 * the source index adds. A source row whose samples the portal already shows is
 * the same component under another id — its missing samples join that portal
 * entry instead of becoming a duplicate card (whose description would only be
 * import paths). Truly new source rows are kept as their own cards.
 */
const mergedCatalog = (() => {
  const items = portalCatalog.map((item) => ({ ...item, samples: [...item.samples] }));
  const owner = new Map<string, Item>();
  for (const item of items) for (const sample of item.samples) if (!owner.has(sample.name)) owner.set(sample.name, item);
  const known = new Set(items.map((item) => item.name));
  const extras: Item[] = [];
  for (const source of sourceCatalog) {
    if (known.has(source.name)) continue;
    const host = source.samples.map((sample) => owner.get(sample.name)).find(Boolean);
    if (!host) {
      extras.push(source);
      continue;
    }
    for (const sample of source.samples) {
      if (owner.has(sample.name)) continue;
      host.samples.push(sample);
      owner.set(sample.name, host);
    }
  }
  return [...items, ...extras].map((item) => ({
    ...item,
    samples: item.samples.filter((sample, index, all) => all.findIndex((entry) => entry.name === sample.name) === index),
  }));
})();
const navGroupKeys = [
  { id: "review" as const, keys: ["business"] },
  { id: "components" as const, keys: ["all", ...componentCategories] },
];
const categoryIcons: Record<string, typeof LayoutGrid> = {
  all: LayoutGrid, business: Gauge, 通用: Boxes, 布局: Columns2, 导航: MousePointer2,
  数据录入: PencilLine, 数据展示: Table2, 反馈: Bell, [ai.category]: MessageSquare,
  高级组件: Layers, 重型组件: SquareStack,
};

const params = new URLSearchParams(location.search);
const sampleName = params.get("sample");
const Sample = lazy(async () => ({ default: (await import("./samples")).Sample }));
function readGalleryLocation() {
  const search = new URLSearchParams(location.search);
  const item = search.get("item");
  const scene = search.get("scene");
  // Older links address individual chat components or the previous category.
  const requested = search.get("view") ?? "all";
  const view = requested === "流式问答" ? ai.category : requested;
  const query = search.get("q") ?? "";
  const selected = mergedCatalog.find(entry =>
    entry.name === item ||
    (entry.name === ai.name && view === ai.category && !item && !query) ||
    ((entry.layer === "business" || entry.name === ai.name) &&
      entry.samples.some(s => s.name === item || (s.exportName && s.exportName === item)))
  ) ?? null;
  const valid = view === "business" || view === "all" || componentCategories.includes(view);
  const filter = valid && (!selected || matches(selected, view)) ? view :
    selected?.layer === "business" ? "business" : "all";
  const sample = scene ?? item;
  const scenario = Math.max(0, selected?.samples.findIndex(s =>
    s.name === sample || (!!s.exportName && s.exportName === sample)) ?? 0);
  return { filter, query, selected, scenario };
}

(() => {
  const theme = params.get("theme");
  if (theme === "dark" || theme === "light") {
    document.documentElement.classList.toggle("dark", theme === "dark");
  } else if (!sampleName) {
    applyGalleryPrefs("zh-CN", readTheme());
  }
})();

function sampleUrl(s: SampleMeta, theme: GalleryTheme) {
  if (s.engine === "industrial") return `industrial.html?v=4.3&theme=${theme}#${s.source}`;
  const base =
    s.engine === "original"
      ? `?sample=${encodeURIComponent(s.name)}`
      : `preview.html?sample=${encodeURIComponent(s.name)}`;
  const joiner = base.includes("?") ? "&" : "?";
  return `${base}${joiner}theme=${theme}`;
}

function centerThumb(frame: HTMLIFrameElement, scene: boolean, theme: GalleryTheme) {
  syncFrameTheme(frame, theme);
  const doc = frame.contentDocument;
  if (!doc?.head || scene) return;
  if (doc.getElementById("doc-thumb-center")) return;
  const style = doc.createElement("style");
  style.id = "doc-thumb-center";
  style.textContent =
    "html,body{overflow:hidden!important}body,.sample-body{background:var(--workspace)!important}.sample-body{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:12px;padding:22px}.sample-body>*{max-width:100%;margin:0}.demo-stack,.sample-body>[data-slot=risk-banner]{width:100%}.demo-row{justify-content:center}#root:has(>.mx-auto){min-height:100vh;display:grid;align-items:center}.demo-stack>*{max-width:100%}.demo-status,.sample-body>.caption{display:none}";
  doc.head.appendChild(style);
}

// A sample can advance to another saved revision in place. Preserve its DOM until
// the user explicitly reloads or selects another scenario from the toolbar.
function ScenarioFrame({ sample, theme, title, width, onRevision }: {
  sample: SampleMeta; theme: GalleryTheme; title: string; width: string;
  onRevision: (name: string) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [src] = useState(() => sampleUrl(sample, theme));
  useEffect(() => {
    if (sample.name.startsWith("Scene")) {
      frame.current?.contentWindow?.postMessage({ type: "gallery-open-view", sample: sample.name }, location.origin);
    }
  }, [sample.name]);
  useEffect(() => {
    if (frame.current) syncFrameTheme(frame.current, theme);
  }, [theme]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin === location.origin && event.source === frame.current?.contentWindow &&
          event.data?.type === "gallery-sample-revision" && typeof event.data.sample === "string") {
        onRevision(event.data.sample);
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [onRevision]);
  return <iframe ref={frame} title={title} style={{ width }} src={src}
    onLoad={event => syncFrameTheme(event.currentTarget, theme)} />;
}

// Render the actual component at its natural breakpoint. Keep long workspaces
// on desktop, and give small controls enough scale to remain legible.
const previewWidths: Record<string, number> = {
  ResourceSchedule: 990, ResponsivePage: 950, RiskBanner: 630, PageHeader: 790, CollapseSection: 670,
  Shell: 1280, SeatDashboard: 1240, EquipmentMap: 1240, EquipmentBoard: 1240,
  MetaListPage: 1240, WorkbenchLayout: 1100, DualAxisChart: 920, MetaForm: 960,
  DataGrid: 980, DetailTable: 1040, StatCard: 810, MeterTopologyInitial: 655,
  ImageUpload: 680, Card: 640, MobileCard: 620, Button: 480, FieldTypeIcon: 306, Avatar: 326, Switch: 354, HighlightText: 358, Badge: 340, Tag: 390, Spin: 300, Drawer: 940, Dialog: 730,
  ChatThread: 940, ChatPanel: 680, ChatDock: 1100, ChatMessage: 940,
  InteractionStates: 1080, InspectionImage: 820, EquipmentMedia: 800,
  RecordSummary: 720, AdvancedFilter: 960, ViewTabs: 960, SearchPanel: 880,
  CustomFieldForm: 850, PrintDialog: 1100, ImportDialog: 930, ReferencePicker: 1100,
  ExpressionEditorDialog: 1080, FilePreview: 940, ImpactPreviewDialog: 860,
};

function Thumb({ item, theme }: { item: Item; theme: GalleryTheme }) {
  const sample = item.samples[0];
  const scene = item.layer === "business";
  const width = scene ? 1360 : previewWidths[sample?.name] ?? 510;
  const well = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [src] = useState(() => sample ? sampleUrl(sample, theme).replace(/#|$/, part => "&thumb=1" + part) : "");
  // Native lazy loading keeps each frame mounted while it scrolls out and back.
  // Scale the measured first surface once fonts, images and async samples settle.
  useLayoutEffect(() => {
    const target = well.current;
    const child = frame.current;
    if (!target || !child) return;
    let pending = 0;
    const resize = () => {
      if (!target.clientWidth) return;
      const scale = target.clientWidth / width;
      const viewport = Math.ceil(target.clientHeight / scale);
      const content = child.contentDocument?.getElementById("root");
      const height = Math.max(viewport, Math.min(content?.offsetHeight ?? 0, Math.ceil(viewport * 1.45)));
      child.style.height = height + "px";
      child.style.transform = "translateX(-50%) scale(" + Math.min(scale, target.clientHeight / height) + ")";
    };
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(resize);
    });
    function followContent() {
      const root = child?.contentDocument?.getElementById("root");
      if (root && !scene) observer.observe(root);
      resize();
    }
    observer.observe(target);
    child.addEventListener("load", followContent);
    followContent();
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
      child.removeEventListener("load", followContent);
    };
  }, [scene, width]);

  return (
    <div ref={well} className="doc-thumb" aria-hidden="true" inert>
      {src && (
        <iframe
          ref={frame}
          loading="lazy"
          title=""
          tabIndex={-1}
          style={{width}}
          src={src}
          onLoad={event => centerThumb(event.currentTarget, scene, theme)}
        />
      )}
    </div>
  );
}

function Gallery() {
  const locale: GalleryLocale = "zh-CN";
  const [theme, setTheme] = useState<GalleryTheme>(() => {
    const requested = params.get("theme");
    return requested === "dark" || requested === "light" ? requested : readTheme();
  });
  const [route, setRoute] = useState(readGalleryLocation);
  const { filter, query, selected, scenario } = route;
  const detailOpen = selected !== null;
  const isAI = selected?.name === ai.name;
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const returnCard = useRef<string | null>(null);
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());
  const detailBack = useRef<HTMLButtonElement>(null);
  const wasDetailOpen = useRef(detailOpen);
  const navInput = useRef<HTMLInputElement>(null);
  const [device, setDevice] = useState<string>("100%");
  const [revision, setRevision] = useState(0);
  const [navigationOpen, setNavigationOpen] = useState(false);

  const copy = t(locale);
  const devices = [
    { width: "100%", label: copy.desktop, icon: Monitor },
    { width: "768px", label: copy.tablet, icon: Tablet },
    { width: "375px", label: copy.phone, icon: Smartphone },
  ] as const;

  useEffect(() => {
    applyGalleryPrefs(locale, theme);
  }, [theme]);

  // Keep shared links and restored history entries in sync without reloading the preview.
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.get("theme") === theme) return;
    url.searchParams.set("theme", theme);
    history.replaceState(history.state, "", url);
  }, [theme, route]);

  const keyword = query.trim().toLowerCase();
  const searchResults = useMemo(
    () => mergedCatalog.filter((item) =>
      [item.label, item.name, item.category, item.detail, item.name === ai.name ? "流式问答" : "",
       ...item.samples.flatMap((sample) => [sample.name, sample.label, sample.group, sample.exportName])]
        .some((text) => text?.toLowerCase().includes(keyword)),
    ),
    [keyword],
  );
  const filtered = searchResults.filter((item) => matches(item, filter));

  const siblings = filtered;
  const index = selected ? siblings.findIndex(item => item.name === selected.name) : -1;
  const inspect = selected?.layer === "business" ||
    ["Shell", "MetricPanels", "Layout", "SvgCanvas", "EquipmentMap", "EquipmentBoard"].includes(selected?.name ?? "");
  const current = selected?.samples[scenario] ?? selected?.samples[0];
  const scenarios = selected?.samples.filter(sample => !isAI || sample.group === current?.group) ?? [];
  const backTo = filter === ai.category && !query ? "all" : filter;

  // One history entry per category/list and one for its detail. Cycling siblings
  // replaces the detail, so Back always returns to the same filtered list.
  function visit(changes: Record<string, string | null>, mode: "push" | "replace" | "detail", keepMenu = false) {
    const url = new URL(location.href);
    for (const [key, value] of Object.entries(changes)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (!keepMenu) setNavigationOpen(false);
    if (url.href === location.href) return;
    if (mode === "replace") {
      const galleryY = keepMenu || !("item" in changes) ? window.scrollY : 0;
      history.replaceState({ ...history.state, galleryY }, "", url);
    } else {
      history.replaceState({ ...history.state, galleryY: window.scrollY }, "");
      history.pushState({ galleryDetail: mode === "detail", galleryY: 0 }, "", url);
    }
    setRoute(readGalleryLocation());
  }

  function closeDetail() {
    if (!selected) return;
    // A restored tab may have the detail flag but no live list to return to.
    if (history.state?.galleryDetail && returnCard.current) {
      history.back();
    } else {
      visit({ item: null, scene: null, view: backTo === "all" ? null : backTo }, "replace");
    }
  }
  function open(item: Item | undefined) {
    if (!item) return;
    if (!selected) returnCard.current = item.name;
    const match = item.name === ai.name && keyword
      ? item.samples.find(s => [s.name, s.label, s.exportName].some(v => v?.toLowerCase() === keyword))
        ?? item.samples.find(s => [s.name, s.label, s.group].some(v => v?.toLowerCase().includes(keyword)))
      : undefined;
    visit({ item: item.name, scene: match?.name ?? null }, selected ? "replace" : "detail");
  }
  function selectScenario(name: string | undefined) {
    if (name && selected?.samples.some(sample => sample.name === name)) visit({ scene: name }, "replace");
  }
  function closeNavigation() {
    setNavigationOpen(false);
    menuTrigger.current?.focus();
  }

  function choose(key: string) {
    if (navigationOpen) closeNavigation();
    if (key === ai.category && !query && isAI) return;
    if (selected && filter === key && !(isAI && key === "all")) {
      setNavigationOpen(false);
      closeDetail();
      return;
    }
    visit({ view: key === "all" ? null : key, item: null, scene: null, q: null }, "push");
  }

  useLayoutEffect(() => {
    // Move keyboard focus on a gallery transition, not on a direct preview load.
    if (wasDetailOpen.current === detailOpen) return;
    wasDetailOpen.current = detailOpen;
    if (detailOpen) detailBack.current?.focus({ preventScroll: true });
    else if (returnCard.current) {
      if (document.activeElement !== navInput.current) {
        cardRefs.current.get(returnCard.current)?.focus({ preventScroll: true });
      }
      returnCard.current = null;
    }
  }, [detailOpen]);

  useLayoutEffect(() => {
    window.scrollTo({ top: history.state?.galleryY ?? 0, behavior: "instant" });
  }, [route]);
  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    function restore() {
      setNavigationOpen(false);
      setRoute(readGalleryLocation());
    }
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener("popstate", restore);
      history.scrollRestoration = previous;
    };
  }, []);
  const dismissDetail = useEffectEvent(closeDetail);
  useEffect(() => {
    if (navigationOpen) navInput.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing) return;
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest("input,textarea,select,[role=combobox],[role=dialog],[role=menu]"))) return;
        const search = navInput.current;
        if (search && search.offsetWidth && search.getBoundingClientRect().right > 0) {
          e.preventDefault();
          search.focus();
          search.select();
        }
        return;
      }
      if (e.key !== "Escape") return;
      if (navigationOpen) {
        closeNavigation();
      } else dismissDetail();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigationOpen]);

  /** Total before applying the text search. */
  const totalCount = mergedCatalog.filter((item) => matches(item, filter)).length;

  const nav = (
    <aside id="doc-nav" className={`doc-nav${navigationOpen ? " is-open" : ""}`}>
      <div className="doc-nav-panel">
        <button type="button" className="doc-switch" onClick={() => choose("all")}>
          <span className="doc-switch-icon">
            <LayoutGrid size={16} />
          </span>
          <span className="doc-switch-text">{copy.portal}</span>
          <span className="doc-switch-count">
            {mergedCatalog.filter(isComponent).length}
          </span>
        </button>
        <label className="doc-filter">
          <Search size={14} aria-hidden="true" />
          <input
            aria-label={copy.filterNav}
            aria-keyshortcuts="/"
            placeholder={copy.filterPlaceholder}
            ref={navInput}
            value={query}
            onChange={(event) => {
              visit({ item: null, scene: null, q: event.target.value, view: backTo === "all" ? null : backTo }, selected ? "push" : "replace", true);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Escape" && query) {
                event.preventDefault();
                visit({ q: null }, "replace", true);
              } else if (event.key === "Enter") {
                // Focus moves to the Back button on mount. Suppress the native click there.
                event.preventDefault();
                if (keyword && filtered.length) {
                  const exact = filtered.find(item => [item.name, item.label].some(text => text.toLowerCase() === keyword));
                  open(exact ?? filtered[0]);
                } else if (navigationOpen) closeNavigation();
              }
            }}
          />
          {!query && <kbd aria-hidden="true">/</kbd>}
        </label>
        <nav aria-label={copy.components} className="doc-nav-scroll">
          {navGroupKeys.map((group) => {
            const keys = group.keys.filter((key) =>
              !keyword || categoryLabel(locale, key).toLowerCase().includes(keyword) ||
              searchResults.some((item) => matches(item, key)),
            );
            if (!keys.length) return null;
            return (
              <div key={group.id} className="doc-nav-group">
                <p>{group.id === "review" ? copy.review : copy.components}</p>
                {keys.map((key) => {
                  const CategoryIcon = categoryIcons[key] ?? PanelsTopLeft;
                  const count = mergedCatalog.filter((item) => matches(item, key)).length;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-current={(isAI ? ai.category : filter) === key ? "page" : undefined}
                      onClick={() => choose(key)}
                    >
                      <span className="doc-nav-label">
                        <CategoryIcon size={16} aria-hidden="true" />
                        {categoryLabel(locale, key)}
                      </span>
                      {key === ai.category ? <small>{ai.samples.length} 场景</small> : <small>{count}</small>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="doc-prefs" role="group" aria-label={copy.appearance}>
          <div className="doc-prefs-seg doc-prefs-theme" role="group" aria-label={copy.appearance}>
            <button
              type="button"
              aria-pressed={theme === "light"}
              onClick={() => setTheme("light")}
            >
              <Sun size={13} aria-hidden="true" />
              {copy.light}
            </button>
            <button
              type="button"
              aria-pressed={theme === "dark"}
              onClick={() => setTheme("dark")}
            >
              <Moon size={13} aria-hidden="true" />
              {copy.dark}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );

  const title = categoryLabel(
    locale,
    filter === "all" ? "all" : filter === "business" ? "business" : filter,
  );
  const pageTitle =
    filter === "all" ? copy.titleComponents : title;

  return (
    <div className={inspect ? "doc doc-inspect" : "doc"}>
      <header className="doc-mobile-bar">
        <strong>{copy.portal}</strong>
        <button
          type="button"
          ref={menuTrigger}
          aria-label={navigationOpen ? copy.closeNav : copy.openNav}
          aria-expanded={navigationOpen}
          aria-controls="doc-nav"
          onClick={() => setNavigationOpen((v) => !v)}
        >
          {navigationOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </header>
      {nav}

      <main className={filter === "business" || inspect ? "doc-main doc-business" : "doc-main"}>
        {selected ? (
          <article className="doc-detail" key={selected.name}>
            <button type="button" className="doc-back" ref={detailBack} onClick={closeDetail}>
              <ArrowLeft size={15} />
              {copy.back} {categoryLabel(locale, backTo)}
            </button>
            {inspect ? <h1>{itemTitle(locale, selected)}</h1> : (
              <div className="doc-component-heading">
                <h1>{itemTitle(locale, selected)}</h1>
                <code className="doc-name">{isAI ? current?.exportName ?? current?.name : selected.name}</code>
              </div>
            )}
            {!inspect && !isAI && selected.detail && <p className="doc-lead">{selected.detail}</p>}
            {isAI && (
              <Segmented aria-label="AI 组件分组" className="doc-ai-groups"
                options={aiGroups} value={current?.group}
                onChange={group => selectScenario(ai.samples.find(s => s.group === group)?.name)}
              />
            )}

            <div className="doc-toolbar">
              {selected.samples.length > 1 ? (
                <div className="doc-scenario">
                  <RecordSelect
                    aria-label={copy.scenario}
                    value={current?.name}
                    placeholder=""
                    onChange={(event) => selectScenario(event.target.value)}
                    options={scenarios.map((s) => {
                      const Icon = selected.name === "MetricPanels" ? analysisIcons[s.name] : null;
                      return {
                        value: s.name,
                        label: s.label,
                        group: isAI ? undefined : s.group,
                        icon: Icon ? <Icon /> : undefined,
                      };
                    })}
                  />
                </div>
              ) : null}
              {current && (
                <a className="doc-standalone" href={sampleUrl(current, theme)} target="_blank" rel="noopener noreferrer">
                  独立预览 <ExternalLink size={15} />
                </a>
              )}
              <div className="doc-toolbar-end">
                {inspect && (
                  <div className="doc-group">
                    <button type="button" title={theme === "dark" ? copy.light : copy.dark}
                      aria-label={theme === "dark" ? copy.light : copy.dark}
                      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                      {theme === "dark" ? <Sun size={16}/> : <Moon size={16}/>}
                    </button>
                  </div>
                )}
                <ViewToggle
                  className="doc-devices"
                  label={copy.viewport}
                  items={devices.map(({ width, label, icon: Icon }) => ({ value: width, label, icon: <Icon size={16} /> }))}
                  value={device}
                  onChange={setDevice}
                />
                <div className="doc-group">
                  <button
                    type="button"
                    title={copy.reload}
                    aria-label={copy.reload}
                    onClick={() => setRevision((r) => r + 1)}
                  >
                    <RotateCw size={16} />
                  </button>
                </div>
                {siblings.length > 1 && <div className="doc-group">
                  <button
                    type="button"
                    title={copy.prev}
                    aria-label={copy.prev}
                    disabled={index <= 0}
                    onClick={() => open(siblings[index - 1])}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    title={copy.next}
                    aria-label={copy.next}
                    disabled={index < 0 || index >= siblings.length - 1}
                    onClick={() => open(siblings[index + 1])}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>}
              </div>
            </div>

            <div className="doc-stage" data-preview={current?.name} data-viewport={device}>
              {current && <ScenarioFrame
                key={`${selected.layer === "business" ? selected.name : current.name}-${revision}`}
                title={`${itemTitle(locale, selected)} ${copy.preview}`}
                width={device} sample={current} theme={theme} onRevision={selectScenario}
              />}
            </div>

            {current?.importPath ? (
              <pre className="doc-import">
                <code>{`import { ${current.exportName ?? current.name} } from '${current.importPath}';`}</code>
                {current.source ? <span className="doc-source-path">{current.source}</span> : null}
              </pre>
            ) : null}
          </article>
        ) : (
          <>
            <div className="doc-list-heading">
              <h1>{pageTitle}</h1>
              <span className="doc-showing" aria-live="polite">{keyword ? filtered.length + " / " + totalCount : totalCount} {filter === "business" ? "组" : "个组件"}</span>
            </div>

            {filtered.length ? (
              <div className={filter === "business" ? "doc-grid doc-business-grid" : "doc-grid"}>
                {filtered.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    className="doc-card"
                    ref={(node) => {
                      if (node) cardRefs.current.set(item.name, node);
                      else cardRefs.current.delete(item.name);
                    }}
                    onClick={() => open(item)}
                  >
                    <Thumb item={item} theme={theme} />
                    <span className="doc-card-body">
                      <span className="doc-card-title">
                        <strong>{itemTitle(locale, item)}</strong>
                        {filter === "all" && isComponent(item) && item.label !== item.category && (
                          <span className="doc-cat">{categoryLabel(locale, item.category)}</span>
                        )}
                      </span>
                      <span className="doc-card-desc">
                        {item.detail && locale === "zh-CN" ? item.detail : item.name}
                      </span>
                      <span className="doc-card-foot">
                        <span>
                          <b>{item.samples.length}</b> {item.layer === "business" ? "个工作视图" : copy.scenesUnit}
                        </span>
                        <span className="doc-card-go">
                          {copy.preview} <ArrowRight size={14} />
                        </span>
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="doc-empty">
                <p>{copy.empty}</p>
                {query && (
                  <button type="button" className="doc-clear" onClick={() => visit({ q: null }, "replace")}>
                    清除搜索
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </main>
      {navigationOpen ? (
        <button
          type="button"
          aria-label={copy.closeScrim}
          tabIndex={-1}
          className="doc-scrim"
          onClick={closeNavigation}
        />
      ) : null}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <LocaleContext.Provider value="zh-CN">
    {sampleName ? (
      <Suspense fallback={<div role="status" aria-label="正在加载预览" />}>
        <Sample name={sampleName} />
      </Suspense>
    ) : <Gallery />}
  </LocaleContext.Provider>,
);
