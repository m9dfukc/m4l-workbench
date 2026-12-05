// Where everything hangs. One unit (= one pulse) has the same length on every beam, unless a beam needs more room for its branches.
import type { CLeaf, Compiled } from "./core.ts";
import { LEAD, units, walkOf } from "./core.ts";

export interface Rest {
	/** hooks and wires: whole px, they never move sideways */
	hx: number[];
	lx: number[];
	/** y of the top hook */
	top: number;
	/** wire above every beam */
	wire: number[];
	/** steepest slope of every beam */
	slope: number[];
	/** y of the lowest pitch line and px per degree */
	low: number;
	row: number;
}
/** y of the lowest pitch line */
export const LOW = 148;
/** a beam turns at most 14 degrees */
const STEEP = 0.25;
const GAP = 12;

export function rest(c: Compiled, x0: number, x1: number, y0: number): Rest {
	const nl = c.leaves.length;
	const nb = c.beams.length;
	const al = new Array<number>(nb).fill(0);
	const ar = new Array<number>(nb).fill(0);
	const half = (f: CLeaf) => (Math.max(f.k === LEAD ? 9 : f.w, 15) + GAP) / 2;
	const ext = (r: number, U: number): [number, number] => {
		if (r < 0) {
			const h = half(c.leaves[~r]);
			return [h, h];
		}
		const b = c.beams[r];
		const L = ext(b.l, U);
		const R = ext(b.r, U);
		const u = Math.max(U, (L[1] + R[0]) / b.n);
		al[r] = b.a * u;
		ar[r] = (b.n - b.a) * u;
		return [Math.max(al[r] + L[0], R[0] - ar[r]), Math.max(ar[r] + R[1], L[1] - al[r])];
	};
	let lo = 0;
	let hi = 120;
	for (let i = 0; i < 24; i++) {
		const m = (lo + hi) / 2;
		const e = ext(0, m);
		if (e[0] + e[1] <= x1 - x0) lo = m;
		else hi = m;
	}
	const e = ext(0, lo);
	const hx = new Array<number>(nb).fill(0);
	const lx = new Array<number>(nl).fill(0);
	const put = (r: number, x: number): void => {
		if (r < 0) {
			lx[~r] = Math.round(x);
			return;
		}
		hx[r] = Math.round(x);
		put(c.beams[r].l, x - al[r]);
		put(c.beams[r].r, x + ar[r]);
	};
	put(0, x0 + e[0] + (x1 - x0 - e[0] - e[1]) / 2);
	// Pitch lines: 3 px per degree when there are many levels, more when there are few.
	let deep = 1;
	for (const f of c.leaves) deep = Math.max(deep, f.depth);
	const row = [0, 5, 4, 3, 3][deep];
	// The steepest beams for which nothing can collide, whatever the beams do. The top beam comes first; what is left goes to the others.
	const walk = c.move === 0 ? 0 : c.move === 1 ? 2 : 3;
	const slope = new Array<number>(nb).fill(0);
	const wire = new Array<number>(nb).fill(0); // above beam i
	let top = 0;
	const fits = (): boolean => {
		// a beam's end that points back to the parent's hook must not touch the parent
		c.beams.forEach((b, i) => {
			for (const q of [b.l, b.r]) {
				if (q < 0) continue;
				const inner = q === b.l ? Math.min(ar[q], al[i]) : Math.min(al[q], ar[i]);
				wire[q] = Math.max(8, Math.ceil(4 + (slope[i] + slope[q]) * inner));
			}
		});
		// no end may leave the picture at the top
		let over = 1e9;
		const rise = (i: number, y: number): void => {
			const b = c.beams[i];
			over = Math.min(over, y - slope[i] * Math.max(al[i], ar[i]));
			if (b.l >= 0) rise(b.l, y - slope[i] * al[i] + wire[b.l]);
			if (b.r >= 0) rise(b.r, y - slope[i] * ar[i] + wire[b.r]);
		};
		rise(0, 0);
		top = Math.ceil(y0 + 2 - over);
		// no end may come closer than 5 px to its plate
		let ok = true;
		const fall = (i: number, y: number): void => {
			const b = c.beams[i];
			for (const q of [b.l, b.r]) {
				const e = y + slope[i] * (q === b.l ? al[i] : ar[i]);
				if (q >= 0) fall(q, e + wire[q]);
				else {
					const f = c.leaves[~q];
					const up = f.d + (c.move === 1 && ~q === c.anchor ? 0 : walk);
					if (e + (f.k === LEAD ? 20 : 5) > (f.k === LEAD ? LOW : LOW - up * row - (f.h >> 1))) ok = false;
				}
			}
		};
		fall(0, top);
		return ok;
	};
	const widest = (set: (m: number) => void): void => {
		let a = 0;
		let z = STEEP;
		for (let i = 0; i < 12; i++) {
			const m = (a + z) / 2;
			set(m);
			if (fits()) a = m;
			else z = m;
		}
		set(a);
	};
	widest((m) => c.beams.forEach((b, i) => (slope[i] = m * Math.pow(0.8, b.depth))));
	for (let d = 1; d < deep; d++) c.beams.forEach((b, i) => {
		const was = slope[i];
		if (b.depth === d) widest((m) => (slope[i] = Math.max(was, m)));
	});
	fits();
	return { hx, lx, top, wire, slope, low: LOW, row };
}

