// voices_model: geometry, hit-testing and the edit maths of tg's voices display (tg_voices.ts,
// v8ui 288 x 94 at 48 7, gui.md §4.1 and §5). Pure: no Max API; unit-tested in
// js/test/voices_model.test.ts. Coordinates are local to the box (face x - 48, face y - 7).

import { NV, type EngineState } from "./engine_model.ts";
import type { FrameKey } from "./frame_model.ts";

export const W = 288;
export const H = 94;
/** Voice column k: x = PITCH k, COL_W wide (face x = 48 + 36 k, 34 px). */
export const PITCH = 36;
export const COL_W = 34;
/** Oscillator strip (face y 7-17). */
export const OSC_Y = 0;
export const OSC_H = 11;
/** One table band (face y 20-24, r2c): brightness = slot value; freq and amp heads both in it. */
export const FB_Y = 13;
export const BAND_H = 5;
/** Split where a freq and an amp head share a pixel column: blue the upper 3 px, pink the lower 2. */
export const HEAD_SPLIT = 3;
/** Bars (face y 27-98, 72 px; r2c: 2 px below the band, as before). */
export const BAR_Y = 20;
export const BAR_H = 72;
/** Read heads: slot k at the centre of column k; p >= 7.5 at the right edge. */
export const HEAD_X0 = 17;
export const HEAD_EDGE = 287;
/** Cmd-drag: one bar, fine (x 0.1, gui.md §5). */
export const FINE = 0.1;

export function clamp(x: number, lo: number, hi: number): number {
	return x < lo ? lo : x > hi ? hi : x;
}

export function colX(k: number): number {
	return PITCH * k;
}

/** Column under x (the 2-px gaps count to the column on their left); clamped to 0 .. 7. */
export function columnAt(x: number): number {
	return clamp(Math.floor(x / PITCH), 0, NV - 1);
}

/** The column under (x, y) inside the box, or -1 outside. */
export function hoverAt(x: number, y: number): number {
	if (x < 0 || x >= W || y < 0 || y >= H) return -1;
	return columnAt(x);
}

/** Bar value (0 .. 1) at y: the bar's top edge is BAR_Y + BAR_H - v (BAR_H - 1). */
export function valueAt(y: number): number {
	return clamp((BAR_Y + BAR_H - y) / (BAR_H - 1), 0, 1);
}

/** Top edge of a bar of value v. */
export function barTop(v: number): number {
	return BAR_Y + BAR_H - clamp(v, 0, 1) * (BAR_H - 1);
}

/** y of a zone line at bar value v (a whole pixel + 0.5 for a crisp 1-px line). */
export function zoneY(v: number): number {
	return Math.round(barTop(v)) + 0.5;
}

/** Whether a press at y starts an edit (the bars and a 3-px margin above them). */
export function inBars(y: number): boolean {
	return y >= BAR_Y - 3 && y < H;
}

/** x of a read head at position p (0 .. 8): centre of column p, p >= 7.5 at the right edge. */
export function headX(p: number): number {
	if (!(p < 7.5)) return HEAD_EDGE;
	return HEAD_X0 + Math.max(0, p) * PITCH;
}

/** A head at p >= 8 reads the empty slot (decoupled): parked at the edge, dimmed. */
export function headParked(p: number): boolean {
	return p >= 8;
}

/** A read-head rect in the one table band: role freq/amp, kind 0 full, 1 dimmed, 2 parked. */
export interface HeadCell {
	x: number;
	y: number;
	w: number;
	h: number;
	amp: boolean;
	kind: number;
}

/**
 * The heads of both reads in the one band (r2). Each head covers 1 pixel column (the focus voice's 2,
 * x - 1 and x); per column and role the strongest kind wins. Where a column holds a freq and an amp
 * head, freq takes the upper HEAD_SPLIT px and amp the rest, so neither hides the other.
 */
export function headCells(frx: number[], arx: number[], focus: number): HeadCell[] {
	const fk = new Map<number, number>();
	const ak = new Map<number, number>();
	const put = (m: Map<number, number>, x: number, kind: number) => {
		const k = m.get(x);
		if (k === undefined || kind < k) m.set(x, kind);
	};
	for (let v = 0; v < NV; v++) {
		for (const amp of [false, true]) {
			const pos = amp ? arx[v] : frx[v];
			const m = amp ? ak : fk;
			const x = Math.round(headX(pos));
			if (headParked(pos)) put(m, x, 2);
			else if (focus >= 0 && focus === v) {
				put(m, x - 1, 0);
				put(m, x, 0);
			} else put(m, x, focus >= 0 ? 1 : 0);
		}
	}
	const out: HeadCell[] = [];
	for (const [x, kind] of fk) {
		const both = ak.has(x);
		out.push({ x, y: FB_Y, w: 1, h: both ? HEAD_SPLIT : BAND_H, amp: false, kind });
	}
	for (const [x, kind] of ak) {
		const both = fk.has(x);
		out.push({ x, y: both ? FB_Y + HEAD_SPLIT : FB_Y, w: 1, h: both ? BAND_H - HEAD_SPLIT : BAND_H, amp: true, kind });
	}
	return out;
}

