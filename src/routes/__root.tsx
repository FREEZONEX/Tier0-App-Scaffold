import {
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { Toaster } from "@/components/toaster";
import { APP_DEFAULT_LOCALE, appNameFor } from "@/lib/app-chrome";
import { LocaleProvider } from "@/lib/locale";
import { PlatformTextSizeSync } from "@/lib/platform-text-size";
import { useVisitorSync } from "@/lib/use-visitor";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import globalsCss from "@/styles/globals.css?url";
// Preload the faces painted on the first frame (body sans + cover mono) so
// the self-hosted fonts arrive before first paint instead of swapping in
// after it and flashing from the system fallback.
import plexSans400 from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2?url";
import plexSans500 from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2?url";
import plexMono400 from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      // The server renders the App name in APP_DEFAULT_LOCALE; LocaleProvider
      // switches the tab title to the current language on the client.
      { title: appNameFor(APP_DEFAULT_LOCALE) },
      { name: "description", content: "Business application for factory-floor operations." },
    ],
    links: [
      ...[plexSans400, plexSans500, plexMono400].map((href) => ({
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href,
        crossOrigin: "anonymous" as const,
      })),
      { rel: "stylesheet", href: globalsCss },
      { rel: "icon", type: "image/svg+xml", href: "/builder-logo-dark.svg" },
    ],
    // Page runtime served by the platform front door at the host root, never
    // part of this build. Not async: App code finds it already installed.
    scripts: [{ src: "/__tier0/runtime.js" }],
  }),
  component: RootDocument,
  notFoundComponent: NotFound,
});

function RootDocument() {
  // Reload the visitor in route context when the server may see other roles.
  useVisitorSync();
  return (
    // `lang` is the first-screen language; LocaleProvider updates the DOM
    // attribute itself when the platform's language arrives.
    <html lang={APP_DEFAULT_LOCALE} className="h-full antialiased font-sans">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-full font-sans">
        <PlatformTextSizeSync />
        <LocaleProvider>
          <Outlet />
          <Toaster />
        </LocaleProvider>
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  return (
    <div className="flex h-full items-center justify-center p-6 sm:p-12">
      <div className="text-center">
        <p className="text-4xl font-semibold sm:text-5xl">404</p>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">Page not found</p>
        <Link
          to="/"
          className="mt-4 inline-flex h-9 items-center justify-center rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground shadow-sm transition-[background-color,border-color,box-shadow] duration-150 hover:border-border-strong hover:bg-background hover:shadow-md focus:border-highlight focus:outline-none"
        >
          Back Home
        </Link>
      </div>
    </div>
  );
}
