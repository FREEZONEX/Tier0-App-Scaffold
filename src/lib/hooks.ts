"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { isAppSleeping, onPageRuntime } from "@tier0/sdk-v2/page-runtime";
import { isAppWaiting, requestJson } from "@/lib/utils";

/** UI animation clock. Pass null to stop; rerenders keep the current cadence. */
export function useIntervalTick(tick: () => void, delay: number | null) {
  const onTick = useEffectEvent(tick);
  useEffect(() => {
    if (delay === null || !Number.isFinite(delay) || delay <= 0) return;
    const timer = window.setInterval(() => onTick(), delay);
    return () => window.clearInterval(timer);
  }, [delay]);
}

export interface RequestResult<T> {
  /** Latest successful response, or null if no response yet. */
  data: T | null;
  /** Last error, or null on success. Cleared on next successful fetch. */
  error: Error | null;
  /** True while a request for the current key is in flight. */
  isLoading: boolean;
  /** Manually re-fire a request without changing the request key. */
  refresh: () => void;
}

export type PollingResult<T> = RequestResult<T>;

export interface RequestOptions {
  enabled?: boolean;
  keepPreviousData?: boolean;
  /** Revalidate when the document becomes visible. Defaults to true. */
  refetchOnWindowFocus?: boolean;
  /** Revalidate when the browser reports reconnecting. Defaults to true. */
  refetchOnReconnect?: boolean;
  /** Optional background interval in milliseconds; disabled by default. */
  refetchInterval?: number | false;
}

export interface PollingOptions {
  enabled?: boolean;
  /**
   * Pause interval-driven polling while the document is hidden. The next
   * visible transition triggers a catch-up refresh.
   */
  pauseWhenHidden?: boolean;
}

function toError(value: unknown) {
  return value instanceof Error ? value : new Error(String(value));
}

/**
 * Make a failed load visible to the preview console. `requestJson()` already
 * reports API failures (flagged `reported`); this covers loaders that throw
 * for other reasons (bad JSON, a thrown Error in mapping code) so no request
 * failure ends up only as a silent error state.
 */
function reportRequestFailure(scope: string, error: Error) {
  if ((error as { reported?: boolean }).reported) return;
  console.error(`[request] ${scope} failed:`, error.message);
}

/**
 * Run a client request keyed by a stable primitive request key.
 *
 * The loader identity is read from a ref so re-renders do not re-trigger the
 * request. Returning to the page or reconnecting revalidates automatically;
 * live lists can opt into `refetchInterval`. Automatic refreshes skip hidden,
 * offline, and in-flight requests; explicit `refresh()` still replaces an
 * in-flight request, so a completed mutation can invalidate an older read.
 * While the App sleeps nothing refreshes by itself; the runtime's `resumed`
 * reloads, and the data on screen stays until then.
 *
 * Usage:
 *   const request = useRequest(
 *     `orders:${orderId}`,
 *     (signal) => requestJson<Order>(`/api/orders/${orderId}`, { signal }),
 *   );
 *
 * Load with `requestJson()`: a non-2xx response is reported to the console
 * (with the server cause) and thrown, so the error state is never the only
 * trace of a failure.
 */
export function useRequest<T>(
  requestKey: string,
  loader: (signal: AbortSignal) => Promise<T>,
  options: RequestOptions = {},
): RequestResult<T> {
  const {
    enabled = true,
    keepPreviousData = true,
    refetchOnWindowFocus = true,
    refetchOnReconnect = true,
    refetchInterval = false,
  } = options;
  const loaderRef = useRef(loader);
  const previousKeyRef = useRef<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(enabled);
  const [refreshToken, setRefreshToken] = useState(0);

  const refresh = useCallback(() => {
    setRefreshToken((current) => current + 1);
  }, []);

  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);

  useEffect(() => {
    const requestKeyChanged = previousKeyRef.current !== requestKey;
    previousKeyRef.current = requestKey;

    if (!enabled) {
      controllerRef.current?.abort();
      controllerRef.current = null;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsLoading(false);
      return;
    }

    if (requestKeyChanged && !keepPreviousData) {
      setData(null);
    }

    const controller = new AbortController();
    const requestId = requestIdRef.current + 1;

    requestIdRef.current = requestId;
    controllerRef.current?.abort();
    controllerRef.current = controller;
    setIsLoading(true);

    let disposed = false;

    void loaderRef.current(controller.signal)
      .then((nextData) => {
        if (
          disposed ||
          controller.signal.aborted ||
          requestId !== requestIdRef.current
        ) {
          return;
        }
        setData(nextData);
        setError(null);
      })
      .catch((requestError) => {
        if (
          disposed ||
          controller.signal.aborted ||
          requestId !== requestIdRef.current
        ) {
          return;
        }
        if (
          requestError instanceof DOMException &&
          requestError.name === "AbortError"
        ) {
          return;
        }
        if (isAppWaiting(requestError)) return;
        const error = toError(requestError);
        reportRequestFailure(requestKey, error);
        setError(error);
      })
      .finally(() => {
        if (disposed || requestId !== requestIdRef.current) {
          return;
        }
        if (controllerRef.current === controller) {
          controllerRef.current = null;
        }
        setIsLoading(false);
      });

    return () => {
      disposed = true;
      controller.abort();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [requestKey, enabled, keepPreviousData, refreshToken, loaderRef]);

  useEffect(() => {
    if (!enabled) return;

    function revalidate() {
      // onLine is only a scheduling hint: initial loads and explicit retries
      // must still work when the browser misreports an available network.
      if (
        document.hidden ||
        navigator.onLine === false ||
        controllerRef.current ||
        isAppSleeping()
      ) return;
      refresh();
    }

    const timer =
      typeof refetchInterval === "number" &&
      Number.isFinite(refetchInterval) &&
      refetchInterval > 0
        ? window.setInterval(revalidate, refetchInterval)
        : undefined;
    if (refetchOnWindowFocus) {
      document.addEventListener("visibilitychange", revalidate);
    }
    if (refetchOnReconnect) window.addEventListener("online", revalidate);
    const offResumed = onPageRuntime("resumed", refresh);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", revalidate);
      window.removeEventListener("online", revalidate);
      offResumed();
    };
  }, [
    requestKey, enabled, refetchInterval, refetchOnWindowFocus,
    refetchOnReconnect, refresh,
  ]);

  return { data, error, isLoading, refresh };
}

