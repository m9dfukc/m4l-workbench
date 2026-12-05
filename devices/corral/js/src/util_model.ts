// Small pure helpers for core.ts and dsp.ts. The dsp helpers carry GenExpr's names and meaning, so a dsp ports line by line.
import type { Host, ParamDef, Params } from "./types_model.ts";

/** Live 12 scales (semitones above the root). */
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

/** Scale degree -> MIDI pitch. */
export function degreeToMidi(degree: number, octave: number, host: Host): number {
	const n = host.scale.length;
	const d = Math.round(degree);
	const o = Math.floor(d / n);
	return BASE_MIDI + host.root + host.scale[d - o * n] + 12 * (o + octave);
}
export function inScale(midi: number, host: Host): boolean {
	const pc = (((Math.round(midi) - host.root) % 12) + 12) % 12;
	return host.scale.indexOf(pc) >= 0;
}
/** "C♯2" with Live's octave numbers (MIDI 60 = C3). */
export function noteName(midi: number): string {
	const m = Math.round(midi);
	return NOTE_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 2);
}

/** Deterministic random numbers 0..1 (mulberry32). Never use Math.random. */
export function rng(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// ---- GenExpr look-alikes
export const clip = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const scale = (x: number, a: number, b: number, c: number, d: number) => c + ((x - a) / (b - a)) * (d - c);
export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export const dbtoa = (d: number) => Math.pow(10, d / 20);
/** positive modulo, like wrap(x, 0, n) */
export const wrap = (x: number, n: number) => x - n * Math.floor(x / n);
export const fixdenorm = (x: number) => (x < 1e-18 && x > -1e-18 ? 0 : x);
/** factor per sample for a -60 dB decay in n samples */
export const t60 = (n: number) => Math.exp(-6.907755278982137 / Math.max(1, n));
/** one-pole smoothing coefficient: y += (x - y) * k reaches 63 % after ms */
export const smoothK = (ms: number, sr: number) => 1 - Math.exp(-1000 / (Math.max(0.01, ms) * sr));
export const TWO_PI = 6.283185307179586;

// ---- parameters
export const pMin = (d: ParamDef) => (d.labels ? 0 : (d.min ?? 0));
export const pMax = (d: ParamDef) => (d.labels ? d.labels.length - 1 : (d.max ?? 1));
export const pInt = (d: ParamDef) => !!(d.labels || d.int || d.unit === "int" || d.unit === "st" || d.unit === "oct");
export function pClamp(d: ParamDef, v: number): number {
	const x = clip(Number.isFinite(v) ? v : d.def, pMin(d), pMax(d));
	return pInt(d) ? Math.round(x) : x;
}
export function pNorm(d: ParamDef, v: number): number {
	const lo = pMin(d);
	const hi = pMax(d);
	return hi > lo ? Math.pow(clip((v - lo) / (hi - lo), 0, 1), 1 / (d.exp ?? 1)) : 0;
}
export function pDenorm(d: ParamDef, n: number): number {
	const lo = pMin(d);
	return lo + (pMax(d) - lo) * Math.pow(clip(n, 0, 1), d.exp ?? 1);
}
export function pDefaults(defs: ParamDef[]): Params {
	const p: Params = {};
	for (const d of defs) p[d.id] = pClamp(d, d.def);
	return p;
}
const signed = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Math.round(v));
/** Value text in Live's style. */
export function pText(d: ParamDef, v: number): string {
	if (d.fmt) return d.fmt(v);
	if (d.labels) return d.labels[clip(Math.round(v), 0, d.labels.length - 1)];
	switch (d.unit) {
		case "int":
			return String(Math.round(v)).replace("-", "−");
		case "%":
			return Math.round(v * 100) + " %";
		case "dB":
			return (v <= -69.95 ? "−inf" : v.toFixed(1).replace("-", "−")) + " dB";
		case "Hz":
			return v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 1 : 2) + " kHz" : v >= 100 ? Math.round(v) + " Hz" : v.toFixed(v >= 10 ? 1 : 2) + " Hz";
		case "ms":
			return v >= 1000 ? (v / 1000).toFixed(2) + " s" : v.toFixed(v < 10 ? 1 : 0) + " ms";
		case "st":
			return signed(v) + " st";
		case "oct":
			return signed(v);
		default:
			return d.int ? String(Math.round(v)).replace("-", "−") : v.toFixed(2).replace("-", "−");
	}
}
