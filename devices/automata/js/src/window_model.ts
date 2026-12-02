// window_model: the mouse gestures on the picture, and the window's frame. Pure (Node-tested).
// docs/automata-design.md 6. Coordinates are cells (1 px per cell).

import { N } from "./field_model.ts";

export const MAXSIDE = N;

export interface Win { x: number; y: number; w: number; h: number }
export type Zone = "move" | "nw" | "ne" | "sw" | "se" | "n" | "s" | "w" | "e" | "draw";

const clampN = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

/** Whole cells, sides 1 .. 160, inside the field. */
export function fit(r: Win): Win {
	const w = clampN(Math.round(r.w), 1, MAXSIDE);
	const h = clampN(Math.round(r.h), 1, MAXSIDE);
	return { x: clampN(Math.round(r.x), 0, N - w), y: clampN(Math.round(r.y), 0, N - h), w, h };
}

/** What a press at (px, py) means. Corners reach 4 px outside, and 4 px inside on sides of at least 12; on
 * shorter sides the two corners meet in the middle, so that a 1-cell side can be gripped too. Between the corners the
 * sides can be gripped: 4 px outside, and 3 px inside if the window is at least 16 cells thick there. */
export function zoneAt(r: Win, px: number, py: number): Zone {
	const within = px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;
	const small = r.w < 12 || r.h < 12;
	const lx = r.w >= 12 ? r.x + 4 : r.x + r.w / 2;
	const rx = r.w >= 12 ? r.x + r.w - 4 : r.x + r.w / 2;
	const ty = r.h >= 12 ? r.y + 4 : r.y + r.h / 2;
	const by = r.h >= 12 ? r.y + r.h - 4 : r.y + r.h / 2;
	const left = px >= r.x - 4 && px < lx;
	const right = px >= rx && px < r.x + r.w + 4;
	const top = py >= r.y - 4 && py < ty;
	const bottom = py >= by && py < r.y + r.h + 4;
	if (!(within && small)) {
		// beside the long side of a strip is the move zone, not a corner
		const strip = small && (r.w >= 12 || r.h >= 12);
		const ends = !strip || (r.w < r.h ? py < r.y || py >= r.y + r.h : px < r.x || px >= r.x + r.w);
		if (ends && top && left) return "nw";
		if (ends && top && right) return "ne";
		if (ends && bottom && left) return "sw";
		if (ends && bottom && right) return "se";
	}
	const alongX = r.w >= 12 && px >= lx && px < rx;
	const alongY = r.h >= 12 && py >= ty && py < by;
	const inX = r.w >= 16 ? 3 : 0;
	const inY = r.h >= 16 ? 3 : 0;
	if (alongX && r.h >= 8) {
		if (py >= r.y - 4 && py < r.y + inY) return "n";
		if (py >= r.y + r.h - inY && py < r.y + r.h + 4) return "s";
	}
	if (alongY && r.w >= 8) {
		if (px >= r.x - 4 && px < r.x + inX) return "w";
		if (px >= r.x + r.w - inX && px < r.x + r.w + 4) return "e";
	}
	// a side below 8 cells is hard to hit: there the move zone reaches 4 px further out
	const ox = r.w < 8 && r.h >= 12 ? 4 : 0;
	const oy = r.h < 8 && r.w >= 12 ? 4 : 0;
	const inside = px >= r.x - ox && px < r.x + r.w + ox && py >= r.y - oy && py < r.y + r.h + oy;
	return inside ? "move" : "draw";
}

export interface Drag { zone: Zone; start: Win; px: number; py: number; moved: boolean }

export function press(r: Win, px: number, py: number): Drag {
	return { zone: zoneAt(r, px, py), start: { ...r }, px, py, moved: false };
}

/** The window for the pointer at (px, py). Shift = square. Cmd = only horizontal or only vertical, whichever way the
 * pointer went further; a new window then keeps the other side of the old one. A side always moves on its own axis. */
