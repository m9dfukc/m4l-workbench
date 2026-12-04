// kit: pure drawing helpers of tg's painters and displays (palette, value text, fitting).
// Adapted from aliasing's paint_kit.ts; tg's own module (gui.md §11: no shared runtime names).
//
// ES5 ONLY: var and function, no let/const, arrows, classes, template strings, default or rest
// parameters, for-of or spread. The painters (hocket_paint_*.ts) import this module and are built with
// target es5 (tools/js-build.mjs), because jspainter runs on Max's legacy JS engine.
//
// Pure: no Max globals, so js/test/ runs it in Node. Colours of the approved face mock-up
// (build/tg/design/mocklib.py + make_v7.py, gui.md §2): the graphite palette of aliasing plus the
// three tg roles freq read (blue), amp read (pink) and Live's theme accent (performance / active).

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
	field: RGBA;
	sel: RGBA;
	selFg: RGBA;
	disp: RGBA;
	meter: RGBA;
	slot: RGBA;
	/** freq read heads and arrows (gui.md §2) */
	freq: RGBA;
	/** amp read heads and arrows */
	amp: RGBA;
	/** Live's theme accent: Damping's arc, the X/Y crosshair, the sync flash, Man notes, the focus voice */
	accent: RGBA;
}

export function hex(h: string, a?: number): RGBA {
	var n = parseInt(h.replace("#", ""), 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a === undefined ? 1 : a];
}

export function withAlpha(c: RGBA, a: number): RGBA {
	return [c[0], c[1], c[2], a];
}

/** a + (b - a) t per channel (the mock-up's mix(): t = 0 gives a). */
export function mixColor(a: RGBA, b: RGBA, t: number): RGBA {
	return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}

