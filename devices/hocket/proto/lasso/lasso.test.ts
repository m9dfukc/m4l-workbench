import assert from "node:assert/strict";
import { test } from "node:test";
import { enumerate, runChecks, setupOf } from "../frame/engine.ts";
import { rng, SCALES } from "../frame/util.ts";
import { addPart, core, KEEP_IN, MAX_PINS, moveNote, nearest, nudge, plain, pull, putLoop, rules, rung, settle, silence, spread, startAt, turn, widen, type State } from "./core.ts";
import { crossings, faces, family, FH, FW, inside, length, match, prune, quantise, resample, selfCrossings, smooth, VOICES, type Pt } from "./geom.ts";
import { N } from "./loops.ts";
import { TARGET } from "./scenes.ts";
import { loopFromStroke, MAX_ROPE } from "./stroke.ts";

const scenes = Object.keys(core.scenes!);
const compiled = (name: string) => {
	const s = setupOf(core, name);
	const x = { p: s.params, host: s.host };
	const c = core.compile(s.state, x);
	return { s, x, c, notes: enumerate(core, c, x, core.loop(c, x)) };
};

test("every scene: frame checks and the concept's rules", () => {
	assert.ok(scenes.length >= 6);
	for (const n of scenes) {
		const { x, c, notes } = compiled(n);
		for (const k of runChecks(core, c, x, notes)) assert.ok(k.ok, `${n}: ${k.rule}: ${k.detail}`);
	}
});

test("every scene: its own number of notes per bar in every round, rests, whole bars, at least 8 different bars", () => {
	for (const n of scenes) {
		const { c, notes } = compiled(n);
		assert.equal(c.S % 16, 0);
		for (const l of c.laps) {
			const e = l.ev.filter((q) => q.on);
			const per = e.length / c.bars;
			assert.ok(per >= TARGET[n][0] - 0.6 && per <= TARGET[n][1] + 0.6, `${n}: ${per} notes per bar`);
			const gaps = e.map((q, i) => (i + 1 < e.length ? e[i + 1].step : c.S + e[0].step) - q.step);
			assert.ok(gaps.filter((g) => g >= 3).length >= 2, `${n}: too few rests`);
		}
		const bars = new Set<string>();
		const count = (core.loop(c, { p: {}, host: {} as any }) / 4) | 0;
		for (let b = 0; b < count; b++) bars.add(notes.filter((q) => Math.floor(q.step / 16) === b).map((q) => `${q.step % 16}:${q.voice}:${q.midi}`).join());
		assert.ok(bars.size >= 8, `${n}: only ${bars.size} different bars`);
	}
	// contrast: the calmest scene has less than half the notes of the liveliest
	const mean = (n: string) => { const { c, notes } = compiled(n); return notes.length / (core.loop(c, { p: {}, host: {} as any }) / 4); };
	assert.ok(mean("still") * 2 < mean("dance"), "contrast");
});

test("every loop comes home: 300 random loops, 5 families", () => {
	const r = rng(5);
	for (let i = 0; i < 300; i++) {
		const fam = Array.from({ length: VOICES }, () => family([0, 3, 13, 7, 9, 1, 5, 8, 12, 15][Math.floor(r() * 10)], 2 * Math.floor(25 + r() * 35) + 1, Math.floor((r() - 0.5) * 60)));
		const c: Pt[] = Array.from({ length: 8 }, (_, k) => [Math.cos((k / 8) * 6.283) * (40 + r() * 120), Math.sin((k / 8) * 6.283) * (20 + r() * 60)]);
		const p = smooth(resample(c, N), 2);
		const cr = prune(crossings(p, fam), p, fam);
		const sum = new Array(VOICES).fill(0);
		for (const q of cr) sum[q.voice] += q.dir;
		assert.deepEqual(sum, new Array(VOICES).fill(0));
	}
});

test("quantise: strictly rising, inside the lap", () => {
	const r = rng(9);
	for (let i = 0; i < 400; i++) {
		const n = 1 + Math.floor(r() * 30);
		const u = Array.from({ length: n }, () => r()).sort((a, b) => a - b);
		const s = quantise(u, 32);
		for (let k = 0; k < n; k++) {
			assert.ok(Number.isInteger(s[k]) && s[k] >= 0 && s[k] < 32);
			if (k) assert.ok(s[k] > s[k - 1]);
		}
	}
});

