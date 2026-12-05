// GENERATED from devices/corral/js/src/corral_face.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh corral.

// devices/corral/js/src/polyfill_max.ts
var g = globalThis;
if (typeof g.structuredClone !== "function") g.structuredClone = (v) => v === void 0 ? v : JSON.parse(JSON.stringify(v));

// devices/corral/js/src/canvas_max.ts
var FONT = "Ableton Sans Medium";
var FONTS = { "300": "Ableton Sans Light", "400": "Ableton Sans Medium", "500": "Ableton Sans Medium", "600": "Ableton Sans Bold", "700": "Ableton Sans Bold" };
function parseColor(s) {
  const t = String(s).trim();
  if (t[0] === "#") {
    const h = t.length === 4 ? t[1] + t[1] + t[2] + t[2] + t[3] + t[3] : t.slice(1, 7);
    const n = parseInt(h, 16);
    const a = t.length === 9 ? parseInt(t.slice(7, 9), 16) / 255 : 1;
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, a];
  }
  const m = /rgba?\(([^)]*)\)/.exec(t);
  if (m) {
    const p2 = m[1].split(",").map((x) => parseFloat(x));
    return [p2[0] / 255, p2[1] / 255, p2[2] / 255, p2.length > 3 ? p2[3] : 1];
  }
  return [1, 0, 1, 1];
}
var MgCanvas = class {
  constructor(g3) {
    this.fillStyle = "#000000";
    this.strokeStyle = "#000000";
    this.lineWidth = 1;
    this.lineCap = "butt";
    this.lineJoin = "miter";
    this.textAlign = "left";
    this.textBaseline = "alphabetic";
    this.globalAlpha = 1;
    this.path = [];
    this.size = 9.5;
    this.face = FONT;
    this.fontText = "";
    /** the font mgraphics has now, in this picture ("" = none yet): select_font_face only when it changes */
    this.applied = "";
    /** text widths by font and text, kept across pictures (the fonts do not change) */
    this.widths = /* @__PURE__ */ new Map();
    this.colours = /* @__PURE__ */ new Map();
    this.g = g3;
  }
  /** a new picture: mgraphics starts it with its own state */
  reset() {
    this.applied = "";
  }
  get font() {
    return this.fontText;
  }
  set font(f) {
    if (f === this.fontText) return;
    this.fontText = f;
    const m = /(\d{3})?\s*([\d.]+)px/.exec(f);
    this.size = m ? parseFloat(m[2]) : 9.5;
    this.face = FONTS[m && m[1] ? m[1] : "500"] ?? FONT;
  }
  source(c) {
    let rgba = this.colours.get(c);
    if (!rgba) {
      rgba = parseColor(c);
      if (this.colours.size > 512) this.colours.clear();
      this.colours.set(c, rgba);
    }
    this.g.set_source_rgba(rgba[0], rgba[1], rgba[2], rgba[3] * this.globalAlpha);
  }
  setFont() {
    const key = this.face + "|" + this.size;
    if (key === this.applied) return;
    this.applied = key;
    this.g.select_font_face(this.face);
    this.g.set_font_size(this.size);
  }
  width(s) {
    const key = this.face + "|" + this.size + "|" + s;
    let w = this.widths.get(key);
    if (w === void 0) {
      this.setFont();
      w = Number(this.g.text_measure(s)[0]);
      if (this.widths.size > 4096) this.widths.clear();
      this.widths.set(key, w);
    }
    return w;
  }
  fillRect(x, y, w, h) {
    this.source(this.fillStyle);
    this.g.rectangle(x, y, w, h);
    this.g.fill();
  }
  beginPath() {
    this.path = [];
  }
  rect(x, y, w, h) {
    this.path.push(["rect", x, y, w, h]);
  }
  moveTo(x, y) {
    this.path.push(["move", x, y]);
  }
  lineTo(x, y) {
    this.path.push(["line", x, y]);
  }
  closePath() {
    this.path.push(["close"]);
  }
  arc(x, y, r, a0, a1, ccw = false) {
    this.path.push([ccw ? "arcn" : "arc", x, y, r, a0, a1]);
  }
  roundRect(x, y, w, h, r = 0) {
    const rr = Array.isArray(r) ? r : [r, r, r, r];
    const [tl, tr, br, bl] = rr.length === 4 ? rr : [rr[0], rr[0], rr[0], rr[0]];
    const P = Math.PI;
    this.path.push(["move", x + tl, y], ["line", x + w - tr, y]);
    if (tr) this.path.push(["arc", x + w - tr, y + tr, tr, -P / 2, 0]);
    this.path.push(["line", x + w, y + h - br]);
    if (br) this.path.push(["arc", x + w - br, y + h - br, br, 0, P / 2]);
    this.path.push(["line", x + bl, y + h]);
    if (bl) this.path.push(["arc", x + bl, y + h - bl, bl, P / 2, P]);
    this.path.push(["line", x, y + tl]);
    if (tl) this.path.push(["arc", x + tl, y + tl, tl, P, 1.5 * P]);
    this.path.push(["close"]);
  }
  replay() {
    const g3 = this.g;
    for (const op of this.path) {
      const a = op;
      switch (op[0]) {
        case "rect":
          g3.rectangle(a[1], a[2], a[3], a[4]);
          break;
        case "move":
          g3.move_to(a[1], a[2]);
          break;
        case "line":
          g3.line_to(a[1], a[2]);
          break;
        case "close":
          g3.close_path();
          break;
        case "arc":
          g3.arc(a[1], a[2], a[3], a[4], a[5]);
          break;
        case "arcn":
          g3.arc_negative(a[1], a[2], a[3], a[4], a[5]);
          break;
      }
    }
  }
  fill() {
    this.source(this.fillStyle);
    this.replay();
    this.g.fill();
  }
  stroke() {
    this.source(this.strokeStyle);
    this.g.set_line_width(this.lineWidth);
    this.g.set_line_cap(this.lineCap);
    this.g.set_line_join(this.lineJoin);
    this.replay();
    this.g.stroke();
  }
  measureText(s) {
    return { width: this.width(String(s)) };
  }
  fillText(s, x, y) {
    let dx = 0;
    if (this.textAlign === "center" || this.textAlign === "right" || this.textAlign === "end") {
      const w = this.width(String(s));
      dx = this.textAlign === "center" ? -w / 2 : -w;
    }
    this.setFont();
    this.source(this.fillStyle);
    this.g.move_to(x + dx, y);
    this.g.show_text(String(s));
  }
  setTransform(a, _b, _c, d, e, f) {
    this.g.identity_matrix();
    this.g.translate(e, f);
    this.g.scale(a, d);
  }
};

