// Interlace: parameters and the note emitter. The rule, the gestures and the tables are in cloth.ts, the presets in scenes.ts.
import type { Core, Emit } from "../frame/types.ts";
import { type Compiled, checkCloth, compileCloth, RATES, RINGS, ROWS, type State, STEPS } from "./cloth.ts";
import { scenes, start } from "./scenes.ts";

export * from "./cloth.ts";

export const core: Core<State, Compiled> = {
	voices: ROWS,
	host: { bpm: 116, root: 9, scaleName: "Minor Pentatonic" },
	params: [
		{ id: "rate", name: "Step", labels: ["1/4", "1/8", "1/8T", "1/16", "1/16T", "1/32"], def: 3, info: "Length of one step." },
		{ id: "steps", name: "Steps", long: "Steps per Loop", labels: STEPS.map(String), def: 5, info: "Steps in one loop. Nothing is tied on the last step: there the loop closes." },
		{ id: "spread", name: "Range", def: 0, min: 0, max: 3, int: true, fmt: (v) => v + " oct", info: "Octaves between the thickest and the thinnest thread. At 0 the height of a knot is its pitch: higher in the cloth is higher in sound." },
		{ id: "ring", name: "Ring", labels: RINGS.map((r) => (r ? r + (r === 1 ? " step" : " steps") : "Knot")), def: 3, info: "How long a note rings. A thread always stops when it dives; Knot lets it ring until there. With One voice the next note ends it sooner." },
		{ id: "one", name: "One voice", labels: ["Off", "On"], def: 1, info: "On: each note ends when the next one starts, so only one thread is heard. Off: threads may sing together." },
		{ id: "accent", name: "Accent", def: 0.3, min: 0, max: 1, unit: "%", info: "How much louder a thread sings after a long rest." },
		{ id: "octave", name: "Octave", def: 0, min: -2, max: 2, unit: "oct", info: "Moves all threads by octaves." },
		{ id: "tone", name: "Bright", def: 0.5, min: 0, max: 1, unit: "%", info: "Brightness of all threads, and how much breath noise starts a note." },
		{ id: "body", name: "Decay", def: 900, min: 80, max: 4000, exp: 2.5, unit: "ms", fmt: (v) => (v / 1000).toFixed(v < 1000 ? 2 : 1) + " s", info: "Fade time of a held note, in seconds." },
		{ id: "level", name: "Level", def: 0, min: -24, max: 6, unit: "dB", info: "Output level." },
		...Array.from({ length: ROWS }, (_, t) => ({ id: "on" + t, name: String(t + 1), long: `Thread ${t + 1}`, labels: ["Out", "In"], def: 1, info: "Lifts a thread out of the cloth: its notes become rests. 1 is the thickest thread, 6 the thinnest." })),
	],
	init: () => start(),
	compile: (s, x) => compileCloth(s, x.p),
	grid: (_c, x) => RATES[x.p.rate],
	loop(c, x) {
		return c.period * c.steps * RATES[x.p.rate];
	},
	step(c, k, emit, x) {
		const ev = c.at[k % c.at.length];
		const held = x.host.held;
		for (let i = 0; i < ev.length; i++) {
			const e = ev[i];
			if (!c.on[e.over]) continue;
			const out: Parameters<Emit>[0] = {
				voice: e.over,
				degree: c.tune[e.gap] + e.shift,
				octave: c.octave[e.over],
				len: e.sung * RATES[x.p.rate],
				vel: e.vel,
				x: [e.gap],
			};
			// held notes: the gaps take the notes of the chord, from low to high, again and again an octave higher
			if (held.length) out.midi = held[e.gap % held.length] + 12 * Math.floor(e.gap / held.length) + 12 * c.octave[e.over];
			emit(out);
		}
	},
	check: checkCloth,
	scenes,
};

