// util_model: the small types and helpers that the core shares with the prototype's frame (devices/hocket/proto/frame).
// No Max globals.

export type Params = Record<string, number>;

/** What Live gives the device: the Set's scale and the held notes. */
export interface Host {
	/** 0 = C .. 11 = B */
	root: number;
	/** semitones of the scale above the root, ascending, first = 0 */
	scale: number[];
	/** held MIDI notes of the chord, ascending */
	held: number[];
}
export interface Ctx {
	p: Params;
	host: Host;
}
export interface NoteOut {
	voice: number;
	degree: number;
	octave: number;
	midi: number;
	/** beats */
	len: number;
	/** 0..1 */
	vel: number;
	/** hand, share of the right hand, turns waited, dealt right, dealt left, stand-in synth, step */
	x: number[];
}
export type Emit = (n: NoteOut) => void;
export interface ParamDef {
	id: string;
	name: string;
	long?: string;
	labels?: string[];
	min?: number;
	max?: number;
	def: number;
	int?: boolean;
	unit?: string;
	info: string;
}
export interface Scene<S> {
	note: string;
	state?: S;
	params?: Params;
	/** home key and tempo of the scene: only a hint, Live's Set decides */
	host: { bpm: number; root: number; scaleName: string; held?: number[] };
	t: number;
}

export const SCALES: Record<string, number[]> = {
	Major: [0, 2, 4, 5, 7, 9, 11],
	Minor: [0, 2, 3, 5, 7, 8, 10],
	Dorian: [0, 2, 3, 5, 7, 9, 10],
	Mixolydian: [0, 2, 4, 5, 7, 9, 10],
	Lydian: [0, 2, 4, 6, 7, 9, 11],
	"Pelog Selisir": [0, 1, 3, 7, 8],
	Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
export const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
/** MIDI pitch of degree 0 for root C: Live's C2. */
export const BASE_MIDI = 48;

/** Scale degree -> MIDI pitch. */
export function degreeToMidi(degree: number, octave: number, host: Host): number {
	const n = host.scale.length;
	const d = Math.round(degree);
	const o = Math.floor(d / n);
	return BASE_MIDI + host.root + host.scale[d - o * n] + 12 * (o + octave);
}
/** "C♯2" with Live's octave numbers (MIDI 60 = C3). */
export function noteName(midi: number): string {
	const m = Math.round(midi);
	return NOTE_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 2);
}
/** Deterministic random numbers 0..1 (mulberry32). */
export function rng(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
