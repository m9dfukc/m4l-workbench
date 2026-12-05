import assert from "node:assert/strict";
import { test } from "node:test";
import { enumerate, makeHost, runChecks, setupOf } from "../frame/engine.ts";
import type { Ctx } from "../frame/types.ts";
import { inScale, pDefaults, rng, SCALES } from "../frame/util.ts";
import { at, BARWALK, type Beam, canSplit, canSwap, compileState, type Compiled, core, countLeaves, depthOf, isBeam, LEAD, type Leaf, locate, Machine, MAX_DEPTH, MAX_LEAVES, mirror, type Node, setDegree, setHook, setKind, setShape, setStart, setUnits, SOLID, split, type State, strikes, swap, unhook, units, WALK, walkOf } from "./core.ts";
import { pose, rest, toCome, turn } from "./layout.ts";

const ctx = (over: Record<string, number> = {}): Ctx => ({ p: { ...pDefaults(core.params), ...over }, host: makeHost(core) });
const FREE = 0;
/** never starts again, not even after the 64 bars of Free */
const endless = (s: State, over: Record<string, number> = {}): Compiled => {
	const c = compileState(s, ctx({ form: FREE, ...over }));
	c.restart = 0;
	return c;
};

function randomTree(r: () => number): State {
	let left = MAX_LEAVES;
	const leaf = (): Node => ({ k: Math.floor(r() * 3) as 0 | 1 | 2, d: Math.floor(r() * 16), q: Math.floor(r() * 6) - 2 });
	const grow = (depth: number): Node => {
		if (depth === MAX_DEPTH || left <= 1 || (depth > 0 && r() < 0.4)) return leaf();
		left--;
		const n = 2 + Math.floor(r() * 7);
		return { n, a: 1 + Math.floor(r() * (n - 1)), o: Math.floor(r() * n), l: grow(depth + 1), r: grow(depth + 1) };
	};
	return { root: grow(0) as Beam };
}
function paths(x: Node, p = ""): string[] {
	return isBeam(x) ? [p, ...paths(x.l, p + "l"), ...paths(x.r, p + "r")] : [p];
}
function valid(s: State): void {
	assert.ok(isBeam(s.root));
	assert.ok(countLeaves(s.root) <= MAX_LEAVES);
	assert.ok(depthOf(s.root) <= MAX_DEPTH);
	for (const p of paths(s.root)) {
		const x = at(s, p);
		if (isBeam(x)) assert.ok(x.n >= 2 && x.n <= 8 && x.a >= 1 && x.a < x.n && x.o >= 0 && x.o < x.n && Number.isInteger(x.a) && Number.isInteger(x.o));
		else assert.ok(x.d >= 0 && x.d <= 15 && Number.isInteger(x.d) && x.k >= 0 && x.k <= 2 && x.q >= -2 && x.q <= 3);
	}
}
/** closed formula = tipping beams, shares, balance */
function rule(s: State): Compiled {
	const c = endless(s);
	const m = new Machine(c);
	const steps = Math.min(c.period, 6000);
	const got = new Array(c.leaves.length).fill(0);
	for (let k = 0; k < steps + 40; k++) {
		const i = locate(c, k);
		assert.equal(i, m.pulse(), `step ${k}`);
		if (k < steps) got[i]++;
	}
	if (steps === c.period) {
		c.leaves.forEach((f, i) => assert.equal(got[i] * f.den, f.num * c.period, "share"));
		for (let k = 0; k < Math.min(steps, 500); k++) assert.equal(locate(c, k), locate(c, k + c.period), "period");
	}
	const w = (r: number) => (r < 0 ? c.leaves[~r].weight : c.beams[r].w);
	for (const b of c.beams) assert.ok(Math.abs(b.a * w(b.l) - (b.n - b.a) * w(b.r)) < 1e-12, "balance");
	assert.ok(Math.abs(c.leaves.reduce((q, f) => q + f.num / f.den, 0) - 1) < 1e-12, "shares add up to one");
	assert.ok(Math.abs(c.leaves.reduce((q, f) => q + f.weight, 0) - 1) < 1e-12, "weights add up to one");
	return c;
}

test("rule: 400 random mobiles, formula = tipping beams, exact shares, balance", () => {
	const r = rng(1);
	for (let i = 0; i < 400; i++) {
		const s = randomTree(r);
		valid(s);
		rule(s);
	}
});

