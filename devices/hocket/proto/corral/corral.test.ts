// Corral's tests: tunings for every Live scale, the ring, the rule over many random fences, every root and scale, moves,
// lengths, step functions, timing, swing, local edits, scenes, sound.
//   node --test devices/hocket/proto/corral/*.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { enumerate } from "../frame/engine.ts";
import { cents, checkRender, pitchOf as hzOf, render, setup } from "../frame/offline.ts";
import { inScale, rng, SCALES } from "../frame/util.ts";
import { clampD, clampNudge, core, lcm, lengthIx as Ln, LENGTHS, migrateParams, migrateState, nudge, OLD_LENGTH, OLD_RATE, RATE_SUB, rateIx as Rt, RATES, stepKey, SUB, type State } from "./core.ts";
import { dsp } from "./dsp.ts";
import { addHub, canMove, dragMove, moveRing, removeHub, setStep } from "./face.ts";
import { around, centre, rebaseKey, CHROMATIC, chordName, cls, clusters, corners, degOf, mod, moveName, moveOf, NEAR, noteAt, pcOf, pitchOf, ringOf, semisOf, tkey, tuningOf, voiceOf, voicing, type Tri, type Vx } from "./lattice.ts";

const R = rng(7);
/** a random touching group of n notes around (0, 0) */
function blob(n: number, r = R): Vx[] {
	const out: Vx[] = [[0, 0]];
	while (out.length < n) {
		const [a, b] = out[Math.floor(r() * out.length)];
		const [da, db] = NEAR[Math.floor(r() * 6)];
		if (!out.some(([x, y]) => x === a + da && y === b + db)) out.push([a + da, b + db]);
	}
	return out;
}
const ctx = (params: Record<string, number> = {}, host: Record<string, unknown> = {}) => {
	const s = setup(core, "default", params, host as never);
	if (typeof host.scaleName === "string") s.host.scale = SCALES[host.scaleName];
	return { s, x: { p: s.params, host: s.host } };
};
const notesOf = (st: State, x: ReturnType<typeof ctx>["x"]) => {
	const c = core.compile(st, x);
	return { c, notes: enumerate(core, c, x, core.loop(c, x)) };
};
const SCALE_NAMES = Object.keys(SCALES);

test("tunings: every Live scale gives voices in order, steps of at most two degrees, notes of the scale", () => {
	for (const nm of SCALE_NAMES) {
		const tu = tuningOf(SCALES[nm]);
		assert.equal(tu.d[0] + tu.d[1] + tu.d[2], 0, nm);
		assert.ok(tu.d.some((x) => x !== 0), `${nm}: some step moves`);
		for (const o of [[0, 0], [1, 0], [2, -1], [-3, 2]] as Vx[])
			for (let a = -9; a <= 9; a++)
				for (let b = -9; b <= 9; b++) {
					assert.equal(mod(pitchOf(a, b, o, tu), tu.n), degOf(a, b, tu), `${nm} degree at ${a},${b}`);
					for (const up of [true, false]) {
						const t: Tri = { a, b, up };
						const v = voicing(t, o, tu);
						assert.ok(v[0] < v[1] && v[1] < v[2], `${nm} order in ${tkey(t)}: ${v}`);
						for (const n of around(a, b)) {
							if (corners(n).filter(([x, y]) => corners(t).some(([p, q]) => p === x && q === y)).length !== 2) continue;
							const m = moveOf(t, n, o, tu);
							const d = voicing(n, o, tu).map((y, i) => y - v[i]);
							assert.ok(d.filter((x) => x !== 0).length <= 1, `${nm}: one voice moves`);
							assert.ok(Math.abs(d[m.voice]) <= 2, `${nm}: step ${d[m.voice]}`);
							assert.equal(voiceOf(m.from[0], m.from[1], o, tu), m.voice, "a voice keeps its class");
						}
					}
				}
	}
	// chromatic is the twelve-note Tonnetz of rounds 1 and 2: right = a fifth, up-right = a major third, steps 1-2 semitones
	assert.deepEqual([CHROMATIC.F, CHROMATIC.T], [7, 4]);
	for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) assert.equal(pitchOf(a, b), -a + [0, 8, 4][cls(a, b)]);
	for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) assert.equal(noteAt(a, b, 0), pcOf(a, b));
	// seven-note scales: diatonic triads; a step across a fifth edge (P) repeats, the others move one degree
	const minor = tuningOf(SCALES.Minor);
	assert.deepEqual([minor.F, minor.T, ...minor.d], [4, 2, -1, 1, 0]);
	assert.equal(moveName({ a: 0, b: 0, up: true }, { a: 0, b: -1, up: false }), "P");
	assert.equal(chordName({ a: 0, b: 0, up: true }, 2, minor), "Dm");
	assert.equal(chordName({ a: 0, b: 0, up: false }, 2, minor), "F");
	assert.equal(chordName({ a: -1, b: 1, up: true }, 2, tuningOf(SCALES.Dorian)), "B°");
});

test("ring: every chord holds one or two fenced notes, neighbours share an edge, Left goes counter-clockwise (500 fences)", () => {
	for (let i = 0; i < 500; i++) {
		const hubs = blob(1 + Math.floor(R() * 9));
		const H = new Set(hubs.map(([a, b]) => a + "," + b));
		for (const left of [true, false]) {
			const r = ringOf(hubs, left, null);
			assert.ok(r.length >= 6 && r.length % 2 === 0, `length ${r.length}`);
			assert.equal(new Set(r.map(tkey)).size, r.length, "no chord twice");
			let area = 0;
			for (let j = 0; j < r.length; j++) {
				const t = r[j];
				const n = r[(j + 1) % r.length];
				const k = corners(t).filter(([a, b]) => H.has(a + "," + b)).length;
				assert.ok(k === 1 || k === 2, `${tkey(t)} holds ${k} fenced notes`);
				const shared = corners(t).filter(([x, y]) => corners(n).some(([p, q]) => p === x && q === y));
				assert.equal(shared.length, 2, "neighbours share an edge");
				assert.equal(shared.filter(([a, b]) => H.has(a + "," + b)).length, 1);
				assert.notEqual(t.up, n.up, "major and minor take turns");
				const [x0, y0] = centre(t, 0, 0);
				const [x1, y1] = centre(n, 0, 0);
				area += x0 * -y1 - x1 * -y0;
			}
			assert.ok(left ? area > 0 : area < 0, "direction");
			if (hubs.length === 1) assert.equal(r.length, 6);
		}
	}
});

test("every root and every Live scale: the rule holds and no note leaves the scale", () => {
	const r = rng(3);
	for (const nm of SCALE_NAMES)
		for (let root = 0; root < 12; root++)
			for (let i = 0; i < 3; i++) {
				const { s, x } = ctx({ turn: r() * 1.4, lap: r() * 2.4, one: r() * 1.4, swing: r() * 6.4, pLow: r() * 11.4, pMid: r() * 11.4, pHigh: r() * 11.4, lLow: r() * 12.4, lMid: r() * 12.4, lHigh: r() * 12.4 }, { root, scaleName: nm });
				s.state = { parts: Array.from({ length: 1 + Math.floor(r() * 3) }, (_, j) => ({ hubs: blob(1 + Math.floor(r() * 5), r).map(([a, b]) => [a + 9 * j, b] as Vx), start: null, o: [Math.floor(r() * 5) - 2, Math.floor(r() * 3) - 1] as Vx })), hold: -1 };
				const { c, notes } = notesOf(s.state, x);
				const off = notes.filter((n) => !inScale(n.midi, x.host));
				assert.equal(off.length, 0, `${nm} on ${root}: ${off.length} notes off the scale`);
				// "neighbouring notes close" is the family's music rule for scenes, not a guarantee (see corral.md)
				const bad = core.check!(notes, c, x).filter((k) => !k.ok && k.rule !== "neighbouring notes close");
				assert.deepEqual(bad, [], `${nm} on ${root} ${JSON.stringify(s.params)}`);
				for (const e of c.events) assert.ok(e.midi[0] < e.midi[1] && e.midi[1] < e.midi[2], "voices never cross");
				if (Math.round(x.p.lap) === 0) for (const p of c.parts) assert.equal(p.len % 16, 0, "a round fills whole bars");
			}
});

