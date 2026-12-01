// tg_voices: the voices display of tg (v8ui 288 x 94 at face 48 7; gui.md §4.1 and §5).
// Bundled by tools/js-build.mjs into devices/tg/tg_voices.js (never edit that file).
// Pure logic: voices_model.ts (geometry, gestures, fold), engine_model.ts (laws, state buffer).
// The message interface is documented for the shell generator in docs/shell-interface.md.
//
// Per voice column (34 px at x = 36 k): the raw oscillator as a stepped line (y 0-10), one table band
// (r2c: y 13-17) with both reads' heads (blue freq, pink amp; split 3 + 2 px where they share a pixel
// column), the bars of the selected channel (y 20-91, 72 px) with the zone lines. Hover or drag on a
// column highlights that voice here and, through outlet 2, in the scope. With `xyinside 1` (tg A, r2c
// variant c) the page's X/Y factor is drawn at the top right of the bars instead of being sent out.
// Editing (Edit Mode): Draw = freehand, Shift = line from the press point, Cmd = one bar fine (x 0.1),
// double-click = 0.5; Morph = all bars by the same delta, folded at 0 and 1; Rand = every bar by
// w_k x delta (w_k in [-1, 1] drawn at the press), folded.
// Write policy (gui.md §5, check 13): during a drag each changed value goes out on outlet 0 (the shell
// routes it to gen~); at mouse-up each changed value goes out once on outlet 1 (the shell routes it to
// that parameter's live.numbox twin).
// Dice (r2, R6): `dice 0|1|2` rolls the Value row (the selected channel), the eight levels or the Sync
// choices (r4, F3: every voice not on Man, among the 20 note values and Off); each changed parameter goes out
// once on outlet 0 and once on outlet 1, as at a mouse-up. tg B's shell never sends `dice`.
// Row reset (r3): `reset 0|1|2` sets the same row to its defaults (Value 0.5 for the selected channel,
// Level 1, Sync Off for every voice, Man included), through the same path as a die. tg A only.
//
// Messages in (inlet 0):
//   buffers <state>            name of buffer~ ---tgstate (the shell resolves ---); starts the timer (20 ticks/s; engine-driven redraws at 10 fps)
//   channel <0..3>             the selected channel: FM, Freq, Amp, Band (Edit Channel tab)
//   editmode <0..2>            Draw, Morph, Rand (Edit Mode tab)
//   fm1..fm8 fr1.. ar1.. bd1..8 <v>, lvl1..8 <v>, sync1..8 <v>, power <v>, alt <v>
//                              parameter values (the same "prepend <name>" messages gen~ gets; sync*
//                              only for the Sync die: until heard, a voice counts as Off)
//   dice <0..2> [all]          r2: roll the Value row (selected channel), the Levels, the Syncs; r5: `dice 0 1` rolls
//                              the Value rows of all four channels (Shift-click)
//   reset <0..2> [all]         r3: the same row to its defaults (Value 0.5, Level 1, Sync Off); r5: `reset 0 1` all
//                              four channels' values to 0.5 (Shift-click)
//   xyinside <0|1>             r2c: 1 = draw the X/Y factor inside the display and stop sending `xy`
//                              (tg A's shell sends 1 at load; default 0 = v0.1, as tg B and tg D need)
//   hover <0..8>, select <0..8> the scope's hovered / selected voice (1-based, 0 = none)
//   rolecolor <role> r g b [a] colour override (roles: disp text label freq amp accent track field)
//   dark <0|1>                 force the dark or light palette (default: from Live's theme)
//   fps <n>                    rate of the engine-driven redraws (default 10; edits and hover repaint at once)
//   profile <0|1>              profiler (devices/tg/test/paintprof/): 0 posts "tg_prof voices <json>"
//   bang                       read the state buffer and redraw
// Outlets:
//   0  <name> <value>          during a drag: values for gen~ ("fm3 0.42"); after a die or a reset
//                              each changed value once
//   1  <name> <value>          at mouse-up / double-click: values for the live.numbox twins; after a
//                              die also lvl1..8 (Level dials) and sync1..8 (Sync menus)
//   2  hover <0..8>, select <0..8>   to the scope
//   3  flash <1..8> <0|1>      sync flash of a voice's Sync menu (on at a reset, off after >= 80 ms);
//      dicesync <0|1>          r4 (F3): whether the Sync die has anything to roll (0 = every voice on Man);
//                              sent when it changes (the shell sets the die's `active`)
//      xy <text>               the selected channel's X/Y factor ("×1.12") for the page column comment
//                              (only while xyinside is 0)
//
// Redraw (Live test 2026-12-01, §2.6: 23 % of a core at a constant 30 fps; displays round 3,
// docs/display-cost.md): the timer ticks at 20 per second (frame_model FRAME_MS; reads, sync flash) and
// redraws when the frame key of the engine state (voicesStateKey) changed, at most VOICES_FPS = 10 times
// per second (`fps` message), or at once when the mouse or a page change needs it; parameter messages
// are coalesced into the next tick. Drawing is batched: one path and one fill or stroke per colour; the
// bars and their grid are plain rectangles (rounded ones cost about 70 % of the column layer's paint).
//
// Max calls handlers by message name: they stay top-level function declarations (js-build checks).

