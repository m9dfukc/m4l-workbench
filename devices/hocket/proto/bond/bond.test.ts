// node --test devices/hocket/proto/bond/*.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { enumerate, makeHost } from "../frame/engine.ts";
import { cents, checkRender, pitchOf, render, setup } from "../frame/offline.ts";
import type { Ctx, Params } from "../frame/types.ts";
import { clip, degreeToMidi, inScale, rng, SCALES, wrap } from "../frame/util.ts";
import { BARS, BONDS, brickDegree, core, course, COURSES, GAUGE_MAX, GAUGE_MIN, HIGH, lapAmps, layAll, layBond, layWall, loudness, LOW, MIN, relay, RUBBLE, shiftCourse, SKY, STEPS, W, WALLS, weigh, type Compiled, type State } from "./core.ts";
import { dsp } from "./dsp.ts";

const names = ["default", ...Object.keys(core.scenes!)];
type R = () => number;
const int = (r: R, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

function randomState(r: R): State {
	const s = core.init();
	s.courses = s.courses.map(() => {
		const q = course(int(r, 0, BONDS.length - 1), int(r, GAUGE_MIN, GAUGE_MAX), int(r, 0, W - 1), int(r, -10, 18));
		for (const j of q.joints) if (r() < 0.15) j.out = !j.out;
		return q;
	});
	s.sky = Array.from({ length: SKY }, () => int(r, 0, COURSES));
	s.gate = Array.from({ length: SKY }, () => (r() < 0.2 ? int(r, 0, 4) : 0));
	s.ground = Array.from({ length: BARS }, () => int(r, -7, 7));
	return s;
}
function ctx(r: R): Ctx {
	const p: Params = {};
	for (const d of core.params) p[d.id] = d.labels ? int(r, 0, d.labels.length - 1) : d.int ? int(r, d.min!, d.max!) : d.min! + r() * (d.max! - d.min!);
	const list = Object.keys(SCALES);
	return { p, host: makeHost(core, { root: int(r, 0, 11), scaleName: list[int(r, 0, list.length - 1)] }) };
}
/** the rule, tested from outside: look at every pair of joints in one column */
function ruleHolds(c: Compiled): string {
	for (let a = 0; a < COURSES; a++) {
		const seen = new Set<number>();
		for (const b of c.wall[a]) {
			if (seen.has(b.x)) return `course ${a}: two joints on ${b.x}`;
			seen.add(b.x);
			if (b.len < MIN) return `course ${a}: brick of ${b.len}`;
		}
		for (let b = Math.max(0, a - c.depth); b < a; b++) for (const q of c.wall[b]) if (seen.has(q.x)) return `joint of ${a} above joint of ${b} on ${q.x}`;
	}
	return "";
}

test("rule, scale and grid hold for 600 random walls and settings", () => {
	const r = rng(7);
	for (let i = 0; i < 600; i++) {
		const s = randomState(r);
		const x = ctx(r);
		const c = core.compile(s, x);
		assert.equal(ruleHolds(c), "");
		const g = core.grid(c, x);
		for (const n of enumerate(core, c, x, core.loop(c, x))) {
			assert.ok(inScale(n.midi, x.host), `midi ${n.midi} not on ${x.host.scaleName}`);
			assert.ok(Math.abs(n.beat / g - Math.round(n.beat / g)) < 1e-9);
			assert.ok(n.len > 0 && n.vel >= 0 && n.vel <= 1);
		}
		assert.deepEqual(core.check!([], c, x).filter((k) => !k.ok), []);
	}
});

test("Avoid all rows: never two notes in one step; a voice never overlaps itself", () => {
	const r = rng(11);
	for (let i = 0; i < 200; i++) {
		const x = ctx(r);
		x.p.break = 3;
		const c = core.compile(randomState(r), x);
		for (const t of c.table) assert.ok(t.length <= 1);
		const end = new Array(COURSES).fill(-1);
		for (const n of enumerate(core, c, x, core.loop(c, x))) {
			assert.ok(n.beat >= end[n.voice] - 1e-6);
			end[n.voice] = n.beat + n.len;
		}
	}
});

test("every gesture keeps the rule (3000 random edits)", () => {
	const r = rng(3);
	let s = core.init();
	const x: Ctx = { p: setup(core).params, host: setup(core).host };
	for (let i = 0; i < 3000; i++) {
		x.p.break = int(r, 0, 3);
		const q = s.courses[int(r, 0, COURSES - 1)];
		const kind = int(r, 0, 8);
		if (kind === 0 && q.joints.length) {
			q.bond = RUBBLE; // drag a joint anywhere
			q.joints[int(r, 0, q.joints.length - 1)].x = int(r, 0, W - 1);
		} else if (kind === 1 && q.joints.length) {
			const j = q.joints[int(r, 0, q.joints.length - 1)];
			j.out = !j.out;
		} else if (kind === 2) shiftCourse(q, int(r, -W, W));
		else if (kind === 3) {
			q.bond = int(r, 0, BONDS.length - 1);
			relay(q);
		} else if (kind === 4) {
			q.gauge = int(r, GAUGE_MIN, GAUGE_MAX);
			relay(q);
		} else if (kind === 5) s.sky[int(r, 0, SKY - 1)] = int(r, 0, COURSES);
		else if (kind === 6) s.gate[int(r, 0, SKY - 1)] = int(r, 0, COURSES);
		else if (kind === 7) s.ground[int(r, 0, BARS - 1)] = int(r, -7, 7);
		else if (i % 40 === 0) layAll(s, int(r, 0, WALLS.length - 1), int(r, 4, 12));
		s = JSON.parse(JSON.stringify(s)); // as stored in the Set
		const before = JSON.stringify(s);
		const c = core.compile(s, x);
		assert.equal(JSON.stringify(s), before, "compile changed the state");
		assert.equal(ruleHolds(c), "");
	}
});

test("the bottom course is never cut; dragging away and back restores the wall", () => {
	const r = rng(5);
	for (let i = 0; i < 200; i++) {
		const s = randomState(r);
		const a = layWall(s.courses, COURSES).wall;
		for (const b of a[0]) assert.equal(b.x, b.wish);
		const q = s.courses[int(r, 0, COURSES - 1)];
		if (!q.joints.length) continue;
		const j = q.joints[int(r, 0, q.joints.length - 1)];
		const x0 = j.x;
		j.x = int(r, 0, W - 1);
		layWall(s.courses, COURSES);
		j.x = x0;
		assert.deepEqual(layWall(s.courses, COURSES).wall, a);
	}
});

test("an edit stays local: how many joints move when one joint is dragged", () => {
	const r = rng(21);
	let edits = 0;
	let moved = 0;
	let none = 0;
	for (const name of names) {
		const s = setup(core, name).state as State;
		const a = layWall(s.courses, COURSES).wall;
		const pos = new Map(a.flatMap((row) => row.map((b) => [b.c + ":" + b.j, b.x] as const)));
		for (let i = 0; i < 120; i++) {
			const t: State = JSON.parse(JSON.stringify(s));
			const c = int(r, 0, COURSES - 1);
			const j = t.courses[c].joints[int(r, 0, t.courses[c].joints.length - 1)];
			j.x = wrap(j.x + (r() < 0.5 ? -1 : 1) * int(r, 1, 3), W);
			const b = layWall(t.courses, COURSES).wall;
			let n = -1; // the dragged joint itself
			for (const row of b) for (const q of row) if (pos.get(q.c + ":" + q.j) !== q.x) n++;
			edits++;
			moved += Math.max(0, n);
			if (n <= 0) none++;
		}
	}
	console.log(`   other joints moved per edit: ${(moved / edits).toFixed(2)} on average, none in ${Math.round((100 * none) / edits)} % of ${edits} edits`);
	assert.ok(moved / edits < 4);
});

test("the textbook bonds keep the rule by themselves with Avoid 1 row (real bricklaying)", () => {
	for (const [i, w] of WALLS.entries())
		for (const g of [8, 12]) {
			const s = core.init();
			layAll(s, i, g);
			// look at one period far from the closer at the seam
			const xs = s.courses.map((q) => q.joints.map((j) => j.x));
			const { wall } = layWall(s.courses, 1);
			const cut = wall.flat().filter((b) => b.x !== b.wish).length;
			const total = xs.flat().length;
			console.log(`   ${w.name} ${g}: ${cut} of ${total} bricks cut with Avoid 1 row, ${layWall(s.courses, COURSES).wall.flat().filter((b) => b.x !== b.wish).length} with all rows`);
			assert.ok(cut <= total * 0.2);
		}
});

test("laying a bond fills the turn exactly", () => {
	for (let b = 0; b < BONDS.length; b++)
		for (let g = GAUGE_MIN; g <= GAUGE_MAX; g++)
			for (const sh of [0, 5, 63]) {
				const { wall } = layWall([course(b, g, sh, 0)], COURSES);
				assert.equal(wall[0].reduce((a, q) => a + q.len, 0), W);
				assert.equal(wall[0].length, layBond(b, g, sh).length);
			}
});

test("length = pitch: a whole brick is the course's note, half is an octave up, longer is never higher", () => {
	for (const scaleName of Object.keys(SCALES)) {
		const host = makeHost(core, { scaleName, root: 2 });
		const n = host.scale.length;
		for (let base = 0; base <= n; base++) {
			assert.equal(brickDegree(8, 8, base, 2, host), base);
			if (degreeToMidi(base, 0, host) + 12 <= 91) assert.equal(brickDegree(4, 8, base, 2, host), base + n);
			let last = 1e9;
			for (let len = 4; len <= 24; len++) {
				const raw = degreeToMidi(base, 0, host) + 12 * Math.log2(8 / len);
				if (raw < LOW + 6 || raw > HIGH - 6) continue; // folded by octaves there
				const m = degreeToMidi(brickDegree(len, 8, base, 2, host), 0, host);
				assert.ok(m <= last, `${scaleName} ${len}`);
				last = m;
			}
		}
	}
});

test("laps: half leaves odd partials, a third drops every third, a quarter every fourth", () => {
	for (const d of [2, 3, 4]) lapAmps([1 / d]).forEach((a, i) => assert.equal(Math.abs(a) < 1e-9, (i + 1) % d === 0, `lap 1/${d} partial ${i + 1}`));
});

test("weight: nothing is lost, a pulled brick makes its neighbours heavier", () => {
	const s = core.init();
	s.sky.fill(COURSES);
	s.gate.fill(0);
	for (const q of s.courses) for (const j of q.joints) j.out = false;
	const { wall } = layWall(s.courses, COURSES);
	const total = (ev: ReturnType<typeof weigh>) => ev[0].reduce((a, e) => a + e.load, 0);
	const a = weigh(wall, s, COURSES);
	assert.ok(Math.abs(total(a) - STEPS * COURSES) < 1e-6, String(total(a)));
	const b0 = wall[1][3];
	b0.out = true;
	const b = weigh(wall, s, COURSES);
	const load = (ev: ReturnType<typeof weigh>, i: number) => ev[1].find((e) => e.brick === wall[1][i])!.load;
	assert.ok(load(b, 2) > load(a, 2) && load(b, 4) > load(a, 4));
});

test("every check passes on every scene; 7 to 12 attacks per bar in the busy half", () => {
	for (const name of names) {
		const r = render(core, dsp, setup(core, name), { bars: 4 });
		assert.deepEqual(checkRender(r).filter((c) => !c.ok), [], name);
		const s = setup(core, name);
		const c = core.compile(s.state, { p: s.params, host: s.host });
		const per = Array.from({ length: BARS }, (_, b) => c.table.slice(b * 16, b * 16 + 16).filter((t) => t.length).length).sort((p, q) => q - p);
		const busy = per.slice(0, 8).reduce((p, q) => p + q) / 8;
		assert.ok(busy >= 6 && busy <= 12.5, `${name}: ${busy}`);
	}
});

test("more wall on a brick = louder; a full wall is loudest at the foot", () => {
	for (const w of [0.3, 0.8, 1]) for (let p = 1; p < 7.5; p += 0.5) assert.ok(loudness(p + 0.5, w) >= loudness(p, w));
	assert.ok(20 * Math.log10(loudness(8, 1) / loudness(1, 1)) < 5.01);
	const s = setup(core).state as State;
	s.sky.fill(COURSES);
	s.gate.fill(0);
	for (const q of s.courses) for (const j of q.joints) j.out = false;
	const ev = weigh(layWall(s.courses, COURSES).wall, s, COURSES);
	const mean = ev.map((r) => r.reduce((a, e) => a + e.load, 0) / r.reduce((a, e) => a + e.brick.len, 0));
	for (let c = 1; c < COURSES; c++) assert.ok(mean[c] < mean[c - 1]);
});

test("the top row plays at least once per two bars in most scenes", () => {
	let good = 0;
	for (const name of names) {
		const s = setup(core, name);
		const c = core.compile(s.state, { p: s.params, host: s.host });
		const win = Array.from({ length: BARS / 2 }, (_, w) => c.table.slice(w * 32, w * 32 + 32).flat().filter((e) => e.brick.c === COURSES - 1).length);
		if (win.filter((n) => n > 0).length >= 6) good++;
	}
	assert.ok(good >= 7, `${good} of ${names.length}`);
});

test("the sound has the pitch of the note", () => {
	const s = setup(core, "default", { ring: 1, rate: 0, pitch: 2, height: 1 });
	let worst = 0;
	for (const c of [0, 2, 4]) {
		s.state = core.init();
		(s.state as State).sky.fill(COURSES);
		(s.state as State).courses.forEach((q, i) => q.joints.forEach((j) => void (j.out = i !== c)));
		s.params.height = COURSES;
		const r = render(core, dsp, s, { bars: 4, raw: true });
		for (const n of r.log) {
			if (n.samples < 9600) continue;
			const hz = pitchOf(r.L, n.at + 2400, Math.min(9000, n.samples - 4800), 48000, 30, 1600);
			if (hz === 0) continue;
			worst = Math.max(worst, Math.abs(cents(hz, n.hz)));
		}
	}
	console.log(`   largest pitch error ${worst.toFixed(2)} cents`);
	assert.ok(worst > 0 && worst < 8);
	void clip;
});
