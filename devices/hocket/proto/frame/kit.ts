// Canvas kit: Live-12-style controls and crisp primitives. Immediate mode: drawing a control also makes it clickable.
// Units are face pixels (1 px = 1 Max point). The frame sets the canvas scale (1x, 2x, Retina).
// Only things Max's mgraphics can do: path fills, strokes, arcs, text, alpha. No clip, no shadow, no filter.
import type { FaceMouse, ParamDef, View } from "./types.ts";
import { clip, pClamp, pDenorm, pInt, pMax, pMin, pNorm, pText } from "./util.ts";

/** Theme tokens (platform.md §2). Pure black/white are always allowed on the display well. */
export interface Theme {
	dark: boolean;
	bg: string;
	panel: string;
	text: string;
	label: string;
	/** "no effect now" */
	inactive: string;
	/** bar tracks, frames of tabs and pills, hairlines */
	track: string;
	dialTrack: string;
	dialArc: string;
	field: string;
	/** display well */
	disp: string;
	/** inverted chip ("on") */
	sel: string;
	selFg: string;
	slot: string;
	meter: string;
	/** one role per face: active, selected or flash */
	accent: string;
	blue: string;
	pink: string;
	/** black on light, white on dark: strongest ink for pictures */
	ink: string;
	paper: string;
}
export const DARK: Theme = {
	dark: true, bg: "#363636", panel: "#424242", text: "#d2d2d2", label: "#b0b0b0", inactive: "#707070", track: "#5c5c5c",
	dialTrack: "#747474", dialArc: "#8fb0c4", field: "#262626", disp: "#161616", sel: "#d6d6d6", selFg: "#1b1b1b",
	slot: "#393939", meter: "#9a9a9a", accent: "#ffad56", blue: "#3cc6f0", pink: "#ff5c8a", ink: "#ffffff", paper: "#000000",
};
export const LIGHT: Theme = {
	dark: false, bg: "#a5a5a5", panel: "#989898", text: "#111111", label: "#262626", inactive: "#606060", track: "#6e6e6e",
	dialTrack: "#5a5a5a", dialArc: "#2f5873", field: "#dedede", disp: "#ececec", sel: "#1f1f1f", selFg: "#efefef",
	slot: "#8c8c8c", meter: "#3c3c3c", accent: "#c47800", blue: "#1f78a0", pink: "#c43060", ink: "#000000", paper: "#ffffff",
};

export const FONT = '"Ableton Sans", "Inter", "Helvetica Neue", Arial, sans-serif';
export const HEIGHT = 169;
/** baseline of one text line in a box of height h (15 -> 11, 13 -> 10) */
export const baselineOf = (h: number) => (Math.round(h) + 8) >> 1;

/** A control's value: a parameter id, or your own value (for example one step of the pattern). */
export type Bind = string | { def: ParamDef; get: () => number; set: (v: number) => void };
export interface Opt {
	/** arc and needle colour; default dialArc */
	color?: string;
	/** draw dimmed (still editable) */
	inactive?: boolean;
	/** another caption than the parameter's short name */
	name?: string;
	align?: "left" | "center";
}
export interface Zone {
	id: string;
	x: number;
	y: number;
	w: number;
	h: number;
	title?: string;
	text?: string;
	down?: (e: FaceMouse) => void;
	drag?: (e: FaceMouse) => void;
	up?: (e: FaceMouse) => void;
	dbl?: (e: FaceMouse) => void;
	move?: (e: FaceMouse) => void;
}
interface Popup {
	id: string;
	x: number;
	y: number;
	w: number;
	cols: number;
	rows: number;
	labels: string[];
	value: number;
	set: (v: number) => void;
	hot: number;
	moved: boolean;
}
/** Interaction state shared by the 1x and the 2x view. */
export interface Inter {
	hover: string | null;
	active: string | null;
	popup: Popup | null;
	/** running drag value (normalised) */
	acc: number;
}
export const newInter = (): Inter => ({ hover: null, active: null, popup: null, acc: 0 });