/**
 * Poll an API endpoint at a regular interval without overlapping requests.
 *
 * This hook is single-flight: if a request is still running when the next
 * interval arrives, that tick is skipped instead of stacking another fetch.
 * Hidden documents pause interval-driven polling by default, then refresh once
 * the tab becomes visible again.
 *
 * Usage:
 *   const { data, error, isLoading, refresh } =
 *     usePolling<DashboardStats>("/api/dashboard/stats", 15000);
 */
export function usePolling<T>(
  url: string,
  interval = 15000,
  options: PollingOptions = {},
): PollingResult<T> {
  const { enabled = true, pauseWhenHidden = true } = options;
  const controllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const requestIdRef = useRef(0);
  const loadRef = useRef<(force?: boolean) => Promise<void>>(async () => {});
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(enabled);

  const refresh = useCallback(() => {
    void loadRef.current(true);
  }, []);

  useEffect(() => {
    loadRef.current = async (force = false) => {
      if (!enabled) {
        return;
      }
      if (!force && (navigator.onLine === false || isAppSleeping())) {
        return;
      }
      if (
        !force &&
        pauseWhenHidden &&
        typeof document !== "undefined" &&
        document.hidden
      ) {
        return;
      }
      if (inFlightRef.current) {
        return;
      }

      const controller = new AbortController();
      const requestId = requestIdRef.current + 1;

      requestIdRef.current = requestId;
      controllerRef.current = controller;
      inFlightRef.current = true;
      setIsLoading(true);

      try {
        const json = await requestJson<T>(url, { signal: controller.signal });
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        setData(json);
        setError(null);
      } catch (requestError) {
        if (
          requestError instanceof DOMException &&
          requestError.name === "AbortError"
        ) {
          return;
        }
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        if (isAppWaiting(requestError)) return;
        const error = toError(requestError);
        reportRequestFailure(url, error);
        setError(error);
      } finally {
        const isCurrentRequest = requestId === requestIdRef.current;
        if (isCurrentRequest && controllerRef.current === controller) {
          controllerRef.current = null;
          inFlightRef.current = false;
        }
        if (isCurrentRequest && !controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };
  }, [enabled, pauseWhenHidden, url]);

  useEffect(() => {
    if (!enabled) {
      requestIdRef.current += 1;
      controllerRef.current?.abort();
      controllerRef.current = null;
      inFlightRef.current = false;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsLoading(false);
      return;
    }

    void loadRef.current(true);

    const intervalId = window.setInterval(() => {
      void loadRef.current();
    }, interval);

    function handleVisibilityChange() {
      if (document.hidden) {
        return;
      }
      void loadRef.current();
    }

    if (pauseWhenHidden && typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }
    function handleOnline() {
      void loadRef.current();
    }
    window.addEventListener("online", handleOnline);
    const offResumed = onPageRuntime("resumed", () => void loadRef.current(true));

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("online", handleOnline);
      offResumed();
      if (pauseWhenHidden && typeof document !== "undefined") {
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange,
        );
      }
      requestIdRef.current += 1;
      controllerRef.current?.abort();
      controllerRef.current = null;
      inFlightRef.current = false;
    };
  }, [url, interval, enabled, pauseWhenHidden]);

  return { data, error, isLoading, refresh };
}
