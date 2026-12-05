// kit_model: crisp primitives and click areas. Ported from the prototype (devices/hocket/proto/frame/kit.ts), drawn through
// a small surface, which is mgraphics in Max and a canvas in the preview.

export interface Theme {
	dark: boolean;
	text: string;
	label: string;
	/** has no effect now */
	inactive: string;
	/** inverted chip ("on") */
	sel: string;
	selFg: string;
	/** black on light, white on dark: strongest ink for pictures */
	ink: string;
	paper: string;
}
export const DARK: Theme = { dark: true, text: "#d2d2d2", label: "#b0b0b0", inactive: "#707070", sel: "#d6d6d6", selFg: "#1b1b1b", ink: "#ffffff", paper: "#000000" };
export const LIGHT: Theme = { dark: false, text: "#111111", label: "#262626", inactive: "#606060", sel: "#1f1f1f", selFg: "#efefef", ink: "#000000", paper: "#ffffff" };

export interface Surface {
	/** filled rectangles x, y, w, h, ... of one colour */
	fill(rects: number[], color: string): void;
	/** open polyline x, y, ... */
	stroke(points: number[], color: string, width: number): void;
	text(s: string, x: number, y: number, color: string, size: number): void;
	measure(s: string, size: number): number;
}
export interface FaceMouse {
	type: "down" | "drag" | "up" | "move" | "out" | "dbl";
	x: number;
	y: number;
	x0: number;
	y0: number;
	dx: number;
	dy: number;
	shift: boolean;
	cmd: boolean;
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
}
export interface Inter {
	hover: string | null;
	active: string | null;
}

export const clip = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
/** positive modulo */
export const wrap = (x: number, n: number) => x - n * Math.floor(x / n);
const px = Math.round;
const parse = (h: string) => parseInt(h.slice(1), 16);
const mixed: Record<string, string> = {};
/** a -> b by t, hex colours. Dim by colour, not by alpha. */
export function mixHex(a: string, b: string, t: number): string {
	const key = a + b + t;
	const old = mixed[key];
	if (old) return old;
	const A = parse(a);
	const B = parse(b);
	const ch = (s: number) => px(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * clip(t, 0, 1));
	return (mixed[key] = "#" + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1));
}

const SIZE = 9.5;
export class Kit {
	private g: Surface;
	t: Theme;
	inter: Inter;
	zones: Zone[] = [];
	private batch: number[] = [];
	private color = "";
	private widths: Record<string, number> = {};
	constructor(g: Surface, t: Theme, inter: Inter) {
		this.g = g;
		this.t = t;
		this.inter = inter;
	}
	begin(t: Theme): void {
		this.t = t;
		this.zones = [];
		this.batch = [];
	}
	/** send the rectangles that wait; call it at the end of a picture */
	flush(): void {
		if (this.batch.length) this.g.fill(this.batch, this.color);
		this.batch = [];
	}
	mix(a: string, b: string, t: number): string {
		return mixHex(a, b, t);
	}
	/** filled rectangle on whole pixels; neighbours of one colour go out as one path */
	rect(x: number, y: number, w: number, h: number, color: string): void {
		const x0 = px(x);
		const y0 = px(y);
		const w1 = px(x + w) - x0;
		const h1 = px(y + h) - y0;
		if (w1 <= 0 || h1 <= 0) return;
		if (color !== this.color) {
			this.flush();
			this.color = color;
		}
		this.batch.push(x0, y0, w1, h1);
	}
	hline(x0: number, x1: number, y: number, color: string, w = 1): void {
		this.rect(x0, px(y), x1 - x0, w, color);
	}
	vline(x: number, y0: number, y1: number, color: string, w = 1): void {
		this.rect(px(x), y0, w, y1 - y0, color);
	}
	/** 1-px frame inside the box; its lines never overlap */
	frame(x: number, y: number, w: number, h: number, color: string): void {
		this.hline(x, x + w, y, color);
		this.hline(x, x + w, y + h - 1, color);
		this.vline(x, y + 1, y + h - 1, color);
		this.vline(x + w - 1, y + 1, y + h - 1, color);
	}
	poly(a: number[], color: string, w = 1): void {
		this.flush();
		this.g.stroke(a, color, w);
	}
	measure(s: string, size = SIZE): number {
		const key = size + s;
		const old = this.widths[key];
		return old !== undefined ? old : (this.widths[key] = this.g.measure(s, size));
	}
	/** One line of text; x is the left edge, centre or right edge, y the baseline; both land on whole pixels. */
	text(s: string, x: number, y: number, color: string = this.t.text, align: "left" | "center" | "right" = "left", size = SIZE): void {
		this.flush();
		const w = align === "left" ? 0 : this.measure(s, size);
		this.g.text(s, px(align === "left" ? x : align === "center" ? x - w / 2 : x - w), px(y), color, size);
	}
	/** Make an area clickable. Later zones lie on top. Returns its state for drawing. */
	zone(z: Zone): { hover: boolean; active: boolean } {
		this.zones.push(z);
		return { hover: this.inter.hover === z.id, active: this.inter.active === z.id };
	}
	hit(x: number, y: number): Zone | null {
		for (let i = this.zones.length - 1; i >= 0; i--) {
			const z = this.zones[i];
			if (x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h) return z;
		}
		return null;
	}
}

