// Mobile: one pulse per step drops through a hanging tree of tipping beams and reaches exactly one plate.
//
// A beam has n units. It hangs after unit a: the first a pulses of a round go down its left side, then it tips and the
// other b = n - a go down its right side. A beam that gets no pulse keeps its count.
//
// Nothing is simulated: how many pulses a beam has seen before step k is a closed formula (leftOf), so every jump of the
// song position lands on the right place. The beams hang in balance: a x left weight = b x right weight. A side that gets
// few pulses is therefore heavy, and heavy = loud: plate area = weight = energy of one strike.
import type { Check, Core, Ctx, Note, NoteOut } from "../frame/types.ts";
import { clip, degreeToMidi } from "../frame/util.ts";

/** Solid: pulses in a row are one long note. Cut: every pulse strikes. Lead: a silent weight (rest). */
export const SOLID = 0;
export const CUT = 1;
export const LEAD = 2;

export interface Leaf {
	k: 0 | 1 | 2;
	/** scale degree 0..ROWS-1 = height of the plate */
	d: number;
	/** shape: width / height = 2^q. Wide = rings long and softly, tall = short and hard; the area stays */
	q: number;
}
export interface Beam {
	/** units = pulses of one round, 2..8 */
	n: number;
	/** units left of the hook, 1..n-1 */
	a: number;
	/** unit the first pulse of the song lands on, 0..n-1 */
	o: number;
	l: Node;
	r: Node;
}
export type Node = Beam | Leaf;
export interface State {
	root: Beam;
}

export const MAX_LEAVES = 8;
export const MAX_DEPTH = 4;
export const MAX_UNITS = 8;
export const ROWS = 16;
/** Free running starts again after this many bars if the mobile has not met the bar line before */
export const MAX_FREE = 64;
export const QMIN = -2;
export const QMAX = 3;
export const isBeam = (x: Node): x is Beam => (x as Beam).n !== undefined;

export interface CBeam {
	path: string;
	depth: number;
	n: number;
	a: number;
	o: number;
	/** child: beam index >= 0, or ~leaf index */
	l: number;
	r: number;
	/** weight under this hook, whole mobile = 1 */
	w: number;
	/** leaves under this beam: columns c0 .. c1-1 */
	c0: number;
	c1: number;
}
export interface CLeaf {
	path: string;
	depth: number;
	k: 0 | 1 | 2;
	d: number;
	q: number;
	midi: number;
	weight: number;
	/** share of all pulses */
	num: number;
	den: number;
	/** plate in px: height = loudness, width = ring time, area = weight */
	w: number;
	h: number;
	/** loudness 0..1, tallest plate = 1, at most 9 dB apart */
	amp: number;
	/** ring time as a factor of the Ring parameter */
	ring: number;
	/** the parent beam's units, and the arm this plate hangs on (units) */
	n: number;
	arm: number;
}
export interface Compiled {
	beams: CBeam[];
	leaves: CLeaf[];
	/** steps until the whole mobile is back where it began */
	period: number;
	bar: number;
	/** restart every .. steps, 0 = free */
	restart: number;
	grid: number;
	// scratch, filled by locate()
	pb: Int32Array;
	pr: Int32Array;
	pn: number;
	/** round number of the last beam on the way (how often it has come round) */
	round: number;
	move: number;
	/** the heaviest plate: it keeps its note when the others walk */
	anchor: number;
}