import {
	NV,
	beyondAudio,
	decodeStateInto,
	emptyState,
	factorText,
	paramName,
	parseParamName,
	STATE_FRAMES,
	zoneLines,
} from "./engine_model.ts";
import { FRAME_MS, FrameGate, FrameKey, VOICES_FPS } from "./frame_model.ts";
import { Prof } from "./prof_model.ts";
import { mixColor, type Palette } from "./kit.ts";
import { currentPalette, measure, memoByPalette, nullSymbol, nums, rgba, rgbaMix, roundRect, setDark, setFont, setOverride, text } from "./display_max.ts";
import {
	BAND_H,
	BAR_H,
	BAR_Y,
	COL_W,
	FB_Y,
	H,
	OSC_H,
	OSC_Y,
	VOICES_KEY_SIZE,
	W,
	barTop,
	changed,
	colX,
	columnAt,
	dragGesture,
	hatchSegments,
	factorChip,
	CHIP_Y0,
	CHIP_Y1,
	DIE_LEVEL,
	DIE_SYNC,
	DIE_VALUE,
	FACTOR_BASE,
	NULL_W,
	readoutBox,
	zoneLabel,
	type Box,
	headCells,
	hoverAt,
	parseSyncName,
	resetRow,
	rollSync,
	syncDieActive,
	rollUnit,
	SYNC_OFF,
	inBars,
	oscY,
	startGesture,
	voicesStateKey,
	zoneY,
	type Gesture,
} from "./voices_model.ts";

inlets = 1;
outlets = 4;

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

const FLASH_MS = 80; // gui.md §4.3

let stateBuf: Buffer | null = null;
const st = emptyState();
const prevResets: number[] = new Array<number>(NV).fill(0);
let resetsKnown = false;
const flashUntil: number[] = new Array<number>(NV).fill(0);
let lastXyQ = Number.NaN;

/** values[channel][voice], channel order FM, Freq, Amp, Band; default 0.5 (N2) */
const values: number[][] = [0, 1, 2, 3].map(() => new Array<number>(NV).fill(0.5));
const levels: number[] = new Array<number>(NV).fill(1);
/** The Sync menus' indices (sync1..8 messages, tg A only); Off until heard. */
const syncs: number[] = new Array<number>(NV).fill(SYNC_OFF);
/** r4 (F3): the Sync die's last sent state (the shell's die starts active). */
let diceSyncOn = 1;
function syncsChanged(): void {
	const on = syncDieActive(syncs) ? 1 : 0;
	if (on === diceSyncOn) return;
	diceSyncOn = on;
	outlet(3, "dicesync", on);
}
const curves = { power: 0.504, alt: 0.504 };
let chan = 0;
let editMode = 0;
/** r2c variant (c): the X/Y factor drawn inside the display, top right of the bars (`xyinside`; 0 = v0.1) */
let xyInside = 0;
let hoverV = -1; // 0-based, -1 = none (local mouse or the scope's hover)
let selectV = -1;

