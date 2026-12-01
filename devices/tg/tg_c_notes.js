// GENERATED from devices/tg/js/src/tg_c_notes.ts by tools/js-build.mjs - do not edit.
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
    let changed = this.n !== this.lastN;
    if (!changed) {
      for (let i = 0; i < this.n; i++) {
        if (this.cur[i] !== this.last[i]) {
          changed = true;
          break;
        }
      }
    }
    const t = this.last;
    this.last = this.cur;
    this.cur = t;
    this.lastN = this.n;
    this.n = 0;
    return changed;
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
function bandText(st) {
  if (!Number.isFinite(st)) return "";
  const r = Math.round(st);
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
function noteCells(mode2, notes2, gates2, envs2, stamps2) {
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
    if (gates2[k] > 0) {
      held = true;
      if (best < 0 || stamps2[k] > stamps2[best]) best = k;
    }
    if (stamps2[k] > lastStamp) {
      lastStamp = stamps2[k];
      last = k;
    }
  }
  for (let k = 0; k < NV; k++) {
    const env = envs2 ? Math.max(0, Math.min(1, envs2[k] || 0)) : 0;
    const src = mode2 === MODE_STACK ? best >= 0 ? best : last : k;
    const gate2 = mode2 === MODE_STACK ? held : gates2[k] > 0;
    if (src < 0 || !(stamps2[src] > 0)) {
      out.push({ text: "\u2013", state: "none", level: 0 });
      continue;
    }
    const text2 = noteName(notes2[src]);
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

// devices/tg/js/src/tg_c_notes.ts
inlets = 1;
outlets = 0;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;
var PITCH = 36;
var CELL_W = 34;
var stateBuf = null;
var envs = null;
var notes = new Array(NV).fill(60);
var gates = new Array(NV).fill(0);
var stamps = new Array(NV).fill(0);
var stampCounter = 0;
var modeValue = MODE_POLY;
var key = new FrameKey(3 * NV + 1);
var dirty = true;
var timer = new Task(tick);
timer.interval = FRAME_MS;
var gate = new FrameGate(VOICES_FPS);
var pendingState = false;
function readState() {
  if (!stateBuf) return;
  try {
    const a = stateBuf.peek(1, 0, STATE_FRAMES_C);
    envs = decodeEnvs(Array.isArray(a) ? a : null);
  } catch (e) {
    envs = null;
  }
}
function invalidate() {
  dirty = true;
  if (!timer.running) mgraphics.redraw();
}
function tick() {
  readState();
  for (let k = 0; k < NV; k++) {
    key.push(notes[k]);
    key.push(gates[k] > 0 ? stamps[k] : -stamps[k]);
    key.pushQ(envs ? envs[k] : 0, 1 / 16);
  }
  key.push(modeValue);
  if (key.commit()) pendingState = true;
  const now = Date.now();
  if (dirty || pendingState && gate.due(now)) {
    dirty = false;
    pendingState = false;
    gate.mark(now);
    mgraphics.redraw();
  }
}
function fps(v) {
  gate.setFps(Number(v));
}
function buffers(state) {
  stateBuf = state ? new Buffer(String(state)) : null;
  readState();
  if (!timer.running) timer.repeat();
  mgraphics.redraw();
}
function mode(v) {
  modeValue = modeOf(v);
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
  const m = /^(nt|gt)([1-8])$/.exec(String(messagename));
  const n = Number(args[0]);
  if (!m || !Number.isFinite(n)) return;
  const k = Number(m[2]) - 1;
  if (m[1] === "nt") notes[k] = n;
  else {
    if (n > 0) stamps[k] = ++stampCounter;
    gates[k] = n;
  }
  invalidate();
}
function bang() {
  readState();
  mgraphics.redraw();
}
function notifydeleted() {
  timer.cancel();
}
function paint() {
  const p = currentPalette();
  const cells = noteCells(modeValue, notes, gates, envs, stamps);
  const h = mgraphics.size[1];
  for (let k = 0; k < NV; k++) {
    const x0 = PITCH * k;
    const c = cells[k];
    rgba(p.field);
    roundRect(x0, 0, CELL_W, h, 3);
    mgraphics.fill();
    let col = mixColor(p.field, p.label, 0.45);
    if (c.state === "held") col = p.accent;
    else if (c.state === "release") col = mixColor(mixColor(p.field, p.label, 0.45), p.accent, Math.min(0.6, 0.1 + 0.5 * c.level));
    else if (c.state === "off") col = mixColor(p.field, p.text, 0.55);
    text(c.text, x0 + CELL_W / 2 + 0.5, baselineOf(h), col, 9.5, false, "center");
  }
}
