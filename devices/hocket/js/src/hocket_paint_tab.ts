// hocket_paint_tab: jspainter for tg's live.tab objects (gui.md §3.1): the vertical Edit Channel tab
// (FM · Freq · Amp · Band) and the vertical Edit Mode tab drawn as three icons (pencil, fold, up/down
// arrows for Draw · Morph · Rand; r2c: 10 x 11 px on whole pixels, tg A's 18 x 49 tab and tg B's 30 x 45
// alike). Adapted from aliasing's tab painter.
// Bundled (ES5) by tools/js-build.mjs into devices/hocket/hocket_paint_tab.js. ES5 ONLY (see kit.ts).
// Layout: rows = num_lines_presentation when multiline is on (Max hit-tests row by row), items fill
// the rows left to right. A rounded frame (radius 4); the selected item as a rounded cell (radius 3)
// one pixel inside it; labels 9.5 pt centred, or icons for Draw / Morph / Rand.

import { baselineOf, editIcon, FONT_SIZE, fitText, iconDots } from "./kit.ts";
import { attrNum, currentPalette, dim, enableAutomationDots, font, isActive, measure, paramInfo, polyline, roundRect, setColor, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	var active = isActive();
	var info = paramInfo();
	var labels = info.labels || ["0", "1"];
	var n = labels.length;
	var sel = Math.round(value());
	var lines = attrNum("multiline", 1) !== 0 ? attrNum("num_lines_presentation", 1) : 1;
	var rows = Math.max(1, Math.min(n, Math.round(lines)));
	var cols = Math.ceil(n / rows);
	var segw = (w - 1) / cols;
	var segh = (h - 1) / rows;

	if (sel >= 0 && sel < n) {
		setColor(dim(p.sel, active, p));
		roundRect(1 + (sel % cols) * segw, 1 + Math.floor(sel / cols) * segh, segw - 1, segh - 1, 3);
		mgraphics.fill();
	}
	mgraphics.set_line_width(1);
	setColor(dim(p.track, active, p));
	roundRect(0.5, 0.5, w - 1, h - 1, 4);
	mgraphics.stroke();

	font(segh < 13 ? 8 : segh < 14 ? 9 : FONT_SIZE, false);
	var base = baselineOf(segh);
	for (var i = 0; i < n; i++) {
		var on = i === sel;
		var fg = dim(on ? p.selFg : p.text, active, p);
		var cx = 0.5 + segw * ((i % cols) + 0.5);
		var cy = 0.5 + segh * (Math.floor(i / cols) + 0.5);
		var icon = editIcon(labels[i]);
		if (icon) {
			// r2c: the icons' origin on a whole x and a pixel-centre y (kit.editIcon), so Rand's centre line
			// and arrow shafts fill whole pixels; centred exactly in an 18 x 49 box (cells 16 x 15); in tg B's
			// 30 x 45 tab (cells 28 x 13.7) the icon keeps at least 1 px of air to its cell
			cx = Math.round(cx);
			cy = Math.floor(cy) + 0.5;
			mgraphics.set_line_cap(labels[i] === "Rand" ? "butt" : "round");
			mgraphics.set_line_join("round");
			setColor(fg);
			for (var k = 0; k < icon.length; k++) {
				mgraphics.set_line_width(labels[i] === "Rand" ? 1 : 1.2);
				polyline(icon[k], cx, cy);
				mgraphics.stroke();
			}
			var pips = iconDots(labels[i]);
			if (pips.length) {
				for (var d = 0; d < pips.length; d++) mgraphics.ellipse(cx + pips[d][0] - pips[d][2], cy + pips[d][1] - pips[d][2], 2 * pips[d][2], 2 * pips[d][2]);
				mgraphics.fill();
			}
		} else {
			text(fitText(labels[i], segw - 2, measure), cx, 0.5 + segh * Math.floor(i / cols) + base, fg, "center");
		}
	}
}
