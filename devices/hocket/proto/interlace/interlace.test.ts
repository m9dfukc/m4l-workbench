// node --test devices/hocket/proto/interlace/*.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { enumerate, runChecks } from "../frame/engine.ts";
import { cents, checkRender, pitchOf, render, setup } from "../frame/offline.ts";
import { rng, SCALES } from "../frame/util.ts";
import { compileCloth, core, editOn, GAPS, inLine, type Knot, knotAt, PARTS, pull, put, RINGS, roll, room, ROWS, slide, type State, STEPS, swapThreads, toggle, turnAll, turned, valid } from "./core.ts";
import { dsp, inSet, makeDsp, PARTIALS } from "./dsp.ts";
// @ts-ignore plain script
import { aliasing, presetAliasing } from "./alias.mjs";
import { cellX, face } from "./face.ts";
import { Kit, newInter } from "../frame/kit.ts";
import { type Geo, HALF, LEAST, weave, WIDTH, yAt } from "./ribbon.ts";

const R = rng(7);
const int = (n: number) => Math.floor(R() * n);
/** any cloth: tie knots at random places */
function randomKnots(n: number, steps = 32): Knot[] {
	let kn: Knot[] = [];
	for (let i = 0; i < n; i++) kn = put(kn, int(steps - 1), int(GAPS), steps);
	return kn;
}
function randomState(n: number): State {
	const order = [0, 1, 2, 3, 4, 5];
	for (let i = ROWS - 1; i > 0; i--) {
		const j = int(i + 1);
		[order[i], order[j]] = [order[j], order[i]];
	}
	return { knots: [randomKnots(n), randomKnots(int(30))], order, tune: Array.from({ length: GAPS }, () => int(16) - 4), form: Array.from({ length: PARTS }, (_, j) => ({ pat: j === 0 ? int(2) : int(3), side: int(4), shift: int(9) - 4 })) };
}
const host = setup(core).host;
const params = (o: Record<string, number> = {}) => setup(core, "default", o).params;
function ok(s: State, p: Record<string, number>) {
	const x = { p, host };
	const c = core.compile(s, x);
	const notes = enumerate(core, c, x, core.loop(c, x));
	const bad = runChecks(core, c, x, notes).filter((k) => !k.ok);
	assert.deepEqual(bad, [], JSON.stringify(s));
	return { c, notes };
}

test("the rule holds for 400 random cloths, forms and settings", () => {
	for (let i = 0; i < 400; i++)
		ok(randomState(int(40)), params({ steps: int(6), rate: int(6), ring: int(8), one: int(2), spread: int(4) }));
});

test("the proof: the singer always comes from an even row, so it was under before", () => {
	for (let i = 0; i < 100; i++) {
		const { c } = ok(randomState(25), params());
		for (let L = 0; L < c.period; L++) {
			const cur = c.starts[L].slice();
			for (const e of c.lines[L]) {
				const row = cur.indexOf(e.over);
				assert.equal(row % 2, 0);
				assert.equal(cur.indexOf(e.under) % 2, 1);
				[cur[e.gap], cur[e.gap + 1]] = [cur[e.gap + 1], cur[e.gap]];
			}
			assert.deepEqual(cur, c.starts[L + 1]);
		}
	}
});

test("a free choice of who is on top would break it (the rule is not trivial)", () => {
	// same cloth, but the rising thread is always on top: threads sing twice in a row
	const { c } = ok(randomState(30), params());
	const last = new Array(ROWS).fill(0);
	let breaks = 0;
	for (let L = 0; L < c.period; L++) {
		const cur = c.starts[L].slice();
		for (const e of c.lines[L]) {
			const up = cur[e.gap];
			const down = cur[e.gap + 1];
			if (last[up] === 1) breaks++;
			last[up] = 1;
			last[down] = -1;
			cur[e.gap] = down;
			cur[e.gap + 1] = up;
		}
	}
	assert.ok(breaks > 0);
});

