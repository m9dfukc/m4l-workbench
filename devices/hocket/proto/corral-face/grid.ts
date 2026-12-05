// Corral's layout system (docs/concepts/corral-face.md §2). Every number of the face comes from here.
// Text family: 16-px module, 4-px quantum, one type size (Ableton Sans Medium 9.5), baseline 11 px below a row's top.

export const Q = 4; // quantum: margin, small gap, chip padding
export const M = 16; // module: one text row, the gutter between paper and column
export const H = 169;
export const TOP = 4; // first row's top
export const BASE = 11; // baseline inside a row
export const rowY = (r: number) => TOP + M * r;
export const baseY = (r: number) => rowY(r) + BASE;

/** The paper's bands. The lattice is the hero: 96 px, five rows of notes 20 px apart on pixel rows 12, 32, 52, 72, 92,
 * 8 px of paper above the first and below the last (a note's circle needs 7). A note every 24 px: a triangle is 24 x 20,
 * near equilateral (20.8 would be exact). The lattice begins and ends on a row of notes. Its lines end on the lanes'
 * edges: the wide rows end on a note there, the rows between them with half an edge, the same on both sides.
 * The overview is a hint line in the first 2 px of the ruler's row. Ruler row 6, lanes rows 7-9. */
export const LAT = { y: TOP, h: 96, oy: 52, row: 20, edge: 24 };
export const NAV = { y: 100, h: 2, gap: 4, zone: 6 }; // two pixel rows, 100 and 101: the form's line in the lower, the window's line in the upper; rounds 4 px apart; grabbed anywhere in the ruler's row. Under the pointer the window's line grows to a frame 4 px high (y 100 to 104).
// The ruler's text starts at y 104.1 (baseline 111, capitals 6.9): 2 px stay clear between the line and the text.
/** the settings sheet covers the lattice's band exactly: six rows, y 4 to 100 */
export const SHEET_H = 96;
/** what the layout check needs to know of the bands: [y0, y1] */
export const BANDS = { lattice: [TOP, TOP + 96], overview: [100, 102], ruler: [100, 116], lanes: [116, 164] };
export const RULER = 6; // row
/** content edges: everything on a panel but its own fill keeps this distance from the panel's left and right edge */
export const INSET = 4;
export const LANE0 = 7; // row of the High lane
/** a lane is one row: a note is as tall as a capital letter of that row (7 px, from the cap line to the baseline); an accent is 3 px taller */
export const BAR = { y: 4, h: 7, accent: 3 };
/** constant time scale: 1 px = 1/48 beat, so a 1/16 is 12 px, a beat 48 px, a bar 192 px, at every Speed and Rate */
export const TICK = 1;
export const BEAT = 48;
export const BARW = 192;

/** a chip: 14 px high inside its row, its block on the cell's edges, the text 4 px inside */
export const CHIP = { dy: 1, h: 14, pad: Q };

/** the voice table: where its four columns sit, from the table's left edge */
export interface Table {
	x: number;
	w: number;
	/** left edge of the name */
	name: number;
	/** the note chip (null: no Note column) */
	chip: { x: number; w: number } | null;
	/** right edge of the octave value (null: the octave is dragged on the note chip) */
	oct: number | null;
	/** that column shows the voice's note as text (D3), dragged for the octave (U32), not the octave as a number */
	noteText?: boolean;
	rate: number;
	length: number;
}

export interface MenuCol {
	title: string;
	/** a list of choices of one parameter, or rows of label and value */
	choice?: string;
	rows?: string[];
	/** extra rows, by row index: "clear", "group", "round-text" */
	extra?: Record<number, string>;
}

export interface Cfg {
	id: string;
	title: string;
	W: number;
	paper: { x: number; w: number };
	/** the lanes, the ruler and the navigator share this range */
	lanes: { x: number; w: number };
	/** lattice: x of vertex (0, 0), the range in which vertices are drawn, the range in which notes may be fenced */
	lat: { ox: number; x0: number; x1: number; hub0: number; hub1: number };
	/** top-right block on the paper that hides the lattice (variant C: the Form), or null */
	corner: { x: number; y1: number } | null;
	table: Table;
	/** the text column, or null (variant C) */
	col: { x: number; w: number } | null;
	/** Form: four cells of 28 x 32 */
	form: { x: number };
	/** key readout and settings glyph: one row */
	key: { x: number; w: number; row: number };
	/** label-value rows of the column, from row 3 */
	rows: string[];
	/** the settings sheet: rows 0 to 4 (it ends 8 px above the ruler's row, with the navigator between) */
	menu: { x: number; w: number; pad: number; colW: number; gap: number; cols: MenuCol[] };
	/** the chord that sounds, the keys' sentence: one line at the paper's top left */
	status: { x: number; maxW: number };
}

