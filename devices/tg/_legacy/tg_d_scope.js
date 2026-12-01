// GENERATED from devices/tg/js/src/tg_d_scope.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh tg.

// devices/tg/js/src/engine_model.ts
var NV = 8;
var CHANNELS = ["FM", "Freq", "Amp", "Band"];
var CH_PREFIX = ["fm", "fr", "ar", "bd"];
var CH_FM = 0;
var CH_FREQ = 1;
var CH_AMP = 2;
var CH_BAND = 3;
var MACRO_MAX = 0.7;
var MACRO_CENTER = 0.35355;
var P20 = 69 + 12 * Math.log2(20 / 440);
function corr(x, s) {
  const v = Math.max(0, x);
  return (1 - s) * v * v * v * v + s * Math.sqrt(Math.sqrt(v));
}
function corr2(x, s) {
  const v = Math.max(0, x);
  return (1 - s) * Math.sqrt(Math.sqrt(v)) + s * v * v * v * v;
}
function hzOfPitch(p) {
  return 440 * Math.pow(2, (p - 69) / 12);
}
function fmHz(v, m, power) {
  return hzOfPitch(Math.min(216 * corr(v * m, power) - 80, 250));
}
function bandHz(v, m) {
  return hzOfPitch(216 * v * m - 80);
}
function freqRead(v, m, alt) {
  return 8 * corr(v * m, alt);
}
function ampRead(v, m, alt) {
  return 8 * corr2(v * m, alt);
}
function solve(fn, target, lo = 0, hi = 2) {
  let a = lo;
  let b = hi;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (fn(m) < target) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
function zoneLines(ch, m, power, alt) {
  const f = m > 1e-6 ? m : 1;
  let v;
  let mark;
  if (ch === CH_FM) {
    v = solve((x) => corr(x, power), (P20 + 80) / 216) / f;
    mark = "20 Hz";
  } else if (ch === CH_FREQ) {
    v = solve((x) => corr(x, alt), 7 / 8) / f;
    mark = "null";
  } else if (ch === CH_AMP) {
    v = solve((x) => corr2(x, alt), 7 / 8) / f;
    mark = "null";
  } else {
    v = (P20 + 80) / 216 / f;
    mark = "20 Hz";
  }
  return v > 0 && v < 1 ? [{ value: v, mark }] : [];
}
function beyondAudio(ch, m) {
  if (ch !== CH_FM || !(m > 1)) return null;
  return { lo: 1 / m, hi: 1 };
}
var STATE_FRAMES = 48;
var ST_OSC = 0;
var ST_SLOT = 8;
var ST_FRX = 16;
var ST_ARX = 24;
var ST_XYF = 32;
var ST_RESET = 36;
var ST_LR = 48;
var ST_RING = 44;
var ST_D = 45;
var ST_BPM = 46;
var ST_PLAY = 47;
var XYF_FRAME = [2, 0, 1, 3];
var RING_FRAMES = 2048;
var PERSIST_FRAMES = 640;
var SCOPE_STRIDE = 2;
var TRAIL_FRAMES = 480;
function fin(x) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}
function emptyState() {
  return {
    osc: new Array(NV).fill(0),
    slot: new Array(NV).fill(0),
    frx: new Array(NV).fill(0),
    arx: new Array(NV).fill(0),
    xyf: [1, 1, 1, 1],
    resets: new Array(NV).fill(0),
    ring: 0,
    d: 0,
    bpm: 0,
    playing: false,
    live: false
  };
}
function decodeState(a) {
  return decodeStateInto(a, emptyState());
}
function at(a, i) {
  return i < a.length ? fin(a[i]) : 0;
}
function decodeStateInto(a, s) {
  if (!a) return s;
  for (let v = 0; v < NV; v++) {
    s.osc[v] = Math.max(-1, Math.min(1, at(a, ST_OSC + v)));
    s.slot[v] = Math.max(-1, Math.min(1, at(a, ST_SLOT + v)));
    s.frx[v] = Math.max(0, Math.min(8, at(a, ST_FRX + v)));
    s.arx[v] = Math.max(0, Math.min(8, at(a, ST_ARX + v)));
    s.resets[v] = at(a, ST_RESET + v);
  }
  let live = false;
  for (let c = 0; c < 4; c++) {
    const f = at(a, ST_XYF + XYF_FRAME[c]);
    if (f > 0) live = true;
    s.xyf[c] = f > 0 ? f : 1;
  }
  s.live = live;
  const r = Math.floor(at(a, ST_RING));
  s.ring = (r % RING_FRAMES + RING_FRAMES) % RING_FRAMES;
  s.d = Math.max(0, at(a, ST_D));
  s.bpm = Math.max(0, at(a, ST_BPM));
  s.playing = at(a, ST_PLAY) > 0.5;
  return s;
}
function changedResets(prev, cur) {
  if (!prev) return [];
  const out = [];
  for (let v = 0; v < NV; v++) if (cur[v] !== prev[v]) out.push(v);
  return out;
}
function ringSpans(w, count, size = RING_FRAMES) {
  const n = Math.max(0, Math.min(size, Math.floor(count)));
  if (n === 0) return [];
  const end = (Math.floor(w) % size + size) % size;
  const start = (end - n + size) % size;
  if (start < end) return [{ start, n }];
  if (end === 0) return [{ start, n }];
  return [
    { start, n: size - start },
    { start: 0, n: end }
  ];
}
function ringDots(f, a, first, size = RING_FRAMES) {
  const n = Math.min(f.length, a.length);
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = Number(f[i]);
    const y = Number(a[i]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const frame = (first + i) % size;
    out.push({ voice: frame % NV, x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)), age: n > 1 ? i / (n - 1) : 1 });
  }
  return out;
}
function paramName(ch, v) {
  return `${CH_PREFIX[ch]}${v + 1}`;
}
function parseParamName(name) {
  const m = /^(fm|fr|ar|bd|lvl)([1-8])$/.exec(String(name));
  if (!m) return null;
  const v = Number(m[2]) - 1;
  if (m[1] === "lvl") return { lvl: v };
  return { ch: CH_PREFIX.indexOf(m[1]), v };
}
function footerText(u, maxw, measure2) {
  const head = `${u.voice + 1} \xB7 ${hzShort(u.fm)}`;
  const reads = `${u.frx.toFixed(1)} / ${u.arx.toFixed(1)}`;
  const band = hzShort(u.band);
  const lvl = `L ${u.level.toFixed(2)}`;
  const forms = [
    `${head} \xB7 reads ${reads} \xB7 ${band} \xB7 ${lvl}`,
    `${head} \xB7 ${reads} \xB7 ${band} \xB7 ${lvl}`,
    `${head} \xB7 ${reads} \xB7 ${band}`
  ];
  for (const s of forms) if (measure2(s) <= maxw) return s;
  let t = forms[forms.length - 1];
  while (t.length > 1 && measure2(`${t}\u2026`) > maxw) t = t.slice(0, -1);
  return `${t}\u2026`;
}
function hzShort(f) {
  if (!Number.isFinite(f)) return "";
  if (f >= 1e3) return `${(f / 1e3).toFixed(1)} kHz`;
  if (f >= 100) return `${Math.round(f)} Hz`;
  if (f >= 1) return `${f.toFixed(1)} Hz`;
  return `${f.toFixed(2)} Hz`;
}
function factorText(m) {
  return `\xD7${(Number.isFinite(m) ? m : 1).toFixed(2)}`;
}