let gesture: Gesture | null = null;
let sent: number[] = [];

const key = new FrameKey(VOICES_KEY_SIZE);
let dirty = true;
/** engine-driven frames at most VOICES_FPS (`fps` message); edits and hover repaint at once */
const gate = new FrameGate(VOICES_FPS);
let pendingState = false;

const timer = new Task(tick);
timer.interval = FRAME_MS;

// ---- data ---------------------------------------------------------------------------------------

function readState(): void {
	if (!stateBuf) return;
	try {
		decodeStateInto(stateBuf.peek(1, 0, STATE_FRAMES), st);
	} catch (e) {
		// keep the last state
	}
}

/** Redraw now (mouse, view and page changes): the next tick does not repeat it. */
function redrawNow(): void {
	dirty = false;
	pendingState = false;
	gate.mark(Date.now());
	mgraphics.redraw();
}

/** Redraw now if the timer is not running yet, else at the next tick (coalesces message bursts). */
function invalidate(): void {
	dirty = true;
	if (!timer.running) mgraphics.redraw();
}

function tick(): void {
	const t0 = prof.on ? prof.now() : 0;
	readState();
	if (prof.on) prof.add("read", prof.now() - t0);
	const now = Date.now();
	for (let v = 0; v < NV; v++) {
		if (resetsKnown && st.resets[v] !== prevResets[v]) {
			if (flashUntil[v] === 0) outlet(3, "flash", v + 1, 1);
			flashUntil[v] = now + FLASH_MS;
		} else if (flashUntil[v] !== 0 && now >= flashUntil[v]) {
			flashUntil[v] = 0;
			outlet(3, "flash", v + 1, 0);
		}
		prevResets[v] = st.resets[v];
	}
	resetsKnown = stateBuf !== null;
	sendFactor();
	voicesStateKey(key, st, chan);
	if (key.commit()) pendingState = true;
	const redraw = dirty || (pendingState && gate.due(now));
	if (prof.on) prof.add("tick", prof.now() - t0);
	if (redraw) {
		dirty = false;
		pendingState = false;
		gate.mark(now);
		mgraphics.redraw();
	}
}

/** Frame rate of the engine-driven redraws (default VOICES_FPS = 10; 1 .. 60). */
function fps(v: number): void {
	gate.setFps(Number(v));
}

function sendFactor(): void {
	if (xyInside) return; // drawn inside the display (the frame key holds the factor to 0.01)
	const q = Math.round(st.xyf[chan] * 100);
	if (q !== lastXyQ) {
		lastXyQ = q;
		outlet(3, "xy", factorText(st.xyf[chan]));
	}
}

function focus(): number {
	return hoverV >= 0 ? hoverV : selectV;
}

// ---- message handlers ---------------------------------------------------------------------------

function buffers(state: string): void {
	stateBuf = state ? new Buffer(String(state)) : null;
	resetsKnown = false;
	readState();
	if (!timer.running) timer.repeat();
	redrawNow();
}

function channel(v: number): void {
	const c = Math.round(Number(v));
	if (!(c >= 0 && c <= 3)) return;
	chan = c;
	gesture = null;
	sendFactor();
	redrawNow();
}

function editmode(v: number): void {
	const m = Math.round(Number(v));
	if (m >= 0 && m <= 2) editMode = m;
}

function xyinside(v: number): void {
	xyInside = Number(v) ? 1 : 0;
	lastXyQ = Number.NaN; // back to 0: the next tick sends the factor text again
	invalidate();
}

