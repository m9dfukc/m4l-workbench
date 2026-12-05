// Lasso sound: every line is a plucked string, made of harmonics only (no feedback, exact pitch).
// The crossing decides everything: where on the line = colour, angle = loudness, line length = ring, x = side.
// A note = a pluck (one phase-modulated sine, whole-number ratio, gone in 10 to 40 ms) + a body (harmonics that fade, high ones first).
// Bass, middle and top voices have their own balance of the two. Two slots per voice: a new note fades the old one out.
// gen~: per slot one phasor, one recurrence for sin(n * phase), amplitudes and decay factors in a Data, two more sines for the pluck.
import type { DspDef } from "../frame/types.ts";
import { clip, fixdenorm, smoothK, t60, TWO_PI } from "../frame/util.ts";

const H = 24;
const SLOTS = 2;
/** per class: bass, middle, top */
const TILT = [1.35, 0.9, 0.6]; // harmonic h falls like 1 / h^tilt
const CUT = [0.014, 0.005, 0.003]; // extra fall of high harmonics
const MID = [80, 170, 300]; // Hz, usual pitch
const LONG = [0.9, 0.62, 0.5]; // seconds, fade of the first harmonic on the longest line
const RATIO = [3, 4, 5]; // pluck modulator
const DEPTH = [2.6, 2.1, 1.7];
const FAST = [0.026, 0.02, 0.016]; // seconds, fade of the pluck depth
/** signs of the harmonics: this order keeps the peaks low (Rudin-Shapiro) */
const SIGN = Array.from({ length: H }, (_, k) => {
	let c = 0;
	for (let q = k; q; q >>= 1) if ((q & 3) === 3) c++;
	return c % 2 ? -1 : 1;
});
const SNAP = [0.3, 0.32, 0.32]; // pluck against body
/** loudness balance of the five voices (measured: build/hocket/lasso/measure2.py) */
export const GAIN = [0.21, 0.2, 0.2, 0.195, 0.19];