// devices/tg/js/src/frame_model.ts
var FRAME_MS = 50;
var FrameKey = class {
  constructor(size) {
    this.n = 0;
    this.lastN = -1;
    this.cur = new Float64Array(size);
    this.last = new Float64Array(size);
  }
  /** Start a new frame's key. */
  reset() {
    this.n = 0;
  }
  push(v) {
    if (this.n < this.cur.length) this.cur[this.n++] = Number.isFinite(v) ? v : -1e9;
  }
  /** Quantise v to steps of `step` and push it. */
  pushQ(v, step) {
    this.push(Math.round(v / step));
  }
  /** Compare with the last committed key and keep this one; true = changed. */
  commit() {
    let changed2 = this.n !== this.lastN;
    if (!changed2) {
      for (let i = 0; i < this.n; i++) {
        if (this.cur[i] !== this.last[i]) {
          changed2 = true;
          break;
        }
      }
    }
    const t = this.last;
    this.last = this.cur;
    this.cur = t;
    this.lastN = this.n;
    this.n = 0;
    return changed2;
  }
  /** Forget the last key (the next commit reports a change). */
  invalidate() {
    this.lastN = -1;
  }
};
var VOICES_FPS = 10;
var SCOPE_FPS = 15;
var FrameGate = class _FrameGate {
  constructor(fps2) {
    this.last = -1e12;
    this.minMs = _FrameGate.interval(fps2);
  }
  /** Frame time in ms for fps (clamped to 1 .. 60), minus half a FRAME_MS tick of tolerance. */
  static interval(fps2) {
    const f = Math.max(1, Math.min(60, Number.isFinite(fps2) ? fps2 : 20));
    return Math.max(0, 1e3 / f - FRAME_MS / 2);
  }
  setFps(fps2) {
    this.minMs = _FrameGate.interval(fps2);
  }
  due(now) {
    return now - this.last >= this.minMs;
  }
  mark(now) {
    this.last = now;
  }
};
function tickMs(fps2) {
  const f = Math.max(1, Math.min(60, Number.isFinite(fps2) ? fps2 : 20));
  return Math.round(1e3 / f);
}

// devices/tg/js/src/prof_model.ts
function profClock() {
  const g = globalThis;
  if (g.performance && typeof g.performance.now === "function") {
    const p = g.performance;
    return { now: () => p.now(), name: "performance.now" };
  }
  return { now: () => Date.now(), name: "Date.now" };
}
var CAP = 4096;
var Prof = class {
  constructor(clock = profClock()) {
    this.on = false;
    this.t0 = 0;
    this.samples = {};
    this.counts = {};
    this.totals = {};
    this.clock = clock;
  }
  start() {
    this.on = true;
    this.t0 = this.clock.now();
    this.samples = {};
    this.counts = {};
    this.totals = {};
  }
  now() {
    return this.clock.now();
  }
  add(name, ms) {
    if (!this.on) return;
    let s = this.samples[name];
    if (!s) {
      s = this.samples[name] = new Float64Array(CAP);
      this.counts[name] = 0;
      this.totals[name] = 0;
    }
    const n = this.counts[name];
    if (n < CAP) s[n] = ms;
    this.counts[name] = n + 1;
    this.totals[name] += ms;
  }
  /** Stop and return the statistics per section, with the wall time and the clock's name. */
  stop() {
    const wall = Math.max(1e-9, this.clock.now() - this.t0);
    this.on = false;
    const out = {};
    for (const name of Object.keys(this.samples)) {
      const n = this.counts[name];
      const kept = Array.from(this.samples[name].subarray(0, Math.min(n, CAP))).sort((a, b) => a - b);
      const p95 = kept.length ? kept[Math.min(kept.length - 1, Math.floor(0.95 * kept.length))] : 0;
      out[name] = {
        n,
        rate: round3(n * 1e3 / wall),
        mean: round3(this.totals[name] / Math.max(1, n)),
        p95: round3(p95),
        max: round3(kept.length ? kept[kept.length - 1] : 0),
        msPerSec: round3(this.totals[name] * 1e3 / wall)
      };
    }
    return { wallMs: Math.round(wall), clock: this.clock.name, sections: out };
  }
};
function round3(x) {
  return Math.round(x * 1e3) / 1e3;
}