const px = Math.round;
/** fills from the middle (dB values fill from the left, as in Live) */
const bipolar = (d: ParamDef) => !d.labels && d.unit !== "dB" && pMin(d) < 0 && pMax(d) > 0;
const parse = (h: string) => parseInt(h.slice(1), 16);
/** a -> b by t, hex colours. Dim by colour, not by alpha. */
export function mixHex(a: string, b: string, t: number): string {
	const A = parse(a);
	const B = parse(b);
	const ch = (s: number) => px(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * clip(t, 0, 1));
	return "#" + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}

export class Kit {
	g: CanvasRenderingContext2D;
	v: View;
	t: Theme = DARK;
	w: number;
	h = HEIGHT;
	inter: Inter;
	zones: Zone[] = [];
	constructor(g: CanvasRenderingContext2D, v: View, w: number, inter: Inter) {
		this.g = g;
		this.v = v;
		this.w = w;
		this.inter = inter;
	}

	// ---- primitives -------------------------------------------------------------------------------------------
	mix(a: string, b: string, t: number): string {
		return mixHex(a, b, t);
	}
	/** filled rectangle on whole pixels */
	rect(x: number, y: number, w: number, h: number, color: string): void {
		const x0 = px(x);
		const y0 = px(y);
		this.g.fillStyle = color;
		this.g.fillRect(x0, y0, px(x + w) - x0, px(y + h) - y0);
	}
	/** many rectangles [x, y, w, h, x, y, w, h, ...] in one path (cheap in Max) */
	rects(a: number[], color: string): void {
		const g = this.g;
		g.beginPath();
		for (let i = 0; i + 3 < a.length; i += 4) g.rect(a[i], a[i + 1], a[i + 2], a[i + 3]);
		g.fillStyle = color;
		g.fill();
	}
	/** horizontal 1-px line covering pixel row y */
	hline(x0: number, x1: number, y: number, color: string, w = 1): void {
		this.rect(x0, px(y), x1 - x0, w, color);
	}
	/** vertical 1-px line covering pixel column x */
	vline(x: number, y0: number, y1: number, color: string, w = 1): void {
		this.rect(px(x), y0, w, y1 - y0, color);
	}
	/** 1-px frame inside the box */
	frame(x: number, y: number, w: number, h: number, color: string): void {
		this.hline(x, x + w, y, color);
		this.hline(x, x + w, y + h - 1, color);
		this.vline(x, y + 1, y + h - 1, color);
		this.vline(x + w - 1, y + 1, y + h - 1, color);
	}
	line(x0: number, y0: number, x1: number, y1: number, color: string, w = 1): void {
		this.poly([x0, y0, x1, y1], color, w);
	}
	/** open polyline [x, y, x, y, ...] */
	poly(a: number[], color: string, w = 1, close = false): void {
		const g = this.g;
		this.path(a);
		if (close) g.closePath();
		g.strokeStyle = color;
		g.lineWidth = w;
		g.stroke();
	}
	fillPoly(a: number[], color: string): void {
		this.path(a);
		this.g.closePath();
		this.g.fillStyle = color;
		this.g.fill();
	}
	private path(a: number[]): void {
		const g = this.g;
		g.beginPath();
		g.lineCap = "butt";
		g.lineJoin = "miter";
		for (let i = 0; i + 1 < a.length; i += 2) i ? g.lineTo(a[i], a[i + 1]) : g.moveTo(a[0], a[1]);
	}
	circle(x: number, y: number, r: number, fill: string | null, stroke: string | null = null, w = 1): void {
		const g = this.g;
		g.beginPath();
		g.arc(x, y, r, 0, Math.PI * 2);
		if (fill) {
			g.fillStyle = fill;
			g.fill();
		}
		if (stroke) {
			g.strokeStyle = stroke;
			g.lineWidth = w;
			g.stroke();
		}
	}
	arc(x: number, y: number, r: number, a0: number, a1: number, color: string, w = 1, cap: CanvasLineCap = "butt"): void {
		const g = this.g;
		g.beginPath();
		g.lineCap = cap;
		g.arc(x, y, r, a0, a1);
		g.strokeStyle = color;
		g.lineWidth = w;
		g.stroke();
	}
	rrect(x: number, y: number, w: number, h: number, r: number, fill: string | null, stroke: string | null = null): void {
		const g = this.g;
		g.beginPath();
		if (stroke && !fill) g.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
		else g.roundRect(x, y, w, h, r);
		if (fill) {
			g.fillStyle = fill;
			g.fill();
		}
		if (stroke) {
			g.strokeStyle = stroke;
			g.lineWidth = 1;
			g.stroke();
		}
	}
	setFont(size = 9.5, weight = 500): void {
		this.g.font = `${weight} ${size}px ${FONT}`;
	}
	measure(s: string, size = 9.5, weight = 500): number {
		this.setFont(size, weight);
		return this.g.measureText(s).width;
	}
	/** One line of text; x is the left edge, centre or right edge, y the baseline; both land on whole pixels. */
	text(s: string, x: number, y: number, color: string = this.t.text, align: "left" | "center" | "right" = "left", size = 9.5, weight = 500): void {
		const g = this.g;
		this.setFont(size, weight);
		const w = align === "left" ? 0 : g.measureText(s).width;
		g.textAlign = "left";
		g.textBaseline = "alphabetic";
		g.fillStyle = color;
		g.fillText(s, px(align === "left" ? x : align === "center" ? x - w / 2 : x - w), px(y));
	}
	/** text shortened with a final "." when it is too wide */
	fit(s: string, maxw: number, size = 9.5, weight = 500): string {
		if (this.measure(s, size, weight) <= maxw) return s;
		let t = s;
		while (t.length > 1 && this.measure(t + ".", size, weight) > maxw) t = t.slice(0, -1);
		return t + ".";
	}
	/** value text that fits: first the space before the unit goes, then letters */
	private fitValue(s: string, maxw: number): string {
		return this.measure(s) <= maxw ? s : this.fit(s.replace(/(\d) (?=\D)/, "$1"), maxw);
	}

