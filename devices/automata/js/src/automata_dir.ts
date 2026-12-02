// automata_dir: the clicks on the 3 x 3 direction glyph, a transparent 28 x 28 v8ui in front of it; the dial's painter
// draws the glyph (automata_paint_dir). Built into devices/automata/automata_dir.js.
// Out 0: the direction 0..7 (clockwise from the top left) to the Direction dial, only on a click.

import { dirAt } from "./dir_model.ts";

inlets = 1;
outlets = 1;
mgraphics.init();
(mgraphics as any).relative_coords = 0;
(mgraphics as any).autofill = 0;

function paint(): void {
	// nothing: the glyph behind shows through
}

function onclick(x: number, y: number): void {
	const k = dirAt(x, y);
	if (k >= 0) outlet(0, k);
}
