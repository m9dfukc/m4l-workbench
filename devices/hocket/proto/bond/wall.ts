// Bond: a wall of bricks on a cylinder. The wall itself: laying, breaking the joint, weight, laps, pitch.
//
//   course (row) = voice, left to right = time, joint = note start, brick = note.
//   The rule: no joint may sit above another joint of the checked courses.
//   The state holds the WISHED joints. `layWall` works upward from the ground and moves every joint that would
//   break the rule to the nearest legal step, so a wall is always legal and an edit never destroys a wish.
import type { Host } from "../frame/types.ts";
import { degreeToMidi, wrap } from "../frame/util.ts";

/** steps in one turn of the tower (4 bars of 1/16) */
export const W = 64;
/** turns in the piece */
export const TURNS = 4;
export const STEPS = W * TURNS;
export const COURSES = 7;
/** shortest brick in steps */
export const MIN = 3;
/** sky has one height per quarter turn column: 4 steps */
export const COL = 4;
export const SKY = STEPS / COL; // 64
/** ground has one level per bar: 16 steps */
export const BAR = 16;
export const BARS = STEPS / BAR; // 16
export const PARTIALS = 16;
/** no note leaves this range: it comes back by octaves */
export const LOW = 35;
export const HIGH = 91;
export const GAUGE_MIN = 4;
export const GAUGE_MAX = 16;

/** Real bonds, as one course of the wall face: S = stretcher (whole brick), H = header (half), s / h = left out (a hole). */
export const BONDS: { name: string; pat: string; text: string }[] = [
	{ name: "Stretcher", pat: "S", text: "Only whole bricks." },
	{ name: "Header", pat: "H", text: "Only half bricks: twice the notes, an octave higher." },
	{ name: "Flemish", pat: "SH", text: "Whole, half, whole, half." },
	{ name: "Monk", pat: "SSH", text: "Two whole bricks, then a half." },
	{ name: "Sussex", pat: "SSSH", text: "Three whole bricks, then a half." },
	{ name: "Honeycomb", pat: "Sh", text: "Whole bricks with a half-brick hole between them." },
	{ name: "Rat-trap", pat: "sH", text: "Half bricks with a whole-brick hole between them." },
];
/** joints set by hand */
export const RUBBLE = BONDS.length;
export const bondName = (b: number) => (b === RUBBLE ? "Rubble" : BONDS[b].name);

/** A joint and the brick to its right. out = the brick is pulled out. */
export interface Joint {
	x: number;
	out: boolean;
}
export interface Course {
	bond: number;
	/** length of a whole brick in steps */
	gauge: number;
	/** where the bond starts, 0 .. W-1 */
	shift: number;
	/** scale degree of a whole brick (0 = the root near C2) */
	root: number;
	/** the wished joints, any order */
	joints: Joint[];
}
export interface State {
	/** bottom first */
	courses: Course[];
	/** number of standing courses, one value per 4 steps */
	sky: number[];
	/** number of courses missing from the bottom (an opening), one value per 4 steps */
	gate: number[];
	/** scale degrees up or down, one value per bar */
	ground: number[];
}

/** One brick of the wall (one turn). */
export interface Brick {
	c: number;
	/** index of its left joint in State.courses[c].joints */
	j: number;
	x: number;
	len: number;
	out: boolean;
	/** wished position of the left joint */
	wish: number;
}
/** One brick in one turn: what it plays. */
export interface Event {
	brick: Brick;
	turn: number;
	/** absolute start step, 0 .. STEPS-1 */
	at: number;
	stands: boolean;
	/** brick areas resting on it, its own included (length x courses) */
	load: number;
	/** load per step of its length: 1 = only itself, 7 = the whole wall */
	press: number;
	/** joints above that press on it, as a share of its length (0..1) */
	laps: number[];
	degree: number;
	vel: number;
	amps: number[];
}
export interface Compiled {
	/** bricks per course, sorted by x, one turn */
	wall: Brick[][];
	/** events per course for all turns, sorted by start */
	ev: Event[][];
	/** events that sound, by step */
	table: Event[][];
	/** wished joints without room, per course */
	lost: number[];
	depth: number;
	len: number;
}

// ---- laying a bond ---------------------------------------------------------------------------------------------
export function layBond(bond: number, gauge: number, shift: number): Joint[] {
	const pat = BONDS[bond].pat;
	const half = Math.max(MIN, Math.round(gauge / 2));
	const out: Joint[] = [];
	for (let x = 0, i = 0; x < W; i++) {
		const ch = pat[i % pat.length];
		const len = ch === "S" || ch === "s" ? gauge : half;
		// a closer shorter than the shortest brick joins the brick before it
		if (x > 0 && W - x < MIN) break;
		out.push({ x: wrap(x + shift, W), out: ch === "s" || ch === "h" });
		x += len;
	}
	return out;
}
export function course(bond: number, gauge: number, shift: number, root: number, pull: number[] = []): Course {
	const joints = layBond(bond, gauge, shift);
	for (const i of pull) if (joints[i]) joints[i].out = true;
	return { bond, gauge, shift: wrap(shift, W), root, joints };
}
export function rubble(xs: number[], gauge: number, root: number, pull: number[] = []): Course {
	return { bond: RUBBLE, gauge, shift: 0, root, joints: xs.map((x, i) => ({ x: wrap(x, W), out: pull.indexOf(i) >= 0 })) };
}