	// ---- surfaces ----------------------------------------------------------------------------------------------
	/** device background; call it first (or fill your own) */
	background(color: string = this.t.bg): void {
		this.rect(0, 0, this.w, this.h, color);
	}
	/** rounded panel; house geometry: x/gutter 4, y 4, h 161 */
	panel(x: number, w: number, y = 4, h = 161): void {
		this.rrect(x, y, w, h, 4, this.t.panel);
	}
	/** display well */
	well(x: number, y: number, w: number, h: number): void {
		this.rrect(x, y, w, h, 3, this.t.disp);
	}
	/** hairline between sections */
	section(x: number, y0 = 8, y1 = 161): void {
		this.vline(x, y0, y1, this.t.track);
	}
	caption(s: string, x: number, baseline: number, align: "left" | "center" | "right" = "left"): void {
		this.text(s, x, baseline, this.t.label, align);
	}

	// ---- zones and bindings ------------------------------------------------------------------------------------
	/** Make an area clickable. Later zones lie on top. Returns its state for drawing. */
	zone(z: Zone): { hover: boolean; active: boolean } {
		this.zones.push(z);
		return { hover: this.inter.hover === z.id, active: this.inter.active === z.id };
	}
	private bind(b: Bind): { id: string; def: ParamDef; get: () => number; set: (v: number) => void } {
		if (typeof b !== "string") return { id: b.def.id, ...b };
		const def = (this.v as any).defs[b] as ParamDef | undefined;
		if (!def) throw new Error(`kit: no parameter "${b}"`);
		return { id: b, def, get: () => this.v.p[b], set: (v) => this.v.set(b, v) };
	}
	/** Vertical drag over the parameter's range, Shift (or Cmd) fine, double-click resets. */
	private dragZone(b: ReturnType<Kit["bind"]>, x: number, y: number, w: number, h: number, span = 150): { hover: boolean; active: boolean } {
		const i = this.inter;
		// few integer steps: at most 12 px per step, so small enums need no long drag
		const n = pInt(b.def) ? pMax(b.def) - pMin(b.def) : 0;
		const s = n ? Math.min(span, n * 12) : span;
		return this.zone({
			id: b.id, x, y, w, h, title: b.def.long ?? b.def.name, text: b.def.info,
			down: () => void (i.acc = pNorm(b.def, b.get())),
			drag: (e) => {
				i.acc = clip(i.acc - (e.dy / s) * (e.shift || e.cmd ? 0.1 : 1), 0, 1);
				b.set(pClamp(b.def, pDenorm(b.def, i.acc)));
			},
			dbl: () => b.set(b.def.def),
		});
	}

