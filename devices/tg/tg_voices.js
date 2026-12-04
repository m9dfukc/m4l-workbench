// GENERATED from devices/tg/js/src/tg_voices.ts by tools/js-build.mjs - do not edit.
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
var CARRIER_SIG1 = 0.25;
var CARRIER_SIG2 = 0.75;
function carrierAttr(maxclass) {
  return maxclass === "live.slider" ? "tricolor" : "bordercolor";
}
function carrierOf(travel) {
  return [clamp(travel, 0, 1), CARRIER_SIG1, CARRIER_SIG2, 1];
}
function travelOfCarrier(c) {
  var col = colorOf(c);
  if (!col) return NaN;
  if (Math.abs(col[1] - CARRIER_SIG1) > 2e-3 || Math.abs(col[2] - CARRIER_SIG2) > 2e-3 || col[3] < 0.999) return NaN;
  return clamp(col[0], 0, 1);
}
function valueOfTravel(t, lo, hi, exponent) {
  var e = exponent > 0 ? exponent : 1;
  return lo + (hi - lo) * Math.pow(clamp(t, 0, 1), e);
}
function modulationFallback(dark2) {
  return dark2 ? hex("#009aac") : hex("#008cad");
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
var BAND_H = 5;
var HEAD_SPLIT = 3;
var BAR_Y = 20;
var BAR_H = 72;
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
  for (let k = 0; k < NV; k++) out[k] = Math.round(clamp2(rng(), 0, 1) * 1e5) / 1e5;
  return out;
}
var SYNC_DIE_FACES = 26;
function rollSync(cur, rng = Math.random) {
  let out = cur.slice();
  for (let t = 0; t < 16; t++) {
    out = cur.map((s) => {
      if (s === SYNC_MAN) return s;
      const f = Math.min(SYNC_DIE_FACES - 1, Math.floor(clamp2(rng(), 0, 1) * SYNC_DIE_FACES));
      return f < SYNC_NOTES ? f : SYNC_OFF;
    });
    if (out.some((s, k) => s !== cur[k])) break;
  }
  return out;
}
function syncDieActive(cur) {
  return cur.some((s) => s !== SYNC_MAN);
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

// devices/tg/js/src/tg_voices.ts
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
var values = [0, 1, 2, 3].map(() => new Array(NV).fill(0.5));
var levels = new Array(NV).fill(1);
var syncs = new Array(NV).fill(SYNC_OFF);
var diceSyncOn = 1;
function syncsChanged() {
  const on = syncDieActive(syncs) ? 1 : 0;
  if (on === diceSyncOn) return;
  diceSyncOn = on;
  outlet(3, "dicesync", on);
}
var curves = { power: 0.504, alt: 0.504 };
var chan = 0;
var editMode = 0;
var xyInside = 0;
var hoverV = -1;
var selectV = -1;
var gesture = null;
var sent = [];
var key = new FrameKey(VOICES_KEY_SIZE);
var dirty = true;
var gate = new FrameGate(VOICES_FPS);
var pendingState = false;
var timer = new Task(tick);
timer.interval = FRAME_MS;
function readState() {
  if (!stateBuf) return;
  try {
    decodeStateInto(stateBuf.peek(1, 0, STATE_FRAMES), st);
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
  if (xyInside) return;
  const q = Math.round(st.xyf[chan] * 100);
  if (q !== lastXyQ) {
    lastXyQ = q;
    outlet(3, "xy", factorText(st.xyf[chan]));
  }
}
function focus() {
  return hoverV >= 0 ? hoverV : selectV;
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
function xyinside(v) {
  xyInside = Number(v) ? 1 : 0;
  lastXyQ = Number.NaN;
  invalidate();
}
function dice(v, all) {
  const row = Math.round(Number(v));
  if (row === DIE_VALUE && Number(all) > 0.5) setChannels([0, 1, 2, 3].map(() => rollUnit()));
  else if (row === DIE_VALUE) setRow(row, rollUnit());
  else if (row === DIE_LEVEL) setRow(row, rollUnit());
  else if (row === DIE_SYNC) setRow(row, rollSync(syncs));
}
function reset(v, all) {
  const row = Math.round(Number(v));
  if (row === DIE_VALUE && Number(all) > 0.5) setChannels([0, 1, 2, 3].map(() => resetRow(DIE_VALUE)));
  else if (row === DIE_VALUE || row === DIE_LEVEL || row === DIE_SYNC) setRow(row, resetRow(row));
}
function setChannels(next) {
  gesture = null;
  const out = [];
  for (let c = 0; c < 4; c++) {
    for (const k of changed(values[c], next[c])) out.push([paramName(c, k), next[c][k]]);
    values[c] = next[c].slice();
  }
  for (const [n, x] of out) outlet(0, n, x);
  for (const [n, x] of out) outlet(1, n, x);
  redrawNow();
}
function setRow(row, next) {
  let names;
  let prev;
  if (row === DIE_VALUE) {
    gesture = null;
    prev = values[chan];
    names = next.map((_, k) => paramName(chan, k));
    values[chan] = next.slice();
  } else if (row === DIE_LEVEL) {
    prev = levels.slice();
    names = next.map((_, k) => `lvl${k + 1}`);
    for (let k = 0; k < NV; k++) levels[k] = next[k];
  } else {
    prev = syncs.slice();
    names = next.map((_, k) => `sync${k + 1}`);
    for (let k = 0; k < NV; k++) syncs[k] = next[k];
    syncsChanged();
  }
  const ks = changed(prev, next);
  for (const k of ks) outlet(0, names[k], next[k]);
  for (const k of ks) outlet(1, names[k], next[k]);
  if (row === DIE_VALUE) redrawNow();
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
  const sv = parseSyncName(name);
  if (sv >= 0) {
    syncs[sv] = Math.round(n);
    syncsChanged();
    return;
  }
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
  else if (prof.on) post(`tg_prof voices ${JSON.stringify(prof.stop())}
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
function emitDrag(next) {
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
  values[chan][k] = 0.5;
  outlet(0, paramName(chan, k), 0.5);
  outlet(1, paramName(chan, k), 0.5);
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
  hatch: mixColor(p.disp, p.label, 0.35)
}));
function drawColumns(p, f) {
  const c = shades(p);
  const mid = Math.round(OSC_Y + OSC_H / 2) - 0.5;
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
      const top = barTop(values[chan][k]);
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
}
function drawHeads(p, f) {
  const c = shades(p);
  const cells = headCells(st.frx, st.arx, f);
  for (let pass = 0; pass < 6; pass++) {
    const amp = pass >= 3;
    const kind = pass % 3;
    let any = false;
    for (const h of cells) {
      if (h.amp !== amp || h.kind !== kind) continue;
      mgraphics.rectangle(h.x, h.y, h.w, h.h);
      any = true;
    }
    if (!any) continue;
    rgba(kind === 0 ? amp ? p.amp : p.freq : kind === 1 ? amp ? c.ampDim : c.freqDim : amp ? c.ampPark : c.freqPark);
    mgraphics.fill();
  }
}
function drawZones(p, readout) {
  const c = shades(p);
  const m = st.xyf[chan];
  const band = beyondAudio(chan, m);
  let hatch = null;
  let lineY = null;
  mgraphics.set_line_width(1);
  if (band) {
    const y0 = barTop(band.hi);
    const y1 = barTop(band.lo);
    hatch = [y0, y1];
    rgba(c.hatch);
    for (const s of hatchSegments(0, y0, W, y1 - y0, 5)) {
      mgraphics.move_to(s[0], s[1]);
      mgraphics.line_to(s[2], s[3]);
    }
    mgraphics.stroke();
  }
  for (const z of zoneLines(chan, m, curves.power, curves.alt)) {
    const y = zoneY(z.value);
    rgba(c.zone);
    mgraphics.set_line_width(1);
    for (let x = 0; x < W; x += 6) {
      mgraphics.move_to(x, y);
      mgraphics.line_to(x + 3, y);
    }
    mgraphics.stroke();
    lineY = y;
    const isNull = z.mark === "null";
    let w = NULL_W;
    if (!isNull) {
      setFont(8, false);
      w = measure("20 Hz");
    }
    const lab = zoneLabel(y, w, readout, values[chan], hatch);
    if (lab.plate) {
      rgba(p.disp);
      roundRect(lab.box.x0 - 2, lab.box.y0 - 1, lab.box.x1 - lab.box.x0 + 4, lab.box.y1 - lab.box.y0 + 2, 2);
      mgraphics.fill();
    }
    if (isNull) nullSymbol(lab.box.x1 - 4, lab.below ? y + 5 : y - 5, 2.5, c.zone);
    else text("20 Hz", lab.box.x1, lab.below ? y + 8 : y - 2, c.zone, 8, false, "right");
  }
  return lineY;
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
  const t0 = prof.on ? prof.now() : 0;
  drawColumns(p, f);
  const t1 = prof.on ? prof.now() : 0;
  drawHeads(p, f);
  const t2 = prof.on ? prof.now() : 0;
  if (!xyInside) drawZones(p, null);
  else {
    const s = factorText(st.xyf[chan]);
    const one = factorText(1);
    setFont(8, false);
    const rb = readoutBox(measure(s));
    const lineY = drawZones(p, rb);
    if (factorChip(s, one, values[chan][NV - 1], lineY)) {
      rgba(p.disp);
      roundRect(rb.x0, CHIP_Y0, rb.x1 - rb.x0, CHIP_Y1 - CHIP_Y0, 2);
      mgraphics.fill();
    }
    text(s, W - 2, FACTOR_BASE, s === one ? shades(p).zone : p.label, 8, false, "right");
  }
  if (prof.on) {
    const t3 = prof.now();
    prof.add("p_columns", t1 - t0);
    prof.add("p_heads", t2 - t1);
    prof.add("p_zones", t3 - t2);
  }
}
