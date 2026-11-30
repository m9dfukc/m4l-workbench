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
//   buffers <state>            name of buffer~ ---tgstate (the shell resolves ---); starts the 30 fps timer
//   channel <0..3>             the selected channel: FM, Freq, Amp, Band (Edit Channel tab)
//   editmode <0..2>            Draw, Morph, Rand (Edit Mode tab)
//   fm1..fm8 fr1.. ar1.. bd1..8 <v>, lvl1..8 <v>, power <v>, alt <v>
//                              parameter values (the same "prepend <name>" messages gen~ gets)
//   hover <0..8>, select <0..8> the scope's hovered / selected voice (1-based, 0 = none)
//   rolecolor <role> r g b [a] colour override (roles: disp text label freq amp accent track field)
//   dark <0|1>                 force the dark or light palette (default: from Live's theme)
//   bang                       read the state buffer and redraw
// Outlets:
//   0  <name> <value>          during a drag: values for gen~ ("fm3 0.42")
//   1  <name> <value>          at mouse-up / double-click: values for the live.numbox twins
//   2  hover <0..8>, select <0..8>   to the scope
//   3  flash <1..8> <0|1>      sync flash of a voice's Sync menu (on at a reset, off after >= 80 ms);
//      xy <text>               the selected channel's X/Y factor ("×1.12") for the page column comment
//
// Max calls handlers by message name: they stay top-level function declarations (js-build checks).

import {
	NV,
	beyondAudio,
	changedResets,
	decodeState,
	emptyState,
	factorText,
	paramName,
	parseParamName,
	STATE_FRAMES,
	zoneLines,
	type EngineState,
} from "./engine_model.ts";
import { mixColor, type Palette, type RGBA } from "./kit.ts";
import { currentPalette, fillRect, nullSymbol, nums, rgba, roundRect, setDark, setOverride, text } from "./display_max.ts";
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
	zoneY,
	type Gesture,
} from "./voices_model.ts";

inlets = 1;
outlets = 4;

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

const FPS_INTERVAL_MS = 33; // <= 30 fps
const FLASH_MS = 80; // gui.md §4.3

let stateBuf: Buffer | null = null;
let st: EngineState = emptyState();
let prevResets: number[] | null = null;
const flashUntil: number[] = new Array<number>(NV).fill(0);
let lastXy = "";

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

const timer = new Task(tick);
timer.interval = FPS_INTERVAL_MS;

// ---- data ---------------------------------------------------------------------------------------

function readState(): void {
	if (!stateBuf) return;
	try {
		st = decodeState(stateBuf.peek(1, 0, STATE_FRAMES));
	} catch (e) {
		st = emptyState();
	}
}

function tick(): void {
	readState();
	const now = Date.now();
	for (const v of changedResets(prevResets, st.resets)) {
		if (flashUntil[v] === 0) outlet(3, "flash", v + 1, 1);
		flashUntil[v] = now + FLASH_MS;
	}
	prevResets = st.resets.slice();
	for (let v = 0; v < NV; v++) {
		if (flashUntil[v] !== 0 && now >= flashUntil[v]) {
			flashUntil[v] = 0;
			outlet(3, "flash", v + 1, 0);
		}
	}
	sendFactor();
	mgraphics.redraw();
}

function sendFactor(): void {
	const s = factorText(st.xyf[chan]);
	if (s !== lastXy) {
		lastXy = s;
		outlet(3, "xy", s);
	}
}

function focus(): number {
	return hoverV >= 0 ? hoverV : selectV;
}

// ---- message handlers ---------------------------------------------------------------------------

function buffers(state: string): void {
	stateBuf = state ? new Buffer(String(state)) : null;
	prevResets = null;
	readState();
	if (!timer.running) timer.repeat();
	mgraphics.redraw();
}

function channel(v: number): void {
	const c = Math.round(Number(v));
	if (!(c >= 0 && c <= 3)) return;
	chan = c;
	gesture = null;
	sendFactor();
	mgraphics.redraw();
}

function editmode(v: number): void {
	const m = Math.round(Number(v));
	if (m >= 0 && m <= 2) editMode = m;
}

function hover(v: number): void {
	const k = Math.round(Number(v)) - 1;
	hoverV = k >= 0 && k < NV ? k : -1;
	mgraphics.redraw();
}

function select(v: number): void {
	const k = Math.round(Number(v)) - 1;
	selectV = k >= 0 && k < NV ? k : -1;
	mgraphics.redraw();
}

function rolecolor(role: string, ...c: number[]): void {
	if (setOverride(String(role), nums(c))) mgraphics.redraw();
}

function dark(v: number): void {
	setDark(Number(v));
	mgraphics.redraw();
}

/** Parameter values: fm1..bd8, lvl1..8, power, alt (other names are ignored). */
function anything(...args: unknown[]): void {
	const name = String(messagename);
	const n = Number(args[0]);
	if (!Number.isFinite(n)) return;
	if (name === "power" || name === "alt") {
		curves[name] = n;
	} else {
		const p = parseParamName(name);
		if (!p) return;
		if ("lvl" in p) levels[p.lvl] = n;
		else {
			// a drag owns its channel until mouse-up (the twins echo the final values afterwards)
			if (gesture && p.ch === chan) return;
			values[p.ch][p.v] = Math.max(0, Math.min(1, n));
		}
	}
	mgraphics.redraw();
}

function bang(): void {
	readState();
	mgraphics.redraw();
}

function notifydeleted(): void {
	timer.cancel();
}

// ---- mouse --------------------------------------------------------------------------------------

