// Baseline: two voices together make one note; its pitch is the signed distance between their marks on a ruler.
// An entry says which voice comes in. New voice minus old voice = the note. Same voice twice = a rest.
import type { Check, Core, Ctx, Note, NoteOut } from "../frame/types.ts";
import { clip, degreeToMidi, mix } from "../frame/util.ts";

export const VOICES = 5;
export const LEN = 32; // ruler length in units
export const GAP = 4; // marks keep this distance, so every mark can be hit
export const STEPS = 16; // entries stored per plate; triplet rates use the first 12
export const BARS = 8;
export const GROUND = 10; // note voice of the slow pair

export interface State {
	/** positions of the five voices, 0..32, all distances different, at least 4 apart */
	marks: number[];
	/** four plates of 16 entries: a voice, or -1 = nobody enters (the pair keeps ringing) */
	plates: number[][];
	/** per bar: which plate, and which voice enters in the slow pair */
	form: { plate: number; slow: number }[];
}
/** One entry of the line, resolved. */
export interface Ev {
	k: number; // step in the loop
	nw: number;
	old: number;
	/** signed distance; 0 = rest */
	s: number;
	/** steps until the next entry */
	len: number;
	vel: number;
	bar: number;
	/** second distance in a chord, 0 = none */
	s2: number;
	old2: number;
	/** ground sounds in this rest */
	ground: boolean;
}
export interface Compiled {
	marks: number[];
	ev: Ev[];
	/** per loop step: index into ev of the entry that sounds there */
	at: Int32Array;
	/** notes to emit per loop step */
	out: NoteOut[][];
	bars: { plate: number; nw: number; old: number; s: number; shift: number; round: number }[];
	steps: number;
	grid: number;
	/** steps per bar: 16, or 12 at triplet rates */
	per: number;
}

export const isGolomb = (m: number[]): boolean => {
	const seen = new Set<number>();
	for (let i = 0; i < m.length; i++)
		for (let j = i + 1; j < m.length; j++) {
			const d = Math.abs(m[j] - m[i]);
			if (d < GAP || seen.has(d)) return false;
			seen.add(d);
		}
	return true;
};
/** Positions mark i may take so that all distances stay different. Marks may pass each other. */
export function allowed(marks: number[], i: number): number[] {
	const r: number[] = [];
	for (let p = 0; p <= LEN; p++) {
		const m = marks.slice();
		m[i] = p;
		if (isGolomb(m)) r.push(p);
	}
	return r;
}
export function moveMark(s: State, i: number, want: number): void {
	let best = s.marks[i];
	for (const p of allowed(s.marks, i)) if (Math.abs(p - want) < Math.abs(best - want)) best = p;
	s.marks[i] = best;
}
export const nearest = (marks: number[], pos: number): number => {
	let b = 0;
	for (let i = 1; i < marks.length; i++) if (Math.abs(marks[i] - pos) < Math.abs(marks[b] - pos)) b = i;
	return b;
};

export const parse = (t: string): number[] => [...t.padEnd(STEPS, ".")].map((c) => (c === "." ? -1 : Number(c)));
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Nearest note of the scale; a tie goes down. */
function snap(m: number, x: Ctx): number {
	let best = -1;
	let dist = 99;
	for (let t = Math.floor(m) - 6; t <= Math.ceil(m) + 6; t++) {
		if (x.host.scale.indexOf(mod(t - x.host.root, 12)) < 0) continue;
		if (Math.abs(t - m) < dist - 1e-9) {
			dist = Math.abs(t - m);
			best = t;
		}
	}
	return best;
}
/** harmonic d folded into two octaves: 1 <= r < 4 */
export const fold = (d: number): number => {
	let r = d;
	while (r >= 4) r /= 2;
	return r;
};
/** The line lives in two octaves, G2 to G4 in Live's names (196 to 784 Hz). */
export const LO = 55;
export const HI = 79;
/** MIDI pitch of a signed distance over the root of its bar. Steps: d scale steps. Series: overtone up, undertone down. */
export function pitch(s: number, shift: number, x: Ctx): number {
	const root = degreeToMidi(shift, 1, x.host);
	let m: number;
	if (x.p.tune < 0.5) m = degreeToMidi(shift + s, 1, x.host);
	else {
		const t = root + Math.sign(s) * 12 * Math.log2(fold(Math.abs(s)));
		const q = snap(t, x);
		m = x.p.tune > 1.5 && Math.abs(t - q) <= 0.35 ? t : q;
	}
	while (m > HI + 1e-9) m -= 12;
	while (m < LO - 1e-9) m += 12;
	return m;
}
/** The bass: the root of the bar, at least an octave below the line (49 to 98 Hz). */
export const groundPitch = (shift: number, x: Ctx): number => {
	let m = degreeToMidi(shift, -1, x.host);
	while (m < 32) m += 12;
	while (m > 43) m -= 12;
	return m;
};

