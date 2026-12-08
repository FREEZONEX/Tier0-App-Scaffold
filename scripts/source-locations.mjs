// Preview source locations (Tier0-Frontend#3620).
//
// Under `vite dev` only (local dev and the platform Preview, which runs
// `npm run dev`), every JSX element of App code gets
// `data-tier0-src="<path>:<line>:<column>"`: the path is relative to the
// project root with `/` separators; line and column are 1-based, counted in the
// original source, columns in UTF-16 code units like editors. When a Builder
// user picks an element in the Preview, the front-door runtime sends the
// nearest one to the agent. `vite build` never loads this plugin, and the
// post-build check fails if a location reaches the build output.
//
// - Native elements and component elements are both tagged; a component that
//   passes its props to the DOM carries its caller's location there.
// - The attribute goes last, after any `{...props}`, so the DOM keeps the
//   innermost App code that wrote the element.
// - Shipped components and the root document are not tagged: a location always
//   points at App code. Shipped components whose props do not reach the DOM
//   forward their caller's location with `sourceProps` (src/lib/source-location.ts).
import { relative, sep } from "node:path";
import MagicString from "magic-string";
import { parseAst } from "vite";

export const SOURCE_ATTRIBUTE = "data-tier0-src";

/** Shipped with the template: directories end with `/`, the rest are files. */
export const SHIPPED_SOURCES = Object.freeze([
  "src/components/actions/",
  "src/components/ai/",
  "src/components/charts/",
  "src/components/data/",
  "src/components/editors/",
  "src/components/forms/",
  "src/components/kit/",
  "src/components/layouts/",
  "src/components/overlays/",
  "src/components/ui/",
  "src/components/Shell.tsx",
  "src/components/TemplatePreviewPlaceholder.tsx",
  "src/components/client-only.tsx",
  "src/components/toaster.tsx",
  // The root document: <html> and <body> would otherwise catch every pick
  // that lands outside tagged App code.
  "src/routes/__root.tsx",
]);

/** A source location value as it appears in compiled output (`"data-tier0-src":"src/x.tsx:1:2"`). */
export const INJECTED_LOCATION_PATTERN = new RegExp(
  `${SOURCE_ATTRIBUTE}["']?\\s*[:=]\\s*\\{?\\s*["'\`][^"'\`\\n]*:\\d+:\\d+["'\`]`,
);

function isShipped(path) {
  return SHIPPED_SOURCES.some((entry) => (entry.endsWith("/") ? path.startsWith(entry) : path === entry));
}

function elementName(name) {
  if (name.type === "JSXIdentifier") return name.name;
  if (name.type === "JSXMemberExpression") return `${elementName(name.object)}.${name.property.name}`;
  if (name.type === "JSXNamespacedName") return `${name.namespace.name}:${name.name.name}`;
  return "";
}

function visitOpeningElements(node, visit) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) visitOpeningElements(child, visit);
    return;
  }
  if (node.type === "JSXOpeningElement") visit(node);
  for (const key in node) {
    if (key === "type" || key === "start" || key === "end") continue;
    const value = node[key];
    if (value && typeof value === "object") visitOpeningElements(value, visit);
  }
}

/**
 * Tags the JSX elements of one App source file. Returns null when nothing
 * changes: outside `src/`, shipped sources, or no taggable element.
 *
 * @param {string} code original source
 * @param {string} file absolute path, without query
 * @param {string} root project root
 */
export function injectSourceLocations(code, file, root) {
  const path = relative(root, file).split(sep).join("/");
  if (!path.startsWith("src/") || isShipped(path)) return null;

  const ast = parseAst(code, { lang: file.endsWith(".jsx") ? "jsx" : "tsx" });
  const lineStarts = [0];
  for (let index = 0; index < code.length; index++) {
    if (code.charCodeAt(index) === 10) lineStarts.push(index + 1);
  }
  const location = (offset) => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (lineStarts[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return `${path}:${low + 1}:${offset - lineStarts[low] + 1}`;
  };

  let output = null;
  visitOpeningElements(ast, (element) => {
    const name = elementName(element.name);
    // React rejects any prop on a Fragment but key and children.
    if (!name || name === "Fragment" || name.endsWith(".Fragment")) return;
    const tagged = element.attributes.some(
      (attribute) => attribute.type === "JSXAttribute" && elementName(attribute.name) === SOURCE_ATTRIBUTE,
    );
    if (tagged) return;
    const at = element.selfClosing ? element.end - 2 : element.end - 1;
    // An expression, not a string attribute: JSX decodes entities such as
    // `&amp;` in string attributes.
    (output ??= new MagicString(code)).appendLeft(at, ` ${SOURCE_ATTRIBUTE}={${JSON.stringify(location(element.start))}}`);
  });
  if (!output) return null;
  return { code: output.toString(), map: output.generateMap({ hires: "boundary", source: file, includeContent: true }) };
}

/** @returns {import("vite").Plugin} */
export function sourceLocations() {
  let root = process.cwd();
  return {
    name: "tier0-source-locations",
    apply: "serve",
    // Before TanStack's route splitting, so lines are those of the file on disk.
    enforce: "pre",
    configResolved(config) {
      root = config.root;
    },
    transform: {
      filter: { id: { include: /\.[jt]sx(?:\?.*)?$/, exclude: /\/node_modules\// } },
      handler(code, id) {
        return injectSourceLocations(code, id.split("?")[0], root);
      },
    },
  };
}
