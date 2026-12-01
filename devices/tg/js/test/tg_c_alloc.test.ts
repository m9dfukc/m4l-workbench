// Unit tests of tg C's note-to-node allocator (js/src/alloc_model.ts; docs/variant-c.md): press order -> nodes,
// release / re-press, steal, all notes off on a Mode change, simultaneous notes.
import assert from "node:assert/strict";
import { test } from "node:test";

import { NodeAllocator } from "../src/alloc_model.ts";

const node = (m: [number, number, number][]): number => (m.length === 1 ? m[0][0] : -1);

test("press order: the first key is node 1, every further key the next free node", () => {
	const a = new NodeAllocator();
	assert.deepEqual(a.note(48, 100), [[1, 48, 100]]);
	assert.deepEqual(a.note(52, 90), [[2, 52, 90]]);
	assert.deepEqual(a.note(55, 80), [[3, 55, 80]]);
	assert.deepEqual(a.heldNodes(), [1, 2, 3]);
});

test("history does not matter: after releasing everything the same chord lands on nodes 1 .. 4 again", () => {
	const a = new NodeAllocator();
	a.note(48, 100);
	a.note(48, 0);
	a.note(36, 100);
	a.note(36, 0);
	// poly 8 1 put this chord on nodes 3 .. 6 (Live test round 4)
	const nodes = [48, 52, 55, 59].map((p) => node(a.note(p, 100)));
	assert.deepEqual(nodes, [1, 2, 3, 4]);
});

test("release / re-press: a released node is the lowest free one (also while it still rings)", () => {
	const a = new NodeAllocator();
	for (const p of [48, 52, 55, 59]) a.note(p, 100);
	assert.deepEqual(a.note(52, 0), [[2, 52, 0]]);
	assert.equal(node(a.note(62, 100)), 2);
	assert.deepEqual(a.note(48, 0), [[1, 48, 0]]);
	assert.equal(node(a.note(64, 100)), 1);
	assert.deepEqual(a.heldNodes(), [1, 2, 3, 4]);
});

test("note-off: the node holding that pitch; duplicates close the newest first; unknown pitches do nothing", () => {
	const a = new NodeAllocator();
	a.note(60, 100); // node 1
	a.note(60, 100); // node 2, the same pitch
	assert.deepEqual(a.note(60, 0), [[2, 60, 0]]);
	assert.deepEqual(a.note(60, 0), [[1, 60, 0]]);
	assert.deepEqual(a.note(60, 0), []);
	assert.deepEqual(a.note(61, 0), []);
});

test("steal: with all eight held the oldest node is retaken (the engine retriggers it)", () => {
	const a = new NodeAllocator();
	for (let k = 0; k < 8; k++) a.note(48 + k, 100);
	assert.deepEqual(a.note(70, 100), [[1, 70, 100]]); // node 1 was taken first
	assert.deepEqual(a.note(71, 100), [[2, 71, 100]]);
	// the stolen pitch's later note-off does nothing; the new one closes its node
	assert.deepEqual(a.note(48, 0), []);
	assert.deepEqual(a.note(70, 0), [[1, 70, 0]]);
	// a freed node is preferred to stealing
	assert.equal(node(a.note(72, 100)), 1);
	// now the oldest held is node 3 (pitch 50)
	assert.deepEqual(a.note(73, 100), [[3, 73, 100]]);
});

test("all notes off (a change of Mode): every held node closes, lowest first; then node 1 again", () => {
	const a = new NodeAllocator();
	for (const p of [60, 64, 67]) a.note(p, 100);
	a.note(64, 0);
	assert.deepEqual(a.allOff(), [[1, 60, 0], [3, 67, 0]]);
	assert.deepEqual(a.allOff(), []);
	assert.deepEqual(a.heldNodes(), []);
	assert.equal(node(a.note(40, 100)), 1);
	// the keys still down send their note-offs later: ignored
	assert.deepEqual(a.note(67, 0), []);
});

test("simultaneous notes (a chase in Live): four note-ons in one burst take four nodes", () => {
	const a = new NodeAllocator();
	const out = [60, 64, 67, 71].flatMap((p) => a.note(p, 100));
	assert.deepEqual(out.map((m) => m[0]), [1, 2, 3, 4]);
});

test("Stack mode's one key: allocation is the same (the engine plays the most recent held note on every node)", () => {
	const a = new NodeAllocator();
	assert.equal(node(a.note(48, 100)), 1);
	assert.equal(node(a.note(55, 100)), 2); // legato second key
	a.note(48, 0);
	assert.deepEqual(a.heldNodes(), [2]);
});

test("input hygiene: velocity clamped to 127, non-numbers ignored", () => {
	const a = new NodeAllocator();
	assert.deepEqual(a.note(60, 300), [[1, 60, 127]]);
	assert.deepEqual(a.note(Number.NaN, 100), []);
});
