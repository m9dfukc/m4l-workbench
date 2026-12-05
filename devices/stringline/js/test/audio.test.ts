// The sound: the engine code (gen_interp.ts) sample by sample against the prototype's dsp.ts, same notes, same times.
// Covers the voices, the sum and the timing of gates. Does not cover Max's compiler, its sin() and the 32-bit signal cords.
import assert from "node:assert/strict";
import { test } from "node:test";
import { factory, factoryParams } from "../src/scenes_model.ts";
import { type Case, hasProto, holdAt, hostOf, ours } from "./cases.ts";
import { Rig } from "./rig.ts";

const SR = 48000;
const cases: (Case & { tone?: number; strike?: number; decay?: number; sr?: number })[] = [
	{ name: "Main Line, hold on all trains", line: 0, hlen: 0, script: [[20, 10], [29, 0]], steps: 60 },
	{ name: "Express, One Voice", line: 1, hlen: 0, script: [], steps: 60 },
	{ name: "Freight, long low notes", line: 2, hlen: 0, script: [], steps: 26 },
	{ name: "One Loop, bright, hard, short", line: 3, hlen: 0, script: [[10, 1], [16, 0]], steps: 40, tone: 1, strike: 1, decay: 0.12 },
	{ name: "Sunday, dark, soft, 44.1 kHz", line: 6, hlen: 0, script: [], steps: 60, tone: 0, strike: 0, decay: 6, sr: 44100 },
	{ name: "Rush, 96 kHz", line: 7, hlen: 0, script: [], steps: 24, sr: 96000 },
];
for (const c of cases)
	test("sound equals dsp.ts: " + c.name, { skip: hasProto ? false : "the prototype is not in this checkout" }, async () => {
		const { dsp } = await import(new URL("../../../hocket/proto/stringline/dsp.ts", import.meta.url).href);
		const sr = c.sr ?? SR;
		const p = { ...factoryParams(c.line), hlen: c.hlen };
		if (c.tone !== undefined) p.tone = c.tone;
		if (c.strike !== undefined) p.strike = c.strike;
		if (c.decay !== undefined) p.decay = c.decay;
		const r = new Rig(factory(c.line).state, p, hostOf(c.line), { sr, vs: 64, bpm: 150 });
		r.keepAudio = true;
		r.run(1); // the prototype's pan needs time to settle
		r.eng.params.hold = holdAt(c.script, 0);
		r.start(0);
		for (let k = 0; k <= c.steps; k++) {
			r.eng.params.hold = holdAt(c.script, k);
			r.runSteps(1);
		}
		const at = r.steps.map((s) => s.at);
		// the prototype's notes at the engine's step times
		const notes = ours(c);
		const proto = dsp.create(sr, { tone: p.tone, strike: p.strike, decay: p.decay, hold: 0, hlen: 0 });
		const end = at[c.steps];
		const L = new Float64Array(end);
		const R = new Float64Array(end);
		let i = 0;
		const started: number[] = new Array(8).fill(-1);
		for (let q = 0; q <= c.steps; q++) {
			while (i < at[q]) {
				const n = Math.min(128, at[q] - i);
				proto.process(L.subarray(i, i + n), R.subarray(i, i + n), 0, n, 0, 0);
				i += n;
			}
			for (const [k, v, row, len, vel, pace, cars, midi] of notes) {
				if (k !== q || q === c.steps) continue;
				if (vel < 0 && started[v] < 0) continue; // a train that stood at the start and was never struck
				started[v] = k;
				const samples = (at[Math.min(k + len, c.steps)] ?? end) - at[k];
				proto.noteOn({ voice: v, hz: 440 * Math.pow(2, (midi - 69) / 12), vel: vel < 0 ? 0 : [0.42, 0.68, 1][vel], samples, x: [row, 0, pace, cars, v % 2, 0, p.voice] });
			}
		}
		let worst = 0;
		let peak = 0;
		let sum = 0;
		for (let s = 0; s < end; s++) {
			worst = Math.max(worst, Math.abs(L[s] - r.L[s]), Math.abs(R[s] - r.R[s]));
			peak = Math.max(peak, Math.abs(L[s]), Math.abs(R[s]));
			sum += L[s] * L[s] + R[s] * R[s];
		}
		console.log(`  ${c.name}: ${(end / sr).toFixed(1)} s, peak ${peak.toFixed(3)}, rms ${Math.sqrt(sum / end / 2).toFixed(3)}, largest difference ${worst.toExponential(1)}`);
		assert.ok(peak > 0.05);
		assert.ok(worst < 2e-6, `largest difference ${worst}`);
	});
