// GENERATED from devices/corral/js/src/corral_main.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh corral.

// devices/corral/js/src/polyfill_max.ts
var g = globalThis;
if (typeof g.structuredClone !== "function") g.structuredClone = (v) => v === void 0 ? v : JSON.parse(JSON.stringify(v));

// devices/corral/js/src/lattice_model.ts
var mod = (x, n) => (x % n + n) % n;
var cls = (a, b) => mod(a - b, 3);
function lessThan(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
}
var semis = (sc, d) => sc[mod(d, sc.length)] + 12 * Math.floor(d / sc.length);
var cache = /* @__PURE__ */ new Map();
function tuningOf(scale) {
  const key = scale.join(",");
  const hit = cache.get(key);
  if (hit) return hit;
  const n = scale.length;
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
      for (let k = 0; k < n; k++) for (const s2 of bd.d) maxSemis = Math.max(maxSemis, Math.abs(semis(scale, k + s2) - semis(scale, k)));
      const near = 2 * Math.abs(scale[F] - 7) + Math.abs(scale[T] - 4);
      const score = [bd.z, bd.mx, maxSemis, near, bo.span];
      const V = [0, 0, 0];
      bo.order.forEach((c, i) => V[c] = i);
      const t = { scale, n, F, T, d: bd.d, O: bo.O, V, maxSemis };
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
  const s2 = v.map(([a2, b2]) => a2 + b2);
  const lo = Math.min(...s2);
  if (s2.filter((x) => x === lo).length === 1) {
    const [a2, b2] = v[s2.indexOf(lo)];
    return { a: a2, b: b2, up: true };
  }
  const hi = Math.max(...s2);
  const [a, b] = v[s2.indexOf(hi)];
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
  for (const [i3, i5, s2, names] of KINDS)
    for (const r of pcs) {
      const rest = pcs.filter((x) => x !== r).map((x) => mod(x - r, 12));
      if (rest.includes(i3) && rest.includes(i5)) return names[r] + s2;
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
  const out2 = [];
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
    out2.push(group);
  }
  return out2;
}
function ringOf(hubs, left, start) {
  if (!hubs.length) return [];
  const H = new Set(hubs.map(([a, b]) => vkey(a, b)));
  const isHub = (v) => H.has(vkey(v[0], v[1]));
  const tris = /* @__PURE__ */ new Map();
  for (const [a, b] of hubs)
    for (const t of around(a, b)) {
      const n = corners(t).filter(isHub).length;
      if (n === 1 || n === 2) tris.set(tkey(t), t);
    }
  const next = /* @__PURE__ */ new Map();
  for (const [k, t] of tris) {
    const c = corners(t);
    const out2 = [];
    for (let i = 0; i < 3; i++) {
      const e1 = c[(i + 1) % 3];
      const e2 = c[(i + 2) % 3];
      if (isHub(e1) === isHub(e2)) continue;
      const m = [e1[0] + e2[0] - c[i][0], e1[1] + e2[1] - c[i][1]];
      out2.push(triOf([e1, e2, m]));
    }
    next.set(k, out2);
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
  let s2 = 0;
  for (let i = 0; i < cyc.length; i++) {
    const [x0, y0] = centre(cyc[i], 0, 0);
    const [x1, y1] = centre(cyc[(i + 1) % cyc.length], 0, 0);
    s2 += x0 * -y1 - x1 * -y0;
  }
  return s2 / 2;
}
function defaultStart(ring, hubs) {
  const [a, b] = hubs[0];
  return ring.find((t) => t.up && t.a === a && t.b === b) ?? ring.find((t) => corners(t).some(([x, y]) => x === a && y === b)) ?? ring[0];
}
function moveOf(from, to, o = ZERO, tu = CHROMATIC) {
  const A = corners(from);
  const B = corners(to);
  const out2 = A.find(([a, b]) => !B.some(([c, d]) => a === c && b === d));
  const inn = B.find(([a, b]) => !A.some(([c, d]) => a === c && b === d));
  return { voice: voiceOf(inn[0], inn[1], o, tu), from: out2, to: inn };
}
function voicing(t, o = ZERO, tu = CHROMATIC) {
  const out2 = [0, 0, 0];
  for (const [a, b] of corners(t)) out2[voiceOf(a, b, o, tu)] = pitchOf(a, b, o, tu);
  return out2;
}
function voiceVx(t, o = ZERO, tu = CHROMATIC) {
  const out2 = [[0, 0], [0, 0], [0, 0]];
  for (const [a, b] of corners(t)) out2[voiceOf(a, b, o, tu)] = [a, b];
  return out2;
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
  const parts = where.split("|").map((s2) => s2.replace(/^(-?\d+),(-?\d+)([ud])$/, (_, a, b, u) => `${+a + from[0] - to[0]},${+b + from[1] - to[1]}${u}`));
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
  const out2 = { ...p2 };
  for (const id of RATE_IDS) if (id in p2) out2[id] = rateIx(at(L.rate, p2[id]));
  for (const id of LENGTH_IDS) if (id in p2) out2[id] = lengthIx(at(L.length, p2[id]));
  return out2;
}

// devices/corral/js/src/scenes_model.ts
var one = (hubs) => ({ parts: [{ hubs, start: null }], hold: -1 });
function stepsFor(hubs, set, start = null) {
  const r = ringOf(hubs, true, start);
  const out2 = {};
  for (const [i, v, st] of set) {
    const moving = moveOf(r[(i - 1 + r.length) % r.length], r[i]).voice;
    const voice = v >= 0 ? v : moving;
    out2[stepKey(r, i, [0, 0], voice, moving)] = st;
  }
  return out2;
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
var tuningFor = (p2, scale) => p2.notes > 0.5 ? CHROMATIC : tuningOf(scale);
var clampNudge = (n, rate) => Math.max(Math.ceil(Math.min(2 * rate, 1) - 2 * rate - 1e-9), Math.min(Math.floor(32 - 2 * rate + 1e-9), Math.round(n))) + 0;
var clampD = (d, rate) => Math.trunc(clampNudge(2 * Math.round(d), rate) / 2) + 0;
var nudgeOf = (st) => (st?.n ?? 2 * (st?.d ?? 0)) + 0;
function tidyStep(st) {
  const out2 = { ...st };
  if (out2.d !== void 0) {
    if (out2.n === void 0) out2.n = 2 * out2.d;
    delete out2.d;
  }
  if (!out2.n) delete out2.n;
  return out2;
}
function migrateState(s2) {
  return { ...s2, parts: s2.parts.map((q) => q.steps ? { ...q, steps: Object.fromEntries(Object.entries(q.steps).map(([k, st]) => [k, tidyStep(st)])) } : q) };
}
function nudge(s2, c, p2, ev, delta, unit = 32, from) {
  const e = c.events[ev];
  if (!e || e.strike || c.parts[e.part].keys) return null;
  const { part, key } = stepOfNote(c, s2, ev, e.voice);
  const q = s2.parts[part];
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
function snapPitch(m, root, scale) {
  const rel = mod(m - root, 12);
  if (scale.includes(rel)) return m;
  for (let d = 1; d <= 6; d++) {
    if (scale.includes(mod(rel - d, 12))) return m - d;
    if (scale.includes(mod(rel + d, 12))) return m + d;
  }
  return m;
}
var degreeOf = (m, root, tu) => tu.scale.indexOf(mod(m - 48 - root, 12)) + tu.n * Math.floor((m - 48 - root) / 12);
function fenceOf(pcs, root, tu, anchor) {
  const cand = pcs.map((pc) => {
    const out2 = [];
    for (let b = -1; b <= 1; b++) for (let a = -12; a <= 12; a++) if (onPaper(a, b) && noteAt(a, b, root, tu) === pc) out2.push([a, b]);
    return out2;
  });
  if (cand.some((c) => !c.length)) return [];
  let best = [];
  let bs = Infinity;
  for (const seed of cand[0]) {
    const g2 = [seed];
    for (let i = 1; i < cand.length; i++) {
      let pick = cand[i][0];
      let pd = Infinity;
      for (const c of cand[i]) {
        if (g2.some((h) => h[0] === c[0] && h[1] === c[1])) continue;
        const d = Math.min(...g2.map((h) => hexDist(h, c))) * 100 + hexDist(c, anchor);
        if (d < pd) {
          pd = d;
          pick = c;
        }
      }
      g2.push(pick);
    }
    const score = (clusters(g2).length - 1) * 1e4 + g2.reduce((s2, h) => s2 + Math.max(...g2.map((k) => hexDist(h, k))), 0) * 10 + g2.reduce((s2, h) => s2 + hexDist(h, anchor), 0);
    if (score < bs) {
      bs = score;
      best = g2;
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
  compile(s2, x) {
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
    const out2 = Math.round(p2.out ?? 2);
    const q = lap === 0 ? BAR : lap === 1 ? BEAT : 0;
    const mk = (hubs0, start, o, mute, keys2) => {
      const g2 = clusters(hubs0);
      const hubs = g2[0] ?? [];
      return { hubs, loose: g2.slice(1).flat(), ring: ringOf(hubs, left, start), o, shift: 0, walk: 0, len: 0, mute, keys: keys2 };
    };
    const parts = s2.parts.map((pt) => mk(pt.hubs, pt.start, pt.o ?? [0, 0], !!pt.mute, false));
    const holdOk = s2.hold >= 0 && s2.hold < parts.length && parts[s2.hold].ring.length > 0;
    const lead = holdOk ? s2.hold : parts.findIndex((q2) => q2.ring.length > 0);
    const mode = Math.round(p2.keys ?? 0);
    const held = x.host.held ?? [];
    const keys = { mode, active: false, part: -1, snapped: [], move: [0, 0], shift: 0, key: -1, ref: -1 };
    const scaleNotes = tu.scale;
    const snap = (m) => {
      const y = snapPitch(m, root, scaleNotes);
      if (y !== m && !keys.snapped.some(([a]) => a === mod(m, 12))) keys.snapped.push([mod(m, 12), mod(y, 12)]);
      return y;
    };
    if (mode === 0 && held.length) {
      const pcs = [];
      for (const m of held) {
        const pc = mod(snap(m), 12);
        if (!pcs.includes(pc)) pcs.push(pc);
      }
      const a = lead >= 0 ? parts[lead].hubs : [];
      const anchor = a.length ? [Math.round(a.reduce((s22, h) => s22 + h[0], 0) / a.length), Math.round(a.reduce((s22, h) => s22 + h[1], 0) / a.length)] : [0, 0];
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
    if (mode === 1 && held.length && lead >= 0) {
      const L = parts[lead];
      const h0 = L.hubs[0];
      const i0 = Math.max(0, L.ring.findIndex((t) => corners(t).some(([a, b]) => a === h0[0] && b === h0[1])));
      const v0 = voiceOf(h0[0], h0[1], L.o, tu);
      const refDeg = voicing(L.ring[i0], L.o, tu)[v0] + L.shift + tu.n * octOf(p2, v0);
      const key = snap(held[0]);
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
        const pt = s2.parts[i];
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
    if (mode === 2) keys.active = held.length > 0;
    const together = p2.play > 0.5;
    const drawn = parts.map((_, i) => i).filter((i) => !parts[i].keys && parts[i].ring.length > 0);
    const order = holdOk ? [s2.hold] : drawn;
    let groups;
    if (keys.part >= 0) groups = together ? [...order.map((i) => [i]), [keys.part]] : [[keys.part]];
    else groups = together ? order.map((i) => [i]) : order.length ? [order] : [];
    const play = groups.flat();
    const ghosts = drawn.filter((i) => !play.includes(i));
    const nPlay = groups.length;
    for (const i of ghosts) groups.push([i]);
    const stepOf = (pi, i, v, moving) => parts[pi].keys ? {} : s2.parts[pi].steps?.[stepKey(parts[pi].ring, i, parts[pi].o, v, moving)] ?? {};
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
      const table2 = Array.from({ length: size2 }, () => []);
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
            notes.push({ at: mod(on, size2), voice: v, midi: e.midi[v], len: l, vel, x: [i, k, out2 !== 1 ? v + 1 : 0, out2 !== 0 ? 1 : 0, e.part + 1], muted });
            if (!muted) table2[mod(on, size2)].push({ voice: v, degree: 0, midi: e.midi[v], len: l / SUB * 0.25, vel, x: [i, k, out2 !== 1 ? v + 1 : 0, out2 !== 0 ? 1 : 0, e.part + 1] });
          }
        }
      }
      layers.push({ parts: groups[li], size: size2, from, to, notes, table: table2, cur, muted: groups[li].every((pi) => parts[pi].mute), ghost: li >= nPlay });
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
    const held = x.host.held ?? [];
    const press = held.some((h) => !m.prev.includes(h));
    m.prev = held.slice();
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
    const out2 = [];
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
    out2.push({ rule: "one voice moves at a time" + each, ok: crowd === 0, detail: `${crowd} times with several new notes outside a strike` });
    const twice = per((ns) => {
      let bad = 0;
      for (let v = 0; v < 3; v++) {
        const mine = ns.filter((nt) => nt.voice === v).sort((a, b) => a.beat - b.beat);
        for (let i = 1; i < mine.length; i++) if (mine[i].beat <= mine[i - 1].beat + 1e-9 || mine[i - 1].beat + mine[i - 1].len > mine[i].beat + 1e-6) bad++;
      }
      return bad;
    });
    out2.push({ rule: "a voice never sounds twice at once" + each, ok: twice === 0, detail: `${twice} overlaps inside a voice` });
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
      out2.push({ rule: "one voice: a note ends before the next starts" + each, ok: over === 0, detail: `${over} notes ring into the next one` });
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
    out2.push({ rule: "each voice walks in small steps", ok: big === 0, detail: `${big} steps over two degrees in ${moves}; widest ${widest} semitones` });
    out2.push({ rule: "every round comes home", ok: c.closed, detail: c.closed ? `${c.play.length} loops, every voice back on its note` : "a voice did not come back" });
    const longest = notes.reduce((m, nt) => Math.max(m, nt.len), 0);
    out2.push({ rule: "no drone", ok: longest <= 4 + 1e-9, detail: `longest note ${longest.toFixed(3)} beats` });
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
    out2.push({ rule: "neighbouring notes close" + each, ok: share >= 0.5, detail: `${Math.round(share * 100)} % of steps at most 7 semitones` });
    return out2;
  },
  scenes: SCENES
};
function stepOfNote(c, s2, eventIndex, voice) {
  const ev = c.events[eventIndex];
  const q = c.parts[ev.part];
  const key = stepKey(q.ring, ev.tri, q.o, voice, ev.voice);
  return { part: ev.part, key, step: q.keys ? {} : s2.parts[ev.part]?.steps?.[key] ?? {}, ev, keys: q.keys };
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
function encodeState(s2) {
  return JSON.stringify({ v: FORMAT, parts: s2.parts });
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

// devices/corral/js/src/scale_model.ts
var CHROMATIC_STEPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
var FIRST = { root: 2, intervals: [0, 2, 3, 5, 7, 8, 10], name: "Minor", mode: null };
function intervalsOf(a) {
  const n = Array.from(a).map(Number).filter((x) => Number.isFinite(x));
  const s2 = [...new Set(n.map((x) => (Math.round(x) % 12 + 12) % 12))].sort((x, y) => x - y);
  if (!s2.length || s2[0] !== 0) return null;
  return s2;
}
function hostScale(l) {
  const root = (Math.round(l.root) % 12 + 12) % 12;
  if (l.mode === false) return { root, scale: CHROMATIC_STEPS, scaleName: "Chromatic" };
  return { root, scale: l.intervals.length ? l.intervals : CHROMATIC_STEPS, scaleName: l.name || "Scale" };
}

// devices/corral/js/src/table_model.ts
var CH = 9;
var HEAD = 8;
var DATA = 32;
var BANK = 65536;
var FRAMES = DATA + 2 * BANK;
var MAX_LAYERS = 5;
var TICKS = 10;
function imageOf(c, track = true) {
  const layers = [];
  let used = 0;
  let dropped = 0;
  let clashes = 0;
  if (track)
    for (const L of c.layers) {
      if (L.ghost) continue;
      if (layers.length >= MAX_LAYERS || used + L.size > BANK) {
        dropped++;
        continue;
      }
      const ch = Array.from({ length: CH }, () => new Float32Array(L.size));
      for (let j = 0; j < L.size; j++)
        for (const n of L.table[j]) {
          const v = n.voice;
          if (v < 0 || v > 2) continue;
          if (ch[v][j] > 0) clashes++;
          ch[v][j] = Math.max(1, Math.min(127, Math.round(n.vel * 127)));
          ch[3 + v][j] = Math.max(0, Math.min(127, Math.round(n.midi ?? 0)));
          ch[6 + v][j] = Math.max(TICKS, Math.round(n.len * 480));
        }
      layers.push({ size: L.size, ch });
      used += L.size;
    }
  return { layers, dropped, clashes };
}
var headOf = (b) => HEAD * b;
var dataOf = (b) => DATA + (b - 1) * BANK;
function writesOf(im, b) {
  const out2 = [];
  let base = dataOf(b);
  const head = [[], []];
  for (const L of im.layers) {
    for (let c = 0; c < CH; c++) out2.push([c + 1, base, Array.from(L.ch[c])]);
    head[0].push(L.size);
    head[1].push(base);
    base += L.size;
  }
  const h = headOf(b);
  if (im.layers.length) {
    out2.push([1, h + 1, head[0]]);
    out2.push([2, h + 1, head[1]]);
  }
  out2.push([1, h, [im.layers.length]]);
  return out2;
}
function readAt(buf, k) {
  const b = Math.round(buf[0][0]);
  if (b !== 1 && b !== 2) return [];
  const h = headOf(b);
  const n = Math.round(buf[0][h]);
  const out2 = [];
  for (let l = 0; l < Math.min(n, MAX_LAYERS); l++) {
    const size = Math.round(buf[0][h + 1 + l]);
    const base = Math.round(buf[1][h + 1 + l]);
    if (size <= 0) continue;
    const f = base + mod(k, size);
    for (let v = 0; v < 3; v++) {
      const vel = buf[v][f];
      if (vel > 0) out2.push([3 * l + v, buf[3 + v][f], vel, buf[6 + v][f]]);
    }
  }
  return out2;
}

// devices/corral/js/src/table_max.ts
var PIECE = 4096;
var Table = class {
  constructor() {
    this.buf = null;
    this.bank = 0;
  }
  bind(name) {
    this.buf = new Buffer(name);
  }
  write(im) {
    if (!this.buf) return false;
    const b = this.bank === 1 ? 2 : 1;
    for (const [ch, frame, values] of writesOf(im, b))
      for (let i = 0; i < values.length; i += PIECE) this.buf.poke(ch, frame + i, values.slice(i, i + PIECE));
    this.buf.poke(1, 0, b);
    this.bank = b;
    return true;
  }
  /** frames the score of bank b reaches, for the log */
  static end(im, b) {
    return dataOf(b) + im.layers.reduce((a, L) => a + L.size, 0);
  }
};

// devices/corral/js/src/corral_main.ts
inlets = 1;
outlets = 3;
var prm = coreDefaults();
var hold = 0;
var s = core.init();
var live = { ...FIRST };
var loaded = false;
var stored = "";
var expectEcho = false;
var out = Math.round(prm.out);
var table = new Table();
var storeDict = new Dict();
var warned = "";
var due = false;
var rebuild = new Task(function() {
  due = false;
  const h = hostScale(live);
  s.hold = holdOf(hold, s.parts.length);
  const c = core.compile(s, { p: prm, host: { bpm: 120, root: h.root, scaleName: h.scaleName, scale: h.scale, held: [] } });
  const im = imageOf(c, out !== 0);
  table.write(im);
  const why = im.dropped ? `corral: ${im.dropped} layer(s) too long for the score, left out` : im.clashes ? `corral: ${im.clashes} notes on one voice at once` : "";
  if (why && why !== warned) post(why + "\n");
  warned = why;
});
function changed() {
  if (due) return;
  due = true;
  rebuild.schedule(5);
}
function tellState() {
  outlet(0, "state", encodeState(s));
}
function tellHost() {
  const h = hostScale(live);
  outlet(0, "host", h.root, h.scaleName, ...h.scale);
}
function tellAll() {
  tellState();
  for (const id of Object.keys(prm)) outlet(0, "p", id, prm[id]);
  outlet(0, "hold", hold);
  tellHost();
}
function store() {
  const text = encodeState(s);
  if (text === stored) return;
  stored = text;
  storeDict.parse(JSON.stringify({ state: text }));
  expectEcho = true;
  outlet(2, "dictionary", storeDict.name);
  expectEcho = false;
}
function restore(name) {
  const d = new Dict(name);
  const raw = d.get("state");
  if (raw === null || raw === void 0) {
    s = core.init();
    stored = "";
    return true;
  }
  const text = Array.isArray(raw) ? raw.join(" ") : String(raw);
  const t = decodeState(text);
  if (!t) {
    post("corral: the stored pattern could not be read; the device keeps its own\n");
    return false;
  }
  s = t;
  stored = encodeState(s);
  return true;
}
function buffers(score, dict) {
  table.bind(String(score));
  if (dict && !loaded) restore(String(dict));
  changed();
}
function ready() {
  const first = !loaded;
  loaded = true;
  changed();
  tellAll();
  if (first) askLive();
}
function ask() {
  if (loaded) tellAll();
}
function notifydeleted() {
  rebuild.cancel();
  scaleTask.cancel();
}
function p(id, v) {
  const x = Number(v);
  if (!Number.isFinite(x)) return;
  const d = byId(String(id));
  if (!d) return;
  if (d.id === "hold") {
    hold = Math.round(x);
    outlet(0, "hold", hold);
  } else {
    const cv = toCore(d.id, x);
    if (prm[d.id] === cv) return;
    prm[d.id] = cv;
    if (d.id === "out") {
      const was = out;
      out = Math.round(cv);
      if (out === 0 && was !== 0) outlet(1, "flush");
    }
    outlet(0, "p", d.id, cv);
  }
  changed();
}
function param(id, v) {
  if (!loaded || !byId(String(id))) return;
  outlet(1, "set", String(id), Number(v));
}
function edit(done, json) {
  if (!loaded) return;
  const t = decodeState(String(json));
  if (t && encodeState(t) !== encodeState(s)) {
    s = t;
    changed();
  }
  if (Number(done) > 0) store();
}
function dictionary(name) {
  if (expectEcho) return;
  if (restore(String(name))) {
    changed();
    tellState();
  }
}
var apis = [];
var scaleTask = new Task(function() {
  changed();
  tellHost();
});
function scaleChanged() {
  scaleTask.cancel();
  scaleTask.schedule(15);
}
function askLive() {
  if (apis.length) return;
  const watch = (prop, take) => {
    try {
      const api = new LiveAPI(function(a) {
        if (a && String(a[0]) === prop) {
          take(Array.from(a).slice(1));
          scaleChanged();
        }
      }, "live_set");
      api.property = prop;
      apis.push(api);
      const now = api.get(prop);
      if (now !== void 0 && now !== null) take(Array.isArray(now) ? Array.from(now) : [now]);
    } catch (e) {
      post(`corral: Live's ${prop} could not be read; Corral keeps ${hostScale(live).scaleName}
`);
    }
  };
  watch("root_note", (a) => {
    const r = Number(a[0]);
    if (Number.isFinite(r)) live.root = r;
  });
  watch("scale_intervals", (a) => {
    const st = intervalsOf(a);
    if (st) live.intervals = st;
  });
  watch("scale_name", (a) => {
    if (a.length) live.name = a.map(String).join(" ");
  });
  watch("scale_mode", (a) => {
    const m = Number(a[0]);
    if (Number.isFinite(m)) live.mode = m > 0;
  });
  scaleChanged();
}
