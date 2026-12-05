// paint_model: pure drawing data of Stringline's row painter: colours and value texts. Node-tested.
// Adapted from automata's paint_model.ts; Stringline's own module (no shared runtime names).
//
// ES5 ONLY: var and function, no let/const, arrows, classes, template strings, default or rest parameters,
// for-of or spread. The painter imports this and is built with target es5, because jspainter runs on Max's
// legacy JS engine.

export type RGBA = number[];

export interface Palette {
	dark: boolean;
	text: RGBA;
	label: RGBA;
	sel: RGBA;
	selFg: RGBA;
}

export function hex(h: string): RGBA {
	var n = parseInt(h.replace("#", ""), 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
}

export function luminance(c: RGBA): number {
	return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** The tones of the prototype's text column (kit_model.ts). */
export function facePalette(dark: boolean): Palette {
	if (dark) return { dark: true, text: hex("#d2d2d2"), label: hex("#b0b0b0"), sel: hex("#d6d6d6"), selFg: hex("#1b1b1b") };
	return { dark: false, text: hex("#111111"), label: hex("#262626"), sel: hex("#1f1f1f"), selFg: hex("#efefef") };
}

/** A colour from max.getcolor (array of 3-4 numbers) or null when it is not one. */
export function colorOf(c: any): RGBA | null {
	if (!c || typeof c !== "object" || c.length === undefined || c.length < 3) return null;
	var out: RGBA = [Number(c[0]), Number(c[1]), Number(c[2]), c.length >= 4 ? Number(c[3]) : 1];
	for (var i = 0; i < 4; i++) if (!isFinite(out[i])) return null;
	return out;
}

/** Dark or light after Live's theme (light control text = dark theme). getcolor is max.getcolor or null. */
export function themePalette(getcolor: ((id: string) => any) | null): Palette {
	var dark = true;
	if (getcolor) {
		try {
			var fg = colorOf(getcolor("live_control_fg"));
			if (fg) dark = luminance(fg) > 0.45;
		} catch (e) {}
	}
	return facePalette(dark);
}

/** Text size of the face (Ableton's own label size). */
export var FONT_SIZE = 9.5;

/** Baseline of every one-line text box (16 px high). */
export var BASELINE = 11;

/** First number of a getvalueof() / getattr() result (arrays, strings, numbers), or NaN. */
export function firstNumber(v: any): number {
	if (v === null || v === undefined) return NaN;
	if (typeof v === "object" && v.length !== undefined) return v.length ? parseFloat(v[0]) : NaN;
	return parseFloat(v);
}

/** The text of a row, by the short name of its parameter. */
export function rowText(short: string, v: number): string {
	if (isNaN(v)) return "";
	if (short === "Hold For") return Math.round(v) > 0 ? String(Math.round(v)) + " steps" : "press";
	if (short === "Decay") return v.toFixed(2) + " s";
	return String(Math.round(v)) + " %";
}
