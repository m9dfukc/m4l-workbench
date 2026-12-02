// dir_model: which direction a click on the 3 x 3 glyph means (cells 8 px, 10-px pitch, 28 x 28). Pure.

const ORDER = [0, 1, 2, 7, -1, 3, 6, 5, 4];   // row by row -> clockwise index, -1 = the middle

/** 0..7 clockwise from the top left, -1 for the middle and outside. Gaps count to the cell before them. */
export function dirAt(x: number, y: number): number {
	const c = Math.floor(x / 10);
	const r = Math.floor(y / 10);
	if (c < 0 || c > 2 || r < 0 || r > 2) return -1;
	return ORDER[r * 3 + c];
}
