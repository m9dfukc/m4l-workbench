// GENERATED from devices/stringline/js/src/stringline_face.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh stringline.

// devices/stringline/js/src/music_model.ts
var SCALE_NAMES = [
  "Major",
  "Minor",
  "Dorian",
  "Mixolydian",
  "Lydian",
  "Phrygian",
  "Locrian",
  "Whole Tone",
  "Minor Blues",
  "Minor Pentatonic",
  "Major Pentatonic",
  "Harmonic Minor",
  "Melodic Minor",
  "Hirajoshi",
  "In-Sen",
  "Iwato",
  "Kumoi",
  "Pelog Selisir",
  "Chromatic"
];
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
function noteName(midi) {
  const m = Math.round(midi);
  return NOTE_NAMES[(m % 12 + 12) % 12] + (Math.floor(m / 12) - 2);
}
function cleanScale(list) {
  const s = [...new Set(list.map((x) => Math.round(x)).filter((x) => x >= 0 && x < 12))].sort((a, b) => a - b);
  return s.length >= 2 && s[0] === 0 ? s : SCALES.Major;
}

// devices/stringline/js/src/plan_model.ts
var ROWS = 8;
var TRAINS = 8;
var PARTS = 4;
var isUp = (i) => i % 2 === 1;
function toNext(p2, k) {
  const a = (k % p2.H + p2.H) % p2.H;
  for (const q of p2.arrivals) if (q > a) return q - a;
  return p2.arrivals.length ? p2.arrivals[0] + p2.H - a : p2.H;
}
var periodOf = (trains) => {
  for (const p2 of [1, 2]) {
    let same = true;
    for (const t of trains) for (let d = 0; d < PARTS; d++) if ((t.parts >> d & 1) !== (t.parts >> d % p2 & 1)) same = false;
    if (same) return p2;
  }
  return PARTS;
};
function routeOf(t, up, st) {
  const lo = Math.min(t.from, t.to);
  const hi = Math.max(t.from, t.to);
  const r = [];
  for (let i = 0; i < st.length; i++) if (st[i] >= lo && st[i] <= hi) r.push(i);
  if (!up) r.reverse();
  return r.length < 2 ? [] : r;
}
function makePlan(inp) {
  const { trains, order, stations, L } = inp;
  const parts = periodOf(trains);
  const H = parts * L;
  const st = [];
  for (let r = 0; r < ROWS; r++) if (stations[r].tracks > 0) st.push(r);
  const nSec = Math.max(0, st.length - 1);
  const tracks = st.map((r) => stations[r].tracks);
  const grid = () => new Int16Array(H).fill(-1);
  const secOcc = Array.from({ length: nSec }, grid);
  const trkOcc = st.map(() => [grid(), grid()]);
  const slot = grid();
  const voice = Array.from({ length: TRAINS }, grid);
  const w = (t) => (t % H + H) % H;
  const free = (a, t0, t1) => {
    for (let t = t0; t < t1; t++) if (a[w(t)] >= 0) return false;
    return true;
  };
  const fill = (a, t0, t1, id) => {
    for (let t = t0; t < t1; t++) a[w(t)] = id;
  };
  const insts = [];
  const lost = [];
  for (const ti of order) {
    const tr = trains[ti];
    const up = isUp(ti);
    const route = routeOf(tr, up, st);
    for (let part = 0; part < parts; part++) {
      if (!(tr.parts >> part & 1)) continue;
      const id = insts.length;
      let done = null;
      const base2 = part * L + tr.start % L;
      for (let shift = 0; route.length && !done && shift < L / 2; shift++) {
        const t0 = base2 + shift;
        const min0 = Math.max(1, tr.stops[st[route[0]]]);
        if (slot[w(t0)] >= 0 || !free(voice[ti], t0, t0 + min0)) continue;
        for (let n = route.length - 1; n >= 1 && !done; n--) {
          const nodes = solve(ti, route.slice(0, n + 1), t0, min0);
          if (nodes) done = { id, train: ti, part, shift, cut: n < route.length - 1, nodes };
        }
      }
      if (!done) {
        lost.push([ti, part]);
        continue;
      }
      insts.push(done);
      const N = done.nodes;
      fill(voice[ti], N[0].arr, N[N.length - 1].dep, id);
      for (let q = 0; q < N.length; q++) {
        const acq = q ? N[q - 1].dep : N[q].arr;
        fill(trkOcc[N[q].st][N[q].track], acq, N[q].dep, id);
        if (q + 1 < N.length) fill(secOcc[Math.min(N[q].st, N[q + 1].st)], N[q].dep, N[q + 1].arr, id);
        if (N[q].halt) slot[w(N[q].arr)] = id;
      }
    }
  }
  function solve(ti, route, t0, min0) {
    const tr = trains[ti];
    const n = route.length - 1;
    const last = t0 + L - 1;
    const W = L + 2;
    const memo = new Int32Array(n * W * 2).fill(-1);
    const INF = 1 << 28;
    const own = route.map((s, i) => i === 0 || i === n || tr.stops[st[s]] > 0);
    const min = route.map((s, i) => own[i] ? Math.max(1, tr.stops[st[s]]) : 1);
    const sec = route.slice(0, n).map((s, i) => Math.min(s, route[i + 1]));
    const len = route.slice(0, n).map((s, i) => Math.abs(st[route[i + 1]] - st[s]) * tr.pace);
    const V = voice[ti];
    const run = (i, k, t) => {
      let tt = t;
      for (let m = i; m < k; m++) {
        const e = tt + len[m];
        if (e > last || !free(secOcc[sec[m]], tt, e)) return -1;
        if (m + 1 < k && freeTrack(route[m + 1], tt, e) < 0) return -1;
        tt = e;
      }
      return slot[w(tt)] < 0 ? tt : -1;
    };
    const freeTrack = (s, a, b) => {
      for (let j = 0; j < tracks[s]; j++) if (free(trkOcc[s][j], a, b)) return j;
      return -1;
    };
    const nextOwn = (i) => {
      let k = i + 1;
      while (!own[k]) k++;
      return k;
    };
    const goCost = (i, k, t, j) => {
      const a = run(i, k, t);
      if (a < 0) return INF;
      const enter = a - len[k - 1];
      if (j >= tracks[route[k]] || !free(trkOcc[route[k]][j], enter, a + min[k]) || a + min[k] > last || !free(V, t, a + min[k])) return INF;
      const extra = own[k] ? 0 : 1;
      if (k === n) return a * 64 + extra;
      const c = ctg(k, a + min[k], j);
      return c >= INF ? INF : c + extra;
    };
    const ctg = (i, t, j) => {
      if (t > last) return INF;
      const key = (i * W + (t - t0)) * 2 + j;
      if (memo[key] >= 0) return memo[key];
      let best = INF;
      for (let k = nextOwn(i); k > i; k--) for (let g = 0; g < 2; g++) best = Math.min(best, goCost(i, k, t, g));
      if (trkOcc[route[i]][j][w(t)] < 0 && V[w(t)] < 0) best = Math.min(best, ctg(i, t + 1, j));
      return memo[key] = best;
    };
    for (let j0 = 0; j0 < tracks[route[0]]; j0++) {
      let note3 = function(nd, i0, at) {
        const k = nextOwn(i0);
        let tt = at;
        const set = (id, why) => {
          nd.waitFor = id >= 0 ? insts[id].train : -1;
          nd.why = why;
        };
        const first = (a, x, y) => {
          for (let q = x; q < y; q++) if (a[w(q)] >= 0) return a[w(q)];
          return -1;
        };
        for (let m = i0; m < k; m++) {
          const e = tt + len[m];
          const o = first(secOcc[sec[m]], tt, e);
          if (o >= 0) return set(o, m === i0 ? "section" : "later");
          const s = route[m + 1];
          if (freeTrack(s, tt, e + (m + 1 === k ? min[k] : 0)) < 0) return set(first(trkOcc[s][0], tt, e + min[m + 1]), "track");
          tt = e;
        }
        if (slot[w(tt)] >= 0) return set(slot[w(tt)], "slot");
        set(-1, "ahead");
      };
      var note2 = note3;
      if (!free(trkOcc[route[0]][j0], t0, t0 + min0)) continue;
      const want = ctg(0, t0 + min0, j0);
      if (want >= INF) continue;
      const mk = (i2, track, arr, dep, halt, run2) => ({ st: route[i2], row: st[route[i2]], track, arr, dep, halt, own: own[i2], min: min[i2], run: run2, waitFor: -1, why: "" });
      const nodes = [mk(0, j0, t0, 0, true, 0)];
      let i = 0;
      let t = t0 + min0;
      let j = j0;
      let cost = want;
      for (; ; ) {
        let k = nextOwn(i);
        let g = 0;
        let hit = -1;
        for (; k > i && hit < 0; k--)
          for (g = 0; g < 2; g++)
            if (goCost(i, k, t, g) === cost) {
              hit = k;
              break;
            }
        if (hit < 0) {
          note3(nodes[nodes.length - 1], i, t);
          t++;
          continue;
        }
        nodes[nodes.length - 1].dep = t;
        let tt = t;
        for (let m = i; m < hit; m++) {
          const e = tt + len[m];
          const s = route[m + 1];
          const far = Math.abs(st[s] - st[route[i]]);
          if (m + 1 < hit) nodes.push(mk(m + 1, freeTrack(s, tt, e), e, e, false, far));
          else nodes.push(mk(m + 1, g, e, e + min[m + 1], true, far));
          tt = e;
        }
        cost -= own[hit] ? 0 : 1;
        i = hit;
        j = g;
        t = tt + min[hit];
        if (i === n) return nodes;
      }
    }
    return null;
  }
  for (const it of insts) {
    const o = Math.floor(it.nodes[0].arr / H) * H;
    if (o) for (const n of it.nodes) {
      n.arr -= o;
      n.dep -= o;
    }
  }
  const uses = Array.from({ length: nSec + 2 * st.length }, () => []);
  for (const it of insts)
    for (let q = 0; q < it.nodes.length; q++) {
      const a = it.nodes[q];
      const b = it.nodes[q + 1];
      const acq = q ? it.nodes[q - 1].dep : a.arr;
      const put = (r, x, y) => uses[r].push({ inst: it.id, node: q, acq: w(x), rel: w(x) + (y - x) });
      put(nSec + 2 * a.st + a.track, acq, a.dep);
      if (b) put(Math.min(a.st, b.st), a.dep, b.arr);
    }
  const secPos = insts.map((it) => it.nodes.map(() => -1));
  const trkPos = insts.map((it) => it.nodes.map(() => -1));
  uses.forEach((u, r) => {
    u.sort((a, b) => a.acq - b.acq);
    u.forEach((e, i) => (r < nSec ? secPos : trkPos)[e.inst][e.node] = i);
  });
  const byTrain = Array.from({ length: TRAINS }, (_, ti) => insts.filter((it) => it.train === ti).sort((a, b) => a.nodes[0].arr - b.nodes[0].arr).map((it) => it.id));
  const arrivals = insts.flatMap((it) => it.nodes.filter((n) => n.halt).map((n) => w(n.arr))).sort((a, b) => a - b);
  return { L, parts, H, st, nSec, insts, byTrain, uses, secPos, trkPos, lost, order: order.slice(), arrivals };
}
function faults(p2) {
  const bad = [];
  const w = (t) => (t % p2.H + p2.H) % p2.H;
  const claim = (name) => {
    const m = /* @__PURE__ */ new Map();
    return (t0, t1, id) => {
      for (let t = t0; t < t1; t++) {
        if (m.has(w(t))) bad.push(`${name} at step ${w(t)}: runs ${m.get(w(t))} and ${id}`);
        m.set(w(t), id);
      }
    };
  };
  const sec = Array.from({ length: p2.nSec }, (_, i) => claim("section " + i));
  const trk = p2.st.flatMap((_, i) => [claim(`station ${i} track 0`), claim(`station ${i} track 1`)]);
  const voice = Array.from({ length: TRAINS }, (_, i) => claim("train " + (i + 1)));
  const slot = claim("arrivals");
  for (const it of p2.insts) {
    const N = it.nodes;
    voice[it.train](N[0].arr, N[N.length - 1].dep, it.id);
    N.forEach((n, q) => {
      if (n.halt) slot(n.arr, n.arr + 1, it.id);
      if (n.halt && n.dep - n.arr < n.min) bad.push(`run ${it.id} stands too short`);
      trk[2 * n.st + n.track](q ? N[q - 1].dep : n.arr, n.dep, it.id);
      const b = N[q + 1];
      if (b) sec[Math.min(n.st, b.st)](n.dep, b.arr, it.id);
    });
  }
  return bad;
}

// devices/stringline/js/src/core_model.ts
var LOOP_STEPS = [16, 32, 64];
var GRIDS = [0.5, 0.25, 0.125];
function pitches(s, host2) {
  const own = s.stations.map((r) => degreeToMidi(r.deg, 0, host2));
  const pcs = [...new Set(host2.held.map((m2) => (m2 % 12 + 12) % 12))];
  if (!pcs.length) return own;
  const out = [];
  let m = Math.max(BASE_MIDI - 12, Math.min(...own) - 2);
  while (out.length < ROWS) {
    if (pcs.indexOf(m % 12) >= 0) out.push(m);
    m++;
  }
  return out;
}
var VELOCITY = [0.42, 0.68, 1];
var velStep = (run) => run <= 1 ? 0 : run <= 2 ? 1 : 2;
var velocity = (run) => VELOCITY[velStep(run)];
var cacheKey = "";
var cachePlan = null;
function planOf(s, L) {
  const key = JSON.stringify([s.trains.map((t) => [t.start, t.from, t.to, t.pace, t.parts, t.stops]), s.order, s.stations.map((x) => x.tracks), L]);
  if (key !== cacheKey || !cachePlan) {
    cacheKey = key;
    cachePlan = makePlan({ trains: s.trains, order: s.order, stations: s.stations, L });
  }
  return cachePlan;
}
function compileLine(s, L, host2) {
  return { plan: planOf(s, L), trains: s.trains, holds: s.holds, midi: pitches(s, host2), keys: host2.held.length > 0, stations: s.stations };
}

