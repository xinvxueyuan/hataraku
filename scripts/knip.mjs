import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

const bin = path.resolve(
  path.dirname(require.resolve("knip")),
  "../bin/knip.js"
);

// OXC's raw-transfer parser reserves a 6 GiB virtual buffer per worker. Knip exposes this switch
// to fall back to the regular parser; it keeps the gate reliable on Windows and memory-constrained
// runners without changing what Knip reports.
const result = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], {
  env: { ...process.env, KNIP_DISABLE_RAW_TRANSFER: "1" },
  stdio: "inherit",
});

process.exit(result.status ?? 1);
