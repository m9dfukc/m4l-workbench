// draw_model: drawing into the automaton. Pure (Node-tested). The same geometry as in gen/automata.genexpr ("Drawing"):
// a square brush swept along a line; the ring stays.

import { N } from "./field_model.ts";

/** The cell under a pointer position, inside the field. */
export function cellAt(px: number, py: number): number {
	const c = (v: number) => Math.min(Math.max(Math.floor(v), 0), N - 1);
	return c(py) * N + c(px);
}

/** Cells per side and the thickness of the ring in cells, for a cell of cs pixels (1, 2, 4, 8). */
export function grid(cs: number): [number, number] {
	return [N / cs, cs === 1 ? 2 : 1];
}

/** The side of the brush in cells. */
export function brushCells(n: number, cs: number): number {
	return Math.max(1, Math.floor(n / cs + 0.5));
}

/** The first and the last pixel of a square brush of n pixels around pixel c (one axis), in whole cells, inside the ring. */
export function brushSpan(c: number, n: number, cs = 1): [number, number] {
	const [nc, rg] = grid(cs);
	const bn = brushCells(n, cs);
	const first = Math.floor(c / cs) - Math.floor(bn / 2);
	return [Math.max(first, rg) * cs, Math.min(first + bn - 1, nc - 1 - rg) * cs + cs - 1];
}

/** The brush size after the pointer moved by (dx, dy) with Cmd held: to the right or up = larger, one cell per 3 px.
 *  Not rounded, so that slow movements add up; at most 48, at least 1. */
export function brushDrag(n: number, dx: number, dy: number): number {
	return Math.min(Math.max(n + (dx - dy) / 3, 1), 48);
}

/** What a stroke does that begins on this pixel: 0 erase (its cell is alive), 1 draw. A cell of the ring counts as its inner
 *  neighbour. */
export function strokeValue(classes: ArrayLike<number>, cell: number, cs = 1): number {
	const [nc, rg] = grid(cs);
	const inner = (v: number) => Math.min(Math.max(Math.floor(v / cs), rg), nc - 1 - rg) * cs;
	const y = inner(Math.floor(cell / N));
	const x = inner(cell % N);
	return classes[y * N + x] > 0.5 ? 0 : 1;
}

/** Paints the stroke into the published classes (0 dead, 1 alive at an edge, 2 alive) until the engine's picture comes. */
export function paintStroke(classes: number[], a: number, b: number, n: number, val: number, cs = 1): void {
	const [nc, rg] = grid(cs);
	const ax = Math.floor((a % N) / cs), ay = Math.floor(Math.floor(a / N) / cs), bx = Math.floor((b % N) / cs), by = Math.floor(Math.floor(b / N) / cs);
	const dx = bx - ax, dy = by - ay;
	const bn = brushCells(n, cs);
	const o = Math.floor(bn / 2);
	const x0 = Math.max(rg, Math.min(ax, bx) - o), x1 = Math.min(nc - 1 - rg, Math.max(ax, bx) - o + bn - 1);
	const y0 = Math.max(rg, Math.min(ay, by) - o), y1 = Math.min(nc - 1 - rg, Math.max(ay, by) - o + bn - 1);
	const at = (cx: number, cy: number) => classes[cy * cs * N + cx * cs];
	const fill = (cx: number, cy: number, v: number) => {
		for (let py = cy * cs; py < (cy + 1) * cs; py++) for (let px = cx * cs; px < (cx + 1) * cs; px++) classes[py * N + px] = v;
	};
	for (let y = y0; y <= y1; y++) {
		const l2 = dy === 0 ? 0 : (y + o - bn + 0.5 - ay) / dy;
		const h2 = dy === 0 ? 1 : (y + o + 0.5 - ay) / dy;
		for (let x = x0; x <= x1; x++) {
			const l1 = dx === 0 ? 0 : (x + o - bn + 0.5 - ax) / dx;
			const h1 = dx === 0 ? 1 : (x + o + 0.5 - ax) / dx;
			const lo = Math.max(Math.min(l1, h1), Math.min(l2, h2), 0);
			const hi = Math.min(Math.max(l1, h1), Math.max(l2, h2), 1);
			if (lo <= hi) fill(x, y, val > 0.5 ? 2 : 0);
		}
		// alive cells: 1 next to a dead left neighbour, else 2 (one more cell to the right is affected)
		for (let x = x0; x <= Math.min(x1 + 1, nc - 1 - rg); x++) if (at(x, y) > 0.5) fill(x, y, at(x - 1, y) > 0.5 ? 2 : 1);
	}
}
