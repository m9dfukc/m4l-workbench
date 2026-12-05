// Kit sheet: every control once. The core only carries the parameters and plays the held notes one by one.
import type { Core } from "../frame/types.ts";
import { SCALES } from "../frame/util.ts";

const off = "Example text: what this control does.";
export const core: Core<{ steps: number[] }, { steps: number[] }> = {
	voices: 1,
	host: { bpm: 100, root: 0, scaleName: "Major", held: [60, 64, 67] },
	params: [
		{ id: "dial", name: "Dial", def: 0.35, info: off },
		{ id: "bi", name: "Bipolar", def: -5, min: -24, max: 24, unit: "st", info: off },
		{ id: "hz", name: "Tone", def: 1200, min: 40, max: 16000, exp: 3, unit: "Hz", info: off },
		{ id: "db", name: "Level", def: -6, min: -70, max: 6, unit: "dB", info: off },
		{ id: "mode", name: "Mode", labels: ["Over", "Under", "Both"], def: 1, info: off },
		{ id: "view", name: "View", labels: ["Draw", "Fold", "Rand", "Play"], def: 0, info: off },
		{ id: "scale", name: "Scale", labels: Object.keys(SCALES), def: 2, info: off },
		{ id: "on", name: "Hold", labels: ["Off", "On"], def: 1, info: off },
		{ id: "off", name: "Sync", labels: ["Off", "On"], def: 0, info: off },
		{ id: "pan", name: "Pan", def: 0.2, min: -1, max: 1, info: off },
	],
	init: () => ({ steps: [0.2, 0.8, 0.5, 0.35, 1, 0.6, 0.1, 0.7] }),
	compile: (s) => ({ steps: s.steps }),
	grid: () => 0.25,
	loop(_c, x) {
		// 8 velocities against the held notes: the pattern repeats at the least common multiple
		let n = 8;
		while (n % Math.max(1, x.host.held.length)) n += 8;
		return n * 0.25;
	},
	step(c, k, emit, x) {
		const h = x.host.held;
		if (h.length) emit({ voice: 0, degree: 0, midi: h[k % h.length], len: 0.2, vel: c.steps[k % 8] });
	},
};