/** Routes the mouse to the zones, else to the face; finds double clicks (as the prototype's page did). */
export class Pointer {
	private kit: Kit;
	private face: (e: FaceMouse) => void;
	private zone: Zone | null = null;
	private last = { x: 0, y: 0 };
	private from = { x: 0, y: 0 };
	private lastDown = { t: -1e9, x: 0, y: 0 };
	isDown = false;
	/** the zone under the mouse, for the info text */
	over: Zone | null = null;
	constructor(kit: Kit, face: (e: FaceMouse) => void) {
		this.kit = kit;
		this.face = face;
	}
	private ev(type: FaceMouse["type"], x: number, y: number, shift: boolean, cmd: boolean): FaceMouse {
		return { type, x, y, x0: this.from.x, y0: this.from.y, dx: x - this.last.x, dy: y - this.last.y, shift, cmd };
	}
	/** ms = time of the press */
	press(x: number, y: number, ms: number, shift = false, cmd = false): void {
		const twice = ms - this.lastDown.t < 320 && Math.abs(x - this.lastDown.x) < 4 && Math.abs(y - this.lastDown.y) < 4;
		this.lastDown = { t: twice ? -1e9 : ms, x, y };
		this.isDown = true;
		this.from = { x, y };
		this.last = { x, y };
		const z = (this.zone = this.kit.hit(x, y));
		const e = this.ev(twice ? "dbl" : "down", x, y, shift, cmd);
		if (z) {
			this.kit.inter.active = z.id;
			if (twice && z.dbl) z.dbl(e);
			else if (z.down) z.down(e);
		} else this.face(e);
	}
	move(x: number, y: number, shift = false, cmd = false): void {
		const e = this.ev(this.isDown ? "drag" : "move", x, y, shift, cmd);
		if (this.isDown) {
			if (this.zone) this.zone.drag?.(e);
			else this.face(e);
		} else {
			const z = (this.over = this.kit.hit(x, y));
			this.kit.inter.hover = z ? z.id : null;
			this.face(z ? this.ev("out", x, y, shift, cmd) : e);
		}
		this.last = { x, y };
	}
	release(x: number, y: number, shift = false, cmd = false): void {
		if (!this.isDown) return;
		const e = this.ev("up", x, y, shift, cmd);
		const z = this.zone;
		this.isDown = false;
		this.zone = null;
		this.kit.inter.active = null;
		if (z) z.up?.(e);
		else this.face(e);
		this.last = { x, y };
	}
	out(): void {
		if (this.isDown) return;
		this.over = null;
		this.kit.inter.hover = null;
		this.face(this.ev("out", this.last.x, this.last.y, false, false));
	}
}