test("bass moves by a fifth up or a fourth down only; other roles by one or two scale steps", () => {
	for (const ladder of Object.values(SCALES)) {
		const n = ladder.length;
		for (let h = -12; h < 12; h++) {
			const d = rung(2, h + 1, ladder) - rung(2, h, ladder);
			if (n === 7) assert.ok(d === 4 || d === -3, `n 7, step ${d}`);
			assert.ok(Math.abs(d) < n);
		}
		assert.equal(rung(0, 3, ladder), 3);
		assert.equal(rung(1, 3, ladder), 6);
	}
	assert.equal(nearest(0, SCALES.Dorian), 0);
});

test("player gestures keep the rules", () => {
	for (const n of scenes) {
		const { s, x } = compiled(n);
		const ok = (st: State, what: string, xx = x) => {
			const c = core.compile(st, xx);
			const notes = enumerate(core, c, xx, core.loop(c, xx));
			for (const k of rules(notes, c)) assert.ok(k.ok, `${n} ${what}: ${k.rule}: ${k.detail}`);
			for (const k of runChecks(core, c, xx, notes)) assert.ok(k.ok, `${n} ${what}: ${k.rule}: ${k.detail}`);
		};
		const copy = () => structuredClone(s.state) as State;
		const a = copy();
		pull(a, 20, 30, -24, 9);
		ok(a, "pull");
		const b = copy();
		spread(b, 1, 2, 40, -30);
		ok(b, "spread");
		const c = copy();
		nudge(c, 3, 17);
		ok(c, "nudge");
		for (const dx of [-250, -40, 25, 190]) for (const dy of [-75, 0, 40]) ok(copy(), "move", { p: { ...x.p, x: dx, y: dy }, host: x.host });
		const t = copy();
		turn(t, 2, t.fam[2].dir + 3);
		widen(t, 4, t.fam[4].pitch + 23);
		ok(t, "turn and widen");
		const u = copy();
		startAt(u, 0.37);
		ok(u, "start");
		const d = copy();
		d.pins.push([60, -20]);
		ok(d, "pin");
		const g = copy();
		g.fam[0].on = false;
		g.fam[3].on = false;
		ok(g, "mute");
		for (let q = 0; q < 3; q++) {
			const m = copy();
			for (const f of m.fam) f.role = q;
			ok(m, "role");
		}
		const h = copy();
		const hand: Pt[] = Array.from({ length: 40 }, (_, k) => [90 * Math.cos(k / 6.4) + 12 * Math.sin(k * 2.1), 50 * Math.sin(k / 6.4) + 9 * Math.cos(k * 1.7)]);
		h.rope = smooth(resample(hand, N), 4);
		h.pins[0] = h.rope[0].slice() as Pt;
		ok(h, "freehand");
		for (let f = 0; f < 4; f++) for (const keep of [0, 1]) for (const one of [0, 1]) ok(copy(), "answer, keep beat, one voice", { p: { ...x.p, answer: f, keep, one }, host: x.host });
		for (const e of compiled(n).c.slots) {
			const w = copy();
			moveNote(w, compiled(n).c, e.key, e.base + 2);
			if (e.base % 3 === 0) silence(w, e.key);
			ok(w, "one note");
		}
		const pp = copy();
		for (let q = 0; q < 6; q++) addPart(pp);
		assert.equal(pp.pins.length, MAX_PINS);
		ok(pp, "parts");
		for (let l = 0; l < 7; l++) ok(copy(), "lap", { p: { ...x.p, lap: l }, host: x.host });
	}
});

test("the place is a chord: moving away and back gives exactly the same notes", () => {
	const { s, x, notes } = compiled(scenes[0]);
	const c2 = core.compile(s.state, { p: { ...x.p, x: 60 }, host: x.host });
	const back = core.compile(s.state, { p: { ...x.p, x: 0 }, host: x.host });
	const n2 = enumerate(core, back, x, core.loop(back, x));
	assert.deepEqual(notes.map((q) => q.midi), n2.map((q) => q.midi));
	assert.notDeepEqual(c2.laps[0].ev.map((q) => q.midi), back.laps[0].ev.map((q) => q.midi));
});