test("rule: a beam counts only its own pulses, also after a jump", () => {
	const r = rng(2);
	for (let i = 0; i < 60; i++) {
		const c = compileState(randomTree(r), ctx({ form: FREE }));
		const m = new Machine(c);
		const seq: number[] = [];
		const cnt: number[][] = [];
		for (let k = 0; k < 300; k++) {
			cnt.push([...m.count]);
			seq.push(m.pulse());
		}
		const u = new Int32Array(8);
		for (let j = 0; j < 60; j++) {
			const k = Math.floor(r() * 300);
			assert.equal(locate(c, k), seq[k]);
			units(c, k, u);
			assert.deepEqual([...u.slice(0, c.beams.length)], cnt[k]);
		}
	}
});

test("rule: a tree of 1:1 beams is a disjoint covering system", () => {
	const L: Leaf = { k: 0, d: 0, q: 0 };
	const b = (l: Node, r: Node): Beam => ({ n: 2, a: 1, o: 0, l, r });
	const c = compileState({ root: b(b(L, b(L, L)), b(L, L)) }, ctx({ form: FREE }));
	// every leaf has one fixed period 2^depth and one offset
	c.leaves.forEach((f, i) => {
		const hits = Array.from({ length: 64 }, (_, k) => k).filter((k) => locate(c, k) === i);
		const per = 1 << f.depth;
		hits.forEach((h, j) => assert.equal(h, hits[0] + j * per));
	});
});

test("gestures: 3000 random edits keep the rule, the limits and the scale", () => {
	const r = rng(3);
	let s = core.init();
	const x = ctx();
	for (let i = 0; i < 3000; i++) {
		const all = paths(s.root);
		const p = all[Math.floor(r() * all.length)];
		const q = all[Math.floor(r() * all.length)];
		const nd = at(s, p);
		s = structuredClone(s);
		const g = Math.floor(r() * 8);
		if (isBeam(nd)) {
			if (g === 0) setHook(s, p, r() * 12 - 2);
			else if (g === 1) setUnits(s, p, r() * 12 - 1);
			else if (g === 2) setStart(s, p, Math.floor(r() * 30) - 15);
			else if (g === 3) mirror(s, p);
			else if (g === 4 && r() < 0.5) unhook(s, p);
			else swap(s, p, q);
		} else if (g < 1) setShape(s, p, r() * 10 - 5);
		else if (g < 2) setDegree(s, p, r() * 40 - 10);
		else if (g < 4) setKind(s, p, Math.floor(r() * 3) as 0 | 1 | 2);
		else if (g < 6) split(s, p);
		else swap(s, p, q);
		valid(s);
		if (i % 10 === 0) {
			rule(s);
			const c = compileState(s, x);
			for (const n of enumerate(core, c, x, 32)) {
				assert.ok(inScale(n.midi, x.host));
				assert.ok(Math.abs(n.beat / c.grid - Math.round(n.beat / c.grid)) < 1e-9);
			}
		}
	}
});

test("gesture: hanging a beam on a plate changes nobody else's steps", () => {
	const r = rng(4);
	for (let i = 0; i < 200; i++) {
		const s = randomTree(r);
		const leaves = paths(s.root).filter((p) => !isBeam(at(s, p)) && canSplit(s, p));
		if (!leaves.length) continue;
		const p = leaves[Math.floor(r() * leaves.length)];
		const a = compileState(s, ctx({ form: FREE }));
		const t = structuredClone(s);
		split(t, p);
		const b = compileState(t, ctx({ form: FREE }));
		for (let k = 0; k < 200; k++) {
			const pa = a.leaves[locate(a, k)].path;
			const pb = b.leaves[locate(b, k)].path;
			if (pa === p) assert.ok(pb === p + "l" || pb === p + "r");
			else assert.equal(pa, pb);
		}
	}
});

test("gesture: sliding a hook keeps the number of units, so everybody above keeps their steps", () => {
	const r = rng(5);
	for (let i = 0; i < 200; i++) {
		const s = randomTree(r);
		const beams = paths(s.root).filter((p) => isBeam(at(s, p)));
		const p = beams[Math.floor(r() * beams.length)];
		const t = structuredClone(s);
		setHook(t, p, 1 + Math.floor(r() * 7));
		const a = compileState(s, ctx({ form: FREE }));
		const b = compileState(t, ctx({ form: FREE }));
		for (let k = 0; k < 200; k++) {
			const pa = a.leaves[locate(a, k)].path;
			const pb = b.leaves[locate(b, k)].path;
			assert.equal(pa.startsWith(p), pb.startsWith(p));
			if (!pa.startsWith(p)) assert.equal(pa, pb);
		}
	}
});