	// ---- controls ----------------------------------------------------------------------------------------------
	/** live.dial, box 52 x 48: name, ring r 12.5, value. Columns on a 54-px pitch, rows at y 6 and y 58. */
	dial(x: number, y: number, bind: Bind, o: Opt = {}): void {
		const b = this.bind(bind);
		const t = this.t;
		const st = this.dragZone(b, x, y, 52, 48);
		const cx = x + 26;
		this.text(this.fit(o.name ?? b.def.name, 52), cx, y + 10, this.tone(t.label, o, st), "center");
		this.ring(cx, y + 26, 12.5, 2.5, 1.5, b.def, b.get(), o);
		this.text(this.fitValue(pText(b.def, b.get()), 50), cx, y + 47, this.tone(t.text, o, st), "center");
	}
	/** tiny dial without texts, box 25 x 23 */
	tinyDial(x: number, y: number, bind: Bind, o: Opt = {}): void {
		const b = this.bind(bind);
		this.dragZone(b, x, y, 25, 23);
		this.ring(x + 12.5, y + 12, 8.5, 2, 1.3, b.def, b.get(), o);
	}
	private ring(cx: number, cy: number, r: number, lw: number, nw: number, def: ParamDef, v: number, o: Opt): void {
		const t = this.t;
		const A0 = Math.PI * 0.75;
		const SW = Math.PI * 1.5;
		const a = A0 + SW * pNorm(def, v);
		const z = bipolar(def) ? A0 + SW * pNorm(def, 0) : A0;
		const col = o.inactive ? mixHex(t.panel, o.color ?? t.dialArc, 0.4) : (o.color ?? t.dialArc);
		this.arc(cx, cy, r, A0, A0 + SW, o.inactive ? mixHex(t.panel, t.dialTrack, 0.5) : t.dialTrack, lw, "round");
		if (Math.abs(a - z) > 0.01) this.arc(cx, cy, r, Math.min(a, z), Math.max(a, z), col, lw, "round");
		const g = this.g;
		g.beginPath();
		g.lineCap = "round";
		g.moveTo(cx, cy);
		g.lineTo(cx + Math.cos(a) * r * 0.71, cy + Math.sin(a) * r * 0.71);
		g.strokeStyle = col;
		g.lineWidth = nw;
		g.stroke();
	}
	/** text tone of a control: dimmed when inactive, one step stronger under the mouse */
	private tone(c: string, o: Opt, st: { hover: boolean; active: boolean }): string {
		if (o.inactive) return this.t.inactive;
		return st.hover || st.active ? mixHex(c, this.t.ink, 0.6) : c;
	}
	/** number box, 15 high */
	number(x: number, y: number, w: number, bind: Bind, o: Opt = {}): void {
		const b = this.bind(bind);
		const st = this.dragZone(b, x, y, w, 15);
		this.rrect(x, y, w, 15, 3, this.t.field);
		this.valueIn(x, y, w, b, o, st);
	}
	/** number box with a level bar behind the value */
	slider(x: number, y: number, w: number, bind: Bind, o: Opt = {}): void {
		const b = this.bind(bind);
		const i = this.inter;
		const st = this.zone({
			id: b.id, x, y, w, h: 15, title: b.def.long ?? b.def.name, text: b.def.info,
			down: () => void (i.acc = pNorm(b.def, b.get())),
			drag: (e) => {
				i.acc = clip(i.acc + (e.dx / w) * (e.shift || e.cmd ? 0.1 : 1), 0, 1);
				b.set(pClamp(b.def, pDenorm(b.def, i.acc)));
			},
			dbl: () => b.set(b.def.def),
		});
		this.rrect(x, y, w, 15, 3, this.t.field);
		const lo = bipolar(b.def) ? pNorm(b.def, 0) : 0;
		const n = pNorm(b.def, b.get());
		const c = mixHex(this.t.field, o.color ?? this.t.dialArc, o.inactive ? 0.2 : 0.5);
		const x0 = px(x + Math.min(lo, n) * w);
		const x1 = px(x + Math.max(lo, n) * w);
		if (x1 > x0) {
			const g = this.g;
			g.beginPath();
			g.roundRect(x0, y, x1 - x0, 15, [x0 <= x ? 3 : 0, x1 >= x + w ? 3 : 0, x1 >= x + w ? 3 : 0, x0 <= x ? 3 : 0]);
			g.fillStyle = c;
			g.fill();
		}
		this.valueIn(x, y, w, b, o, st);
	}
	private valueIn(x: number, y: number, w: number, b: ReturnType<Kit["bind"]>, o: Opt, st: { hover: boolean; active: boolean }): void {
		const s = this.fitValue(pText(b.def, b.get()), w - 6);
		this.text(s, o.align === "left" ? x + 5 : x + w / 2, y + 11, this.tone(this.t.text, o, st), o.align ?? "center");
	}
	/** pill toggle for a 0/1 parameter, 15 high */
	toggle(x: number, y: number, w: number, bind: Bind, o: Opt = {}): void {
		const b = this.bind(bind);
		const on = b.get() > 0.5;
		const st = this.zone({ id: b.id, x, y, w, h: 15, title: b.def.long ?? b.def.name, text: b.def.info, down: () => b.set(on ? 0 : 1) });
		this.pill(x, y, w, o.name ?? b.def.name, on, st.hover, o);
	}
	/** momentary pill button */
	button(x: number, y: number, w: number, label: string, press: () => void, info = "", o: Opt = {}): void {
		const st = this.zone({ id: "button:" + label, x, y, w, h: 15, title: label, text: info, down: press });
		this.pill(x, y, w, label, st.active, st.hover, o);
	}
	private pill(x: number, y: number, w: number, label: string, on: boolean, hover: boolean, o: Opt): void {
		const t = this.t;
		const sel = o.inactive ? mixHex(t.panel, t.sel, 0.5) : t.sel;
		if (on) this.rrect(x, y, w, 15, 7.5, sel);
		else this.rrect(x, y, w, 15, 7, null, hover ? mixHex(t.track, t.text, 0.5) : t.track);
		this.text(this.fit(label, w - 8), x + w / 2, y + 11, on ? t.selFg : o.inactive ? t.inactive : t.text, "center");
	}
	/** tab row (or column) for an enum parameter; cells 15 high when vertical */
	tabs(x: number, y: number, w: number, h: number, bind: Bind, vertical = false, o: Opt = {}): void {
		const b = this.bind(bind);
		const t = this.t;
		const L = b.def.labels ?? [];
		const n = L.length;
		const cell = (i: number) => {
			const a = vertical ? y + px((i * (h - 1)) / n) : x + px((i * (w - 1)) / n);
			const e = vertical ? y + px(((i + 1) * (h - 1)) / n) : x + px(((i + 1) * (w - 1)) / n);
			return vertical ? [x + 1, a + 1, w - 2, e - a - 1] : [a + 1, y + 1, e - a - 1, h - 2];
		};
		const pick = (e: FaceMouse) => b.set(clip(Math.floor(vertical ? ((e.y - y) / h) * n : ((e.x - x) / w) * n), 0, n - 1));
		const st = this.zone({ id: b.id, x, y, w, h, title: b.def.long ?? b.def.name, text: b.def.info, down: pick, drag: pick });
		const sel = clip(Math.round(b.get()), 0, n - 1);
		this.rrect(x, y, w, h, 4, null, st.hover ? mixHex(t.track, t.text, 0.35) : t.track);
		for (let i = 0; i < n; i++) {
			const [cx, cy, cw, ch] = cell(i);
			if (i === sel) this.rrect(cx, cy, cw, ch, 3, o.inactive ? mixHex(t.panel, t.sel, 0.5) : t.sel);
			this.text(this.fit(L[i], cw - 2), cx + cw / 2, cy + baselineOf(ch), i === sel ? t.selFg : o.inactive ? t.inactive : t.text, "center");
		}
	}
	/** menu for an enum parameter, 15 high. Click opens the list (or press, drag, release); Shift-click steps on. */
	menu(x: number, y: number, w: number, bind: Bind, o: Opt = {}): void {
		const b = this.bind(bind);
		const t = this.t;
		const L = b.def.labels ?? [];
		const i = this.inter;
		const st = this.zone({
			id: b.id, x, y, w, h: 15, title: b.def.long ?? b.def.name, text: b.def.info,
			down: (e) => {
				const cur = Math.round(b.get());
				if (e.shift) return b.set((cur + 1) % L.length);
				const cols = Math.ceil(L.length / 10);
				const rows = Math.ceil(L.length / cols);
				let pw = w;
				for (const s of L) pw = Math.max(pw, Math.ceil(this.measure(s)) + 14);
				const r = cur % rows;
				const c = Math.floor(cur / rows);
				i.popup = { id: b.id, labels: L, value: cur, cols, rows, w: pw, hot: -1, moved: false, set: b.set,
					x: clip(x - c * pw, 2, Math.max(2, this.w - pw * cols - 2)), y: clip(y - 1 - r * 15, 2, HEIGHT - rows * 15 - 4) };
			},
			drag: (e) => this.popupMove(e.x, e.y),
			up: () => {
				// press-drag-release picks; a plain click leaves the list open
				if (i.popup && i.popup.moved) this.popupPick();
			},
		});
		this.rrect(x, y, w, 15, 3, t.field);
		const c = this.tone(t.text, o, st);
		this.text(this.fit(pText(b.def, b.get()), w - 17), x + 5, y + 11, c, "left");
		this.fillPoly([x + w - 11, y + 6, x + w - 5, y + 6, x + w - 8, y + 9.5], o.inactive ? t.inactive : t.label);
	}
	popupMove(x: number, y: number): void {
		const p = this.inter.popup;
		if (!p) return;
		const c = Math.floor((x - p.x) / p.w);
		const r = Math.floor((y - p.y - 1) / 15);
		const k = c * p.rows + r;
		const hot = c >= 0 && c < p.cols && r >= 0 && r < p.rows && k < p.labels.length ? k : -1;
		if (hot !== p.value && hot >= 0) p.moved = true;
		p.hot = hot;
	}
	popupPick(): void {
		const p = this.inter.popup;
		this.inter.popup = null;
		if (p && p.hot >= 0) p.set(p.hot);
	}
	/** drawn last, on top of everything (called by the frame) */
	drawPopup(): void {
		const p = this.inter.popup;
		if (!p) return;
		const t = this.t;
		const W = p.w * p.cols;
		const H = p.rows * 15 + 2;
		this.rrect(p.x, p.y, W, H, 3, t.field);
		this.rrect(p.x, p.y, W, H, 3, null, t.track);
		for (let k = 0; k < p.labels.length; k++) {
			const x = p.x + Math.floor(k / p.rows) * p.w;
			const y = p.y + 1 + (k % p.rows) * 15;
			const hot = k === p.hot;
			if (hot) this.rect(x + 1, y, p.w - 2, 15, t.sel);
			if (k === p.value) this.rect(x + 4, y + 6, 3, 3, hot ? t.selFg : t.accent);
			this.text(p.labels[k], x + 10, y + 11, hot ? t.selFg : t.text);
		}
	}
	/** topmost zone under the mouse */
	hit(x: number, y: number): Zone | null {
		for (let i = this.zones.length - 1; i >= 0; i--) {
			const z = this.zones[i];
			if (x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h) return z;
		}
		return null;
	}
}
