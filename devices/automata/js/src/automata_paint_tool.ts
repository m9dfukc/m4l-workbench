// automata_paint_tool: jspainter of the live.tab Win / Draw at the top of the text column (docs/automata-design.md 7):
// two words on the column's edges, like the labels and values below; the chosen one in the full tone, the other quiet.
// Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { BASELINE, columnTone, FONT_SIZE } from "./paint_model.ts";
import { currentPalette, enableAutomationDots, font, paramInfo, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var p = currentPalette();
	var labels = paramInfo().labels || ["0", "1"];
	var sel = Math.round(value());
	font(FONT_SIZE);
	text(labels[0], 0, BASELINE, columnTone(p, sel === 0 ? "value" : "off"), "left");
	text(labels[1], w, BASELINE, columnTone(p, sel === 1 ? "value" : "off"), "right");
}
