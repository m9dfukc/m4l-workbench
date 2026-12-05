// Preview only. Riffle sends MIDI and makes no sound of its own; in the browser these plain stand-ins let you listen.
// With Out = Track every player uses the same stand-in (one synth); with Channels or Ports each player has its own.
// Sums of up to ten harmonics: exact pitch, no aliasing (partials fade out below 14 kHz), no feedback.
import type { Dsp, DspDef, Note, Params } from "../frame/types.ts";

const P = 10; // partials
const SLOTS = 2; // per voice: the new note and the one that fades out

/** harmonics 1..10 (signs chosen for low peaks), attack ms, decay (s to -60 dB), how much faster the top decays, sustain, release ms, level, pan */
type Timbre = { a: number[]; atk: number; dec: number; top: number; sus: number; rel: number; gain: number; pan: number; hz?: number; drop?: number; noise?: number; nhp?: number };
export const NAMES = ["Bass", "Keys", "Reed", "Glass", "Pluck", "String", "Wood", "Flute", "Kick", "Snare", "Hat", "Open Hat", "Rim"];
export const TIMBRES: Timbre[] = [
	{ a: [1, 0.55, -0.3, 0.16, -0.08, -0.04, -0.02, 0, 0, 0], atk: 3, dec: 2.6, top: 5, sus: 0.5, rel: 80, gain: 0.35, pan: 0 },
	{ a: [1, 0.2, 0.4, -0.08, 0.3, -0.04, 0.18, 0, 0.1, 0.05], atk: 2, dec: 2.2, top: 4, sus: 0.45, rel: 90, gain: 0.37, pan: -0.175 },
	{ a: [1, 0.06, -0.75, -0.05, -0.6, -0.04, -0.45, 0.03, -0.3, 0.02], atk: 14, dec: 1.6, top: 0.6, sus: 0.6, rel: 70, gain: 0.35, pan: 0.2 },
	{ a: [0.8, 0, -0.04, 0.75, 0, 0.02, -0.5, 0, 0, 0.3], atk: 1.5, dec: 3.2, top: 1.2, sus: 0.45, rel: 100, gain: 0.35, pan: 0.1 },
	{ a: [1, 0.6, 0.45, -0.35, 0.26, 0.2, -0.15, 0.1, 0.08, -0.06], atk: 2.5, dec: 2, top: 2, sus: 0.55, rel: 60, gain: 0.33, pan: -0.25 },
	{ a: [1, 0.6, -0.45, 0.36, -0.3, -0.24, 0.2, -0.16, 0.13, -0.1], atk: 45, dec: 3, top: 0.3, sus: 0.8, rel: 110, gain: 0.3, pan: -0.075 },
	{ a: [1, 0, -0.12, 0.35, 0, 0, 0, 0, 0, -0.15], atk: 2.5, dec: 2, top: 3, sus: 0.55, rel: 60, gain: 0.38, pan: 0.25 },
	{ a: [1, 0.3, 0.08, 0.05, 0.02, 0, 0, 0, 0, 0], atk: 28, dec: 2, top: 0.5, sus: 0.75, rel: 110, gain: 0.33, pan: 0.05 },
	// drum pads (fixed pitch): harmonics of a fixed tone, plus noise
	{ a: [1, 0.15, 0, 0, 0, 0, 0, 0, 0, 0], atk: 1.2, dec: 0.42, top: 2, sus: 0, rel: 120, gain: 0.5, pan: 0, hz: 52, drop: 2.6, noise: 0.02, nhp: 0.5 },
	{ a: [1, 0.4, 0.1, 0, 0, 0, 0, 0, 0, 0], atk: 1.2, dec: 0.28, top: 4, sus: 0, rel: 120, gain: 0.4, pan: 0.025, hz: 190, drop: 0.4, noise: 0.75, nhp: 0.35 },
	{ a: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], atk: 1, dec: 0.09, top: 1, sus: 0, rel: 60, gain: 0.5, pan: -0.125, hz: 400, drop: 0, noise: 0.95, nhp: 0.92 },
	{ a: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], atk: 1, dec: 0.4, top: 1, sus: 0, rel: 200, gain: 0.42, pan: -0.125, hz: 400, drop: 0, noise: 0.7, nhp: 0.92 },
	{ a: [0.8, 0, -0.7, 0, -0.5, 0, -0.3, 0, 0, 0], atk: 1, dec: 0.1, top: 2, sus: 0, rel: 60, gain: 1, pan: 0.175, hz: 420, drop: 0, noise: 0.12, nhp: 0.7 },
];

