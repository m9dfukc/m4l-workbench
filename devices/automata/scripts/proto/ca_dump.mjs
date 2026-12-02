#!/usr/bin/env node
// Dumps grids of the user's rule as computed by devices/automata/scripts/ca_stats.mjs, for the
// bit-exact check of the Python port (ca_check.py). The kernel is taken from ca_stats.mjs's own
// source text (the block between "// ---- kernel" and "// colour classes"), so the check runs
// against that script's code, not a copy.
//
// Usage: node ca_dump.mjs '<json: [[cols, rows, dist, stripes, refDir, survival, gens], ...]>'
// Prints one JSON object per config: {cfg, grids: ["0101...", ...]} (generations 0..gens).

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "ca_stats.mjs"), "utf8");
const a = src.indexOf("// ---- kernel");
const b = src.indexOf("// colour classes");
if (a < 0 || b < 0) throw new Error("kernel markers not found in ca_stats.mjs");
const kernel = new Function(src.slice(a, b) + "\nreturn { makeCA, step };")();

const configs = JSON.parse(process.argv[2]);
for (const cfg of configs) {
  const [cols, rows, dist, stripes, refDir, survival, gens] = cfg;
  const ca = kernel.makeCA(cols, rows, dist, stripes, refDir, survival);
  const grids = [];
  for (let g = 0; g <= gens; g++) {
    grids.push(Array.from(ca.g).join(""));
    if (g < gens) kernel.step(ca);
  }
  console.log(JSON.stringify({ cfg, grids }));
}
