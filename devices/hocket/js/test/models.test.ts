// Unit tests of tg's pure display modules: the engine laws and buffers (engine_model.ts), the voices
// display's geometry and edit maths (voices_model.ts), the scope's geometry and hit-testing
// (scope_model.ts) and the painter kit (kit.ts).
import assert from "node:assert/strict";
import { test } from "node:test";

import * as E from "../src/engine_model.ts";
import { FrameKey } from "../src/frame_model.ts";
import * as K from "../src/kit.ts";
import * as S from "../src/scope_model.ts";
import * as V from "../src/voices_model.ts";

const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

// ---- engine_model -------------------------------------------------------------------------------

test("laws match tg.genexpr: corr, corr2, FM / Band pitch, read positions", () => {
	near(E.corr(1, 0.3), 1);
	near(E.corr(0, 0.3), 0);
	near(E.corr(-0.5, 0), 0); // clipped at 0
	near(E.corr(0.5, 0), 0.0625);
	near(E.corr(0.5, 1), Math.pow(0.5, 0.25));
	near(E.corr2(0.5, 0), Math.pow(0.5, 0.25));
	near(E.freqRead(1, 1, 0.504), 8);
	near(E.ampRead(1, 1, 0.504), 8);
	near(E.bandHz((E.P20 + 80) / 216, 1), 20, 1e-9);
	near(E.fmHz(1, 1, 0.504), E.hzOfPitch(136)); // 216 - 80
	near(E.fmHz(10, 1, 1), E.hzOfPitch(250)); // the 250 cap
});

test("zone lines: 20 Hz on FM and Band, read 7 on Freq and Amp, moving with the factor", () => {
	const [fm] = E.zoneLines(E.CH_FM, 1, 0.504, 0.504);
	near(E.fmHz(fm.value, 1, 0.504), 20, 1e-6);
	assert.equal(fm.mark, "20 Hz");
	const [fr] = E.zoneLines(E.CH_FREQ, 1, 0.504, 0.3);
	near(E.freqRead(fr.value, 1, 0.3), 7, 1e-6);
	assert.equal(fr.mark, "null");
	const [ar] = E.zoneLines(E.CH_AMP, 1, 0.504, 0.3);
	near(E.ampRead(ar.value, 1, 0.3), 7, 1e-6);
	const [bd] = E.zoneLines(E.CH_BAND, 1, 0.5, 0.5);
	near(E.bandHz(bd.value, 1), 20, 1e-6);
	// a factor of 1.25 moves the line down by 1 / 1.25
	const [fm2] = E.zoneLines(E.CH_FM, 1.25, 0.504, 0.504);
	near(fm2.value, fm.value / 1.25, 1e-9);
	// a line outside the bars is not drawn; factor 0 counts as 1
	assert.deepEqual(E.zoneLines(E.CH_FREQ, 0.5, 0.5, 0.5), []);
	near(E.zoneLines(E.CH_FM, 0, 0.504, 0.504)[0].value, fm.value);
});

test("beyond audio: only on the FM page with a factor above 1", () => {
	assert.equal(E.beyondAudio(E.CH_FM, 1), null);
	assert.equal(E.beyondAudio(E.CH_FREQ, 1.5), null);
	const b = E.beyondAudio(E.CH_FM, 1.25)!;
	near(b.lo, 0.8);
	assert.equal(b.hi, 1);
});

test("state buffer decoding: layout of gui.md §4, clipping, factor fallback", () => {
	const a = new Array<number>(48).fill(0);
	for (let v = 0; v < 8; v++) {
		a[E.ST_OSC + v] = v / 10;
		a[E.ST_SLOT + v] = -v / 10;
		a[E.ST_FRX + v] = v;
		a[E.ST_ARX + v] = 8 - v;
		a[E.ST_RESET + v] = 100 + v;
	}
	a[E.ST_XYF] = 1.2; // engine order: Freq
	a[E.ST_XYF + 1] = 0.9; // Amp
	a[E.ST_D] = 16;
	a[E.ST_BPM] = 120;
	a[E.ST_PLAY] = 1;
	a[E.ST_RING] = 2050.7;
	a[E.ST_OSC] = 5; // clipped
	a[E.ST_FRX + 1] = Number.NaN; // non-finite -> 0
	const s = E.decodeState(a);
	assert.equal(s.osc[0], 1);
	near(s.osc[3], 0.3);
	near(s.slot[2], -0.2);
	assert.equal(s.frx[1], 0);
	assert.equal(s.arx[0], 8);
	assert.deepEqual(s.xyf, [1, 1.2, 0.9, 1]); // face order FM, Freq, Amp, Band
	assert.equal(s.d, 16);
	assert.equal(s.bpm, 120);
	assert.equal(s.playing, true);
	assert.equal(s.resets[7], 107);
	assert.equal(s.ring, 2);
	assert.equal(s.live, true);
	const z = E.decodeState(new Array<number>(48).fill(0));
	assert.equal(z.live, false);
	assert.deepEqual(z.xyf, [1, 1, 1, 1]);
	assert.equal(E.decodeState(null).ring, 0);
	assert.equal(E.decodeState([0.5]).osc[0], 0.5); // short input
});

