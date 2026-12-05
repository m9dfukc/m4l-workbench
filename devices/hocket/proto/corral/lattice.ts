// Corral: the Tonnetz and the ring of chords around a set of notes. Pure maths, shared by core, face and tests.
//
// Vertex (a, b) is a note. In the chromatic plane its pitch class is root + 7a + 4b (a = fifths to the right, b = major
// thirds up and to the right, so a minor third is (1, -1)). A triangle is a triad: U(a, b) = (a,b) (a+1,b) (a,b+1) points
// up; D(a, b) = (a+1,b) (a,b+1) (a+1,b+1) points down.
//
// Tunings [derived, checked in corral.test.ts for every Live scale]: with a scale of n notes, a vertex is the scale degree
// F·a + T·b (mod n). A flip across an edge mirrors one corner; the mirror has the same class, (a - b) mod 3, so the same
// voice moves, by dL, dR or dP degrees (across the minor-third, major-third or fifth edge: L, R, P). Those three steps are
// F + T, T - 2F and F - 2T mod n, taken as small numbers that add up to zero. Then one pitch function works for the whole
// plane: pitch(a, b) = ((dL - dR)a + (2dL + dR)b - (dL - dR)c) / 3 + O[c], c = class, with offsets O chosen so that in every
// triangle the three classes keep one order (Low < Mid < High). A closed walk brings every voice back to its exact pitch.
// tuningOf picks F and T per scale: fewest steps of 0 (a repeated note), steps of at most two degrees, F nearest a fifth,
// T nearest a major third. Chromatic: F = 7, T = 4, steps -1, 2, -1 semitones. Seven-note scales: F = 4, T = 2, steps -1,
// 1, 0: a flip across a fifth edge gives the same triad, since in scale steps the third is the middle of root and fifth.
//
// Offset: a ring carries the lattice move o = (oa, ob) it has made since it was created. pitch and voice are taken at
// (a - oa, b - ob), plus F·oa + T·ob degrees. So a moved ring keeps every voice and is transposed by F·da + T·db degrees.

export type Vx = [number, number];
export interface Tri {
	a: number;
	b: number;
	up: boolean;
}
export const mod = (x: number, n: number) => ((x % n) + n) % n;
/** class of a vertex: 0, 1, 2 */
export const cls = (a: number, b: number) => mod(a - b, 3);

