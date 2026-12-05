// The score in the buffer plays exactly what the prototype's core plays: for every scene, at every sub-step of two whole
// cycles, the notes the player reads (table_model.ts readAt, as the patch reads them) are the notes core.step emits.
import assert from "node:assert/strict";
import { test } from "node:test";
import { core } from "../src/core_model.ts";
import { CH, FRAMES, imageOf, MAX_LAYERS, readAt, writesOf } from "../src/table_model.ts";
import { cases, compile } from "./helpers.ts";

function buffer(): Float32Array[] {
	return Array.from({ length: CH }, () => new Float32Array(FRAMES));
}
function put(buf: Float32Array[], w: [number, number, number[]][], bank: number): void {
	for (const [ch, f, vals] of w) buf[ch - 1].set(vals, f);
	buf[0][0] = bank;
}
const key = (a: number[]) => a.join(" ");

test("every scene: the score plays the core's notes", () => {
	let checked = 0;
	for (const cs of cases()) {
		const c = compile(cs);
		if (c.keys.mode === 2) continue; // Keys Step: no clock, keys only (later stage)
		const im = imageOf(c);
		assert.equal(im.clashes, 0, cs.name + ": two notes on one voice and sub-step");
		assert.equal(im.dropped, 0, cs.name + ": a layer left out");
		const buf = buffer();
		put(buf, writesOf(im, 2), 2);
		const real = c.layers.filter((L) => !L.ghost);
		assert.ok(real.length <= MAX_LAYERS);
		const span = Math.min(2 * c.size, 48 * 64);
		for (let k = 0; k < span; k++) {
			const want: string[] = [];
			let li = 0;
			for (const L of c.layers) {
				if (L.ghost) continue;
				for (const n of L.table[k % L.size]) want.push(key([3 * li + n.voice, n.midi!, Math.max(1, Math.min(127, Math.round(n.vel * 127))), Math.max(10, Math.round(n.len * 480))]));
				li++;
			}
			const emitted: string[] = [];
			core.step(c, k, (n) => emitted.push(String(n.midi)), { p: cs.p, host: cs.host }, undefined);
			const got = readAt(buf, k).map((x) => key(x));
			assert.deepEqual(got.slice().sort(), want.slice().sort(), `${cs.name} at sub-step ${k}`);
			assert.deepEqual(got.map((g) => g.split(" ")[1]).sort(), emitted.slice().sort(), `${cs.name} at sub-step ${k}: core.step`);
		}
		checked++;
	}
	assert.ok(checked >= 17, `only ${checked} scenes`);
});

test("a switched bank: the player reads the new score whole, the old bank stays readable until then", () => {
	const all = cases();
	const a = imageOf(compile(all[0]));
	const b = imageOf(compile(all.find((x) => x.name === "minor")!));
	const buf = buffer();
	put(buf, writesOf(a, 1), 1);
	const before = readAt(buf, 0).map(key);
	for (const [ch, f, vals] of writesOf(b, 2)) buf[ch - 1].set(vals, f);
	assert.deepEqual(readAt(buf, 0).map(key), before, "writing bank 2 must not change what bank 1 plays");
	buf[0][0] = 2;
	assert.notDeepEqual(readAt(buf, 0).map(key), before);
});

test("Out = Ports: nothing on the track", () => {
	const im = imageOf(compile(cases()[0]), false);
	assert.equal(im.layers.length, 0);
	const buf = buffer();
	put(buf, writesOf(im, 1), 1);
	for (let k = 0; k < 400; k++) assert.equal(readAt(buf, k).length, 0);
});
