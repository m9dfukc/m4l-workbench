// paint_max: the Max-facing half of riffle's painter (jspainter globals box, mgraphics, max).
// Adapted from automata's paint_max.ts. ES5 ONLY (see paint_model.ts). Every access to box / max is guarded: a failing attribute read
// must never stop paint(), it falls back to a neutral value.

import { enumLabelsFrom, firstNumber, themePalette, type Palette, type RGBA } from "./paint_model.ts";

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

/** Read in every paint(): a theme change repaints. */
export function currentPalette(): Palette {
	var f: ((id: string) => any) | null = null;
	try {
		if (typeof max !== "undefined" && max && typeof max.getcolor === "function") {
			f = function (id: string) {
				return max.getcolor(id);
			};
		}
	} catch (e) {}
	return themePalette(f);
}

export function maxclass(): string {
	try {
		return String((box as any).maxclass);
	} catch (e) {
		return "";
	}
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
	percent: boolean;
	labels: string[] | null;
	short: string;
	long: string;
}

export function paramInfo(): ParamInfo {
	return {
		percent: attrNum("_parameter_unitstyle", 0) === 5,
		labels: enumLabelsFrom(attr("_parameter_range"), attrNum("_parameter_type", 0)),
		short: attrStr("_parameter_shortname"),
		long: attrStr("_parameter_longname"),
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

/** Live's automation / modulation / macro dots even without parentpaint (Max 9.2; ignored before). */
export function enableAutomationDots(): void {
	try {
		box.setattr("jspainterautomation", 1);
	} catch (e) {}
}
