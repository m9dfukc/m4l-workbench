// automata_paint_dir: jspainter of the Direction dial: the short name on top and the 3 x 3 glyph, the chosen
// neighbour filled (docs/automata-design.md 7). No value line. Drag turns it clockwise from the top left.
// Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { dim, dirCells, fitText, FONT_SIZE, mixColor } from "./paint_model.ts";
import { currentPalette, enableAutomationDots, fillRect, font, isActive, measure, paramInfo, setColor, shownValue, text } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var p = currentPalette();
	var active = isActive();
	var info = paramInfo();
	font(FONT_SIZE);
	if (info.short) text(fitText(info.short, w - 1, measure), Math.round(w / 2), 10, dim(p.label, active, p), "center");
	var cells = dirCells(shownValue(info));
	for (var i = 0; i < cells.length; i++) {
		var c = cells[i];
		if (c[2] === 2) {
			mgraphics.set_line_width(1);
			setColor(dim(mixColor(p.panel, p.dialTrack, 0.8), active, p));
			mgraphics.rectangle(c[0] + 0.5, c[1] + 0.5, 7, 7);
			mgraphics.stroke();
		} else {
			fillRect(c[0], c[1], 8, 8, dim(c[2] === 1 ? p.dialArc : mixColor(p.panel, p.dialTrack, 0.55), active, p));
		}
	}
}