// devices/tg/js/src/voices_model.ts
var W = 288;
var H = 94;
var PITCH = 36;
var COL_W = 34;
var OSC_Y = 0;
var OSC_H = 11;
var FB_Y = 13;
var BAND_H = 5;
var HEAD_SPLIT = 3;
var BAR_Y = 20;
var BAR_H = 72;
var HEAD_X0 = 17;
var HEAD_EDGE = 287;
var FINE = 0.1;
function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
function colX(k) {
  return PITCH * k;
}
function columnAt(x) {
  return clamp(Math.floor(x / PITCH), 0, NV - 1);
}
function hoverAt(x, y) {
  if (x < 0 || x >= W || y < 0 || y >= H) return -1;
  return columnAt(x);
}
function valueAt(y) {
  return clamp((BAR_Y + BAR_H - y) / (BAR_H - 1), 0, 1);
}
function barTop(v) {
  return BAR_Y + BAR_H - clamp(v, 0, 1) * (BAR_H - 1);
}
function zoneY(v) {
  return Math.round(barTop(v)) + 0.5;
}
function inBars(y) {
  return y >= BAR_Y - 3 && y < H;
}
function headX(p) {
  if (!(p < 7.5)) return HEAD_EDGE;
  return HEAD_X0 + Math.max(0, p) * PITCH;
}
function headParked(p) {
  return p >= 8;
}
function headCells(frx, arx, focus2) {
  const fk = /* @__PURE__ */ new Map();
  const ak = /* @__PURE__ */ new Map();
  const put = (m, x, kind) => {
    const k = m.get(x);
    if (k === void 0 || kind < k) m.set(x, kind);
  };
  for (let v = 0; v < NV; v++) {
    for (const amp of [false, true]) {
      const pos = amp ? arx[v] : frx[v];
      const m = amp ? ak : fk;
      const x = Math.round(headX(pos));
      if (headParked(pos)) put(m, x, 2);
      else if (focus2 >= 0 && focus2 === v) {
        put(m, x - 1, 0);
        put(m, x, 0);
      } else put(m, x, focus2 >= 0 ? 1 : 0);
    }
  }
  const out = [];
  for (const [x, kind] of fk) {
    const both = ak.has(x);
    out.push({ x, y: FB_Y, w: 1, h: both ? HEAD_SPLIT : BAND_H, amp: false, kind });
  }
  for (const [x, kind] of ak) {
    const both = fk.has(x);
    out.push({ x, y: both ? FB_Y + HEAD_SPLIT : FB_Y, w: 1, h: both ? BAND_H - HEAD_SPLIT : BAND_H, amp: true, kind });
  }
  return out;
}
function fold(x) {
  if (!Number.isFinite(x)) return 0;
  const m = (x % 2 + 2) % 2;
  return 1 - Math.abs(m - 1);
}
function drawSegment(vals, x0, v0, x1, v1) {
  const out = vals.slice();
  const c0 = columnAt(x0);
  const c1 = columnAt(x1);
  if (c0 === c1) {
    out[c1] = clamp(v1, 0, 1);
    return out;
  }
  const lo = Math.min(c0, c1);
  const hi = Math.max(c0, c1);
  for (let c = lo; c <= hi; c++) {
    if (c === c1) {
      out[c] = clamp(v1, 0, 1);
      continue;
    }
    const cx = colX(c) + COL_W / 2;
    const t = clamp((cx - x0) / (x1 - x0), 0, 1);
    out[c] = clamp(v0 + t * (v1 - v0), 0, 1);
  }
  return out;
}
var MODE_DRAW = 0;
var MODE_MORPH = 1;
var MODE_RAND = 2;
function startGesture(mode, vals, x, y, shift, cmd, rng = Math.random) {
  const col = columnAt(x);
  const v = valueAt(y);
  const w = new Array(NV).fill(0);
  let kind;
  if (mode === MODE_MORPH) kind = "morph";
  else if (mode === MODE_RAND) {
    kind = "rand";
    for (let k = 0; k < NV; k++) w[k] = k === col ? 1 : rng() * 2 - 1;
  } else kind = cmd ? "fine" : shift ? "line" : "free";
  const g = { kind, snap: vals.slice(), x0: x, y0: y, col, lx: x, lv: v, w };
  let out = vals.slice();
  if (kind === "free" || kind === "line") out[col] = v;
  return { g, vals: out };
}
function dragGesture(g, cur, x, y) {
  const d = (g.y0 - y) / (BAR_H - 1);
  switch (g.kind) {
    case "free": {
      const v = valueAt(y);
      const out = drawSegment(cur, g.lx, g.lv, x, v);
      g.lx = x;
      g.lv = v;
      return out;
    }
    case "line":
      return drawSegment(g.snap, g.x0, valueAt(g.y0), x, valueAt(y));
    case "fine": {
      const out = cur.slice();
      out[g.col] = clamp(g.snap[g.col] + d * FINE, 0, 1);
      return out;
    }
    case "morph":
      return g.snap.map((v0) => fold(v0 + d));
    case "rand":
      return g.snap.map((v0, k) => fold(v0 + g.w[k] * d));
  }
}
function changed(a, b) {
  const out = [];
  for (let k = 0; k < Math.min(a.length, b.length); k++) if (Math.abs(a[k] - b[k]) > 1e-6) out.push(k);
  return out;
}
function hatchSegments(x, y, w, h, step = 4) {
  const out = [];
  if (w <= 0 || h <= 0) return out;
  for (let c = -h; c < w; c += step) {
    const xa = x + Math.max(c, 0);
    const ya = y + h - Math.max(0, -c);
    const len = Math.min(w - Math.max(c, 0), h - Math.max(0, -c));
    if (len <= 0) continue;
    out.push([xa, ya, xa + len, ya - len]);
  }
  return out;
}
function oscY(r) {
  const mid = OSC_Y + OSC_H / 2;
  return mid - clamp(r, -1, 1) * (OSC_H / 2 - 1);
}
function voicesStateKey(key2, st2, chan) {
  for (let k = 0; k < NV; k++) {
    key2.pushQ(oscY(st2.osc[k]), 0.5);
    key2.pushQ(st2.slot[k], 1 / 64);
    key2.push(Math.round(headX(st2.frx[k])) + (headParked(st2.frx[k]) ? 1e3 : 0));
    key2.push(Math.round(headX(st2.arx[k])) + (headParked(st2.arx[k]) ? 1e3 : 0));
  }
  key2.pushQ(st2.xyf[chan] ?? 1, 0.01);
}
var VOICES_KEY_SIZE = 4 * NV + 16;
var SYNC_NOTES = 20;
var SYNC_OFF = 20;
var SYNC_MAN = 21;
var DIE_VALUE = 0;
var DIE_LEVEL = 1;
var DIE_SYNC = 2;
function parseSyncName(name) {
  const m = /^sync([1-8])$/.exec(String(name));
  return m ? Number(m[1]) - 1 : -1;
}
function rollUnit(rng = Math.random) {
  const out = new Array(NV);
  for (let k = 0; k < NV; k++) out[k] = Math.round(clamp(rng(), 0, 1) * 1e5) / 1e5;
  return out;
}
function rollSync(cur, rng = Math.random) {
  return cur.map((s) => {
    if (!(s >= 0 && s < SYNC_NOTES)) return s;
    return Math.min(SYNC_NOTES - 1, Math.floor(rng() * SYNC_NOTES));
  });
}
var RESET_VALUE = 0.5;
var RESET_LEVEL = 1;
function resetRow(row) {
  const v = row === DIE_VALUE ? RESET_VALUE : row === DIE_LEVEL ? RESET_LEVEL : SYNC_OFF;
  return new Array(NV).fill(v);
}
var FACTOR_BASE = BAR_Y + 9;
var CHIP_Y0 = BAR_Y + 1;
var CHIP_Y1 = BAR_Y + 12;
function overlaps(a, b) {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}
function readoutBox(w) {
  return { x0: Math.round(W - 2 - w) - 3, y0: CHIP_Y0, x1: W, y1: CHIP_Y1 };
}
function factorChip(text2, unity, bar8, lineY = null) {
  if (text2 !== unity || barTop(bar8) < CHIP_Y1) return true;
  if (lineY === null) return false;
  const r = Math.floor(lineY);
  return r >= CHIP_Y0 && r < CHIP_Y1;
}
var NULL_W = 8;
function zoneLabel(y, w, readout, bars, hatch) {
  const r = Math.floor(y);
  const right = W - 2;
  if (!readout) return { box: { x0: right - w, y0: r - 7, x1: right, y1: r - 1 }, below: false, plate: false };
  const below = r - 7 < BAR_Y - 2;
  const box = below ? { x0: right - w, y0: r + 2, x1: right, y1: r + 9 } : { x0: right - w, y0: r - 7, x1: right, y1: r - 1 };
  if (overlaps(box, readout)) {
    box.x1 = readout.x0 - 2;
    box.x0 = box.x1 - w;
  }
  let top = Infinity;
  for (let k = 0; k < NV; k++) if (colX(k) < box.x1 && colX(k) + COL_W > box.x0) top = Math.min(top, barTop(bars[k] ?? 0));
  const plate = top < box.y1 || hatch !== null && hatch[0] < box.y1 && hatch[1] > box.y0;
  return { box, below, plate };
}

// devices/tg/js/src/guest_model.ts
var GUEST_STATE_FRAMES = 64;
var ST_GUEST = 48;
var ST_LISTEN = 56;
var ST_FOLLOW = 57;
var ST_BLEND = 58;
var ST_MIX = 59;
var GUEST0 = 8;
var EMPTY0 = 16;
var LISTEN_MAX = 8;
function fin2(x) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}
function emptyGuest() {
  return {
    base: decodeState(null),
    rf: new Array(NV).fill(0),
    ra: new Array(NV).fill(0),
    guest: new Array(NV).fill(0),
    listen: 0,
    follow: 0,
    blend: 0,
    mix: 0
  };
}
function decodeGuest(a) {
  const s = emptyGuest();
  if (!a) return s;
  s.base = decodeState(a);
  const at2 = (i) => i < a.length ? fin2(a[i]) : 0;
  for (let v = 0; v < NV; v++) {
    s.rf[v] = clamp(at2(16 + v), 0, 64);
    s.ra[v] = clamp(at2(24 + v), 0, 64);
    s.guest[v] = clamp(at2(ST_GUEST + v), -1, 1);
  }
  s.listen = clamp(at2(ST_LISTEN), 0, LISTEN_MAX);
  s.follow = clamp(at2(ST_FOLLOW), 0, 1);
  s.blend = clamp(at2(ST_BLEND), 0, 1);
  s.mix = clamp(at2(ST_MIX), 0, 1);
  return s;
}
function decodeGuestInto(a, s) {
  if (!a) return s;
  decodeStateInto(a, s.base);
  const at2 = (i) => i < a.length ? fin2(a[i]) : 0;
  for (let v = 0; v < NV; v++) {
    s.rf[v] = clamp(at2(16 + v), 0, 64);
    s.ra[v] = clamp(at2(24 + v), 0, 64);
    s.guest[v] = clamp(at2(ST_GUEST + v), -1, 1);
  }
  s.listen = clamp(at2(ST_LISTEN), 0, LISTEN_MAX);
  s.follow = clamp(at2(ST_FOLLOW), 0, 1);
  s.blend = clamp(at2(ST_BLEND), 0, 1);
  s.mix = clamp(at2(ST_MIX), 0, 1);
  return s;
}
function headPlace(p) {
  if (!(p >= 0)) return { row: "table", x: HEAD_X0 };
  if (p < GUEST0) return { row: "table", x: p < 7.5 ? HEAD_X0 + p * PITCH : HEAD_EDGE };
  if (p < EMPTY0) {
    const q = p - GUEST0;
    return { row: "in", x: q < 7.5 ? HEAD_X0 + q * PITCH : HEAD_EDGE };
  }
  return { row: "parked", x: HEAD_EDGE };
}
function inZone(ch, m, alt, listen) {
  if (ch !== CH_FREQ && ch !== CH_AMP || !(listen > 0.01)) return null;
  const target = (GUEST0 - listen) / 8;
  if (target <= 0) return null;
  const f = m > 1e-6 ? m : 1;
  const fn = ch === CH_FREQ ? (x) => corr(x, alt) : (x) => corr2(x, alt);
  const v = solve(fn, target) / f;
  return v > 0 && v < 1 ? v : null;
}
var D_FB_Y = 13;
var D_AB_Y = 18;
var D_BAND_H = 4;
var IN_Y = 23;
var IN_H = 4;
var DBAR_Y = 30;
var DBAR_H = 62;
function toModelY(y) {
  return BAR_Y + BAR_H - (DBAR_Y + DBAR_H - y) * (BAR_H - 1) / (DBAR_H - 1);
}
function dBarTop(v) {
  return DBAR_Y + DBAR_H - clamp(v, 0, 1) * (DBAR_H - 1);
}
function dZoneY(v) {
  return Math.round(dBarTop(v)) + 0.5;
}
function dInBars(y, h) {
  return y >= DBAR_Y - 3 && y < h;
}
function topNode(listen, guest) {
  if (!(listen >= 0.5)) return { label: "null", level: 0 };
  let s = 0;
  for (const g of guest) s += Math.abs(g);
  return { label: "in", level: guest.length ? Math.min(1, s / guest.length) : 0 };
}
function guestVoicesKey(key2, g, chan) {
  const st2 = g.base;
  for (let k = 0; k < NV; k++) {
    key2.pushQ(oscY(st2.osc[k]), 0.5);
    key2.pushQ(st2.slot[k], 1 / 64);
    key2.pushQ(g.guest[k], 1 / 64);
    const hf = headPlace(g.rf[k]);
    const ha = headPlace(g.ra[k]);
    key2.push(Math.round(hf.x) + (hf.row === "in" ? 1e3 : hf.row === "parked" ? 2e3 : 0));
    key2.push(Math.round(ha.x) + (ha.row === "in" ? 1e3 : ha.row === "parked" ? 2e3 : 0));
  }
  key2.pushQ(st2.xyf[chan] ?? 1, 0.01);
  key2.pushQ(g.listen, 0.02);
}
var GUEST_VOICES_KEY_SIZE = 5 * NV + 16;
function guestScopeKey(key2, g) {
  const t = topNode(g.listen, g.guest);
  key2.push(t.label === "in" ? 1 : 0);
  key2.pushQ(t.level, 1 / 64);
}
var GUEST_SCOPE_KEY_EXTRA = 2;

