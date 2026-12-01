// tg_paint_toggle: jspainter for tg's live.text objects (gui.md §3): the Run and DC toggles and the Trig
// button. Adapted from aliasing's toggle painter (pill toggles).
// Bundled (ES5) by tools/js-build.mjs into devices/tg/tg_paint_toggle.js. ES5 ONLY (see kit.ts).
// On = a pill filled with the selection colour and its text in the selection foreground; off = an
// outlined pill. The texts come from the box's text / texton attributes. Text 9.5 pt, baseline
// (h + 8) >> 1.

import { baselineOf, FONT_SIZE, fitText } from "./kit.ts";
import { attrStr, currentPalette, dim, enableAutomationDots, font, isActive, measure, roundRect, setColor, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	var active = isActive();
	var on = value() > 0.5;
	var label = attrStr(on ? "texton" : "text") || attrStr("text");
	var rad = Math.min(h - 1, 16) / 2;
	if (on) {
		setColor(dim(p.sel, active, p));
		roundRect(0.5, 0.5, w - 1, h - 1, rad);
		mgraphics.fill();
	}
	mgraphics.set_line_width(1);
	setColor(dim(on ? p.sel : p.track, active, p));
	roundRect(0.5, 0.5, w - 1, h - 1, rad);
	mgraphics.stroke();
	font(h >= 15 ? FONT_SIZE : h >= 14 ? 9 : 8, false);
	text(fitText(label, w - 6, measure), w / 2, baselineOf(h), dim(on ? p.selFg : p.text, active, p), "center");
}