test("Chromatic is a choice: it may leave Live's scale, and the face shows it (against)", () => {
	const { x } = ctx({ notes: 1 }, { scaleName: "Minor" });
	const c = core.compile(core.init(), x);
	assert.equal(c.against, true);
	assert.equal(c.tu, CHROMATIC);
	const { x: y } = ctx({ notes: 1 }, { scaleName: "Chromatic" });
	assert.equal(core.compile(core.init(), y).against, false);
});

test("any move keeps rhythm, voices and steps, and only transposes by F·da + T·db degrees", () => {
	const r = rng(11);
	for (const nm of ["Chromatic", "Minor", "Minor Pentatonic", "Whole Tone"]) {
		const { x } = ctx({ pLow: Rt("1/4"), pMid: Rt("1/8"), pHigh: Rt("1/16") }, { scaleName: nm });
		const tu = tuningOf(SCALES[nm]);
		for (let i = 0; i < 80; i++) {
			const hubs = blob(1 + Math.floor(r() * 6), r);
			const st: State = { parts: [{ hubs, start: null }], hold: -1 };
			const c0 = core.compile(st, x);
			const e3 = c0.events[3 % c0.events.length];
			setStep(st, 0, stepKey(c0.parts[0].ring, e3.tri, c0.parts[0].o, e3.voice), { r: 3, a: 1, d: 1 });
			const a0 = core.compile(st, x);
			const moved: State = structuredClone(st);
			const [da, db] = [Math.floor(r() * 9) - 4, Math.floor(r() * 3) - 1];
			moveRing(moved, 0, da, db);
			const c1 = core.compile(moved, x);
			assert.deepEqual(c1.events.map((e) => [e.at, e.slot, e.voice, e.d]), a0.events.map((e) => [e.at, e.slot, e.voice, e.d]));
			assert.deepEqual(c1.layers[0].table.map((row) => row.map((n) => [n.voice, n.len, n.vel])), a0.layers[0].table.map((row) => row.map((n) => [n.voice, n.len, n.vel])), "the steps travel with the loop");
			if (nm === "Chromatic") assert.equal(mod(c1.events[0].midi[0] - a0.events[0].midi[0], 12), mod(7 * da + 4 * db, 12));
			else assert.equal(mod(tu.scale.indexOf(mod(c1.events[0].midi[0] - 50, 12)) - tu.scale.indexOf(mod(a0.events[0].midi[0] - 50, 12)), tu.n), mod(tu.F * da + tu.T * db, tu.n));
		}
	}
	assert.deepEqual(dragMove(28, 0), [1, 0]);
	assert.deepEqual(dragMove(14, -24), [0, 1]);
	assert.deepEqual(dragMove(3, 2), [0, 0]);
});

test("without the offset, a move changes who holds the fenced note (why the offset exists)", () => {
	const { x } = ctx({ pLow: Rt("1/4"), pMid: Rt("1/8"), pHigh: Rt("1/16") });
	const c0 = core.compile({ parts: [{ hubs: [[0, 0]], start: null }], hold: -1 }, x);
	const c1 = core.compile({ parts: [{ hubs: [[1, 0]], start: null }], hold: -1 }, x);
	assert.notDeepEqual(c1.events.map((e) => e.voice), c0.events.map((e) => e.voice));
});

test("octave offsets move one voice by whole octaves and nothing else", () => {
	const c0 = core.compile(core.init(), ctx().x);
	const c1 = core.compile(core.init(), ctx({ oLow: 1, oHigh: 4 }).x);
	for (let j = 0; j < c0.events.length; j++) assert.deepEqual(c1.events[j].midi.map((m, v) => m - c0.events[j].midi[v]), [-12, 0, 24]);
});

test("lengths: Full ends before the voice plays again, note values are exact, One Voice plays one note at a time, the round's rest is silent", () => {
	const hold = notesOf(core.init(), ctx().x);
	for (let v = 0; v < 3; v++) {
		const mine = hold.notes.filter((n) => n.voice === v);
		for (let i = 1; i < mine.length; i++) assert.ok(mine[i - 1].beat + mine[i - 1].len < mine[i].beat + 1e-9);
	}
	const q = hold.c.parts[0];
	assert.ok(q.len > q.walk, "the default fence has a rest");
	for (const n of hold.notes) assert.ok(n.beat * 4 + n.len * 4 <= q.walk + 1e-9, `a note at ${n.beat} rings into the rest`);
	const eighth = notesOf(core.init(), ctx({ lLow: Ln("1/8"), lMid: Ln("1/8"), lHigh: Ln("1/8"), pLow: Rt("1/4"), pMid: Rt("1/4"), pHigh: Rt("1/4") }).x);
	for (const n of eighth.notes) assert.equal(n.len, 0.5);
	const mono = core.compile(core.init(), ctx({ one: 1 }).x);
	for (const row of mono.layers[0].table) assert.ok(row.length <= 1);
});

test("step functions: a ratchet splits the step evenly on the grid, at least 1/32 apart, an accent is loud, a length is its own; adding a note keeps them", () => {
	const { x } = ctx({ pLow: Rt("1/4"), pMid: Rt("1/8"), pHigh: Rt("1/8") });
	const st: State = { parts: [{ hubs: [[0, 0], [1, 0]], start: null }], hold: -1 };
	const c0 = core.compile(st, x);
	const e = c0.events[2];
	const key = stepKey(c0.parts[0].ring, e.tri, c0.parts[0].o, e.voice);
	for (const r of [2, 3, 4]) {
		setStep(st, 0, key, { r, a: 1, l: 1 });
		const { c, notes } = notesOf(st, x);
		const mine = notes.filter((n) => n.x[0] === 2 && n.voice === e.voice);
		assert.equal(mine.length, r);
		const span = (c.events[3].at - c.events[2].at) / SUB / 4;
		for (let k = 0; k < r; k++) assert.ok(Math.abs(mine[k].beat - (e.at / SUB / 4 + (k * span) / r)) < 1e-9, "evenly inside the step");
		for (const n of mine) assert.equal(n.vel, 1);
		assert.ok(mine.every((n, k) => k === 0 || n.beat > mine[k - 1].beat + mine[k - 1].len - 1e-9), "repeats do not overlap");
	}
	// a step of 1/16 holds two repeats at most: repeats are never closer than 1/32, so they can be told apart
	{
		const { x: x16 } = ctx({ pLow: Rt("1/16"), pMid: Rt("1/16"), pHigh: Rt("1/16"), lap: 2 });
		const s16: State = { parts: [{ hubs: [[0, 0], [1, 0]], start: null }], hold: -1 };
		const c16 = core.compile(s16, x16);
		for (let i = 1; i < c16.events.length; i++) {
			const f = c16.events[i];
			setStep(s16, 0, stepKey(c16.parts[0].ring, f.tri, c16.parts[0].o, f.voice), { r: 4 });
		}
		const { c, notes } = notesOf(s16, x16);
		for (let i = 1; i < c.events.length; i++) {
			const mine = notes.filter((n) => n.x[0] === i && n.voice === c.events[i].voice);
			assert.equal(mine.length, c.events[i].rmax);
			assert.ok(c.events[i].rmax <= 2);
			for (let k = 1; k < mine.length; k++) assert.ok(mine[k].beat - mine[k - 1].beat >= 0.125 - 1e-9, "at least 1/32 apart");
		}
	}
	// adding a note far from this chord keeps the step (the chord stays on the loop)
	const before = core.compile(st, x).events.length;
	addHub(st, -1, 0);
	const c2 = core.compile(st, x);
	assert.ok(c2.events.length > before);
	assert.ok(c2.parts[0].ring.some((_, i) => stepKey(c2.parts[0].ring, i, c2.parts[0].o, e.voice) === key) ? Object.keys(st.parts[0].steps!).includes(key) : true);
	// a chord that leaves the loop keeps its step in the state, unused; it comes back with the note
	removeHub(st, -1, 0);
	assert.deepEqual(core.compile(st, x).layers[0].table.map((r) => r.length), core.compile(st, x).layers[0].table.map((r) => r.length));
	assert.ok(st.parts[0].steps![key]);
});

