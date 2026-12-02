// automata_paint_glyph: jspainter of the settings entry, the small sliders glyph in a 24 x 18 click area
// (docs/automata-design.md 7). Open = inverted (read from the label). Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { sliderRects } from "./paint_model.ts";
import { attrStr, currentPalette, enableAutomationDots, fillRect, roundRect, setColor } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	// the shell sets the label: "Settings" while closed, "Close" while open (live.text knows no tricolor in Max 9.1.5)
	var open = attrStr("text") === "Close";
	if (open) {
		setColor(p.sel);
		roundRect(0, 0, w, h, 3);
		mgraphics.fill();
	}
	var r = sliderRects(w, h);
	for (var i = 0; i < r.length; i++) fillRect(r[i][0], r[i][1], r[i][2], r[i][3], open ? p.selFg : p.text);
}
