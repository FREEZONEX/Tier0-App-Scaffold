// Fails the production build when a Preview source location (data-tier0-src,
// written by scripts/source-locations.mjs under `vite dev` only) reaches the
// build output. Run by post-build-verify after `vite build`.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { INJECTED_LOCATION_PATTERN } from "./source-locations.mjs";

const TEXT_OUTPUT = /\.(?:[cm]?js|html|json|css)$/;

/** Build output files under `dirs` that contain an injected source location. */
export function findInjectedLocations(dirs) {
  const found = [];
  const scan = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) scan(path);
      else if (TEXT_OUTPUT.test(name)) {
        const match = readFileSync(path, "utf8").match(INJECTED_LOCATION_PATTERN);
        if (match) found.push({ file: path, sample: match[0] });
      }
    }
  };
  for (const dir of dirs) scan(dir);
  return found;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const found = findInjectedLocations(["dist/client", "dist/server"]);
  if (found.length > 0) {
    for (const { file, sample } of found) console.error(`  ${relative(process.cwd(), file)}: ${sample}`);
    console.error(
      "Preview source locations (data-tier0-src) reached the production build. " +
        'The source-locations plugin must keep apply: "serve" in vite.config.ts.',
    );
    process.exit(1);
  }
}