/** A whole wall as a bricklayer would draw it: bond and shift for each course, bottom first. These are the textbook bonds. */
export const WALLS: { name: string; bond: (c: number) => number; shift: (c: number, g: number) => number }[] = [
	{ name: "Stretcher", bond: () => 0, shift: (c, g) => (c % 2) * Math.round(g / 2) },
	{ name: "Raking", bond: () => 0, shift: (c, g) => c * Math.round(g / 3) },
	{ name: "English", bond: (c) => c % 2, shift: (c, g) => (c % 2) * Math.round(g / 4) },
	{ name: "English cross", bond: (c) => c % 2, shift: (c, g) => (c % 2 ? Math.round(g / 4) : ((c >> 1) % 2) * Math.round(g / 2)) },
	{ name: "Flemish", bond: () => 2, shift: (c, g) => (c % 2) * Math.round(g * 0.75) },
	{ name: "Monk", bond: () => 3, shift: (c, g) => (c % 2) * Math.round(g * 1.25) },
	{ name: "Sussex", bond: () => 4, shift: (c, g) => (c % 2) * Math.round(g * 1.75) },
	{ name: "Rat-trap", bond: () => 6, shift: (c, g) => (c % 2) * Math.round(g * 0.75) },
];
export function layAll(s: State, w: number, gauge: number): void {
	s.courses.forEach((q, c) => {
		q.bond = WALLS[w].bond(c);
		q.gauge = gauge;
		q.shift = wrap(WALLS[w].shift(c, gauge), W);
		q.joints = layBond(q.bond, gauge, q.shift);
	});
}
/** Move a course around the tower. */
export function shiftCourse(q: Course, d: number): void {
	q.shift = wrap(q.shift + d, W);
	for (const j of q.joints) j.x = wrap(j.x + d, W);
}
/** Lay a course again from its bond and gauge. */
export function relay(q: Course): void {
	if (q.bond !== RUBBLE) q.joints = layBond(q.bond, q.gauge, q.shift);
}

const dist = (a: number, b: number) => {
	const d = wrap(a - b, W);
	return Math.min(d, W - d);
};

/**
 * Work upward from the ground. Joints that are legal stay where they were wished; every other joint goes to the
 * nearest legal step (shorter first). A joint without any legal step near it is left out: two bricks become one.
 */
export function layWall(courses: Course[], depth: number): { wall: Brick[][]; lost: number[] } {
	const wall: Brick[][] = [];
	const lost: number[] = [];
	const xs: number[][] = [];
	for (let c = 0; c < courses.length; c++) {
		const taken = new Uint8Array(W);
		for (let b = Math.max(0, c - depth); b < c; b++) for (const x of xs[b]) taken[x] = 1;
		const wishes = courses[c].joints.map((q, j) => ({ j, x: wrap(Math.round(q.x), W), out: q.out })).sort((a, b) => a.x - b.x || a.j - b.j);
		const put: { x: number; j: number; out: boolean; wish: number }[] = [];
		const free = (x: number) => !taken[x] && put.every((p) => dist(p.x, x) >= MIN);
		const late = wishes.filter((q) => {
			if (!free(q.x)) return true;
			put.push({ x: q.x, j: q.j, out: q.out, wish: q.x });
			return false;
		});
		let gone = 0;
		for (const q of late) {
			let at = -1;
			for (let d = 1; d <= 6 && at < 0; d++) {
				if (free(wrap(q.x - d, W))) at = wrap(q.x - d, W);
				else if (free(wrap(q.x + d, W))) at = wrap(q.x + d, W);
			}
			if (at < 0) gone++;
			else put.push({ x: at, j: q.j, out: q.out, wish: q.x });
		}
		put.sort((a, b) => a.x - b.x);
		wall.push(put.map((p, i) => ({ c, j: p.j, x: p.x, out: p.out, wish: p.wish, len: put.length > 1 ? wrap(put[(i + 1) % put.length].x - p.x, W) : W })));
		xs.push(put.map((p) => p.x));
		lost.push(gone);
	}
	return { wall, lost };
}