// ---- the rule ---------------------------------------------------------------------------------------------------
/** How many of the first m pulses (counted from unit 0) go down the left side. */
export function leftOf(m: number, n: number, a: number): number {
	const q = Math.floor(m / n);
	const r = m - q * n;
	return q * a + (r < a ? r : a);
}
/** The leaf that gets step k. Fills c.pb (beams on the way), c.pr (unit on each) and c.pn (how many). */
export function locate(c: Compiled, k: number): number {
	let m = c.restart > 0 ? k % c.restart : k;
	let i = 0;
	c.pn = 0;
	for (;;) {
		const b = c.beams[i];
		const t = m + b.o;
		const u = t - Math.floor(t / b.n) * b.n;
		c.pb[c.pn] = i;
		c.pr[c.pn++] = u;
		c.round = Math.floor(t / b.n);
		const left = leftOf(t, b.n, b.a) - leftOf(b.o, b.n, b.a);
		const next = u < b.a ? b.l : b.r;
		m = u < b.a ? left : m - left;
		if (next < 0) return ~next;
		i = next;
	}
}
/** For every beam the unit its current (or next) pulse lands on at step k, also for beams that wait; and its round number. */
export function units(c: Compiled, k: number, out: Int32Array, rounds?: Int32Array): void {
	const go = (i: number, m: number) => {
		const b = c.beams[i];
		const t = m + b.o;
		out[i] = t - Math.floor(t / b.n) * b.n;
		if (rounds) rounds[i] = Math.floor(t / b.n);
		const left = leftOf(t, b.n, b.a) - leftOf(b.o, b.n, b.a);
		if (b.l >= 0) go(b.l, left);
		if (b.r >= 0) go(b.r, m - left);
	};
	go(0, c.restart > 0 ? k % c.restart : k);
}

/** Move. Plates: every time its beam has come round, a plate takes the next of these scale steps; the heaviest plate stays. Bars: all plates, one per bar. */
export const WALK = [0, 1, 2, 1];
export const BARWALK = [0, 3, 2, 1];
export const MOVES = ["Off", "Plates", "Bars"];
/** how many scale steps leaf i is above its own degree at step k, when its beam is in this round */
export function walkOf(c: Compiled, i: number, k: number, round: number): number {
	if (c.move === 1) return i === c.anchor ? 0 : WALK[round & 3];
	if (c.move === 2) return BARWALK[Math.floor((c.restart > 0 ? k % c.restart : k) / c.bar) & 3];
	return 0;
}

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x);
const lcm = (x: number, y: number): number => (x / gcd(x, y)) * y;

// ---- gestures: pure edits, each keeps the rule -----------------------------------------------------------------------
export function at(s: State, path: string): Node {
	let x: Node = s.root;
	for (const ch of path) x = ch === "l" ? (x as Beam).l : (x as Beam).r;
	return x;
}
function put(s: State, path: string, x: Node): void {
	if (!path) return;
	const p = at(s, path.slice(0, -1)) as Beam;
	if (path[path.length - 1] === "l") p.l = x;
	else p.r = x;
}
export const countLeaves = (x: Node): number => (isBeam(x) ? countLeaves(x.l) + countLeaves(x.r) : 1);
export const depthOf = (x: Node): number => (isBeam(x) ? 1 + Math.max(depthOf(x.l), depthOf(x.r)) : 0);

/** Slide the hook along the beam: how many pulses go left. */
export function setHook(s: State, path: string, a: number): void {
	const b = at(s, path) as Beam;
	b.a = clip(Math.round(a), 1, b.n - 1);
}
/** Number of units; the hook keeps its relative place. */
export function setUnits(s: State, path: string, n: number): void {
	const b = at(s, path) as Beam;
	const m = clip(Math.round(n), 2, MAX_UNITS);
	b.a = clip(Math.round((b.a * m) / b.n), 1, m - 1);
	b.o = b.o % m;
	b.n = m;
}
/** Unit on which the beam starts. */
export function setStart(s: State, path: string, o: number): void {
	const b = at(s, path) as Beam;
	b.o = ((Math.round(o) % b.n) + b.n) % b.n;
}
export function setDegree(s: State, path: string, d: number): void {
	(at(s, path) as Leaf).d = clip(Math.round(d), 0, ROWS - 1);
}
export function setShape(s: State, path: string, q: number): void {
	(at(s, path) as Leaf).q = clip(Math.round(q), QMIN, QMAX);
}
export function setKind(s: State, path: string, k: 0 | 1 | 2): void {
	(at(s, path) as Leaf).k = k;
}
export const canSplit = (s: State, path: string): boolean => !isBeam(at(s, path)) && path.length < MAX_DEPTH && countLeaves(s.root) < MAX_LEAVES;
/** Hang a beam on a leaf: one voice becomes two that take turns. */
export function split(s: State, path: string): void {
	if (!canSplit(s, path)) return;
	const f = at(s, path) as Leaf;
	const up = f.d + 2 < ROWS ? f.d + 2 : f.d - 2;
	put(s, path, { n: 2, a: 1, o: 0, l: { ...f }, r: { k: f.k === LEAD ? SOLID : f.k, d: up, q: f.q } });
}
/** Take a beam off; its first plate takes its place. The top beam stays. */
export function unhook(s: State, path: string): void {
	const b = at(s, path);
	if (!path || !isBeam(b)) return;
	let x: Node = b;
	let lead: Leaf | null = null;
	while (isBeam(x)) x = x.l;
	lead = x;
	put(s, path, { ...lead });
}
/** May these two branches change places? Neither may hang in the other, and nothing may get too deep. */
export function canSwap(s: State, p: string, q: string): boolean {
	if (!p || !q || p === q || p.startsWith(q) || q.startsWith(p)) return false;
	return q.length + depthOf(at(s, p)) <= MAX_DEPTH && p.length + depthOf(at(s, q)) <= MAX_DEPTH;
}
export function swap(s: State, p: string, q: string): void {
	if (!canSwap(s, p, q)) return;
	const x = at(s, p);
	const y = at(s, q);
	put(s, p, y);
	put(s, q, x);
}
/** Turn a branch over: left and right change sides (and so do the arms). */
export function mirror(s: State, path: string): void {
	const b = at(s, path);
	if (!isBeam(b)) return;
	const l = b.l;
	b.l = b.r;
	b.r = l;
	b.a = b.n - b.a;
}

