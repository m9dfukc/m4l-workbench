// GENERATED from devices/automata/js/src/automata_picture.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh automata.

// devices/automata/js/src/field_model.ts
var N = 160;
var CELLS = N * N;
var RING = 2;
function isRing(x, y) {
  return x < RING || y < RING || x >= N - RING || y >= N - RING;
}
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function packField(f) {
  let s = "";
  for (let i = 0; i < CELLS; i += 6) {
    let v = 0;
    for (let b = 0; b < 6; b++) v = v * 2 + (i + b < CELLS && f[i + b] > 0.5 ? 1 : 0);
    s += B64[v];
  }
  return s;
}
function unpackField(s) {
  if (typeof s !== "string" || s.length !== Math.ceil(CELLS / 6)) return null;
  const f = new Float32Array(CELLS);
  for (let k = 0; k < s.length; k++) {
    const v = B64.indexOf(s[k]);
    if (v < 0) return null;
    for (let b = 0; b < 6; b++) if (k * 6 + b < CELLS) f[k * 6 + b] = v >> 5 - b & 1;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (isRing(x, y)) f[y * N + x] = 1;
  return f;
}
function fieldFromClasses(c) {
  const f = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) f[i] = c[i] > 0.5 ? 1 : 0;
  return f;
}

// devices/automata/js/src/draw_model.ts
function cellAt(px, py) {
  const c = (v) => Math.min(Math.max(Math.floor(v), 0), N - 1);
  return c(py) * N + c(px);
}
function grid(cs2) {
  return [N / cs2, cs2 === 1 ? 2 : 1];
}
function brushCells(n, cs2) {
  return Math.max(1, Math.floor(n / cs2 + 0.5));
}
function brushSpan(c, n, cs2 = 1) {
  const [nc, rg] = grid(cs2);
  const bn = brushCells(n, cs2);
  const first = Math.floor(c / cs2) - Math.floor(bn / 2);
  return [Math.max(first, rg) * cs2, Math.min(first + bn - 1, nc - 1 - rg) * cs2 + cs2 - 1];
}
function brushDrag(n, dx, dy) {
  return Math.min(Math.max(n + (dx - dy) / 3, 1), 48);
}
function strokeValue(classes2, cell, cs2 = 1) {
  const [nc, rg] = grid(cs2);
  const inner = (v) => Math.min(Math.max(Math.floor(v / cs2), rg), nc - 1 - rg) * cs2;
  const y = inner(Math.floor(cell / N));
  const x = inner(cell % N);
  return classes2[y * N + x] > 0.5 ? 0 : 1;
}
function paintStroke(classes2, a, b, n, val, cs2 = 1) {
  const [nc, rg] = grid(cs2);
  const ax = Math.floor(a % N / cs2), ay = Math.floor(Math.floor(a / N) / cs2), bx = Math.floor(b % N / cs2), by = Math.floor(Math.floor(b / N) / cs2);
  const dx = bx - ax, dy = by - ay;
  const bn = brushCells(n, cs2);
  const o = Math.floor(bn / 2);
  const x0 = Math.max(rg, Math.min(ax, bx) - o), x1 = Math.min(nc - 1 - rg, Math.max(ax, bx) - o + bn - 1);
  const y0 = Math.max(rg, Math.min(ay, by) - o), y1 = Math.min(nc - 1 - rg, Math.max(ay, by) - o + bn - 1);
  const at = (cx, cy) => classes2[cy * cs2 * N + cx * cs2];
  const fill = (cx, cy, v) => {
    for (let py = cy * cs2; py < (cy + 1) * cs2; py++) for (let px = cx * cs2; px < (cx + 1) * cs2; px++) classes2[py * N + px] = v;
  };
  for (let y = y0; y <= y1; y++) {
    const l2 = dy === 0 ? 0 : (y + o - bn + 0.5 - ay) / dy;
    const h2 = dy === 0 ? 1 : (y + o + 0.5 - ay) / dy;
    for (let x = x0; x <= x1; x++) {
      const l1 = dx === 0 ? 0 : (x + o - bn + 0.5 - ax) / dx;
      const h1 = dx === 0 ? 1 : (x + o + 0.5 - ax) / dx;
      const lo = Math.max(Math.min(l1, h1), Math.min(l2, h2), 0);
      const hi = Math.min(Math.max(l1, h1), Math.max(l2, h2), 1);
      if (lo <= hi) fill(x, y, val > 0.5 ? 2 : 0);
    }
    for (let x = x0; x <= Math.min(x1 + 1, nc - 1 - rg); x++) if (at(x, y) > 0.5) fill(x, y, at(x - 1, y) > 0.5 ? 2 : 1);
  }
}

