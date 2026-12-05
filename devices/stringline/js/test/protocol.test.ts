// The hand-over in trouble: loop jumps, tempo, stop and start, late v8, edits. The engine code is the real one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SCALES } from "../src/music_model.ts";
import { factory } from "../src/scenes_model.ts";
import { planTable } from "../src/table_model.ts";
import { type Rig, rigOf, type Step } from "./rig.ts";

/** every step of the list must be what the plain timetable says (gates follow the gate rule) */
function onPlan(r: Rig, list: Step[], on = 0): number {
	const t = planTable(r.c, r.p.voice > 0);
	const H = r.c.plan.H;
	for (const s of list) {
		const q = ((s.k % H) + H) % H;
		const code = t[2 * q + 1];
		const arr = code ? (code - 1) % 8 : -1;
		on = t[2 * q] & (on | (arr >= 0 ? 1 << arr : 0));
		assert.deepEqual([s.code, s.mask], [code, on], "step " + s.k);
	}
	return on;
}
const samplesPerStep = (r: Rig) => (r.grid * 60 * r.sr) / r.bpm;

test("a loop of one whole cycle: every step is played, nothing is cut at the seam", () => {
	for (const late of [false, true]) {
		const r = rigOf(5, { late });
		r.loop = [0, r.c.plan.H * r.grid];
		r.start(0);
		const H = r.c.plan.H;
		r.runSteps(3 * H);
		// with a late song position the engine may play the first step of the loop twice (the second time without attack)
		const real = r.steps.filter((s, i) => i === 0 || s.at - r.steps[i - 1].at > 40);
		const first = onPlan(r, real.slice(0, H));
		const second = onPlan(r, real.slice(H, 2 * H), first);
		onPlan(r, real.slice(2 * H, 2 * H + 20), second);
		// attacks: the same number in every round
		const hits = r.steps.filter((s) => s.code && s.at < (r.steps[0].at + 2 * H * samplesPerStep(r)) - 60).length;
		assert.equal(hits, 2 * real.slice(0, H).filter((s) => s.code).length);
		// the steps after the jump come from pages again
		assert.equal(real[H + 1].src, 0);
	}
});

/** what is heard: where two steps come within a few samples at a jump, the last one counts */
function heard(r: Rig): (Step & { jump: boolean })[] {
	const t = planTable(r.c, r.p.voice > 0);
	const H = r.c.plan.H;
	const out: (Step & { jump: boolean })[] = [];
	r.steps.forEach((s, i) => {
		const next = r.steps[i + 1];
		if (next && next.at - s.at <= 40) return;
		const prev = r.steps[i - 1];
		const pair = !!prev && s.at - prev.at <= 40;
		const jump = !!prev && s.k !== prev.k + 1;
		// the same note twice gets no second attack: the test tap says 0 there
		const code = pair && s.code === 0 && prev.code === t[2 * (s.k % H) + 1] ? prev.code : s.code;
		out.push({ ...s, code, jump });
	});
	return out;
}
test("a loop of one part: the jump sounds at once, on plan, from the timetable", () => {
	// Main Line; Freight and Call: the step after the loop end has the same note as the loop start; Signal: the same train, another note
	for (const [line, loop] of [[0, [4, 8]], [0, [0, 16]], [2, [0, 16]], [4, [0, 16]], [8, [0, 4]], [7, [0, 16]]] as [number, [number, number]][])
		for (const late of [false, true])
			for (const bpm of [112, 116, 108]) {
				const r = rigOf(line, { late, bpm });
				r.loop = loop;
				r.start(loop[0]);
				const n = (loop[1] - loop[0]) / r.grid;
				r.runSteps(5 * n + 9);
				const list = heard(r).slice(0, -1);
				const rounds: Step[][] = [[]];
				for (const s of list) {
					if (s.jump) rounds.push([]);
					rounds[rounds.length - 1].push(s);
				}
				assert.ok(rounds.length >= 5);
				rounds.forEach((q, i) => {
					assert.equal(q[0].k, loop[0] / r.grid);
					if (i) assert.equal(q[0].src, 2);
					if (i < rounds.length - 1) assert.equal(q.length, n, "every step of the loop once");
					onPlan(r, q);
				});
				for (let i = 1; i < list.length; i++) assert.ok(Math.abs(list[i].at - list[i - 1].at - samplesPerStep(r)) <= 34, "every step in time");
			}
});

