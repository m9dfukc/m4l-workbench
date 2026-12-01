// The network view of tg's scope display (hocket_scope.ts + net_model.ts; gui.md §4.2, G14): the inverse read
// curves, the pointer mapping and hit-testing (pure), and the bundle driven the way Live drives it: the
// header click and the Display View echo (also the stored value at load), node and tail presses, hover,
// rewiring drags with the write policy (gen~ during the drag, the twin once at mouse-up), the `rewire`
// switch (off = tg B's behaviour), and the frame gates of docs/display-cost.md (a static network repaints
// nothing). The display runs in a Node vm with mock mgraphics / Buffer / Task / outlet, as entries.test.ts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { build } from "esbuild";

import * as E from "../src/engine_model.ts";
import * as N from "../src/net_model.ts";
import * as S from "../src/scope_model.ts";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "..", "src");
const root = join(here, "..", "..", "..", "..");

const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b} (eps ${eps})`);

// ---- pure: the inverse read curves ----------------------------------------------------------------

const FACTORS = [0.6, 1, 1.3];
const CURVES = [0, 0.25, 0.504, 0.8, 1];

test("inverse read curve: value -> position -> value within one parameter step (0.01), both channels", () => {
	let n = 0;
	let worst = 0;
	for (const ch of [E.CH_FREQ, E.CH_AMP]) {
		for (const m of FACTORS) {
			for (const alt of CURVES) {
				for (let i = 0; i <= 100; i++) {
					const v = i / 100;
					const pos = N.readPos(ch, v, m, alt);
					if (pos >= N.POS_MAX - 1e-9) continue; // saturated: every value above reads ∅
					const t = N.valueForPos(ch, pos, m, alt);
					assert.equal(t.clipped, false);
					worst = Math.max(worst, Math.abs(t.value - v));
					// the forward law of the engine (engine_model) agrees
					near(ch === E.CH_FREQ ? E.freqRead(v, m, alt) : E.ampRead(v, m, alt), pos, 1e-9);
					n++;
				}
			}
		}
	}
	assert.ok(n > 2000, `${n} round trips`);
	assert.ok(worst <= 0.01, `worst round trip ${worst}`);
	assert.ok(worst <= 1e-6, `the value is exact to its 7 decimals (${worst})`);
});

test("inverse read curve: whole positions land on the node, ∅ is value 1, out of reach clips", () => {
	for (const ch of [E.CH_FREQ, E.CH_AMP]) {
		for (const alt of CURVES) {
			for (let p = 0; p < 8; p++) {
				const t = N.valueForPos(ch, p, 1, alt);
				near(t.pos, p, 2e-3);
				near(N.readPos(ch, t.value, 1, alt), p, 2e-3);
				assert.ok(t.value >= 0 && t.value <= 1);
			}
			// ∅: value 1 at factor 1 and above (reads ∅ at every factor >= 1)
			assert.deepEqual(N.valueForPos(ch, 8, 1, alt), { value: 1, pos: 8, clipped: false });
			assert.deepEqual(N.valueForPos(ch, 8, 1.3, alt), { value: 1, pos: 8, clipped: false });
			// factor 0.6: positions beyond reach stop at value 1 and the reachable end
			const reach = N.posReach(ch, 0.6, alt);
			assert.ok(reach < 8);
			const t = N.valueForPos(ch, 8, 0.6, alt);
			assert.equal(t.value, 1);
			assert.equal(t.clipped, true);
			near(t.pos, reach, 1e-9);
			// a factor of 0 (DSP off) counts as 1
			assert.deepEqual(N.valueForPos(ch, 3, 0, alt), N.valueForPos(ch, 3, 1, alt));
		}
	}
	// factor 1.3: a node needs a smaller value than at factor 1
	assert.ok(N.valueForPos(E.CH_FREQ, 5, 1.3, 0.504).value < N.valueForPos(E.CH_FREQ, 5, 1, 0.504).value);
	assert.equal(N.valueForPos(E.CH_FREQ, 0, 1, 0.504).value, 0);
});

// ---- pure: pointer mapping and hit-testing ---------------------------------------------------------

test("pointer -> read position: nodes, ∅, between nodes (snap / fine), the dead arc", () => {
	for (let p = 0; p <= 8; p++) {
		const [x, y] = S.ringPoint(p);
		assert.equal(N.posAt(x, y, true), p);
		near(N.posAt(x, y, false), p, 0.011);
		// the radius does not matter
		const [x2, y2] = S.ringPoint(p, 20);
		assert.equal(N.posAt(x2, y2, true), p);
	}
	const [x, y] = S.ringPoint(3.4, 40);
	assert.equal(N.posAt(x, y, true), 3);
	near(N.posAt(x, y, false), 3.4, 0.011);
	const [x7, y7] = S.ringPoint(7.6, 40);
	assert.equal(N.posAt(x7, y7, true), 8);
	near(N.posAt(x7, y7, false), 7.6, 0.011);
	// the arc between ∅ (top) and node 1: the nearer end
	const deg = (d: number): [number, number] => [S.NET_CX + Math.cos((d * Math.PI) / 180) * 40, S.NET_CY + Math.sin((d * Math.PI) / 180) * 40];
	assert.equal(N.posAt(...deg(-85), false), 8);
	assert.equal(N.posAt(...deg(-55), false), 0);
});

test("tail hit-testing: tracks by radius, the focus voice wins a shared spot, else the nearest", () => {
	const pos: number[][] = [[], [0, 1, 2, 3, 4, 5, 6, 7], [3.6, 3.6, 3.6, 3.6, 3.6, 3.6, 3.6, 3.6], []];
	// freq tails: each on its own position
	for (let k = 0; k < 8; k++) {
		const [x, y] = N.tailPoint(pos[E.CH_FREQ][k], E.CH_FREQ);
		assert.deepEqual(N.tailAt(x, y, pos, -1), { voice: k, ch: E.CH_FREQ });
	}
	// amp tails: all on one spot -> lowest voice, or the focus voice
	const [ax, ay] = N.tailPoint(3.6, E.CH_AMP);
	assert.deepEqual(N.tailAt(ax, ay, pos, -1), { voice: 0, ch: E.CH_AMP });
	assert.deepEqual(N.tailAt(ax, ay, pos, 5), { voice: 5, ch: E.CH_AMP });
	// the tracks are told apart by the radius: an amp tail never answers on the freq track
	const [fx, fy] = S.ringPoint(3.6, N.TRACK_F);
	assert.equal(N.tailAt(fx, fy, pos, -1), null);
	// nothing near the centre, nothing far off a tail
	assert.equal(N.tailAt(S.NET_CX, S.NET_CY, pos, -1), null);
	const [gx, gy] = N.tailPoint(0.5, E.CH_FREQ);
	assert.equal(N.tailAt(gx, gy, pos, -1), null);
	// the tracks stay clear of the nodes' click zones
	assert.ok(N.TRACK_F + N.TAIL_HIT <= S.NET_R - S.NODE_R - 2 + 2);
});

test("arrows: from the tail to the node's edge, heads apart, self-reads as loops", () => {
	const a = N.netArrow(2, 5, E.CH_FREQ);
	assert.deepEqual(a[0], N.tailPoint(2, E.CH_FREQ));
	assert.deepEqual(a[a.length - 1], N.headPoint(5, E.CH_FREQ));
	const b = N.netArrow(2, 5, E.CH_AMP);
	assert.notDeepEqual(a[a.length - 1], b[b.length - 1]);
	const [hx, hy] = N.headPoint(5, E.CH_FREQ);
	const [nx, ny] = S.ringPoint(5);
	const gap = Math.hypot(hx - nx, hy - ny);
	assert.ok(gap > S.NODE_R && gap < S.NODE_R + 4, `the head ends just short of the node's edge (${gap})`);
	// self-read: a closed loop next to the node
	const l = N.netArrow(5.1, 5, E.CH_FREQ);
	near(l[0][0], l[l.length - 1][0], 1e-9);
	const h = N.arrowHead(a);
	assert.equal(h.length, 3);
	assert.deepEqual(h[0], a[a.length - 1]);
	assert.equal(N.rewireText(2, E.CH_FREQ, { value: 0.62, pos: 5, clipped: false }, true), "3 reads 6 (freq) · 0.62");
	assert.equal(N.rewireText(2, E.CH_AMP, { value: 1, pos: 8, clipped: false }, true), "3 reads empty (amp) · 1.00");
	assert.equal(N.rewireText(0, E.CH_FREQ, { value: 1, pos: 6.5, clipped: true }, true), "1 reads pos 6.50 (freq) · 1.00 max");
});

