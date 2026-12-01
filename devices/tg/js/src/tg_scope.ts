// tg_scope: the scope / network display of tg (v8ui 160 x 157 at face 380 6; gui.md §4.2).
// Bundled by tools/js-build.mjs into devices/tg/tg_scope.js (never edit that file).
// Pure logic: scope_model.ts (geometry, hit-testing), engine_model.ts (laws, buffers, footer).
// The message interface is documented for the shell generator in docs/shell-interface.md.
//
// Header "SCOPE · NET" (click switches; the shown view in bold) and, in the scope view, a Center pill.
// Scope: a 130-px square, x = freq read f, y = amp read a; the 8 voices as dots from the ring buffer
// ---tgscope with persistence by age (the newest `persist` ring frames, older ones fainter); the
// focus voice in the theme accent, the others dimmed to 40 %. X/Y pad: the crosshair at
// (Macro X, Macro Y); plain drag in the square writes both (outlet 0), double-click or Center resets.
// Network (net_model.ts): the ring of 8 voice nodes and the empty slot ∅ at the top; per voice a freq
// (solid blue) and an amp (dashed pink) arrow from its tail, a dot at the read position on a track inside
// the ring (freq outer, amp inner), to its node; a read of the voice's own slot is a small loop. Node fill
// = the slot's table value. Click a node = select that voice; no X/Y dragging. The focus voice's arrows
// are bright with heads, its tails bigger; its node has the accent ring.
// Rewiring (only after `rewire 1`, which only tg A's shell sends; gui.md §4.2, G14): drag a tail to
// another node or to ∅ = set that voice's Freq Read / Amp Read so its read position lands there (snapped
// to whole positions; Cmd = continuous). Values go to gen~ during the drag (outlet 0) and to the voices
// display (outlet 2), the parameter twin once at mouse-up (outlet 1), as the bar editor does. A press on a
// tail selects its voice; a press on empty space deselects. Footer: the focus voice in units (during a
// rewiring drag: who reads what and the value), else a hint.
//
// Messages in (inlet 0):
//   buffers <state> <scope>    names of buffer~ ---tgstate and ---tgscope; starts the timer (15 fps)
//   view <0|1>                 Scope, Net (the hidden Display View live.tab: recall and echo)
//   rewire <0|1>               the network view as an editor (default 0: tg B's shell never sends it)
//   persist <frames>           ring frames read per redraw, all voices together (8 .. 2048, rounded
//                              to a multiple of 8; default 640 = 80 points per voice, about 27 ms:
//                              gen~ writes 3000 points per voice and second, engine-interface.md §5.2);
//                              every SCOPE_STRIDE-th row of 8 is drawn (320 squares by default)
//   fps <n>                    frame rate (default 15)
//   profile <0|1>              profiler (devices/tg/test/paintprof/): 0 posts "tg_prof scope <json>"
//   fm1..bd8 <v>, lvl1..8 <v>, power <v>, alt <v>, macx <v>, macy <v>
//                              parameter values (the same "prepend <name>" messages gen~ gets)
//   hover <0..8>, select <0..8> the voices display's hovered / selected voice (1-based, 0 = none)
//   rolecolor <role> r g b [a], dark <0|1>   as in tg_voices
//   bang                       read the buffers and redraw
// Outlets:
//   0  macx <v>, macy <v>      the X/Y pad (drag, double-click, Center) -> the Macro X / Y dials
//      fr<k> <v>, ar<k> <v>    rewiring only: during the drag, each new value -> gen~ (the shell's
//                              `route macx macy` passes them on its reject outlet)
//   1  view <0|1>              a click on SCOPE / NET -> the hidden Display View live.tab
//      fr<k> <v>, ar<k> <v>    rewiring only: at mouse-up, once if the value changed -> the Value twin
//                              (the shell's `route view` reject outlet -> the twins' `route fm1 … bd8`)
//   2  hover <0..8>, select <0..8>   to the voices display
//      fr<k> <v>, ar<k> <v>    rewiring only: during the drag, so the voices display's bars follow
//
// Redraw (Live test 2026-12-01, §2.6; displays round 3, docs/display-cost.md): the timer runs at 15 fps
// (frame_model SCOPE_FPS, `fps` message); a frame is
// drawn only when the dots moved (ScopeDots.fill compares their positions to 0.5 px), the network or
// footer state changed (scopeStateKey) or a message / the mouse marked the display dirty. The dots
// are drawn as one path and one fill per group (focus / others) and brightness step: at most 12 fills.
// The ring is read with one block peek per channel and span (no per-sample reads, no concatenation).
//
// Max calls handlers by message name: they stay top-level function declarations (js-build checks).

