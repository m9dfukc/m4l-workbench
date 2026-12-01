// GENERATED from devices/tg/js/src/tg_c_voices.ts by tools/js-build.mjs - do not edit.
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
var ST_RING = 44;
var ST_D = 45;
var ST_BPM = 46;
var ST_PLAY = 47;
var XYF_FRAME = [2, 0, 1, 3];
var RING_FRAMES = 2048;
var PERSIST_FRAMES = 640;
var SCOPE_STRIDE = 2;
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
function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
function firstNumber(v) {
  if (v === null || v === void 0) return NaN;
  if (typeof v === "object" && v.length !== void 0) return v.length ? parseFloat(v[0]) : NaN;
  return parseFloat(v);
}
function normOf(v, lo, hi, exponent) {
  if (!(hi > lo)) return 0;
  var n = clamp((v - lo) / (hi - lo), 0, 1);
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
    var k = clamp(Math.round(v), 0, enumLabels.length - 1);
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
  if (col[0] > 0.99 && col[1] < 0.01 && col[2] > 0.99) return clamp(col[3], 0, 1);
  return 0;
}
function editIcon(label) {
  switch (label) {
    case "Draw":
      return [
        [[-5, 4], [4, -5]],
        [[-5, 4], [-6, 5.5]]
      ];
    case "Morph":
      return [[[-6, 3], [-2, -4], [2, 3], [6, -4]]];
    case "Rand":
      return [[[-5, -5], [5, -5], [5, 5], [-5, 5], [-5, -5]]];
    default:
      return null;
  }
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

// devices/tg/js/src/voices_model.ts
var W = 288;
var H = 94;
var PITCH = 36;
var COL_W = 34;
var OSC_Y = 0;
var OSC_H = 11;
var FB_Y = 13;
var AB_Y = 18;
var BAND_H = 4;
var BAR_Y = 24;
var BAR_H = 68;
var HEAD_X0 = 17;
var HEAD_EDGE = 287;
var FINE = 0.1;
function clamp2(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
function colX(k) {
  return PITCH * k;
}
function columnAt(x) {
  return clamp2(Math.floor(x / PITCH), 0, NV - 1);
}
function hoverAt(x, y) {
  if (x < 0 || x >= W || y < 0 || y >= H) return -1;
  return columnAt(x);
}
function valueAt(y) {
  return clamp2((BAR_Y + BAR_H - y) / (BAR_H - 1), 0, 1);
}
function barTop(v) {
  return BAR_Y + BAR_H - clamp2(v, 0, 1) * (BAR_H - 1);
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
    out[c1] = clamp2(v1, 0, 1);
    return out;
  }
  const lo = Math.min(c0, c1);
  const hi = Math.max(c0, c1);
  for (let c = lo; c <= hi; c++) {
    if (c === c1) {
      out[c] = clamp2(v1, 0, 1);
      continue;
    }
    const cx = colX(c) + COL_W / 2;
    const t = clamp2((cx - x0) / (x1 - x0), 0, 1);
    out[c] = clamp2(v0 + t * (v1 - v0), 0, 1);
  }
  return out;
}
var MODE_DRAW = 0;
var MODE_MORPH = 1;
var MODE_RAND = 2;
function startGesture(mode2, vals, x, y, shift, cmd, rng = Math.random) {
  const col = columnAt(x);
  const v = valueAt(y);
  const w = new Array(NV).fill(0);
  let kind;
  if (mode2 === MODE_MORPH) kind = "morph";
  else if (mode2 === MODE_RAND) {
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
      out[g.col] = clamp2(g.snap[g.col] + d * FINE, 0, 1);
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
  return mid - clamp2(r, -1, 1) * (OSC_H / 2 - 1);
}
function voicesStateKey(key2, st2, chan2) {
  for (let k = 0; k < NV; k++) {
    key2.pushQ(oscY(st2.osc[k]), 0.5);
    key2.pushQ(st2.slot[k], 1 / 64);
    key2.push(Math.round(headX(st2.frx[k])) + (headParked(st2.frx[k]) ? 1e3 : 0));
    key2.push(Math.round(headX(st2.arx[k])) + (headParked(st2.arx[k]) ? 1e3 : 0));
  }
  key2.pushQ(st2.xyf[chan2] ?? 1, 0.01);
}
var VOICES_KEY_SIZE = 4 * NV + 16;

// devices/tg/js/src/chord_model.ts
var RATIOS = [1 / 8, 1 / 4, 1 / 3, 1 / 2, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 12, 16];
var RATIO_STEPS = RATIOS.length;
var RATIO_ONE = 4;
var MODE_POLY = 0;
var MODE_STACK = 1;
var MODE_DRONE = 2;
var MODES = ["Poly", "Stack", "Drone"];
var ALT_DEFAULT = 0.504;
function ratioIndex(v, m = 1) {
  const x = Number.isFinite(v * m) ? v * m : 0;
  return Math.max(0, Math.min(RATIO_STEPS - 1, Math.floor(x * RATIO_STEPS)));
}
function ratioOf(v, m = 1) {
  return RATIOS[ratioIndex(v, m)];
}
function ratioValue(k) {
  const i = Math.max(0, Math.min(RATIO_STEPS - 1, Math.round(k)));
  return (i + 0.5) / RATIO_STEPS;
}
function snapRatio(v) {
  return ratioValue(ratioIndex(v, 1));
}
function ratioText(r) {
  if (!(r > 0) || !Number.isFinite(r)) return "";
  if (r < 1) return `\xF7${Math.round(1 / r)}`;
  return `\xD7${Number.isInteger(r) ? String(r) : String(Math.round(r * 100) / 100)}`;
}
function inverseRead(p, alt = ALT_DEFAULT) {
  if (!(p > 0)) return 0;
  if (p >= 8) return 1;
  return solve((x) => 8 * corr(x, alt), p, 0, 1);
}
function chainFreqReads(alt = ALT_DEFAULT) {
  const out = [1];
  for (let k = 2; k <= NV; k++) out.push(inverseRead(k - 2, alt));
  return out;
}
function bandOffsetSt(v, m = 1) {
  return (v * m - 0.5) * 96;
}
function bandText(st2) {
  if (!Number.isFinite(st2)) return "";
  const r = Math.round(st2);
  if (r === 0) return "key";
  return `${r > 0 ? "+" : "\u2212"}${Math.abs(r)} st`;
}
var NAMES = ["C", "C\u266F", "D", "D\u266F", "E", "F", "F\u266F", "G", "G\u266F", "A", "A\u266F", "B"];
function noteName(n) {
  if (!Number.isFinite(n)) return "";
  const k = Math.round(n);
  return `${NAMES[(k % 12 + 12) % 12]}${Math.floor(k / 12) - 2}`;
}
function zonesC(ch, m, power, alt, mode2) {
  if (mode2 === MODE_DRONE || ch === CH_FREQ || ch === CH_AMP) return zoneLines(ch, m, power, alt);
  const f = m > 1e-6 ? m : 1;
  let v;
  let mark;
  if (ch === CH_BAND) {
    v = 0.5 / f;
    mark = "key";
  } else return [];
  return v > 0 && v < 1 ? [{ value: v, mark }] : [];
}
var ENV_SILENT = 1e-3;
function noteCells(mode2, notes, gates, envs2, stamps) {
  const out = [];
  if (mode2 === MODE_DRONE) {
    for (let k = 0; k < NV; k++) out.push({ text: "\xB7", state: "none", level: 0 });
    return out;
  }
  let held = false;
  let best = -1;
  let last = -1;
  let lastStamp = 0;
  for (let k = 0; k < NV; k++) {
    if (gates[k] > 0) {
      held = true;
      if (best < 0 || stamps[k] > stamps[best]) best = k;
    }
    if (stamps[k] > lastStamp) {
      lastStamp = stamps[k];
      last = k;
    }
  }
  for (let k = 0; k < NV; k++) {
    const env = envs2 ? Math.max(0, Math.min(1, envs2[k] || 0)) : 0;
    const src = mode2 === MODE_STACK ? best >= 0 ? best : last : k;
    const gate2 = mode2 === MODE_STACK ? held : gates[k] > 0;
    if (src < 0 || !(stamps[src] > 0)) {
      out.push({ text: "\u2013", state: "none", level: 0 });
      continue;
    }
    const text2 = noteName(notes[src]);
    if (gate2) out.push({ text: text2, state: "held", level: envs2 ? env : 1 });
    else if (envs2 && env > ENV_SILENT) out.push({ text: text2, state: "release", level: env });
    else out.push({ text: text2, state: "off", level: 0 });
  }
  return out;
}
function footerTextC(u, maxw, measure2) {
  const head = `${u.voice + 1} \xB7 ${ratioText(u.ratio)}${u.note === null ? "" : ` \xB7 ${noteName(u.note)}`}`;
  const reads = `${u.frx.toFixed(1)} / ${u.arx.toFixed(1)}`;
  const band = bandText(u.bandSt);
  const lvl = `L ${u.level.toFixed(2)}`;
  const forms = [`${head} \xB7 ${reads} \xB7 ${band} \xB7 ${lvl}`, `${head} \xB7 ${reads} \xB7 ${band}`, `${head} \xB7 ${band}`, head];
  for (const s of forms) if (measure2(s) <= maxw) return s;
  let t = forms[forms.length - 1];
  while (t.length > 1 && measure2(`${t}\u2026`) > maxw) t = t.slice(0, -1);
  return `${t}\u2026`;
}
function modeOf(v) {
  const m = Math.round(Number(v));
  return m === MODE_STACK || m === MODE_DRONE ? m : MODE_POLY;
}
var ST_ENV = 48;
var STATE_FRAMES_C = 56;
function decodeEnvs(a) {
  if (!a || a.length < STATE_FRAMES_C) return null;
  const out = [];
  for (let k = 0; k < NV; k++) {
    const x = Number(a[ST_ENV + k]);
    out.push(Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0);
  }
  return out;
}

// devices/tg/js/src/tg_c_voices.ts
inlets = 1;
outlets = 4;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;
var FLASH_MS = 80;
var stateBuf = null;
var st = emptyState();
var prevResets = new Array(NV).fill(0);
var resetsKnown = false;
var flashUntil = new Array(NV).fill(0);
var lastXyQ = Number.NaN;
var values = [0, 1, 2, 3].map((c) => new Array(NV).fill(c === CH_FM ? ratioValue(RATIO_ONE) : 0.5));
var levels = new Array(NV).fill(1);
var curves = { power: 0.504, alt: 0.504 };
var chan = 0;
var editMode = 0;
var modeValue = MODE_POLY;
var envs = null;
var hoverV = -1;
var selectV = -1;
var gesture = null;
var sent = [];
var key = new FrameKey(VOICES_KEY_SIZE + NV + 1);
var dirty = true;
var gate = new FrameGate(VOICES_FPS);
var pendingState = false;
var timer = new Task(tick);
timer.interval = FRAME_MS;
function arr(x) {
  return Array.isArray(x) ? x : [Number(x)];
}
function readState() {
  if (!stateBuf) return;
  try {
    let a;
    try {
      a = arr(stateBuf.peek(1, 0, STATE_FRAMES_C));
    } catch (e) {
      a = arr(stateBuf.peek(1, 0, 48));
    }
    decodeStateInto(a, st);
    envs = decodeEnvs(a);
  } catch (e) {
  }
}
function redrawNow() {
  dirty = false;
  pendingState = false;
  gate.mark(Date.now());
  mgraphics.redraw();
}
function invalidate() {
  dirty = true;
  if (!timer.running) mgraphics.redraw();
}
function tick() {
  const t0 = prof.on ? prof.now() : 0;
  readState();
  if (prof.on) prof.add("read", prof.now() - t0);
  const now = Date.now();
  for (let v = 0; v < NV; v++) {
    if (resetsKnown && st.resets[v] !== prevResets[v]) {
      if (flashUntil[v] === 0) outlet(3, "flash", v + 1, 1);
      flashUntil[v] = now + FLASH_MS;
    } else if (flashUntil[v] !== 0 && now >= flashUntil[v]) {
      flashUntil[v] = 0;
      outlet(3, "flash", v + 1, 0);
    }
    prevResets[v] = st.resets[v];
  }
  resetsKnown = stateBuf !== null;
  sendFactor();
  voicesStateKey(key, st, chan);
  for (let k = 0; k < NV; k++) key.pushQ(envs ? envs[k] : 0, 1 / 32);
  key.push(modeValue);
  if (key.commit()) pendingState = true;
  const redraw = dirty || pendingState && gate.due(now);
  if (prof.on) prof.add("tick", prof.now() - t0);
  if (redraw) {
    dirty = false;
    pendingState = false;
    gate.mark(now);
    mgraphics.redraw();
  }
}
function fps(v) {
  gate.setFps(Number(v));
}
function sendFactor() {
  const q = Math.round(st.xyf[chan] * 100);
  if (q !== lastXyQ) {
    lastXyQ = q;
    outlet(3, "xy", factorText(st.xyf[chan]));
  }
}
function focus() {
  return hoverV >= 0 ? hoverV : selectV;
}
function snapping() {
  return chan === CH_FM && modeValue !== MODE_DRONE;
}
function buffers(state) {
  stateBuf = state ? new Buffer(String(state)) : null;
  resetsKnown = false;
  readState();
  if (!timer.running) timer.repeat();
  redrawNow();
}
function channel(v) {
  const c = Math.round(Number(v));
  if (!(c >= 0 && c <= 3)) return;
  chan = c;
  gesture = null;
  sendFactor();
  redrawNow();
}
function editmode(v) {
  const m = Math.round(Number(v));
  if (m >= 0 && m <= 2) editMode = m;
}
function mode(v) {
  const m = modeOf(v);
  if (m === modeValue) return;
  modeValue = m;
  gesture = null;
  redrawNow();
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
  if (name === "power" || name === "alt") {
    if (curves[name] === n) return;
    curves[name] = n;
  } else {
    const p = parseParamName(name);
    if (!p) return;
    if ("lvl" in p) {
      levels[p.lvl] = n;
      return;
    }
    if (gesture && p.ch === chan) return;
    const v = Math.max(0, Math.min(1, n));
    if (values[p.ch][p.v] === v) return;
    values[p.ch][p.v] = v;
    if (p.ch !== chan) return;
  }
  invalidate();
}
function bang() {
  readState();
  redrawNow();
}
var prof = new Prof();
function profile(v) {
  if (Number(v)) prof.start();
  else if (prof.on) post(`tg_prof c_voices ${JSON.stringify(prof.stop())}
`);
}
function notifydeleted() {
  timer.cancel();
}
function setHover(k) {
  if (k === hoverV) return;
  hoverV = k;
  outlet(2, "hover", k + 1);
  redrawNow();
}
function emitDrag(raw) {
  const next = snapping() ? raw.map(snapRatio) : raw;
  for (const k of changed(sent, next)) outlet(0, paramName(chan, k), round5(next[k]));
  sent = next.slice();
  values[chan] = next.slice();
}
function round5(x) {
  return Math.round(x * 1e5) / 1e5;
}
function onidle(x, y) {
  if (!gesture) setHover(hoverAt(x, y));
}
function onidleout() {
  if (!gesture) setHover(-1);
}
function onclick(x, y, _but, cmd, shift) {
  const k = columnAt(x);
  if (k !== selectV) {
    selectV = k;
    outlet(2, "select", k + 1);
  }
  setHover(k);
  if (!inBars(y)) {
    gesture = null;
    redrawNow();
    return;
  }
  const r = startGesture(editMode, values[chan], x, y, Boolean(shift), Boolean(cmd));
  gesture = r.g;
  sent = values[chan].slice();
  emitDrag(r.vals);
  redrawNow();
}
function ondrag(x, y, but) {
  if (!gesture) return;
  if (!but) {
    const g = gesture;
    gesture = null;
    for (const k of changed(g.snap, values[chan])) outlet(1, paramName(chan, k), round5(values[chan][k]));
    setHover(hoverAt(x, y));
    redrawNow();
    return;
  }
  if (gesture.kind === "free" || gesture.kind === "line") setHover(columnAt(x));
  emitDrag(dragGesture(gesture, values[chan], x, y));
  redrawNow();
}
function ondblclick(x, y) {
  gesture = null;
  if (!inBars(y)) return;
  const k = columnAt(x);
  const v = snapping() ? ratioValue(RATIO_ONE) : 0.5;
  values[chan][k] = v;
  outlet(0, paramName(chan, k), v);
  outlet(1, paramName(chan, k), v);
  redrawNow();
}
var shades = memoByPalette((p) => ({
  grid: mixColor(p.disp, p.label, 0.1),
  focusCol: mixColor(p.disp, p.accent, 0.12),
  centre: mixColor(p.disp, p.label, 0.3),
  step: mixColor(p.disp, p.text, 0.85),
  riser: mixColor(p.disp, p.text, 0.35),
  bar: mixColor(p.disp, p.text, 0.62),
  barDim: mixColor(p.disp, p.text, 0.42),
  freqDim: mixColor(p.disp, p.freq, 0.35),
  ampDim: mixColor(p.disp, p.amp, 0.35),
  freqPark: mixColor(p.disp, p.freq, 0.3),
  ampPark: mixColor(p.disp, p.amp, 0.3),
  zone: mixColor(p.disp, p.label, 0.55),
  hatch: mixColor(p.disp, p.label, 0.35),
  ratioOut: mixColor(p.disp, p.text, 0.8)
}));
function drawColumns(p, f) {
  const c = shades(p);
  const mid = Math.round(OSC_Y + OSC_H / 2) - 0.5;
  const ratios = snapping();
  if (envs && modeValue !== MODE_DRONE) {
    for (let k = 0; k < NV; k++) {
      if (k === f || !(envs[k] > 1e-3)) continue;
      rgbaMix(p.disp, p.accent, 0.09 * envs[k]);
      roundRect(colX(k), 0, COL_W, H, 2);
      mgraphics.fill();
    }
  }
  if (f >= 0) {
    rgba(c.focusCol);
    roundRect(colX(f), 0, COL_W, H, 2);
    mgraphics.fill();
  }
  rgba(c.centre);
  for (let k = 0; k < NV; k++) mgraphics.rectangle(colX(k) + 1, mid, 32, 1);
  mgraphics.fill();
  mgraphics.set_line_cap("butt");
  mgraphics.set_line_width(1.5);
  rgba(c.step);
  for (let k = 0; k < NV; k++) {
    const yy = oscY(st.osc[k]);
    mgraphics.move_to(colX(k) + 2, yy);
    mgraphics.line_to(colX(k) + 32, yy);
  }
  mgraphics.stroke();
  mgraphics.set_line_width(1);
  rgba(c.riser);
  for (let k = 1; k < NV; k++) {
    const x0 = colX(k);
    const ypv = oscY(st.osc[k - 1]);
    mgraphics.move_to(x0 - 2, ypv);
    mgraphics.line_to(x0 + 2, ypv);
    mgraphics.line_to(x0 + 2, oscY(st.osc[k]));
  }
  mgraphics.stroke();
  for (let k = 0; k < NV; k++) {
    const bw = k < NV - 1 ? 36 : 34;
    rgbaMix(p.disp, p.text, 0.06 + 0.7 * (st.slot[k] + 1) / 2);
    mgraphics.rectangle(colX(k), FB_Y, bw, BAND_H);
    mgraphics.rectangle(colX(k), AB_Y, bw, BAND_H);
    mgraphics.fill();
  }
  rgba(c.grid);
  for (let k = 0; k < NV; k++) mgraphics.rectangle(colX(k), BAR_Y, COL_W, BAR_H);
  mgraphics.fill();
  for (let pass = 0; pass < 2; pass++) {
    let any = false;
    for (let k = 0; k < NV; k++) {
      const bright = f < 0 || f === k;
      if (bright !== (pass === 0)) continue;
      const top = barTop(ratios ? snapRatio(values[chan][k]) : values[chan][k]);
      const bh = BAR_Y + BAR_H - top;
      if (bh <= 0.25) continue;
      mgraphics.rectangle(colX(k), top, COL_W, bh);
      any = true;
    }
    if (any) {
      rgba(pass === 0 ? c.bar : c.barDim);
      mgraphics.fill();
    }
  }
  if (ratios) {
    for (let k = 0; k < NV; k++) {
      const top = barTop(snapRatio(values[chan][k]));
      const inside = BAR_Y + BAR_H - top >= 14;
      const col = inside ? p.disp : c.ratioOut;
      text(ratioText(ratioOf(values[chan][k], st.xyf[chan])), colX(k) + COL_W / 2 + 0.5, inside ? top + 10 : top - 3, col, 8, false, "center");
    }
  }
}
function drawHeads(p, f) {
  const c = shades(p);
  for (let pass = 0; pass < 6; pass++) {
    const amp = pass >= 3;
    const kind = pass % 3;
    const by = amp ? AB_Y : FB_Y;
    let any = false;
    for (let k = 0; k < NV; k++) {
      const pos = amp ? st.arx[k] : st.frx[k];
      const x = Math.round(headX(pos));
      const parked = headParked(pos);
      const thisKind = parked ? 2 : f >= 0 && f !== k ? 1 : 0;
      if (thisKind !== kind) continue;
      if (!parked && f >= 0 && f === k) mgraphics.rectangle(x - 1, by, 2, BAND_H);
      else mgraphics.rectangle(x, by, 1, BAND_H);
      any = true;
    }
    if (!any) continue;
    rgba(kind === 0 ? amp ? p.amp : p.freq : kind === 1 ? amp ? c.ampDim : c.freqDim : amp ? c.ampPark : c.freqPark);
    mgraphics.fill();
  }
}
function drawZones(p) {
  const c = shades(p);
  const m = st.xyf[chan];
  const band = modeValue === MODE_DRONE ? beyondAudio(chan, m) : null;
  mgraphics.set_line_width(1);
  if (band) {
    const y0 = barTop(band.hi);
    const y1 = barTop(band.lo);
    rgba(c.hatch);
    for (const s of hatchSegments(0, y0, W, y1 - y0, 5)) {
      mgraphics.move_to(s[0], s[1]);
      mgraphics.line_to(s[2], s[3]);
    }
    mgraphics.stroke();
  }
  for (const z of zonesC(chan, m, curves.power, curves.alt, modeValue)) {
    const y = zoneY(z.value);
    rgba(c.zone);
    mgraphics.set_line_width(1);
    for (let x = 0; x < W; x += 6) {
      mgraphics.move_to(x, y);
      mgraphics.line_to(x + 3, y);
    }
    mgraphics.stroke();
    if (z.mark === "null") nullSymbol(W - 6, y - 5, 2.5, c.zone);
    else text(z.mark, W - 2, y - 2, c.zone, 8, false, "right");
  }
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
  drawColumns(p, f);
  drawHeads(p, f);
  drawZones(p);
}