// ---- compile ---------------------------------------------------------------------------------------------------------
const GRIDS = [0.5, 1 / 3, 0.25, 1 / 6, 0.125];
/** px: side of one square plate that carries all the weight */
const SIDE = 48;
/** quietest plate against the loudest, dB */
const RANGE = 9;

function nearestHeld(midi: number, held: number[]): number {
	let best = midi;
	let dist = 1e9;
	for (const h of held)
		for (let o = -10; o <= 10; o++) {
			const m = h + 12 * o;
			const e = Math.abs(m - midi);
			if (e < dist) {
				dist = e;
				best = m;
			}
		}
	return best;
}

export function compileState(s: State, x: Ctx): Compiled {
	const beams: CBeam[] = [];
	const leaves: CLeaf[] = [];
	const walk = (nd: Node, path: string, w: number, num: number, den: number, n: number, arm: number): { ref: number; period: number } => {
		if (!isBeam(nd)) {
			const g = gcd(num, den);
			leaves.push({ path, depth: path.length, k: nd.k, d: nd.d, q: nd.q, midi: 0, weight: w, num: num / g, den: den / g, w: 5, h: 3, amp: 0, ring: 1, n, arm });
			return { ref: ~(leaves.length - 1), period: 1 };
		}
		const i = beams.length;
		const b: CBeam = { path, depth: path.length, n: nd.n, a: nd.a, o: nd.o, l: 0, r: 0, w, c0: leaves.length, c1: 0 };
		beams.push(b);
		const bb = nd.n - nd.a;
		// balance: a * left = b * right
		const L = walk(nd.l, path + "l", (w * bb) / nd.n, num * nd.a, den * nd.n, nd.n, nd.a);
		const R = walk(nd.r, path + "r", (w * nd.a) / nd.n, num * bb, den * nd.n, nd.n, bb);
		b.l = L.ref;
		b.r = R.ref;
		b.c1 = leaves.length;
		return { ref: i, period: nd.n * lcm(L.period / gcd(L.period, nd.a), R.period / gcd(R.period, bb)) };
	};
	let period = walk(s.root, "", 1, 1, 1, 0, 0).period;
	const { p, host } = x;
	let area = 0;
	for (const f of leaves) if (f.k !== LEAD) area += Math.pow(f.weight, p.weight);
	let tall = 0;
	for (const f of leaves) {
		const m = degreeToMidi(f.d, p.octave, host);
		f.midi = host.held.length ? nearestHeld(m, host.held) : m;
		if (f.k === LEAD) continue;
		const side = clip(SIDE * Math.sqrt(Math.pow(f.weight, p.weight) / area), 6, 32);
		f.w = clip(Math.round(side * Math.pow(2, f.q / 2)), 5, 96) | 1;
		f.h = clip(Math.round(side * Math.pow(2, -f.q / 2)), 4, 30);
		f.ring = (f.w + 8) / 40;
		tall = Math.max(tall, f.h);
	}
	// height = loudness, on a scale of RANGE decibels
	for (const f of leaves) f.amp = f.k === LEAD ? 0 : Math.pow(10, (-RANGE * (1 - f.h / tall)) / 20);
	// with Move on, every beam that carries plates needs four rounds
	if (p.move === 1) {
		let more = 1;
		for (const b of beams) {
			if (b.l >= 0 && b.r >= 0) continue;
			const f = leaves[b.c0 < b.c1 ? (b.l < 0 ? ~b.l : ~b.r) : 0];
			// rounds of this beam in one period = share of its pulses / n
			const pulses = (period * f.num) / f.den / f.arm;
			more = lcm(more, 4 / gcd(4, Math.round(pulses)));
		}
		period *= more;
	}
	let anchor = 0;
	for (let i = 1; i < leaves.length; i++) if (leaves[i].k !== LEAD && (leaves[anchor].k === LEAD || leaves[i].weight > leaves[anchor].weight + 1e-9)) anchor = i;
	const grid = GRIDS[p.grid];
	const bar = Math.round(4 / grid);
	// Free: the mobile turns on until it meets the bar line again, at most 64 bars
	const whole = lcm(period, bar);
	const restart = p.form > 0 ? p.form * bar : whole > MAX_FREE * bar ? MAX_FREE * bar : 0;
	return { beams, leaves, period, bar, restart, grid, pb: new Int32Array(MAX_DEPTH + 1), pr: new Int32Array(MAX_DEPTH + 1), pn: 0, round: 0, move: p.move, anchor };
}