// devices/tg/js/src/kit.ts
function hex(h, a) {
  var n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, a === void 0 ? 1 : a];
}
function withAlpha(c, a) {
  return [c[0], c[1], c[2], a];
}
function mixColor(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}
function luminance(c) {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function palette(dark2) {
  if (dark2) {
    return {
      dark: true,
      bg: hex("#363636"),
      panel: hex("#424242"),
      text: hex("#d2d2d2"),
      label: hex("#b0b0b0"),
      track: hex("#5c5c5c"),
      dialTrack: hex("#747474"),
      dialArc: hex("#8fb0c4"),
      field: hex("#262626"),
      sel: hex("#d6d6d6"),
      selFg: hex("#1b1b1b"),
      disp: hex("#161616"),
      meter: hex("#9a9a9a"),
      slot: hex("#393939"),
      freq: hex("#3cc6f0"),
      amp: hex("#ff5c8a"),
      accent: hex("#ffad56")
    };
  }
  return {
    dark: false,
    bg: hex("#a5a5a5"),
    panel: hex("#989898"),
    text: hex("#111111"),
    label: hex("#262626"),
    track: hex("#6e6e6e"),
    dialTrack: hex("#5a5a5a"),
    dialArc: hex("#2f5873"),
    field: hex("#dedede"),
    sel: hex("#1f1f1f"),
    selFg: hex("#efefef"),
    disp: hex("#ececec"),
    meter: hex("#3c3c3c"),
    slot: hex("#8c8c8c"),
    freq: hex("#1f78a0"),
    amp: hex("#c43060"),
    accent: hex("#c47800")
  };
}
function colorOf(c) {
  if (!c || typeof c !== "object" || c.length === void 0 || c.length < 3) return null;
  var r = Number(c[0]);
  var g = Number(c[1]);
  var b = Number(c[2]);
  var a = c.length >= 4 ? Number(c[3]) : 1;
  if (!isFinite(r) || !isFinite(g) || !isFinite(b) || !isFinite(a)) return null;
  return [r, g, b, a];
}
function themePalette(getcolor) {
  var dark2 = true;
  var accent = null;
  if (getcolor) {
    try {
      var fg = colorOf(getcolor("live_control_fg"));
      if (fg) dark2 = luminance(fg) > 0.45;
    } catch (e) {
    }
    try {
      accent = colorOf(getcolor("live_control_selection"));
    } catch (e) {
    }
  }
  var p = palette(dark2);
  if (accent && accent[3] > 0.05) p.accent = [accent[0], accent[1], accent[2], 1];
  return p;
}
var FONT_SIZE = 9.5;
function baselineOf(h) {
  return Math.round(h) + 8 >> 1;
}
function clamp2(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
function firstNumber(v) {
  if (v === null || v === void 0) return NaN;
  if (typeof v === "object" && v.length !== void 0) return v.length ? parseFloat(v[0]) : NaN;
  return parseFloat(v);
}
function normOf(v, lo, hi, exponent) {
  if (!(hi > lo)) return 0;
  var n = clamp2((v - lo) / (hi - lo), 0, 1);
  var e = exponent > 0 ? exponent : 1;
  return Math.pow(n, 1 / e);
}
function fitText(s, maxw, measure2) {
  if (measure2(s) <= maxw) return s;
  var t = s;
  while (t.length > 1 && measure2(t + ".") > maxw) t = t.substring(0, t.length - 1);
  return t + ".";
}
function compactValue(s, maxw, measure2) {
  if (measure2(s) <= maxw) return s;
  var t = s.replace(/(\d) (?=[^\d\s])/g, "$1");
  if (measure2(t) <= maxw) return t;
  t = t.replace(/(\.\d*?)0+(?=\D|$)/g, "$1").replace(/\.(?=\D|$)/g, "");
  if (measure2(t) <= maxw) return t;
  return fitText(t, maxw, measure2);
}
function fitName(s, maxw, measure2) {
  if (measure2(s) <= maxw) return s;
  var t = s.substring(0, 3);
  if (s.length > 3 && measure2(t) <= maxw) return t;
  return fitText(s, maxw, measure2);
}
function sprintf1(fmt, v) {
  var out = "";
  var i = 0;
  while (i < fmt.length) {
    var ch = fmt.charAt(i);
    if (ch !== "%") {
      out += ch;
      i++;
      continue;
    }
    var j = i + 1;
    var spec = "";
    while (j < fmt.length && "0123456789.-+ ".indexOf(fmt.charAt(j)) >= 0) {
      spec += fmt.charAt(j);
      j++;
    }
    var conv = fmt.charAt(j);
    if (spec.indexOf("+") >= 0 && v >= 0 && (conv === "d" || conv === "i" || conv === "f")) out += "+";
    if (conv === "%") {
      out += "%";
    } else if (conv === "d" || conv === "i") {
      out += String(Math.round(v));
    } else if (conv === "f") {
      var dot = spec.indexOf(".");
      var prec = dot >= 0 ? parseInt(spec.substring(dot + 1), 10) : 6;
      if (isNaN(prec)) prec = 6;
      out += v.toFixed(prec);
    } else if (conv === "s") {
      out += String(v);
    } else {
      out += "%" + spec + conv;
    }
    i = j + 1;
  }
  return out;
}
function formatHz(f) {
  if (!isFinite(f)) return "";
  if (f >= 1e4) return (f / 1e3).toFixed(1) + " kHz";
  if (f >= 1e3) return (f / 1e3).toFixed(2) + " kHz";
  if (f >= 100) return String(Math.round(f)) + " Hz";
  if (f >= 10) return f.toFixed(1) + " Hz";
  return f.toFixed(2) + " Hz";
}
function formatValue(v, unitstyle, units, enumLabels) {
  if (isNaN(v)) return "";
  if (enumLabels && enumLabels.length) {
    var k = clamp2(Math.round(v), 0, enumLabels.length - 1);
    return String(enumLabels[k]);
  }
  switch (unitstyle) {
    case 0:
      return String(Math.round(v));
    case 2:
      return v >= 1e3 ? (v / 1e3).toFixed(2) + " s" : v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + " ms";
    case 3:
      return formatHz(v);
    case 4:
      return (v <= -69.95 ? "-inf" : v.toFixed(1)) + " dB";
    case 5:
      return v.toFixed(Math.abs(v) < 10 ? 1 : 0) + " %";
    case 6:
      return v === 0 ? "C" : Math.abs(Math.round(v)) + (v < 0 ? "L" : "R");
    case 7:
      return (v > 0 ? "+" : "") + Math.round(v) + " st";
    case 9:
      return units ? sprintf1(units, v) : v.toFixed(2);
    default:
      return Math.abs(v) >= 100 ? String(Math.round(v)) : v.toFixed(2);
  }
}
function enumLabelsFrom(range, type) {
  if (type !== 2 || !range || typeof range !== "object" || range.length === void 0) return null;
  var out = [];
  for (var i = 0; i < range.length; i++) out.push(String(range[i]));
  return out.length ? out : null;
}
function syncItem(label) {
  var s = String(label);
  if (s.indexOf("Man ") === 0 && s.length > 4) return [s.substring(4), true];
  if (s === "Man") return [s, true];
  return [s, false];
}
function flashOf(c) {
  var col = colorOf(c);
  if (!col) return 0;
  if (col[0] > 0.99 && col[1] < 0.01 && col[2] > 0.99) return clamp2(col[3], 0, 1);
  return 0;
}
function editIcon(label) {
  switch (label) {
    // r2c: the three Edit Mode icons in a 10 x 11 px box (x -5 .. 5, y -5.5 .. 5.5) around an origin
    // on a whole x and a pixel-centre y (tg_paint_tab places it so): vertical 1-px strokes at
    // x = k + 0.5 and horizontal ones at whole y fill whole pixels (crisp at 1x)
    case "Draw":
      return [
        [[-3.5, 3.5], [4.5, -4.5]],
        [[-3.5, 3.5], [-4.5, 5]]
      ];
    case "Morph":
      return [[[-4.5, 3], [-1.5, -3], [1.5, 3], [4.5, -3]]];
    case "Rand":
      return [
        [[-5, 0], [5, 0]],
        [[-2.5, -1.5], [-2.5, -5.5]],
        [[-4.5, -3.5], [-2.5, -5.5], [-0.5, -3.5]],
        [[2.5, 1.5], [2.5, 5.5]],
        [[0.5, 3.5], [2.5, 5.5], [4.5, 3.5]]
      ];
    case "Dice2":
    case "Dice3":
    case "Dice4":
      return [[[DIE_LO + 1, DIE_LO], [DIE_HI - 1, DIE_LO], [DIE_HI, DIE_LO + 1], [DIE_HI, DIE_HI - 1], [DIE_HI - 1, DIE_HI], [DIE_LO + 1, DIE_HI], [DIE_LO, DIE_HI - 1], [DIE_LO, DIE_LO + 1], [DIE_LO + 1, DIE_LO]]];
    default:
      return null;
  }
}
var DIE_LO = -6;
var DIE_HI = 5;
var PIP_LO = -3.5;
var PIP_A = 2.5;
var PIP_C = -0.5;
var PIP_R = 1;
var DICE_REST = 0.8;
var PIP_REST = 0.8;
var RESET_R = 3;
var RESET_REST = 0.62;
var POWER_R = 3.5;
var POWER_OFF = 0.45;
function bypassOf(c) {
  var col = colorOf(c);
  if (!col) return false;
  return col[0] < 0.01 && col[1] > 0.99 && col[2] > 0.99 && col[3] > 0.5;
}
function iconDots(label) {
  var r = PIP_R;
  var a = PIP_LO;
  var b = PIP_A;
  var c = PIP_C;
  if (label === "Dice2") return [[a, a, r], [b, b, r]];
  if (label === "Dice3") return [[a, a, r], [c, c, r], [b, b, r]];
  if (label === "Dice4") return [[a, a, r], [b, a, r], [a, b, r], [b, b, r]];
  return [];
}

// devices/tg/js/src/display_max.ts
var FONT = "Ableton Sans Medium";
var FONT_BOLD = "Ableton Sans Bold";
var overrides = {};
var darkOverride = null;
var ROLES = ["disp", "text", "label", "freq", "amp", "accent", "track", "field"];
function setOverride(role, c) {
  if (ROLES.indexOf(role) < 0 || c.length < 3 || c.some((x) => !Number.isFinite(x))) return false;
  overrides[role] = [c[0], c[1], c[2], c.length >= 4 ? c[3] : 1];
  cacheSig = "";
  return true;
}
function setDark(v) {
  darkOverride = v === null ? null : v !== 0;
  cacheSig = "";
}
var cache = null;
var cacheSig = "";
function getcolorFn() {
  try {
    if (typeof max !== "undefined" && max && typeof max.getcolor === "function") return (id) => max.getcolor(id);
  } catch (e) {
  }
  return null;
}
function currentPalette() {
  const gc = getcolorFn();
  let sig = "x";
  if (gc) {
    try {
      const fg = colorOf(gc("live_control_fg"));
      const acc = colorOf(gc("live_control_selection"));
      sig = `${fg ? luminance(fg) > 0.45 ? 1 : 0 : "-"}|${acc ? acc.map((x) => Math.round(x * 255)).join(",") : "-"}`;
    } catch (e) {
      sig = "e";
    }
  }
  if (cache && sig === cacheSig) return cache;
  let p = themePalette(gc);
  if (darkOverride !== null && darkOverride !== p.dark) {
    const acc = p.accent;
    p = themePalette(() => darkOverride ? [0.8, 0.8, 0.8, 1] : [0.1, 0.1, 0.1, 1]);
    p.accent = acc;
  }
  for (const k of Object.keys(overrides)) p[k] = overrides[k];
  cache = p;
  cacheSig = sig;
  return p;
}
function memoByPalette(fn) {
  let lastP = null;
  let last;
  return (p) => {
    if (p !== lastP) {
      last = fn(p);
      lastP = p;
    }
    return last;
  };
}
function rectsPath(r, n, offset = 0) {
  for (let i = 0; i < n; i++) {
    const j = offset + 4 * i;
    mgraphics.rectangle(r[j], r[j + 1], r[j + 2], r[j + 3]);
  }
}
function rgba(c, alpha = 1) {
  mgraphics.set_source_rgba(c[0], c[1], c[2], c[3] * alpha);
}
function rgbaMix(a, b, t) {
  mgraphics.set_source_rgba(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t);
}
function setFont(size, bold = false) {
  mgraphics.select_font_face(bold ? FONT_BOLD : FONT);
  mgraphics.set_font_size(size);
}
function measure(s) {
  return mgraphics.text_measure(s)[0];
}
function text(s, x, y, c, size, bold = false, align = "left") {
  setFont(size, bold);
  const w = measure(s);
  const tx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  rgba(c);
  mgraphics.move_to(Math.round(tx), Math.round(y));
  mgraphics.show_text(s);
  return w;
}
function fillRect(x, y, w, h, c) {
  if (w <= 0 || h <= 0) return;
  rgba(c);
  mgraphics.rectangle(x, y, w, h);
  mgraphics.fill();
}
function roundRect(x, y, w, h, r) {
  mgraphics.rectangle_rounded(x, y, w, h, 2 * r, 2 * r);
}
function polyline(pts) {
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) mgraphics.move_to(pts[i][0], pts[i][1]);
    else mgraphics.line_to(pts[i][0], pts[i][1]);
  }
}
function nullSymbol(x, y, r, c) {
  rgba(c);
  mgraphics.set_line_width(1);
  mgraphics.ellipse(x - r, y - r, 2 * r, 2 * r);
  mgraphics.stroke();
  mgraphics.move_to(x - r - 1, y + r + 1);
  mgraphics.line_to(x + r + 1, y - r - 1);
  mgraphics.stroke();
}
function nums(a) {
  return a.map((x) => Number(x));
}

