// Tests of the frame itself: node --test devices/hocket/proto/frame/*.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { core } from "../_template/core.ts";
import { dsp } from "../_template/dsp.ts";
import { Chain, Engine } from "./engine.ts";
import { pitchOf, render, setup } from "./offline.ts";
import type { Core } from "./types.ts";
import { degreeToMidi, pDenorm, pNorm, pText, rng } from "./util.ts";

test("limiter: never above -3 dBFS, silent input stays silent, no NaN gets through", () => {
	const c = new Chain(48000);
	c.volume = 1;
	c.start(1);
	const r = rng(3);
	let peak = 0;
	for (let b = 0; b < 800; b++) {
		const L = new Float32Array(128);
		const R = new Float32Array(128);
		const loud = b % 50 < 10 ? 30 : 0.01;
		for (let i = 0; i < 128; i++) L[i] = R[i] = (r() * 2 - 1) * loud;
		if (b === 100) L[5] = NaN;
		if (b === 101) R[5] = Infinity;
		c.process(L, R, 128);
		for (let i = 0; i < 128; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
	}
	assert.ok(peak <= Math.pow(10, -3 / 20) + 1e-4, String(peak));
	assert.ok(c.gr < 0.2);
	assert.equal(c.bad, 2);
	assert.ok(Number.isFinite(peak));
});

test("chain below the limit: exactly -12 dB and the stated delay", () => {
	const c = new Chain(48000);
	c.volume = 1;
	c.start(1);
	const L = new Float32Array(48000);
	const R = new Float32Array(48000);
	L[24000] = R[24000] = 1;
	c.process(L, R, 48000);
	assert.ok(Math.abs(L[24000 + c.latency] - Math.pow(10, -12 / 20)) < 1e-4);
});

// a core with delayed notes, history and an odd grid
const odd: Core<null, null, { n: number }> = {
	voices: 1,
	params: [],
	init: () => null,
	compile: () => null,
	grid: () => 1 / 3,
	loop: () => 4,
	memory: () => ({ n: 0 }),
	step(_c, k, emit, _x, m) {
		m.n += k % 2 ? 3 : 1;
		emit({ voice: 0, degree: m.n % 5, len: 0.1, vel: 1, delay: k % 3 === 2 ? 0.2 : 0 });
	},
};
test("onsets land on the exact sample at odd tempo, rate and block size", () => {
	for (const sr of [44100, 48000, 96000])
		for (const bpm of [57.3, 120, 173.21]) {
			const e = new Engine(odd, dsp, sr, setup(odd, "default", {}, { bpm }));
			e.log = [];
			e.play(0);
			const B = new Float32Array(1021);
			for (let i = 0; i < 2000; i++) e.process(B, B, 1 + ((i * 37) % 1021));
			const spb = (60 * sr) / bpm;
			for (const n of e.log) assert.ok(Math.abs(n.at - Math.ceil(n.beat * spb - 1e-3)) <= 1, `${sr} ${bpm} beat ${n.beat}`);
			assert.ok(e.log.length > 25);
		}
});
test("start in the middle equals playing there (history replayed)", () => {
	const run = (from: number) => {
		const e = new Engine(odd, dsp, 48000, setup(odd));
		e.log = [];
		e.play(from);
		const B = new Float32Array(128);
		for (let i = 0; i < 1500; i++) e.process(B, B, 128);
		return e.log.filter((n) => n.beat >= 4 && n.beat < 7).map((n) => [n.beat.toFixed(4), n.degree].join(" "));
	};
	assert.deepEqual(run(4), run(0));
});
test("two renders are identical", () => {
	const a = render(core, dsp, setup(core), { bars: 2 });
	const b = render(core, dsp, setup(core), { bars: 2 });
	assert.deepEqual(a.L, b.L);
});
test("helpers", () => {
	const host = setup(core).host; // D Dorian
	assert.equal(degreeToMidi(0, 0, host), 50);
	assert.equal(degreeToMidi(-1, 0, host), 48);
	assert.equal(degreeToMidi(7, 1, host), 74);
	const d = core.params[3];
	assert.ok(Math.abs(pDenorm(d, pNorm(d, 321)) - 321) < 1e-6);
	assert.equal(pText(d, 1500), "1.50 s");
	const s = Float32Array.from({ length: 9600 }, (_, i) => Math.sin((i * 2 * Math.PI * 220) / 48000));
	assert.ok(Math.abs(pitchOf(s, 0, 9600, 48000) - 220) < 0.2);
});