test("reset counters: changes flash, the first read does not", () => {
	assert.deepEqual(E.changedResets(null, [1, 2, 3, 4, 5, 6, 7, 8]), []);
	assert.deepEqual(E.changedResets([0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0, 0, 2]), [1, 7]);
});

test("ring spans: newest frames before the write index, oldest first, split at the wrap", () => {
	assert.deepEqual(E.ringSpans(1000, 512), [{ start: 488, n: 512 }]);
	assert.deepEqual(E.ringSpans(100, 512), [
		{ start: 2048 - 412, n: 412 },
		{ start: 0, n: 100 },
	]);
	assert.deepEqual(E.ringSpans(0, 16), [{ start: 2032, n: 16 }]);
	assert.deepEqual(E.ringSpans(5, 0), []);
	const total = E.ringSpans(7, 5000).reduce((s, x) => s + x.n, 0);
	assert.equal(total, 2048);
});

test("ring dots: voice = absolute frame mod 8, ages 0 .. 1, non-finite skipped", () => {
	const d = E.ringDots([0.1, 0.2, Number.NaN, 2], [0, -0.5, 0, -3], 2045);
	assert.deepEqual(
		d.map((x) => x.voice),
		[5, 6, 0],
	);
	assert.equal(d[0].age, 0);
	assert.equal(d[2].age, 1);
	assert.equal(d[2].x, 1); // clipped
	assert.equal(d[2].y, -1);
});

test("parameter names", () => {
	assert.equal(E.paramName(0, 0), "fm1");
	assert.equal(E.paramName(3, 7), "bd8");
	assert.deepEqual(E.parseParamName("ar3"), { ch: 2, v: 2 });
	assert.deepEqual(E.parseParamName("lvl8"), { lvl: 7 });
	assert.equal(E.parseParamName("fm9"), null);
	assert.equal(E.parseParamName("power"), null);
});

test("footer text: longest form that fits, then shortened with …", () => {
	const u = { voice: 2, fm: 39.21, frx: 3.81, arx: 3.46, band: 1234, level: 0.8 };
	const m = (s: string): number => s.length * 4;
	assert.equal(E.footerText(u, 1000, m), "3 · 39.2 Hz · reads 3.8 / 3.5 · 1.2 kHz · L 0.80");
	assert.equal(E.footerText(u, 42 * 4, m), "3 · 39.2 Hz · 3.8 / 3.5 · 1.2 kHz · L 0.80");
	assert.equal(E.footerText(u, 33 * 4, m), "3 · 39.2 Hz · 3.8 / 3.5 · 1.2 kHz");
	const cut = E.footerText(u, 20 * 4, m);
	assert.ok(cut.endsWith("…") && m(cut) <= 80, cut);
	assert.equal(E.factorText(1.123), "×1.12");
	assert.equal(E.hzShort(0.4211), "0.42 Hz");
});

// ---- voices_model -------------------------------------------------------------------------------

test("voices geometry: columns, bars, heads (gui.md §4.1)", () => {
	assert.equal(V.colX(7) + V.COL_W, V.W - 2);
	assert.equal(V.columnAt(0), 0);
	assert.equal(V.columnAt(35), 0); // the gap belongs to the left column
	assert.equal(V.columnAt(36), 1);
	assert.equal(V.columnAt(287), 7);
	assert.equal(V.columnAt(-5), 0);
	assert.equal(V.columnAt(400), 7);
	assert.equal(V.hoverAt(10, -1), -1);
	assert.equal(V.hoverAt(100, 50), 2);
	assert.equal(V.BAR_Y + V.BAR_H, 92); // face y 99 = bottom of the 68-px bars (31-98)
	near(V.valueAt(V.barTop(0.37)), 0.37);
	assert.equal(V.valueAt(0), 1);
	assert.equal(V.valueAt(200), 0);
	assert.equal(V.headX(0), 17); // face 65
	assert.equal(V.headX(3.5), 17 + 3.5 * 36);
	assert.equal(V.headX(7.6), 287); // face 335
	assert.equal(V.headX(8), 287);
	assert.equal(V.headParked(8), true);
	assert.equal(V.headParked(7.99), false);
	assert.equal(V.inBars(20), false);
	assert.equal(V.inBars(22), true);
});

