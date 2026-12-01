// Unit tests of guest_model.ts, the laws of the variant tg D "Guest" (docs/variant-d.md): the 64-frame
// state buffer of gen/tg_d.genexpr, where a read head is drawn, the "In" zone line, D's bar geometry.
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { build } from "esbuild";

import * as E from "../src/engine_model.ts";
import * as G from "../src/guest_model.ts";
import * as V from "../src/voices_model.ts";

const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test("decodeGuest: A's 48 frames plus the guest frames; positions with Listen beyond 8", () => {
	const a = new Array<number>(64).fill(0);
	for (let v = 0; v < 8; v++) {
		a[16 + v] = 3 + v; // freq read + Listen: 3 .. 10
		a[24 + v] = 9.5 + v; // amp read + Listen: 9.5 .. 16.5
		a[48 + v] = (v - 4) / 4; // guest slots -1 .. 0.75
	}
	a[32] = a[33] = a[34] = a[35] = 1;
	a[56] = 6.5;
	a[57] = 0.4;
	a[58] = 0.25;
	a[59] = 0.5;
	const s = G.decodeGuest(a);
	near(s.rf[7], 10);
	near(s.ra[7], 16.5);
	near(s.base.frx[7], 8); // A's decoder clips at 8: D uses rf / ra
	near(s.guest[0], -1);
	near(s.guest[7], 0.75);
	near(s.listen, 6.5);
	near(s.follow, 0.4);
	near(s.blend, 0.25);
	near(s.mix, 0.5);
	assert.equal(s.base.live, true);
});

test("decodeGuest: short, empty or garbage input gives zeros and clamps", () => {
	const e = G.decodeGuest(null);
	assert.equal(e.listen, 0);
	const s = G.decodeGuest([NaN, Infinity]);
	near(s.rf[0], 0);
	const b = new Array<number>(64).fill(0);
	b[48] = 7;
	b[56] = 99;
	b[16] = -3;
	const c = G.decodeGuest(b);
	near(c.guest[0], 1);
	near(c.listen, 8);
	near(c.rf[0], 0);
	// A's 48-frame buffer (no guest frames) reads as Listen 0
	near(G.decodeGuest(new Array<number>(48).fill(0.5)).listen, 0);
});

test("headPlace: table band below slot 8 (A's law), the In band from 8 to 16, parked beyond", () => {
	for (const p of [0, 2.5, 7.4]) {
		const h = G.headPlace(p);
		assert.equal(h.row, "table");
		near(h.x, V.headX(p));
	}
	assert.deepEqual(G.headPlace(7.8), { row: "table", x: V.HEAD_EDGE });
	const g = G.headPlace(10.5);
	assert.equal(g.row, "in");
	near(g.x, V.HEAD_X0 + 2.5 * V.PITCH); // the guest slot under voice 3 .. 4
	assert.deepEqual(G.headPlace(15.7), { row: "in", x: V.HEAD_EDGE });
	assert.equal(G.headPlace(16).row, "parked");
	assert.equal(G.headPlace(40).row, "parked");
	assert.equal(G.headPlace(NaN).row, "table");
});

test("inZone: the bar value where read + Listen reaches slot 8, Freq and Amp pages only", () => {
	const alt = 0.504;
	assert.equal(G.inZone(E.CH_FREQ, 1, alt, 0), null);
	assert.equal(G.inZone(E.CH_FM, 1, alt, 4), null);
	assert.equal(G.inZone(E.CH_BAND, 1, alt, 4), null);
	assert.equal(G.inZone(E.CH_FREQ, 1, alt, 8), null); // every bar reads the input
	for (const L of [0.5, 2.8, 5, 7.5]) {
		const v = G.inZone(E.CH_FREQ, 1, alt, L);
		assert.ok(v !== null && v > 0 && v < 1, `Listen ${L}: ${v}`);
		near(E.freqRead(v!, 1, alt) + L, 8, 1e-6);
		const va = G.inZone(E.CH_AMP, 1, alt, L);
		assert.ok(va !== null);
		near(E.ampRead(va!, 1, alt) + L, 8, 1e-6);
	}
	// more Listen: the line moves down (more bars read the input)
	assert.ok(G.inZone(E.CH_FREQ, 1, alt, 5)! < G.inZone(E.CH_FREQ, 1, alt, 1)!);
	// the X/Y factor scales it like A's zone lines
	near(G.inZone(E.CH_FREQ, 1.25, alt, 3)!, G.inZone(E.CH_FREQ, 1, alt, 3)! / 1.25);
});

