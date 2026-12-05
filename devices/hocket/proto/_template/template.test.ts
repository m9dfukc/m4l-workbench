// Pattern for a concept's tests: rule over many settings, then sound. Run:
//   node --test devices/hocket/proto/_template/*.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { enumerate } from "../frame/engine.ts";
import { cents, checkRender, pitchOf, render, setup } from "../frame/offline.ts";
import { rng } from "../frame/util.ts";
import { core } from "./core.ts";
import { dsp } from "./dsp.ts";

test("rule holds for 500 random settings", () => {
	const r = rng(1);
	for (let i = 0; i < 500; i++) {
		const s = setup(core, "default", { turn: 1 + r() * 7, rate: r() * 2, gate: r(), apart: r() * 2 });
		const x = { p: s.params, host: s.host };
		s.state.line = Array.from({ length: 1 + Math.floor(r() * 16) }, () => (r() < 0.2 ? null : Math.floor(r() * 16) - 3));
		const c = core.compile(s.state, x);
		const bad = core.check!(enumerate(core, c, x, core.loop(c, x)), c, x).filter((k) => !k.ok);
		assert.deepEqual(bad, [], JSON.stringify(s.params));
	}
});

test("compile leaves the state alone", () => {
	const s = setup(core);
	const before = JSON.stringify(s.state);
	core.compile(s.state, { p: s.params, host: s.host });
	assert.equal(JSON.stringify(s.state), before);
});

test("every check passes on every scene", () => {
	for (const name of ["default", ...Object.keys(core.scenes ?? {})]) {
		const bad = checkRender(render(core, dsp, setup(core, name), { bars: 4 })).filter((c) => !c.ok);
		assert.deepEqual(bad, [], name);
	}
});

test("the sound has the pitch of the note", () => {
	const r = render(core, dsp, setup(core, "default", { gate: 1, decay: 2000, rate: 0 }), { bars: 2, raw: true });
	for (const n of r.log) {
		const hz = pitchOf(r.L, n.at + 480, n.samples - 960, 48000);
		assert.ok(Math.abs(cents(hz, n.hz)) < 5, `beat ${n.beat}: ${hz} Hz, wanted ${n.hz}`);
	}
});