test("gesture: swap moves branches and loses nothing; illegal swaps are refused", () => {
	const r = rng(6);
	for (let i = 0; i < 300; i++) {
		const s = randomTree(r);
		const all = paths(s.root);
		const p = all[Math.floor(r() * all.length)];
		const q = all[Math.floor(r() * all.length)];
		const before = JSON.stringify(s);
		const names = (z: State) => paths(z.root).map((w) => JSON.stringify(isBeam(at(z, w)) ? { n: (at(z, w) as Beam).n } : at(z, w))).sort();
		const was = names(s);
		const ok = canSwap(s, p, q);
		swap(s, p, q);
		if (!ok) assert.equal(JSON.stringify(s), before);
		else {
			valid(s);
			assert.deepEqual(names(s), was);
			swap(s, p, q);
			assert.equal(JSON.stringify(s), before);
		}
	}
});

test("one line: notes of one step, a held note ends where the next pulse leaves", () => {
	const r = rng(7);
	for (let i = 0; i < 100; i++) {
		const s = randomTree(r);
		for (const form of [1, 7, FREE]) {
			const x = ctx({ form, one: 0 });
			const c = compileState(s, x);
			const owner = new Map<number, number>();
			const starts = new Set<number>();
			for (const n of enumerate(core, c, x, 64)) {
				const run = Math.round(n.len / c.grid);
				starts.add(n.step);
				for (let k = n.step; k < n.step + run; k++) {
					assert.ok(!owner.has(k), "two notes on one step");
					owner.set(k, n.voice);
					assert.equal(locate(c, k), n.voice);
				}
			}
			// every pulse on a plate that can sound is part of a note
			for (let k = 0; k < 250; k++) {
				const f = c.leaves[locate(c, k)];
				assert.equal(owner.has(k), f.k !== LEAD, `step ${k}`);
				if (f.k === SOLID && k > 0 && !(c.restart && k % c.restart === 0)) assert.equal(starts.has(k), locate(c, k - 1) !== locate(c, k), `a solid plate strikes only when the pulse arrives, step ${k}`);
			}
		}
	}
});

test("pitch: every scale, octave shift, held notes", () => {
	const r = rng(8);
	for (const name of Object.keys(SCALES))
		for (const octave of [-1, 0, 1])
			for (const held of [[], [60, 64, 67, 70], [49]]) {
				const s = randomTree(r);
				const x: Ctx = { p: { ...pDefaults(core.params), octave }, host: makeHost(core, { scaleName: name, root: Math.floor(r() * 12), held }) };
				const c = compileState(s, x);
				for (const n of enumerate(core, c, x, 16)) {
					assert.ok(n.degree >= 0 && n.degree < 16);
					if (held.length) assert.ok(held.some((h) => (n.midi - h) % 12 === 0));
					else assert.ok(inScale(n.midi, x.host));
				}
			}
});

test("balance: pulses x weight is the same on both sides of every beam", () => {
	const r = rng(9);
	for (let i = 0; i < 200; i++) {
		const c = compileState(randomTree(r), ctx());
		const w = (q: number) => (q < 0 ? c.leaves[~q].weight : c.beams[q].w);
		for (const b of c.beams) assert.ok(Math.abs(b.a * w(b.l) - (b.n - b.a) * w(b.r)) < 1e-12);
	}
});