// devices/stringline/js/src/ops_model.ts
var NEXT = -2;
var SHORT = 2;
var newSim = () => ({ plan: null, k: -1, tr: [], ptr: [], cyc: [], busy: [], skip: /* @__PURE__ */ new Set(), booked: /* @__PURE__ */ new Map(), cancelled: 0, sick: 0, knob: 0, live: [], last: -1 });
function cloneSim(s) {
  return { plan: s.plan, k: s.k, tr: s.tr.map((t) => ({ ...t })), ptr: s.ptr.slice(), cyc: s.cyc.slice(), busy: s.busy.slice(), skip: new Set(s.skip), booked: new Map(s.booked), cancelled: s.cancelled, sick: s.sick, knob: s.knob, live: s.live.map((h) => ({ ...h })), last: s.last };
}
function sync(s, p2, k) {
  s.plan = p2;
  s.k = k - 1;
  s.skip.clear();
  s.booked.clear();
  s.cancelled = 0;
  s.sick = 0;
  const c0 = Math.floor(k / p2.H);
  const at = k - c0 * p2.H;
  s.ptr = p2.uses.map(() => 0);
  s.cyc = p2.uses.map(() => c0);
  s.busy = p2.uses.map(() => false);
  p2.uses.forEach((u, r) => {
    if (!u.length) return;
    let next = u.findIndex((e) => e.acq >= at);
    if (next < 0) next = u.length;
    const prev = next > 0 ? next - 1 : u.length - 1;
    const rel = next > 0 ? u[prev].rel : u[prev].rel - p2.H;
    const set = (i, c) => {
      s.ptr[r] = i;
      s.cyc[r] = c;
    };
    if (rel >= at && (next > 0 ? u[prev].acq < at : true)) {
      s.busy[r] = true;
      set(prev, next > 0 ? c0 : c0 - 1);
    } else if (next === u.length) set(0, c0 + 1);
    else set(next, c0);
  });
  s.tr = [];
  for (let i = 0; i < TRAINS; i++) {
    const t = { mode: 0, inst: -1, base: 0, q: 0, end: 0, door: 0, gate: 0, run: 0, book: -1, nextI: 0, nextC: c0, leftRow: -1, leftAt: 0 };
    s.tr.push(t);
    const list = p2.byTrain[i];
    if (!list.length) continue;
    let n = list.findIndex((id) => p2.insts[id].nodes[0].arr >= at);
    if (n < 0) {
      n = 0;
      t.nextC = c0 + 1;
    }
    t.nextI = n;
    const pi = n > 0 ? n - 1 : list.length - 1;
    const base2 = (n > 0 ? t.nextC : t.nextC - 1) * p2.H;
    const N = p2.insts[list[pi]].nodes;
    if (base2 + N[0].arr >= k || base2 + N[N.length - 1].dep < k) continue;
    t.inst = list[pi];
    t.base = base2;
    let q = 0;
    while (q < N.length - 1 && base2 + N[q].dep < k) q++;
    if (base2 + N[q].arr < k) {
      t.mode = 1;
      t.q = q;
      t.door = base2 + N[q].arr;
      t.gate = base2 + N[q].dep;
      t.run = 0;
    } else {
      t.mode = 2;
      t.q = q;
      t.end = base2 + N[q].arr;
      let h = q;
      while (!N[h].halt) h++;
      t.book = base2 + N[h].arr;
      s.booked.set(t.book, i);
      let a = q - 1;
      while (!N[a].halt) a--;
      t.run = Math.abs(N[q - 1].row - N[a].row);
      t.leftRow = N[a].row;
      t.leftAt = base2 + N[a].dep;
    }
  }
}
function nextToLeave(s, p2, k) {
  let best = -1;
  let at = 1 << 28;
  for (const i of p2.order) {
    const t = s.tr[i];
    if (!t || s.live.some((h) => h.train === i || h.train === -1)) continue;
    const list = p2.byTrain[i];
    let e = 1 << 28;
    const N = t.mode ? p2.insts[t.inst].nodes : null;
    if (N && t.mode === 1 && t.q < N.length - 1) e = Math.max(k, t.door + 1, t.base + N[t.q].dep);
    else if (N && t.mode === 2 && !N[t.q].halt) e = t.end;
    else if (N && t.mode === 2 && t.q < N.length - 1) e = Math.max(t.end + 1, t.base + N[t.q].dep);
    else if (list.length) e = t.nextC * p2.H + p2.insts[list[t.nextI]].nodes[0].dep;
    if (e < at && e >= k) {
      at = e;
      best = i;
    }
  }
  return best;
}
function press(s, p2, train2, n, k, until = -1) {
  if (s.plan !== p2 || s.k !== k - 1) sync(s, p2, k);
  const i = train2 === NEXT ? nextToLeave(s, p2, k) : train2;
  if (i === NEXT || train2 === NEXT && i < 0) return;
  s.live.push({ train: i, from: k, n, up: -1, caught: -1, end: -1, until });
}
function letGo(h, k) {
  h.up = k;
  if (h.n === 0 && h.caught >= 0) h.end = Math.max(k, h.caught + SHORT);
}
function knob(s, p2, value, n, k) {
  if (value === s.knob) return;
  for (const h of s.live) if (h.up < 0 && h.until < 0) letGo(h, k);
  s.knob = value;
  if (value > 0) press(s, p2, value > TRAINS + 1 ? -1 : value === 1 ? NEXT : value - 2, n, k);
}
function advance(s, p2, written2, pace, k, out, oneVoice = false) {
  if (s.plan !== p2 || s.k !== k - 1) sync(s, p2, k);
  for (const h of written2) if (h.from === k) press(s, p2, h.train, 0, k, h.to);
  for (const h of s.live) if (h.until === k && h.up < 0) letGo(h, k);
  s.k = k;
  s.live = s.live.filter((h) => (h.end < 0 || h.end > k) && (h.caught >= 0 || k < h.from + 2 * p2.L));
  const held2 = (i) => s.live.some((h) => (h.train < 0 || h.train === i) && k >= h.from && (h.end < 0 || k < h.end));
  const caught = (i) => {
    for (const h of s.live)
      if ((h.train < 0 || h.train === i) && h.caught < 0) {
        h.caught = k;
        if (h.n > 0) h.end = k + h.n;
        else if (h.up >= 0) h.end = Math.max(h.up, k + SHORT);
      }
  };
  const trkRes = (n) => p2.nSec + 2 * n.st + n.track;
  const key = (inst, c) => inst * 4096 + c;
  const skipOn = (r) => {
    const u = p2.uses[r];
    for (let guard = 0; guard < 4096 && s.skip.size && s.skip.has(key(u[s.ptr[r]].inst, instCycle(r, s.ptr[r], s.cyc[r]))); guard++) next(r);
  };
  const instCycle = (r, i, c) => {
    const e = p2.uses[r][i];
    const n = p2.insts[e.inst].nodes[e.node];
    const real = r < p2.nSec ? n.dep : e.node ? p2.insts[e.inst].nodes[e.node - 1].dep : n.arr;
    return c - Math.floor(real / p2.H);
  };
  const next = (r) => {
    if (++s.ptr[r] >= p2.uses[r].length) {
      s.ptr[r] = 0;
      s.cyc[r]++;
    }
  };
  const may = (r, pos, inst, base2) => {
    skipOn(r);
    return !s.busy[r] && s.ptr[r] === pos && instCycle(r, pos, s.cyc[r]) * p2.H === base2;
  };
  const release = (r) => {
    s.busy[r] = false;
    next(r);
  };
  const nodesOf = (t) => p2.insts[t.inst].nodes;
  const freeStep = (from) => {
    let x = from;
    while (s.booked.has(x)) x++;
    return x;
  };
  const unbook = (t) => {
    if (t.book >= 0) s.booked.delete(t.book);
    t.book = -1;
  };
  const stand = (i, t, forced) => {
    t.mode = 1;
    if (forced) {
      unbook(t);
      t.door = freeStep(k);
      s.booked.set(t.door, i);
    } else t.door = k;
    t.book = -1;
    t.gate = -1;
  };
  const open = (t) => {
    const N = nodesOf(t);
    const a = N[t.q];
    const b = N[t.q + 1];
    const sec = Math.min(a.st, b.st);
    return may(sec, p2.secPos[t.inst][t.q], t.inst, t.base) && may(trkRes(b), p2.trkPos[t.inst][t.q + 1], t.inst, t.base);
  };
  const enter = (i, t) => {
    const N = nodesOf(t);
    const a = N[t.q];
    const b = N[t.q + 1];
    s.busy[Math.min(a.st, b.st)] = true;
    s.busy[trkRes(b)] = true;
    release(trkRes(a));
    t.mode = 2;
    t.q++;
    t.end = k + runTime(t, t.q - 1, k);
  };
  const runTime = (t, q, x) => {
    const N = nodesOf(t);
    const late = Math.max(0, x - t.base - N[q].dep);
    return Math.max(Math.abs(N[q + 1].row - N[q].row), N[q + 1].arr - N[q].dep - late);
  };
  const arrivalFrom = (t) => {
    const N = nodesOf(t);
    let x = k;
    for (let q = t.q; ; q++) {
      x += runTime(t, q, x);
      if (N[q + 1].halt) return x;
    }
  };
  const edge = [];
  for (const i of p2.order) {
    const t = s.tr[i];
    if (t.mode !== 2 || t.end !== k) continue;
    const N = nodesOf(t);
    release(Math.min(N[t.q - 1].st, N[t.q].st));
    t.run += Math.abs(N[t.q].row - N[t.q - 1].row);
    edge.push(i);
  }
  for (const i of edge.slice()) {
    const t = s.tr[i];
    const halt = nodesOf(t)[t.q].halt;
    if (!halt && !held2(i)) continue;
    if (!halt) caught(i);
    stand(i, t, !halt);
    edge.splice(edge.indexOf(i), 1);
  }
  const done = /* @__PURE__ */ new Set();
  for (let again = true; again; ) {
    again = false;
    for (const i of p2.order) {
      const t = s.tr[i];
      if (done.has(i)) continue;
      if (edge.indexOf(i) >= 0) {
        if (!open(t)) continue;
        enter(i, t);
        edge.splice(edge.indexOf(i), 1);
        done.add(i);
        again = true;
      } else if (t.mode === 1) {
        const N = nodesOf(t);
        const n = N[t.q];
        if (k < t.door + 1 || k < t.base + n.dep) continue;
        if (t.q === N.length - 1) {
          if (held2(i)) {
            caught(i);
            continue;
          }
          release(trkRes(n));
          t.mode = 0;
          t.inst = -1;
          done.add(i);
          again = true;
          continue;
        }
        const a = arrivalFrom(t);
        if (s.booked.has(a) || !open(t)) continue;
        if (held2(i)) {
          caught(i);
          continue;
        }
        t.leftRow = n.row;
        t.leftAt = k;
        t.run = 0;
        enter(i, t);
        t.book = a;
        s.booked.set(a, i);
        done.add(i);
        again = true;
      }
    }
    for (const i of p2.order) {
      const t = s.tr[i];
      const list = p2.byTrain[i];
      if (t.mode !== 0 || !list.length) continue;
      const id = list[t.nextI];
      const base2 = t.nextC * p2.H;
      const due = base2 + p2.insts[id].nodes[0].arr;
      const forth = () => {
        if (++t.nextI >= list.length) {
          t.nextI = 0;
          t.nextC++;
        }
      };
      if (k < due) continue;
      const rank = p2.order.indexOf(i);
      if (k > due + p2.L / 2 || s.sick > 3 * p2.L || s.sick > 2 * p2.L && rank * 2 >= p2.order.length) {
        s.skip.add(key(id, t.nextC));
        s.cancelled++;
        forth();
        again = true;
        continue;
      }
      if (s.booked.has(k)) continue;
      const r = trkRes(p2.insts[id].nodes[0]);
      if (!may(r, p2.trkPos[id][0], id, base2)) continue;
      s.busy[r] = true;
      t.inst = id;
      t.base = base2;
      t.q = 0;
      t.run = 0;
      stand(i, t, false);
      s.booked.set(k, i);
      forth();
      done.add(i);
      again = true;
    }
  }
  for (const i of edge) stand(i, s.tr[i], true);
  let off2 = s.live.some((h) => h.caught >= 0);
  for (let i = 0; i < TRAINS; i++) {
    const t = s.tr[i];
    if (t.mode === 1) off2 || (off2 = t.door > t.base + nodesOf(t)[t.q].arr || k >= t.base + nodesOf(t)[t.q].dep);
    else if (t.mode === 2) off2 || (off2 = t.end > t.base + nodesOf(t)[t.q].arr);
    else if (p2.byTrain[i].length) off2 || (off2 = k >= t.nextC * p2.H + p2.insts[p2.byTrain[i][t.nextI]].nodes[0].arr);
  }
  for (let i = 0; i < TRAINS; i++) if (s.tr[i].mode === 1 && s.tr[i].door === k) s.last = i;
  for (let i = 0; i < TRAINS; i++) {
    const t = s.tr[i];
    if (t.mode !== 1 || k < t.door) continue;
    const n = nodesOf(t)[t.q];
    const planned2 = t.base + n.dep;
    const [pc, cars] = pace(i);
    if (k === t.door) {
      let len = Math.max(1, n.halt ? planned2 - k : 1);
      if (oneVoice) len = off2 ? 1 : Math.min(len, toNext(p2, k));
      t.gate = k + len;
      out({ step: k, train: i, row: n.row, len, tie: false, run: t.run, late: Math.max(0, k - (t.base + n.arr)), pace: pc, cars });
    } else if (k >= t.gate && (!oneVoice || s.last === i && k === t.gate)) {
      t.gate = k + 1;
      out({ step: k, train: i, row: n.row, len: 1, tie: true, run: t.run, late: Math.max(0, k + 1 - planned2), pace: pc, cars });
    }
  }
  s.booked.delete(k);
  if (!off2) s.sick = 0;
  else if (!s.live.some((h) => h.caught >= 0 && (h.end < 0 || k < h.end))) s.sick++;
  if (s.booked.size > 2 * TRAINS) {
    for (const x of [...s.booked.keys()]) if (x < k) s.booked.delete(x);
  }
}
function where(s, i, x) {
  const t = s.tr[i];
  if (!t || t.mode === 0) return null;
  const N = s.plan.insts[t.inst].nodes;
  if (t.mode === 1) return { row: N[t.q].row, stands: true };
  const a = N[t.q - 1].row;
  const b = N[t.q].row;
  const len = N[t.q].arr - N[t.q - 1].dep;
  const f = Math.min(1, Math.max(0, 1 - (t.end - x) / len));
  return { row: a + (b - a) * f, stands: false };
}

