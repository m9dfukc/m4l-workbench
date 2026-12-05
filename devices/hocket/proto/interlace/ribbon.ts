// The picture of the cloth as polygons. Pure: no drawing here. All vertices lie on whole pixels or on 45-degree lines
// through pixel corners, so horizontals are crisp and all diagonals have the same edge.
// The thread below is cut at a knot and the paper shows in the gap: nothing is ever painted over.
import { type Compiled, ROWS } from "./cloth.ts";

export interface Geo {
	/** x of step 0 of the line */
	x0: number;
	/** px per step; a knot is always 28 px wide, so 14 is the least */
	s: number;
	/** visible x range */
	xa: number;
	xb: number;
	/** centre of row r (0 = low) */
	y: (r: number) => number;
	/** ribbon width of each thread (odd) */
	w: number[];
	/** vertical half thickness of each thread on a diagonal (n + 0.5) */
	h: number[];
	/** vertical gap between the upper thread and the cut ends of the lower one */
	gap: number;
}
/** shorter pieces and shorter bits of an outline are not drawn: they would look like crumbs, or like notes */
export const LEAST = 4;
const extent = (p: number[]): number => {
	let lo = 1e9;
	let hi = -1e9;
	for (let i = 0; i < p.length; i += 2) {
		lo = Math.min(lo, p[i]);
		hi = Math.max(hi, p[i]);
	}
	return hi - lo;
};
/** thickest first: low, low, middle, middle, high, high */
export const WIDTH = [17, 13, 9, 7, 5, 3];
export const HALF = [11.5, 9.5, 6.5, 4.5, 3.5, 2.5];

interface Bend {
	x: number;
	from: number;
	to: number;
	/** +1 = goes down on the screen */
	dir: number;
	over: boolean;
	/** vertical half thickness of the other thread */
	other: number;
	/** px until the note ends (singer only) */
	sung: number;
	/** the note lasts until the next dive */
	full: boolean;
}
/** where a band ends: at an x (vertical cut), or beside the thread that lies above */
interface Cut {
	x: number;
	dir: number;
	/** 0 = vertical; otherwise -1 = before, +1 = after the knot */
	side: number;
	/** half thickness of the cover */
	b: number;
}
export interface Thread {
	t: number;
	bends: Bend[];
	row0: number;
	/** edge polylines [x, y, x, y ...]: upper, lower */
	up: number[];
	lo: number[];
	/** outside polygons (ink) */
	ink: number[][];
	/** inside polygons of the resting parts (paper) */
	hollow: number[][];
	/** x intervals in which the thread sings */
	sung: [number, number][];
}

function edge(th: { bends: Bend[]; row0: number }, g: Geo, w2: number, h: number, side: number): number[] {
	const pts: number[] = [g.xa, g.y(th.row0) + side * w2];
	for (const b of th.bends) {
		const y1 = g.y(b.from) + side * w2;
		const y2 = g.y(b.to) + side * w2;
		const c0 = (g.y(b.from) + g.y(b.to)) / 2 + side * h; // edge on the diagonal: y = c0 + dir (x - b.x)
		let xi = b.x + b.dir * (y1 - c0);
		const xo = b.x + b.dir * (y2 - c0);
		const n = pts.length;
		if (n >= 4 && xi < pts[n - 2] - 1e-9) {
			// two diagonals meet before they reach the row
			xi = (xi + pts[n - 2]) / 2;
			pts.length = n - 2;
			pts.push(xi, c0 + b.dir * (xi - b.x));
		} else if (xi > pts[n - 2] + 1e-9 || n === 2) pts.push(xi, y1);
		pts.push(xo, y2);
	}
	const n = pts.length;
	pts.push(Math.max(g.xb + g.s * 4, pts[n - 2] + 1), pts[n - 1]);
	return pts;
}
export function yAt(p: number[], x: number): number {
	for (let i = 2; i < p.length; i += 2)
		if (x <= p[i]) {
			const d = p[i] - p[i - 2];
			return d > 1e-9 ? p[i - 1] + ((x - p[i - 2]) / d) * (p[i + 1] - p[i - 1]) : p[i + 1];
		}
	return p[p.length - 1];
}
/** polygon of a band between two cuts */
function band(up: number[], lo: number[], a: Cut, b: Cut, h: number, xb: number): number[] {
	const at = (c: Cut, side: number) => Math.min(xb, c.side ? c.x + (c.side * c.b) / 2 - (c.dir * side * h) / 2 : c.x);
	const out: number[] = [];
	const part = (p: number[], x0: number, x1: number, rev: boolean) => {
		const q = [x0, yAt(p, x0)];
		for (let i = 0; i < p.length; i += 2) if (p[i] > x0 + 1e-6 && p[i] < x1 - 1e-6) q.push(p[i], p[i + 1]);
		q.push(x1, yAt(p, x1));
		if (!rev) out.push(...q);
		else for (let i = q.length - 2; i >= 0; i -= 2) out.push(q[i], q[i + 1]);
	};
	part(up, at(a, -1), Math.max(at(a, -1), at(b, -1)), false);
	part(lo, at(a, 1), Math.max(at(a, 1), at(b, 1)), true);
	return out;
}
const vcut = (x: number): Cut => ({ x, dir: 0, side: 0, b: 0 });
/** length of one edge of a band between two cuts */
function edgeLength(p: number[], side: number, a: Cut, b: Cut, h: number, xb: number): number {
	const at = (c: Cut) => Math.min(xb, c.side ? c.x + (c.side * c.b) / 2 - (c.dir * side * h) / 2 : c.x);
	const x0 = at(a);
	const x1 = at(b);
	if (x1 <= x0) return 0;
	let len = 0;
	let x = x0;
	let y = yAt(p, x0);
	for (let i = 0; i <= p.length; i += 2) {
		const nx = i < p.length ? p[i] : x1;
		if (nx <= x0 + 1e-6) continue;
		const ex = Math.min(nx, x1);
		const ey = yAt(p, ex);
		len += Math.hypot(ex - x, ey - y);
		x = ex;
		y = ey;
		if (nx >= x1) break;
	}
	return len;
}