function setHover(k: number): void {
	if (k === hoverV) return;
	hoverV = k;
	outlet(2, "hover", k + 1);
	mgraphics.redraw();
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
		mgraphics.redraw();
		return;
	}
	const r = startGesture(editMode, values[chan], x, y, Boolean(shift), Boolean(cmd));
	gesture = r.g;
	sent = values[chan].slice();
	emitDrag(r.vals);
	mgraphics.redraw();
}

function ondrag(x: number, y: number, but: number): void {
	if (!gesture) return;
	if (!but) {
		// mouse-up: each changed twin once (gui.md §5)
		const g = gesture;
		gesture = null;
		for (const k of changed(g.snap, values[chan])) outlet(1, paramName(chan, k), round5(values[chan][k]));
		setHover(hoverAt(x, y));
		mgraphics.redraw();
		return;
	}
	if (gesture.kind === "free" || gesture.kind === "line") setHover(columnAt(x));
	emitDrag(dragGesture(gesture, values[chan], x, y));
	mgraphics.redraw();
}

function ondblclick(x: number, y: number): void {
	gesture = null;
	if (!inBars(y)) return;
	const k = columnAt(x);
	values[chan][k] = 0.5;
	outlet(0, paramName(chan, k), 0.5);
	outlet(1, paramName(chan, k), 0.5);
	mgraphics.redraw();
}

// ---- drawing ------------------------------------------------------------------------------------

function drawColumns(p: Palette, f: number): void {
	const grid = mixColor(p.disp, p.label, 0.1);
	const mid = OSC_Y + OSC_H / 2;
	for (let k = 0; k < NV; k++) {
		const x0 = colX(k);
		if (f === k) {
			rgba(mixColor(p.disp, p.accent, 0.12));
			roundRect(x0, 0, COL_W, H, 2);
			mgraphics.fill();
		}
		// oscillator strip: centre line, the value as a step, the riser from the previous column
		fillRect(x0 + 1, Math.round(mid) - 0.5, 32, 1, mixColor(p.disp, p.label, 0.3));
		const yy = oscY(st.osc[k]);
		mgraphics.set_line_cap("butt");
		mgraphics.set_line_width(1.5);
		rgba(mixColor(p.disp, p.text, 0.85));
		mgraphics.move_to(x0 + 2, yy);
		mgraphics.line_to(x0 + 32, yy);
		mgraphics.stroke();
		if (k > 0) {
			const ypv = oscY(st.osc[k - 1]);
			mgraphics.set_line_width(1);
			rgba(mixColor(p.disp, p.text, 0.35));
			mgraphics.move_to(x0 - 2, ypv);
			mgraphics.line_to(x0 + 2, ypv);
			mgraphics.line_to(x0 + 2, yy);
			mgraphics.stroke();
		}
		// table bands: brightness = the slot's value (both bands show the shared table)
		const tb = mixColor(p.disp, p.text, 0.06 + (0.7 * (st.slot[k] + 1)) / 2);
		for (const by of [FB_Y, AB_Y]) fillRect(x0, by, k < NV - 1 ? 36 : 34, BAND_H, tb);
		// bars
		rgba(grid);
		roundRect(x0, BAR_Y, COL_W, BAR_H, 1);
		mgraphics.fill();
		const v = values[chan][k];
		const top = barTop(v);
		const bh = BAR_Y + BAR_H - top;
		if (bh > 0.25) {
			rgba(mixColor(p.disp, p.text, f < 0 || f === k ? 0.62 : 0.42));
			roundRect(x0, top, COL_W, bh, 1);
			mgraphics.fill();
		}
	}
}

function drawHeads(p: Palette, f: number): void {
	for (let k = 0; k < NV; k++) {
		for (const [by, pos, col] of [
			[FB_Y, st.frx[k], p.freq],
			[AB_Y, st.arx[k], p.amp],
		] as [number, number, RGBA][]) {
			const x = Math.round(headX(pos));
			if (headParked(pos)) {
				fillRect(x, by, 1, BAND_H, mixColor(p.disp, col, 0.3));
			} else if (f >= 0 && f === k) {
				fillRect(x - 1, by, 2, BAND_H, col);
			} else {
				fillRect(x, by, 1, BAND_H, f >= 0 ? mixColor(p.disp, col, 0.35) : col);
			}
		}
	}
}

function drawZones(p: Palette): void {
	const m = st.xyf[chan];
	const zc = mixColor(p.disp, p.label, 0.55);
	const band = beyondAudio(chan, m);
	if (band) {
		const y0 = barTop(band.hi);
		const y1 = barTop(band.lo);
		rgba(mixColor(p.disp, p.label, 0.35));
		mgraphics.set_line_width(1);
		for (const s of hatchSegments(0, y0, W, y1 - y0, 5)) {
			mgraphics.move_to(s[0], s[1]);
			mgraphics.line_to(s[2], s[3]);
		}
		mgraphics.stroke();
	}
	for (const z of zoneLines(chan, m, curves.power, curves.alt)) {
		const y = zoneY(z.value);
		rgba(zc);
		mgraphics.set_line_width(1);
		for (let x = 0; x < W; x += 6) {
			mgraphics.move_to(x, y);
			mgraphics.line_to(x + 3, y);
		}
		mgraphics.stroke();
		if (z.mark === "null") nullSymbol(W - 6, y - 5, 2.5, zc);
		else text("20 Hz", W - 2, y - 2, zc, 8, false, "right");
	}
}

function paint(): void {
	const p = currentPalette();
	const w = mgraphics.size[0];
	const h = mgraphics.size[1];
	rgba(p.disp);
	roundRect(0, 0, w, h, 3);
	mgraphics.fill();
	const f = focus();
	drawColumns(p, f);
	drawHeads(p, f);
	drawZones(p);
}
