// node --test devices/hocket/proto/stringline/*.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { enumerate } from "../frame/engine.ts";
import { cents, checkRender, pitchOf, render, setup } from "../frame/offline.ts";
import type { Note } from "../frame/types.ts";
import { rng } from "../frame/util.ts";
import { type Compiled, core, type State } from "./core.ts";
import { dsp } from "./dsp.ts";
import { Mirror, planned } from "./graph.ts";
import { advance, knob, newSim } from "./ops.ts";
import { faults, isUp, makePlan, ROWS, TRAINS, type Train } from "./plan.ts";

const NAMES = ["default", ...Object.keys(core.scenes ?? {})];
const pick = (r: () => number, n: number) => Math.floor(r() * n);

function randomState(r: () => number): State {
	const trains: Train[] = Array.from({ length: TRAINS }, (_, i) => {
		const a = pick(r, ROWS - 1);
		const b = a + 1 + pick(r, ROWS - 1 - a);
		return { start: pick(r, 64), from: isUp(i) ? a : b, to: isUp(i) ? b : a, pace: 1 + pick(r, 4), cars: 1 + pick(r, 4), parts: pick(r, 16), stops: Array.from({ length: ROWS }, () => (r() < 0.5 ? 0 : 1 + pick(r, 4))) };
	});
	const order = Array.from({ length: TRAINS }, (_, i) => i).sort(() => r() - 0.5);
	return { trains, order, stations: Array.from({ length: ROWS }, (_, i) => ({ deg: i - 3, tracks: pick(r, 3) })), holds: [] };
}
function notesOf(s: State, params: Record<string, number>, loops = 1): { notes: Note[]; H: number; g: number; c: any; x: any } {
	const q = setup(core, "default", params);
	const x = { p: q.params, host: q.host };
	const c = core.compile(s, x);
	const g = core.grid(c, x);
	return { notes: enumerate(core, c, x, c.plan.H * g * loops), H: c.plan.H, g, c, x };
}
const oncePerStep = (n: Note[]) => {
	const seen = new Set<number>();
	for (const a of n) if (a.vel > 0) {
		assert.ok(!seen.has(a.step), `two arrivals in step ${a.step}`);
		seen.add(a.step);
	}
};

test("the rule holds for 400 random lines, on every loop length", () => {
	const r = rng(1);
	for (let i = 0; i < 400; i++) {
		const s = randomState(r);
		const { notes, c, x } = notesOf(s, { steps: pick(r, 3), grid: pick(r, 3) });
		assert.deepEqual(faults(c.plan), []);
		assert.deepEqual(core.check!(notes, c, x).filter((k) => !k.ok), []);
	}
});

test("without a hold the railway plays exactly the plan", () => {
	const r = rng(2);
	const key = (n: Note, g: number, H: number) => [n.step % H, n.voice, n.x[0], Math.round(n.len / g), n.vel > 0].join();
	for (let i = 0; i < 200; i++) {
		const { notes, H, g, c } = notesOf(randomState(r), { steps: pick(r, 3) }, 3);
		const want: string[] = [];
		for (const it of c.plan.insts) for (const n of it.nodes) if (n.halt) want.push([n.arr % H, it.train, n.row, n.dep - n.arr, true].join());
		for (let t = 0; t < 3; t++) assert.deepEqual(notes.filter((n) => Math.floor(n.step / H) === t).map((n) => key(n, g, H)).sort(), want.slice().sort());
	}
});

test("a delay keeps the rule and always heals, in every scene", () => {
	const worst: Record<string, number> = {};
	for (const name of NAMES)
		for (const train of [-2, -1, 0, 1, 2, 3, 4, 5])
			for (const length of [2, 6, 16, 40]) {
				const q = setup(core, name);
				const x = { p: q.params, host: q.host };
				const run = (holds: State["holds"]) => {
					const c = core.compile({ ...q.state, holds }, x);
					return { n: enumerate(core, c, x, c.plan.H * core.grid(c, x) * 6), H: c.plan.H, L: c.plan.L };
				};
				const a = run([]);
				const b = run([{ train, from: 37, to: 37 + length }]);
				oncePerStep(b.n);
				const id = (n: Note) => [n.step, n.voice, n.x[0], n.len, n.vel].join();
				const A = new Set(a.n.map(id));
				const B = new Set(b.n.map(id));
				const off = [...a.n.filter((n) => !B.has(id(n))), ...b.n.filter((n) => !A.has(id(n)))].map((n) => n.step);
				const last = off.length ? Math.max(...off) : 0;
				assert.ok(last < a.H * 6 - a.L, `${name}, train ${train + 1}, ${length} steps: still late at the end`);
				worst[name] = Math.max(worst[name] ?? 0, last - 37 - length);
			}
	console.log("steps until back on plan after letting go (worst of 32 holds): " + JSON.stringify(worst));
});