// devices/corral/js/src/lattice_model.ts
var mod = (x, n) => (x % n + n) % n;
var cls = (a, b) => mod(a - b, 3);
function lessThan(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
}
var semis = (sc, d) => sc[mod(d, sc.length)] + 12 * Math.floor(d / sc.length);
var cache = /* @__PURE__ */ new Map();
function tuningOf(scale2) {
  const key = scale2.join(",");
  const hit = cache.get(key);
  if (hit) return hit;
  const n = scale2.length;
  let best = null;
  for (let F = 1; F < n; F++)
    for (let T = 1; T < n; T++) {
      if (F === T) continue;
      const res = [mod(F + T, n), mod(T - 2 * F, n), mod(F - 2 * T, n)];
      let bd = null;
      for (let m = 0; m < 8; m++) {
        const d = res.map((r, i) => {
          let x = r > n / 2 ? r - n : r;
          if (m >> i & 1) x += x > 0 ? -n : n;
          return x;
        });
        if (d[0] + d[1] + d[2] !== 0) continue;
        const mx = Math.max(...d.map(Math.abs));
        if (mx >= n / 2) continue;
        const z = d.filter((x) => x === 0).length;
        if (!bd || z < bd.z || z === bd.z && mx < bd.mx) bd = { d, mx, z };
      }
      if (!bd || bd.mx > 2) continue;
      const [dL, dR] = bd.d;
      const base = (x, b) => ((dL - dR) * x + (2 * dL + dR) * b - (dL - dR) * cls(x, b)) / 3;
      const O0 = [0, 1, 2].map((c) => mod(F * c - base(c, 0), n));
      let bo = null;
      for (let m1 = -3; m1 <= 3; m1++)
        for (let m2 = -3; m2 <= 3; m2++) {
          const O = [O0[0], O0[1] + n * m1, O0[2] + n * m2];
          const p2 = (x, b) => base(x, b) + O[cls(x, b)];
          let order = null;
          let ok = true;
          let span = 0;
          for (let a = -3; a <= 3 && ok; a++)
            for (let b = -3; b <= 3 && ok; b++)
              for (const up of [true, false]) {
                const v = corners({ a, b, up }).map(([x, y]) => ({ c: cls(x, y), p: p2(x, y) }));
                if (new Set(v.map((e) => e.p)).size < 3) {
                  ok = false;
                  break;
                }
                v.sort((q, r) => q.p - r.p);
                const o = v.map((e) => e.c);
                if (!order) order = o;
                else if (order.join() !== o.join()) {
                  ok = false;
                  break;
                }
                span = Math.max(span, v[2].p - v[0].p);
              }
          if (!ok || !order) continue;
          const bass = order[0] === 0 ? 0 : 1;
          if (!bo || bass < bo.bass || bass === bo.bass && span < bo.span) bo = { O, order, span, bass };
        }
      if (!bo) continue;
      let maxSemis = 0;
      for (let k = 0; k < n; k++) for (const s of bd.d) maxSemis = Math.max(maxSemis, Math.abs(semis(scale2, k + s) - semis(scale2, k)));
      const near = 2 * Math.abs(scale2[F] - 7) + Math.abs(scale2[T] - 4);
      const score = [bd.z, bd.mx, maxSemis, near, bo.span];
      const V = [0, 0, 0];
      bo.order.forEach((c, i) => V[c] = i);
      const t = { scale: scale2, n, F, T, d: bd.d, O: bo.O, V, maxSemis };
      if (!best || lessThan(score, best.score)) best = { t, score };
    }
  if (!best) throw new Error(`no tuning for scale ${key}`);
  cache.set(key, best.t);
  return best.t;
}
var CHROMATIC = tuningOf([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
var ZERO = [0, 0];
var voiceOf = (a, b, o = ZERO, tu = CHROMATIC) => tu.V[cls(a - o[0], b - o[1])];
function pitchOf(a, b, o = ZERO, tu = CHROMATIC) {
  const x = a - o[0];
  const y = b - o[1];
  const [dL, dR] = tu.d;
  const c = cls(x, y);
  return ((dL - dR) * x + (2 * dL + dR) * y - (dL - dR) * c) / 3 + tu.O[c] + tu.F * o[0] + tu.T * o[1];
}
var degOf = (a, b, tu = CHROMATIC) => mod(tu.F * a + tu.T * b, tu.n);
var pcOf = (a, b) => mod(7 * a + 4 * b, 12);
var noteAt = (a, b, root, tu = CHROMATIC) => mod(root + tu.scale[degOf(a, b, tu)], 12);
var semisOf = (tu, d) => semis(tu.scale, d);
var vkey = (a, b) => a + "," + b;
var tkey = (t) => t.a + "," + t.b + (t.up ? "u" : "d");
function corners(t) {
  return t.up ? [[t.a, t.b], [t.a + 1, t.b], [t.a, t.b + 1]] : [[t.a + 1, t.b], [t.a, t.b + 1], [t.a + 1, t.b + 1]];
}
function triOf(v) {
  const s = v.map(([a2, b2]) => a2 + b2);
  const lo = Math.min(...s);
  if (s.filter((x) => x === lo).length === 1) {
    const [a2, b2] = v[s.indexOf(lo)];
    return { a: a2, b: b2, up: true };
  }
  const hi = Math.max(...s);
  const [a, b] = v[s.indexOf(hi)];
  return { a: a - 1, b: b - 1, up: false };
}
function around(a, b) {
  return [
    { a, b, up: true },
    { a: a - 1, b, up: true },
    { a, b: b - 1, up: true },
    { a: a - 1, b, up: false },
    { a, b: b - 1, up: false },
    { a: a - 1, b: b - 1, up: false }
  ];
}
var NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
function roles(t) {
  return t.up ? [[t.a, t.b], [t.a, t.b + 1], [t.a + 1, t.b]] : [[t.a, t.b + 1], [t.a + 1, t.b], [t.a + 1, t.b + 1]];
}
var MAJ = ["C", "D\u266D", "D", "E\u266D", "E", "F", "F\u266F", "G", "A\u266D", "A", "B\u266D", "B"];
var MIN = ["C", "C\u266F", "D", "E\u266D", "E", "F", "F\u266F", "G", "G\u266F", "A", "B\u266D", "B"];
var NOTE = ["C", "C\u266F", "D", "E\u266D", "E", "F", "F\u266F", "G", "A\u266D", "A", "B\u266D", "B"];
var pcName = (pc) => NOTE[mod(pc, 12)];
var KINDS = [
  [4, 7, "", MAJ],
  [3, 7, "m", MIN],
  [3, 6, "\xB0", MIN],
  [4, 8, "+", MAJ],
  [5, 7, "sus4", MAJ],
  [2, 7, "sus2", MAJ]
];
function chordName(t, root, tu = CHROMATIC) {
  const pcs = roles(t).map(([a, b]) => noteAt(a, b, root, tu));
  for (const [i3, i5, s, names] of KINDS)
    for (const r of pcs) {
      const rest = pcs.filter((x) => x !== r).map((x) => mod(x - r, 12));
      if (rest.includes(i3) && rest.includes(i5)) return names[r] + s;
    }
  return [...pcs].sort((x, y) => mod(x - root, 12) - mod(y - root, 12)).map(pcName).join(" ");
}
function moveName(from, to) {
  const shared = corners(from).filter(([a, b]) => corners(to).some(([c, d2]) => a === c && b === d2));
  const [p2, q] = shared;
  const d = [q[0] - p2[0], q[1] - p2[1]];
  if (d[1] === 0) return "P";
  if (d[0] === 0) return "R";
  return "L";
}
var EDGE = 28;
var ROWH = 22;
function vxy(a, b, ox, oy) {
  return [ox + EDGE * a + EDGE / 2 * b, oy - ROWH * b];
}
function centre(t, ox, oy) {
  const c = corners(t).map(([a, b]) => vxy(a, b, ox, oy));
  return [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3];
}
function clusters(hubs) {
  const left = /* @__PURE__ */ new Map();
  for (const h of hubs) left.set(vkey(h[0], h[1]), h);
  const out = [];
  for (const h of hubs) {
    if (!left.has(vkey(h[0], h[1]))) continue;
    const group = [];
    const todo = [h];
    left.delete(vkey(h[0], h[1]));
    while (todo.length) {
      const v = todo.pop();
      group.push(v);
      for (const [da, db] of NEAR) {
        const k = vkey(v[0] + da, v[1] + db);
        const w = left.get(k);
        if (w) {
          left.delete(k);
          todo.push(w);
        }
      }
    }
    group.sort((x, y) => hubs.findIndex((h2) => h2[0] === x[0] && h2[1] === x[1]) - hubs.findIndex((h2) => h2[0] === y[0] && h2[1] === y[1]));
    out.push(group);
  }
  return out;
}
function ringOf(hubs, left, start) {
  if (!hubs.length) return [];
  const H3 = new Set(hubs.map(([a, b]) => vkey(a, b)));
  const isHub = (v) => H3.has(vkey(v[0], v[1]));
  const tris = /* @__PURE__ */ new Map();
  for (const [a, b] of hubs)
    for (const t of around(a, b)) {
      const n = corners(t).filter(isHub).length;
      if (n === 1 || n === 2) tris.set(tkey(t), t);
    }
  const next = /* @__PURE__ */ new Map();
  for (const [k, t] of tris) {
    const c = corners(t);
    const out = [];
    for (let i = 0; i < 3; i++) {
      const e1 = c[(i + 1) % 3];
      const e2 = c[(i + 2) % 3];
      if (isHub(e1) === isHub(e2)) continue;
      const m = [e1[0] + e2[0] - c[i][0], e1[1] + e2[1] - c[i][1]];
      out.push(triOf([e1, e2, m]));
    }
    next.set(k, out);
  }
  const seen = /* @__PURE__ */ new Set();
  let best = [];
  let bestArea = -1;
  for (const [k, t] of tris) {
    if (seen.has(k)) continue;
    const cyc = [t];
    seen.add(k);
    let prev = k;
    let cur = t;
    for (; ; ) {
      const nb = next.get(tkey(cur));
      const n = nb.find((x) => tkey(x) !== prev && (!seen.has(tkey(x)) || tkey(x) === k)) ?? nb[0];
      if (tkey(n) === k) break;
      seen.add(tkey(n));
      cyc.push(n);
      prev = tkey(cur);
      cur = n;
      if (cyc.length > 4e3) break;
    }
    const ar = area(cyc);
    if (Math.abs(ar) > bestArea) {
      bestArea = Math.abs(ar);
      best = ar < 0 ? cyc.reverse() : cyc;
    }
  }
  if (!left) best.reverse();
  let i0 = start ? best.findIndex((t) => t.a === start.a && t.b === start.b && t.up === start.up) : -1;
  if (i0 < 0) i0 = best.indexOf(defaultStart(best, hubs));
  return best.slice(i0).concat(best.slice(0, i0));
}
function area(cyc) {
  let s = 0;
  for (let i = 0; i < cyc.length; i++) {
    const [x0, y0] = centre(cyc[i], 0, 0);
    const [x1, y1] = centre(cyc[(i + 1) % cyc.length], 0, 0);
    s += x0 * -y1 - x1 * -y0;
  }
  return s / 2;
}
function defaultStart(ring, hubs) {
  const [a, b] = hubs[0];
  return ring.find((t) => t.up && t.a === a && t.b === b) ?? ring.find((t) => corners(t).some(([x, y]) => x === a && y === b)) ?? ring[0];
}
function moveOf(from, to, o = ZERO, tu = CHROMATIC) {
  const A2 = corners(from);
  const B2 = corners(to);
  const out = A2.find(([a, b]) => !B2.some(([c, d]) => a === c && b === d));
  const inn = B2.find(([a, b]) => !A2.some(([c, d]) => a === c && b === d));
  return { voice: voiceOf(inn[0], inn[1], o, tu), from: out, to: inn };
}
function voicing(t, o = ZERO, tu = CHROMATIC) {
  const out = [0, 0, 0];
  for (const [a, b] of corners(t)) out[voiceOf(a, b, o, tu)] = pitchOf(a, b, o, tu);
  return out;
}
function voiceVx(t, o = ZERO, tu = CHROMATIC) {
  const out = [[0, 0], [0, 0], [0, 0]];
  for (const [a, b] of corners(t)) out[voiceOf(a, b, o, tu)] = [a, b];
  return out;
}
function sharedEdge(p2, q) {
  return corners(p2).filter(([a, b]) => corners(q).some(([c, d]) => a === c && b === d));
}
function stepKey(ring, i, o, voice, moving = voice) {
  const rel = (t) => `${t.a - o[0]},${t.b - o[1]}${t.up ? "u" : "d"}`;
  if (voice !== moving) return `${rel(ring[i])}:${voice}`;
  const p2 = rel(ring[(i - 1 + ring.length) % ring.length]);
  const q = rel(ring[i]);
  return `${p2 < q ? `${p2}|${q}` : `${q}|${p2}`}:${voice}`;
}
function rebaseKey(key, from, to) {
  const [where, voice] = key.split(":");
  const parts = where.split("|").map((s) => s.replace(/^(-?\d+),(-?\d+)([ud])$/, (_, a, b, u) => `${+a + from[0] - to[0]},${+b + from[1] - to[1]}${u}`));
  parts.sort();
  return `${parts.join("|")}:${voice}`;
}
var onPaper = (a, b) => b >= -1 && b <= 1 && Math.abs(EDGE * a + EDGE / 2 * b) <= 254;
var hexDist = (p2, q) => {
  const da = p2[0] - q[0];
  const db = p2[1] - q[1];
  return (Math.abs(da) + Math.abs(db) + Math.abs(da + db)) / 2;
};

// devices/corral/js/src/rates_model.ts
var SUB = 12;
var RATES = ["1/32T", "1/32", "1/16T", "1/16", "1/8T", "1/16D", "1/8", "1/4T", "1/8D", "1/4", "1/4D", "1/2"];
var RATE_SUB = [4, 6, 8, 12, 16, 18, 24, 32, 36, 48, 72, 96];
var LENGTHS = [...RATES, "Full"];
var LENGTH_SUB = [...RATE_SUB, Infinity];
var rateIx = (label) => {
  const i = RATES.indexOf(label);
  if (i < 0) throw new Error(`no Rate ${label}`);
  return i;
};
var lengthIx = (label) => {
  const i = LENGTHS.indexOf(label);
  if (i < 0) throw new Error(`no Length ${label}`);
  return i;
};
var LISTS = {
  5: { rate: ["1/16", "1/8", "1/8D", "1/4"], length: ["1/16", "1/8", "1/8D", "1/4", "1/2", "Full"] },
  6: { rate: RATES.slice(2), length: LENGTHS.slice(2) }
};
var OLD_RATE = LISTS[5].rate.map(rateIx);
var OLD_LENGTH = LISTS[5].length.map(lengthIx);
var RATE_IDS = ["pLow", "pMid", "pHigh"];
var LENGTH_IDS = ["lLow", "lMid", "lHigh"];
function migrateParams(p2, round = 5) {
  const L = LISTS[round];
  if (!L) return { ...p2 };
  const at = (list, v) => list[Math.max(0, Math.min(list.length - 1, Math.round(v)))];
  const out = { ...p2 };
  for (const id of RATE_IDS) if (id in p2) out[id] = rateIx(at(L.rate, p2[id]));
  for (const id of LENGTH_IDS) if (id in p2) out[id] = lengthIx(at(L.length, p2[id]));
  return out;
}

// devices/corral/js/src/scenes_model.ts
var one = (hubs) => ({ parts: [{ hubs, start: null }], hold: -1 });
function stepsFor(hubs, set, start = null) {
  const r = ringOf(hubs, true, start);
  const out = {};
  for (const [i, v, st] of set) {
    const moving = moveOf(r[(i - 1 + r.length) % r.length], r[i]).voice;
    const voice = v >= 0 ? v : moving;
    out[stepKey(r, i, [0, 0], voice, moving)] = st;
  }
  return out;
}
var SCENES = {
  fifth: {
    note: "D and A fenced, in Live's D minor: ten chords of the scale, every one keeps D or A. Each voice rings until it moves.",
    state: one([[0, 0], [1, 0]]),
    t: 9.6
  },
  steps: {
    note: "The same loop with step functions: a 3-fold and a 2-fold ratchet, two accents, one short note, one note dragged a 1/16 later, swing 63 %.",
    state: {
      parts: [
        {
          hubs: [[0, 0], [1, 0]],
          start: null,
          steps: stepsFor(
            [[0, 0], [1, 0]],
            [
              [2, -1, { r: 3 }],
              [4, -1, { a: 1 }],
              [5, -1, { n: 2 }],
              [6, -1, { l: 1 }],
              [8, -1, { r: 2, a: 1 }]
            ]
          )
        }
      ],
      hold: -1
    },
    params: { swing: 3, lHigh: lengthIx("1/8D"), lMid: lengthIx("1/4") },
    t: 9.6
  },
  single: {
    note: "One note, D, and One Voice on: the six chords that hold D. D never moves, so only the two others play, one note at a time.",
    state: one([[0, 0]]),
    params: { one: 1, pHigh: rateIx("1/8"), pMid: rateIx("1/8D"), lHigh: lengthIx("1/16"), lMid: lengthIx("1/8") },
    host: { bpm: 96 },
    t: 6.1
  },
  triad: {
    note: "A whole chord fenced in, D F A: twelve chords round it, each keeps one or two of its notes.",
    state: { parts: [{ hubs: [[0, 0], [1, 0], [0, 1]], start: { a: 0, b: -1, up: false } }], hold: -1 },
    params: { pLow: rateIx("1/8D"), pMid: rateIx("1/8"), pHigh: rateIx("1/16") },
    host: { bpm: 92 },
    t: 11.6
  },
  thirds: {
    note: "B\u266D D F, a column of thirds: fourteen chords, the walk goes far from home and back.",
    state: one([[0, -1], [0, 0], [0, 1]]),
    params: { pLow: rateIx("1/4"), pMid: rateIx("1/8D"), pHigh: rateIx("1/16"), lHigh: lengthIx("1/8") },
    host: { bpm: 104 },
    t: 18.35
  },
  minor: {
    note: "Four loops, one after the other: D, B\u266D, G, A. A progression in D minor, every chord led by one voice. Each loop has one or two step functions: a ratchet in loop 1, an accent in loop 2, a short note in loop 3, a note moved a 1/16 later and a ratchet in loop 4.",
    state: {
      parts: [
        { hubs: [[0, 0]], start: { a: 0, b: -1, up: false }, steps: stepsFor([[0, 0]], [[3, -1, { r: 3 }]], { a: 0, b: -1, up: false }) },
        { hubs: [[-4, 0]], start: { a: -4, b: 0, up: true }, steps: stepsFor([[-4, 0]], [[4, -1, { a: 1 }]], { a: -4, b: 0, up: true }) },
        { hubs: [[3, -1]], start: { a: 3, b: -2, up: false }, steps: stepsFor([[3, -1]], [[1, -1, { l: 1 }]], { a: 3, b: -2, up: false }) },
        { hubs: [[5, -1]], start: { a: 5, b: -1, up: true }, steps: stepsFor([[5, -1]], [[2, -1, { n: 2 }], [4, -1, { r: 2 }]], { a: 5, b: -1, up: true }) }
      ],
      hold: -1
    },
    params: { pLow: rateIx("1/8D"), pMid: rateIx("1/8"), pHigh: rateIx("1/8") },
    host: { bpm: 96 },
    t: 4.6
  },
  hocket: {
    note: "One Voice on, Mid off: its steps become rests. Short notes, one at a time. Good for two synths.",
    state: one([[0, 0], [1, -1]]),
    params: { one: 1, vMid: 0, pLow: rateIx("1/8D"), pMid: rateIx("1/8"), pHigh: rateIx("1/16"), lLow: lengthIx("1/8D"), lHigh: lengthIx("1/16") },
    host: { bpm: 112 },
    t: 10.1
  },
  pentatonic: {
    note: "Live set to A minor pentatonic: five notes. Right is three scale steps (mostly a fifth), up-right one; a step across one kind of edge plays its note again.",
    state: one([[0, 0], [1, 0]]),
    host: { bpm: 100, root: 9, scaleName: "Minor Pentatonic" },
    t: 9.6
  },
  chromatic: {
    note: "Live set to the chromatic scale: the twelve-note Tonnetz, major and minor chords, every step a semitone or a whole tone.",
    state: one([[0, 0], [1, 0]]),
    host: { bpm: 100, scaleName: "Chromatic" },
    t: 9.6
  },
  octaves: {
    note: "The loop of fifth, moved one step to the right (A and E): the same rhythm, a fifth higher. Low an octave down: a bass under the chord.",
    state: { parts: [{ hubs: [[1, 0], [2, 0]], start: null, o: [1, 0] }], hold: -1 },
    params: { oLow: 1 },
    host: { bpm: 90 },
    t: 9.2
  },
  muted: {
    note: "The four loops of minor, loop 3 muted (grey): it keeps its time and plays nothing, so the form has a rest of one round.",
    state: {
      parts: [
        { hubs: [[0, 0]], start: { a: 0, b: -1, up: false } },
        { hubs: [[-4, 0]], start: { a: -4, b: 0, up: true } },
        { hubs: [[3, -1]], start: { a: 3, b: -2, up: false }, mute: true },
        { hubs: [[5, -1]], start: { a: 5, b: -1, up: true } }
      ],
      hold: -1
    },
    params: { pLow: rateIx("1/8D"), pMid: rateIx("1/8"), pHigh: rateIx("1/8") },
    host: { bpm: 96 },
    t: 4.6
  },
  together: {
    note: "Play Together: a loop of two bars and a loop of three bars play at once, each as its own layer. They start together again every six bars.",
    state: {
      parts: [
        { hubs: [[-5, 0], [-4, 0]], start: null },
        { hubs: [[2, -1], [2, 0], [2, 1]], start: null }
      ],
      hold: -1
    },
    params: { play: 1, one: 1, pLow: rateIx("1/4"), pMid: rateIx("1/8"), pHigh: rateIx("1/8"), lLow: lengthIx("1/8"), lMid: lengthIx("1/16"), lHigh: lengthIx("1/16") },
    host: { bpm: 100 },
    t: 13.1
  },
  polymeter: {
    note: "Round Free and Play Together: loops of 12 and 26 steps, no rest. Against Live's bars both drift; they meet again after 156 steps (nine bars and three beats).",
    state: {
      parts: [
        { hubs: [[5, -1]], start: null },
        { hubs: [[-3, 0], [-2, 0]], start: null }
      ],
      hold: -1
    },
    params: { play: 1, lap: 2, one: 1, lLow: lengthIx("1/8"), lMid: lengthIx("1/16"), lHigh: lengthIx("1/16") },
    host: { bpm: 100 },
    t: 17.6
  },
  triplets: {
    note: "The loop of fifth at Speed \xD71\xBD: every step is a triplet, six per beat. The round still fills whole bars.",
    state: one([[0, 0], [1, 0]]),
    params: { speed: 3 },
    t: 5.1
  },
  fence: {
    note: "Keys Fence: D and F\u266F are held. F\u266F is not in D minor, so it counts as F. The held notes are the fenced notes (orange); their loop plays instead of the drawn one until the keys are let go.",
    state: one([[-4, 0]]),
    host: { held: [62, 66] },
    params: { keys: 0 },
    t: 9.6
  },
  move: {
    note: "Keys Move: E is held, so the loop moves until its first fenced note, D, sounds as E. Rhythm, voices and steps stay.",
    state: one([[0, 0], [1, 0]]),
    host: { held: [64] },
    params: { keys: 1 },
    t: 9.6
  },
  step: {
    note: "Keys Step: each new key plays the next chord, the clock does not move the loop. One key is held from the start, so the first chord sounds.",
    state: one([[0, 0], [1, 0]]),
    host: { held: [60] },
    params: { keys: 2 },
    t: 1.1
  },
  held: {
    note: "Two loops; loop 2 is held by hand (orange), so only loop 2 plays.",
    state: {
      parts: [
        { hubs: [[-3, 0], [-2, 0]], start: null },
        { hubs: [[2, 0], [2, -1]], start: null }
      ],
      hold: 1
    },
    params: { pLow: rateIx("1/8D"), pMid: rateIx("1/8"), pHigh: rateIx("1/8") },
    host: { bpm: 100 },
    t: 10.6
  }
};

// devices/corral/js/src/core_model.ts
var SWINGS = ["50%", "54%", "58%", "63%", "67%", "71%", "75%"];
var SPEEDS = ["\xD7\xBC", "\xD7\xBD", "\xD71", "\xD71\xBD", "\xD72", "\xD74"];
var SPEEDV = [0.25, 0.5, 1, 1.5, 2, 4];
var KEYS = ["Fence", "Move", "Step"];
var VOICES = ["Low", "Mid", "High"];
var OCTS = ["\u22122", "\u22121", "0", "+1", "+2"];
var BAR = 16 * SUB;
var BEAT = 4 * SUB;
var LONGEST = BAR;
var MINREP = SUB / 2;
var rateSub = (p2, voice) => RATE_SUB[Math.round(p2[["pLow", "pMid", "pHigh"][voice]])];
var rateOf = (p2, voice) => rateSub(p2, voice) / SUB;
var lengthOf = (p2, voice) => LENGTH_SUB[Math.round(p2[["lLow", "lMid", "lHigh"][voice]])] / SUB;
var isOn = (p2, voice) => p2[["vLow", "vMid", "vHigh"][voice]] > 0.5;
var octOf = (p2, voice) => Math.round(p2[["oLow", "oMid", "oHigh"][voice]]) - 2;
var unitOf = (p2) => SUB / SPEEDV[Math.round(p2.speed ?? 2)];
var velOf = (p2, kind) => kind === "accent" ? 1 : 1 - (kind === "beat" ? 0.64 : 0.8) * (p2.accent ?? 0.5);
var tuningFor = (p2, scale2) => p2.notes > 0.5 ? CHROMATIC : tuningOf(scale2);
var clampNudge = (n, rate) => Math.max(Math.ceil(Math.min(2 * rate, 1) - 2 * rate - 1e-9), Math.min(Math.floor(32 - 2 * rate + 1e-9), Math.round(n))) + 0;
var clampD = (d, rate) => Math.trunc(clampNudge(2 * Math.round(d), rate) / 2) + 0;
var nudgeOf = (st) => (st?.n ?? 2 * (st?.d ?? 0)) + 0;
function tidyStep(st) {
  const out = { ...st };
  if (out.d !== void 0) {
    if (out.n === void 0) out.n = 2 * out.d;
    delete out.d;
  }
  if (!out.n) delete out.n;
  return out;
}
function migrateState(s) {
  return { ...s, parts: s.parts.map((q) => q.steps ? { ...q, steps: Object.fromEntries(Object.entries(q.steps).map(([k, st]) => [k, tidyStep(st)])) } : q) };
}
function nudge(s, c, p2, ev, delta, unit = 32, from) {
  const e = c.events[ev];
  if (!e || e.strike || c.parts[e.part].keys) return null;
  const { part, key } = stepOfNote(c, s, ev, e.voice);
  const q = s.parts[part];
  const old = q.steps?.[key];
  const f = from ?? nudgeOf(old);
  let n = clampNudge(f + (unit === 16 ? 2 : 1) * Math.round(delta), rateOf(p2, c.events[ev - 1].voice));
  if (unit === 16) n = f + 2 * Math.trunc((n - f) / 2) + 0;
  const st = tidyStep({ ...old ?? {}, n });
  q.steps = { ...q.steps ?? {} };
  if (Object.keys(st).length) q.steps[key] = st;
  else delete q.steps[key];
  return n;
}
var gcd = (a, b) => b ? gcd(b, a % b) : a;
var lcm = (a, b) => a / gcd(a, b) * b;
function snapPitch(m, root, scale2) {
  const rel = mod(m - root, 12);
  if (scale2.includes(rel)) return m;
  for (let d = 1; d <= 6; d++) {
    if (scale2.includes(mod(rel - d, 12))) return m - d;
    if (scale2.includes(mod(rel + d, 12))) return m + d;
  }
  return m;
}
var degreeOf = (m, root, tu) => tu.scale.indexOf(mod(m - 48 - root, 12)) + tu.n * Math.floor((m - 48 - root) / 12);
function fenceOf(pcs, root, tu, anchor) {
  const cand = pcs.map((pc) => {
    const out = [];
    for (let b = -1; b <= 1; b++) for (let a = -12; a <= 12; a++) if (onPaper(a, b) && noteAt(a, b, root, tu) === pc) out.push([a, b]);
    return out;
  });
  if (cand.some((c) => !c.length)) return [];
  let best = [];
  let bs = Infinity;
  for (const seed of cand[0]) {
    const g3 = [seed];
    for (let i = 1; i < cand.length; i++) {
      let pick = cand[i][0];
      let pd = Infinity;
      for (const c of cand[i]) {
        if (g3.some((h) => h[0] === c[0] && h[1] === c[1])) continue;
        const d = Math.min(...g3.map((h) => hexDist(h, c))) * 100 + hexDist(c, anchor);
        if (d < pd) {
          pd = d;
          pick = c;
        }
      }
      g3.push(pick);
    }
    const score = (clusters(g3).length - 1) * 1e4 + g3.reduce((s, h) => s + Math.max(...g3.map((k) => hexDist(h, k))), 0) * 10 + g3.reduce((s, h) => s + hexDist(h, anchor), 0);
    if (score < bs) {
      bs = score;
      best = g3;
    }
  }
  return best;
}
var core = {
  voices: 3,
  host: { bpm: 100, root: 2, scaleName: "Minor" },
  params: [
    { id: "notes", name: "Notes", labels: ["Scale", "Chromatic"], def: 0, info: "Scale: Live's root and scale, every note in it. Chromatic: all twelve notes, also outside Live's scale. In the settings." },
    { id: "turn", name: "Turn", labels: ["Left", "Right"], def: 0, info: "Which way the loop goes round your notes: Left keeps them on its left (counter-clockwise), Right on its right." },
    { id: "lap", name: "Round", labels: ["Bar", "Beat", "Free"], def: 0, info: "Where a round ends. Bar: its last step is followed by a rest up to the next bar line. Beat: up to the next beat. Free: no rest, so the loop drifts against Live's bars. In the settings." },
    { id: "one", name: "One Voice", long: "One voice", labels: ["Off", "On"], def: 0, info: "Off: a note rings for its Length, also under the next notes. On: one note at a time; each note ends when the next one starts." },
    { id: "swing", name: "Swing", labels: SWINGS, def: 0, info: "Delays the notes on every second 1/16: 50 % is straight, 67 % a triplet feel. A 1/32 note between two 1/16s moves half as far; triplets stay where they are." },
    { id: "speed", name: "Speed", labels: SPEEDS, def: 2, info: "Plays every Rate faster or slower: \xD7\xBD takes twice as long, \xD72 half as long. \xD71\xBD turns the steps into triplets (six per beat)." },
    { id: "play", name: "Play", long: "Play loops", labels: ["In turn", "Together"], def: 0, info: "In turn: the loops play one after the other, as the Form shows. Together: every loop plays at once, each round its own length, so they meet again only now and then." },
    { id: "keys", name: "Keys", long: "Keys mode", labels: KEYS, def: 0, info: "What held MIDI keys do; they never pass through. Fence: the held notes are the fenced notes. Move: the lowest key moves the loops so that the first fenced note is that key. Step: each key plays the next chord; the clock does not move the loop. In the settings." },
    { id: "out", name: "Out", labels: ["Ports", "Track", "Both"], def: 2, info: "Ports: each voice goes to the Port on a synth's track (Low = voice 1, Mid = 2, High = 3, of every loop). Track: all notes go on through this track. Both: both. In the settings." },
    { id: "group", name: "Group", labels: ["A", "B", "C", "D", "E", "F", "G", "H"], def: 0, info: "Corral and its ports find each other by this letter. Use another letter for a second sequencer in the same Set. In the settings." },
    { id: "accent", name: "Accent", long: "Accent amount", min: 0, max: 1, def: 0.5, unit: "%", info: "How much quieter the notes without an accent are: 0 % all equally loud, 50 % a clear accent, 100 % the other notes very soft. In the settings." },
    { id: "pLow", name: "Rate", long: "Low rate", labels: RATES, def: rateIx("1/4"), info: "How long one step of the low voice takes, before the next note. D: dotted, T: triplet. Dragging a note in its lane changes one step." },
    { id: "pMid", name: "Rate", long: "Mid rate", labels: RATES, def: rateIx("1/8"), info: "How long one step of the middle voice takes, before the next note." },
    { id: "pHigh", name: "Rate", long: "High rate", labels: RATES, def: rateIx("1/8"), info: "How long one step of the high voice takes, before the next note." },
    { id: "lLow", name: "Length", long: "Low length", labels: LENGTHS, def: lengthIx("Full"), info: "How long a note of the low voice rings. Full: until this voice plays again. Drag a note's right end in its lane to set one note." },
    { id: "lMid", name: "Length", long: "Mid length", labels: LENGTHS, def: lengthIx("Full"), info: "How long a note of the middle voice rings. Full: until this voice plays again." },
    { id: "lHigh", name: "Length", long: "High length", labels: LENGTHS, def: lengthIx("Full"), info: "How long a note of the high voice rings. Full: until this voice plays again." },
    { id: "vLow", name: "Low", long: "Low voice on", labels: ["Off", "On"], def: 1, info: "Off: the low voice is silent. Its steps still take their time, so they become rests." },
    { id: "vMid", name: "Mid", long: "Mid voice on", labels: ["Off", "On"], def: 1, info: "Off: the middle voice is silent. Its steps still take their time, so they become rests." },
    { id: "vHigh", name: "High", long: "High voice on", labels: ["Off", "On"], def: 1, info: "Off: the high voice is silent. Its steps still take their time, so they become rests." },
    { id: "oLow", name: "Low oct", long: "Low octave", labels: OCTS, def: 2, info: "Moves the low voice by whole octaves." },
    { id: "oMid", name: "Mid oct", long: "Mid octave", labels: OCTS, def: 2, info: "Moves the middle voice by whole octaves." },
    { id: "oHigh", name: "High oct", long: "High octave", labels: OCTS, def: 2, info: "Moves the high voice by whole octaves." }
  ],
  init: () => ({ parts: [{ hubs: [[0, 0], [1, 0]], start: null }], hold: -1 }),
  compile(s, x) {
    const p2 = x.p;
    const left = p2.turn < 0.5;
    const one2 = p2.one > 0.5;
    const tu = tuningFor(p2, x.host.scale);
    const against = p2.notes > 0.5 && x.host.scale.length < 12;
    const n = tu.n;
    const root = x.host.root;
    const U = unitOf(p2);
    const sw = Math.round(Math.round(p2.swing) * U / 12);
    const GAP = Math.max(1, Math.round(U / 4));
    const lap = Math.round(p2.lap);
    const out = Math.round(p2.out ?? 2);
    const q = lap === 0 ? BAR : lap === 1 ? BEAT : 0;
    const mk = (hubs0, start, o, mute, keys2) => {
      const g3 = clusters(hubs0);
      const hubs = g3[0] ?? [];
      return { hubs, loose: g3.slice(1).flat(), ring: ringOf(hubs, left, start), o, shift: 0, walk: 0, len: 0, mute, keys: keys2 };
    };
    const parts = s.parts.map((pt) => mk(pt.hubs, pt.start, pt.o ?? [0, 0], !!pt.mute, false));
    const holdOk = s.hold >= 0 && s.hold < parts.length && parts[s.hold].ring.length > 0;
    const lead = holdOk ? s.hold : parts.findIndex((q2) => q2.ring.length > 0);
    const mode = Math.round(p2.keys ?? 0);
    const held2 = x.host.held ?? [];
    const keys = { mode, active: false, part: -1, snapped: [], move: [0, 0], shift: 0, key: -1, ref: -1 };
    const scaleNotes = tu.scale;
    const snap = (m) => {
      const y = snapPitch(m, root, scaleNotes);
      if (y !== m && !keys.snapped.some(([a]) => a === mod(m, 12))) keys.snapped.push([mod(m, 12), mod(y, 12)]);
      return y;
    };
    if (mode === 0 && held2.length) {
      const pcs = [];
      for (const m of held2) {
        const pc = mod(snap(m), 12);
        if (!pcs.includes(pc)) pcs.push(pc);
      }
      const a = lead >= 0 ? parts[lead].hubs : [];
      const anchor = a.length ? [Math.round(a.reduce((s2, h) => s2 + h[0], 0) / a.length), Math.round(a.reduce((s2, h) => s2 + h[1], 0) / a.length)] : [0, 0];
      const hubs = fenceOf(pcs.slice(0, 6), root, tu, anchor);
      if (hubs.length) {
        parts.push(mk(hubs, null, [0, 0], false, true));
        keys.part = parts.length - 1;
        keys.active = true;
      }
    }
    const first = parts.find((q2) => q2.ring.length);
    const lowA = first ? voicing(first.ring[0], first.o, tu)[0] : 0;
    const oA = -Math.floor(lowA / n) * n;
    for (const q2 of parts) {
      if (!q2.ring.length) continue;
      const lo = voicing(q2.ring[0], q2.o, tu)[0];
      q2.shift = oA + Math.round((lowA - lo) / n) * n;
    }
    const base = 48 + root;
    const oct = [0, 1, 2].map((v) => 12 * octOf(p2, v));
    const toMidi = (y, v) => base + semisOf(tu, y) + oct[v];
    if (mode === 1 && held2.length && lead >= 0) {
      const L = parts[lead];
      const h0 = L.hubs[0];
      const i0 = Math.max(0, L.ring.findIndex((t) => corners(t).some(([a, b]) => a === h0[0] && b === h0[1])));
      const v0 = voiceOf(h0[0], h0[1], L.o, tu);
      const refDeg = voicing(L.ring[i0], L.o, tu)[v0] + L.shift + tu.n * octOf(p2, v0);
      const key = snap(held2[0]);
      let kd = mod(degreeOf(key, root, tu) - refDeg, n);
      if (kd >= n / 2) kd -= n;
      let best = [0, 0];
      let bd = Infinity;
      for (let db2 = -2; db2 <= 2; db2++)
        for (let da2 = -14; da2 <= 14; da2++) {
          if (mod(tu.F * da2 + tu.T * db2 - kd, n) !== 0) continue;
          const fits = parts.every((q2) => q2.hubs.every(([a, b]) => onPaper(a + da2, b + db2)));
          const d = (fits ? 0 : 1e6) + (28 * da2 + 14 * db2) ** 2 + (22 * db2) ** 2;
          if (d < bd) {
            bd = d;
            best = [da2, db2];
          }
        }
      const [da, db] = best;
      for (let i = 0; i < parts.length; i++) {
        const pt = s.parts[i];
        const st = pt.start ? { a: pt.start.a + da, b: pt.start.b + db, up: pt.start.up } : null;
        const moved = mk(pt.hubs.map(([a, b]) => [a + da, b + db]), st, [parts[i].o[0] + da, parts[i].o[1] + db], parts[i].mute, false);
        moved.shift = parts[i].shift + kd - (tu.F * da + tu.T * db);
        parts[i] = moved;
      }
      keys.active = true;
      keys.move = best;
      keys.shift = kd;
      keys.key = key;
      keys.ref = toMidi(refDeg - tu.n * octOf(p2, v0), v0);
    }
    if (mode === 2) keys.active = held2.length > 0;
    const together = p2.play > 0.5;
    const drawn = parts.map((_, i) => i).filter((i) => !parts[i].keys && parts[i].ring.length > 0);
    const order = holdOk ? [s.hold] : drawn;
    let groups;
    if (keys.part >= 0) groups = together ? [...order.map((i) => [i]), [keys.part]] : [[keys.part]];
    else groups = together ? order.map((i) => [i]) : order.length ? [order] : [];
    const play = groups.flat();
    const ghosts = drawn.filter((i) => !play.includes(i));
    const nPlay = groups.length;
    for (const i of ghosts) groups.push([i]);
    const stepOf = (pi, i, v, moving) => parts[pi].keys ? {} : s.parts[pi].steps?.[stepKey(parts[pi].ring, i, parts[pi].o, v, moving)] ?? {};
    const events = [];
    const layers = [];
    let closed = true;
    const who = (e) => (e.strike && !one2 ? [0, 1, 2] : [e.voice]).filter((v) => isOn(p2, v));
    for (let li = 0; li < groups.length; li++) {
      const from = events.length;
      const walkEnd = [];
      let t = 0;
      for (const pi of groups[li]) {
        const qq = parts[pi];
        const r = qq.ring;
        const N = r.length;
        const moves = r.map((tri, i) => moveOf(r[(i - 1 + N) % N], tri, qq.o, tu));
        const ns = moves.map((m, i) => i === 0 ? 0 : clampNudge(nudgeOf(stepOf(pi, i, m.voice, m.voice)), rateOf(p2, moves[i - 1].voice)));
        const gaps = moves.map((m, i) => rateSub(p2, m.voice) + (i < N - 1 ? ns[i + 1] * SUB / 2 : 0));
        const tick = (q12) => Math.round(q12 * U / SUB);
        const walkQ = gaps.reduce((a, b) => a + b, 0);
        const walkT = tick(walkQ);
        const lenT = q ? Math.ceil(walkT / q) * q : walkT;
        qq.walk = walkT / U;
        qq.len = lenT / U;
        const walked = voicing(r[0], qq.o, tu);
        const walk = (m, want) => {
          const now = walked[m.voice];
          let d = mod(degOf(m.to[0], m.to[1], tu) - now, n);
          if (d > n / 2) d -= n;
          walked[m.voice] = now + d;
          if (Math.abs(d) > 2 || walked[m.voice] !== want[m.voice]) closed = false;
        };
        let used = 0;
        for (let i = 0; i < N; i++) {
          const vc = voicing(r[i], qq.o, tu);
          if (i > 0) walk(moves[i], vc);
          const base2 = t + tick(used);
          const next = i === N - 1 ? t + lenT : t + tick(used + gaps[i]);
          const swung = mod(base2, 2 * U) === U ? sw : U % 2 === 0 && mod(base2, U) === U / 2 ? Math.round(sw / 2) : 0;
          events.push({ t: base2 / U, at: base2 + swung, slot: (next - base2) / U, part: pi, tri: i, strike: i === 0, voice: moves[i].voice, move: moves[i], midi: vc.map((y, j) => toMidi(y + qq.shift, j)), n: ns[i], d: ns[i] / 2, rmax: 1, layer: li, from: t });
          walkEnd.push(t + walkT);
          used += gaps[i];
        }
        walk(moves[0], voicing(r[0], qq.o, tu));
        if (walked.some((y, i) => y !== voicing(r[0], qq.o, tu)[i])) closed = false;
        t += lenT;
      }
      const to = events.length;
      const size2 = Math.max(1, t);
      for (let i = to - 1; i >= from; i--) {
        const nextAt = i + 1 < to ? events[i + 1].at : events[from].at + size2;
        if (events[i].at >= nextAt) events[i].at = nextAt - 1;
      }
      const table = Array.from({ length: size2 }, () => []);
      const cur = new Int32Array(size2).fill(-1);
      const E = to - from;
      for (let i = from; i < to; i++) {
        const nx = i + 1 < to ? events[i + 1].at : events[from].at + size2;
        for (let k = events[i].at; k < nx; k++) cur[mod(k, size2)] = i;
      }
      const after = (i, test) => {
        for (let j = 1; j <= E; j++) {
          const jj = from + (i - from + j) % E;
          if (test(events[jj])) return events[jj].at + (i - from + j >= E ? size2 : 0);
        }
        return events[i].at + size2;
      };
      const notes = [];
      for (let i = from; i < to; i++) {
        const e = events[i];
        const nextAny = after(i, () => true);
        const end = walkEnd[i - from];
        const span = Math.min(nextAny, end) - e.at;
        e.rmax = Math.max(1, Math.min(4, Math.floor(span / MINREP)));
        const muted = parts[e.part].mute || li >= nPlay;
        for (const v of who(e)) {
          const st = stepOf(e.part, e.tri, v, e.voice);
          const nextSame = after(i, (f) => who(f).includes(v));
          const cap = (on) => Math.min(nextSame - on - 1, end - on, LONGEST, one2 ? nextAny - on : Infinity);
          const l16 = st.l ?? lengthOf(p2, v);
          const want = Number.isFinite(l16) ? Math.round(l16 * U) : nextSame - e.at - GAP;
          const len = Math.max(1, Math.min(want, cap(e.at)));
          const reps = Math.max(1, Math.min(e.rmax, st.r ?? 1));
          const vel = velOf(p2, st.a ? "accent" : e.strike || e.t % 4 === 0 ? "beat" : "plain");
          const short = Math.max(1, Math.floor(span * 3 / (4 * reps)));
          for (let k = 0; k < reps; k++) {
            const on = e.at + Math.round(k * span / reps);
            const l = reps === 1 ? len : k < reps - 1 ? short : Math.max(1, Math.min(Math.max(short, e.at + len - on), cap(on)));
            notes.push({ at: mod(on, size2), voice: v, midi: e.midi[v], len: l, vel, x: [i, k, out !== 1 ? v + 1 : 0, out !== 0 ? 1 : 0, e.part + 1], muted });
            if (!muted) table[mod(on, size2)].push({ voice: v, degree: 0, midi: e.midi[v], len: l / SUB * 0.25, vel, x: [i, k, out !== 1 ? v + 1 : 0, out !== 0 ? 1 : 0, e.part + 1] });
          }
        }
      }
      layers.push({ parts: groups[li], size: size2, from, to, notes, table, cur, muted: groups[li].every((pi) => parts[pi].mute), ghost: li >= nPlay });
    }
    const real = layers.filter((L) => !L.ghost);
    const sounding = real.filter((L) => !L.muted);
    const size = (sounding.length ? sounding : real).reduce((a, L) => lcm(a, L.size), 1);
    const whole = real.length ? size : BAR;
    return { parts, play, events, layers, together, U, size: whole, steps: whole / U, closed, tu, against, keys };
  },
  grid: () => 0.25 / SUB,
  loop: (c) => c.size * (0.25 / SUB),
  memory: (_c, x) => Math.round(x.p.keys ?? 0) === 2 ? { prev: [], pos: [], queue: [] } : void 0,
  step(c, k, emit, x, m) {
    if (c.keys.mode !== 2) {
      for (const L of c.layers) if (!L.ghost) for (const nt of L.table[mod(k, L.size)]) emit(nt);
      return;
    }
    if (!m) return;
    const held2 = x.host.held ?? [];
    const press = held2.some((h) => !m.prev.includes(h));
    m.prev = held2.slice();
    if (press)
      c.layers.forEach((L, li) => {
        const E = L.to - L.from;
        if (!E || L.ghost) return;
        const i = L.from + (m.pos[li] ?? 0) % E;
        m.pos[li] = ((m.pos[li] ?? 0) + 1) % E;
        const e = c.events[i];
        for (const nt of L.notes)
          if (nt.x[0] === i && !nt.muted) m.queue.push({ k: k + mod(nt.at - e.at, L.size), n: { voice: nt.voice, degree: 0, midi: nt.midi, len: nt.len / SUB * 0.25, vel: nt.vel, x: nt.x.slice() } });
      });
    for (let j = 0; j < m.queue.length; ) {
      if (m.queue[j].k <= k) {
        emit(m.queue[j].n);
        m.queue.splice(j, 1);
      } else j++;
    }
  },
  check(notes, c, x) {
    const out = [];
    const layerOf = (nt) => c.events[nt.x[0]].layer;
    const per = (f) => c.layers.reduce((a, _, li) => a + f(notes.filter((nt) => layerOf(nt) === li)), 0);
    const L = c.layers.filter((y) => !y.ghost).length;
    const each = L > 1 ? " (in each layer)" : "";
    const crowd = per((ns) => {
      const at = /* @__PURE__ */ new Map();
      for (const nt of ns) {
        const key = Math.round(nt.beat * 4 * SUB);
        at.set(key, [...at.get(key) ?? [], nt]);
      }
      let bad = 0;
      for (const [, group] of at) if (group.length > 1 && !(group.every((nt) => nt.x[0] === group[0].x[0]) && c.events[group[0].x[0]].strike)) bad++;
      return bad;
    });
    out.push({ rule: "one voice moves at a time" + each, ok: crowd === 0, detail: `${crowd} times with several new notes outside a strike` });
    const twice = per((ns) => {
      let bad = 0;
      for (let v = 0; v < 3; v++) {
        const mine = ns.filter((nt) => nt.voice === v).sort((a, b) => a.beat - b.beat);
        for (let i = 1; i < mine.length; i++) if (mine[i].beat <= mine[i - 1].beat + 1e-9 || mine[i - 1].beat + mine[i - 1].len > mine[i].beat + 1e-6) bad++;
      }
      return bad;
    });
    out.push({ rule: "a voice never sounds twice at once" + each, ok: twice === 0, detail: `${twice} overlaps inside a voice` });
    if (x.p.one > 0.5) {
      const over = per((ns) => {
        let bad = 0;
        const sorted = [...ns].sort((a, b) => a.beat - b.beat);
        for (let i = 0; i < sorted.length; i++) {
          const later = sorted.find((m) => m.beat > sorted[i].beat + 1e-9);
          if (later && sorted[i].beat + sorted[i].len > later.beat + 1e-6) bad++;
        }
        return bad;
      });
      out.push({ rule: "one voice: a note ends before the next starts" + each, ok: over === 0, detail: `${over} notes ring into the next one` });
    }
    const tu = c.tu;
    const base = 48 + x.host.root;
    const degree = (m) => tu.scale.indexOf(mod(m - base, 12)) + tu.n * Math.floor((m - base) / 12);
    let big = 0;
    let moves = 0;
    let widest = 0;
    for (const q of c.play)
      for (let v = 0; v < 3; v++) {
        const mine = notes.filter((nt) => nt.voice === v && c.events[nt.x[0]].part === q && nt.x[1] === 0).sort((a, b) => a.beat - b.beat);
        for (let i = 1; i < mine.length; i++) {
          const d = Math.abs(degree(mine[i].midi) - degree(mine[i - 1].midi));
          moves++;
          widest = Math.max(widest, Math.abs(mine[i].midi - mine[i - 1].midi));
          if (d > 2) big++;
        }
      }
    out.push({ rule: "each voice walks in small steps", ok: big === 0, detail: `${big} steps over two degrees in ${moves}; widest ${widest} semitones` });
    out.push({ rule: "every round comes home", ok: c.closed, detail: c.closed ? `${c.play.length} loops, every voice back on its note` : "a voice did not come back" });
    const longest = notes.reduce((m, nt) => Math.max(m, nt.len), 0);
    out.push({ rule: "no drone", ok: longest <= 4 + 1e-9, detail: `longest note ${longest.toFixed(3)} beats` });
    let near = 0;
    let all = 0;
    for (let li = 0; li < L; li++) {
      const line = notes.filter((nt) => layerOf(nt) === li).sort((a, b) => a.beat - b.beat || a.midi - b.midi);
      for (let i = 1; i < line.length; i++) {
        all++;
        if (Math.abs(line[i].midi - line[i - 1].midi) <= 7) near++;
      }
    }
    const share = all ? near / all : 1;
    out.push({ rule: "neighbouring notes close" + each, ok: share >= 0.5, detail: `${Math.round(share * 100)} % of steps at most 7 semitones` });
    return out;
  },
  scenes: SCENES
};
function stepOfNote(c, s, eventIndex, voice) {
  const ev = c.events[eventIndex];
  const q = c.parts[ev.part];
  const key = stepKey(q.ring, ev.tri, q.o, voice, ev.voice);
  return { part: ev.part, key, step: q.keys ? {} : s.parts[ev.part]?.steps?.[key] ?? {}, ev, keys: q.keys };
}

// devices/corral/js/src/device_model.ts
var def = (id) => {
  const d = core.params.find((q) => q.id === id);
  if (!d) throw new Error("no core parameter " + id);
  return d;
};
var VOICE = ["Low", "Mid", "High"];
var VOICE_LONG = ["low", "middle", "high"];
var SPEED_LIVE = ["\xD71/4", "\xD71/2", "\xD71", "\xD71.5", "\xD72", "\xD74"];
var SWING_LIVE = ["50 %", "54 %", "58 %", "63 %", "67 %", "71 %", "75 %"];
var HOLD_LIVE = ["Off", "1", "2", "3", "4"];
var PARAMS = [
  { id: "play", long: "Play", short: "Play", kind: "enum", labels: ["In turn", "Together"], init: 0, where: "face", info: def("play").info },
  { id: "one", long: "One Voice", short: "One Voice", kind: "onoff", init: 0, where: "face", info: def("one").info },
  {
    id: "hold",
    long: "Hold",
    short: "Hold",
    kind: "enum",
    labels: HOLD_LIVE,
    init: 0,
    where: "face",
    info: "Holds one loop: only it plays, the others wait. A click holds the loop on show, a second click lets it go; 1 to 4 hold that loop."
  },
  { id: "speed", long: "Speed", short: "Speed", kind: "enum", labels: SPEED_LIVE, init: 2, where: "face", info: def("speed").info },
  ...[0, 1, 2].flatMap((v) => [
    { id: ["vLow", "vMid", "vHigh"][v], long: `${VOICE[v]} Voice`, short: VOICE[v], kind: "onoff", init: 1, where: "face", info: def(["vLow", "vMid", "vHigh"][v]).info },
    {
      id: ["oLow", "oMid", "oHigh"][v],
      long: `${VOICE[v]} Octave`,
      short: `${VOICE[v]} Oct`,
      kind: "int",
      lo: -2,
      hi: 2,
      init: 0,
      where: "face",
      info: `Moves the ${VOICE_LONG[v]} voice by whole octaves. The column shows the note it plays now.`
    },
    {
      id: ["pLow", "pMid", "pHigh"][v],
      long: `${VOICE[v]} Rate`,
      short: "Rate",
      kind: "enum",
      labels: RATES,
      init: def(["pLow", "pMid", "pHigh"][v]).def,
      where: "face",
      info: def(["pLow", "pMid", "pHigh"][v]).info
    },
    {
      id: ["lLow", "lMid", "lHigh"][v],
      long: `${VOICE[v]} Length`,
      short: "Length",
      kind: "enum",
      labels: LENGTHS,
      init: def(["lLow", "lMid", "lHigh"][v]).def,
      where: "face",
      info: def(["lLow", "lMid", "lHigh"][v]).info
    }
  ]),
  { id: "swing", long: "Swing", short: "Swing", kind: "enum", labels: SWING_LIVE, init: 0, where: "sheet", info: def("swing").info },
  { id: "turn", long: "Turn", short: "Turn", kind: "enum", labels: ["Left", "Right"], init: 0, where: "sheet", info: def("turn").info },
  { id: "notes", long: "Notes", short: "Notes", kind: "enum", labels: ["Scale", "Chromatic"], init: 0, where: "stored", info: def("notes").info },
  { id: "lap", long: "Round", short: "Round", kind: "enum", labels: ["Bar", "Beat", "Free"], init: 0, where: "stored", info: def("lap").info },
  {
    id: "keys",
    long: "Keys",
    short: "Keys",
    kind: "enum",
    labels: ["Fence", "Move", "Step"],
    init: 0,
    where: "stored",
    info: "What held MIDI keys do; they never pass through. Fence: the held notes are fenced. Move: the lowest key moves the loops onto it. Step: each key plays the next chord. Not built yet: keys do nothing so far. In the settings."
  },
  {
    id: "out",
    long: "Out",
    short: "Out",
    kind: "enum",
    labels: ["Ports", "Track", "Both"],
    init: 2,
    where: "stored",
    info: "Ports: each voice goes to the Port on a synth's track (Low = voice 1, Mid = 2, High = 3, of every loop); the Port is not built yet, so Ports is silent. Track: all notes go on through this track. Both: both. In the settings."
  },
  { id: "group", long: "Group", short: "Group", kind: "enum", labels: ["A", "B", "C", "D", "E", "F", "G", "H"], init: 0, where: "stored", info: def("group").info },
  { id: "accent", long: "Accent", short: "Accent", kind: "float", lo: 0, hi: 100, init: 50, unit: "%", where: "stored", info: def("accent").info }
];
var IDS = PARAMS.map((d) => d.id);
var byId = (id) => PARAMS.find((d) => d.id === id);
function toCore(id, v) {
  if (id === "oLow" || id === "oMid" || id === "oHigh") return Math.round(v) + 2;
  if (id === "accent") return Math.max(0, Math.min(1, v / 100));
  return v;
}
function fromCore(id, v) {
  if (id === "oLow" || id === "oMid" || id === "oHigh") return Math.round(v) - 2;
  if (id === "accent") return v * 100;
  return v;
}
function coreDefaults() {
  const p2 = {};
  for (const d of core.params) p2[d.id] = d.def;
  for (const d of PARAMS) if (d.id !== "hold") p2[d.id] = toCore(d.id, d.init);
  return p2;
}
var holdOf = (v, parts) => {
  const h = Math.round(v) - 1;
  return h >= 0 && h < parts ? h : -1;
};
var FORMAT = 1;
var int = (x) => typeof x === "number" && Number.isInteger(x);
var vx = (x) => Array.isArray(x) && x.length === 2 && int(x[0]) && int(x[1]);
function encodeState(s) {
  return JSON.stringify({ v: FORMAT, parts: s.parts });
}
function decodeState(text) {
  let o;
  try {
    o = JSON.parse(String(text));
  } catch {
    return null;
  }
  if (!o || typeof o !== "object" || !int(o.v) || o.v < 1 || o.v > FORMAT || !Array.isArray(o.parts) || o.parts.length > 4) return null;
  const parts = [];
  for (const q of o.parts) {
    if (!q || !Array.isArray(q.hubs) || !q.hubs.every(vx)) return null;
    const st = q.start;
    if (st !== null && st !== void 0 && !(int(st.a) && int(st.b) && typeof st.up === "boolean")) return null;
    const p2 = { hubs: q.hubs.map((h) => [h[0], h[1]]), start: st ? { a: st.a, b: st.b, up: st.up } : null };
    if (q.o !== void 0) {
      if (!vx(q.o)) return null;
      p2.o = [q.o[0], q.o[1]];
    }
    if (q.steps !== void 0) {
      if (typeof q.steps !== "object" || q.steps === null) return null;
      const steps = {};
      for (const [k, v] of Object.entries(q.steps)) {
        if (!v || typeof v !== "object") return null;
        const one2 = {};
        for (const f of ["r", "a", "l", "n", "d"]) if (v[f] !== void 0) {
          if (typeof v[f] !== "number" || !Number.isFinite(v[f])) return null;
          one2[f] = v[f];
        }
        steps[k] = one2;
      }
      p2.steps = steps;
    }
    if (q.mute) p2.mute = true;
    parts.push(p2);
  }
  return migrateState({ parts, hold: -1 });
}

// devices/corral/js/src/grid_model.ts
var Q = 4;
var M = 16;
var H = 169;
var TOP = 4;
var BASE = 11;
var rowY = (r) => TOP + M * r;
var baseY = (r) => rowY(r) + BASE;
var LAT = { y: TOP, h: 96, oy: 52, row: 20, edge: 24 };
var NAV = { y: 100, h: 2, gap: 4, zone: 6 };
var SHEET_H = 96;
var BANDS = { lattice: [TOP, TOP + 96], overview: [100, 102], ruler: [100, 116], lanes: [116, 164] };
var RULER = 6;
var INSET = 4;
var LANE0 = 7;
var BAR2 = { y: 4, h: 7, accent: 3 };
var TICK = 1;
var BEAT2 = 48;
var BARW = 192;
var CHIP = { dy: 1, h: 14, pad: Q };
var NOTES = { title: "Notes", choice: "notes" };
var ROUND = { title: "Round", choice: "lap", extra: { 5: "round-text" } };
var KEYS2 = { title: "Keys", choice: "keys" };
var OUT = { title: "Out", choice: "out", extra: { 5: "group" } };
var LOOPS = { title: "Loops", extra: { 5: "clear" } };
var A = {
  id: "A",
  title: "Corral A",
  W: 716,
  paper: { x: 4, w: 584 },
  lanes: { x: 8, w: 576 },
  lat: { ox: 296, x0: 8, x1: 584, hub0: 296 - 216, hub1: 296 + 216 },
  // 24 triangles wide: from the lanes' left edge to their right edge
  corner: null,
  table: { x: 600, w: 112, name: 0, chip: null, oct: 44, noteText: true, rate: 76, length: 112 },
  col: { x: 600, w: 112 },
  form: { x: 600 },
  key: { x: 600, w: 112, row: 2 },
  rows: ["play+one", "hold", "speed"],
  menu: { x: 4, w: 584, pad: 4, colW: 76, gap: 24, cols: [NOTES, ROUND, KEYS2, OUT, { title: "Feel", rows: ["swing", "turn", "accent"] }, LOOPS] },
  status: { x: 8, maxW: 240 }
};
var B = {
  id: "B",
  title: "Corral B",
  W: 720,
  paper: { x: 4, w: 584 },
  lanes: { x: 128, w: 456 },
  lat: { ox: 296, x0: 8, x1: 584, hub0: 296 - 216, hub1: 296 + 216 },
  // 24 triangles wide: from the lanes' left edge to their right edge
  corner: null,
  table: { x: 4, w: 124, name: 4, chip: { x: 28, w: 24 }, oct: null, rate: 84, length: 120 },
  col: { x: 604, w: 112 },
  form: { x: 604 },
  key: { x: 604, w: 112, row: 2 },
  rows: ["play", "hold", "speed", "swing", "turn", "one"],
  menu: { x: 4, w: 584, pad: 4, colW: 76, gap: 24, cols: [NOTES, ROUND, KEYS2, OUT, { title: "Feel", rows: ["accent"] }, LOOPS] },
  status: { x: 8, maxW: 240 }
};
var C = {
  id: "C",
  title: "Corral C",
  W: 720,
  paper: { x: 4, w: 712 },
  lanes: { x: 128, w: 584 },
  lat: { ox: 360, x0: 24, x1: 696, hub0: 360 - 216, hub1: 360 + 192 },
  corner: { x: 596, y1: 56 },
  table: { x: 4, w: 124, name: 4, chip: { x: 28, w: 24 }, oct: null, rate: 84, length: 120 },
  col: null,
  form: { x: 604 },
  key: { x: 604, w: 112, row: 2 },
  rows: [],
  menu: {
    x: 4,
    w: 592,
    pad: 4,
    colW: 72,
    gap: 12,
    cols: [NOTES, ROUND, KEYS2, OUT, { title: "Play", rows: ["play", "hold", "speed", "turn"] }, { title: "Feel", rows: ["swing", "one", "accent"] }, LOOPS]
  },
  status: { x: 8, maxW: 240 }
};

// devices/corral/js/src/util_model.ts
var SCALES = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Mixolydian: [0, 2, 4, 5, 7, 9, 10],
  Lydian: [0, 2, 4, 6, 7, 9, 11],
  Phrygian: [0, 1, 3, 5, 7, 8, 10],
  Locrian: [0, 1, 3, 5, 6, 8, 10],
  "Whole Tone": [0, 2, 4, 6, 8, 10],
  "Minor Blues": [0, 3, 5, 6, 7, 10],
  "Minor Pentatonic": [0, 3, 5, 7, 10],
  "Major Pentatonic": [0, 2, 4, 7, 9],
  "Harmonic Minor": [0, 2, 3, 5, 7, 8, 11],
  "Melodic Minor": [0, 2, 3, 5, 7, 9, 11],
  Hirajoshi: [0, 2, 3, 7, 8],
  "In-Sen": [0, 1, 5, 7, 10],
  Iwato: [0, 1, 5, 6, 10],
  Kumoi: [0, 2, 3, 7, 9],
  "Pelog Selisir": [0, 1, 3, 7, 8],
  Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
};
var NOTE_NAMES = ["C", "C\u266F", "D", "D\u266F", "E", "F", "F\u266F", "G", "G\u266F", "A", "A\u266F", "B"];
var BASE_MIDI = 48;
function degreeToMidi(degree, octave, host2) {
  const n = host2.scale.length;
  const d = Math.round(degree);
  const o = Math.floor(d / n);
  return BASE_MIDI + host2.root + host2.scale[d - o * n] + 12 * (o + octave);
}
function inScale(midi, host2) {
  const pc = ((Math.round(midi) - host2.root) % 12 + 12) % 12;
  return host2.scale.indexOf(pc) >= 0;
}
function noteName(midi) {
  const m = Math.round(midi);
  return NOTE_NAMES[(m % 12 + 12) % 12] + (Math.floor(m / 12) - 2);
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var clip = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x;
var mix = (a, b, t) => a + (b - a) * t;
var scale = (x, a, b, c, d) => c + (x - a) / (b - a) * (d - c);
var mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
var dbtoa = (d) => Math.pow(10, d / 20);
var wrap = (x, n) => x - n * Math.floor(x / n);
var fixdenorm = (x) => x < 1e-18 && x > -1e-18 ? 0 : x;
var t60 = (n) => Math.exp(-6.907755278982137 / Math.max(1, n));
var smoothK = (ms, sr) => 1 - Math.exp(-1e3 / (Math.max(0.01, ms) * sr));
var TWO_PI = 6.283185307179586;
var pMin = (d) => d.labels ? 0 : d.min ?? 0;
var pMax = (d) => d.labels ? d.labels.length - 1 : d.max ?? 1;
var pInt = (d) => !!(d.labels || d.int || d.unit === "int" || d.unit === "st" || d.unit === "oct");
function pClamp(d, v) {
  const x = clip(Number.isFinite(v) ? v : d.def, pMin(d), pMax(d));
  return pInt(d) ? Math.round(x) : x;
}
function pNorm(d, v) {
  const lo = pMin(d);
  const hi = pMax(d);
  return hi > lo ? Math.pow(clip((v - lo) / (hi - lo), 0, 1), 1 / (d.exp ?? 1)) : 0;
}
function pDenorm(d, n) {
  const lo = pMin(d);
  return lo + (pMax(d) - lo) * Math.pow(clip(n, 0, 1), d.exp ?? 1);
}
function pDefaults(defs2) {
  const p2 = {};
  for (const d of defs2) p2[d.id] = pClamp(d, d.def);
  return p2;
}
var signed = (v) => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(Math.round(v));
function pText(d, v) {
  if (d.fmt) return d.fmt(v);
  if (d.labels) return d.labels[clip(Math.round(v), 0, d.labels.length - 1)];
  switch (d.unit) {
    case "int":
      return String(Math.round(v)).replace("-", "\u2212");
    case "%":
      return Math.round(v * 100) + " %";
    case "dB":
      return (v <= -69.95 ? "\u2212inf" : v.toFixed(1).replace("-", "\u2212")) + " dB";
    case "Hz":
      return v >= 1e3 ? (v / 1e3).toFixed(v >= 1e4 ? 1 : 2) + " kHz" : v >= 100 ? Math.round(v) + " Hz" : v.toFixed(v >= 10 ? 1 : 2) + " Hz";
    case "ms":
      return v >= 1e3 ? (v / 1e3).toFixed(2) + " s" : v.toFixed(v < 10 ? 1 : 0) + " ms";
    case "st":
      return signed(v) + " st";
    case "oct":
      return signed(v);
    default:
      return d.int ? String(Math.round(v)).replace("-", "\u2212") : v.toFixed(2).replace("-", "\u2212");
  }
}

// devices/corral/js/src/kit_model.ts
var DARK = {
  dark: true,
  bg: "#363636",
  panel: "#424242",
  text: "#d2d2d2",
  label: "#b0b0b0",
  inactive: "#707070",
  track: "#5c5c5c",
  dialTrack: "#747474",
  dialArc: "#8fb0c4",
  field: "#262626",
  disp: "#161616",
  sel: "#d6d6d6",
  selFg: "#1b1b1b",
  slot: "#393939",
  meter: "#9a9a9a",
  accent: "#ffad56",
  blue: "#3cc6f0",
  pink: "#ff5c8a",
  ink: "#ffffff",
  paper: "#000000"
};
var LIGHT = {
  dark: false,
  bg: "#a5a5a5",
  panel: "#989898",
  text: "#111111",
  label: "#262626",
  inactive: "#606060",
  track: "#6e6e6e",
  dialTrack: "#5a5a5a",
  dialArc: "#2f5873",
  field: "#dedede",
  disp: "#ececec",
  sel: "#1f1f1f",
  selFg: "#efefef",
  slot: "#8c8c8c",
  meter: "#3c3c3c",
  accent: "#c47800",
  blue: "#1f78a0",
  pink: "#c43060",
  ink: "#000000",
  paper: "#ffffff"
};
var FONT2 = '"Ableton Sans", "Inter", "Helvetica Neue", Arial, sans-serif';
var HEIGHT = 169;
var baselineOf = (h) => Math.round(h) + 8 >> 1;
var newInter = () => ({ hover: null, active: null, popup: null, acc: 0 });
var px = Math.round;
var bipolar = (d) => !d.labels && d.unit !== "dB" && pMin(d) < 0 && pMax(d) > 0;
var parse = (h) => parseInt(h.slice(1), 16);
function mixHex(a, b, t) {
  const A2 = parse(a);
  const B2 = parse(b);
  const ch = (s) => px((A2 >> s & 255) + ((B2 >> s & 255) - (A2 >> s & 255)) * clip(t, 0, 1));
  return "#" + (1 << 24 | ch(16) << 16 | ch(8) << 8 | ch(0)).toString(16).slice(1);
}
var Kit = class {
  constructor(g3, v, w, inter) {
    this.t = DARK;
    this.h = HEIGHT;
    this.zones = [];
    this.g = g3;
    this.v = v;
    this.w = w;
    this.inter = inter;
  }
  // ---- primitives -------------------------------------------------------------------------------------------
  mix(a, b, t) {
    return mixHex(a, b, t);
  }
  /** filled rectangle on whole pixels */
  rect(x, y, w, h, color) {
    const x0 = px(x);
    const y0 = px(y);
    this.g.fillStyle = color;
    this.g.fillRect(x0, y0, px(x + w) - x0, px(y + h) - y0);
  }
  /** many rectangles [x, y, w, h, x, y, w, h, ...] in one path (cheap in Max) */
  rects(a, color) {
    const g3 = this.g;
    g3.beginPath();
    for (let i = 0; i + 3 < a.length; i += 4) g3.rect(a[i], a[i + 1], a[i + 2], a[i + 3]);
    g3.fillStyle = color;
    g3.fill();
  }
  /** horizontal 1-px line covering pixel row y */
  hline(x0, x1, y, color, w = 1) {
    this.rect(x0, px(y), x1 - x0, w, color);
  }
  /** vertical 1-px line covering pixel column x */
  vline(x, y0, y1, color, w = 1) {
    this.rect(px(x), y0, w, y1 - y0, color);
  }
  /** 1-px frame inside the box */
  frame(x, y, w, h, color) {
    this.hline(x, x + w, y, color);
    this.hline(x, x + w, y + h - 1, color);
    this.vline(x, y + 1, y + h - 1, color);
    this.vline(x + w - 1, y + 1, y + h - 1, color);
  }
  line(x0, y0, x1, y1, color, w = 1) {
    this.poly([x0, y0, x1, y1], color, w);
  }
  /** open polyline [x, y, x, y, ...] */
  poly(a, color, w = 1, close = false) {
    const g3 = this.g;
    this.path(a);
    if (close) g3.closePath();
    g3.strokeStyle = color;
    g3.lineWidth = w;
    g3.stroke();
  }
  fillPoly(a, color) {
    this.path(a);
    this.g.closePath();
    this.g.fillStyle = color;
    this.g.fill();
  }
  path(a) {
    const g3 = this.g;
    g3.beginPath();
    g3.lineCap = "butt";
    g3.lineJoin = "miter";
    for (let i = 0; i + 1 < a.length; i += 2) i ? g3.lineTo(a[i], a[i + 1]) : g3.moveTo(a[0], a[1]);
  }
  circle(x, y, r, fill, stroke = null, w = 1) {
    const g3 = this.g;
    g3.beginPath();
    g3.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      g3.fillStyle = fill;
      g3.fill();
    }
    if (stroke) {
      g3.strokeStyle = stroke;
      g3.lineWidth = w;
      g3.stroke();
    }
  }
  arc(x, y, r, a0, a1, color, w = 1, cap = "butt") {
    const g3 = this.g;
    g3.beginPath();
    g3.lineCap = cap;
    g3.arc(x, y, r, a0, a1);
    g3.strokeStyle = color;
    g3.lineWidth = w;
    g3.stroke();
  }
  rrect(x, y, w, h, r, fill, stroke = null) {
    const g3 = this.g;
    g3.beginPath();
    if (stroke && !fill) g3.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
    else g3.roundRect(x, y, w, h, r);
    if (fill) {
      g3.fillStyle = fill;
      g3.fill();
    }
    if (stroke) {
      g3.strokeStyle = stroke;
      g3.lineWidth = 1;
      g3.stroke();
    }
  }
  setFont(size = 9.5, weight = 500) {
    this.g.font = `${weight} ${size}px ${FONT2}`;
  }
  measure(s, size = 9.5, weight = 500) {
    this.setFont(size, weight);
    return this.g.measureText(s).width;
  }
  /** One line of text; x is the left edge, centre or right edge, y the baseline; both land on whole pixels. */
  text(s, x, y, color = this.t.text, align = "left", size = 9.5, weight = 500) {
    const g3 = this.g;
    this.setFont(size, weight);
    const w = align === "left" ? 0 : g3.measureText(s).width;
    g3.textAlign = "left";
    g3.textBaseline = "alphabetic";
    g3.fillStyle = color;
    g3.fillText(s, px(align === "left" ? x : align === "center" ? x - w / 2 : x - w), px(y));
  }
  /** text shortened with a final "." when it is too wide */
  fit(s, maxw, size = 9.5, weight = 500) {
    if (this.measure(s, size, weight) <= maxw) return s;
    let t = s;
    while (t.length > 1 && this.measure(t + ".", size, weight) > maxw) t = t.slice(0, -1);
    return t + ".";
  }
  /** value text that fits: first the space before the unit goes, then letters */
  fitValue(s, maxw) {
    return this.measure(s) <= maxw ? s : this.fit(s.replace(/(\d) (?=\D)/, "$1"), maxw);
  }
  // ---- surfaces ----------------------------------------------------------------------------------------------
  /** device background; call it first (or fill your own) */
  background(color = this.t.bg) {
    this.rect(0, 0, this.w, this.h, color);
  }
  /** rounded panel; house geometry: x/gutter 4, y 4, h 161 */
  panel(x, w, y = 4, h = 161) {
    this.rrect(x, y, w, h, 4, this.t.panel);
  }
  /** display well */
  well(x, y, w, h) {
    this.rrect(x, y, w, h, 3, this.t.disp);
  }
  /** hairline between sections */
  section(x, y0 = 8, y1 = 161) {
    this.vline(x, y0, y1, this.t.track);
  }
  caption(s, x, baseline, align = "left") {
    this.text(s, x, baseline, this.t.label, align);
  }
  // ---- zones and bindings ------------------------------------------------------------------------------------
  /** Make an area clickable. Later zones lie on top. Returns its state for drawing. */
  zone(z) {
    this.zones.push(z);
    return { hover: this.inter.hover === z.id, active: this.inter.active === z.id };
  }
  bind(b) {
    if (typeof b !== "string") return { id: b.def.id, ...b };
    const def2 = this.v.defs[b];
    if (!def2) throw new Error(`kit: no parameter "${b}"`);
    return { id: b, def: def2, get: () => this.v.p[b], set: (v) => this.v.set(b, v) };
  }
  /** Vertical drag over the parameter's range, Shift (or Cmd) fine, double-click resets. */
  dragZone(b, x, y, w, h, span = 150) {
    const i = this.inter;
    const n = pInt(b.def) ? pMax(b.def) - pMin(b.def) : 0;
    const s = n ? Math.min(span, n * 12) : span;
    return this.zone({
      id: b.id,
      x,
      y,
      w,
      h,
      title: b.def.long ?? b.def.name,
      text: b.def.info,
      down: () => void (i.acc = pNorm(b.def, b.get())),
      drag: (e) => {
        i.acc = clip(i.acc - e.dy / s * (e.shift || e.cmd ? 0.1 : 1), 0, 1);
        b.set(pClamp(b.def, pDenorm(b.def, i.acc)));
      },
      dbl: () => b.set(b.def.def)
    });
  }
  // ---- controls ----------------------------------------------------------------------------------------------
  /** live.dial, box 52 x 48: name, ring r 12.5, value. Columns on a 54-px pitch, rows at y 6 and y 58. */
  dial(x, y, bind, o = {}) {
    const b = this.bind(bind);
    const t = this.t;
    const st = this.dragZone(b, x, y, 52, 48);
    const cx = x + 26;
    this.text(this.fit(o.name ?? b.def.name, 52), cx, y + 10, this.tone(t.label, o, st), "center");
    this.ring(cx, y + 26, 12.5, 2.5, 1.5, b.def, b.get(), o);
    this.text(this.fitValue(pText(b.def, b.get()), 50), cx, y + 47, this.tone(t.text, o, st), "center");
  }
  /** tiny dial without texts, box 25 x 23 */
  tinyDial(x, y, bind, o = {}) {
    const b = this.bind(bind);
    this.dragZone(b, x, y, 25, 23);
    this.ring(x + 12.5, y + 12, 8.5, 2, 1.3, b.def, b.get(), o);
  }
  ring(cx, cy, r, lw, nw, def2, v, o) {
    const t = this.t;
    const A0 = Math.PI * 0.75;
    const SW = Math.PI * 1.5;
    const a = A0 + SW * pNorm(def2, v);
    const z = bipolar(def2) ? A0 + SW * pNorm(def2, 0) : A0;
    const col = o.inactive ? mixHex(t.panel, o.color ?? t.dialArc, 0.4) : o.color ?? t.dialArc;
    this.arc(cx, cy, r, A0, A0 + SW, o.inactive ? mixHex(t.panel, t.dialTrack, 0.5) : t.dialTrack, lw, "round");
    if (Math.abs(a - z) > 0.01) this.arc(cx, cy, r, Math.min(a, z), Math.max(a, z), col, lw, "round");
    const g3 = this.g;
    g3.beginPath();
    g3.lineCap = "round";
    g3.moveTo(cx, cy);
    g3.lineTo(cx + Math.cos(a) * r * 0.71, cy + Math.sin(a) * r * 0.71);
    g3.strokeStyle = col;
    g3.lineWidth = nw;
    g3.stroke();
  }
  /** text tone of a control: dimmed when inactive, one step stronger under the mouse */
  tone(c, o, st) {
    if (o.inactive) return this.t.inactive;
    return st.hover || st.active ? mixHex(c, this.t.ink, 0.6) : c;
  }
  /** number box, 15 high */
  number(x, y, w, bind, o = {}) {
    const b = this.bind(bind);
    const st = this.dragZone(b, x, y, w, 15);
    this.rrect(x, y, w, 15, 3, this.t.field);
    this.valueIn(x, y, w, b, o, st);
  }
  /** number box with a level bar behind the value */
  slider(x, y, w, bind, o = {}) {
    const b = this.bind(bind);
    const i = this.inter;
    const st = this.zone({
      id: b.id,
      x,
      y,
      w,
      h: 15,
      title: b.def.long ?? b.def.name,
      text: b.def.info,
      down: () => void (i.acc = pNorm(b.def, b.get())),
      drag: (e) => {
        i.acc = clip(i.acc + e.dx / w * (e.shift || e.cmd ? 0.1 : 1), 0, 1);
        b.set(pClamp(b.def, pDenorm(b.def, i.acc)));
      },
      dbl: () => b.set(b.def.def)
    });
    this.rrect(x, y, w, 15, 3, this.t.field);
    const lo = bipolar(b.def) ? pNorm(b.def, 0) : 0;
    const n = pNorm(b.def, b.get());
    const c = mixHex(this.t.field, o.color ?? this.t.dialArc, o.inactive ? 0.2 : 0.5);
    const x0 = px(x + Math.min(lo, n) * w);
    const x1 = px(x + Math.max(lo, n) * w);
    if (x1 > x0) {
      const g3 = this.g;
      g3.beginPath();
      g3.roundRect(x0, y, x1 - x0, 15, [x0 <= x ? 3 : 0, x1 >= x + w ? 3 : 0, x1 >= x + w ? 3 : 0, x0 <= x ? 3 : 0]);
      g3.fillStyle = c;
      g3.fill();
    }
    this.valueIn(x, y, w, b, o, st);
  }
  valueIn(x, y, w, b, o, st) {
    const s = this.fitValue(pText(b.def, b.get()), w - 6);
    this.text(s, o.align === "left" ? x + 5 : x + w / 2, y + 11, this.tone(this.t.text, o, st), o.align ?? "center");
  }
  /** pill toggle for a 0/1 parameter, 15 high */
  toggle(x, y, w, bind, o = {}) {
    const b = this.bind(bind);
    const on = b.get() > 0.5;
    const st = this.zone({ id: b.id, x, y, w, h: 15, title: b.def.long ?? b.def.name, text: b.def.info, down: () => b.set(on ? 0 : 1) });
    this.pill(x, y, w, o.name ?? b.def.name, on, st.hover, o);
  }
  /** momentary pill button */
  button(x, y, w, label, press, info = "", o = {}) {
    const st = this.zone({ id: "button:" + label, x, y, w, h: 15, title: label, text: info, down: press });
    this.pill(x, y, w, label, st.active, st.hover, o);
  }
  pill(x, y, w, label, on, hover, o) {
    const t = this.t;
    const sel = o.inactive ? mixHex(t.panel, t.sel, 0.5) : t.sel;
    if (on) this.rrect(x, y, w, 15, 7.5, sel);
    else this.rrect(x, y, w, 15, 7, null, hover ? mixHex(t.track, t.text, 0.5) : t.track);
    this.text(this.fit(label, w - 8), x + w / 2, y + 11, on ? t.selFg : o.inactive ? t.inactive : t.text, "center");
  }
  /** tab row (or column) for an enum parameter; cells 15 high when vertical */
  tabs(x, y, w, h, bind, vertical = false, o = {}) {
    const b = this.bind(bind);
    const t = this.t;
    const L = b.def.labels ?? [];
    const n = L.length;
    const cell = (i) => {
      const a = vertical ? y + px(i * (h - 1) / n) : x + px(i * (w - 1) / n);
      const e = vertical ? y + px((i + 1) * (h - 1) / n) : x + px((i + 1) * (w - 1) / n);
      return vertical ? [x + 1, a + 1, w - 2, e - a - 1] : [a + 1, y + 1, e - a - 1, h - 2];
    };
    const pick = (e) => b.set(clip(Math.floor(vertical ? (e.y - y) / h * n : (e.x - x) / w * n), 0, n - 1));
    const st = this.zone({ id: b.id, x, y, w, h, title: b.def.long ?? b.def.name, text: b.def.info, down: pick, drag: pick });
    const sel = clip(Math.round(b.get()), 0, n - 1);
    this.rrect(x, y, w, h, 4, null, st.hover ? mixHex(t.track, t.text, 0.35) : t.track);
    for (let i = 0; i < n; i++) {
      const [cx, cy, cw, ch] = cell(i);
      if (i === sel) this.rrect(cx, cy, cw, ch, 3, o.inactive ? mixHex(t.panel, t.sel, 0.5) : t.sel);
      this.text(this.fit(L[i], cw - 2), cx + cw / 2, cy + baselineOf(ch), i === sel ? t.selFg : o.inactive ? t.inactive : t.text, "center");
    }
  }
  /** menu for an enum parameter, 15 high. Click opens the list (or press, drag, release); Shift-click steps on. */
  menu(x, y, w, bind, o = {}) {
    const b = this.bind(bind);
    const t = this.t;
    const L = b.def.labels ?? [];
    const i = this.inter;
    const st = this.zone({
      id: b.id,
      x,
      y,
      w,
      h: 15,
      title: b.def.long ?? b.def.name,
      text: b.def.info,
      down: (e) => {
        const cur = Math.round(b.get());
        if (e.shift) return b.set((cur + 1) % L.length);
        const cols = Math.ceil(L.length / 10);
        const rows = Math.ceil(L.length / cols);
        let pw = w;
        for (const s of L) pw = Math.max(pw, Math.ceil(this.measure(s)) + 14);
        const r = cur % rows;
        const c2 = Math.floor(cur / rows);
        i.popup = {
          id: b.id,
          labels: L,
          value: cur,
          cols,
          rows,
          w: pw,
          hot: -1,
          moved: false,
          set: b.set,
          x: clip(x - c2 * pw, 2, Math.max(2, this.w - pw * cols - 2)),
          y: clip(y - 1 - r * 15, 2, HEIGHT - rows * 15 - 4)
        };
      },
      drag: (e) => this.popupMove(e.x, e.y),
      up: () => {
        if (i.popup && i.popup.moved) this.popupPick();
      }
    });
    this.rrect(x, y, w, 15, 3, t.field);
    const c = this.tone(t.text, o, st);
    this.text(this.fit(pText(b.def, b.get()), w - 17), x + 5, y + 11, c, "left");
    this.fillPoly([x + w - 11, y + 6, x + w - 5, y + 6, x + w - 8, y + 9.5], o.inactive ? t.inactive : t.label);
  }
  popupMove(x, y) {
    const p2 = this.inter.popup;
    if (!p2) return;
    const c = Math.floor((x - p2.x) / p2.w);
    const r = Math.floor((y - p2.y - 1) / 15);
    const k = c * p2.rows + r;
    const hot = c >= 0 && c < p2.cols && r >= 0 && r < p2.rows && k < p2.labels.length ? k : -1;
    if (hot !== p2.value && hot >= 0) p2.moved = true;
    p2.hot = hot;
  }
  popupPick() {
    const p2 = this.inter.popup;
    this.inter.popup = null;
    if (p2 && p2.hot >= 0) p2.set(p2.hot);
  }
  /** drawn last, on top of everything (called by the frame) */
  drawPopup() {
    const p2 = this.inter.popup;
    if (!p2) return;
    const t = this.t;
    const W2 = p2.w * p2.cols;
    const H3 = p2.rows * 15 + 2;
    this.rrect(p2.x, p2.y, W2, H3, 3, t.field);
    this.rrect(p2.x, p2.y, W2, H3, 3, null, t.track);
    for (let k = 0; k < p2.labels.length; k++) {
      const x = p2.x + Math.floor(k / p2.rows) * p2.w;
      const y = p2.y + 1 + k % p2.rows * 15;
      const hot = k === p2.hot;
      if (hot) this.rect(x + 1, y, p2.w - 2, 15, t.sel);
      if (k === p2.value) this.rect(x + 4, y + 6, 3, 3, hot ? t.selFg : t.accent);
      this.text(p2.labels[k], x + 10, y + 11, hot ? t.selFg : t.text);
    }
  }
  /** topmost zone under the mouse */
  hit(x, y) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h) return z;
    }
    return null;
  }
};