/** Roll a row (gui.md §5, R6): 0 Value (the selected channel), 1 Level, 2 Sync. */
function dice(v: number, all?: number): void {
	const row = Math.round(Number(v));
	// r5 (user, 2026-12-01): `dice 0 1` (Shift-click on the Value die) rolls all four channels, not only the shown one
	if (row === DIE_VALUE && Number(all) > 0.5) setChannels([0, 1, 2, 3].map(() => rollUnit()));
	else if (row === DIE_VALUE) setRow(row, rollUnit());
	else if (row === DIE_LEVEL) setRow(row, rollUnit());
	else if (row === DIE_SYNC) setRow(row, rollSync(syncs));
}

/** Reset a row to its defaults (r3, gui.md §5): 0 Value (the selected channel) 0.5, 1 Level 1, 2 Sync Off. */
function reset(v: number, all?: number): void {
	const row = Math.round(Number(v));
	// r5: `reset 0 1` (Shift-click on the Value reset) sets all four channels back to 0.5
	if (row === DIE_VALUE && Number(all) > 0.5) setChannels([0, 1, 2, 3].map(() => resetRow(DIE_VALUE)));
	else if (row === DIE_VALUE || row === DIE_LEVEL || row === DIE_SYNC) setRow(row, resetRow(row));
}

/** r5: new values for all four channels at once (Shift-click): each changed value once on outlet 0, then once on outlet 1. */
function setChannels(next: number[][]): void {
	gesture = null;
	const out: [string, number][] = [];
	for (let c = 0; c < 4; c++) {
		for (const k of changed(values[c], next[c])) out.push([paramName(c, k), next[c][k]]);
		values[c] = next[c].slice();
	}
	for (const [n, x] of out) outlet(0, n, x);
	for (const [n, x] of out) outlet(1, n, x);
	redrawNow();
}

/** A die's or a reset's new row: each changed parameter once on outlet 0 (gen~), then once on outlet 1 (its object). */
function setRow(row: number, next: number[]): void {
	let names: string[];
	let prev: number[];
	if (row === DIE_VALUE) {
		gesture = null;
		prev = values[chan];
		names = next.map((_, k) => paramName(chan, k));
		values[chan] = next.slice();
	} else if (row === DIE_LEVEL) {
		prev = levels.slice();
		names = next.map((_, k) => `lvl${k + 1}`);
		for (let k = 0; k < NV; k++) levels[k] = next[k];
	} else {
		prev = syncs.slice();
		names = next.map((_, k) => `sync${k + 1}`);
		for (let k = 0; k < NV; k++) syncs[k] = next[k];
		syncsChanged();
	}
	const ks = changed(prev, next);
	for (const k of ks) outlet(0, names[k], next[k]);
	for (const k of ks) outlet(1, names[k], next[k]);
	if (row === DIE_VALUE) redrawNow();
}

function hover(v: number): void {
	const k = Math.round(Number(v)) - 1;
	const h = k >= 0 && k < NV ? k : -1;
	if (h === hoverV) return;
	hoverV = h;
	invalidate();
}

function select(v: number): void {
	const k = Math.round(Number(v)) - 1;
	const s = k >= 0 && k < NV ? k : -1;
	if (s === selectV) return;
	selectV = s;
	invalidate();
}

function rolecolor(role: string, ...c: number[]): void {
	if (setOverride(String(role), nums(c))) invalidate();
}

function dark(v: number): void {
	setDark(Number(v));
	invalidate();
}