test("plates: area = weight, height = loudness, width = ring time", () => {
	const s: State = { root: { n: 4, a: 2, o: 0, l: { n: 4, a: 3, o: 0, l: { k: 0, d: 3, q: 0 }, r: { k: 0, d: 5, q: 2 } }, r: { k: 0, d: 0, q: 1 } } };
	const c = compileState(s, ctx({ weight: 0.5 }));
	const big = c.leaves[2];
	for (const f of c.leaves) {
		const want = Math.sqrt(f.weight / big.weight) * big.w * big.h;
		assert.ok(Math.abs(f.w * f.h - want) < 0.16 * want, `${f.w} x ${f.h} against ${want}`);
		assert.ok(Math.abs(20 * Math.log10(f.amp) + 9 * (1 - f.h / Math.max(...c.leaves.map((q) => q.h)))) < 1e-9, "height = loudness on a scale of 9 dB");
		assert.equal(f.ring, (f.w + 8) / 40);
	}
	// the shape moves loudness against ring time and leaves the weight
	setShape(s, "r", 3);
	const d = compileState(s, ctx({ weight: 0.5 })).leaves[2];
	assert.ok(d.w > big.w && d.h < big.h && d.weight === big.weight);
	// Weight 0: all plates alike
	const flat = compileState(s, ctx({ weight: 0 }));
	assert.equal(flat.leaves[0].w * flat.leaves[0].h > 0.8 * flat.leaves[2].w * flat.leaves[2].h, true);
});

test("Move: plates walk 0 +1 +2 +1 with the rounds of their beam, the heaviest stays; Bars moves all", () => {
	const r = rng(12);
	for (let i = 0; i < 100; i++) {
		const s = randomTree(r);
		const c = endless(s, { move: 1 });
		const m = new Machine(c);
		const seen = c.beams.map(() => 0); // pulses each beam has had
		const top = Math.max(...c.leaves.map((f) => (f.k === LEAD ? 0 : f.weight)));
		if (c.leaves[c.anchor].k !== LEAD) assert.ok(Math.abs(c.leaves[c.anchor].weight - top) < 1e-9, "the anchor is the heaviest plate");
		for (let k = 0; k < 200; k++) {
			const leaf = m.pulse();
			assert.equal(locate(c, k), leaf);
			const last = c.pb[c.pn - 1];
			const round = Math.floor((seen[last] + c.beams[last].o) / c.beams[last].n);
			assert.equal(walkOf(c, leaf, k, c.round), leaf === c.anchor ? 0 : WALK[round % 4]);
			for (let j = 0; j < c.pn; j++) seen[c.pb[j]]++;
			const b = compileState(s, ctx({ form: 8, move: 2 }));
			if (k < 3) assert.equal(walkOf(b, leaf, k * 16, 0), BARWALK[k]);
		}
		// everything comes back after the period
		const notes = (from: number) => {
			const out: string[] = [];
			for (let k = from; k < from + 100; k++) {
				const q = locate(c, k);
				out.push(`${q}.${walkOf(c, q, k, c.round)}`);
			}
			return out.join();
		};
		if (c.period < 1e6) assert.equal(notes(0), notes(c.period));
	}
});

test("One Voice: every note ends exactly when the next one starts", () => {
	const r = rng(13);
	for (let i = 0; i < 60; i++) {
		const x = ctx({ form: 4 });
		const c = compileState(randomTree(r), x);
		const notes = enumerate(core, c, x, 32);
		for (let j = 1; j < notes.length; j++) {
			const end = notes[j - 1].beat + notes[j - 1].len;
			assert.ok(Math.abs(end - notes[j].beat) < 1e-9 || notes[j - 1].len >= 64 * c.grid - 1e-9, `note ${j}`);
			assert.ok(strikes(c, notes[j].step));
		}
	}
});

test("picture: branches never cross, plates never overlap or leave their pitch line, everything stays in the well", () => {
	const r = rng(10);
	for (let i = 0; i < 400; i++) {
		const move = i % 3;
		const c = compileState(randomTree(r), ctx({ move, form: FREE }));
		const g = rest(c, 10, 556, 10);
		for (let j = 1; j < c.leaves.length; j++) {
			const a = c.leaves[j - 1];
			const b = c.leaves[j];
			assert.ok(g.lx[j] - g.lx[j - 1] >= (a.w + b.w) / 2 - 1 || a.k === LEAD || b.k === LEAD, `plates ${j - 1} and ${j}`);
			assert.ok(g.lx[j] > g.lx[j - 1]);
		}
		c.leaves.forEach((f, j) => assert.ok(g.lx[j] - (f.w >> 1) >= 4 && g.lx[j] + (f.w >> 1) <= 562, "24 px free at the right"));
		for (let k = 0; k < 64; k++) {
			const p = pose(c, g, k, 0);
			c.beams.forEach((b, q) => {
				assert.ok(p.yl[q] >= 11 && p.yr[q] >= 11, "below the ceiling");
				const t = turn(b.n, b.a, p.u[q]);
				assert.equal(t < 0, p.u[q] < b.a);
				assert.ok(Math.abs(t) <= 1 && Math.abs(t) > 0);
				for (const [z, y] of [[b.l, p.yl[q]], [b.r, p.yr[q]]]) {
					if (z >= 0) continue;
					const f = c.leaves[~z];
					if (f.k !== LEAD) assert.ok(y + 3 <= g.low - (f.d + p.walk[~z]) * g.row - (f.h >> 1), "the beam stays above its plate");
					else assert.ok(y + 18 <= 164, "the lead stays in the picture");
				}
			});
		}
	}
});

