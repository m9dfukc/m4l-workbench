// display_max: the Max-facing helpers both tg displays share (hocket_voices.ts, hocket_scope.ts): theme
// palette with colour overrides by message, text and shape helpers on mgraphics. es2020 (v8ui only;
// the painters use paint_max.ts).

import { colorOf, luminance, themePalette, type Palette, type RGBA } from "./kit.ts";

export const FONT = "Ableton Sans Medium";
export const FONT_BOLD = "Ableton Sans Bold";

/** Colour overrides from the shell: `color <role> r g b [a]`, `dark <0|1>` (else from Live's theme). */
const overrides: Record<string, RGBA> = {};
let darkOverride: boolean | null = null;

const ROLES = ["disp", "text", "label", "freq", "amp", "accent", "track", "field"];

export function setOverride(role: string, c: number[]): boolean {
	if (ROLES.indexOf(role) < 0 || c.length < 3 || c.some((x) => !Number.isFinite(x))) return false;
	overrides[role] = [c[0], c[1], c[2], c.length >= 4 ? c[3] : 1];
	cacheSig = "";
	return true;
}

export function setDark(v: number | null): void {
	darkOverride = v === null ? null : v !== 0;
	cacheSig = "";
}

// The palette is rebuilt only when the theme colours it comes from change (Live test 2026-12-01: the
// displays rebuilt it on every paint). The same object comes back otherwise, so memoByPalette can key
// derived colours on it.
let cache: Palette | null = null;
let cacheSig = "";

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
	const gc = getcolorFn();
	let sig = "x";
	if (gc) {
		try {
			const fg = colorOf(gc("live_control_fg"));
			const acc = colorOf(gc("live_control_selection"));
			sig = `${fg ? (luminance(fg) > 0.45 ? 1 : 0) : "-"}|${acc ? acc.map((x) => Math.round(x * 255)).join(",") : "-"}`;
		} catch (e) {
			sig = "e";
		}
	}
	if (cache && sig === cacheSig) return cache;
	let p = themePalette(gc);
	if (darkOverride !== null && darkOverride !== p.dark) {
		const acc = p.accent;
		p = themePalette(() => (darkOverride ? [0.8, 0.8, 0.8, 1] : [0.1, 0.1, 0.1, 1]));
		p.accent = acc;
	}
	for (const k of Object.keys(overrides)) (p as unknown as Record<string, RGBA>)[k] = overrides[k];
	cache = p;
	cacheSig = sig;
	return p;
}

/**
 * fn(p) computed once per palette object: derived colours (mixes) built when the theme changes
 * instead of on every paint.
 */
export function memoByPalette<T>(fn: (p: Palette) => T): (p: Palette) => T {
	let lastP: Palette | null = null;
	let last: T;
	return (p: Palette): T => {
		if (p !== lastP) {
			last = fn(p);
			lastP = p;
		}
		return last;
	};
}

/** Add n rectangles (x, y, w, h quadruples from `r`, starting at `offset`) to the path. */
export function rectsPath(r: ArrayLike<number>, n: number, offset = 0): void {
	for (let i = 0; i < n; i++) {
		const j = offset + 4 * i;
		mgraphics.rectangle(r[j], r[j + 1], r[j + 2], r[j + 3]);
	}
}

export function rgba(c: RGBA, alpha = 1): void {
	mgraphics.set_source_rgba(c[0], c[1], c[2], c[3] * alpha);
}

/** Set the source to a + (b - a) t without allocating (per-voice shades). */
export function rgbaMix(a: RGBA, b: RGBA, t: number): void {
	mgraphics.set_source_rgba(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t);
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
