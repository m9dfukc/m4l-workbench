import assert from "node:assert/strict";
import { test } from "node:test";

import * as model from "../src/display_model.ts";

import {
	CELLS,
	H,
	LANE_TOP,
	PAD,
	VOICES,
	W,
	bandEdges,
	bandLabelOf,
	bandModeOf,
	nextBandMode,
	copyInto,
	curveRect,
	decimateMinMax,
	fOfX,
	fbOfY,
	fmtFraction,
	fmtHz,
	fsFraction,
	headCell,
	headX,
	hitCurve,
	iconRects,
	identityRow,
	inRect,
	laneHeight,
	laneHit,
	laneOutline,
	laneRect,
	laneY,
	nextZoom,
	normalizeRow,
	overviewY,
	resOfY,
	rowsFromStored,
	sampleColumns,
	segmentCells,
	spanCells,
	tableInfo,
	toneDb,
	widthFromEdge,
	xOfF,
	yOfFb,
	yOfRes,
	type Tone,
} from "../src/display_model.ts";

const curve = curveRect();
const open: Tone = { center: 632, width: 10, res: 0, slope24: true, reject: false, rsFreq: 140, rsFb: 50, rsMix: 0 };

test("lanes stack under the header and stay above the overview, for any display height", () => {
	for (const h of [H, 120, 157]) {
		const last = laneRect(VOICES - 1, W, h);
		assert.equal(laneRect(0, W, h).y, LANE_TOP);
		assert.ok(last.y + last.h <= overviewY(h), `lanes end above the overview (h ${h})`);
		assert.ok(overviewY(h) + 5 <= h, `overview inside the box (h ${h})`);
		assert.ok(laneHeight(h) >= 18, `lanes stay usable (h ${h}: ${laneHeight(h)})`);
	}
	assert.equal(laneRect(0).x, PAD);
	assert.ok(curve.y + curve.h + 10 <= H, "frequency labels fit below the curve");
});

test("option (b)'s 496 x 85 display: five 13-px lanes and a 3-px overview (D33, face review b.4)", () => {
	const w = 496;
	const h = 85;
	assert.equal(laneHeight(h), 13);
	const last = laneRect(VOICES - 1, w, h);
	assert.equal(last.y + last.h, overviewY(h), "the overview starts right under the last lane");
	assert.equal(overviewY(h), 82);
	assert.equal(laneHit(100, 17 + 13 * 4 + 6, w, h)?.voice, 4);
	assert.equal(laneHit(100, 83, w, h), null, "the overview is not a lane");
	const c = curveRect(w, h);
	assert.ok(c.h >= 50 && c.y + c.h + 10 <= h, "the tone curve and its labels fit");
});

test("zoom follows the Size control, opens at once, closes slowly (D7)", () => {
	assert.equal(nextZoom(0.1, 0.1, [0.1, 0.1, 0.1, 0.1, 0.1], 1 / 30), 0.1);
	assert.equal(nextZoom(0.1, 0.1, [0.1, 0.4, 0.1, 0.1, 0.1], 1 / 30), 0.4, "opens at once to a wider voice");
	let z = 0.4;
	z = nextZoom(z, 0.1, [0.1, 0.1, 0.1, 0.1, 0.1], 1 / 30);
	assert.ok(z < 0.4 && z > 0.3, `closes slowly (${z})`);
	for (let i = 0; i < 60; i++) z = nextZoom(z, 0.1, [0.1, 0.1, 0.1, 0.1, 0.1], 1 / 30);
	assert.ok(Math.abs(z - 0.1) < 0.01, `about 2 s later back at the control (${z})`);
	assert.equal(nextZoom(0, 0.2, [], 1 / 30), 0.2, "first frame takes the target");
});

