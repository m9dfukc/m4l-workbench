// automata_paint_row: jspainter of the text column's live.numbox rows X Y W H Brush Seed Pattern (docs/automata-design.md 7):
// the short name left, the value right-aligned, no box. A list (Pattern) shows its item alone. The painter API tells nothing about the mouse
// standing over the control (only "hasfocus"), so the line under the text shows while the row is selected.
// Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { BASELINE, columnTone, dim, FONT_SIZE, formatValue } from "./paint_model.ts";
import { currentPalette, enableAutomationDots, fillRect, font, hasFocus, isActive, paramInfo, shownValue, text } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var p = currentPalette();
	var active = isActive();
	var info = paramInfo();
	font(FONT_SIZE);
	if (info.labels) {
		text(formatValue(shownValue(info), info.unitstyle, info.units, info.labels), 0, BASELINE, dim(columnTone(p, "value"), active, p), "left");
	} else {
		text(info.short, 0, BASELINE, dim(columnTone(p, "label"), active, p), "left");
		text(formatValue(shownValue(info), info.unitstyle, info.units, info.labels), w, BASELINE, dim(columnTone(p, "value"), active, p), "right");
	}
	if (hasFocus()) fillRect(0, BASELINE + 2, w, 1, columnTone(p, "label"));
}