test("the lap length does not change when the loop is moved", () => {
	for (const n of scenes) {
		const { s, x, c } = compiled(n);
		for (const dx of [-100, 60]) assert.equal(core.compile(s.state, { p: { ...x.p, x: dx }, host: x.host }).S, c.S);
	}
});

test("start point: moving the start keeps the notes, only the beat moves", () => {
	for (const n of scenes) {
		const { s, x, c } = compiled(n);
		const t = structuredClone(s.state) as State;
		startAt(t, 0.31);
		const d = core.compile(t, x);
		const k = (q: typeof c) => q.laps[0].ev.map((e) => `${e.voice}:${e.midi}`).sort().join();
		if (d.laps[0].ev.length === c.laps[0].ev.length) assert.equal(k(d), k(c), n);
		// resampling may move a grazing crossing by a pixel: at most one voice may gain or lose a pair
		assert.ok(Math.abs(d.laps[0].ev.length - c.laps[0].ev.length) <= 2, n);
		assert.ok(k(d).length > 0);
	}
});

test("a stroke always becomes one good loop", () => {
	const r = rng(31);
	const sc = setupOf(core, scenes[0]);
	for (let i = 0; i < 400; i++) {
		// random hand strokes: arcs, waves, scribbles, hooks, starting and ending anywhere
		const n = 8 + Math.floor(r() * 220);
		const f = [1 + r() * 4, 1 + r() * 5, r() * 6, r() * 6, r() * 0.4];
		const w = 20 + r() * 190;
		const h = 10 + r() * 80;
		const cx = (r() - 0.5) * 200;
		const pts: Pt[] = Array.from({ length: n }, (_, k) => {
			const t = k / n;
			return [cx + w * Math.sin(f[0] * 3 * t + f[2]) + w * 0.4 * t, h * Math.sin(f[1] * 4 * t + f[3]) + f[4] * 60 * (r() - 0.5)];
		});
		const l = loopFromStroke(pts);
		if (!l) continue;
		const st = structuredClone(sc.state) as State;
		putLoop(st, l, 0, 0, 0);
		const c = core.compile(st, { p: { ...sc.params, lap: 0 }, host: sc.host });
		const p = c.laps[0].path;
		assert.equal(l.length, N);
		assert.ok(l.every((q) => Number.isFinite(q[0]) && Number.isFinite(q[1])));
		assert.ok(length(p) >= 180 && length(p) <= MAX_ROPE * 1.05, `length ${length(p)}`);
		const x = l.map((q) => q[0]);
		const y = l.map((q) => q[1]);
		assert.ok(Math.max(...x) <= FW / 2 && Math.min(...x) >= -FW / 2 && Math.max(...y) <= FH / 2 && Math.min(...y) >= -FH / 2, "in the field");
		assert.ok(selfCrossings(p).length <= 8, `${selfCrossings(p).length} self crossings`);
		assert.ok(c.bars >= 1 && c.S % 16 === 0);
		const notes = enumerate(core, c, { p: { ...sc.params, lap: 0 }, host: sc.host }, core.loop(c, { p: {}, host: {} as any }));
		for (const k of rules(notes, c)) assert.ok(k.ok, `stroke ${i}: ${k.rule}`);
	}
	assert.equal(loopFromStroke([[0, 0], [1, 1]]), null);
});

test("self-crossing loops: every region is inside or outside by the even-odd rule, the inside has no overlap", () => {
	const r = rng(3);
	for (let i = 0; i < 60; i++) {
		const a = 1 + Math.floor(r() * 3);
		const p: Pt[] = Array.from({ length: 180 }, (_, k) => [80 * Math.sin((k / 180) * 6.283 * a + 1 + i) + 40 * Math.cos((k / 180) * 6.283 * 2), 60 * Math.cos((k / 180) * 6.283 * (a + 1)) + 9 * Math.sin(k / 9)]);
		const area = (q: Pt[]) => Math.abs(q.reduce((s, c, k) => s + c[0] * q[(k + 1) % q.length][1] - q[(k + 1) % q.length][0] * c[1], 0)) / 2;
		let grid = 0;
		for (let x = -130; x <= 130; x += 2) for (let y = -80; y <= 80; y += 2) if (inside(p, x + 0.17, y + 0.31)) grid += 4;
		const sum = faces(p).reduce((s, q) => s + area(q), 0);
		assert.ok(Math.abs(sum - grid) < 0.05 * grid + 400, `${i}: ${sum} against ${grid}`);
	}
});

