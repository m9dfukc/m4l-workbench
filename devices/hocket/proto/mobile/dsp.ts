// Struck bars. Feed-forward: three decaying sines per note and a few milliseconds of mallet noise.
//
// A plate under a beam of n units rings at f, n f and n(n+1)/2 f: whole numbers, so the pitch is exact.
// n = 3 gives 1 : 3 : 6 (a xylophone bar), n = 4 gives 1 : 4 : 10 (a marimba bar).
// It is struck where the beam hangs (a/n): in the middle the second partial is silent, near an end both are strong.
// Height of the plate = loudness, width = ring time. While pulses keep arriving the plate rings on; when the pulse leaves it is damped.
//
// Every voice has two slots, so a new strike never cuts the old one hard. Arrays = one History / Data cell per slot in gen~.
import type { DspDef } from "../frame/types.ts";
import { clip, dbtoa, fixdenorm, smoothK, t60, TWO_PI } from "../frame/util.ts";

const P = 3; // partials
export const dsp: DspDef = {
	displaySize: 8,
	create(sr, p, voices) {
		const N = voices * 2;
		const slot = new Int32Array(voices);
		const ph = new Float64Array(N * P);
		const inc = new Float64Array(N * P);
		const env = new Float64Array(N * P);
		const dec = new Float64Array(N * P);
		const att = new Float64Array(N); // 0..1 attack ramp
		const attInc = new Float64Array(N);
		const left = new Float64Array(N); // samples until the pulse leaves
		const damp = new Float64Array(N); // damping envelope after that
		const choke = new Float64Array(N); // factor per sample while damped
		const gl = new Float64Array(N);
		const gr = new Float64Array(N);
		const nEnv = new Float64Array(N); // mallet noise
		const nDec = new Float64Array(N);
		const nK = new Float64Array(N);
		const n1 = new Float64Array(N);
		const n2 = new Float64Array(N);
		const live = new Int32Array(N);
		let seed = 22222;
		let level = dbtoa(p.level);
		return {
			noteOn(n) {
				const old = n.voice * 2 + slot[n.voice];
				slot[n.voice] ^= 1;
				const s = n.voice * 2 + slot[n.voice];
				// the older strike of this plate dies in 25 ms
				left[old] = 0;
				choke[old] = Math.min(choke[old] || 1, t60(0.025 * sr));
				const units = n.x[0];
				const pos = n.x[1];
				const wide = n.x[2]; // ring time as a factor of Ring = width of the plate
				const mass = clip(wide * n.vel, 0, 1.2);
				const pan = n.x[3] * 0.55;
				// hard mallet, hard strike, light plate: bright. Heavy plate: round.
				const hard = (0.18 + 0.82 * p.mallet) * (0.55 + 0.45 * n.vel) * (1.4 - 0.6 * mass);
				const ratio2 = units;
				const ratio3 = (units * (units + 1)) / 2;
				const f = n.hz;
				// low plates always keep some of the second partial, so they carry on small speakers
				const m2 = Math.max(0.12 + 0.35 * clip((170 - f) / 100, 0, 1), Math.abs(Math.cos(Math.PI * pos)));
				const m3 = Math.max(0.12, Math.abs(Math.cos(TWO_PI * pos)));
				// low plates get a little more, high plates a little less
				const loud = clip(Math.pow(f / 260, -0.14), 0.75, 1.15);
				const g = n.vel * loud * 0.5;
				// ring time: wide longer, high shorter; a held note is fed by its pulses
				const own = (p.ring / 1000) * wide * clip(Math.pow(f / 200, -0.22), 0.55, 1.4);
				const ring = own + (1.15 * n.samples * n.x[4]) / sr; // x[4]: share of the note in which pulses arrive
				const r = [1, ratio2, ratio3];
				const a = [1, (1.05 * hard * m2) / (1 + 0.05 * (units - 2)), (0.7 * hard * m3) / (1 + 0.07 * (units - 2))];
				for (let q = 0; q < P; q++) {
					const fq = f * r[q];
					const i = s * P + q;
					ph[i] = 0;
					inc[i] = fq / sr;
					env[i] = fq < sr * 0.45 ? g * a[q] * clip((9000 - fq) / 5000, 0, 1) : 0;
					dec[i] = t60(ring * Math.pow(r[q], -0.62) * sr);
				}
				att[s] = 0;
				attInc[s] = 1 / ((0.0045 - 0.003 * p.mallet) * sr);
				left[s] = n.samples;
				damp[s] = 1;
				choke[s] = t60((n.x[5] > 0.5 ? 0.035 : clip(0.34 * own, 0.05, 2)) * sr);
				gl[s] = Math.cos((pan + 1) * Math.PI * 0.25);
				gr[s] = Math.sin((pan + 1) * Math.PI * 0.25);
				nEnv[s] = g * 0.5 * hard;
				nDec[s] = t60((0.03 - 0.016 * p.mallet) * sr);
				nK[s] = smoothK(1000 / (TWO_PI * clip(f * (1.5 + 4 * p.mallet), 250, 5000)), sr);
				live[s] = 1;
			},
			stop() {
				for (let s = 0; s < N; s++) {
					left[s] = 0;
					choke[s] = Math.min(choke[s] || 1, t60(0.08 * sr));
				}
			},
			process(L, R, i0, i1) {
				const lv = dbtoa(p.level);
				const kLv = smoothK(20, sr);
				for (let i = i0; i < i1; i++) {
					L[i] = 0;
					R[i] = 0;
					seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
					const white = seed * 4.656612873077393e-10;
					level += (lv - level) * kLv;
					for (let s = 0; s < N; s++) {
						if (live[s] === 0) continue;
						let y = 0;
						let e = 0;
						for (let q = s * P; q < s * P + P; q++) {
							y += Math.sin(ph[q] * TWO_PI) * env[q];
							e += env[q];
							ph[q] += inc[q];
							if (ph[q] >= 1) ph[q] -= 1;
							env[q] = fixdenorm(env[q] * dec[q]);
						}
						n1[s] = fixdenorm(n1[s] + (white * nEnv[s] - n1[s]) * nK[s]);
						n2[s] = fixdenorm(n2[s] + (n1[s] - n2[s]) * nK[s]);
						nEnv[s] = fixdenorm(nEnv[s] * nDec[s]);
						y += (n1[s] - n2[s]) * 2;
						if (att[s] < 1) att[s] = Math.min(1, att[s] + attInc[s]);
						const w = att[s] * att[s] * (3 - 2 * att[s]);
						if (left[s] > 0) left[s] -= 1;
						else damp[s] *= choke[s];
						y *= w * damp[s] * level;
						L[i] += y * gl[s];
						R[i] += y * gr[s];
						if (e * damp[s] < 1e-6 && att[s] >= 1) live[s] = 0;
					}
				}
			},
			display(out) {
				for (let v = 0; v < 8; v++) {
					const s = v * 2 + slot[v];
					out[v] = live[s] ? env[s * P] * damp[s] : 0;
				}
			},
		};
	},
};
