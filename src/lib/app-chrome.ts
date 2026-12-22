import APP_LANGUAGE from "#app-language";
import PLATFORM_APP_NAME from "#app-name";

export type AppChrome =
  | "workspace"
  | "station"
  | "review"
  | "monitor"
  | "auth";

type ChromeRouteRule = {
  chrome: AppChrome;
  prefix: `/${string}`;
};

export const APP_PRIMARY_CHROME: AppChrome = "workspace";
export const APP_HOME_ROUTE = "/";
/** A product decision, independent of the operator's OS or last preview. */
export const APP_THEME: "light" | "dark" = "light";

/**
 * The App name when the platform has not written one: Builder Preview, local
 * runs and a build without the platform's meta.json. A deployed or exported
 * App shows the name kept on the platform instead, in the App's current
 * language (`appNameFor`, `useAppName()`); rename it there with
 * `update_app_info`, in every supported locale. Generated apps MUST replace
 * this default with the real business app name in APP_DEFAULT_LOCALE (see
 * AGENTS.md). Keep it short: it renders on at most two lines in the sidebar,
 * so aim for one or two words plus an optional qualifier (e.g. "研发仓 WMS",
 * "Supplier Portal").
 */
export const APP_NAME = "Manufacturing App";

/**
 * Brand icon shown in the sidebar / station brand mark — a public image asset
 * path (rendered as a square `<img>`). This is the ONE place the in-app icon is
 * defined. It MUST be the SAME image the platform shows in its app list / detail
 * header: generated apps design a square icon, save it under `public/`, point
 * APP_ICON here, AND upload the same file to the platform via the
 * `update_app_info` tool (`icon_path`). Do both together — see AGENTS.md
 * "Branding". The default below is a neutral placeholder.
 */
export const APP_ICON = "/app-icon.png";

/**
 * Product languages, declared ONCE in `[i18n]` of artifact.toml and read at
 * build time (`#app-language`, scripts/app-language.mjs). Change them there,
 * never here; the platform reads the same table for the package meta.json.
 * Tags are language-REGION: "en-US", "zh-CN".
 *
 * - APP_SUPPORTED_LOCALES: the languages every copy table and every role name
 *   is written in. Adding one means adding its column to UI_COPY, to every
 *   `defineCopy` table and to `role_name_i18n` in roles.json; `defineCopy` and
 *   the build's contract tests report what misses it.
 * - APP_DEFAULT_LOCALE: the product language. The first screen renders in it,
 *   and it stays when the App is opened outside the platform, when the
 *   platform has not sent a language, or when the platform language is not
 *   supported.
 *
 * Inside the platform the App always follows the platform language.
 */
export const APP_SUPPORTED_LOCALES: readonly string[] = APP_LANGUAGE.supportedLocales;
/** One of APP_SUPPORTED_LOCALES. */
export type AppLocale = string;
export const APP_DEFAULT_LOCALE: AppLocale = APP_LANGUAGE.defaultLocale;

/**
 * The App locale for a platform language tag (`zh-cn`, `en`, `ja`, …): the
 * supported locale with the same tag ignoring case, else the first one with
 * the same primary language (`zh-tw` → `zh-CN`), else APP_DEFAULT_LOCALE.
 */
export function resolveAppLocale(platformLanguage: string | undefined): AppLocale {
  return matchLocale(platformLanguage, APP_SUPPORTED_LOCALES, APP_DEFAULT_LOCALE);
}

/** The platform's App name as `#app-name` provides it (scripts/app-name.mjs). */
export type PlatformAppName = typeof PLATFORM_APP_NAME;

/**
 * The App name in `locale`: the platform's name in that locale, else in the
 * default locale, else its default-language `name`, else APP_NAME. `locale`
 * is already one of APP_SUPPORTED_LOCALES (`resolveAppLocale`), and the
 * platform writes names only for those, so there is no further matching.
 */
