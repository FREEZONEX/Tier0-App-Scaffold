/**
 * Preview source locations (Tier0-Frontend#3620).
 *
 * Under `vite dev` (local dev and the platform Preview), the
 * `scripts/source-locations.mjs` plugin writes `data-tier0-src="<path>:<line>:<column>"`
 * on every JSX element of App code. When a Builder user picks an element in
 * the Preview, the front-door runtime reads the nearest one and sends it to the
 * agent, which then opens that source line. Production builds never carry it.
 *
 * Shipped components are not tagged themselves. A shipped component whose
 * props do not reach the DOM passes its caller's location to its root with
 * `{...sourceProps(rest)}`, so a picked element points at the App code that
 * used the component rather than at the component kit.
 */
export const SOURCE_ATTRIBUTE = "data-tier0-src";

export type SourceLocationProps = { readonly [SOURCE_ATTRIBUTE]?: string };

/** The caller's source location from a component's props, and nothing else. */
export function sourceProps(props: object): SourceLocationProps {
  const value = (props as Record<string, unknown>)[SOURCE_ATTRIBUTE];
  return typeof value === "string" ? { [SOURCE_ATTRIBUTE]: value } : {};
}
