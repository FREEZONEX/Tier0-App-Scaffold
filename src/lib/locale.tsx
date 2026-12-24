"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { getPlatformLanguage, onPlatformLanguage } from "@tier0/sdk-v2/page-runtime";
import {
  APP_DEFAULT_LOCALE,
  APP_SUPPORTED_LOCALES,
  UI_COPY,
  appNameFor,
  resolveAppLocale,
  translate,
  type AppLocale,
  type Copy,
  type CopyParams,
  type UiTextKey,
} from "@/lib/app-chrome";

export const LocaleContext = createContext<AppLocale>(APP_DEFAULT_LOCALE);

const platformLocale = () => resolveAppLocale(getPlatformLanguage());
const firstScreenLocale = () => APP_DEFAULT_LOCALE;

/**
 * The App's current language: APP_DEFAULT_LOCALE on the server and on the
 * first client render (so hydration matches), then the platform's language
 * once the page runtime has it (`@tier0/sdk-v2/page-runtime`).
 *
 * Switching only changes this one value: text re-renders in place, and what
 * the user typed, focus, scroll position and the URL stay. Mounted once by
 * the root route around the whole app. Never remount it, never key anything
 * on the locale, and never reload the page or the router to switch language:
 * each of those throws away unsaved form input. `<html lang>` and the
 * browser tab title follow it by direct DOM updates (`followAppNameTitle`).
 */
export function LocaleProvider({ children }: { children?: ReactNode }) {
  const locale = useSyncExternalStore(onPlatformLanguage, platformLocale, firstScreenLocale);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  useEffect(() => followAppNameTitle(locale), [locale]);
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

/**
 * Keeps the browser tab title in `locale` while it is the App name. The root
 * route's `head` renders the name in APP_DEFAULT_LOCALE (the server has no
 * other language), and the router writes it again whenever a page without
 * its own title opens; a title that is the App name in any locale becomes
 * the name in `locale`. A page's own `head` title is left as it is. Returns
 * the cleanup.
 */
export function followAppNameTitle(locale: AppLocale, nameFor: (locale: AppLocale) => string = appNameFor): () => void {
  const name = nameFor(locale);
  const appNames = new Set(APP_SUPPORTED_LOCALES.map(nameFor));
  const follow = () => {
    if (document.title !== name && appNames.has(document.title)) document.title = name;
  };
  follow();
  const observer = new MutationObserver(follow);
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  return () => observer.disconnect();
}

/** The current App locale, also for `Intl` / `toLocaleString` at render time. */
export function useLocale(): AppLocale {
  return useContext(LocaleContext);
}

/**
 * The translator for a `defineCopy` table in the current locale:
 * `t(key, params?)`. Call it while rendering, never store its result.
 */
export function useCopy<K extends string>(copy: Copy<K>): (key: K, params?: CopyParams) => string {
  const locale = useLocale();
  return useCallback((key: K, params?: CopyParams) => translate(copy, locale, key, params), [copy, locale]);
}

/** The App name in the current locale (`appNameFor`): sidebar brand, layout titles. */
export function useAppName(): string {
  return appNameFor(useLocale());
}

/** Default labels of the shared UI primitives (Save, Cancel, Retry, …). */
export function useUiText(): (key: UiTextKey) => string {
  return useCopy(UI_COPY);
}

/**
 * One shared UI label as a text node, for components that stay hook-free
 * (their children re-render on their own when the language switches).
 */
export function UiText({ id }: { id: UiTextKey }) {
  return useUiText()(id);
}