/** dB of one strike from the place on the arms: Swell > 0 grows towards the tip, < 0 starts strong. */
function swellDb(c: Compiled, amount: number): number {
	let sum = 0;
	for (let i = 0; i < c.pn; i++) {
		const b = c.beams[c.pb[i]];
		const u = c.pr[i];
		const arm = u < b.a ? b.a : b.n - b.a;
		const v = u < b.a ? u : u - b.a;
		if (arm > 1) sum += amount >= 0 ? 1 - v / (arm - 1) : v / (arm - 1);
	}
	return (-Math.abs(amount) * 9 * sum) / c.pn;
}

/** Does step k start a note? (a lead never does, a solid plate only when the pulse arrives) */
export function strikes(c: Compiled, k: number): boolean {
	const i = locate(c, k);
	const f = c.leaves[i];
	if (f.k === LEAD) return false;
	if (f.k === CUT || k === 0 || (c.restart > 0 && k % c.restart === 0)) return true;
	return locate(c, k - 1) !== i;
}
function step(c: Compiled, k: number, emit: (n: NoteOut) => void, x: Ctx): void {
	if (!strikes(c, k)) return;
	const i = locate(c, k);
	const f = c.leaves[i];
	const db = swellDb(c, x.p.swell);
	const degree = f.d + walkOf(c, i, k, c.round);
	let run = 1;
	if (f.k === SOLID) while (run < 64 && !(c.restart > 0 && (k + run) % c.restart === 0) && locate(c, k + run) === i) run++;
	// One Voice: the note ends when the next one starts, also across rests
	let len = run;
	if (x.p.one > 0.5) while (len < 64 && !strikes(c, k + len)) len++;
	const vel = clip(f.amp * Math.pow(10, db / 20), 0.03, 1);
	const pan = c.leaves.length > 1 ? (2 * i) / (c.leaves.length - 1) - 1 : 0;
	const note: NoteOut = { voice: i, degree, octave: x.p.octave, len: len * c.grid, vel, x: [f.n, f.arm / f.n, f.ring, pan, run / len, x.p.one] };
	if (x.host.held.length) note.midi = nearestHeld(degreeToMidi(degree, x.p.octave, x.host), x.host.held);
	emit(note);
}

// ---- the same rule as a machine with counters; only for check() and the tests -------------------------------------------
export class Machine {
	count: number[];
	c: Compiled;
	constructor(c: Compiled) {
		this.c = c;
		this.count = c.beams.map((b) => b.o);
	}
	pulse(): number {
		let i = 0;
		for (;;) {
			const b = this.c.beams[i];
			const u = this.count[i];
			this.count[i] = (u + 1) % b.n;
			const next = u < b.a ? b.l : b.r;
			if (next < 0) return ~next;
			i = next;
		}
	}
}

