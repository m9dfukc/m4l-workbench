// tg_c_scope: the scope / network display of tg C "Chord" (v8ui 160 x 157 at face 380 6;
// docs/variant-c.md). Bundled by tools/js-build.mjs into devices/tg/tg_c_scope.js (never edit that file).
// Displays round 3 (docs/display-cost.md) ported from A: 15 fps (`fps` message), every other ring row drawn
// (SCOPE_STRIDE), `profile <0|1>` profiler.
// A copy of tg_scope.ts (A's display, round 2 of 2026-12-01: 20 fps, redraw only on a change key or a
// dirty flag; docs/shell-interface.md §4) with one change: in Poly and Stack the footer names a node by its
// ratio, its note and its band offset ("3 · ×1.5 · C3 · 2.0 / 8.0 · key · L 0.90", chord_model.ts
// footerTextC) instead of A's FM and band in Hz; in Drone it is A's footer. Scope, X/Y pad, network,
// header and outlets are A's. The footer's inputs (mode, the focus node's note) mark the display dirty.
//
// Messages in (inlet 0): as tg_scope.ts, and
//   mode <0..2>                Poly, Stack, Drone
//   nt1..nt8 <pitch>, gt1..gt8 <velocity>   the shell's note messages (the footer's note)
// Outlets: as tg_scope.ts (0 macx / macy, 1 view, 2 hover / select).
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
	arrowPath,
	crossPoint,
	dashes,
	dotLevel,
	headerHit,
	inRect,
	macroAt,
	nodeAt,
	nullPoint,
	ringPoint,
	scopeStateKey,
} from "./scope_model.ts";
import { MODE_DRONE, MODE_POLY, bandOffsetSt, footerTextC, modeOf, ratioOf } from "./chord_model.ts";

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
let modeValue = MODE_POLY;
/** the footer's note per node: its pitch once it has had a note-on (null before) */
const notes: (number | null)[] = new Array<number | null>(NV).fill(null);
const pendingNote: number[] = new Array<number>(NV).fill(60);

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
	return key.commit() || moved;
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
	viewValue = nv;
	dots.invalidate();
	readData();
	redrawNow();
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
	const nm = /^(nt|gt)([1-8])$/.exec(name);
	if (nm) {
		const k = Number(nm[2]) - 1;
		const before = notes[k];
		if (nm[1] === "nt") {
			pendingNote[k] = n;
			if (notes[k] !== null) notes[k] = n;
		} else if (n > 0) notes[k] = pendingNote[k];
		if (notes[k] !== before && k === focus()) invalidate();
		return;
	}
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

function mode(v: number): void {
	const m = modeOf(v);
	if (m === modeValue) return;
	modeValue = m;
	invalidate();
}

function bang(): void {
	readData();
	redrawNow();
}

/** Profiling (devices/tg/test/paintprof/): profile 1 starts, profile 0 posts "tg_prof c_scope <json>". */
const prof = new Prof();
function profile(v: number): void {
	if (Number(v)) prof.start();
	else if (prof.on) post(`tg_prof c_scope ${JSON.stringify(prof.stop())}\n`);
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
}

function ondrag(x: number, y: number, but: number): void {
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
	if (viewValue === VIEW_NET) setHover(nodeAt(x, y));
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
	const fr = (k: number): number => (st.live ? st.frx[k] : freqRead(values[CH_FREQ][k], st.xyf[CH_FREQ], pv.alt));
	const ar = (k: number): number => (st.live ? st.arx[k] : ampRead(values[CH_AMP][k], st.xyf[CH_AMP], pv.alt));
	// arrows: the dimmed ones first (one stroke per colour), then the focus voice's on top
	mgraphics.set_line_cap("butt");
	const level = f < 0 ? 0.6 : 0.25;
	mgraphics.set_line_width(1);
	rgbaMix(p.disp, p.freq, level);
	for (let k = 0; k < NV; k++) if (k !== f) polyline(arrowPath(fr(k), k));
	mgraphics.stroke();
	rgbaMix(p.disp, p.amp, level);
	for (let k = 0; k < NV; k++) if (k !== f) for (const seg of dashes(arrowPath(ar(k), k))) polyline(seg);
	mgraphics.stroke();
	if (f >= 0) {
		mgraphics.set_line_width(1.3);
		rgba(p.freq);
		polyline(arrowPath(fr(f), f));
		mgraphics.stroke();
		rgba(p.amp);
		for (const seg of dashes(arrowPath(ar(f), f))) polyline(seg);
		mgraphics.stroke();
	}
	for (let k = 0; k < NV; k++) {
		const [nx, ny] = ringPoint(k);
		const tv = Math.abs(st.slot[k]);
		rgbaMix(p.disp, p.text, 0.15 + 0.6 * tv);
		mgraphics.ellipse(nx - NODE_R, ny - NODE_R, 2 * NODE_R, 2 * NODE_R);
		mgraphics.fill();
		if (k === f) {
			rgba(p.accent);
			mgraphics.set_line_width(1.5);
			mgraphics.ellipse(nx - NODE_R, ny - NODE_R, 2 * NODE_R, 2 * NODE_R);
			mgraphics.stroke();
		}
		text(String(k + 1), nx + 0.5, ny + 3.5, tv > 0.55 ? p.disp : p.text, 9.5, false, "center");
	}
}

function drawFooter(p: Palette, f: number): void {
	if (f >= 0) {
		const live = st.live;
		const frx = live ? st.frx[f] : freqRead(values[CH_FREQ][f], st.xyf[CH_FREQ], pv.alt);
		const arx = live ? st.arx[f] : ampRead(values[CH_AMP][f], st.xyf[CH_AMP], pv.alt);
		setFont(8.5);
		let s: string;
		if (modeValue === MODE_DRONE) {
			const u = {
				voice: f,
				fm: fmHz(values[CH_FM][f], st.xyf[CH_FM], pv.power),
				frx,
				arx,
				band: bandHz(values[CH_BAND][f], st.xyf[CH_BAND]),
				level: levels[f],
			};
			s = footerText(u, FOOTER_W, measure);
		} else {
			const u = {
				voice: f,
				ratio: ratioOf(values[CH_FM][f], st.xyf[CH_FM]),
				note: notes[f],
				frx,
				arx,
				bandSt: bandOffsetSt(values[CH_BAND][f], st.xyf[CH_BAND]),
				level: levels[f],
			};
			s = footerTextC(u, FOOTER_W, measure);
		}
		text(s, FOOTER_X, FOOTER_BASE, p.text, 8.5);
		return;
	}
	const hint = viewValue === VIEW_SCOPE ? "x freq read · y amp read" : "click a node: select";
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
	drawHeader(p);
	if (viewValue === VIEW_SCOPE) drawScope(p, f);
	else drawNet(p, f);
	drawFooter(p, f);
}
