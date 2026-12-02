// automata_paint_jack: jspainter of the trigger inputs beside Reseed, Hold and Step (live.numbox, docs/automata-design.md
// 7): a small square like a socket, filled while the value is on the "on" side of the Schmitt trigger.
// Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { columnTone } from "./paint_model.ts";
import { currentPalette, enableAutomationDots, fillRect, hasFocus, setColor, value } from "./paint_max.ts";

enableAutomationDots();

var SIZE = 7;

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	var x = w - SIZE - 1;
	var y = Math.floor((h - SIZE) / 2);
	if (value() >= 0.5) fillRect(x, y, SIZE, SIZE, p.text);
	else {
		mgraphics.set_line_width(1);
		setColor(columnTone(p, "label"));
		mgraphics.rectangle(x + 0.5, y + 0.5, SIZE - 1, SIZE - 1);
		mgraphics.stroke();
	}
	if (hasFocus()) fillRect(x, y + SIZE + 1, SIZE, 1, columnTone(p, "label"));
}
