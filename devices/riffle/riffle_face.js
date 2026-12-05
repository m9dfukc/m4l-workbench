// GENERATED from devices/riffle/js/src/riffle_face.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh riffle.

// devices/riffle/js/src/util_model.ts
var SCALES = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Mixolydian: [0, 2, 4, 5, 7, 9, 10],
  Lydian: [0, 2, 4, 6, 7, 9, 11],
  "Pelog Selisir": [0, 1, 3, 7, 8],
  Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
};
var NOTE_NAMES = ["C", "C\u266F", "D", "D\u266F", "E", "F", "F\u266F", "G", "G\u266F", "A", "A\u266F", "B"];
var BASE_MIDI = 48;
function degreeToMidi(degree, octave, host) {
  const n = host.scale.length;
  const d = Math.round(degree);
  const o = Math.floor(d / n);
  return BASE_MIDI + host.root + host.scale[d - o * n] + 12 * (o + octave);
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
var clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// devices/riffle/js/src/core_model.ts
var LOW = -3;
var TOP = 12;
var MAXSTEPS = 32;
var LINES = "ABCD";
var GRIDS = [0.5, 1 / 3, 0.25, 1 / 6, 0.125];
var LENS = [0.25, 0.5, 1, 2, 3, 4, 6, 8, -1, -2];
var LEN_LABELS = ["1/4", "1/2", "1", "2", "3", "4", "6", "8", "Other", "Long"];
var md = (a, b) => (a % b + b) % b;
var gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
function typesOf(steps) {
  const t = new Int8Array(steps.length);
  for (let i = 0; i < t.length; i++) t[i] = steps[i] === "/" ? 1 : steps[i] === "\\" ? -1 : 0;
  return t;
}
var stepsOf = (t) => Array.from(t, (x) => x > 0 ? "/" : x < 0 ? "\\" : "-").join("");
var heightsOf = (t) => {
  const h = [0];
  for (let i = 0; i < t.length; i++) h.push(h[i] + t[i]);
  return h;
};
var typesFrom = (h) => {
  const t = new Int8Array(h.length - 1);
  for (let i = 0; i < t.length; i++) t[i] = Math.sign(h[i + 1] - h[i]);
  return t;
};
function comb(h, i, y) {
  return h.map((v, k) => Math.max(y - Math.abs(k - i), Math.min(y + Math.abs(k - i), v)));
}
function flip(steps, i) {
  if (i < 1 || i >= steps.length) return steps;
  return steps.slice(0, i - 1) + steps[i] + steps[i - 1] + steps.slice(i + 1);
}
function put(steps, i, ch) {
  return i < 0 || i >= steps.length ? steps : steps.slice(0, i) + ch + steps.slice(i + 1);
}
function resize(steps, n) {
  let s = steps;
  while (s.length < n) s += steps;
  return s.slice(0, n);
}
function at(c, k) {
  const pass = Math.floor(k / c.F);
  const r = k - pass * c.F;
  let part = c.parts[0];
  for (const p of c.parts) if (r >= p.at) part = p;
  const i = r - part.at;
  const sec = Math.floor(i / c.B);
  return { part, pass, i, sec, si: i - sec * c.B, bar: pass * c.Bars + part.bar0 + sec, t: part.t[i], u: part.u[i], d: part.d[i] };
}
var nextOf = (c, a, hand, u, d) => {
  const pos2 = hand > 0 ? u : -1 - d;
  return { voice: md(c.rot * a.bar + pos2, c.N), m: md((a.part.starts[a.sec] ?? 0) + pos2, c.M) };
};
function cardOf(c, a, k, hand, u, d) {
  const { voice, m } = nextOf(c, a, hand, u, d);
  return { k, hand, voice, m, n: u + d, bar: a.bar, blank: c.deck[m] < 0, degree: c.deck[m] + a.part.shift };
}
function cardAt(c, k, o) {
  if (!o && c.cards) {
    const i = k + c.back;
    if (i >= 0 && i < c.cards.length) return c.cards[i];
  }
  const a = at(c, k);
  const on = !!o && o.bar === a.bar;
  return a.t ? cardOf(c, a, k, a.t, a.u + (on ? o.du : 0), a.d + (on ? o.dd : 0)) : null;
}
function before(c, k, o) {
  for (let j = k - 1; j >= k - 64; j--) {
    const q = cardAt(c, j, o);
    if (q) return q;
  }
  return null;
}
function waited(c, q, o) {
  let turns = 0;
  for (let j = q.k - 1; j >= q.k - 256; j--) {
    const p = cardAt(c, j, o);
    if (!p) continue;
    turns++;
    if (p.voice === q.voice) return turns;
    if (turns >= 2 * c.N) break;
  }
  return c.N;
}
function lengthOf(c, x, q, o) {
  const L2 = LENS[Math.round(q.hand > 0 ? x.p.right : x.p.left)];
  const one = x.p.one > 0.5;
  const cap = L2 > 0 ? L2 : 32;
  for (let j = 1; j < cap; j++) {
    const p = cardAt(c, q.k + j, o);
    if (!p) continue;
    if (one && !p.blank && !c.mute[p.voice]) return L2 > 0 ? Math.min(L2, j) : j;
    if (p.voice === q.voice || L2 === -1 && p.hand !== q.hand) return L2 > 0 ? Math.min(L2, j) : j;
  }
  return cap;
}
function runIndex(c, q, o) {
  let r = 0;
  let k = q.k;
  while (r < 4) {
    const p = before(c, k, o);
    if (!p || p.hand !== q.hand) break;
    r++;
    k = p.k;
  }
  return r;
}
function liveLength(c, x, hand) {
  const n = LENS[Math.round(hand > 0 ? x.p.right : x.p.left)];
  return n > 0 ? Math.min(n, c.N) : Math.min(4, c.N);
}
function velocityOf(c, x, q, o) {
  const a = x.p.dyn;
  const r = runIndex(c, q, o);
  const w = (waited(c, q, o) - c.N) / Math.max(1, c.N - 1);
  const v = 0.62 + a * ((r === 0 ? 0.26 : -0.09 * Math.min(r, 3)) + 0.12 * Math.min(1, w));
  return Math.max(0.15, Math.min(1, v));
}
function splitOf(c, q, o) {
  const first = Math.floor(q.n / c.N) * c.N;
  let right = q.hand > 0 ? 1 : 0;
  for (let j = q.k - 1; j >= q.k - 64; j--) {
    const p = cardAt(c, j, o);
    if (!p) continue;
    if (p.bar !== q.bar || p.n < first) break;
    if (p.hand > 0) right++;
  }
  return right / (q.n - first + 1);
}
function pitchOfCard(degree, octave, host) {
  const want = degreeToMidi(degree, octave, host);
  const chord2 = host.held;
  if (!chord2.length) return want;
  let best = want;
  let dist = 99;
  for (const m of chord2) {
    let p = want + md(m - want, 12);
    if (p - want > 6) p -= 12;
    const e = Math.abs(p - want) - (p <= want ? 0.1 : 0);
    if (e < dist) {
      dist = e;
      best = p;
    }
  }
  return best;
}
var L = (steps, shift = 0, starts = []) => ({ steps: steps.replace(/ /g, ""), shift, starts: [...starts, 0, 0, 0, 0].slice(0, 4) });
var rep = (s, n) => s.repeat(n);
var blankLine = L(rep("/---\\---", 4));
var make = (lines, form, deck, syn) => ({
  lines: [...lines, blankLine, blankLine, blankLine].slice(0, 4).map((l) => ({ ...l, starts: [...l.starts] })),
  form,
  deck,
  oct: [0, 0, 0, 0, 0, 0, 0, 0],
  mute: [0, 0, 0, 0, 0, 0, 0, 0],
  syn: [...syn, 0, 1, 2, 3, 4, 5, 6, 7].slice(0, 8)
});
var HOME = { bpm: 112, root: 2, scaleName: "Dorian" };
var core = {
  params: [
    { id: "line", name: "Line", labels: ["Form", "A", "B", "C", "D"], def: 0, info: "Form plays the lines in order. A clip can hold one line." },
    { id: "voices", name: "Synths", def: 5, min: 2, max: 8, int: true, info: "How many synths share the tune. In every bar, all of them play once before one plays twice." },
    { id: "grid", name: "Grid", labels: ["1/8", "1/8T", "1/16", "1/16T", "1/32"], def: 2, info: "Length of one step." },
    { id: "rot", name: "Players", labels: ["Stay", "Move 1", "Move 2", "Move 3", "Move 4", "Move 5", "Move 6", "Move 7"], def: 1, info: "Which synth opens each bar. Stay: always the same one. Move 1: the next one in every bar, so the players change while the tune stays." },
    { id: "right", name: "Ring R", long: "Ring Right Hand", labels: LEN_LABELS, def: 8, info: "How long right-hand notes ring, in steps. Other: until the left hand plays. Long: until the same synth plays again." },
    { id: "left", name: "Ring L", long: "Ring Left Hand", labels: LEN_LABELS, def: 2, info: "How long left-hand notes ring, in steps. Other: until the right hand plays. Long: until the same synth plays again." },
    { id: "one", name: "One Voice", labels: ["Off", "On"], def: 1, info: "On: each note ends when the next one starts, so one synth sounds at a time. Off: notes may ring over each other." },
    { id: "dyn", name: "Accents", def: 0.8, min: 0, max: 1, unit: "%", info: "Loud where the hand changes, softer inside a run, louder again for a synth that has waited long." },
    { id: "hands", name: "By Hand", labels: ["Off", "On"], def: 0, info: "On: the line is silent, you play it with two keys, one per hand. Tap = one note, hold = one note per step, both = the hands take turns. What you play becomes the line." },
    { id: "padR", name: "Right Key", labels: ["Up", "Down"], def: 0, info: "The right hand plays while this is down. Map it to a key or a pad." },
    { id: "padL", name: "Left Key", labels: ["Up", "Down"], def: 0, info: "The left hand plays while this is down. Map it to a key or a pad." },
    { id: "out", name: "Out", labels: ["Ports", "Track", "Both"], def: 2, info: "Ports: notes go to the Riffle Port devices. Track: all notes go on through this track, for example to a Drum Rack." }
  ],
  init: () => make(
    [L("/--/ -\\-/ //-\\ -/-- /-\\- -/\\- \\\\-\\ --\\-", 0, [5]), L("\\-\\/ --\\- /--/ //-- \\--/ -\\\\- -/-/ \\-\\-", 3, [3, 7])],
    "AABA",
    [6, -1, 4, 8, 7, 0, 2, 1],
    [0, 1, 2, 3, 4]
  ),
  memory: () => ({ k: -1, u: 0, d: 0, hand: -1 }),
  compile(s, x) {
    const N = Math.round(x.p.voices);
    const M = s.deck.length;
    const B = Math.round(4 / GRIDS[Math.round(x.p.grid)]);
    const order = x.p.line > 0.5 ? LINES[Math.round(x.p.line) - 1] : s.form || "A";
    const parts = [];
    let atStep = 0;
    let bars = 0;
    for (const ch of order) {
      const line = Math.max(0, LINES.indexOf(ch));
      const t = typesOf(s.lines[line].steps);
      const u = new Int16Array(t.length);
      const d = new Int16Array(t.length);
      for (let i = 1; i < t.length; i++) {
        if (i % B === 0) continue;
        u[i] = u[i - 1] + (t[i - 1] > 0 ? 1 : 0);
        d[i] = d[i - 1] + (t[i - 1] < 0 ? 1 : 0);
      }
      const n = Math.max(1, Math.ceil(t.length / B));
      parts.push({ line, at: atStep, len: t.length, shift: s.lines[line].shift, bar0: bars, bars: n, t, u, d, starts: s.lines[line].starts });
      atStep += t.length;
      bars += n;
    }
    const rot = Math.round(x.p.rot);
    return { parts, F: atStep, B, Bars: bars, rot, N, M, passes: N / gcd(md(rot * bars, N), N), deck: s.deck, oct: s.oct, mute: s.mute, syn: s.syn };
  },
  grid: (_c, x) => GRIDS[Math.round(x.p.grid)],
  loop(c, x) {
    return c.F * c.passes * this.grid(c, x);
  },
  step(c, k, emit, x, m) {
    const a = at(c, k);
    const g = this.grid(c, x);
    const M = m ?? { k: -1, u: 0, d: 0, hand: -1 };
    if (M.k !== k - 1 || M.k < 0 || a.si === 0) {
      M.u = a.u;
      M.d = a.d;
    }
    M.k = k;
    const o = { du: M.u - a.u, dd: M.d - a.d, bar: a.bar };
    const r = x.p.padR > 0.5;
    const l = x.p.padL > 0.5;
    const hands = x.p.hands > 0.5;
    const hand = r && l ? -M.hand : r ? 1 : l ? -1 : hands ? 0 : a.t;
    if (!hand) return;
    M.hand = hand;
    const q = cardOf(c, a, k, hand, M.u, M.d);
    if (hand > 0) M.u++;
    else M.d++;
    const mute = q.blank || !!c.mute[q.voice];
    if (mute && !hands) return;
    const octave = c.oct[q.voice];
    const live = r || l;
    emit({
      voice: q.voice,
      degree: mute ? 0 : q.degree,
      octave,
      midi: pitchOfCard(mute ? 0 : q.degree, octave, x.host),
      len: (live ? liveLength(c, x, hand) : lengthOf(c, x, q, o)) * g,
      vel: mute ? 0 : live ? 0.82 : velocityOf(c, x, q, o),
      x: [hand, splitOf(c, q, o), waited(c, q, o), M.u, M.d, c.syn[q.voice], k]
    });
  },
  scenes: {
    interlock: {
      note: "Dry and dense, 10 notes per bar. Four synths share a seven-note tune; each gets other notes of it every time round.",
      state: make(
        [L("/\\-/ \\/-- //\\- /-/\\ /\\-/ /-\\/ -/\\/ -/--", 0, [1, 6]), L("\\\\-\\ --// -\\/\\ \\--\\ /-\\\\ --\\- \\/\\/ -\\/\\ ", 2, [6, 5])],
        "AAAB",
        [1, 5, 4, 6, 2, 3, 0],
        [6, 4, 1, 6]
      ),
      params: { voices: 4, grid: 2, right: 2, left: 2, dyn: 1 },
      host: { bpm: 126, root: 1, scaleName: "Pelog Selisir" },
      t: 9.3
    },
    bows: {
      note: "Slow and quiet: about 3 notes per bar, long and overlapping, then air. One line = four bars.",
      state: make(
        [L("/-/- -\\-/ --\\- \\--- /--\\ -/-- \\-/\\ ----", 0, [4, 5, 4, 2]), L("\\--\\ -/-- /--/ -/-- \\-\\- ---/ /-\\- -\\--", -2, [3, 2, 3, 4])],
        "AB",
        [4, 5, 2, 8, 0, 1],
        [0, 5, 7, 3, 2]
      ),
      params: { voices: 5, grid: 0, right: 6, left: 4, dyn: 0.7, one: 0 },
      host: { bpm: 116, root: 9, scaleName: "Minor" },
      t: 18.2
    },
    seven: {
      note: "A line of 24 steps over bars of 16, so the accents wander. Seven synths, five-note tune, 10 notes per bar.",
      state: make(
        [L("///- \\-// /-\\- //-- \\\\-/ /--\\ "), L("\\\\-/ --\\- \\-// \\\\-\\ -\\/- \\-/\\ ", 1, [4, 1])],
        "AAB",
        [0, 8, 4, 6, 2],
        [0, 4, 6, 3, 1, 2, 7]
      ),
      params: { voices: 7, grid: 2, right: 5, left: 2, dyn: 1, one: 0 },
      host: { bpm: 118, root: 7, scaleName: "Mixolydian" },
      t: 7.4
    },
    trio: {
      note: "Three synths, a riff with octave leaps: the left hand sings, the right hand is dry. About 7 notes per bar.",
      state: make(
        [L("/-\\\\ --/- -\\-/ /--/ /-\\- \\-/- \\-/- \\-\\-", 0, [6, 4]), L("//-\\ -\\-\\ -/-/ --\\- /--\\ -\\-/ ---- /\\\\/", 2, [3]), L("\\-\\- /-/- \\--\\ -/-- \\-/- -//- \\--- //\\\\ ", -2, [3, 7])],
        "ABAC",
        [7, -1, 2, 5, 1, 8, 0, 4],
        [0, 2, 4]
      ),
      params: { voices: 3, grid: 2, right: 2, left: 5, dyn: 1 },
      host: { bpm: 104, root: 4, scaleName: "Minor" },
      t: 5.6
    },
    strums: {
      note: "Fast runs of the right hand pile up to chords; the left hand damps them. One line = one bar. About 11 notes per bar.",
      state: make(
        [L("//// ---- --\\- ---- ///- ---- \\--- \\-\\-", 0, [5]), L("\\\\\\\\ ---- --/- ---- ---- \\\\\\- ---- ///- ", 3, [9]), L("\\--- //// ---- \\\\-- ---- \\-\\- ---- \\\\--", 0, [6])],
        "ABAC",
        [6, 4, 7, 1, 2, 0, 1, 0, 6, 1, 8],
        [0, 1, 4, 3, 1, 7, 3, 5]
      ),
      params: { voices: 8, grid: 4, right: 8, left: 2, dyn: 1, one: 0 },
      host: { bpm: 108, root: 5, scaleName: "Lydian" },
      t: 6.4
    },
    ternary: {
      note: "Triplets: two lines answer each other. Four synths, a six-note tune with one silent card, about 5 notes per bar.",
      state: make(
        [L("/-/ \\-- /-- \\\\/ --\\ /-- \\-- /\\-", 0, [4]), L("/\\- //- \\-/ --- /// -\\- \\-\\ -\\-", 2, [0, 4])],
        "AABA",
        [5, -1, 8, 4, 7, 0],
        [0, 6, 3, 2]
      ),
      params: { voices: 4, grid: 1, right: 7, left: 2, dyn: 0.9 },
      host: { bpm: 118, root: 0, scaleName: "Dorian" },
      t: 6.1
    },
    octave: {
      note: "The tune inside one octave: the smoothest line, four synths, 8 notes per bar.",
      state: make(
        [L("/-\\/ -/-- /\\-/ --\\- /--\\ /-/- -\\/- \\-/-", 0, [4, 4]), L("/\\-- \\-/- -/\\- /--/ \\-/\\ --/- /-\\- /-\\-", 0, [5, 1])],
        "AABA",
        [4, 5, 1, 2, 0, 7, 3, 6],
        [4, 1, 6, 2]
      ),
      params: { voices: 4, grid: 2, right: 3, left: 2, dyn: 0.9 },
      host: { bpm: 108, root: 9, scaleName: "Dorian" },
      t: 5.1
    },
    chord: {
      note: "Held keys A C E G: every note of the tune moves to the nearest of them. Seven notes per bar, six synths.",
      state: make(
        [L("/-\\- \\-/- -/-\\ --/- //-- \\--/ -\\-- \\-\\-", 0, [1, 3]), L("\\-/- -\\-\\ /--- //-- \\--- \\-/- --/- \\\\/-", 0, [2, 1])],
        "AABA",
        [1, 7, 5, 0, 8, 3, 4],
        [1, 5, 2, 7, 3, 0]
      ),
      params: { voices: 6, grid: 2, right: 6, left: 2, dyn: 0.8, one: 0 },
      host: { bpm: 110, root: 0, scaleName: "Major", held: [57, 60, 64, 67] },
      t: 9.1
    },
    drums: {
      note: "A drum kit: five pads, kick on 1, snare on 2 and 4. About 11 hits per bar; the third line is the fill. Put Riffle before a Drum Rack.",
      state: make(
        [L("/\\\\- \\-\\\\ --/- /-//"), L("/\\\\- \\-/- \\-\\- /-//"), L("/\\\\/ //-/ \\\\/\\ ////")],
        "ABAC",
        [0, 6, 2, 10, 9],
        [8, 10, 9, 11, 12]
      ),
      params: { voices: 5, grid: 2, right: 1, left: 1, dyn: 1, rot: 0 },
      host: { bpm: 122, root: 0, scaleName: "Chromatic" },
      t: 3.1
    }
  }
};

// devices/riffle/js/src/score_model.ts
var PPQ = 480;
var TICK = 10;
var SELS = 5;
var GRID_NAMES = ["1/8", "1/8T", "1/16", "1/16T", "1/32"];
var IDS = ["line", "voices", "grid", "rot", "right", "left", "one", "dyn", "hands"];
var defOf = (id) => core.params.find((q) => q.id === id);
function defaultSong() {
  const p = {};
  for (const d of core.params) p[d.id] = d.def;
  return { s: core.init(), p, root: 2, scale: [0, 2, 3, 5, 7, 9, 10], cc: 0 };
}
var hostOf = (g) => ({ root: g.root, scale: g.scale, held: [] });
var ctxOf = (g, over = {}) => ({ p: { ...g.p, padR: 0, padL: 0, ...over }, host: hostOf(g) });
var VERSION = 1;
var PER = 12;
function encodeState(s) {
  const out = [VERSION, s.form.length];
  for (const ch of s.form) out.push(Math.max(0, LINES.indexOf(ch)));
  out.push(s.deck.length, ...s.deck);
  for (const l of s.lines) {
    const t = typesOf(l.steps);
    out.push(t.length, l.shift, ...[0, 1, 2, 3].map((i) => l.starts[i] ?? 0));
    for (let w = 0; w < 3; w++) {
      let n = 0;
      for (let i = 0; i < PER; i++) {
        const v = t[w * PER + i] ?? 0;
        n += (v > 0 ? 1 : v < 0 ? 2 : 0) * 4 ** i;
      }
      out.push(n);
    }
  }
  return out;
}
var whole = (v, a, b, d) => Number.isFinite(Number(v)) ? clamp(Math.round(Number(v)), a, b) : d;
function decodeState(a, from = 0, used) {
  let i = from;
  const take = (lo, hi, d) => whole(a[i++], lo, hi, d);
  if (Number(a[i++]) !== VERSION) return null;
  const nf = Number(a[i++]);
  if (!(nf >= 1 && nf <= 4)) return null;
  let form = "";
  for (let k = 0; k < nf; k++) form += LINES[take(0, 3, 0)];
  const M = Number(a[i++]);
  if (!(M >= 3 && M <= 12)) return null;
  const deck = [];
  for (let k = 0; k < M; k++) deck.push(take(-1, 12, 0));
  const lines = [];
  for (let l = 0; l < 4; l++) {
    const n = take(4, 32, 32);
    const shift = take(-7, 7, 0);
    const starts = [0, 1, 2, 3].map(() => take(0, 11, 0));
    const t = new Int8Array(36);
    for (let w = 0; w < 3; w++) {
      let v = whole(a[i++], 0, 4 ** PER - 1, 0);
      for (let k = 0; k < PER; k++) {
        const b = v % 4;
        t[w * PER + k] = b === 1 ? 1 : b === 2 ? -1 : 0;
        v = (v - b) / 4;
      }
    }
    lines.push({ steps: stepsOf(t.subarray(0, n)), shift, starts });
  }
  if (i > from + a.length) return null;
  if (used) used.n = i - from;
  return { lines, form, deck, oct: [0, 0, 0, 0, 0, 0, 0, 0], mute: [0, 0, 0, 0, 0, 0, 0, 0], syn: [0, 1, 2, 3, 4, 5, 6, 7] };
}
function encodeSong(g) {
  return [VERSION, ...IDS.map((id) => Math.round(g.p[id] * (id === "dyn" ? 1e3 : 1))), g.cc, g.root, g.scale.length, ...g.scale, ...encodeState(g.s)];
}
function decodeSong(a) {
  let i = 0;
  if (Number(a[i++]) !== VERSION) return null;
  const p = {};
  for (const d of core.params) p[d.id] = d.def;
  for (const id of IDS) {
    const d = defOf(id);
    p[id] = id === "dyn" ? whole(a[i++], 0, 1e3, 800) / 1e3 : whole(a[i++], d.labels ? 0 : d.min ?? 0, d.labels ? d.labels.length - 1 : d.max ?? 1, d.def);
  }
  const cc = whole(a[i++], 0, 1, 0);
  const root = whole(a[i++], 0, 11, 0);
  const n = Number(a[i++]);
  if (!(n >= 1 && n <= 12)) return null;
  const scale = [];
  for (let k = 0; k < n; k++) scale.push(whole(a[i++], 0, 11, 0));
  const s = decodeState(a, i);
  return s && { s, p, root, scale: goodScale(scale), cc };
}
function goodScale(a) {
  const s = [...new Set(Array.from(a, (x) => md(Math.round(Number(x)), 12)))].filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  return s.length && s[0] === 0 ? s : [0, 2, 4, 5, 7, 9, 11];
}
function compileSel(g, sel, over = {}) {
  const c = core.compile(g.s, ctxOf(g, { line: sel, ...over }));
  const L2 = c.F * c.passes;
  const cards = [];
  const back = 264;
  for (let k = -back; k < L2 + 40; k++) cards.push(cardAt(c, k));
  c.cards = cards;
  c.back = back;
  return c;
}
var ALL = { voice: 0, octave: 0, gate: 1, cc: 0 };
var NONE = [0, 0, 0, 0, -1, -1];
var cc7 = (v) => clamp(Math.round(v * 127), 0, 127);
var fold = (m) => {
  let p = Math.round(m);
  while (p > 121) p -= 12;
  while (p < 6) p += 12;
  return p;
};
function entryOf(n, N, mix2) {
  const vel = n.vel > 0 ? clamp(Math.round(n.vel * 127), 1, 127) : 0;
  if (!vel || mix2.voice && mix2.voice !== n.voice + 1) return NONE;
  return [
    fold(n.midi + 12 * mix2.octave),
    vel,
    n.voice + 1,
    Math.max(TICK, Math.round(n.len * PPQ * mix2.gate / TICK) * TICK),
    mix2.cc ? cc7(n.x[1]) : -1,
    mix2.cc ? cc7((n.x[2] - 1) / Math.max(1, 2 * N - 2)) : -1
  ];
}
function buildScore(g, sel, mix2, c = compileSel(g, sel)) {
  const hands = g.p.hands > 0.5 ? 1 : 0;
  const x = ctxOf(g, { line: sel });
  const G = Math.round(core.grid(c, x) * PPQ);
  const L2 = c.F * c.passes;
  const m = core.memory();
  const e = [];
  for (let k = 0; k < L2; k++) {
    let n = NONE;
    if (!hands) core.step(c, k, (o) => void (n = entryOf(o, c.N, mix2)), x, m);
    e.push(n);
  }
  return { L: L2, G, hands, e };
}
var CHANNELS = 8;
var FRAMES = 8192;
var BANKS = [512, 3584];
var OVERLAY = 8;
var OV_STEPS = 64;
var TAG = 7;
var tagOf = (k, sel) => k * 8 + sel + 1;
var ovFrame = (k, variant) => OVERLAY + md(k, OV_STEPS) * 4 + variant;
function bankImage(scores, base2) {
  const out = [[], [], [], [], [], []];
  let start = base2 + SELS;
  for (const s of scores) {
    const h = [s.L, s.G, s.hands, start, 0, 0];
    for (let c = 0; c < 6; c++) out[c].push(h[c]);
    start += s.e.length;
  }
  for (const s of scores) for (const n of s.e) for (let c = 0; c < 6; c++) out[c].push(n[c]);
  return out;
}
var ORDER = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6];
var pullOf = (mask, pitch) => mask ? ORDER.find((d) => mask >> md(pitch + d, 12) & 1) : 0;
function magnetImage() {
  const out = [];
  for (let mask = 0; mask < 4096; mask++) for (let pc = 0; pc < 12; pc++) out.push(pullOf(mask, pc));
  return out;
}
var keysOf = (variant) => ({ padR: variant & 1, padL: variant >> 1 });
var Tracker = class {
  constructor(g, mix2) {
    this.mem = core.memory();
    this.sel = 0;
    this.cs = [null, null, null, null, null];
    this.dirty = -1;
    this.g = g;
    this.mix = mix2;
  }
  update(g, mix2, cs = []) {
    this.g = g;
    this.mix = mix2;
    this.cs = [0, 1, 2, 3, 4].map((i) => cs[i] ?? null);
  }
  compiled(sel) {
    var _a;
    return (_a = this.cs)[sel] ?? (_a[sel] = compileSel(this.g, sel));
  }
  run(k, variant, sel, m, emit) {
    const x = ctxOf(this.g, { line: sel, ...keysOf(variant) });
    core.step(this.compiled(sel), k, emit, x, m);
  }
  /**
   * The player has played step k with these keys. `src` 1 = it used an overlay note, 0 = the score itself (or silence).
   * The memory follows what was really played. Returns the hand that played: -1, 0, 1.
   */
  step(k, variant, sel, src2) {
    this.sel = sel;
    const hands = this.g.p.hands > 0.5;
    if (!src2) {
      if (variant || hands) {
        const a2 = at(this.compiled(sel), k);
        if (this.mem.k !== k - 1 || this.mem.k < 0 || a2.si === 0) Object.assign(this.mem, { u: a2.u, d: a2.d });
        this.mem.k = k;
        return 0;
      }
      this.mem.k = -1;
    }
    const m = this.mem;
    const a = at(this.compiled(sel), k);
    const fresh = m.k !== k - 1 || m.k < 0 || a.si === 0;
    const u = fresh ? a.u : m.u;
    const d = fresh ? a.d : m.d;
    this.run(k, variant, sel, m, () => {
    });
    return m.u > u ? 1 : m.d > d ? -1 : 0;
  }
  /** difference between the cards really dealt and the formula, for the step after the last one; null = none, or a new bar */
  deviation() {
    if (this.mem.k < 0) return null;
    const c = this.compiled(this.sel);
    const a = at(c, this.mem.k);
    const b = at(c, this.mem.k + 1);
    if (a.bar !== b.bar || b.si === 0) return null;
    const du = this.mem.u - b.u;
    const dd = this.mem.d - b.d;
    return du || dd ? { du, dd, bar: b.bar } : null;
  }
  /** the notes that the next steps would play: every key state for the next two steps, the line itself to the end of the bar */
  ahead(variant) {
    const k = this.mem.k;
    if (k < 0) return [];
    const out = [];
    const play = (step, v, m) => {
      let n = NONE;
      const copy = { ...m };
      this.run(step, v, this.sel, copy, (o) => void (n = entryOf(o, this.compiled(this.sel).N, this.mix)));
      out.push({ k: step, variant: v, n });
      return copy;
    };
    const after = [];
    for (let v = 0; v < 4; v++) after.push(play(k + 1, v, this.mem));
    for (let v = 0; v < 4; v++) play(k + 2, v, after[variant]);
    if (this.g.p.hands < 0.5) {
      const c = this.compiled(this.sel);
      const bar = at(c, k).bar;
      if (this.deviation()) this.dirty = bar;
      if (this.dirty === bar) {
        let m = { ...after[variant] };
        for (let j = k + 2; at(c, j).si !== 0 && j < k + 40; j++) m = play(j, 0, m);
      }
    }
    return out;
  }
};

