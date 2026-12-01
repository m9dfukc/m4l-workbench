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
	assert.equal(V.BAR_Y + V.BAR_H, 92); // face y 99 = bottom of the bars
	// r2c: one 5-px band (face y 20-24), 2-px gaps, bars 72 px (face y 27-98)
	assert.equal(V.FB_Y, 13);
	assert.equal(V.BAND_H, 5);
	assert.equal(V.FB_Y - (V.OSC_Y + V.OSC_H), 2);
	assert.equal(V.BAR_Y - (V.FB_Y + V.BAND_H), 2);
	assert.equal(V.BAR_H, 72);
	assert.equal(V.HEAD_SPLIT, 3);
	near(V.valueAt(V.barTop(0.37)), 0.37);
	assert.equal(V.valueAt(0), 1);
	assert.equal(V.valueAt(200), 0);
	assert.equal(V.headX(0), 17); // face 65
	assert.equal(V.headX(3.5), 17 + 3.5 * 36);
	assert.equal(V.headX(7.6), 287); // face 335
	assert.equal(V.headX(8), 287);
	assert.equal(V.headParked(8), true);
	assert.equal(V.headParked(7.99), false);
	assert.equal(V.inBars(16), false); // the band's last row and the bars' 3-px margin start at 17
	assert.equal(V.inBars(17), true);
});

test("one table band: both reads' heads, split where they share a column, focus 2 px, parked dimmed", () => {
	const rest = new Array<number>(8).fill(9); // parked heads out of the way (all at the edge)
	const cellsAt = (cells: V.HeadCell[], x: number) => cells.filter((c) => c.x === x);
	// a freq head alone, an amp head alone, both on one column
	const frx = [0, 2, 9, 9, 9, 9, 9, 9];
	const arx = [1, 2, 9, 9, 9, 9, 9, 9];
	let cells = V.headCells(frx, arx, -1);
	const x0 = V.headX(0);
	const x1 = V.headX(1);
	const x2 = V.headX(2);
	assert.deepEqual(cellsAt(cells, x0), [{ x: x0, y: V.FB_Y, w: 1, h: V.BAND_H, amp: false, kind: 0 }]);
	assert.deepEqual(cellsAt(cells, x1), [{ x: x1, y: V.FB_Y, w: 1, h: V.BAND_H, amp: true, kind: 0 }]);
	const both = cellsAt(cells, x2);
	assert.equal(both.length, 2);
	const f = both.find((c) => !c.amp)!;
	const a = both.find((c) => c.amp)!;
	assert.deepEqual([f.y, f.h], [V.FB_Y, 3]); // blue the upper 3 px
	assert.deepEqual([a.y, a.h], [V.FB_Y + 3, 2]); // pink the lower 2 px
	// every cell stays inside the band, never taller
	for (const c of cells) assert.ok(c.y >= V.FB_Y && c.y + c.h <= V.FB_Y + V.BAND_H && c.w === 1);
	// parked heads (p >= 8): kind 2 at the edge, one per role
	const edge = cellsAt(cells, V.HEAD_EDGE);
	assert.deepEqual(edge.map((c) => [c.amp, c.kind]).sort(), [[false, 2], [true, 2]]);
	// a focus voice: its heads 2 px (x - 1 and x) in full, the others dimmed
	cells = V.headCells(frx, rest.map((_, k) => (k === 1 ? 4 : 9)), 1);
	assert.deepEqual(cellsAt(cells, x2 - 1).map((c) => c.kind), [0]);
	assert.deepEqual(cellsAt(cells, x2).map((c) => c.kind), [0]);
	assert.deepEqual(cellsAt(cells, x0).map((c) => c.kind), [1]);
	// the strongest kind wins on a shared column (full over dimmed)
	cells = V.headCells([3, 3, 9, 9, 9, 9, 9, 9], rest, 0);
	const x3 = V.headX(3);
	assert.deepEqual(cellsAt(cells, x3).map((c) => c.kind), [0]);
});