// devices/stringline/js/src/graph_model.ts
function neighbours(paths) {
  const all = paths.flatMap((p2) => p2.stands.map((s) => ({ s, t: p2.train })));
  for (const x of all) {
    x.s.lane = 0;
    x.s.cut = false;
    for (const y of all) {
      if (x.t === y.t || x.s.row !== y.s.row) continue;
      if (x.s.a < y.s.b && y.s.a < x.s.b) x.s.lane = x.s.a < y.s.a || x.s.a === y.s.a && x.t < y.t ? -1 : 1;
      if (y.s.a === x.s.b) x.s.cut = true;
    }
  }
}
function planned(p2, part, oneVoice = false) {
  const t0 = part % p2.parts * p2.L;
  const out = [];
  for (const it of p2.insts)
    for (const shift of [0, -p2.H, p2.H]) {
      const N = it.nodes;
      const o = shift - t0;
      if (N[0].arr + o >= p2.L || N[N.length - 1].dep + o <= 0) continue;
      const path = { train: it.train, inst: it, stands: [], passes: [], late: false, head: true, tail: true };
      N.forEach((n, q) => {
        const e = oneVoice ? Math.min(n.dep, n.arr + toNext(p2, n.arr)) : n.dep;
        if (n.halt) path.stands.push({ row: n.row, a: n.arr + o, b: n.dep + o, e: e + o, m: n.dep + o, node: q, lane: 0, cut: false });
        else path.passes.push({ row: n.row, at: n.arr + o, node: q });
      });
      out.push(path);
    }
  neighbours(out);
  return out;
}
var Mirror = class {
  constructor() {
    this.sim = newSim();
    this.ev = [];
    this.paths = null;
    this.plan = null;
    this.key = "";
  }
  /**
   * Real graph of the part that holds step k = the last step of `sim`; null when nothing in it is late.
   * `sim` and `ev` belong to the follower; ev = its events of the last two loops.
   */
  update(c, sim, ev, oneVoice = false) {
    const p2 = c.plan;
    const k = sim.k;
    this.ev = ev;
    const t0 = Math.floor(k / p2.L) * p2.L;
    const key = k + ":" + t0 + ":" + oneVoice + ":" + sim.live.length + ":" + sim.knob;
    if (this.sim === sim && this.plan === p2 && key === this.key) return this.paths;
    this.sim = sim;
    this.plan = p2;
    this.key = key;
    if (sim.plan !== p2 || k < 0) return this.paths = null;
    const any = sim.live.length > 0 || sim.sick > 0 || ev.some((e) => e.late > 0 && e.step + p2.L > t0);
    return this.paths = any ? this.build(c, this.forecast(), k, t0, oneVoice) : null;
  }
  /** holds that are set now, for the pads: value per train and for all: 0 free, 1 waits for its train, 2 holds it */
  pads() {
    const r = new Array(TRAINS + 1).fill(0);
    for (const h of this.sim.live) r[h.train < 0 ? TRAINS : h.train] = h.caught >= 0 ? 2 : 1;
    return r;
  }
  /** the train that Hold would catch if it were pressed now (in step k + 1) */
  target(p2, k) {
    return nextToLeave(this.at(p2, k), p2, k + 1);
  }
  at(p2, k) {
    if (this.sim.plan === p2 && this.sim.k === k) return this.sim;
    const s = newSim();
    sync(s, p2, k + 1);
    return s;
  }
  /** Graph of the part if train i (-1 = all) is held now for n steps. */
  preview(c, k, i, n, oneVoice = false) {
    const f = cloneSim(this.at(c.plan, k));
    press(f, c.plan, i, n, k + 1);
    return this.build(c, f, k, Math.floor(k / c.plan.L) * c.plan.L, oneVoice);
  }
  /** a copy in which every hand lets go now */
  forecast() {
    const f = cloneSim(this.sim);
    for (const h of f.live)
      if (h.n === 0 && h.up < 0) letGo(h, f.k + 1);
    return f;
  }
  build(c, f, k, t0, oneVoice) {
    const p2 = c.plan;
    const pace = (i) => [c.trains[i].pace, c.trains[i].cars];
    const ev = this.sim.plan === p2 && this.sim.k === k ? this.ev.slice() : [];
    for (let q = f.k + 1; q < t0 + 2 * p2.L; q++) advance(f, p2, [], pace, q, (e) => void ev.push(e));
    ev.sort((a, b) => a.step - b.step);
    const due = /* @__PURE__ */ new Map();
    for (const it of p2.insts) for (const n of it.nodes) if (n.halt) due.set([it.train, n.row, (n.arr % p2.H + p2.H) % p2.H].join(), n.dep - n.arr);
    const last = Array.from({ length: TRAINS }, () => null);
    const out = [];
    for (const e of ev) {
      let path = last[e.train];
      if (e.tie) {
        const s = path?.stands[path.stands.length - 1];
        if (s && s.row === e.row) s.b = Math.max(s.b, e.step + e.len - t0);
        continue;
      }
      if (!path || e.run === 0) {
        path = last[e.train] = { train: e.train, inst: null, stands: [], passes: [], late: false, head: e.run === 0, tail: true };
        out.push(path);
      }
      const a = e.step - t0;
      const plan = due.get([e.train, e.row, (e.step % p2.H + p2.H) % p2.H].join());
      path.stands.push({ row: e.row, a, b: a + e.len, e: a + e.len, m: plan === void 0 ? a : a + plan, node: -1, lane: 0, cut: false });
    }
    let any = false;
    const shown = out.filter((q) => q.stands[0].a < p2.L && q.stands[q.stands.length - 1].b > 0);
    const starts = out.flatMap((q) => q.stands.map((s) => s.a)).sort((a, b) => a - b);
    for (const q of shown)
      for (const s of q.stands) {
        s.m = Math.min(s.m, s.b);
        s.e = s.b;
        if (oneVoice) {
          for (const a of starts) if (a > s.a && a < s.e) s.e = a;
        }
        if (s.m < s.b && s.b > 0 && s.a < p2.L) q.late = any = true;
      }
    neighbours(shown);
    return any ? shown : null;
  }
};

// devices/stringline/js/src/kit_model.ts
var DARK = { dark: true, text: "#d2d2d2", label: "#b0b0b0", inactive: "#707070", sel: "#d6d6d6", selFg: "#1b1b1b", ink: "#ffffff", paper: "#000000" };
var LIGHT = { dark: false, text: "#111111", label: "#262626", inactive: "#606060", sel: "#1f1f1f", selFg: "#efefef", ink: "#000000", paper: "#ffffff" };
var clip = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x;
var wrap = (x, n) => x - n * Math.floor(x / n);
var px = Math.round;
var parse = (h) => parseInt(h.slice(1), 16);
var mixed = {};
function mixHex(a, b, t) {
  const key = a + b + t;
  const old = mixed[key];
  if (old) return old;
  const A = parse(a);
  const B = parse(b);
  const ch = (s) => px((A >> s & 255) + ((B >> s & 255) - (A >> s & 255)) * clip(t, 0, 1));
  return mixed[key] = "#" + (1 << 24 | ch(16) << 16 | ch(8) << 8 | ch(0)).toString(16).slice(1);
}
var SIZE = 9.5;
var Kit = class {
  constructor(g, t, inter) {
    this.zones = [];
    this.batch = [];
    this.color = "";
    this.widths = {};
    this.g = g;
    this.t = t;
    this.inter = inter;
  }
  begin(t) {
    this.t = t;
    this.zones = [];
    this.batch = [];
  }
  /** send the rectangles that wait; call it at the end of a picture */
  flush() {
    if (this.batch.length) this.g.fill(this.batch, this.color);
    this.batch = [];
  }
  mix(a, b, t) {
    return mixHex(a, b, t);
  }
  /** filled rectangle on whole pixels; neighbours of one colour go out as one path */
  rect(x, y, w, h, color) {
    const x0 = px(x);
    const y0 = px(y);
    const w1 = px(x + w) - x0;
    const h1 = px(y + h) - y0;
    if (w1 <= 0 || h1 <= 0) return;
    if (color !== this.color) {
      this.flush();
      this.color = color;
    }
    this.batch.push(x0, y0, w1, h1);
  }
  hline(x0, x1, y, color, w = 1) {
    this.rect(x0, px(y), x1 - x0, w, color);
  }
  vline(x, y0, y1, color, w = 1) {
    this.rect(px(x), y0, w, y1 - y0, color);
  }
  /** 1-px frame inside the box; its lines never overlap */
  frame(x, y, w, h, color) {
    this.hline(x, x + w, y, color);
    this.hline(x, x + w, y + h - 1, color);
    this.vline(x, y + 1, y + h - 1, color);
    this.vline(x + w - 1, y + 1, y + h - 1, color);
  }
  poly(a, color, w = 1) {
    this.flush();
    this.g.stroke(a, color, w);
  }
  measure(s, size = SIZE) {
    const key = size + s;
    const old = this.widths[key];
    return old !== void 0 ? old : this.widths[key] = this.g.measure(s, size);
  }
  /** One line of text; x is the left edge, centre or right edge, y the baseline; both land on whole pixels. */
  text(s, x, y, color = this.t.text, align = "left", size = SIZE) {
    this.flush();
    const w = align === "left" ? 0 : this.measure(s, size);
    this.g.text(s, px(align === "left" ? x : align === "center" ? x - w / 2 : x - w), px(y), color, size);
  }
  /** Make an area clickable. Later zones lie on top. Returns its state for drawing. */
  zone(z) {
    this.zones.push(z);
    return { hover: this.inter.hover === z.id, active: this.inter.active === z.id };
  }
  hit(x, y) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h) return z;
    }
    return null;
  }
};
var Pointer = class {
  constructor(kit2, face) {
    this.zone = null;
    this.last = { x: 0, y: 0 };
    this.from = { x: 0, y: 0 };
    this.lastDown = { t: -1e9, x: 0, y: 0 };
    this.isDown = false;
    /** the zone under the mouse, for the info text */
    this.over = null;
    this.kit = kit2;
    this.face = face;
  }
  ev(type, x, y, shift, cmd) {
    return { type, x, y, x0: this.from.x, y0: this.from.y, dx: x - this.last.x, dy: y - this.last.y, shift, cmd };
  }
  /** ms = time of the press */
  press(x, y, ms, shift = false, cmd = false) {
    const twice = ms - this.lastDown.t < 320 && Math.abs(x - this.lastDown.x) < 4 && Math.abs(y - this.lastDown.y) < 4;
    this.lastDown = { t: twice ? -1e9 : ms, x, y };
    this.isDown = true;
    this.from = { x, y };
    this.last = { x, y };
    const z = this.zone = this.kit.hit(x, y);
    const e = this.ev(twice ? "dbl" : "down", x, y, shift, cmd);
    if (z) {
      this.kit.inter.active = z.id;
      if (twice && z.dbl) z.dbl(e);
      else if (z.down) z.down(e);
    } else this.face(e);
  }
  move(x, y, shift = false, cmd = false) {
    const e = this.ev(this.isDown ? "drag" : "move", x, y, shift, cmd);
    if (this.isDown) {
      if (this.zone) this.zone.drag?.(e);
      else this.face(e);
    } else {
      const z = this.over = this.kit.hit(x, y);
      this.kit.inter.hover = z ? z.id : null;
      this.face(z ? this.ev("out", x, y, shift, cmd) : e);
    }
    this.last = { x, y };
  }
  release(x, y, shift = false, cmd = false) {
    if (!this.isDown) return;
    const e = this.ev("up", x, y, shift, cmd);
    const z = this.zone;
    this.isDown = false;
    this.zone = null;
    this.kit.inter.active = null;
    if (z) z.up?.(e);
    else this.face(e);
    this.last = { x, y };
  }
  out() {
    if (this.isDown) return;
    this.over = null;
    this.kit.inter.hover = null;
    this.face(this.ev("out", this.last.x, this.last.y, false, false));
  }
};