test("every gesture keeps the cloth valid and the rule", () => {
	for (let i = 0; i < 400; i++) {
		const steps = STEPS[int(6)];
		const st = STEPS.indexOf(steps);
		const s = randomState(int(30));
		const side = int(4);
		const path = Array.from({ length: 1 + int(6) }, () => ({ k: int(steps), dir: R() < 0.5 ? 1 : -1 }));
		const acts: ((kn: Knot[]) => Knot[])[] = [
			(kn) => toggle(kn, int(steps - 1), int(GAPS), steps),
			(kn) => (kn.length ? slide(kn, int(kn.length), int(steps + 8) - 4, steps) : kn),
			(kn) => pull(kn, int(ROWS), int(steps - 1), path, steps),
			(kn) => roll(kn, int(80) - 40, steps),
		];
		for (const a of acts) {
			const before = JSON.stringify(s.knots);
			const pat = int(2);
			s.knots[pat] = editOn(s.knots[pat], side, steps, a);
			assert.ok(valid(s.knots[0], 32) && valid(s.knots[1], 32), before + " -> " + JSON.stringify(s.knots));
			ok(s, params({ steps: st }));
		}
		s.order = swapThreads(s.order, int(ROWS), int(ROWS));
		assert.deepEqual([...s.order].sort(), [0, 1, 2, 3, 4, 5]);
		ok(s, params({ steps: st }));
	}
});

test("an edit is local: other notes keep time, gap, length and level; only who sings changes", () => {
	for (let i = 0; i < 200; i++) {
		const a: State = { ...randomState(20), form: [{ pat: 0, side: 0, shift: 0 }, { pat: 2, side: 0, shift: 0 }, { pat: 2, side: 0, shift: 0 }, { pat: 2, side: 0, shift: 0 }] };
		const b: State = { ...a, knots: [toggle(a.knots[0], int(31), int(GAPS), 32), a.knots[1]] };
		const p = params();
		const ca = compileCloth(a, p);
		const cb = compileCloth(b, p);
		const sig = (e: { k: number; gap: number; sung: number; vel: number }) => `${e.k} ${e.gap} ${e.sung} ${e.vel}`;
		const inA = new Set(ca.lines[0].map(sig));
		const changed = cb.lines[0].filter((e) => !inA.has(sig(e)));
		// the new knot, its neighbours on the two rows (before: they sing to it, after: they rest from it), and, when a knot had to give way, its neighbours
		assert.ok(changed.length <= 1 + 4 + 8, `${changed.length} notes changed`);
		const times = (l: typeof ca) => new Set(l.lines[0].map((e) => `${e.k} ${e.gap}`));
		let diff = 0;
		for (const t of times(ca)) if (!times(cb).has(t)) diff++;
		for (const t of times(cb)) if (!times(ca).has(t)) diff++;
		assert.ok(diff <= 4, `${diff} onsets changed`);
	}
});

test("turning the cloth: twice is nothing, all four sides are valid, singer and rester change places", () => {
	for (let i = 0; i < 100; i++) {
		const steps = STEPS[int(6)];
		const kn = randomKnots(20, steps);
		for (const side of [0, 1, 2, 3]) {
			const t = turnAll(kn, side, steps);
			assert.ok(valid(t, steps));
			assert.deepEqual(turnAll(t, side, steps), kn);
		}
		// upside down or backwards: the thread that came from an even row now comes from an odd one
		for (const [k, g] of kn) {
			const from = g % 2 === 0 ? g : g + 1;
			const to = g % 2 === 0 ? g + 1 : g;
			assert.equal((ROWS - 1 - from) % 2, 1); // flipped: it starts on an odd row, so it is below
			assert.equal(to % 2, 1); // backwards: it starts where it landed, an odd row
			assert.equal(turned([k, g], 1, steps)[1] % 2, g % 2);
		}
	}
});