test("the step after the loop end: its train is cut off at once, strikes too", () => {
	for (const late of [false, true])
		for (const [line, loop] of [[7, [0, 16]], [1, [0, 8]], [0, [0, 4]], [6, [0, 8]]] as [number, [number, number]][]) {
			const r = rigOf(line, { late, sr: 48000, vs: 64, bpm: factory(line).host.bpm });
			r.loop = loop;
			r.start(loop[0]);
			let seen = 0;
			for (let guard = 0; guard < 1e5 && seen < 2; guard++) {
				const m = r.steps.length;
				r.vector();
				const s = r.steps[r.steps.length - 1];
				const w = r.steps[r.steps.length - 2];
				if (r.steps.length === m || !w || s.k >= w.k) continue;
				const right = planTable(r.c, r.p.voice > 0)[2 * (s.k % r.c.plan.H) + 1];
				assert.ok(w.code > 0 && w.code !== right, "this loop has a wrong note");
				seen++;
				const v = (w.code - 1) % 8;
				const at = (ch: number) => r.eng.data.vs.a[v * 25 + ch];
				for (let i = 0; i < 8; i++) r.vector(); // 10 ms later
				assert.deepEqual([at(4), at(13), at(14), at(18)], [0, 0, 0, 0], "gate, strike, strikes left, tick");
				assert.ok(at(5) < 0.01 && at(12) < 1e-4, `level ${at(5)}, strike ${at(12)}`);
			}
			assert.equal(seen, 2);
		}
});

test("a hold that is still pressed at a loop jump is set again at the next step", () => {
	const r = rigOf(0);
	r.loop = [4, 8];
	r.start(4);
	r.runSteps(10);
	r.eng.params.hold = 10;
	r.runSteps(1);
	assert.equal(r.steps[10].hold, 10);
	r.runSteps(5);
	r.runSteps(1);
	assert.equal(r.steps[16].k, 16);
	assert.equal(r.steps[16].hold, 0);
	r.runSteps(1);
	assert.equal(r.steps[17].hold, 10);
	r.eng.params.hold = 0;
	r.runSteps(1);
	assert.equal(r.steps[18].hold, 0);
	assert.ok(r.fol.sim.live.length > 0 || r.fol.sim.knob === 0);
});

test("tempo changes move the steps, not the notes", () => {
	const r = rigOf(1);
	r.start(0);
	for (let i = 0; i < 60; i++) {
		r.bpm = 70 + ((i * 37) % 130);
		r.runSteps(1);
	}
	onPlan(r, r.steps);
	r.steps.forEach((s, i) => {
		assert.equal(s.k, i);
		assert.equal(s.src, 0);
		const q = s.beat / r.grid;
		assert.ok(q - Math.floor(q) < 0.03 || q - Math.floor(q) > 0.999, "on the grid");
	});
});

test("stop silences every train, also with a hold pressed; start begins on plan", () => {
	const r = rigOf(0);
	r.start(0);
	r.runSteps(40);
	r.eng.params.hold = 10;
	r.runSteps(9);
	assert.ok(r.gates() > 0);
	r.stop();
	assert.equal(r.gates(), 0);
	r.eng.params.hold = 0;
	const n = r.steps.length;
	r.start(0);
	r.runSteps(50);
	assert.equal(r.steps[n].k, 0);
	onPlan(r, r.steps.slice(n));
	assert.ok(r.steps.slice(n).every((s) => s.src === 0));
});

test("start at once after a stop, and start between two steps", () => {
	const r = rigOf(0);
	r.start(0);
	r.runSteps(20);
	r.playing = false;
	r.vector();
	r.playing = true; // v8 had no time to look
	const n = r.steps.length;
	r.runSteps(20);
	onPlan(r, r.steps.slice(n));
	r.stop();
	const m = r.steps.length;
	r.start(10.1);
	r.runSteps(20);
	assert.equal(r.steps[m].k, 41);
	onPlan(r, r.steps.slice(m));
	assert.ok(r.steps.slice(m).every((s) => s.src === 0));
	r.run(0.06);
	assert.equal(r.fol.sim.k, r.steps[r.steps.length - 1].k);
});