export interface Tuning {
	/** semitones above the root, ascending (Live's scale, or the 12 notes) */
	scale: number[];
	n: number;
	/** degrees of one step to the right (a) and up to the right (b) */
	F: number;
	T: number;
	/** steps of the moving voice across the L, R and P edges, in degrees */
	d: [number, number, number];
	O: number[];
	/** voice of each class: 0 = Low, 1 = Mid, 2 = High */
	V: number[];
	/** widest step of a voice, in semitones */
	maxSemis: number;
}
/** lexicographic a < b */
function lessThan(a: number[], b: number[]): boolean {
	for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
	return false;
}
const semis = (sc: number[], d: number) => sc[mod(d, sc.length)] + 12 * Math.floor(d / sc.length);
const cache = new Map<string, Tuning>();
export function tuningOf(scale: number[]): Tuning {
	const key = scale.join(",");
	const hit = cache.get(key);
	if (hit) return hit;
	const n = scale.length;
	let best: { t: Tuning; score: number[] } | null = null;
	for (let F = 1; F < n; F++)
		for (let T = 1; T < n; T++) {
			if (F === T) continue;
			const res = [mod(F + T, n), mod(T - 2 * F, n), mod(F - 2 * T, n)];
			let bd: { d: number[]; mx: number; z: number } | null = null;
			for (let m = 0; m < 8; m++) {
				const d = res.map((r, i) => {
					let x = r > n / 2 ? r - n : r;
					if ((m >> i) & 1) x += x > 0 ? -n : n;
					return x;
				});
				if (d[0] + d[1] + d[2] !== 0) continue;
				const mx = Math.max(...d.map(Math.abs));
				if (mx >= n / 2) continue;
				const z = d.filter((x) => x === 0).length;
				if (!bd || z < bd.z || (z === bd.z && mx < bd.mx)) bd = { d, mx, z };
			}
			if (!bd || bd.mx > 2) continue;
			const [dL, dR] = bd.d;
			const base = (x: number, b: number) => ((dL - dR) * x + (2 * dL + dR) * b - (dL - dR) * cls(x, b)) / 3;
			const O0 = [0, 1, 2].map((c) => mod(F * c - base(c, 0), n));
			let bo: { O: number[]; order: number[]; span: number; bass: number } | null = null;
			for (let m1 = -3; m1 <= 3; m1++)
				for (let m2 = -3; m2 <= 3; m2++) {
					const O = [O0[0], O0[1] + n * m1, O0[2] + n * m2];
					const p = (x: number, b: number) => base(x, b) + O[cls(x, b)];
					let order: number[] | null = null;
					let ok = true;
					let span = 0;
					for (let a = -3; a <= 3 && ok; a++)
						for (let b = -3; b <= 3 && ok; b++)
							for (const up of [true, false]) {
								const v = corners({ a, b, up }).map(([x, y]) => ({ c: cls(x, y), p: p(x, y) }));
								if (new Set(v.map((e) => e.p)).size < 3) {
									ok = false;
									break;
								}
								v.sort((q, r) => q.p - r.p);
								const o = v.map((e) => e.c);
								if (!order) order = o;
								else if (order.join() !== o.join()) {
									ok = false;
									break;
								}
								span = Math.max(span, v[2].p - v[0].p);
							}
					if (!ok || !order) continue;
					const bass = order[0] === 0 ? 0 : 1;
					if (!bo || bass < bo.bass || (bass === bo.bass && span < bo.span)) bo = { O, order, span, bass };
				}
			if (!bo) continue;
			let maxSemis = 0;
			for (let k = 0; k < n; k++) for (const s of bd.d) maxSemis = Math.max(maxSemis, Math.abs(semis(scale, k + s) - semis(scale, k)));
			const near = 2 * Math.abs(scale[F] - 7) + Math.abs(scale[T] - 4);
			const score = [bd.z, bd.mx, maxSemis, near, bo.span];
			const V = [0, 0, 0];
			bo.order.forEach((c, i) => (V[c] = i));
			const t: Tuning = { scale, n, F, T, d: bd.d as [number, number, number], O: bo.O, V, maxSemis };
			if (!best || lessThan(score, best.score)) best = { t, score };
		}
	if (!best) throw new Error(`no tuning for scale ${key}`);
	cache.set(key, best.t);
	return best.t;
}
export const CHROMATIC = tuningOf([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);

const ZERO: Vx = [0, 0];
/** voice of a vertex in a ring with offset o */
export const voiceOf = (a: number, b: number, o: Vx = ZERO, tu: Tuning = CHROMATIC) => tu.V[cls(a - o[0], b - o[1])];
/** pitch of a vertex in scale degrees (semitones for the chromatic tuning), any octave */
export function pitchOf(a: number, b: number, o: Vx = ZERO, tu: Tuning = CHROMATIC): number {
	const x = a - o[0];
	const y = b - o[1];
	const [dL, dR] = tu.d;
	const c = cls(x, y);
	return ((dL - dR) * x + (2 * dL + dR) * y - (dL - dR) * c) / 3 + tu.O[c] + tu.F * o[0] + tu.T * o[1];
}
/** scale degree (0..n-1) of a vertex */
export const degOf = (a: number, b: number, tu: Tuning = CHROMATIC) => mod(tu.F * a + tu.T * b, tu.n);
/** pitch class above the root, chromatic plane */
export const pcOf = (a: number, b: number) => mod(7 * a + 4 * b, 12);
/** pitch class (0 = C) of a vertex */
export const noteAt = (a: number, b: number, root: number, tu: Tuning = CHROMATIC) => mod(root + tu.scale[degOf(a, b, tu)], 12);
/** semitones of a degree above the root */
export const semisOf = (tu: Tuning, d: number) => semis(tu.scale, d);
export const vkey = (a: number, b: number) => a + "," + b;
export const tkey = (t: Tri) => t.a + "," + t.b + (t.up ? "u" : "d");

export function corners(t: Tri): Vx[] {
	return t.up ? [[t.a, t.b], [t.a + 1, t.b], [t.a, t.b + 1]] : [[t.a + 1, t.b], [t.a, t.b + 1], [t.a + 1, t.b + 1]];
}
/** the triangle with these three corners */
export function triOf(v: Vx[]): Tri {
	const s = v.map(([a, b]) => a + b);
	const lo = Math.min(...s);
	if (s.filter((x) => x === lo).length === 1) {
		const [a, b] = v[s.indexOf(lo)];
		return { a, b, up: true };
	}
	const hi = Math.max(...s);
	const [a, b] = v[s.indexOf(hi)];
	return { a: a - 1, b: b - 1, up: false };
}
/** the six triangles around a vertex */
export function around(a: number, b: number): Tri[] {
	return [
		{ a, b, up: true }, { a: a - 1, b, up: true }, { a, b: b - 1, up: true },
		{ a: a - 1, b, up: false }, { a, b: b - 1, up: false }, { a: a - 1, b: b - 1, up: false },
	];
}
export const NEAR: Vx[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];

/** root, third and fifth vertex of a triangle in the chromatic plane: tried first as the root when naming */
export function roles(t: Tri): Vx[] {
	return t.up ? [[t.a, t.b], [t.a, t.b + 1], [t.a + 1, t.b]] : [[t.a, t.b + 1], [t.a + 1, t.b], [t.a + 1, t.b + 1]];
}
const MAJ = ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const MIN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "B"];
const NOTE = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
/** note name of a pitch class (0 = C) */
export const pcName = (pc: number) => NOTE[mod(pc, 12)];
const KINDS: [number, number, string, string[]][] = [
	[4, 7, "", MAJ],
	[3, 7, "m", MIN],
	[3, 6, "°", MIN],
	[4, 8, "+", MAJ],
	[5, 7, "sus4", MAJ],
	[2, 7, "sus2", MAJ],
];
/** chord name of a triangle: G, Gm, G°, G+, Gsus4, Gsus2; otherwise its three notes, low to high */
export function chordName(t: Tri, root: number, tu: Tuning = CHROMATIC): string {
	const pcs = roles(t).map(([a, b]) => noteAt(a, b, root, tu));
	for (const [i3, i5, s, names] of KINDS)
		for (const r of pcs) {
			const rest = pcs.filter((x) => x !== r).map((x) => mod(x - r, 12));
			if (rest.includes(i3) && rest.includes(i5)) return names[r] + s;
		}
	return [...pcs].sort((x, y) => mod(x - root, 12) - mod(y - root, 12)).map(pcName).join(" ");
}
/** P, L or R: which neo-Riemannian move leads from one triangle to its neighbour */
export function moveName(from: Tri, to: Tri): string {
	const shared = corners(from).filter(([a, b]) => corners(to).some(([c, d]) => a === c && b === d));
	const [p, q] = shared;
	const d = [q[0] - p[0], q[1] - p[1]];
	if (d[1] === 0) return "P"; // fifth edge
	if (d[0] === 0) return "R"; // major third edge
	return "L"; // minor third edge
}