const NOTES: MenuCol = { title: "Notes", choice: "notes" };
const ROUND: MenuCol = { title: "Round", choice: "lap", extra: { 5: "round-text" } };
const KEYS: MenuCol = { title: "Keys", choice: "keys" };
const OUT: MenuCol = { title: "Out", choice: "out", extra: { 5: "group" } };
/** the last column, away from everything that is set by a click on a word */
const LOOPS: MenuCol = { title: "Loops", extra: { 5: "clear" } };

/** A, "Calm": one column, one pair per row. The column stands 12 px beside the paper (U29): the voice table's rows are
 * the heads of the lanes, so the face is 716 px wide. The table shows each voice's note as text (U32); One Voice shares
 * the Play row (U31); Swing and Turn wait in the menu. */
export const A: Cfg = {
	id: "A", title: "Corral A", W: 716,
	paper: { x: 4, w: 584 },
	lanes: { x: 8, w: 576 },
	lat: { ox: 296, x0: 8, x1: 584, hub0: 296 - 216, hub1: 296 + 216 }, // 24 triangles wide: from the lanes' left edge to their right edge
	corner: null,
	table: { x: 600, w: 112, name: 0, chip: null, oct: 44, noteText: true, rate: 76, length: 112 },
	col: { x: 600, w: 112 },
	form: { x: 600 },
	key: { x: 600, w: 112, row: 2 },
	rows: ["play+one", "hold", "speed"],
	menu: { x: 4, w: 584, pad: 4, colW: 76, gap: 24, cols: [NOTES, ROUND, KEYS, OUT, { title: "Feel", rows: ["swing", "turn", "accent"] }, LOOPS] },
	status: { x: 8, maxW: 240 },
};

/** B, "Heads": everything playable on the face. The voice table stands left of its lanes, the column has one pair per row. */
export const B: Cfg = {
	id: "B", title: "Corral B", W: 720,
	paper: { x: 4, w: 584 },
	lanes: { x: 128, w: 456 },
	lat: { ox: 296, x0: 8, x1: 584, hub0: 296 - 216, hub1: 296 + 216 }, // 24 triangles wide: from the lanes' left edge to their right edge
	corner: null,
	table: { x: 4, w: 124, name: 4, chip: { x: 28, w: 24 }, oct: null, rate: 84, length: 120 },
	col: { x: 604, w: 112 },
	form: { x: 604 },
	key: { x: 604, w: 112, row: 2 },
	rows: ["play", "hold", "speed", "swing", "turn", "one"],
	menu: { x: 4, w: 584, pad: 4, colW: 76, gap: 24, cols: [NOTES, ROUND, KEYS, OUT, { title: "Feel", rows: ["accent"] }, LOOPS] },
	status: { x: 8, maxW: 240 },
};

/** C, "One sheet": no column. Paper from edge to edge; Form and key in its top right corner; every global in the menu. */
export const C: Cfg = {
	id: "C", title: "Corral C", W: 720,
	paper: { x: 4, w: 712 },
	lanes: { x: 128, w: 584 },
	lat: { ox: 360, x0: 24, x1: 696, hub0: 360 - 216, hub1: 360 + 192 },
	corner: { x: 596, y1: 56 },
	table: { x: 4, w: 124, name: 4, chip: { x: 28, w: 24 }, oct: null, rate: 84, length: 120 },
	col: null,
	form: { x: 604 },
	key: { x: 604, w: 112, row: 2 },
	rows: [],
	menu: {
		x: 4, w: 592, pad: 4, colW: 72, gap: 12,
		cols: [NOTES, ROUND, KEYS, OUT, { title: "Play", rows: ["play", "hold", "speed", "turn"] }, { title: "Feel", rows: ["swing", "one", "accent"] }, LOOPS],
	},
	status: { x: 8, maxW: 240 },
};

/** a declared cell: where a text must sit. The layout check compares the drawn texts with these. */
export interface Cell {
	id: string;
	x: number;
	y: number;
	w: number;
	h: number;
	align: "left" | "center" | "right";
	/** distance of the text from the cell's edge on its aligned side */
	pad: number;
	/** "row": on the row grid and the quantum; "chip": a 14-px block inside a row; "free": only inside the face (ruler, lattice) */
	kind: "row" | "chip" | "free" | "big";
	text: string;
}