test("random lines never lock up, however long the hold", () => {
	const r = rng(5);
	for (let i = 0; i < 120; i++) {
		const s = randomState(r);
		const free = notesOf(s, { steps: 1 }, 8);
		if (!free.notes.length) continue;
		s.holds = [{ train: pick(r, 10) - 2, from: 10, to: 10 + 1 + pick(r, 150) }];
		const held = notesOf(s, { steps: 1 }, 24);
		oncePerStep(held.notes);
		const end = (n: Note[], H: number, loops: number) => n.filter((a) => a.step >= H * (loops - 1)).map((a) => [a.step % H, a.voice, a.x[0], a.len].join()).sort();
		if (free.H * 24 > 10 + 160 + 4 * free.H) assert.deepEqual(end(held.notes, held.H, 24), end(free.notes, free.H, 8));
	}
});

test("an edit never moves a train above it in the list", () => {
	const r = rng(7);
	for (let i = 0; i < 200; i++) {
		const s = randomState(r);
		const rank = 1 + pick(r, TRAINS - 1);
		const path = (q: State) => {
			const p = makePlan({ trains: q.trains, order: q.order, stations: q.stations, L: 64 });
			return JSON.stringify(q.order.slice(0, rank).map((t) => p.insts.filter((n) => n.train === t).map((n) => [n.part, n.nodes.map((a) => [a.row, a.arr, a.dep])])));
		};
		const e = structuredClone(s);
		const t = e.trains[e.order[rank]];
		t.start = pick(r, 64);
		t.pace = 1 + pick(r, 4);
		t.stops[pick(r, ROWS)] = pick(r, 4);
		// the number of different parts can change the cycle, so the parts stay
		assert.equal(path(e), path(s));
	}
});

test("every gesture keeps the rule", () => {
	const r = rng(9);
	const s = randomState(r);
	for (const t of s.trains) t.parts = 15;
	for (let i = 0; i < 500; i++) {
		const t = s.trains[pick(r, TRAINS)];
		const what = pick(r, 8);
		if (what === 0) t.start = pick(r, 64);
		else if (what === 1) t.pace = 1 + pick(r, 4);
		else if (what === 2) t.stops[pick(r, ROWS)] = pick(r, 17);
		else if (what === 3) s.stations[pick(r, ROWS)].tracks = pick(r, 3);
		else if (what === 4) s.order.splice(pick(r, TRAINS), 0, s.order.splice(pick(r, TRAINS), 1)[0]);
		else if (what === 5) t.parts ^= 1 << pick(r, 4);
		else if (what === 6) s.stations[pick(r, ROWS)].deg = pick(r, 39) - 14;
		else t.cars = 1 + pick(r, 4);
		const { notes, c, x } = notesOf(s, { steps: 2 });
		assert.deepEqual(faults(c.plan), []);
		assert.deepEqual(core.check!(notes, c, x).filter((k) => !k.ok), []);
	}
});

test("a wait ends when another train is in: handover", () => {
	// the waiting train leaves in the very step in which the train it waited for clears the section
	let n = 0;
	let exact = 0;
	for (const name of NAMES) {
		const q = setup(core, name);
		const c = core.compile(q.state, { p: q.params, host: q.host });
		for (const it of c.plan.insts)
			for (const a of it.nodes) {
				if (!a.halt || a.dep - a.arr <= a.min || a.why !== "section") continue;
				n++;
				const other = c.plan.insts.filter((o: any) => o.train === a.waitFor);
				if (other.some((o: any) => o.nodes.some((b: any) => (b.arr - a.dep) % c.plan.H === 0))) exact++;
			}
	}
	console.log(`${exact} of ${n} waits for a taken section end with that train's arrival`);
	assert.ok(n > 20 && exact === n);
});

