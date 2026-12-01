import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { after, before, test } from "node:test";
import { createServer } from "vite";
import { INJECTED_LOCATION_PATTERN, SHIPPED_SOURCES } from "../scripts/source-locations.mjs";

// The real dev server with this App's vite.config.ts: what the Preview serves.
// Each location written into a module must point at a JSX opening tag of the
// file on disk, in the client modules TanStack splits route components into
// as well as in the server render.
const root = process.cwd();
let server;
before(async () => {
  server = await createServer({
    root,
    configFile: join(root, "vite.config.ts"),
    logLevel: "silent",
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
  });
});
after(async () => {
  await server?.close();
});

const routeFiles = () => {
  const files = [];
  const scan = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) scan(path);
      else if (/\.[jt]sx$/.test(name)) files.push(relative(root, path).split("\\").join("/"));
    }
  };
  scan(join(root, "src/routes"));
  return files.filter((path) => !SHIPPED_SOURCES.includes(path));
};

/** Every `data-tier0-src` value in a compiled module. */
const locationsIn = (code) => [...code.matchAll(/"data-tier0-src":\s*"([^"]+)"/g)].map((match) => match[1]);

function assertPointsAtJsx(location, label) {
  const [, path, line, column] = location.match(/^(.+):(\d+):(\d+)$/) ?? [];
  assert.ok(path, `${label}: ${location}`);
  const sourceLine = readFileSync(join(root, path), "utf8").split("\n")[Number(line) - 1] ?? "";
  assert.match(sourceLine.slice(Number(column) - 1), /^<[A-Za-z]/, `${label}: ${location} → ${JSON.stringify(sourceLine)}`);
}

test("route modules carry locations that match the files on disk, in the client split modules and the server render", async () => {
  const checked = { "client split": 0, "server split": 0 };
  for (const path of routeFiles()) {
    const source = readFileSync(join(root, path), "utf8");
    if (!/<[A-Za-z]/.test(source) || !source.includes("createFileRoute")) continue;
    for (const [name, environment] of [["client", server.environments.client], ["server", server.environments.ssr]]) {
      for (const [label, url] of [[`${name} split`, `/${path}?tsr-split=component`], [name, `/${path}`]]) {
        const result = await environment.transformRequest(url);
        if (!result) continue;
        for (const location of locationsIn(result.code)) {
          assert.ok(location.startsWith(`${path}:`), `${label} ${path}: ${location}`);
          assertPointsAtJsx(location, `${label} ${path}`);
          if (label in checked) checked[label]++;
        }
      }
    }
  }
  assert.ok(checked["client split"] > 0 && checked["server split"] > 0, JSON.stringify(checked));
});

test("shipped components and the root document are served without locations", async () => {
  for (const path of ["src/routes/__root.tsx", "src/components/Shell.tsx", "src/components/ui/stat-card.tsx", "src/components/kit/ui/select.tsx"]) {
    for (const environment of [server.environments.client, server.environments.ssr]) {
      const result = await environment.transformRequest(`/${path}`);
      assert.ok(result, path);
      assert.doesNotMatch(result.code, INJECTED_LOCATION_PATTERN, `${environment.name} ${path}`);
    }
  }
});
