// The list in which a pattern travels, the chord's pull, and the notes played by hand: overlay + score must give what the
// core plays, step by step, with keys, By Hand, edits in the middle of a bar and jumps.
import { test } from "node:test";
import assert from "node:assert/strict";
import { core, pitchOfCard } from "../src/core_model.ts";
import { rng } from "../src/util_model.ts";
import { ALL, bankImage, BANKS, buildScore, compileSel, ctxOf, decodeSong, decodeState, encodeSong, encodeState, entryOf, FRAMES, keysOf, magnetImage, NONE, SELS, Tracker, type Entry, type Song } from "../src/score_model.ts";
import { randomSong, sceneSong } from "./helpers.ts";

const same = (a: Song, b: Song) => {
	assert.deepEqual(b.s.lines.map((l) => [l.steps, l.shift, l.starts]), a.s.lines.map((l) => [l.steps, l.shift, l.starts]));
	assert.deepEqual([b.s.form, b.s.deck, b.root, b.scale, b.cc], [a.s.form, a.s.deck, a.root, a.scale, a.cc]);
	for (const id of ["line", "voices", "grid", "rot", "right", "left", "one", "dyn", "hands"]) assert.equal(b.p[id], a.p[id], id);
};
test("a pattern survives the list of whole numbers", () => {
	for (let seed = 1; seed <= 200; seed++) {
		const g = randomSong(seed);
		const l = encodeSong(g);
		assert.ok(l.length < 200 && l.every((v) => Number.isInteger(v) && Math.abs(v) < 2 ** 31), `seed ${seed}`);
		same(g, decodeSong(l)!);
		assert.deepEqual(encodeState(decodeState(encodeState(g.s))!), encodeState(g.s));
	}
	for (const n of Object.keys(core.scenes)) same(sceneSong(n).g, decodeSong(encodeSong(sceneSong(n).g))!);
});
test("a broken list gives null, never an exception", () => {
	assert.equal(decodeSong([]), null);
	assert.equal(decodeState([1, 9]), null);
	const l = encodeSong(randomSong(5));
	assert.equal(decodeSong(l.slice(0, 30)), null);
	const r = rng(3);
	for (let i = 0; i < 2000; i++) {
		const m = l.map((v) => (r() < 0.1 ? Math.floor(r() * 400) - 200 : v));
		const g = decodeSong(m);
		if (g) for (let sel = 0; sel < 5; sel++) buildScore(g, sel, ALL);
	}
});
test("the bank fits, and the chord's pull is the core's", () => {
	let most = 0;
	for (let seed = 1; seed <= 60; seed++) {
		const g = randomSong(seed);
		const im = bankImage([0, 1, 2, 3, 4].map((i) => buildScore(g, i, ALL)), BANKS[0]);
		most = Math.max(most, im[0].length);
	}
	assert.ok(most <= 1024 + 4 * 256 + SELS);
	assert.ok(BANKS[0] + 1024 + 4 * 256 + SELS <= BANKS[1] && BANKS[1] + 1024 + 4 * 256 + SELS <= FRAMES);
	const mag = magnetImage();
	assert.equal(mag.length, 49152);
	const r = rng(9);
	for (let i = 0; i < 3000; i++) {
		const held = Array.from({ length: 1 + Math.floor(r() * 5) }, () => 24 + Math.floor(r() * 80));
		const host = { root: Math.floor(r() * 12), scale: [0, 2, 3, 5, 7, 9, 10], held };
		const deg = Math.floor(r() * 24) - 5;
		const want = pitchOfCard(deg, 0, { ...host, held: [] });
		let mask = 0;
		for (const h of held) mask |= 1 << (h % 12);
		assert.equal(want + mag[mask * 12 + (want % 12)], pitchOfCard(deg, 0, host));
	}
});

/** what the player in the patch does: overlay first, then the score */
function player(g: Song) {
	const ov = new Map<string, Entry>();
	let scores = [0, 1, 2, 3, 4].map((i) => buildScore(g, i, ALL));
	return {
		write: (t: Tracker, variant: number, epoch: number) => t.ahead(variant).forEach((o) => ov.set(`${epoch} ${o.k} ${t.sel} ${o.variant}`, o.n)),
		clear: () => ov.clear(),
		rebuild: (h: Song) => (scores = [0, 1, 2, 3, 4].map((i) => buildScore(h, i, ALL))),
		get(k: number, variant: number, sel: number, epoch: number): { n: Entry; src: number } {
			const o = ov.get(`${epoch} ${k} ${sel} ${variant}`);
			if (o) return { n: o, src: 1 };
			return { n: variant || scores[sel].hands ? NONE : scores[sel].e[k % scores[sel].L], src: 0 };
		},
	};
}
test("keys, By Hand and jumps: overlay + score = the core with its memory", () => {
	for (let seed = 1; seed <= 80; seed++) {
		const r = rng(seed + 1000);
		const g = randomSong(seed);
		if (seed % 3 === 0) g.p.hands = 1;
		const sel = seed % 5;
		const t = new Tracker(g, ALL);
		const pl = player(g);
		const c = compileSel(g, sel);
		const m = core.memory();
		let epoch = 1;
		let first = true;
		let checked = 0;
		for (let i = 0, k = Math.floor(r() * 50); i < 200; i++, k++) {
			if (r() < 0.03) {
				const to = Math.floor(r() * 100);
				k = to === k ? to + 5 : to; // a "jump" to the very next step is none for the core
				epoch++;
				first = true;
			}
			const variant: number = first ? 0 : r() < 0.35 ? 1 + Math.floor(r() * 3) : 0;
			let want: Entry = NONE;
			core.step(c, k, (o) => void (want = entryOf(o, c.N, ALL)), ctxOf(g, { line: sel, ...keysOf(variant) }), m);
			const got = pl.get(k, variant, sel, epoch);
			assert.deepEqual(got.n, want, `seed ${seed} step ${k} keys ${variant}`);
			if (want[1]) checked++;
			t.step(k, variant, sel, got.src);
			assert.deepEqual([t.mem.k, t.mem.u, t.mem.d], [m.k, m.u, m.d], `seed ${seed} memory at ${k}`);
			pl.write(t, variant, epoch);
			first = false;
		}
		assert.ok(checked > 10, `seed ${seed}`);
	}
});
test("an edit in the middle of a bar: the cards already dealt count, as in the prototype", () => {
	for (let seed = 1; seed <= 60; seed++) {
		const r = rng(seed + 5000);
		let g = randomSong(seed);
		const t = new Tracker(g, ALL);
		const pl = player(g);
		let c = compileSel(g, 0);
		const m = core.memory();
		for (let k = 0; k < 160; k++) {
			let want: Entry = NONE;
			core.step(c, k, (o) => void (want = entryOf(o, c.N, ALL)), ctxOf(g, { line: 0 }), m);
			const got = pl.get(k, 0, 0, 1);
			assert.deepEqual(got.n, want, `seed ${seed} step ${k}`);
			t.step(k, 0, 0, got.src);
			pl.write(t, 0, 1);
			if (r() < 0.1) {
				g = structuredClone(g);
				const l = g.s.lines[Math.floor(r() * 4)];
				const i = Math.floor(r() * l.steps.length);
				l.steps = l.steps.slice(0, i) + "/\\-"[Math.floor(r() * 3)] + l.steps.slice(i + 1);
				c = compileSel(g, 0);
				t.update(g, ALL);
				pl.rebuild(g);
				pl.clear();
				pl.write(t, 0, 1);
			}
		}
	}
});