// ---- screen geometry: 28 px edge, 24 px row (60.3 degrees), every vertex and centre on a whole pixel ------------------
export const EDGE = 28;
export const ROWH = 22; // a little flatter than equilateral (24.2), to leave a strip for the loop numbers above the lanes
export function vxy(a: number, b: number, ox: number, oy: number): [number, number] {
	return [ox + EDGE * a + (EDGE / 2) * b, oy - ROWH * b];
}
export function centre(t: Tri, ox: number, oy: number): [number, number] {
	const c = corners(t).map(([a, b]) => vxy(a, b, ox, oy));
	return [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3];
}

// ---- clusters and rings ---------------------------------------------------------------------------------------------
/** groups of touching notes, in the order of their first note in the list */
export function clusters(hubs: Vx[]): Vx[][] {
	const left = new Map<string, Vx>();
	for (const h of hubs) left.set(vkey(h[0], h[1]), h);
	const out: Vx[][] = [];
	for (const h of hubs) {
		if (!left.has(vkey(h[0], h[1]))) continue;
		const group: Vx[] = [];
		const todo = [h];
		left.delete(vkey(h[0], h[1]));
		while (todo.length) {
			const v = todo.pop()!;
			group.push(v);
			for (const [da, db] of NEAR) {
				const k = vkey(v[0] + da, v[1] + db);
				const w = left.get(k);
				if (w) {
					left.delete(k);
					todo.push(w);
				}
			}
		}
		// keep the order of the list
		group.sort((x, y) => hubs.findIndex((h2) => h2[0] === x[0] && h2[1] === x[1]) - hubs.findIndex((h2) => h2[0] === y[0] && h2[1] === y[1]));
		out.push(group);
	}
	return out;
}