test("held notes become the scale", () => {
	const { s, x } = compiled(scenes[0]);
	const xx = { p: x.p, host: { ...x.host, held: [60, 64, 67] } };
	const c = core.compile(s.state, xx);
	const notes = enumerate(core, c, xx, core.loop(c, xx));
	for (const n of notes) assert.ok([0, 4, 7].includes(n.midi % 12));
});

test("one voice: every note ends when the next one starts, and no note is longer than its line rings", () => {
	for (const n of scenes) {
		const { x, c, notes } = compiled(n);
		notes.forEach((q, i) => assert.ok(q.beat + q.len <= (notes[i + 1]?.beat ?? core.loop(c, x) + notes[0].beat) + 1e-6, n));
		// as an option the notes ring together
		const s = setupOf(core, n);
		const xx = { p: { ...x.p, one: 0 }, host: x.host };
		const r = enumerate(core, core.compile(s.state, xx), xx, core.loop(c, x));
		assert.ok(r.filter((q, i) => i + 1 < r.length && q.beat + q.len > r[i + 1].beat + 1e-6).length > r.length / 2, n + " rings");
	}
});

test("keep beat: moving the loop keeps the rhythm, changes notes", () => {
	const steps = (st: State, x: any) => { const c = core.compile(st, x); return { on: new Set(enumerate(core, c, x, core.loop(c, x)).map((q) => q.step)), midi: c.laps[0].ev.map((e) => e.midi).join() }; };
	let kept = 0;
	let all = 0;
	let other = 0;
	for (const n of scenes) {
		const { s, x } = compiled(n);
		const a = steps(s.state, x);
		for (const [dx, dy] of [[20, 0], [-20, 0], [0, 20], [0, -20]]) {
			const b = steps(s.state, { p: { ...x.p, x: dx, y: dy }, host: x.host });
			kept += [...a.on].filter((q) => b.on.has(q)).length;
			all += new Set([...a.on, ...b.on]).size;
			if (a.midi !== b.midi) other++;
		}
	}
	assert.ok(kept / all > 0.9, `kept ${kept / all}`);
	assert.ok(other >= scenes.length * 3, "the notes must change");
});

test("every scene: the bass begins on the root, half of all steps are close, homes 3 to 7 semitones apart", () => {
	for (const n of scenes) {
		const { s, notes } = compiled(n);
		const bass = notes.find((q) => q.voice === 0)!;
		assert.equal((bass.midi - s.host.root + 120) % 12, 0, n);
		const close = notes.filter((q, i) => Math.abs(q.midi - notes[(i + 1) % notes.length].midi) <= 7).length / notes.length;
		assert.ok(close >= 0.5, `${n}: ${close}`);
		const h = s.state.fam.map((f: any) => f.home);
		for (let i = 1; i < h.length; i++) assert.ok(h[i] - h[i - 1] >= 3 && h[i] - h[i - 1] <= 7, `${n}: homes ${h}`);
	}
});

test("the loop never leaves the field", () => {
	const r = rng(77);
	for (const n of scenes) {
		const { s, x } = compiled(n);
		for (let i = 0; i < 60; i++) {
			const p = { ...x.p, x: (r() - 0.5) * FW * 1.4, y: (r() - 0.5) * FH * 1.4, answer: Math.floor(r() * 4) };
			const st = structuredClone(s.state) as State;
			for (const q of st.pins) (q[0] += (r() - 0.5) * 900), (q[1] += (r() - 0.5) * 400);
			const c = core.compile(st, { p, host: x.host });
			for (const l of c.laps) {
				const a = l.path.map((q) => q[0]);
				const b = l.path.map((q) => q[1]);
				const over = (v: number[], h: number) => Math.min(Math.max(...v), h) - Math.max(Math.min(...v), -h);
				assert.ok(over(a, FW / 2) >= KEEP_IN - 1 && over(b, FH / 2) >= KEEP_IN - 1, `${n}: ${over(a, FW / 2)} ${over(b, FH / 2)}`);
			}
			// where the limit stops the drag, it stays
			const [sx, sy] = settle(st, 0, 0, p.x, p.y);
			const [tx, ty] = settle(st, 0, 0, sx, sy);
			assert.ok(Math.abs(sx - tx) < 1e-6 && Math.abs(sy - ty) < 1e-6);
		}
	}
});

