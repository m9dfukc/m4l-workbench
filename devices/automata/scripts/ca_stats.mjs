#!/usr/bin/env node
// Offline statistics of the "CA experiment 10" automaton (the user's web project
// cellular-automaton-generator, branch poc-audio-synthesis @ 34806a0, src/ca.ts).
// Re-implemented here from the source for the automaton device's source analysis
// (devices/automata/docs/source-analysis.md); no code is imported from that project.
//
// What it does:
//   1. checks the simplified rule form against the original rule (exhaustive truth table),
//   2. checks the flat kernel against a naive port of the original Processing sketch,
//   3. runs configurations and prints density, activity (cells flipped per generation),
//      the three colour states, the generation at which the whole grid first repeats
//      (transient + period), and the same for a centred region of interest.
//
// Usage: node devices/automata/scripts/ca_stats.mjs [--quick]

const quick = process.argv.includes("--quick");

// ---- kernel (flat arrays, mixed edges: left/top clamp, right/bottom wrap) ----------------
const DIR_ROW = [0, 0, 0, 1, 1, 2, 2, 2]; // tl t tr l r bl b br
const DIR_COL = [0, 1, 2, 0, 2, 0, 1, 2];

function makeCA(cols, rows, dist, stripes, refDir = 0, survival = 6) {
  const size = cols * rows;
  const ca = { cols, rows, size, g: new Uint8Array(size), b: new Uint8Array(size), refDir, survival };
  ca.colL = Int32Array.from({ length: cols }, (_, j) => (j > 0 ? j - 1 : j));
  ca.colR = Int32Array.from({ length: cols }, (_, j) => (j < cols - 1 ? j + 1 : 0));
  ca.rowT = Int32Array.from({ length: rows }, (_, i) => (i > 0 ? i - 1 : i) * cols);
  ca.rowB = Int32Array.from({ length: rows }, (_, i) => (i < rows - 1 ? i + 1 : 0) * cols);
  setRule(ca, refDir, survival);
  populate(ca, dist, stripes);
  return ca;
}

function setRule(ca, refDir, survival) {
  ca.refDir = refDir;
  ca.survival = survival;
  const rk = DIR_ROW[refDir], ck = DIR_COL[refDir];
  ca.refRow = Int32Array.from({ length: ca.rows }, (_, i) => (rk === 0 ? ca.rowT[i] : rk === 2 ? ca.rowB[i] : i * ca.cols));
  ca.refCol = Int32Array.from({ length: ca.cols }, (_, j) => (ck === 0 ? ca.colL[j] : ck === 2 ? ca.colR[j] : j));
}

function populate(ca, dist, stripes) {
  const { g, cols, rows } = ca;
  for (let i = 0; i < rows; i++) {
    const iLine = i % dist === 0;
    for (let j = 0; j < cols; j++)
      g[i * cols + j] = stripes ? (iLine || j === 0 ? 0 : 1) : j % dist === 0 || iLine ? 0 : 1;
  }
}

// one generation; returns the number of cells that changed
function step(ca) {
  const { g, b, cols, rows, colL, colR, rowT, rowB, refRow, refCol, survival } = ca;
  let changed = 0;
  for (let i = 0; i < rows; i++) {
    const base = i * cols, rt = rowT[i], rb = rowB[i], rr = refRow[i];
    for (let j = 0; j < cols; j++) {
      const cl = colL[j], cr = colR[j], idx = base + j, cur = g[idx];
      const sum = g[base + cl] + g[base + cr] + g[rt + j] + g[rb + j] + g[rt + cl] + g[rt + cr] + g[rb + cl] + g[rb + cr];
      const ref = g[rr + refCol[j]];
      const nx = cur === 1 && sum < survival ? ref : cur === ref ? 1 : cur;
      b[idx] = nx;
      changed += nx ^ cur;
    }
  }
  ca.g = b;
  ca.b = g;
  return changed;
}

