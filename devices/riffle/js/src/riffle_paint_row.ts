// riffle_paint_row: jspainter of every live.* box of Riffle and Riffle Port (docs/build-notes.md R15).
//   live.numbox   a row: label left, value right, no box; a thin line under the value while the row is selected
//   live.text     One Voice and By Hand: a word, inverted while on; R and L: nothing (the picture draws them)
//   live.menu     the list below a letter: nothing (the settings draw the short line); Scene: its word
// The voice of a port draws nothing here: the figure behind it does.
// Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { BASELINE, FONT_SIZE, rowText, valueText } from "./paint_model.ts";
import { attrStr, currentPalette, enableAutomationDots, fillRect, font, hasFocus, maxclass, measure, paramInfo, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	var cls = maxclass();
	font(FONT_SIZE);
	if (cls === "live.text") {
		var word = attrStr("text");
		if (word.length < 2) return;
		var on = value() > 0.5;
		if (on) fillRect(0, 1, Math.ceil(measure(word)) + 5, 14, p.sel);
		text(word, on ? 2 : 0, BASELINE, on ? p.selFg : p.label, "left");
		if (hasFocus() && !on) fillRect(0, BASELINE + 2, Math.ceil(measure(word)), 1, p.label);
		return;
	}
	var info = paramInfo();
	if (cls === "live.menu") {
		if (info.short !== "Scene") return;
		text("Scene", 0, BASELINE, p.label, "left");
		if (hasFocus()) fillRect(0, BASELINE + 2, Math.ceil(measure("Scene")), 1, p.label);
		return;
	}
	if (h > 20) return;
	var parts = rowText(w < 20 ? "Group main" : info.short);
	var v = parts[1] + valueText(value(), info.percent, info.short, info.labels);
	if (parts[0]) text(parts[0], 0, BASELINE, p.label, "left");
	text(v, w, BASELINE, p.text, "right");
	if (hasFocus()) fillRect(w - Math.ceil(measure(v)), BASELINE + 2, Math.ceil(measure(v)), 1, p.text);
}
