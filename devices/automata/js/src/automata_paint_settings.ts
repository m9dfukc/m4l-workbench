// automata_paint_settings: jspainter of the settings view's entries on the near-black surface
// (docs/automata-design.md 7, G32): flat text, the chosen word or the check mark in Live's display colour.
// live.tab = the words of the palette; live.text = heading, word, button or check box, after its label
// (paint_model.settingsEntry). Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { BASELINE, CHECK_X, CHECK_Y, FONT_SIZE, mixColor, settingsEntry, type LcdPalette } from "./paint_model.ts";
import { attrStr, currentLcd, fillRect, font, isActive, maxclass, paramInfo, setColor, text, value } from "./paint_max.ts";

function paint(): void {
	var w = mgraphics.size[0];
	var lcd = currentLcd();
	var active = isActive();
	font(FONT_SIZE);
	if (maxclass() === "live.tab") paintWords(w, lcd);
	else paintText(w, lcd, active);
}

function paintWords(w: number, lcd: LcdPalette): void {
	var labels = paramInfo().labels || [];
	var sel = Math.round(value());
	for (var i = 0; i < labels.length; i++) {
		text(labels[i], (i * w) / labels.length, BASELINE, i === sel ? lcd.value : lcd.label, "left");
	}
}

function paintText(w: number, lcd: LcdPalette, active: boolean): void {
	var e = settingsEntry(attrStr("text"));
	var on = value() > 0.5;
	var quiet = mixColor(lcd.bg, lcd.label, 0.5);
	if (e[0] === "head") {
		text(e[1], 0, 10, lcd.head, "left");
		fillRect(0, 15, w, 1, lcd.sep);
		return;
	}
	if (e[0] === "button") {
		text(e[1], 0, BASELINE, !active ? quiet : on ? lcd.value : lcd.label, "left");
		return;
	}
	text(e[1], 0, BASELINE, active ? lcd.label : quiet, "left");
	if (e[0] !== "check") return;
	var c = active ? lcd.value : mixColor(lcd.bg, lcd.value, 0.4);
	mgraphics.set_line_width(1);
	setColor(c);
	mgraphics.rectangle(CHECK_X + 0.5, CHECK_Y + 0.5, 8, 8);
	mgraphics.stroke();
	if (on) fillRect(CHECK_X + 2, CHECK_Y + 2, 5, 5, c);
}