import {
	CH_AMP,
	CH_BAND,
	CH_FM,
	CH_FREQ,
	MACRO_CENTER,
	NV,
	PERSIST_FRAMES,
	paramName,
	RING_FRAMES,
	SCOPE_STRIDE,
	STATE_FRAMES,
	ampRead,
	bandHz,
	decodeStateInto,
	emptyState,
	fmHz,
	footerText,
	freqRead,
	parseParamName,
	ringSpans,
} from "./engine_model.ts";
import { FrameKey, SCOPE_FPS, tickMs } from "./frame_model.ts";
import { Prof } from "./prof_model.ts";
import { mixColor, type Palette } from "./kit.ts";
import { currentPalette, fillRect, measure, memoByPalette, nullSymbol, nums, polyline, rgba, rgbaMix, roundRect, setDark, setFont, setOverride, text } from "./display_max.ts";
import {
	AGE_BUCKETS,
	CENTER_PILL,
	DOT_GROUPS,
	FOOTER_BASE,
	FOOTER_W,
	FOOTER_X,
	HEADER_BASE,
	NET_CX,
	NET_CY,
	NET_R,
	NET_TEXT_X,
	NODE_R,
	SCOPE_KEY_SIZE,
	SCOPE_TEXT_X,
	SQUARE,
	ScopeDots,
	VIEW_NET,
	VIEW_SCOPE,
	crossPoint,
	dashes,
	dotLevel,
	headerHit,
	inRect,
	macroAt,
	nodeAt,
	nullPoint,
	ringAngle,
	ringPoint,
	scopeStateKey,
} from "./scope_model.ts";
import {
	POS_MAX,
	TAIL_R,
	TAIL_R_FOCUS,
	arrowHead,
	netArrow,
	posAt,
	posReach,
	rewireText,
	tailAt,
	tailPoint,
	trackR,
	valueForPos,
	type ReadTarget,
} from "./net_model.ts";

inlets = 1;
outlets = 3;

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

let stateBuf: Buffer | null = null;
let scopeBuf: Buffer | null = null;
const st = emptyState();
const dots = new ScopeDots(RING_FRAMES);
let persistFrames = PERSIST_FRAMES;

const values: number[][] = [0, 1, 2, 3].map(() => new Array<number>(NV).fill(0.5));
const levels: number[] = new Array<number>(NV).fill(1);
const pv: Record<string, number> = { power: 0.504, alt: 0.504, macx: MACRO_CENTER, macy: MACRO_CENTER };
let viewValue = VIEW_SCOPE;
let hoverV = -1;
let selectV = -1;
let padDrag = false;

// ---- rewiring (net view as an editor; off until `rewire 1`) ----
let rewireOn = false;
/** A press closer than this to its start point (px) does not move a tail yet (a click only selects). */
const DRAG_DEAD = 3;
/** After mouse-up the tail stays at its target until the engine's 500-ms smoother has (nearly) got there. */
const PENDING_MS = 700;
interface Rewire {
	voice: number;
	ch: number;
	x0: number;
	y0: number;
	moved: boolean;
	/** the parameter value at mouse-down and the last value sent */
	v0: number;
	sent: number;
	target: ReadTarget | null;
	snapped: boolean;
}
let rw: Rewire | null = null;
/** per channel (CH_FREQ, CH_AMP) and voice: a target position shown until `until` (ms), or NaN */
const pendPos: number[][] = [new Array<number>(NV).fill(NaN), new Array<number>(NV).fill(NaN)];
const pendUntil: number[][] = [new Array<number>(NV).fill(0), new Array<number>(NV).fill(0)];

const key = new FrameKey(SCOPE_KEY_SIZE);
let dirty = true;

const timer = new Task(tick);
timer.interval = tickMs(SCOPE_FPS);

// ---- data ---------------------------------------------------------------------------------------