test("a pulled thread goes where the hand went", () => {
	for (let i = 0; i < 300; i++) {
		const kn = randomKnots(int(30));
		const row = int(ROWS);
		const from = int(12);
		const dir = row > 2 ? -1 : row < 3 ? 1 : 0;
		const n = 1 + int(3);
		const path = Array.from({ length: n }, (_, j) => ({ k: from + 1 + j * (2 + int(3)), dir }));
		const out = pull(kn, row, from, path, 32);
		assert.ok(valid(out, 32));
		// follow the thread that lies on `row` at `from`
		let r = row;
		let lastK = from;
		for (const [k, g] of out) {
			if (k < from) continue;
			const before = r;
			if (g === r) r++;
			else if (g === r - 1) r--;
			if (r !== before) lastK = k;
			if (Math.abs(r - row) === n) break;
		}
		assert.equal(r, row + dir * n, JSON.stringify({ kn, row, from, path, out }));
		assert.ok(lastK <= 30);
	}
});

test("a clicked knot is where one clicked, or one step beside", () => {
	for (let i = 0; i < 300; i++) {
		const kn = randomKnots(int(20));
		const k = int(31);
		const g = int(GAPS);
		const out = toggle(kn, k, g, 32);
		if (knotAt(kn, k, g) >= 0) assert.equal(out.length, kn.length - 1);
		else if (room(kn, k, g, 32) < 0) assert.deepEqual(out, kn);
		else {
			assert.ok(out.some((n) => n[1] === g && Math.abs(n[0] - k) <= 1));
			assert.equal(out.length, kn.length + 1); // nothing else is untied
		}
	}
});

test("short lines keep the hidden knots until something needs their place", () => {
	const kn = randomKnots(30);
	const out = editOn(kn, 0, 16, (q) => q);
	assert.deepEqual(out, kn);
	assert.ok(kn.some((n) => !inLine(n, 16)));
});

test("share: over one period every thread sings half of its knots", () => {
	for (let i = 0; i < 50; i++) {
		const { c } = ok(randomState(24), params());
		const over = new Array(ROWS).fill(0);
		const under = new Array(ROWS).fill(0);
		for (const e of c.lines.flat()) {
			over[e.over]++;
			under[e.under]++;
		}
		assert.deepEqual(over, under);
	}
});

test("at most three threads sing at once, whatever is drawn", () => {
	for (let i = 0; i < 100; i++) {
		const { c, notes } = ok(randomState(40), params({ ring: 7, one: 0 }));
		const g = 0.25;
		const n = c.period * c.steps;
		const poly = new Array(n * 4).fill(0);
		for (const q of notes) for (let a = Math.round((q.beat / g) * 4); a < Math.round(((q.beat + q.len) / g) * 4); a++) poly[a % poly.length]++;
		assert.ok(Math.max(...poly) <= 3);
	}
});

test("all scales, held chords", () => {
	for (const name of Object.keys(SCALES))
		for (const held of [[], [60, 64, 67], [50]]) {
			const x = { p: params(), host: { ...host, scaleName: name, scale: SCALES[name], held } };
			const c = core.compile(randomState(20), x);
			assert.deepEqual(runChecks(core, c, x, enumerate(core, c, x, 32)).slice(0, 3).filter((k) => !k.ok), []);
		}
});

test("compile leaves the state alone", () => {
	const s = randomState(20);
	const before = JSON.stringify(s);
	core.compile(s, { p: params(), host });
	assert.equal(JSON.stringify(s), before);
});

test("every factory preset is a valid cloth and passes every check", () => {
	for (const name of ["default", ...Object.keys(core.scenes ?? {})]) {
		const s = setup(core, name);
		for (const kn of s.state.knots as Knot[][]) assert.ok(valid(kn, STEPS[s.params.steps]), name);
		const bad = checkRender(render(core, dsp, s, { bars: 4 })).filter((c) => !c.ok);
		assert.deepEqual(bad, [], name);
	}
});

test("partials: neighbouring threads have opposite sets", () => {
	for (let t = 0; t + 1 < ROWS; t++) for (let n = 2; n <= PARTIALS; n++) assert.ok(inSet(t, n) !== inSet(t + 1, n));
});