// devices/stringline/js/src/scenes_model.ts
var ALL = 15;
function train(start2, from, to, pace, cars, parts, stops) {
  return { start: start2, from, to, pace, cars, parts, stops: Array.from({ length: ROWS }, (_, r) => Number(stops[r] ?? ".") || 0) };
}
var off = (up) => train(0, up ? 0 : ROWS - 1, up ? ROWS - 1 : 0, 1, 2, 0, "2.1.1.12");
function line(degs, tracks, list, order, holds = []) {
  const trains = Array.from({ length: TRAINS }, (_, i) => list[i] ?? off(i % 2 === 1));
  const all = Array.from({ length: TRAINS }, (_, i) => i);
  const first = (order ?? all).filter((i) => i >= 0 && i < TRAINS);
  return {
    trains,
    order: [...first, ...all.filter((i) => first.indexOf(i) < 0)],
    stations: Array.from({ length: ROWS }, (_, r) => ({ deg: degs[r], tracks: Number(tracks[r]) })),
    holds
  };
}
var start = () => line(
  [4, 5, 6, 7, 8, 9, 11, 12],
  "22121212",
  [
    train(56, 6, 1, 1, 1, ALL, ".333.12."),
    train(47, 0, 7, 1, 2, ALL, "12.224.1"),
    train(10, 7, 1, 2, 3, ALL, ".1126.31"),
    train(16, 0, 6, 1, 1, ALL, "1122211."),
    train(44, 5, 3, 1, 2, 5, "...211.."),
    train(61, 3, 7, 2, 4, 10, "...2..45"),
    train(3, 7, 0, 1, 2, 10, "1.3.2..2"),
    train(58, 5, 7, 1, 1, 8, ".....113")
  ],
  [7, 4, 5, 2, 0, 3, 6, 1]
);
var scenes = {
  express: {
    note: "Express: fast trains, few stops, one voice",
    host: { bpm: 124, root: 9, scaleName: "Minor Pentatonic" },
    params: { steps: 2, decay: 0.6, tone: 0.62, strike: 0.55, voice: 1 },
    t: 9.4,
    state: line(
      [0, 1, 3, 4, 5, 6, 7, 8],
      "20221022",
      [
        train(56, 7, 0, 1, 1, ALL, "1.523.41"),
        train(19, 1, 7, 1, 1, ALL, "..221.22"),
        train(20, 7, 0, 1, 2, ALL, "2.131.11"),
        train(62, 0, 5, 1, 2, ALL, "4.112..."),
        train(28, 7, 2, 1, 1, ALL, "..134.12"),
        train(42, 1, 4, 1, 1, 5, "...35..."),
        train(51, 7, 0, 1, 3, 10, "3.235..1"),
        train(36, 1, 6, 1, 3, 12, "..612.2.")
      ],
      [6, 3, 5, 0, 7, 4, 2, 1]
    )
  },
  freight: {
    note: "Freight: heavy trains on eighths, long notes",
    host: { bpm: 116, root: 4, scaleName: "Phrygian" },
    params: { steps: 1, grid: 0, decay: 2.2, tone: 0.35, strike: 0.5 },
    t: 9,
    state: line(
      [-5, -4, -3, -2, -1, 0, 2, 3],
      "12121221",
      [
        train(29, 5, 4, 1, 4, ALL, "....15.."),
        train(9, 0, 4, 1, 4, ALL, "31631..."),
        train(18, 4, 3, 1, 3, ALL, "...13..."),
        train(21, 1, 6, 1, 2, ALL, ".4..321."),
        train(1, 6, 3, 1, 3, 10, "...2..4."),
        train(14, 5, 7, 1, 1, 12, ".....231"),
        null,
        null
      ],
      [3, 5, 1, 4, 0, 2, 7, 6]
    )
  },
  oneloop: {
    note: "One Loop: few double lines, so all trains meet at the same pitches",
    host: { bpm: 120, root: 1, scaleName: "Hirajoshi" },
    params: { steps: 2, decay: 0.9, tone: 0.45, strike: 0.6 },
    t: 7.1,
    state: line(
      [-4, -2, -1, 0, 1, 2, 3, 6],
      "21121122",
      [
        train(51, 7, 0, 1, 1, ALL, "11322321"),
        train(3, 2, 3, 1, 1, ALL, "..51...."),
        train(9, 6, 2, 1, 2, ALL, "..13.12."),
        train(28, 1, 5, 1, 2, ALL, ".51214.."),
        train(55, 6, 1, 2, 3, ALL, ".11.414."),
        train(44, 2, 4, 1, 1, 12, "..4.2..."),
        train(31, 7, 0, 1, 1, 5, "2315...1"),
        train(31, 0, 3, 1, 2, 10, "1112....")
      ],
      [2, 1, 5, 0, 6, 3, 4, 7]
    )
  },
  call: {
    note: "Call: low trains ask for one bar, high trains answer for one bar",
    host: { bpm: 108, root: 2, scaleName: "Minor" },
    params: { steps: 2, decay: 1.6, tone: 0.48, strike: 0.4 },
    t: 6.2,
    state: line(
      [0, 2, 3, 4, 7, 8, 9, 11],
      "12212221",
      [
        train(16, 7, 5, 1, 1, ALL, ".....311"),
        train(0, 0, 5, 2, 4, ALL, "14.411.."),
        train(49, 7, 3, 1, 1, ALL, "...35.32"),
        train(32, 0, 5, 2, 4, ALL, "2224.1.."),
        train(54, 5, 4, 1, 2, 12, "....53.."),
        train(12, 1, 2, 2, 3, 12, ".11....."),
        train(18, 6, 5, 1, 2, 10, ".....21."),
        train(33, 2, 3, 2, 3, 10, "..32....")
      ],
      [1, 6, 3, 2, 5, 4, 0, 7]
    )
  },
  shuttles: {
    note: "Shuttles: the same in half bars, one voice",
    host: { bpm: 126, root: 7, scaleName: "Mixolydian" },
    params: { steps: 1, decay: 0.7, tone: 0.55, strike: 0.35, voice: 1 },
    t: 4.4,
    state: line(
      [0, 2, 3, 4, 7, 8, 9, 11],
      "22212112",
      [
        train(8, 7, 4, 1, 1, ALL, "....11.2"),
        train(1, 1, 2, 1, 3, ALL, ".21....."),
        train(24, 5, 3, 1, 1, ALL, "...161.."),
        train(17, 1, 4, 1, 3, ALL, ".2111..."),
        train(28, 5, 4, 1, 2, 12, "....22.."),
        train(31, 0, 1, 1, 2, 12, "13......"),
        train(10, 7, 6, 1, 2, 10, "......31"),
        train(18, 1, 2, 1, 2, 10, ".31.....")
      ],
      [1, 2, 3, 7, 4, 0, 5, 6]
    )
  },
  sunday: {
    note: "Sunday: few trains, much silence",
    host: { bpm: 110, root: 5, scaleName: "Lydian" },
    params: { steps: 2, decay: 1.8, tone: 0.4, strike: 0.25 },
    t: 20.3,
    state: line(
      [-1, 5, 7, 9, 10, 11, 12, 14],
      "12112212",
      [
        train(0, 2, 1, 1, 1, ALL, ".13....."),
        train(25, 1, 5, 1, 1, ALL, ".2.232.."),
        train(26, 6, 3, 1, 2, ALL, "...4512."),
        train(46, 3, 5, 1, 2, 5, "...312.."),
        train(48, 6, 0, 1, 1, ALL, "126..32."),
        train(15, 1, 2, 2, 3, 8, ".35....."),
        null,
        null
      ],
      [7, 0, 6, 5, 4, 1, 3, 2]
    )
  },
  rush: {
    note: "Rush: more trains in every part, one voice",
    host: { bpm: 122, root: 0, scaleName: "Minor" },
    params: { steps: 2, decay: 0.6, tone: 0.6, strike: 0.45, voice: 1 },
    t: 57.2,
    state: line(
      [4, 5, 6, 7, 8, 9, 11, 14],
      "12222222",
      [
        train(38, 7, 0, 1, 1, ALL, "6.261.24"),
        train(16, 1, 6, 1, 1, ALL, ".2.2211."),
        train(36, 6, 0, 1, 2, ALL, "1643524."),
        train(28, 0, 7, 1, 2, ALL, "4..32335"),
        train(63, 3, 0, 1, 2, ALL, "1314...."),
        train(4, 2, 7, 1, 3, 12, "..224134"),
        train(56, 6, 0, 1, 1, 12, "6.25.31."),
        train(36, 0, 3, 1, 1, 8, "2.26....")
      ],
      [3, 7, 5, 0, 6, 4, 1, 2]
    )
  },
  signal: {
    note: "Signal: two holds are written into the line: they spread and heal",
    host: { bpm: 118, root: 3, scaleName: "Major" },
    params: { steps: 2, decay: 1.5, tone: 0.42, strike: 0.35 },
    t: 20.4,
    state: line(
      [1, 4, 7, 8, 9, 11, 12, 13],
      "21222221",
      [
        train(14, 6, 0, 1, 2, ALL, "12.2.32."),
        train(11, 2, 4, 1, 1, ALL, "..311..."),
        train(0, 5, 1, 2, 4, ALL, ".112.4.."),
        train(31, 0, 7, 1, 1, ALL, "222.32.5"),
        train(48, 6, 1, 1, 1, ALL, ".142.62."),
        train(37, 0, 4, 2, 3, ALL, "23311..."),
        train(13, 4, 3, 1, 2, 5, "...26..."),
        train(12, 3, 5, 1, 1, 10, "...411..")
      ],
      [6, 5, 4, 1, 3, 7, 2, 0],
      [{ train: 2, from: 74, to: 90 }, { train: -1, from: 206, to: 214 }]
    )
  }
};
var LINES = ["Main Line", "Express", "Freight", "One Loop", "Call", "Shuttles", "Sunday", "Rush", "Signal"];
var KEYS = ["", "express", "freight", "oneloop", "call", "shuttles", "sunday", "rush", "signal"];
function factory(i) {
  const s = scenes[KEYS[i]];
  if (!s) return { note: "Main Line", host: { bpm: 112, root: 2, scaleName: "Dorian" }, params: {}, t: 0, state: start() };
  return JSON.parse(JSON.stringify(s));
}
function factoryParams(i) {
  return { steps: 2, grid: 1, voice: 0, hlen: 0, tone: 0.5, strike: 0.4, decay: 1.4, ...factory(i).params };
}

// devices/stringline/js/src/state_model.ts
var VERSION = 1;
var PER = 6 + ROWS;
function encode(s) {
  const a = [VERSION];
  for (const t of s.trains) a.push(t.start, t.from, t.to, t.pace, t.cars, t.parts, ...t.stops);
  a.push(...s.order);
  for (const r of s.stations) a.push(r.deg, r.tracks);
  a.push(s.holds.length);
  for (const h of s.holds) a.push(h.train, h.from, h.to);
  return a;
}
function decode(list) {
  if (!list || typeof list !== "object") return null;
  const a = [];
  for (let i2 = 0; i2 < list.length; i2++) a.push(Number(list[i2]));
  const base2 = 1 + TRAINS * PER + TRAINS + 2 * ROWS + 1;
  if (a.length < base2 || a.some((x) => !Number.isInteger(x)) || a[0] !== VERSION) return null;
  const n = a[base2 - 1];
  if (n < 0 || n > 64 || a.length !== base2 + 3 * n) return null;
  const within = (x, lo, hi) => x >= lo && x <= hi;
  const trains = [];
  let i = 1;
  for (let t = 0; t < TRAINS; t++, i += PER) {
    const [start2, from, to, pace, cars, parts] = a.slice(i, i + 6);
    const stops = a.slice(i + 6, i + PER);
    if (!within(start2, 0, 63) || !within(from, 0, ROWS - 1) || !within(to, 0, ROWS - 1) || !within(pace, 1, 4) || !within(cars, 1, 4) || !within(parts, 0, 15)) return null;
    if ((t % 2 === 1 ? to - from : from - to) < 1 || stops.some((x) => !within(x, 0, 16))) return null;
    trains.push({ start: start2, from, to, pace, cars, parts, stops });
  }
  const order = a.slice(i, i + TRAINS);
  i += TRAINS;
  if ([...order].sort((x, y) => x - y).some((x, q) => x !== q)) return null;
  const stations = [];
  for (let r = 0; r < ROWS; r++, i += 2) {
    if (!within(a[i], -14, 24) || !within(a[i + 1], 0, 2)) return null;
    stations.push({ deg: a[i], tracks: a[i + 1] });
  }
  i++;
  const holds = [];
  for (let q = 0; q < n; q++, i += 3) {
    if (!within(a[i], -2, TRAINS - 1)) return null;
    holds.push({ train: a[i], from: a[i + 1], to: a[i + 2] });
  }
  return { trains, order, stations, holds };
}
var copy = (x) => JSON.parse(JSON.stringify(x));