test("one note can be moved, silenced and put back; all others stay", () => {
	for (const n of scenes) {
		const { s, x, c, notes } = compiled(n);
		const free = c.slots.find((q, i) => i > 0 && i + 1 < c.slots.length && c.slots[i + 1].base - q.base > 1)!;
		const st = structuredClone(s.state) as State;
		moveNote(st, c, free.key, free.base + 1);
		const d = core.compile(st, x);
		assert.deepEqual(d.slots.filter((q) => q.hand).map((q) => q.key), [free.key]);
		const m = enumerate(core, d, x, core.loop(d, x));
		assert.equal(m.length, notes.length);
		const diff = m.filter((q, i) => q.step !== notes[i].step);
		assert.ok(diff.length >= 1 && diff.length <= c.laps.length, `${n}: ${diff.length}`);
		assert.deepEqual(m.map((q) => q.midi), notes.map((q) => q.midi));
		// never past a neighbour
		moveNote(st, c, free.key, 999);
		const far = core.compile(st, x).slots;
		far.forEach((q, i) => assert.ok(i === 0 || q.step > far[i - 1].step));
		silence(st, free.key);
		const q = enumerate(core, core.compile(st, x), x, core.loop(d, x));
		assert.ok(q.length < notes.length && q.length >= notes.length - c.laps.length);
		plain(st, free.key);
		assert.deepEqual(enumerate(core, core.compile(st, x), x, core.loop(d, x)).map((e) => [e.step, e.midi]), notes.map((e) => [e.step, e.midi]));
	}
});

test("match: keeps the order, uses all of the shorter list, and is the cheapest way", () => {
	const r = rng(12);
	for (let i = 0; i < 200; i++) {
		const mk = (n: number) => Array.from({ length: n }, () => Math.floor(r() * 40)).sort((a, b) => a - b);
		const a = mk(1 + Math.floor(r() * 6));
		const b = mk(1 + Math.floor(r() * 6));
		const m = match(a, b);
		const used = m.filter((q) => q >= 0);
		assert.equal(used.length, Math.min(a.length, b.length));
		for (let k = 1; k < used.length; k++) assert.ok(used[k] > used[k - 1]);
		const cost = m.reduce((z, q, k) => z + (q < 0 ? 0 : (a[k] - b[q]) ** 2), 0);
		// try all ways
		let best = 1e9;
		const go = (p: number, q: number, left: number, z: number): void => {
			if (!left) return void (best = Math.min(best, z));
			if (p >= a.length || q >= b.length) return;
			go(p + 1, q + 1, left - 1, z + (a[p] - b[q]) ** 2);
			go(p + 1, q, left, z);
			go(p, q + 1, left, z);
		};
		go(0, 0, Math.min(a.length, b.length), 0);
		assert.equal(cost, best);
	}
});

test("a drawn loop starts with the bass on the root", () => {
	const { s, x } = compiled(scenes[0]);
	for (let i = 0; i < 12; i++) {
		const l = loopFromStroke(Array.from({ length: 60 }, (_, k) => [-60 + i * 8 + (90 + 4 * i) * Math.cos((k / 59) * 6.28), 50 * Math.sin((k / 59) * 6.28)] as Pt))!;
		const st = structuredClone(s.state) as State;
		putLoop(st, l, 0, 0, 0);
		const c = core.compile(st, { p: { ...x.p, lap: 0 }, host: x.host });
		const e = c.laps[0].ev.find((q) => q.voice === 0 && q.on);
		if (e) assert.equal((e.midi - x.host.root + 120) % 12, 0);
	}
});
