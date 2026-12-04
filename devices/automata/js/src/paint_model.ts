// paint_model: pure drawing data of automata's painters: colours, value texts, shapes. Node-tested.
// Adapted from tg's kit.ts; automata's own module (no shared runtime names).
//
// ES5 ONLY: var and function, no let/const, arrows, classes, template strings, default or rest parameters,
// for-of or spread. The painters import this and are built with target es5, because jspainter runs on Max's
// legacy JS engine. Colours: the drawings in build/automata/design/ (kit.py, make_r5.py).

export type RGBA = number[];

export interface Palette {
	dark: boolean;
	bg: RGBA;
	panel: RGBA;
	text: RGBA;
	label: RGBA;
	track: RGBA;
	dialTrack: RGBA;
	dialArc: RGBA;
	sel: RGBA;
	selFg: RGBA;
}

/** The settings view: near-black in every theme. */
export interface LcdPalette {
	bg: RGBA;
	head: RGBA;
	label: RGBA;
	value: RGBA;
	sep: RGBA;
}

export function hex(h: string): RGBA {
	var n = parseInt(h.replace("#", ""), 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
}

/** a + (b - a) t per channel (t = 0 gives a). */
export function mixColor(a: RGBA, b: RGBA, t: number): RGBA {
	return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}

export function luminance(c: RGBA): number {
	return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

// not named `palette`: that is a message of automata_picture (js-build)
export function facePalette(dark: boolean): Palette {
	if (dark) {
		return { dark: true, bg: hex("#363636"), panel: hex("#424242"), text: hex("#d2d2d2"), label: hex("#b0b0b0"),
			track: hex("#5c5c5c"), dialTrack: hex("#747474"), dialArc: hex("#8fb0c4"), sel: hex("#d6d6d6"), selFg: hex("#1b1b1b") };
	}
	return { dark: false, bg: hex("#a5a5a5"), panel: hex("#989898"), text: hex("#111111"), label: hex("#262626"),
		track: hex("#6e6e6e"), dialTrack: hex("#5a5a5a"), dialArc: hex("#2f5873"), sel: hex("#1f1f1f"), selFg: hex("#efefef") };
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

/** The settings view's colours: Live's display colours where it knows them, else those of the drawing. A
 *  colour that cannot be read on the surface is not taken. */
export function lcdPalette(getcolor: ((id: string) => any) | null): LcdPalette {
	var p: LcdPalette = { bg: hex("#1f232c"), head: hex("#c8cbd2"), label: hex("#8e929b"), value: hex("#ffb532"), sep: hex("#3a3f4a") };
	if (!getcolor) return p;
	try {
		var bg = colorOf(getcolor("live_lcd_bg"));
		if (bg && luminance(bg) < 0.25) p.bg = [bg[0], bg[1], bg[2], 1];
		var v = colorOf(getcolor("live_lcd_control_fg"));
		if (v && luminance(v) > 0.35) p.value = [v[0], v[1], v[2], 1];
	} catch (e) {}
	return p;
}

/** Text size of the face (Ableton's own label size). */
export var FONT_SIZE = 9.5;

/** Baseline of every one-line text box (15 px high). */
export var BASELINE = 11;

export function clamp(x: number, lo: number, hi: number): number {
	return x < lo ? lo : x > hi ? hi : x;
}

/** First number of a getvalueof() / getattr() result (arrays, strings, numbers), or NaN. */
export function firstNumber(v: any): number {
	if (v === null || v === undefined) return NaN;
	if (typeof v === "object" && v.length !== undefined) return v.length ? parseFloat(v[0]) : NaN;
	return parseFloat(v);
}

/** 0..1 position of a value in [lo, hi] with Live's parameter exponent. */
export function normOf(v: number, lo: number, hi: number, exponent: number): number {
	if (!(hi > lo)) return 0;
	var n = clamp((v - lo) / (hi - lo), 0, 1);
	return Math.pow(n, 1 / (exponent > 0 ? exponent : 1));
}

/** Text that fits into maxw: shortened with a trailing "." when needed. */
export function fitText(s: string, maxw: number, measure: (t: string) => number): string {
	if (measure(s) <= maxw) return s;
	var t = s;
	while (t.length > 1 && measure(t + ".") > maxw) t = t.substring(0, t.length - 1);
	return t + ".";
}

/** Live's note names: 60 = C3, so 36 = C1. */
export function noteName(n: number): string {
	var names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
	var k = Math.round(n);
	return names[((k % 12) + 12) % 12] + String(Math.floor(k / 12) - 2);
}

export function formatHz(f: number): string {
	if (f >= 100) return String(Math.round(f)) + " Hz";
	if (f >= 10) return f.toFixed(1) + " Hz";
	return f.toFixed(2) + " Hz";
}

/** The text of a value. Unit styles: 0 int, 3 Hz, 4 dB, 5 %, 8 MIDI note, 9 custom ("%d gen"). */
export function formatValue(v: number, unitstyle: number, units: string, labels: string[] | null): string {
	if (isNaN(v)) return "";
	if (labels && labels.length) return String(labels[clamp(Math.round(v), 0, labels.length - 1)]);
	if (unitstyle === 0) return String(Math.round(v));
	if (unitstyle === 3) return formatHz(v);
	if (unitstyle === 4) return (v <= -69.95 ? "-inf" : (Math.abs(v) < 0.05 ? 0 : v).toFixed(1)) + " dB";
	if (unitstyle === 5) return v.toFixed(Math.abs(v) < 10 && Math.abs(v - Math.round(v)) > 0.05 ? 1 : 0) + " %";
	if (unitstyle === 8) return noteName(v);
	if (unitstyle === 9 && units) return units.replace("%d", String(Math.round(v)));
	return Math.abs(v) >= 100 ? String(Math.round(v)) : v.toFixed(2);
}

/** Age and Exposure read "Off" at their lowest value: 1 generation, 0 snapshots. */
export function offText(short: string, v: number): string {
	if (short === "Age" && Math.round(v) <= 1) return "Off";
	if (short === "Expo" && Math.round(v) <= 0) return "Off";
	return "";
}

/** Survival: the whole number while it holds there (0.1 to each side), one decimal between two. */
export function survText(v: number): string {
	var n = Math.round(v);
	return Math.abs(v - n) <= 0.1 + 1e-6 ? String(n) : v.toFixed(1);
}

/** Enum labels from getattr("_parameter_range") of an enum parameter (type 2), else null. */
export function enumLabelsFrom(range: any, type: number): string[] | null {
	if (type !== 2 || !range || typeof range !== "object" || range.length === undefined) return null;
	var out: string[] = [];
	for (var i = 0; i < range.length; i++) out.push(String(range[i]));
	return out.length ? out : null;
}

export function dim(c: RGBA, active: boolean, p: Palette): RGBA {
	if (active) return c;
	return [c[0], c[1], c[2], c[3] * (p.dark ? 0.4 : 0.45)];
}

/** Tones of the text column, which stands on the device's own background: value, label, inactive. */
export function columnTone(p: Palette, kind: string): RGBA {
	if (kind === "label") return mixColor(p.label, p.bg, 0.3);
	if (kind === "off") return mixColor(p.label, p.bg, 0.62);
	return p.text;
}

/** Direction: the parameter's index -> [row, column] in the 3 x 3 glyph, clockwise from the top left. */
export var DIR_CELLS = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];
/** The glyph in the 52 x 48 box: cells of 8 px every 10 px. */
export var DIR_X = 12;
export var DIR_Y = 16;

/** The 9 cells of the direction glyph: [x, y, kind], kind 0 = plain, 1 = chosen, 2 = the centre (outline). */
export function dirCells(index: number): number[][] {
	var k = clamp(Math.round(index), 0, 7);
	var out: number[][] = [];
	for (var r = 0; r < 3; r++) {
		for (var c = 0; c < 3; c++) {
			var kind = r === 1 && c === 1 ? 2 : DIR_CELLS[k][0] === r && DIR_CELLS[k][1] === c ? 1 : 0;
			out.push([DIR_X + c * 10, DIR_Y + r * 10, kind]);
		}
	}
	return out;
}

/** The sliders glyph (three 9-px lines with a 3-px knob) as rectangles [x, y, w, h], in the middle of a w x h box. */
export function sliderRects(w: number, h: number): number[][] {
	var x = Math.round((w - 9) / 2);
	var y = Math.floor((h - 7) / 2);
	var knobs = [2, 6, 4];
	var out: number[][] = [];
	for (var i = 0; i < 3; i++) {
		out.push([x, y + i * 3, 9, 1]);
		out.push([x + knobs[i], y + i * 3 - 1, 1, 3]);
	}
	return out;
}

/** What a live.text of the settings view is, from its label: "# Picture" a heading, "~ Palette" a plain word,
 *  "> Keep Now" a button, else a switch with a check box. Returns [kind, text]. */
export function settingsEntry(label: string): string[] {
	var c = label.charAt(0);
	if (c === "#") return ["head", label.substring(2)];
	if (c === "~") return ["word", label.substring(2)];
	if (c === ">") return ["button", label.substring(2)];
	return ["check", label];
}
/** The check box of a settings entry: 9 px, at x 86, y 3. */
export var CHECK_X = 86;
export var CHECK_Y = 3;

// ---- the modulation ring (G126) -------------------------------------------------------------------------
// A painter sees the modulated value in box.getvalueof() while Live's LFO modulates the control, and cannot ask Live
// for the base [measured: testlog/fsm/2026-12-04.md t24 (local), in tg]. automata_modbase.js observes each painted parameter's value
// through Live's API and carries the base into a colour attribute the painted control does not draw (CARRIER_ATTR;
// live.slider has no bordercolor): [travel 0..1, CARRIER_SIG1, CARRIER_SIG2, 1]. Only that signature counts, so a
// theme or default colour there never moves a pointer.

export var CARRIER_SIG1 = 0.25;
export var CARRIER_SIG2 = 0.75;

/** The attribute that carries the base value for a box of this class. */
export function carrierAttr(maxclass: string): string {
	return maxclass === "live.slider" ? "tricolor" : "bordercolor";
}

/** The carrier colour for a travel 0..1. */
export function carrierOf(travel: number): number[] {
	return [clamp(travel, 0, 1), CARRIER_SIG1, CARRIER_SIG2, 1];
}

/** The travel 0..1 a carrier colour holds, or NaN when the attribute is not a carrier. */
export function travelOfCarrier(c: any): number {
	var col = colorOf(c);
	if (!col) return NaN;
	if (Math.abs(col[1] - CARRIER_SIG1) > 0.002 || Math.abs(col[2] - CARRIER_SIG2) > 0.002 || col[3] < 0.999) return NaN;
	return clamp(col[0], 0, 1);
}

/** A parameter's value for a dial travel 0..1 (the inverse of normOf). */
export function valueOfTravel(t: number, lo: number, hi: number, exponent: number): number {
	var e = exponent > 0 ? exponent : 1;
	return lo + (hi - lo) * Math.pow(clamp(t, 0, 1), e);
}

/** Live's theme colour "Modulation" when the theme gives none (Default Dark / Light, Neutral Medium). */
export function modulationFallback(dark: boolean): RGBA {
	return dark ? hex("#009aac") : hex("#008cad");
}