export function luminance(c: RGBA): number {
	return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** The face's palette, dark or light (mock-up values: Live 12 Neutral Medium surroundings). */
export function palette(dark: boolean): Palette {
	if (dark) {
		return {
			dark: true,
			bg: hex("#363636"),
			panel: hex("#424242"),
			text: hex("#d2d2d2"),
			label: hex("#b0b0b0"),
			track: hex("#5c5c5c"),
			dialTrack: hex("#747474"),
			dialArc: hex("#8fb0c4"),
			field: hex("#262626"),
			sel: hex("#d6d6d6"),
			selFg: hex("#1b1b1b"),
			disp: hex("#161616"),
			meter: hex("#9a9a9a"),
			slot: hex("#393939"),
			freq: hex("#3cc6f0"),
			amp: hex("#ff5c8a"),
			accent: hex("#ffad56"),
		};
	}
	return {
		dark: false,
		bg: hex("#a5a5a5"),
		panel: hex("#989898"),
		text: hex("#111111"),
		label: hex("#262626"),
		track: hex("#6e6e6e"),
		dialTrack: hex("#5a5a5a"),
		dialArc: hex("#2f5873"),
		field: hex("#dedede"),
		sel: hex("#1f1f1f"),
		selFg: hex("#efefef"),
		disp: hex("#ececec"),
		meter: hex("#3c3c3c"),
		slot: hex("#8c8c8c"),
		freq: hex("#1f78a0"),
		amp: hex("#c43060"),
		accent: hex("#c47800"),
	};
}

/** A colour from max.getcolor (array of 3-4 numbers) or null when it is not one. */
export function colorOf(c: any): RGBA | null {
	if (!c || typeof c !== "object" || c.length === undefined || c.length < 3) return null;
	var r = Number(c[0]);
	var g = Number(c[1]);
	var b = Number(c[2]);
	var a = c.length >= 4 ? Number(c[3]) : 1;
	if (!isFinite(r) || !isFinite(g) || !isFinite(b) || !isFinite(a)) return null;
	return [r, g, b, a];
}

/**
 * The palette for the current Live theme: dark or light from the theme's control foreground (light
 * text = dark theme), the accent from live_control_selection. getcolor is max.getcolor or null.
 */
export function themePalette(getcolor: ((id: string) => any) | null): Palette {
	var dark = true;
	var accent: RGBA | null = null;
	if (getcolor) {
		try {
			var fg = colorOf(getcolor("live_control_fg"));
			if (fg) dark = luminance(fg) > 0.45;
		} catch (e) {}
		try {
			accent = colorOf(getcolor("live_control_selection"));
		} catch (e) {}
	}
	var p = palette(dark);
	if (accent && accent[3] > 0.05) p.accent = [accent[0], accent[1], accent[2], 1];
	return p;
}

/** Text size of the face (Ableton's own label size). */
export var FONT_SIZE = 9.5;

/** Baseline of one line of text in a box of height h, whole pixels: h 15 -> 11, h 13 -> 10. */
export function baselineOf(h: number): number {
	return (Math.round(h) + 8) >> 1;
}

export function clamp(x: number, lo: number, hi: number): number {
	return x < lo ? lo : x > hi ? hi : x;
}

/** First number of a getvalueof()/getattr() result (arrays, strings, numbers), or NaN. */
export function firstNumber(v: any): number {
	if (v === null || v === undefined) return NaN;
	if (typeof v === "object" && v.length !== undefined) return v.length ? parseFloat(v[0]) : NaN;
	return parseFloat(v);
}

/** Normalised 0..1 position of a value in [lo, hi] with Live's parameter exponent. */
export function normOf(v: number, lo: number, hi: number, exponent: number): number {
	if (!(hi > lo)) return 0;
	var n = clamp((v - lo) / (hi - lo), 0, 1);
	var e = exponent > 0 ? exponent : 1;
	return Math.pow(n, 1 / e);
}

/** Text that fits into maxw: shortened with a trailing "." when needed. measure(s) -> width. */
export function fitText(s: string, maxw: number, measure: (t: string) => number): string {
	if (measure(s) <= maxw) return s;
	var t = s;
	while (t.length > 1 && measure(t + ".") > maxw) t = t.substring(0, t.length - 1);
	return t + ".";
}

/** A value text that fits into maxw: as is; without the gap before the unit ("0.10ms"); with trailing
 *  decimal zeros dropped ("0.1ms"); finally shortened. */
export function compactValue(s: string, maxw: number, measure: (t: string) => number): string {
	if (measure(s) <= maxw) return s;
	var t = s.replace(/(\d) (?=[^\d\s])/g, "$1");
	if (measure(t) <= maxw) return t;
	t = t.replace(/(\.\d*?)0+(?=\D|$)/g, "$1").replace(/\.(?=\D|$)/g, "");
	if (measure(t) <= maxw) return t;
	return fitText(t, maxw, measure);
}

/** A parameter name that fits: written out; else its first three letters; else shortened. */
export function fitName(s: string, maxw: number, measure: (t: string) => number): string {
	if (measure(s) <= maxw) return s;
	var t = s.substring(0, 3);
	if (s.length > 3 && measure(t) <= maxw) return t;
	return fitText(s, maxw, measure);
}

/** Minimal printf for Live's custom unit strings: %d %i %f %.Nf %s %%; "+" signs values >= 0. */
export function sprintf1(fmt: string, v: number): string {
	var out = "";
	var i = 0;
	while (i < fmt.length) {
		var ch = fmt.charAt(i);
		if (ch !== "%") {
			out += ch;
			i++;
			continue;
		}
		var j = i + 1;
		var spec = "";
		while (j < fmt.length && "0123456789.-+ ".indexOf(fmt.charAt(j)) >= 0) {
			spec += fmt.charAt(j);
			j++;
		}
		var conv = fmt.charAt(j);
		if (spec.indexOf("+") >= 0 && v >= 0 && (conv === "d" || conv === "i" || conv === "f")) out += "+";
		if (conv === "%") {
			out += "%";
		} else if (conv === "d" || conv === "i") {
			out += String(Math.round(v));
		} else if (conv === "f") {
			var dot = spec.indexOf(".");
			var prec = dot >= 0 ? parseInt(spec.substring(dot + 1), 10) : 6;
			if (isNaN(prec)) prec = 6;
			out += v.toFixed(prec);
		} else if (conv === "s") {
			out += String(v);
		} else {
			out += "%" + spec + conv;
		}
		i = j + 1;
	}
	return out;
}

/** Frequency text like Live's Hertz unit: "0.42 Hz", "39.2 Hz", "632 Hz", "1.20 kHz", "12.0 kHz". */
export function formatHz(f: number): string {
	if (!isFinite(f)) return "";
	if (f >= 10000) return (f / 1000).toFixed(1) + " kHz";
	if (f >= 1000) return (f / 1000).toFixed(2) + " kHz";
	if (f >= 100) return String(Math.round(f)) + " Hz";
	if (f >= 10) return f.toFixed(1) + " Hz";
	return f.toFixed(2) + " Hz";
}

/** Live unit styles 0 int, 1 float, 2 ms, 3 Hz, 4 dB, 5 %, 6 pan, 7 st, 9 custom; enums show their label. */
export function formatValue(v: number, unitstyle: number, units: string, enumLabels: string[] | null): string {
	if (isNaN(v)) return "";
	if (enumLabels && enumLabels.length) {
		var k = clamp(Math.round(v), 0, enumLabels.length - 1);
		return String(enumLabels[k]);
	}
	switch (unitstyle) {
		case 0:
			return String(Math.round(v));
		case 2:
			return v >= 1000 ? (v / 1000).toFixed(2) + " s" : v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + " ms";
		case 3:
			return formatHz(v);
		case 4:
			return (v <= -69.95 ? "-inf" : v.toFixed(1)) + " dB";
		case 5:
			return v.toFixed(Math.abs(v) < 10 ? 1 : 0) + " %";
		case 6:
			return v === 0 ? "C" : Math.abs(Math.round(v)) + (v < 0 ? "L" : "R");
		case 7:
			return (v > 0 ? "+" : "") + Math.round(v) + " st";
		case 9:
			return units ? sprintf1(units, v) : v.toFixed(2);
		default:
			return Math.abs(v) >= 100 ? String(Math.round(v)) : v.toFixed(2);
	}
}

/** Enum labels from getattr("_parameter_range") of an enum parameter (type 2), else null. */
export function enumLabelsFrom(range: any, type: number): string[] | null {
	if (type !== 2 || !range || typeof range !== "object" || range.length === undefined) return null;
	var out: string[] = [];
	for (var i = 0; i < range.length; i++) out.push(String(range[i]));
	return out.length ? out : null;
}

/**
 * Sync menu item (gui.md §3.1, §4.3): "Man <note>" shows only the note, in the accent; every other
 * item as it is. Returns [text, isManual].
 */
export function syncItem(label: string): [string, boolean] {
	var s = String(label);
	if (s.indexOf("Man ") === 0 && s.length > 4) return [s.substring(4), true];
	if (s === "Man") return [s, true];
	return [s, false];
}

/**
 * Sync flash strength from the menu's tricolor attribute (gui.md §4.3): the shell sets
 * tricolor 1 0 1 <a> on a sync pulse and tricolor 1 0 1 0 after 80 ms. Only that magenta signature
 * counts, so a theme colour in tricolor never lights the outline. Returns 0..1.
 */
export function flashOf(c: any): number {
	var col = colorOf(c);
	if (!col) return 0;
	if (col[0] > 0.99 && col[1] < 0.01 && col[2] > 0.99) return clamp(col[3], 0, 1);
	return 0;
}

/**
 * Icons as polylines around 0,0: the Edit Mode tab (gui.md §3.1; r2: Rand = up/down arrows, 10 x 11 px)
 * and the row dice (r2, gui.md §5: "Dice2" / "Dice3" / "Dice4", 12 x 12 px, their pips from iconDots).
 */
export function editIcon(label: string): number[][][] | null {
	switch (label) {
		// r2c: the three Edit Mode icons in a 10 x 11 px box (x -5 .. 5, y -5.5 .. 5.5) around an origin
		// on a whole x and a pixel-centre y (hocket_paint_tab places it so): vertical 1-px strokes at
		// x = k + 0.5 and horizontal ones at whole y fill whole pixels (crisp at 1x)
		case "Draw":
			// pencil: a stroke and its tip
			return [
				[[-3.5, 3.5], [4.5, -4.5]],
				[[-3.5, 3.5], [-4.5, 5]],
			];
		case "Morph":
			// fold: a zigzag that reflects at the edges
			return [[[-4.5, 3], [-1.5, -3], [1.5, 3], [4.5, -3]]];
		case "Rand":
			// scatter around the drawn value: a centre line (10 px), one arrow up, one arrow down
			return [
				[[-5, 0], [5, 0]],
				[[-2.5, -1.5], [-2.5, -5.5]],
				[[-4.5, -3.5], [-2.5, -5.5], [-0.5, -3.5]],
				[[2.5, 1.5], [2.5, 5.5]],
				[[0.5, 3.5], [2.5, 5.5], [4.5, 3.5]],
			];
		case "Dice2":
		case "Dice3":
		case "Dice4":
			// r2c row dice, glyph only: a DIE_LO .. DIE_HI square, its corners cut by one pixel (pips from
			// iconDots). Offsets are whole pixels from the painter's pixel-centre origin, so the 1-px outline
			// is crisp.
			return [[[DIE_LO + 1, DIE_LO], [DIE_HI - 1, DIE_LO], [DIE_HI, DIE_LO + 1], [DIE_HI, DIE_HI - 1], [DIE_HI - 1, DIE_HI], [DIE_LO + 1, DIE_HI], [DIE_LO, DIE_HI - 1], [DIE_LO, DIE_LO + 1], [DIE_LO + 1, DIE_LO]]];
		default:
			return null;
	}
}

/**
 * r2c die geometry (offsets from the toggle painter's origin, the pixel centre floor(w/2) + 0.5, floor(h/2)
 * + 0.5): the 1-px outline from DIE_LO to DIE_HI, a 12 x 12 glyph (-6 .. 5: even, so in the 18-px column
 * its centre is x 9.0, the Edit Mode icons' axis); square pips of side 2 * PIP_R = 2 px centred at PIP_LO
 * (low), PIP_C (centre) and PIP_A (high): pixel columns 2-3, 5-6, 8-9 of the glyph, so 1 px of air
 * between outline and pips and between pips; the 3-pip diagonal stays three separate dots.
 */
export var DIE_LO = -6;
export var DIE_HI = 5;
export var PIP_LO = -3.5;
export var PIP_A = 2.5;
export var PIP_C = -0.5;
export var PIP_R = 1;
/** r2c: a die at rest, mixed from the panel tone to the text tone (pressed = the text tone). */
export var DICE_REST = 0.8;
/** r2c: the pips at rest (the same tone as the outline unless a variant lifts them). */
export var PIP_REST = 0.8;

/**
 * r3 (gui.md §5): the row reset glyph ("Reset"): an open circle of radius RESET_R around the painter's
 * pixel-centre origin, from 200° counter-clockwise to the top, its arrowhead at the top pointing left
 * (counter-clockwise); in the dice's tones. The Reverb On glyph ("Power"): a ring of radius POWER_R open
 * at the top and a stem; on = the text tone, off = POWER_OFF of the way from the panel tone.
 */
export var RESET_R = 3;
/** r3: the reset glyph at rest (quieter than a die: a reset is the rarer action; pressed = the text tone). */
export var RESET_REST = 0.62;
export var POWER_R = 3.5;
export var POWER_OFF = 0.45;

/**
 * r3: the shell draws a control inactive without `active 0` (which would block the mouse; live.dial refpage) by
 * setting its tricolor to 0 1 1 1 (cyan, alpha 1); 0 1 1 0 is the normal look. Only that cyan signature counts,
 * so a theme colour in tricolor never dims a control (the Sync menus' flash uses magenta).
 */
export function bypassOf(c: any): boolean {
	var col = colorOf(c);
	if (!col) return false;
	return col[0] < 0.01 && col[1] > 0.99 && col[2] > 0.99 && col[3] > 0.5;
}

/** Filled dots of an icon (centre x, y, radius), drawn by the painter after the polylines. */
export function iconDots(label: string): number[][] {
	var r = PIP_R; // dice: square pips on whole pixels, crisp at 1x (drawn as rects by the toggle painter)
	var a = PIP_LO;
	var b = PIP_A;
	var c = PIP_C;
	if (label === "Dice2") return [[a, a, r], [b, b, r]];
	if (label === "Dice3") return [[a, a, r], [c, c, r], [b, b, r]];
	if (label === "Dice4") return [[a, a, r], [b, a, r], [a, b, r], [b, b, r]];
	return [];
}

// ---- the modulation ring (G126) -------------------------------------------------------------------------
// A painter sees the modulated value in box.getvalueof() while Live's LFO modulates the control, and cannot ask Live
// for the base [measured: testlog/fsm/2026-12-04.md t24, local]. hocket_modbase.js observes each painted parameter's value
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
