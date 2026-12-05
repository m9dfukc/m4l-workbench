// score_model: what the player in the patch reads (docs/build-notes.md R2 .. R8): the score tables, the overlay for notes
// played by hand, the memory of the cards really dealt, and the list of whole numbers in which a pattern travels. No Max globals.
import { at, cardAt, core, LINES, md, stepsOf, typesOf, type Card, type Compiled, type Memory, type State } from "./core_model.ts";
import { clamp, type Ctx, type Host, type NoteOut, type Params } from "./util_model.ts";

export const PPQ = 480;
export const TICK = 10; // the clock of the player, in ticks
export const SELS = 5; // Form, A, B, C, D
export const GRID_NAMES = ["1/8", "1/8T", "1/16", "1/16T", "1/32"];

/** everything a player needs */
export interface Song {
	s: State;
	/** line voices grid rot right left one dyn hands; padR and padL stay 0 here */
	p: Params;
	root: number;
	scale: number[];
	/** send CC 74 and CC 1 */
	cc: number;
}
export const IDS = ["line", "voices", "grid", "rot", "right", "left", "one", "dyn", "hands"];
const defOf = (id: string) => core.params.find((q) => q.id === id)!;

export function defaultSong(): Song {
	const p: Params = {};
	for (const d of core.params) p[d.id] = d.def;
	return { s: core.init(), p, root: 2, scale: [0, 2, 3, 5, 7, 9, 10], cc: 0 };
}
export const hostOf = (g: Song): Host => ({ root: g.root, scale: g.scale, held: [] });
export const ctxOf = (g: Song, over: Params = {}): Ctx => ({ p: { ...g.p, padR: 0, padL: 0, ...over }, host: hostOf(g) });

// ---- the list of whole numbers ------------------------------------------------------------------------------------------
const VERSION = 1;
const PER = 12; // steps in one number, two bits each
export function encodeState(s: State): number[] {
	const out = [VERSION, s.form.length];
	for (const ch of s.form) out.push(Math.max(0, LINES.indexOf(ch)));
	out.push(s.deck.length, ...s.deck);
	for (const l of s.lines) {
		const t = typesOf(l.steps);
		out.push(t.length, l.shift, ...[0, 1, 2, 3].map((i) => l.starts[i] ?? 0));
		for (let w = 0; w < 3; w++) {
			let n = 0;
			for (let i = 0; i < PER; i++) {
				const v = t[w * PER + i] ?? 0;
				n += (v > 0 ? 1 : v < 0 ? 2 : 0) * 4 ** i;
			}
			out.push(n);
		}
	}
	return out;
}
const whole = (v: unknown, a: number, b: number, d: number) => (Number.isFinite(Number(v)) ? clamp(Math.round(Number(v)), a, b) : d);
/** null when the list is not a state. `from`: where it starts; `used` gets the length read. */
export function decodeState(a: ArrayLike<number>, from = 0, used?: { n: number }): State | null {
	let i = from;
	const take = (lo: number, hi: number, d: number) => whole(a[i++], lo, hi, d);
	if (Number(a[i++]) !== VERSION) return null;
	const nf = Number(a[i++]);
	if (!(nf >= 1 && nf <= 4)) return null;
	let form = "";
	for (let k = 0; k < nf; k++) form += LINES[take(0, 3, 0)];
	const M = Number(a[i++]);
	if (!(M >= 3 && M <= 12)) return null;
	const deck: number[] = [];
	for (let k = 0; k < M; k++) deck.push(take(-1, 12, 0));
	const lines = [];
	for (let l = 0; l < 4; l++) {
		const n = take(4, 32, 32);
		const shift = take(-7, 7, 0);
		const starts = [0, 1, 2, 3].map(() => take(0, 11, 0));
		const t = new Int8Array(36);
		for (let w = 0; w < 3; w++) {
			let v = whole(a[i++], 0, 4 ** PER - 1, 0);
			for (let k = 0; k < PER; k++) {
				const b = v % 4;
				t[w * PER + k] = b === 1 ? 1 : b === 2 ? -1 : 0;
				v = (v - b) / 4;
			}
		}
		lines.push({ steps: stepsOf(t.subarray(0, n)), shift, starts });
	}
	if (i > from + a.length) return null;
	if (used) used.n = i - from;
	return { lines, form, deck, oct: [0, 0, 0, 0, 0, 0, 0, 0], mute: [0, 0, 0, 0, 0, 0, 0, 0], syn: [0, 1, 2, 3, 4, 5, 6, 7] };
}
export function encodeSong(g: Song): number[] {
	return [VERSION, ...IDS.map((id) => Math.round(g.p[id] * (id === "dyn" ? 1000 : 1))), g.cc, g.root, g.scale.length, ...g.scale, ...encodeState(g.s)];
}
export function decodeSong(a: ArrayLike<number>): Song | null {
	let i = 0;
	if (Number(a[i++]) !== VERSION) return null;
	const p: Params = {};
	for (const d of core.params) p[d.id] = d.def;
	for (const id of IDS) {
		const d = defOf(id);
		p[id] = id === "dyn" ? whole(a[i++], 0, 1000, 800) / 1000 : whole(a[i++], d.labels ? 0 : (d.min ?? 0), d.labels ? d.labels.length - 1 : (d.max ?? 1), d.def);
	}
	const cc = whole(a[i++], 0, 1, 0);
	const root = whole(a[i++], 0, 11, 0);
	const n = Number(a[i++]);
	if (!(n >= 1 && n <= 12)) return null;
	const scale: number[] = [];
	for (let k = 0; k < n; k++) scale.push(whole(a[i++], 0, 11, 0));
	const s = decodeState(a, i);
	return s && { s, p, root, scale: goodScale(scale), cc };
}
/** a scale must be ascending and start at 0; anything else becomes Major */
export function goodScale(a: ArrayLike<number>): number[] {
	const s = [...new Set(Array.from(a, (x) => md(Math.round(Number(x)), 12)))].filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
	return s.length && s[0] === 0 ? s : [0, 2, 4, 5, 7, 9, 11];
}

