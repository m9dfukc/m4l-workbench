// tg_voices: the voices display of tg (v8ui 288 x 94 at face 48 7; gui.md §4.1 and §5).
// Bundled by tools/js-build.mjs into devices/tg/tg_voices.js (never edit that file).
// Pure logic: voices_model.ts (geometry, gestures, fold), engine_model.ts (laws, state buffer).
// The message interface is documented for the shell generator in docs/shell-interface.md.
//
// Per voice column (34 px at x = 36 k): the raw oscillator as a stepped line (y 0-10), the freq and
// amp table bands (y 13-16, 18-21) with the read heads (blue freq, pink amp), the bars of the selected
// channel (y 24-91) with the zone lines. Hover or drag on a column highlights that voice here and,
// through outlet 2, in the scope.
// Editing (Edit Mode): Draw = freehand, Shift = line from the press point, Cmd = one bar fine (x 0.1),
// double-click = 0.5; Morph = all bars by the same delta, folded at 0 and 1; Rand = every bar by
// w_k x delta (w_k in [-1, 1] drawn at the press), folded.
// Write policy (gui.md §5, check 13): during a drag each changed value goes out on outlet 0 (the shell
// routes it to gen~); at mouse-up each changed value goes out once on outlet 1 (the shell routes it to
// that parameter's live.numbox twin).
//
// Messages in (inlet 0):
//   buffers <state>            name of buffer~ ---tgstate (the shell resolves ---); starts the timer (20 ticks/s; engine-driven redraws at 10 fps)
//   channel <0..3>             the selected channel: FM, Freq, Amp, Band (Edit Channel tab)
//   editmode <0..2>            Draw, Morph, Rand (Edit Mode tab)
//   fm1..fm8 fr1.. ar1.. bd1..8 <v>, lvl1..8 <v>, power <v>, alt <v>
//                              parameter values (the same "prepend <name>" messages gen~ gets)
//   hover <0..8>, select <0..8> the scope's hovered / selected voice (1-based, 0 = none)
//   rolecolor <role> r g b [a] colour override (roles: disp text label freq amp accent track field)
//   dark <0|1>                 force the dark or light palette (default: from Live's theme)
//   fps <n>                    rate of the engine-driven redraws (default 10; edits and hover repaint at once)
//   profile <0|1>              profiler (devices/tg/test/paintprof/): 0 posts "tg_prof voices <json>"
//   bang                       read the state buffer and redraw
// Outlets:
//   0  <name> <value>          during a drag: values for gen~ ("fm3 0.42")
//   1  <name> <value>          at mouse-up / double-click: values for the live.numbox twins
//   2  hover <0..8>, select <0..8>   to the scope
//   3  flash <1..8> <0|1>      sync flash of a voice's Sync menu (on at a reset, off after >= 80 ms);
//      xy <text>               the selected channel's X/Y factor ("×1.12") for the page column comment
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
import { currentPalette, memoByPalette, nullSymbol, nums, rgba, rgbaMix, roundRect, setDark, setOverride, text } from "./display_max.ts";
import {
	AB_Y,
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
	headParked,
	headX,
	hoverAt,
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
const curves = { power: 0.504, alt: 0.504 };
let chan = 0;
let editMode = 0;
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
	// table bands: brightness = the slot's value (both bands show the shared table)
	for (let k = 0; k < NV; k++) {
		const bw = k < NV - 1 ? 36 : 34;
		rgbaMix(p.disp, p.text, 0.06 + (0.7 * (st.slot[k] + 1)) / 2);
		mgraphics.rectangle(colX(k), FB_Y, bw, BAND_H);
		mgraphics.rectangle(colX(k), AB_Y, bw, BAND_H);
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
	// passes: 0 freq full, 1 freq dim, 2 freq parked, 3 amp full, 4 amp dim, 5 amp parked
	for (let pass = 0; pass < 6; pass++) {
		const amp = pass >= 3;
		const kind = pass % 3;
		const by = amp ? AB_Y : FB_Y;
		let any = false;
		for (let k = 0; k < NV; k++) {
			const pos = amp ? st.arx[k] : st.frx[k];
			const x = Math.round(headX(pos));
			const parked = headParked(pos);
			const thisKind = parked ? 2 : f >= 0 && f !== k ? 1 : 0;
			if (thisKind !== kind) continue;
			if (!parked && f >= 0 && f === k) mgraphics.rectangle(x - 1, by, 2, BAND_H);
			else mgraphics.rectangle(x, by, 1, BAND_H);
			any = true;
		}
		if (!any) continue;
		rgba(kind === 0 ? (amp ? p.amp : p.freq) : kind === 1 ? (amp ? c.ampDim : c.freqDim) : amp ? c.ampPark : c.freqPark);
		mgraphics.fill();
	}
}

function drawZones(p: Palette): void {
	const c = shades(p);
	const m = st.xyf[chan];
	const band = beyondAudio(chan, m);
	mgraphics.set_line_width(1);
	if (band) {
		const y0 = barTop(band.hi);
		const y1 = barTop(band.lo);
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
		if (z.mark === "null") nullSymbol(W - 6, y - 5, 2.5, c.zone);
		else text("20 Hz", W - 2, y - 2, c.zone, 8, false, "right");
	}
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
	drawZones(p);
	if (prof.on) {
		const t3 = prof.now();
		prof.add("p_columns", t1 - t0);
		prof.add("p_heads", t2 - t1);
		prof.add("p_zones", t3 - t2);
	}
}