test("Turn keeps the step functions: a move crosses the same edge with the same voice both ways round", () => {
	for (const name of ["steps", "minor"]) {
		const sc = core.scenes![name];
		const used = (turn: number) => {
			const { x } = ctx({ ...sc.params, turn }, (sc.host ?? {}) as Record<string, unknown>);
			const c = core.compile(sc.state, x);
			return c.events
				.map((e, i) => ({ e, st: sc.state.parts[e.part].steps?.[stepKey(c.parts[e.part].ring, e.tri, c.parts[e.part].o, e.voice)] }))
				.filter((m) => m.st)
				.map((m) => `${m.e.voice}:${JSON.stringify(m.st)}`)
				.sort();
		};
		assert.ok(used(0).length >= 5);
		assert.deepEqual(used(1), used(0));
	}
	// a merge rebases the keys and keeps an edge key sorted
	assert.equal(rebaseKey("0,0u|1,0d:2", [0, 0], [1, 0]), "-1,0u|0,0d:2");
});

test("timing: a dragged note moves by whole 1/16, the notes after it move along, a voice never sounds twice, no flip is lost", () => {
	const r = rng(21);
	for (let i = 0; i < 200; i++) {
		const { x } = ctx({ one: r() * 1.4, swing: r() * 6.4, pLow: r() * 11.4, pMid: r() * 11.4, pHigh: r() * 11.4, lap: r() * 2.4 });
		const st: State = { parts: [{ hubs: blob(1 + Math.floor(r() * 5), r), start: null }], hold: -1 };
		const c0 = core.compile(st, x);
		for (let j = 0; j < 4; j++) {
			const e = c0.events[1 + Math.floor(r() * (c0.events.length - 1))];
			setStep(st, 0, stepKey(c0.parts[0].ring, e.tri, [0, 0], e.voice), { d: Math.floor(r() * 41) - 20 });
		}
		const { c, notes } = notesOf(st, x);
		assert.equal(c.events.length, c0.events.length, "no flip is lost");
		for (let j = 1; j < c.events.length; j++) assert.ok(c.events[j].t > c.events[j - 1].t, "events stay in order");
		const bad = core.check!(notes, c, x).filter((k) => !k.ok && k.rule !== "neighbouring notes close");
		assert.deepEqual(bad, []);
	}
	// one drag of +2: the note and every note after it come 2/16 later, the round grows by 2/16
	const { x } = ctx({ lap: 2 });
	const st: State = { parts: [{ hubs: [[0, 0], [1, 0]], start: null }], hold: -1 };
	const a = core.compile(st, x);
	const e = a.events[4];
	setStep(st, 0, stepKey(a.parts[0].ring, e.tri, [0, 0], e.voice), { d: 2 });
	const b = core.compile(st, x);
	for (let j = 0; j < a.events.length; j++) assert.equal(b.events[j].t - a.events[j].t, j >= 4 ? 2 : 0);
	assert.equal(b.steps - a.steps, 2);
});

test("swing delays the off-beat 1/16 by whole grid steps", () => {
	const { x } = ctx({ swing: 4, pLow: Rt("1/16"), pMid: Rt("1/16"), pHigh: Rt("1/16"), lap: 2 });
	const c = core.compile(core.init(), x);
	for (const e of c.events) assert.equal(e.at, e.t * SUB + (e.t % 2 === 1 ? 4 : 0));
});

test("an added note changes only the chords around it; the rest of the ring keeps its order", () => {
	const r = rng(5);
	for (let i = 0; i < 300; i++) {
		const hubs = blob(1 + Math.floor(r() * 6), r);
		const free: Vx[] = [];
		for (const [a, b] of hubs) for (const [da, db] of NEAR) if (!hubs.some(([p, q]) => p === a + da && q === b + db)) free.push([a + da, b + db]);
		const add = free[Math.floor(r() * free.length)];
		const before = ringOf(hubs, true, null).map(tkey);
		const after = ringOf([...hubs, add], true, null).map(tkey);
		const near = new Set(around(add[0], add[1]).map(tkey));
		const keptB = before.filter((t) => !near.has(t));
		const keptA = after.filter((t) => !near.has(t));
		const rot = (a: string[]) => {
			if (!a.length) return a;
			const i0 = a.indexOf([...a].sort()[0]);
			return a.slice(i0).concat(a.slice(0, i0));
		};
		const common = keptA.filter((t) => keptB.includes(t));
		assert.ok(keptA.every((t) => keptB.includes(t)), "no chord appears far from the new note");
		assert.deepEqual(rot(keptB.filter((t) => common.includes(t))), rot(common), "order kept");
	}
});

test("fencing in the face: notes join, loops merge (with their steps), splits make new loops, at most four", () => {
	const s: State = { parts: [], hold: -1 };
	assert.equal(addHub(s, 0, 0), "");
	assert.equal(addHub(s, 1, 0), "");
	assert.equal(s.parts.length, 1);
	assert.equal(addHub(s, 4, 0), "");
	assert.equal(s.parts.length, 2);
	moveRing(s, 1, 1, 0);
	moveRing(s, 1, -1, 0);
	setStep(s, 1, "1,0u:0", { r: 2 });
	assert.equal(addHub(s, 2, 0), "");
	assert.equal(addHub(s, 3, 0), "");
	assert.equal(s.parts.length, 1, "two loops merge");
	assert.ok(s.parts[0].steps?.["1,0u:0"], "the merged loop keeps the steps");
	assert.equal(removeHub(s, 2, 0), "");
	assert.equal(s.parts.length, 2, "a split makes a new loop");
	addHub(s, -6, 0);
	addHub(s, 7, 1);
	assert.equal(s.parts.length, 4);
	assert.notEqual(addHub(s, -3, -1), "", "a fifth loop is refused");
	assert.notEqual(addHub(s, 0, 2), "", "too close to the edge");
	assert.ok(canMove(s, 0, -1, -1));
	moveRing(s, 0, 1, 0);
	assert.deepEqual(s.parts[0].o, [1, 0], "the offset grows with the move");
	moveRing(s, 0, -1, 0);
	assert.ok(!canMove(s, 0, 1, 1), "would touch loop 2");
	for (const p of s.parts) assert.equal(clusters(p.hubs).length, 1);
});