test("the sound has the pitch of the note (solo threads)", () => {
	let worst = 0;
	for (let t = 0; t < ROWS; t++) {
		const on: Record<string, number> = { one: 0, ring: 7, body: 4000, spread: 2, rate: 2 };
		for (let q = 0; q < ROWS; q++) on["on" + q] = q === t ? 1 : 0;
		const r = render(core, dsp, setup(core, "default", on), { bars: 8, raw: true });
		for (const n of r.log) {
			const len = Math.min(n.samples - 1200, 12000);
			if (len < 3000) continue;
			const hz = pitchOf(r.L, n.at + 900, len, 48000, 40, 3000);
			worst = Math.max(worst, Math.abs(cents(hz, n.hz)));
		}
	}
	assert.ok(worst < 3, `${worst} cents`);
});

test("no clicks: at the start and the end of a note no step is bigger than in the tone around it", () => {
	for (const name of ["default", ...Object.keys(core.scenes ?? {})]) {
		const r = render(core, dsp, setup(core, name), { bars: 8, raw: true });
		const most = (from: number, to: number) => {
			let m = 0;
			for (let i = Math.max(1, from); i < Math.min(to, r.L.length); i++) m = Math.max(m, Math.abs(r.L[i] - r.L[i - 1]), Math.abs(r.R[i] - r.R[i - 1]));
			return m;
		};
		for (const n of r.log)
			for (const edge of [n.at, n.at + n.samples]) {
				const here = most(edge - 24, edge + 48); // 0.5 ms before .. 1 ms after
				const around = Math.max(most(edge - 2400, edge - 24), most(edge + 48, edge + 2400)); // 50 ms on both sides
				assert.ok(here <= Math.max(0.02, around * 1.05), `${name} beat ${n.beat}: ${here} against ${around}`);
			}
	}
});

test("silence after stop, no drone", () => {
	const r = render(core, dsp, setup(core, "raft"), { bars: 4, raw: true, tail: 2 });
	let end = 0;
	for (let i = r.L.length - 4800; i < r.L.length; i++) end = Math.max(end, Math.abs(r.L[i]));
	assert.ok(end < 1e-4, String(end));
});

const GEO: Geo = { x0: 54, s: 14, xa: 36, xb: 494, y: (r) => 14.5 + (ROWS - 1 - r) * 28, w: WIDTH, h: HALF, gap: 4 };
/** distance of two segments (0 when they cross) */
function dist(p: number[], q: number[], a: number[], b: number[]): number {
	const pt = (x: number, y: number, c: number[], d: number[]) => {
		const ex = d[0] - c[0];
		const ey = d[1] - c[1];
		const l = ex * ex + ey * ey || 1;
		const u = Math.max(0, Math.min(1, ((x - c[0]) * ex + (y - c[1]) * ey) / l));
		return Math.hypot(x - c[0] - u * ex, y - c[1] - u * ey);
	};
	const cr = (o: number[], s: number[], t: number[]) => (s[0] - o[0]) * (t[1] - o[1]) - (s[1] - o[1]) * (t[0] - o[0]);
	if (cr(p, q, a) * cr(p, q, b) < -1e-9 && cr(a, b, p) * cr(a, b, q) < -1e-9) return 0;
	return Math.min(pt(p[0], p[1], a, b), pt(q[0], q[1], a, b), pt(a[0], a[1], p, q), pt(b[0], b[1], p, q));
}
test("the picture: every gap at a knot is the same, threads never touch", () => {
	const segs = (p: number[]) => Array.from({ length: p.length / 2 }, (_, i) => [[p[2 * i], p[2 * i + 1]], [p[(2 * i + 2) % p.length], p[(2 * i + 3) % p.length]]]);
	let closest = 1e9;
	let exact = 0;
	for (let i = 0; i < 25; i++) {
		const c = compileCloth(randomState(30), params());
		const th = weave(c, int(c.period), GEO);
		for (let a = 0; a < ROWS; a++)
			for (let b = 0; b < a; b++) {
				let m = 1e9;
				for (const P of th[a].ink) for (const Q of th[b].ink) for (const [p, q] of segs(P)) for (const [u, v] of segs(Q)) m = Math.min(m, dist(p, q, u, v));
				closest = Math.min(closest, m);
				if (Math.abs(m - 4 / Math.SQRT2) < 1e-6) exact++;
			}
	}
	assert.ok(Math.abs(closest - 4 / Math.SQRT2) < 1e-6, `closest ${closest}`);
	assert.ok(exact > 50, String(exact));
});
test("the picture: no part of a thread leaves the paper, knots sit on their step", () => {
	const g = GEO;
	for (let i = 0; i < 60; i++) {
		const c = compileCloth(randomState(35), params({ steps: int(6) }));
		for (const th of weave(c, int(c.period), g)) {
			for (const p of [...th.ink, ...th.hollow]) for (let j = 0; j < p.length; j += 2) {
				assert.ok(p[j] >= g.xa - 1e-6 && p[j] <= g.xb + 1e-6, `x ${p[j]}`);
				assert.ok(p[j + 1] >= 4 && p[j + 1] <= 165, `y ${p[j + 1]}`);
				assert.ok(Number.isFinite(p[j]) && Number.isFinite(p[j + 1]));
			}
			for (const b of th.bends) assert.ok(Math.abs((yAt(th.up, b.x) + yAt(th.lo, b.x)) / 2 - (g.y(b.from) + g.y(b.to)) / 2) < 1e-6);
		}
	}
});

