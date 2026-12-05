import assert from "node:assert/strict";
import { test } from "node:test";
import { core } from "../src/core_model.ts";
import { byId, coreDefaults, decodeState, encodeState, fromCore, holdOf, IDS, PARAMS, toCore } from "../src/device_model.ts";
import { hostScale, intervalsOf } from "../src/scale_model.ts";
import { cases } from "./helpers.ts";

test("every core parameter is a Live parameter, with a unique Long Name, and Hold is one more", () => {
	for (const d of core.params) assert.ok(byId(d.id), "no Live parameter for " + d.id);
	assert.ok(byId("hold"));
	assert.equal(new Set(PARAMS.map((d) => d.long)).size, PARAMS.length, "Long Names repeat");
	assert.equal(new Set(IDS).size, IDS.length);
	for (const d of PARAMS) {
		assert.ok(d.info.length > 20 && d.info.length < 260, d.id + ": no info text, or one too long for Live's Info View");
		if (d.kind === "enum") assert.ok(d.labels && d.init >= 0 && d.init < d.labels.length, d.id);
	}
});

test("Live's values and the core's", () => {
	const p = coreDefaults();
	for (const d of core.params) assert.equal(p[d.id], d.def, d.id + ": the device starts as the prototype");
	for (const [id, vs] of [["oLow", [-2, 0, 1, 2]], ["accent", [0, 50, 100]], ["speed", [0, 2, 5]]] as const) for (const v of vs) assert.equal(fromCore(id, toCore(id, v)), v);
	assert.equal(holdOf(0, 3), -1);
	assert.equal(holdOf(2, 3), 1);
	assert.equal(holdOf(4, 3), -1, "a hold on a loop that is not there is no hold");
});

test("the stored pattern: every scene comes back as it was; anything else is refused", () => {
	for (const c of cases()) {
		const s = { ...c.state, hold: -1 };
		const back = decodeState(encodeState(s));
		assert.ok(back, c.name);
		assert.deepEqual(JSON.parse(encodeState(back!)), JSON.parse(encodeState(s)), c.name);
	}
	for (const bad of ["", "{", "[]", '{"v":2,"parts":[]}', '{"v":1,"parts":[{"hubs":[[0,"a"]]}]}', '{"v":1,"parts":[{},{},{},{},{}]}', '{"v":1,"parts":[{"hubs":[],"steps":{"x":{"r":"2"}}}]}'])
		assert.equal(decodeState(bad), null, bad);
	// a pattern stored before round 7 (nudges in 1/16) plays the same
	const old = decodeState('{"v":1,"parts":[{"hubs":[[0,0],[1,0]],"start":null,"steps":{"k":{"d":1}}}]}');
	assert.equal(old!.parts[0].steps!.k.n, 2);
});

test("Live's scale: Scale Mode off is chromatic; lists in any form", () => {
	assert.deepEqual(intervalsOf([0, 2, 3, 5, 7, 8, 10]), [0, 2, 3, 5, 7, 8, 10]);
	assert.equal(intervalsOf([2, 4]), null);
	assert.deepEqual(hostScale({ root: 14, intervals: [0, 2, 4, 5, 7, 9, 11], name: "Major", mode: false }), { root: 2, scale: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], scaleName: "Chromatic" });
	assert.equal(hostScale({ root: 0, intervals: [0, 2, 4, 5, 7, 9, 11], name: "Major", mode: null }).scaleName, "Major");
});