/** Parameter values: fm1..bd8, lvl1..8, power, alt (other names are ignored). */
function anything(...args: unknown[]): void {
	const name = String(messagename);
	const n = Number(args[0]);
	if (!Number.isFinite(n)) return;
	const sv = parseSyncName(name);
	if (sv >= 0) {
		syncs[sv] = Math.round(n);
		syncsChanged();
		return; // not drawn here (the Sync die reads it)
	}
	if (name === "power" || name === "alt") {
		if (curves[name] === n) return;
		curves[name] = n;
	} else {
		const p = parseParamName(name);
		if (!p) return;
		if ("lvl" in p) {
			levels[p.lvl] = n;
			return; // not drawn here
		}
		// a drag owns its channel until mouse-up (the twins echo the final values afterwards)
		if (gesture && p.ch === chan) return;
		const v = Math.max(0, Math.min(1, n));
		if (values[p.ch][p.v] === v) return;
		values[p.ch][p.v] = v;
		if (p.ch !== chan) return; // another page: drawn when it is selected
	}
	invalidate();
}

function bang(): void {
	readState();
	redrawNow();
}

/** Profiling (devices/tg/test/paintprof/): profile 1 starts, profile 0 posts "tg_prof voices <json>". */
const prof = new Prof();
function profile(v: number): void {
	if (Number(v)) prof.start();
	else if (prof.on) post(`tg_prof voices ${JSON.stringify(prof.stop())}\n`);
}

function notifydeleted(): void {
	timer.cancel();
}

// ---- mouse --------------------------------------------------------------------------------------

function setHover(k: number): void {
	if (k === hoverV) return;
	hoverV = k;
	outlet(2, "hover", k + 1);
	redrawNow();
}

function emitDrag(next: number[]): void {
	for (const k of changed(sent, next)) outlet(0, paramName(chan, k), round5(next[k]));
	sent = next.slice();
	values[chan] = next.slice();
}

function round5(x: number): number {
	return Math.round(x * 1e5) / 1e5;
}

function onidle(x: number, y: number): void {
	if (!gesture) setHover(hoverAt(x, y));
}

function onidleout(): void {
	if (!gesture) setHover(-1);
}

function onclick(x: number, y: number, _but: number, cmd: number, shift: number): void {
	const k = columnAt(x);
	if (k !== selectV) {
		selectV = k;
		outlet(2, "select", k + 1);
	}
	setHover(k);
	if (!inBars(y)) {
		gesture = null;
		redrawNow();
		return;
	}
	const r = startGesture(editMode, values[chan], x, y, Boolean(shift), Boolean(cmd));
	gesture = r.g;
	sent = values[chan].slice();
	emitDrag(r.vals);
	redrawNow();
}

function ondrag(x: number, y: number, but: number): void {
	if (!gesture) return;
	if (!but) {
		// mouse-up: each changed twin once (gui.md §5)
		const g = gesture;
		gesture = null;
		for (const k of changed(g.snap, values[chan])) outlet(1, paramName(chan, k), round5(values[chan][k]));
		setHover(hoverAt(x, y));
		redrawNow();
		return;
	}
	if (gesture.kind === "free" || gesture.kind === "line") setHover(columnAt(x));
	emitDrag(dragGesture(gesture, values[chan], x, y));
	redrawNow();
}

function ondblclick(x: number, y: number): void {
	gesture = null;
	if (!inBars(y)) return;
	const k = columnAt(x);
	values[chan][k] = 0.5;
	outlet(0, paramName(chan, k), 0.5);
	outlet(1, paramName(chan, k), 0.5);
	redrawNow();
}

// ---- drawing (batched: one path and one fill or stroke per colour) -----------------------------------

const shades = memoByPalette((p: Palette) => ({
	grid: mixColor(p.disp, p.label, 0.1),
	focusCol: mixColor(p.disp, p.accent, 0.12),
	centre: mixColor(p.disp, p.label, 0.3),
	step: mixColor(p.disp, p.text, 0.85),
	riser: mixColor(p.disp, p.text, 0.35),
	bar: mixColor(p.disp, p.text, 0.62),
	barDim: mixColor(p.disp, p.text, 0.42),
	freqDim: mixColor(p.disp, p.freq, 0.35),
	ampDim: mixColor(p.disp, p.amp, 0.35),
	freqPark: mixColor(p.disp, p.freq, 0.3),
	ampPark: mixColor(p.disp, p.amp, 0.3),
	zone: mixColor(p.disp, p.label, 0.55),
	hatch: mixColor(p.disp, p.label, 0.35),
}));