// devices/corral/js/src/ops_model.ts
var partOf = (s, a, b) => s.parts.findIndex((q) => q.hubs.some(([x, y]) => x === a && y === b));
var touches = (q, a, b) => q.hubs.some(([x, y]) => x === a && y === b || NEAR.some(([da, db]) => x + da === a && y + db === b));
function rekey(steps, from, to) {
  const out = {};
  for (const [k, st] of Object.entries(steps ?? {})) out[rebaseKey(k, from, to)] = st;
  return out;
}
function addHub(s, a, b) {
  if (!onPaper(a, b)) return "Too close to the edge: the loop would leave the paper.";
  if (partOf(s, a, b) >= 0) return "";
  const near = s.parts.map((q2, i) => touches(q2, a, b) ? i : -1).filter((i) => i >= 0);
  if (!near.length) {
    if (s.parts.length >= 4) return "Four loops at most. Add the note next to a loop.";
    s.parts.push({ hubs: [[a, b]], start: null });
    return "";
  }
  const into = near[0];
  const q = s.parts[into];
  q.hubs.push([a, b]);
  for (const j of near.slice(1).reverse()) {
    const p2 = s.parts[j];
    q.hubs.push(...p2.hubs);
    q.steps = { ...rekey(p2.steps, p2.o ?? [0, 0], q.o ?? [0, 0]), ...q.steps };
    s.parts.splice(j, 1);
    if (s.hold === j) s.hold = into;
    else if (s.hold > j) s.hold--;
  }
  return "";
}
function removePart(s, i) {
  s.parts.splice(i, 1);
  if (s.hold === i) s.hold = -1;
  else if (s.hold > i) s.hold--;
}
function removeHub(s, a, b) {
  const i = partOf(s, a, b);
  if (i < 0) return "";
  const left = s.parts[i].hubs.filter(([x, y]) => x !== a || y !== b);
  if (!left.length) {
    removePart(s, i);
    return "";
  }
  const g3 = clusters(left);
  if (s.parts.length + g3.length - 1 > 4) return "That would split the loop into too many loops (four at most).";
  const q = s.parts[i];
  q.hubs = g3[0];
  for (const rest of g3.slice(1)) s.parts.push({ hubs: rest, start: null, o: q.o, steps: q.steps ? structuredClone(q.steps) : void 0, mute: q.mute });
  return "";
}
function dragMove(dx, dy) {
  const fb = -dy / 24;
  const fa = (dx - 14 * fb) / 28;
  let best = [0, 0];
  let bd = Infinity;
  for (let b = Math.floor(fb) - 1; b <= Math.ceil(fb) + 1; b++)
    for (let a = Math.floor(fa) - 1; a <= Math.ceil(fa) + 1; a++) {
      const d = (28 * a + 14 * b - dx) ** 2 + (-24 * b - dy) ** 2;
      if (d < bd) {
        bd = d;
        best = [a, b];
      }
    }
  return best;
}
function moveRing(s, i, da, db) {
  const q = s.parts[i];
  q.hubs = q.hubs.map(([a, b]) => [a + da, b + db]);
  if (q.start) q.start = { a: q.start.a + da, b: q.start.b + db, up: q.start.up };
  const o = q.o ?? [0, 0];
  q.o = [o[0] + da, o[1] + db];
}
function canMove(s, i, da, db) {
  return s.parts[i].hubs.every(([a, b]) => onPaper(a + da, b + db) && s.parts.every((q, j) => j === i || !touches(q, a + da, b + db)));
}
function setStep(s, part, key, patch) {
  const q = s.parts[part];
  const p2 = patch && patch.d !== void 0 ? { ...patch, n: 2 * patch.d, d: void 0 } : patch;
  const st = p2 === null ? {} : { ...q.steps?.[key] ?? {}, ...p2 };
  if (st.n !== void 0) delete st.d;
  for (const k of Object.keys(st)) if (st[k] === void 0 || st[k] === 0 || k === "r" && st[k] === 1) delete st[k];
  q.steps = { ...q.steps ?? {} };
  if (Object.keys(st).length) q.steps[key] = st;
  else delete q.steps[key];
}

