// Corral's preview sound. Corral is a MIDI device; this is only a plain, neutral voice so the page can be heard:
// per note one sine with a little second harmonic, a soft attack, a gate and a short release. No feedback, no drone.
// Velocity is audible: the level follows vel² (an accent at 1.0 against 0.6 is about 9 dB) and a loud note has a little
// more second harmonic. Each voice has five slots, because Together can give one voice a note from every layer at once.
import type { DspDef } from "../frame/types.ts";
import { fixdenorm, smoothK, t60, TWO_PI } from "../frame/util.ts";

/** notes one voice can sound at once (four loops and the keys' loop, Together) */
export const SLOTS = 5;
/** level of a note of velocity v (before the voice's gain) */
export const levelOf = (v: number) => v * v;

export const dsp: DspDef = {
	displaySize: 3, // level per voice: Low, Mid, High
	create(sr, _p, voices) {
		const N = voices * SLOTS;
		const phase = new Float64Array(N);
		const inc = new Float64Array(N);
		const amp = new Float64Array(N); // smoothed gate x level
		const lvl = new Float64Array(N);
		const env = new Float64Array(N); // slow decay while the gate is open
		const left = new Float64Array(N); // samples until the gate closes
		const h2 = new Float64Array(N); // second harmonic: less for higher notes, more for loud ones
		const kOn = smoothK(4, sr);
		const kOff = smoothK(40, sr);
		const decay = t60(4 * sr);
		// Low in the middle, Mid a little left, High a little right
		const panL = [0.75, 0.88, 0.6];
		const panR = [0.75, 0.6, 0.88];
		// equal loudness: lower notes get a little more (levels follow vel², so the plain notes at 0.6 sit near -9 dB)
		const gain = [0.54, 0.48, 0.45];
		return {
			noteOn(n) {
				// a free slot of this voice (gate closed, quietest), else the one that closes first
				const b = n.voice * SLOTS;
				let s = b;
				for (let i = b; i < b + SLOTS; i++) {
					const free = left[i] <= 0;
					const best = left[s] <= 0;
					if (free && (!best || amp[i] < amp[s])) s = i;
					else if (!free && !best && left[i] < left[s]) s = i;
				}
				inc[s] = n.hz / sr;
				lvl[s] = levelOf(n.vel);
				left[s] = n.samples;
				env[s] = 1;
				h2[s] = (n.hz < 200 ? 0.3 : n.hz < 400 ? 0.2 : 0.1) + 0.25 * n.vel * n.vel;
			},
			stop() {
				left.fill(0);
			},
			process(L, R, i0, i1) {
				for (let i = i0; i < i1; i++) {
					let l = 0;
					let r = 0;
					for (let s = 0; s < N; s++) {
						if (left[s] <= 0 && amp[s] === 0) continue;
						const v = (s / SLOTS) | 0;
						const on = left[s] > 0 ? 1 : 0;
						left[s] -= on;
						const goal = on * lvl[s];
						amp[s] = fixdenorm(amp[s] + (goal - amp[s]) * (goal > amp[s] ? kOn : kOff));
						env[s] = fixdenorm(env[s] * decay);
						phase[s] += inc[s];
						if (phase[s] >= 1) phase[s] -= 1;
						const x = phase[s] * TWO_PI;
						const y = (Math.sin(x) + h2[s] * Math.sin(2 * x)) * amp[s] * (0.55 + 0.45 * env[s]) * gain[v];
						l += y * panL[v];
						r += y * panR[v];
					}
					L[i] = l;
					R[i] = r;
				}
			},
			display(out) {
				for (let v = 0; v < 3; v++) {
					let m = 0;
					for (let s = v * SLOTS; s < (v + 1) * SLOTS; s++) m = Math.max(m, amp[s]);
					out[v] = Math.sqrt(m);
				}
			},
		};
	},
};
