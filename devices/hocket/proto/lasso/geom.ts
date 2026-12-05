// Lasso geometry. Pure functions, no drawing, no sound.
// Units: field pixels. Origin = centre of the field, y points DOWN as on the screen.
// A family is a set of parallel lines. Its "height" at a point counts the lines between the point and the origin.

export const VOICES = 5;
/** field size in pixels: the frame in which the lines are stretched */
export const FW = 584;
export const FH = 160;

export type Pt = [number, number];

/** Line directions [run, rise], 16 of them, turning from flat upwards to the left. Rise is upward. Whole numbers: every line of a family falls on the same pixel pattern. */
export const DIRS: Pt[] = [[1, 0], [3, 1], [2, 1], [4, 3], [1, 1], [3, 4], [1, 2], [1, 3], [0, 1], [-1, 3], [-1, 2], [-3, 4], [-1, 1], [-4, 3], [-2, 1], [-3, 1]];
/** bass flat, middle pair 4:3, upper pair 1:3 */
export const START_DIRS = [0, 3, 13, 7, 9];

export interface Family {
	/** unit normal, pointing to where the voice rises (y down) */
	nx: number;
	ny: number;
	/** distance between lines along the normal */
	d: number;
	/** 0..1: where the origin lies between two lines. 0.5 = in the middle */
	off: number;
}

/** pitch = odd whole pixels between two lines along the screen axis (x for steep lines, y for flat ones), shift = whole pixels
 *  (right for steep lines, up for flat ones). Odd pitch + whole shift = crisp lines. */
export function family(dir: number, pitch: number, shift: number): Family {
	const [a, b] = DIRS[dir];
	const len = Math.hypot(a, b);
	// normal of direction (a, -b) on the screen, chosen so that up raises the voice (for vertical lines: right raises it)
	let nx = -b / len;
	let ny = -a / len;
	if (ny > 0 || (ny === 0 && nx < 0)) {
		nx = -nx;
		ny = -ny;
	}
	const st = steep(dir);
	const d = pitch * Math.abs(st ? nx : ny);
	return { nx, ny, d, off: 0.5 + (st ? -shift * nx : shift * ny) / d };
}
export const steep = (dir: number) => Math.abs(DIRS[dir][1]) > Math.abs(DIRS[dir][0]);

/** height as a real number; the integer part is the count of lines */
export const heightOf = (f: Family, x: number, y: number) => (x * f.nx + y * f.ny) / f.d + f.off;

// ---- closed curves -------------------------------------------------------------------------------------------------