// devices/corral/js/src/sheet_model.ts
var asked = (key) => {
  const l = globalThis.location;
  return l?.search ? new URLSearchParams(l.search).get(key) : null;
};
var pref = { form: asked("form") === "paper" ? "paper" : "outline" };
var LETTERS = "1234";
var SHORT = {
  Mixolydian: "Mixolyd.",
  "Whole Tone": "Whole T.",
  "Minor Blues": "Min. Blues",
  "Minor Pentatonic": "Min. Pent.",
  "Major Pentatonic": "Maj. Pent.",
  "Harmonic Minor": "Harm. Min.",
  "Melodic Minor": "Mel. Min.",
  "Pelog Selisir": "Pelog Sel."
};
var LCD = { bg: "#1f232c", title: "#8e929b", word: "#c8cbd2", value: "#ffb532" };
var ROUND_TEXT = ["Rest to the bar", "Rest to the beat", "No rest, it drifts"];
function makeFace(G) {
  const PX0 = G.paper.x;
  const PX1 = G.paper.x + G.paper.w;
  const LX = G.lanes.x;
  const WIN = G.lanes.w;
  const PAGE = Math.max(BARW, Math.floor((WIN - 72) / BARW) * BARW);
  const OX = G.lat.ox;
  const OY = LAT.oy + 0.5;
  const CX0 = G.paper.x + INSET;
  const CX1 = G.paper.x + G.paper.w - INSET;
  const ROWS = [2, 1, 0, -1, -2];
  const SY = rowY(LANE0);
  const laneY = (voice) => SY + M * (2 - voice);
  const T = G.table;
  const cells = () => globalThis.__corralCells;
  function put(k, s, x, y, w, align, color, o = {}) {
    const pad = o.pad ?? 0;
    cells()?.push({ id: o.id ?? s, x, y, w, h: M, align, pad, kind: o.kind ?? "row", text: s });
    const tw = Math.ceil(k.measure(s));
    k.text(s, align === "left" ? x + pad : align === "right" ? x + w - pad : x + w / 2, y + 11, color, align);
    return tw;
  }
  let hover = { v: null, t: null };
  const NOPRESS = { v: null, t: null, part: -1, mode: "", da: 0, db: 0, ev: -1, voice: -1, x0: 0, step0: {}, plain: false };
  let press = { ...NOPRESS };
  let refusal = "";
  let hits = [];
  let laneHover = null;
  let unit = 12;
  let fine = false;
  let acc = 0;
  const unhover = () => void (hover = { v: null, t: null });
  const vxy0 = (a, b) => [OX + LAT.edge * a + LAT.edge / 2 * b, OY - LAT.row * b];
  const cen0 = (t) => {
    const c = corners(t).map(([a, b]) => vxy0(a, b));
    return [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3];
  };
  const hidden = (x, y) => !!G.corner && x > G.corner.x - 8 && y < G.corner.y1;
  const visible = (a, b) => {
    const [x, y] = vxy0(a, b);
    return b >= -2 && b <= 2 && x >= G.lat.x0 + LAT.edge && x <= G.lat.x1 - LAT.edge && !hidden(x, y);
  };
  const drawn = (a, b) => {
    const [x, y] = vxy0(a, b);
    return b >= -2 && b <= 2 && x >= G.lat.x0 && x <= G.lat.x1 && !hidden(x, y);
  };
  const vertsOfRow = (b) => {
    const out = [];
    for (let a = -20; a <= 20; a++) if (visible(a, b)) out.push(a);
    return out;
  };
  const fenceable = (a, b) => {
    const [x] = vxy0(a, b);
    return onPaper(a, b) && x >= G.lat.hub0 && x <= G.lat.hub1;
  };
  const twinCache = /* @__PURE__ */ new Map();
  function twinVecs(tu) {
    let out = twinCache.get(tu);
    if (out) return out;
    out = [];
    for (let db = 1; db <= 4; db++)
      for (let da = -8; da <= 8; da++) {
        if (mod(da - db, 3) !== 0) continue;
        let ok = true;
        for (let a = -2; a <= 2 && ok; a++) for (let b = -2; b <= 2 && ok; b++) if (noteAt(a, b, 0, tu) !== noteAt(a + da, b + db, 0, tu)) ok = false;
        if (ok && Math.abs(LAT.edge * da + LAT.edge / 2 * db) <= 96) out.push([da, db]);
      }
    out.sort((p2, q) => p2[1] - q[1]);
    twinCache.set(tu, out);
    return out;
  }
  function twinOf(tu, a, b, ok = fenceable) {
    let best = null;
    let bd = Infinity;
    for (const [da, db] of twinVecs(tu))
      for (const k of [-2, -1, 1, 2]) {
        const p2 = [a + k * da, b + k * db];
        if (!ok(p2[0], p2[1])) continue;
        const [x0, y0] = vxy0(a, b);
        const [x1, y1] = vxy0(p2[0], p2[1]);
        const d = (x1 - x0) ** 2 + (y1 - y0) ** 2;
        if (d < bd) {
          bd = d;
          best = p2;
        }
      }
    return best;
  }
  const name = (midi) => pcName(mod(midi, 12)) + (Math.floor(midi / 12) - 2);
  const def2 = (v, id) => v.defs[id];
  const keyName = (v) => `${pcName(v.host.root)} ${v.p.notes > 0.5 ? "Chromatic" : SHORT[v.host.scaleName] ?? v.host.scaleName}`;
  function nowOf(v, li) {
    const c = v.c;
    const L = c.layers[li];
    if (!L || L.to <= L.from) return null;
    const E = L.to - L.from;
    const first = { li, ev: null, next: c.events[L.from], k: -1, cycle: 0 };
    if (L.ghost || v.step < 0) return first;
    if (c.keys.mode === 2) {
      let vo = -1;
      for (let i2 = 0; i2 < 3; i2++) if (v.voices[i2].start >= 0 && (vo < 0 || v.voices[i2].start > v.voices[vo].start)) vo = i2;
      if (vo < 0) return first;
      const all = v.voices.every((x) => Math.abs(x.start - v.voices[vo].start) < 1e-6);
      for (let i2 = L.from; i2 < L.to; i2++) {
        const e = c.events[i2];
        if (e.midi[vo] === v.voices[vo].midi && (all ? e.strike : e.voice === vo && !e.strike)) return { li, ev: e, next: c.events[L.from + (i2 - L.from + 1) % E], k: -1, cycle: 0 };
      }
      return first;
    }
    const k = mod(v.step, L.size);
    const i = Math.max(L.from, L.cur[k]);
    return { li, ev: c.events[i], next: c.events[L.from + (i - L.from + 1) % E], k, cycle: Math.floor(v.step / L.size) };
  }
  const layerOfPart = (c, part) => c.layers.findIndex((L) => L.parts.includes(part));
  const isPlaying = (c, part) => c.play.includes(part);
  function roundsOf(c, L) {
    const out = [];
    for (const part of L.parts) {
      const strike = c.events.find((e) => e.part === part && e.strike);
      if (!strike) continue;
      const q = c.parts[part];
      out.push({ part, r0: strike.from, walk: strike.from + q.walk * c.U, r1: strike.from + q.len * c.U });
    }
    return out.sort((a, b) => a.r0 - b.r0);
  }
  const roundAt = (rs, cu) => rs.find((r) => cu >= r.r0 && cu < r.r1) ?? rs[0];
  function shownOf(v, nows) {
    const c = v.c;
    const ok = (i) => i !== null && i >= 0 && i < c.parts.length && c.parts[i].ring.length > 0 && layerOfPart(c, i) >= 0;
    let li;
    if (ok(v.ui.look)) li = layerOfPart(c, v.ui.look);
    else {
      const L0 = c.layers.findIndex((L2) => !L2.ghost);
      if (L0 < 0 && !c.layers.length) return null;
      li = L0 < 0 ? 0 : c.together && c.keys.part >= 0 ? layerOfPart(c, c.keys.part) : L0;
    }
    const L = c.layers[li];
    const n = nows[li];
    const rounds = roundsOf(c, L);
    if (!rounds.length) return null;
    const runs = !L.ghost && !!n && n.k >= 0;
    const following = v.ui.follow || L.size <= WIN;
    let start = 0;
    if (L.size > WIN) {
      if (!v.ui.follow) start = mod(v.ui.off, L.size);
      else if (runs) start = Math.floor(n.k / PAGE) * PAGE;
    }
    const part = ok(v.ui.look) ? v.ui.look : runs && n.ev && following ? n.ev.part : roundAt(rounds, mod(start, L.size)).part;
    return { part, li, runs, start, following, rounds };
  }
  function nextOf(v, now) {
    if (!now) return [];
    const c = v.c;
    const nx = now.next;
    const q = c.parts[nx.part];
    if (q.mute || c.layers[now.li].ghost) return [];
    const vxs = voiceVx(q.ring[nx.tri], q.o, c.tu);
    const who = nx.strike && v.p.one < 0.5 ? [0, 1, 2] : [nx.voice];
    const i = c.events.indexOf(nx);
    return who.filter((w) => isOn(v.p, w) && (w === nx.voice || !now.ev || now.ev.midi[w] !== nx.midi[w])).map((w) => ({ voice: w, vx: vxs[w], midi: nx.midi[w], ev: i, tri: q.ring[nx.tri] }));
  }
  function triPath(k, tris) {
    const g3 = k.g;
    g3.beginPath();
    for (const tri of tris) {
      const p2 = corners(tri).map(([a, b]) => vxy0(a, b));
      g3.moveTo(p2[0][0], p2[0][1]);
      g3.lineTo(p2[1][0], p2[1][1]);
      g3.lineTo(p2[2][0], p2[2][1]);
      g3.closePath();
    }
  }
  const ekey = (e) => e.map(([a, b]) => vkey(a, b)).sort().join("|");
  const sameTri = (a, b) => a.a === b.a && a.b === b.b && a.up === b.up;
  function drawLattice(k) {
    const t = k.t;
    const g3 = k.g;
    const hair = k.mix(t.paper, t.ink, t.dark ? 0.13 : 0.08);
    const rows = [];
    g3.beginPath();
    for (const b of ROWS) {
      const as = [];
      for (let a = -24; a <= 24; a++) if (drawn(a, b)) as.push(a);
      if (!as.length) continue;
      let a0 = as[0];
      for (let i = 1; i <= as.length; i++)
        if (i === as.length || as[i] !== as[i - 1] + 1) {
          let x0 = vxy0(a0, b)[0];
          let x1 = vxy0(as[i - 1], b)[0];
          if (x0 - G.lat.x0 < LAT.edge) x0 = G.lat.x0;
          if (G.lat.x1 - x1 < LAT.edge && !hidden(G.lat.x1, vxy0(0, b)[1])) x1 = G.lat.x1;
          if (x1 > x0) rows.push(x0, LAT.oy - LAT.row * b, x1 - x0, 1);
          a0 = as[i];
        }
      for (const a of as)
        for (const da of [0, 1]) {
          if (!drawn(a + da, b - 1)) continue;
          const [x, y] = vxy0(a, b);
          const [x1, y1] = vxy0(a + da, b - 1);
          g3.moveTo(x, y);
          g3.lineTo(x1, y1);
        }
    }
    g3.strokeStyle = hair;
    g3.lineWidth = 1;
    g3.stroke();
    k.rects(rows, hair);
  }
  function drawBands(k, v, nows, sh) {
    const t = k.t;
    const c = v.c;
    const d = t.dark ? 1.35 : 1;
    const sounding = [];
    for (const n of nows) if (n?.ev && !c.parts[n.ev.part].mute && (n.k >= 0 || c.keys.mode === 2)) sounding.push(c.parts[n.ev.part].ring[n.ev.tri]);
    for (let i = 0; i < c.parts.length; i++) {
      const q = c.parts[i];
      if (!q.ring.length) continue;
      const live = isPlaying(c, i) && !q.mute;
      const on = sh?.part === i;
      triPath(k, q.ring);
      k.g.fillStyle = k.mix(t.paper, t.ink, d * (!live ? 0.05 : on ? 0.12 : 0.08));
      k.g.fill();
      const join = /* @__PURE__ */ new Set();
      const N = q.ring.length;
      for (let j = 0; j < N; j++) {
        const a = q.ring[(j - 1 + N) % N];
        const b = q.ring[j];
        const m = corners(a).find(([x, y]) => !corners(b).some(([p2, r]) => p2 === x && r === y));
        const n = corners(b).find(([x, y]) => !corners(a).some(([p2, r]) => p2 === x && r === y));
        if (pitchOf(m[0], m[1], q.o, c.tu) === pitchOf(n[0], n[1], q.o, c.tu)) join.add(ekey(sharedEdge(a, b)));
      }
      const g3 = k.g;
      g3.beginPath();
      for (const tri of q.ring) {
        const cs = corners(tri);
        for (let e = 0; e < 3; e++) {
          const p2 = cs[e];
          const r = cs[(e + 1) % 3];
          if (join.has(ekey([p2, r]))) continue;
          const [x0, y0] = vxy0(p2[0], p2[1]);
          const [x1, y1] = vxy0(r[0], r[1]);
          g3.moveTo(x0, y0);
          g3.lineTo(x1, y1);
        }
      }
      g3.strokeStyle = k.mix(t.paper, t.ink, d * (!live ? 0.14 : on ? 0.3 : 0.22));
      g3.lineWidth = 1;
      g3.stroke();
    }
    const tint = press.mode === "start" ? c.parts[press.part]?.ring[0] : !press.mode && hover.t && (hover.part ?? -1) >= 0 ? hover.t : null;
    if (tint && !sounding.some((x) => sameTri(x, tint))) {
      triPath(k, [tint]);
      k.g.fillStyle = k.mix(t.paper, t.ink, t.dark ? 0.22 : 0.2);
      k.g.fill();
    }
    for (const tri of sounding) {
      triPath(k, [tri]);
      k.g.fillStyle = t.ink;
      k.g.fill();
      k.g.strokeStyle = t.ink;
      k.g.lineWidth = 1;
      k.g.stroke();
    }
    const startMark = (prev, first, col, label, solid, held2) => {
      const [p0, p1] = sharedEdge(prev, first).map(([a, b]) => vxy0(a, b));
      if (!p0 || !p1) return;
      const flat = Math.abs(p0[1] - p1[1]) < 0.1;
      k.g.beginPath();
      k.g.moveTo(p0[0], p0[1] + (flat ? 0.5 : 0));
      k.g.lineTo(p1[0], p1[1] + (flat ? 0.5 : 0));
      k.g.strokeStyle = col;
      k.g.lineWidth = held2 ? 4 : 2;
      k.g.stroke();
      if (!label) return;
      const [x, y] = cen0(first);
      k.text(label, x, y + 3.5, solid ? t.paper : col, "center");
    };
    const hp = hover.t && hover.part !== void 0 && hover.part >= 0 && !press.mode ? hover.part : -1;
    for (let i = 0; i < c.parts.length; i++) {
      const q = c.parts[i];
      if (!q.ring.length) continue;
      const first = q.ring[0];
      const mark = isPlaying(c, i) && !q.mute ? t.ink : k.mix(t.paper, t.ink, 0.45);
      const solid = sounding.some((s) => sameTri(s, first));
      const onStart = hp === i && sameTri(hover.t, q.ring[0]);
      startMark(q.ring[q.ring.length - 1], first, mark, q.keys ? "" : LETTERS[i], solid, onStart || press.mode === "start" && press.part === i);
      if (hp === i && !onStart && !q.keys) {
        const j = q.ring.findIndex((x) => sameTri(x, hover.t));
        if (j > 0) startMark(q.ring[j - 1], q.ring[j], k.mix(t.paper, t.ink, t.dark ? 0.62 : 0.55), LETTERS[i], sounding.some((s) => sameTri(s, q.ring[j])), false);
      }
    }
  }
  function ghostHubs(v) {
    if (!press.mode && hover.v && partOf2(v.s, hover.v[0], hover.v[1]) < 0 && !fenceable(hover.v[0], hover.v[1])) {
      const tw = twinOf(v.c.tu, hover.v[0], hover.v[1]);
      return tw ? [tw] : [];
    }
    if (press.mode !== "move" || !press.da && !press.db) return [];
    return v.s.parts[press.part].hubs.map(([a, b]) => [a + press.da, b + press.db]);
  }
  function drawGhost(k, v) {
    const hubs = ghostHubs(v);
    if (!hubs.length) return;
    const ring = ringOf(clusters(hubs)[0], v.p.turn < 0.5, null);
    triPath(k, ring);
    k.g.fillStyle = k.mix(k.t.paper, k.t.ink, k.t.dark ? 0.16 : 0.1);
    k.g.fill();
    k.g.strokeStyle = k.mix(k.t.paper, k.t.ink, k.t.dark ? 0.26 : 0.2);
    k.g.lineWidth = 1;
    k.g.stroke();
    if (!press.mode && hover.v && hubs.length === 1 && !fenceable(hover.v[0], hover.v[1])) {
      const [x0, y0] = vxy0(hover.v[0], hover.v[1]);
      const [x1, y1] = vxy0(hubs[0][0], hubs[0][1]);
      const n = Math.hypot(x1 - x0, y1 - y0);
      const dots = [];
      for (let d = 9; d < n - 9; d += 3) dots.push(Math.round(x0 + (x1 - x0) * d / n), Math.round(y0 - 0.5 + (y1 - y0) * d / n), 1, 1);
      k.rects(dots, k.mix(k.t.paper, k.t.ink, 0.6));
    }
  }
  function drawNotes(k, v, nows, next) {
    const t = k.t;
    const c = v.c;
    const root = v.host.root;
    const grey = k.mix(t.paper, t.ink, t.dark ? 0.45 : 0.4);
    const dot = k.mix(t.paper, t.ink, t.dark ? 0.24 : 0.18);
    const hubs = /* @__PURE__ */ new Set();
    const keyHubs = /* @__PURE__ */ new Set();
    const loose = /* @__PURE__ */ new Set();
    const near = /* @__PURE__ */ new Set();
    for (const q of c.parts) {
      for (const [a, b] of q.hubs) (q.keys ? keyHubs : hubs).add(vkey(a, b));
      for (const [a, b] of q.loose) loose.add(vkey(a, b));
      for (const tri of q.ring) for (const [a, b] of corners(tri)) near.add(vkey(a, b));
    }
    for (const [a, b] of ghostHubs(v)) hubs.add(vkey(a, b));
    const chord = /* @__PURE__ */ new Map();
    for (const n of nows) {
      if (!n?.ev || c.parts[n.ev.part].mute || n.k < 0 && c.keys.mode !== 2) continue;
      const q = c.parts[n.ev.part];
      for (const [a, b] of corners(q.ring[n.ev.tri])) chord.set(vkey(a, b), voiceOf(a, b, q.o, c.tu));
    }
    const nextAt = new Map((next.length === 1 ? next : []).map((n) => [vkey(n.vx[0], n.vx[1]), n]));
    const nextCorner = new Set(next.length > 1 ? corners(next[0].tri).map(([a, b]) => vkey(a, b)) : []);
    if (next.length > 1) {
      triPath(k, [next[0].tri]);
      k.g.strokeStyle = t.ink;
      k.g.lineWidth = 1;
      k.g.stroke();
    }
    const dots = [];
    for (const b of ROWS)
      for (const a of vertsOfRow(b)) {
        const [x, y] = vxy0(a, b);
        const key = vkey(a, b);
        const hub = hubs.has(key);
        const kh = keyHubs.has(key);
        const on = chord.has(key);
        const nx = nextAt.get(key);
        const hov = !!hover.v && hover.v[0] === a && hover.v[1] === b && !press.mode;
        if (!(hub || kh || on || near.has(key) || loose.has(key) || nx || hov)) {
          dots.push(x - 1, LAT.oy - LAT.row * b - 1, 2, 3);
          continue;
        }
        const s = pcName(noteAt(a, b, root, c.tu));
        const tw = k.measure(s);
        const r = Math.max(6, tw / 2 + 1.5);
        if (nx) {
          const w = Math.ceil(tw) + 6;
          const x0 = Math.round(x - w / 2);
          k.rect(x0, y - 7.5, w, 15, t.paper);
          k.frame(x0, y - 7.5, w, 15, t.ink);
          k.text(s, x, y + 3.5, kh ? t.accent : t.ink, "center");
          continue;
        }
        const mute = on && !isOn(v.p, chord.get(key));
        if (on) k.circle(x, y, r + 1, mute ? k.mix(t.paper, t.ink, 0.4) : t.ink);
        else k.circle(x, y, r, t.paper);
        const ink = on ? t.paper : kh ? t.accent : hub || nextCorner.has(key) || hov && !fenceable(a, b) ? t.ink : near.has(key) ? grey : dot;
        k.text(s, x, y + 3.5, ink, "center");
        if (hov) {
          const w = Math.ceil(tw);
          k.rect(Math.round(x - w / 2), y + 5.5, w, 1, t.ink);
        }
      }
    k.rects(dots, dot);
  }
  function statusOf(v, sh, nows) {
    const c = v.c;
    let s = "";
    let orange = false;
    if (c.keys.mode === 2) {
      s = "Keys step";
      orange = true;
    } else if (c.keys.part >= 0) {
      const held2 = c.parts[c.keys.part].hubs.map(([a, b]) => pcName(noteAt(a, b, v.host.root, c.tu))).join(" ");
      s = `Keys fence ${held2}`;
    } else if (c.keys.mode === 1 && c.keys.active) {
      s = `Keys move ${pcName(c.keys.ref)} to ${pcName(c.keys.key)}`;
      orange = true;
    } else if (sh) {
      const n = nows[sh.li];
      if (n?.ev && n.k >= 0 && !c.parts[n.ev.part].mute) s = chordName(c.parts[n.ev.part].ring[n.ev.tri], v.host.root, c.tu);
    }
    return s ? { s, orange } : null;
  }
  let navGrab = null;
  let navSeen = null;
  const maxOff = (size) => size <= WIN ? 0 : Math.ceil((size - WIN) / BEAT2) * BEAT2;
  function setOff(v, sh, off) {
    const L = v.c.layers[sh.li];
    v.ui.follow = false;
    v.ui.off = Math.max(0, Math.min(maxOff(L.size), Math.round(off)));
    if (!v.c.together && v.ui.look !== null) v.ui.look = null;
    v.redraw();
  }
  function drawNavigator(k, v, sh, now, nowU, x1, fx) {
    const t = k.t;
    const c = v.c;
    const L = c.layers[sh.li];
    const y = NAV.y + 1;
    const fits = L.size <= WIN;
    const sc = fits ? 1 : (x1 - LX) / L.size;
    const fill = [[], []];
    const block = (xa, xb, tone, muted) => {
      const a = Math.max(LX, xa);
      const b = Math.min(x1, xb);
      if (b - a < 3) return;
      if (!muted) fill[tone].push(a, y, b - a, 1);
      else for (let x = a; x + 2 <= b; x += 4) fill[tone].push(x, y, 2, 1);
    };
    const nk = sh.runs && now && !L.ghost ? mod(now.k, L.size) : -1;
    for (const r of sh.rounds) {
      const end = Math.min(r.walk, r.r1 - Math.ceil(NAV.gap / sc));
      const muted = !!c.parts[r.part].mute;
      if (fits) {
        for (let m = Math.floor((sh.start - L.size) / L.size); m * L.size < sh.start + WIN; m++) {
          const on = nowU >= r.r0 + m * L.size && nowU < r.r1 + m * L.size;
          block(LX + r.r0 + m * L.size - sh.start, LX + end + m * L.size - sh.start, on ? 1 : 0, muted);
        }
        continue;
      }
      block(LX + Math.round(r.r0 * sc), LX + Math.round(end * sc), nk >= r.r0 && nk < r.r1 ? 1 : 0, muted);
    }
    k.rects(fill[0], k.mix(t.paper, t.ink, t.dark ? 0.3 : 0.22));
    k.rects(fill[1], k.mix(t.paper, t.ink, t.dark ? 0.7 : 0.6));
    const s0 = mod(sh.start, L.size);
    const hx = LX + Math.round(s0 * sc);
    const hw = Math.round(WIN * sc);
    const to = (x) => setOff(v, sh, Math.round((x - LX) / sc / BEAT2) * BEAT2);
    const z = k.zone({
      id: "navigator",
      x: LX,
      y: NAV.y,
      w: fx - LX,
      h: M,
      title: "Form",
      text: fits ? "The whole form fits the lanes: the thin line shows its rounds, and there is nothing to move." : "The thin line is the whole form: a stroke for each loop's round, a gap for its rest, darker for the round that plays. The second line is the part the lanes show. Click anywhere in this row to jump there, drag to move; Follow brings the lanes back to the song.",
      move: unhover,
      down: (e) => {
        if (fits) return;
        const onLine = e.x >= hx && e.x < hx + hw;
        navGrab = onLine ? e.x - hx : hw / 2;
        if (!onLine) to(e.x - navGrab);
        v.redraw();
      },
      drag: (e) => {
        if (navGrab !== null) to(e.x - navGrab);
      },
      up: () => {
        navGrab = null;
        v.redraw();
      }
    });
    const live = !fits && (z.hover || navGrab !== null);
    navSeen = { x0: LX, sc, grab: navGrab !== null, hover: z.hover };
    if (fits) return;
    const top = v.ui.menu ? NAV.y + 1 : NAV.y;
    const spans = s0 + WIN <= L.size ? [[s0, s0 + WIN]] : [[s0, L.size], [0, s0 + WIN - L.size]];
    const win = [];
    for (const [w0, w1] of spans) {
      const a = LX + Math.round(w0 * sc);
      const b = Math.min(x1, LX + Math.round(w1 * sc));
      if (b - a < 4) continue;
      if (live) k.frame(a, top, b - a, NAV.y + 4 - top, t.ink);
      else if (!v.ui.menu) win.push(a, NAV.y, b - a, 1);
    }
    k.rects(win, k.mix(t.paper, t.ink, t.dark ? 0.55 : 0.45));
  }
  function drawRuler(k, v, sh, now, songBase, nows) {
    const t = k.t;
    const c = v.c;
    const L = c.layers[sh.li];
    const y = rowY(RULER);
    const numCol = k.mix(t.paper, t.ink, t.dark ? 0.55 : 0.5);
    const fw = Math.ceil(k.measure("Follow")) + 2 * CHIP.pad;
    const fx = LX + WIN - fw;
    const on = v.ui.follow;
    const fz = k.zone({
      id: "follow",
      x: fx,
      y,
      w: fw,
      h: M,
      title: "Follow",
      text: on ? "The lanes follow the song: they turn the page when the now line leaves it. Click or drag in the ruler's row to stay on one part." : "The lanes stay where you put them. Click: follow the song again.",
      move: unhover,
      down: () => {
        v.ui.follow = !v.ui.follow;
        if (v.ui.follow && !c.together) v.ui.look = null;
        if (!v.ui.follow) v.ui.off = Math.max(0, Math.min(maxOff(L.size), Math.floor(mod(sh.start, L.size) / BEAT2) * BEAT2));
        v.redraw();
      }
    });
    const ticks = [[], []];
    const labels = [];
    const st = statusOf(v, sh, nows);
    const sr = Math.floor((fx - 2 * Q) / Q) * Q;
    const sw = st ? Math.ceil(k.measure(st.s) / Q) * Q : 0;
    if (st) put(k, st.s, sr - sw, y, sw, "right", st.orange ? t.accent : t.ink, { id: "status" });
    const lim = st ? sr - sw - 2 * Q : fx - 2 * Q;
    const first = roundAt(sh.rounds, mod(sh.start, L.size));
    const multi = c.parts.filter((q) => q.ring.length && !q.keys).length > 1;
    const loopName = (part) => c.parts[part].keys ? "Keys" : `Loop ${LETTERS[part]}`;
    if (multi && mod(sh.start, L.size) !== first.r0) labels.push({ x: LX + 3, s: loopName(first.part), col: t.ink, id: "ruler-loop" });
    for (let u = sh.start; u < sh.start + WIN; u++) {
      const x = LX + (u - sh.start);
      const g3 = songBase + u;
      const cu = mod(u, L.size);
      const rd = sh.rounds.find((r) => r.r0 === cu);
      const bar = mod(g3, BARW) === 0;
      if (bar || rd) ticks[1].push(x, y + 4, 1, 12);
      else if (mod(g3, BEAT2) === 0) ticks[0].push(x, y + 12, 1, 4);
      else if (mod(g3, 12) === 0) ticks[0].push(x, y + 14, 1, 2);
      let lx = x + 3;
      if (bar) {
        const s = g3 >= 0 ? String(Math.floor(g3 / BARW) + 1) : "";
        if (s) labels.push({ x: lx, s, col: numCol, id: "ruler-bar" });
        if (s) lx += Math.ceil(k.measure(s)) + 6;
      }
      if (rd && multi) labels.push({ x: lx, s: loopName(rd.part), col: c.parts[rd.part].mute ? numCol : t.ink, id: "ruler-loop" });
      const wk = sh.rounds.find((r) => r.walk === cu && r.walk < r.r1);
      if (wk && wk.r1 - wk.walk >= 36) labels.push({ x: lx, s: "rest", col: numCol, id: "ruler-rest" });
    }
    k.rects(ticks[0], k.mix(t.paper, t.ink, t.dark ? 0.4 : 0.3));
    k.rects(ticks[1], k.mix(t.paper, t.ink, 0.5));
    let end = -Infinity;
    for (const l of labels.sort((a, b) => a.x - b.x)) {
      const tw = Math.ceil(k.measure(l.s));
      if (l.x < end + 6 || l.x + tw > lim) continue;
      put(k, l.s, l.x, y, tw, "left", l.col, { kind: "free", id: l.id });
      end = l.x + tw;
    }
    if (on) k.rect(fx, y + CHIP.dy, fw, CHIP.h, t.ink);
    put(k, "Follow", fx, y, fw, "center", on ? t.paper : t.label, { kind: "chip", id: "follow" });
    if (fz.hover) k.rect(fx + CHIP.pad, baseY(RULER) + 2, fw - 2 * CHIP.pad, 1, on ? t.paper : t.label);
    return { fx, lim };
  }
  function drawLanes(k, v, nows, sh) {
    const t = k.t;
    const c = v.c;
    hits = [];
    unit = c.U;
    const lineCol = (w) => k.mix(t.paper, t.ink, (t.dark ? [0.15, 0.28, 0.5] : [0.1, 0.2, 0.5])[w]);
    if (!sh) {
      const lines2 = [];
      for (let x = 0; x < WIN; x += BARW) lines2.push(LX + x, rowY(RULER) + 4, 1, 12 + 3 * M);
      k.rects(lines2, lineCol(1));
      return;
    }
    const now = nows[sh.li];
    const L = c.layers[sh.li];
    const S = sh.start;
    let songBase = 0;
    if (sh.runs) {
      let m = 0;
      while (m < 64 && now.k + m * L.size < S) m++;
      songBase = (now.cycle - (now.k + m * L.size < S + WIN ? m : 0)) * L.size;
    }
    const { fx, lim } = drawRuler(k, v, sh, now, songBase, nows);
    let nowU = -1;
    if (sh.runs) {
      for (let m = Math.floor((S - L.size) / L.size); m <= Math.floor((S + WIN) / L.size) + 1 && nowU < 0; m++) if (now.k + m * L.size >= S && now.k + m * L.size < S + WIN) nowU = now.k + m * L.size;
    }
    drawNavigator(k, v, sh, now, nowU, lim, fx);
    const xOf = (u) => LX + (u - S);
    const lines = [[], [], []];
    for (let u = S; u < S + WIN; u++) {
      const g3 = songBase + u;
      const cu = mod(u, L.size);
      const w = sh.rounds.some((r) => r.r0 === cu) ? 2 : mod(g3, BARW) === 0 ? 1 : mod(g3, BEAT2) === 0 ? 0 : -1;
      if (w >= 0) lines[w].push(xOf(u), SY, 1, 3 * M);
    }
    for (let w = 0; w < 3; w++) k.rects(lines[w], lineCol(w));
    if (fine && press.mode === "time" && unit / 2 >= 4) {
      const half = unit / 2;
      const fl = [];
      for (let u = Math.ceil(S / half) * half; u < S + WIN; u += half) if (mod(songBase + u, BEAT2) !== 0) fl.push(xOf(u), SY, 1, 3 * M);
      k.rects(fl, lineCol(0));
    }
    const ink = [[], [], [], [], [], []];
    const marks = [];
    const accentOf = (i, voice) => !!stepOfNote(c, v.s, i, voice).step.a;
    const m0 = Math.floor((S - BARW) / L.size);
    const m1 = Math.floor((S + WIN) / L.size);
    const seen = [];
    for (let m = m0; m <= m1; m++)
      for (const n of L.notes) {
        const u0 = n.at + m * L.size;
        const u1 = u0 + n.len;
        if (u1 > S && u0 < S + WIN) seen.push({ u0, u1, n });
      }
    const starts = [[], [], []];
    for (const s of seen) if (s.u0 >= S) starts[s.n.voice].push(xOf(s.u0));
    for (const s of starts) s.sort((a, b) => a - b);
    for (const { u0, u1, n } of seen) {
      const [i, kk] = n.x;
      const accent = accentOf(i, n.voice);
      const x0 = xOf(Math.max(S, u0));
      const nextX = starts[n.voice].find((x) => x > x0) ?? Infinity;
      const x1 = Math.max(x0 + 2, Math.min(nextX - 1, xOf(Math.min(S + WIN, u1)) - 1));
      const y = laneY(n.voice);
      const box = ink[n.voice + (n.muted || L.ghost ? 3 : 0)];
      box.push(x0, y + BAR2.y - (accent ? BAR2.accent : 0), x1 - x0, BAR2.h + (accent ? BAR2.accent : 0));
      if (u0 >= S && !accent) box.push(x0, y + BAR2.y - BAR2.accent, 1, BAR2.accent);
      const e = c.events[i];
      const firstOf = seen.find((o) => o.n.voice === n.voice && o.n.x[0] === i && o.n.x[1] === 0 && o.u0 <= u0 && u0 - o.u0 < L.size);
      hits.push({ x0, x1, y, ev: i, voice: n.voice, k: kk, xs: xOf(firstOf ? firstOf.u0 : u0) });
      if (kk === 0 && e.d !== 0 && n.voice === e.voice && u0 >= S) marks.push(x0, y + 1, 1, 14);
    }
    for (let i = 0; i < 3; i++) k.rects(ink[i], isOn(v.p, i) ? t.ink : k.mix(t.paper, t.ink, 0.35));
    for (let i = 3; i < 6; i++) k.rects(ink[i], k.mix(t.paper, t.ink, t.dark ? 0.32 : 0.28));
    k.rects(marks, t.accent);
    if (laneHover) {
      for (const h of hits) if (h.ev === laneHover.ev && h.voice === laneHover.voice) k.rect(h.x0, h.y + 13, h.x1 - h.x0, 1, t.ink);
    }
    if (nowU >= 0) k.rect(xOf(nowU), rowY(RULER) + 4, 1, 12 + 3 * M, t.ink);
    v.ui.seen = { part: sh.part, start: S, win: WIN, size: L.size, follow: sh.following, now: nowU, fine: fine && press.mode === "time" && unit / 2 >= 4, nav: navSeen ?? void 0 };
  }
  function row(k, o) {
    const t = k.t;
    let moved = false;
    const st = k.zone({
      id: o.id,
      x: o.x,
      y: o.y,
      w: o.w,
      h: M,
      title: o.title,
      text: o.text,
      move: unhover,
      down: () => {
        acc = o.get();
        moved = false;
      },
      drag: (e) => {
        acc -= e.dy / (o.px ?? 12) / (e.shift || e.cmd ? 4 : 1);
        if (Math.round(acc) !== o.get()) moved = true;
        o.set(Math.round(acc));
      },
      up: () => {
        if (!moved && o.click) o.click();
      },
      dbl: () => o.reset !== void 0 && o.set(o.reset)
    });
    if (o.label) put(k, o.label, o.x, o.y, o.w, "left", o.lc ?? t.label, { id: o.id + ":label" });
    const tw = Math.ceil(k.measure(o.value));
    if (o.chip) {
      const cw = tw + 2 * CHIP.pad;
      k.rect(o.x + o.w - cw, o.y + CHIP.dy, cw, CHIP.h, o.chip);
      put(k, o.value, o.x + o.w - cw, o.y, cw, "center", o.chipFg ?? t.selFg, { kind: "chip", id: o.id });
    } else put(k, o.value, o.x, o.y, o.w, "right", o.vc ?? t.text, { id: o.id });
    if (st.hover || st.active) k.rect(o.x + o.w - tw - (o.chip ? CHIP.pad : 0), o.y + 13, tw, 1, o.chip ? o.chipFg ?? t.selFg : o.vc ?? t.text);
  }
  function prow(k, v, id, x, y, w, more = {}) {
    const d = def2(v, id);
    const n = d.labels ? d.labels.length : 0;
    row(k, {
      id,
      x,
      y,
      w,
      label: d.name,
      value: pText(d, v.p[id]).replace(/(\d)%/, "$1 %"),
      title: d.long ?? d.name,
      text: d.info,
      px: 12,
      get: () => Math.round(v.p[id]),
      set: (z) => v.set(id, z),
      reset: d.def,
      click: n ? () => v.set(id, (Math.round(v.p[id]) + 1) % n) : void 0,
      ...more
    });
  }
  function holdRow(k, v, sh, x, y, w, lcd = false) {
    const t = k.t;
    const c = v.c;
    const hl = v.s.hold;
    const target = sh && !c.parts[sh.part].keys ? sh.part : -1;
    row(k, {
      id: "hold",
      x,
      y,
      w,
      label: "Hold",
      value: hl >= 0 ? LETTERS[hl] : "Off",
      title: "Hold",
      text: hl >= 0 ? `Loop ${LETTERS[hl]} is held: only it plays, again and again. Click: ${target >= 0 && target !== hl ? `hold loop ${LETTERS[target]} instead` : "let go, the form plays on"}.` : "Click: only the loop on show plays, again and again, until you click again.",
      get: () => 0,
      set: () => {
      },
      click: () => {
        if (target < 0 && hl < 0) return;
        v.edit((s) => void (s.hold = hl === target || target < 0 ? -1 : target));
      },
      chip: hl >= 0 ? t.accent : void 0,
      chipFg: t.paper,
      lc: lcd ? LCD.title : void 0,
      vc: lcd ? LCD.word : void 0
    });
  }
  function playRow(k, v, sh, id, x, y, w, lcd = false) {
    const t = k.t;
    const tones = lcd ? { lc: LCD.title, vc: LCD.word } : {};
    if (id === "hold") return holdRow(k, v, sh, x, y, w, lcd);
    if (id === "one") {
      const on = v.p.one > 0.5;
      return prow(k, v, id, x, y, w, { ...tones, chip: on ? lcd ? LCD.word : t.sel : void 0, chipFg: lcd ? LCD.bg : t.selFg });
    }
    if (id === "accent") {
      const d = def2(v, id);
      return row(k, {
        id,
        x,
        y,
        w,
        label: d.name,
        value: pText(d, v.p[id]),
        title: d.long ?? d.name,
        text: d.info + " Drag up or down; double-click: back.",
        get: () => Math.round(v.p[id] * 20),
        set: (z) => v.set(id, Math.max(0, Math.min(20, z)) / 20),
        reset: Math.round(d.def * 20),
        px: 6,
        ...tones
      });
    }
    prow(k, v, id, x, y, w, tones);
  }
  function drawForm(k, v, nows, sh) {
    const t = k.t;
    const c = v.c;
    const w = 28;
    for (let i = 0; i < 4; i++) {
      const x = G.form.x + i * w;
      const has = i < v.s.parts.length && c.parts[i].ring.length > 0;
      const isHeld = v.s.hold === i;
      const held2 = isHeld && !G.rows.includes("hold");
      const muted = has && !!v.s.parts[i].mute;
      const li = has ? layerOfPart(c, i) : -1;
      const n = li >= 0 ? nows[li] : null;
      const now = has && !!n?.ev && n.ev.part === i && (n.k >= 0 || c.keys.mode === 2 && v.step >= 0) && !c.layers[li].ghost;
      const onShow = has && sh?.part === i;
      const z = k.zone({
        id: "form" + i,
        x,
        y: TOP,
        w,
        h: 2 * M,
        title: has ? `Loop ${LETTERS[i]}${muted ? ", muted" : ""}${isHeld ? ", held" : ""}` : "Empty",
        text: has ? "Click: show this loop in the lanes. Shift-click: mute or unmute it; it keeps its time. Alt-click: remove it; Cmd-Z brings it back." : "A new loop: click a note on the paper that touches no loop.",
        move: unhover,
        down: (e) => {
          if (!has) return;
          if (e.alt) {
            v.edit((s) => removePart(s, i));
            v.ui.look = null;
            v.ui.follow = true;
            v.info(`Loop ${LETTERS[i]} removed`, "Cmd-Z (Ctrl-Z) brings it back.");
            return;
          }
          if (e.shift) {
            v.edit((s) => void (s.parts[i].mute = !s.parts[i].mute || void 0));
            return;
          }
          const L = c.layers[li];
          const r0 = roundsOf(c, L).find((r) => r.part === i)?.r0 ?? 0;
          v.ui.look = i;
          v.ui.follow = c.together || L.ghost || L.size <= WIN;
          v.ui.off = Math.min(maxOff(L.size), Math.floor(r0 / BEAT2) * BEAT2);
          v.redraw();
        }
      });
      if (!has) {
        k.rect(x + (i > 0 ? 1 : 0), TOP, w - (i > 0 ? 1 : 0), 2 * M, t.dark ? t.panel : t.slot);
        continue;
      }
      const paper = v.ui.form === "paper" && !!G.col;
      const outline = !paper && !!G.col;
      const fill = now ? held2 ? t.accent : muted ? k.mix(t.paper, t.ink, 0.45) : t.ink : paper || onShow ? t.paper : null;
      if (fill) k.rect(x, TOP, w, 2 * M, fill);
      if (paper && onShow && !now) k.frame(x, TOP, w, 2 * M, t.ink);
      if (outline && !now) k.frame(x, TOP, i < 3 && i + 1 < v.s.parts.length && c.parts[i + 1].ring.length > 0 ? w + 1 : w, 2 * M, onShow ? t.ink : t.label);
      const col = now ? t.paper : held2 ? t.accent : muted ? paper ? k.mix(t.paper, t.ink, 0.35) : t.inactive : G.col ? paper || onShow ? t.ink : t.text : t.ink;
      cells()?.push({ id: "form" + i, x, y: TOP, w, h: 2 * M, align: "center", pad: 0, kind: "big", text: LETTERS[i] });
      k.text(LETTERS[i], x + w / 2, TOP + 23, col, "center", 19, 500);
      if (z.hover) k.rect(x + Q, TOP + 28, w - 2 * Q, 1, now ? t.paper : t.ink);
    }
  }
  function directions(tu) {
    if (tu.n === 12) return ["a fifth", "a major third"];
    if (tu.n === 7) return ["a fifth", "a third"];
    return [`${tu.F} scale steps`, tu.T === 1 ? "one scale step" : `${tu.T} scale steps`];
  }
  function tuningText(v) {
    const tu = v.c.tu;
    const rep = tu.d.filter((x) => x === 0).length;
    const kind = tu.n === 12 ? "major and minor chords" : tu.n === 7 ? "the chords of the scale" : "three-note chords of the scale (sus, quartal or clusters)";
    const steps = tu.n === 12 ? "a semitone or a whole tone" : `at most ${Math.max(...tu.d.map(Math.abs))} scale step${Math.max(...tu.d.map(Math.abs)) > 1 ? "s" : ""} (up to ${tu.maxSemis} semitones)`;
    const lost = rep ? " Lost here: a step across one kind of edge plays its note again (the chord repeats; its two cells join)." : "";
    const out = v.c.against ? " Chromatic leaves Live's scale (orange)." : "";
    return `${keyName(v)}: ${kind}; each voice moves ${steps}; every round comes home.${lost}${out} Notes (Scale or Chromatic) is in the settings.`;
  }
  let glyphZone = null;
  function drawKey(k, v) {
    const t = k.t;
    const y = rowY(G.key.row);
    const onPaperRow = !G.col;
    const gx = G.key.x + G.key.w - M;
    const open = v.ui.menu;
    const s = keyName(v);
    const tw = Math.ceil(k.measure(s));
    const kx0 = G.key.x;
    const kx = onPaperRow ? gx - Q - tw : kx0;
    const kz = k.zone({ id: "key", x: kx, y, w: tw, h: M, title: "Notes", text: tuningText(v), move: unhover });
    const kc = onPaperRow ? t.ink : t.text;
    put(k, s, onPaperRow ? G.key.x : kx0, y, onPaperRow ? gx - Q - G.key.x : G.key.x + G.key.w - M - Q - kx0, onPaperRow ? "right" : "left", kc, { id: "key" });
    if (kz.hover) k.rect(kx, y + 13, tw, 1, kc);
    else if (v.c.against) {
      const dots = [];
      for (let x = kx; x < kx + tw - 1; x += 4) dots.push(x, y + 13, 2, 1);
      k.rects(dots, onPaperRow ? t.ink : t.text);
    }
    glyphZone = {
      id: "settings",
      x: gx,
      y,
      w: M,
      h: M,
      title: open ? "Close" : "Settings",
      text: "Opens or closes the settings: what is set once and not played. They are stored with the Set.",
      down: () => {
        v.ui.menu = !v.ui.menu;
        v.redraw();
      },
      move: unhover
    };
    const z = k.zone(glyphZone);
    const fg = onPaperRow ? t.ink : t.text;
    const col = open || z.hover ? fg : onPaperRow ? k.mix(t.paper, t.ink, 0.6) : t.label;
    const knobs = [1, 5, 3];
    for (let i = 0; i < 3; i++) {
      k.rect(gx + 8, y + 5 + i * 3, 8, 1, col);
      k.rect(gx + 8 + knobs[i], y + 4 + i * 3, 2, 3, col);
    }
  }
  function drawColumn(k, v, sh) {
    if (!G.col) return;
    G.rows.forEach((id, i) => {
      if (id === "play+one") return playOneRow(k, v, G.col.x, rowY(3 + i), G.col.w);
      playRow(k, v, sh, id, G.col.x, rowY(3 + i), G.col.w);
    });
  }
  function playOneRow(k, v, x, y, w) {
    const t = k.t;
    const q4 = (n) => Math.ceil(n / Q) * Q;
    const pd = def2(v, "play");
    const ps = pd.labels[Math.round(v.p.play)];
    const pw = Math.ceil(k.measure(ps));
    const pz = k.zone({ id: "play", x, y, w: q4(pw), h: M, title: pd.long ?? pd.name, text: pd.info + " Click to switch.", down: () => v.set("play", v.p.play > 0.5 ? 0 : 1), move: unhover });
    put(k, ps, x, y, q4(pw), "left", t.text, { id: "play" });
    if (pz.hover) k.rect(x, y + 13, pw, 1, t.text);
    const od = def2(v, "one");
    const on = v.p.one > 0.5;
    const os = "One Voice";
    const ow = Math.ceil(k.measure(os));
    const ox = x + w - q4(ow);
    const oz = k.zone({ id: "one", x: ox, y, w: q4(ow), h: M, title: od.long ?? od.name, text: od.info + " Click to switch.", down: () => v.set("one", on ? 0 : 1), move: unhover });
    const oc = on ? t.text : t.inactive;
    put(k, os, ox, y, q4(ow), "right", oc, { id: "one" });
    if (oz.hover) k.rect(x + w - ow, y + 13, ow, 1, oc);
  }
  function drawTable(k, v, nows, sh, next) {
    const t = k.t;
    const c = v.c;
    const x0 = T.x;
    const onPaperT = x0 < PX1 && x0 >= PX0;
    const lab = onPaperT ? k.mix(t.paper, t.ink, t.dark ? 0.6 : 0.55) : t.label;
    const val = onPaperT ? t.ink : t.text;
    const off = onPaperT ? k.mix(t.paper, t.ink, 0.35) : t.inactive;
    const hy = rowY(RULER);
    const rateX = (T.chip ? T.chip.x + T.chip.w : T.oct) + Q;
    const lenX = T.rate + Q;
    if (T.chip) put(k, "Note", x0 + T.chip.x, hy, T.chip.w, "center", lab, { id: "head:note", kind: "free" });
    if (T.oct !== null) put(k, T.noteText ? "Note" : "Oct", x0 + T.oct - 24, hy, 24, "right", lab, { id: "head:oct" });
    put(k, "Rate", x0 + rateX, hy, T.rate - rateX, "right", lab, { id: "head:rate" });
    put(k, "Length", x0 + lenX, hy, T.length - lenX, "right", lab, { id: "head:length" });
    const nextOfVoice = new Map(next.map((n) => [n.voice, n]));
    const now = sh ? nows[sh.li] : null;
    const e = now?.ev ?? null;
    const moving = !!now && (now.k >= 0 || c.keys.mode === 2 && v.step >= 0) && !!e && !c.parts[e.part].mute;
    for (let voice = 2; voice >= 0; voice--) {
      const y = laneY(voice);
      const on = isOn(v.p, voice);
      const vid = ["vLow", "vMid", "vHigh"][voice];
      const oid = ["oLow", "oMid", "oHigh"][voice];
      const nameW = (T.chip ? T.chip.x : T.oct - 20) - T.name;
      const zn = k.zone({
        id: vid,
        x: x0 + T.name,
        y,
        w: nameW,
        h: M,
        title: def2(v, vid).long ?? VOICES[voice],
        text: def2(v, vid).info + " Click to switch.",
        down: () => v.set(vid, on ? 0 : 1),
        move: unhover
      });
      const nw = put(k, VOICES[voice], x0 + T.name, y, nameW, "left", on ? lab : off, { id: vid });
      if (zn.hover) k.rect(x0 + T.name, y + 13, nw, 1, val);
      const octZone = (x, w) => k.zone({
        id: oid,
        x,
        y,
        w,
        h: M,
        title: def2(v, oid).long ?? "Octave",
        text: `${def2(v, oid).info} Drag up or down; double-click: back.`,
        move: unhover,
        down: () => void (acc = v.p[oid]),
        drag: (ev) => {
          acc -= ev.dy / 16;
          v.set(oid, Math.max(0, Math.min(4, Math.round(acc))));
        },
        dbl: () => v.set(oid, 2)
      });
      if (T.chip) {
        const x = x0 + T.chip.x;
        const zo = octZone(x, T.chip.w);
        const nx = nextOfVoice.get(voice);
        let s = "";
        let filled = false;
        if (e && moving) {
          s = name(e.midi[voice]);
          filled = !!v.voices[voice]?.on && v.step >= 0 && on;
        } else if (nx) s = name(nx.midi);
        else if (now) s = name(now.next.midi[voice]);
        if (s) {
          if (filled) k.rect(x, y + CHIP.dy, T.chip.w, CHIP.h, onPaperT ? t.ink : t.sel);
          const tw = put(k, s, x, y, T.chip.w, "center", !on ? off : filled ? onPaperT ? t.paper : t.selFg : val, { kind: "chip", id: oid });
          if (zo.hover || zo.active) k.rect(Math.round(x + T.chip.w / 2 - tw / 2), y + 13, tw, 1, filled ? onPaperT ? t.paper : t.selFg : val);
        }
      } else {
        const d = def2(v, oid);
        if (T.noteText) {
          const nw2 = 24;
          const zo = octZone(x0 + T.oct - nw2, nw2);
          const nx = nextOfVoice.get(voice);
          const s = e && moving ? name(e.midi[voice]) : nx ? name(nx.midi) : now ? name(now.next.midi[voice]) : "";
          const tw = put(k, s, x0 + T.oct - nw2, y, nw2, "right", on ? val : off, { id: oid });
          if (zo.hover || zo.active) k.rect(x0 + T.oct - tw, y + 13, tw, 1, val);
        } else {
          const zo = octZone(x0 + T.oct - 20, 20);
          const tw = put(k, pText(d, v.p[oid]), x0 + T.oct - 20, y, 20, "right", on ? val : off, { id: oid });
          if (zo.hover || zo.active) k.rect(x0 + T.oct - tw, y + 13, tw, 1, val);
        }
      }
      prow(k, v, ["pLow", "pMid", "pHigh"][voice], x0 + rateX, y, T.rate - rateX, { label: "", vc: on ? val : off });
      prow(k, v, ["lLow", "lMid", "lHigh"][voice], x0 + lenX, y, T.length - lenX, { label: "", vc: on ? val : off });
    }
  }
  function drawMenu(k, v, sh) {
    const m = G.menu;
    const y0 = TOP;
    const h = SHEET_H;
    k.rect(m.x, y0, m.w, h, LCD.bg);
    k.zone({ id: "sheet", x: m.x, y: y0, w: m.w, h, title: "Settings", text: "What is set once and not played. Stored with the Set, not automated.", move: unhover });
    {
      const s = "Close";
      const cw = Math.ceil(k.measure(s));
      const cx = m.x + m.w - m.pad - cw;
      const z = k.zone({ id: "close", x: cx - Q, y: rowY(0), w: cw + Q + m.pad, h: M, title: "Close", text: "Closes the settings. A click anywhere outside them closes them too.", down: () => (v.ui.menu = false, v.redraw()), move: unhover });
      put(k, s, cx, rowY(0), cw, "right", LCD.word, { id: "close" });
      if (z.hover) k.rect(cx, rowY(0) + 13, cw, 1, LCD.word);
    }
    m.cols.forEach((col, ci) => {
      const x = m.x + m.pad + ci * (m.colW + m.gap);
      const w = m.colW;
      const closeHere = ci === m.cols.length - 1;
      if (!closeHere) put(k, col.title, x, rowY(0), w, "left", LCD.title, { id: "menu:" + col.title });
      if (col.choice) {
        const d = def2(v, col.choice);
        const sel = Math.round(v.p[col.choice]);
        d.labels.forEach((s, i) => {
          const y = rowY(1 + i);
          const z = k.zone({ id: `${col.choice}${i}`, x, y, w, h: M, title: d.long ?? d.name, text: d.info, down: () => v.set(col.choice, i), move: unhover });
          const tw = put(k, s, x, y, w, "left", i === sel ? LCD.value : LCD.word, { id: `${col.choice}${i}` });
          if (z.hover) k.rect(x, y + 13, tw, 1, i === sel ? LCD.value : LCD.word);
        });
      }
      (col.rows ?? []).forEach((id, i) => playRow(k, v, sh, id, x, rowY(1 + i), w, true));
      for (const [r, what] of Object.entries(col.extra ?? {})) {
        const y = rowY(Number(r));
        if (what === "round-text") put(k, ROUND_TEXT[Math.round(v.p.lap)], x, y, w, "left", LCD.title, { id: "round-text" });
        else if (what === "group") prow(k, v, "group", x, y, w, { lc: LCD.title, vc: LCD.word });
        else if (what === "clear") {
          const s = "Clear all loops";
          const z = k.zone({
            id: "clear",
            x,
            y,
            w,
            h: M,
            title: "Clear all loops",
            text: "Removes every loop. Cmd-Z (Ctrl-Z) brings them back.",
            down: () => {
              v.edit((st) => {
                st.parts = [];
                st.hold = -1;
              });
              v.ui.look = null;
              v.ui.follow = true;
              v.info("All loops removed", "Cmd-Z (Ctrl-Z) brings them back.");
            },
            move: unhover
          });
          const tw = put(k, s, x, y, w, "right", LCD.word, { id: "clear" });
          if (z.hover) k.rect(x + w - tw, y + 13, tw, 1, LCD.word);
        }
      }
    });
  }
  function nearestVx(x, y) {
    let best = null;
    let bd = 9.5 * 9.5;
    for (const b of ROWS)
      for (const a of vertsOfRow(b)) {
        const [vx2, vy] = vxy0(a, b);
        const d = (vx2 - x) ** 2 + (vy - y) ** 2;
        if (d < bd) {
          bd = d;
          best = [a, b];
        }
      }
    return best;
  }
  function ringTriAt(v, x, y) {
    let best = null;
    let bd = 10 * 10;
    v.c.parts.forEach((q, i) => {
      if (q.keys) return;
      q.ring.forEach((t) => {
        const [cx, cy] = cen0(t);
        const d = (cx - x) ** 2 + (cy - y) ** 2;
        if (d < bd) {
          bd = d;
          best = { t, part: i };
        }
      });
    });
    return best;
  }
  const partOf2 = (s, a, b) => s.parts.findIndex((q) => q.hubs.some(([x, y]) => x === a && y === b));
  let curTu;
  const fence = (s, a, b) => {
    if (fenceable(a, b)) return addHub(s, a, b);
    const tw = twinOf(curTu, a, b);
    return tw ? addHub(s, tw[0], tw[1]) : "Too close to the edge: the loop would leave the paper.";
  };
  function dragMove2(dx, dy) {
    const fb = -dy / LAT.row;
    const fa = (dx - LAT.edge / 2 * fb) / LAT.edge;
    let best = [0, 0];
    let bd = Infinity;
    for (let b = Math.floor(fb) - 1; b <= Math.ceil(fb) + 1; b++)
      for (let a = Math.floor(fa) - 1; a <= Math.ceil(fa) + 1; a++) {
        const d = (LAT.edge * a + LAT.edge / 2 * b - dx) ** 2 + (-LAT.row * b - dy) ** 2;
        if (d < bd) {
          bd = d;
          best = [a, b];
        }
      }
    return best;
  }
  const mayMove = (s, i, da, db) => canMove(s, i, da, db) && s.parts[i].hubs.every(([a, b]) => fenceable(a + da, b + db));
  function hitAt(x, y) {
    let best = null;
    for (const h of hits) {
      if (y < h.y + 1 || y > h.y + 15 || x < h.x0 - 2 || x > h.x1 + 3) continue;
      const last = !hits.some((g3) => g3.ev === h.ev && g3.voice === h.voice && g3.k > h.k && Math.abs(g3.xs - h.xs) < 1);
      const edge = last && x >= h.x1 - 3;
      if (!best || edge && !best.edge) best = { ...h, edge };
    }
    return best;
  }
  function laneInfo(v, h) {
    const { step, ev, keys } = stepOfNote(v.c, v.s, h.ev, h.voice);
    if (keys) return v.info(`${VOICES[h.voice]}, step ${ev.tri + 1} of the keys' loop`, "The keys' loop has no step functions; it goes when the keys are let go.");
    const parts = [name(ev.midi[h.voice]), step.r ? `ratchet ${step.r}\xD7` : "", step.a ? "accent" : "", step.l ? `length ${step.l} steps` : "", ev.d && h.voice === ev.voice ? `moved ${ev.d > 0 ? "+" : "\u2212"}${Math.abs(ev.d)}/32` : ""].filter(Boolean);
    v.info(
      `${VOICES[h.voice]}, step ${ev.tri + 1} of loop ${LETTERS[ev.part]}: ${parts.join(", ")}`,
      h.edge ? "Drag the right end: the length of this note, in steps. Alt-click: plain again." : ev.strike ? "Click: ratchet, 2, 3, 4 repeats inside the step, then 1 again. Drag up: accent, down: none. Drag the right end: length. Beat 1 of a loop stays on the beat. Alt-click: plain again." : "Click: ratchet, 2, 3, 4 repeats inside the step, then 1 again. Drag up: accent, down: none. Drag sideways: move in time, by a 1/16; with Shift by a 1/32; the notes after it move along. Drag the right end: length. Alt-click: plain again."
    );
  }
  const LANES_INFO = "The lanes are a window on the form, in Live's time and always at the same width: a 1/16 is 12 px. High, Mid, Low: a bar is a note, as long as its Length; a taller bar is an accent, a split bar a ratchet, an orange edge a note moved by hand. Click or drag a note to change it.";
  function mouse(e, v) {
    const inPaper = e.x >= PX0 && e.x < PX1;
    const inLattice = inPaper && e.y < LAT.y + LAT.h && !v.ui.menu;
    const inLanes = e.y >= SY && e.x >= LX && e.x < LX + WIN;
    if (e.type === "out") {
      unhover();
      laneHover = null;
      return;
    }
    if (e.type === "move") {
      laneHover = null;
      if (inLanes) {
        unhover();
        const h = hitAt(e.x, e.y);
        if (h) {
          laneHover = { ev: h.ev, voice: h.voice, edge: h.edge };
          laneInfo(v, laneHover);
        } else v.info("Lanes", LANES_INFO);
        return;
      }
      if (!inLattice) return unhover();
      const vx2 = nearestVx(e.x, e.y);
      const tr = vx2 ? null : ringTriAt(v, e.x, e.y);
      hover = { v: vx2, t: tr?.t ?? null, part: tr?.part ?? -1 };
      const root = v.host.root;
      const [right, upRight] = directions(v.c.tu);
      if (vx2) {
        const n = pcName(noteAt(vx2[0], vx2[1], root, v.c.tu));
        const i = partOf2(v.s, vx2[0], vx2[1]);
        if (v.c.parts.some((q) => q.keys && q.hubs.some(([a, b]) => a === vx2[0] && b === vx2[1]))) v.info(`${n}, fenced by a held key`, "The keys' loop plays while the keys are held (Keys: Fence, in the settings).");
        else if (i >= 0) v.info(`${n}, fenced in loop ${LETTERS[i]}`, `Click: let it go. Drag: move the whole loop. Rhythm, voices and steps stay; to the right = ${right} up, up and right = ${upRight} up.`);
        else if (!fenceable(vx2[0], vx2[1]) && twinOf(v.c.tu, vx2[0], vx2[1])) v.info(n, "Its loop would leave the paper here. Click: fence the same note where its loop fits (the light band): the same chords, the same sound.");
        else if (!fenceable(vx2[0], vx2[1])) v.info(n, "Too close to the edge to fence in.");
        else v.info(n, "Click: fence it in. Every chord of the loop keeps one of the fenced notes. Drag over notes to fence several.");
      } else if (tr) {
        const q = v.c.parts[tr.part];
        const isStart = !!q.ring.length && sameTri(q.ring[0], tr.t);
        v.info(chordName(tr.t, root, v.c.tu), isStart ? `The round of loop ${LETTERS[tr.part]} starts on this chord. Drag along the loop to start it elsewhere.` : `Click: start the round of loop ${LETTERS[tr.part]} on this chord (the grey mark). Or drag the start mark along the loop.`);
      } else v.info(v.c.parts.length ? "Tonnetz" : "Empty", `To the right: ${right}. Up and to the right: ${upRight}. A triangle is a chord of the notes in use; the loop decides which voice moves, to which note, in which order.`);
      return;
    }
    if (e.type === "down" || e.type === "dbl") {
      refusal = "";
      if (inLanes) {
        const h = hitAt(e.x, e.y);
        press = h ? { ...NOPRESS, mode: h.edge ? "edge" : "lane", ev: h.ev, voice: h.voice, x0: h.xs, step0: stepOfNote(v.c, v.s, h.ev, h.voice).step, plain: e.alt } : { ...NOPRESS };
        if (h && stepOfNote(v.c, v.s, h.ev, h.voice).keys) {
          press = { ...NOPRESS };
          v.info("Not possible", "The keys' loop has no step functions.");
        }
        return;
      }
      if (!inLattice) {
        press = { ...NOPRESS };
        return;
      }
      if (v.c.keys.mode === 1 && v.c.keys.active) {
        press = { ...NOPRESS };
        v.info("Not possible", "The held key moves the loops. Let go of the keys to edit them.");
        return;
      }
      const vx2 = nearestVx(e.x, e.y);
      const tr = vx2 ? null : ringTriAt(v, e.x, e.y);
      press = { ...NOPRESS, v: vx2, t: tr?.t ?? null, part: vx2 ? partOf2(v.s, vx2[0], vx2[1]) : tr?.part ?? -1, mode: vx2 || tr ? "click" : "" };
      return;
    }
    if (e.type === "drag") {
      if (!press.mode) return;
      if (press.mode === "edge") {
        const { part, key } = stepOfNote(v.c, v.s, press.ev, press.voice);
        const l = Math.max(1, Math.min(16, Math.round((e.x - press.x0) / unit)));
        v.edit((s) => setStep(s, part, key, { l }));
        return;
      }
      if (press.mode === "lane") {
        if (Math.hypot(e.x - e.x0, e.y - e.y0) < 4) return;
        press.mode = Math.abs(e.x - e.x0) > Math.abs(e.y - e.y0) ? "time" : "accent";
      }
      if (press.mode === "time") {
        const ev = v.c.events[press.ev];
        if (ev.strike) {
          refusal = "Beat 1 of a loop stays on the beat.";
          v.info("Not possible", refusal);
          return;
        }
        const from = nudgeOf(press.step0);
        const c = v.c;
        fine = e.shift;
        v.edit((s) => void (e.shift ? nudge(s, c, v.p, press.ev, Math.round(2 * (e.x - e.x0) / unit), 32, from) : nudge(s, c, v.p, press.ev, Math.round((e.x - e.x0) / unit), 16, from)));
        v.redraw();
        return;
      }
      if (press.mode === "accent") {
        const { part, key } = stepOfNote(v.c, v.s, press.ev, press.voice);
        const dy = e.y - e.y0;
        if (Math.abs(dy) >= 5) v.edit((s) => setStep(s, part, key, { a: dy < 0 ? 1 : 0 }));
        return;
      }
      if (press.mode === "click" && Math.hypot(e.x - e.x0, e.y - e.y0) < 4) return;
      if (press.mode === "click") {
        if (press.v && press.part >= 0) press.mode = "move";
        else if (press.v) {
          press.mode = "paint";
          const p0 = press.v;
          v.edit((s) => void (refusal = fence(s, p0[0], p0[1])));
        } else if (press.t && press.part >= 0) press.mode = "start";
        else press.mode = "";
      }
      if (press.mode === "start") {
        const p2 = press.part;
        const tr = ringTriAt(v, e.x, e.y);
        const q = v.c.parts[p2];
        if (tr && tr.part === p2 && q?.ring.length && !sameTri(q.ring[0], tr.t)) v.edit((s) => void (s.parts[p2].start = { a: tr.t.a, b: tr.t.b, up: tr.t.up }));
        return;
      }
      if (press.mode === "move") {
        let [da, db] = dragMove2(e.x - e.x0, e.y - e.y0);
        if (!mayMove(v.s, press.part, da, db)) {
          const h0 = v.s.parts[press.part].hubs[0];
          const tw = twinOf(v.c.tu, h0[0] + da, h0[1] + db, (a, b) => mayMove(v.s, press.part, a - h0[0], b - h0[1]));
          if (tw) [da, db] = [tw[0] - h0[0], tw[1] - h0[1]];
        }
        if (mayMove(v.s, press.part, da, db)) press = { ...press, da, db };
        v.redraw();
      } else if (press.mode === "paint") {
        const vx2 = nearestVx(e.x, e.y);
        if (vx2 && partOf2(v.s, vx2[0], vx2[1]) < 0) v.edit((s) => void (refusal = fence(s, vx2[0], vx2[1]) || refusal));
      }
      return;
    }
    if (e.type === "up") {
      const p2 = press;
      press = { ...NOPRESS };
      if (p2.mode === "lane") {
        const { part, key, step: st, ev } = stepOfNote(v.c, v.s, p2.ev, p2.voice);
        const r = Math.min(st.r ?? 1, ev.rmax);
        v.edit((s) => setStep(s, part, key, p2.plain ? null : { r: r < ev.rmax ? r + 1 : 1 }));
        if (!p2.plain && ev.rmax < 4 && r >= ev.rmax) v.info("Ratchet", `This step holds at most ${ev.rmax} repeat${ev.rmax > 1 ? "s" : ""} (each at least 1/32): back to 1.`);
      } else if (p2.mode === "click" && p2.v) {
        const [a, b] = p2.v;
        v.edit((s) => void (refusal = partOf2(s, a, b) >= 0 ? removeHub(s, a, b) : fence(s, a, b)));
      } else if (p2.mode === "click" && p2.t && p2.part >= 0) {
        const tri = p2.t;
        v.edit((s) => void (s.parts[p2.part].start = { a: tri.a, b: tri.b, up: tri.up }));
      } else if (p2.mode === "move" && (p2.da || p2.db)) {
        v.edit((s) => moveRing(s, p2.part, p2.da, p2.db));
      }
      if (refusal) v.info("Not possible", refusal);
    }
  }
  return Object.assign(face2(), { layout: { ...G, bands: BANDS } });
  function face2() {
    return {
      width: G.W,
      page: {
        title: G.title,
        line: "Fence in a few notes on the Tonnetz. The loop is the chain of chords around them; each step flips one triangle, so one voice moves one small step of Live's scale. The Tonnetz decides what plays, the lanes decide when. MIDI only: this page plays a plain preview sound.",
        how: [
          "Click a note to fence it in, click it again to let it go; drag over notes to fence several, drag a fenced note to move its loop. The solid triangle sounds; one frame on the Tonnetz marks what comes next.",
          "The lanes are a window on the form, always at the same width: a 1/16 is 12 px, a bar 192 px. The row of blocks above the ruler is the whole form: a block for each round, black for the one that plays, a second line over what the lanes show. Click or drag anywhere in the ruler's row to look elsewhere; Follow brings the lanes back to the song.",
          "In a lane: click a note for a ratchet, drag it up for an accent, sideways to move it in time, its right end for its length. Alt-click: plain again.",
          "Form: click a number to see that loop, Shift-click to mute it (grey; it keeps its time), Alt-click to remove it; Cmd-Z undoes. Hold keeps the loop on show playing (the Hold row turns orange).",
          "Rate and Length have straight, dotted (D) and triplet (T) values. Speed plays every Rate faster or slower.",
          "Settings (the sliders): what is set once and not played."
        ],
        guarantee: "in each loop one voice moves at a time, by a small step of the scale; every round ends with every voice back on its note; with Round Bar each round fills whole bars; a voice never sounds twice at once within a loop.",
        keys: true
      },
      ui: () => ({ look: null, follow: true, off: 0, menu: false, form: pref.form }),
      draw(k, v) {
        const t = k.t;
        curTu = v.c.tu;
        k.background(t.bg);
        k.rect(PX0, TOP, G.paper.w, H - 2 * TOP - 1, t.paper);
        const nows = v.c.layers.map((_, li) => nowOf(v, li));
        const sh = shownOf(v, nows);
        const next = press.mode === "move" || !sh ? [] : nextOf(v, nows[sh.li]);
        if (!v.ui.menu) {
          drawLattice(k);
          drawGhost(k, v);
          drawBands(k, v, nows, sh);
          drawNotes(k, v, nows, next);
          if (G.corner) k.rect(G.corner.x, TOP, PX1 - G.corner.x, G.corner.y1 - TOP, t.paper);
          if (!v.c.parts.length) {
            const msg = "Click a note to fence it in.";
            const w = Math.ceil(k.measure(msg));
            const x = Math.round((PX0 + PX1) / 2 - w / 2);
            k.rect(x - 2 * Q, rowY(2), w + 4 * Q, M, t.paper);
            put(k, msg, x, rowY(2), w, "left", t.ink, { kind: "free", id: "empty" });
          }
        }
        drawLanes(k, v, nows, sh);
        drawTable(k, v, nows, sh, next);
        drawForm(k, v, nows, sh);
        drawKey(k, v);
        if (v.ui.menu) drawMenu(k, v, sh);
        drawColumn(k, v, sh);
        if (v.ui.menu) {
          const z = {
            title: "Settings are open",
            text: "Click: close the settings.",
            move: () => (laneHover = null, unhover()),
            down: () => (v.ui.menu = false, v.redraw())
          };
          const sx1 = G.menu.x + G.menu.w;
          k.zone({ id: "dismiss-low", x: 0, y: TOP + SHEET_H, w: G.W, h: H - TOP - SHEET_H, ...z });
          k.zone({ id: "dismiss-right", x: sx1, y: 0, w: G.W - sx1, h: TOP + SHEET_H, ...z });
          k.zone({ id: "dismiss-top", x: 0, y: 0, w: sx1, h: TOP, ...z });
          if (glyphZone) k.zone(glyphZone);
        }
        void CX0;
        void CX1;
      },
      mouse
    };
  }
}

