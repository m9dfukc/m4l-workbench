// Corral: you fence in a few notes on the Tonnetz; the loop is the ring of chords around them. Each step along the ring
// flips one triangle into its neighbour, so exactly one voice moves, by a small step of Live's scale.
// The Tonnetz decides WHAT: which voice moves, to which note, in which order. The lanes decide WHEN: each voice's Rate is
// the default time of its step, Speed scales every Rate, a note dragged in its lane changes the time before it, swing
// delays the notes on odd 1/16s (and those on odd 1/32s by half), and per step a note can repeat (ratchet), be accented,
// or get its own length.
// Time runs on a fixed grid of 1/48 beat (1/16 split into 12). Rates and Lengths are straight, dotted or triplet, from 1/32T
// to 1/2 (rates.ts), each a whole number of sub-steps at ×1. Positions are summed exactly and put on the grid once, so
// nothing drifts; where the grid cannot hold a value (triplet Rates at ×1½, 1/32 and 1/16D at ×4, a ratchet of 3 in a
// 1/4T step) the onset is the nearest sub-step, at most half a sub-step (1/96 beat) off.
// Loops play In turn (one after the other, as the Form says) or Together (each loop is a layer with its own cycle).
// Held MIDI keys steer it (Keys): Fence (the keys are the fenced notes), Move (the lowest key transposes the loops) or
// Step (each key plays the next chord, the clock does not move the loop).
import type { Check, Core, Note, NoteOut } from "./types_model.ts";
import { CHROMATIC, clusters, corners, degOf, hexDist, mod, moveOf, noteAt, onPaper, ringOf, semisOf, stepKey, tuningOf, voiceOf, voicing, type Move, type Tri, type Tuning, type Vx } from "./lattice_model.ts";
export { stepKey };
import { SCENES } from "./scenes_model.ts";

/** what a step can carry, set in the lanes */
export interface Step {
	/** ratchet: 2, 3 or 4 repeats, evenly inside the step (as many as fit at least 1/32 apart) */
	r?: number;
	/** accent */
	a?: number;
	/** length in steps of 1/16 (at Speed ×1) */
	l?: number;
	/** nudge: extra time before this note, in 1/32 (negative = earlier); the notes after it move along (round 7) */
	n?: number;
	/** before round 7: the nudge in 1/16. Read as n = 2·d (nudgeOf); migrateState and setStep turn it into n */
	d?: number;
}
export interface Part {
	/** the fenced notes, lattice coordinates; one touching group */
	hubs: Vx[];
	/** the chord on beat 1 of this part; null = the major chord on its first note */
	start: Tri | null;
	/** the lattice move this ring has made since it was created (lattice.ts): voices and steps travel with it */
	o?: Vx;
	/** per move of the ring (its edge, relative to o; the strike: its chord) and voice: lattice.ts stepKey */
	steps?: Record<string, Step>;
	/** silent: the loop keeps its time and plays nothing */
	mute?: boolean;
}
export interface State {
	parts: Part[];
	/** -1 = play the parts (in turn or together); else this part only (held by hand) */
	hold: number;
}

/** one event of a round: the whole chord (strike) or one voice moving */
export interface Ev {
	/** steps (1/16 at the chosen Speed) from the start of its layer's cycle, before swing; a fraction for triplets */
	t: number;
	/** sub-step (1/48 beat) from the start of its layer's cycle, after swing */
	at: number;
	/** steps (1/16 at the chosen Speed) until the next event (the last one of a round includes the rest) */
	slot: number;
	part: number;
	/** index in the part's ring */
	tri: number;
	strike: boolean;
	/** voice that moves (for a strike: the voice that closes the ring) */
	voice: number;
	move: Move;
	/** MIDI pitch of each voice in this chord */
	midi: number[];
	/** 1/32 moved by hand (the step's nudge as applied, after clamping) */
	n: number;
	/** the same in steps of 1/16 (n / 2), for faces that still count in 1/16 */
	d: number;
	/** most ratchet repeats that fit this step, at least 1/32 apart (1 to 4) */
	rmax: number;
	layer: number;
	/** sub-step (in the layer's cycle) where this event's round starts */
	from: number;
}
export interface PartC {
	hubs: Vx[];
	/** notes of the part that are not in its first group (drawn grey, not played) */
	loose: Vx[];
	ring: Tri[];
	o: Vx;
	/** octave shift in degrees (keeps every part in the register of part 1) */
	shift: number;
	/** steps of all steps round the ring */
	walk: number;
	/** steps of one round (walk plus the rest that fills up to a bar or a beat) */
	len: number;
	mute: boolean;
	/** made by held keys (Keys: Fence), not stored */
	keys: boolean;
}
/** a note of one cycle of a layer, also of a muted loop (for the face) */
export interface LNote {
	/** sub-step in the layer's cycle */
	at: number;
	voice: number;
	midi: number;
	/** sub-steps */
	len: number;
	vel: number;
	/** event index, repeat, port, track, loop (as the event log has them) */
	x: number[];
	muted: boolean;
}
/** loops that play one after the other; Together has one layer per loop */
export interface Layer {
	parts: number[];
	/** sub-steps of one cycle */
	size: number;
	from: number;
	to: number;
	notes: LNote[];
	/** the notes that sound, per sub-step of the cycle */
	table: NoteOut[][];
	/** event at each sub-step */
	cur: Int32Array;
	/** every loop of the layer is muted */
	muted: boolean;
	/** a loop that does not play now, compiled only to be shown */
	ghost: boolean;
}
export interface KeysC {
	/** 0 Fence, 1 Move, 2 Step */
	mode: number;
	/** keys are held and change what plays */
	active: boolean;
	/** Fence: the part made from the keys, -1 = none */
	part: number;
	/** each held pitch class that is not in Live's scale, and the scale note it became */
	snapped: [number, number][];
	/** Move: the lattice move of every loop, and the transposition in degrees */
	move: Vx;
	shift: number;
	/** Move: the key, and the first fenced note's pitch before the move */
	key: number;
	ref: number;
}
export interface Compiled {
	parts: PartC[];
	/** the loops that play, in order (Together: each in its own layer) */
	play: number[];
	events: Ev[];
	layers: Layer[];
	together: boolean;
	/** sub-steps of one step of 1/16 at this Speed */
	U: number;
	/** sub-steps of the whole loop: the least common multiple of the layers that sound */
	size: number;
	/** steps of the whole loop (size / U) */
	steps: number;
	closed: boolean;
	tu: Tuning;
	/** Notes = Chromatic while Live's scale has fewer notes: the user's choice against Live's tuning */
	against: boolean;
	keys: KeysC;
}
/** Step mode: which key set was held, where each layer is, and the notes still to come */
export interface Mem {
	prev: number[];
	pos: number[];
	queue: { k: number; n: NoteOut }[];
}