test("look-ahead: a beam changes sides at the next step exactly when no tall tick is left on the side in use", () => {
	const r = rng(14);
	let tips = 0;
	for (let i = 0; i < 100; i++) {
		const c = compileState(randomTree(r), ctx({ form: FREE }));
		const g = rest(c, 10, 556, 10);
		for (let k = 0; k < 60; k++) {
			const a = pose(c, g, k, 0);
			const b = pose(c, g, k + 1, 0);
			locate(c, k);
			const on = new Set(Array.from(c.pb.slice(0, c.pn)));
			c.beams.forEach((q, j) => {
				const left = a.u[j] < q.a;
				let tall = 0;
				for (let u = left ? 0 : q.a; u < (left ? q.a : q.n); u++) if (toCome(u, a.u[j], on.has(j))) tall++;
				const changes = left !== b.u[j] < q.a;
				assert.equal(changes, tall === 0, `beam ${j}, step ${k}`);
				if (changes) tips++;
			});
		}
	}
	assert.ok(tips > 100);
});

test("form: Free that never meets the bar line starts again after 64 bars, so the picture and the checks have an end", () => {
	const r = rng(15);
	let capped = 0;
	for (let i = 0; i < 200; i++) {
		const x = ctx({ form: FREE, move: 1 });
		const c = compileState(randomTree(r), x);
		assert.ok(core.loop(c, x) <= 64 * 4);
		if (!c.restart) continue;
		capped++;
		assert.equal(c.restart, 64 * c.bar);
		assert.equal(locate(c, 0), locate(c, c.restart));
	}
	assert.ok(capped > 0);
});

test("scenes: at least six, each passes every check, 16 bars are not one loop", () => {
	const names = Object.keys(core.scenes!);
	assert.ok(names.length >= 6);
	for (const name of names) {
		const s = setupOf(core, name);
		const x = { p: s.params, host: s.host };
		valid(s.state);
		const c = core.compile(s.state, x);
		const notes = enumerate(core, c, x, core.loop(c, x));
		for (const ch of runChecks(core, c, x, notes)) assert.ok(ch.ok, `${name}: ${ch.rule}: ${ch.detail}`);
		const bars = new Set<string>();
		const all = enumerate(core, c, x, 64);
		for (let b = 0; b < 16; b++) bars.add(all.filter((n) => Math.floor(n.beat / 4) === b).map((n) => `${n.step % c.bar}:${n.voice}`).join());
		assert.ok(bars.size >= 3, `${name}: only ${bars.size} different bars`);
		const per = all.length / 16;
		assert.ok(per >= 4 && per <= 18, `${name}: ${per} attacks per bar`);
		// five note names, the root lies on a heavy plate, neighbours are close, plates are at most 9 dB apart
		assert.ok(new Set(all.map((n) => n.midi % 12)).size >= 5, `${name}: note names`);
		const N = x.host.scale.length;
		const heavy = [...c.leaves].filter((f) => f.k !== LEAD).sort((p, q) => q.weight - p.weight).slice(0, 2);
		assert.ok(heavy.some((f) => f.d % N === 0), `${name}: root on a heavy plate`);
		assert.ok(all.some((n) => n.midi % 12 === x.host.root), `${name}: the root sounds`);
		const jumps = all.slice(1).map((n, j) => Math.abs(n.midi - all[j].midi));
		assert.ok(jumps.filter((q) => q <= 7).length >= jumps.length / 2, `${name}: close steps`);
		const amps = c.leaves.filter((f) => f.k !== LEAD).map((f) => 20 * Math.log10(f.amp));
		assert.ok(Math.min(...amps) >= -9, `${name}: loudness of the plates`);
	}
});