// devices/corral/js/src/face_model.ts
var W = A.W;
var H2 = 169;
var blank = () => [0, 1, 2].map(() => ({ on: false, degree: 0, midi: 0, start: -1, len: 0, vel: 0, age: 0 }));
var defs = {};
for (const d of core.params) defs[d.id] = d;
var DeviceView = class {
  constructor(hooks, p2, s) {
    this.defs = defs;
    this.dark = true;
    this.playing = false;
    this.beat = 0;
    this.step = -1;
    this.grid = 0;
    this.loop = 0;
    this.voices = blank();
    this.disp = new Float32Array(0);
    this.notes = [];
    this.checks = [];
    /** Live's Hold (0 = Off, 1 .. 4), kept apart from the pattern */
    this.hold = 0;
    /** inside a press: the edits of one gesture are one step */
    this.pressing = false;
    this.dirty = false;
    this.hooks = hooks;
    this.p = p2;
    this.s = s;
    this.host = { bpm: 120, root: 0, scaleName: "Major", scale: [0, 2, 4, 5, 7, 9, 11], held: [] };
    this.ui = face.ui ? face.ui() : {};
    this.compile();
  }
  compile() {
    this.s.hold = holdOf(this.hold, this.s.parts.length);
    this.c = core.compile(this.s, { p: this.p, host: this.host });
    this.grid = core.grid(this.c, { p: this.p, host: this.host });
    this.loop = core.loop(this.c, { p: this.p, host: this.host });
    this.voicesNow();
  }
  // ---- what the face may do
  set(id, v) {
    if (this.p[id] === v) return;
    this.p[id] = v;
    this.compile();
    this.hooks.set(id, v);
    this.hooks.redraw();
  }
  edit(fn) {
    const s = JSON.parse(JSON.stringify(this.s));
    fn(s);
    const hold2 = s.hold;
    const before = JSON.stringify(this.s.parts);
    const after = JSON.stringify(s.parts);
    if (after !== before) {
      this.s = s;
      if (this.pressing) this.dirty = true;
      this.hooks.edit(this.s, !this.pressing);
    }
    if (hold2 !== holdOf(this.hold, this.s.parts.length)) {
      this.hold = hold2 >= 0 ? hold2 + 1 : 0;
      this.hooks.set("hold", this.hold);
    }
    this.compile();
    this.hooks.redraw();
  }
  info(title, text = "") {
    this.hooks.info(title, text);
  }
  redraw() {
    this.hooks.redraw();
  }
  /** the press is over: a gesture that changed the pattern is stored once */
  release() {
    this.pressing = false;
    if (this.dirty) {
      this.dirty = false;
      this.hooks.edit(this.s, true);
    }
  }
  // ---- what the device tells it
  setState(s) {
    this.s = s;
    this.compile();
  }
  setParam(id, v) {
    if (id === "hold") this.hold = Math.round(v);
    else this.p[id] = v;
    this.compile();
  }
  setHost(root, scale2, scaleName) {
    this.host = { ...this.host, root, scale: scale2, scaleName };
    this.compile();
  }
  setHeld(held2) {
    this.host = { ...this.host, held: held2.slice().sort((a, b) => a - b) };
    this.compile();
  }
  /** song position in sub-steps (1/48 beat); playing 0 = stopped */
  setPos(playing, k) {
    this.playing = playing;
    this.step = playing ? k : -1;
    this.beat = playing ? k / 48 : 0;
    this.voicesNow();
  }
  /** what each voice sounds at the song position, from the compiled layers (the page had it from its engine) */
  voicesNow() {
    const vs = blank();
    if (this.c && this.step >= 0)
      for (const L of this.c.layers) {
        if (L.ghost) continue;
        const j = mod(this.step, L.size);
        for (const n of L.notes) {
          if (n.muted) continue;
          const age = mod(j - n.at, L.size);
          const v = vs[n.voice];
          if (!v) continue;
          const start = (this.step - age) / 48;
          if (v.start >= 0 && start < v.start) continue;
          v.on = age < n.len;
          v.midi = n.midi;
          v.start = start;
          v.len = n.len / 48;
          v.vel = n.vel;
          v.age = age / 48;
        }
      }
    this.voices = vs;
  }
};
var face = makeFace(A);
var Pointer = class {
  constructor(kit2, view2) {
    this.zone = null;
    this.down = false;
    this.last = { x: 0, y: 0 };
    this.from = { x: 0, y: 0 };
    this.lastDown = { t: -1e9, x: 0, y: 0 };
    this.kit = kit2;
    this.view = view2;
    this.inter = kit2.inter;
  }
  ev(type, x, y, mods2) {
    return { type, x, y, x0: this.from.x, y0: this.from.y, dx: x - this.last.x, dy: y - this.last.y, shift: mods2.shift, alt: mods2.alt, cmd: mods2.cmd };
  }
  toFace(m) {
    if (face.mouse) face.mouse(m, this.view);
  }
  press(x, y, mods2, ms) {
    const twice = ms - this.lastDown.t < 320 && Math.abs(x - this.lastDown.x) < 4 && Math.abs(y - this.lastDown.y) < 4;
    this.lastDown = { t: twice ? -1e9 : ms, x, y };
    this.down = true;
    this.view.pressing = true;
    this.from = { x, y };
    this.last = { x, y };
    const z = this.zone = this.kit.hit(x, y);
    const m = this.ev(twice ? "dbl" : "down", x, y, mods2);
    if (z) {
      this.inter.active = z.id;
      if (twice && z.dbl) z.dbl(m);
      else z.down?.(m);
    } else this.toFace(m);
    this.view.redraw();
  }
  drag(x, y, mods2) {
    if (!this.down) return;
    const m = this.ev("drag", x, y, mods2);
    if (this.zone) this.zone.drag?.(m);
    else this.toFace(m);
    this.last = { x, y };
    this.view.redraw();
  }
  release(x, y, mods2) {
    if (!this.down) return;
    const m = this.ev("up", x, y, mods2);
    if (this.zone) this.zone.up?.(m);
    else this.toFace(m);
    this.down = false;
    this.zone = null;
    this.inter.active = null;
    this.view.release();
    this.view.redraw();
  }
  move(x, y, mods2) {
    const m = this.ev("move", x, y, mods2);
    const z = this.kit.hit(x, y);
    this.inter.hover = z ? z.id : null;
    z?.move?.(m);
    if (!z) this.toFace(m);
    if (z && z.title) this.view.info(z.title, z.text ?? "");
    this.last = { x, y };
    this.view.redraw();
  }
  leave() {
    if (this.down) return;
    this.inter.hover = null;
    this.toFace(this.ev("out", this.last.x, this.last.y, NOMODS));
    this.view.info(null, "");
    this.view.redraw();
  }
};
var NOMODS = { shift: false, alt: false, cmd: false };
function drawFace(kit2, view2, theme) {
  kit2.t = theme;
  kit2.zones = [];
  face.draw(kit2, view2);
  kit2.drawPopup();
}
var newKit = (g3, view2) => new Kit(g3, view2, W, newInter());

