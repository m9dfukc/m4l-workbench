// tg_paint_toggle: jspainter for tg's live.text objects (gui.md §3): the Run, DC and Reverb On toggles,
// the three row dice (r2, labels "Dice2" / "Dice3" / "Dice4") and tg B's Trig button. Adapted from
// aliasing's toggle painter (pill toggles).
// Bundled (ES5) by tools/js-build.mjs into devices/tg/tg_paint_toggle.js. ES5 ONLY (see kit.ts).
// On = a pill filled with the selection colour and its text in the selection foreground; off = an
// outlined pill. The texts come from the box's text / texton attributes. Text 9.5 pt, baseline
// (h + 8) >> 1.
// A die (r2c, gui.md §3.1, §5) is its glyph alone, no frame: a 12 x 12 outline with cut corners and
// 2 x 2-px square pips on whole pixels (kit.ts editIcon / iconDots), at rest DICE_REST of the way from
// the panel tone to the text tone, pressed in the text tone.

import { baselineOf, DICE_REST, PIP_REST, editIcon, FONT_SIZE, fitText, iconDots, mixColor } from "./kit.ts";
import { attrStr, currentPalette, dim, enableAutomationDots, font, isActive, measure, polyline, roundRect, setColor, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	var active = isActive();
	var on = value() > 0.5;
	var label = attrStr(on ? "texton" : "text") || attrStr("text");
	var rad = Math.min(h - 1, 16) / 2;
	var die = label.indexOf("Dice") === 0 ? editIcon(label) : null;
	if (die) {
		var fg = dim(on ? p.text : mixColor(p.panel, p.text, DICE_REST), active, p);
		var pipFg = dim(on ? p.text : mixColor(p.panel, p.text, PIP_REST), active, p);
		drawDie(label, die, w, h, fg, pipFg);
		return;
	}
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

/** A die glyph around the box's pixel centre (floor(w/2) + 0.5, floor(h/2) + 0.5): outline, then pips. */
function drawDie(label: string, icon: number[][][], w: number, h: number, fg: number[], pipFg: number[]): void {
	var cx = Math.floor(w / 2) + 0.5;
	var cy = Math.floor(h / 2) + 0.5;
	mgraphics.set_line_cap("round");
	mgraphics.set_line_join("round");
	mgraphics.set_line_width(1);
	setColor(fg);
	for (var k = 0; k < icon.length; k++) {
		polyline(icon[k], cx, cy);
		mgraphics.stroke();
	}
	var pips = iconDots(label);
	setColor(pipFg);
	for (var d = 0; d < pips.length; d++) {
		mgraphics.rectangle(cx + pips[d][0] - pips[d][2], cy + pips[d][1] - pips[d][2], 2 * pips[d][2], 2 * pips[d][2]);
	}
	if (pips.length) mgraphics.fill();
}