test("line outline: cell-exact steps for short spans, a filled band for long ones (D8)", () => {
	const lane = laneRect(0);
	const row = identityRow();
	const few = laneOutline(row, 13, lane);
	assert.equal(few.filled, false);
	assert.equal(few.pts.length, 13 * 4, "2 points per cell");
	const many = laneOutline(row, CELLS, lane);
	assert.equal(many.filled, true);
	const cols = Math.floor(lane.w);
	assert.equal(many.pts.length, cols * 4, "upper edge forward + lower edge back, one point per column each");
	for (let k = 0; k < cols; k++) {
		const top = many.pts[2 * k + 1];
		const bot = many.pts[many.pts.length - 2 * k - 1];
		assert.ok(bot - top >= 1 - 1e-9, "at least 1 px thick");
	}
	const buf = [9, 9, 9];
	copyInto(buf, [0.5, Number.NaN], 3);
	assert.deepEqual(buf, [0.5, 0, 0]);
});

test("span, heads and the zoom to the active span", () => {
	assert.equal(spanCells(0.1), 102);
	assert.equal(spanCells(1), CELLS);
	assert.equal(spanCells(0), 1);
	const lane = laneRect(0);
	assert.equal(headX(0.05, 0.1, lane), lane.x + lane.w / 2);
	assert.equal(headX(0.5, 0.1, lane), lane.x + lane.w, "heads beyond the span are clamped");
	assert.equal(headCell(0.05, 0.1), 51);
	assert.equal(headCell(0.5, 0.1), 101);
	assert.ok(laneY(1, lane) < laneY(0, lane));
});

test("decimation keeps jagged content of the span only", () => {
	const row = identityRow();
	row[3] = 1;
	const env = decimateMinMax(row, 10, 5);
	assert.equal(env.max[1], 1);
	assert.equal(env.min[0], 0);
	assert.equal(env.max.length, 5);
	assert.deepEqual(sampleColumns([0, 0.5, 1, 1], 4, 2), [0.5, 1]);
});

test("fs fraction hint for the write rate (init state = fs/3 + 4 Hz)", () => {
	const fr = fsFraction(16004, 48000);
	assert.ok(fr);
	assert.deepEqual([fr!.p, fr!.q], [1, 3]);
	assert.ok(Math.abs(fr!.beat - 4) < 1e-9);
	assert.equal(fmtFraction(fr!), "fs/3 +4.0 Hz");
	assert.equal(fmtFraction(fsFraction(18003.1, 48000)!), "3fs/8 +3.1 Hz");
	assert.equal(fsFraction(440, 48000), null, "below fs/16: no hint");
	assert.equal(fsFraction(16500, 48000), null, "drift above 200 Hz: no hint");
	assert.match(tableInfo(102, 16004, 46.2, 48000), /^102 cells .* W 16\.00 kHz = fs\/3 \+4\.0 Hz .* R 46\.2 Hz$/);
	assert.equal(fmtHz(632.4), "632 Hz");
	assert.equal(fmtHz(Number.NaN), "-");
});

test("tone curve: open band is flat, Pass and Reject behave, resonator adds peaks", () => {
	assert.ok(Math.abs(toneDb(632, open)) < 0.5, "open band ~0 dB at the centre");
	const pass: Tone = { ...open, center: 1000, width: 1 };
	assert.ok(toneDb(1000, pass) > -3.5);
	assert.ok(toneDb(100, pass) < -24);
	const rej: Tone = { ...pass, reject: true };
	assert.ok(toneDb(1000, rej) < -10);
	assert.ok(toneDb(100, rej) > -1);
	const comb: Tone = { ...open, rsMix: 100, rsFb: 90, rsFreq: 200 };
	assert.ok(toneDb(200, comb) > toneDb(300, comb) + 6, "comb peak at the resonator frequency");
	const e = bandEdges(pass);
	assert.ok(Math.abs(e.lo - 707.1) < 0.5 && Math.abs(e.hi - 1414.2) < 0.5);
});

