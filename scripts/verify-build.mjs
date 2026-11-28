// Post-build gate: (1) no service-role secrets in compiled assets, (2) public JS budget.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const DIST = "dist", BUDGET_KB = 100;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(DIST);
let failed = false;

for (const f of files.filter((f) => /\.(js|mjs|html|css|json)$/.test(f))) {
  const txt = readFileSync(f, "utf8");
  if (/service_role/.test(txt) && !f.includes("_worker.js")) { console.error(`✖ "service_role" found in ${f}`); failed = true; }
  for (const m of txt.matchAll(/eyJ[\w-]{10,}\.([\w-]{10,})\.[\w-]{10,}/g)) {
    try { if (JSON.parse(Buffer.from(m[1], "base64url").toString()).role === "service_role") { console.error(`✖ service_role JWT in ${f}`); failed = true; } } catch { /* not a JWT */ }
  }
}
const js = files.filter((f) => f.includes("_astro") && f.endsWith(".js") && !/admin/i.test(f));
const kb = js.reduce((s, f) => s + gzipSync(readFileSync(f)).length, 0) / 1024;
console.log(`Public JS (gzip, excl. admin chunks): ${kb.toFixed(1)} KB / ${BUDGET_KB} KB budget`);
if (kb > BUDGET_KB) { console.error("✖ JS budget exceeded"); failed = true; }
process.exit(failed ? 1 : 0);