import { LENGTH_SUB, LENGTHS, lengthIx, RATE_SUB, RATES, rateIx, SUB } from "./rates_model.ts";
export { LENGTHS, lengthIx, migrateParams, OLD_LENGTH, OLD_RATE, RATE_SUB, RATES, rateIx, SUB } from "./rates_model.ts";
export const SWINGS = ["50%", "54%", "58%", "63%", "67%", "71%", "75%"];
export const SPEEDS = ["×¼", "×½", "×1", "×1½", "×2", "×4"];
export const SPEEDV = [0.25, 0.5, 1, 1.5, 2, 4];
export const KEYS = ["Fence", "Move", "Step"];
export const VOICES = ["Low", "Mid", "High"];
export const OCTS = ["−2", "−1", "0", "+1", "+2"];
const BAR = 16 * SUB;
const BEAT = 4 * SUB;
const LONGEST = BAR; // sub-steps: a note rings at most one bar (no drone)
const MINREP = SUB / 2; // sub-steps: ratchet repeats are at least 1/32 apart, so they can be told apart (and drawn apart)

/** sub-steps (at ×1) of a voice's Rate */
export const rateSub = (p: Record<string, number>, voice: number) => RATE_SUB[Math.round(p[["pLow", "pMid", "pHigh"][voice]])];
/** steps of 1/16 of a voice's Rate: 2/3 for 1/16T, 3/2 for 1/16D */
export const rateOf = (p: Record<string, number>, voice: number) => rateSub(p, voice) / SUB;
/** steps of 1/16 of a voice's Length (Infinity = Full) */
export const lengthOf = (p: Record<string, number>, voice: number) => LENGTH_SUB[Math.round(p[["lLow", "lMid", "lHigh"][voice]])] / SUB;
export const isOn = (p: Record<string, number>, voice: number) => p[["vLow", "vMid", "vHigh"][voice]] > 0.5;
export const octOf = (p: Record<string, number>, voice: number) => Math.round(p[["oLow", "oMid", "oHigh"][voice]]) - 2;
/** sub-steps of one step at the chosen Speed: 48, 24, 12, 8 (triplets), 6, 3 */
export const unitOf = (p: Record<string, number>) => SUB / SPEEDV[Math.round(p.speed ?? 2)];
/** velocity: accent 1; beat 1 and the strike a little louder than the rest; Accent sets how much quieter the rest is */
export const velOf = (p: Record<string, number>, kind: "accent" | "beat" | "plain") => (kind === "accent" ? 1 : 1 - (kind === "beat" ? 0.64 : 0.8) * (p.accent ?? 0.5));
/** the tuning in use */
export const tuningFor = (p: Record<string, number>, scale: number[]) => (p.notes > 0.5 ? CHROMATIC : tuningOf(scale));
/** the time before a note that a nudge may give, in whole 1/32: the step before it stays between 1/32 (or its Rate, when
 *  that is shorter: a 1/32T step cannot be made shorter) and 16 steps of 1/16. rate: the step's Rate in 1/16 (rateOf). */