test("Twin Peak (D65, D68, D84, D85, D88, D90): a band between two peaks, crossing, labels, modes", () => {
	const tw: Tone = { ...open, center: 1000, width: 2, res: 60, twin: true, slope24: false };
	assert.ok(toneDb(1000, tw) > toneDb(50, tw) + 12, "Twin 12 passes between the peaks, not the lows");
	assert.ok(toneDb(1000, tw) > toneDb(15000, tw) + 12, "nor the highs");
	assert.ok(toneDb(500, tw) > toneDb(1000, tw) + 3, "a resonant peak at the lower edge");
	const tw18: Tone = { ...tw, slope24: true };
	const fall = (x: Tone): number => toneDb(8000, x) - toneDb(16000, x); // dB per octave above the band
	assert.ok(fall(tw18) > fall(tw) + 4, "Twin 18 falls off steeper above the band");
	assert.ok(fall(tw18) > 15 && fall(tw) < 13);
	const crossed: Tone = { ...tw, width: -2 };
	assert.ok(Math.abs(toneDb(700, crossed) - toneDb(700, tw)) < 1e-9, "crossing only flips the polarity");
	const e = bandEdges(crossed);
	assert.ok(Math.abs(e.lo - 500) < 0.5 && Math.abs(e.hi - 2000) < 0.5, "edges are the peaks, lower first");
	assert.ok(toneDb(1000, { ...tw, width: 0.01, res: 0 }) < -20, "near-equal peaks almost close the band");
	const passNeg: Tone = { ...open, center: 1000, width: -1 };
	assert.ok(Math.abs(toneDb(1000, passNeg) - toneDb(1000, { ...passNeg, width: 1 })) < 1e-9, "Pass uses |width|");
	assert.equal(bandModeOf(0, "r"), "twin");
	assert.equal(bandModeOf(1, "r"), "pass");
	assert.equal(bandModeOf(2, "r"), "reject");
	assert.equal(bandModeOf(0, "hybrid"), "pass");
	assert.equal(bandModeOf(1, "hybrid"), "reject");
	assert.deepEqual([0, 1, 2].map((i) => nextBandMode(i, "r")), [1, 2, 0], "R cycles Twin -> Pass -> Reject");
	assert.deepEqual([0, 1].map((i) => nextBandMode(i, "hybrid")), [1, 0], "A toggles");
	assert.equal(bandLabelOf(tw), "TWIN 12");
	assert.equal(bandLabelOf(tw18), "TWIN 18");
	assert.equal(bandLabelOf({ ...tw, bandOn: false }), "BAND OFF");
	assert.equal(bandLabelOf(open), "OPEN");
	assert.equal(bandLabelOf({ ...open, width: -10 }), "OPEN");
	assert.equal(bandLabelOf({ ...open, width: 1, reject: true }), "REJECT");
});

test("curve mapping round trips and hit tests", () => {
	assert.ok(Math.abs(fOfX(xOfF(1234, curve), curve) - 1234) < 1e-6);
	assert.ok(Math.abs(resOfY(yOfRes(40, curve), curve) - 40) < 1e-9);
	assert.ok(Math.abs(fbOfY(yOfFb(-30, curve), curve) + 30) < 1e-9);
	const t: Tone = { ...open, center: 1000, width: 2, res: 30 };
	const e = bandEdges(t);
	assert.equal(hitCurve(xOfF(1000, curve), yOfRes(30, curve), t, curve), "body");
	assert.equal(hitCurve(xOfF(e.lo, curve) + 2, 60, t, curve), "edge");
	assert.equal(hitCurve(xOfF(t.rsFreq, curve), yOfFb(t.rsFb, curve), t, curve), "rs");
	assert.equal(hitCurve(xOfF(10000, curve), 60, t, curve), null);
	assert.ok(Math.abs(widthFromEdge(xOfF(2000, curve), 1000, curve) - 2) < 1e-9);
});

test("drawing: lane hit, segments, stored tables", () => {
	const hit = laneHit(PAD + 0.5 * (W - 2 * PAD), LANE_TOP + laneHeight() * 2.5);
	assert.ok(hit);
	assert.equal(hit!.voice, 2);
	assert.ok(Math.abs(hit!.xn - 0.5) < 1e-9);
	assert.equal(laneHit(100, 5), null, "header is not a lane");
	const seg = segmentCells(0.9, 1, 0.1, 0, 10);
	assert.equal(seg.start, 1);
	assert.equal(seg.values.length, 9);
	assert.equal(seg.values[0], 0);
	assert.equal(seg.values[8], 1);
	assert.deepEqual(segmentCells(0.5, 0.3, 0.5, 0.3, 10), { start: 5, values: [0.3] });
	const flat = new Array(VOICES * CELLS).fill(0.25);
	const rows = rowsFromStored(flat);
	assert.ok(rows && rows.length === VOICES && rows[4][1023] === 0.25);
	assert.equal(rowsFromStored(flat.slice(1)), null);
	assert.equal(rowsFromStored("x"), null);
	assert.equal(rowsFromStored([...flat.slice(1), Number.NaN]), null);
});

