// automata_paint_word: jspainter of the live.text words Reseed, Hold and Step (docs/automata-design.md 7).
// On (Hold) or pressed (Reseed, Step) = inverted chip; not active (Step outside Hold) = the quiet tone.
// Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { BASELINE, columnTone, FONT_SIZE } from "./paint_model.ts";
import { attrStr, currentPalette, enableAutomationDots, font, isActive, measure, roundRect, setColor, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	var active = isActive();
	var on = value() > 0.5;
	var label = attrStr("text");
	font(FONT_SIZE);
	if (on && active) {
		// the chip is never wider than the box (Reseed has little room beside its trigger input)
		var tw = Math.round(measure(label));
		var pad = Math.max(0, Math.min(4, Math.floor((w - tw) / 2)));
		setColor(p.sel);
		roundRect(0, 0, tw + 2 * pad, h, 3);
		mgraphics.fill();
		text(label, pad, BASELINE, p.selFg, "left");
		return;
	}
	text(label, 0, BASELINE, columnTone(p, active ? "value" : "off"), "left");
}