const RATE = [0.5, 1 / 3, 0.25, 1 / 6, 0.125];
const RATES = ["1/8", "1/8T", "1/16", "1/16T", "1/32"];
const PER = [16, 12, 16, 12, 16];

export const core: Core<State, Compiled> = {
	voices: 11,
	host: { bpm: 112, root: 2, scaleName: "Dorian" },
	params: [
		{ id: "sharp", name: "Sharp", def: 2.4, min: 1, max: 16, exp: 2, fmt: (v) => v.toFixed(1), info: "How narrow the light is. More harmonics, thinner stripes. All of them stay in tune." },
		{ id: "fall", name: "Fade", long: "Fade", def: 6, min: 0, max: 12, unit: "dB", fmt: (v) => Math.round(v) + " dB", info: "How far a note has faded when its pair ends. The stripes narrow by the same amount." },
		{ id: "accent", name: "Accent", def: 0.7, min: 0, max: 1, unit: "%", info: "A pair that has not sounded for a while is louder. 0 % makes all notes equal." },
		{ id: "ground", name: "Bass", long: "Bass level", def: -5, min: -30, max: 0, fmt: (v) => (v <= -29.9 ? "Off" : Math.round(v).toString().replace("-", "−") + " dB"), info: "Level of the bass note that sounds in the rests of the line." },
		{ id: "tune", name: "Tune", labels: ["Scale steps", "Series", "Pure"], def: 0, info: "Steps: the distance counts scale steps. Series: overtones up and undertones down, on Live's scale. Pure: the same, tuned as exact ratios where the scale has the note." },
		{ id: "chords", name: "One voice", labels: ["On", "Some", "Off"], def: 0, info: "On: each note ends when the next one starts. Some: three voices may ring together in bars where the bass rests. Off: they may always." },
		{ id: "rate", name: "Rate", labels: RATES, def: 2, info: "Length of one step." },
		{ id: "turn", name: "Turn", def: 0, min: 0, max: 6, int: true, info: "In every second round of eight bars, bars five to eight move up by this many scale steps. The figure stays the same, and the first bars bring it home." },
	],
	init: () => SCENE_STATE.array(),
	compile(s, x) {
		const marks = s.marks;
		const turn = x.p.turn;
		const rounds = turn === 0 ? 1 : 2;
		const nb = BARS * rounds;
		const per = PER[x.p.rate];
		const steps = nb * per;
		const grid = RATE[x.p.rate];
		// slow pair: one entry per bar; same voice twice = the ground rests and the root stays
		const slow = Array.from({ length: nb }, (_, b) => s.form[b % BARS].slow);
		const n = x.host.scale.length;
		let shift = 0;
		const bars: Compiled["bars"] = [];
		for (let pass = 0; pass < 2; pass++)
			for (let b = 0; b < nb; b++) {
				const nw = slow[b];
				const old = slow[mod(b - 1, nb)];
				const d = marks[nw] - marks[old];
				if (d !== 0) {
					shift = mod(d, n);
					if (shift > n / 2) shift -= n;
				}
				const lift = Math.floor(b / BARS) === 1 && b % BARS >= 4 ? turn : 0;
				bars[b] = { plate: s.form[b % BARS].plate, nw, old, s: d, shift: shift + lift, round: Math.floor(b / BARS) };
			}
		// entries of the whole loop
		const list: { k: number; v: number }[] = [];
		for (let k = 0; k < steps; k++) {
			const b = Math.floor(k / per);
			const e = s.plates[bars[b].plate][k % per];
			if (e >= 0) list.push({ k, v: e });
		}
		const at = new Int32Array(steps).fill(-1);
		const ev: Ev[] = [];
		const m = list.length;
		const lastPair = new Map<number, number>();
		for (let pass = 0; pass < 2; pass++)
			for (let i = 0; i < m; i++) {
				const { k, v } = list[i];
				const old = list[mod(i - 1, m)].v;
				const old2 = list[mod(i - 2, m)].v;
				const bar = Math.floor(k / per);
				const len = m === 1 ? steps : mod(list[(i + 1) % m].k - k, steps);
				const d = marks[v] - marks[old];
				const key = v * VOICES + old;
				const last = lastPair.get(key);
				const now = pass * m + i;
				const nov = last === undefined ? 1 : clip((now - last) / 12, 0, 1);
				if (d !== 0) lastPair.set(key, now);
				const chord = x.p.chords > 1.5 || (x.p.chords > 0.5 && bars[bar].s === 0);
				const two = chord && d !== 0 && old2 !== v && old2 !== old;
				ev[i] = { k, nw: v, old, s: d, len, vel: d === 0 ? 0 : mix(0.9, 0.6 + 0.4 * nov, x.p.accent), bar, s2: two ? marks[v] - marks[old2] : 0, old2, ground: d === 0 && bars[bar].s !== 0 };
			}
		const out: NoteOut[][] = Array.from({ length: steps }, () => []);
		for (let i = 0; i < m; i++) {
			const e = ev[i];
			for (let j = 0; j < e.len; j++) at[(e.k + j) % steps] = i;
			const sh = bars[e.bar].shift;
			if (e.s === 0) {
				if (e.ground && x.p.ground > -29.9) out[e.k].push({ voice: GROUND, degree: 0, midi: groundPitch(sh, x), len: e.len * grid, vel: 1, x: [bars[e.bar].nw, bars[e.bar].old, 0, marks[bars[e.bar].nw], marks[bars[e.bar].nw]] });
				continue;
			}
			// in a chord the first pair lives until its older voice leaves: one entry longer, unless a rest comes
			const nx = ev[(i + 1) % m];
			const long = e.s2 !== 0 && nx.s !== 0 && nx.s2 !== 0 && m > 2 ? e.len + nx.len : e.len;
			out[e.k].push({ voice: e.nw, degree: e.s, midi: pitch(e.s, sh, x), len: long * grid, vel: e.s2 !== 0 ? e.vel * 0.5 : e.vel, x: [e.nw, e.old, e.s, marks[e.nw], marks[e.old]] });
			if (e.s2 !== 0) out[e.k].push({ voice: VOICES + e.nw, degree: e.s2, midi: pitch(e.s2, sh, x), len: e.len * grid, vel: e.vel * 0.42, x: [e.nw, e.old2, e.s2, marks[e.nw], marks[e.old2]] });
		}
		return { marks, ev, at, out, bars, steps, grid, per };
	},
	grid: (c) => c.grid,
	loop: (c) => c.steps * c.grid,
	step(c, k, emit) {
		for (const n of c.out[k % c.steps]) emit(n);
	},
	check(notes, c): Check[] {
		const line = notes.filter((n) => n.voice !== GROUND);
		let alone = 0;
		let wrong = 0;
		for (const n of line) {
			if (n.x[0] === n.x[1]) alone++;
			if (c.marks[n.x[0]] - c.marks[n.x[1]] !== n.x[2] || n.x[2] === 0) wrong++;
		}
		const onsets = new Set(line.map((n) => n.step));
		const ground = notes.filter((n) => n.voice === GROUND);
		const clash = ground.filter((g) => {
			for (const s of onsets) if (s * c.grid >= g.beat - 1e-9 && s * c.grid < g.beat + g.len - 1e-6) return true;
			return false;
		}).length;
		return [
			{ rule: "all distances differ", ok: isGolomb(c.marks), detail: c.marks.join(" ") },
			{ rule: "two voices per note", ok: alone === 0 && wrong === 0, detail: `${line.length} notes, ${alone} with one voice, ${wrong} with another distance` },
			{ rule: "ground only in rests", ok: clash === 0, detail: `${clash} of ${ground.length} ground notes meet a line note` },
		];
	},
	get scenes() {
		return SCENES;
	},
};