// devices/automata/js/src/paint_model.ts
function hex(h) {
  var n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1];
}
function mixColor(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}
function luminance(c) {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function facePalette(dark) {
  if (dark) {
    return {
      dark: true,
      bg: hex("#363636"),
      panel: hex("#424242"),
      text: hex("#d2d2d2"),
      label: hex("#b0b0b0"),
      track: hex("#5c5c5c"),
      dialTrack: hex("#747474"),
      dialArc: hex("#8fb0c4"),
      sel: hex("#d6d6d6"),
      selFg: hex("#1b1b1b")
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
    sel: hex("#1f1f1f"),
    selFg: hex("#efefef")
  };
}
function colorOf(c) {
  if (!c || typeof c !== "object" || c.length === void 0 || c.length < 3) return null;
  var out = [Number(c[0]), Number(c[1]), Number(c[2]), c.length >= 4 ? Number(c[3]) : 1];
  for (var i = 0; i < 4; i++) if (!isFinite(out[i])) return null;
  return out;
}
function themePalette(getcolor) {
  var dark = true;
  if (getcolor) {
    try {
      var fg = colorOf(getcolor("live_control_fg"));
      if (fg) dark = luminance(fg) > 0.45;
    } catch (e) {
    }
  }
  return facePalette(dark);
}
function lcdPalette(getcolor) {
  var p = { bg: hex("#1f232c"), head: hex("#c8cbd2"), label: hex("#8e929b"), value: hex("#ffb532"), sep: hex("#3a3f4a") };
  if (!getcolor) return p;
  try {
    var bg = colorOf(getcolor("live_lcd_bg"));
    if (bg && luminance(bg) < 0.25) p.bg = [bg[0], bg[1], bg[2], 1];
    var v = colorOf(getcolor("live_lcd_control_fg"));
    if (v && luminance(v) > 0.35) p.value = [v[0], v[1], v[2], 1];
  } catch (e) {
  }
  return p;
}
var FONT_SIZE = 9.5;
var BASELINE = 11;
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
  return Math.pow(n, 1 / (exponent > 0 ? exponent : 1));
}
function fitText(s, maxw, measure) {
  if (measure(s) <= maxw) return s;
  var t = s;
  while (t.length > 1 && measure(t + ".") > maxw) t = t.substring(0, t.length - 1);
  return t + ".";
}
function noteName(n) {
  var names2 = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  var k = Math.round(n);
  return names2[(k % 12 + 12) % 12] + String(Math.floor(k / 12) - 2);
}
function formatHz(f) {
  if (f >= 100) return String(Math.round(f)) + " Hz";
  if (f >= 10) return f.toFixed(1) + " Hz";
  return f.toFixed(2) + " Hz";
}
function formatValue(v, unitstyle, units, labels) {
  if (isNaN(v)) return "";
  if (labels && labels.length) return String(labels[clamp(Math.round(v), 0, labels.length - 1)]);
  if (unitstyle === 0) return String(Math.round(v));
  if (unitstyle === 3) return formatHz(v);
  if (unitstyle === 4) return (v <= -69.95 ? "-inf" : (Math.abs(v) < 0.05 ? 0 : v).toFixed(1)) + " dB";
  if (unitstyle === 5) return v.toFixed(Math.abs(v) < 10 && Math.abs(v - Math.round(v)) > 0.05 ? 1 : 0) + " %";
  if (unitstyle === 8) return noteName(v);
  if (unitstyle === 9 && units) return units.replace("%d", String(Math.round(v)));
  return Math.abs(v) >= 100 ? String(Math.round(v)) : v.toFixed(2);
}
function offText(short, v) {
  if (short === "Age" && Math.round(v) <= 1) return "Off";
  if (short === "Expo" && Math.round(v) <= 0) return "Off";
  return "";
}
function survText(v) {
  var n = Math.round(v);
  return Math.abs(v - n) <= 0.1 + 1e-6 ? String(n) : v.toFixed(1);
}
function enumLabelsFrom(range, type) {
  if (type !== 2 || !range || typeof range !== "object" || range.length === void 0) return null;
  var out = [];
  for (var i = 0; i < range.length; i++) out.push(String(range[i]));
  return out.length ? out : null;
}
function dim(c, active, p) {
  if (active) return c;
  return [c[0], c[1], c[2], c[3] * (p.dark ? 0.4 : 0.45)];
}
function columnTone(p, kind) {
  if (kind === "label") return mixColor(p.label, p.bg, 0.3);
  if (kind === "off") return mixColor(p.label, p.bg, 0.62);
  return p.text;
}
var DIR_CELLS = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];
var DIR_X = 12;
var DIR_Y = 16;
function dirCells(index) {
  var k = clamp(Math.round(index), 0, 7);
  var out = [];
  for (var r = 0; r < 3; r++) {
    for (var c = 0; c < 3; c++) {
      var kind = r === 1 && c === 1 ? 2 : DIR_CELLS[k][0] === r && DIR_CELLS[k][1] === c ? 1 : 0;
      out.push([DIR_X + c * 10, DIR_Y + r * 10, kind]);
    }
  }
  return out;
}
function sliderRects(w, h) {
  var x = Math.round((w - 9) / 2);
  var y = Math.floor((h - 7) / 2);
  var knobs = [2, 6, 4];
  var out = [];
  for (var i = 0; i < 3; i++) {
    out.push([x, y + i * 3, 9, 1]);
    out.push([x + knobs[i], y + i * 3 - 1, 1, 3]);
  }
  return out;
}
function settingsEntry(label) {
  var c = label.charAt(0);
  if (c === "#") return ["head", label.substring(2)];
  if (c === "~") return ["word", label.substring(2)];
  if (c === ">") return ["button", label.substring(2)];
  return ["check", label];
}
var CHECK_X = 86;
var CHECK_Y = 3;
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
function modulationFallback(dark) {
  return dark ? hex("#009aac") : hex("#008cad");
}

