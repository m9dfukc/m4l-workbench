// hocket_paint_sync: jspainter for the eight Sync live.menus of tg (gui.md §3.1, §4.3, G6, G7).
// Bundled (ES5) by tools/js-build.mjs into devices/hocket/hocket_paint_sync.js. ES5 ONLY (see kit.ts).
// - A field (radius 3) with the item centred, no arrow (34-px column: "1/32T" must fit).
// - A voice on Manual: the enum item "Man <note>" shows only the note ("C" .. "G") in Live's theme
//   accent (live_control_selection).
// - Sync flash: the outline lights in the theme accent while the box's tricolor attribute (unused by
//   this painter otherwise; live.menu's arrow colour) holds the signature 1 0 1 <a>: a = strength.
//   hocket_voices sends "flash <k> 1" on a reset of voice k and "flash <k> 0" after >= 80 ms; the shell
//   turns them into "tricolor 1. 0. 1. 1." / "tricolor 1. 0. 1. 0." for menu k. Setting the attribute
//   repaints the box [hypothesis, check 14]; no parameter changes, so no undo entries.

import { baselineOf, FONT_SIZE, fitText, flashOf, syncItem } from "./kit.ts";
import { attr, currentPalette, dim, enableAutomationDots, font, isActive, measure, paramInfo, roundRect, setColor, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	var active = isActive();
	var info = paramInfo();
	var labels = info.labels || [];
	var k = Math.round(value());
	var label = k >= 0 && k < labels.length ? labels[k] : String(k);
	var item = syncItem(label);
	var flash = flashOf(attr("tricolor"));

	setColor(dim(p.field, active, p));
	roundRect(0, 0, w, h, 3);
	mgraphics.fill();
	if (flash > 0) {
		mgraphics.set_line_width(1.5);
		setColor([p.accent[0], p.accent[1], p.accent[2], flash]);
		roundRect(0.75, 0.75, w - 1.5, h - 1.5, 2.5);
		mgraphics.stroke();
	}
	font(h >= 15 ? FONT_SIZE : 9, false);
	var col = item[1] ? p.accent : p.text;
	text(fitText(item[0], w - 3, measure), w / 2 + 0.5, baselineOf(h), dim(col, active, p), "center");
}