/** Fold back into 0 .. 1 (gui.md §5): v = 1 - |((v0 + d) mod 2) - 1|. */
export function fold(x: number): number {
	if (!Number.isFinite(x)) return 0;
	const m = ((x % 2) + 2) % 2;
	return 1 - Math.abs(m - 1);
}

/** Linear draw between two points (x, value) across the columns they span; returns a copy of vals. */
export function drawSegment(vals: number[], x0: number, v0: number, x1: number, v1: number): number[] {
	const out = vals.slice();
	const c0 = columnAt(x0);
	const c1 = columnAt(x1);
	if (c0 === c1) {
		out[c1] = clamp(v1, 0, 1);
		return out;
	}
	const lo = Math.min(c0, c1);
	const hi = Math.max(c0, c1);
	for (let c = lo; c <= hi; c++) {
		if (c === c1) {
			out[c] = clamp(v1, 0, 1);
			continue;
		}
		const cx = colX(c) + COL_W / 2;
		const t = clamp((cx - x0) / (x1 - x0), 0, 1);
		out[c] = clamp(v0 + t * (v1 - v0), 0, 1);
	}
	return out;
}

/** Edit modes (Edit Mode tab, gui.md §3.1). */
export const MODE_DRAW = 0;
export const MODE_MORPH = 1;
export const MODE_RAND = 2;

export type GestureKind = "free" | "line" | "fine" | "morph" | "rand";

export interface Gesture {
	kind: GestureKind;
	/** values of the edited channel at the press */
	snap: number[];
	/** press point */
	x0: number;
	y0: number;
	/** column at the press */
	col: number;
	/** last point (freehand) */
	lx: number;
	lv: number;
	/** Rand weights, w[col] = 1 */
	w: number[];
}

/**
 * Start a gesture at (x, y): Draw mode = freehand (Shift: line from the press point, Cmd: one bar
 * fine), Morph = all bars by the same delta, Rand = all bars by w_k x delta. Returns the gesture and
 * the values after the press (freehand sets the bar under the press at once).
 */
export function startGesture(
	mode: number,
	vals: number[],
	x: number,
	y: number,
	shift: boolean,
	cmd: boolean,
	rng: () => number = Math.random,
): { g: Gesture; vals: number[] } {
	const col = columnAt(x);
	const v = valueAt(y);
	const w = new Array<number>(NV).fill(0);
	let kind: GestureKind;
	if (mode === MODE_MORPH) kind = "morph";
	else if (mode === MODE_RAND) {
		kind = "rand";
		for (let k = 0; k < NV; k++) w[k] = k === col ? 1 : rng() * 2 - 1;
	} else kind = cmd ? "fine" : shift ? "line" : "free";
	const g: Gesture = { kind, snap: vals.slice(), x0: x, y0: y, col, lx: x, lv: v, w };
	let out = vals.slice();
	if (kind === "free" || kind === "line") out[col] = v;
	return { g, vals: out };
}

/** The values while dragging to (x, y). Freehand also updates the gesture's last point. */
export function dragGesture(g: Gesture, cur: number[], x: number, y: number): number[] {
	const d = (g.y0 - y) / (BAR_H - 1);
	switch (g.kind) {
		case "free": {
			const v = valueAt(y);
			const out = drawSegment(cur, g.lx, g.lv, x, v);
			g.lx = x;
			g.lv = v;
			return out;
		}
		case "line":
			return drawSegment(g.snap, g.x0, valueAt(g.y0), x, valueAt(y));
		case "fine": {
			const out = cur.slice();
			out[g.col] = clamp(g.snap[g.col] + d * FINE, 0, 1);
			return out;
		}
		case "morph":
			return g.snap.map((v0) => fold(v0 + d));
		case "rand":
			return g.snap.map((v0, k) => fold(v0 + g.w[k] * d));
	}
}

