// Riffle: a line decides, note by note, whether the next card is dealt from above (right hand) or from below (left hand).
// Every bar starts again at its own place: a tune note (the bar's "start") and a synth (the next one in turn). Inside a bar,
// the cards dealt are always one block without a gap, so the first N turns of a bar are N different synths and the first
// M turns are M different notes of the tune. Nothing the player draws can break that, and an edit can only reach the end of
// its bar.
// core_model: the pattern. A copy of devices/hocket/proto/riffle/core.ts without its check(); js/test/core.test.ts plays both
// and compares every note. No Max globals.
import { degreeToMidi, type Ctx, type Emit, type Host, type ParamDef, type Scene } from "./util_model.ts";

export interface Line {
	/** one character per step: "/" right hand, "\\" left hand, "-" rest */
	steps: string;
	/** scale degrees added to the tune while this line plays */
	shift: number;
	/** per bar of this line: the tune note the bar starts with */
	starts: number[];
}
export interface State {
	/** A, B, C, D */
	lines: Line[];
	/** order of the lines, e.g. "AABA" */
	form: string;
	/** the tune: scale degree 0..15 per note, -1 = silent note (a silent turn) */
	deck: number[];
	/** octave per synth (in the device: set on the port) */
	oct: number[];
	/** 1 = muted */
	mute: number[];
	/** which stand-in synth plays each voice (in the device: the track the port sits on) */
	syn: number[];
}
export interface Part {
	line: number;
	/** first step inside the form */
	at: number;
	len: number;
	shift: number;
	/** bars before this part, inside the form */
	bar0: number;
	bars: number;
	t: Int8Array;
	/** notes of each hand since the start of the bar, before step i */
	u: Int16Array;
	d: Int16Array;
	starts: number[];
}
export interface Compiled {
	parts: Part[];
	/** steps of the whole form, steps per bar, bars of the whole form */
	F: number;
	B: number;
	Bars: number;
	/** how many synths the opening synth moves on from one bar to the next */
	rot: number;
	N: number;
	M: number;
	/** passes until everything repeats */
	passes: number;
	deck: number[];
	oct: number[];
	mute: number[];
	syn: number[];
	/** the port of the prototype keeps the cards of one loop (score_model.ts): card of step k = cards[k + back] */
	cards?: (Card | null)[];
	back?: number;
}
/** The cards really dealt in this bar (edits while it plays, playing by hand). A new bar starts clean. */
export interface Memory {
	/** -1 = not started */
	k: number;
	u: number;
	d: number;
	/** hand of the last note (for "both keys held" = the hands take turns) */
	hand: number;
}

/** what the face shows: scale degrees LOW..TOP, 16 rows */
export const LOW = -3;
export const TOP = 12;
export const MAXSTEPS = 32;
export const LINES = "ABCD";
export const GRIDS = [0.5, 1 / 3, 0.25, 1 / 6, 0.125];
export const LENS = [0.25, 0.5, 1, 2, 3, 4, 6, 8, -1, -2]; // -1 = until the other hand plays, -2 = as long as possible
const LEN_LABELS = ["1/4", "1/2", "1", "2", "3", "4", "6", "8", "Other", "Long"];

export const md = (a: number, b: number) => ((a % b) + b) % b;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
export function typesOf(steps: string): Int8Array {
	const t = new Int8Array(steps.length);
	for (let i = 0; i < t.length; i++) t[i] = steps[i] === "/" ? 1 : steps[i] === "\\" ? -1 : 0;
	return t;
}
export const stepsOf = (t: ArrayLike<number>) => Array.from(t, (x) => (x > 0 ? "/" : x < 0 ? "\\" : "-")).join("");
export const heightsOf = (t: ArrayLike<number>): number[] => {
	const h = [0];
	for (let i = 0; i < t.length; i++) h.push(h[i] + t[i]);
	return h;
};
export const typesFrom = (h: ArrayLike<number>): Int8Array => {
	const t = new Int8Array(h.length - 1);
	for (let i = 0; i < t.length; i++) t[i] = Math.sign(h[i + 1] - h[i]);
	return t;
};