export function pickAppName(platform: PlatformAppName, locale: AppLocale, defaultLocale: AppLocale): string {
  return platform.nameI18n[locale] || platform.nameI18n[defaultLocale] || platform.name || APP_NAME;
}

/**
 * The App name in `locale`, for the sidebar brand, layout titles and the
 * browser tab. Components use `useAppName()` from `@/lib/locale`.
 */
export function appNameFor(locale: AppLocale): string {
  return pickAppName(PLATFORM_APP_NAME, locale, APP_DEFAULT_LOCALE);
}

/** `resolveAppLocale` for any locale list and fallback. */
export function matchLocale(
  language: string | undefined,
  supported: readonly string[],
  fallback: string,
): string {
  if (!language) return fallback;
  const wanted = language.toLowerCase();
  const primary = wanted.split("-")[0];
  return (
    supported.find((locale) => locale.toLowerCase() === wanted) ??
    supported.find((locale) => locale.toLowerCase().split("-")[0] === primary) ??
    fallback
  );
}

/** Values for `{name}` placeholders in a copy string. */
export type CopyParams = Readonly<Record<string, string | number>>;

/** One string per key, per locale: a column for every supported locale. */
export type Copy<K extends string> = Readonly<Record<AppLocale, Readonly<Record<K, string>>>>;

/** The keys of a copy table: `type Key = CopyKey<typeof copy>`. */
export type CopyKey<C> = C extends Copy<infer K> ? K : never;

/**
 * A message to show later in whatever language is current then, such as a
 * validation error kept in state: store the key and its params, never the
 * translated string, so switching language re-translates it.
 */
export type CopyMessage<K extends string> = { key: K; params?: CopyParams };

/**
 * Declares a copy table: one column per locale, every column with the same
 * keys. It throws when a column for an APP_SUPPORTED_LOCALES locale is
 * missing or when the columns' keys differ; the build's contract tests
 * (src/lib/copy-contracts.test.mjs) check the same before deploy. A column
 * for a locale the App does not declare is allowed and unused.
 */
export function defineCopy<K extends string>(copy: Copy<K>): Copy<K> {
  const problems = copyTableProblems(copy, APP_SUPPORTED_LOCALES);
  if (problems.length) {
    const sample = Object.keys(Object.values(copy)[0] ?? {}).slice(0, 3).join(", ");
    throw new Error(`defineCopy (keys ${sample}…): ${problems.join("; ")}`);
  }
  return copy;
}

/** What makes a copy table incomplete for `locales`; empty when it is complete. */
export function copyTableProblems(
  copy: Readonly<Record<string, Readonly<Record<string, string>>>>,
  locales: readonly string[],
): string[] {
  const problems: string[] = [];
  const missing = locales.filter((locale) => !Object.hasOwn(copy, locale));
  if (missing.length) {
    problems.push(`no column for ${missing.join(", ")} (declared in artifact.toml [i18n] supportedLocales)`);
  }
  const columns = Object.entries(copy);
  const allKeys = [...new Set(columns.flatMap(([, column]) => Object.keys(column)))].sort();
  for (const [locale, column] of columns) {
    const absent = allKeys.filter((key) => !Object.hasOwn(column, key));
    if (absent.length) problems.push(`${locale} is missing ${absent.join(", ")}`);
  }
  return problems;
}

/** The string for `key` in `locale`, with `{name}` placeholders filled from `params`. */
export function translate<K extends string>(
  copy: Copy<K>,
  locale: AppLocale,
  key: K,
  params?: CopyParams,
): string {
  const text = copy[locale][key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : placeholder,
  );
}