function drawColumns(p: Palette, f: number): void {
	const c = shades(p);
	const mid = Math.round(OSC_Y + OSC_H / 2) - 0.5;
	if (f >= 0) {
		rgba(c.focusCol);
		roundRect(colX(f), 0, COL_W, H, 2);
		mgraphics.fill();
	}
	// oscillator strip: centre lines, the values as steps, the risers from the previous column
	rgba(c.centre);
	for (let k = 0; k < NV; k++) mgraphics.rectangle(colX(k) + 1, mid, 32, 1);
	mgraphics.fill();
	mgraphics.set_line_cap("butt");
	mgraphics.set_line_width(1.5);
	rgba(c.step);
	for (let k = 0; k < NV; k++) {
		const yy = oscY(st.osc[k]);
		mgraphics.move_to(colX(k) + 2, yy);
		mgraphics.line_to(colX(k) + 32, yy);
	}
	mgraphics.stroke();
	mgraphics.set_line_width(1);
	rgba(c.riser);
	for (let k = 1; k < NV; k++) {
		const x0 = colX(k);
		const ypv = oscY(st.osc[k - 1]);
		mgraphics.move_to(x0 - 2, ypv);
		mgraphics.line_to(x0 + 2, ypv);
		mgraphics.line_to(x0 + 2, oscY(st.osc[k]));
	}
	mgraphics.stroke();
	// one table band (r2): brightness = the slot's value; both reads' heads are drawn into it
	for (let k = 0; k < NV; k++) {
		const bw = k < NV - 1 ? 36 : 34;
		rgbaMix(p.disp, p.text, 0.06 + (0.7 * (st.slot[k] + 1)) / 2);
		mgraphics.rectangle(colX(k), FB_Y, bw, BAND_H);
		mgraphics.fill();
	}
	// bars: the grid, then the bars in at most two shades
	rgba(c.grid);
	for (let k = 0; k < NV; k++) mgraphics.rectangle(colX(k), BAR_Y, COL_W, BAR_H);
	mgraphics.fill();
	for (let pass = 0; pass < 2; pass++) {
		let any = false;
		for (let k = 0; k < NV; k++) {
			const bright = f < 0 || f === k;
			if (bright !== (pass === 0)) continue;
			const top = barTop(values[chan][k]);
			const bh = BAR_Y + BAR_H - top;
			if (bh <= 0.25) continue;
			mgraphics.rectangle(colX(k), top, COL_W, bh);
			any = true;
		}
		if (any) {
			rgba(pass === 0 ? c.bar : c.barDim);
			mgraphics.fill();
		}
	}
}

function drawHeads(p: Palette, f: number): void {
	const c = shades(p);
	// one band (r2): freq and amp heads together; a shared pixel column is split (blue upper, pink lower)
	const cells = headCells(st.frx, st.arx, f);
	for (let pass = 0; pass < 6; pass++) {
		const amp = pass >= 3;
		const kind = pass % 3;
		let any = false;
		for (const h of cells) {
			if (h.amp !== amp || h.kind !== kind) continue;
			mgraphics.rectangle(h.x, h.y, h.w, h.h);
			any = true;
		}
		if (!any) continue;
		rgba(kind === 0 ? (amp ? p.amp : p.freq) : kind === 1 ? (amp ? c.ampDim : c.freqDim) : amp ? c.ampPark : c.freqPark);
		mgraphics.fill();
	}
}