// devices/riffle/js/src/face_model.ts
var hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
var DARK = { dark: true, ink: hex("#ffffff"), paper: hex("#000000"), text: hex("#d2d2d2"), label: hex("#b0b0b0"), slot: hex("#393939"), sel: hex("#d6d6d6"), selFg: hex("#1b1b1b"), accent: hex("#ffad56") };
var LIGHT = { dark: false, ink: hex("#000000"), paper: hex("#ffffff"), text: hex("#111111"), label: hex("#262626"), slot: hex("#8c8c8c"), sel: hex("#1f1f1f"), selFg: hex("#efefef"), accent: hex("#c47800") };
var mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
var W = 720;
var X0 = 4;
var Y0 = 4;
var PICW = 580;
var PICH = 160;
var DX = 20;
var DW = 144;
var SX = 168;
var SW = 416;
var PX = 600;
var PW = 112;
var FY = 20;
var FH = 128;
var ROW = 8;
var base = (r) => Y0 + 16 * r + 11;
var lineY = (deg) => FY + FH - ROW * (clamp(Math.round(deg), LOW, TOP) - LOW) - 4;
var View = class {
  constructor() {
    this.song = defaultSong();
    this.sel = 0;
    this.c = compileSel(this.song, 0);
    this.x = ctxOf(this.song, { line: 0 });
    this.playing = false;
    this.ticks = 0;
    /** the part of the order that is shown while Live stands still */
    this.entry = 0;
    this.mem = null;
    /** the held chord as a mask of pitch classes; 0 = none */
    this.mask = 0;
    /** counts every change of the pattern */
    this.version = 0;
  }
  setSong(g) {
    this.song = g;
    this.compile();
  }
  setSel(sel) {
    if (sel === this.sel) return;
    this.sel = sel;
    this.compile();
  }
  setMask(m) {
    if (m === this.mask) return;
    this.mask = m;
    this.version++;
  }
  compile() {
    this.c = compileSel(this.song, this.sel);
    this.x = ctxOf(this.song, { line: this.sel });
    this.version++;
  }
  get s() {
    return this.song.s;
  }
  get grid() {
    return [0.5, 1 / 3, 0.25, 1 / 6, 0.125][this.song.p.grid] * PPQ;
  }
  /** the step that plays now, -1 while Live stands still */
  get step() {
    return this.playing && this.ticks >= 0 ? Math.floor(this.ticks / this.grid + 1e-6) : -1;
  }
  /** what is on show: 32 steps of 13 px, or 16 of 26 px, from the start of the line; after its end the next line begins */
  shown() {
    const c = this.c;
    let part;
    let k0;
    if (this.step >= 0) {
      const a = at(c, this.step);
      part = a.part;
      k0 = a.pass * c.F + part.at;
    } else {
      part = c.parts[clamp(this.entry, 0, c.parts.length - 1)];
      k0 = part.at;
    }
    const s = part.len <= 16 ? 26 : 13;
    let ofs;
    if (this.step >= 0 && this.mem && this.mem.k >= 0) {
      const p = at(c, this.mem.k);
      const n = at(c, this.mem.k + 1);
      if (n.bar === p.bar) ofs = { du: this.mem.u - n.u, dd: this.mem.d - n.d, bar: n.bar };
    }
    return { part, k0, n: part.len, s, cols: SW / s, line: part.line, ofs };
  }
};
var dealt = (a, ofs) => {
  const on = !!ofs && ofs.bar === a.bar;
  return { u: a.u + (on ? ofs.du : 0), d: a.d + (on ? ofs.dd : 0) };
};
var Face = class {
  constructor(out) {
    this.v = new View();
    this.look = DARK;
    this.down = { R: 0, L: 0 };
    this.mouse = { x: -1, y: -1, in: "" };
    this.grabbed = "";
    this.start = { x: 0, y: 0 };
    this.last = -1;
    this.paint = "-";
    this.heights = [];
    this.grab = { y: 0, h: 0, x: 0, py: 0, moved: false, knit: false };
    this.dragBar = -1;
    this.changed = false;
    this.grey = () => mix(this.look.paper, this.look.ink, 0.45);
    this.tuneCol = (x) => clamp(Math.floor((x - DX) * this.v.c.M / DW), 0, this.v.c.M - 1);
    this.degree = (y) => clamp(Math.round((lineY(0) - y) / ROW) - this.v.shown().part.shift, 0, TOP);
    this.out = out;
  }
  /** changes when the image has to be made anew */
  key() {
    const v = this.v;
    const sh = v.shown();
    const hand = v.song.p.hands > 0.5 && v.step >= 0;
    const o = sh.ofs ? `${sh.ofs.du},${sh.ofs.dd},${sh.ofs.bar}` : "";
    return [v.version, sh.k0, o, hand ? v.step : "", this.look.dark ? 1 : 0].join(" ");
  }
  ctx() {
    const v = this.v;
    const sh = v.shown();
    const A = [];
    const ty = [];
    const now = v.step >= 0 ? v.step - sh.k0 : -1;
    const byHand = v.song.p.hands > 0.5 && v.step >= 0;
    const h = [0];
    for (let i = 0; i < sh.cols; i++) {
      const a = at(v.c, sh.k0 + i);
      A.push(a);
      ty.push(byHand && i > now ? 0 : a.t);
      h.push(h[i] + ty[i] * ROW);
    }
    return { sh, A, ty, h, now, byHand };
  }
  /** everything that does not move: rectangles in face pixels, inside the paper */
  layer() {
    const t = this.look;
    const v = this.v;
    const { sh, A, ty, now, byHand } = this.ctx();
    const { k0, s, cols, ofs, n: len, part } = sh;
    const c = v.c;
    const X = (i) => SX + i * s;
    const out = [{ c: t.paper, r: [X0, Y0, PICW, PICH] }];
    const thread = mix(t.paper, t.ink, t.dark ? 0.2 : 0.17);
    const grey = this.grey();
    const th = [];
    for (let i = 0; i < cols; i++)
      for (let y = lineY(TOP) - ROW; y <= lineY(LOW) + ROW; y += ROW) {
        if (!ty[i]) {
          if (y >= FY && y < FY + FH) th.push(X(i), y, s, 1);
          continue;
        }
        for (let j = 0; j < s; j++) {
          const yy = y - ty[i] * Math.round(j * ROW / s);
          if (yy >= FY && yy < FY + FH) th.push(X(i) + j, yy, 1, 1);
        }
      }
    out.push({ c: thread, r: th });
    const bars = [];
    const brackets = [];
    let from = -1;
    for (let i = 0; i <= cols; i++) {
      if (i === cols || i > 0 && (A[i].si === 0 || A[i].part !== A[i - 1].part)) {
        if (from >= 0) brackets.push(from, i);
        from = -1;
        if (i < cols) bars.push(X(i), FY, 1, FH);
      }
      if (i === cols || byHand && i > now) break;
      if (ty[i]) {
        const q = dealt(A[i], ofs);
        if ((q.u + q.d) % c.N === 0) {
          if (from >= 0) brackets.push(from, i);
          from = i;
        }
      }
    }
    if (len < cols) bars.push(X(len) - 2, FY, 2, FH);
    out.push({ c: grey, r: bars });
    const br = [];
    for (let j = 0; j < brackets.length; j += 2) {
      const a0 = X(brackets[j]);
      const b0 = X(brackets[j + 1]) - 3;
      br.push(a0, FY + 2, Math.max(1, b0 - a0), 1, a0, FY + 2, 1, 4, b0 - 1, FY + 2, 1, 4);
    }
    out.push({ c: mix(t.paper, t.ink, 0.6), r: br });
    const ink = [];
    const hot = [];
    const seg = (a, y, w, hh) => {
      const end = Math.min(SX + SW, a + w);
      a = Math.max(SX, a);
      while (a < end) {
        const col = Math.floor((a - SX) / s);
        const b = Math.min(end, X(col + 1));
        (byHand && col <= now ? hot : ink).push(a, y, b - a, hh);
        a = b;
      }
    };
    for (let k = k0 - 32; k < k0 + cols; k++) {
      if (byHand && k - k0 > now) break;
      const q = cardAt(c, k, ofs);
      if (!q || q.blank || c.mute[q.voice]) continue;
      const pull = v.mask ? pullOf(v.mask, degreeToMidi(q.degree, 0, v.x.host)) / (12 / v.song.scale.length) : 0;
      const y = lineY(q.degree + pull);
      const vel = velocityOf(c, v.x, q, ofs);
      const w = vel < 0.5 ? 2 : vel < 0.76 ? 3 : 4;
      const up = w >> 1;
      const x0 = X(k - k0);
      const L2 = Math.round(lengthOf(c, v.x, q, ofs) * s);
      const d = 8;
      for (let j = 0; j < d; j++) seg(x0 + j, q.hand > 0 ? y + d - 1 - j - up : y - d + 1 + j - up, Math.min(w, d - j + 1), w);
      if (L2 - 2 > d) seg(x0 + d, y - up, L2 - 2 - d, w);
    }
    out.push({ c: t.ink, r: ink }, { c: t.accent, r: hot });
    const M = c.M;
    const cx = (i) => DX + Math.round(i * DW / M);
    const pl = [];
    for (let r = LOW; r <= TOP; r++) pl.push(DX, lineY(r), DW, 1);
    const notes = [];
    const silent = [];
    const cols2 = [];
    for (let i = 0; i < M; i++) {
      if (c.deck[i] >= 0) notes.push(cx(i) + 1, lineY(c.deck[i] + part.shift) - 2, cx(i + 1) - cx(i) - 2, 4);
      else silent.push(cx(i) + 1, lineY(LOW), cx(i + 1) - cx(i) - 2, 1);
      if (i) cols2.push(cx(i), FY, 1, FH);
    }
    const poles = [DX + DW, FY, 1, FH];
    for (const [m] of this.flags(sh)) {
      const mid = Math.round((cx(m) + cx(m + 1)) / 2);
      poles.push(mid, Y0 + 14, 1, Math.max(2, lineY(c.deck[m] < 0 ? LOW : c.deck[m] + part.shift) - 2 - Y0 - 14));
    }
    out.push({ c: thread, r: pl }, { c: t.ink, r: notes }, { c: grey, r: silent }, { c: mix(t.paper, t.ink, 0.08), r: cols2 }, { c: grey, r: poles });
    return out;
  }
  /** which note every bar starts with: tune note -> bars */
  flags(sh) {
    const m0 = /* @__PURE__ */ new Map();
    for (let b = 0; b < sh.part.bars; b++) {
      const m = md(sh.part.starts[b] ?? 0, this.v.c.M);
      m0.set(m, [...m0.get(m) ?? [], b]);
    }
    return m0;
  }
  /** what moves, and all text */
  top(k) {
    const t = this.look;
    const v = this.v;
    const c = v.c;
    const { sh, A, ty, h, now, byHand } = this.ctx();
    const { k0, s, cols, ofs, part } = sh;
    const X = (i) => SX + i * s;
    const grey = this.grey();
    if (this.mouse.in === "field" && this.grab.moved) {
      const c0 = clamp(Math.floor((this.mouse.x - SX) / s), 0, cols - 1);
      const here = h[c0] + ty[c0] * Math.round((this.mouse.x - X(c0)) * ROW / s);
      const y0 = lineY(0) + Math.round((this.mouse.y + here - lineY(0)) / ROW) * ROW;
      const a2 = [];
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < s; j++) {
          const yy = y0 - h[i] - ty[i] * Math.round(j * ROW / s);
          if (yy >= FY && yy < FY + FH) a2.push(X(i) + j, yy, 1, 1);
        }
      k.rects(a2, t.ink);
    }
    let cur = -1;
    for (let i = 0; i <= now && i < cols; i++) if (ty[i]) cur = i;
    for (let i = 0; i < cols; i++) {
      if (byHand && i > now) break;
      const q = cardAt(c, k0 + i, ofs);
      if (!q) continue;
      const silent = q.blank || !!c.mute[q.voice];
      const r = q.hand > 0 ? 0 : 9;
      if (i === cur) k.rects([X(i), Y0 + 16 * r, 13, 16], t.ink);
      const tone = i === cur ? t.paper : i < cur || silent ? grey : t.ink;
      k.text(silent ? "\u2013" : String(q.voice + 1), X(i) + 6.5, base(r) + 1, tone, "center", 12, true);
    }
    if (byHand) {
      const a2 = A[clamp(now + 1, 0, cols - 1)];
      const q = dealt(a2, ofs);
      if (now + 1 < cols) for (const hd of [1, -1]) k.text(String(nextOf(c, a2, hd, q.u, q.d).voice + 1), X(now + 1) + 6.5, base(hd > 0 ? 0 : 9) + 1, t.ink, "center", 12, true);
    }
    for (let i = 0; i < cols; i++) if (A[i].si === 0 && A[i].part.bars > 1) k.text(String(A[i].sec + 1), X(i) + 4, FY + 15, grey, "left", 9, false);
    if (v.step >= 0) k.rects([clamp(Math.round(SX + (v.ticks / v.grid - k0) * s), SX, SX + SW - 1), FY, 1, FH], t.ink);
    const st = v.s.lines[part.line].steps;
    if (!/[/\\]/.test(st)) k.text("Drag here: up = right hand, down = left hand.", SX + SW / 2, FY + FH / 2 + 4, grey, "center", 12, false);
    for (const [id, row] of [["handR", 0], ["handL", 9]])
      if (this.mouse.in === id) {
        const i = clamp(Math.floor((this.mouse.x - SX) / s), 0, cols - 1);
        let e = i;
        while (e + 1 < cols && A[e + 1].bar === A[i].bar) e++;
        const y = Y0 + 16 * row + (row ? 0 : 15);
        k.rects([X(i), y, X(e + 1) - X(i) - 1, 1], grey);
        k.rects([X(i), y, s - 1, 1], t.ink);
      }
    const M = c.M;
    const cx = (i) => DX + Math.round(i * DW / M);
    for (const [m, list] of this.flags(sh)) {
      const mid = Math.round((cx(m) + cx(m + 1)) / 2);
      list.forEach((b, i) => k.text(String(b + 1), mid + (i - (list.length - 1) / 2) * 10, base(0) + 1, grey, "center", 9, false));
    }
    const a = at(c, v.step >= 0 ? v.step + 1 : k0);
    if (a.part === part && at(c, k0).pass === a.pass) {
      const q = dealt(a, ofs);
      for (const [hd, name] of [[1, "R"], [-1, "L"]]) {
        const { m } = nextOf(c, a, hd, q.u, q.d);
        const both = nextOf(c, a, -hd, q.u, q.d).m === m;
        k.text(name, (cx(m) + cx(m + 1)) / 2 + (both ? -5 * hd : 0), base(9) + 1, grey, "center", 10, true);
      }
    }
    for (let r = 0; r <= TOP; r += v.song.scale.length) k.text(NOTE_NAMES[v.song.root], DX - 3, lineY(r) + 4, mix(t.paper, t.ink, 0.55), "right", 9, false);
    for (const [name, row] of [["R", 0], ["L", 9]]) {
      const on = this.down[name];
      if (on) k.rects([X0, Y0 + 16 * row, 16, 16], t.accent);
      k.text(name, X0 + 6, base(row), on ? t.paper : t.ink, "center", 11, true);
      if (!on && this.mouse.in === "pad" + name) k.rects([X0 + 2, Y0 + 16 * row + 13, 8, 1], t.ink);
    }
  }
  // ---- mouse
  zone(x, y) {
    const sh = this.v.shown();
    if (y < Y0 || y >= Y0 + PICH || x < X0 || x >= SX + SW) return "";
    const top = y < FY;
    const bottom = y >= FY + FH;
    if (x < DX) return top ? "padR" : bottom ? "padL" : "";
    if (x < DX + DW) return top ? "starts" : bottom ? "" : "tune";
    if (x < SX) return "";
    if (top) return "handR";
    if (bottom) return "handL";
    return x < SX + sh.n * sh.s ? "field" : "";
  }
  edit(fn) {
    const s = JSON.parse(JSON.stringify(this.v.s));
    fn(s);
    this.v.setSong({ ...this.v.song, s });
    this.changed = true;
    this.out.edit(s, false);
    this.out.redraw();
  }
  cellOf(i) {
    const a = at(this.v.c, this.v.shown().k0 + i);
    return { line: a.part.line, i: a.i };
  }
  col(x) {
    const sh = this.v.shown();
    return clamp(Math.floor((x - SX) / sh.s), 0, sh.cols - 1);
  }
  write(i, what) {
    const q = this.cellOf(i);
    this.edit((s) => void (s.lines[q.line].steps = put(s.lines[q.line].steps, q.i, what)));
  }
  bound(x) {
    const sh = this.v.shown();
    return clamp(Math.round((x - SX) / sh.s), 0, sh.n);
  }
  press(x, y, shift) {
    const v = this.v;
    const z = this.zone(x, y);
    this.grabbed = z;
    this.start = { x, y };
    this.changed = false;
    const sh = v.shown();
    if (z === "padR" || z === "padL") this.out.key(z === "padR" ? "R" : "L", 1);
    else if (z === "handR" || z === "handL") {
      const ch = z === "handR" ? "/" : "\\";
      this.last = this.col(x);
      const q = this.cellOf(this.last);
      this.paint = v.s.lines[q.line].steps[q.i] === ch ? "-" : ch;
      this.write(this.last, this.paint);
    } else if (z === "field") {
      this.heights = heightsOf(typesOf(v.s.lines[sh.line].steps));
      const i = this.bound(x);
      this.grab = { y, h: this.heights[i], x: i, py: y, moved: false, knit: shift };
      this.mouse = { x, y, in: "field" };
    } else if (z === "starts") {
      const i = this.tuneCol(x);
      const at0 = (b) => md(sh.part.starts[b] ?? 0, v.c.M);
      this.dragBar = 0;
      for (let b = 1; b < sh.part.bars; b++) if (Math.abs(at0(b) - i) <= Math.abs(at0(this.dragBar) - i)) this.dragBar = b;
    } else if (z === "tune") {
      const i = this.tuneCol(x);
      const r = this.degree(y);
      this.paint = v.s.deck[i] === r ? "off" : "on";
      this.edit((s) => void (s.deck[i] = this.paint === "off" ? -1 : r));
    }
  }
  drag(x, y) {
    const v = this.v;
    const z = this.grabbed;
    const sh = v.shown();
    if (z === "handR" || z === "handL") {
      this.mouse = { x, y, in: z };
      const i = this.col(x);
      if (i === this.last) return;
      this.last = i;
      this.write(i, this.paint);
    } else if (z === "field") this.combTo(x, y, sh);
    else if (z === "starts") {
      const i = this.tuneCol(x);
      const b = this.dragBar;
      if (md(sh.part.starts[b] ?? 0, v.c.M) !== i)
        this.edit((s) => {
          const st = s.lines[sh.line].starts;
          while (st.length < 4) st.push(0);
          st[b] = i;
        });
    } else if (z === "tune") {
      if (this.paint === "off" && Math.abs(y - this.start.y) < 4 && this.tuneCol(x) === this.tuneCol(this.start.x)) return;
      const i = this.tuneCol(x);
      const r = this.degree(y);
      this.paint = "on";
      if (v.s.deck[i] !== r) this.edit((s) => void (s.deck[i] = r));
    }
  }
  combTo(x, y, sh) {
    const g = this.grab;
    this.mouse = { x, y, in: "field" };
    if (Math.abs(x - this.start.x) + Math.abs(y - this.start.y) < 4 && !g.moved) return;
    const i = this.bound(x);
    const target = g.h + Math.round((g.y - y) / ROW);
    const from = g.moved ? g.x : i;
    const y1 = g.h + Math.round((g.y - g.py) / ROW);
    const n = Math.max(1, Math.abs(i - from));
    if (g.knit) {
      const t2 = typesFrom(this.heights);
      for (let j = 1; j <= n; j++) {
        const b = from + Math.sign(i - from) * j;
        const ci = i >= from ? b - 1 : b;
        if (ci < 0 || ci >= t2.length || i === from) continue;
        const prev = ci > 0 ? t2[ci - 1] : -1;
        const dy = target - y1;
        t2[ci] = dy > 0 ? 1 : dy < 0 ? -1 : prev > 0 ? -1 : 1;
      }
      this.heights = heightsOf(t2);
    } else
      for (let j = 1; j <= n; j++) {
        const b = Math.round(from + (i - from) * j / n);
        this.heights = comb(this.heights, b, Math.round(y1 + (target - y1) * j / n));
      }
    g.moved = true;
    g.x = i;
    g.py = y;
    const next = stepsOf(typesFrom(this.heights));
    if (next !== this.v.s.lines[sh.line].steps) this.edit((s) => void (s.lines[sh.line].steps = next));
    else this.out.redraw();
  }
  release(x, _y) {
    const z = this.grabbed;
    this.grabbed = "";
    if (z === "padR" || z === "padL") return this.out.key(z === "padR" ? "R" : "L", 0);
    if (z === "field" && !this.grab.moved) {
      const sh = this.v.shown();
      const b = this.bound(x);
      const steps = this.v.s.lines[sh.line].steps;
      const next = b % this.v.c.B === 0 ? steps : flip(steps, b);
      if (next !== steps) this.edit((s) => void (s.lines[sh.line].steps = next));
    }
    this.grab.moved = false;
    if (this.changed) this.out.edit(null, true);
    this.changed = false;
    this.out.redraw();
  }
  move(x, y) {
    const z = this.zone(x, y);
    const was = this.mouse;
    this.mouse = { x, y, in: z };
    const show2 = (q) => q.startsWith("hand") || q.startsWith("pad");
    if (show2(z) || show2(was.in)) this.out.redraw();
  }
  leave() {
    const was = this.mouse.in;
    this.mouse = { x: -1, y: -1, in: "" };
    if (was) this.out.redraw();
  }
};
var SLOT = PW / 4;
var signed = (n) => n > 0 ? "+" + n : n < 0 ? "\u2212" + -n : "0";
var Side = class {
  constructor(out) {
    this.v = new View();
    this.look = DARK;
    this.taken = 0;
    this.hover = "";
    this.grabbed = "";
    this.acc = 0;
    this.py = 0;
    this.changed = false;
    this.gw = 24;
    this.out = out;
  }
  /** changes when something to see changes */
  key() {
    return `${this.v.version} ${this.v.c.parts.indexOf(this.v.shown().part)} ${this.taken}`;
  }
  draw(k) {
    const t = this.look;
    const v = this.v;
    const sh = v.shown();
    const held2 = v.sel > 0;
    const cur = v.c.parts.indexOf(sh.part);
    for (let i = 0; i < 4; i++) {
      const x = PX + i * SLOT;
      const ch = held2 ? i ? "" : LINES[v.sel - 1] : v.s.form[i] ?? "";
      if (held2 && i) continue;
      const on = !!ch && cur === i;
      k.rects([x, Y0, SLOT - 1, 32], on ? t.ink : ch ? t.paper : t.slot);
      if (ch) k.text(ch, x + (SLOT - 1) / 2 + 0.5, Y0 + 23, on ? t.paper : mix(t.paper, t.ink, 0.75), "center", 22, false);
      k.rects([x + 7, Y0 + 27, 14, 1], on ? t.paper : mix(t.slot, t.ink, 0.6));
      if (this.hover === "form" + i) k.rects([x + 4, Y0 + 31, SLOT - 9, 1], on ? t.paper : t.ink);
    }
    if (held2) {
      k.text("Form", PX + PW, base(1), t.text, "right", 9.5, false);
      if (this.hover === "back") k.rects([PX + PW - Math.ceil(k.measure("Form", 9.5)), base(1) + 2, Math.ceil(k.measure("Form", 9.5)), 1], t.text);
    }
    this.gw = Math.ceil(k.measure(GRID_NAMES[v.song.p.grid], 9.5)) + 3;
    const row = (id, r, name, value, right = PX + PW) => {
      k.text(name, PX, base(r), t.label, "left", 9.5, false);
      k.text(value, right, base(r), t.text, "right", 9.5, false);
      const w = Math.ceil(k.measure(value, 9.5));
      if (this.hover === id || this.grabbed === id) k.rects([right - w, base(r) + 2, w, 1], t.text);
    };
    row("cards", 4, "Tune", `${v.c.M} notes`);
    row("steps", 5, "Steps", `${sh.n} \xD7`, PX + PW - this.gw);
    row("shift", 6, "Transpose", signed(v.s.lines[sh.line].shift));
    k.text("Ring", PX, base(7), t.label, "left", 9.5, false);
    if (this.taken) k.rects([PX + PW - 10, base(9) - 4, 11, 1], t.text);
  }
  zone(x, y) {
    if (x < PX || x >= PX + PW) return "";
    const r = Math.floor((y - Y0) / 16);
    if (r < 2 && y >= Y0) {
      const i = Math.floor((x - PX) / SLOT);
      if (this.v.sel > 0) return i ? "back" : "form0";
      return "form" + i;
    }
    if (r === 4) return "cards";
    if (r === 5) return x < PX + PW - this.gw ? "steps" : "";
    return r === 6 ? "shift" : "";
  }
  get(id) {
    const sh = this.v.shown();
    return id === "cards" ? this.v.s.deck.length : id === "steps" ? sh.n : this.v.s.lines[sh.line].shift;
  }
  set(id, n) {
    const l = this.v.shown().line;
    const s = JSON.parse(JSON.stringify(this.v.s));
    if (id === "cards") {
      const m = clamp(n, 3, 12);
      if (m === s.deck.length) return;
      s.deck = Array.from({ length: m }, (_, i) => i < s.deck.length ? s.deck[i] : md(i * 5 + 2, 9));
    } else if (id === "steps") {
      const m = clamp(n, 4, MAXSTEPS);
      if (m === s.lines[l].steps.length) return;
      s.lines[l].steps = resize(s.lines[l].steps, m);
    } else {
      const m = clamp(n, -7, 7);
      if (m === s.lines[l].shift) return;
      s.lines[l].shift = m;
    }
    this.v.setSong({ ...this.v.song, s });
    this.changed = true;
    this.out.edit(s, false);
    this.out.redraw();
  }
  press(x, y) {
    const z = this.zone(x, y);
    this.grabbed = "";
    if (z === "back") return this.out.form();
    if (z.startsWith("form")) {
      const i = Number(z[4]);
      if (this.v.sel > 0 || this.v.s.form[i]) this.out.show(this.v.sel > 0 ? 0 : i);
      return;
    }
    if (!z) return;
    this.grabbed = z;
    this.acc = this.get(z);
    this.py = y;
  }
  drag(_x, y, fine) {
    const z = this.grabbed;
    if (!z) return;
    this.acc -= (y - this.py) / (z === "steps" ? 6 : 12) / (fine ? 4 : 1);
    this.py = y;
    this.set(z, Math.round(this.acc));
  }
  release() {
    this.grabbed = "";
    if (this.changed) this.out.edit(null, true);
    this.changed = false;
    this.out.redraw();
  }
  dbl(x, y) {
    const z = this.zone(x, y);
    const reset = { cards: 8, steps: 32, shift: 0 };
    if (z in reset) {
      this.set(z, reset[z]);
      this.release();
    }
  }
  move(x, y) {
    const z = this.zone(x, y);
    if (z === this.hover) return;
    this.hover = z;
    this.out.redraw();
  }
};
function drawPort(k, t, voice, sounding, alive) {
  k.rects([4, 4, 64, 112], sounding ? t.ink : t.paper);
  const off = t.dark ? hex("#707070") : hex("#606060");
  k.text(String(voice), 36, 97, !alive ? off : sounding ? t.paper : t.ink, "center", 104, false);
}
function raster(layers, into) {
  const w = PICW * 2;
  for (const l of layers) {
    const c = l.c.map((x) => clamp(Math.round(x * 255), 0, 255));
    for (let i = 0; i < l.r.length; i += 4) {
      const x0 = clamp((l.r[i] - X0) * 2, 0, w);
      const x1 = clamp((l.r[i] + l.r[i + 2] - X0) * 2, 0, w);
      const y0 = clamp((l.r[i + 1] - Y0) * 2, 0, PICH * 2);
      const y1 = clamp((l.r[i + 1] + l.r[i + 3] - Y0) * 2, 0, PICH * 2);
      for (let y = y0; y < y1; y++)
        for (let p = (y * w + x0) * 4, e = (y * w + x1) * 4; p < e; p += 4) {
          into[p] = 255;
          into[p + 1] = c[0];
          into[p + 2] = c[1];
          into[p + 3] = c[2];
        }
    }
  }
}