// ---- pitch -----------------------------------------------------------------------------------------------------
/** Scale degree nearest to a pitch (lower one on a tie). */
export function nearestDegree(midi: number, host: Host): number {
	const n = host.scale.length;
	let d = Math.floor(((midi - 48 - host.root) / 12) * n) - n;
	let best = d;
	let err = 1e9;
	for (const end = d + 3 * n; d < end; d++) {
		const e = Math.abs(degreeToMidi(d, 0, host) - midi);
		if (e < err - 1e-9) {
			err = e;
			best = d;
		}
	}
	return best;
}
/** Back into LOW .. HIGH by octaves (no rumble, no squeak). */
export function fold(d: number, host: Host): number {
	const n = host.scale.length;
	while (degreeToMidi(d, 0, host) < LOW) d += n;
	while (degreeToMidi(d, 0, host) > HIGH) d -= n;
	return d;
}
/** Degree of a brick. A whole brick plays the course's note; shorter = higher. */
export function brickDegree(len: number, gauge: number, base: number, mode: number, host: Host): number {
	// Off: the course's note. Step: one scale step per grid step. String: half the length = one octave.
	const d = mode === 0 ? base : mode === 1 ? base + gauge - len : nearestDegree(degreeToMidi(base, 0, host) + 12 * Math.log2(gauge / len), host);
	return fold(d, host);
}

/** How many steps of a brick sound: a share of its length, at least one step. The rest of the brick is silent. */
export const soundSteps = (len: number, ring: number) => Math.max(1, Math.min(len, len * ring));

// ---- weight and lap --------------------------------------------------------------------------------------------
/** Level of partial n for a bar struck at the given laps: sum sin(n pi lap), with its sign. No lap = almost only the fundamental. */
export function lapAmps(laps: number[]): number[] {
	const a: number[] = [];
	for (let n = 1; n <= PARTIALS; n++) {
		let s = 0;
		for (const l of laps) s += Math.sin(n * Math.PI * l);
		a.push(laps.length ? s : n === 1 ? 1 : n === 2 ? 0.12 : 0);
	}
	let max = 1e-6;
	for (const v of a) max = Math.max(max, Math.abs(v));
	return a.map((v) => v / max);
}

export function weigh(wall: Brick[][], s: State, cap: number): Event[][] {
	const ev: Event[][] = wall.map((row) => {
		const list: Event[] = [];
		for (let t = 0; t < TURNS; t++)
			for (const b of row) {
				const at = t * W + b.x;
				// a brick stands when its middle is under the skyline and above the opening
				const q = Math.floor(wrap(at + b.len / 2, STEPS) / COL);
				list.push({ brick: b, turn: t, at, press: 0, stands: !b.out && b.c < Math.min(cap, s.sky[q] ?? 0) && b.c >= (s.gate[q] ?? 0), load: 0, laps: [], degree: 0, vel: 0, amps: [] });
			}
		return list;
	});
	// from the top down: each brick passes its load to what stands under it
	for (let c = ev.length - 1; c >= 0; c--) {
		const row = ev[c];
		for (const e of row) if (e.stands) e.load += e.brick.len;
		if (c === 0) continue;
		const below = ev[c - 1];
		for (const e of row) {
			if (!e.stands) continue;
			const a0 = e.at;
			const a1 = e.at + e.brick.len;
			let sum = 0;
			const hit: [Event, number][] = [];
			for (const b of below) {
				if (!b.stands) continue;
				for (const o of [-STEPS, 0, STEPS]) {
					const lap = Math.min(a1, b.at + o + b.brick.len) - Math.max(a0, b.at + o);
					if (lap > 0) {
						hit.push([b, lap]);
						sum += lap;
					}
				}
			}
			if (sum === 0) {
				// nothing under it: the mortar carries it over to the next brick on each side
				let l: Event | null = null;
				let r: Event | null = null;
				let dl = 1e9;
				let dr = 1e9;
				for (const b of below) {
					if (!b.stands) continue;
					const left = wrap(a0 - (b.at + b.brick.len), STEPS);
					const right = wrap(b.at - a1, STEPS);
					if (left < dl) {
						dl = left;
						l = b;
					}
					if (right < dr) {
						dr = right;
						r = b;
					}
				}
				if (l) hit.push([l, 1]);
				if (r) hit.push([r, 1]);
				sum = hit.length;
			}
			for (const [b, lap] of hit) b.load += (e.load * lap) / sum;
		}
	}
	for (const row of ev) for (const e of row) e.press = e.load / e.brick.len;
	// the joints above that press on a brick: at least one of the two bricks at the joint stands
	for (let c = 0; c + 1 < ev.length; c++) {
		const up = ev[c + 1];
		for (const e of ev[c]) {
			if (!e.stands) continue;
			for (let i = 0; i < up.length; i++) {
				const left = up[(i + up.length - 1) % up.length];
				if (!up[i].stands && !left.stands) continue;
				const d = wrap(up[i].at - e.at, STEPS);
				if (d > 0 && d < e.brick.len) e.laps.push(d / e.brick.len);
			}
			e.laps.sort((a, b) => a - b);
		}
	}
	return ev;
}