// ---- gestures (pure; the face only calls these)
/** Comb: the line goes through height y at step boundary i and stays as it was as far as 45 degrees allow. */
export function comb(h: number[], i: number, y: number): number[] {
	return h.map((v, k) => Math.max(y - Math.abs(k - i), Math.min(y + Math.abs(k - i), v)));
}
/** Flip the corner at boundary i: the two neighbouring steps swap places. Everything else keeps its card. */
export function flip(steps: string, i: number): string {
	if (i < 1 || i >= steps.length) return steps;
	return steps.slice(0, i - 1) + steps[i] + steps[i - 1] + steps.slice(i + 1);
}
export function put(steps: string, i: number, ch: string): string {
	return i < 0 || i >= steps.length ? steps : steps.slice(0, i) + ch + steps.slice(i + 1);
}
/** Change the length: longer = the line is repeated, shorter = it is cut. */
export function resize(steps: string, n: number): string {
	let s = steps;
	while (s.length < n) s += steps;
	return s.slice(0, n);
}
// ---- the pattern at step k: a pure function of k (so loops, jumps and several ports agree without talking)
export interface At {
	part: Part;
	/** form pass */
	pass: number;
	/** step inside the part, bar inside the part, step inside the bar */
	i: number;
	sec: number;
	si: number;
	/** bars since step 0: names the bar */
	bar: number;
	/** -1, 0, 1 */
	t: number;
	/** cards dealt by each hand before this step, since the start of the bar */
	u: number;
	d: number;
}
export function at(c: Compiled, k: number): At {
	const pass = Math.floor(k / c.F);
	const r = k - pass * c.F;
	let part = c.parts[0];
	for (const p of c.parts) if (r >= p.at) part = p;
	const i = r - part.at;
	const sec = Math.floor(i / c.B);
	return { part, pass, i, sec, si: i - sec * c.B, bar: pass * c.Bars + part.bar0 + sec, t: part.t[i], u: part.u[i], d: part.d[i] };
}
export interface Card {
	k: number;
	/** 1 right, -1 left */
	hand: number;
	voice: number;
	/** index in the tune */
	m: number;
	/** cards dealt in this bar before this one */
	n: number;
	bar: number;
	blank: boolean;
	degree: number;
}
/** the cards really dealt against the formula: only true inside one bar */
export type Ofs = { du: number; dd: number; bar: number };
/** synth and tune note that each hand takes next, when u and d cards of this bar are dealt */
export const nextOf = (c: Compiled, a: At, hand: number, u: number, d: number) => {
	const pos = hand > 0 ? u : -1 - d;
	return { voice: md(c.rot * a.bar + pos, c.N), m: md((a.part.starts[a.sec] ?? 0) + pos, c.M) };
};
function cardOf(c: Compiled, a: At, k: number, hand: number, u: number, d: number): Card {
	const { voice, m } = nextOf(c, a, hand, u, d);
	return { k, hand, voice, m, n: u + d, bar: a.bar, blank: c.deck[m] < 0, degree: c.deck[m] + a.part.shift };
}
/** the card of step k, or null when the line rests */
export function cardAt(c: Compiled, k: number, o?: Ofs): Card | null {
	if (!o && c.cards) {
		const i = k + c.back!;
		if (i >= 0 && i < c.cards.length) return c.cards[i];
	}
	const a = at(c, k);
	const on = !!o && o.bar === a.bar;
	return a.t ? cardOf(c, a, k, a.t, a.u + (on ? o!.du : 0), a.d + (on ? o!.dd : 0)) : null;
}
/** the last step before k in which a card was dealt (looks back 64 steps) */
export function before(c: Compiled, k: number, o?: Ofs): Card | null {
	for (let j = k - 1; j >= k - 64; j--) {
		const q = cardAt(c, j, o);
		if (q) return q;
	}
	return null;
}
/** turns since this synth had its last one */
export function waited(c: Compiled, q: Card, o?: Ofs): number {
	let turns = 0;
	for (let j = q.k - 1; j >= q.k - 256; j--) {
		const p = cardAt(c, j, o);
		if (!p) continue;
		turns++;
		if (p.voice === q.voice) return turns;
		if (turns >= 2 * c.N) break;
	}
	return c.N;
}
/** note length in steps */
export function lengthOf(c: Compiled, x: Ctx, q: Card, o?: Ofs): number {
	const L = LENS[Math.round(q.hand > 0 ? x.p.right : x.p.left)];
	const one = x.p.one > 0.5;
	const cap = L > 0 ? L : 32;
	for (let j = 1; j < cap; j++) {
		const p = cardAt(c, q.k + j, o);
		if (!p) continue;
		// One Voice: the next note that sounds ends this one
		if (one && !p.blank && !c.mute[p.voice]) return L > 0 ? Math.min(L, j) : j;
		// a synth is never asked to hold two notes; "Other" ends when the other hand comes in
		if (p.voice === q.voice || (L === -1 && p.hand !== q.hand)) return L > 0 ? Math.min(L, j) : j;
	}
	return cap;
}
/** position in the run of one hand: 0 = the hand has just changed (the accent) */
export function runIndex(c: Compiled, q: Card, o?: Ofs): number {
	let r = 0;
	let k = q.k;
	while (r < 4) {
		const p = before(c, k, o);
		if (!p || p.hand !== q.hand) break;
		r++;
		k = p.k;
	}
	return r;
}
/** live: the future is not known, so Other and Long last four steps at most; the port cuts a note early when its synth plays again */
function liveLength(c: Compiled, x: Ctx, hand: number): number {
	const n = LENS[Math.round(hand > 0 ? x.p.right : x.p.left)];
	return n > 0 ? Math.min(n, c.N) : Math.min(4, c.N);
}
export function velocityOf(c: Compiled, x: Ctx, q: Card, o?: Ofs): number {
	const a = x.p.dyn;
	const r = runIndex(c, q, o);
	const w = (waited(c, q, o) - c.N) / Math.max(1, c.N - 1); // -1 (just played) .. 1 (waited long)
	// the hand has just changed: accent; then the run is slurred, softer and softer; who waited long comes back stronger
	const v = 0.62 + a * ((r === 0 ? 0.26 : -0.09 * Math.min(r, 3)) + 0.12 * Math.min(1, w));
	return Math.max(0.15, Math.min(1, v));
}
/** how many of this round's turns (up to this one) came from the right hand, 0..1: goes out as a CC */
export function splitOf(c: Compiled, q: Card, o?: Ofs): number {
	const first = Math.floor(q.n / c.N) * c.N;
	let right = q.hand > 0 ? 1 : 0;
	for (let j = q.k - 1; j >= q.k - 64; j--) {
		const p = cardAt(c, j, o);
		if (!p) continue;
		if (p.bar !== q.bar || p.n < first) break;
		if (p.hand > 0) right++;
	}
	return right / (q.n - first + 1);
}