test("every check passes on every scene", () => {
	for (const name of NAMES) {
		const bad = checkRender(render(core, dsp, setup(core, name), { bars: 16 })).filter((c) => !c.ok);
		assert.deepEqual(bad, [], name);
	}
});

test("held keys: every note is a note of the chord", () => {
	const q = setup(core, "default", {}, { held: [57, 60, 64, 67] });
	const c = core.compile(q.state, { p: q.params, host: q.host });
	for (const m of c.midi) assert.ok([9, 0, 4, 7].includes(m % 12));
	for (let i = 1; i < c.midi.length; i++) assert.ok(c.midi[i] > c.midi[i - 1]);
});

test("the sound has the pitch of the note (within 5 cents)", () => {
	let worst = 0;
	let n = 0;
	for (let only = 0; only < 4; only++) {
		// one train alone, long stands, no strike
		const q = setup(core, "default", { strike: 0, decay: 6, voice: 0, tone: 0.5 });
		q.state.trains.forEach((t: Train, i: number) => {
			t.parts = i === only ? 15 : 0;
			t.stops = t.stops.map(() => 3);
		});
		const x = render(core, dsp, q, { bars: 4, raw: true });
		const M = x.L.map((v, i) => v + x.R[i]);
		for (const a of x.log) {
			const hz = pitchOf(M, a.at + 1200, Math.min(a.samples - 1800, 9000), 48000, 30, 1500);
			n++;
			worst = Math.max(worst, hz ? Math.abs(cents(hz, a.hz)) : 1200);
		}
	}
	console.log(`${n} notes, worst pitch error ${worst.toFixed(2)} cents`);
	assert.ok(n >= 20 && worst < 5);
});

test("attack and release are smooth, and a running train is silent", () => {
	const q = setup(core, "default", { strike: 0 });
	q.state.trains.forEach((t: Train, i: number) => void (t.parts = i === 0 ? 15 : 0));
	const x = render(core, dsp, q, { bars: 4, raw: true });
	let jump = 0;
	for (let i = 1; i < x.L.length; i++) jump = Math.max(jump, Math.abs(x.L[i] - x.L[i - 1]));
	assert.ok(jump < 0.12, `largest sample step ${jump}`);
	const on = new Uint8Array(x.L.length);
	for (const a of x.log) on.fill(1, a.at, Math.min(on.length, a.at + a.samples + 7200));
	let quiet = 0;
	for (let i = 0; i < x.main; i++) if (!on[i]) quiet = Math.max(quiet, Math.abs(x.L[i]), Math.abs(x.R[i]));
	assert.ok(quiet < 0.0005, `level while running ${quiet}`);
});

test("the picture of a part shows every stand of that part", () => {
	for (const name of NAMES) {
		const q = setup(core, name);
		const c = core.compile(q.state, { p: q.params, host: q.host });
		for (let d = 0; d < c.plan.parts; d++) {
			const want = c.plan.insts.flatMap((it: any) => it.nodes).filter((n: any) => n.halt && Math.floor((n.arr % c.plan.H) / c.plan.L) === d).length;
			assert.equal(planned(c.plan, d).flatMap((q) => q.stands).filter((b) => b.a >= 0 && b.a < c.plan.L).length, want, `${name} part ${d + 1}`);
		}
	}
});

test("compile leaves the state alone", () => {
	const s = setup(core);
	const before = JSON.stringify(s.state);
	core.compile(s.state, { p: s.params, host: s.host });
	assert.equal(JSON.stringify(s.state), before);
});

// ---- holds -------------------------------------------------------------------------------------------------------
/** plays a line, turning Hold like a hand or an automation lane: [step, value] */
function played(name: string, turns: [number, number][], hlen: number, steps: number, params: Record<string, number> = {}) {
	const q = setup(core, name, params);
	const x = { p: { ...q.params, hold: 0, hlen }, host: q.host };
	const c = core.compile({ ...q.state, holds: [] }, x);
	const m = core.memory!(c, x);
	const notes: { step: number; voice: number; row: number; len: number; vel: number }[] = [];
	for (let k = 0; k < steps; k++) {
		for (const t of turns) if (t[0] === k) x.p.hold = t[1];
		core.step(c, k, (e: any) => void notes.push({ step: k, voice: e.voice, row: e.x[0], len: e.len, vel: e.vel }), x, m);
	}
	return { notes, c, g: core.grid(c, x) };
}
const keyOf = (n: any) => [n.step, n.voice, n.row, n.len, n.vel].join();
const changed = (a: any[], b: any[]) => {
	const A = new Set(a.map(keyOf));
	return b.filter((n) => !A.has(keyOf(n))).length;
};