// devices/stringline/js/src/face_model.ts
var ROW = 16;
var PX = 4;
var PY = 4;
var PW = 584;
var NX = 44;
var GX = 60;
var GW = 512;
var CX = 604;
var CW = 112;
var ORANGE = "#ff5a00";
var GRID_NAMES = ["1/8", "1/16", "1/32"];
var STEP_NAMES = ["16", "32", "64"];
var HOLD_ALL = TRAINS + 2;
var top = (row) => PY + ROW * row;
var TOP = top(1);
var BOTTOM = top(9);
var Y = (r) => top(ROWS - r) + 8;
var base = (row) => top(row) + 11;
var newUi = () => ({ sel: -1, part: 0, follow: true, hover: null, drag: null, over: 0, pad: 0, list: null, acc: 0, moved: false, tap: null, was: null, say: null, page: false });
var none = { kind: "none", train: -1, row: -1 };
var mirror = new Mirror();
var steps = (v) => v.c.plan.L;
var dxOf = (v) => GW / steps(v);
var playing = (v) => v.step >= 0 ? Math.floor(v.step / steps(v)) % PARTS : -1;
var shownPart = (v) => v.ui.follow && playing(v) >= 0 ? playing(v) : v.ui.part;
var isNow = (v) => v.step >= 0 && shownPart(v) === playing(v);
var nowAt = (v) => isNow(v) ? wrap(v.beat / v.grid, steps(v)) : -1;
var one = (v) => v.p.voice > 0;
var barH = (cars) => 2 + 2 * cars;
function pictures(v) {
  const plan = planned(v.c.plan, shownPart(v), one(v));
  if (v.step < 0) return { plan, real: null };
  const real = mirror.update(v.c, v.sim, v.ev, one(v));
  return { plan, real: isNow(v) ? real : null };
}
var midY = (s) => Y(s.row) + s.lane * 4;
var thick = (s, cars) => s.lane ? Math.min(6, barH(cars)) : barH(cars);
function drawPath(k, v, p2, color, lateColor, w, open = false) {
  const dx = dxOf(v);
  const L = steps(v);
  const cars = v.c.trains[p2.train].cars;
  const block = (x0, x1, y, h, c, filled) => {
    if (x1 <= x0) return;
    if (filled) k.rect(x0, y, x1 - x0, h, c);
    else {
      k.rect(x0, y, x1 - x0, h, k.t.paper);
      k.frame(x0, y, x1 - x0, h, c);
    }
  };
  p2.stands.forEach((s, i) => {
    const t = p2.stands[i + 1];
    if (t) runLine(k, v, s, t, s.m < s.b ? lateColor : color, w);
  });
  p2.stands.forEach((s) => {
    const a = Math.max(0, s.a);
    const b = Math.min(L, s.b);
    if (b <= a) return;
    const h = thick(s, cars);
    const y = midY(s) - h / 2;
    const x = (q) => Math.round(GX + clip(q, a, b) * dx);
    const x1 = x(b) - (s.cut && s.b <= L ? 1 : 0);
    const at = (q) => Math.min(x(q), x1);
    const cuts = [a, clip(s.m, a, b), clip(s.e, a, b), b].sort((q, r) => q - r);
    for (let j = 0; j < 3; j++) block(at(cuts[j]), at(cuts[j + 1]), y, h, cuts[j] >= s.m ? lateColor : color, cuts[j] < s.e && !open);
  });
}
function runLine(k, v, s, t, color, w) {
  const dx = dxOf(v);
  const a = Math.max(s.b, 0);
  const b = Math.min(t.a, steps(v));
  if (b <= a || t.a <= s.b) return;
  const f = (x) => midY(s) + (midY(t) - midY(s)) * (x - s.b) / (t.a - s.b);
  k.poly([GX + a * dx, f(a), GX + b * dx, f(b)], color, w);
}
function ghost(k, v, p2, color) {
  const dx = dxOf(v);
  const L = steps(v);
  p2.stands.forEach((s, i) => {
    const a = Math.max(0, s.a);
    const b = Math.min(L, s.b);
    if (b > a) k.hline(GX + a * dx, GX + b * dx, Y(s.row), color);
    const t = p2.stands[i + 1];
    if (t) runLine(k, v, { ...s, lane: 0 }, { ...t, lane: 0 }, color, 1);
  });
}
var pathKey = (p2) => p2.stands.map((s) => [s.row, s.a, s.b].join()).join(";");
var barName = (step, perBar, beat) => {
  const bar = String(Math.floor(step / perBar) + 1);
  return step % perBar ? bar + "." + (Math.floor(step % perBar / beat) + 1) : bar;
};
function drawGraph(k, v) {
  const ink = k.t.ink;
  const paper = k.t.paper;
  const tone = (a) => k.mix(paper, ink, a);
  const L = steps(v);
  const dx = dxOf(v);
  const ui = v.ui;
  const now = nowAt(v);
  const perBar = Math.round(4 / v.grid);
  const beat = Math.round(1 / v.grid);
  const from = shownPart(v) * L;
  for (let s = 0; s <= L; s += beat) k.vline(GX + s * dx, TOP, BOTTOM, tone((from + s) % perBar === 0 ? 0.2 : 0.08));
  for (let s = 0; s < L; s++) if (s === 0 || (from + s) % perBar === 0) k.text(barName(from + s, perBar, beat), GX + s * dx, base(0), tone(0.6));
  for (const r of v.c.plan.st) {
    if (v.c.stations[r].tracks === 2) {
      k.hline(GX, GX + GW + 1, Y(r) - 2, tone(0.15));
      k.hline(GX, GX + GW + 1, Y(r) + 1, tone(0.15));
    } else k.hline(GX, GX + GW + 1, Y(r), tone(0.15));
  }
  const { plan, real } = pictures(v);
  const lateTrains = /* @__PURE__ */ new Set();
  if (real) {
    for (const p2 of real) if (p2.late) lateTrains.add(p2.train);
  }
  const shown = real ? plan.filter((p2) => !lateTrains.has(p2.train)).concat(real.filter((p2) => lateTrains.has(p2.train))) : plan;
  const faded = (t) => ui.sel >= 0 && ui.sel !== t;
  if (ui.was) {
    const keys = new Set(plan.map(pathKey));
    if (ui.was.plan.L === L) {
      for (const p2 of planned(ui.was.plan, shownPart(v))) if (!keys.has(pathKey(p2))) ghost(k, v, p2, tone(0.5));
    }
  }
  for (const p2 of plan) if (lateTrains.has(p2.train)) ghost(k, v, p2, tone(0.4));
  for (const pass of [true, false])
    for (const p2 of shown) if (faded(p2.train) === pass) drawPath(k, v, p2, pass ? tone(0.3) : ink, pass ? k.mix(paper, ORANGE, 0.45) : ORANGE, 2);
  if (ui.over && !ui.pad && now >= 0) {
    const t = ui.over === 1 ? mirror.target(v.c.plan, v.step) : ui.over === HOLD_ALL ? -1 : ui.over - 2;
    const would = t >= -1 && !(ui.over === 1 && t < 0) ? mirror.preview(v.c, v.step, t, v.p.hlen || 8, one(v)) : null;
    for (const p2 of would ?? []) if (p2.late) drawPath(k, v, { ...p2, stands: p2.stands.filter((s) => s.b > now) }, ORANGE, ORANGE, 1, true);
  }
  for (const b of labels(v, shown)) if (b.ok) k.text(String(b.train + 1), b.x, b.y, faded(b.train) ? tone(0.3) : ink);
  if (ui.sel >= 0) {
    for (const b of tails(v, plan)) if (b.train === ui.sel) handle(k, b.x, b.y, ink, paper);
  }
  if (ui.hover && !ui.drag) underline(k, v, ui.hover, shown, ink);
  const d = ui.drag?.draw;
  if (d) k.poly([GX + d.a * dx, Y(d.rowA), GX + d.b * dx, Y(d.rowB)], ink, 1);
  const hint = !v.c.plan.st.length || v.c.plan.st.length < 2 ? "Click station names: trains need two open stations" : v.s.trains.every((t) => !t.parts) ? "Draw a line from one station to another: a new train" : "";
  if (hint) {
    const w = Math.ceil(k.measure(hint));
    k.rect(GX + (GW - w) / 2 - 8, top(4), w + 16, ROW, paper);
    k.text(hint, GX + GW / 2, base(4), ink, "center");
  }
  if (ui.say) {
    const w = Math.ceil(k.measure(ui.say.text));
    const x = clip(Math.round(ui.say.x - w / 2), GX, GX + GW - w);
    const y = clip(ui.say.y - 10, TOP + 12, BOTTOM - 6);
    k.rect(x - 4, y - 11, w + 8, ROW, paper);
    k.text(ui.say.text, x, y, ink);
  }
  if (now >= 0) k.vline(Math.min(GX + now * dx, GX + GW), top(0) + 2, BOTTOM, ink);
}
function underline(k, v, h, shown, color) {
  const dx = dxOf(v);
  if (h.kind === "stand" && h.stand) {
    const y = midY(h.stand) + thick(h.stand, v.c.trains[h.train].cars) / 2 + 1;
    k.hline(GX + Math.max(0, h.stand.a) * dx, GX + Math.min(steps(v), h.stand.b) * dx, y, color);
  } else if (h.kind === "pass" && h.at !== void 0) k.hline(GX + h.at * dx - 5, GX + h.at * dx + 6, Y(h.row) + 6, color);
  else if ((h.kind === "line" || h.kind === "head") && h.path) {
    const b = labels(v, shown).find((q) => q.train === h.train && q.ok);
    if (b) k.hline(b.x, b.x + 6, b.y + 2, color);
  }
}
function handle(k, x, y, ink, paper) {
  k.rect(x - 4, y - 4, 9, 9, paper);
  k.frame(x - 4, y - 4, 9, 9, ink);
}
function labels(v, paths) {
  const dx = dxOf(v);
  const out = [];
  const bad = (x, y) => {
    let q = x < GX - 1 || x + 6 > GX + GW + 14 || y - 8 < top(0) + 11 || y > BOTTOM - 2 ? 30 : 0;
    for (const o of out) if (Math.abs(o.x - x) < 9 && Math.abs(o.y - y) < 10) q += 30;
    for (const p2 of paths) {
      const cars = v.c.trains[p2.train].cars;
      p2.stands.forEach((s, i) => {
        const h = thick(s, cars) / 2;
        if (x + 7 > GX + s.a * dx && x - 1 < GX + s.b * dx && y > midY(s) - h - 0.5 && y - 8 < midY(s) + h) q += 12;
        const t = p2.stands[i + 1];
        if (!t) return;
        for (let z = -1; z <= 7; z += 2) {
          const at = (x + z - GX) / dx;
          if (at <= s.b || at >= t.a) continue;
          const ly = midY(s) + (midY(t) - midY(s)) * (at - s.b) / (t.a - s.b);
          if (ly > y - 9 && ly < y + 1) q += 3;
        }
      });
    }
    return q;
  };
  for (const p2 of paths) {
    const s = p2.stands[0];
    if (!p2.head || s.a < 0 || s.a > steps(v)) continue;
    const x = GX + s.a * dx;
    const h = thick(s, v.c.trains[p2.train].cars) / 2 + 2;
    let best = [x - 9, midY(s) + 4];
    let q = 1e9;
    for (const c of [[x - 9, midY(s) + 4], [x, midY(s) - h], [x, midY(s) + h + 8]]) {
      const b = bad(Math.round(c[0]), c[1]);
      if (b < q) {
        q = b;
        best = c;
      }
    }
    out.push({ x: Math.round(best[0]), y: best[1], train: p2.train, path: p2, ok: q < 12 });
  }
  return out;
}
function tails(v, paths) {
  return paths.filter((p2) => p2.tail).map((p2) => {
    const s = p2.stands[p2.stands.length - 1];
    return { x: Math.round(GX + s.b * dxOf(v)), y: midY(s), train: p2.train, path: p2, ok: s.b <= steps(v) };
  }).filter((b) => b.ok);
}
function drawStations(k, v) {
  const ink = k.t.ink;
  const paper = k.t.paper;
  const now = nowAt(v);
  const on = /* @__PURE__ */ new Set();
  let next = null;
  let who = -1;
  if (now >= 0) {
    const { plan, real } = pictures(v);
    for (const p2 of real ?? plan)
      for (const s of p2.stands) {
        if (s.a <= now && now < s.e) on.add(s.row);
        if (s.a > now && (!next || s.a < next.a)) {
          next = s;
          who = p2.train;
        }
      }
  }
  const kinds = ["closed", "one track", "two tracks"];
  for (let r = 0; r < ROWS; r++) {
    const s = v.c.stations[r];
    const name = noteName(v.c.midi[r]);
    const y = Y(r) - 8;
    const st = k.zone({
      id: "name" + r,
      x: PX + 2,
      y,
      w: 42,
      h: ROW,
      title: `${name}: ${kinds[s.tracks]}`,
      text: "Double line: trains can pass here. Single line: one train at a time. No line: closed, all run through. Click to change. Drag up or down to retune.",
      down: () => {
        v.ui.acc = 0;
        v.ui.moved = false;
      },
      drag: (e) => {
        v.ui.acc -= e.dy / 6;
        const n = Math.trunc(v.ui.acc);
        if (!n) return;
        v.ui.acc -= n;
        v.ui.moved = true;
        v.edit((q) => void (q.stations[r].deg = clip(q.stations[r].deg + n, -14, 24)));
      },
      up: (e) => {
        if (!v.ui.moved) change(v, e.x, e.y, (q) => void (q.stations[r].tracks = (q.stations[r].tracks + 2) % 3));
      }
    });
    const lit = s.tracks > 0 && on.has(r);
    const w = Math.ceil(k.measure(name));
    if (lit) k.rect(NX - w - 4, y + 2, w + 8, 12, ink);
    if (next && next.row === r) {
      k.frame(NX - w - 5, y + 1, w + 10, 14, ink);
      k.text(String(who + 1), NX + 8, y + 11, ink);
    }
    k.text(name, NX, y + 11, lit ? paper : k.mix(paper, ink, s.tracks ? 0.85 : 0.3), "right");
    if (st.hover) k.hline(NX - w, NX, y + 13, lit ? paper : ink);
  }
}
function drawPads(k, v) {
  const ink = k.t.ink;
  const paper = k.t.paper;
  const tone = (a) => k.mix(paper, ink, a);
  const ui = v.ui;
  const y = top(9);
  const d = shownPart(v);
  const set = mirror.pads();
  const goal = v.step >= 0 ? mirror.target(v.c.plan, v.step) : -1;
  k.text("Trains", NX, y + 11, tone(0.6), "right");
  v.s.order.forEach((ti, i) => {
    const x = GX + 64 * i;
    const runs = (v.s.trains[ti].parts >> d & 1) === 1;
    const lost = runs && v.c.plan.lost.some((l) => l[0] === ti && l[1] === d % v.c.plan.parts);
    const nm = k.zone({
      id: "chip" + ti,
      x,
      y,
      w: 18,
      h: ROW,
      title: `Train ${ti + 1}: ${lost ? "finds no free way" : runs ? "runs in this part" : "does not run in this part"}`,
      text: `It is number ${i + 1} in the order: it waits only for the trains left of it. Drag sideways: other order. Click: on or off in this part. Double-click: look at this train.`,
      down: (e) => void (ui.list = { from: i, to: i, x: e.x }),
      drag: (e) => {
        if (ui.list) ui.list.to = clip(ui.list.from + Math.round((e.x - ui.list.x) / 64), 0, TRAINS - 1);
      },
      up: (e) => {
        const l = ui.list;
        ui.list = null;
        if (!l) return;
        if (l.to === l.from) {
          change(v, e.x, e.y, (s) => void (s.trains[ti].parts ^= 1 << d));
          ui.tap = { train: ti, part: d };
        } else change(v, e.x, e.y, (s) => void s.order.splice(l.to, 0, s.order.splice(l.from, 1)[0]));
      },
      dbl: () => {
        const t = ui.tap;
        if (t && t.train === ti) v.edit((s) => void (s.trains[ti].parts ^= 1 << t.part));
        ui.tap = ui.was = ui.say = null;
        ui.sel = ui.sel === ti ? -1 : ti;
      }
    });
    if (runs && !lost) k.rect(x + 1, y + 1, 13, 13, ink);
    else if (lost) k.frame(x + 1, y + 1, 13, 13, ink);
    k.text(String(ti + 1), x + 7.5, y + 11, runs && !lost ? paper : lost ? ink : tone(0.35), "center");
    if (nm.hover) k.hline(x + 1, x + 14, y + 15, ink);
    const can = v.c.plan.byTrain[ti].length > 0;
    pad(k, v, ti + 2, x + 18, y, 42, 14, set[ti], can ? goal === ti ? ink : tone(0.45) : tone(0.2), `Hold train ${ti + 1}`, "Press: the train stops at the next station it wants to leave. The others wait for it. Let go: they catch up.");
  });
  if (ui.list && ui.list.to !== ui.list.from) k.vline(GX + 64 * (ui.list.to + (ui.list.to > ui.list.from ? 1 : 0)) - 3, y, y + ROW, ink, 2);
}
function pad(k, v, value, x, y, w, h, state2, color, title, text) {
  const z = k.zone({ id: "pad" + value, x, y: y - 1, w, h: h + 2, title, text, down: () => presses(v, value), up: () => lets(v) });
  const held2 = state2 === 2 || v.p.hold === value;
  if (held2) k.rect(x, y + 1, w, h, ORANGE);
  else k.frame(x, y + 1, w, h, state2 === 1 ? ORANGE : color);
  return held2;
}
function drawColumn(k, v) {
  const t = k.t;
  const ui = v.ui;
  const play = playing(v);
  const perBar = Math.round(4 / v.grid);
  const beat = Math.round(1 / v.grid);
  const bars = steps(v) / perBar;
  const where2 = (d) => bars > 1 ? `bars ${d * bars + 1} to ${(d + 1) * bars}` : (bars < 1 ? "from " : "") + "bar " + barName(d * steps(v), perBar, beat);
  for (let d = 0; d < PARTS; d++) {
    const x = CX + 28 * d;
    const silent = v.s.trains.every((q) => !(q.parts >> d & 1));
    const st = k.zone({
      id: "part" + d,
      x,
      y: top(0),
      w: 28,
      h: 32,
      title: `Part ${"ABCD"[d]}, ${where2(d)}`,
      text: "Click: look at this part. While the song runs, click the playing letter to follow the song again.",
      down: () => {
        ui.follow = play < 0 || d === play;
        ui.part = d;
        ui.was = null;
      }
    });
    const on = d === play;
    if (on) k.rect(x + 1, top(0), 26, 32, t.sel);
    else if (d === shownPart(v)) k.frame(x + 1, top(0), 26, 32, t.text);
    k.text("ABCD"[d], x + 14, top(0) + 24, on ? t.selFg : silent ? t.inactive : t.text, "center", 22);
    if (st.hover) k.hline(x + 7, x + 21, top(0) + 28, on ? t.selFg : t.text);
  }
  const goal = v.step >= 0 ? mirror.target(v.c.plan, v.step) : -1;
  const set = mirror.pads();
  const y = top(2) + 2;
  const held2 = pad(k, v, 1, CX, y, 72, 28, 0, t.text, "Hold the next train", "Press: the train that is about to leave stays. The number shows which one. The others wait for it. Let go: they catch up.");
  const fg = held2 ? "#000000" : v.step < 0 ? t.inactive : t.text;
  k.text("Hold", CX + 8, y + 19, fg);
  const now = v.p.hold === 1 ? set.findIndex((q, i) => q > 0 && i < TRAINS) : goal;
  if (now >= 0) k.text(String(now + 1), CX + 62, y + 22, fg, "right", 22);
  const all = pad(k, v, HOLD_ALL, CX + 76, y, 36, 28, set[TRAINS], t.text, "Hold all trains", "Press: every train stays at its next station, a chord builds up. Let go: they all catch up.");
  k.text("All", CX + 94, y + 19, all ? "#000000" : v.step < 0 ? t.inactive : t.text, "center");
  const g = GRID_NAMES[v.p.grid];
  const gw = Math.ceil(k.measure(g));
  const sw = Math.ceil(k.measure(" \xD7 "));
  k.text("Steps", CX, base(4), t.label);
  k.text(g, CX + CW, base(4), t.text, "right");
  k.text("\xD7", CX + CW - gw - sw / 2, base(4), t.label, "center");
  k.text(STEP_NAMES[v.p.steps], CX + CW - gw - sw, base(4), t.text, "right");
}
function drawName(k, v) {
  const ink = k.t.ink;
  const name = LINES[v.p.line];
  const w = Math.ceil(k.measure(name));
  const z = k.zone({
    id: "line",
    x: PX,
    y: top(0),
    w: 52,
    h: ROW,
    title: `Line: ${name}`,
    text: "Click: choose another line, the scale and the root note. Click again: back to the picture.",
    down: () => {
      v.ui.page = !v.ui.page;
      v.ui.drag = null;
      v.ui.hover = null;
    }
  });
  if (v.ui.page) k.rect(PX + 2, top(0) + 1, w + 8, 14, ink);
  k.text(name, PX + 6, base(0), v.ui.page ? k.t.paper : ink);
  if (z.hover) k.hline(PX + 6, PX + 6 + w, top(0) + 13, v.ui.page ? k.t.paper : ink);
}
function words(k, x, w, row0, list, from, current, dim, id, title, text, pick) {
  list.forEach((s, q) => {
    const i = from + q;
    const y = top(row0 + q);
    const z = k.zone({ id: id + i, x, y, w, h: ROW, title: title(s), text, down: () => pick(i) });
    const on = i === current;
    const tw = Math.ceil(k.measure(s));
    if (on && !dim) k.rect(x + 2, y + 1, tw + 8, 14, k.t.ink);
    else if (on) k.frame(x + 2, y + 1, tw + 8, 14, k.t.ink);
    k.text(s, x + 6, y + 11, on && !dim ? k.t.paper : k.mix(k.t.paper, k.t.ink, dim && !on ? 0.45 : 1));
    if (z.hover) k.hline(x + 6, x + 6 + tw, y + 13, on && !dim ? k.t.paper : k.t.ink);
  });
}
function drawPage(k, v) {
  const grey = k.mix(k.t.paper, k.t.ink, 0.6);
  const colW = [84, 92, 112, 92, 44, 44];
  const x = [GX];
  for (const w of colW) x.push(x[x.length - 1] + w);
  const head = (s, q) => k.text(s, x[q] + 6, base(0), grey);
  head("Line", 0);
  head("Scale", 1);
  head("Root", 4);
  words(k, x[0], colW[0], 1, LINES, 0, v.p.line, false, "lines", (s) => `Line ${s}`, "Loads this factory line with its sound, steps and scale. Your changes to the line that is shown now are replaced.", (i) => v.set("line", i));
  const live = v.p.scale === 0;
  const all = ["Live"].concat(SCALE_NAMES);
  const text = "The scale of the eight stations. Live: the scale that is set in Live.";
  for (let c = 0; c < 3; c++) words(k, x[1 + c], colW[1 + c], 1, all.slice(c * 7, c * 7 + 7), c * 7, v.p.scale, false, "scale", (s) => `Scale: ${s}`, text, (i) => v.set("scale", i));
  for (let c = 0; c < 2; c++) words(k, x[4 + c], colW[4 + c], 1, NOTE_NAMES.slice(c * 6, c * 6 + 6), c * 6, live ? v.heard.root : v.p.root, live, "root", (s) => `Root: ${s}`, live ? "The root note comes from Live. Click: the device takes Live's scale over and uses this root note." : "The root note of the scale.", (i) => v.set("root", i));
}
function presses(v, value) {
  v.ui.pad = value;
  if (v.playing) v.set("hold", value);
  else v.ui.say = { text: "Hold works while the song runs", x: GX + GW / 2, y: BOTTOM };
}
function lets(v) {
  v.ui.pad = 0;
  v.set("hold", 0);
}
var planOf2 = (v) => makePlan({ trains: v.s.trains, order: v.s.order, stations: v.s.stations, L: steps(v) });
function change(v, x, y, fn) {
  const was = v.c.plan;
  const before = JSON.stringify(was.insts.map((i) => [i.train, i.part, i.nodes.map((n) => [n.row, n.arr, n.dep, n.halt])]));
  v.edit(fn);
  const after = JSON.stringify(planOf2(v).insts.map((i) => [i.train, i.part, i.nodes.map((n) => [n.row, n.arr, n.dep, n.halt])]));
  v.ui.was = { plan: was, x, y };
  v.ui.say = null;
  if (before === after) v.ui.say = { text: "nothing moves", x, y };
}
var inGraph = (e) => e.x >= GX - 12 && e.x < GX + GW + 12 && e.y >= TOP && e.y < BOTTOM;
var timeAt = (v, x) => (x - GX) / dxOf(v);
var rowAt = (y) => clip(Math.round((Y(0) - y) / ROW), 0, ROWS - 1);
function find(v, x, y) {
  const plan = planned(v.c.plan, shownPart(v), one(v));
  const dx = dxOf(v);
  if (v.ui.sel >= 0) {
    for (const b of tails(v, plan)) if (b.train === v.ui.sel && Math.abs(x - b.x) < 7 && Math.abs(y - b.y) < 7) return { kind: "tail", train: b.train, row: b.path.stands[0].row, path: b.path };
  }
  for (const b of labels(v, plan)) if (b.ok && x >= b.x - 4 && x < b.x + 10 && y >= b.y - 11 && y < b.y + 3) return { kind: "head", train: b.train, row: b.path.stands[0].row, path: b.path };
  let best = none;
  let dist = 8;
  const better = (q, h) => {
    const z = q - (h.train === v.ui.sel ? 1 : 0);
    if (z < dist) {
      dist = z;
      best = h;
    }
  };
  for (const path of plan)
    for (const stand of path.stands) {
      const x0 = GX + Math.max(0, stand.a) * dx;
      const x1 = GX + Math.min(steps(v), stand.b) * dx;
      if (x >= x0 - 2 && x <= x1 + 2 && Math.abs(y - midY(stand)) <= 7) better(Math.abs(y - midY(stand)), { kind: "stand", train: path.train, row: stand.row, path, stand });
    }
  if (best.kind !== "none") return best;
  for (const path of plan)
    for (const p2 of path.passes) {
      const q = Math.hypot(x - (GX + p2.at * dx), y - Y(p2.row));
      if (q < 7) better(q, { kind: "pass", train: path.train, row: p2.row, path, at: p2.at });
    }
  if (best.kind !== "none") return best;
  dist = 7;
  for (const path of plan)
    path.stands.forEach((s, i) => {
      const t = path.stands[i + 1];
      if (!t) return;
      const x0 = GX + s.b * dx;
      const x1 = GX + t.a * dx;
      const f = clip(((x - x0) * (x1 - x0) + (y - midY(s)) * (midY(t) - midY(s))) / ((x1 - x0) ** 2 + (midY(t) - midY(s)) ** 2 || 1), 0, 1);
      better(Math.hypot(x - x0 - f * (x1 - x0), y - midY(s) - f * (midY(t) - midY(s))), { kind: "line", train: path.train, row: rowAt(y), path });
    });
  return best;
}
function tell(v, h) {
  const t = `Train ${h.train + 1}`;
  const name = h.row >= 0 ? noteName(v.c.midi[h.row]) : "";
  if (h.kind === "none") return v.info("Graph", "Draw a line from one station to another: a new train. Steep is fast.");
  if (h.kind === "stand" && h.stand && h.path?.inst) {
    const n = h.path.inst.nodes[h.stand.node];
    const w = n.dep - n.arr - n.min;
    const why = w <= 0 ? "" : n.waitFor >= 0 ? ` It waits ${w} of them for train ${n.waitFor + 1}.` : ` It waits ${w} of them: the way ahead is taken.`;
    return v.info(`${t} stands at ${name} for ${n.dep - n.arr} steps`, `${why} Drag sideways: longer. Drag up: thicker, more wheels. Click: it runs through.`.trim());
  }
  if (h.kind === "pass") return v.info(`${t} runs through ${name}`, "Click: it stops here and sounds.");
  if (h.kind === "head") return v.info(`${t} starts here`, "Drag: another time, another first station. Click: look at this train.");
  if (h.kind === "tail") return v.info(`${t} ends here`, "Drag up or down: another last station.");
  v.info(`${t} runs, silent`, "Drag sideways: earlier or later. Drag up or down: faster or slower. Click: look at this train. Double-click: off in this part.");
}
function dragGraph(v, e, d) {
  const dx = dxOf(v);
  const L = steps(v);
  const h = d.hit;
  const sx = e.x - e.x0;
  const sy = e.y - e.y0;
  if (!d.moved) {
    if (Math.hypot(sx, sy) < 4) return;
    d.moved = true;
    d.axis = Math.abs(sx) >= Math.abs(sy) ? "x" : "y";
  }
  if (h.kind === "none") {
    const a = clip(Math.round(timeAt(v, e.x0)), 0, L - 1);
    const ra = rowAt(e.y0);
    const rb = rowAt(e.y);
    d.draw = null;
    v.ui.say = null;
    if (ra !== rb) {
      const pace = clip(Math.round(Math.max(1, timeAt(v, e.x) - a) / Math.abs(rb - ra)), 1, 4);
      d.draw = { a, rowA: ra, b: a + pace * Math.abs(rb - ra), rowB: rb };
      if (freeTrain(v, rb > ra) < 0) v.ui.say = { text: `all four trains that run ${rb > ra ? "up" : "down"} are in use`, x: e.x, y: e.y };
    }
    return;
  }
  const was = d.before.trains[h.train];
  const put = (fn) => v.edit((s) => {
    s.trains[h.train] = copy(was);
    fn(s.trains[h.train]);
  });
  const up = isUp(h.train);
  const dSteps = Math.round(sx / dx);
  const dRows = -Math.round(sy / ROW);
  if (h.kind === "head")
    put((t) => {
      t.start = wrap(was.start + dSteps, L);
      t.from = up ? clip(was.from + dRows, 0, was.to - 1) : clip(was.from + dRows, was.to + 1, ROWS - 1);
    });
  else if (h.kind === "tail") put((t) => void (t.to = up ? clip(was.to + dRows, was.from + 1, ROWS - 1) : clip(was.to + dRows, 0, was.from - 1)));
  else if (h.kind === "stand" && h.stand && h.path?.inst) {
    const n = h.path.inst.nodes[h.stand.node];
    if (d.axis === "x") put((t) => void (t.stops[h.row] = clip((n.own ? Math.max(1, was.stops[h.row]) : n.dep - n.arr) + dSteps, 1, 16)));
    else put((t) => void (t.cars = clip(was.cars - Math.round(sy / 10), 1, 4)));
  } else if (d.axis === "x") put((t) => void (t.start = wrap(was.start + dSteps, L)));
  else put((t) => void (t.pace = clip(was.pace + Math.round(sy / 16), 1, 4)));
  v.ui.was = { plan: d.plan, x: e.x, y: e.y };
}
var freeTrain = (v, up) => v.s.trains.findIndex((t, q) => isUp(q) === up && !t.parts);
function newTrain(v, d) {
  const i = freeTrain(v, d.rowB > d.rowA);
  if (i < 0) return;
  const pace = clip(Math.round((d.b - d.a) / Math.abs(d.rowB - d.rowA)), 1, 4);
  v.edit((s) => {
    const stops = s.stations.map((q) => q.tracks > 0 ? 1 : 0);
    stops[d.rowA] = 2;
    stops[d.rowB] = 2;
    s.trains[i] = { ...s.trains[i], start: d.a, from: d.rowA, to: d.rowB, pace, parts: 15, stops };
  });
  v.ui.sel = -1;
}
function mouse(e, v) {
  const ui = v.ui;
  if (e.type === "move" || e.type === "out") {
    ui.hover = e.type === "move" && inGraph(e) ? find(v, e.x, e.y) : null;
    if (ui.was && Math.hypot(e.x - ui.was.x, e.y - ui.was.y) > 24) ui.was = null;
    if (ui.say && Math.hypot(e.x - ui.say.x, e.y - ui.say.y) > 24) ui.say = null;
    if (ui.hover) tell(v, ui.hover);
    else v.info(null);
    return;
  }
  if (e.type === "down" || e.type === "dbl") ui.was = ui.say = null;
  const at = e.type === "down" || e.type === "dbl" ? inGraph(e) ? find(v, e.x, e.y) : null : null;
  if (e.type === "dbl" && at && (at.kind === "line" || at.kind === "head")) {
    change(v, e.x, e.y, (s) => void (s.trains[at.train].parts &= ~(1 << shownPart(v))));
    ui.drag = ui.hover = null;
    ui.sel = -1;
  } else if (at) {
    ui.drag = { hit: at, moved: false, axis: "", before: copy(v.s), plan: v.c.plan };
    ui.hover = at;
  } else if (e.type === "drag" && ui.drag) dragGraph(v, e, ui.drag);
  else if (e.type === "up" && ui.drag) {
    const d = ui.drag;
    const h = d.hit;
    ui.drag = null;
    if (d.moved) {
      if (h.kind === "none" && d.draw) newTrain(v, d.draw);
      else if (h.train >= 0) ui.hover = inGraph(e) ? find(v, e.x, e.y) : null;
    } else if (h.kind === "pass") change(v, e.x, e.y, (s) => void (s.trains[h.train].stops[h.row] = 2));
    else if (h.kind === "stand" && h.stand && h.path?.inst) {
      const n = h.path.inst.nodes[h.stand.node];
      if (h.stand.node > 0 && h.stand.node < h.path.inst.nodes.length - 1) change(v, e.x, e.y, (s) => void (s.trains[h.train].stops[h.row] = n.own ? 0 : 2));
      else ui.say = { text: "a train must stop at both ends", x: e.x, y: e.y };
    } else ui.sel = h.train === ui.sel ? -1 : h.train;
  }
}
function draw(k, v) {
  const over = k.inter.hover;
  for (const key of ["was", "say"]) {
    const n = v.ui[key];
    if (!n || v.ui.drag) continue;
    if (n.id === void 0) n.id = over;
    else if (n.id !== over) v.ui[key] = null;
  }
  v.ui.over = over && over.slice(0, 3) === "pad" ? Number(over.slice(3)) : 0;
  k.rect(PX, PY, PW, 10 * ROW, k.t.paper);
  if (v.ui.page) drawPage(k, v);
  else drawGraph(k, v);
  if (!v.ui.page) drawStations(k, v);
  if (!v.ui.page) drawPads(k, v);
  drawName(k, v);
  drawColumn(k, v);
  k.flush();
}
function faceMouse(e, v) {
  if (v.ui.page) {
    if (e.type === "move" || e.type === "out") v.info(null);
    return;
  }
  mouse(e, v);
}

