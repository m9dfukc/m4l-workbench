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
// Network: the ring of 8 voice nodes and the empty slot at the top, freq (solid blue) and amp (dashed
// pink) arrows from the read positions to each voice, node fill = the slot's table value; click a
// node = select that voice; no X/Y dragging. Footer: the focus voice in units, else a hint.
//
// Messages in (inlet 0):
//   buffers <state> <scope>    names of buffer~ ---tgstate and ---tgscope; starts the 30 fps timer
//   view <0|1>                 Scope, Net (the hidden Display View live.tab: recall and echo)
//   persist <frames>           ring frames drawn per redraw, all voices together (8 .. 2048; default
//                              1200 = 50 ms: gen~ writes 3000 points per voice and second,
//                              engine-interface.md §5.2); lower it if check 16 finds the cost too high
//   fm1..bd8 <v>, lvl1..8 <v>, power <v>, alt <v>, macx <v>, macy <v>
//                              parameter values (the same "prepend <name>" messages gen~ gets)
//   hover <0..8>, select <0..8> the voices display's hovered / selected voice (1-based, 0 = none)
//   rolecolor <role> r g b [a], dark <0|1>   as in tg_voices
//   bang                       read the buffers and redraw
// Outlets:
//   0  macx <v>, macy <v>      the X/Y pad (drag, double-click, Center) -> the Macro X / Y dials
//   1  view <0|1>              a click on SCOPE / NET -> the hidden Display View live.tab
//   2  hover <0..8>, select <0..8>   to the voices display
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
	STATE_FRAMES,
	ampRead,
	bandHz,
	decodeState,
	emptyState,
	fmHz,
	footerText,
	freqRead,
	parseParamName,
	ringDots,
	ringSpans,
	type Dot,
	type EngineState,
} from "./engine_model.ts";
import { mixColor, type Palette } from "./kit.ts";
import { currentPalette, fillRect, measure, nullSymbol, nums, polyline, rgba, roundRect, setDark, setFont, setOverride, text } from "./display_max.ts";
import {
	AGE_BUCKETS,
	CENTER_PILL,
	FOOTER_BASE,
	FOOTER_W,
	FOOTER_X,
	HEADER_BASE,
	NET_CX,
	NET_CY,
	NET_R,
	NET_TEXT_X,
	NODE_R,
	SCOPE_TEXT_X,
	SQUARE,
	VIEW_NET,
	VIEW_SCOPE,
	ageBucket,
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
	scopePoint,
} from "./scope_model.ts";

inlets = 1;
outlets = 3;

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

const FPS_INTERVAL_MS = 33; // <= 30 fps

let stateBuf: Buffer | null = null;
let scopeBuf: Buffer | null = null;
let st: EngineState = emptyState();
let dots: Dot[] = [];
let persistFrames = PERSIST_FRAMES;

const values: number[][] = [0, 1, 2, 3].map(() => new Array<number>(NV).fill(0.5));
const levels: number[] = new Array<number>(NV).fill(1);
const pv: Record<string, number> = { power: 0.504, alt: 0.504, macx: MACRO_CENTER, macy: MACRO_CENTER };
let viewValue = VIEW_SCOPE;
let hoverV = -1;
let selectV = -1;
let padDrag = false;

const timer = new Task(tick);
timer.interval = FPS_INTERVAL_MS;

// ---- data ---------------------------------------------------------------------------------------

function arr(x: unknown): number[] {
	if (Array.isArray(x)) return x as number[];
	return [Number(x)];
}

function readData(): void {
	if (stateBuf) {
		try {
			st = decodeState(stateBuf.peek(1, 0, STATE_FRAMES));
		} catch (e) {
			st = emptyState();
		}
	}
	if (!scopeBuf || viewValue !== VIEW_SCOPE) return;
	try {
		const spans = ringSpans(st.ring, persistFrames);
		const f: number[] = [];
		const a: number[] = [];
		for (const s of spans) {
			f.push(...arr(scopeBuf.peek(1, s.start, s.n)));
			a.push(...arr(scopeBuf.peek(2, s.start, s.n)));
		}
		dots = spans.length ? ringDots(f, a, spans[0].start) : [];
	} catch (e) {
		dots = [];
	}
}

function tick(): void {
	readData();
	mgraphics.redraw();
}

function focus(): number {
	return hoverV >= 0 ? hoverV : selectV;
}

// ---- message handlers ---------------------------------------------------------------------------

function buffers(state: string, scope: string): void {
	stateBuf = state ? new Buffer(String(state)) : null;
	scopeBuf = scope ? new Buffer(String(scope)) : null;
	readData();
	if (!timer.running) timer.repeat();
	mgraphics.redraw();
}

function view(v: number): void {
	viewValue = Number(v) ? VIEW_NET : VIEW_SCOPE;
	padDrag = false;
	readData();
	mgraphics.redraw();
}