// ---- scores -------------------------------------------------------------------------------------------------------------
/** compile for one choice of line, with the cards of one loop kept (the same notes, much faster) */
export function compileSel(g: Song, sel: number, over: Params = {}): Compiled {
	const c = core.compile(g.s, ctxOf(g, { line: sel, ...over }));
	const L = c.F * c.passes;
	const cards: (Card | null)[] = [];
	const back = 264;
	for (let k = -back; k < L + 40; k++) cards.push(cardAt(c, k));
	c.cards = cards;
	c.back = back;
	return c;
}
export interface Mix {
	/** 0 = all voices, 1..8 = only this one */
	voice: number;
	octave: number;
	/** 1 = as written */
	gate: number;
	cc: number;
}
export const ALL: Mix = { voice: 0, octave: 0, gate: 1, cc: 0 };
/** one entry: pitch, velocity (0 = no note), voice 1..8, length in ticks, CC 74, CC 1 (-1 = do not send) */
export type Entry = [number, number, number, number, number, number];
export const NONE: Entry = [0, 0, 0, 0, -1, -1];
const cc7 = (v: number) => clamp(Math.round(v * 127), 0, 127);
/** a playable pitch; 6 semitones are left for the chord's pull */
const fold = (m: number) => {
	let p = Math.round(m);
	while (p > 121) p -= 12;
	while (p < 6) p += 12;
	return p;
};
export function entryOf(n: NoteOut, N: number, mix: Mix): Entry {
	const vel = n.vel > 0 ? clamp(Math.round(n.vel * 127), 1, 127) : 0;
	if (!vel || (mix.voice && mix.voice !== n.voice + 1)) return NONE;
	return [
		fold(n.midi + 12 * mix.octave),
		vel,
		n.voice + 1,
		Math.max(TICK, Math.round((n.len * PPQ * mix.gate) / TICK) * TICK),
		mix.cc ? cc7(n.x[1]) : -1,
		mix.cc ? cc7((n.x[2] - 1) / Math.max(1, 2 * N - 2)) : -1,
	];
}
export interface Score {
	/** loop in steps, step in ticks, 1 = the line is silent (By Hand) */
	L: number;
	G: number;
	hands: number;
	e: Entry[];
}
export function buildScore(g: Song, sel: number, mix: Mix, c = compileSel(g, sel)): Score {
	const hands = g.p.hands > 0.5 ? 1 : 0;
	const x = ctxOf(g, { line: sel });
	const G = Math.round(core.grid(c, x) * PPQ);
	const L = c.F * c.passes;
	const m = core.memory();
	const e: Entry[] = [];
	for (let k = 0; k < L; k++) {
		let n: Entry = NONE;
		if (!hands) core.step(c, k, (o) => void (n = entryOf(o, c.N, mix)), x, m);
		e.push(n);
	}
	return { L, G, hands, e };
}

// ---- the picture of the score in the buffer (R3) --------------------------------------------------------------------------
export const CHANNELS = 8;
export const FRAMES = 8192;
/** frame 0: where the headers of the bank in use are (0 = nothing to play yet) */
export const BANKS = [512, 3584];
export const OVERLAY = 8; // 64 steps x 4 key states
export const OV_STEPS = 64;
export const TAG = 7; // channel of the overlay's tag, counted from 1
export const tagOf = (k: number, sel: number) => k * 8 + sel + 1;
export const ovFrame = (k: number, variant: number) => OVERLAY + md(k, OV_STEPS) * 4 + variant;
/** the channels of one bank, ready to be written at frame `base`; channel c is out[c - 1] */
export function bankImage(scores: Score[], base: number): number[][] {
	const out: number[][] = [[], [], [], [], [], []];
	let start = base + SELS;
	for (const s of scores) {
		const h = [s.L, s.G, s.hands, start, 0, 0];
		for (let c = 0; c < 6; c++) out[c].push(h[c]);
		start += s.e.length;
	}
	for (const s of scores) for (const n of s.e) for (let c = 0; c < 6; c++) out[c].push(n[c]);
	return out;
}
/** the pull of a held chord: how far it is from a pitch to the nearest tone of the chord (as pitchOfCard) */
const ORDER = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6];
export const pullOf = (mask: number, pitch: number): number => (mask ? ORDER.find((d) => (mask >> md(pitch + d, 12)) & 1)! : 0);
/** the same as a table: mask * 12 + pitch class */
export function magnetImage(): number[] {
	const out: number[] = [];
	for (let mask = 0; mask < 4096; mask++) for (let pc = 0; pc < 12; pc++) out.push(pullOf(mask, pc));
	return out;
}

