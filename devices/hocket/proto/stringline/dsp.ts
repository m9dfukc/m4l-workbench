// One voice per train: a tuned rail, struck by the axles, ringing while the train stands on it.
// Strike: two modes of a free bar (2.756 f, 5.404 f) and a short tick, once per car, the first one exactly on the grid.
// Body:   five harmonics. Up trains sound the odd ones (1 3 5 7 9), down trains 1 and the even ones (2 4 6 8).
//         Where an up train hands its pitch to a down train, the spectrum changes sides.
// Feed-forward only: oscillators x envelopes. A train that runs is silent.
import type { DspDef } from "../frame/types.ts";
import { clip, fixdenorm, mix, smoothK, t60, TWO_PI } from "../frame/util.ts";

const N = 8; // voices
const H = 5; // partials
const RING = 12;
/** start phases of the partials, down then up: chosen so that they do not peak together */
const SPREAD = [0, 0.14, 4.88, 5.15, 5.84, 0, 5.73, 1.03, 5.06, 6.19];
const BAR1 = 2.756;
const BAR2 = 5.404;

export const dsp: DspDef = {
	displaySize: N + 1 + 2 * RING, // level per train; number of Hold changes; the last RING changes: beat, code
	create(sr, p) {
		const F = () => new Float64Array(N);
		const phase = F(); // of the fundamental, 0 .. 1
		const inc = F();
		const ph1 = F();
		const ph2 = F();
		const gate = F(); // samples left
		const amp = F(); // gate, smoothed
		const fast = F(); // falls to the body
		const slow = F(); // lets the body die
		const bright = F(); // falls: high partials go first
		const open = F(); // partial ratio at the attack
		const vel = F();
		const up = F();
		const strike = F(); // strike level, smoothed
		const hit = F(); // strike target
		const left = F(); // strikes still to come
		const wait = F(); // samples to the next one
		const gap = F();
		const force = F();
		const tick = F();
		const level = F();
		const panL = F();
		const panR = F();
		const seed = new Int32Array(N);
		const last = F();
		for (let v = 0; v < N; v++) seed[v] = 12345 + v * 7919;
		// partial numbers: [down, up] x H
		const num = [1, 2, 4, 6, 8, 1, 3, 5, 7, 9];
		const kOn = smoothK(1.4, sr);
		const kOff = smoothK(16, sr);
		const kHit = smoothK(0.35, sr);
		const kPan = smoothK(20, sr);
		// changes of the Hold parameter, with their beat: the face needs them to draw what the line did
		const ring = new Float64Array(2 * RING);
		let changes = 0;
		let knob = 0;
		const load = new Float64Array(4096); // how much sounds, per sample of the block
		return {
			noteOn(n) {
				const v = n.voice;
				const x = n.x;
				gate[v] = n.samples;
				if (n.vel <= 0) return; // tie: it only stands longer
				// one voice: this note ends all others
				if (x[6] > 0) for (let u = 0; u < N; u++) if (u !== v) gate[u] = 0;
				const hz = n.hz;
				inc[v] = hz / sr;
				vel[v] = 0.5 + 0.5 * n.vel;
				up[v] = x[4];
				fast[v] = 1;
				slow[v] = 1;
				bright[v] = 1;
				// fast trains are bright, slow ones dark; a hard stop is brighter than a soft one
				open[v] = clip(0.2 + 0.17 * (4 - x[2]) / 3 + 0.16 * n.vel, 0, 0.6);
				left[v] = x[3];
				wait[v] = 0;
				gap[v] = (0.016 + 0.007 * x[2]) * sr;
				force[v] = 0.35 + 0.65 * n.vel;
				// low notes a little quieter in level but not in loudness; high ones softer
				level[v] = 0.58 * Math.pow(clip(hz, 60, 1500) / 260, hz < 260 ? 0.1 : -0.28);
			},
			stop() {
				gate.fill(0);
				left.fill(0);
				changes = 0;
				knob = 0;
			},
			process(L, R, i0, i1, beat, step) {
				if (step > 0 && p.hold !== knob) {
					knob = p.hold;
					const o = 2 * (changes++ % RING);
					ring[o] = beat;
					ring[o + 1] = p.hold + 16 * p.hlen;
				}
				const tone = p.tone;
				const rail = p.strike * 0.34;
				const kFast = t60(p.decay * sr);
				const kSlow = t60((2.4 + 5 * p.decay) * sr);
				const kBright = t60(0.8 * p.decay * sr);
				const kRing = t60(0.11 * sr);
				const kTick = t60(0.012 * sr);
				const nyq = 0.42;
				for (let v = 0; v < N; v++) {
					// constant within the block: partial limits
					const f = inc[v];
					const b1 = BAR1 * f < nyq ? 1 : 0;
					const b2 = BAR2 * f < nyq ? 1 : 0;
					const set = up[v] > 0.5 ? H : 0;
					const side = (v % 2 ? -1 : 1) * 0.7 * (0.45 + 0.18 * (v >> 1));
					const tl = Math.cos((side + 1) * Math.PI * 0.25) * 1.2;
					const tr = Math.sin((side + 1) * Math.PI * 0.25) * 1.2;
					for (let i = i0; i < i1; i++) {
						if (v === 0) {
							L[i] = 0;
							R[i] = 0;
							load[i - i0] = 0;
						}
						panL[v] += (tl - panL[v]) * kPan;
						panR[v] += (tr - panR[v]) * kPan;
						const on = gate[v] > 0 ? 1 : 0;
						gate[v] -= on;
						amp[v] = fixdenorm(amp[v] + (on - amp[v]) * (on ? kOn : kOff));
						fast[v] = fixdenorm(fast[v] * kFast);
						slow[v] = fixdenorm(slow[v] * kSlow);
						bright[v] = fixdenorm(bright[v] * kBright);
						// axles
						if (left[v] > 0) {
							if (wait[v] <= 0) {
								hit[v] = force[v];
								tick[v] = force[v];
								force[v] *= 0.72;
								left[v] -= 1;
								wait[v] = gap[v];
							}
							wait[v] -= 1;
						}
						hit[v] = fixdenorm(hit[v] * kRing);
						tick[v] = fixdenorm(tick[v] * kTick);
						strike[v] = fixdenorm(strike[v] + (hit[v] - strike[v]) * kHit);
						phase[v] += f;
						if (phase[v] >= 1) phase[v] -= 1;
						ph1[v] += BAR1 * f;
						if (ph1[v] >= 1) ph1[v] -= 1;
						ph2[v] += BAR2 * f;
						if (ph2[v] >= 1) ph2[v] -= 1;
						// body: partial h has the amplitude ratio^h
						const ratio = mix(0.16, 0.2 + open[v] + 0.28 * (tone - 0.5) + 0.12 * tone, 0.3 + 0.7 * bright[v]) * (0.55 + 0.9 * tone);
						const q = ratio > 0.86 ? 0.86 : ratio;
						let a = 1;
						let s = 0;
						let sum = 0;
						for (let h = 0; h < H; h++) {
							const m = num[set + h];
							const k = m * f;
							const g = k < nyq ? a : 0;
							s += Math.sin(phase[v] * m * TWO_PI + SPREAD[set + h]) * g;
							sum += a * a;
							a *= q;
						}
						s /= Math.sqrt(sum);
						const env = amp[v] * vel[v] * (0.78 + 0.22 * fast[v]) * slow[v];
						// strike: bar modes and a tick (noise, differentiated)
						seed[v] = (Math.imul(seed[v], 1664525) + 1013904223) | 0;
						const ns = seed[v] / 2147483648;
						const hp = ns - last[v];
						last[v] = ns;
						const st = strike[v] * (b1 * Math.sin(ph1[v] * TWO_PI) + b2 * 0.5 * strike[v] * Math.sin(ph2[v] * TWO_PI)) * 0.7 + tick[v] * hp * 0.5;
						const y = (s * env + st * rail * (0.25 + 0.75 * amp[v])) * level[v];
						load[i - i0] += env * env;
						L[i] += y * panL[v];
						R[i] += y * panR[v];
					}
				}
				// several trains at once: each a little softer, so that a chord is not much louder than a note
				for (let i = i0; i < i1; i++) {
					const a = load[i - i0];
					const g = 1 / Math.sqrt(Math.sqrt(1 + a * a * 5));
					L[i] *= g;
					R[i] *= g;
				}
			},
			display(out) {
				for (let v = 0; v < N; v++) out[v] = amp[v] * slow[v];
				out[N] = changes;
				for (let i = 0; i < 2 * RING; i++) out[N + 1 + i] = ring[i];
			},
		};
	},
};