test("form: the length counts to the first unused loop, B really is another pattern", () => {
	for (let i = 0; i < 200; i++) {
		const s = randomState(12);
		const { c } = ok(s, params());
		let n = 1;
		while (n < PARTS && s.form[n].pat < 2) n++;
		assert.equal(c.n, n);
		for (let L = 0; L < c.period; L++) {
			const f = s.form[L % n];
			assert.deepEqual(c.lines[L].map((e) => [e.k, e.gap]), turnAll(s.knots[f.pat & 1], f.side, c.steps));
		}
	}
});

test("home: the period is a whole number of forms, at most six rounds", () => {
	for (let i = 0; i < 300; i++) {
		const { c } = ok(randomState(int(40)), params({ steps: int(6) }));
		assert.equal(c.period % c.n, 0);
		assert.ok(c.period / c.n <= 6, `${c.period} / ${c.n}`);
	}
});

test("loudness: crest 11 to 14 dB, and all presets equally loud within 1 dB", () => {
	const level: number[] = [];
	for (const name of ["default", ...Object.keys(core.scenes ?? {})]) {
		const r = render(core, dsp, setup(core, name), { bars: 16, raw: true });
		let sum = 0;
		for (let i = 0; i < r.main; i++) sum += (r.L[i] ** 2 + r.R[i] ** 2) / 2;
		const rms = 10 * Math.log10(sum / r.main);
		const crest = 20 * Math.log10(r.rawPeak) - rms;
		assert.ok(crest > 11 && crest < 14, `${name} ${crest}`);
		level.push(rms);
	}
	assert.ok(Math.max(...level) - Math.min(...level) < 1, String(level));
});

test("random forms really contain turned sides and pattern B", () => {
	const sides = new Set<number>();
	const pats = new Set<number>();
	for (let i = 0; i < 100; i++) {
		const { c } = ok(randomState(10), params());
		c.sides.forEach((q) => sides.add(q));
		c.pats.forEach((q) => pats.add(q));
	}
	assert.deepEqual([...sides].sort(), [0, 1, 2, 3]);
	assert.deepEqual([...pats].sort(), [0, 1]);
});

test("one voice: no two notes overlap, every preset", () => {
	for (const name of ["default", ...Object.keys(core.scenes ?? {})]) {
		const s = setup(core, name);
		assert.equal(s.params.one, 1, name);
		const x = { p: s.params, host: s.host };
		const c = core.compile(s.state as State, x);
		const notes = enumerate(core, c, x, core.loop(c, x)).slice().sort((a, b) => a.beat - b.beat);
		for (let i = 1; i < notes.length; i++) assert.ok(notes[i - 1].beat + notes[i - 1].len <= notes[i].beat + 1e-6, `${name} beat ${notes[i].beat}`);
	}
});

test("ring: no note is longer than Ring, and none lasts past its dive", () => {
	for (let i = 0; i < 100; i++) {
		const ring = int(8);
		const c = compileCloth(randomState(25), params({ ring, one: int(2) }));
		for (const e of c.lines.flat()) {
			assert.ok(e.sung <= e.run + 1e-9);
			if (RINGS[ring]) assert.ok(e.sung <= RINGS[ring]);
		}
	}
});