/** Written pitch. A held chord does not queue its notes up: it pulls every card to the nearest chord tone, in its own octave. */
export function pitchOfCard(degree: number, octave: number, host: Host): number {
	const want = degreeToMidi(degree, octave, host);
	const chord = host.held;
	if (!chord.length) return want;
	let best = want;
	let dist = 99;
	for (const m of chord) {
		let p = want + md(m - want, 12);
		if (p - want > 6) p -= 12;
		const e = Math.abs(p - want) - (p <= want ? 0.1 : 0);
		if (e < dist) {
			dist = e;
			best = p;
		}
	}
	return best;
}

const L = (steps: string, shift = 0, starts: number[] = []): Line => ({ steps: steps.replace(/ /g, ""), shift, starts: [...starts, 0, 0, 0, 0].slice(0, 4) });
const rep = (s: string, n: number) => s.repeat(n);
const blankLine = L(rep("/---\\---", 4));
/** a whole state: lines A.., form, tune and synth per voice (all octaves the same: the tune must sound as one line) */
const make = (lines: Line[], form: string, deck: number[], syn: number[]): State => ({
	lines: [...lines, blankLine, blankLine, blankLine].slice(0, 4).map((l) => ({ ...l, starts: [...l.starts] })),
	form, deck, oct: [0, 0, 0, 0, 0, 0, 0, 0], mute: [0, 0, 0, 0, 0, 0, 0, 0], syn: [...syn, 0, 1, 2, 3, 4, 5, 6, 7].slice(0, 8),
});

