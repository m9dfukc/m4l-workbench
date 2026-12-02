// automata_paint_tab: jspainter of the one-row live.tab pills Sync / Free and Key / Size
// (docs/automata-design.md 7). The chosen half is filled. Max hit-tests equal cells, so equal cells are drawn.
// Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { BASELINE, dim, fitText, FONT_SIZE } from "./paint_model.ts";
import { currentPalette, enableAutomationDots, font, isActive, measure, paramInfo, roundRect, setColor, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	var active = isActive();
	var labels = paramInfo().labels || ["0", "1"];
	var n = labels.length;
	var sel = Math.round(value());
	var seg = (w - 1) / n;
	var rad = Math.min(h - 1, 16) / 2;
	if (sel >= 0 && sel < n) {
		var x0 = 0.5 + sel * seg;
		setColor(dim(p.sel, active, p));
		if (sel === 0 || sel === n - 1) {
			// round at the pill's end, straight towards the neighbour
			roundRect(x0, 0.5, seg, h - 1, rad);
			mgraphics.fill();
			mgraphics.rectangle(sel === 0 ? x0 + seg / 2 : x0, 0.5, seg / 2, h - 1);
			mgraphics.fill();
		} else {
			mgraphics.rectangle(x0, 0.5, seg, h - 1);
			mgraphics.fill();
		}
	}
	mgraphics.set_line_width(1);
	setColor(dim(p.track, active, p));
	roundRect(0.5, 0.5, w - 1, h - 1, rad);
	mgraphics.stroke();
	font(FONT_SIZE);
	for (var i = 0; i < n; i++) {
		text(fitText(labels[i], seg - 2, measure), 0.5 + seg * (i + 0.5), BASELINE, dim(i === sel ? p.selFg : p.text, active, p), "center");
	}
}