/**
 * The ring: every triangle that holds one or two of the notes, in walking order, around the outside of the group.
 * left = true walks with the notes on the left (counter-clockwise). The ring starts at `start` when it lies on it.
 * Returns [] for an empty group.
 */
export function ringOf(hubs: Vx[], left: boolean, start: Tri | null): Tri[] {
	if (!hubs.length) return [];
	const H = new Set(hubs.map(([a, b]) => vkey(a, b)));
	const isHub = (v: Vx) => H.has(vkey(v[0], v[1]));
	const tris = new Map<string, Tri>();
	for (const [a, b] of hubs)
		for (const t of around(a, b)) {
			const n = corners(t).filter(isHub).length;
			if (n === 1 || n === 2) tris.set(tkey(t), t);
		}
	// neighbours across edges with exactly one note inside: every ring triangle has two
	const next = new Map<string, Tri[]>();
	for (const [k, t] of tris) {
		const c = corners(t);
		const out: Tri[] = [];
		for (let i = 0; i < 3; i++) {
			const e1 = c[(i + 1) % 3];
			const e2 = c[(i + 2) % 3];
			if (isHub(e1) === isHub(e2)) continue;
			const m: Vx = [e1[0] + e2[0] - c[i][0], e1[1] + e2[1] - c[i][1]];
			out.push(triOf([e1, e2, m]));
		}
		next.set(k, out);
	}
	// walk every cycle, keep the one with the largest area (the outside; the others go round holes)
	const seen = new Set<string>();
	let best: Tri[] = [];
	let bestArea = -1;
	for (const [k, t] of tris) {
		if (seen.has(k)) continue;
		const cyc: Tri[] = [t];
		seen.add(k);
		let prev = k;
		let cur = t;
		for (;;) {
			const nb = next.get(tkey(cur))!;
			const n = nb.find((x) => tkey(x) !== prev && (!seen.has(tkey(x)) || tkey(x) === k)) ?? nb[0];
			if (tkey(n) === k) break;
			seen.add(tkey(n));
			cyc.push(n);
			prev = tkey(cur);
			cur = n;
			if (cyc.length > 4000) break;
		}
		const ar = area(cyc);
		if (Math.abs(ar) > bestArea) {
			bestArea = Math.abs(ar);
			best = ar < 0 ? cyc.reverse() : cyc;
		}
	}
	// best is now counter-clockwise (notes on the left)
	if (!left) best.reverse();
	let i0 = start ? best.findIndex((t) => t.a === start.a && t.b === start.b && t.up === start.up) : -1;
	if (i0 < 0) i0 = best.indexOf(defaultStart(best, hubs));
	return best.slice(i0).concat(best.slice(0, i0));
}
/** signed area in screen units with y up (positive = counter-clockwise) */
function area(cyc: Tri[]): number {
	let s = 0;
	for (let i = 0; i < cyc.length; i++) {
		const [x0, y0] = centre(cyc[i], 0, 0);
		const [x1, y1] = centre(cyc[(i + 1) % cyc.length], 0, 0);
		s += x0 * -y1 - x1 * -y0;
	}
	return s / 2;
}
/** the major triad on the first note of the group, else the first triangle that holds it */
export function defaultStart(ring: Tri[], hubs: Vx[]): Tri {
	const [a, b] = hubs[0];
	return ring.find((t) => t.up && t.a === a && t.b === b) ?? ring.find((t) => corners(t).some(([x, y]) => x === a && y === b)) ?? ring[0];
}