// devices/tg/js/src/scope_model.ts
var W2 = 160;
var H2 = 157;
function inRect(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
function clamp3(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
var HEADER_BASE = 12;
var SCOPE_TAB = { x: 2, y: 0, w: 37, h: 16 };
var NET_TAB = { x: 39, y: 0, w: 26, h: 16 };
var SCOPE_TEXT_X = 5;
var NET_TEXT_X = 41;
var CENTER_PILL = { x: 115, y: 3, w: 41, h: 12 };
var SQUARE = { x: 15, y: 16, w: 130, h: 130 };
var FOOTER_BASE = 154;
var FOOTER_X = 5;
var FOOTER_W = W2 - 8;
var VIEW_SCOPE = 0;
var VIEW_NET = 1;
var VIEW_LR = 2;
var LR_GLYPH = { x: 140, y: 147, w: 14, h: 7 };
var LR_HIT = { x: 132, y: 141, w: 27, h: 16 };
var LR_FRAMES = 480;
function scopePoint(f, a) {
  return [SQUARE.x + (clamp3(f, -1, 1) + 1) / 2 * SQUARE.w, SQUARE.y + (1 - (clamp3(a, -1, 1) + 1) / 2) * SQUARE.h];
}
function crossPoint(mx, my) {
  return [SQUARE.x + clamp3(mx / MACRO_MAX, 0, 1) * SQUARE.w, SQUARE.y + (1 - clamp3(my / MACRO_MAX, 0, 1)) * SQUARE.h];
}
function macroAt(x, y) {
  const nx = clamp3((x - SQUARE.x) / SQUARE.w, 0, 1);
  const ny = clamp3(1 - (y - SQUARE.y) / SQUARE.h, 0, 1);
  return [round5(nx * MACRO_MAX), round5(ny * MACRO_MAX)];
}
function round5(x) {
  return Math.round(x * 1e5) / 1e5;
}
function headerHit(x, y, view2) {
  if (inRect(x, y, SCOPE_TAB)) return "scope";
  if (inRect(x, y, NET_TAB)) return "net";
  if (view2 === VIEW_SCOPE && inRect(x, y, CENTER_PILL)) return "center";
  return null;
}
var NET_CX = 80;
var NET_CY = 82;
var NET_R = 54;
var NODE_R = 7.5;
function ringAngle(pos) {
  return (-90 + (clamp3(pos, 0, 8) + 1) * 40) * Math.PI / 180;
}
function ringPoint(pos, r = NET_R) {
  const a = ringAngle(pos);
  return [NET_CX + Math.cos(a) * r, NET_CY + Math.sin(a) * r];
}
function nullPoint() {
  return [NET_CX, NET_CY - NET_R];
}
function nodeAt(x, y) {
  for (let k = 0; k < NV; k++) {
    const [nx, ny] = ringPoint(k);
    if ((x - nx) * (x - nx) + (y - ny) * (y - ny) <= (NODE_R + 2) * (NODE_R + 2)) return k;
  }
  return -1;
}
function arrowPath(pos, k, n = 24) {
  const [sx, sy] = ringPoint(pos);
  const [tx, ty] = ringPoint(k, NET_R - 8);
  const mx = (sx + tx) / 2;
  const my = (sy + ty) / 2;
  const qx = mx + (NET_CX - mx) * 0.55;
  const qy = my + (NET_CY - my) * 0.55;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push([u * u * sx + 2 * u * t * qx + t * t * tx, u * u * sy + 2 * u * t * qy + t * t * ty]);
  }
  return pts;
}
function dashes(pts, on = 2, off = 2) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    if (i % (on + off) < on) out.push([pts[i], pts[i + 1]]);
  }
  return out;
}
function dotLevel(age) {
  return 0.25 + 0.6 * clamp3(age, 0, 1);
}
function dotLevelHi(age) {
  return 0.5 + 0.5 * clamp3(age, 0, 1);
}
var AGE_BUCKETS = 6;
function ageBucket(age) {
  return Math.min(AGE_BUCKETS - 1, Math.floor(clamp3(age, 0, 1) * AGE_BUCKETS));
}
var DOT_GROUPS = 2;
var ScopeDots = class {
  constructor(cap = RING_FRAMES) {
    this.lastN = -1;
    this.lastFocus = -2;
    this.cap = cap;
    this.xy = new Float32Array(DOT_GROUPS * AGE_BUCKETS * cap * 2);
    this.counts = new Int32Array(DOT_GROUPS * AGE_BUCKETS);
    this.rowCap = Math.ceil(cap / NV) + 1;
    this.tx = new Float32Array(NV * this.rowCap * 2);
    this.tb = new Uint8Array(NV * this.rowCap);
    this.tn = new Int32Array(NV);
    this.key = new Int32Array(cap * 2);
    this.lastKey = new Int32Array(cap * 2);
  }
  /**
   * Sort the ring frames read oldest first, given as up to two chunks (f0, a0) and (f1, a1) (the wrap),
   * frame `first` belonging to voice first mod 8. Returns true when the picture differs from the last
   * fill. Non-finite points are left out. stride > 1 keeps every stride-th row of 8 frames (counted
   * from the oldest frame read; with `first` a multiple of 8 a row is one point per voice).
   */
  fill(f0, a0, f1, a1, first, focus2, stride = 1) {
    const n0 = Math.min(f0.length, a0.length);
    const n1 = f1 && a1 ? Math.min(f1.length, a1.length) : 0;
    const n = Math.min(this.cap, n0 + n1);
    this.counts.fill(0);
    this.tn.fill(0);
    let changed2 = n !== this.lastN || focus2 !== this.lastFocus;
    const sx = SQUARE.x;
    const sy = SQUARE.y;
    const sw = SQUARE.w / 2;
    const sh = SQUARE.h / 2;
    const rows = stride > 1 ? Math.floor(stride) : 1;
    for (let i = 0; i < n; i++) {
      if (rows > 1 && Math.floor(i / NV) % rows !== 0) {
        this.key[2 * i] = -2e5;
        this.key[2 * i + 1] = -2e5;
        continue;
      }
      const fv = i < n0 ? Number(f0[i]) : Number(f1[i - n0]);
      const av = i < n0 ? Number(a0[i]) : Number(a1[i - n0]);
      let kx = -1e5;
      let ky = -1e5;
      const tv = (first + i) % NV;
      const tj = tv * this.rowCap + this.tn[tv];
      const tk = this.tn[tv] < this.rowCap;
      if (tk) {
        this.tx[2 * tj] = NaN;
        this.tx[2 * tj + 1] = NaN;
        this.tb[tj] = n > 1 ? Math.min(AGE_BUCKETS - 1, Math.floor(i / (n - 1) * AGE_BUCKETS)) : AGE_BUCKETS - 1;
        this.tn[tv]++;
      }
      if (Number.isFinite(fv) && Number.isFinite(av)) {
        const x = sx + ((fv < -1 ? -1 : fv > 1 ? 1 : fv) + 1) * sw;
        const y = sy + (1 - (av < -1 ? -1 : av > 1 ? 1 : av)) * sh;
        const voice = (first + i) % NV;
        const g = voice === focus2 ? 1 : 0;
        const b = n > 1 ? Math.min(AGE_BUCKETS - 1, Math.floor(i / (n - 1) * AGE_BUCKETS)) : AGE_BUCKETS - 1;
        const list = g * AGE_BUCKETS + b;
        const j = (list * this.cap + this.counts[list]) * 2;
        this.xy[j] = x;
        this.xy[j + 1] = y;
        this.counts[list]++;
        if (tk) {
          this.tx[2 * tj] = x;
          this.tx[2 * tj + 1] = y;
        }
        kx = Math.round(x * 2);
        ky = Math.round(y * 2);
      }
      this.key[2 * i] = kx;
      this.key[2 * i + 1] = ky;
      if (!changed2 && (kx !== this.lastKey[2 * i] || ky !== this.lastKey[2 * i + 1])) changed2 = true;
    }
    const t = this.lastKey;
    this.lastKey = this.key;
    this.key = t;
    this.lastN = n;
    this.lastFocus = focus2;
    return changed2;
  }
  /** Forget the last picture (the next fill reports a change). */
  invalidate() {
    this.lastN = -1;
  }
};
function scopeStateKey(key2, st2, view2, focus2) {
  if (view2 === VIEW_NET) {
    for (let k = 0; k < NV; k++) {
      key2.pushQ(st2.frx[k], 0.01);
      key2.pushQ(st2.arx[k], 0.01);
      key2.pushQ(Math.abs(st2.slot[k]), 0.01);
    }
  }
  if (focus2 >= 0 && focus2 < NV) {
    key2.pushQ(st2.frx[focus2], 0.05);
    key2.pushQ(st2.arx[focus2], 0.05);
  }
  key2.push(st2.live ? 1 : 0);
}
var SCOPE_KEY_SIZE = 3 * NV + 16;

