// Interlace voice engine: one harmonic tone per thread, additive, feed-forward, 12 partials.
// Two neighbouring threads have opposite sets of partials, so a handover at a knot changes the colour, not only the place.
// Only the singer sounds: the thread below is silent.
// In gen~: one instance per thread (poly~/mc), phases and envelopes are History operators, partials by the Chebyshev
// recurrence sin(n a) = 2 cos(a) sin((n-1) a) - sin((n-2) a), so a voice needs one sin and one cos per sample and tone.
import type { DspDef } from "../frame/types.ts";
import { clip, dbtoa, fixdenorm, smoothK, t60, TWO_PI } from "../frame/util.ts";

export const PARTIALS = 12;
/** family A: hollow (odd partials). family B: open (1 and the even partials). Threads alternate. */
export const inSet = (thread: number, n: number): boolean => n === 1 || (thread % 2 === 0 ? n % 2 === 1 : n % 2 === 0);

// per thread, thick to thin: trim (colour differences), attack ms, decay factor, pan, brightness offset
const TRIM = [0.797, 0.794, 1.022, 0.979, 1.26, 1.195];
/** gain by pitch: the ear hears low notes softer, so they get more level */
export const pitchGain = (hz: number): number => clip(0.45 * Math.pow(140 / hz, 0.55), 0.1, 0.7);
const ATTACK = [7, 5, 4, 3, 2.5, 2];
const DECAY = [1.25, 1.1, 1, 0.85, 0.7, 0.55];
/** how far the mix goes into the soft clip: low, so the clip only rounds rare peaks and adds almost no aliasing */
const DRIVE = 0.8;
/** level after the clip, matched to the other devices */
const OUT = 1.8;
const PAN = [-0.1, 0.12, -0.5, 0.5, -0.8, 0.8];
const BRIGHT = [0.1, 0.06, 0, -0.04, -0.1, -0.14];

/** the soft clip: a fixed curve, no memory */
export const soft = (x: number): number => {
	const c = clip(x, -3, 3);
	return (c * (27 + c * c)) / (27 + 9 * c * c);
};

/** clipped = false gives the signal that goes into the clip (only for measuring) */
export const makeDsp = (clipped: boolean): DspDef => ({
	displaySize: 6,
	create(sr, p, voices) {
		const f = () => new Float64Array(voices);
		// the thread's own tone
		const phase = f();
		const inc = f();
		const gate = f(); // samples left
		const vel = f();
		const body = f(); // decay 1 -> 0
		const spark = f(); // brightness decay
		const amp = f();
		const gain = f();
		// breath noise: band-pass around 3 x pitch
		const air = f();
		const z1 = f();
		const z2 = f();
		const cut = f();
		const gl = f();
		const gr = f();
		const kAtt = f();
		for (let v = 0; v < voices; v++) {
			const a = ((PAN[v] + 1) * Math.PI) / 4;
			gl[v] = Math.cos(a);
			gr[v] = Math.sin(a);
			kAtt[v] = smoothK(ATTACK[v] / 2.3, sr);
		}
		// partial levels per thread and set, refreshed with the tone
		const set = new Float64Array(voices * (PARTIALS + 1));
		for (let v = 0; v < voices; v++) {
			for (let n = 1; n <= PARTIALS; n++) {
				set[v * (PARTIALS + 1) + n] = inSet(v, n) ? 1 / Math.pow(n, 0.55) : 0;
			}
		}
		const kRel = smoothK(6, sr);
		let seed = 12345;
		let level = 0;
		let tone = p.tone;
		const kPar = smoothK(20, sr);
		return {
			noteOn(n) {
				const v = n.voice;
				inc[v] = n.hz / sr;
				gate[v] = n.samples;
				vel[v] = n.vel;
				body[v] = 1;
				spark[v] = 1;
				air[v] = 1;
				gain[v] = pitchGain(n.hz) * TRIM[v];
				cut[v] = clip((TWO_PI * Math.min(9000, n.hz * 3)) / sr, 0.01, 1.2);
			},
			stop() {
				gate.fill(0);
			},
			process(L, R, i0, i1) {
				const target = dbtoa(p.level);
				const airLevel = 0.02 + 0.06 * p.tone;
				const dSpark = t60(0.45 * sr);
				const dAir = t60(0.07 * sr);
				for (let i = i0; i < i1; i++) {
					level += (target - level) * kPar;
					tone += (p.tone - tone) * kPar;
					seed = (seed * 1664525 + 1013904223) | 0;
					const noise = seed / 2147483648;
					let l = 0;
					let r = 0;
					for (let v = 0; v < voices; v++) {
						// own tone
						const on = gate[v] > 0 ? 1 : 0;
						gate[v] -= on;
						const want = on * vel[v] * (0.55 + 0.45 * body[v]);
						amp[v] = fixdenorm(amp[v] + (want - amp[v]) * (want > amp[v] ? kAtt[v] : kRel));
						let y = 0;
						if (amp[v] > 1e-5) {
							body[v] *= t60Body(v);
							spark[v] *= dSpark;
							air[v] *= dAir;
							phase[v] += inc[v];
							if (phase[v] >= 1) phase[v] -= 1;
							// each partial is b times weaker than the one before: bright start, darker body
							const b = clip(0.46 + 0.42 * tone + BRIGHT[v] + spark[v] * (0.06 + 0.2 * vel[v]), 0.05, 0.96);
							y = bank(set, v, phase[v], inc[v], b) * amp[v];
							// breath
							const hp = noise * airLevel * air[v] * vel[v] - z1[v] - 0.7 * z2[v];
							z2[v] = fixdenorm(z2[v] + cut[v] * hp);
							z1[v] = fixdenorm(z1[v] + cut[v] * z2[v]);
							y += z2[v];
						}
						y *= gain[v];
						l += y * gl[v];
						r += y * gr[v];
					}
					// gentle, memoryless limit of the peaks: the same curve for every sample, no feedback
					L[i] = clipped ? soft(l * DRIVE) * level * OUT : l * DRIVE;
					R[i] = clipped ? soft(r * DRIVE) * level * OUT : r * DRIVE;
				}
			},
			display(out) {
				for (let v = 0; v < 6; v++) out[v] = amp[v];
			},
		};

		function t60Body(v: number): number {
			return 1 - Math.min(0.5, 6.907755 / Math.max(1, (p.body * DECAY[v] * sr) / 1000));
		}
		/** sum of the set's partials below 0.45 sr, each weighted by b^(n-1) */
		function bank(table: Float64Array, v: number, ph: number, dp: number, b: number): number {
			const a = ph * TWO_PI;
			const c2 = 2 * Math.cos(a);
			let s0 = 0;
			let s1 = Math.sin(a);
			let w = 1;
			let y = 0;
			const o = v * (PARTIALS + 1);
			for (let n = 1; n <= PARTIALS; n++) {
				if (n * dp > 0.42) break;
				y += s1 * w * table[o + n];
				const s2 = c2 * s1 - s0;
				s0 = s1;
				s1 = s2;
				w *= b;
			}
			return y;
		}
	},
});
export const dsp: DspDef = makeDsp(true);
