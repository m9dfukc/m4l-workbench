// hocket_paint_number: jspainter for tg's LCD live.numbox fields (gui.md §3): the Value row (4 x 8 twins,
// Float 0 .. 1, 2 decimals), Sync Length (enum ×8 .. ×⅛), Sync Phase, Reverb Lo Cut and Hi Cut.
// Adapted from aliasing's number painter.
// Bundled (ES5) by tools/js-build.mjs into devices/hocket/hocket_paint_number.js. ES5 ONLY (see kit.ts).
// A field (radius 3) with the value centred, 9.5 pt from a 15-px box up. Under a modulator it shows the base value (G126).

import { baselineOf, compactValue, FONT_SIZE, formatValue } from "./kit.ts";
import { baseValue, currentPalette, dim, enableAutomationDots, font, isActive, measure, paramInfo, roundRect, setColor, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	var active = isActive();
	var info = paramInfo();
	// G126: the base value (Live's, without an LFO) when hocket_modbase.js has carried it; else the box's
	var base = baseValue(info);
	var v = isNaN(base) ? value() : base;

	setColor(dim(p.field, active, p));
	roundRect(0, 0, w, h, 3);
	mgraphics.fill();
	font(h >= 15 ? FONT_SIZE : 9, false);
	var s = compactValue(formatValue(v, info.unitstyle, info.units, info.labels), w - 4, measure);
	text(s, w / 2 + 0.5, baselineOf(h), dim(p.text, active, p), "center");
}