// devices/automata/js/src/window_model.ts
var MAXSIDE = N;
var clampN = (v, a, b) => Math.min(Math.max(v, a), b);
function fit(r) {
  const w = clampN(Math.round(r.w), 1, MAXSIDE);
  const h = clampN(Math.round(r.h), 1, MAXSIDE);
  return { x: clampN(Math.round(r.x), 0, N - w), y: clampN(Math.round(r.y), 0, N - h), w, h };
}
function zoneAt(r, px, py) {
  const within = px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;
  const small = r.w < 12 || r.h < 12;
  const lx = r.w >= 12 ? r.x + 4 : r.x + r.w / 2;
  const rx = r.w >= 12 ? r.x + r.w - 4 : r.x + r.w / 2;
  const ty = r.h >= 12 ? r.y + 4 : r.y + r.h / 2;
  const by = r.h >= 12 ? r.y + r.h - 4 : r.y + r.h / 2;
  const left = px >= r.x - 4 && px < lx;
  const right = px >= rx && px < r.x + r.w + 4;
  const top = py >= r.y - 4 && py < ty;
  const bottom = py >= by && py < r.y + r.h + 4;
  if (!(within && small)) {
    const strip = small && (r.w >= 12 || r.h >= 12);
    const ends = !strip || (r.w < r.h ? py < r.y || py >= r.y + r.h : px < r.x || px >= r.x + r.w);
    if (ends && top && left) return "nw";
    if (ends && top && right) return "ne";
    if (ends && bottom && left) return "sw";
    if (ends && bottom && right) return "se";
  }
  const alongX = r.w >= 12 && px >= lx && px < rx;
  const alongY = r.h >= 12 && py >= ty && py < by;
  const inX = r.w >= 16 ? 3 : 0;
  const inY = r.h >= 16 ? 3 : 0;
  if (alongX && r.h >= 8) {
    if (py >= r.y - 4 && py < r.y + inY) return "n";
    if (py >= r.y + r.h - inY && py < r.y + r.h + 4) return "s";
  }
  if (alongY && r.w >= 8) {
    if (px >= r.x - 4 && px < r.x + inX) return "w";
    if (px >= r.x + r.w - inX && px < r.x + r.w + 4) return "e";
  }
  const ox = r.w < 8 && r.h >= 12 ? 4 : 0;
  const oy = r.h < 8 && r.w >= 12 ? 4 : 0;
  const inside = px >= r.x - ox && px < r.x + r.w + ox && py >= r.y - oy && py < r.y + r.h + oy;
  return inside ? "move" : "draw";
}
function press(r, px, py) {
  return { zone: zoneAt(r, px, py), start: { ...r }, px, py, moved: false };
}
function drag(d, px, py, shift, cmd = false) {
  let dx = px - d.px;
  let dy = py - d.py;
  if (Math.abs(dx) >= 2 || Math.abs(dy) >= 2) d.moved = true;
  if (!d.moved) return d.start;
  const s = d.start;
  const z = d.zone;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  if (z === "move") {
    if (cmd && horizontal) dy = 0;
    else if (cmd) dx = 0;
    return fit({ x: s.x + dx, y: s.y + dy, w: s.w, h: s.h });
  }
  let sx = z === "e" || z === "ne" || z === "se" ? 1 : z === "w" || z === "nw" || z === "sw" ? -1 : 0;
  let sy = z === "s" || z === "sw" || z === "se" ? 1 : z === "n" || z === "nw" || z === "ne" ? -1 : 0;
  let fx = sx < 0 ? s.x + s.w : s.x;
  let fy = sy < 0 ? s.y + s.h : s.y;
  let w = s.w + sx * dx;
  let h = s.h + sy * dy;
  if (z === "draw") {
    sx = dx < 0 ? -1 : 1;
    sy = dy < 0 ? -1 : 1;
    fx = clampN(Math.floor(d.px) + (sx < 0 ? 1 : 0), 0, N);
    fy = clampN(Math.floor(d.py) + (sy < 0 ? 1 : 0), 0, N);
    w = Math.abs(dx) + 1;
    h = Math.abs(dy) + 1;
  }
  if (cmd && sx !== 0 && sy !== 0) {
    if (horizontal) {
      sy = 0;
      fy = s.y;
      h = s.h;
    } else {
      sx = 0;
      fx = s.x;
      w = s.w;
    }
  }
  const mw = Math.max(1, sx < 0 ? fx : N - fx);
  const mh = Math.max(1, sy < 0 ? fy : N - fy);
  if (shift) {
    const side = Math.min(sx === 0 ? h : sy === 0 ? w : Math.max(w, h), mw, mh);
    w = side;
    h = side;
  }
  w = clampN(Math.round(w), 1, mw);
  h = clampN(Math.round(h), 1, mh);
  return fit({ x: sx < 0 ? fx - w : fx, y: sy < 0 ? fy - h : fy, w, h });
}
function frameRects(r, e, held) {
  const t = held ? 2 : 1;
  const x0 = Math.max(r.x - t, 0);
  const y0 = Math.max(r.y - t, 0);
  const x1 = Math.min(r.x + r.w + t, N);
  const y1 = Math.min(r.y + r.h + t, N);
  const k = held ? 1 : clampN(e, 0, 1);
  const run = (len) => {
    const half = len / 2;
    const c = Math.min(4 + t, half);
    return Math.max(1, Math.ceil(c + k * (half - c)));
  };
  const rh = run(x1 - x0);
  const rv = run(y1 - y0);
  return [
    [x0, y0, rh, t],
    [x1 - rh, y0, rh, t],
    [x0, y1 - t, rh, t],
    [x1 - rh, y1 - t, rh, t],
    [x0, y0, t, rv],
    [x0, y1 - rv, t, rv],
    [x1 - t, y0, t, rv],
    [x1 - t, y1 - rv, t, rv]
  ];
}
var TIE = { x0: 163, xt: 166, xb: 169, top: 21, bottom: 76 };
function tieRects(r) {
  const wy = 1 + r.y + Math.floor(r.h / 2);
  const ym = Math.floor((TIE.top + TIE.bottom) / 2);
  const y0 = Math.min(wy, ym);
  return [
    [TIE.x0, wy, TIE.xt - TIE.x0 + 1, 1],
    [TIE.xt, y0, 1, Math.abs(wy - ym) + 1],
    [TIE.xt, ym, TIE.xb - TIE.xt + 1, 1],
    [TIE.xb, TIE.top, 1, TIE.bottom - TIE.top + 1],
    [TIE.xb, TIE.top, 2, 1],
    [TIE.xb, TIE.bottom, 2, 1]
  ];
}
var W = [255, 255, 255, 255];
var K = [255, 0, 0, 0];
var B = [255, 0, 0, 255];
var PALETTES = [[W, K, K], [K, W, W], [W, B, B]];

