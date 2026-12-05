// music_model: scales, note names and pitches. Numbers as in the prototype (devices/hocket/proto/frame/util.ts).

/** Live 12 scales (semitones above the root), in the order of the Scale parameter (entry 0 there is "Live"). */
export const SCALE_NAMES = [
	"Major", "Minor", "Dorian", "Mixolydian", "Lydian", "Phrygian", "Locrian", "Whole Tone", "Minor Blues", "Minor Pentatonic",
	"Major Pentatonic", "Harmonic Minor", "Melodic Minor", "Hirajoshi", "In-Sen", "Iwato", "Kumoi", "Pelog Selisir", "Chromatic",
];
export const SCALES: Record<string, number[]> = {
	Major: [0, 2, 4, 5, 7, 9, 11],
	Minor: [0, 2, 3, 5, 7, 8, 10],
	Dorian: [0, 2, 3, 5, 7, 9, 10],
	Mixolydian: [0, 2, 4, 5, 7, 9, 10],
	Lydian: [0, 2, 4, 6, 7, 9, 11],
	Phrygian: [0, 1, 3, 5, 7, 8, 10],
	Locrian: [0, 1, 3, 5, 6, 8, 10],
	"Whole Tone": [0, 2, 4, 6, 8, 10],
	"Minor Blues": [0, 3, 5, 6, 7, 10],
	"Minor Pentatonic": [0, 3, 5, 7, 10],
	"Major Pentatonic": [0, 2, 4, 7, 9],
	"Harmonic Minor": [0, 2, 3, 5, 7, 8, 11],
	"Melodic Minor": [0, 2, 3, 5, 7, 9, 11],
	Hirajoshi: [0, 2, 3, 7, 8],
	"In-Sen": [0, 1, 5, 7, 10],
	Iwato: [0, 1, 5, 6, 10],
	Kumoi: [0, 2, 3, 7, 9],
	"Pelog Selisir": [0, 1, 3, 7, 8],
	Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
export const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
/** MIDI pitch of degree 0 for root C: Live's C2. */
export const BASE_MIDI = 48;

export interface Host {
	root: number;
	scale: number[];
	/** held chord, MIDI notes */
	held: number[];
}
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
/** A list that came from Live, made safe: 0..11, ascending, starts with 0, at least two notes; else Major. */
export function cleanScale(list: number[]): number[] {
	const s = [...new Set(list.map((x) => Math.round(x)).filter((x) => x >= 0 && x < 12))].sort((a, b) => a - b);
	return s.length >= 2 && s[0] === 0 ? s : SCALES.Major;
}