/** Read the state and, in the scope view, the ring; true when the picture changed. */
function readData(): boolean {
	if (stateBuf) {
		try {
			decodeStateInto(stateBuf.peek(1, 0, STATE_FRAMES), st);
		} catch (e) {
			// keep the last state
		}
	}
	let moved = false;
	const tr = prof.on ? prof.now() : 0;
	if (scopeBuf && viewValue === VIEW_SCOPE) {
		try {
			const spans = ringSpans(st.ring, persistFrames);
			if (spans.length) {
				const f0 = scopeBuf.peek(1, spans[0].start, spans[0].n);
				const a0 = scopeBuf.peek(2, spans[0].start, spans[0].n);
				const f1 = spans.length > 1 ? scopeBuf.peek(1, spans[1].start, spans[1].n) : null;
				const a1 = spans.length > 1 ? scopeBuf.peek(2, spans[1].start, spans[1].n) : null;
				moved = dots.fill(arr(f0), arr(a0), f1 && arr(f1), a1 && arr(a1), spans[0].start, focus(), SCOPE_STRIDE);
			}
		} catch (e) {
			// keep the last dots
		}
	}
	if (prof.on) prof.add("ring", prof.now() - tr);
	scopeStateKey(key, st, viewValue, focus());
	if (viewValue === VIEW_NET) netKey();
	return key.commit() || moved;
}

/** The network's part of the frame key beyond scopeStateKey: the read factors and the pending tails. */
function netKey(): void {
	key.pushQ(st.xyf[CH_FREQ], 0.001);
	key.pushQ(st.xyf[CH_AMP], 0.001);
	let pend = 0;
	const now = Date.now();
	for (let c = 0; c < 2; c++) {
		const ch = c === 0 ? CH_FREQ : CH_AMP;
		for (let k = 0; k < NV; k++) {
			if (Number.isNaN(pendPos[c][k])) continue;
			const live = ch === CH_FREQ ? st.frx[k] : st.arx[k];
			if (!st.live || now >= pendUntil[c][k] || Math.abs(live - pendPos[c][k]) < 0.05) pendPos[c][k] = NaN;
			else pend++;
		}
	}
	key.push(pend);
}

/** The read position drawn for voice k and channel ch: the dragged or pending target, else the engine's. */
function drawnPos(ch: number, k: number): number {
	if (rw && rw.voice === k && rw.ch === ch && rw.target) return rw.target.pos;
	const c = ch === CH_FREQ ? 0 : 1;
	if (!Number.isNaN(pendPos[c][k])) return pendPos[c][k];
	if (ch === CH_FREQ) return st.live ? st.frx[k] : freqRead(values[CH_FREQ][k], st.xyf[CH_FREQ], pv.alt);
	return st.live ? st.arx[k] : ampRead(values[CH_AMP][k], st.xyf[CH_AMP], pv.alt);
}

/** drawnPos for both channels, indexed by channel (for tailAt). */
const posTable: number[][] = [[], [], [], []];
function drawnTable(): number[][] {
	for (let k = 0; k < NV; k++) {
		posTable[CH_FREQ][k] = drawnPos(CH_FREQ, k);
		posTable[CH_AMP][k] = drawnPos(CH_AMP, k);
	}
	return posTable;
}

function arr(x: unknown): ArrayLike<number> {
	return typeof x === "number" ? [x] : (x as ArrayLike<number>);
}

/** Redraw now (mouse, view and page changes): the next tick does not repeat it. */
function redrawNow(): void {
	dirty = false;
	mgraphics.redraw();
}

/** Redraw now if the timer is not running yet, else at the next tick (coalesces message bursts). */
function invalidate(): void {
	dirty = true;
	if (!timer.running) mgraphics.redraw();
}

function tick(): void {
	const t0 = prof.on ? prof.now() : 0;
	const changedNow = readData();
	if (prof.on) prof.add("tick", prof.now() - t0);
	if (changedNow || dirty) {
		dirty = false;
		mgraphics.redraw();
	}
}

function focus(): number {
	return hoverV >= 0 ? hoverV : selectV;
}

// ---- message handlers ---------------------------------------------------------------------------

function buffers(state: string, scope: string): void {
	stateBuf = state ? new Buffer(String(state)) : null;
	scopeBuf = scope ? new Buffer(String(scope)) : null;
	dots.invalidate();
	key.invalidate();
	readData();
	if (!timer.running) timer.repeat();
	redrawNow();
}

