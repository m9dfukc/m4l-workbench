// GENERATED from devices/riffle/js/src/riffle_main.ts by tools/js-build.mjs - do not edit.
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
function degreeToMidi(degree, octave2, host) {
  const n = host.scale.length;
  const d = Math.round(degree);
  const o = Math.floor(d / n);
  return BASE_MIDI + host.root + host.scale[d - o * n] + 12 * (o + octave2);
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
  for (const p2 of c.parts) if (r >= p2.at) part = p2;
  const i = r - part.at;
  const sec = Math.floor(i / c.B);
  return { part, pass, i, sec, si: i - sec * c.B, bar: pass * c.Bars + part.bar0 + sec, t: part.t[i], u: part.u[i], d: part.d[i] };
}
var nextOf = (c, a, hand, u, d) => {
  const pos = hand > 0 ? u : -1 - d;
  return { voice: md(c.rot * a.bar + pos, c.N), m: md((a.part.starts[a.sec] ?? 0) + pos, c.M) };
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
    const p2 = cardAt(c, j, o);
    if (!p2) continue;
    turns++;
    if (p2.voice === q.voice) return turns;
    if (turns >= 2 * c.N) break;
  }
  return c.N;
}
function lengthOf(c, x, q, o) {
  const L2 = LENS[Math.round(q.hand > 0 ? x.p.right : x.p.left)];
  const one = x.p.one > 0.5;
  const cap = L2 > 0 ? L2 : 32;
  for (let j = 1; j < cap; j++) {
    const p2 = cardAt(c, q.k + j, o);
    if (!p2) continue;
    if (one && !p2.blank && !c.mute[p2.voice]) return L2 > 0 ? Math.min(L2, j) : j;
    if (p2.voice === q.voice || L2 === -1 && p2.hand !== q.hand) return L2 > 0 ? Math.min(L2, j) : j;
  }
  return cap;
}
function runIndex(c, q, o) {
  let r = 0;
  let k = q.k;
  while (r < 4) {
    const p2 = before(c, k, o);
    if (!p2 || p2.hand !== q.hand) break;
    r++;
    k = p2.k;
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
    const p2 = cardAt(c, j, o);
    if (!p2) continue;
    if (p2.bar !== q.bar || p2.n < first) break;
    if (p2.hand > 0) right++;
  }
  return right / (q.n - first + 1);
}
function pitchOfCard(degree, octave2, host) {
  const want = degreeToMidi(degree, octave2, host);
  const chord = host.held;
  if (!chord.length) return want;
  let best = want;
  let dist = 99;
  for (const m of chord) {
    let p2 = want + md(m - want, 12);
    if (p2 - want > 6) p2 -= 12;
    const e = Math.abs(p2 - want) - (p2 <= want ? 0.1 : 0);
    if (e < dist) {
      dist = e;
      best = p2;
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
    const order2 = x.p.line > 0.5 ? LINES[Math.round(x.p.line) - 1] : s.form || "A";
    const parts = [];
    let atStep = 0;
    let bars = 0;
    for (const ch of order2) {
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
    const octave2 = c.oct[q.voice];
    const live = r || l;
    emit({
      voice: q.voice,
      degree: mute ? 0 : q.degree,
      octave: octave2,
      midi: pitchOfCard(mute ? 0 : q.degree, octave2, x.host),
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
var defOf = (id2) => core.params.find((q) => q.id === id2);
function defaultSong() {
  const p2 = {};
  for (const d of core.params) p2[d.id] = d.def;
  return { s: core.init(), p: p2, root: 2, scale: [0, 2, 3, 5, 7, 9, 10], cc: 0 };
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
  return [VERSION, ...IDS.map((id2) => Math.round(g.p[id2] * (id2 === "dyn" ? 1e3 : 1))), g.cc, g.root, g.scale.length, ...g.scale, ...encodeState(g.s)];
}
function decodeSong(a) {
  let i = 0;
  if (Number(a[i++]) !== VERSION) return null;
  const p2 = {};
  for (const d of core.params) p2[d.id] = d.def;
  for (const id2 of IDS) {
    const d = defOf(id2);
    p2[id2] = id2 === "dyn" ? whole(a[i++], 0, 1e3, 800) / 1e3 : whole(a[i++], d.labels ? 0 : d.min ?? 0, d.labels ? d.labels.length - 1 : d.max ?? 1, d.def);
  }
  const cc = whole(a[i++], 0, 1, 0);
  const root = whole(a[i++], 0, 11, 0);
  const n = Number(a[i++]);
  if (!(n >= 1 && n <= 12)) return null;
  const scale = [];
  for (let k = 0; k < n; k++) scale.push(whole(a[i++], 0, 11, 0));
  const s = decodeState(a, i);
  return s && { s, p: p2, root, scale: goodScale(scale), cc };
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
  let p2 = Math.round(m);
  while (p2 > 121) p2 -= 12;
  while (p2 < 6) p2 += 12;
  return p2;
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
function bankImage(scores, base) {
  const out = [[], [], [], [], [], []];
  let start = base + SELS;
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
  step(k, variant, sel, src) {
    this.sel = sel;
    const hands = this.g.p.hands > 0.5;
    if (!src) {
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
    const play = (step2, v, m) => {
      let n = NONE;
      const copy = { ...m };
      this.run(step2, v, this.sel, copy, (o) => void (n = entryOf(o, this.compiled(this.sel).N, this.mix)));
      out.push({ k: step2, variant: v, n });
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

// devices/riffle/js/src/table_max.ts
var PIECE = 4096;
var Table = class {
  constructor(g, mix2) {
    this.buf = null;
    this.bank = 0;
    this.epoch = 0;
    this.zeros = new Array(OV_STEPS * 4).fill(0);
    this.tracker = new Tracker(g, mix2);
  }
  bind(score, magnet) {
    this.buf = new Buffer(score);
    const m = new Buffer(magnet);
    const im = magnetImage();
    for (let i = 0; i < im.length; i += PIECE) m.poke(1, i, im.slice(i, i + PIECE));
  }
  /** build all five scores into the bank that is not in use, then switch to it */
  rebuild(g, mix2) {
    const cs = [];
    for (let i = 0; i < SELS; i++) cs.push(compileSel(g, i));
    this.tracker.update(g, mix2, cs);
    if (!this.buf) return;
    const scores = cs.map((c, i) => buildScore(g, i, mix2, c));
    this.bank = 1 - this.bank;
    const base = BANKS[this.bank];
    const im = bankImage(scores, base);
    for (let c = 0; c < im.length; c++) this.buf.poke(c + 1, base, im[c]);
    this.clear();
    this.ahead(0);
    this.buf.poke(1, 0, base);
  }
  clear() {
    if (this.buf) this.buf.poke(7, OVERLAY, this.zeros);
  }
  ahead(variant) {
    if (!this.buf) return;
    for (const o of this.tracker.ahead(variant)) {
      const f = ovFrame(o.k, o.variant);
      this.buf.poke(7, f, 0);
      for (let c = 0; c < 6; c++) this.buf.poke(c + 1, f, o.n[c]);
      this.buf.poke(8, f, this.epoch);
      this.buf.poke(7, f, tagOf(o.k, this.tracker.sel));
    }
  }
  /** the player has played a step; returns the hand */
  step(k, variant, sel, epoch, src) {
    this.epoch = epoch;
    const h = this.tracker.step(k, variant, sel, src);
    this.ahead(variant);
    return h;
  }
  choose(sel) {
    if (this.tracker.sel === sel) return;
    this.tracker.sel = sel;
    this.ahead(0);
  }
};

// devices/riffle/js/src/riffle_main.ts
inlets = 1;
outlets = 4;
var song = defaultSong();
var id = 1 + Math.floor(Math.random() * 2e9);
var octave = 0;
var outMode = 2;
var rev = 1 + Math.floor(Math.random() * 1e9);
var NEW = 3;
var AFTER = 7;
var lead = 0;
var since = 0;
var taken = 0;
var quiet = 0;
var patience = NEW;
var beats = 0;
var isPlaying = 0;
var recorded = false;
var loaded = false;
var sentState = "";
var storeDict = new Dict();
var expectEcho = false;
var group = 0;
var mix = () => ({ ...ALL, octave, cc: song.cc });
var table = new Table(song, mix());
var due = false;
var task = new Task(function() {
  due = false;
  table.rebuild(snapshot(), mix());
  sendPattern();
});
function snapshot() {
  return { ...song, p: { ...song.p }, scale: song.scale.slice(), s: structured(song.s) };
}
function structured(v) {
  return JSON.parse(JSON.stringify(v));
}
function changed() {
  outlet(0, "song", ...encodeSong(song));
  if (due) return;
  due = true;
  task.schedule(30);
}
function sendPattern() {
  rev = rev % 2e9 + 1;
  if (lead) outlet(1, "pat", rev, ...encodeSong(song));
}
function store() {
  const s = encodeState(song.s);
  if (s.join(" ") === sentState) return;
  sentState = s.join(" ");
  storeDict.parse(JSON.stringify({ state: s }));
  expectEcho = true;
  outlet(3, "dictionary", storeDict.name);
  expectEcho = false;
}
function restore(name) {
  const d = new Dict(name);
  const raw = d.get("state");
  if (raw === null || raw === void 0) return false;
  const s = decodeState(Array.isArray(raw) ? raw : [raw]);
  if (!s) return false;
  song.s = s;
  sentState = encodeState(s).join(" ");
  menus();
  return true;
}
function buffers(score, magnet, dict) {
  table.bind(String(score), String(magnet));
  if (dict && !loaded) restore(String(dict));
}
var api = null;
var api2 = null;
function ready() {
  const first = !loaded;
  loaded = true;
  menus();
  changed();
  if (first) {
    outlet(0, "group", group, 0);
    beat.repeat();
  }
  askLive();
}
function askLive() {
  if (api && api2) return;
  try {
    api = new LiveAPI(function(a) {
      if (a && String(a[0]) === "root_note") rootNote(Number(a[1]));
    }, "live_set");
    api.property = "root_note";
    api2 = new LiveAPI(function(a) {
      if (a && String(a[0]) === "scale_intervals") scaleSteps(Array.from(a).slice(1));
    }, "live_set");
    api2.property = "scale_intervals";
    rootNote(Number(api.get("root_note")));
    const steps = api2.get("scale_intervals");
    if (steps && steps.length) scaleSteps(Array.from(steps));
  } catch (e) {
    post("Riffle: Live's scale could not be read\n");
  }
}
function rootNote(n) {
  if (!Number.isFinite(n)) return;
  const r = (Math.round(n) % 12 + 12) % 12;
  if (r === song.root) return;
  song.root = r;
  changed();
}
function scaleSteps(a) {
  const s = goodScale(a);
  if (s.join() === song.scale.join()) return;
  song.scale = s;
  changed();
}
function notifydeleted() {
  outlet(1, "bye");
  beat.cancel();
  task.cancel();
}
function p(name, v) {
  const x = Number(v);
  if (!Number.isFinite(x)) return;
  const n = String(name);
  if (n === "out") {
    outMode = Math.round(x);
    return;
  }
  if (n === "group") {
    group = Math.round(x);
    taken = 0;
    quiet = 0;
    patience = NEW;
    setLead(0);
    outlet(0, "group", group, 0);
    return;
  }
  if (n === "octave") octave = Math.round(x);
  else if (n === "cc") song.cc = x > 0.5 ? 1 : 0;
  else if (n === "dyn") song.p.dyn = Math.round(x * 10) / 1e3;
  else if (IDS.indexOf(n) >= 0) {
    if (n === "hands" && song.p.hands > 0.5 && x < 0.5) finishRecording();
    song.p[n] = Math.round(x);
    if (n === "line") menus();
  } else return;
  if (loaded) changed();
}
function step(k, keys, sel, epoch, src) {
  const hand = table.step(k, keys, sel, epoch, src);
  const t = table.tracker;
  if (song.p.hands > 0.5 && isPlaying) {
    const a = at(t.compiled(sel), k);
    if (a.si === 0) finishRecording();
    const ch = hand > 0 ? "/" : hand < 0 ? "\\" : "-";
    const line = song.s.lines[a.part.line];
    if (line.steps[a.i] !== ch) {
      line.steps = put(line.steps, a.i, ch);
      recorded = true;
      changed();
    }
  }
  const dev = t.deviation();
  if (keys || dev || song.p.hands > 0.5) {
    if (lead) outlet(1, "mem", t.mem.k, t.mem.u, t.mem.d, t.mem.hand);
    outlet(0, "mem", t.mem.k, t.mem.u, t.mem.d);
    told = true;
  } else if (told) {
    outlet(0, "mem", -1, 0, 0);
    told = false;
  }
}
var told = false;
function choice(sel) {
  table.choose(Math.round(sel));
  outlet(0, "choice", Math.round(sel));
}
function playing(v) {
  isPlaying = Number(v) > 0 ? 1 : 0;
  if (!isPlaying) finishRecording();
}
function finishRecording() {
  if (!recorded) return;
  recorded = false;
  store();
}
function edit(done, ...list) {
  if (!loaded) return;
  if (list.length) {
    const s = decodeState(list);
    if (!s) return;
    song.s = s;
    changed();
    menus();
  }
  if (Number(done) > 0) store();
}
function show(entry) {
  outlet(0, "show", Math.round(entry));
}
function order() {
  if (!loaded) return;
  outlet(2, "set", "line", 0);
}
function slot(place, item) {
  const i = Math.round(place);
  const n = Math.round(item);
  if (!loaded || n === listed(i)) return;
  if (song.p.line > 0) {
    if (i === 0 && n < 4) outlet(2, "set", "line", n + 1);
    else menus();
    return;
  }
  const f = song.s.form.split("");
  if (n < 4) f[Math.min(i, f.length)] = LINES[n];
  else if (f.length > 1 && i < f.length) f.splice(i, 1);
  song.s = { ...song.s, form: f.join("") };
  changed();
  menus();
  store();
}
function menus() {
  for (let i = 0; i < 4; i++) outlet(2, "menu", i, listed(i));
}
function listed(i) {
  const ch = song.p.line > 0 ? i ? "" : LINES[song.p.line - 1] : song.s.form[i] ?? "";
  return ch ? LINES.indexOf(ch) : 4;
}
function scene(n) {
  if (!loaded) return;
  const names = Object.keys(core.scenes);
  const i = Math.round(n) - 1;
  if (i < 0 || i > names.length) return;
  const sc = i ? core.scenes[names[i - 1]] : null;
  song.s = structured(sc && sc.state ? sc.state : core.init());
  for (const d of core.params) {
    if (IDS.indexOf(d.id) < 0) continue;
    const v = sc && sc.params && d.id in sc.params ? sc.params[d.id] : d.def;
    outlet(2, "set", d.id, d.id === "dyn" ? v * 100 : v);
  }
  outlet(2, "set", "octave", sc && sc.host.scaleName === "Chromatic" ? -1 : 0);
  outlet(2, "menu", 4, 0);
  changed();
  menus();
  store();
}
function dictionary(name) {
  if (expectEcho) return;
  if (restore(String(name))) changed();
}
var beat = new Task(function() {
  beats++;
  if (lead) {
    if (beats % 2 === 0) heartbeat();
  } else if (++quiet >= patience) {
    since = Date.now();
    setTaken(0);
    setLead(1);
    sendPattern();
    outlet(2, "again");
    heartbeat();
  }
});
beat.interval = 500;
function heartbeat() {
  outlet(1, "hb", id, Math.floor(since / 1e3), since % 1e3, rev);
}
function ask() {
  if (!lead || !loaded) return;
  outlet(1, "pat", rev, ...encodeSong(song));
  outlet(2, "again");
}
function hb(other, s, ms) {
  if (Number(other) === id) return;
  if (lead) {
    const it = Number(s) * 1e3 + Number(ms);
    const itStays = it !== since ? it < since : Number(other) > id;
    if (!itStays) return heartbeat();
    setLead(0);
  }
  quiet = 0;
  patience = AFTER;
  setTaken(1);
}
function setTaken(v) {
  if (v === taken) return;
  taken = v;
  outlet(0, "group", group, v);
}
function setLead(v) {
  if (v === lead) return;
  lead = v;
  outlet(2, "lead", v);
}