// colour classes of the current grid: 0 white (dead), 1 black (frontier), 2 blue (stable)
function colours(ca) {
  const { g, cols, rows } = ca;
  let white = 0, black = 0, blue = 0;
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const idx = i * cols + j;
      if (!g[idx]) white++;
      else if (i > 0 && j > 0 && g[idx - 1] === 1) blue++;
      else black++;
    }
  return { white, black, blue };
}

function hashRange(g, cols, x0, y0, w, h) {
  // two independent 32-bit FNV-1a style hashes over packed bytes
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x9e3779b9;
  for (let r = 0; r < h; r++) {
    const base = (y0 + r) * cols + x0;
    for (let c = 0; c < w; c++) {
      const v = g[base + c];
      h1 = Math.imul(h1 ^ v, 0x01000193);
      h2 = Math.imul(h2 ^ (v + 7 * c), 0x85ebca6b);
    }
    h1 = Math.imul(h1 ^ r, 0x01000193);
  }
  return `${h1 >>> 0}:${h2 >>> 0}`;
}

// ---- 1. simplified rule vs original rule -------------------------------------------------
function originalRule(cur, ref, sum, surv) {
  return cur === 1 && sum < surv ? ref : cur === ref ? 1 : cur;
}
function simplifiedRule(cur, ref, sum, surv) {
  return cur ? (sum >= surv || ref ? 1 : 0) : 1 - ref;
}
let truthOk = true;
for (let surv = 1; surv <= 8; surv++)
  for (let cur = 0; cur <= 1; cur++)
    for (let ref = 0; ref <= 1; ref++)
      for (let sum = 0; sum <= 8; sum++) {
        if (cur === 1 && ref === 1 && sum === 0) continue; // impossible: ref is one of the 8
        if (originalRule(cur, ref, sum, surv) !== simplifiedRule(cur, ref, sum, surv)) truthOk = false;
      }
console.log(`rule identity  next = cur ? (sum >= surv || ref) : !ref   -> ${truthOk ? "holds (all cases)" : "FAILS"}`);

// ---- 2. kernel vs naive port of the .pde -------------------------------------------------
function pdeProcess(grid) {
  const rows = grid.length, cols = grid[0].length, out = [];
  for (let i = 0; i < rows; i++) {
    out[i] = [];
    for (let j = 0; j < cols; j++) {
      const L = j > 0 ? j - 1 : j, R = j < cols - 1 ? j + 1 : 0, T = i > 0 ? i - 1 : i, B = i < rows - 1 ? i + 1 : 0;
      const cur = grid[i][j], tl = grid[T][L];
      const sum = grid[i][L] + grid[i][R] + grid[T][j] + grid[B][j] + tl + grid[T][R] + grid[B][L] + grid[B][R];
      out[i][j] = cur === 1 && sum < 6 ? tl : cur === tl ? 1 : cur;
    }
  }
  return out;
}
{
  let ok = true;
  for (const [cols, rows, dist] of [[24, 18, 7], [29, 31, 3], [40, 25, 100], [64, 64, 11]]) {
    const ca = makeCA(cols, rows, dist, false);
    let ref = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => ca.g[i * cols + j]));
    for (let n = 0; n < 40; n++) {
      step(ca);
      ref = pdeProcess(ref);
      for (let i = 0; i < rows && ok; i++) for (let j = 0; j < cols; j++) if (ref[i][j] !== ca.g[i * cols + j]) ok = false;
    }
  }
  console.log(`kernel vs naive .pde port (4 configs x 40 gens) -> ${ok ? "bit-exact" : "MISMATCH"}`);
}

// ---- 3. runs -----------------------------------------------------------------------------
const ARROWS = ["↖", "↑", "↗", "←", "→", "↙", "↓", "↘"];

