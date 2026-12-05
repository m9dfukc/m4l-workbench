// stringline_paint_row: jspainter of the text column's native boxes: the short name left, the value right-aligned, no box.
// A live.text (One voice) shows on / off, on = an inverted chip. Steps and Grid share one row that the face draws, so their
// boxes draw nothing. The painter API says nothing about the mouse standing over the control, so the line under the
// value shows while the row is selected.
// Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { BASELINE, FONT_SIZE, rowText } from "./paint_model.ts";
import { attrStr, currentPalette, enableAutomationDots, fillRect, font, hasFocus, maxclass, measure, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var p = currentPalette();
	var short = attrStr("_parameter_shortname");
	if (short === "Steps" || short === "Grid") return;
	font(FONT_SIZE);
	text(short.charAt(0) + short.substring(1).toLowerCase(), 0, BASELINE, p.label, "left"); // as on the prototype's face
	if (maxclass() === "live.text" || short === "One Voice") {
		var on = value() > 0.5;
		var word = on ? "on" : "off";
		var ww = Math.ceil(measure(word));
		var right = w - (on ? 4 : 0);
		if (on) fillRect(right - ww - 4, 1, ww + 8, 14, p.sel);
		text(word, right, BASELINE, on ? p.selFg : p.text, "right");
		if (hasFocus()) fillRect(right - ww, 13, ww, 1, on ? p.selFg : p.text);
		return;
	}
	var s = rowText(short, value());
	text(s, w, BASELINE, p.text, "right");
	var sw = Math.round(measure(s));
	if (hasFocus()) fillRect(w - sw, 13, sw, 1, p.text);
}
