// display_max: the Max-facing helpers both tg displays share (tg_voices.ts, tg_scope.ts): theme
// palette with colour overrides by message, text and shape helpers on mgraphics. es2020 (v8ui only;
// the painters use paint_max.ts).

import { themePalette, type Palette, type RGBA } from "./kit.ts";

export const FONT = "Ableton Sans Medium";
export const FONT_BOLD = "Ableton Sans Bold";

/** Colour overrides from the shell: `color <role> r g b [a]`, `dark <0|1>` (else from Live's theme). */
const overrides: Record<string, RGBA> = {};
let darkOverride: boolean | null = null;

const ROLES = ["disp", "text", "label", "freq", "amp", "accent", "track", "field"];

export function setOverride(role: string, c: number[]): boolean {
	if (ROLES.indexOf(role) < 0 || c.length < 3 || c.some((x) => !Number.isFinite(x))) return false;
	overrides[role] = [c[0], c[1], c[2], c.length >= 4 ? c[3] : 1];
	return true;
}

export function setDark(v: number | null): void {
	darkOverride = v === null ? null : v !== 0;
}

function getcolorFn(): ((id: string) => any) | null {
	try {
		if (typeof max !== "undefined" && max && typeof max.getcolor === "function") return (id: string) => max.getcolor(id);
	} catch (e) {
		// no max.getcolor (preview, old Max)
	}
	return null;
}

/** The palette for this paint: Live's theme, then the dark override, then the colour overrides. */
export function currentPalette(): Palette {
	let p = themePalette(getcolorFn());
	if (darkOverride !== null && darkOverride !== p.dark) {
		const acc = p.accent;
		p = themePalette(() => (darkOverride ? [0.8, 0.8, 0.8, 1] : [0.1, 0.1, 0.1, 1]));
		p.accent = acc;
	}
	for (const k of Object.keys(overrides)) (p as unknown as Record<string, RGBA>)[k] = overrides[k];
	return p;
}

export function rgba(c: RGBA, alpha = 1): void {
	mgraphics.set_source_rgba(c[0], c[1], c[2], c[3] * alpha);
}

export function setFont(size: number, bold = false): void {
	mgraphics.select_font_face(bold ? FONT_BOLD : FONT);
	mgraphics.set_font_size(size);
}

export function measure(s: string): number {
	return mgraphics.text_measure(s)[0];
}

/** Text with its baseline at y, start snapped to whole pixels; align "left" | "center" | "right". */
export function text(s: string, x: number, y: number, c: RGBA, size: number, bold = false, align = "left"): number {
	setFont(size, bold);
	const w = measure(s);
	const tx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
	rgba(c);
	mgraphics.move_to(Math.round(tx), Math.round(y));
	mgraphics.show_text(s);
	return w;
}

export function fillRect(x: number, y: number, w: number, h: number, c: RGBA): void {
	if (w <= 0 || h <= 0) return;
	rgba(c);
	mgraphics.rectangle(x, y, w, h);
	mgraphics.fill();
}

/** Rounded rectangle with corner radius r (mgraphics takes the oval's width and height). */
export function roundRect(x: number, y: number, w: number, h: number, r: number): void {
	mgraphics.rectangle_rounded(x, y, w, h, 2 * r, 2 * r);
}

export function polyline(pts: number[][]): void {
	for (let i = 0; i < pts.length; i++) {
		if (i === 0) mgraphics.move_to(pts[i][0], pts[i][1]);
		else mgraphics.line_to(pts[i][0], pts[i][1]);
	}
}

/** The empty slot (∅) as a shape: a circle with a slash (Ableton Sans has no U+2205, gui.md §4.1). */
export function nullSymbol(x: number, y: number, r: number, c: RGBA): void {
	rgba(c);
	mgraphics.set_line_width(1);
	mgraphics.ellipse(x - r, y - r, 2 * r, 2 * r);
	mgraphics.stroke();
	mgraphics.move_to(x - r - 1, y + r + 1);
	mgraphics.line_to(x + r + 1, y - r - 1);
	mgraphics.stroke();
}

/** Numbers of a message's arguments (non-numbers become NaN). */
export function nums(a: unknown[]): number[] {
	return a.map((x) => Number(x));
}