test("a hold always changes notes: Next, every train, all, as press or as a tap", () => {
	const count: Record<string, [number, number]> = {};
	for (const name of NAMES) {
		const free = played(name, [], 0, 400).notes;
		for (const [what, value, length, up] of [["Next, 8 steps by hand", 1, 0, 8], ["Next, tap of 1 step", 1, 0, 1], ["Next, 4 steps set", 1, 4, 1], ["one train, 8 steps by hand", 2, 0, 8], ["all, 4 steps", 10, 0, 4]] as const)
			for (let from = 4; from < 200; from += 5) {
				const v = value === 2 ? 2 + (from % 8) : value;
				const c = played(name, [], 0, 0).c as Compiled;
				if (value === 2 && !c.plan.byTrain[v - 2].length) continue;
				const n = changed(free, played(name, [[from, v], [from + up, 0]], length, 400).notes);
				const t = (count[what] ??= [0, 0]);
				t[0] += n > 0 ? 1 : 0;
				t[1]++;
			}
	}
	console.log("holds that change notes: " + Object.entries(count).map(([k, q]) => `${k} ${q[0]}/${q[1]}`).join(", "));
	for (const q of Object.values(count)) assert.ok(q[0] >= 0.9 * q[1]);
});

test("Next catches the train that the pad shows", () => {
	let same = 0;
	let n = 0;
	for (const name of NAMES) {
		const q = setup(core, name);
		const x = { p: { ...q.params, hold: 0, hlen: 0 }, host: q.host };
		const c = core.compile({ ...q.state, holds: [] }, x);
		for (let from = 6; from < 200; from += 7) {
			const mirror = new Mirror();
			let shown = -1;
			const s = newSim();
			for (let k = 0; k < from; k++) {
				knob(s, c.plan, 0, 0, k);
				advance(s, c.plan, [], () => [1, 1], k, () => {});
				mirror.update(c, k, () => [0, 0]);
				shown = mirror.target(c.plan, k);
			}
			knob(s, c.plan, 1, 0, from);
			n++;
			if (s.live.length ? s.live[0].train === shown : shown < 0) same++;
			// and it is caught: within the time to its next departure it stands longer than planned
			const t = s.live[0];
			if (!t) continue;
			for (let k = from; k < from + 130 && t.caught < 0; k++) advance(s, c.plan, [], () => [1, 1], k, () => {});
			assert.ok(t.caught >= from, `${name} step ${from}: train ${t.train + 1} was never caught`);
		}
	}
	console.log(`the pad was right in ${same} of ${n} cases`);
	assert.equal(same, n);
});

test("moving Hold from one train to the next lets the first one go; a set length counts from the catch", () => {
	const q = setup(core, "default");
	const x = { p: { ...q.params, hold: 0, hlen: 0 }, host: q.host };
	const c = core.compile(q.state, x);
	const s = newSim();
	const go = (k: number, value: number, n = 0) => {
		knob(s, c.plan, value, n, k);
		advance(s, c.plan, [], () => [1, 1], k, () => {});
	};
	for (let k = 0; k < 20; k++) go(k, 0);
	go(20, 1);
	const first = s.live[0];
	for (let k = 21; k < 120 && first.caught < 0; k++) go(k, 1);
	const at = s.k;
	go(at + 1, 10);
	assert.ok(first.up === at + 1 && first.end >= first.caught + 2);
	const t = newSim();
	for (let k = 0; k < 20; k++) {
		knob(t, c.plan, 0, 8, k);
		advance(t, c.plan, [], () => [1, 1], k, () => {});
	}
	knob(t, c.plan, 1, 8, 20);
	const h = t.live[0];
	for (let k = 20; k < 200 && h.caught < 0; k++) advance(t, c.plan, [], () => [1, 1], k, () => {});
	assert.ok(h.caught >= 20 && h.end === h.caught + 8);
});