const create = (sr: number, p: Params, voices: number): Dsp => {
	const n = voices * SLOTS;
	const on = new Float64Array(n); // 1 = sounding
	const ph = new Float64Array(n);
	const inc = new Float64Array(n);
	const amp = new Float64Array(n * P);
	const dec = new Float64Array(n * P);
	const att = new Float64Array(n); // attack position 0..1
	const dAtt = new Float64Array(n);
	const env = new Float64Array(n); // decay to the sustain level
	const kEnv = new Float64Array(n);
	const sus = new Float64Array(n);
	const left = new Float64Array(n); // samples until release
	const rel = new Float64Array(n);
	const kRel = new Float64Array(n);
	const gl = new Float64Array(n);
	const gr = new Float64Array(n);
	const cur = new Int32Array(voices);
	const lvl = new Float64Array(voices);
	const noise = new Float64Array(n); // noise level
	const hp = new Float64Array(n); // noise highpass coefficient
	const hx = new Float64Array(n);
	const drop = new Float64Array(n); // pitch drop of a drum, falls to 0
	const kDrop = Math.exp(-1 / (0.018 * sr));
	let seed = 1;
	const last = new Float64Array(8);
	const ring = new Float64Array(16); // step and hand of the last eight notes (for recording two-key play)
	let w8 = 0;
	const choke = Math.exp(-6.9 / (0.012 * sr));
	return {
		noteOn(note: Note) {
			const v = note.voice;
			for (let i = 0; i < 6; i++) last[i] = note.x[i] ?? 0;
			last[5] = v;
			last[6] = note.x[6] ?? 0;
			ring[w8 * 2] = (note.x[6] ?? 0) + 1;
			ring[w8 * 2 + 1] = (note.x[0] ?? 0) * (note.x[7] ? 2 : 1); // 2 = played with a key
			w8 = (w8 + 1) & 7;
			if (note.vel <= 0) return; // a silent turn
			const T = TIMBRES[(note.x[5] ?? v) % TIMBRES.length];
			const hz = T.hz ?? note.hz;
			// Ring = One voice: whoever still sounds stops now (needed with the keys, where lengths are guesses)
			if (Math.round(p.ring) === 0) for (let i = 0; i < n; i++) if (on[i]) left[i] = 0;
			const old = v * SLOTS + cur[v];
			if (on[old]) {
				left[old] = 0;
				kRel[old] = Math.min(kRel[old], choke);
			}
			cur[v] = (cur[v] + 1) % SLOTS;
			const s = v * SLOTS + cur[v];
			// louder = brighter
			const tilt = 0.86 + 0.12 * note.vel;
			let t = 1;
			let sum = 0;
			for (let k = 0; k < P; k++) {
				const f = hz * (k + 1);
				const room = f < 9000 ? 1 : f > 14000 ? 0 : (14000 - f) / 5000;
				const a = T.a[k] * t * room;
				amp[s * P + k] = a;
				sum += a * a;
				dec[s * P + k] = k === 0 ? 1 : Math.exp((-6.9 * T.top * k) / (P * Math.max(0.05, T.dec) * sr));
				t *= tilt;
			}
			// equal loudness of the low and the high notes, roughly: a little less above 500 Hz
			const eq = Math.pow(Math.max(0.3, Math.min(1.6, 300 / hz)), 0.25);
			const g = (T.gain * (0.55 + 0.45 * note.vel * note.vel) * eq) / Math.sqrt(0.3 + sum * 0.7);
			const a = (T.pan + 1) * 0.25 * Math.PI;
			gl[s] = g * Math.cos(a) * Math.SQRT2;
			gr[s] = g * Math.sin(a) * Math.SQRT2;
			on[s] = 1;
			noise[s] = T.noise ?? 0;
			hp[s] = T.nhp ?? 0;
			hx[s] = 0;
			drop[s] = T.drop ?? 0;
			ph[s] = 0;
			inc[s] = (2 * Math.PI * hz) / sr;
			att[s] = 0;
			dAtt[s] = 1000 / (T.atk * sr);
			env[s] = 1;
			sus[s] = T.sus;
			kEnv[s] = Math.exp(-6.9 / (T.dec * Math.pow(Math.min(2, Math.max(0.4, 260 / hz)), 0.5) * sr));
			left[s] = note.samples;
			rel[s] = 1;
			kRel[s] = Math.exp(-6900 / (T.rel * 3 * sr));
		},
		stop() {
			for (let s = 0; s < n; s++) left[s] = 0;
			last.fill(0);
			ring.fill(0);
		},
		process(L, R, i0, i1) {
			for (let i = i0; i < i1; i++) L[i] = R[i] = 0;
			for (let v = 0; v < voices; v++) lvl[v] *= 0.9;
			for (let s = 0; s < n; s++) {
				if (!on[s]) continue;
				const o = s * P;
				let top = P;
				while (top > 1 && amp[o + top - 1] < 1e-5) top--;
				for (let i = i0; i < i1; i++) {
					const w = ph[s];
					const q = inc[s] * (1 + drop[s]);
					drop[s] *= kDrop;
					ph[s] = w + q > 6.283185307179586 ? w + q - 6.283185307179586 : w + q;
					// sin(kw) from sin((k-1)w) and sin((k-2)w)
					const c2 = 2 * Math.cos(w);
					let s1 = Math.sin(w);
					let s0 = 0;
					let y = 0;
					for (let k = 0; k < top; k++) {
						y += amp[o + k] * s1;
						amp[o + k] *= dec[o + k];
						const s2 = c2 * s1 - s0;
						s0 = s1;
						s1 = s2;
					}
					if (noise[s] > 0) {
						seed = (seed * 16807) % 2147483647;
						const r = seed / 1073741823.5 - 1;
						hx[s] += (r - hx[s]) * (1 - hp[s]);
						y += (r - hx[s]) * noise[s];
					}
					if (att[s] < 1) att[s] = Math.min(1, att[s] + dAtt[s]);
					env[s] *= kEnv[s];
					if (left[s] > 0) left[s]--;
					else rel[s] *= kRel[s];
					const a = att[s] * att[s] * (3 - 2 * att[s]);
					const e = a * (sus[s] + (1 - sus[s]) * env[s]) * rel[s];
					L[i] += y * e * gl[s];
					R[i] += y * e * gr[s];
				}
				const e = (sus[s] + (1 - sus[s]) * env[s]) * rel[s];
				if (e < 1e-5) on[s] = 0;
				const v = (s / SLOTS) | 0;
				if (e > lvl[v]) lvl[v] = e;
			}
		},
		display(out) {
			// 0 hand, 1 split, 2 waited, 3 4 notes taken by the forward and the backward thread, 5 player, 6 step; 8.. levels;
			// 16.. (step + 1, hand; 2 = played with a key) x 8
			for (let i = 0; i < 8; i++) out[i] = last[i];
			for (let i = 0; i < 16; i++) out[16 + i] = ring[i];
			for (let v = 0; v < voices; v++) out[8 + v] = lvl[v];
		},
	};
};

export const dsp: DspDef = { displaySize: 32, create };