export function length(p: Pt[]): number {
	let l = 0;
	for (let i = 0; i < p.length; i++) l += Math.hypot(p[(i + 1) % p.length][0] - p[i][0], p[(i + 1) % p.length][1] - p[i][1]);
	return l;
}
/** n points at equal distance along the closed polyline; the first point stays */
export function resample(p: Pt[], n: number): Pt[] {
	const m = p.length;
	const L = length(p);
	const out: Pt[] = [];
	let i = 0;
	let acc = 0;
	let seg = Math.hypot(p[1 % m][0] - p[0][0], p[1 % m][1] - p[0][1]);
	for (let k = 0; k < n; k++) {
		const want = (k * L) / n;
		while (acc + seg < want && i < m - 1) {
			acc += seg;
			i++;
			seg = Math.hypot(p[(i + 1) % m][0] - p[i][0], p[(i + 1) % m][1] - p[i][1]);
		}
		const t = seg > 0 ? Math.min(1, (want - acc) / seg) : 0;
		out.push([p[i][0] + (p[(i + 1) % m][0] - p[i][0]) * t, p[i][1] + (p[(i + 1) % m][1] - p[i][1]) * t]);
	}
	return out;
}
/** Each point moves towards the middle of its neighbours and then back out a little: smooths without shrinking (Taubin). */
export function smooth(p: Pt[], rounds: number): Pt[] {
	let q = p;
	for (let r = 0; r < rounds; r++) for (const w of [0.5, -0.52]) {
		const s = q;
		q = s.map((c, i) => {
			const a = s[(i + s.length - 1) % s.length];
			const b = s[(i + 1) % s.length];
			return [c[0] + w * ((a[0] + b[0]) / 2 - c[0]), c[1] + w * ((a[1] + b[1]) / 2 - c[1])] as Pt;
		});
	}
	return q;
}
/** smooth closed curve through the given points (centripetal Catmull-Rom) */
export function spline(c: Pt[], per = 16): Pt[] {
	const n = c.length;
	const out: Pt[] = [];
	const D = (a: Pt, b: Pt) => Math.max(1e-6, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])));
	for (let i = 0; i < n; i++) {
		const p = [c[(i + n - 1) % n], c[i], c[(i + 1) % n], c[(i + 2) % n]];
		const t0 = 0;
		const t1 = t0 + D(p[0], p[1]);
		const t2 = t1 + D(p[1], p[2]);
		const t3 = t2 + D(p[2], p[3]);
		for (let k = 0; k < per; k++) {
			const t = t1 + ((t2 - t1) * k) / per;
			const L = (a: number[], b: number[], ta: number, tb: number) => [0, 1].map((j) => (a[j] * (tb - t) + b[j] * (t - ta)) / (tb - ta));
			const a1 = L(p[0], p[1], t0, t1);
			const a2 = L(p[1], p[2], t1, t2);
			const a3 = L(p[2], p[3], t2, t3);
			out.push(L(L(a1, a2, t0, t2), L(a2, a3, t1, t3), t1, t2) as Pt);
		}
	}
	return out;
}

// ---- crossings -----------------------------------------------------------------------------------------------------

export interface Crossing {
	/** 0..1 along the loop */
	u: number;
	voice: number;
	/** +1 the voice rises, -1 it falls */
	dir: number;
	/** height of the voice after the crossing */
	h: number;
	x: number;
	y: number;
	/** 0 = grazing, 1 = head-on */
	angle: number;
}

/** All crossings of a closed polyline in walking order. Equal places are ordered by voice, low voice first. */
export function crossings(p: Pt[], fam: Family[]): Crossing[] {
	const n = p.length;
	const L = length(p);
	const out: Crossing[] = [];
	let acc = 0;
	for (let i = 0; i < n; i++) {
		const a = p[i];
		const b = p[(i + 1) % n];
		const dx = b[0] - a[0];
		const dy = b[1] - a[1];
		const sl = Math.hypot(dx, dy);
		if (sl > 0) for (let v = 0; v < fam.length; v++) {
			const f = fam[v];
			const fa = heightOf(f, a[0], a[1]);
			const fb = heightOf(f, b[0], b[1]);
			const ia = Math.floor(fa);
			const ib = Math.floor(fb);
			if (ia === ib) continue;
			const up = ib > ia;
			const ang = Math.abs((dx * f.nx + dy * f.ny) / sl);
			for (let k = up ? ia + 1 : ia; up ? k <= ib : k > ib; k += up ? 1 : -1) {
				const t = Math.min(1, Math.max(0, (k - fa) / (fb - fa)));
				out.push({ u: (acc + sl * t) / L, voice: v, dir: up ? 1 : -1, h: up ? k : k - 1, x: a[0] + dx * t, y: a[1] + dy * t, angle: ang });
			}
		}
		acc += sl;
	}
	out.sort((a, b) => a.u - b.u || a.voice - b.voice);
	return out;
}