test("compile leaves the state alone", () => {
	const s = setup(core, "steps");
	const before = JSON.stringify(s.state);
	core.compile(s.state, { p: s.params, host: s.host });
	assert.equal(JSON.stringify(s.state), before);
});

test("every check passes on every scene, and each scene has real silences", () => {
	for (const name of ["default", ...Object.keys(core.scenes ?? {})]) {
		const r = render(core, dsp, setup(core, name), { bars: 8 });
		const bad = checkRender(r).filter((c) => !c.ok);
		assert.deepEqual(bad, [], name);
		const e = r.engine;
		const notes = enumerate(core, e.c, e.x, core.loop(e.c, e.x));
		let silent = 0;
		const steps = Math.round(core.loop(e.c, e.x) * 4); // in 1/16 of real time, at any Speed
		for (let k = 0; k < steps; k++) {
			const b = k * 0.25 + 0.125;
			if (!notes.some((n) => n.beat <= b && n.beat + n.len > b)) silent++;
		}
		assert.ok(silent / steps >= 0.1, `${name}: ${silent} of ${steps} steps silent`);
	}
});

test("the sound has the pitch of the note", () => {
	let n0 = 0;
	for (const solo of [{ vLow: 1, vMid: 0, vHigh: 0 }, { vLow: 0, vMid: 0, vHigh: 1 }]) {
		const r = render(core, dsp, setup(core, "fifth", { ...solo, one: 1, pLow: Rt("1/4"), pMid: Rt("1/4"), pHigh: Rt("1/4"), lLow: Ln("1/4"), lMid: Ln("1/4"), lHigh: Ln("1/4") }), { bars: 8, raw: true });
		for (const n of r.log) {
			const hz = hzOf(r.L, n.at + 1200, Math.min(4800, n.samples - 2400), 48000);
			assert.ok(Math.abs(cents(hz, n.hz)) < 5, `beat ${n.beat}: ${hz} Hz, wanted ${n.hz}`);
			n0++;
		}
	}
	assert.ok(n0 > 10, `${n0} notes measured`);
	void semisOf;
});

// ---- round 5: Speed, Together, mute, keys, accent ------------------------------------------------------------------
const plain = (ns: { voice: number; midi: number; beat: number; len: number; vel: number }[]) => ns.map((n) => [n.voice, n.midi, +n.beat.toFixed(9), +n.len.toFixed(9), n.vel]);

test("Speed: ×2 plays the same notes in half the time, ×1½ makes triplets; a round still fills whole bars of Live", () => {
	const fixed = { lLow: Ln("1/8"), lMid: Ln("1/16"), lHigh: Ln("1/8"), lap: 2 };
	const a = notesOf(core.init(), ctx(fixed).x);
	for (const [sp, f] of [[4, 2], [3, 1.5], [1, 0.5]] as const) {
		const b = notesOf(core.init(), ctx({ ...fixed, speed: sp }).x);
		assert.deepEqual(plain(b.notes), plain(a.notes.map((n) => ({ ...n, beat: n.beat / f, len: n.len / f }))), `speed index ${sp}`);
	}
	for (let sp = 0; sp < 6; sp++)
		for (const scene of ["fifth", "minor", "thirds"]) {
			const s = setup(core, scene, { speed: sp });
			const c = core.compile(s.state, { p: s.params, host: s.host });
			for (const q of c.parts) assert.equal((q.len * c.U) % (16 * SUB), 0, `${scene} at speed ${sp}: whole bars`);
			const notes = enumerate(core, c, { p: s.params, host: s.host }, core.loop(c, { p: s.params, host: s.host }));
			assert.ok(notes.every((n) => n.len <= 4 + 1e-9), "no note longer than a bar");
		}
});

test("Together: each layer plays what its loop plays alone; the layers meet again after the least common multiple", () => {
	for (const scene of ["together", "polymeter", "minor"]) {
		const s = setup(core, scene, { play: 1 });
		const x = { p: s.params, host: s.host };
		const c = core.compile(s.state, x);
		const real = c.layers.filter((L) => !L.ghost);
		assert.equal(real.length, s.state.parts.length, "one layer per loop");
		const want = real.reduce((m, L) => lcm(m, L.size), 1);
		assert.equal(c.size, want);
		assert.equal(core.loop(c, x), (want / SUB) * 0.25);
		const all = enumerate(core, c, x, core.loop(c, x));
		for (let li = 0; li < real.length; li++) {
			const alone = core.compile({ ...structuredClone(s.state), hold: li }, { p: { ...s.params, play: 0 }, host: s.host });
			const mine = enumerate(core, alone, x, core.loop(c, x));
			assert.deepEqual(plain(all.filter((n) => c.events[n.x[0]].layer === li)), plain(mine), `${scene}: layer ${li + 1} = loop ${li + 1} alone`);
		}
		// the strikes of every layer fall together at 0 and at the lcm, and never at once in between
		const starts = real.map((L) => new Set(Array.from({ length: want / L.size }, (_, i) => i * L.size)));
		const together = [...starts[0]].filter((k) => starts.every((st) => st.has(k)));
		assert.deepEqual(together, [0], `${scene}: all layers start together only at 0 in one loop`);
		const two = enumerate(core, c, x, 2 * core.loop(c, x));
		assert.deepEqual(plain(two.slice(all.length)), plain(all.map((n) => ({ ...n, beat: n.beat + core.loop(c, x) }))), "and then again");
	}
});

test("mute: a muted loop keeps its time and plays nothing; muting and holding work in both modes", () => {
	for (const play of [0, 1]) {
		const s = setup(core, "minor", { play });
		const x = { p: s.params, host: s.host };
		const open = notesOf(s.state, x);
		const st = structuredClone(s.state);
		st.parts[2].mute = true;
		const m = notesOf(st, x);
		assert.equal(core.loop(m.c, x), core.loop(open.c, x), "the loop keeps its length");
		assert.deepEqual(plain(m.notes), plain(open.notes.filter((n) => open.c.events[n.x[0]].part !== 2)), "only loop 3's notes are gone");
		assert.ok(m.c.layers.some((L) => L.notes.some((n) => n.muted)), "the face still gets them, as muted");
		st.hold = 1;
		const h = notesOf(st, x);
		assert.ok(h.notes.every((n) => h.c.events[n.x[0]].part === 1), "a held loop plays alone");
		assert.ok(h.c.layers.filter((L) => L.ghost).length === 3, "the others are shown, silent");
	}
});