export interface Core {
	params: ParamDef[];
	init(): State;
	memory(): Memory;
	compile(s: State, x: Ctx): Compiled;
	grid(c: Compiled, x: Ctx): number;
	loop(c: Compiled, x: Ctx): number;
	step(c: Compiled, k: number, emit: Emit, x: Ctx, m: Memory): void;
	scenes: Record<string, Scene<State>>;
}
export const HOME = { bpm: 112, root: 2, scaleName: "Dorian" };
export const core: Core = {
	params: [
		{ id: "line", name: "Line", labels: ["Form", "A", "B", "C", "D"], def: 0, info: "Form plays the lines in order. A clip can hold one line." },
		{ id: "voices", name: "Synths", def: 5, min: 2, max: 8, int: true, info: "How many synths share the tune. In every bar, all of them play once before one plays twice." },
		{ id: "grid", name: "Grid", labels: ["1/8", "1/8T", "1/16", "1/16T", "1/32"], def: 2, info: "Length of one step." },
		{ id: "rot", name: "Players", labels: ["Stay", "Move 1", "Move 2", "Move 3", "Move 4", "Move 5", "Move 6", "Move 7"], def: 1, info: "Which synth opens each bar. Stay: always the same one. Move 1: the next one in every bar, so the players change while the tune stays." },
		{ id: "right", name: "Ring R", long: "Ring Right Hand", labels: LEN_LABELS, def: 8, info: "How long right-hand notes ring, in steps. Other: until the left hand plays. Long: until the same synth plays again." },
		{ id: "left", name: "Ring L", long: "Ring Left Hand", labels: LEN_LABELS, def: 2, info: "How long left-hand notes ring, in steps. Other: until the right hand plays. Long: until the same synth plays again." },
		{ id: "one", name: "One Voice", labels: ["Off", "On"], def: 1, info: "On: each note ends when the next one starts, so one synth sounds at a time. Off: notes may ring over each other." },
		{ id: "dyn", name: "Accents", def: 0.8, min: 0, max: 1, unit: "%", info: "Loud where the hand changes, softer inside a run, louder again for a synth that has waited long." },
		{ id: "hands", name: "By Hand", labels: ["Off", "On"], def: 0, info: "On: the line is silent, you play it with two keys, one per hand. Tap = one note, hold = one note per step, both = the hands take turns. What you play becomes the line." },
		{ id: "padR", name: "Right Key", labels: ["Up", "Down"], def: 0, info: "The right hand plays while this is down. Map it to a key or a pad." },
		{ id: "padL", name: "Left Key", labels: ["Up", "Down"], def: 0, info: "The left hand plays while this is down. Map it to a key or a pad." },
		{ id: "out", name: "Out", labels: ["Ports", "Track", "Both"], def: 2, info: "Ports: notes go to the Riffle Port devices. Track: all notes go on through this track, for example to a Drum Rack." },
	],
	init: () =>
		make([L("/--/ -\\-/ //-\\ -/-- /-\\- -/\\- \\\\-\\ --\\-", 0, [5]), L("\\-\\/ --\\- /--/ //-- \\--/ -\\\\- -/-/ \\-\\-", 3, [3, 7])],
				"AABA", [6, -1, 4, 8, 7, 0, 2, 1], [0, 1, 2, 3, 4]),
	memory: () => ({ k: -1, u: 0, d: 0, hand: -1 }),
	compile(s, x) {
		const N = Math.round(x.p.voices);
		const M = s.deck.length;
		const B = Math.round(4 / GRIDS[Math.round(x.p.grid)]);
		const order = x.p.line > 0.5 ? LINES[Math.round(x.p.line) - 1] : s.form || "A";
		const parts: Part[] = [];
		let atStep = 0;
		let bars = 0;
		for (const ch of order) {
			const line = Math.max(0, LINES.indexOf(ch));
			const t = typesOf(s.lines[line].steps);
			const u = new Int16Array(t.length);
			const d = new Int16Array(t.length);
			for (let i = 1; i < t.length; i++) {
				if (i % B === 0) continue; // a new bar starts at zero
				u[i] = u[i - 1] + (t[i - 1] > 0 ? 1 : 0);
				d[i] = d[i - 1] + (t[i - 1] < 0 ? 1 : 0);
			}
			const n = Math.max(1, Math.ceil(t.length / B));
			parts.push({ line, at: atStep, len: t.length, shift: s.lines[line].shift, bar0: bars, bars: n, t, u, d, starts: s.lines[line].starts });
			atStep += t.length;
			bars += n;
		}
		const rot = Math.round(x.p.rot);
		return { parts, F: atStep, B, Bars: bars, rot, N, M, passes: N / gcd(md(rot * bars, N), N), deck: s.deck, oct: s.oct, mute: s.mute, syn: s.syn };
	},
	grid: (_c, x) => GRIDS[Math.round(x.p.grid)],
	loop(c, x) {
		return c.F * c.passes * this.grid(c, x);
	},
	step(c, k, emit: Emit, x, m) {
		const a = at(c, k);
		const g = this.grid(c, x);
		const M = m ?? { k: -1, u: 0, d: 0, hand: -1 };
		// a new bar, the first step or a jump: take the cards from the formula; otherwise go on from the cards really dealt
		if (M.k !== k - 1 || M.k < 0 || a.si === 0) {
			M.u = a.u;
			M.d = a.d;
		}
		M.k = k;
		const o: Ofs = { du: M.u - a.u, dd: M.d - a.d, bar: a.bar };
		const r = x.p.padR > 0.5;
		const l = x.p.padL > 0.5;
		const hands = x.p.hands > 0.5;
		// keys down win over the line; both keys: the hands take turns, so there is always one note at a time
		const hand = r && l ? -M.hand : r ? 1 : l ? -1 : hands ? 0 : a.t;
		if (!hand) return;
		M.hand = hand;
		const q = cardOf(c, a, k, hand, M.u, M.d);
		if (hand > 0) M.u++;
		else M.d++;
		const mute = q.blank || !!c.mute[q.voice];
		if (mute && !hands) return;
		const octave = c.oct[q.voice];
		const live = r || l;
		emit({
			voice: q.voice,
			degree: mute ? 0 : q.degree,
			octave,
			midi: pitchOfCard(mute ? 0 : q.degree, octave, x.host),
			len: (live ? liveLength(c, x, hand) : lengthOf(c, x, q, o)) * g,
			vel: mute ? 0 : live ? 0.82 : velocityOf(c, x, q, o),
			x: [hand, splitOf(c, q, o), waited(c, q, o), M.u, M.d, c.syn[q.voice], k],
		});
	},
	scenes: {
		interlock: {
			note: "Dry and dense, 10 notes per bar. Four synths share a seven-note tune; each gets other notes of it every time round.",
			state: make([L("/\\-/ \\/-- //\\- /-/\\ /\\-/ /-\\/ -/\\/ -/--", 0, [1, 6]), L("\\\\-\\ --// -\\/\\ \\--\\ /-\\\\ --\\- \\/\\/ -\\/\\ ", 2, [6, 5])],
				"AAAB", [1, 5, 4, 6, 2, 3, 0], [6, 4, 1, 6]),
			params: { voices: 4, grid: 2, right: 2, left: 2, dyn: 1 },
			host: { bpm: 126, root: 1, scaleName: "Pelog Selisir" }, t: 9.3,
		},
		bows: {
			note: "Slow and quiet: about 3 notes per bar, long and overlapping, then air. One line = four bars.",
			state: make([L("/-/- -\\-/ --\\- \\--- /--\\ -/-- \\-/\\ ----", 0, [4, 5, 4, 2]), L("\\--\\ -/-- /--/ -/-- \\-\\- ---/ /-\\- -\\--", -2, [3, 2, 3, 4])],
				"AB", [4, 5, 2, 8, 0, 1], [0, 5, 7, 3, 2]),
			params: { voices: 5, grid: 0, right: 6, left: 4, dyn: 0.7, one: 0 },
			host: { bpm: 116, root: 9, scaleName: "Minor" }, t: 18.2,
		},
		seven: {
			note: "A line of 24 steps over bars of 16, so the accents wander. Seven synths, five-note tune, 10 notes per bar.",
			state: make([L("///- \\-// /-\\- //-- \\\\-/ /--\\ "), L("\\\\-/ --\\- \\-// \\\\-\\ -\\/- \\-/\\ ", 1, [4, 1])],
				"AAB", [0, 8, 4, 6, 2], [0, 4, 6, 3, 1, 2, 7]),
			params: { voices: 7, grid: 2, right: 5, left: 2, dyn: 1, one: 0 },
			host: { bpm: 118, root: 7, scaleName: "Mixolydian" }, t: 7.4,
		},
		trio: {
			note: "Three synths, a riff with octave leaps: the left hand sings, the right hand is dry. About 7 notes per bar.",
			state: make([L("/-\\\\ --/- -\\-/ /--/ /-\\- \\-/- \\-/- \\-\\-", 0, [6, 4]), L("//-\\ -\\-\\ -/-/ --\\- /--\\ -\\-/ ---- /\\\\/", 2, [3]), L("\\-\\- /-/- \\--\\ -/-- \\-/- -//- \\--- //\\\\ ", -2, [3, 7])],
				"ABAC", [7, -1, 2, 5, 1, 8, 0, 4], [0, 2, 4]),
			params: { voices: 3, grid: 2, right: 2, left: 5, dyn: 1 },
			host: { bpm: 104, root: 4, scaleName: "Minor" }, t: 5.6,
		},
		strums: {
			note: "Fast runs of the right hand pile up to chords; the left hand damps them. One line = one bar. About 11 notes per bar.",
			state: make([L("//// ---- --\\- ---- ///- ---- \\--- \\-\\-", 0, [5]), L("\\\\\\\\ ---- --/- ---- ---- \\\\\\- ---- ///- ", 3, [9]), L("\\--- //// ---- \\\\-- ---- \\-\\- ---- \\\\--", 0, [6])],
				"ABAC", [6, 4, 7, 1, 2, 0, 1, 0, 6, 1, 8], [0, 1, 4, 3, 1, 7, 3, 5]),
			params: { voices: 8, grid: 4, right: 8, left: 2, dyn: 1, one: 0 },
			host: { bpm: 108, root: 5, scaleName: "Lydian" }, t: 6.4,
		},
		ternary: {
			note: "Triplets: two lines answer each other. Four synths, a six-note tune with one silent card, about 5 notes per bar.",
			state: make([L("/-/ \\-- /-- \\\\/ --\\ /-- \\-- /\\-", 0, [4]), L("/\\- //- \\-/ --- /// -\\- \\-\\ -\\-", 2, [0, 4])],
				"AABA", [5, -1, 8, 4, 7, 0], [0, 6, 3, 2]),
			params: { voices: 4, grid: 1, right: 7, left: 2, dyn: 0.9 },
			host: { bpm: 118, root: 0, scaleName: "Dorian" }, t: 6.1,
		},
		octave: {
			note: "The tune inside one octave: the smoothest line, four synths, 8 notes per bar.",
			state: make([L("/-\\/ -/-- /\\-/ --\\- /--\\ /-/- -\\/- \\-/-", 0, [4, 4]), L("/\\-- \\-/- -/\\- /--/ \\-/\\ --/- /-\\- /-\\-", 0, [5, 1])],
				"AABA", [4, 5, 1, 2, 0, 7, 3, 6], [4, 1, 6, 2]),
			params: { voices: 4, grid: 2, right: 3, left: 2, dyn: 0.9 },
			host: { bpm: 108, root: 9, scaleName: "Dorian" }, t: 5.1,
		},
		chord: {
			note: "Held keys A C E G: every note of the tune moves to the nearest of them. Seven notes per bar, six synths.",
			state: make([L("/-\\- \\-/- -/-\\ --/- //-- \\--/ -\\-- \\-\\-", 0, [1, 3]), L("\\-/- -\\-\\ /--- //-- \\--- \\-/- --/- \\\\/-", 0, [2, 1])],
				"AABA", [1, 7, 5, 0, 8, 3, 4], [1, 5, 2, 7, 3, 0]),
			params: { voices: 6, grid: 2, right: 6, left: 2, dyn: 0.8, one: 0 },
			host: { bpm: 110, root: 0, scaleName: "Major", held: [57, 60, 64, 67] }, t: 9.1,
		},
		drums: {
			note: "A drum kit: five pads, kick on 1, snare on 2 and 4. About 11 hits per bar; the third line is the fill. Put Riffle before a Drum Rack.",
			state: make([L("/\\\\- \\-\\\\ --/- /-//"), L("/\\\\- \\-/- \\-\\- /-//"), L("/\\\\/ //-/ \\\\/\\ ////")],
				"ABAC", [0, 6, 2, 10, 9], [8, 10, 9, 11, 12]),
			params: { voices: 5, grid: 2, right: 1, left: 1, dyn: 1, rot: 0 },
			host: { bpm: 122, root: 0, scaleName: "Chromatic" }, t: 3.1,
		},
	},
};
