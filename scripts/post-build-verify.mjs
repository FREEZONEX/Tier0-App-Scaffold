import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";

const steps = [
  {
    label: "Verify build artifacts",
    run() {
      const required = ["dist/client", "dist/server"];
      const missing = required.filter((path) => !existsSync(path));
      if (missing.length > 0) {
        throw new Error(`Missing build output: ${missing.join(", ")}`);
      }
    },
  },
  {
    // Preview source locations are written under `vite dev` only.
    label: "No Preview source locations in the build",
    command: ["node", "scripts/source-location-build-check.mjs"],
  },
  {
    label: "Gate integrity",
    command: ["node", "scripts/gate-integrity.mjs"],
  },
  {
    label: "Legacy database gate",
    command: ["node", "scripts/legacy-db-gate.mjs"],
  },
  {
    label: "TypeScript",
    command: ["npm", "run", "typecheck"],
  },
  {
    label: "ESLint",
    command: ["npm", "run", "lint"],
  },
  {
    // Warn-only: the marker is metadata read by the platform on import. A
    // missing or malformed field must never stop a working App from building.
    label: "Scaffold version (non-blocking)",
    command: ["node", "scripts/scaffold-version.mjs"],
  },
  {
    label: "Contract tests",
    command: [
      "node",
      "--import",
      "tsx",
      "--test",
      "src/lib/visitor.test.ts",
      "src/lib/permissions.test.mjs",
      "src/lib/app-chrome.test.mjs",
      "src/lib/app-id-contracts.test.mjs",
      "src/lib/navigation-contracts.test.mjs",
      "src/lib/content-contracts.test.mjs",
      "src/lib/button-contracts.test.mjs",
      "src/lib/form-contracts.test.mjs",
      "src/lib/overlay-contracts.test.mjs",
      "src/lib/interaction-contracts.test.mjs",
      "src/lib/table-contracts.test.mjs",
      "src/lib/copy-contracts.test.mjs",
      "src/lib/locale-contracts.test.mjs",
      "src/lib/data-contracts.test.mjs",
      "src/lib/route-smoke-contracts.test.mjs",
      "src/lib/route-nesting-contracts.test.mjs",
      "src/lib/hooks-contracts.test.mjs",
      "src/lib/runtime-safety.test.mjs",
      "src/lib/write-path-contracts.test.mjs",
      "src/lib/ui-primitives-contracts.test.mjs",
      "src/lib/responsive-contracts.test.mjs",
      "src/lib/scaffold-version-contracts.test.mjs",
      "src/lib/legacy-db-contracts.test.mjs",
      "src/lib/streams-contracts.test.mjs",
    ],
  },
  {
    label: "UI advisories (non-blocking)",
    command: ["node", "scripts/ui-advisories.mjs"],
  },
];

function resolveCommand(command) {
  if (process.platform === "win32" && command === "npm") {
    const npmCli = join(dirname(process.execPath), "node_modules/npm/bin/npm-cli.js");
    if (existsSync(npmCli)) {
      return { command: process.execPath, argsPrefix: [npmCli] };
    }
  }

  return { command, argsPrefix: [] };
}

for (const step of steps) {
  console.log(`\n[postbuild] ${step.label}`);

  if ("run" in step) {
    step.run();
    console.log("[postbuild] ok");
    continue;
  }

  const [command, ...args] = step.command;
  const resolved = resolveCommand(command);
  const result = spawnSync(resolved.command, [...resolved.argsPrefix, ...args], {
    stdio: "inherit",
  });

  if (result.error) {
    console.error(`[postbuild] failed to start ${command}: ${result.error.message}`);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  console.log("[postbuild] ok");
}

console.log("\n[postbuild] build verification passed");