function run({ n, dist, stripes = false, refDir = 0, survival = 6, maxGen, roi = 32, report = [] }) {
  const ca = makeCA(n, n, dist, stripes, refDir, survival);
  const seen = new Map();
  const rx = Math.max(0, ((n - roi) / 2) | 0), ry = rx, rw = Math.min(roi, n);
  const fullH = [], roiH = [];
  let cycle = null, lastAct = 0, actSum = 0, actN = 0, roiAct = 0, roiActN = 0;
  const rows = [];
  for (let gen = 0; gen <= maxGen; gen++) {
    const h = hashRange(ca.g, n, 0, 0, n, n);
    fullH.push(h);
    roiH.push(hashRange(ca.g, n, rx, ry, rw, rw));
    if (!cycle) {
      if (seen.has(h)) cycle = { start: seen.get(h), period: gen - seen.get(h) };
      else seen.set(h, gen);
    }
    if (report.includes(gen)) {
      const c = colours(ca);
      rows.push({ gen, alive: (c.black + c.blue) / ca.size, blue: c.blue / ca.size, black: c.black / ca.size, act: lastAct / ca.size });
    }
    if (gen === maxGen) break;
    const before = ca.g;
    lastAct = step(ca);
    if (gen >= maxGen / 2) { actSum += lastAct; actN++; }
    let rc = 0;
    for (let r = 0; r < rw; r++) for (let c = 0; c < rw; c++) { const k = (ry + r) * n + rx + c; rc += ca.g[k] ^ before[k]; }
    if (gen >= 100) { roiAct += rc / (rw * rw); roiActN++; }
  }
  return { ca, cycle, rows, lateAct: actN ? actSum / actN / ca.size : lastAct / ca.size, roiAct: roiActN ? roiAct / roiActN : NaN,
    roiPeriod: latePeriod(roiH), fullPeriod: latePeriod(fullH), roiDistinct: new Set(roiH.slice(-256)).size };
}

// best period p (1..128) of the last 256 generations: fraction of t with h[t] === h[t-p]
function latePeriod(h) {
  const T = h.length - 1, W = Math.min(256, Math.floor(T / 2));
  let best = { p: 0, frac: 0 };
  for (let p = 1; p <= 128 && p < T - W; p++) {
    let hit = 0;
    for (let t = T - W + 1; t <= T; t++) if (h[t] === h[t - p]) hit++;
    const frac = hit / W;
    if (frac > best.frac + 1e-9) best = { p, frac };
  }
  return best;
}
const per = (b) => (b.frac > 0 ? `p${b.p} ${(b.frac * 100).toFixed(0)}%` : "none");

const fmt = (x) => (x * 100).toFixed(1).padStart(5) + "%";
const cyc = (c, max) => (c ? `repeats from gen ${c.start}, period ${c.period}` : `no repeat within ${max}`);

// 3a. the default rule on the original 600x600 grid, over time
{
  const maxGen = quick ? 600 : 3000;
  const report = [0, 1, 10, 50, 100, 200, 400, 800, 1600, 3000].filter((g) => g <= maxGen);
  const t0 = performance.now();
  const r = run({ n: 600, dist: 100, maxGen, roi: 32, report });
  const ms = (performance.now() - t0) / Math.max(1, report.at(-1));
  console.log(`\n600x600, dist 100, rule ↖6 (the original) — ${ms.toFixed(2)} ms/gen incl. hashing`);
  console.log("  gen    alive   blue    black   flipped/gen");
  for (const x of r.rows) console.log(`  ${String(x.gen).padStart(4)}  ${fmt(x.alive)}  ${fmt(x.blue)}  ${fmt(x.black)}  ${fmt(x.act)}`);
  console.log(`  whole grid: ${cyc(r.cycle, maxGen)}; late period whole grid ${per(r.fullPeriod)}, centre 32x32 ROI ${per(r.roiPeriod)}, ROI distinct states in last 256 gens: ${r.roiDistinct}; ROI cells flipped/gen (gen>=100): ${fmt(r.roiAct)}`);
}