/** Default labels of the shared UI primitives; read them with `useUiText()`. */
export const UI_COPY = defineCopy({
  "en-US": {
    save: "Save",
    cancel: "Cancel",
    confirm: "Confirm",
    loadError: "This section couldn't be loaded",
    loadErrorTransient: "Temporarily unavailable. Try again shortly",
    errorDetails: "Details",
    retry: "Retry",
    empty: "No data yet",
    forbidden: "You don't have access",
    forbiddenHint: "This data is not available for the current account",
    loading: "Loading…",
    noRoles: "No Role Assigned",
    expandSidebar: "Expand sidebar",
    roleDetails: "Role details", permissions: "Effective permissions", noPermissions: "No assigned permissions",
    collapseSidebar: "Collapse sidebar",
    backTo: "Back to {label}",
    openNavigation: "Open navigation",
    closeNavigation: "Close navigation",
    closeAccount: "Close account details",
    updatedAt: "Updated",
    staleData: "Delayed data",
    feedUnavailable: "Feed unavailable",
    signedInAs: "Signed in",
    offline: "Offline — changes can't be saved until the connection returns",
  },
  "zh-CN": {
    save: "保存",
    cancel: "取消",
    confirm: "确认",
    loadError: "这块内容暂时无法加载",
    loadErrorTransient: "暂时无法加载，请稍后重试",
    errorDetails: "查看详情",
    retry: "重试",
    empty: "暂无数据",
    forbidden: "没有查看权限",
    forbiddenHint: "这份数据对当前账号不可用",
    loading: "加载中…",
    noRoles: "未分配角色",
    expandSidebar: "展开侧边栏",
    roleDetails: "角色详情", permissions: "有效权限", noPermissions: "尚未分配操作权限",
    collapseSidebar: "收起侧边栏",
    backTo: "返回{label}",
    openNavigation: "打开导航",
    closeNavigation: "关闭导航",
    closeAccount: "关闭账户详情",
    updatedAt: "更新于",
    staleData: "数据延迟",
    feedUnavailable: "采集不可用",
    signedInAs: "当前用户",
    offline: "网络已断开，恢复连接前操作无法保存",
  },
});

export type UiTextKey = CopyKey<typeof UI_COPY>;

// Register every non-workspace route family here so navigation, default entry
// routes, and sidebar modules all follow the same app chrome policy.
const APP_CHROME_ROUTE_RULES: readonly ChromeRouteRule[] = [
  { chrome: "auth", prefix: "/login" },
  { chrome: "station", prefix: "/station" },
  { chrome: "review", prefix: "/review" },
  { chrome: "monitor", prefix: "/monitor" },
];

function normalizeAppHref(href: string): string {
  if (!href) {
    return APP_HOME_ROUTE;
  }

  return href.startsWith("/") ? href : `/${href}`;
}

function matchesRoutePrefix(href: string, prefix: string): boolean {
  return href === prefix || href.startsWith(`${prefix}/`);
}

export function getAppChromeForHref(href: string): AppChrome {
  const normalizedHref = normalizeAppHref(href);
  const matchedRule = APP_CHROME_ROUTE_RULES.find(({ prefix }) =>
    matchesRoutePrefix(normalizedHref, prefix),
  );

  return matchedRule?.chrome ?? APP_PRIMARY_CHROME;
}

export function isAppChromeCompatibleHref(href: string): boolean {
  return getAppChromeForHref(href) === APP_PRIMARY_CHROME;
}

export function getAppChromeSafeRoute(href: string): string {
  const normalizedHref = normalizeAppHref(href);
  return isAppChromeCompatibleHref(normalizedHref)
    ? normalizedHref
    : APP_HOME_ROUTE;
}

type SidebarModuleShape<T> = {
  href?: string;
  children?: readonly T[];
};

export function filterSidebarModules<T extends SidebarModuleShape<T>>(
  modules: readonly T[],
): T[] {
  return modules.flatMap((module) => {
    const filteredChildren = module.children
      ? filterSidebarModules(module.children)
      : undefined;
    const hasCompatibleHref = module.href
      ? isAppChromeCompatibleHref(module.href)
      : false;
    const hasCompatibleChildren = Boolean(filteredChildren?.length);

    if (!hasCompatibleHref && !hasCompatibleChildren) {
      return [];
    }

    if (filteredChildren === undefined) {
      return [module];
    }

    return [{ ...module, children: filteredChildren }];
  });
}
