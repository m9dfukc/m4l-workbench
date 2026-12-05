// The dispatcher and the hand-over: same notes as the prototype, first in the models, then out of the engine code itself.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { compileLine, LOOP_STEPS } from "../src/core_model.ts";
import { faults } from "../src/plan_model.ts";
import { factory, factoryParams } from "../src/scenes_model.ts";
import { planTable } from "../src/table_model.ts";
import { CASES, hash, hasProto, holdAt, hostOf, ours, protos, sounding } from "./cases.ts";
import { Rig } from "./rig.ts";

const REF = fileURLToPath(new URL("./reference.json", import.meta.url));

test("models play the prototype's notes: 9 lines, 9 hold scripts and One Voice", async () => {
	const mine = CASES.map(ours);
	if (hasProto) {
		const proto = await protos();
		let notes = 0;
		CASES.forEach((c, i) => {
			const p = proto(c);
			notes += p.length;
			assert.deepEqual(mine[i], p, c.name);
		});
		assert.ok(notes > 5000);
		if (!existsSync(REF) || process.env.WRITE_REFERENCE) writeFileSync(REF, JSON.stringify(Object.fromEntries(CASES.map((c, i) => [c.name, hash(mine[i])])), null, "\t") + "\n");
	}
	const ref = JSON.parse(readFileSync(REF, "utf8"));
	CASES.forEach((c, i) => assert.equal(hash(mine[i]), ref[c.name], c.name));
});

test("every factory line keeps the rules: no section or track used twice, one arrival per step", () => {
	for (let i = 0; i < 9; i++) {
		const p = compileLine(factory(i).state, LOOP_STEPS[factoryParams(i).steps], hostOf(i)).plan;
		assert.deepEqual(faults(p), []);
		assert.ok(p.H <= 256);
	}
});

test("the timetable in the table equals the prototype without holds (second cycle on)", () => {
	for (const line of [0, 1, 2, 5, 7]) {
		const p = factoryParams(line);
		const c = compileLine(factory(line).state, LOOP_STEPS[p.steps], hostOf(line));
		const t = planTable(c, p.voice > 0);
		const H = c.plan.H;
		assert.equal(t.length, 2 * H);
		const want = sounding(ours({ name: "", line, hlen: 0, script: [], steps: 2 * H }), 2 * H, p.voice > 0);
		for (let q = 0; q < H; q++) assert.deepEqual([t[2 * q + 1], t[2 * q]], want[H + q], `line ${line} step ${q}`);
	}
});

for (const o of [{ name: "v8 looks every 10 ms", opt: {} }, { name: "every 60 ms, song position one vector late", opt: { poll: 240, late: true } }])
	test("the engine code plays the prototype's notes and gates, holds at their own step (" + o.name + ")", () => {
		for (const c of CASES) {
			const p = { ...factoryParams(c.line), hlen: c.hlen };
			if (c.voice !== undefined) p.voice = c.voice;
			const r = new Rig(factory(c.line).state, p, hostOf(c.line), o.opt);
			r.eng.params.hold = holdAt(c.script, 0);
			r.start(0);
			const n = Math.min(c.steps, c.line === 8 && c.script.length === 0 ? 260 : 130);
			for (let k = 0; k < n; k++) {
				r.eng.params.hold = holdAt(c.script, k);
				r.runSteps(1);
			}
			const want = sounding(ours(c), n, p.voice > 0);
			for (let k = 0; k < n; k++) {
				const s = r.steps[k];
				assert.equal(s.k, k, c.name);
				assert.equal(s.src, 0, `${c.name}: step ${k} did not come from a page`);
				assert.deepEqual([s.code, s.mask], want[k], `${c.name}, step ${k}`);
			}
		}
	});