// devices/automata/js/src/automata_picture.ts
inlets = 1;
outlets = 2;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;
var ORANGE = [1, 90 / 255, 0];
var REQ0 = Math.floor(Date.now() % 9e5) + 1;
var names = [];
var pubBuf = null;
var headBuf = null;
var task = null;
var rate = 15;
var pal = 0;
var lastPub = -1;
var dirtyImage = true;
var classes = null;
var img = null;
var mat = null;
var argb = null;
var win = { x: 72, y: 72, w: 16, h: 16 };
var lastHead = "";
var expo = 0;
var dg = null;
var polls = 0;
var seen = 0;
var errors = 0;
var req = REQ0;
var tool = 0;
var brushN = 4;
var cs = 1;
var hover = -1;
var st = null;
var sizeF = NaN;
var lastX = 0;
var lastY = 0;
var sizeTask = null;
var stTime = 0;
var stTask = null;
function buffers(pub, head) {
  names = [String(pub), String(head)];
  bind();
  if (task) task.cancel();
  task = new Task(poll);
  task.interval = 1e3 / rate;
  task.repeat();
}
function bind() {
  pubBuf = new Buffer(names[0]);
  headBuf = new Buffer(names[1]);
  lastPub = -1;
  errors = 0;
}
function fps(n) {
  rate = Math.min(Math.max(Number(n) || 15, 1), 30);
  if (task) task.interval = 1e3 / rate;
}
function setWin(p) {
  if (dg) return;
  win = fit({ ...win, ...p });
  mgraphics.redraw();
}
function toolmode(v) {
  tool = Number(v) > 0.5 ? 1 : 0;
  dg = null;
  endSize();
  hover = -1;
  mgraphics.redraw();
}
function brush(v) {
  brushN = Math.min(Math.max(Math.round(Number(v)) || 1, 1), 48);
  if (tool) mgraphics.redraw();
}
function cellsize(v) {
  cs = 1 << Math.min(Math.max(Math.round(Number(v)) || 0, 0), 3);
  if (tool) mgraphics.redraw();
}
function nextReq() {
  req = req % 999999 + 1;
  return req;
}
function winx(v) {
  setWin({ x: Number(v) });
}
function winy(v) {
  setWin({ y: Number(v) });
}
function winw(v) {
  setWin({ w: Number(v) });
}
function winh(v) {
  setWin({ h: Number(v) });
}
function palette(n) {
  pal = Math.min(Math.max(Math.round(Number(n)) || 0, 0), PALETTES.length - 1);
  dirtyImage = true;
  mgraphics.redraw();
}
function waiting() {
  polls++;
  if (polls % 5 === 0) outlet(0, "pubreq", nextReq());
  if (polls % 15 === 0) bind();
}
function poll() {
  if (!pubBuf || !headBuf || errors > 100) return;
  try {
    const h = headBuf.peek(1, 0, 16);
    if (!h || h.length < 16) {
      if (!classes) waiting();
      return;
    }
    let redraw = false;
    if (h[2] !== lastPub && !st) {
      const c = pubBuf.peek(1, h[0] * CELLS, CELLS);
      if (c && c.length === CELLS && c[0] > 0.5) {
        classes = c;
        lastPub = h[2];
        dirtyImage = true;
        redraw = true;
      }
    }
    if (!classes) waiting();
    else if (seen < 30) {
      seen++;
      if (seen % 10 === 0) {
        dirtyImage = true;
        redraw = true;
      }
    }
    if (!dg) {
      const r = { x: h[4], y: h[5], w: h[6], h: h[7] };
      const key = r.x + " " + r.y + " " + r.w + " " + r.h;
      const changed = key !== lastHead;
      lastHead = key;
      if (changed && r.w > 0 && (r.x !== win.x || r.y !== win.y || r.w !== win.w || r.h !== win.h)) {
        win = r;
        redraw = true;
      }
    }
    const e = Math.round(h[8] * 32) / 32;
    if (e !== expo) {
      expo = e;
      redraw = true;
    }
    errors = 0;
    if (redraw) mgraphics.redraw();
  } catch (e) {
    fault(e);
  }
}
function fault(e) {
  if (errors++ === 0) error("automata_picture: " + String(e) + "\n");
}
function buildImage() {
  if (!classes) return;
  if (!mat) {
    mat = new JitterMatrix(4, "char", N, N);
    argb = new Uint8Array(CELLS * 4);
    img = new Image(N, N);
  }
  const a = argb;
  const p = PALETTES[pal];
  for (let i = 0, j = 0; i < CELLS; i++, j += 4) {
    const c = p[classes[i] | 0] || p[0];
    a[j] = c[0];
    a[j + 1] = c[1];
    a[j + 2] = c[2];
    a[j + 3] = c[3];
  }
  mat.copyarraytomatrix(a);
  img.fromnamedmatrix(mat.name);
  dirtyImage = false;
}
function paint() {
  if (dirtyImage && classes && errors <= 100) {
    try {
      buildImage();
    } catch (e) {
      fault(e);
    }
  }
  const g = mgraphics;
  const c = max.getcolor("live_control_fg_zombie");
  if (c && c.length >= 3) g.set_source_rgba(c[0], c[1], c[2], 1);
  else g.set_source_rgba(0.5, 0.5, 0.5, 1);
  g.rectangle(0, 0, N + 2, 1);
  g.rectangle(0, N + 1, N + 2, 1);
  g.rectangle(0, 0, 1, N + 2);
  g.rectangle(N + 1, 0, 1, N + 2);
  g.fill();
  if (!tool) {
    const t = columnTone(themePalette((id) => max.getcolor(id)), "label");
    g.set_source_rgba(t[0], t[1], t[2], t[3]);
    for (const r of tieRects(win)) g.rectangle(r[0], r[1], r[2], r[3]);
    g.fill();
  }
  g.translate(1, 1);
  if (img && classes) g.image_surface_draw(img);
  else {
    const f = PALETTES[pal][2];
    g.set_source_rgba(f[1] / 255, f[2] / 255, f[3] / 255, 1);
    g.rectangle(0, 0, N, N);
    g.fill();
  }
  g.set_source_rgba(ORANGE[0], ORANGE[1], ORANGE[2], 1);
  for (const r of frameRects(win, expo, dg !== null && dg.moved)) g.rectangle(r[0], r[1], r[2], r[3]);
  g.fill();
  if (tool && hover >= 0) {
    const [x0, x1] = brushSpan(hover % N, brushN, cs);
    const [y0, y1] = brushSpan(Math.floor(hover / N), brushN, cs);
    if (x1 >= x0 && y1 >= y0) {
      outline(g, x0 - 2, y0 - 2, x1 - x0 + 5, y1 - y0 + 5, 0);
      outline(g, x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3, 1);
    }
  }
}
function outline(g, x, y, w, h, v) {
  g.set_source_rgba(v, v, v, 1);
  g.rectangle(x, y, w, 1);
  g.rectangle(x, y + h - 1, w, 1);
  g.rectangle(x, y, 1, h);
  g.rectangle(x + w - 1, y, 1, h);
  g.fill();
}
var PARTS = [["winx", "x"], ["winy", "y"], ["winw", "w"], ["winh", "h"]];
function send(o, from, to) {
  for (const [name, k] of PARTS) if (from[k] !== to[k]) outlet(o, name, to[k]);
}
function flushStroke() {
  if (stTask) stTask.cancel();
  stTask = null;
  if (!st || st.sent === st.now) return;
  outlet(0, "drawval", st.val);
  outlet(0, "drawa", st.sent < 0 ? st.now : st.sent);
  outlet(0, "drawb", st.now);
  outlet(0, "drawreq", nextReq());
  st.sent = st.now;
  stTime = Date.now();
}
function strokeSoon() {
  if (stTask) return;
  const wait = stTime + 12 - Date.now();
  if (wait <= 0) flushStroke();
  else {
    stTask = new Task(flushStroke);
    stTask.schedule(wait);
  }
}
function strokeTo(cell) {
  if (!st || !classes) return;
  paintStroke(classes, st.now < 0 ? cell : st.now, cell, brushN, st.val, cs);
  st.now = cell;
  hover = cell;
  dirtyImage = true;
  strokeSoon();
  mgraphics.redraw();
}
function onclick(x, y) {
  if (!tool) {
    const d = press(win, x - 1, y - 1);
    dg = x > N + 1 && d.zone === "draw" ? null : d;
    return;
  }
  if (!classes || x > N + 1) return;
  lastX = x;
  lastY = y;
  if (st) flushStroke();
  const cell = cellAt(x - 1, y - 1);
  st = { val: strokeValue(classes, cell, cs), sent: -1, now: -1 };
  strokeTo(cell);
}
function ondrag(x, y, but, cmd, shift) {
  if (tool) {
    if (!st) return;
    resize(x, y, Number(cmd) > 0);
    strokeTo(cellAt(x - 1, y - 1));
    if (Number(but) === 0) {
      endStroke();
      endSize();
    }
    return;
  }
  if (!dg) return;
  const d = dg;
  const now = drag(d, x - 1, y - 1, Number(shift) > 0, Number(cmd) > 0);
  if (now.x !== win.x || now.y !== win.y || now.w !== win.w || now.h !== win.h) {
    send(0, win, now);
    win = now;
    mgraphics.redraw();
  }
  if (Number(but) === 0) {
    dg = null;
    if (d.moved) send(1, d.start, win);
    mgraphics.redraw();
  }
}
function endStroke() {
  const s = st;
  if (!s) return;
  if (s.sent === s.now) {
    st = null;
    return;
  }
  if (stTask) stTask.cancel();
  stTask = new Task(() => {
    flushStroke();
    st = null;
    endSize();
  });
  stTask.schedule(Math.max(stTime + 12 - Date.now(), 1));
}
function resize(x, y, cmd) {
  const dx = x - lastX;
  const dy = y - lastY;
  lastX = x;
  lastY = y;
  if (!cmd) return;
  sizeF = brushDrag(isNaN(sizeF) ? brushN : sizeF, dx, dy);
  const n = Math.round(sizeF);
  if (n !== brushN) {
    brushN = n;
    outlet(0, "brush", n);
    mgraphics.redraw();
  }
  if (sizeTask) sizeTask.cancel();
  sizeTask = new Task(endSize);
  sizeTask.schedule(400);
}
function endSize() {
  if (sizeTask) sizeTask.cancel();
  sizeTask = null;
  if (isNaN(sizeF)) return;
  if (st) return;
  sizeF = NaN;
  outlet(1, "brush", brushN);
}
function onidle(x, y, _but, cmd) {
  if (!tool) return;
  if (hover < 0) {
    lastX = x;
    lastY = y;
  }
  resize(x, y, Number(cmd) > 0);
  const c = x > N + 1 ? -1 : cellAt(x - 1, y - 1);
  if (c !== hover) {
    hover = c;
    mgraphics.redraw();
  }
}
function onidleout() {
  endSize();
  if (hover < 0) return;
  hover = -1;
  mgraphics.redraw();
}
function notifydeleted() {
  if (task) task.cancel();
  if (stTask) stTask.cancel();
  if (sizeTask) sizeTask.cancel();
  if (mat) mat.freepeer();
}