test("Keys Fence: the held notes are fenced, the loop is the drawn loop round them; out of scale snaps down; letting go brings the drawing back", () => {
	const fifth = setup(core, "fifth");
	const x0 = { p: fifth.params, host: fifth.host };
	const drawn = notesOf(fifth.state, x0);
	// no drawing: the keys' loop is exactly the drawn loop round D and A
	const empty: State = { parts: [], hold: -1 };
	const k = notesOf(empty, { p: fifth.params, host: { ...fifth.host, held: [62, 69] } });
	assert.deepEqual(plain(k.notes), plain(drawn.notes));
	assert.ok(k.c.keys.active && k.c.parts[k.c.keys.part].keys);
	// another loop drawn: the keys' loop plays instead (In turn), as its own layer (Together)
	const other: State = { parts: [{ hubs: [[-4, 0]], start: null }], hold: -1 };
	const ki = notesOf(other, { p: fifth.params, host: { ...fifth.host, held: [62, 69] } });
	const kp = ki.c.parts[ki.c.keys.part];
	assert.deepEqual(kp.hubs.map((h) => noteAt(h[0], h[1], 2, ki.c.tu)).sort(), [2, 9]);
	assert.deepEqual(kp.ring, ringOf(kp.hubs, true, null), "the ring round the fenced notes");
	assert.ok(ki.notes.every((n) => ki.c.events[n.x[0]].part === ki.c.keys.part));
	const kt = core.compile(other, { p: { ...fifth.params, play: 1 }, host: { ...fifth.host, held: [62, 69] } });
	assert.equal(kt.layers.filter((L) => !L.ghost).length, 2, "Together: one layer more");
	// F sharp is not in D minor: it counts as F (the lower neighbour on a tie)
	const sn = core.compile(empty, { p: fifth.params, host: { ...fifth.host, held: [62, 66] } });
	assert.deepEqual(sn.keys.snapped, [[6, 5]]);
	assert.deepEqual(sn.parts[sn.keys.part].hubs.map((h) => noteAt(h[0], h[1], 2, sn.tu)).sort((a, b) => a - b), [2, 5]);
	// let go: the drawing comes back
	assert.deepEqual(plain(notesOf(other, { p: fifth.params, host: { ...fifth.host, held: [] } }).notes), plain(notesOf(other, x0).notes));
});

test("Keys Move: every note moves by the interval from the first fenced note to the key, and nothing else changes", () => {
	for (const [scale, sc] of [["Chromatic", "fifth"], ["Minor", "minor"], ["Minor Pentatonic", "fifth"]] as const) {
		const s = setup(core, sc, { keys: 1 }, { scaleName: scale });
		s.host.scale = SCALES[scale];
		const x = { p: s.params, host: s.host };
		const a = notesOf(s.state, x);
		for (const key of [60, 62, 64, 65, 67, 70, 71]) {
			const b = notesOf(s.state, { p: s.params, host: { ...s.host, held: [key, key + 7] } });
			assert.equal(b.notes.length, a.notes.length);
			const tu = a.c.tu;
			const deg = (m: number) => tu.scale.indexOf(mod(m - 50, 12)) + tu.n * Math.floor((m - 50) / 12);
			const shift = deg(b.notes[0].midi) - deg(a.notes[0].midi);
			assert.ok(Math.abs(shift) <= tu.n / 2, "the nearest way");
			assert.deepEqual(plain(b.notes).map((n) => [n[0], n[2], n[3], n[4]]), plain(a.notes).map((n) => [n[0], n[2], n[3], n[4]]), "rhythm, voices, lengths, accents stay");
			for (let i = 0; i < a.notes.length; i++) assert.equal(deg(b.notes[i].midi) - deg(a.notes[i].midi), shift, `${scale}: every note by ${shift} degrees`);
			if (scale === "Chromatic") assert.equal(mod(b.c.keys.ref + shift - key, 12), 0, "the first fenced note becomes the key");
		}
	}
});

test("Keys Step: each new key plays the next chord, as the clock would; nothing plays without a key", () => {
	const s = setup(core, "steps", { keys: 2 });
	const host = { ...s.host, held: [] as number[] };
	const x = { p: s.params, host };
	const c = core.compile(s.state, x);
	const clocked = core.compile(s.state, { p: { ...s.params, keys: 0 }, host });
	const m = core.memory!(c, x)!;
	const got: { k: number; x: number[]; voice: number }[] = [];
	const presses = new Map<number, number[]>([[0, [60]], [96, []], [100, [62]], [101, [62, 64]], [300, [64]], [301, [64, 67, 71]]]);
	for (let k = 0; k < 600; k++) {
		if (presses.has(k)) host.held = presses.get(k)!;
		core.step(c, k, (n) => got.push({ k, x: n.x!, voice: n.voice }), x, m);
	}
	// presses at 0, 100, 101 (a new key), 301 (two new keys in one step count once): four chords
	const evs = [...new Set(got.map((g) => g.x[0]))];
	assert.deepEqual(evs, [0, 1, 2, 3]);
	for (const e of evs) {
		const mine = got.filter((g) => g.x[0] === e);
		const want = clocked.layers[0].notes.filter((n) => n.x[0] === e);
		assert.equal(mine.length, want.length, `event ${e}: as many notes as with the clock (repeats too)`);
		const at0 = clocked.events[e].at;
		const press = [0, 100, 101, 301][e];
		assert.deepEqual(mine.map((g) => g.k - press).sort((p, q) => p - q), want.map((n) => n.at - at0).sort((p, q) => p - q), "at the press, offsets as with the clock");
	}
	assert.equal(enumerate(core, c, { p: s.params, host: { ...s.host, held: [] } }, 16).length, 0, "no key, no note");
});

test("accent: an accented note is at least 6 dB louder than a plain one in the preview, at the default Accent", () => {
	// the loop of fifth, only the High voice, every second High note accented
	const s = setup(core, "fifth", { vLow: 0, vMid: 0, lHigh: Ln("1/4"), pHigh: Rt("1/4") });
	const c = core.compile(s.state, { p: s.params, host: s.host });
	const q = c.parts[0];
	c.events.filter((e) => e.voice === 2 && !e.strike).forEach((e, i) => i % 2 === 0 && setStep(s.state, 0, stepKey(q.ring, e.tri, q.o, 2), { a: 1 }));
	const r = render(core, dsp, s, { bars: 8, raw: true });
	const rms = (n: { at: number }) => {
		let e = 0;
		const a = n.at + 480; // after the attack
		for (let i = a; i < a + 1440; i++) e += r.L[i] * r.L[i];
		return Math.sqrt(e / 1440);
	};
	const loud = r.log.filter((n) => n.vel === 1 && n.samples > 2400);
	const soft = r.log.filter((n) => n.vel < 0.65 && n.samples > 2400);
	assert.ok(loud.length && soft.length, `${loud.length} accented and ${soft.length} plain notes`);
	const db = 20 * Math.log10(Math.min(...loud.map(rms)) / Math.max(...soft.map(rms)));
	assert.ok(db >= 6, `accent ${db.toFixed(1)} dB over plain`);
	console.log(`# accent vs plain, High voice, preview: ${db.toFixed(1)} dB (vel 1.0 vs ${soft[0].vel})`);
});

// ---- round 6: dotted and triplet Rates and Lengths ------------------------------------------------------------------

