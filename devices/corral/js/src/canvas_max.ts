// canvas_max: the part of the 2D canvas that the face's drawing code uses (canvas.d.ts), drawn on a v8ui's mgraphics.
// Paths are kept until they are filled or stroked, because the canvas keeps a path after fill() (the drawing code fills
// and then strokes the same path) and mgraphics does not. Colours are "#rgb", "#rrggbb" or "rgb(a)(...)". Max globals.

export const FONT = "Ableton Sans Medium";
const FONTS: Record<string, string> = { "300": "Ableton Sans Light", "400": "Ableton Sans Medium", "500": "Ableton Sans Medium", "600": "Ableton Sans Bold", "700": "Ableton Sans Bold" };

type Op = [string, ...number[]];
type RGBA = [number, number, number, number];

export function parseColor(s: string): RGBA {
	const t = String(s).trim();
	if (t[0] === "#") {
		const h = t.length === 4 ? t[1] + t[1] + t[2] + t[2] + t[3] + t[3] : t.slice(1, 7);
		const n = parseInt(h, 16);
		const a = t.length === 9 ? parseInt(t.slice(7, 9), 16) / 255 : 1;
		return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a];
	}
	const m = /rgba?\(([^)]*)\)/.exec(t);
	if (m) {
		const p = m[1].split(",").map((x) => parseFloat(x));
		return [p[0] / 255, p[1] / 255, p[2] / 255, p.length > 3 ? p[3] : 1];
	}
	return [1, 0, 1, 1]; // a colour the code did not mean: magenta, so it is seen
}

export class MgCanvas implements Canvas2D {
	fillStyle = "#000000";
	strokeStyle = "#000000";
	lineWidth = 1;
	lineCap: CanvasLineCap = "butt";
	lineJoin: CanvasLineJoin = "miter";
	textAlign: CanvasTextAlign = "left";
	textBaseline: CanvasTextBaseline = "alphabetic";
	globalAlpha = 1;
	private path: Op[] = [];
	private size = 9.5;
	private face = FONT;
	private fontText = "";
	private g: any;
	/** the font mgraphics has now, in this picture ("" = none yet): select_font_face only when it changes */
	private applied = "";
	/** text widths by font and text, kept across pictures (the fonts do not change) */
	private widths = new Map<string, number>();
	private colours = new Map<string, number[]>();
	constructor(g: any) {
		this.g = g;
	}
	/** a new picture: mgraphics starts it with its own state */
	reset(): void {
		this.applied = "";
	}
	get font(): string {
		return this.fontText;
	}
	set font(f: string) {
		if (f === this.fontText) return;
		this.fontText = f;
		const m = /(\d{3})?\s*([\d.]+)px/.exec(f);
		this.size = m ? parseFloat(m[2]) : 9.5;
		this.face = FONTS[m && m[1] ? m[1] : "500"] ?? FONT;
	}
	private source(c: string): void {
		let rgba = this.colours.get(c);
		if (!rgba) {
			rgba = parseColor(c);
			if (this.colours.size > 512) this.colours.clear();
			this.colours.set(c, rgba);
		}
		this.g.set_source_rgba(rgba[0], rgba[1], rgba[2], rgba[3] * this.globalAlpha);
	}
	private setFont(): void {
		const key = this.face + "|" + this.size;
		if (key === this.applied) return;
		this.applied = key;
		this.g.select_font_face(this.face);
		this.g.set_font_size(this.size);
	}
	private width(s: string): number {
		const key = this.face + "|" + this.size + "|" + s;
		let w = this.widths.get(key);
		if (w === undefined) {
			this.setFont();
			w = Number(this.g.text_measure(s)[0]);
			if (this.widths.size > 4096) this.widths.clear();
			this.widths.set(key, w);
		}
		return w;
	}
	fillRect(x: number, y: number, w: number, h: number): void {
		this.source(this.fillStyle);
		this.g.rectangle(x, y, w, h);
		this.g.fill();
	}
	beginPath(): void {
		this.path = [];
	}
	rect(x: number, y: number, w: number, h: number): void {
		this.path.push(["rect", x, y, w, h]);
	}
	moveTo(x: number, y: number): void {
		this.path.push(["move", x, y]);
	}
	lineTo(x: number, y: number): void {
		this.path.push(["line", x, y]);
	}
	closePath(): void {
		this.path.push(["close"]);
	}
	arc(x: number, y: number, r: number, a0: number, a1: number, ccw = false): void {
		this.path.push([ccw ? "arcn" : "arc", x, y, r, a0, a1]);
	}
	roundRect(x: number, y: number, w: number, h: number, r: number | number[] = 0): void {
		const rr = Array.isArray(r) ? r : [r, r, r, r];
		const [tl, tr, br, bl] = rr.length === 4 ? rr : [rr[0], rr[0], rr[0], rr[0]];
		const P = Math.PI;
		this.path.push(["move", x + tl, y], ["line", x + w - tr, y]);
		if (tr) this.path.push(["arc", x + w - tr, y + tr, tr, -P / 2, 0]);
		this.path.push(["line", x + w, y + h - br]);
		if (br) this.path.push(["arc", x + w - br, y + h - br, br, 0, P / 2]);
		this.path.push(["line", x + bl, y + h]);
		if (bl) this.path.push(["arc", x + bl, y + h - bl, bl, P / 2, P]);
		this.path.push(["line", x, y + tl]);
		if (tl) this.path.push(["arc", x + tl, y + tl, tl, P, 1.5 * P]);
		this.path.push(["close"]);
	}
	private replay(): void {
		const g = this.g;
		for (const op of this.path) {
			const a = op as number[] & string[];
			switch (op[0]) {
				case "rect":
					g.rectangle(a[1], a[2], a[3], a[4]);
					break;
				case "move":
					g.move_to(a[1], a[2]);
					break;
				case "line":
					g.line_to(a[1], a[2]);
					break;
				case "close":
					g.close_path();
					break;
				case "arc":
					g.arc(a[1], a[2], a[3], a[4], a[5]);
					break;
				case "arcn":
					g.arc_negative(a[1], a[2], a[3], a[4], a[5]);
					break;
			}
		}
	}
	fill(): void {
		this.source(this.fillStyle);
		this.replay();
		this.g.fill();
	}
	stroke(): void {
		this.source(this.strokeStyle);
		this.g.set_line_width(this.lineWidth);
		this.g.set_line_cap(this.lineCap);
		this.g.set_line_join(this.lineJoin);
		this.replay();
		this.g.stroke();
	}
	measureText(s: string): TextMetrics {
		return { width: this.width(String(s)) };
	}
	fillText(s: string, x: number, y: number): void {
		let dx = 0;
		if (this.textAlign === "center" || this.textAlign === "right" || this.textAlign === "end") {
			const w = this.width(String(s));
			dx = this.textAlign === "center" ? -w / 2 : -w;
		}
		this.setFont();
		this.source(this.fillStyle);
		this.g.move_to(x + dx, y);
		this.g.show_text(String(s));
	}
	setTransform(a: number, _b: number, _c: number, d: number, e: number, f: number): void {
		this.g.identity_matrix();
		this.g.translate(e, f);
		this.g.scale(a, d);
	}
}