test("v8 stands still: the pages go on, then the timetable; nothing hangs", () => {
	const r = rigOf(0);
	r.start(0);
	r.runSteps(20);
	r.stall = true;
	r.runSteps(80);
	onPlan(r, r.steps);
	assert.ok(r.steps[30].src === 1 && r.steps[60].src === 2);
	r.stall = false;
	r.runSteps(20);
	onPlan(r, r.steps);
	assert.equal(r.steps[r.steps.length - 1].src, 0);
});

test("v8 stands still while a hold is pressed: it still catches at its own step and ends by itself", () => {
	const r = rigOf(0);
	const ref = rigOf(0);
	r.start(0);
	ref.start(0);
	r.runSteps(20);
	ref.runSteps(20);
	r.stall = true;
	r.eng.params.hold = 10;
	ref.eng.params.hold = 10;
	r.runSteps(16);
	ref.runSteps(16);
	// the next 16 steps are the same as with a v8 that looks
	for (let i = 20; i < 36; i++) assert.deepEqual([r.steps[i].code, r.steps[i].mask, r.steps[i].hold], [ref.steps[i].code, ref.steps[i].mask, 10]);
	r.runSteps(30);
	// then the plain timetable plays on, the hand does not matter
	assert.ok(r.steps.slice(40).every((s) => s.src === 2 && s.hold === 0));
	const t = planTable(r.c, false);
	for (const s of r.steps.slice(50)) assert.equal(s.mask & ~t[2 * s.k], 0, "no train sounds that the plan does not want");
	r.eng.params.hold = 0;
	r.stall = false;
	r.runSteps(30);
	const back = r.steps.slice(-20);
	assert.ok(back.every((s) => s.src === 0));
	for (const s of back) assert.equal(s.code, t[2 * s.k + 1]);
});

test("a tap shorter than a step holds for one step", () => {
	const r = rigOf(0, {}, { hlen: 4 });
	r.start(0);
	r.runSteps(30);
	r.run(0.05);
	r.eng.params.hold = 1;
	r.vector();
	r.eng.params.hold = 0;
	r.run(0.02);
	r.runSteps(2);
	assert.equal(r.steps[30].hold, 1);
	assert.equal(r.steps[31].hold, 0);
	assert.equal(r.fol.sim.live.length, 1);
});

test("hold keys win over the Hold parameter while they are down", () => {
	const r = rigOf(0);
	r.start(0);
	r.runSteps(5);
	r.eng.params.hold = 4;
	r.eng.params.holdkey = 7;
	r.runSteps(1);
	assert.equal(r.steps[5].hold, 7);
	r.eng.params.holdkey = 0;
	r.runSteps(1);
	assert.equal(r.steps[6].hold, 4);
});

test("an edit while playing: the new timetable is there at the next step", () => {
	const r = rigOf(0);
	r.start(0);
	r.runSteps(24);
	r.state.trains[1].parts = 0;
	r.state.trains[4].pace = 3;
	r.edit();
	r.run(0.06);
	const n = r.steps.length;
	r.runSteps(100);
	// trains that stood when the edit came need a new arrival first: compare the arrivals only
	const t = planTable(r.c, false);
	for (const s of r.steps.slice(n)) assert.equal(s.code, t[2 * (s.k % r.c.plan.H) + 1], "step " + s.k);
	assert.ok(r.steps.slice(n).every((s) => s.src === 0));
});

test("an edit keeps a pressed hold", () => {
	const r = rigOf(0);
	r.start(0);
	r.runSteps(24);
	r.eng.params.hold = 10;
	r.runSteps(8);
	r.state.trains[5].parts = 0;
	r.edit();
	r.runSteps(8);
	assert.ok(r.fol.sim.live.some((h) => h.train === -1));
	assert.equal(r.steps[r.steps.length - 1].hold, 10);
	r.eng.params.hold = 0;
	r.runSteps(60);
	assert.equal(r.steps[r.steps.length - 1].hold, 0);
});

test("a new grid while playing: steps follow the new length, then on plan", () => {
	const r = rigOf(0);
	r.start(0);
	r.runSteps(33);
	r.p.grid = 2;
	r.edit();
	const n = r.steps.length;
	r.runSteps(60);
	const list = r.steps.slice(n);
	for (let i = 1; i < list.length; i++) {
		assert.equal(list[i].k, list[i - 1].k + 1);
		assert.ok(Math.abs(list[i].at - list[i - 1].at - samplesPerStep(r)) < 2);
	}
	const t = planTable(r.c, false);
	for (const s of list.slice(2)) assert.equal(s.code, t[2 * (s.k % r.c.plan.H) + 1]);
});