function check(notes: Note[], c: Compiled, x: Ctx): Check[] {
	const steps = Math.min(4096, Math.round(core.loop(c, x) / c.grid));
	const got = new Array(c.leaves.length).fill(0);
	let same = 0;
	let m = new Machine(c);
	for (let k = 0; k < steps; k++) {
		if (c.restart > 0 && k % c.restart === 0) m = new Machine(c);
		const i = locate(c, k);
		got[i]++;
		if (i === m.pulse()) same++;
	}
	const seen = new Set<number>();
	let twice = 0;
	let rung = 0;
	for (const n of notes) {
		if (seen.has(n.step)) twice++;
		seen.add(n.step);
		const f = c.leaves[locate(c, n.step)];
		if (locate(c, n.step) !== n.voice || f.k === LEAD) rung++;
	}
	let off = 0;
	const wOf = (r: number) => (r < 0 ? c.leaves[~r].weight : c.beams[r].w);
	for (const b of c.beams) if (Math.abs(b.a * wOf(b.l) - (b.n - b.a) * wOf(b.r)) > 1e-12) off++;
	return [
		{ rule: "one plate per pulse", ok: same === steps && twice === 0 && rung === 0, detail: `${same} of ${steps} pulses agree with the tipping beams, ${twice} steps with two notes` },
		{ rule: "every beam in balance", ok: off === 0, detail: `${c.beams.length - off} of ${c.beams.length} beams` },
	];
}

import { scenes } from "./scenes.ts";

export const core: Core<State, Compiled> = {
	voices: MAX_LEAVES,
	host: { bpm: 116, root: 2, scaleName: "Minor Pentatonic" },
	params: [
		{ id: "grid", name: "Grid", labels: ["1/8", "1/8T", "1/16", "1/16T", "1/32"], def: 2, info: "One pulse drops into the mobile on every step of this length." },
		{ id: "form", name: "Form", min: 0, max: 16, int: true, def: 16, fmt: (v) => (v ? v + (v > 1 ? " bars" : " bar") : "Free"), info: "Length of the form. After it every beam goes back to its first unit. Free: the mobile turns on against the bar, up to 64 bars." },
		{ id: "move", name: "Move", labels: MOVES, def: 0, info: "Plates: each time its beam has come round, a plate goes to the next of 0, +1, +2, +1 scale steps; the heaviest plate stays. Bars: all plates move, 0, +3, +2, +1, one per bar. Off: every plate keeps its note." },
		{ id: "one", name: "One Voice", labels: ["Off", "On"], def: 1, info: "On: each note ends when the next one starts. Off: plates ring on after the pulse has left." },
		{ id: "octave", name: "Octave", min: -1, max: 1, def: 0, unit: "oct", info: "Moves the whole mobile by octaves." },
		{ id: "ring", name: "Ring", min: 60, max: 4000, exp: 3, def: 900, unit: "ms", info: "How long a plate rings. The width of a plate is its own share: wide plates ring longer." },
		{ id: "mallet", name: "Mallet", min: 0, max: 1, def: 0.45, unit: "%", info: "Soft mallet: round and dark. Hard mallet: bright, with a click of contact." },
		{ id: "weight", name: "Weight", min: 0, max: 1, def: 0.5, unit: "%", info: "How much the balance counts. 100 %: plates are as heavy as the beams need. 0 %: all plates have the same weight." },
		{ id: "swell", name: "Swell", min: -1, max: 1, def: 0.35, unit: "%", info: "Above zero the strikes grow as a beam gets steeper. Below zero the first strike after a tip is the strongest." },
		{ id: "level", name: "Level", min: -30, max: 6, def: 0, unit: "dB", info: "Output level." },
	],
	init: () => structuredClone(scenes.Breath.state) as State,
	compile: compileState,
	grid: (c) => c.grid,
	loop(c) {
		if (c.restart) return c.restart * c.grid;
		return lcm(c.period, c.bar) * c.grid;
	},
	step,
	check,
	scenes,
};
/** Bars until the mobile and the bar line meet again (free running). */
export const barsToMeet = (c: Compiled): number => lcm(c.period, c.bar) / c.bar;