/** Indices whose value differs between a and b (more than 1e-6). */
export function changed(a: number[], b: number[]): number[] {
	const out: number[] = [];
	for (let k = 0; k < Math.min(a.length, b.length); k++) if (Math.abs(a[k] - b[k]) > 1e-6) out.push(k);
	return out;
}

/** Diagonal hatch lines (45°, rising to the right) of a rect, clipped to it: [x0, y0, x1, y1] each. */
export function hatchSegments(x: number, y: number, w: number, h: number, step = 4): number[][] {
	const out: number[][] = [];
	if (w <= 0 || h <= 0) return out;
	// lines x + y' = c, with y' measured upward from the bottom: from (c, bottom) to (c + ..., top)
	for (let c = -h; c < w; c += step) {
		const xa = x + Math.max(c, 0);
		const ya = y + h - Math.max(0, -c);
		const len = Math.min(w - Math.max(c, 0), h - Math.max(0, -c));
		if (len <= 0) continue;
		out.push([xa, ya, xa + len, ya - len]);
	}
	return out;
}

/** The oscillator strip's y of a raw value r (-1 .. 1) in the strip. */
export function oscY(r: number): number {
	const mid = OSC_Y + OSC_H / 2;
	return mid - clamp(r, -1, 1) * (OSC_H / 2 - 1);
}

/**
 * The engine-state part of the voices display's frame key (frame_model.ts): what the strip, the table
 * bands, the read heads and the page's zone lines show, quantised to what a pixel shows: oscillator
 * y to 0.5 px, slot brightness to 1/64 of the range, head x to whole pixels (and parked or not), the
 * selected channel's X/Y factor to 0.01 (its text and the zone lines). Message-driven state (values,
 * channel, hover) is the entry's dirty flag.
 */
export function voicesStateKey(key: FrameKey, st: EngineState, chan: number): void {
	for (let k = 0; k < NV; k++) {
		key.pushQ(oscY(st.osc[k]), 0.5);
		key.pushQ(st.slot[k], 1 / 64);
		key.push(Math.round(headX(st.frx[k])) + (headParked(st.frx[k]) ? 1000 : 0));
		key.push(Math.round(headX(st.arx[k])) + (headParked(st.arx[k]) ? 1000 : 0));
	}
	key.pushQ(st.xyf[chan] ?? 1, 0.01);
}

/** Size of a FrameKey that holds voicesStateKey plus a few entry values. */
export const VOICES_KEY_SIZE = 4 * NV + 16;

// ---- the row dice (r2, gui.md §5, decision R6) ------------------------------------------------------

/** Sync menu indices (R1, engine-interface.md): 0 .. 19 note values, 20 Off, 21 Man. */
export const SYNC_NOTES = 20;
export const SYNC_OFF = 20;
export const SYNC_MAN = 21;

/** Which row a die rolls: `dice 0` Value (the selected channel), `dice 1` Level, `dice 2` Sync. */
export const DIE_VALUE = 0;
export const DIE_LEVEL = 1;
export const DIE_SYNC = 2;

/** "sync3" -> voice 2 (0-based), or -1 for any other name. */
export function parseSyncName(name: string): number {
	const m = /^sync([1-8])$/.exec(String(name));
	return m ? Number(m[1]) - 1 : -1;
}

/** Eight values uniform over 0 .. 1, rounded to 5 decimals (the precision the display sends). */
export function rollUnit(rng: () => number = Math.random): number[] {
	const out = new Array<number>(NV);
	for (let k = 0; k < NV; k++) out[k] = Math.round(clamp(rng(), 0, 1) * 1e5) / 1e5;
	return out;
}

/**
 * r4 (user, Live 2026-12-01, F3): the Sync die's faces: the 20 note values and Off weighted as a fourth family of
 * six (6 triplets, 8 straight, 6 dotted, 6 Off), so Off comes up with 6/26 (about two free voices per roll).
 */
export const SYNC_DIE_FACES = 26;

/**
 * The Sync die (r4, F3): every voice not on Man gets a pick among the 20 note values and Off (SYNC_DIE_FACES);
 * voices on Man stay. A roll that would change nothing is rolled again (at most 16 times), so a click always
 * does something while any voice is not on Man.
 */
export function rollSync(cur: number[], rng: () => number = Math.random): number[] {
	let out = cur.slice();
	for (let t = 0; t < 16; t++) {
		out = cur.map((s) => {
			if (s === SYNC_MAN) return s;
			const f = Math.min(SYNC_DIE_FACES - 1, Math.floor(clamp(rng(), 0, 1) * SYNC_DIE_FACES));
			return f < SYNC_NOTES ? f : SYNC_OFF;
		});
		if (out.some((s, k) => s !== cur[k])) break;
	}
	return out;
}