/** A line that is touched less than `eps` pixels deep does not count: both crossings go, so the loop still comes home. */
export function prune(c: Crossing[], p: Pt[], fam: Family[], eps = 1.5): Crossing[] {
	let list = c.slice();
	const n = p.length;
	for (let v = 0; v < fam.length; v++) for (let again = true; again; ) {
		again = false;
		const own = list.filter((q) => q.voice === v);
		for (let i = 0; i < own.length && own.length >= 2; i++) {
			const a = own[i];
			const b = own[(i + 1) % own.length];
			// the same line, out and back
			if (a.dir === b.dir) continue;
			const line = a.dir > 0 ? a.h : a.h + 1;
			let deep = 0;
			const i0 = Math.ceil(a.u * n);
			const span = Math.ceil(((b.u - a.u + 1) % 1) * n);
			for (let k = 0; k < span; k++) {
				const q = p[(i0 + k) % n];
				deep = Math.max(deep, Math.abs(heightOf(fam[v], q[0], q[1]) - line) * fam[v].d);
			}
			if (deep >= eps) continue;
			list = list.filter((q) => q !== a && q !== b);
			again = true;
			break;
		}
	}
	return list;
}

/** Whole-number steps 0..S-1, strictly rising, with the smallest possible total (squared) shift. Needs u.length <= S.
 *  Pool-adjacent-violators on (position - index): a crowd spreads out to both sides instead of everybody being late. */
export function quantise(u: number[], S: number): number[] {
	const n = u.length;
	const val: number[] = [];
	const cnt: number[] = [];
	for (let i = 0; i < n; i++) {
		let v = u[i] * S - i;
		let c = 1;
		while (val.length && val[val.length - 1] > v) {
			const c0 = cnt.pop()!;
			v = (v * c + val.pop()! * c0) / (c + c0);
			c += c0;
		}
		val.push(v);
		cnt.push(c);
	}
	const out: number[] = [];
	for (let b = 0; b < val.length; b++) {
		const t = Math.min(S - n, Math.max(0, Math.round(val[b])));
		for (let k = 0; k < cnt[b]; k++) out.push(t + out.length);
	}
	return out;
}

/** Match two rising lists, keeping the order, with the smallest total (squared) distance. All of the shorter list is used.
 *  Returns for every a the index of its b, or -1. */
export function match(a: number[], b: number[]): number[] {
	const n = a.length;
	const m = b.length;
	const out = new Array<number>(n).fill(-1);
	if (!n || !m) return out;
	const W = m + 1;
	const best = new Float64Array((n + 1) * W).fill(1e18);
	const how = new Int8Array((n + 1) * W);
	// the longer list may skip, the shorter one may not
	for (let j = 0; j <= m; j++) if (j === 0 || n <= m) best[j] = 0;
	for (let i = 0; i <= n; i++) if (i === 0 || n > m) best[i * W] = 0;
	for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
		const d = a[i - 1] - b[j - 1];
		let v = best[(i - 1) * W + j - 1] + d * d;
		let h = 1;
		const s = n <= m ? best[i * W + j - 1] : best[(i - 1) * W + j];
		if (s < v) {
			v = s;
			h = 2;
		}
		best[i * W + j] = v;
		how[i * W + j] = h;
	}
	let i = n;
	let j = m;
	while (i > 0 && j > 0) {
		if (how[i * W + j] === 1) out[--i] = --j;
		else if (n <= m) j--;
		else i--;
	}
	return out;
}

/** The part of a line through (x, y) with direction (tx, ty) that lies inside the frame. null = the point is outside. */
export function chord(f: Family, x: number, y: number): { len: number; at: number } | null {
	if (Math.abs(x) > FW / 2 || Math.abs(y) > FH / 2) return null;
	const tx = -f.ny;
	const ty = f.nx;
	let lo = -1e9;
	let hi = 1e9;
	for (const [p, t, h] of [[x, tx, FW / 2], [y, ty, FH / 2]]) {
		if (Math.abs(t) < 1e-9) continue;
		const a = (-h - p) / t;
		const b = (h - p) / t;
		lo = Math.max(lo, Math.min(a, b));
		hi = Math.min(hi, Math.max(a, b));
	}
	return { len: hi - lo, at: hi > lo ? -lo / (hi - lo) : 0.5 };
}