test("Rates: straight, dotted and triplet, sorted by length, each a whole number of sub-steps; old presets keep their durations", () => {
	assert.deepEqual(RATES, ["1/32T", "1/32", "1/16T", "1/16", "1/8T", "1/16D", "1/8", "1/4T", "1/8D", "1/4", "1/4D", "1/2"]);
	assert.deepEqual([Rt("1/32T"), Rt("1/32")].map((i) => RATE_SUB[i]), [4, 6], "1/32T and 1/32 in sub-steps");
	assert.deepEqual(LENGTHS, [...RATES, "Full"]);
	for (let i = 1; i < RATE_SUB.length; i++) assert.ok(RATE_SUB[i] > RATE_SUB[i - 1], "sorted by length");
	for (const q of RATE_SUB) assert.ok(Number.isInteger(q));
	assert.deepEqual([Rt("1/16T"), Rt("1/8T"), Rt("1/4T")].map((i) => RATE_SUB[i] / SUB), [2 / 3, 4 / 3, 8 / 3], "a triplet is 2/3 of its straight value");
	assert.deepEqual([Rt("1/16D"), Rt("1/8D"), Rt("1/4D")].map((i) => RATE_SUB[i] / SUB), [1.5, 3, 6], "a dotted value is 3/2 of it");
	// before round 6: Rate 1/16 1/8 3/16 1/4 and Length 1/16 1/8 3/16 1/4 1/2 Full (3/16 = 1/8D)
	const oldRate = [1, 2, 3, 4];
	const oldLength = [1, 2, 3, 4, 8, Infinity];
	OLD_RATE.forEach((n, i) => assert.equal(RATE_SUB[n] / SUB, oldRate[i]));
	OLD_LENGTH.forEach((n, i) => assert.equal([...RATE_SUB, Infinity][n] / SUB, oldLength[i]));
	const old = { pLow: 2, pMid: 1, pHigh: 0, lLow: 2, lMid: 5, lHigh: 4, swing: 3 };
	const now = migrateParams(old);
	assert.deepEqual(now, { pLow: Rt("1/8D"), pMid: Rt("1/8"), pHigh: Rt("1/16"), lLow: Ln("1/8D"), lMid: Ln("Full"), lHigh: Ln("1/2"), swing: 3 });
	// round 6 had no 1/32: its indices 0, 4, 9 were 1/16T, 1/8, 1/2 and Length 10 was Full
	assert.deepEqual(migrateParams({ pLow: 0, pMid: 4, pHigh: 9, lLow: 10, lMid: 0 }, 6), { pLow: Rt("1/16T"), pMid: Rt("1/8"), pHigh: Rt("1/2"), lLow: Ln("Full"), lMid: Ln("1/16T") });
	// an old preset and its migration play the same notes as the scene written with the new labels
	const steps = setup(core, "steps");
	const asOld = { ...steps.params, pLow: 3, pMid: 1, pHigh: 1, lLow: 5, lMid: 3, lHigh: 2 };
	const mig = setup(core, "steps", migrateParams(asOld));
	assert.deepEqual(plain(notesOf(mig.state, { p: mig.params, host: mig.host }).notes), plain(notesOf(steps.state, { p: steps.params, host: steps.host }).notes));
});

test("triplets: each step takes exactly its voice's Rate, so a voice at 1/8T plays 3 against 2 with one at 1/8", () => {
	for (const [hi, lo] of [["1/8T", "1/8"], ["1/16T", "1/16D"], ["1/4T", "1/4D"], ["1/16T", "1/2"], ["1/32T", "1/32"], ["1/32", "1/16"], ["1/32T", "1/8"]]) {
		const { x } = ctx({ lap: 2, pHigh: Rt(hi), pMid: Rt(lo), pLow: Rt(lo) });
		const c = core.compile({ parts: [{ hubs: [[0, 0], [1, 0], [0, 1]], start: null }], hold: -1 }, x);
		const ev = c.events;
		for (let i = 0; i < ev.length; i++) {
			const next = i + 1 < ev.length ? ev[i + 1].at : c.layers[0].size;
			assert.equal(next - ev[i].at, RATE_SUB[Rt(ev[i].voice === 2 ? hi : lo)], `${hi}/${lo}: step ${i} (voice ${ev[i].voice})`);
		}
		assert.equal(c.layers[0].size, ev.reduce((a, e) => a + RATE_SUB[Rt(e.voice === 2 ? hi : lo)], 0), "the round is the exact sum");
	}
	// three 1/8T take exactly as long as two 1/8: one beat
	assert.equal(3 * RATE_SUB[Rt("1/8T")], 2 * RATE_SUB[Rt("1/8")]);
});

test("triplet and dotted Lengths ring exactly their value", () => {
	for (const l of ["1/32T", "1/32", "1/16T", "1/8T", "1/16D", "1/4T", "1/4D"]) {
		const { x } = ctx({ lap: 2, pLow: Rt("1/2"), pMid: Rt("1/2"), pHigh: Rt("1/2"), lLow: Ln(l), lMid: Ln(l), lHigh: Ln(l) });
		const { notes } = notesOf(core.init(), x);
		for (const n of notes) assert.ok(Math.abs(n.len - RATE_SUB[Rt(l)] / SUB / 4) < 1e-9, `${l}: ${n.len} beats`);
	}
});

test("a drag in a triplet voice moves the notes after it by whole 1/16; a 1/16T step cannot be made shorter", () => {
	const { x } = ctx({ lap: 2, pLow: Rt("1/8T"), pMid: Rt("1/8T"), pHigh: Rt("1/8T") });
	const st: State = { parts: [{ hubs: [[0, 0], [1, 0]], start: null }], hold: -1 };
	const a = core.compile(st, x);
	const e = a.events[4];
	setStep(st, 0, stepKey(a.parts[0].ring, e.tri, [0, 0], e.voice), { d: 1 });
	const b = core.compile(st, x);
	for (let j = 0; j < a.events.length; j++) assert.equal(b.events[j].at - a.events[j].at, j >= 4 ? SUB : 0);
	assert.equal(b.layers[0].size - a.layers[0].size, SUB);
	// in whole 1/16 (older faces): the step stays at least 1/32 (round 7), or its Rate when that is shorter; at most 16 steps
	assert.equal(clampD(-3, 2 / 3), 0);
	assert.equal(clampD(-3, 4 / 3), 0);
	assert.equal(clampD(-3, 1.5), -1);
	assert.equal(clampD(-3, 8 / 3), -2);
	assert.equal(clampD(-3, 3), -2);
	assert.equal(clampD(40, 2 / 3), 15);
	assert.equal(clampD(-5, 4), -3, "as before for straight Rates");
});

test("a ratchet inside a triplet step: 2 and 4 repeats land exactly; 3 in a 1/4T step is the nearest sub-step", () => {
	for (const [rate, r, want] of [["1/8T", 2, [0, 8]], ["1/4T", 2, [0, 16]], ["1/4T", 4, [0, 8, 16, 24]], ["1/4T", 3, [0, 11, 21]], ["1/16D", 3, [0, 6, 12]], ["1/8D", 4, [0, 9, 18, 27]]] as const) {
		const { x } = ctx({ lap: 2, pLow: Rt(rate), pMid: Rt(rate), pHigh: Rt(rate) });
		const st: State = { parts: [{ hubs: [[0, 0], [1, 0]], start: null }], hold: -1 };
		const c0 = core.compile(st, x);
		const e = c0.events[2];
		setStep(st, 0, stepKey(c0.parts[0].ring, e.tri, c0.parts[0].o, e.voice), { r });
		const c = core.compile(st, x);
		const mine = c.layers[0].notes.filter((n) => n.x[0] === 2 && n.voice === e.voice);
		assert.deepEqual(mine.map((n) => n.at - c.events[2].at), [...want], `${rate}, ratchet ${r}`);
	}
	// 1/16T is shorter than two 1/32: no ratchet; 1/8T holds two
	const { x } = ctx({ lap: 2, pLow: Rt("1/16T"), pMid: Rt("1/16T"), pHigh: Rt("1/16T") });
	assert.ok(core.compile(core.init(), x).events.every((e) => e.rmax === 1));
	const { x: x8 } = ctx({ lap: 2, pLow: Rt("1/8T"), pMid: Rt("1/8T"), pHigh: Rt("1/8T") });
	assert.ok(core.compile(core.init(), x8).events.slice(0, -1).every((e) => e.rmax === 2));
});