test("header icons and helpers", () => {
	const ic = iconRects();
	assert.ok(inRect(ic.twoD.x + 2, ic.twoD.y + 2, ic.twoD));
	assert.ok(!inRect(ic.line.x - 1, ic.line.y, ic.line));
	assert.ok(ic.twoD.x + ic.twoD.w <= W - PAD);
	assert.deepEqual(normalizeRow([1, Number.NaN], 3), [1, 0, 0]);
	assert.deepEqual(normalizeRow(0.5, 2), [0.5, 0]);
	assert.deepEqual(normalizeRow(null, 2), [0, 0]);
});

test("header: the Offset field after TABLE @ (D61), the dropped file's name first (D64)", () => {
	const f = model.OFFSET_FIELD;
	assert.ok(model.OFFSET_AT_X < f.x && f.x + f.w < model.TABLE_INFO_X, "@, field, info in this order");
	assert.ok(f.y >= 0 && f.y + f.h <= model.LANE_TOP, "the field stays above the lanes");
	assert.ok(model.TABLE_INFO_X < model.fitRects(328).fit.x - 60, "room for the info in the hybrid's 328-px display");
	assert.equal(model.tableHeader("kick.wav", "102 cells"), "kick.wav · 102 cells");
	assert.equal(model.tableHeader("", "102 cells"), "102 cells");
	assert.equal(model.tableHeader("  ", "102 cells"), "102 cells");
	assert.equal(model.storedName(" kick.wav "), "kick.wav");
	assert.equal(model.storedName(42), "", "only strings");
	assert.equal(model.storedName(null), "");
});

test("window offset (D58): wrapping, strip and pan gestures, the strip's hit zone", () => {
	const m = model;
	assert.equal(m.wrapCell(1024), 0);
	assert.equal(m.wrapCell(-1), 1023);
	assert.equal(m.wrapCell(1030.4), 6);
	assert.equal(m.wrap01(1), 0);
	assert.ok(Math.abs(m.wrap01(-0.25) - 0.75) < 1e-12);
	assert.deepEqual(m.windowSegments(0, 0.1), [{ x: 0, w: 0.1 }]);
	const two = m.windowSegments(0.95, 0.1);
	assert.equal(two.length, 2, "a window over the row's end is drawn in two pieces");
	assert.ok(Math.abs(two[0].w - 0.05) < 1e-9 && two[1].x === 0 && Math.abs(two[1].w - 0.05) < 1e-9);
	assert.equal(m.windowSegments(0.3, 1).length, 2);
	assert.equal(m.offsetFromStrip(0, 100, 400), 25, "the strip: a quarter of its width = 25 % of the row");
	assert.ok(Math.abs(m.offsetFromStrip(90, 100, 400) - 15) < 1e-9, "wraps");
	assert.ok(Math.abs(m.offsetFromPan(50, 100, 400, 0.1) - 47.5) < 1e-9, "panning right moves the window left by the zoomed share");
	assert.ok(Math.abs(m.offsetFromPan(0, 400, 400, 0.1) - 90) < 1e-9, "wraps below 0");
	assert.equal(m.overviewHit(m.overviewY(136), 136), true);
	assert.equal(m.overviewHit(m.overviewY(136) - 4, 136), false);
	assert.equal(m.overviewHit(84, 85), true, "compact layout: the 3-px strip has a taller hit zone");
	assert.equal(m.overviewHit(78, 85), false);
});

test("band label beside a grip (D81): between the grips, else right of the high one, else left of the low one", () => {
	assert.equal(model.bandLabelX(10, 300, 30, 2, 494), 16, "wide band: 6 px right of the low grip");
	assert.equal(model.bandLabelX(200, 230, 40, 2, 494), 236, "narrow band: right of the high grip");
	assert.equal(model.bandLabelX(440, 470, 40, 2, 494), 394, "narrow band at the right edge: left of the low grip");
	assert.equal(model.bandLabelX(20, 40, 600, 2, 494), 2, "no room anywhere: clamped");
});