test("D's bars: 62 px, gestures mapped onto A's geometry give the same values", () => {
	near(G.dBarTop(0), G.DBAR_Y + G.DBAR_H);
	near(G.dBarTop(1), G.DBAR_Y + 1);
	for (const v of [0, 0.25, 0.5, 1]) near(V.valueAt(G.toModelY(G.dBarTop(v))), v, 1e-9);
	assert.ok(G.dInBars(G.DBAR_Y - 3, V.H));
	assert.ok(!G.dInBars(G.IN_Y, V.H));
	assert.ok(G.IN_Y >= G.D_AB_Y + G.D_BAND_H && G.IN_Y + G.IN_H <= G.DBAR_Y);
	assert.equal(G.DBAR_Y + G.DBAR_H, V.BAR_Y + V.BAR_H); // the bars end where A's end
});

test("topNode: the NET view's top node is the input once Listen has faded the guest slots in", () => {
	assert.deepEqual(G.topNode(0, [1, 1]), { label: "null", level: 0 });
	assert.deepEqual(G.topNode(0.49, [1]), { label: "null", level: 0 });
	const t = G.topNode(3, [0.5, -0.5, 1, 0]);
	assert.equal(t.label, "in");
	near(t.level, 0.5);
	near(G.topNode(8, []).level, 0);
});

// ---- the two D display entries, bundled as tools/js-build.mjs does and run in a vm with mocks ----

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..", "src");

async function loadEntry(entry: string, w: number, h: number, state: number[]) {
	const r = await build({ entryPoints: [join(srcDir, entry)], bundle: true, format: "cjs", platform: "neutral",
		target: "es2020", treeShaking: false, write: false, logLevel: "silent" });
	const calls: string[] = [];
	const out: unknown[][] = [];
	const mg = new Proxy({ size: [w, h], relative_coords: 0, autofill: 0 } as Record<string, unknown>, {
		get(t, p: string) {
			if (p in t) return t[p];
			return (...a: unknown[]) => {
				for (const x of a) if (typeof x === "number" && !Number.isFinite(x)) throw new Error(`mgraphics.${p}: non-finite`);
				calls.push(p);
				return p === "text_measure" ? [String(a[0]).length * 5, 10] : undefined;
			};
		},
		set(t, p: string, v) { t[p] = v; return true; },
	});
	const ctx = vm.createContext({
		mgraphics: mg, outlet: (...m: unknown[]) => out.push(m), post() {}, messagename: "", inlets: 0, outlets: 0, Date,
		max: { getcolor: () => [0.5, 0.5, 0.5, 1] },
		Buffer: class { peek(_c: number, f: number, n: number) { return Array.from({ length: n }, (_, i) => state[f + i] ?? 0); } },
		Task: class { fn: () => void; running = false; interval = 0; constructor(fn: () => void) { this.fn = fn; } repeat() { this.running = true; } cancel() {} },
	});
	vm.runInContext(r.outputFiles[0].text, ctx);
	return { ctx: ctx as Record<string, (...a: unknown[]) => unknown>, calls, out };
}

function guestState(listen: number): number[] {
	const a = new Array<number>(64).fill(0);
	for (let v = 0; v < 8; v++) {
		a[16 + v] = 2 + v * 0.7 + listen;
		a[24 + v] = 1 + v * 0.9 + listen;
		a[48 + v] = Math.sin(v) * Math.min(listen, 1);
	}
	a[32] = a[33] = a[34] = a[35] = 1;
	a[56] = listen;
	return a;
}