test("fold law: v = 1 - |((v0 + d) mod 2) - 1|", () => {
	near(V.fold(0.5), 0.5);
	near(V.fold(1.2), 0.8);
	near(V.fold(-0.2), 0.2);
	near(V.fold(2.3), 0.3);
	near(V.fold(-1.3), 0.7);
	near(V.fold(1), 1);
	near(V.fold(0), 0);
	assert.equal(V.fold(Number.NaN), 0);
});

test("draw segment: across columns, interpolated at the column centres", () => {
	const v0 = new Array<number>(8).fill(0);
	const out = V.drawSegment(v0, 17, 0, 17 + 4 * 36, 1);
	assert.deepEqual(
		out.map((x) => Math.round(x * 100) / 100),
		[0, 0.25, 0.5, 0.75, 1, 0, 0, 0],
	);
	assert.deepEqual(v0, new Array<number>(8).fill(0)); // input untouched
	const back = V.drawSegment(v0, 17 + 2 * 36, 0.2, 17, 0.6);
	near(back[0], 0.6);
	near(back[2], 0.2);
	assert.equal(V.drawSegment(v0, 50, 0, 60, 1.5)[1], 1); // clipped
});

test("Draw mode: freehand, Shift line from the press point, Cmd fine", () => {
	const base = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
	// freehand: the press sets the bar under it
	const yTop = V.barTop(0.9);
	let r = V.startGesture(V.MODE_DRAW, base, 17, yTop, false, false);
	assert.equal(r.g.kind, "free");
	near(r.vals[0], 0.9);
	let cur = V.dragGesture(r.g, r.vals, 17 + 2 * 36, V.barTop(0.1));
	near(cur[1], 0.5, 1e-9); // midway between 0.9 and 0.1
	near(cur[2], 0.1);
	assert.equal(cur[3], 0.5);
	// Shift: a straight line from the press point, recomputed from the press values on each move
	r = V.startGesture(V.MODE_DRAW, base, 17, V.barTop(0), true, false);
	assert.equal(r.g.kind, "line");
	cur = V.dragGesture(r.g, r.vals, 17 + 4 * 36, V.barTop(1));
	cur = V.dragGesture(r.g, cur, 17 + 2 * 36, V.barTop(1));
	near(cur[2], 1);
	near(cur[1], 0.5);
	assert.equal(cur[4], 0.5); // back to the press value after the line got shorter
	// Cmd: one bar, x 0.1
	r = V.startGesture(V.MODE_DRAW, base, 100, 50, false, true);
	assert.equal(r.g.kind, "fine");
	assert.deepEqual(r.vals, base); // a fine press changes nothing
	cur = V.dragGesture(r.g, r.vals, 300, 50 - (V.BAR_H - 1));
	near(cur[2], 0.6);
	assert.equal(cur[3], 0.5);
});

test("Morph and Rand: delta from the press, folded at the edges", () => {
	const base = [0.1, 0.5, 0.9, 0.95, 0, 1, 0.3, 0.7];
	let r = V.startGesture(V.MODE_MORPH, base, 100, 50, false, false);
	assert.deepEqual(r.vals, base);
	const up = V.dragGesture(r.g, r.vals, 100, 50 - 0.2 * (V.BAR_H - 1));
	const want = base.map((v) => V.fold(v + 0.2));
	up.forEach((v, k) => near(v, want[k]));
	near(up[2], 0.9); // 1.1 folds back to 0.9
	near(up[5], 0.8);
	// Rand: the pressed bar moves by the delta, the others by w_k delta
	const seq = [0.0, 1.0, 0.75, 0.25, 0.5, 0.5, 0.5];
	let i = 0;
	r = V.startGesture(V.MODE_RAND, base, 17 + 36, 50, false, false, () => seq[i++]);
	assert.equal(r.g.w[1], 1);
	assert.deepEqual(r.g.w, [-1, 1, 1, 0.5, -0.5, 0, 0, 0]);
	const rr = V.dragGesture(r.g, r.vals, 0, 50 - 0.1 * (V.BAR_H - 1));
	near(rr[0], 0); // 0.1 - 0.1
	near(rr[1], 0.6);
	near(rr[3], 0.95 + 0.05);
	near(rr[4], V.fold(0 - 0.05)); // folds to 0.05
	near(rr[5], 1);
});