export const dsp: DspDef = {
	displaySize: 5,
	create(sr, p, voices) {
		const n = voices * SLOTS;
		const phase = new Float64Array(n);
		const inc = new Float64Array(n);
		const amp = new Float64Array(n * H);
		const dec = new Float64Array(n * H);
		const top = new Int32Array(n);
		const gate = new Float64Array(n);
		const open = new Float64Array(n);
		const left = new Float64Array(n);
		const gl = new Float64Array(n);
		const gr = new Float64Array(n);
		const pa = new Float64Array(n); // pluck level
		const pd = new Float64Array(n); // pluck depth
		const kd = new Float64Array(n);
		const kp = new Float64Array(n);
		const ratio = new Float64Array(n);
		const env = new Float64Array(n); // for the picture
		const envd = new Float64Array(n);
		const cur = new Int32Array(voices);
		const kAtt = smoothK(0.6, sr);
		const kEnd = smoothK(14, sr);
		return {
			noteOn(m) {
				const v = m.voice;
				const cls = v === 0 ? 0 : v < 3 ? 1 : 2;
				const old = v * SLOTS + cur[v];
				gate[old] = 0;
				cur[v] = (cur[v] + 1) % SLOTS;
				const s = v * SLOTS + cur[v];
				const at = m.x[0];
				const size = m.x[1];
				const pan = m.x[2];
				// a pluck point at the very end would lose the first harmonic: keep it off the edge
				const u = 0.08 + 0.84 * (0.5 - Math.abs(0.5 - clip(at, 0, 1)));
				const bright = 0.4 + 1.2 * p.pick + 0.5 * (m.vel - 0.6);
				const hmax = Math.min(H, Math.max(1, Math.floor(Math.min(0.4 * sr, 12000) / m.hz)));
				top[s] = hmax;
				const T = (0.1 + LONG[cls] * size) * Math.pow(Math.max(0.2, p.ring), 0.9);
				let pow = 0;
				for (let k = 0; k < H; k++) {
					const h = k + 1;
					const i = s * H + k;
					let w = h <= hmax ? Math.abs(Math.sin(Math.PI * h * u)) / Math.pow(h, TILT[cls] + 0.55 - 0.55 * bright) : 0;
					w *= Math.exp(-CUT[cls] * h * h * (1.6 - bright));
					// the first harmonic is never lost: the pitch stays clear
					amp[i] = (k === 0 ? Math.max(w, 0.5) : w) * SIGN[k];
					dec[i] = t60((sr * T * 6.9) / (1 + 0.3 * k));
					pow += amp[i] * amp[i];
				}
				// the ear hears high notes louder: a small balance by pitch
				const loud = (0.38 + 0.62 * m.vel) * GAIN[v] * 1.9 * Math.pow(clip(m.hz / MID[cls], 0.4, 2.5), -0.3);
				const g = loud / Math.sqrt(pow);
				for (let k = 0; k < H; k++) amp[s * H + k] *= g;
				ratio[s] = RATIO[cls];
				// the modulator must stay below the limit of the sample rate
				const room = (0.42 * sr) / m.hz / RATIO[cls] - 1.5;
				pd[s] = clip(DEPTH[cls] * (0.45 + 0.75 * bright) * (0.5 + 0.5 * m.vel), 0.2, Math.max(0.2, room));
				kd[s] = t60(sr * FAST[cls] * 6.9);
				pa[s] = loud * SNAP[cls] * (0.5 + 0.5 * m.vel);
				kp[s] = t60(sr * FAST[cls] * 2.6 * 6.9);
				phase[s] = 0;
				inc[s] = m.hz / sr;
				gate[s] = 1;
				open[s] = 0;
				left[s] = m.samples;
				const x = clip(0.5 + 0.5 * pan * (cls === 0 ? 0.25 : 0.9), 0, 1);
				gl[s] = Math.cos((x * Math.PI) / 2) * 1.1;
				gr[s] = Math.sin((x * Math.PI) / 2) * 1.1;
				env[s] = 0.35 + 0.65 * m.vel;
				envd[s] = t60(sr * T * 3.2);
			},
			stop() {
				gate.fill(0);
			},
			process(L, R, i0, i1) {
				for (let i = i0; i < i1; i++) {
					let l = 0;
					let r = 0;
					for (let s = 0; s < n; s++) {
						if (open[s] < 1e-5 && gate[s] === 0) continue;
						if (left[s] > 0) {
							left[s]--;
							if (left[s] <= 0) gate[s] = 0;
						}
						open[s] = fixdenorm(open[s] + (gate[s] - open[s]) * (gate[s] > open[s] ? kAtt : kEnd));
						phase[s] += inc[s];
						if (phase[s] >= 1) phase[s] -= 1;
						const th = phase[s] * TWO_PI;
						// sin(h * th) = 2 cos(th) sin((h-1) th) - sin((h-2) th)
						const c2 = 2 * Math.cos(th);
						let a = 0;
						let b = Math.sin(th);
						let y = 0;
						const o = s * H;
						for (let k = 0; k < top[s]; k++) {
							y += b * amp[o + k];
							amp[o + k] *= dec[o + k];
							const d = c2 * b - a;
							a = b;
							b = d;
						}
						// the pluck
						y += pa[s] * Math.sin(th + pd[s] * Math.sin(ratio[s] * th));
						pd[s] *= kd[s];
						pa[s] = fixdenorm(pa[s] * kp[s]);
						env[s] = fixdenorm(env[s] * envd[s]);
						y *= open[s];
						l += y * gl[s];
						r += y * gr[s];
					}
					// soft knee: peaks of several plucks together come down a little
					L[i] = l / (1 + 0.8 * Math.abs(l));
					R[i] = r / (1 + 0.8 * Math.abs(r));
				}
			},
			display(out) {
				for (let v = 0; v < voices; v++) {
					const s = v * SLOTS + cur[v];
					out[v] = env[s] * open[s];
				}
			},
		};
	},
};