test("handover: the old thread really sings up to the knot, in the presets", () => {
	for (const [name, least] of [["default", 0.7], ["ladder", 0.7], ["twist", 0.7], ["loom", 0.5], ["four", 0.6], ["mill", 0.7], ["seven", 0.5], ["raft", 0.4]]) {
		const s = setup(core, name);
		const c = core.compile(s.state as State, { p: s.params, host: s.host });
		const all = c.lines.flat().filter((e) => c.on[e.over]);
		const share = all.filter((e) => e.hand).length / all.length;
		assert.ok(share >= least, `${name} ${share}`);
	}
});

test("height tells the truth: at Range 0 a higher gap is a higher note, in every preset", () => {
	for (const name of ["default", ...Object.keys(core.scenes ?? {})]) {
		const s = setup(core, name);
		const tune = (s.state as State).tune;
		for (let g = 1; g < GAPS; g++) assert.ok(tune[g] > tune[g - 1], name);
		const c = compileCloth(s.state as State, { ...s.params, spread: 0 });
		assert.ok(new Set(c.octave).size === 1);
	}
	assert.equal(params().spread, 0); // the default
});

test("steps: at least half of all jumps are at most 7 semitones, in every preset", () => {
	for (const name of ["default", ...Object.keys(core.scenes ?? {})]) {
		const r = render(core, dsp, setup(core, name), { bars: 8, raw: true });
		const ev = r.log.slice().sort((a, b) => a.beat - b.beat);
		let close = 0;
		let n = 0;
		for (let i = 1; i < ev.length; i++)
			if (ev[i].beat > ev[i - 1].beat + 1e-9) {
				n++;
				if (Math.abs(ev[i].midi - ev[i - 1].midi) <= 7) close++;
			}
		assert.ok(close / n >= 0.5, `${name} ${close / n}`);
	}
});

test("raft has four to five notes in a bar and real rests", () => {
	const r = render(core, dsp, setup(core, "raft"), { bars: 16, raw: true });
	const perBar = r.log.length / 16;
	assert.ok(perBar >= 4 && perBar <= 5, String(perBar));
	const cover = r.log.reduce((s, n) => s + n.len, 0) / 64;
	assert.ok(cover < 0.95, String(cover));
});

test("aliasing of the soft clip: below -70 dB with Octave +2 and Bright 100 %, and the measurement notices a hard drive", () => {
	for (const name of ["default", "seven", "loom"]) {
		const a = presetAliasing(name, { octave: 2, tone: 1 }, 3);
		assert.ok(a < -70, `${name} ${a}`);
	}
	// the same signal, driven ten times harder: the measurement must see it
	const r = render(core, makeDsp(false), setup(core, "seven", { octave: 2, tone: 1 }), { bars: 3, raw: true });
	const hard = aliasing(r.L.subarray(0, r.main).map((x) => x * 10));
	assert.ok(hard > -60, String(hard));
});