/** Screen end points of every line of a family inside the frame, with its index (the line between height k-1 and k). */
export function linesOf(f: Family): { k: number; x0: number; y0: number; x1: number; y1: number }[] {
	const out: { k: number; x0: number; y0: number; x1: number; y1: number }[] = [];
	const hs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => heightOf(f, (a * FW) / 2, (b * FH) / 2));
	for (let k = Math.ceil(Math.min(...hs)); k <= Math.max(...hs); k++) {
		const c = (k - f.off) * f.d;
		const bx = f.nx * c;
		const by = f.ny * c;
		const tx = -f.ny;
		const ty = f.nx;
		let lo = -1e9;
		let hi = 1e9;
		for (const [p, t, h] of [[bx, tx, FW / 2], [by, ty, FH / 2]]) {
			if (Math.abs(t) < 1e-9) {
				if (Math.abs(p) >= h) lo = 1e9;
				continue;
			}
			const a = (-h - p) / t;
			const b = (h - p) / t;
			lo = Math.max(lo, Math.min(a, b));
			hi = Math.min(hi, Math.max(a, b));
		}
		if (hi - lo > 4) out.push({ k, x0: bx + tx * lo, y0: by + ty * lo, x1: bx + tx * hi, y1: by + ty * hi });
	}
	return out;
}

// ---- a loop that crosses itself ----------------------------------------------------------------------------------

/** where a closed polyline crosses itself: segment + part of it, twice per crossing */
export function selfCrossings(p: Pt[]): { i: number; t: number; j: number; s: number; x: number; y: number }[] {
	const n = p.length;
	const out: { i: number; t: number; j: number; s: number; x: number; y: number }[] = [];
	for (let i = 0; i < n; i++) {
		const a = p[i];
		const b = p[(i + 1) % n];
		const x0 = Math.min(a[0], b[0]);
		const x1 = Math.max(a[0], b[0]);
		const y0 = Math.min(a[1], b[1]);
		const y1 = Math.max(a[1], b[1]);
		for (let j = i + 2; j < n; j++) {
			if (i === 0 && j === n - 1) continue;
			const c = p[j];
			const d = p[(j + 1) % n];
			if (Math.max(c[0], d[0]) < x0 || Math.min(c[0], d[0]) > x1 || Math.max(c[1], d[1]) < y0 || Math.min(c[1], d[1]) > y1) continue;
			const rx = b[0] - a[0];
			const ry = b[1] - a[1];
			const qx = d[0] - c[0];
			const qy = d[1] - c[1];
			const det = rx * qy - ry * qx;
			if (Math.abs(det) < 1e-9) continue;
			const t = ((c[0] - a[0]) * qy - (c[1] - a[1]) * qx) / det;
			const s = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / det;
			if (t >= 0 && t < 1 && s >= 0 && s < 1) out.push({ i, t, j, s, x: a[0] + rx * t, y: a[1] + ry * t });
		}
	}
	return out;
}
/** even-odd test */
export function inside(p: Pt[], x: number, y: number): boolean {
	let r = false;
	for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
		const a = p[i];
		const b = p[j];
		if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) r = !r;
	}
	return r;
}
/** The inside of a loop by the even-odd rule, as simple polygons: where the loop covers itself twice is outside again.
 *  So every stretch of rope has the inside on one side and the open field on the other. Needs no fill rule. */
