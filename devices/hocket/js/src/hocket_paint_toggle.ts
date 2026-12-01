// hocket_paint_toggle: jspainter for tg's live.text objects (gui.md §3): the Run, DC and Reverb On toggles,
// the three row dice (r2, labels "Dice2" / "Dice3" / "Dice4") and tg B's Trig button. Adapted from
// aliasing's toggle painter (pill toggles).
// Bundled (ES5) by tools/js-build.mjs into devices/hocket/hocket_paint_toggle.js. ES5 ONLY (see kit.ts).
// On = a pill filled with the selection colour and its text in the selection foreground; off = an
// outlined pill. The texts come from the box's text / texton attributes. Text 9.5 pt, baseline
// (h + 8) >> 1.
// A die (r2c, gui.md §3.1, §5) is its glyph alone, no frame: a 12 x 12 outline with cut corners and
// 2 x 2-px square pips on whole pixels (kit.ts editIcon / iconDots), at rest DICE_REST of the way from
// the panel tone to the text tone, pressed in the text tone.
// r3: a label starting with "~" is a caption (the reverb's Lo Cut / Hi Cut, which the shell can draw inactive).
// r3 (gui.md §5): label "Reset" = the row reset glyph (a reset button, the dice's tones); label "Power" =
// the Reverb On glyph in the reverb panel's corner (on = the text tone, off = POWER_OFF of the way from
// the panel tone). Both are glyphs alone, no frame.

import { baselineOf, DICE_REST, PIP_REST, POWER_OFF, POWER_R, RESET_R, RESET_REST, editIcon, FONT_SIZE, fitText, iconDots, mixColor } from "./kit.ts";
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
	// r3: a caption ("~Lo Cut"): the text alone in the label tone, centred, dimmed while inactive (no parameter)
	if (label.charAt(0) === "~") {
		font(FONT_SIZE, false);
		text(fitText(label.substring(1), w, measure), w / 2, 11, dim(p.label, active, p), "center");
		return;
	}
	if (label === "Reset") {
		drawReset(w, h, dim(on ? p.text : mixColor(p.panel, p.text, RESET_REST), active, p));
		return;
	}
	if (label === "Power") {
		drawPower(w, h, dim(on ? p.text : mixColor(p.panel, p.text, POWER_OFF), active, p));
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

/** r3: the row reset glyph around the box's pixel centre: an open ring, its arrowhead at the top pointing left. */
function drawReset(w: number, h: number, fg: number[]): void {
	var cx = Math.floor(w / 2) + 0.5;
	var cy = Math.floor(h / 2) + 0.5;
	var r = RESET_R;
	setColor(fg);
	mgraphics.set_line_width(1);
	mgraphics.set_line_cap("butt");
	mgraphics.arc_negative(cx, cy, r, (200 * Math.PI) / 180, -Math.PI / 2);
	mgraphics.stroke();
	var a = 2;
	mgraphics.move_to(cx - a + 0.5, cy - r);
	mgraphics.line_to(cx + 0.5 + a * 0.6, cy - r - a);
	mgraphics.line_to(cx + 0.5 + a * 0.6, cy - r + a);
	mgraphics.close_path();
	mgraphics.fill();
}

/** r3: the power glyph around the box's pixel centre: a ring open at the top and a stem. */
function drawPower(w: number, h: number, fg: number[]): void {
	var cx = Math.floor(w / 2) + 0.5;
	var cy = Math.floor(h / 2) + 0.5;
	setColor(fg);
	mgraphics.set_line_width(1.2);
	mgraphics.set_line_cap("round");
	mgraphics.arc(cx, cy + 0.5, POWER_R, (-60 * Math.PI) / 180, (240 * Math.PI) / 180);
	mgraphics.stroke();
	mgraphics.move_to(cx, cy - POWER_R - 0.5);
	mgraphics.line_to(cx, cy);
	mgraphics.stroke();
}