/** One instant: how far every beam has turned. */
export interface Pose {
	/** unit of the current pulse on every beam (or of the next one, for beams that wait) */
	u: Int32Array;
	/** y of every hook; y of the left and right end of every beam */
	hy: number[];
	yl: number[];
	yr: number[];
	/** how many scale steps every plate stands above its own degree */
	walk: number[];
}
/** Is this unit's pulse still to come in this round? u = the beam's unit now; used = the current pulse runs through the beam. */
export const toCome = (unit: number, u: number, used: boolean): boolean => (used ? unit > u : unit >= u);
/** Turn of a beam on unit u: 0 = level, -1 = left side all the way down, +1 = right side. It grows with every pulse, then the beam tips. */
export function turn(n: number, a: number, u: number): number {
	return u < a ? -(u + 1) / a : (u - a + 1) / (n - a);
}
export function pose(c: Compiled, r: Rest, k: number, fall: number): Pose {
	const nb = c.beams.length;
	const now = Math.max(0, k);
	const u = new Int32Array(nb);
	const ro = new Int32Array(nb);
	units(c, now, u, ro);
	const un = new Int32Array(nb);
	const rn = new Int32Array(nb);
	units(c, now + 1, un, rn);
	const hy = new Array<number>(nb).fill(0);
	const yl = hy.slice();
	const yr = hy.slice();
	const walk = new Array<number>(c.leaves.length).fill(0);
	const put = (i: number, y: number): void => {
		const b = c.beams[i];
		const at = (q: number) => (q < 0 ? r.lx[~q] : r.hx[q]);
		let t = turn(b.n, b.a, u[i]);
		if (fall > 0 && un[i] !== u[i]) t += (turn(b.n, b.a, un[i]) - t) * fall;
		const s = r.slope[i] * t;
		hy[i] = y;
		yl[i] = y - s * (r.hx[i] - at(b.l));
		yr[i] = y + s * (at(b.r) - r.hx[i]);
		for (const q of [b.l, b.r])
			if (q < 0) {
				const w = walkOf(c, ~q, now, ro[i]);
				walk[~q] = fall > 0 ? w + (walkOf(c, ~q, now + 1, rn[i]) - w) * fall : w;
			}
		if (b.l >= 0) put(b.l, yl[i] + r.wire[b.l]);
		if (b.r >= 0) put(b.r, yr[i] + r.wire[b.r]);
	};
	put(0, r.top);
	return { u, hy, yl, yr, walk };
}