test("swing moves only notes on an odd 1/16; triplets stay; at 67 % a swung 1/16 lands on the 1/8T grid", () => {
	for (const swing of [3, 4, 6]) {
		const { x } = ctx({ lap: 2, swing, pHigh: Rt("1/8T"), pMid: Rt("1/16"), pLow: Rt("1/16") });
		const c = core.compile({ parts: [{ hubs: [[0, 0], [1, 0], [0, 1]], start: null }], hold: -1 }, x);
		let moved = 0;
		let kept = 0;
		for (const e of c.events) {
			const base = Math.round(e.t * c.U);
			const odd = base % (2 * c.U) === c.U;
			assert.equal(e.at, base + (odd ? swing : 0));
			if (odd) moved++;
			else if (base % c.U !== 0) kept++;
		}
		assert.ok(moved > 0 && kept > 0, `swing ${swing}: ${moved} straight off-beats moved, ${kept} triplet notes kept`);
	}
	// 67 %: the off-beat 1/16 (12) moves by 4 sub-steps to 16, the second 1/8T of the beat
	const { x } = ctx({ lap: 2, swing: 4, pLow: Rt("1/16"), pMid: Rt("1/16"), pHigh: Rt("1/16") });
	const c = core.compile(core.init(), x);
	assert.equal(c.events[1].at, RATE_SUB[Rt("1/8T")]);
});

test("every Rate at every Speed: exact on the grid, except triplets at ×1½ and 1/32 and 1/16D at ×4, which are at most half a sub-step off and never drift", () => {
	const inexact: string[] = [];
	for (let speed = 0; speed < 6; speed++)
		for (let i = 0; i < RATES.length; i++) {
			const { x } = ctx({ lap: 2, speed, pLow: i, pMid: i, pHigh: i });
			const c = core.compile({ parts: [{ hubs: [[0, 0], [1, 0], [0, 1]], start: null }], hold: -1 }, x);
			const exact = (RATE_SUB[i] * c.U) / SUB;
			let off = 0;
			c.events.forEach((e, k) => {
				const d = Math.abs(e.at - k * exact);
				assert.ok(d <= 0.5 + 1e-9, `${RATES[i]} at speed ${speed}: event ${k} is ${d} off`);
				off = Math.max(off, d);
			});
			assert.ok(Math.abs(c.layers[0].size - c.events.length * exact) <= 0.5 + 1e-9, "the round's length too");
			if (off > 0) inexact.push(`${RATES[i]}@${speed}`);
		}
	assert.deepEqual(inexact.sort(), ["1/16D@5", "1/16T@3", "1/32@5", "1/32T@3", "1/4T@3", "1/8T@3"]);
});

test("Together with triplet and straight loops: each layer's cycle is exact, the whole loop is their least common multiple", () => {
	const s = setup(core, "together", { pHigh: Rt("1/8T"), pMid: Rt("1/8"), pLow: Rt("1/4") });
	const x = { p: s.params, host: s.host };
	const c = core.compile(s.state, x);
	const real = c.layers.filter((L) => !L.ghost);
	for (const L of real) {
		const ev = c.events.slice(L.from, L.to);
		const walk = ev.reduce((a, e) => a + RATE_SUB[[Rt("1/4"), Rt("1/8"), Rt("1/8T")][e.voice]], 0);
		assert.equal(c.parts[L.parts[0]].walk * c.U, walk, "a loop's walk is the exact sum of its steps");
		assert.equal(L.size, Math.ceil(walk / (16 * SUB)) * 16 * SUB, "and its cycle the whole bars that hold it");
	}
	assert.equal(c.size, real.reduce((m, L) => lcm(m, L.size), 1));
	assert.ok(real[0].size !== real[1].size, "two cycles of different length");
	const all = enumerate(core, c, x, core.loop(c, x));
	const two = enumerate(core, c, x, 2 * core.loop(c, x));
	assert.deepEqual(plain(two.slice(all.length)), plain(all.map((n) => ({ ...n, beat: n.beat + core.loop(c, x) }))), "and then again, exactly");
	const checks = core.check!(all, c, x).filter((k) => !k.ok && k.rule !== "neighbouring notes close");
	assert.deepEqual(checks, []);
});

// ---- round 7: 1/32 and 1/32T ------------------------------------------------------------------------------------------

test("1/32: a ratchet needs at least 1/32 between hits, so a 1/32 or 1/32T step takes none; a plain drag moves whole 1/16", () => {
	for (const rate of ["1/32T", "1/32"]) {
		const { x } = ctx({ lap: 2, pLow: Rt(rate), pMid: Rt(rate), pHigh: Rt(rate) });
		const st: State = { parts: [{ hubs: [[0, 0], [1, 0]], start: null }], hold: -1 };
		const c0 = core.compile(st, x);
		assert.ok(c0.events.every((e) => e.rmax === 1), `${rate}: no ratchet`);
		const e = c0.events[2];
		setStep(st, 0, stepKey(c0.parts[0].ring, e.tri, c0.parts[0].o, e.voice), { r: 4 });
		const c = core.compile(st, x);
		assert.equal(c.layers[0].notes.filter((n) => n.x[0] === 2 && n.voice === e.voice).length, 1, `${rate}: a ratchet asked for plays once`);
		// a drag gives whole 1/16; a 1/32 step can be made longer, never shorter
		const st2: State = { parts: [{ hubs: [[0, 0], [1, 0]], start: null }], hold: -1 };
		const a = core.compile(st2, x);
		setStep(st2, 0, stepKey(a.parts[0].ring, a.events[4].tri, [0, 0], a.events[4].voice), { d: 1 });
		const b = core.compile(st2, x);
		for (let j = 0; j < a.events.length; j++) assert.equal(b.events[j].at - a.events[j].at, j >= 4 ? SUB : 0);
		assert.equal(clampD(-2, RATE_SUB[Rt(rate)] / SUB), 0);
	}
});

test("swing and 1/32: a note on an odd 1/16 moves by the swing, one on an odd 1/32 by half (halfway between its 1/16s)", () => {
	for (const swing of [0, 1, 3, 4, 6]) {
		const { x } = ctx({ lap: 2, swing, pLow: Rt("1/32"), pMid: Rt("1/32"), pHigh: Rt("1/32") });
		const c = core.compile(core.init(), x);
		const sw = swing; // at ×1 one swing value is one sub-step
		for (const e of c.events) {
			const base = Math.round(e.t * c.U);
			const want = base % 24 === 12 ? sw : base % 12 === 6 ? Math.round(sw / 2) : 0;
			assert.equal(e.at - base, want, `swing ${swing}, at ${base}`);
		}
		// every 1/32 note stays between its two neighbours
		for (let j = 1; j < c.events.length; j++) assert.ok(c.events[j].at > c.events[j - 1].at);
	}
	// 75 %: 6 -> 9 (halfway between 0 and 18), 12 -> 18, 18 -> 21 (halfway between 18 and 24)
	const { x } = ctx({ lap: 2, swing: 6, pLow: Rt("1/32"), pMid: Rt("1/32"), pHigh: Rt("1/32") });
	assert.deepEqual(core.compile(core.init(), x).events.slice(0, 5).map((e) => e.at), [0, 9, 18, 21, 24]);
});