export function weave(c: Compiled, line: number, g: Geo): Thread[] {
	const threads: Thread[] = Array.from({ length: ROWS }, (_, t) => ({ t, bends: [], row0: 0, up: [], lo: [], ink: [], hollow: [], sung: [] }));
	const cur = c.starts[line].slice();
	cur.forEach((t, r) => (threads[t].row0 = r));
	for (const e of c.lines[line]) {
		const x = g.x0 + e.k * g.s;
		const lo = cur[e.gap];
		const hi = cur[e.gap + 1];
		for (const [t, from, to] of [[lo, e.gap, e.gap + 1], [hi, e.gap + 1, e.gap]]) {
			const over = t === e.over;
			const other = over ? e.under : e.over;
			threads[t].bends.push({ x, from, to, dir: to < from ? 1 : -1, over, other: c.on[other] ? g.h[other] : 0.7, sung: Math.round(e.sung * g.s), full: e.sung >= e.run - 1e-9 });
		}
		cur[e.gap] = hi;
		cur[e.gap + 1] = lo;
	}
	for (const th of threads) {
		const on = c.on[th.t];
		const w2 = on ? g.w[th.t] / 2 : 0.5;
		const h = on ? g.h[th.t] : 0.7;
		th.up = edge(th, g, w2, h, -1);
		th.lo = edge(th, g, w2, h, 1);
		// the inside is longer by 2 px at a cut, so no pale line stays at the cut end
		const inner = (q: Cut): Cut => (q.side ? { ...q, b: q.b - 4 } : q);
		const iu = edge(th, g, w2 - 1, h - 1.4, -1);
		const il = edge(th, g, w2 - 1, h - 1.4, 1);
		const ou = edge(th, g, w2 + 1, h + 1.4, -1);
		const ol = edge(th, g, w2 + 1, h + 1.4, 1);
		/** the paper inside a resting part; an edge shorter than LEAST goes too, so no tick is left */
		const hole = (m: Cut, n: Cut): number[] => {
			const su = edgeLength(th.up, -1, m, n, h, g.xb) < LEAST;
			const sl = edgeLength(th.lo, 1, m, n, h, g.xb) < LEAST;
			return band(su ? ou : iu, sl ? ol : il, inner(m), inner(n), h - 1.4, g.xb);
		};
		// visible pieces: from cut to cut
		const cuts: [Cut, Cut][] = [];
		let a = vcut(g.xa);
		for (const b of th.bends)
			if (!b.over) {
				cuts.push([a, { x: b.x, dir: b.dir, side: -1, b: b.other + g.gap }]);
				a = { x: b.x, dir: b.dir, side: 1, b: b.other + g.gap };
			}
		cuts.push([a, vcut(g.xb)]);
		// singing: [from, to, dives at the end]
		const sung: [number, number, boolean][] = [];
		if (on) {
			// carried over the seam
			const back = Math.ceil(64 / c.steps);
			for (let j = 1; j <= back; j++) {
				const P = c.lines[(((line - j) % c.period) + c.period) % c.period];
				for (const e of P)
					if (e.over === th.t) {
						const end = (e.k - j * c.steps + e.sung) * g.s + g.x0;
						if (end > g.xa + 10) sung.push([g.xa, Math.round(end), e.sung >= e.run - 1e-9]);
					}
			}
			for (const b of th.bends) if (b.over) sung.push([b.x, b.x + b.sung, b.full]);
		}
		for (const [p, q] of cuts) {
			const xp = p.side ? p.x : g.xa;
			const xq = q.side ? q.x : g.xb;
			if (xp >= g.xb && p.side === 0) continue;
			if (xp > g.xb + 20) continue;
			const piece = band(th.up, th.lo, p, q, h, g.xb);
			if (extent(piece) < LEAST) continue;
			th.ink.push(piece);
			if (!on) continue;
			// resting parts of this piece
			let from = p;
			const mine = sung.filter((s) => s[0] < Math.min(xq, g.xb) && s[1] > xp && s[0] >= xp - 1).sort((m, n) => m[0] - n[0]);
			for (const s of mine) {
				if (s[0] > xp) th.hollow.push(hole(from, vcut(s[0])));
				const end = Math.min(s[1], g.xb, xq);
				// a note shorter than 4 px on paper stays an outline
				const tiny = end - Math.max(s[0], xp) < LEAST;
				if (tiny) {
					from = vcut(s[0]);
					continue;
				}
				from = s[2] || s[1] >= g.xb ? q : vcut(s[1]);
				th.sung.push([s[0], Math.min(s[1], g.xb)]);
				if (from === q) break;
			}
			if (from !== q) th.hollow.push(hole(from, q));
		}
	}
	return threads;
}