function view(v: number): void {
	const nv = Number(v) ? VIEW_NET : VIEW_SCOPE;
	padDrag = false;
	if (nv === viewValue) return;
	rw = null;
	viewValue = nv;
	dots.invalidate();
	readData();
	redrawNow();
}

/** The network view as an editor (rewiring by dragging tails): 1 on, 0 off (default; tg B never sends it). */
function rewire(v: number): void {
	const on = Boolean(Number(v));
	if (on === rewireOn) return;
	rewireOn = on;
	rw = null;
	invalidate();
}

/** Frame rate of the display (its timer; default SCOPE_FPS = 15; 1 .. 60). */
function fps(v: number): void {
	timer.interval = tickMs(Number(v));
}

function persist(v: number): void {
	const n = Math.round(Number(v) / NV) * NV;
	if (n >= 8 && n <= RING_FRAMES) persistFrames = n;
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

/** Parameter values: fm1..bd8, lvl1..8, power, alt, macx, macy (other names are ignored). */
function anything(...args: unknown[]): void {
	const name = String(messagename);
	const n = Number(args[0]);
	if (!Number.isFinite(n)) return;
	if (name in pv) {
		// the pad owns Macro X / Y while dragging (the dials echo what it sent)
		if (padDrag && (name === "macx" || name === "macy")) return;
		if (pv[name] === n) return;
		pv[name] = n;
		if ((name === "macx" || name === "macy") && viewValue !== VIEW_SCOPE) return;
		if ((name === "power" || name === "alt") && focus() < 0 && st.live) return;
	} else {
		const p = parseParamName(name);
		if (!p) return;
		const voice = "lvl" in p ? p.lvl : p.v;
		// a rewiring drag owns its parameter until mouse-up (the twin echoes the final value afterwards)
		if (rw && !("lvl" in p) && p.ch === rw.ch && p.v === rw.voice) return;
		if ("lvl" in p) {
			if (levels[p.lvl] === n) return;
			levels[p.lvl] = n;
		} else {
			if (values[p.ch][p.v] === n) return;
			values[p.ch][p.v] = n;
		}
		// drawn only in the footer (the focus voice) and, with the DSP off, in the network's arrows
		if (voice !== focus() && (st.live || viewValue !== VIEW_NET)) return;
	}
	invalidate();
}

function bang(): void {
	readData();
	redrawNow();
}

/** Profiling (devices/tg/test/paintprof/): profile 1 starts, profile 0 posts "tg_prof scope <json>". */
const prof = new Prof();
function profile(v: number): void {
	if (Number(v)) prof.start();
	else if (prof.on) post(`tg_prof scope ${JSON.stringify(prof.stop())}\n`);
}

function notifydeleted(): void {
	timer.cancel();
}

// ---- mouse --------------------------------------------------------------------------------------

function setMacro(mx: number, my: number): void {
	if (mx !== pv.macx) outlet(0, "macx", mx);
	if (my !== pv.macy) outlet(0, "macy", my);
	pv.macx = mx;
	pv.macy = my;
	redrawNow();
}

function setView(v: number): void {
	if (v === viewValue) return;
	viewValue = v;
	padDrag = false;
	outlet(1, "view", v);
	dots.invalidate();
	readData();
	redrawNow();
}

function setHover(k: number): void {
	if (k === hoverV) return;
	hoverV = k;
	outlet(2, "hover", k + 1);
	redrawNow();
}

function onclick(x: number, y: number): void {
	const hh = headerHit(x, y, viewValue);
	if (hh === "scope") return setView(VIEW_SCOPE);
	if (hh === "net") return setView(VIEW_NET);
	if (hh === "center") return setMacro(MACRO_CENTER, MACRO_CENTER);
	if (viewValue === VIEW_SCOPE) {
		if (inRect(x, y, SQUARE)) {
			padDrag = true;
			const [mx, my] = macroAt(x, y);
			setMacro(mx, my);
		}
		return;
	}
	const k = nodeAt(x, y);
	if (k >= 0 && k !== selectV) {
		selectV = k;
		outlet(2, "select", k + 1);
		redrawNow();
	}
	if (k >= 0 || !rewireOn) return;
	// rewiring: a press on a tail grabs it (and selects its voice); a press on empty space deselects
	const t = tailAt(x, y, drawnTable(), focus());
	if (t) {
		const v0 = values[t.ch][t.voice];
		rw = { voice: t.voice, ch: t.ch, x0: x, y0: y, moved: false, v0, sent: v0, target: null, snapped: true };
		if (t.voice !== selectV) {
			selectV = t.voice;
			outlet(2, "select", t.voice + 1);
		}
		redrawNow();
		return;
	}
	if (selectV >= 0) {
		selectV = -1;
		outlet(2, "select", 0);
		redrawNow();
	}
}

/** One drag event of a rewiring gesture (but = 0: mouse-up). */
function rewireDrag(g: Rewire, x: number, y: number, but: number, cmd: number): void {
	const name = paramName(g.ch, g.voice);
	if (!but) {
		// mouse-up: the twin once, if the value changed (gui.md §5 write policy)
		rw = null;
		if (g.sent !== g.v0) {
			outlet(1, name, g.sent);
			if (st.live && g.target) {
				const c = g.ch === CH_FREQ ? 0 : 1;
				pendPos[c][g.voice] = g.target.pos;
				pendUntil[c][g.voice] = Date.now() + PENDING_MS;
			}
		}
		redrawNow();
		return;
	}
	if (!g.moved && Math.hypot(x - g.x0, y - g.y0) < DRAG_DEAD) return;
	g.moved = true;
	g.snapped = !cmd;
	g.target = valueForPos(g.ch, posAt(x, y, g.snapped), st.xyf[g.ch], pv.alt);
	if (g.target.value !== g.sent) {
		g.sent = g.target.value;
		values[g.ch][g.voice] = g.sent;
		outlet(0, name, g.sent);
		outlet(2, name, g.sent);
	}
	redrawNow();
}

function ondrag(x: number, y: number, but: number, cmd: number): void {
	if (rw) return rewireDrag(rw, x, y, but, cmd);
	if (!padDrag) return;
	if (!but) {
		padDrag = false;
		return;
	}
	const [mx, my] = macroAt(x, y);
	setMacro(mx, my);
}

function ondblclick(x: number, y: number): void {
	padDrag = false;
	if (viewValue === VIEW_SCOPE && inRect(x, y, SQUARE)) setMacro(MACRO_CENTER, MACRO_CENTER);
}

function onidle(x: number, y: number): void {
	if (viewValue !== VIEW_NET) return;
	let k = nodeAt(x, y);
	if (k < 0 && rewireOn) {
		// over a tail: hover the voice it would grab
		const t = tailAt(x, y, drawnTable(), selectV);
		if (t) k = t.voice;
	}
	setHover(k);
}

function onidleout(): void {
	if (viewValue === VIEW_NET) setHover(-1);
}

// ---- drawing ------------------------------------------------------------------------------------

const shades = memoByPalette((p: Palette) => ({
	dl: mixColor(p.disp, p.label, 0.55),
	pill: mixColor(p.disp, p.label, 0.5),
	axis: mixColor(p.disp, p.label, 0.12),
	ring: mixColor(p.disp, p.label, 0.22),
	nullCol: mixColor(p.disp, p.label, 0.7),
}));

function drawHeader(p: Palette): void {
	const c = shades(p);
	const scope = viewValue === VIEW_SCOPE;
	text("SCOPE", SCOPE_TEXT_X, HEADER_BASE, scope ? p.text : c.dl, 9.5, scope);
	text("NET", NET_TEXT_X, HEADER_BASE, scope ? c.dl : p.text, 9.5, !scope);
	if (scope) {
		const r = CENTER_PILL;
		rgba(c.pill);
		mgraphics.set_line_width(1);
		roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 5.5);
		mgraphics.stroke();
		text("Center", r.x + r.w / 2 + 0.5, r.y + 9, c.dl, 8, false, "center");
	}
}