export function faces(p: Pt[]): Pt[][] {
	const xs = selfCrossings(p);
	if (!xs.length) return [p];
	const n = p.length;
	const visits: { u: number; v: number; x: number; y: number }[] = [];
	xs.forEach((c, v) => {
		visits.push({ u: c.i + c.t, v, x: c.x, y: c.y }, { u: c.j + c.s, v, x: c.x, y: c.y });
	});
	visits.sort((a, b) => a.u - b.u);
	const M = visits.length;
	// edge e: the rope between visit e and visit e + 1
	const edge: Pt[][] = visits.map((a, e) => {
		const b = visits[(e + 1) % M];
		const pts: Pt[] = [[a.x, a.y]];
		const end = b.u + (e === M - 1 ? n : 0);
		for (let k = Math.floor(a.u) + 1; k <= end; k++) pts.push(p[k % n]);
		pts.push([b.x, b.y]);
		return pts;
	});
	// half-edges: 2e forward, 2e + 1 backward
	const out: number[][] = xs.map(() => []);
	const ang: number[] = [];
	for (let e = 0; e < M; e++) for (const back of [0, 1]) {
		const pts = back ? edge[e].slice().reverse() : edge[e];
		let k = 1;
		while (k < pts.length - 1 && Math.hypot(pts[k][0] - pts[0][0], pts[k][1] - pts[0][1]) < 0.4) k++;
		ang[2 * e + back] = Math.atan2(pts[k][1] - pts[0][1], pts[k][0] - pts[0][0]);
		out[visits[back ? (e + 1) % M : e].v].push(2 * e + back);
	}
	for (const o of out) o.sort((a, b) => ang[a] - ang[b]);
	const used = new Set<number>();
	const res: Pt[][] = [];
	for (let h0 = 0; h0 < 2 * M; h0++) {
		if (used.has(h0)) continue;
		const poly: Pt[] = [];
		let h = h0;
		while (!used.has(h)) {
			used.add(h);
			const e = h >> 1;
			const pts = h & 1 ? edge[e].slice().reverse() : edge[e];
			for (let k = 0; k < pts.length - 1; k++) poly.push(pts[k]);
			const at = visits[h & 1 ? e : (e + 1) % M].v;
			const ring = out[at];
			const twin = ring.indexOf(h ^ 1);
			h = ring[(twin + ring.length - 1) % ring.length];
		}
		// the face lies to the left (-dy, dx) of its border
		let best = 0;
		let bl = 0;
		for (let k = 0; k < poly.length; k++) {
			const b = poly[(k + 1) % poly.length];
			const l = Math.hypot(b[0] - poly[k][0], b[1] - poly[k][1]);
			if (l > bl) (bl = l), (best = k);
		}
		if (bl === 0) continue;
		const a = poly[best];
		const b = poly[(best + 1) % poly.length];
		const sx = (a[0] + b[0]) / 2 - ((b[1] - a[1]) / bl) * 0.15;
		const sy = (a[1] + b[1]) / 2 + ((b[0] - a[0]) / bl) * 0.15;
		if (inside(p, sx, sy)) res.push(poly);
	}
	return res;
}

/** The loop's inside, cut by all lines. odd = an odd number of lines from the origin. */
export function pieces(p: Pt[], fam: Family[]): { poly: Pt[]; odd: boolean }[] {
	let list: { poly: Pt[]; odd: boolean }[] = faces(p).map((poly) => ({ poly, odd: false }));
	for (const f of fam) {
		const next: { poly: Pt[]; odd: boolean }[] = [];
		for (const q of list) {
			const hs = q.poly.map((c) => heightOf(f, c[0], c[1]));
			const lo = Math.floor(Math.min(...hs));
			const hi = Math.floor(Math.max(...hs));
			for (let k = lo; k <= hi; k++) {
				let poly = q.poly;
				poly = cut(poly, f, k, 1);
				if (poly.length > 2) poly = cut(poly, f, k + 1, -1);
				if (poly.length > 2) next.push({ poly, odd: q.odd !== (((k % 2) + 2) % 2 === 1) });
			}
		}
		list = next;
	}
	return list;
}
/** keep the side height >= k (sign 1) or <= k (sign -1) */
function cut(p: Pt[], f: Family, k: number, sign: number): Pt[] {
	const out: Pt[] = [];
	for (let i = 0; i < p.length; i++) {
		const a = p[i];
		const b = p[(i + 1) % p.length];
		const ha = (heightOf(f, a[0], a[1]) - k) * sign;
		const hb = (heightOf(f, b[0], b[1]) - k) * sign;
		if (ha >= 0) out.push(a);
		if (ha >= 0 !== hb >= 0) {
			const t = ha / (ha - hb);
			out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
		}
	}
	return out;
}
