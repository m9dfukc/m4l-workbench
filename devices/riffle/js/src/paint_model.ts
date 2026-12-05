// paint_model: pure drawing data of riffle's painter: colours and value texts. Node-tested.
// Adapted from automata's paint_model.ts. ES5 ONLY: var and function, no let/const, arrows, classes, template strings, default or
// rest parameters, for-of or spread. The painter is built with target es5, because jspainter runs on Max's legacy JS engine.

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

/** The same colours as DARK and LIGHT in face_model.ts. */
export function facePalette(dark: boolean): Palette {
	if (dark) return { dark: true, text: hex("#d2d2d2"), label: hex("#b0b0b0"), sel: hex("#d6d6d6"), selFg: hex("#1b1b1b") };
	return { dark: false, text: hex("#111111"), label: hex("#262626"), sel: hex("#1f1f1f"), selFg: hex("#efefef") };
}

/** Dark or light after Live's theme (light control text = dark theme). getcolor is max.getcolor or null. */
export function themePalette(getcolor: ((id: string) => any) | null): Palette {
	var dark = true;
	if (getcolor) {
		try {
			var c = getcolor("live_control_fg");
			if (c && c.length >= 3) dark = 0.2126 * Number(c[0]) + 0.7152 * Number(c[1]) + 0.0722 * Number(c[2]) > 0.45;
		} catch (e) {}
	}
	return facePalette(dark);
}

export var FONT_SIZE = 9.5;
/** Baseline of every one-line text row (16 px high). */
export var BASELINE = 11;

/** First number of a getvalueof() / getattr() result (arrays, strings, numbers), or NaN. */
export function firstNumber(v: any): number {
	if (v === null || v === undefined) return NaN;
	if (typeof v === "object" && v.length !== undefined) return v.length ? parseFloat(v[0]) : NaN;
	return parseFloat(v);
}

/** Enum labels from getattr("_parameter_range") of an enum parameter (type 2), else null. */
export function enumLabelsFrom(range: any, type: number): string[] | null {
	if (type !== 2 || !range || typeof range !== "object" || range.length === undefined) return null;
	var out: string[] = [];
	for (var i = 0; i < range.length; i++) out.push(String(range[i]));
	return out.length ? out : null;
}

/** The text of a value: an enum's item, a whole number with a true minus sign, or a percentage. */
export function valueText(v: number, percent: boolean, short: string, labels: string[] | null): string {
	if (isNaN(v)) return "";
	if (labels) {
		var i = Math.round(v);
		return String(labels[i < 0 ? 0 : i >= labels.length ? labels.length - 1 : i]);
	}
	var n = Math.round(v);
	var s = n < 0 ? "−" + String(-n) : String(n);
	if (short === "Octave" && n > 0) s = "+" + s;
	return percent ? s + " %" : s;
}

/** How a row is written: [label on the left, text in front of the value]. "" on the left = the value stands alone. */
export function rowText(short: string): string[] {
	if (short === "Grid" || short === "Group main") return ["", ""];
	if (short === "Ring R") return ["", "R "];
	if (short === "Ring L") return ["", "L "];
	if (short === "Out") return ["", "Out "];
	return [short, ""];
}