test("changed() and hatch segments", () => {
	assert.deepEqual(V.changed([0, 0.5, 1], [0, 0.6, 1]), [1]);
	const segs = V.hatchSegments(0, 10, 20, 8, 4);
	assert.ok(segs.length > 0);
	for (const [x0, y0, x1, y1] of segs) {
		for (const [x, y] of [
			[x0, y0],
			[x1, y1],
		]) {
			assert.ok(x >= 0 && x <= 20 && y >= 10 - 1e-9 && y <= 18 + 1e-9, `${x},${y}`);
		}
		near(x1 - x0, y0 - y1); // 45°
	}
	assert.deepEqual(V.hatchSegments(0, 0, 0, 5), []);
});

// ---- scope_model --------------------------------------------------------------------------------

test("scope geometry: square, crosshair, pad mapping", () => {
	assert.deepEqual(S.SQUARE, { x: 15, y: 16, w: 130, h: 130 }); // face 395 22 130 130
	assert.deepEqual(S.scopePoint(-1, 1), [15, 16]);
	assert.deepEqual(S.scopePoint(1, -1), [145, 146]);
	assert.deepEqual(S.crossPoint(0, 0), [15, 146]);
	assert.deepEqual(S.crossPoint(0.7, 0.7), [145, 16]);
	const [mx, my] = S.macroAt(...S.crossPoint(0.2, 0.5));
	near(mx, 0.2, 1e-5);
	near(my, 0.5, 1e-5);
	assert.deepEqual(S.macroAt(-100, 500), [0, 0]);
	assert.deepEqual(S.macroAt(500, -100), [0.7, 0.7]);
});

test("scope header hits; Center only in the scope view", () => {
	assert.equal(S.headerHit(10, 8, S.VIEW_SCOPE), "scope");
	assert.equal(S.headerHit(50, 8, S.VIEW_NET), "net");
	assert.equal(S.headerHit(130, 8, S.VIEW_SCOPE), "center");
	assert.equal(S.headerHit(130, 8, S.VIEW_NET), null);
	assert.equal(S.headerHit(80, 80, S.VIEW_SCOPE), null);
});

test("network: ring angles, node hit-testing, arrows", () => {
	const [ex, ey] = S.ringPoint(8);
	near(ex, S.NET_CX, 1e-9);
	near(ey, S.NET_CY - S.NET_R, 1e-9); // the empty slot at the top
	assert.deepEqual(S.nullPoint(), [S.NET_CX, S.NET_CY - S.NET_R]);
	for (let k = 0; k < 8; k++) {
		const [x, y] = S.ringPoint(k);
		assert.equal(S.nodeAt(x + 3, y - 2), k);
	}
	assert.equal(S.nodeAt(S.NET_CX, S.NET_CY), -1);
	const a = S.arrowPath(3.5, 0);
	assert.equal(a.length, 25);
	const [sx, sy] = S.ringPoint(3.5);
	near(a[0][0], sx);
	near(a[0][1], sy);
	const [tx, ty] = S.ringPoint(0, S.NET_R - 8);
	near(a[24][0], tx);
	near(a[24][1], ty);
	assert.equal(S.dashes(a).length, 12);
	assert.equal(S.ageBucket(1), S.AGE_BUCKETS - 1);
	assert.equal(S.ageBucket(0), 0);
	near(S.dotLevel(1), 0.85);
});

// ---- kit ----------------------------------------------------------------------------------------