/** One flip: which voice moves, from which vertex to which. */
export interface Move {
	voice: number;
	from: Vx;
	to: Vx;
}
export function moveOf(from: Tri, to: Tri, o: Vx = ZERO, tu: Tuning = CHROMATIC): Move {
	const A = corners(from);
	const B = corners(to);
	const out = A.find(([a, b]) => !B.some(([c, d]) => a === c && b === d))!;
	const inn = B.find(([a, b]) => !A.some(([c, d]) => a === c && b === d))!;
	return { voice: voiceOf(inn[0], inn[1], o, tu), from: out, to: inn };
}
/** pitch of each voice (Low, Mid, High) in a triangle, in degrees of the tuning */
export function voicing(t: Tri, o: Vx = ZERO, tu: Tuning = CHROMATIC): number[] {
	const out = [0, 0, 0];
	for (const [a, b] of corners(t)) out[voiceOf(a, b, o, tu)] = pitchOf(a, b, o, tu);
	return out;
}
/** vertex of each voice in a triangle */
export function voiceVx(t: Tri, o: Vx = ZERO, tu: Tuning = CHROMATIC): Vx[] {
	const out: Vx[] = [[0, 0], [0, 0], [0, 0]];
	for (const [a, b] of corners(t)) out[voiceOf(a, b, o, tu)] = [a, b];
	return out;
}
/** the edge two neighbouring triangles share */
export function sharedEdge(p: Tri, q: Tri): Vx[] {
	return corners(p).filter(([a, b]) => corners(q).some(([c, d]) => a === c && b === d));
}

/**
 * Key of a step function (ratchet, accent, length, time) in a ring, relative to the ring's move o, plus the voice.
 * A note in a lane is a voice crossing an edge, so it is keyed by that edge: the two chords it joins, in either order.
 * Walking the other way crosses the same edges with the same voices, so the step functions stay when Turn changes, and
 * they travel with the ring when it moves. Only the voices that do not move on beat 1 (they sound with the strike but
 * cross no edge) are keyed by the strike's chord. `moving` is the voice that crosses the edge into chord i.
 */
export function stepKey(ring: Tri[], i: number, o: Vx, voice: number, moving = voice): string {
	const rel = (t: Tri) => `${t.a - o[0]},${t.b - o[1]}${t.up ? "u" : "d"}`;
	if (voice !== moving) return `${rel(ring[i])}:${voice}`;
	const p = rel(ring[(i - 1 + ring.length) % ring.length]);
	const q = rel(ring[i]);
	return `${p < q ? `${p}|${q}` : `${q}|${p}`}:${voice}`;
}
/** the same key after the ring's origin changes from one move to another (used when loops merge) */
export function rebaseKey(key: string, from: Vx, to: Vx): string {
	const [where, voice] = key.split(":");
	const parts = where.split("|").map((s) => s.replace(/^(-?\d+),(-?\d+)([ud])$/, (_, a, b, u) => `${+a + from[0] - to[0]},${+b + from[1] - to[1]}${u}`));
	parts.sort();
	return `${parts.join("|")}:${voice}`;
}

/** a note can be fenced when its whole loop fits on the paper (rows -1 to 1, a margin of one edge to the sides) */
export const onPaper = (a: number, b: number) => b >= -1 && b <= 1 && Math.abs(EDGE * a + (EDGE / 2) * b) <= 254;
/** steps between two notes on the lattice (1 = neighbours) */
export const hexDist = (p: Vx, q: Vx) => {
	const da = p[0] - q[0];
	const db = p[1] - q[1];
	return (Math.abs(da) + Math.abs(db) + Math.abs(da + db)) / 2;
};
