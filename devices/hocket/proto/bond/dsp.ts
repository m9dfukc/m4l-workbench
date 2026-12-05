// Bond voice: one struck (or bowed) bar per course, 16 exact harmonics. Feed-forward, no noise.
// The level of each harmonic comes with the note (x = laps of the wall), the loudness too (vel = weight of the wall).
// In gen~: every array below is one Data / History row per voice; the partial loop is a fixed for loop.
import type { DspDef } from "../frame/types.ts";
import { clip, fixdenorm, mix, smoothK, t60, TWO_PI } from "../frame/util.ts";

const N = 16;
const PAN = [0, -0.2, 0.2, -0.34, 0.34, -0.45, 0.45];

export const dsp: DspDef = {
	displaySize: 7, // level per course
	create(sr, p, voices) {
		const V = voices;
		const phase = new Float64Array(V);
		const inc = new Float64Array(V);
		const tgt = new Float64Array(V * N); // level of each partial for the current brick
		const amp = new Float64Array(V * N); // what is heard: target x envelope, smoothed (no clicks on a restrike)
		const env = new Float64Array(V * N); // decay of each partial, 1 at the strike
		const dec = new Float64Array(V * N);
		const kph = new Float64Array(V); // knock: a high harmonic that dies in some ms
		const kmul = new Float64Array(V);
		const kenv = new Float64Array(V);
		const kamp = new Float64Array(V);
		const kout = new Float64Array(V);
		const t = new Float64Array(V); // samples since the strike
		const dur = new Float64Array(V).fill(1); // length of the note in samples
		const gate = new Float64Array(V);
		const lev = new Float64Array(V);
		const gl = new Float64Array(V);
		const gr = new Float64Array(V);
		for (let v = 0; v < V; v++) {
			const a = ((PAN[v % 7] + 1) * Math.PI) / 4;
			gl[v] = Math.cos(a);
			gr[v] = Math.sin(a);
		}
		// spread phases: the same partials and levels, but a flat wave instead of one tall spike per period
		const cp = new Float64Array(N);
		const sp = new Float64Array(N);
		for (let n = 0; n < N; n++) {
			const a = (Math.PI * n * (n + 1)) / N;
			cp[n] = Math.cos(a);
			sp[n] = Math.sin(a);
		}
		const kAmp = smoothK(2.2, sr);
		const kOff = smoothK(22, sr);
		const kDec = t60(0.022 * sr);
		return {
			noteOn(n) {
				const v = n.voice;
				inc[v] = n.hz / sr;
				t[v] = 0;
				dur[v] = Math.max(1, n.samples);
				gate[v] = 1;
				// steeper spectrum for low Tone and for light bricks
				const slope = mix(1.9, 0.35, p.tone) + (1 - n.vel) * 0.4;
				// the sound has lost 14 dB when the note ends, then it is damped
				const ring = Math.max(0.3 * sr, n.samples * 4.3);
				let sum = 0;
				for (let i = 0; i < N; i++) {
					const f = n.hz * (i + 1);
					const guard = clip((12000 - f) / 4000, 0, 1);
					const a = (n.x[i] ?? (i ? 0 : 1)) * Math.pow(i + 1, -slope) * guard;
					tgt[v * N + i] = a;
					sum += a * a;
					env[v * N + i] = 1;
					dec[v * N + i] = t60(Math.max(0.06 * sr, ring / (1 + 0.28 * i)));
				}
				// same energy for every lap; high bars quieter, low bars a little louder
				const g = (n.vel * Math.pow(clip(n.hz / 220, 0.25, 16), -0.08) * 0.52) / Math.sqrt(sum + 1e-9);
				for (let i = 0; i < N; i++) tgt[v * N + i] *= g;
				kmul[v] = Math.max(6, Math.round(3400 / n.hz));
				kenv[v] = 1;
				kamp[v] = n.vel * (0.02 + 0.07 * p.tone) * clip((12000 - n.hz * kmul[v]) / 4000, 0, 1);
			},
			stop() {
				gate.fill(0);
			},
			process(L, R, i0, i1) {
				const bow = p.bow;
				for (let i = i0; i < i1; i++) {
					let l = 0;
					let r = 0;
					for (let v = 0; v < V; v++) {
						t[v] += 1;
						if (t[v] >= dur[v]) gate[v] = 0;
						// bowed: rise over 18 % of the note, fall to nothing at its end
						const u = t[v] / dur[v];
						const b = u >= 1 ? 0 : u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82;
						const bowed = b * b * (3 - 2 * b);
						const k = gate[v] > 0.5 ? kAmp : kOff;
						phase[v] += inc[v];
						if (phase[v] >= 1) phase[v] -= 1;
						// sin(n x) from sin x and cos x, exact harmonics for the price of one oscillator
						const th = phase[v] * TWO_PI;
						let s1 = Math.sin(th);
						const c2 = 2 * Math.cos(th);
						let s0 = 0;
						let d0 = 1;
						let d1 = c2 * 0.5;
						let y = 0;
						for (let n = 0; n < N; n++) {
							const j = v * N + n;
							env[j] = fixdenorm(env[j] * dec[j]);
							amp[j] = fixdenorm(amp[j] + (tgt[j] * mix(env[j], bowed, bow) * gate[v] - amp[j]) * k);
							y += (s1 * cp[n] + d1 * sp[n]) * amp[j];
							const s2 = c2 * s1 - s0;
							s0 = s1;
							s1 = s2;
							const d2 = c2 * d1 - d0;
							d0 = d1;
							d1 = d2;
						}
						kph[v] += inc[v] * kmul[v];
						if (kph[v] >= 1) kph[v] -= Math.floor(kph[v]);
						kenv[v] = fixdenorm(kenv[v] * kDec);
						kout[v] += (kenv[v] * kamp[v] * (1 - bow) - kout[v]) * k;
						y += Math.sin(kph[v] * TWO_PI) * kout[v];
						lev[v] = mix(env[v * N], bowed, bow) * gate[v];
						l += y * gl[v];
						r += y * gr[v];
					}
					// soft limit of the sum: almost straight below 0.5, never above 1.2
					l = l / Math.sqrt(1 + l * l * 0.7);
					r = r / Math.sqrt(1 + r * r * 0.7);
					L[i] = l;
					R[i] = r;
				}
			},
			display(out) {
				for (let v = 0; v < 7; v++) out[v] = lev[v];
			},
		};
	},
};