test("dice: Value and Level uniform over 0 .. 1; Sync (r4) among the 20 note values and Off, Man untouched", () => {
	assert.equal(V.SYNC_OFF, 20);
	assert.equal(V.SYNC_MAN, 21);
	assert.equal(V.parseSyncName("sync1"), 0);
	assert.equal(V.parseSyncName("sync8"), 7);
	assert.equal(V.parseSyncName("sync9"), -1);
	assert.equal(V.parseSyncName("lvl1"), -1);
	let lo = 1;
	let hi = 0;
	for (let i = 0; i < 200; i++) {
		const r = V.rollUnit();
		assert.equal(r.length, 8);
		for (const x of r) {
			assert.ok(x >= 0 && x <= 1);
			assert.equal(Math.round(x * 1e5) / 1e5, x);
			lo = Math.min(lo, x);
			hi = Math.max(hi, x);
		}
	}
	assert.ok(lo < 0.02 && hi > 0.98, "covers the range");
	assert.deepEqual(V.rollUnit(() => 0), new Array(8).fill(0));
	assert.deepEqual(V.rollUnit(() => 0.999999), new Array(8).fill(1));
	const cur = [0, 5, 13, 19, 20, 21, 20, 7];
	const seen = new Set<number>();
	let offs = 0;
	let n = 0;
	for (let i = 0; i < 2000; i++) {
		const r = V.rollSync(cur);
		assert.equal(r[5], 21); // Man stays
		assert.ok(r.some((s, k) => s !== cur[k]), "a roll always changes something");
		for (const k of [0, 1, 2, 3, 4, 6, 7]) {
			assert.ok(Number.isInteger(r[k]) && r[k] >= 0 && r[k] <= 20);
			seen.add(r[k]);
			offs += r[k] === 20 ? 1 : 0;
			n++;
		}
	}
	assert.equal(seen.size, 21, "every note value and Off can come up, Man never");
	const pOff = offs / n;
	assert.ok(Math.abs(pOff - 6 / V.SYNC_DIE_FACES) < 0.03, `Off about 6/26 (got ${pOff.toFixed(3)})`);
	// the faces: 0 .. 19 the note values, 20 .. 25 Off
	assert.deepEqual(V.rollSync(cur, () => 0), [0, 0, 0, 0, 0, 21, 0, 0]);
	assert.deepEqual(V.rollSync(cur, () => 0.999999), [20, 20, 20, 20, 20, 21, 20, 20]);
	assert.deepEqual(V.rollSync(cur, () => 19.5 / 26), [19, 19, 19, 19, 19, 21, 19, 19]);
	// every voice Off (the default): the die now rolls them too
	assert.ok(V.rollSync(new Array(8).fill(20)).some((s) => s !== 20));
	// a roll that would change nothing is rolled again; with a fixed rng that cannot change it, it gives up
	assert.deepEqual(V.rollSync(new Array(8).fill(20), () => 0.999999), new Array(8).fill(20));
	let calls = 0;
	const seq = () => (calls++ < 8 ? 0.999999 : 0); // first roll all Off (no change), the second all 1/32T
	assert.deepEqual(V.rollSync(new Array(8).fill(20), seq), new Array(8).fill(0));
	// all on Man: nothing to roll, the die is inactive
	assert.deepEqual(V.rollSync(new Array(8).fill(21)), new Array(8).fill(21));
	assert.equal(V.syncDieActive(new Array(8).fill(21)), false);
	assert.equal(V.syncDieActive([21, 21, 21, 21, 21, 21, 21, 20]), true);
	assert.equal(V.syncDieActive(new Array(8).fill(20)), true);
});