function drawScope(p: Palette, f: number): void {
	const s = SQUARE;
	fillRect(s.x + Math.floor(s.w / 2), s.y, 1, s.h, shades(p).axis);
	fillRect(s.x, s.y + Math.floor(s.h / 2), s.w, 1, shades(p).axis);
	// dots: one path and one fill per group and brightness step
	for (let g = 0; g < DOT_GROUPS; g++) {
		const on = g === 1;
		const col = on ? p.accent : p.text;
		const dimmed = f >= 0 && !on ? 0.4 : 1;
		const sz = on ? 1.6 : 1.2;
		const hs = sz / 2;
		for (let b = 0; b < AGE_BUCKETS; b++) {
			const list = g * AGE_BUCKETS + b;
			const n = dots.counts[list];
			if (!n) continue;
			const o = list * dots.cap * 2;
			for (let i = 0; i < n; i++) mgraphics.rectangle(dots.xy[o + 2 * i] - hs, dots.xy[o + 2 * i + 1] - hs, sz, sz);
			rgbaMix(p.disp, col, dotLevel((b + 0.5) / AGE_BUCKETS) * dimmed);
			mgraphics.fill();
		}
	}
	// the X/Y crosshair
	const [cx, cy] = crossPoint(pv.macx, pv.macy);
	rgba(p.accent);
	mgraphics.set_line_width(1.4);
	mgraphics.ellipse(cx - 5, cy - 5, 10, 10);
	mgraphics.stroke();
	mgraphics.set_line_width(1.2);
	mgraphics.set_line_cap("butt");
	mgraphics.move_to(cx - 9, cy);
	mgraphics.line_to(cx - 6, cy);
	mgraphics.move_to(cx + 6, cy);
	mgraphics.line_to(cx + 9, cy);
	mgraphics.move_to(cx, cy - 9);
	mgraphics.line_to(cx, cy - 6);
	mgraphics.move_to(cx, cy + 6);
	mgraphics.line_to(cx, cy + 9);
	mgraphics.stroke();
}