// devices/corral/js/src/theme_model.ts
var hex = (h) => h;
function palette(dark) {
  if (dark) {
    return {
      ...DARK,
      bg: hex("#363636"),
      panel: hex("#424242"),
      text: hex("#d2d2d2"),
      label: hex("#b0b0b0"),
      track: hex("#5c5c5c"),
      dialTrack: hex("#5c5c5c"),
      dialArc: hex("#d2d2d2"),
      field: hex("#262626"),
      disp: hex("#161616"),
      sel: hex("#d6d6d6"),
      selFg: hex("#1b1b1b"),
      slot: hex("#393939"),
      meter: hex("#9a9a9a"),
      accent: hex("#ffad56")
    };
  }
  return {
    ...LIGHT,
    bg: hex("#a5a5a5"),
    panel: hex("#989898"),
    text: hex("#080808"),
    label: hex("#262626"),
    track: hex("#6e6e6e"),
    dialTrack: hex("#747474"),
    dialArc: hex("#080808"),
    field: hex("#dedede"),
    disp: hex("#ececec"),
    sel: hex("#1f1f1f"),
    selFg: hex("#efefef"),
    slot: hex("#8c8c8c"),
    meter: hex("#3c3c3c"),
    accent: hex("#c47800")
  };
}
function isDark(fg) {
  if (!fg || fg.length < 3) return true;
  return 0.2126 * Number(fg[0]) + 0.7152 * Number(fg[1]) + 0.0722 * Number(fg[2]) > 0.45;
}
function hexOf(c) {
  if (!c || c.length < 3) return null;
  const b = (x) => Math.max(0, Math.min(255, Math.round(Number(x) * 255)));
  return "#" + (1 << 24 | b(c[0]) << 16 | b(c[1]) << 8 | b(c[2])).toString(16).slice(1);
}