test("tg_d_voices: paints with Listen 0 / 4 / 8 on every page; a drag on D's bars writes A's values", async () => {
	for (const L of [0, 4, 8]) {
		const d = await loadEntry("tg_d_voices.ts", 288, 94, guestState(L));
		d.ctx.buffers("st");
		for (let c = 0; c < 4; c++) {
			d.ctx.channel(c);
			d.ctx.paint();
		}
		assert.ok(d.calls.includes("fill"));
	}
	const d = await loadEntry("tg_d_voices.ts", 288, 94, guestState(2.8));
	d.ctx.buffers("st");
	d.ctx.channel(1);
	d.out.length = 0;
	d.ctx.onclick(36 * 2 + 10, G.dBarTop(0.75), 1, 0, 0); // press on column 3 at bar value 0.75
	d.ctx.ondrag(36 * 2 + 10, G.dBarTop(0.25), 1);
	d.ctx.ondrag(36 * 2 + 10, G.dBarTop(0.25), 0); // mouse-up
	const o0 = d.out.filter((m) => m[0] === 0 && m[1] === "fr3").map((m) => Number(m[2]));
	const o1 = d.out.filter((m) => m[0] === 1);
	near(o0[0], 0.75, 0.02);
	near(o0[o0.length - 1], 0.25, 0.02);
	assert.equal(o1.length, 1);
	assert.equal(o1[0][1], "fr3");
	near(Number(o1[0][2]), 0.25, 0.02);
	// a press in the In band only selects (no edit)
	d.out.length = 0;
	d.ctx.onclick(36 * 4 + 10, G.IN_Y + 1, 1, 0, 0);
	assert.ok(!d.out.some((m) => m[0] === 0 || m[0] === 1));
});

test("tg_d_scope: paints both views with Listen 0 and 8 (the top node: ∅, then In)", async () => {
	for (const L of [0, 8]) {
		const d = await loadEntry("tg_d_scope.ts", 160, 157, guestState(L));
		d.ctx.buffers("st", "sc");
		for (const v of [0, 1]) {
			d.ctx.view(v);
			d.ctx.paint();
		}
		d.ctx.hover(3);
		d.ctx.paint();
		assert.ok(d.calls.includes("fill"));
	}
});

test("redraw keys: the In band, heads changing band and Listen change D's keys; a static state does not", async () => {
	const { FrameKey } = await import("../src/frame_model.ts");
	const k = new FrameKey(G.GUEST_VOICES_KEY_SIZE);
	const a = G.decodeGuest(guestState(2.8));
	G.guestVoicesKey(k, a, 1);
	assert.equal(k.commit(), true);
	G.guestVoicesKey(k, a, 1);
	assert.equal(k.commit(), false);
	a.guest[3] = 0.5; // only the In band changed
	G.guestVoicesKey(k, a, 1);
	assert.equal(k.commit(), true);
	a.rf[0] = 7.9; // a head moves from the edge of the table band ...
	G.guestVoicesKey(k, a, 1);
	k.commit();
	a.rf[0] = 8.1; // ... into the In band (A's key would see the same edge x)
	G.guestVoicesKey(k, a, 1);
	assert.equal(k.commit(), true);
	a.listen = 3.5; // the In zone line moves
	G.guestVoicesKey(k, a, 1);
	assert.equal(k.commit(), true);
	const s = new FrameKey(G.GUEST_SCOPE_KEY_EXTRA);
	const b = G.decodeGuest(guestState(0));
	G.guestScopeKey(s, b);
	s.commit();
	b.listen = 2;
	G.guestScopeKey(s, b);
	assert.equal(s.commit(), true); // ∅ -> In
	// decodeGuestInto reuses the state and matches decodeGuest
	const c = G.emptyGuest();
	const d = G.decodeGuestInto(guestState(4), c);
	assert.equal(d, c);
	assert.deepEqual(d.rf, G.decodeGuest(guestState(4)).rf);
});

test("tg_d_voices / tg_d_scope: a tick repaints only on a change, also when only the guest slots change", async () => {
	for (const [entry, w, h] of [["tg_d_voices.ts", 288, 94], ["tg_d_scope.ts", 160, 157]] as [string, number, number][]) {
		const state = guestState(2.8);
		const d = await loadEntry(entry, w, h, state);
		d.ctx.buffers("st", "");
		// no frame-rate gate here (displays round 3: engine-driven redraws are limited to 10 fps; the ticks
		// below follow each other without time passing)
		(d.ctx as unknown as { fps: (v: number) => void }).fps(60);
		if (entry === "tg_d_scope.ts") d.ctx.view(1);
		const ticks = () => {
			d.calls.length = 0;
			(d.ctx as unknown as { tick: () => void }).tick();
			return d.calls.filter((c) => c === "redraw").length;
		};
		ticks();
		assert.equal(ticks(), 0, `${entry}: a static state repaints`);
		for (let v = 0; v < 8; v++) state[48 + v] = -state[48 + v] || 0.9; // the guest slots change
		assert.equal(ticks(), 1, `${entry}: a guest change does not repaint`);
		assert.equal(ticks(), 0);
	}
});