// ---- the bundle, driven as Live drives it -------------------------------------------------------------

function mgraphicsMethods(): Set<string> {
	const dts = readFileSync(join(root, "node_modules", "@types", "maxmsp", "index.d.ts"), "utf8");
	const start = dts.indexOf("declare class MGraphics {");
	const end = dts.indexOf("\n}", start);
	return new Set([...dts.slice(start, end).matchAll(/^\s{4}([a-z_]+)\(/gm)].map((m) => m[1]));
}
const METHODS = mgraphicsMethods();

let bundled = "";
async function scopeBundle(): Promise<string> {
	if (!bundled) {
		const r = await build({
			entryPoints: [join(src, "hocket_scope.ts")],
			bundle: true,
			format: "cjs",
			platform: "neutral",
			target: "es2020",
			treeShaking: false,
			write: false,
			logLevel: "silent",
		});
		bundled = r.outputFiles[0].text.replace(/^"use strict";\n/m, "");
	}
	return bundled;
}

interface Scope {
	call(fn: string, ...args: unknown[]): unknown;
	msg(name: string, ...args: unknown[]): void;
	out: unknown[][];
	calls: string[];
	tick(): void;
	advance(ms: number): void;
	ctx: vm.Context;
}

async function loadScope(state: number[] | null): Promise<Scope> {
	const calls: string[] = [];
	const out: unknown[][] = [];
	const buffers: Record<string, number[][]> = {};
	if (state) {
		buffers.st = [state];
		buffers.sc = [new Array<number>(2048).fill(0.1), new Array<number>(2048).fill(-0.2)];
	}
	let task: { fn: () => void } | null = null;
	let clockMs = 1_000_000;
	const mg = new Proxy({ size: [160, 157], relative_coords: 0, autofill: 0 } as Record<string, unknown>, {
		get(t, prop: string) {
			if (prop in t) return t[prop];
			if (!METHODS.has(prop)) throw new Error(`mgraphics.${prop} does not exist in MGraphics`);
			return (...args: unknown[]) => {
				for (const a of args) if (typeof a === "number" && !Number.isFinite(a)) throw new Error(`mgraphics.${prop}: non-finite argument`);
				calls.push(prop);
				if (prop === "text_measure") return [String(args[0]).length * 4.4, 10];
				return undefined;
			};
		},
		set(t, prop: string, v) {
			t[prop] = v;
			return true;
		},
	});
	class Buffer {
		name: string;
		constructor(n: string) {
			this.name = n;
		}
		peek(ch: number, f: number, n: number): number[] {
			const d = buffers[this.name]?.[ch - 1] ?? [];
			const o: number[] = [];
			for (let i = 0; i < n; i++) o.push(d[f + i] ?? 0);
			return o;
		}
	}
	class Task {
		fn: () => void;
		running = false;
		interval = 0;
		constructor(fn: () => void) {
			this.fn = fn;
			task = this;
		}
		repeat() {
			this.running = true;
		}
		cancel() {
			this.running = false;
		}
	}
	const ctx = vm.createContext({
		mgraphics: mg,
		Buffer,
		Task,
		outlet: (...a: unknown[]) => out.push(a),
		post() {},
		max: { getcolor: (id: string) => (id === "live_control_fg" ? [0.8, 0.8, 0.8, 1] : [1, 0.68, 0.34, 1]) },
		messagename: "",
		inlets: 0,
		outlets: 0,
		Date: { now: () => clockMs },
	});
	vm.runInContext(await scopeBundle(), ctx);
	const fn = (name: string): ((...a: unknown[]) => unknown) => {
		const f = ctx[name];
		assert.equal(typeof f, "function", `hocket_scope has no handler ${name}`);
		return f as (...a: unknown[]) => unknown;
	};
	return {
		call: (name, ...a) => fn(name)(...a),
		msg: (name, ...a) => {
			ctx.messagename = name;
			fn("anything")(...a);
		},
		out,
		calls,
		tick: () => task?.fn(),
		advance: (ms: number) => {
			clockMs += ms;
		},
		ctx,
	};
}

/** A live engine state: factors 1, freq reads k (voice k+1 reads slot k), amp reads all at 3.6. */
function liveState(factor = 1): number[] {
	const a = new Array<number>(48).fill(0);
	for (let v = 0; v < 8; v++) {
		a[8 + v] = 0.3 + 0.08 * v;
		a[16 + v] = (v + 3) % 8;
		a[24 + v] = 3.6;
	}
	a[32] = factor; // Freq
	a[33] = factor; // Amp
	a[34] = 1;
	a[35] = 1;
	a[44] = 64;
	return a;
}

/** The shell's init: buffers (starts the timer), then the recalled Display View, then the twins' values. */
async function netScope(opts: { rewire: boolean; factor?: number; state?: boolean }): Promise<Scope> {
	const d = await loadScope(opts.state === false ? null : liveState(opts.factor ?? 1));
	if (opts.state !== false) d.call("buffers", "st", "sc");
	d.call("view", 1);
	if (opts.rewire) d.call("rewire", 1);
	for (let k = 1; k <= 8; k++) {
		d.msg(`fr${k}`, 0.5);
		d.msg(`ar${k}`, 0.5);
	}
	d.tick();
	d.out.length = 0;
	return d;
}

/** The outlet log (a function, so assert.deepEqual on d.out does not narrow its type for later reads). */
const outs = (d: Scope): unknown[][] => d.out;

const DOWN = (d: Scope, x: number, y: number, cmd = 0) => d.call("onclick", x, y, 1, cmd, 0, 0, 0, 0);
const DRAG = (d: Scope, x: number, y: number, cmd = 0) => d.call("ondrag", x, y, 1, cmd, 0, 0, 0, 0);
const UP = (d: Scope, x: number, y: number, cmd = 0) => d.call("ondrag", x, y, 0, cmd, 0, 0, 0, 0);

test("net view: three outlets as before; the header switches; the echo and the stored value at load", async () => {
	const d = await loadScope(liveState());
	assert.equal(d.ctx.outlets, 3, "outlet count unchanged (tg B's shell wires 0 .. 2)");
	assert.equal(d.ctx.inlets, 1);
	d.call("buffers", "st", "sc");
	d.out.length = 0;
	d.call("onclick", 50, 8, 1, 0, 0, 0, 0, 0); // "NET" in the header
	assert.deepEqual(d.out, [[1, "view", 1]]);
	d.call("view", 1); // the Display View live.tab's echo through `prepend view`
	d.call("onclick", 20, 8, 1, 0, 0, 0, 0, 0); // "SCOPE"
	assert.deepEqual(d.out, [
		[1, "view", 1],
		[1, "view", 0],
	]);
	// stored value 1 at load, before and after the buffers: a node press then selects (net), not the pad
	for (const order of ["view-first", "buffers-first"]) {
		const e = await loadScope(liveState());
		if (order === "view-first") e.call("view", 1);
		e.call("buffers", "st", "sc");
		if (order === "buffers-first") e.call("view", 1);
		e.tick();
		e.call("paint");
		assert.ok(e.calls.includes("show_text"));
		e.out.length = 0;
		const [nx, ny] = S.ringPoint(4);
		DOWN(e, nx, ny);
		UP(e, nx, ny);
		assert.deepEqual(e.out, [[2, "select", 5]], order);
	}
});

test("net view without `rewire 1` (tg B): tails are not grabbed, nothing is written, node clicks select", async () => {
	const d = await netScope({ rewire: false });
	const [tx, ty] = N.tailPoint(3, E.CH_FREQ); // voice 1's freq tail (reads slot 3)
	DOWN(d, tx, ty);
	const [nx, ny] = S.ringPoint(6);
	DRAG(d, nx, ny);
	UP(d, nx, ny);
	assert.deepEqual(d.out, [], "no outlet at all: no select, no values");
	d.call("onidle", tx, ty);
	assert.deepEqual(d.out, [], "hover only on nodes");
	d.call("onclick", 80, 82, 1, 0, 0, 0, 0, 0); // empty centre: no deselect without rewire
	assert.deepEqual(d.out, []);
	DOWN(d, ...S.ringPoint(2));
	assert.deepEqual(d.out, [[2, "select", 3]]);
	d.call("paint");
	assert.ok(d.calls.includes("show_text"));
});

test("rewiring: drag a freq tail to another node - gen~ and the voices display during the drag, the twin once at mouse-up", async () => {
	const d = await netScope({ rewire: true });
	// voice 3 reads slot 5 (node 6); drag its freq tail to node 2 (slot 1)
	const [tx, ty] = N.tailPoint(5, E.CH_FREQ);
	DOWN(d, tx, ty);
	assert.deepEqual(d.out, [[2, "select", 3]], "the press selects the tail's voice");
	d.out.length = 0;
	DRAG(d, tx + 1, ty + 1); // inside the dead zone: nothing moves
	assert.deepEqual(d.out, []);
	const path = [4.6, 4, 3.2, 2.4, 1.3, 1];
	for (const p of path) DRAG(d, ...S.ringPoint(p, 30));
	const gen = outs(d).filter((m) => m[0] === 0);
	const disp = outs(d).filter((m) => m[0] === 2);
	assert.ok(gen.length >= 3, "values to gen~ during the drag");
	assert.ok(gen.every((m) => m[1] === "fr3" && typeof m[2] === "number"));
	assert.deepEqual(
		disp.map((m) => m.slice(1)),
		gen.map((m) => m.slice(1)),
		"the voices display gets the same values",
	);
	assert.equal(new Set(gen.map((m) => m[2])).size, gen.length, "each value once (snapped: one per node passed)");
	assert.equal(outs(d).filter((m) => m[0] === 1).length, 0, "no twin write during the drag");
	// an echo or automation of fr3 during the drag does not fight the gesture
	d.msg("fr3", 0.9);
	d.call("paint");
	const end = S.ringPoint(1, 30);
	UP(d, ...end);
	const twins = outs(d).filter((m) => m[0] === 1);
	const want = N.valueForPos(E.CH_FREQ, 1, 1, 0.504).value;
	assert.deepEqual(twins, [[1, "fr3", want]], "the twin once, with the value for node 2");
	near(E.freqRead(want, 1, 0.504), 1, 2e-3);
	assert.equal(gen[gen.length - 1][2], want);
	// the twin's echo changes nothing; a click without a drag writes nothing
	d.out.length = 0;
	d.msg("fr3", want);
	const [ax, ay] = N.tailPoint(3.6, E.CH_AMP);
	DOWN(d, ax, ay);
	UP(d, ax, ay);
	assert.deepEqual(d.out, [], "a press on voice 3's amp tail (it is selected) only re-selects: nothing out");
});

test("rewiring: amp tail to ∅ writes 1; Cmd = continuous; out of reach clips; empty space deselects", async () => {
	const d = await netScope({ rewire: true });
	// all amp tails share 3.6: with nothing selected the press grabs voice 1's; select voice 7 first
	DOWN(d, ...S.ringPoint(6));
	UP(d, ...S.ringPoint(6));
	d.out.length = 0;
	const [ax, ay] = N.tailPoint(3.6, E.CH_AMP);
	DOWN(d, ax, ay);
	DRAG(d, ...S.nullPoint());
	UP(d, ...S.nullPoint());
	assert.deepEqual(
		outs(d).filter((m) => m[0] === 1),
		[[1, "ar7", 1]],
	);
	// Cmd: continuous positions
	d.out.length = 0;
	const [fx, fy] = N.tailPoint(1, E.CH_FREQ); // voice 7 reads slot 1
	DOWN(d, fx, fy);
	DRAG(d, ...S.ringPoint(2.37, 30), 1);
	UP(d, ...S.ringPoint(2.37, 30), 1);
	const [tw] = outs(d).filter((m) => m[0] === 1);
	assert.equal(tw[1], "fr7");
	near(E.freqRead(Number(tw[2]), 1, 0.504), 2.37, 0.011);
	// empty space deselects
	d.out.length = 0;
	d.call("onclick", 80, 82, 1, 0, 0, 0, 0, 0);
	assert.deepEqual(d.out, [[2, "select", 0]]);
	// a factor below 1: ∅ is out of reach, the value stops at 1
	const e = await netScope({ rewire: true, factor: 0.6 });
	const reach = N.posReach(E.CH_FREQ, 0.6, 0.504);
	const [gx, gy] = N.tailPoint(3, E.CH_FREQ); // voice 1 (slot 3); the engine read sits there
	DOWN(e, gx, gy);
	DRAG(e, ...S.nullPoint());
	e.call("paint"); // the reachable arc and the clipped footer draw
	UP(e, ...S.nullPoint());
	assert.deepEqual(
		outs(e).filter((m) => m[0] === 1),
		[[1, "fr1", 1]],
	);
	assert.ok(reach < 8);
});

test("rewiring: hover shows the voice a press would grab; DSP off draws from the values", async () => {
	const d = await netScope({ rewire: true });
	const [tx, ty] = N.tailPoint(6, E.CH_FREQ); // voice 4 reads slot 6
	d.call("onidle", tx, ty);
	assert.deepEqual(d.out, [[2, "hover", 4]]);
	d.call("onidleout");
	// DSP off (no buffers): tails from the parameter values, Read Curve and factor 1
	const e = await netScope({ rewire: true, state: false });
	const p = E.freqRead(0.5, 1, 0.504);
	const [ex, ey] = N.tailPoint(p, E.CH_FREQ);
	DOWN(e, ex, ey);
	DRAG(e, ...S.ringPoint(7, 30));
	UP(e, ...S.ringPoint(7, 30));
	const tw = outs(e).filter((m) => m[0] === 1);
	assert.equal(tw.length, 1);
	assert.equal(tw[0][1], "fr1");
	near(E.freqRead(Number(tw[0][2]), 1, 0.504), 7, 2e-3);
});

test("frame gates: a static network repaints nothing (rewire on or off); a pending tail ends with one redraw", async () => {
	for (const rewire of [false, true]) {
		const d = await netScope({ rewire });
		d.tick();
		let mark = d.calls.length;
		for (let i = 0; i < 10; i++) {
			d.advance(67);
			d.tick();
		}
		assert.equal(d.calls.slice(mark).filter((c) => c === "redraw").length, 0, `static network, rewire ${rewire}`);
		if (!rewire) continue;
		// after a rewiring drag the tail waits at its target while the engine's smoother gets there
		const [tx, ty] = N.tailPoint(5, E.CH_FREQ); // voice 3
		DOWN(d, tx, ty);
		DRAG(d, ...S.ringPoint(1, 30));
		UP(d, ...S.ringPoint(1, 30));
		d.tick();
		mark = d.calls.length;
		for (let i = 0; i < 5; i++) {
			d.advance(67);
			d.tick(); // the engine still reads 5: the drawn tail stays at 1, nothing changes
		}
		assert.equal(d.calls.slice(mark).filter((c) => c === "redraw").length, 0, "pending: no redraw while waiting");
		d.advance(400); // past PENDING_MS: back to the engine's read
		d.tick();
		assert.equal(d.calls.slice(mark).filter((c) => c === "redraw").length, 1, "one redraw when the pending tail ends");
		mark = d.calls.length;
		for (let i = 0; i < 5; i++) {
			d.advance(67);
			d.tick();
		}
		assert.equal(d.calls.slice(mark).filter((c) => c === "redraw").length, 0, "static again");
		// one paint stays batched
		d.call("select", 2);
		mark = d.calls.length;
		d.call("paint");
		const ops = d.calls.slice(mark).filter((c) => c === "fill" || c === "stroke").length;
		assert.ok(ops <= 30, `fills + strokes per net paint: ${ops}`);
	}
});