// devices/riffle/js/src/pen_max.ts
var FONT = "Ableton Sans Medium";
var FONT_BOLD = "Ableton Sans Bold";
function look() {
  try {
    const c = max.getcolor("live_control_fg");
    if (c && c.length >= 3) return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.45 ? DARK : LIGHT;
  } catch (e) {
  }
  return DARK;
}
var src = (c) => mgraphics.set_source_rgba(c[0], c[1], c[2], 1);
function setFont(size, bold) {
  mgraphics.select_font_face(bold ? FONT_BOLD : FONT);
  mgraphics.set_font_size(size);
}
var pen = {
  rects(r, c) {
    if (!r.length) return;
    src(c);
    for (let i = 0; i < r.length; i += 4) mgraphics.rectangle(r[i], r[i + 1], r[i + 2], r[i + 3]);
    mgraphics.fill();
  },
  text(s, x, y, c, align, size, bold) {
    setFont(size, bold);
    const w = mgraphics.text_measure(s)[0];
    src(c);
    mgraphics.move_to(Math.round(align === "center" ? x - w / 2 : align === "right" ? x - w : x), Math.round(y));
    mgraphics.show_text(s);
  },
  measure(s, size) {
    setFont(size, false);
    return mgraphics.text_measure(s)[0];
  }
};

