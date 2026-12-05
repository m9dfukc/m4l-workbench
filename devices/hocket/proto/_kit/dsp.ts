// Kit sheet: a plain decaying sine.
import type { DspDef } from "../frame/types.ts";
import { t60, TWO_PI } from "../frame/util.ts";

export const dsp: DspDef = {
	displaySize: 1,
	create(sr) {
		let phase = 0;
		let inc = 0;
		let env = 0;
		let y = 0;
		const decay = t60(sr * 0.3);
		return {
			noteOn(n) {
				inc = n.hz / sr;
				env = n.vel;
			},
			stop() {
				env = 0;
			},
			process(L, R, i0, i1) {
				for (let i = i0; i < i1; i++) {
					env *= decay;
					y += (env - y) * 0.01;
					phase += inc;
					if (phase >= 1) phase -= 1;
					L[i] = R[i] = Math.sin(phase * TWO_PI) * y * 0.5;
				}
			},
			display(out) {
				out[0] = env;
			},
		};
	},
};