// 3b. the eight keeper rules + a few rejected ones, 600x600
{
  const maxGen = quick ? 400 : 1500;
  const rules = [[0, 6], [0, 7], [2, 6], [2, 7], [5, 6], [5, 7], [7, 6], [7, 7], [1, 6], [3, 7], [0, 4], [0, 5], [0, 8]];
  console.log(`\n600x600, dist 100, per rule (stats at gen ${maxGen}; cycles searched up to gen ${maxGen})`);
  console.log("  rule   alive   blue    black   flipped/gen(late)  ROI32 flipped/gen  whole-grid cycle  ROI late period  ROI distinct/256");
  for (const [d, s] of rules) {
    const r = run({ n: 600, dist: 100, refDir: d, survival: s, maxGen, roi: 32, report: [maxGen] });
    const x = r.rows.at(-1) ?? { alive: NaN, blue: NaN, black: NaN };
    console.log(`  ${ARROWS[d]} ${s}   ${fmt(x.alive)}  ${fmt(x.blue)}  ${fmt(x.black)}  ${fmt(r.lateAct)}            ${fmt(r.roiAct)}             ${r.cycle ? `${r.cycle.start}/${r.cycle.period}` : "-"}  ${per(r.roiPeriod)}  ${r.roiDistinct}`);
  }
}

// 3b2. what kind of change: lag differences, 32x32 tile census, one row traced, exact 1024 cycles
{
  const from = quick ? 300 : 1000, span = quick ? 100 : 300;
  console.log(`\nshare of cells differing from 1, 2, 4, 8 generations earlier (mean over gens ${from}..${from + span})`);
  for (const [n, dist, d, s] of [[600, 100, 0, 6], [600, 100, 0, 7], [600, 100, 7, 6], [64, 11, 0, 6], [128, 21, 0, 6]]) {
    const ca = makeCA(n, n, dist, false, d, s);
    const hist = [], acc = [0, 0, 0, 0];
    let cnt = 0;
    for (let t = 0; t <= from + span; t++) {
      if (t >= from - 8) { hist.push(ca.g.slice()); if (hist.length > 9) hist.shift(); }
      if (t >= from) {
        const cur = hist.at(-1);
        [1, 2, 4, 8].forEach((k, i) => { const p = hist.at(-1 - k); let x = 0; for (let q = 0; q < cur.length; q++) x += cur[q] ^ p[q]; acc[i] += x / cur.length; });
        cnt++;
      }
      step(ca);
    }
    console.log(`  ${n}x${n} dist ${dist} ${ARROWS[d]}${s}: ${acc.map((v) => fmt(v / cnt)).join(" ")}`);
  }
  console.log("32x32 tile census on 600x600, dist 100 (mean share of a tile's cells flipping per generation over 8 gens)");
  for (const [d, s, G] of [[0, 6, quick ? 300 : 1500], [0, 7, quick ? 300 : 1500], [7, 6, quick ? 300 : 1500]]) {
    const n = 600, T = 32, nt = Math.floor(n / T), ca = makeCA(n, n, 100, false, d, s);
    for (let t = 0; t < G; t++) step(ca);
    const snaps = [ca.g.slice()];
    for (let t = 0; t < 8; t++) { step(ca); snaps.push(ca.g.slice()); }
    const cls = [0, 0, 0, 0];
    for (let ty = 0; ty < nt; ty++) for (let tx = 0; tx < nt; tx++) {
      let f = 0;
      for (let k = 1; k < snaps.length; k++) for (let r = 0; r < T; r++) for (let q = 0; q < T; q++) { const idx = (ty * T + r) * n + tx * T + q; f += snaps[k][idx] ^ snaps[k - 1][idx]; }
      f /= T * T * 8;
      cls[f < 0.005 ? 0 : f < 0.05 ? 1 : f < 0.2 ? 2 : 3]++;
    }
    const N = nt * nt;
    console.log(`  ${ARROWS[d]}${s} at gen ${G}, ${N} tiles: static(<0.5%) ${fmt(cls[0] / N)}  low(<5%) ${fmt(cls[1] / N)}  mid(<20%) ${fmt(cls[2] / N)}  high(>=20%) ${fmt(cls[3] / N)}`);
  }
  {
    const n = 600, ca = makeCA(n, n, 100, false, 0, 6);
    for (let t = 0; t < 302; t++) step(ca);
    console.log("row 400, cols 400..447, gens 302..313 (↖6, 600x600, dist 100; # = alive):");
    for (let t = 0; t < 12; t++) { let r = ""; for (let j = 400; j < 448; j++) r += ca.g[400 * n + j] ? "#" : "."; console.log("  " + r); step(ca); }
  }
  console.log("exact return to the generation-1 state on 600x600, dist 100 (direct grid comparison, up to gen 1100):");
  for (const [d, s] of [[3, 7], [0, 8], [0, 7]]) {
    const ca = makeCA(600, 600, 100, false, d, s);
    step(ca);
    const g1 = ca.g.slice();
    let at = null;
    for (let t = 2; t <= 1100 && at === null; t++) { step(ca); let same = true; for (let k = 0; k < g1.length; k++) if (ca.g[k] !== g1[k]) { same = false; break; } if (same) at = t; }
    console.log(`  ${ARROWS[d]}${s}: ${at === null ? "no return" : `returns at gen ${at} (period ${at - 1})`}`);
  }
}