function drawNet(p: Palette, f: number): void {
	const c = shades(p);
	rgba(c.ring);
	mgraphics.set_line_width(1);
	mgraphics.ellipse(NET_CX - NET_R, NET_CY - NET_R, 2 * NET_R, 2 * NET_R);
	mgraphics.stroke();
	const [ex, ey] = nullPoint();
	rgba(p.disp);
	mgraphics.ellipse(ex - 6, ey - 6, 12, 12);
	mgraphics.fill();
	nullSymbol(ex, ey, 3.5, c.nullCol);
	const fr = (k: number): number => drawnPos(CH_FREQ, k);
	const ar = (k: number): number => drawnPos(CH_AMP, k);
	// rewiring drag at an X/Y factor below 1: the reachable stretch of the dragged tail's track (the tail
	// stops at its end; beyond it no value reaches)
	const reach = rw && rw.target ? posReach(rw.ch, st.xyf[rw.ch], pv.alt) : POS_MAX;
	if (rw && rw.target && reach < POS_MAX) {
		rgbaMix(p.disp, rw.ch === CH_FREQ ? p.freq : p.amp, 0.35);
		mgraphics.set_line_width(2);
		mgraphics.set_line_cap("round");
		const a0 = ringAngle(0);
		const a1 = ringAngle(reach);
		const r = trackR(rw.ch);
		mgraphics.move_to(NET_CX + Math.cos(a0) * r, NET_CY + Math.sin(a0) * r);
		mgraphics.arc(NET_CX, NET_CY, r, a0, Math.max(a0 + 0.001, a1));
		mgraphics.stroke();
	}
	// arrows and tails: the dimmed ones first (one stroke / fill per colour), then the focus voice's on top
	mgraphics.set_line_cap("butt");
	const level = f < 0 ? 0.6 : 0.25;
	mgraphics.set_line_width(1);
	rgbaMix(p.disp, p.freq, level);
	for (let k = 0; k < NV; k++) if (k !== f) polyline(netArrow(fr(k), k, CH_FREQ));
	mgraphics.stroke();
	for (let k = 0; k < NV; k++) if (k !== f) tailPath(fr(k), CH_FREQ, TAIL_R);
	mgraphics.fill();
	rgbaMix(p.disp, p.amp, level);
	for (let k = 0; k < NV; k++) if (k !== f) for (const seg of dashes(netArrow(ar(k), k, CH_AMP))) polyline(seg);
	mgraphics.stroke();
	for (let k = 0; k < NV; k++) if (k !== f) tailPath(ar(k), CH_AMP, TAIL_R);
	mgraphics.fill();
	if (f >= 0) {
		mgraphics.set_line_width(1.3);
		const pf = netArrow(fr(f), f, CH_FREQ);
		rgba(p.freq);
		polyline(pf);
		mgraphics.stroke();
		polyline(arrowHead(pf));
		mgraphics.close_path();
		tailPath(fr(f), CH_FREQ, TAIL_R_FOCUS);
		mgraphics.fill();
		const pa = netArrow(ar(f), f, CH_AMP);
		rgba(p.amp);
		for (const seg of dashes(pa)) polyline(seg);
		mgraphics.stroke();
		polyline(arrowHead(pa));
		mgraphics.close_path();
		tailPath(ar(f), CH_AMP, TAIL_R_FOCUS);
		mgraphics.fill();
	}
	// rewiring drag: the grabbed tail ringed in the accent, the node (or ∅) it lands on ringed in its colour
	if (rw && rw.target) {
		const [tx, ty] = tailPoint(rw.target.pos, rw.ch);
		rgba(p.accent);
		mgraphics.set_line_width(1.2);
		mgraphics.ellipse(tx - TAIL_R_FOCUS - 2, ty - TAIL_R_FOCUS - 2, 2 * TAIL_R_FOCUS + 4, 2 * TAIL_R_FOCUS + 4);
		mgraphics.stroke();
	}
	const landing = rw && rw.target && Math.abs(rw.target.pos - Math.round(rw.target.pos)) < 0.005 ? Math.round(rw.target.pos) : -1;
	for (let k = 0; k < NV; k++) {
		const [nx, ny] = ringPoint(k);
		const tv = Math.abs(st.slot[k]);
		rgbaMix(p.disp, p.text, 0.15 + 0.6 * tv);
		mgraphics.ellipse(nx - NODE_R, ny - NODE_R, 2 * NODE_R, 2 * NODE_R);
		mgraphics.fill();
		if (k === f || k === landing) {
			rgba(k === landing && rw ? (rw.ch === CH_FREQ ? p.freq : p.amp) : p.accent);
			mgraphics.set_line_width(1.5);
			mgraphics.ellipse(nx - NODE_R, ny - NODE_R, 2 * NODE_R, 2 * NODE_R);
			mgraphics.stroke();
		}
		text(String(k + 1), nx + 0.5, ny + 3.5, tv > 0.55 ? p.disp : p.text, 9.5, false, "center");
	}
	if (landing === POS_MAX && rw) {
		rgba(rw.ch === CH_FREQ ? p.freq : p.amp);
		mgraphics.set_line_width(1.5);
		mgraphics.ellipse(ex - 6, ey - 6, 12, 12);
		mgraphics.stroke();
	}
}