export function drag(d: Drag, px: number, py: number, shift: boolean, cmd = false): Win {
	let dx = px - d.px;
	let dy = py - d.py;
	if (Math.abs(dx) >= 2 || Math.abs(dy) >= 2) d.moved = true;
	if (!d.moved) return d.start;
	const s = d.start;
	const z = d.zone;
	const horizontal = Math.abs(dx) >= Math.abs(dy);
	if (z === "move") {
		if (cmd && horizontal) dy = 0;
		else if (cmd) dx = 0;
		return fit({ x: s.x + dx, y: s.y + dy, w: s.w, h: s.h });
	}
	// per axis: the fixed edge, the direction the moving edge goes, the size; dir 0 = this axis stays as it was
	let sx = z === "e" || z === "ne" || z === "se" ? 1 : z === "w" || z === "nw" || z === "sw" ? -1 : 0;
	let sy = z === "s" || z === "sw" || z === "se" ? 1 : z === "n" || z === "nw" || z === "ne" ? -1 : 0;
	let fx = sx < 0 ? s.x + s.w : s.x;
	let fy = sy < 0 ? s.y + s.h : s.y;
	let w = s.w + sx * dx;
	let h = s.h + sy * dy;
	if (z === "draw") {
		sx = dx < 0 ? -1 : 1;
		sy = dy < 0 ? -1 : 1;
		fx = clampN(Math.floor(d.px) + (sx < 0 ? 1 : 0), 0, N);
		fy = clampN(Math.floor(d.py) + (sy < 0 ? 1 : 0), 0, N);
		w = Math.abs(dx) + 1;
		h = Math.abs(dy) + 1;
	}
	if (cmd && sx !== 0 && sy !== 0) {
		if (horizontal) {
			sy = 0;
			fy = s.y;
			h = s.h;
		} else {
			sx = 0;
			fx = s.x;
			w = s.w;
		}
	}
	const mw = Math.max(1, sx < 0 ? fx : N - fx);
	const mh = Math.max(1, sy < 0 ? fy : N - fy);
	if (shift) {
		// the axis that moves leads; at a corner the longer one
		const side = Math.min(sx === 0 ? h : sy === 0 ? w : Math.max(w, h), mw, mh);
		w = side;
		h = side;
	}
	w = clampN(Math.round(w), 1, mw);
	h = clampN(Math.round(h), 1, mh);
	return fit({ x: sx < 0 ? fx - w : fx, y: sy < 0 ? fy - h : fy, w, h });
}

/** The frame 1 px outside the window as rectangles [x, y, w, h]; its sides grow in from the corners with
 * the exposure e (0 .. 1). `held` = while dragging: whole and 2 px thick. Cut to the picture. */
export function frameRects(r: Win, e: number, held: boolean): number[][] {
	const t = held ? 2 : 1;
	const x0 = Math.max(r.x - t, 0);
	const y0 = Math.max(r.y - t, 0);
	const x1 = Math.min(r.x + r.w + t, N);
	const y1 = Math.min(r.y + r.h + t, N);
	const k = held ? 1 : clampN(e, 0, 1);
	const run = (len: number) => {
		const half = len / 2;
		const c = Math.min(4 + t, half);
		return Math.max(1, Math.ceil(c + k * (half - c)));
	};
	const rh = run(x1 - x0);
	const rv = run(y1 - y0);
	return [
		[x0, y0, rh, t], [x1 - rh, y0, rh, t], [x0, y1 - t, rh, t], [x1 - rh, y1 - t, rh, t],
		[x0, y0, t, rv], [x0, y1 - rv, t, rv], [x1 - t, y0, t, rv], [x1 - t, y1 - rv, t, rv],
	];
}

/** The tie between the window and its four numbers: a 1-px line from the picture's edge at the window's middle row down
 * or up the gutter to a bracket that holds the rows X to H. Rectangles in the coordinates of the v8ui (picture at 1, 1;
 * gutter 163 .. 172). It moves with the window. */
export const TIE = { x0: 163, xt: 166, xb: 169, top: 21, bottom: 76 };
export function tieRects(r: Win): number[][] {
	const wy = 1 + r.y + Math.floor(r.h / 2);
	const ym = Math.floor((TIE.top + TIE.bottom) / 2);
	const y0 = Math.min(wy, ym);
	return [
		[TIE.x0, wy, TIE.xt - TIE.x0 + 1, 1],
		[TIE.xt, y0, 1, Math.abs(wy - ym) + 1],
		[TIE.xt, ym, TIE.xb - TIE.xt + 1, 1],
		[TIE.xb, TIE.top, 1, TIE.bottom - TIE.top + 1],
		[TIE.xb, TIE.top, 2, 1],
		[TIE.xb, TIE.bottom, 2, 1],
	];
}

/** Palettes as 4 bytes (A R G B) per class (0 dead, 1 alive at an edge, 2 alive), named after the living cells:
 * 0 Black on white, 1 White on black, 2 Blue on white. No grey anywhere (V2). */
const W = [255, 255, 255, 255];
const K = [255, 0, 0, 0];
const B = [255, 0, 0, 255];
export const PALETTES = [[W, K, K], [K, W, W], [W, B, B]];