test("kit: sync items, flash signature, theme palette, edit icons", () => {
	assert.deepEqual(K.syncItem("Man C"), ["C", true]);
	assert.deepEqual(K.syncItem("Man F♯"), ["F♯", true]);
	assert.deepEqual(K.syncItem("1/32T"), ["1/32T", false]);
	assert.equal(K.flashOf([1, 0, 1, 1]), 1);
	assert.equal(K.flashOf([1, 0, 1, 0]), 0);
	assert.equal(K.flashOf([0.9, 0.5, 0.2, 1]), 0); // a theme colour never flashes
	assert.equal(K.flashOf(null), 0);
	const dark = K.themePalette((id) => (id === "live_control_fg" ? [0.8, 0.8, 0.8, 1] : [0.1, 0.9, 0.3, 1]));
	assert.equal(dark.dark, true);
	assert.deepEqual(dark.accent, [0.1, 0.9, 0.3, 1]);
	const light = K.themePalette((id) => (id === "live_control_fg" ? [0.1, 0.1, 0.1, 1] : null));
	assert.equal(light.dark, false);
	assert.deepEqual(light.accent, K.palette(false).accent);
	assert.equal(K.themePalette(null).dark, true);
	for (const l of ["Draw", "Morph", "Rand"]) assert.ok(K.editIcon(l));
	assert.equal(K.editIcon("FM"), null);
	assert.equal(K.formatValue(2302.585, 2, "", null), "2.30 s");
	assert.equal(K.formatValue(-6, 4, "", null), "-6.0 dB");
	assert.equal(K.formatValue(0.35355, 1, "", null), "0.35");
	assert.equal(K.formatValue(3, 1, "", ["×8", "×4", "×2", "×1"]), "×1");
});

// ---- frame gating -------------------------------------------------------------------------------

test("FrameKey: changed only when a quantised value changes", () => {
	const k = new FrameKey(8);
	k.pushQ(0.5, 0.01);
	assert.equal(k.commit(), true); // first frame
	k.pushQ(0.5004, 0.01);
	assert.equal(k.commit(), false);
	k.pushQ(0.52, 0.01);
	assert.equal(k.commit(), true);
	k.pushQ(0.52, 0.01);
	k.push(1);
	assert.equal(k.commit(), true); // length changed
	k.pushQ(0.52, 0.01);
	k.push(1);
	assert.equal(k.commit(), false);
	k.invalidate();
	k.pushQ(0.52, 0.01);
	k.push(1);
	assert.equal(k.commit(), true);
	k.push(Number.NaN);
	k.push(1);
	assert.equal(k.commit(), true);
});

test("decodeStateInto reuses the object; voicesStateKey ignores sub-pixel changes", () => {
	const a = new Array<number>(48).fill(0);
	const s = E.emptyState();
	const osc = s.osc;
	E.decodeStateInto(a, s);
	assert.equal(s.osc, osc);
	const k = new FrameKey(V.VOICES_KEY_SIZE);
	V.voicesStateKey(k, s, 0);
	assert.equal(k.commit(), true);
	a[0] = 0.01; // 0.04 px
	a[16] = 0.001; // a head moves 0.04 px
	E.decodeStateInto(a, s);
	V.voicesStateKey(k, s, 0);
	assert.equal(k.commit(), false);
	a[0] = 0.5;
	E.decodeStateInto(a, s);
	V.voicesStateKey(k, s, 0);
	assert.equal(k.commit(), true);
});

test("ScopeDots: buckets by group and age, change detection to 0.5 px, no growth", () => {
	const d = new S.ScopeDots(64);
	const f = Array.from({ length: 40 }, (_, i) => Math.sin(i));
	const a = Array.from({ length: 40 }, (_, i) => Math.cos(i));
	assert.equal(d.fill(f.slice(0, 30), a.slice(0, 30), f.slice(30), a.slice(30), 8, 2), true);
	let total = 0;
	for (let l = 0; l < S.DOT_GROUPS * S.AGE_BUCKETS; l++) total += d.counts[l];
	assert.equal(total, 40);
	let focus = 0;
	for (let b = 0; b < S.AGE_BUCKETS; b++) focus += d.counts[S.AGE_BUCKETS + b];
	assert.equal(focus, 5); // frames 8 + i with i mod 8 = 2
	// the newest dot of the list: matches scopePoint
	const [x, y] = S.scopePoint(f[39], a[39]);
	const list = (39 % 8 === 2 ? 1 : 0) * S.AGE_BUCKETS + S.AGE_BUCKETS - 1;
	const j = (list * d.cap + d.counts[list] - 1) * 2;
	near(d.xy[j], x, 1e-4);
	near(d.xy[j + 1], y, 1e-4);
	assert.equal(d.fill(f, a, null, null, 8, 2), false); // same picture, other chunking
	assert.equal(d.fill(f, a, null, null, 8, 3), true); // focus changed
	const g = f.slice();
	g[5] += 0.001; // 0.07 px
	assert.equal(d.fill(g, a, null, null, 8, 3), false);
	g[5] += 0.05;
	assert.equal(d.fill(g, a, null, null, 8, 3), true);
	assert.equal(d.fill([Number.NaN], [0], null, null, 0, -1), true);
});