// devices/riffle/js/src/riffle_face.ts
inlets = 1;
outlets = 1;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;
var held = false;
var face = new Face({
  edit(s, done) {
    if (s) outlet(0, "edit", done ? 1 : 0, ...encodeState(s));
    else outlet(0, "edit", done ? 1 : 0);
  },
  key(hand, v) {
    outlet(0, "key", hand, v);
  },
  redraw() {
    mgraphics.redraw();
  }
});
function song(...a) {
  const g = decodeSong(a);
  if (!g) return;
  face.v.setSong(g);
  mgraphics.redraw();
}
function choice(n) {
  face.v.setSel(Math.round(n));
  mgraphics.redraw();
}
function mem(k, u, d) {
  face.v.mem = k >= 0 ? { k, u, d } : null;
  mgraphics.redraw();
}
function down(r, l) {
  face.down = { R: r, L: l };
  mgraphics.redraw();
}
function chord(m) {
  face.v.setMask(Math.round(m));
  mgraphics.redraw();
}
function show(entry) {
  face.v.entry = Math.round(entry);
  mgraphics.redraw();
}
function group() {
}
function pos(playing, ticks) {
  const v = face.v;
  const was = v.playing;
  v.playing = playing > 0;
  if (v.playing === was && (!v.playing || ticks === v.ticks)) return;
  v.ticks = ticks;
  mgraphics.redraw();
}
var key = "";
var img = null;
var mat = null;
var bytes = null;
var broken = false;
function makeImage() {
  if (!mat) {
    mat = new JitterMatrix(4, "char", PICW * 2, PICH * 2);
    bytes = new Uint8Array(PICW * PICH * 16);
    img = new Image(PICW * 2, PICH * 2);
  }
  raster(face.layer(), bytes);
  mat.copyarraytomatrix(bytes);
  img.fromnamedmatrix(mat.name);
}
function paint() {
  face.look = look();
  const k = face.key();
  if (!broken) {
    try {
      if (k !== key) {
        makeImage();
        key = k;
      }
      const g = mgraphics;
      g.save();
      g.translate(X0, Y0);
      g.scale(0.5, 0.5);
      g.image_surface_draw(img);
      g.restore();
    } catch (e) {
      broken = true;
      post("riffle_face: no image, drawing every time instead: " + String(e) + "\n");
    }
  }
  if (broken) for (const l of face.layer()) pen.rects(l.r, l.c);
  face.top(pen);
}
function onclick(x, y, _but, _cmd, shift) {
  held = true;
  face.press(x, y, shift > 0);
}
function ondrag(x, y, but) {
  if (!held) return;
  if (but) face.drag(x, y);
  else {
    held = false;
    face.release(x, y);
  }
}
function onidle(x, y) {
  face.move(x, y);
}
function onidleout() {
  face.leave();
}