const form = (plates: string, slow: string) => [...plates].map((p, i) => ({ plate: "ABCD".indexOf(p), slow: Number(slow[i]) }));
const st = (marks: number[], plates: string[], f: string, slow: string) => (): State => ({ marks: marks.slice(), plates: plates.map(parse), form: form(f, slow) });
// '.' = the pair keeps ringing, the same digit twice = rest
const SCENE_STATE = {
	array: st([3, 7, 14, 20, 29], ["1.24.1.1.01.2.01", "0.10.1.1.20.1.20", "4.32.02.2.1.03..", "2420.1.1.3.421.."], "AABACABD", "01334102"),
	slow: st([2, 7, 11, 17, 31], ["1...0...1.....1.", "1.....4...3...2.", "1...4...0...0...", "4.....1.....2..."], "ABACABAD", "14402213"),
	comb: st([3, 10, 20, 24, 29], ["232.33.1.323.1.4", "402.44.3.20.11.4", "3.01.43.00.1.34.", "310.2.321.0.11.."], "AABBAACD", "00324410"),
	ring: st([0, 9, 14, 22, 32], ["3.43.11.0.2.43.1", "1.01.2.2.4.3.10.", "2.34.201.3.44..1", "3.41.013..44.2.."], "ABABCCAD", "12234420"),
	wide: st([5, 12, 16, 22, 30], ["34.2.2.10.21.0.2", "4.10.2.2.41.0.2.", "2.10.1.1.2.31.0.", "02.3.43.11.2.0.."], "ABCAABCD", "21104334"),
	glass: st([3, 8, 17, 23, 30], ["10.12.11.0......", "01.34.4.21......", "0.1.21.4.33.....", "3.10.1.34.4....."], "AABACCBD", "34430112"),
	night: st([1, 8, 12, 24, 30], ["2.....3..2...2..", "4..3....1...0...", "4...4...2....3..", "1...2.....11...."], "ABACADCB", "20014433"),
};
export const SCENES: Core["scenes"] = {
	array: { state: SCENE_STATE.array(), params: { turn: 2 }, note: "The default: one line in D Dorian, the bass sings in its rests", t: 5.1 },
	slow: { state: SCENE_STATE.slow(), params: { sharp: 1.6, fall: 3, ground: -4, chords: 2, turn: 3 }, host: { bpm: 110, root: 9, scaleName: "Minor" }, note: "Long notes that ring together: up to three voices", t: 5.2 },
	comb: { state: SCENE_STATE.comb(), params: { sharp: 3.5, fall: 7, accent: 1, turn: 4 }, host: { bpm: 126, root: 7, scaleName: "Minor Pentatonic" }, note: "Quick and dry", t: 5.4 },
	ring: { state: SCENE_STATE.ring(), params: { tune: 2, sharp: 3, fall: 6, ground: -5, turn: 2 }, host: { bpm: 116, root: 5, scaleName: "Major" }, note: "Pure tuning: overtones up, undertones down", t: 6.3 },
	wide: { state: SCENE_STATE.wide(), params: { tune: 1, sharp: 2, fall: 6, turn: 1 }, host: { bpm: 120, root: 0, scaleName: "Hirajoshi" }, note: "Overtones snapped to a five-note scale", t: 6.6 },
	glass: { state: SCENE_STATE.glass(), params: { sharp: 1.3, fall: 7, accent: 0.9, rate: 1, turn: 3 }, host: { bpm: 112, root: 4, scaleName: "Lydian" }, note: "Triplets, light and bright", t: 6.4 },
	night: { state: SCENE_STATE.night(), params: { sharp: 4, fall: 4, ground: -3, turn: 1 }, host: { bpm: 110, root: 10, scaleName: "Phrygian" }, note: "Few notes, long silences, the bass carries", t: 4.2 },
};