/** r4 (F3): the Sync die has something to roll unless every voice is on Man (the shell draws it inactive then). */
export function syncDieActive(cur: number[]): boolean {
	return cur.some((s) => s !== SYNC_MAN);
}

/** The defaults a row reset (r3, gui.md §5) writes: Value 0.5 (N2), Level 1, Sync Off. */
export const RESET_VALUE = 0.5;
export const RESET_LEVEL = 1;

/** A row reset (r3): the eight defaults of row 0 Value, 1 Level, 2 Sync (Man included: every voice to Off). */
export function resetRow(row: number): number[] {
	const v = row === DIE_VALUE ? RESET_VALUE : row === DIE_LEVEL ? RESET_LEVEL : SYNC_OFF;
	return new Array<number>(NV).fill(v);
}

// ---- the X/Y factor readout inside the display (r2c, variant c, gui.md §4.1) ----------------------------

/** The factor text's baseline and its chip's rows (local; face y 36 and 28 .. 38). */
export const FACTOR_BASE = BAR_Y + 9;
export const CHIP_Y0 = BAR_Y + 1;
export const CHIP_Y1 = BAR_Y + 12;

/** A rect in local pixels, x0 / y0 inclusive, x1 / y1 exclusive. */
export interface Box {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

function overlaps(a: Box, b: Box): boolean {
	return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

/** The readout's box: the factor text (width w, right-aligned at W - 2) and 3 px before it, the chip's rows. */
export function readoutBox(w: number): Box {
	return { x0: Math.round(W - 2 - w) - 3, y0: CHIP_Y0, x1: W, y1: CHIP_Y1 };
}

/**
 * Whether the factor gets its chip (a plate in the display's tone behind the text): only when something
 * lies under it, i.e. the factor is not ×1.00 (the beyond-audio hatch can be there), the page's bar 8
 * reaches up into the chip, or the page's zone line (its y, k + 0.5, or null) runs through the chip's
 * rows (V10: the chip then hides the dashes behind the text). `text` is factorText(factor), `unity`
 * factorText(1).
 */
export function factorChip(text: string, unity: string, bar8: number, lineY: number | null = null): boolean {
	if (text !== unity || barTop(bar8) < CHIP_Y1) return true;
	if (lineY === null) return false;
	const r = Math.floor(lineY);
	return r >= CHIP_Y0 && r < CHIP_Y1;
}

/** Width of the ∅ glyph's box (a circle of radius 2.5 centred 4 px left of the box's right edge). */
export const NULL_W = 8;

/** Where a zone label goes (gui.md §4.1, V10), its box and whether it gets a plate. */
export interface ZoneLabel {
	box: Box;
	below: boolean;
	plate: boolean;
}

/**
 * The zone line's label (∅ or "20 Hz", width w) for a line at y (a pixel row k + 0.5), with tg A's
 * readout box (null = v0.1: the label right-aligned at W - 2 above the line, never moved, no plate):
 * - above the line (rows k-7 .. k-2) as in v0.1; below it (rows k+2 .. k+8) when above would reach
 *   into the table band (its top above BAR_Y - 2);
 * - right-aligned at W - 2; moved left to end 2 px before the readout's box when it would overlap it;
 * - on a plate in the display's tone when a bar under it (`bars`, the page's values) reaches into its
 *   rows, or the hatch (`hatch` = [y0, y1) or null) does, so it stays readable over a tall bar.
 */
export function zoneLabel(y: number, w: number, readout: Box | null, bars: number[], hatch: number[] | null): ZoneLabel {
	const r = Math.floor(y);
	const right = W - 2;
	if (!readout) return { box: { x0: right - w, y0: r - 7, x1: right, y1: r - 1 }, below: false, plate: false };
	const below = r - 7 < BAR_Y - 2;
	const box: Box = below ? { x0: right - w, y0: r + 2, x1: right, y1: r + 9 } : { x0: right - w, y0: r - 7, x1: right, y1: r - 1 };
	if (overlaps(box, readout)) {
		box.x1 = readout.x0 - 2;
		box.x0 = box.x1 - w;
	}
	let top = Infinity;
	for (let k = 0; k < NV; k++) if (colX(k) < box.x1 && colX(k) + COL_W > box.x0) top = Math.min(top, barTop(bars[k] ?? 0));
	const plate = top < box.y1 || (hatch !== null && hatch[0] < box.y1 && hatch[1] > box.y0);
	return { box, below, plate };
}