// devices/stringline/js/src/paint_model.ts
function hex(h) {
  var n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1];
}
function luminance(c) {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function facePalette(dark) {
  if (dark) return { dark: true, text: hex("#d2d2d2"), label: hex("#b0b0b0"), sel: hex("#d6d6d6"), selFg: hex("#1b1b1b") };
  return { dark: false, text: hex("#111111"), label: hex("#262626"), sel: hex("#1f1f1f"), selFg: hex("#efefef") };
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
var FONT_SIZE = 9.5;
var BASELINE = 11;
function firstNumber(v) {
  if (v === null || v === void 0) return NaN;
  if (typeof v === "object" && v.length !== void 0) return v.length ? parseFloat(v[0]) : NaN;
  return parseFloat(v);
}
function rowText(short, v) {
  if (isNaN(v)) return "";
  if (short === "Hold For") return Math.round(v) > 0 ? String(Math.round(v)) + " steps" : "press";
  if (short === "Decay") return v.toFixed(2) + " s";
  return String(Math.round(v)) + " %";
}

// devices/stringline/js/src/table_model.ts
var PAGES = 8;
var BRANCHES = TRAINS + 3;
var SPAN = 16;
var ENTRY = 4;
var PAGE = BRANCHES * SPAN * ENTRY;
var PAGES_SIZE = PAGES * PAGE;
var AHEAD = 4;
var BANK = 512;
var PLAN_HEAD = 32;
var PLAN_SIZE = PLAN_HEAD + 2 * BANK;
var LOG = 32;
var LOG_AT = 16;
var HEAD_SIZE = LOG_AT + 4 * LOG;
function readHead(a) {
  const log = [];
  for (let i = 0; i < 4 * LOG; i++) log.push(a[LOG_AT + i]);
  return { line: a[0], count: a[1], step: a[2], playing: a[3] > 0.5, beats: a[4], hold: a[5], source: a[6], want: a[7], log };
}
var noteCode = (e) => 1 + e.train + 8 * e.row + 64 * velStep(e.run) + 256 * (e.pace - 1) + 1024 * (e.cars - 1);
var Gates = class _Gates {
  constructor() {
    this.end = new Array(TRAINS).fill(-1e9);
    this.code = 0;
  }
  clone() {
    const g = new _Gates();
    g.end = this.end.slice();
    return g;
  }
  clear() {
    this.end.fill(-1e9);
  }
  begin() {
    this.code = 0;
  }
  event(e, oneVoice) {
    if (!e.tie) {
      if (oneVoice) {
        for (let v = 0; v < TRAINS; v++) if (v !== e.train) this.end[v] = -1e9;
      }
      this.code = noteCode(e);
    }
    this.end[e.train] = e.step + e.len;
  }
  mask(k) {
    let m = 0;
    for (let v = 0; v < TRAINS; v++) if (this.end[v] > k) m += 1 << v;
    return m;
  }
};
var paceOf = (c) => (i) => [c.trains[i].pace, c.trains[i].cars];
function written(holds, L, k) {
  const round = L * PARTS;
  return holds.filter((h) => k >= h.from && (k - h.from) % round === 0).map((h) => ({ train: h.train, from: k, to: k + h.to - h.from }));
}
function planTable(c, oneVoice) {
  const p2 = c.plan;
  const sim = newSim();
  const g = new Gates();
  const out = [];
  for (let k = p2.H; k < 3 * p2.H; k++) {
    g.begin();
    advance(sim, p2, [], paceOf(c), k, (e) => g.event(e, oneVoice), oneVoice);
    if (k >= 2 * p2.H) out.push(g.mask(k), g.code);
  }
  return out;
}
var Follower = class {
  constructor(out) {
    this.c = null;
    this.oneVoice = false;
    this.hlen = 0;
    this.grid = 0.25;
    /** the railway as gen~ has played it so far */
    this.sim = newSim();
    this.gates = new Gates();
    /** events of the last two loops, for the face */
    this.ev = [];
    this.bank = 0;
    this.seen = -1;
    // log entries read
    this.line = -1;
    // line the pages were written for
    this.from = 0;
    // step at which a fresh railway begins
    this.last = 0;
    // last page written
    this.base = null;
    // the railway just before page last + 1 (Hold unchanged)
    this.dirty = true;
    /** counters for the console and for tests */
    this.stats = { pages: 0, lines: 0, plain: 0, lost: 0 };
    this.out = out;
  }
  /** New timetable (edit, Steps, Grid, One Voice): writes the silent bank, then flips. */
  setPlan(c, oneVoice, grid) {
    const fresh = !this.c || this.c.plan !== c.plan;
    this.c = c;
    this.oneVoice = oneVoice;
    this.grid = grid;
    this.bank = 1 - this.bank;
    this.out.plan(PLAN_HEAD + this.bank * BANK, planTable(c, oneVoice));
    this.out.plan(1 + 2 * this.bank, [c.plan.H, grid]);
    this.out.plan(0, [this.bank]);
    if (fresh && this.sim.k >= 0) this.prefill(this.sim.k + 1);
    this.dirty = true;
  }
  /** trains' weights and paces, written holds: the plan stays */
  setCompiled(c) {
    if (!this.c || this.c.plan !== c.plan) return;
    this.c = c;
    this.dirty = true;
  }
  setHoldFor(n) {
    if (n === this.hlen) return;
    this.hlen = n;
    this.dirty = true;
  }
  setMidi(midi) {
    this.out.plan(8, midi);
  }
  /** Forget what was written (buffers were made again). */
  reset() {
    this.line = -1;
    this.seen = -1;
    this.dirty = true;
  }
  /** One look at gen~: follow its log, then write what is missing. Returns true when a step was played or the line broke. */
  poll(h) {
    const c = this.c;
    if (!c) return false;
    let moved = false;
    if (this.seen < 0 || h.count < this.seen) this.seen = h.count;
    if (h.count - this.seen > LOG - 2) {
      this.stats.lost++;
      this.seen = h.count - 1;
      this.restart(h.step);
    }
    for (; this.seen < h.count; this.seen++) {
      const at = 4 * (this.seen % LOG);
      this.follow(h.log[at], h.log[at + 2], h.log[at + 3] % 16, Math.floor(h.log[at + 3] / 16));
      moved = true;
    }
    const next = h.playing ? h.step + 1 : h.step;
    if (h.line !== this.line) {
      this.line = h.line;
      this.stats.lines++;
      this.dirty = true;
      moved = true;
      if (!h.playing || this.sim.k !== h.step) this.restart(next);
    }
    if (this.dirty) {
      this.dirty = false;
      this.base = null;
    }
    this.write(next);
    return moved;
  }
  restart(from) {
    this.sim = newSim();
    this.gates.clear();
    this.from = from;
    this.base = null;
    this.prefill(from);
  }
  /** the face wants to see what the plan did before */
  prefill(k) {
    const c = this.c;
    const p2 = c.plan;
    this.ev = [];
    const s = newSim();
    for (let q = Math.max(0, k - p2.L); q < k; q++) advance(s, p2, [], paceOf(c), q, (e) => void this.ev.push(e), this.oneVoice);
  }
  step(sim, g, k, holds, keep) {
    const c = this.c;
    g.begin();
    advance(sim, c.plan, holds.length ? written(holds, c.plan.L, k) : holds, paceOf(c), k, (e) => {
      g.event(e, this.oneVoice);
      if (keep) this.ev.push(e);
    }, this.oneVoice);
  }
  follow(k, source, hold, hlen) {
    const c = this.c;
    const p2 = c.plan;
    if (source > 1.5) {
      if (this.sim.k !== k - 1 || this.sim.live.length || this.sim.knob) this.restart(k);
      this.sim = newSim();
      this.gates.clear();
      this.step(this.sim, this.gates, k, [], true);
    } else {
      if (this.sim.k < 0 && k > this.from && k <= this.from + AHEAD) for (let q = this.from; q < k; q++) this.step(this.sim, this.gates, q, c.holds, true);
      else if (this.sim.k >= 0 && this.sim.k !== k - 1) this.restart(k);
      knob(this.sim, p2, hold, hlen, k);
      this.step(this.sim, this.gates, k, c.holds, true);
    }
    if (this.ev.length > 600) this.ev = this.ev.filter((e) => e.step + 2 * p2.L > k);
  }
  /** Pages up to next + AHEAD - 1. */
  write(next) {
    const c = this.c;
    if (!this.base || this.last < next - 1) {
      this.base = { sim: cloneSim(this.sim), gates: this.gates.clone() };
      const from = this.sim.k < 0 ? this.from : this.sim.k + 1;
      for (let q = from; q < next; q++) this.step(this.base.sim, this.base.gates, q, c.holds, false);
      this.last = next - 1;
    }
    for (let f = this.last + 1; f < next + AHEAD; f++) {
      this.page(f, this.base);
      this.step(this.base.sim, this.base.gates, f, c.holds, false);
      this.last = f;
    }
  }
  page(f, b) {
    const c = this.c;
    const p2 = c.plan;
    const a = [];
    for (let h = 0; h < BRANCHES; h++) {
      const s = cloneSim(b.sim);
      const g = b.gates.clone();
      if (s.plan !== p2 || s.k !== f - 1) sync(s, p2, f);
      knob(s, p2, h, this.hlen, f);
      for (let k = f; k < f + SPAN; k++) {
        this.step(s, g, k, c.holds, false);
        a.push(g.mask(k) + 256 * this.hlen, g.code, this.line, k);
      }
    }
    const at = (f % PAGES + PAGES) % PAGES * PAGE;
    const none2 = [];
    for (let i = 0; i < a.length; i++) none2.push(i % ENTRY > 1 ? -1e6 : 0);
    this.out.pages(at, none2);
    this.out.pages(at, a);
    this.stats.pages++;
  }
};

// devices/stringline/js/src/stringline_face.ts
inlets = 1;
outlets = 3;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;
var POLL_MS = 10;
var FRAME_MS = 33;
var FACE_FONT = "Ableton Sans Medium";
var state = factory(0).state;
var p = { steps: 2, grid: 1, voice: 0, hlen: 0, hold: 0, line: 0, scale: 3, root: 2 };
var boxes = { line: 0, steps: 2, grid: 1, voice: 0, hlen: 0, tone: 50, strike: 40, decay: 1.4, scale: 3, root: 2 };
var wantLine = 0;
var liveScale = [0, 2, 4, 5, 7, 9, 11];
var liveRoot = 0;
var held = [];
var keysDown = [];
var padDown = 0;
var started = false;
var savedText = "";
var savedLine = -1;
var ownNames = [];
var cleanText = "";
var compiled = compileLine(state, 64, { root: 0, scale: liveScale, held: [] });
var planKey = [];
var midiKey = "";
var compileDue = false;
var planBuf = null;
var pagesBuf = null;
var headBuf = null;
var bound = false;
var names = [];
var follower = new Follower({
  plan: (at, v) => void planBuf?.poke(1, at, v),
  pages: (at, v) => void pagesBuf?.poke(1, at, v)
});
var pollTask = null;
var faults2 = 0;
var paintFaults = 0;
var polls = 0;
function buffers(plan, pages, head) {
  names = [String(plan), String(pages), String(head)];
  bound = false;
  if (pollTask) pollTask.cancel();
  pollTask = new Task(tick);
  pollTask.interval = POLL_MS;
  pollTask.repeat();
}
function bind() {
  planBuf = new Buffer(names[0]);
  pagesBuf = new Buffer(names[1]);
  headBuf = new Buffer(names[2]);
  bound = !(planBuf.framecount() < PLAN_SIZE || pagesBuf.framecount() < PAGES_SIZE || headBuf.framecount() < HEAD_SIZE);
  if (!bound) return;
  follower.reset();
  planKey = [];
  midiKey = "";
  compileDue = true;
}
function param(name, value) {
  const v = Math.round(Number(value)) || 0;
  if (String(name) in boxes) boxes[String(name)] = Number(value);
  switch (String(name)) {
    case "steps":
      p.steps = Math.min(Math.max(v, 0), 2);
      break;
    case "grid":
      p.grid = Math.min(Math.max(v, 0), 2);
      break;
    case "voice":
      p.voice = v > 0 ? 1 : 0;
      break;
    case "hlen":
      p.hlen = Math.min(Math.max(v, 0), 32);
      break;
    case "scale":
      p.scale = Math.min(Math.max(v, 0), SCALE_NAMES.length);
      break;
    case "root":
      p.root = Math.min(Math.max(v, 0), 11);
      break;
    case "line":
      wantLine = Math.min(Math.max(v, 0), 8);
      if (started && wantLine !== p.line) loadLine(wantLine);
      break;
    default:
      return;
  }
  changed();
}
function livescale() {
  const list = [];
  for (let i = 0; i < arguments.length; i++) list.push(Number(arguments[i]));
  liveScale = cleanScale(list);
  changed();
}
function liveroot(n) {
  liveRoot = ((Math.round(Number(n)) || 0) % 12 + 12) % 12;
  changed();
}
function note(pitch, velocity2) {
  const n = Math.round(Number(pitch));
  const list = n < 10 ? keysDown : held;
  if (n >= 10 && n < 24) return;
  const at = list.indexOf(n);
  if (at >= 0) list.splice(at, 1);
  if (Number(velocity2) > 0) list.push(n);
  if (n < 10) sendHold();
  else changed();
}
function sendHold() {
  const key = keysDown.length ? keysDown[keysDown.length - 1] + 1 : 0;
  outlet(0, "holdkey", padDown || key);
}
function stored(name) {
  dictionary(name);
}
function dictionary(name) {
  try {
    const d = new Dict(String(name));
    const data = d.get("data");
    const line2 = Math.round(Number(d.get("line")));
    const s = decode(data);
    if (!s || !(line2 >= 0 && line2 <= 8)) {
      if (!started || savedLine < 0) return;
      savedText = "";
      savedLine = -1;
      loadLine(p.line);
      changed();
      return;
    }
    const text = encode(s).join(" ");
    if (started && (text === savedText || ownNames.indexOf(String(name)) >= 0) && line2 === savedLine) return;
    savedText = text;
    savedLine = line2;
    if (started && line2 !== wantLine) return;
    state = s;
    p.line = line2;
    cleanText = text;
    look.ui.sel = -1;
    look.ui.was = look.ui.say = null;
    changed();
  } catch (e) {
    error("stringline: the stored line cannot be read: " + String(e) + "\n");
  }
}
function ready() {
  if (savedLine !== wantLine) {
    state = factory(wantLine).state;
    p.line = wantLine;
  }
  cleanText = encode(state).join(" ");
  started = true;
  changed();
  mgraphics.redraw();
}
function loadLine(i) {
  state = i === savedLine && decode(savedText.split(" ").map(Number)) || factory(i).state;
  p.line = i;
  cleanText = encode(state).join(" ");
  look.ui.sel = -1;
  look.ui.was = look.ui.say = null;
}
function pickLine(i) {
  const f = factory(i);
  const v = factoryParams(i);
  const again = i === savedLine && savedText !== encode(f.state).join(" ");
  if (i === savedLine) savedLine = -1;
  loadLine(i);
  wantLine = i;
  const now = [
    ["line", i],
    ["steps", v.steps],
    ["grid", v.grid],
    ["voice", v.voice],
    ["hlen", v.hlen],
    ["tone", v.tone * 100],
    ["strike", v.strike * 100],
    ["decay", v.decay],
    ["scale", SCALE_NAMES.indexOf(f.host.scaleName) + 1],
    ["root", f.host.root]
  ];
  for (const [name, x] of now) {
    if (Math.abs(boxes[name] - x) < 1e-3) continue;
    boxes[name] = x;
    if (name in p) p[name] = x;
    outlet(1, name, x);
  }
  if (again) {
    cleanText = "";
    store();
  }
  changed();
}
function setScale(i) {
  if (i !== boxes.scale) {
    boxes.scale = p.scale = i;
    outlet(1, "scale", i);
  }
  changed();
}
function store() {
  const list = encode(state);
  const text = list.join(" ");
  if (!started || text === cleanText) return;
  savedText = cleanText = text;
  savedLine = p.line;
  const d = new Dict();
  ownNames = ownNames.slice(-7).concat(String(d.name));
  d.parse(JSON.stringify({ v: 1, line: p.line, data: list }));
  outlet(2, "dictionary", d.name);
}
function host() {
  return p.scale === 0 ? { root: liveRoot, scale: liveScale, held } : { root: p.root, scale: SCALES[SCALE_NAMES[p.scale - 1]], held };
}
function heardScale() {
  const want = host().scale.join(" ");
  return SCALE_NAMES.findIndex((n) => SCALES[n].join(" ") === want);
}
function changed() {
  compileDue = true;
  compiled = compileLine(state, LOOP_STEPS[p.steps], host());
  look.s = state;
  look.c = compiled;
  look.grid = GRIDS[p.grid];
  look.heard.root = host().root;
  look.heard.scale = heardScale();
  redrawSoon = true;
}
function writeTables() {
  compileDue = false;
  const key = [compiled.plan, p.voice, p.grid];
  if (key.some((x, i) => x !== planKey[i])) follower.setPlan(compiled, p.voice > 0, GRIDS[p.grid]);
  else follower.setCompiled(compiled);
  planKey = key;
  follower.setHoldFor(p.hlen);
  const midi = compiled.midi.join(" ");
  if (midi !== midiKey) follower.setMidi(compiled.midi);
  midiKey = midi;
}
var look = {
  s: state,
  c: compiled,
  p,
  heard: { root: 0, scale: 0 },
  ui: newUi(),
  playing: false,
  beat: 0,
  step: -1,
  grid: 0.25,
  sim: follower.sim,
  ev: follower.ev,
  set(id, value) {
    if (id === "hold") {
      padDown = value;
      sendHold();
    } else if (id === "line") pickLine(value);
    else if (id === "scale") setScale(value);
    else {
      if (p.scale === 0) setScale(Math.max(0, heardScale()) + 1);
      if (value !== boxes.root) {
        boxes.root = p.root = value;
        outlet(1, "root", value);
      }
      changed();
    }
  },
  edit(fn) {
    const s = copy(state);
    fn(s);
    state = s;
    changed();
  },
  info(title, text) {
    faceInfo = title === null ? null : [title, text ?? ""];
  }
};
var faceInfo = null;
var infoKey = "-";
var infoWorks = true;
var SELF = ["Stringline", "Trains on one track. A train that stands at a station sounds. Put the mouse on something to read what it does."];
function showInfo() {
  const z = pointer.over;
  const t = z && z.title ? [z.title, z.text ?? ""] : faceInfo || SELF;
  const key = t.join("\n");
  if (key === infoKey || !infoWorks) return;
  infoKey = key;
  try {
    box.setboxattr("annotation_name", t[0]);
    box.setboxattr("annotation", t[1]);
  } catch (e) {
    infoWorks = false;
  }
}
var rgb = {};
function setInk(hex2) {
  let c = rgb[hex2];
  if (!c) {
    const n = parseInt(hex2.slice(1), 16);
    c = rgb[hex2] = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  mgraphics.set_source_rgba(c[0], c[1], c[2], 1);
}
var surface = {
  fill(r, c) {
    const g = mgraphics;
    setInk(c);
    for (let i = 0; i < r.length; i += 4) g.rectangle(r[i], r[i + 1], r[i + 2], r[i + 3]);
    g.fill();
  },
  stroke(a, c, w) {
    const g = mgraphics;
    setInk(c);
    g.set_line_width(w);
    g.move_to(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) g.line_to(a[i], a[i + 1]);
    g.stroke();
  },
  text(s, x, y, c, size) {
    const g = mgraphics;
    setInk(c);
    g.select_font_face(FACE_FONT);
    g.set_font_size(size);
    g.move_to(x, y);
    g.show_text(s);
  },
  measure(s, size) {
    const g = mgraphics;
    g.select_font_face(FACE_FONT);
    g.set_font_size(size);
    return g.text_measure(s)[0];
  }
};
var kit = new Kit(surface, DARK, { hover: null, active: null });
var pointer = new Pointer(kit, (e) => faceMouse(e, look));
function theme() {
  try {
    const c = colorOf(max.getcolor("live_control_fg"));
    if (c) return luminance(c) > 0.45 ? DARK : LIGHT;
  } catch (e) {
  }
  return DARK;
}
var lastTheme = null;
function paint() {
  try {
    lastTheme = theme();
    kit.begin(lastTheme);
    const g = mgraphics;
    g.set_line_cap("butt");
    g.set_line_join("miter");
    draw(kit, look);
    paintFaults = 0;
  } catch (e) {
    if (paintFaults++ === 0) error("stringline: picture: " + String(e) + "\n");
  }
}
var redrawSoon = true;
var lastFrame = 0;
var lastPicture = "";
function tick() {
  try {
    polls++;
    if (!started) return;
    if (!bound && polls % 10 === 1) bind();
    if (!bound) return;
    if (compileDue) writeTables();
    const a = headBuf.peek(1, 0, HEAD_SIZE);
    if (!a || a.length < HEAD_SIZE) {
      bound = false;
      return;
    }
    const h = readHead(a);
    follower.poll(h);
    look.playing = h.playing;
    look.beat = h.beats;
    look.sim = follower.sim;
    look.ev = follower.ev;
    look.step = h.playing ? follower.sim.k : -1;
    look.grid = GRIDS[p.grid];
    p.hold = h.playing ? h.want : 0;
    faults2 = 0;
    const L = LOOP_STEPS[p.steps];
    const px2 = h.playing ? Math.round(h.beats / look.grid * (512 / L)) : -1;
    const picture = [px2, look.step, h.want, follower.sim.live.length].join(" ");
    const now = Date.now();
    if (polls % 50 === 0 && theme() !== lastTheme) redrawSoon = true;
    if ((picture !== lastPicture || redrawSoon) && now - lastFrame >= FRAME_MS) {
      lastPicture = picture;
      lastFrame = now;
      redrawSoon = false;
      mgraphics.redraw();
    }
  } catch (e) {
    if (faults2++ === 0) error("stringline: " + String(e) + "\n");
  }
}
function diag() {
  const a = headBuf ? headBuf.peek(1, 0, 8) : null;
  const s = follower.stats;
  post("stringline: head " + (a ? Array.from(a).join(" ") : "none") + " | step followed " + follower.sim.k + " | pages " + s.pages + " lines " + s.lines + " lost " + s.lost + " | polls " + polls + " | frames " + [planBuf, pagesBuf, headBuf].map((b) => b ? b.framecount() : 0).join(" ") + " of " + [PLAN_SIZE, PAGES_SIZE, HEAD_SIZE].join(" ") + "\n");
}
var lastPress = 0;
var pressBefore = 0;
function afterMouse() {
  showInfo();
  mgraphics.redraw();
}
function onclick(x, y, _but, cmd, shift) {
  pressBefore = lastPress;
  lastPress = Date.now();
  pointer.press(x, y, lastPress, Number(shift) > 0, Number(cmd) > 0);
  afterMouse();
}
function ondblclick(x, y, _but, cmd, shift) {
  const now = Date.now();
  if (pointer.isDown || now - lastPress > 700 || now - pressBefore < 1400) return;
  pressBefore = lastPress;
  pointer.press(x, y, lastPress + 1, Number(shift) > 0, Number(cmd) > 0);
  pointer.release(x, y, Number(shift) > 0, Number(cmd) > 0);
  store();
  afterMouse();
}
function ondrag(x, y, but, cmd, shift) {
  if (Number(but) > 0) pointer.move(x, y, Number(shift) > 0, Number(cmd) > 0);
  else {
    pointer.release(x, y, Number(shift) > 0, Number(cmd) > 0);
    store();
  }
  afterMouse();
}
var idleKey = "";
function onidle(x, y, but, cmd, shift) {
  if (pointer.isDown && !(Number(but) > 0)) {
    pointer.release(x, y, Number(shift) > 0, Number(cmd) > 0);
    store();
  }
  pointer.move(x, y, Number(shift) > 0, Number(cmd) > 0);
  const u = look.ui;
  const key = [kit.inter.hover, u.hover ? [u.hover.kind, u.hover.train, u.hover.row, u.hover.at, u.hover.stand ? u.hover.stand.a : ""].join() : "", !!u.was, !!u.say].join(" ");
  showInfo();
  if (key !== idleKey) mgraphics.redraw();
  idleKey = key;
}
function onidleout() {
  pointer.out();
  afterMouse();
}
function notifydeleted() {
  if (pollTask) pollTask.cancel();
}