test("a new chord is heard at the next arrival, without new pages", () => {
	const r = rigOf(0);
	r.start(0);
	r.runSteps(20);
	r.run(0.05);
	const pages = r.fol.stats.pages;
	r.fol.setMidi([60, 61, 62, 63, 64, 65, 66, 67]);
	r.run(0.01);
	assert.equal(r.fol.stats.pages, pages);
	r.runSteps(30);
	const last = r.steps.filter((s) => s.code).pop()!;
	const v = (last.code - 1) % 8;
	const row = Math.floor((last.code - 1) / 8) % 8;
	assert.ok(Math.abs(r.eng.data.vs.a[v * 25] * r.sr - 440 * Math.pow(2, (60 + row - 69) / 12)) < 1e-3 * 440);
});

test("no timetable yet: silence, no steps", () => {
	const r = rigOf(0);
	r.plan.fill(0);
	r.start(0);
	r.run(4);
	assert.equal(r.steps.length, 0);
	assert.equal(r.gates(), 0);
});

test("1200 random actions on four lines: always one step after the other, always back on plan, nothing hangs", () => {
	let seed = 7;
	const rnd = () => {
		seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
		return (seed >>> 8) / 16777216;
	};
	for (const line of [0, 2, 3, 7]) {
		const r = rigOf(line, { late: line % 2 === 1 }, {}, SCALES.Minor);
		r.start(0);
		for (let i = 0; i < 300; i++) {
			const a = rnd();
			if (a < 0.35) r.eng.params.hold = Math.floor(rnd() * 11);
			else if (a < 0.55) r.eng.params.hold = 0;
			else if (a < 0.62) r.stall = !r.stall;
			else if (a < 0.68) r.pos = Math.floor(rnd() * 64) * 0.25 + (rnd() < 0.5 ? 0 : 0.1);
			else if (a < 0.72) {
				r.playing = !r.playing;
			} else if (a < 0.76) r.bpm = 60 + rnd() * 140;
			else if (a < 0.8) {
				r.state.trains[Math.floor(rnd() * 8)].start = Math.floor(rnd() * 16);
				r.edit();
			} else if (a < 0.82) {
				r.p.voice = 1 - r.p.voice;
				r.edit();
			} else if (a < 0.85) r.fol.setHoldFor(Math.floor(rnd() * 8));
			r.run(rnd() * 2);
		}
		// hands off: after four cycles (held trains need time) it plays the plain timetable again
		r.eng.params.hold = 0;
		r.stall = false;
		r.playing = true;
		r.run(4 * r.c.plan.H * r.grid);
		const n = r.steps.length;
		r.runSteps(80);
		const t = planTable(r.c, r.p.voice > 0);
		for (const s of r.steps.slice(n)) {
			assert.equal(s.src, 0);
			assert.deepEqual([s.code, s.mask], [t[2 * (s.k % r.c.plan.H) + 1], t[2 * (s.k % r.c.plan.H)]], `line ${line} step ${s.k}`);
		}
		r.stop();
		assert.equal(r.gates(), 0);
	}
});

test("Signal's written holds come again in every round of the form (16 bars), also when the song starts later", () => {
	const r = rigOf(8, {}, {}, SCALES.Major);
	r.start(0);
	const round = 4 * r.c.plan.L;
	r.runSteps(3 * round);
	const plain = planTable(r.c, r.p.voice > 0);
	const at = (k: number) => [r.steps[k].code, r.steps[k].mask];
	for (let k = round; k < 2 * round; k++) assert.deepEqual(at(k), at(k + round), "step " + k);
	const off = (n: number) => r.steps.filter((s) => s.k >= n * round && s.k < (n + 1) * round && s.code !== plain[2 * (s.k % r.c.plan.H) + 1]).map((s) => s.k % round);
	assert.ok(off(1).length > 20 && off(2).length === off(1).length, `${off(1).length} and ${off(2).length} steps differ from the plan`);
	assert.ok(off(2).every((k) => (k >= 74 && k < 160) || k >= 206 || k < 20), off(2).join());
	// from bar 17 on
	const s = rigOf(8, {}, {}, SCALES.Major);
	s.start(round * s.grid);
	s.runSteps(120);
	assert.deepEqual(s.steps.slice(76, 120).map((x) => x.code), r.steps.slice(round + 76, round + 120).map((x) => x.code));
});