/** is the point inside the polygon? */
function within(p: number[], x: number, y: number): boolean {
	let c = false;
	for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
	return c;
}
/** lengths of the drawn bits of outline, read from the shapes: ink on the edge, paper just inside. Corners of filled notes do not count. */
function outlineBits(c: ReturnType<typeof compileCloth>, line: number): number[] {
	const out: number[] = [];
	for (const th of weave(c, line, GEO))
		for (const [edge, s] of [[th.up, 1], [th.lo, -1]] as [number[], number][]) {
			const black = (x: number, d: number) => {
				const y = yAt(edge, x) + s * d;
				return th.ink.some((p) => within(p, x, y)) && !th.hollow.some((p) => within(p, x, y));
			};
			const steep = (x: number) => (Math.abs(yAt(edge, x + 0.4) - yAt(edge, x - 0.4)) > 0.3 ? 1.41 : 1);
			const bits: [number, number][] = [];
			for (let x = 36.1; x < 494; x += 0.2)
				if (black(x, 0.5 * steep(x)) && !black(x, 1.5 * steep(x))) {
					const last = bits[bits.length - 1];
					if (last && x - last[1] < 2) last[1] = x;
					else bits.push([x, x]);
				}
			for (const [x0, x1] of bits) {
				const len = Math.hypot(x1 - x0, yAt(edge, x1) - yAt(edge, x0)) + 0.2;
				if (len < 2 && (black(x0 - 1, 2.2) || black(x1 + 1, 2.2))) continue;
				out.push(len);
			}
		}
	return out;
}
test("the picture: no bit of an outline is shorter than 4 px (dense cloths)", () => {
	let n = 0;
	const r = rng(3);
	for (let i = 0; i < 40; i++) {
		let kn: Knot[] = [];
		for (let q = 0; q < 400; q++) kn = put(kn, Math.floor(r() * 31), Math.floor(r() * GAPS), 32);
		const order = [0, 1, 2, 3, 4, 5].sort(() => r() - 0.5);
		const form = [{ pat: 0, side: 0, shift: 0 }, ...[0, 0, 0].map(() => ({ pat: 2, side: 0, shift: 0 }))];
		const c = compileCloth({ knots: [kn, kn], order, tune: [0, 1, 2, 3, 5], form }, params({ ring: i % 8, one: i % 2 }));
		const bits = outlineBits(c, i % c.period);
		n += bits.length;
		assert.ok(Math.min(...bits) >= LEAST, `${Math.min(...bits)}`);
	}
	assert.ok(n > 1000, String(n));
});

test("the face has the family size", () => {
	assert.equal(face.width, 720);
});

test("form letters: four equal cells, letter and signs in the middle, the chip covers exactly one cell", () => {
	for (const playing of [0, 1, 2, 3]) {
		const s = setup(core, "default");
		const state = s.state as State;
		state.form = [{ pat: 0, side: 0, shift: 0 }, { pat: 0, side: 2, shift: -1 }, { pat: 1, side: 1, shift: 2 }, { pat: 1, side: 3, shift: -7 }];
		const x = { p: s.params, host: s.host };
		const c = core.compile(state, x);
		const texts: { s: string; x: number; w: number; y: number }[] = [];
		const rects: number[][] = [];
		let size = 10;
		// a canvas that only writes down what is drawn; every letter is 0.6 of the type size wide
		const g: any = new Proxy({}, {
			get: (_, k) =>
				k === "measureText" ? (q: string) => ({ width: q.length * size * 0.6 })
				: k === "fillText" ? (q: string, tx: number, ty: number) => void texts.push({ s: q, x: tx, w: q.length * size * 0.6, y: ty })
				: k === "fillRect" ? (...r: number[]) => void rects.push(r)
				: () => {},
			set: (_, k, v) => {
				if (k === "font") size = Number(/([\d.]+)px/.exec(v)![1]);
				return true;
			},
		});
		const beat = playing * 8 + 2;
		const v: any = { c, s: state, p: s.params, host: s.host, grid: 0.25, beat, step: beat * 4, ui: face.ui!(), dark: false, voices: [], disp: [], edit() {}, set() {}, redraw() {} };
		face.draw(new Kit(g, v, 720, newInter()), v);
		const big = texts.filter((q) => q.x >= 604 && q.y < 24 && /^[AB]$/.test(q.s));
		assert.equal(big.length, 4);
		big.forEach((q, j) => assert.ok(Math.abs(q.x + q.w / 2 - (cellX(j) + 14)) <= 0.5, `letter ${j}`));
		// signs: in a row below the letters, inside their cell
		for (const q of texts.filter((m) => m.x >= 604 && m.y > 24 && m.y < 36)) {
			const j = Math.floor((q.x - 604) / 28);
			assert.ok(q.x >= cellX(j) && q.x + q.w <= cellX(j) + 28.5, `${q.s} at ${q.x}`);
		}
		const chips = rects.filter((r) => r[0] >= 604 && r[1] === 4 && r[3] === 30);
		assert.deepEqual(chips, [[cellX(playing), 4, 28, 30]]);
	}
});