export const clampNudge = (n: number, rate: number) => Math.max(Math.ceil(Math.min(2 * rate, 1) - 2 * rate - 1e-9), Math.min(Math.floor(32 - 2 * rate + 1e-9), Math.round(n))) + 0;
/** older faces that drag in whole 1/16: the same bounds, in 1/16 (a nudge of an odd number of 1/32 is not reachable) */
export const clampD = (d: number, rate: number) => Math.trunc(clampNudge(2 * Math.round(d), rate) / 2) + 0;
/** a step's nudge in 1/32; a step stored before round 7 has d in 1/16 */
export const nudgeOf = (st: Step | undefined) => (st?.n ?? 2 * (st?.d ?? 0)) + 0;
/** a stored step as round 7 keeps it: d (1/16) becomes n (1/32); an empty nudge is left out */
function tidyStep(st: Step): Step {
	const out: Step = { ...st };
	if (out.d !== undefined) {
		if (out.n === undefined) out.n = 2 * out.d;
		delete out.d;
	}
	if (!out.n) delete out.n;
	return out;
}
/** a state stored before round 7: every nudge from 1/16 to 1/32 (×2). Returns a new state; the notes stay the same. */
export function migrateState(s: State): State {
	return { ...s, parts: s.parts.map((q) => (q.steps ? { ...q, steps: Object.fromEntries(Object.entries(q.steps).map(([k, st]) => [k, tidyStep(st)])) } : q)) };
}
/**
 * For the face: move the note of event `ev` in time by `delta` steps of 1/`unit` (16: a plain drag, 32: a Shift-drag;
 * negative = earlier), counted from the nudge it had at the press, `from` (default: its nudge now), so a drag does not add
 * up. The notes after it move along; the step before it gets longer or shorter, but stays at least 1/32 (or its Rate when
 * that is shorter) and at most 16 steps; with unit 16 the change stays whole 1/16. Changes s (as `v.edit` hands it over);
 * returns the nudge now stored, in 1/32, or null where a note cannot move: beat 1 of a loop, a note of the keys' loop.
 * Swing applies after the nudge, to where the note lands (see compile).
 */