// ---- cards really dealt: notes played by hand ----------------------------------------------------------------------------
export interface OvNote {
	k: number;
	variant: number;
	n: Entry;
}
/** variant = 1 (right key) + 2 (left key) */
export const keysOf = (variant: number) => ({ padR: variant & 1, padL: variant >> 1 });

export class Tracker {
	g: Song;
	mix: Mix;
	mem: Memory = core.memory();
	sel = 0;
	private cs: (Compiled | null)[] = [null, null, null, null, null];
	constructor(g: Song, mix: Mix) {
		this.g = g;
		this.mix = mix;
	}
	update(g: Song, mix: Mix, cs: Compiled[] = []): void {
		this.g = g;
		this.mix = mix;
		this.cs = [0, 1, 2, 3, 4].map((i) => cs[i] ?? null);
	}
	compiled(sel: number): Compiled {
		return (this.cs[sel] ??= compileSel(this.g, sel));
	}
	private run(k: number, variant: number, sel: number, m: Memory, emit: (n: NoteOut) => void): void {
		const x = ctxOf(this.g, { line: sel, ...keysOf(variant) });
		core.step(this.compiled(sel), k, emit, x, m);
	}
	/**
	 * The player has played step k with these keys. `src` 1 = it used an overlay note, 0 = the score itself (or silence).
	 * The memory follows what was really played. Returns the hand that played: -1, 0, 1.
	 */
	step(k: number, variant: number, sel: number, src: number): number {
		this.sel = sel;
		const hands = this.g.p.hands > 0.5;
		if (!src) {
			if (variant || hands) {
				// no note was ready: nothing was dealt
				const a = at(this.compiled(sel), k);
				if (this.mem.k !== k - 1 || this.mem.k < 0 || a.si === 0) Object.assign(this.mem, { u: a.u, d: a.d });
				this.mem.k = k;
				return 0;
			}
			this.mem.k = -1; // the score's own card: the formula counts
		}
		const m = this.mem;
		const a = at(this.compiled(sel), k);
		const fresh = m.k !== k - 1 || m.k < 0 || a.si === 0;
		const u = fresh ? a.u : m.u;
		const d = fresh ? a.d : m.d;
		this.run(k, variant, sel, m, () => {});
		return m.u > u ? 1 : m.d > d ? -1 : 0;
	}
	/** difference between the cards really dealt and the formula, for the step after the last one; null = none, or a new bar */
	deviation(): { du: number; dd: number; bar: number } | null {
		if (this.mem.k < 0) return null;
		const c = this.compiled(this.sel);
		const a = at(c, this.mem.k);
		const b = at(c, this.mem.k + 1);
		if (a.bar !== b.bar || b.si === 0) return null;
		const du = this.mem.u - b.u;
		const dd = this.mem.d - b.d;
		return du || dd ? { du, dd, bar: b.bar } : null;
	}
	/** the notes that the next steps would play: every key state for the next two steps, the line itself to the end of the bar */
	ahead(variant: number): OvNote[] {
		const k = this.mem.k;
		if (k < 0) return [];
		const out: OvNote[] = [];
		const play = (step: number, v: number, m: Memory) => {
			let n: Entry = NONE;
			const copy = { ...m };
			this.run(step, v, this.sel, copy, (o) => void (n = entryOf(o, this.compiled(this.sel).N, this.mix)));
			out.push({ k: step, variant: v, n });
			return copy;
		};
		const after: Memory[] = [];
		for (let v = 0; v < 4; v++) after.push(play(k + 1, v, this.mem));
		for (let v = 0; v < 4; v++) play(k + 2, v, after[variant]);
		if (this.g.p.hands < 0.5) {
			const c = this.compiled(this.sel);
			const bar = at(c, k).bar;
			// once a bar differs from the formula, its rest is written anew after every step
			if (this.deviation()) this.dirty = bar;
			if (this.dirty === bar) {
				let m = { ...after[variant] };
				for (let j = k + 2; at(c, j).si !== 0 && j < k + 40; j++) m = play(j, 0, m);
			}
		}
		return out;
	}
	private dirty = -1;
}