// devices/corral/js/src/corral_face.ts
inlets = 1;
outlets = 1;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;
var menuShown = false;
var infoShown = "";
var view = new DeviceView(
  {
    edit(s, done) {
      outlet(0, "edit", done ? 1 : 0, encodeState(s));
    },
    set(id, v) {
      outlet(0, "param", id, id === "hold" ? v : fromCore(id, v));
    },
    info(title, text) {
      const key = title === null ? "" : title + "\0" + text;
      if (key === infoShown) return;
      infoShown = key;
      try {
        const b = globalThis.box;
        if (!b) return;
        b.setboxattr("annotation_name", title === null ? FACE_TITLE : title);
        b.setboxattr("annotation", title === null ? FACE_INFO : text);
      } catch (e) {
      }
    },
    redraw() {
      due = true;
    }
  },
  coreDefaults(),
  core.init()
);
var FACE_TITLE = "Corral";
var FACE_INFO = "Click notes on the Tonnetz to fence them in: the loop is the ring of chords around them, and each step moves one voice. Drag a fenced note to move its loop. The lanes below show when each voice plays; drag a note there for its time.";
var g2 = new MgCanvas(mgraphics);
var kit = newKit(g2, view);
var pointer = new Pointer(kit, view);
var due = true;
var frame = new Task(function() {
  if (!due) return;
  due = false;
  mgraphics.redraw();
});
frame.interval = 40;
frame.repeat();
var colours = palette(true);
function look() {
  try {
    const m = max;
    const dark = isDark(m.getcolor("live_control_fg"));
    colours = palette(dark);
    view.dark = dark;
    const acc = hexOf(m.getcolor("live_control_selection"));
    if (acc) colours = { ...colours, accent: acc };
  } catch (e) {
  }
}
var looked = 0;
function paint_() {
  const now = Date.now();
  if (now - looked > 1e3) {
    looked = now;
    look();
  }
  g2.reset();
  drawFace(kit, view, colours);
  const open = !!view.ui.menu;
  if (open !== menuShown) {
    menuShown = open;
    outlet(0, "menu", open ? 1 : 0);
  }
}
function state(json) {
  const s = decodeState(String(json));
  if (!s) return;
  view.setState(s);
  due = true;
}
function p(id, v) {
  view.setParam(String(id), Number(v));
  due = true;
}
function hold(v) {
  view.setParam("hold", Number(v));
  due = true;
}
function host(root, name, ...steps) {
  view.setHost(Number(root), steps.map(Number), String(name));
  due = true;
}
function held(...notes) {
  view.setHeld(notes.map(Number));
  due = true;
}
var lastK = -2;
function pos(playing, ticks) {
  const on = Number(playing) > 0;
  const kk = on ? Math.floor(Number(ticks) / 10 + 1e-6) : -1;
  if (kk === lastK) return;
  lastK = kk;
  view.setPos(on, kk);
  due = true;
}
function ready() {
  outlet(0, "ask");
  due = true;
}
function paint() {
  paint_();
}
var mods = (cmd, shift, alt, ctrl) => ({ shift: shift > 0, alt: alt > 0, cmd: cmd > 0 || ctrl > 0 });
function onclick(x, y, _but, cmd, shift, _caps, alt, ctrl) {
  pointer.press(x, y, mods(cmd, shift, alt, ctrl), Date.now());
}
function ondrag(x, y, but, cmd, shift, _caps, alt, ctrl) {
  if (but) pointer.drag(x, y, mods(cmd, shift, alt, ctrl));
  else pointer.release(x, y, mods(cmd, shift, alt, ctrl));
}
function onidle(x, y, _but, cmd, shift, _caps, alt, ctrl) {
  pointer.move(x, y, mods(cmd, shift, alt, ctrl));
}
function onidleout() {
  pointer.leave();
}
function shut() {
  if (!view.ui.menu) return;
  view.ui.menu = false;
  due = true;
}
outlet(0, "ask");
