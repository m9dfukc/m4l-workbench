// Riffle, round 4: every bar starts on one note of the tune (the bar's "start"). From there two threads run through the tune:
// the forward thread reads it to the right, the backward thread to the left. Each step plays the next note of one thread, or
// rests; the player chooses which. The notes taken in a bar are always one block of the tune without a gap, so the first M
// notes of a bar are M different notes of the tune, and the players are dealt the same way: the first N notes of a bar go to
// N different players. Nothing the player draws can break that, and an edit can only reach the end of its bar.
// Internally the forward thread is the "right hand" (+1, "/") and the backward thread the "left hand" (-1, "\\").
import type { Core, Ctx, Emit, Host, Note } from "../frame/types.ts";
import { degreeToMidi } from "../frame/util.ts";

export interface Line {
	/** one character per step: "/" forward thread, "\\" backward thread, "-" rest */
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
/** how long a note rings, in steps. -1 = one voice (until the next note starts), -2 = long (until the same player plays again) */
export const RINGS = [-1, 0.5, 1, 2, 3, 4, 6, 8, -2];
const RING_LABELS = ["One voice", "1/2 step", "1 step", "2 steps", "3 steps", "4 steps", "6 steps", "8 steps", "Long"];
/** Out: what the players are */
export const OUT_TRACK = 0;
export const OUT_CHANNELS = 1;
export const OUT_PORTS = 2;
/** the stand-in synth of the preview when every player plays the synth on this track */
export const TRACK_TIMBRE = 1;

export const md = (a: number, b: number) => ((a % b) + b) % b;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
export function typesOf(steps: string): Int8Array {
	const t = new Int8Array(steps.length);
	for (let i = 0; i < t.length; i++) t[i] = steps[i] === "/" ? 1 : steps[i] === "\\" ? -1 : 0;
	return t;
}
export const stepsOf = (t: ArrayLike<number>) => Array.from(t, (x) => (x > 0 ? "/" : x < 0 ? "\\" : "-")).join("");
export function put(steps: string, i: number, ch: string): string {
	return i < 0 || i >= steps.length ? steps : steps.slice(0, i) + ch + steps.slice(i + 1);
}
/** Change the length: longer = the line is repeated, shorter = it is cut. */
export function resize(steps: string, n: number): string {
	let s = steps;
	while (s.length < n) s += steps;
	return s.slice(0, n);
}
/** The step of the bar of step i whose note may be any note of the tune: the bar's first note, or its first step when the bar is empty. */
export function firstOf(steps: string, i: number, B: number): number {
	const b0 = i - (i % B);
	const end = Math.min(steps.length, b0 + B);
	for (let j = b0; j < end; j++) if (steps[j] !== "-") return j;
	return b0;
}
/** One click on step i: hand 1 = the forward thread, -1 = the backward thread, 0 = rest. On the bar's first note a tune index m
 *  says where the bar starts in the tune, so that this step plays tune note m. Nothing outside this bar changes. */
export function pick(line: Line, i: number, B: number, M: number, hand: number, m?: number): Line {
	const steps = put(line.steps, i, hand > 0 ? "/" : hand < 0 ? "\\" : "-");
	const starts = [...line.starts, 0, 0, 0, 0].slice(0, 4);
	if (m !== undefined && hand !== 0) starts[Math.floor(i / B)] = md(hand > 0 ? m : m + 1, M);
	return { ...line, steps, starts };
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
	const a = at(c, k);
	const on = !!o && o.bar === a.bar;
	return a.t ? cardOf(c, a, k, a.t, a.u + (on ? o!.du : 0), a.d + (on ? o!.dd : 0)) : null;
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
export const ringOf = (x: Ctx) => RINGS[Math.max(0, Math.min(RINGS.length - 1, Math.round(x.p.ring)))];
export function lengthOf(c: Compiled, x: Ctx, q: Card, o?: Ofs): number {
	const L = ringOf(x);
	const one = L === -1;
	const cap = L > 0 ? L : 32;
	for (let j = 1; j < cap; j++) {
		const p = cardAt(c, q.k + j, o);
		if (!p) continue;
		// One voice: the next note that sounds ends this one
		if (one && !p.blank && !c.mute[p.voice]) return j;
		// a player is never asked to hold two notes
		if (p.voice === q.voice) return L > 0 ? Math.min(L, j) : j;
	}
	return cap;
}
/** live: the future is not known. One voice lasts one step (the next note cuts it anyway), Long four steps at most */
function liveLength(c: Compiled, x: Ctx): number {
	const n = ringOf(x);
	return n > 0 ? Math.min(n, Math.max(1, c.N)) : n === -1 ? 1 : Math.min(4, Math.max(1, c.N));
}
/** Accent: player 1 plays loudest, the last player softest, the others in between. Foreseeable from the figures on the face. */
export function velocityOf(c: Compiled, x: Ctx, q: { voice: number }): number {
	const a = x.p.accent;
	const r = c.N > 1 ? q.voice / (c.N - 1) : 0;
	return Math.max(0.15, Math.min(1, 0.62 + a * (0.36 - 0.78 * r)));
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

export const core: Core<State, Compiled, Memory> = {
	voices: 8,
	host: { bpm: 112, root: 2, scaleName: "Dorian" },
	params: [
		{ id: "line", name: "Part", labels: ["Form", "A", "B", "C", "D"], def: 0, info: "Form plays the parts in the order of the big letters. A clip can hold one part." },
		{ id: "out", name: "Out", labels: ["Track", "Channels", "Ports"], def: 0, info: "Track: all players play the synth on this track; they differ in loudness (Accent). Channels: player 1 on MIDI channel 1, player 2 on channel 2, and so on. Ports: each player is a Riffle Port on its own synth's track." },
		{ id: "players", name: "Players", def: 3, min: 1, max: 8, int: true, info: "How many players share the tune. The figures are the players. In every bar each player plays once before one plays twice." },
		{ id: "accent", name: "Accent", def: 0.5, min: 0, max: 1, unit: "%", info: "Player 1 plays loudest, the last player softest, the others in between. 0 %: all the same." },
		{ id: "rot", name: "Rotate", labels: ["Off", "1", "2", "3", "4", "5", "6", "7"], def: 0, info: "Off: every bar deals the players from player 1. 1: every bar starts one player later, so the players change while the notes stay." },
		{ id: "grid", name: "Grid", labels: ["1/8", "1/8T", "1/16", "1/16T", "1/32"], def: 2, info: "Length of one step." },
		{ id: "ring", name: "Ring", labels: RING_LABELS, def: 0, info: "How long a note rings. One voice: until the next note starts. Long: until the same player plays again." },
		{ id: "padR", name: "Forward Key", labels: ["Up", "Down"], def: 0, info: "While it is down, every step plays the solid thread (the tune forwards). Map it to a key or a pad. The part itself does not change." },
		{ id: "padL", name: "Backward Key", labels: ["Up", "Down"], def: 0, info: "While it is down, every step plays the dashed thread (the tune backwards). Map it to a key or a pad. The part itself does not change." },
	],
	init: () =>
		make([L("/--/ -\\-/ //-\\ -/-- /-\\- -/\\- \\\\-\\ --\\-", 0, [5]), L("\\-\\/ --\\- /--/ //-- \\--/ -\\\\- -/-/ \\-\\-", 3, [3, 7])],
				"AABA", [6, 5, 4, 8, 7, 0, 2, 1], [0, 1, 2, 3, 4]),
	memory: () => ({ k: -1, u: 0, d: 0, hand: -1 }),
	compile(s, x) {
		const N = Math.max(1, Math.round(x.p.players));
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
		// keys down win over the part; both keys: the threads take turns, so there is always one note at a time
		const hand = r && l ? -M.hand : r ? 1 : l ? -1 : a.t;
		if (!hand) return;
		M.hand = hand;
		const q = cardOf(c, a, k, hand, M.u, M.d);
		if (hand > 0) M.u++;
		else M.d++;
		if (q.blank || c.mute[q.voice]) return; // a silent turn
		const octave = c.oct[q.voice];
		const live = r || l;
		// the preview: on one track every player is the same stand-in synth, so you hear what one synth would do
		const timbre = Math.round(x.p.out) === OUT_TRACK ? TRACK_TIMBRE : c.syn[q.voice];
		emit({
			voice: q.voice,
			degree: q.degree,
			octave,
			midi: pitchOfCard(q.degree, octave, x.host),
			len: (live ? liveLength(c, x) : lengthOf(c, x, q, o)) * g,
			vel: velocityOf(c, x, q),
			x: [hand, splitOf(c, q, o), waited(c, q, o), M.u, M.d, timbre, k, live ? 1 : 0],
		});
	},
	check(notes, c, x) {
		// the rule on the cards themselves (a silent note or a muted synth is a silent turn)
		const steps = Math.min(20000, Math.round(this.loop(c, x) / this.grid(c, x)));
		const bars = new Map<number, Card[]>();
		for (let k = 0; k < steps; k++) {
			const q = cardAt(c, k);
			if (q) bars.set(q.bar, [...(bars.get(q.bar) ?? []), q]);
		}
		const groups = (n: number, key: (q: Card) => number): [number, number] => {
			let bad = 0;
			let all = 0;
			for (const b of bars.values())
				for (let i = 0; i < b.length; i += n, all++) {
					const cut = b.slice(i, i + n);
					if (new Set(cut.map(key)).size !== cut.length) bad++;
				}
			return [bad, all];
		};
		const [vb, va] = groups(c.N, (q) => q.voice);
		const [mb, ma] = groups(c.M, (q) => q.m);
		// one onset per step, and no synth gets a note while it still holds one
		const steps1 = new Set(notes.map((n) => n.step));
		let over = 0;
		const end = new Map<number, number>();
		for (const n of notes) {
			if (n.beat < (end.get(n.voice) ?? -1) - 1e-6) over++;
			end.set(n.voice, n.beat + n.len);
		}
		return [
			{ rule: "in every bar all synths play once before one plays twice", ok: vb === 0, detail: `${va - vb} of ${va} rounds of ${c.N}` },
			{ rule: "in every bar all tune notes come once before one comes twice", ok: mb === 0, detail: `${ma - mb} of ${ma} rounds of ${c.M}` },
			{ rule: "one note at a time", ok: steps1.size === notes.length, detail: `${notes.length} notes in ${steps1.size} steps` },
			{ rule: "no synth plays two notes at once", ok: over === 0, detail: `${over} overlaps` },
		];
	},
	scenes: {
		interlock: {
			note: "Four synths (ports), dry and dense, 10 notes per bar. They share a seven-note tune; each gets other notes of it every time round.",
			state: make([L("/\\-/ \\/-- //\\- /-/\\ /\\-/ /-\\/ -/\\/ -/--", 0, [1, 6]), L("\\\\-\\ --// -\\/\\ \\--\\ /-\\\\ --\\- \\/\\/ -\\/\\ ", 2, [6, 5])],
				"AAAB", [1, 5, 4, 6, 2, 3, 0], [6, 4, 1, 6]),
			params: { out: 2, players: 4, grid: 2, ring: 0, accent: 0.3, rot: 1 },
			host: { bpm: 126, root: 1, scaleName: "Pelog Selisir" }, t: 9.3,
		},
		bows: {
			note: "Five synths (ports), slow and quiet: about 3 notes per bar, long and overlapping, then air. One part = four bars.",
			state: make([L("/-/- -\\-/ --\\- \\--- /--\\ -/-- \\-/\\ ----", 0, [4, 5, 4, 2]), L("\\--\\ -/-- /--/ -/-- \\-\\- ---/ /-\\- -\\--", -2, [3, 2, 3, 4])],
				"AB", [4, 5, 2, 8, 0, 1], [0, 5, 7, 3, 2]),
			params: { out: 2, players: 5, grid: 0, ring: 6, accent: 0.3, rot: 1 },
			host: { bpm: 116, root: 9, scaleName: "Minor" }, t: 18.2, ui: { line: 1 },
		},
		seven: {
			note: "Seven synths (ports). A part of 24 steps over bars of 16, so the bars wander. Five-note tune, 10 notes per bar.",
			state: make([L("///- \\-// /-\\- //-- \\\\-/ /--\\ "), L("\\\\-/ --\\- \\-// \\\\-\\ -\\/- \\-/\\ ", 1, [4, 1])],
				"AAB", [0, 8, 4, 6, 2], [0, 4, 6, 3, 1, 2, 7]),
			params: { out: 2, players: 7, grid: 2, ring: 4, accent: 0.3, rot: 1 },
			host: { bpm: 118, root: 7, scaleName: "Mixolydian" }, t: 7.4,
		},
		trio: {
			note: "Three synths (ports), a riff. About 7 notes per bar.",
			state: make([L("/-\\\\ --/- -\\-/ /--/ /-\\- \\-/- \\-/- \\-\\-", 0, [6, 4]), L("//-\\ -\\-\\ -/-/ --\\- /--\\ -\\-/ ---- /\\\\/", 2, [3]), L("\\-\\- /-/- \\--\\ -/-- \\-/- -//- \\--- //\\\\ ", -2, [3, 7])],
				"ABAC", [7, 3, 2, 5, 1, 8, 0, 4], [0, 2, 4]),
			params: { out: 2, players: 3, grid: 2, ring: 0, accent: 0.3, rot: 1 },
			host: { bpm: 104, root: 4, scaleName: "Minor" }, t: 5.6,
		},
		strums: {
			note: "Eight synths (ports): fast runs pile up to chords, because every note rings 6 steps. About 11 notes per bar.",
			state: make([L("//// ---- --\\- ---- ///- ---- \\--- \\-\\-", 0, [5]), L("\\\\\\\\ ---- --/- ---- ---- \\\\\\- ---- ///- ", 3, [9]), L("\\--- //// ---- \\\\-- ---- \\-\\- ---- \\\\--", 0, [6])],
				"ABAC", [6, 4, 7, 1, 2, 0, 1, 0, 6, 1, 8], [0, 1, 4, 3, 1, 7, 3, 5]),
			params: { out: 2, players: 8, grid: 4, ring: 6, accent: 0, rot: 1 },
			host: { bpm: 108, root: 5, scaleName: "Lydian" }, t: 6.4, ui: { line: 1 },
		},
		ternary: {
			note: "One synth, triplets: two parts answer each other. Four players = four loudnesses, a six-note tune, about 5 notes per bar.",
			state: make([L("/-/ \\-- /-- \\\\/ --\\ /-- \\-- /\\-", 0, [4]), L("/\\- //- \\-/ --- /// -\\- \\-\\ -\\-", 2, [0, 4])],
				"AABA", [5, 6, 8, 4, 7, 0], [0, 6, 3, 2]),
			params: { out: 0, players: 4, grid: 1, ring: 0, accent: 0.6 },
			host: { bpm: 118, root: 0, scaleName: "Dorian" }, t: 6.1,
		},
		octave: {
			note: "One synth, the tune inside one octave: the smoothest melody. Four players, and the accent moves on every bar (Rotate 1).",
			state: make([L("/-\\/ -/-- /\\-/ --\\- /--\\ /-/- -\\/- \\-/-", 0, [4, 4]), L("/\\-- \\-/- -/\\- /--/ \\-/\\ --/- /-\\- /-\\-", 0, [5, 1])],
				"AABA", [4, 5, 1, 2, 0, 7, 3, 6], [4, 1, 6, 2]),
			params: { out: 0, players: 4, grid: 2, ring: 0, accent: 0.6, rot: 1 },
			host: { bpm: 108, root: 9, scaleName: "Dorian" }, t: 5.1,
		},
		chord: {
			note: "One synth, held keys A C E G: every note of the tune moves to the nearest of them. Notes ring 4 steps. Seven notes per bar.",
			state: make([L("/-\\- \\-/- -/-\\ --/- //-- \\--/ -\\-- \\-\\-", 0, [1, 3]), L("\\-/- -\\-\\ /--- //-- \\--- \\-/- --/- \\\\/-", 0, [2, 1])],
				"AABA", [1, 7, 5, 0, 8, 3, 4], [1, 5, 2, 7, 3, 0]),
			params: { out: 0, players: 6, grid: 2, ring: 5, accent: 0.5 },
			host: { bpm: 110, root: 0, scaleName: "Major", held: [57, 60, 64, 67] }, t: 9.1,
		},
		drums: {
			note: "A drum kit (ports): five pads, kick on 1, snare on 2 and 4. About 11 hits per bar; part C is the fill.",
			state: make([L("/\\\\- \\-\\\\ --/- /-//"), L("/\\\\- \\-/- \\-\\- /-//"), L("/\\\\/ //-/ \\\\/\\ ////")],
				"ABAC", [0, 6, 2, 10, 9], [8, 10, 9, 11, 12]),
			params: { out: 2, players: 5, grid: 2, ring: 1, accent: 0.2, rot: 0 },
			host: { bpm: 122, root: 0, scaleName: "Chromatic" }, t: 3.1,
		},
	},
};
export type { Note };
