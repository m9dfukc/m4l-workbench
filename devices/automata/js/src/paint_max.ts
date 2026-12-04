// paint_max: the Max-facing half of automata's painters (jspainter globals box, mgraphics, max).
// Adapted from tg's paint_max.ts. ES5 ONLY (see paint_model.ts). Every access to box / max is guarded:
// a failing attribute read must never stop paint(), it falls back to a neutral value.

import { type LcdPalette, type Palette, type RGBA, carrierAttr, colorOf, enumLabelsFrom, firstNumber, lcdPalette, modulationFallback, themePalette, travelOfCarrier, valueOfTravel } from "./paint_model.ts";

export var FONT = "Ableton Sans Medium";

export function attr(name: string): any {
	try {
		return box.getattr(name);
	} catch (e) {
		return null;
	}
}

export function attrNum(name: string, fallback: number): number {
	var n = firstNumber(attr(name));
	return isNaN(n) ? fallback : n;
}

export function attrStr(name: string): string {
	var a = attr(name);
	if (a === null || a === undefined) return "";
	if (typeof a === "object" && a.length !== undefined) {
		var parts: string[] = [];
		for (var i = 0; i < a.length; i++) parts.push(String(a[i]));
		return parts.join(" ");
	}
	return String(a);
}

function getcolorFn(): ((id: string) => any) | null {
	try {
		if (typeof max !== "undefined" && max && typeof max.getcolor === "function") {
			return function (id: string) {
				return max.getcolor(id);
			};
		}
	} catch (e) {}
	return null;
}

/** Read in every paint(): a theme change repaints. */
export function currentPalette(): Palette {
	return themePalette(getcolorFn());
}

/** The colours of the dark settings view. */
export function currentLcd(): LcdPalette {
	return lcdPalette(getcolorFn());
}

export function maxclass(): string {
	try {
		return String((box as any).maxclass);
	} catch (e) {
		return "";
	}
}

export function isActive(): boolean {
	return attrNum("active", 1) !== 0;
}

/** 1 while the user has this control selected (a documented jspainter attribute). */
export function hasFocus(): boolean {
	return attrNum("hasfocus", 0) === 1;
}

export function value(): number {
	var v: any = 0;
	try {
		v = box.getvalueof();
	} catch (e) {}
	var n = firstNumber(v);
	return isNaN(n) ? 0 : n;
}

export interface ParamInfo {
	lo: number;
	hi: number;
	exponent: number;
	type: number;
	unitstyle: number;
	units: string;
	labels: string[] | null;
	short: string;
}

/** Range, type, exponent, units and short name of the box's Live parameter (hidden _parameter_* attributes). */
export function paramInfo(): ParamInfo {
	var type = attrNum("_parameter_type", 0);
	var range = attr("_parameter_range");
	var labels = enumLabelsFrom(range, type);
	var lo = 0;
	var hi = 1;
	if (labels) {
		hi = labels.length - 1;
	} else if (range && typeof range === "object" && range.length >= 2) {
		lo = parseFloat(range[0]);
		hi = parseFloat(range[1]);
		if (isNaN(lo) || isNaN(hi)) {
			lo = 0;
			hi = 1;
		}
	}
	return {
		lo: lo,
		hi: hi,
		exponent: attrNum("_parameter_exponent", 1),
		type: type,
		unitstyle: attrNum("_parameter_unitstyle", 1),
		units: attrStr("_parameter_units"),
		labels: labels,
		short: attrStr("_parameter_shortname"),
	};
}

export function setColor(c: RGBA): void {
	mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]);
}

export function font(size: number): void {
	mgraphics.select_font_face(FONT);
	mgraphics.set_font_size(size);
}

export function measure(s: string): number {
	return mgraphics.text_measure(s)[0];
}

/** Text with the baseline at y; align "left" | "center" | "right"; start and baseline on whole pixels. */
export function text(s: string, x: number, y: number, color: RGBA, align: string): void {
	var w = measure(s);
	var tx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
	setColor(color);
	mgraphics.move_to(Math.round(tx), Math.round(y));
	mgraphics.show_text(s);
}

export function fillRect(x: number, y: number, w: number, h: number, c: RGBA): void {
	setColor(c);
	mgraphics.rectangle(x, y, w, h);
	mgraphics.fill();
}

/** Rounded rectangle path with corner radius r (mgraphics takes the oval's width and height). */
export function roundRect(x: number, y: number, w: number, h: number, r: number): void {
	mgraphics.rectangle_rounded(x, y, w, h, 2 * r, 2 * r);
}

/** Live's automation / modulation / macro dots even without parentpaint (Max 9.2; ignored before). */
export function enableAutomationDots(): void {
	try {
		box.setattr("jspainterautomation", 1);
	} catch (e) {}
}

// ---- the modulation ring (G126; paint_model.ts) ----------------------------------------------------------------------

/** The base value automata_modbase.js carries for this box (Live's value without the LFO), or NaN before it has. */
export function baseValue(info: ParamInfo): number {
	var cls = "";
	try {
		cls = String((box as any).maxclass);
	} catch (e) {}
	var t = travelOfCarrier(attr(carrierAttr(cls)));
	return isNaN(t) ? NaN : valueOfTravel(t, info.lo, info.hi, info.exponent);
}

/** The value a painter shows: the base once automata_modbase.js has carried it, else the box's value. */
export function shownValue(info: ParamInfo): number {
	var b = baseValue(info);
	return isNaN(b) ? value() : b;
}

/** Live modulates the control (Modulate mode: `ismodulated` is not 0, Max 9.2; 32 measured on 9.2.1). */
export function isModulated(): boolean {
	var m = attrNum("ismodulated", 0);
	return !isNaN(m) && m !== 0;
}

/** Live's theme colour for modulation. */
export function modulationColor(p: Palette): RGBA {
	var get = getcolorFn();
	if (get) {
		try {
			var c = colorOf(get("live_modulation"));
			if (c && c[3] > 0.05) return [c[0], c[1], c[2], 1];
		} catch (e) {}
	}
	return modulationFallback(p.dark);
}