// devices/tg/js/src/tg_d_scope.ts
inlets = 1;
outlets = 3;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;
var stateBuf = null;
var scopeBuf = null;
var gs = emptyGuest();
var st = gs.base;
var dots = new ScopeDots(RING_FRAMES);
var persistFrames = PERSIST_FRAMES;
var values = [0, 1, 2, 3].map(() => new Array(NV).fill(0.5));
var levels = new Array(NV).fill(1);
var pv = { power: 0.504, alt: 0.504, macx: MACRO_CENTER, macy: MACRO_CENTER };
var viewValue = VIEW_SCOPE;
var hoverV = -1;
var selectV = -1;
var padDrag = false;
var key = new FrameKey(SCOPE_KEY_SIZE + GUEST_SCOPE_KEY_EXTRA);
var dirty = true;
var timer = new Task(tick);
timer.interval = tickMs(SCOPE_FPS);
function readData() {
  if (stateBuf) {
    try {
      decodeGuestInto(stateBuf.peek(1, 0, GUEST_STATE_FRAMES), gs);
      for (let k = 0; k < NV; k++) {
        st.frx[k] = gs.rf[k];
        st.arx[k] = gs.ra[k];
      }
    } catch (e) {
    }
  }
  let moved = false;
  const tr = prof.on ? prof.now() : 0;
  if (scopeBuf && viewValue === VIEW_SCOPE) {
    try {
      const spans = ringSpans(st.ring, persistFrames);
      if (spans.length) {
        const f0 = scopeBuf.peek(1, spans[0].start, spans[0].n);
        const a0 = scopeBuf.peek(2, spans[0].start, spans[0].n);
        const f1 = spans.length > 1 ? scopeBuf.peek(1, spans[1].start, spans[1].n) : null;
        const a1 = spans.length > 1 ? scopeBuf.peek(2, spans[1].start, spans[1].n) : null;
        moved = dots.fill(arr(f0), arr(a0), f1 && arr(f1), a1 && arr(a1), spans[0].start, focus(), SCOPE_STRIDE);
      }
    } catch (e) {
    }
  }
  if (prof.on) prof.add("ring", prof.now() - tr);
  scopeStateKey(key, st, viewValue, focus());
  if (viewValue === VIEW_NET) guestScopeKey(key, gs);
  return key.commit() || moved;
}
function arr(x) {
  return typeof x === "number" ? [x] : x;
}
function redrawNow() {
  dirty = false;
  mgraphics.redraw();
}
function invalidate() {
  dirty = true;
  if (!timer.running) mgraphics.redraw();
}
function tick() {
  const t0 = prof.on ? prof.now() : 0;
  const changedNow = readData();
  if (prof.on) prof.add("tick", prof.now() - t0);
  if (changedNow || dirty) {
    dirty = false;
    mgraphics.redraw();
  }
}
function focus() {
  return hoverV >= 0 ? hoverV : selectV;
}
function buffers(state, scope) {
  stateBuf = state ? new Buffer(String(state)) : null;
  scopeBuf = scope ? new Buffer(String(scope)) : null;
  dots.invalidate();
  key.invalidate();
  readData();
  if (!timer.running) timer.repeat();
  redrawNow();
}
function view(v) {
  const nv = Number(v) ? VIEW_NET : VIEW_SCOPE;
  padDrag = false;
  if (nv === viewValue) return;
  viewValue = nv;
  dots.invalidate();
  readData();
  redrawNow();
}
function fps(v) {
  timer.interval = tickMs(Number(v));
}
function persist(v) {
  const n = Math.round(Number(v) / NV) * NV;
  if (n >= 8 && n <= RING_FRAMES) persistFrames = n;
}
function hover(v) {
  const k = Math.round(Number(v)) - 1;
  const h = k >= 0 && k < NV ? k : -1;
  if (h === hoverV) return;
  hoverV = h;
  invalidate();
}
function select(v) {
  const k = Math.round(Number(v)) - 1;
  const s = k >= 0 && k < NV ? k : -1;
  if (s === selectV) return;
  selectV = s;
  invalidate();
}
function rolecolor(role, ...c) {
  if (setOverride(String(role), nums(c))) invalidate();
}
function dark(v) {
  setDark(Number(v));
  invalidate();
}
function anything(...args) {
  const name = String(messagename);
  const n = Number(args[0]);
  if (!Number.isFinite(n)) return;
  if (name in pv) {
    if (padDrag && (name === "macx" || name === "macy")) return;
    if (pv[name] === n) return;
    pv[name] = n;
    if ((name === "macx" || name === "macy") && viewValue !== VIEW_SCOPE) return;
    if ((name === "power" || name === "alt") && focus() < 0 && st.live) return;
  } else {
    const p = parseParamName(name);
    if (!p) return;
    const voice = "lvl" in p ? p.lvl : p.v;
    if ("lvl" in p) {
      if (levels[p.lvl] === n) return;
      levels[p.lvl] = n;
    } else {
      if (values[p.ch][p.v] === n) return;
      values[p.ch][p.v] = n;
    }
    if (voice !== focus() && (st.live || viewValue !== VIEW_NET)) return;
  }
  invalidate();
}
function bang() {
  readData();
  redrawNow();
}
var prof = new Prof();
function profile(v) {
  if (Number(v)) prof.start();
  else if (prof.on) post(`tg_prof d_scope ${JSON.stringify(prof.stop())}
`);
}
function notifydeleted() {
  timer.cancel();
}
function setMacro(mx, my) {
  if (mx !== pv.macx) outlet(0, "macx", mx);
  if (my !== pv.macy) outlet(0, "macy", my);
  pv.macx = mx;
  pv.macy = my;
  redrawNow();
}
function setView(v) {
  if (v === viewValue) return;
  viewValue = v;
  padDrag = false;
  outlet(1, "view", v);
  dots.invalidate();
  readData();
  redrawNow();
}
function setHover(k) {
  if (k === hoverV) return;
  hoverV = k;
  outlet(2, "hover", k + 1);
  redrawNow();
}
function onclick(x, y) {
  const hh = headerHit(x, y, viewValue);
  if (hh === "scope") return setView(VIEW_SCOPE);
  if (hh === "net") return setView(VIEW_NET);
  if (hh === "center") return setMacro(MACRO_CENTER, MACRO_CENTER);
  if (viewValue === VIEW_SCOPE) {
    if (inRect(x, y, SQUARE)) {
      padDrag = true;
      const [mx, my] = macroAt(x, y);
      setMacro(mx, my);
    }
    return;
  }
  const k = nodeAt(x, y);
  if (k >= 0 && k !== selectV) {
    selectV = k;
    outlet(2, "select", k + 1);
    redrawNow();
  }
}
function ondrag(x, y, but) {
  if (!padDrag) return;
  if (!but) {
    padDrag = false;
    return;
  }
  const [mx, my] = macroAt(x, y);
  setMacro(mx, my);
}
function ondblclick(x, y) {
  padDrag = false;
  if (viewValue === VIEW_SCOPE && inRect(x, y, SQUARE)) setMacro(MACRO_CENTER, MACRO_CENTER);
}
function onidle(x, y) {
  if (viewValue === VIEW_NET) setHover(nodeAt(x, y));
}
function onidleout() {
  if (viewValue === VIEW_NET) setHover(-1);
}
var shades = memoByPalette((p) => ({
  dl: mixColor(p.disp, p.label, 0.55),
  pill: mixColor(p.disp, p.label, 0.5),
  axis: mixColor(p.disp, p.label, 0.12),
  ring: mixColor(p.disp, p.label, 0.22),
  nullCol: mixColor(p.disp, p.label, 0.7)
}));
function drawHeader(p) {
  const c = shades(p);
  const scope = viewValue === VIEW_SCOPE;
  text("SCOPE", SCOPE_TEXT_X, HEADER_BASE, scope ? p.text : c.dl, 9.5, scope);
  text("NET", NET_TEXT_X, HEADER_BASE, scope ? c.dl : p.text, 9.5, !scope);
  if (scope) {
    const r = CENTER_PILL;
    rgba(c.pill);
    mgraphics.set_line_width(1);
    roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 5.5);
    mgraphics.stroke();
    text("Center", r.x + r.w / 2 + 0.5, r.y + 9, c.dl, 8, false, "center");
  }
}
function drawScope(p, f) {
  const s = SQUARE;
  fillRect(s.x + Math.floor(s.w / 2), s.y, 1, s.h, shades(p).axis);
  fillRect(s.x, s.y + Math.floor(s.h / 2), s.w, 1, shades(p).axis);
  for (let g = 0; g < DOT_GROUPS; g++) {
    const on = g === 1;
    const col = on ? p.accent : p.text;
    const dimmed = f >= 0 && !on ? 0.4 : 1;
    const sz = on ? 1.6 : 1.2;
    const hs = sz / 2;
    for (let b = 0; b < AGE_BUCKETS; b++) {
      const list = g * AGE_BUCKETS + b;
      const n = dots.counts[list];
      if (!n) continue;
      const o = list * dots.cap * 2;
      for (let i = 0; i < n; i++) mgraphics.rectangle(dots.xy[o + 2 * i] - hs, dots.xy[o + 2 * i + 1] - hs, sz, sz);
      rgbaMix(p.disp, col, dotLevel((b + 0.5) / AGE_BUCKETS) * dimmed);
      mgraphics.fill();
    }
  }
  const [cx, cy] = crossPoint(pv.macx, pv.macy);
  rgba(p.accent);
  mgraphics.set_line_width(1.4);
  mgraphics.ellipse(cx - 5, cy - 5, 10, 10);
  mgraphics.stroke();
  mgraphics.set_line_width(1.2);
  mgraphics.set_line_cap("butt");
  mgraphics.move_to(cx - 9, cy);
  mgraphics.line_to(cx - 6, cy);
  mgraphics.move_to(cx + 6, cy);
  mgraphics.line_to(cx + 9, cy);
  mgraphics.move_to(cx, cy - 9);
  mgraphics.line_to(cx, cy - 6);
  mgraphics.move_to(cx, cy + 6);
  mgraphics.line_to(cx, cy + 9);
  mgraphics.stroke();
}
function drawNet(p, f) {
  const c = shades(p);
  rgba(c.ring);
  mgraphics.set_line_width(1);
  mgraphics.ellipse(NET_CX - NET_R, NET_CY - NET_R, 2 * NET_R, 2 * NET_R);
  mgraphics.stroke();
  const [ex, ey] = nullPoint();
  const top = topNode(gs.listen, gs.guest);
  if (top.label === "in") {
    rgbaMix(p.disp, p.text, 0.15 + 0.6 * top.level);
    mgraphics.ellipse(ex - NODE_R, ey - NODE_R, 2 * NODE_R, 2 * NODE_R);
    mgraphics.fill();
    text("In", ex + 0.5, ey + 3.5, top.level > 0.55 ? p.disp : p.text, 9.5, false, "center");
  } else {
    rgba(p.disp);
    mgraphics.ellipse(ex - 6, ey - 6, 12, 12);
    mgraphics.fill();
    nullSymbol(ex, ey, 3.5, c.nullCol);
  }
  const fr = (k) => st.live ? st.frx[k] : freqRead(values[CH_FREQ][k], st.xyf[CH_FREQ], pv.alt);
  const ar = (k) => st.live ? st.arx[k] : ampRead(values[CH_AMP][k], st.xyf[CH_AMP], pv.alt);
  mgraphics.set_line_cap("butt");
  const level = f < 0 ? 0.6 : 0.25;
  mgraphics.set_line_width(1);
  rgbaMix(p.disp, p.freq, level);
  for (let k = 0; k < NV; k++) if (k !== f) polyline(arrowPath(fr(k), k));
  mgraphics.stroke();
  rgbaMix(p.disp, p.amp, level);
  for (let k = 0; k < NV; k++) if (k !== f) for (const seg of dashes(arrowPath(ar(k), k))) polyline(seg);
  mgraphics.stroke();
  if (f >= 0) {
    mgraphics.set_line_width(1.3);
    rgba(p.freq);
    polyline(arrowPath(fr(f), f));
    mgraphics.stroke();
    rgba(p.amp);
    for (const seg of dashes(arrowPath(ar(f), f))) polyline(seg);
    mgraphics.stroke();
  }
  for (let k = 0; k < NV; k++) {
    const [nx, ny] = ringPoint(k);
    const tv = Math.abs(st.slot[k]);
    rgbaMix(p.disp, p.text, 0.15 + 0.6 * tv);
    mgraphics.ellipse(nx - NODE_R, ny - NODE_R, 2 * NODE_R, 2 * NODE_R);
    mgraphics.fill();
    if (k === f) {
      rgba(p.accent);
      mgraphics.set_line_width(1.5);
      mgraphics.ellipse(nx - NODE_R, ny - NODE_R, 2 * NODE_R, 2 * NODE_R);
      mgraphics.stroke();
    }
    text(String(k + 1), nx + 0.5, ny + 3.5, tv > 0.55 ? p.disp : p.text, 9.5, false, "center");
  }
}
function drawFooter(p, f) {
  if (f >= 0) {
    const live = st.live;
    const u = {
      voice: f,
      fm: fmHz(values[CH_FM][f], st.xyf[CH_FM], pv.power),
      frx: live ? st.frx[f] : freqRead(values[CH_FREQ][f], st.xyf[CH_FREQ], pv.alt),
      arx: live ? st.arx[f] : ampRead(values[CH_AMP][f], st.xyf[CH_AMP], pv.alt),
      band: bandHz(values[CH_BAND][f], st.xyf[CH_BAND]),
      level: levels[f]
    };
    setFont(8.5);
    text(footerText(u, FOOTER_W, measure), FOOTER_X, FOOTER_BASE, p.text, 8.5);
    return;
  }
  const hint = viewValue === VIEW_SCOPE ? "x freq read \xB7 y amp read" : "click a node: select";
  text(hint, FOOTER_X, FOOTER_BASE, shades(p).dl, 8);
}
function paint() {
  if (!prof.on) return paintFrame();
  const t0 = prof.now();
  paintFrame();
  prof.add("paint", prof.now() - t0);
}
function paintFrame() {
  const p = currentPalette();
  const w = mgraphics.size[0];
  const h = mgraphics.size[1];
  rgba(p.disp);
  roundRect(0, 0, w, h, 3);
  mgraphics.fill();
  const f = focus();
  drawHeader(p);
  if (viewValue === VIEW_SCOPE) drawScope(p, f);
  else drawNet(p, f);
  drawFooter(p, f);
}
