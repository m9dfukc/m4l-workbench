// The port plays the same notes as the prototype's core (devices/hocket/proto/riffle/core.ts), for every scene and for random
// patterns. The prototype is only read here; when it is gone, that comparison is skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { core, type State } from "../src/core_model.ts";
import type { Ctx, NoteOut, Params } from "../src/util_model.ts";
import { buildScore, ctxOf, ALL, entryOf } from "../src/score_model.ts";
import { randomSong, sceneSong } from "./helpers.ts";

const path = "../../../hocket/proto/riffle/core.ts";
const proto: any = await import(path).catch(() => null);

const names = ["default", ...Object.keys(core.scenes)];

function play(c0: any, s: State, x: Ctx, steps: number, keys?: (k: number) => Params): string[] {
	const out: string[] = [];
	const m = c0.memory();
	let c = c0.compile(s, x);
	for (let k = 0; k < steps; k++) {
		const xx = keys ? { p: { ...x.p, ...keys(k) }, host: x.host } : x;
		c0.step(c, k, (n: NoteOut) => out.push([k, n.voice, n.degree, n.octave, n.midi, n.len.toFixed(5), n.vel.toFixed(5), ...n.x.map((v) => v.toFixed(4))].join(" ")), xx, m);
	}
	return out;
}

test("every scene: the same notes as the prototype", { skip: !proto }, () => {
	for (const name of names) {
		const { g, held } = sceneSong(name);
		const x = { p: ctxOf(g).p, host: { root: g.root, scale: g.scale, held } };
		const pc = proto.core;
		const steps = Math.round(core.loop(core.compile(g.s, x), x) / core.grid(core.compile(g.s, x), x)) * 2 + 7;
		const a = play(pc, pc.scenes[name]?.state ?? pc.init(), x, steps);
		const b = play(core, g.s, x, steps);
		assert.ok(a.length > 20, name);
		assert.deepEqual(b, a, name);
		const keys = (k: number) => ({ padR: k % 7 === 3 || k % 11 === 5 ? 1 : 0, padL: k % 5 === 2 ? 1 : 0, hands: 0 });
		assert.deepEqual(play(core, g.s, x, steps, keys), play(pc, pc.scenes[name]?.state ?? pc.init(), x, steps, keys), name + " with keys");
		const byHand = (k: number) => ({ ...keys(k), hands: 1 });
		assert.deepEqual(play(core, g.s, x, steps, byHand), play(pc, pc.scenes[name]?.state ?? pc.init(), x, steps, byHand), name + " by hand");
	}
});

test("the scenes are the prototype's scenes", { skip: !proto }, () => {
	assert.deepEqual(Object.keys(core.scenes), Object.keys(proto.core.scenes));
	for (const n of Object.keys(core.scenes)) assert.deepEqual(core.scenes[n], proto.core.scenes[n], n);
	assert.deepEqual(core.init(), proto.core.init());
	assert.deepEqual(core.params, proto.core.params);
});

test("the score table is the core, step by step (random patterns, all five choices of line)", () => {
	for (let seed = 1; seed <= 60; seed++) {
		const g = randomSong(seed);
		for (let sel = 0; sel < 5; sel++) {
			const sc = buildScore(g, sel, ALL);
			assert.ok(sc.L <= 1024 && sc.L > 0);
			const x = ctxOf(g, { line: sel });
			const c = core.compile(g.s, x); // without the kept cards
			const m = core.memory();
			const steps = Math.min(sc.L * 2, 700);
			for (let k = 0; k < steps; k++) {
				let e: unknown = [0, 0, 0, 0, -1, -1];
				core.step(c, k, (n) => void (e = entryOf(n, c.N, ALL)), x, m);
				assert.deepEqual(sc.e[k % sc.L], e, `seed ${seed} sel ${sel} step ${k}`);
			}
		}
	}
});