/** Add a tail marker to the path: a dot at read position pos on the channel's track. */
function tailPath(pos: number, ch: number, r: number): void {
	const [x, y] = tailPoint(pos, ch);
	mgraphics.ellipse(x - r, y - r, 2 * r, 2 * r);
}

function drawFooter(p: Palette, f: number): void {
	if (rw && rw.target) {
		text(rewireText(rw.voice, rw.ch, rw.target, rw.snapped), FOOTER_X, FOOTER_BASE, p.text, 8.5);
		return;
	}
	if (f >= 0) {
		const live = st.live;
		const u = {
			voice: f,
			fm: fmHz(values[CH_FM][f], st.xyf[CH_FM], pv.power),
			frx: live ? st.frx[f] : freqRead(values[CH_FREQ][f], st.xyf[CH_FREQ], pv.alt),
			arx: live ? st.arx[f] : ampRead(values[CH_AMP][f], st.xyf[CH_AMP], pv.alt),
			band: bandHz(values[CH_BAND][f], st.xyf[CH_BAND]),
			level: levels[f],
		};
		setFont(8.5);
		text(footerText(u, FOOTER_W, measure), FOOTER_X, FOOTER_BASE, p.text, 8.5);
		return;
	}
	const hint = viewValue === VIEW_SCOPE ? "x freq read · y amp read" : rewireOn ? "drag a dot: rewire · click: select" : "click a node: select";
	text(hint, FOOTER_X, FOOTER_BASE, shades(p).dl, 8);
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
	drawHeader(p);
	const t1 = prof.on ? prof.now() : 0;
	if (viewValue === VIEW_SCOPE) drawScope(p, f);
	else drawNet(p, f);
	const t2 = prof.on ? prof.now() : 0;
	drawFooter(p, f);
	if (prof.on) {
		const t3 = prof.now();
		prof.add("p_header", t1 - t0);
		prof.add("p_view", t2 - t1);
		prof.add("p_footer", t3 - t2);
	}
}