export function nudge(s: State, c: Compiled, p: Record<string, number>, ev: number, delta: number, unit: 16 | 32 = 32, from?: number): number | null {
	const e = c.events[ev];
	if (!e || e.strike || c.parts[e.part].keys) return null;
	const { part, key } = stepOfNote(c, s, ev, e.voice);
	const q = s.parts[part];
	const old = q.steps?.[key];
	const f = from ?? nudgeOf(old);
	let n = clampNudge(f + (unit === 16 ? 2 : 1) * Math.round(delta), rateOf(p, c.events[ev - 1].voice));
	if (unit === 16) n = f + 2 * Math.trunc((n - f) / 2) + 0;
	const st = tidyStep({ ...(old ?? {}), n });
	q.steps = { ...(q.steps ?? {}) };
	if (Object.keys(st).length) q.steps[key] = st;
	else delete q.steps[key];
	return n;
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

/** a held pitch outside the tuning's scale becomes the nearest scale note (the lower one on a tie) */
export function snapPitch(m: number, root: number, scale: number[]): number {
	const rel = mod(m - root, 12);
	if (scale.includes(rel)) return m;
	for (let d = 1; d <= 6; d++) {
		if (scale.includes(mod(rel - d, 12))) return m - d;
		if (scale.includes(mod(rel + d, 12))) return m + d;
	}
	return m;
}
/** degrees above MIDI 48 + root of a pitch that is in the tuning's scale */
const degreeOf = (m: number, root: number, tu: Tuning) => tu.scale.indexOf(mod(m - 48 - root, 12)) + tu.n * Math.floor((m - 48 - root) / 12);

/**
 * Keys: Fence. The held pitch classes become lattice notes that touch, as near as possible to the anchor (the first loop).
 * Tried from every place of the lowest key's note; the others join one by one where they touch the group.
 */
export function fenceOf(pcs: number[], root: number, tu: Tuning, anchor: Vx): Vx[] {
	const cand = pcs.map((pc) => {
		const out: Vx[] = [];
		for (let b = -1; b <= 1; b++) for (let a = -12; a <= 12; a++) if (onPaper(a, b) && noteAt(a, b, root, tu) === pc) out.push([a, b]);
		return out;
	});
	if (cand.some((c) => !c.length)) return [];
	let best: Vx[] = [];
	let bs = Infinity;
	for (const seed of cand[0]) {
		const g: Vx[] = [seed];
		for (let i = 1; i < cand.length; i++) {
			let pick = cand[i][0];
			let pd = Infinity;
			for (const c of cand[i]) {
				if (g.some((h) => h[0] === c[0] && h[1] === c[1])) continue;
				const d = Math.min(...g.map((h) => hexDist(h, c))) * 100 + hexDist(c, anchor);
				if (d < pd) {
					pd = d;
					pick = c;
				}
			}
			g.push(pick);
		}
		const score = (clusters(g).length - 1) * 10000 + g.reduce((s, h) => s + Math.max(...g.map((k) => hexDist(h, k))), 0) * 10 + g.reduce((s, h) => s + hexDist(h, anchor), 0);
		if (score < bs) {
			bs = score;
			best = g;
		}
	}
	return best;
}

export const core: Core<State, Compiled, Mem | undefined> = {
	voices: 3,
	host: { bpm: 100, root: 2, scaleName: "Minor" },
	params: [
		{ id: "notes", name: "Notes", labels: ["Scale", "Chromatic"], def: 0, info: "Scale: Live's root and scale, every note in it. Chromatic: all twelve notes, also outside Live's scale. In the settings." },
		{ id: "turn", name: "Turn", labels: ["Left", "Right"], def: 0, info: "Which way the loop goes round your notes: Left keeps them on its left (counter-clockwise), Right on its right." },
		{ id: "lap", name: "Round", labels: ["Bar", "Beat", "Free"], def: 0, info: "Where a round ends. Bar: its last step is followed by a rest up to the next bar line. Beat: up to the next beat. Free: no rest, so the loop drifts against Live's bars. In the settings." },
		{ id: "one", name: "One Voice", long: "One voice", labels: ["Off", "On"], def: 0, info: "Off: a note rings for its Length, also under the next notes. On: one note at a time; each note ends when the next one starts." },
		{ id: "swing", name: "Swing", labels: SWINGS, def: 0, info: "Delays the notes on every second 1/16: 50 % is straight, 67 % a triplet feel. A 1/32 note between two 1/16s moves half as far; triplets stay where they are." },
		{ id: "speed", name: "Speed", labels: SPEEDS, def: 2, info: "Plays every Rate faster or slower: ×½ takes twice as long, ×2 half as long. ×1½ turns the steps into triplets (six per beat)." },
		{ id: "play", name: "Play", long: "Play loops", labels: ["In turn", "Together"], def: 0, info: "In turn: the loops play one after the other, as the Form shows. Together: every loop plays at once, each round its own length, so they meet again only now and then." },
		{ id: "keys", name: "Keys", long: "Keys mode", labels: KEYS, def: 0, info: "What held MIDI keys do; they never pass through. Fence: the held notes are the fenced notes. Move: the lowest key moves the loops so that the first fenced note is that key. Step: each key plays the next chord; the clock does not move the loop. In the settings." },
		{ id: "out", name: "Out", labels: ["Ports", "Track", "Both"], def: 2, info: "Ports: each voice goes to the Port on a synth's track (Low = voice 1, Mid = 2, High = 3, of every loop). Track: all notes go on through this track. Both: both. In the settings." },
		{ id: "group", name: "Group", labels: ["A", "B", "C", "D", "E", "F", "G", "H"], def: 0, info: "Corral and its ports find each other by this letter. Use another letter for a second sequencer in the same Set. In the settings." },
		{ id: "accent", name: "Accent", long: "Accent amount", min: 0, max: 1, def: 0.5, unit: "%", info: "How much quieter the notes without an accent are: 0 % all equally loud, 50 % a clear accent, 100 % the other notes very soft. In the settings." },
		{ id: "pLow", name: "Rate", long: "Low rate", labels: RATES, def: rateIx("1/4"), info: "How long one step of the low voice takes, before the next note. D: dotted, T: triplet. Dragging a note in its lane changes one step." },
		{ id: "pMid", name: "Rate", long: "Mid rate", labels: RATES, def: rateIx("1/8"), info: "How long one step of the middle voice takes, before the next note." },
		{ id: "pHigh", name: "Rate", long: "High rate", labels: RATES, def: rateIx("1/8"), info: "How long one step of the high voice takes, before the next note." },
		{ id: "lLow", name: "Length", long: "Low length", labels: LENGTHS, def: lengthIx("Full"), info: "How long a note of the low voice rings. Full: until this voice plays again. Drag a note's right end in its lane to set one note." },
		{ id: "lMid", name: "Length", long: "Mid length", labels: LENGTHS, def: lengthIx("Full"), info: "How long a note of the middle voice rings. Full: until this voice plays again." },
		{ id: "lHigh", name: "Length", long: "High length", labels: LENGTHS, def: lengthIx("Full"), info: "How long a note of the high voice rings. Full: until this voice plays again." },
		{ id: "vLow", name: "Low", long: "Low voice on", labels: ["Off", "On"], def: 1, info: "Off: the low voice is silent. Its steps still take their time, so they become rests." },
		{ id: "vMid", name: "Mid", long: "Mid voice on", labels: ["Off", "On"], def: 1, info: "Off: the middle voice is silent. Its steps still take their time, so they become rests." },
		{ id: "vHigh", name: "High", long: "High voice on", labels: ["Off", "On"], def: 1, info: "Off: the high voice is silent. Its steps still take their time, so they become rests." },
		{ id: "oLow", name: "Low oct", long: "Low octave", labels: OCTS, def: 2, info: "Moves the low voice by whole octaves." },
		{ id: "oMid", name: "Mid oct", long: "Mid octave", labels: OCTS, def: 2, info: "Moves the middle voice by whole octaves." },
		{ id: "oHigh", name: "High oct", long: "High octave", labels: OCTS, def: 2, info: "Moves the high voice by whole octaves." },
	],
	init: () => ({ parts: [{ hubs: [[0, 0], [1, 0]], start: null }], hold: -1 }),
	compile(s, x) {
		const p = x.p;
		const left = p.turn < 0.5;
		const one = p.one > 0.5;
		const tu = tuningFor(p, x.host.scale);
		const against = p.notes > 0.5 && x.host.scale.length < 12;
		const n = tu.n;
		const root = x.host.root;
		const U = unitOf(p);
		const sw = Math.round((Math.round(p.swing) * U) / 12); // sub-steps; swing index 6 = 75 % = half a step
		const GAP = Math.max(1, Math.round(U / 4)); // sub-steps between a held note and the next note of its voice
		const lap = Math.round(p.lap);
		const out = Math.round(p.out ?? 2);
		const q = lap === 0 ? BAR : lap === 1 ? BEAT : 0;
		const mk = (hubs0: Vx[], start: Tri | null, o: Vx, mute: boolean, keys: boolean): PartC => {
			const g = clusters(hubs0);
			const hubs = g[0] ?? [];
			return { hubs, loose: g.slice(1).flat(), ring: ringOf(hubs, left, start), o, shift: 0, walk: 0, len: 0, mute, keys };
		};
		const parts: PartC[] = s.parts.map((pt) => mk(pt.hubs, pt.start, pt.o ?? [0, 0], !!pt.mute, false));
		const holdOk = s.hold >= 0 && s.hold < parts.length && parts[s.hold].ring.length > 0;
		const lead = holdOk ? s.hold : parts.findIndex((q) => q.ring.length > 0);
		// Keys
		const mode = Math.round(p.keys ?? 0);
		const held = x.host.held ?? [];
		const keys: KeysC = { mode, active: false, part: -1, snapped: [], move: [0, 0], shift: 0, key: -1, ref: -1 };
		const scaleNotes = tu.scale;
		const snap = (m: number) => {
			const y = snapPitch(m, root, scaleNotes);
			if (y !== m && !keys.snapped.some(([a]) => a === mod(m, 12))) keys.snapped.push([mod(m, 12), mod(y, 12)]);
			return y;
		};
		if (mode === 0 && held.length) {
			const pcs: number[] = [];
			for (const m of held) {
				const pc = mod(snap(m), 12);
				if (!pcs.includes(pc)) pcs.push(pc);
			}
			const a = lead >= 0 ? parts[lead].hubs : [];
			const anchor: Vx = a.length ? [Math.round(a.reduce((s2, h) => s2 + h[0], 0) / a.length), Math.round(a.reduce((s2, h) => s2 + h[1], 0) / a.length)] : [0, 0];
			const hubs = fenceOf(pcs.slice(0, 6), root, tu, anchor);
			if (hubs.length) {
				parts.push(mk(hubs, null, [0, 0], false, true));
				keys.part = parts.length - 1;
				keys.active = true;
			}
		}
		// register: part 1's home chord has its low note in the octave from MIDI 48 + root; every other part sits nearest
		const first = parts.find((q) => q.ring.length);
		const lowA = first ? voicing(first.ring[0], first.o, tu)[0] : 0;
		const oA = -Math.floor(lowA / n) * n;
		for (const q of parts) {
			if (!q.ring.length) continue;
			const lo = voicing(q.ring[0], q.o, tu)[0];
			q.shift = oA + Math.round((lowA - lo) / n) * n;
		}
		const base = 48 + root;
		const oct = [0, 1, 2].map((v) => 12 * octOf(p, v));
		const toMidi = (y: number, v: number) => base + semisOf(tu, y) + oct[v];
		// Keys: Move. Every loop moves by one lattice move, so that the lead loop's first fenced note becomes the lowest key's
		// note, by the nearest interval (at most half an octave up or down).
		if (mode === 1 && held.length && lead >= 0) {
			const L = parts[lead];
			const h0 = L.hubs[0];
			const i0 = Math.max(0, L.ring.findIndex((t) => corners(t).some(([a, b]) => a === h0[0] && b === h0[1])));
			const v0 = voiceOf(h0[0], h0[1], L.o, tu);
			const refDeg = voicing(L.ring[i0], L.o, tu)[v0] + L.shift + tu.n * octOf(p, v0);
			const key = snap(held[0]);
			// the nearest way there: the key's octave does not matter, so the loops stay in their register
			let kd = mod(degreeOf(key, root, tu) - refDeg, n);
			if (kd >= n / 2) kd -= n;
			let best: Vx = [0, 0];
			let bd = Infinity;
			for (let db = -2; db <= 2; db++)
				for (let da = -14; da <= 14; da++) {
					if (mod(tu.F * da + tu.T * db - kd, n) !== 0) continue;
					const fits = parts.every((q) => q.hubs.every(([a, b]) => onPaper(a + da, b + db)));
					const d = (fits ? 0 : 1e6) + (28 * da + 14 * db) ** 2 + (22 * db) ** 2;
					if (d < bd) {
						bd = d;
						best = [da, db];
					}
				}
			const [da, db] = best;
			for (let i = 0; i < parts.length; i++) {
				const pt = s.parts[i];
				const st = pt.start ? { a: pt.start.a + da, b: pt.start.b + db, up: pt.start.up } : null;
				const moved = mk(pt.hubs.map(([a, b]) => [a + da, b + db] as Vx), st, [parts[i].o[0] + da, parts[i].o[1] + db], parts[i].mute, false);
				moved.shift = parts[i].shift + kd - (tu.F * da + tu.T * db);
				parts[i] = moved;
			}
			keys.active = true;
			keys.move = best;
			keys.shift = kd;
			keys.key = key;
			keys.ref = toMidi(refDeg - tu.n * octOf(p, v0), v0);
		}
		if (mode === 2) keys.active = held.length > 0;
		// which loops play, and how they are grouped into layers
		const together = p.play > 0.5;
		const drawn = parts.map((_, i) => i).filter((i) => !parts[i].keys && parts[i].ring.length > 0);
		const order = holdOk ? [s.hold] : drawn;
		let groups: number[][];
		if (keys.part >= 0) groups = together ? [...order.map((i) => [i]), [keys.part]] : [[keys.part]];
		else groups = together ? order.map((i) => [i]) : order.length ? [order] : [];
		const play = groups.flat();
		// loops that do not play now (another is held, or the keys' loop plays instead) are compiled too, as silent layers,
		// so the face can show them as they will play
		const ghosts = drawn.filter((i) => !play.includes(i));
		const nPlay = groups.length;
		for (const i of ghosts) groups.push([i]);
		const stepOf = (pi: number, i: number, v: number, moving: number): Step => (parts[pi].keys ? {} : (s.parts[pi].steps?.[stepKey(parts[pi].ring, i, parts[pi].o, v, moving)] ?? {}));
		const events: Ev[] = [];
		const layers: Layer[] = [];
		let closed = true;
		const who = (e: Ev) => (e.strike && !one ? [0, 1, 2] : [e.voice]).filter((v) => isOn(p, v));
		for (let li = 0; li < groups.length; li++) {
			const from = events.length;
			const walkEnd: number[] = [];
			let t = 0;
			for (const pi of groups[li]) {
				const qq = parts[pi];
				const r = qq.ring;
				const N = r.length;
				const moves = r.map((tri, i) => moveOf(r[(i - 1 + N) % N], tri, qq.o, tu));
				// nudges in 1/32 (beat 1 has none); a nudge lengthens or shortens the step before its note
				const ns = moves.map((m, i) => (i === 0 ? 0 : clampNudge(nudgeOf(stepOf(pi, i, m.voice, m.voice)), rateOf(p, moves[i - 1].voice))));
				// in sub-steps at ×1 (whole numbers): each step is its voice's Rate plus the nudge of the next note
				const gaps = moves.map((m, i) => rateSub(p, m.voice) + (i < N - 1 ? (ns[i + 1] * SUB) / 2 : 0));
				const tick = (q12: number) => Math.round((q12 * U) / SUB); // sub-steps at ×1 -> grid sub-steps at this Speed
				const walkQ = gaps.reduce((a, b) => a + b, 0);
				const walkT = tick(walkQ);
				const lenT = q ? Math.ceil(walkT / q) * q : walkT;
				qq.walk = walkT / U;
				qq.len = lenT / U;
				// walk with real pitches, independent of the formula: the moving voice takes the nearest note of its new degree.
				// It must move at most two degrees, agree with the formula, and every voice must be home after N flips.
				const walked = voicing(r[0], qq.o, tu);
				const walk = (m: Move, want: number[]) => {
					const now = walked[m.voice];
					let d = mod(degOf(m.to[0], m.to[1], tu) - now, n);
					if (d > n / 2) d -= n;
					walked[m.voice] = now + d;
					if (Math.abs(d) > 2 || walked[m.voice] !== want[m.voice]) closed = false;
				};
				let used = 0; // sub-steps at ×1 since the round's start, exact; put on the grid once per event
				for (let i = 0; i < N; i++) {
					const vc = voicing(r[i], qq.o, tu);
					if (i > 0) walk(moves[i], vc);
					const base = t + tick(used);
					const next = i === N - 1 ? t + lenT : t + tick(used + gaps[i]);
					// swing, after the nudge (base includes it): a note that lands on an odd 1/16 moves by the swing, one on an
					// odd 1/32 by half of it (it stays halfway between its two 1/16s); triplets and other notes off the 1/32
					// grid stay where they are
					const swung = mod(base, 2 * U) === U ? sw : U % 2 === 0 && mod(base, U) === U / 2 ? Math.round(sw / 2) : 0;
					events.push({ t: base / U, at: base + swung, slot: (next - base) / U, part: pi, tri: i, strike: i === 0, voice: moves[i].voice, move: moves[i], midi: vc.map((y, j) => toMidi(y + qq.shift, j)), n: ns[i], d: ns[i] / 2, rmax: 1, layer: li, from: t });
					walkEnd.push(t + walkT);
					used += gaps[i];
				}
				walk(moves[0], voicing(r[0], qq.o, tu));
				if (walked.some((y, i) => y !== voicing(r[0], qq.o, tu)[i])) closed = false;
				t += lenT;
			}
			const to = events.length;
			const size = Math.max(1, t);
			// swing never moves a note onto or past the next one (a swung 1/16 before a 1/32T step)
			for (let i = to - 1; i >= from; i--) {
				const nextAt = i + 1 < to ? events[i + 1].at : events[from].at + size;
				if (events[i].at >= nextAt) events[i].at = nextAt - 1;
			}
			const table: NoteOut[][] = Array.from({ length: size }, () => []);
			const cur = new Int32Array(size).fill(-1);
			const E = to - from;
			for (let i = from; i < to; i++) {
				const nx = i + 1 < to ? events[i + 1].at : events[from].at + size;
				for (let k = events[i].at; k < nx; k++) cur[mod(k, size)] = i;
			}
			const after = (i: number, test: (e: Ev) => boolean) => {
				for (let j = 1; j <= E; j++) {
					const jj = from + ((i - from + j) % E);
					if (test(events[jj])) return events[jj].at + (i - from + j >= E ? size : 0);
				}
				return events[i].at + size;
			};
			const notes: LNote[] = [];
			for (let i = from; i < to; i++) {
				const e = events[i];
				const nextAny = after(i, () => true);
				// the step: until the next note, but not into the rest at the end of the round
				const end = walkEnd[i - from];
				const span = Math.min(nextAny, end) - e.at;
				e.rmax = Math.max(1, Math.min(4, Math.floor(span / MINREP)));
				const muted = parts[e.part].mute || li >= nPlay;
				for (const v of who(e)) {
					const st = stepOf(e.part, e.tri, v, e.voice);
					const nextSame = after(i, (f) => who(f).includes(v));
					const cap = (on: number) => Math.min(nextSame - on - 1, end - on, LONGEST, one ? nextAny - on : Infinity);
					const l16 = st.l ?? lengthOf(p, v);
					const want = Number.isFinite(l16) ? Math.round(l16 * U) : nextSame - e.at - GAP;
					const len = Math.max(1, Math.min(want, cap(e.at)));
					const reps = Math.max(1, Math.min(e.rmax, st.r ?? 1));
					// repeats evenly inside the step: exact when the step divides (always for 2 and 4 in a triplet step)
					const vel = velOf(p, st.a ? "accent" : e.strike || e.t % 4 === 0 ? "beat" : "plain");
					const short = Math.max(1, Math.floor((span * 3) / (4 * reps)));
					for (let k = 0; k < reps; k++) {
						const on = e.at + Math.round((k * span) / reps);
						const l = reps === 1 ? len : k < reps - 1 ? short : Math.max(1, Math.min(Math.max(short, e.at + len - on), cap(on)));
						notes.push({ at: mod(on, size), voice: v, midi: e.midi[v], len: l, vel, x: [i, k, out !== 1 ? v + 1 : 0, out !== 0 ? 1 : 0, e.part + 1], muted });
						// routing, for the event log: [event, repeat, port (1 Low, 2 Mid, 3 High; 0 = not to the ports), on this track, loop]
						if (!muted) table[mod(on, size)].push({ voice: v, degree: 0, midi: e.midi[v], len: (l / SUB) * 0.25, vel, x: [i, k, out !== 1 ? v + 1 : 0, out !== 0 ? 1 : 0, e.part + 1] });
					}
				}
			}
			layers.push({ parts: groups[li], size, from, to, notes, table, cur, muted: groups[li].every((pi) => parts[pi].mute), ghost: li >= nPlay });
		}
		const real = layers.filter((L) => !L.ghost);
		const sounding = real.filter((L) => !L.muted);
		const size = (sounding.length ? sounding : real).reduce((a, L) => lcm(a, L.size), 1);
		const whole = real.length ? size : BAR;
		return { parts, play, events, layers, together, U, size: whole, steps: whole / U, closed, tu, against, keys };
	},
	grid: () => 0.25 / SUB,
	loop: (c) => c.size * (0.25 / SUB),
	memory: (_c, x) => (Math.round(x.p.keys ?? 0) === 2 ? { prev: [], pos: [], queue: [] } : undefined),
	step(c, k, emit, x, m) {
		if (c.keys.mode !== 2) {
			for (const L of c.layers) if (!L.ghost) for (const nt of L.table[mod(k, L.size)]) emit(nt);
			return;
		}
		// Step: each new key plays the next event of every layer, as the clock would play it (repeats, lengths, accents)
		if (!m) return;
		const held = x.host.held ?? [];
		const press = held.some((h) => !m.prev.includes(h));
		m.prev = held.slice();
		if (press)
			c.layers.forEach((L, li) => {
				const E = L.to - L.from;
				if (!E || L.ghost) return;
				const i = L.from + ((m.pos[li] ?? 0) % E);
				m.pos[li] = ((m.pos[li] ?? 0) + 1) % E;
				const e = c.events[i];
				for (const nt of L.notes)
					if (nt.x[0] === i && !nt.muted) m.queue.push({ k: k + mod(nt.at - e.at, L.size), n: { voice: nt.voice, degree: 0, midi: nt.midi, len: (nt.len / SUB) * 0.25, vel: nt.vel, x: nt.x.slice() } });
			});
		for (let j = 0; j < m.queue.length; ) {
			if (m.queue[j].k <= k) {
				emit(m.queue[j].n);
				m.queue.splice(j, 1);
			} else j++;
		}
	},
	check(notes, c, x) {
		const out: Check[] = [];
		const layerOf = (nt: Note) => c.events[nt.x[0]].layer;
		const per = (f: (ns: Note[]) => number) => c.layers.reduce((a, _, li) => a + f(notes.filter((nt) => layerOf(nt) === li)), 0);
		const L = c.layers.filter((y) => !y.ghost).length;
		const each = L > 1 ? " (in each layer)" : "";
		// one voice moves at a time; only a strike sounds several notes at once (also when its notes repeat)
		const crowd = per((ns) => {
			const at = new Map<number, Note[]>();
			for (const nt of ns) {
				const key = Math.round(nt.beat * 4 * SUB);
				at.set(key, [...(at.get(key) ?? []), nt]);
			}
			let bad = 0;
			for (const [, group] of at) if (group.length > 1 && !(group.every((nt) => nt.x[0] === group[0].x[0]) && c.events[group[0].x[0]].strike)) bad++;
			return bad;
		});
		out.push({ rule: "one voice moves at a time" + each, ok: crowd === 0, detail: `${crowd} times with several new notes outside a strike` });
		// a voice never sounds twice at once
		const twice = per((ns) => {
			let bad = 0;
			for (let v = 0; v < 3; v++) {
				const mine = ns.filter((nt) => nt.voice === v).sort((a, b) => a.beat - b.beat);
				for (let i = 1; i < mine.length; i++) if (mine[i].beat <= mine[i - 1].beat + 1e-9 || mine[i - 1].beat + mine[i - 1].len > mine[i].beat + 1e-6) bad++;
			}
			return bad;
		});
		out.push({ rule: "a voice never sounds twice at once" + each, ok: twice === 0, detail: `${twice} overlaps inside a voice` });
		// with One voice on, a note is over when the next one starts
		if (x.p.one > 0.5) {
			const over = per((ns) => {
				let bad = 0;
				const sorted = [...ns].sort((a, b) => a.beat - b.beat);
				for (let i = 0; i < sorted.length; i++) {
					const later = sorted.find((m) => m.beat > sorted[i].beat + 1e-9);
					if (later && sorted[i].beat + sorted[i].len > later.beat + 1e-6) bad++;
				}
				return bad;
			});
			out.push({ rule: "one voice: a note ends before the next starts" + each, ok: over === 0, detail: `${over} notes ring into the next one` });
		}
		// small steps: inside a part, each voice moves at most two degrees of the tuning (chromatic: 1 or 2 semitones)
		const tu = c.tu;
		const base = 48 + x.host.root;
		const degree = (m: number) => tu.scale.indexOf(mod(m - base, 12)) + tu.n * Math.floor((m - base) / 12);
		let big = 0;
		let moves = 0;
		let widest = 0;
		for (const q of c.play)
			for (let v = 0; v < 3; v++) {
				const mine = notes.filter((nt) => nt.voice === v && c.events[nt.x[0]].part === q && nt.x[1] === 0).sort((a, b) => a.beat - b.beat);
				for (let i = 1; i < mine.length; i++) {
					const d = Math.abs(degree(mine[i].midi) - degree(mine[i - 1].midi));
					moves++;
					widest = Math.max(widest, Math.abs(mine[i].midi - mine[i - 1].midi));
					if (d > 2) big++;
				}
			}
		out.push({ rule: "each voice walks in small steps", ok: big === 0, detail: `${big} steps over two degrees in ${moves}; widest ${widest} semitones` });
		out.push({ rule: "every round comes home", ok: c.closed, detail: c.closed ? `${c.play.length} loops, every voice back on its note` : "a voice did not come back" });
		const longest = notes.reduce((m, nt) => Math.max(m, nt.len), 0);
		out.push({ rule: "no drone", ok: longest <= 4 + 1e-9, detail: `longest note ${longest.toFixed(3)} beats` });
		// the music rule of the family: the line of all notes, in order, mostly in steps of at most 7 semitones
		let near = 0;
		let all = 0;
		for (let li = 0; li < L; li++) {
			const line = notes.filter((nt) => layerOf(nt) === li).sort((a, b) => a.beat - b.beat || a.midi - b.midi);
			for (let i = 1; i < line.length; i++) {
				all++;
				if (Math.abs(line[i].midi - line[i - 1].midi) <= 7) near++;
			}
		}
		const share = all ? near / all : 1;
		out.push({ rule: "neighbouring notes close" + each, ok: share >= 0.5, detail: `${Math.round(share * 100)} % of steps at most 7 semitones` });
		return out;
	},
	scenes: SCENES,
};

/** the step a note belongs to: part, chord index, voice, key */
export function stepOfNote(c: Compiled, s: State, eventIndex: number, voice: number): { part: number; key: string; step: Step; ev: Ev; keys: boolean } {
	const ev = c.events[eventIndex];
	const q = c.parts[ev.part];
	const key = stepKey(q.ring, ev.tri, q.o, voice, ev.voice);
	return { part: ev.part, key, step: q.keys ? {} : (s.parts[ev.part]?.steps?.[key] ?? {}), ev, keys: q.keys };
}