/**
 * The hatch, the zone line and its label. `readout` = the factor readout's box (xyinside 1) or null (v0.1).
 * With a readout the label avoids it (V10: below the line near the top, left of the readout, on a plate
 * over a tall bar or the hatch). Returns the zone line's y, or null.
 */
function drawZones(p: Palette, readout: Box | null): number | null {
	const c = shades(p);
	const m = st.xyf[chan];
	const band = beyondAudio(chan, m);
	let hatch: number[] | null = null;
	let lineY: number | null = null;
	mgraphics.set_line_width(1);
	if (band) {
		const y0 = barTop(band.hi);
		const y1 = barTop(band.lo);
		hatch = [y0, y1];
		rgba(c.hatch);
		for (const s of hatchSegments(0, y0, W, y1 - y0, 5)) {
			mgraphics.move_to(s[0], s[1]);
			mgraphics.line_to(s[2], s[3]);
		}
		mgraphics.stroke();
	}
	for (const z of zoneLines(chan, m, curves.power, curves.alt)) {
		const y = zoneY(z.value);
		rgba(c.zone);
		mgraphics.set_line_width(1);
		for (let x = 0; x < W; x += 6) {
			mgraphics.move_to(x, y);
			mgraphics.line_to(x + 3, y);
		}
		mgraphics.stroke();
		lineY = y;
		const isNull = z.mark === "null";
		let w = NULL_W;
		if (!isNull) {
			setFont(8, false);
			w = measure("20 Hz");
		}
		const lab = zoneLabel(y, w, readout, values[chan], hatch);
		if (lab.plate) {
			rgba(p.disp);
			roundRect(lab.box.x0 - 2, lab.box.y0 - 1, lab.box.x1 - lab.box.x0 + 4, lab.box.y1 - lab.box.y0 + 2, 2);
			mgraphics.fill();
		}
		if (isNull) nullSymbol(lab.box.x1 - 4, lab.below ? y + 5 : y - 5, 2.5, c.zone);
		else text("20 Hz", lab.box.x1, lab.below ? y + 8 : y - 2, c.zone, 8, false, "right");
	}
	return lineY;
}

function paint(): void {
	if (!prof.on) return paintFrame();
	const t0 = prof.now();
	paintFrame();
	prof.add("paint", prof.now() - t0);
}

function paintFrame(): void {
	const p = currentPalette();
	const w = mgraphics.size[0];
	const h = mgraphics.size[1];
	rgba(p.disp);
	roundRect(0, 0, w, h, 3);
	mgraphics.fill();
	const f = focus();
	const t0 = prof.on ? prof.now() : 0;
	drawColumns(p, f);
	const t1 = prof.on ? prof.now() : 0;
	drawHeads(p, f);
	const t2 = prof.on ? prof.now() : 0;
	if (!xyInside) drawZones(p, null);
	else {
		// variant c: the page's X/Y factor, top right of the bars, 8 pt in the style of the "20 Hz" label.
		// r2c: a compact chip in the display's background tone behind the text whenever something lies
		// under it (bar 8, the hatch while the factor is not 1.00, or the zone line: V10); the zone label
		// keeps out of the readout's box. The text in the quiet zone tone at 1.00, the label tone otherwise
		const s = factorText(st.xyf[chan]);
		const one = factorText(1);
		setFont(8, false);
		const rb = readoutBox(measure(s));
		const lineY = drawZones(p, rb);
		if (factorChip(s, one, values[chan][NV - 1], lineY)) {
			rgba(p.disp);
			roundRect(rb.x0, CHIP_Y0, rb.x1 - rb.x0, CHIP_Y1 - CHIP_Y0, 2);
			mgraphics.fill();
		}
		text(s, W - 2, FACTOR_BASE, s === one ? shades(p).zone : p.label, 8, false, "right");
	}
	if (prof.on) {
		const t3 = prof.now();
		prof.add("p_columns", t1 - t0);
		prof.add("p_heads", t2 - t1);
		prof.add("p_zones", t3 - t2);
	}
}