test("X/Y factor readout: the chip only when the factor is not 1.00 or bar 8 reaches into it", () => {
	const one = E.factorText(1);
	assert.equal(V.FACTOR_BASE, V.BAR_Y + 9); // face y 36
	assert.deepEqual([V.CHIP_Y0, V.CHIP_Y1], [V.BAR_Y + 1, V.BAR_Y + 12]); // face y 28 .. 38
	assert.equal(V.factorChip(one, one, 0.5), false); // quiet: nothing under the text
	assert.equal(V.factorChip(E.factorText(1.25), one, 0), true); // the hatch can be there
	assert.equal(V.factorChip(E.factorText(0.8), one, 0), true);
	assert.equal(V.factorChip(one, one, 1), true); // a tall bar 8 under the text
	// the border: bar 8's top just inside / outside the chip's bottom row
	const vIn = (V.BAR_Y + V.BAR_H - (V.CHIP_Y1 - 0.5)) / (V.BAR_H - 1);
	const vOut = (V.BAR_Y + V.BAR_H - V.CHIP_Y1) / (V.BAR_H - 1);
	assert.equal(V.factorChip(one, one, vIn), true);
	assert.equal(V.factorChip(one, one, vOut), false);
});

test("V10: the zone label never overlaps the readout or its line; the chip hides a line through it", () => {
	const one = E.factorText(1);
	const rb = V.readoutBox(20); // "×1.00" at 8 pt is about 20 px
	assert.deepEqual(rb, { x0: V.W - 25, y0: V.CHIP_Y0, x1: V.W, y1: V.CHIP_Y1 });
	const low = new Array<number>(8).fill(0.3);
	// the line through the readout's rows: chip (quiet otherwise)
	assert.equal(V.factorChip(one, one, 0.3, V.CHIP_Y0 + 0.5), true);
	assert.equal(V.factorChip(one, one, 0.3, V.CHIP_Y1 - 0.5), true);
	assert.equal(V.factorChip(one, one, 0.3, V.CHIP_Y1 + 0.5), false);
	assert.equal(V.factorChip(one, one, 0.3, V.CHIP_Y0 - 0.5), false);
	assert.equal(V.factorChip(one, one, 0.3, null), false);
	// the Live case (Freq page, default curve): the line near the top of the bars
	const yFreq = V.zoneY(E.zoneLines(E.CH_FREQ, 1, 0.504, 0.504)[0].value);
	assert.ok(yFreq < V.CHIP_Y1, `the Freq line at the default curve runs at the top (${yFreq})`);
	let lab = V.zoneLabel(yFreq, V.NULL_W, rb, low, null);
	assert.equal(lab.below, false, "room above the line (rows 19-24)");
	assert.ok(lab.box.x1 <= rb.x0 - 2, "left of the readout");
	// Read Curve 0 on the Freq page: the line at face row 30 (local 23): no room above, below it
	const yTop = V.zoneY(E.zoneLines(E.CH_FREQ, 1, 0, 0)[0].value);
	assert.equal(yTop, 23.5);
	lab = V.zoneLabel(yTop, V.NULL_W, rb, low, null);
	assert.equal(lab.below, true, "no room above: below the line");
	assert.deepEqual([lab.box.y0, lab.box.y1], [25, 32]);
	assert.ok(lab.box.x1 <= rb.x0 - 2, "left of the readout");
	// v0.1 (no readout, tg B): right-aligned above the line, never moved, no plate
	lab = V.zoneLabel(50.5, V.NULL_W, null, new Array<number>(8).fill(1), [0, 90]);
	assert.deepEqual(lab, { box: { x0: V.W - 2 - V.NULL_W, y0: 43, x1: V.W - 2, y1: 49 }, below: false, plate: false });
	// far from the readout: as v0.1 (right edge, above)
	lab = V.zoneLabel(60.5, 22, rb, low, null);
	assert.deepEqual([lab.box.x1, lab.below, lab.plate], [V.W - 2, false, false]);
	// a tall bar 8 under "20 Hz": a plate (the mock-up's doubt 2); the hatch: a plate
	assert.equal(V.zoneLabel(60.5, 22, rb, [...low.slice(0, 7), 0.9], null).plate, true);
	assert.equal(V.zoneLabel(60.5, 22, rb, low, [40, 70]).plate, true);
	assert.equal(V.zoneLabel(60.5, 22, rb, low, [20, 40]).plate, false);
	// sweep every page, curve and factor: no overlap with the readout, the line or the band; inside the display
	let cases = 0;
	for (const ch of [E.CH_FM, E.CH_FREQ, E.CH_AMP, E.CH_BAND])
		for (let c = 0; c <= 1.0001; c += 0.02)
			for (const m of [0.5, 0.8, 1, 1.1, 1.25, 1.6, 2.5])
				for (const w of [V.NULL_W, 22]) {
					for (const z of E.zoneLines(ch, m, c, c)) {
						const y = V.zoneY(z.value);
						const r = Math.floor(y);
						for (const bars of [low, new Array<number>(8).fill(1), [0.1, 0.9, 0.2, 1, 0, 0.5, 0.95, 1]]) {
							const l = V.zoneLabel(y, w, rb, bars, null);
							const b = l.box;
							const tag = `ch ${ch} curve ${c.toFixed(2)} m ${m} y ${y}`;
							assert.ok(!(b.x0 < rb.x1 && rb.x0 < b.x1 && b.y0 < rb.y1 && rb.y0 < b.y1), `label over the readout: ${tag}`);
							assert.ok(!(b.y0 <= r && r < b.y1), `label on its line: ${tag}`);
							assert.ok(b.y0 >= V.BAR_Y - 2 && b.y1 <= V.H && b.x0 >= 0, `label outside the bars: ${tag}`);
							// the plate (1 px around the box) never covers the line row either
							if (l.plate) assert.ok(!(b.y0 - 1 <= r && r < b.y1 + 1), `plate on the line: ${tag}`);
							cases++;
						}
						// the dashes behind the readout are always hidden by the chip
						const rr = Math.floor(y);
						if (rr >= rb.y0 && rr < rb.y1) assert.equal(V.factorChip(one, one, 0, y), true);
					}
				}
	assert.ok(cases > 1000, `${cases} cases`);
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
	// F4: the line (trail, L/R) has its own levels, quieter than the dots at S7's contrast
	near(S.trailLevel(0), S.TRAIL_LO);
	near(S.trailLevel(1), S.TRAIL_HI);
	near(S.trailLevel(2), S.TRAIL_HI);
	for (const a of [0, 0.5, 1]) assert.ok(S.trailLevel(a) < S.dotLevelHi(a));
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
	// r2c: the Edit Mode icons fit a 10 x 11 box (x -5 .. 5, y -5.5 .. 5.5); Rand has no dots any more
	for (const l of ["Draw", "Morph", "Rand"]) {
		for (const line of K.editIcon(l)!) for (const [x, y] of line) assert.ok(Math.abs(x) <= 5 && Math.abs(y) <= 5.5, `${l} ${x} ${y}`);
		assert.deepEqual(K.iconDots(l), []);
	}
	// r2c dice: a 12 x 12 outline (offsets -6 .. 5), 2 x 2-px pips with 1 px of air to the outline and
	// between pips, on whole pixels from the painter's pixel-centre origin
	for (const [l, n] of [["Dice2", 2], ["Dice3", 3], ["Dice4", 4]] as [string, number][]) {
		const outline = K.editIcon(l)!;
		const xs = outline.flat().map((p) => p[0]);
		assert.deepEqual([Math.min(...xs), Math.max(...xs)], [K.DIE_LO, K.DIE_HI]);
		assert.equal(K.DIE_HI - K.DIE_LO + 1, 12);
		const pips = K.iconDots(l);
		assert.equal(pips.length, n);
		for (const [x, y, r] of pips) {
			assert.equal(r, 1);
			for (const c of [x, y]) {
				assert.ok(Number.isInteger(c - r + 0.5), "a pip's edge on a pixel border"); // origin is k + 0.5
				assert.ok(c - r >= K.DIE_LO + 1.5 && c + r <= K.DIE_HI - 1.5, "1 px of air to the outline");
			}
		}
		for (let i = 0; i < pips.length; i++)
			for (let j = i + 1; j < pips.length; j++) {
				const gap = Math.max(Math.abs(pips[i][0] - pips[j][0]), Math.abs(pips[i][1] - pips[j][1])) - 2;
				assert.ok(gap >= 1, `${l}: pips ${i} and ${j} touch`);
			}
	}
	assert.equal(K.editIcon("Dice5"), null);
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
