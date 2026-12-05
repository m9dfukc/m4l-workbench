// Template voice engine: one sine per voice, exponential decay, gate. In gen~ each array is one History per voice.
import type { DspDef } from "../frame/types.ts";
import { fixdenorm, smoothK, t60, TWO_PI } from "../frame/util.ts";

export const dsp: DspDef = {
	displaySize: 2, // level per voice
	create(sr, p, voices) {
		const phase = new Float64Array(voices);
		const inc = new Float64Array(voices);
		const env = new Float64Array(voices); // decay
		const amp = new Float64Array(voices); // smoothed gate x velocity (no clicks)
		const vel = new Float64Array(voices);
		const left = new Float64Array(voices); // samples until the gate closes
		const kAmp = smoothK(1.5, sr);
		return {
			noteOn(n) {
				inc[n.voice] = n.hz / sr;
				env[n.voice] = 1;
				vel[n.voice] = n.vel;
				left[n.voice] = n.samples;
			},
			stop() {
				left.fill(0);
			},
			process(L, R, i0, i1) {
				const decay = t60((p.decay * sr) / 1000);
				for (let i = i0; i < i1; i++) {
					let l = 0;
					let r = 0;
					for (let v = 0; v < voices; v++) {
						const on = left[v] > 0 ? 1 : 0;
						left[v] -= on;
						amp[v] = fixdenorm(amp[v] + (on * vel[v] - amp[v]) * kAmp);
						env[v] = fixdenorm(env[v] * decay);
						phase[v] += inc[v];
						if (phase[v] >= 1) phase[v] -= 1;
						const y = Math.sin(phase[v] * TWO_PI) * env[v] * amp[v] * 0.7;
						l += y * (v === 0 ? 0.8 : 0.45);
						r += y * (v === 0 ? 0.45 : 0.8);
					}
					L[i] = l;
					R[i] = r;
				}
			},
			display(out) {
				for (let v = 0; v < 2; v++) out[v] = env[v] * amp[v];
			},
		};
	},
};