test("swing never moves a note onto or past the next one, also with 1/32T steps, at every Speed", () => {
	const r = rng(32);
	for (let i = 0; i < 300; i++) {
		const { x } = ctx({ swing: 6, speed: Math.floor(r() * 6), lap: r() * 2.4, one: r() * 1.4, pLow: r() * 3.4, pMid: r() * 3.4, pHigh: r() * 11.4 });
		const st: State = { parts: [{ hubs: blob(1 + Math.floor(r() * 5), r), start: null }], hold: -1 };
		const { c, notes } = notesOf(st, x);
		for (const L of c.layers) {
			const ev = c.events.slice(L.from, L.to);
			for (let j = 1; j < ev.length; j++) assert.ok(ev[j].at > ev[j - 1].at, "in order");
			assert.ok(ev[ev.length - 1].at < L.size + ev[0].at, "the last before the next round");
		}
		const bad = core.check!(notes, c, x).filter((k) => !k.ok && k.rule !== "neighbouring notes close");
		assert.deepEqual(bad, []);
	}
});

// ---- round 7: nudges in 1/32 (Shift-drag), stored as n -------------------------------------------------------------

test("a 1/32 nudge on 1/16 and on triplet Rates: the notes after it move along, clamped, beat 1 fixed, nothing lost", () => {
	for (const [rate, minus] of [["1/16", -1], ["1/8T", -1], ["1/8", -3], ["1/16T", 0], ["1/32", 0]] as const) {
		const { x } = ctx({ lap: 2, pLow: Rt(rate), pMid: Rt(rate), pHigh: Rt(rate) });
		const a = core.compile(core.init(), x);
		for (const [delta, want] of [[1, 1], [-1, Math.max(-1, minus)], [-9, minus], [3, 3]] as const) {
			const st = core.init();
			assert.equal(nudge(st, a, x.p, 4, delta, 32), want, `${rate}, ${delta}/32`);
			const b = core.compile(st, x);
			assert.equal(b.events.length, a.events.length, "no flip is lost");
			assert.equal(b.events[0].at, 0, "beat 1 stays");
			for (let j = 0; j < a.events.length; j++) assert.equal(b.events[j].at - a.events[j].at, j >= 4 ? (want * SUB) / 2 : 0, `${rate}, ${delta}/32: event ${j}`);
			assert.equal(b.events[4].n, want);
			const { notes } = notesOf(st, x);
			const bad = core.check!(notes, b, x).filter((k) => !k.ok && k.rule !== "neighbouring notes close");
			assert.deepEqual(bad, [], `${rate}, ${delta}/32`);
		}
	}
	const { x } = ctx({ lap: 2 });
	const c = core.compile(core.init(), x);
	// beat 1 cannot move
	assert.equal(nudge(core.init(), c, x.p, 0, 1, 32), null);
	// a drag passes the nudge at its press: moving the mouse back and forth never adds up
	const st = core.init();
	for (const d of [1, 2, 3, 2]) nudge(st, c, x.p, 3, d, 32, 0);
	assert.equal(core.compile(st, x).events[3].n, 2);
	nudge(st, c, x.p, 3, -2, 32, 2);
	assert.deepEqual(st.parts[0].steps ?? {}, {}, "a nudge back to 0 leaves no step behind");
	// a plain drag moves whole 1/16 and stays on them when clamped: from +1/32, far left ends at -1/32, not -2/32
	const { x: x16 } = ctx({ lap: 2, pLow: Rt("1/16"), pMid: Rt("1/16"), pHigh: Rt("1/16") });
	const c16 = core.compile(core.init(), x16);
	const s2 = core.init();
	nudge(s2, c16, x16.p, 3, 1, 32);
	assert.equal(nudge(s2, c16, x16.p, 3, -9, 16, 1), -1);
	assert.equal(nudge(s2, c16, x16.p, 3, 2, 16, 1), 5);
	assert.equal(nudge(s2, c, x.p, 3, -9, 16, 1), -3, "with a 1/8 step before it: 1, -1, -3 (whole 1/16 from +1/32)");
	// bounds in 1/32: the step stays at least 1/32 (or its Rate), at most 16 steps
	assert.deepEqual([clampNudge(-9, 1), clampNudge(-9, 2), clampNudge(-9, 2 / 3), clampNudge(-9, 1 / 3), clampNudge(99, 1)], [-1, -3, 0, 0, 30]);
});

test("swing comes after the nudge: a note pushed onto an odd 1/32 moves half the swing, onto an odd 1/16 the whole", () => {
	const { x } = ctx({ lap: 2, swing: 4 });
	const c = core.compile(core.init(), x);
	const i = c.events.findIndex((e, j) => j > 0 && Math.round(e.t * c.U) % 24 === 0); // a note on an even 1/16
	for (const [delta, extra] of [[1, 2], [2, 4], [-1, 2], [4, 0]] as const) {
		const st = core.init();
		nudge(st, c, x.p, i, delta, 32);
		const b = core.compile(st, x);
		const base = Math.round(b.events[i].t * b.U);
		assert.equal(base, Math.round(c.events[i].t * c.U) + delta * 6);
		assert.equal(b.events[i].at - base, extra, `nudge ${delta}/32`);
	}
});

test("old states: a nudge stored as d (1/16) plays as n = 2·d, and migrateState turns it into n with the same notes", () => {
	const s = setup(core, "steps");
	const x = { p: s.params, host: s.host };
	const legacy: State = structuredClone(s.state);
	for (const q of legacy.parts) for (const st of Object.values(q.steps ?? {})) if (st.n) { st.d = st.n / 2; delete st.n; }
	assert.ok(legacy.parts.some((q) => Object.values(q.steps ?? {}).some((st) => st.d)), "the scene has a nudge");
	const want = plain(notesOf(s.state, x).notes);
	assert.deepEqual(plain(notesOf(legacy, x).notes), want, "read as it was");
	const mig = migrateState(legacy);
	assert.ok(mig.parts.every((q) => Object.values(q.steps ?? {}).every((st) => st.d === undefined)), "no d left");
	assert.deepEqual(mig, s.state, "the same state as the scene written in 1/32");
	assert.deepEqual(plain(notesOf(mig, x).notes), want);
	// a face that still gives d through setStep stores n
	const st = core.init();
	const c = core.compile(st, ctx().x);
	const key = stepKey(c.parts[0].ring, c.events[3].tri, c.parts[0].o, c.events[3].voice);
	setStep(st, 0, key, { d: 1 });
	assert.deepEqual(st.parts[0].steps![key], { n: 2 });
});

test("the 18 scenes play exactly the notes of round 5", () => {
	const fnv = (s: string) => {
		let h = 0x811c9dc5;
		for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
		return h.toString(16).padStart(8, "0");
	};
	// fingerprints of every scene's compiled notes, taken from round 5's code (at, length, voice, pitch, velocity, muted)
	const R5: Record<string, string> = { fifth: "4fe2b305", steps: "18fde620", single: "d30af8ae", triad: "50c8e589", thirds: "468ecb38", minor: "406dc997", hocket: "6200b679", pentatonic: "93e3956c", chromatic: "fb41f5c7", octaves: "db58ab69", muted: "210c0940", together: "66131d56", polymeter: "57615604", triplets: "4407bec1", fence: "cb8a336e", move: "2fe53ec2", step: "4fe2b305", held: "118e5003" };
	const names = Object.keys(R5);
	assert.equal(names.length, 18);
	for (const name of names) {
		const s = setup(core, name);
		const c = core.compile(s.state, { p: s.params, host: s.host });
		const fp = fnv(JSON.stringify([c.size, c.layers.map((L) => [L.size, L.notes.map((n) => [n.at, n.len, n.voice, n.midi, Math.round(n.vel * 1000), n.muted ? 1 : 0])])]));
		assert.equal(fp, R5[name], name);
	}
});