// 3c. smaller square grids (a device's own window), default rule and seed spacing scaled
{
  const maxGen = quick ? 1000 : 4000;
  console.log(`\nsmaller grids, rule ↖6 (cycles searched up to gen ${maxGen}; ROI = centre 16x16 or the whole grid if smaller)`);
  console.log("  grid  dist  alive@end  flipped/gen(late)  whole-grid cycle  late period(whole grid)");
  for (const n of [16, 32, 48, 64, 96, 128, 200, 256]) {
    for (const dist of [100, Math.max(2, Math.round(n / 6)), Math.max(2, Math.round(n / 3))]) {
      const r = run({ n, dist, maxGen, roi: 16, report: [maxGen] });
      const x = r.rows.at(-1);
      const alive = x ? fmt(x.alive) : "  (cyc)";
      console.log(`  ${String(n).padStart(4)}  ${String(dist).padStart(4)}  ${alive}     ${fmt(r.lateAct)}            ${cyc(r.cycle, maxGen)}  ${per(r.fullPeriod)}`);
    }
  }
}

// 3c2. rule pairs that may be identical (run grid-by-grid), and the transpose symmetry
{
  const G = quick ? 200 : 600, n = 200;
  const same = (a, b, tr = false) => {
    const A = makeCA(n, n, 33, false, a[0], a[1]), B = makeCA(n, n, 33, false, b[0], b[1]);
    for (let t = 0; t < G; t++) {
      step(A); step(B);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (A.g[i * n + j] !== B.g[tr ? j * n + i : i * n + j]) return `differs from gen ${t + 1}`;
    }
    return `identical for ${G} gens`;
  };
  console.log(`\nrule identities on 200x200, dist 33:`);
  for (const d of [0, 1, 2, 3, 4, 5, 6, 7]) console.log(`  ${ARROWS[d]}7 vs ${ARROWS[d]}8: ${same([d, 7], [d, 8])};  ${ARROWS[d]}6 vs ${ARROWS[d]}7: ${same([d, 6], [d, 7])}`);
  console.log(`  ↗6 vs transpose of ↙6: ${same([2, 6], [5, 6], true)};  ↗7 vs transpose of ↙7: ${same([2, 7], [5, 7], true)}`);
  console.log(`  ↖6 vs transpose of ↖6: ${same([0, 6], [0, 6], true)};  ↘6 vs transpose of ↘6: ${same([7, 6], [7, 6], true)}`);
}

// 3d. cost of one generation in JS (no hashing)
{
  console.log("\nJS cost per generation (node, no hashing):");
  for (const n of [32, 64, 128, 256, 600]) {
    const ca = makeCA(n, n, 100, false);
    const reps = Math.max(20, Math.round(4e7 / (n * n)));
    for (let i = 0; i < Math.min(reps, 200); i++) step(ca);
    const t0 = performance.now();
    for (let i = 0; i < reps; i++) step(ca);
    const ms = (performance.now() - t0) / reps;
    console.log(`  ${n}x${n} = ${n * n} cells: ${ms.toFixed(4)} ms/gen  (${((ms * 1e6) / (n * n)).toFixed(2)} ns/cell)`);
  }
}