function persist(v: number): void {
	const n = Math.round(Number(v));
	if (n >= 8 && n <= RING_FRAMES) persistFrames = n;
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

/** Parameter values: fm1..bd8, lvl1..8, power, alt, macx, macy (other names are ignored). */
function anything(...args: unknown[]): void {
	const name = String(messagename);
	const n = Number(args[0]);
	if (!Number.isFinite(n)) return;
	if (name in pv) {
		// the pad owns Macro X / Y while dragging (the dials echo what it sent)
		if (padDrag && (name === "macx" || name === "macy")) return;
		pv[name] = n;
	} else {
		const p = parseParamName(name);
		if (!p) return;
		if ("lvl" in p) levels[p.lvl] = n;
		else values[p.ch][p.v] = n;
	}
	mgraphics.redraw();
}

function bang(): void {
	readData();
	mgraphics.redraw();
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
	mgraphics.redraw();
}

function setView(v: number): void {
	if (v === viewValue) return;
	viewValue = v;
	padDrag = false;
	outlet(1, "view", v);
	readData();
	mgraphics.redraw();
}

function setHover(k: number): void {
	if (k === hoverV) return;
	hoverV = k;
	outlet(2, "hover", k + 1);
	mgraphics.redraw();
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
		mgraphics.redraw();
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

function drawHeader(p: Palette): void {
	const dl = mixColor(p.disp, p.label, 0.55);
	const scope = viewValue === VIEW_SCOPE;
	text("SCOPE", SCOPE_TEXT_X, HEADER_BASE, scope ? p.text : dl, 9.5, scope);
	text("NET", NET_TEXT_X, HEADER_BASE, scope ? dl : p.text, 9.5, !scope);
	if (scope) {
		const r = CENTER_PILL;
		rgba(mixColor(p.disp, p.label, 0.5));
		mgraphics.set_line_width(1);
		roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 5.5);
		mgraphics.stroke();
		text("Center", r.x + r.w / 2 + 0.5, r.y + 9, dl, 8, false, "center");
	}
}

function drawScope(p: Palette, f: number): void {
	const s = SQUARE;
	const axis = mixColor(p.disp, p.label, 0.12);
	fillRect(s.x + Math.floor(s.w / 2), s.y, 1, s.h, axis);
	fillRect(s.x, s.y + Math.floor(s.h / 2), s.w, 1, axis);
	// dots: one fill per voice and age bucket
	const buckets: number[][][] = [];
	for (let v = 0; v < NV; v++) {
		buckets.push([]);
		for (let b = 0; b < AGE_BUCKETS; b++) buckets[v].push([]);
	}
	for (const d of dots) {
		const [x, y] = scopePoint(d.x, d.y);
		buckets[d.voice][ageBucket(d.age)].push(x, y);
	}
	for (let v = 0; v < NV; v++) {
		const on = f === v;
		const col = on ? p.accent : p.text;
		const dimmed = f >= 0 && !on ? 0.4 : 1;
		const sz = on ? 1.6 : 1.2;
		for (let b = 0; b < AGE_BUCKETS; b++) {
			const pts = buckets[v][b];
			if (!pts.length) continue;
			rgba(mixColor(p.disp, col, dotLevel((b + 0.5) / AGE_BUCKETS) * dimmed));
			for (let i = 0; i < pts.length; i += 2) mgraphics.rectangle(pts[i] - sz / 2, pts[i + 1] - sz / 2, sz, sz);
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
	for (const [ax, ay, bx, by] of [
		[-9, 0, -6, 0],
		[6, 0, 9, 0],
		[0, -9, 0, -6],
		[0, 6, 0, 9],
	]) {
		mgraphics.move_to(cx + ax, cy + ay);
		mgraphics.line_to(cx + bx, cy + by);
	}
	mgraphics.stroke();
}

function drawNet(p: Palette, f: number): void {
	rgba(mixColor(p.disp, p.label, 0.22));
	mgraphics.set_line_width(1);
	mgraphics.ellipse(NET_CX - NET_R, NET_CY - NET_R, 2 * NET_R, 2 * NET_R);
	mgraphics.stroke();
	const [ex, ey] = nullPoint();
	rgba(p.disp);
	mgraphics.ellipse(ex - 6, ey - 6, 12, 12);
	mgraphics.fill();
	nullSymbol(ex, ey, 3.5, mixColor(p.disp, p.label, 0.7));
	const reads = (k: number): [number, number] =>
		st.live
			? [st.frx[k], st.arx[k]]
			: [freqRead(values[CH_FREQ][k], st.xyf[CH_FREQ], pv.alt), ampRead(values[CH_AMP][k], st.xyf[CH_AMP], pv.alt)];
	// arrows: the focus voice's last, on top
	const order = [0, 1, 2, 3, 4, 5, 6, 7].filter((k) => k !== f);
	if (f >= 0) order.push(f);
	mgraphics.set_line_cap("butt");
	for (const k of order) {
		const on = f < 0 || f === k;
		const level = f < 0 ? 0.6 : on ? 1 : 0.25;
		const [fr, ar] = reads(k);
		mgraphics.set_line_width(f === k ? 1.3 : 1);
		rgba(mixColor(p.disp, p.freq, level));
		polyline(arrowPath(fr, k));
		mgraphics.stroke();
		rgba(mixColor(p.disp, p.amp, level));
		for (const seg of dashes(arrowPath(ar, k))) polyline(seg);
		mgraphics.stroke();
	}
	for (let k = 0; k < NV; k++) {
		const [nx, ny] = ringPoint(k);
		const tv = Math.abs(st.slot[k]);
		rgba(mixColor(p.disp, p.text, 0.15 + 0.6 * tv));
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
	const hint = viewValue === VIEW_SCOPE ? "x freq read · y amp read" : "click a node: select";
	text(hint, FOOTER_X, FOOTER_BASE, mixColor(p.disp, p.label, 0.55), 8);
}

function paint(): void {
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
