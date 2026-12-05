// Any stroke of the mouse becomes a good loop. A stroke that comes back is closed; a stroke that does not becomes a band round it.
import { FH, FW, length, resample, selfCrossings, smooth, spline, type Pt } from "./geom.ts";
import { N } from "./loops.ts";

/** shortest and longest rope a stroke can make, px (one bar and eight bars at the normal pace) */
export const MIN_ROPE = 190;
export const MAX_ROPE = 1480;
const MARGIN = 9;
const BAND = 17;

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const openLength = (p: Pt[]) => p.slice(1).reduce((l, q, i) => l + dist(q, p[i]), 0);

/** n points at equal distance along an open stroke */
function walk(p: Pt[], n: number): Pt[] {
	const L = openLength(p);
	const out: Pt[] = [];
	let i = 0;
	let acc = 0;
	for (let k = 0; k < n; k++) {
		const want = (k * L) / (n - 1);
		while (i < p.length - 2 && acc + dist(p[i], p[i + 1]) < want) acc += dist(p[i], p[i + 1]), i++;
		const d = dist(p[i], p[i + 1]);
		const t = d > 0 ? Math.min(1, (want - acc) / d) : 0;
		out.push([p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t]);
	}
	return out;
}
/** moving average; `wrap` for closed curves */
function soften(p: Pt[], rounds: number, closed: boolean): Pt[] {
	let q = p;
	const n = p.length;
	for (let r = 0; r < rounds; r++) {
		const s = q;
		q = s.map((c, i) => {
			if (!closed && (i === 0 || i === n - 1)) return c;
			const a = s[(i + n - 1) % n];
			const b = s[(i + 1) % n];
			return [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4] as Pt;
		});
	}
	return q;
}
/** a band of even width round an open line */
function band(line: Pt[], w: number): Pt[] {
	const c = soften(walk(line, 48), 6, false);
	const side = (s: number): Pt[] =>
		c.map((q, i) => {
			const a = c[Math.max(0, i - 1)];
			const b = c[Math.min(c.length - 1, i + 1)];
			const l = dist(a, b) || 1;
			return [q[0] - ((b[1] - a[1]) / l) * s, q[1] + ((b[0] - a[0]) / l) * s] as Pt;
		});
	const cap = (i: number, j: number): Pt => {
		const l = dist(c[i], c[j]) || 1;
		return [c[i][0] + ((c[i][0] - c[j][0]) / l) * w, c[i][1] + ((c[i][1] - c[j][1]) / l) * w];
	};
	const m = c.length - 1;
	return [...side(w), cap(m, m - 1), ...side(-w).reverse(), cap(0, 1)];
}
const box = (p: Pt[]) => {
	const x = p.map((q) => q[0]);
	const y = p.map((q) => q[1]);
	return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) };
};
/** scale round the middle of the box, then push the box into the field */
function fit(p: Pt[]): Pt[] {
	const b = box(p);
	const w = Math.max(1, b.x1 - b.x0);
	const h = Math.max(1, b.y1 - b.y0);
	let k = Math.max(1, MIN_ROPE / Math.max(1, length(p)));
	const maxW = FW - 2 * MARGIN;
	const maxH = FH - 2 * MARGIN;
	const kx = Math.min(k, maxW / w);
	const ky = Math.min(k, maxH / h);
	k = Math.min(kx, ky);
	const cx = (b.x0 + b.x1) / 2;
	const cy = (b.y0 + b.y1) / 2;
	const clampTo = (c: number, half: number, lim: number) => Math.max(-lim + half, Math.min(lim - half, c));
	const nx = clampTo(cx, (w * k) / 2, FW / 2 - MARGIN);
	const ny = clampTo(cy, (h * k) / 2, FH / 2 - MARGIN);
	return p.map(([x, y]) => [nx + (x - cx) * k, ny + (y - cy) * k] as Pt);
}
/** largest turn of the curve over 5 points, radians */
export function sharpest(p: Pt[]): number {
	const n = p.length;
	let m = 0;
	for (let i = 0; i < n; i++) {
		const a = p[(i + n - 3) % n];
		const b = p[i];
		const c = p[(i + 3) % n];
		const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
		m = Math.max(m, Math.abs(Math.atan2(Math.sin(t), Math.cos(t))));
	}
	return m;
}
/** smooth shape round all points: the farthest point in every direction from the middle */
function outline(p: Pt[]): Pt[] {
	const b = box(p);
	const cx = (b.x0 + b.x1) / 2;
	const cy = (b.y0 + b.y1) / 2;
	const n = 36;
	const r = new Array<number>(n).fill(0);
	for (const [x, y] of p) {
		const k = Math.floor(((Math.atan2(y - cy, x - cx) + 2 * Math.PI) / (2 * Math.PI)) * n) % n;
		r[k] = Math.max(r[k], Math.hypot(x - cx, y - cy));
	}
	for (let k = 0; k < n; k++) if (!r[k]) r[k] = 0.5 * (r[(k + n - 1) % n] + r[(k + 1) % n]);
	const floor = 0.3 * Math.max(...r);
	let q = r.map((v) => Math.max(v, floor));
	for (let i = 0; i < 3; i++) q = q.map((v, k) => 0.25 * q[(k + n - 1) % n] + 0.5 * v + 0.25 * q[(k + 1) % n]);
	return resample(spline(q.map((v, k) => [cx + v * Math.cos(((k + 0.5) / n) * 2 * Math.PI), cy + v * Math.sin(((k + 0.5) / n) * 2 * Math.PI)] as Pt), 6), N);
}
const area = (p: Pt[]) => Math.abs(p.reduce((a, q, i) => a + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) / 2;

/** null = no stroke (a click or a tiny move): nothing changes */
export function loopFromStroke(raw: Pt[]): Pt[] | null {
	const p: Pt[] = [];
	for (const q of raw) if (!p.length || dist(q, p[p.length - 1]) >= 1.5) p.push(q);
	const L = p.length > 1 ? openLength(p) : 0;
	if (L < 24) return null;
	let s = walk(p, 160);
	// the ends overshoot or miss each other: cut where the first and the last quarter are closest
	let bi = 0;
	let bj = s.length - 1;
	let bd = dist(s[0], s[bj]);
	for (let i = 0; i < 40; i++) for (let j = 120; j < 160; j++) {
		const d = dist(s[i], s[j]) + 0.12 * (i + 159 - j);
		if (d < bd) (bd = d), (bi = i), (bj = j);
	}
	const gap = dist(s[bi], s[bj]);
	let loop: Pt[];
	let bandWidth = 0;
	// a wave must stay a wave: it only closes when its ends really come back
	if (gap < Math.max(20, 0.14 * L) || dist(p[0], p[p.length - 1]) < 0.3 * L) {
		loop = soften(resample(s.slice(bi, bj + 1), N), 8, true);
		// a closed stroke without any body (there and back on one line): a band along it
		if (!selfCrossings(loop).length && area(loop) / length(loop) < 6.5) {
			let far = 0;
			s.forEach((q, i) => (dist(q, s[0]) > dist(s[far], s[0]) ? (far = i) : 0));
			bandWidth = BAND;
			s = s.slice(0, Math.max(2, far + 1));
		}
	} else bandWidth = BAND;
	if (bandWidth) loop = soften(resample(spline(resample(band(s, bandWidth), 90), 4), N), 5, true);
	else loop = loop!;
	loop = fit(loop);
	// no mush: a scribble becomes a smooth shape round its outline
	const wild = (q: Pt[]) => selfCrossings(q).length > 5 || length(q) > MAX_ROPE;
	if (wild(loop)) loop = fit(soften(resample(loop, N), 10, true));
	if (wild(loop) || (selfCrossings(loop).length > 3 && sharpest(loop) > 1.6)) loop = fit(outline(p));
	for (let r = 0; r < 12 && sharpest(loop) > 1.5; r++) loop = fit(soften(resample(loop, N), 6, true));
	loop = smooth(resample(loop, N), 2);
	return fit(loop).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as Pt);
}