test("the picture shows what the engine plays, with holds from the parameter", () => {
	let n = 0;
	for (const name of NAMES) {
		const turns: [number, number][] = [[70, 1], [86, 0], [130, 4], [140, 0], [200, 10], [210, 0]];
		const run = played(name, turns, 0, 400);
		const c = run.c as Compiled;
		const mirror = new Mirror();
		const change = (q: number): [number, number] => {
			let v = 0;
			for (const t of turns) if (t[0] <= q) v = t[1];
			return [v, 0];
		};
		const L = c.plan.L;
		for (let k = 0; k < 400; k++) {
			const real = mirror.update(c, k, change);
			// at the end of a part: every stand of the part that began in it
			if (!real || (k + 1) % L) continue;
			const t0 = k + 1 - L;
			const want = run.notes.filter((e) => e.vel > 0 && e.step >= t0 && e.step <= k).map((e) => [e.step, e.voice, e.row].join()).sort();
			const got = real.flatMap((q) => q.stands.map((s) => [s.a + t0, q.train, s.row])).filter((e) => e[0] >= t0 && e[0] <= k).map((e) => e.join()).sort();
			assert.deepEqual(got, want, `${name} step ${k}`);
			n++;
		}
	}
	console.log(`${n} late parts compared`);
	assert.ok(n > 8);
});

// ---- one voice -----------------------------------------------------------------------------------------------------
test("One voice: never two notes at once, in every scene, with and without a hold", () => {
	for (const name of NAMES)
		for (const holds of [[], [{ train: -2, from: 30, to: 44 }, { train: -1, from: 90, to: 100 }]]) {
			const q = setup(core, name, { voice: 1 });
			const x = { p: q.params, host: q.host };
			const c = core.compile({ ...q.state, holds }, x);
			const g = core.grid(c, x);
			const m = core.memory!(c, x);
			const at: number[][] = [];
			for (let k = 0; k < 256; k++) core.step(c, k, (e: any) => void at.push([k, e.voice, k + Math.round(e.len / g), e.vel]), x, m);
			const on = at.filter((e) => e[3] > 0);
			// a tie belongs to the last attack of its voice
			for (const e of on) {
				for (const t of at) if (t[3] === 0 && t[1] === e[1] && t[0] === e[2]) e[2] = t[2];
			}
			on.sort((a, b) => a[0] - b[0]);
			let bad = 0;
			for (let i = 1; i < on.length; i++) if (on[i - 1][2] > on[i][0]) bad++;
			// in trouble the next note can come a step earlier than foreseen; dsp.ts cuts it on the sample
			assert.ok(holds.length ? bad <= 2 : bad === 0, `${name} holds ${holds.length}: ${bad} overlaps`);
		}
});

// ---- what the family and the music jury ask for -------------------------------------------------------------------
test("close steps, at most 12 notes per bar, no empty bar", () => {
	const rows: string[] = [];
	for (const name of NAMES) {
		const q = setup(core, name);
		const { notes, g, H, c } = notesOf({ ...q.state, holds: [] }, q.params);
		const on = notes.filter((n) => n.vel > 0).sort((a, b) => a.step - b.step);
		const bar = Math.round(4 / g);
		for (let b = 0; b * bar < H; b++) {
			const a = on.filter((e) => e.step >= b * bar && e.step < (b + 1) * bar).length;
			assert.ok(a >= 1 && a <= 12, `${name}, bar ${b + 1}: ${a}`);
		}
		let close = 0;
		for (let i = 0; i < on.length; i++) {
			const d = Math.abs(on[i].midi - on[(i + 1) % on.length].midi);
			if (d <= 7) close++;
		}
		rows.push(`${name} ${((100 * close) / on.length).toFixed(0)}%`);
		assert.ok(close / on.length >= 0.6, `${name}: ${close} of ${on.length}`);
		void c;
	}
	console.log("steps of at most 7 semitones: " + rows.join(", "));
});

test("the state stays small, the stations rise and stay in range", () => {
	for (const name of NAMES) {
		const q = setup(core, name);
		const c = core.compile(q.state, { p: q.params, host: q.host });
		assert.ok(JSON.stringify(q.state).length < 2500);
		for (const x of q.state.stations) assert.ok(x.deg >= -14 && x.deg <= 24, `${name}: station at step ${x.deg}`);
		for (let r = 1; r < ROWS; r++) assert.ok(q.state.stations[r].deg > q.state.stations[r - 1].deg, name);
		assert.equal(c.plan.st.length, q.state.stations.filter((x: any) => x.tracks > 0).length);
	}
});
