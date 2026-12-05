// Template: two voices take turns. "Turn" steps for one, then "Turn" steps for the other; the line is a list of degrees.
import type { Core } from "../frame/types.ts";

export interface State {
	/** scale degree per step, null = rest */
	line: (number | null)[];
}
export interface Compiled {
	line: (number | null)[];
	/** which voice owns step k, for k in [0, loop) */
	owner: number[];
}

export const core: Core<State, Compiled> = {
	voices: 2,
	host: { bpm: 108, root: 2, scaleName: "Dorian" },
	params: [
		{ id: "turn", name: "Turn", def: 3, min: 1, max: 8, int: true, info: "Number of steps one voice plays before the other takes over." },
		{ id: "rate", name: "Rate", labels: ["1/8", "1/16", "1/8T"], def: 1, info: "Length of one step." },
		{ id: "gate", name: "Gate", def: 0.8, min: 0.1, max: 1, unit: "%", info: "How much of its step a note fills. At 100 % the two voices touch but never overlap." },
		{ id: "decay", name: "Decay", def: 260, min: 40, max: 2000, exp: 3, unit: "ms", info: "Time in which a note dies away." },
		{ id: "apart", name: "Apart", def: 1, min: 0, max: 2, unit: "oct", info: "Octaves between the two voices." },
	],
	init: () => ({ line: [0, 2, 4, 6, 7, 4, 2, 1, 0, 3, 5, null, 8, 5, 3, -1] }),
	compile(s, x) {
		const n = s.line.length;
		const turn = x.p.turn;
		// the pattern repeats when both the line and the turns start again
		let len = n;
		while (len % (2 * turn) !== 0) len += n;
		return { line: s.line, owner: Array.from({ length: len }, (_, k) => Math.floor(k / turn) % 2) };
	},
	grid: (_c, x) => [0.5, 0.25, 1 / 3][x.p.rate],
	loop(c, x) {
		return c.owner.length * this.grid(c, x);
	},
	step(c, k, emit, x) {
		const degree = c.line[k % c.line.length];
		if (degree === null) return;
		const voice = c.owner[k % c.owner.length];
		const first = k % x.p.turn === 0;
		emit({ voice, degree, octave: voice === 1 ? x.p.apart : 0, len: this.grid(c, x) * x.p.gate, vel: first ? 1 : 0.7 });
	},
	check(notes) {
		// never two voices at once
		let clash = 0;
		for (let i = 1; i < notes.length; i++) if (notes[i].beat < notes[i - 1].beat + notes[i - 1].len - 1e-6) clash++;
		return [{ rule: "one voice at a time", ok: clash === 0, detail: `${clash} overlaps in ${notes.length} notes` }];
	},
	scenes: {
		wide: { state: { line: [0, null, 7, 4, null, 9, 2, null, 11, 4, null, 7, -3, null, 5, 0] }, params: { turn: 2, apart: 2 }, host: { scaleName: "Minor Pentatonic", root: 9 }, t: 5.3 },
	},
};
