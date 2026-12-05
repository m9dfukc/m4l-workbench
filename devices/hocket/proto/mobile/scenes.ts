// Factory scenes. B(a, b, left, right, start) = a beam, S = solid plate, C = cut plate (degree, shape), Z = lead (silent weight).
// Degrees 0..15. The root (degree 0, 5, 7, 10 or 14 by scale) lies on a heavy plate; neighbours in time are close in pitch.
import type { Scene } from "../frame/types.ts";
import type { Node, State } from "./core.ts";

const B = (a: number, b: number, l: Node, r: Node, o = 0): Node => ({ n: a + b, a, o, l, r });
const S = (d: number, q = 0): Node => ({ k: 0, d, q });
const C = (d: number, q = 0): Node => ({ k: 1, d, q });
const Z: Node = { k: 2, d: 6, q: 0 };
const st = (n: Node): State => ({ root: n as State["root"] });

export const scenes: Record<string, Scene<State>> = {
	Breath: {
		note: "Five pulses left, three right: call and answer over a low root. Plates climb each time their beam comes round.",
		state: st(B(5, 3, B(3, 2, B(3, 1, S(7, 1), S(8)), S(5, 1)), B(1, 2, S(0, 1), B(2, 1, S(3, 1), B(1, 1, S(4), Z))))),
		params: { swell: 0.35, ring: 1200, mallet: 0.4, move: 1, form: 12, level: 4 },
		host: { bpm: 112, root: 2, scaleName: "Minor" },
		t: 1.3,
	},
	Cascade: {
		note: "A chain that falls: the heavy root at the top, every beam hands most pulses on to the next one, lower and softer.",
		state: st(B(1, 3, S(7, 1), B(2, 3, S(5, 1), B(1, 3, S(4), B(3, 2, S(2, 1), Z))))),
		params: { swell: 0.2, ring: 1100, move: 1, level: 2 },
		host: { bpm: 112, root: 2, scaleName: "Dorian" },
		t: 3.1,
	},
	Twin: {
		note: "A mirror: left and right are built alike, four pulses each. Left sings, right answers lower.",
		state: st(B(4, 4, B(5, 3, B(3, 1, S(10), S(8)), S(7)), B(3, 5, S(0, 1), B(3, 1, S(4), B(1, 1, S(6), Z))))),
		params: { swell: 0.3, ring: 1400, move: 2, form: 8, level: 5.5 },
		host: { bpm: 118, root: 0, scaleName: "Major" },
		t: 4.6,
	},
	Cloud: {
		note: "Two great weights, struck every eighth pulse, under a cloud of light plates. Everything rings on.",
		state: st(B(6, 2, B(3, 2, B(1, 2, S(8), B(1, 1, S(9), Z)), B(2, 1, S(6), B(1, 1, S(7), Z))), B(1, 1, S(0, 1), S(3, 1)))),
		params: { swell: 0.4, ring: 1400, mallet: 0.5, one: 0, weight: 0.4, level: 2 },
		host: { bpm: 110, root: 4, scaleName: "Major Pentatonic" },
		t: 5.1,
	},
	Trio: {
		note: "Three long slabs. Held notes of two to five steps; two of them walk, the root stays.",
		state: st(B(5, 3, B(5, 3, S(4, 3), S(2, 2)), S(0, 3))),
		params: { swell: -0.3, ring: 1300, mallet: 0.35, move: 1, level: 3 },
		host: { bpm: 112, root: 10, scaleName: "Lydian" },
		t: 2.3,
	},
	Root: {
		note: "3 to 1 under 3 to 1, every level four times slower. The melody turns over a root that comes every fourth pulse.",
		state: st(B(3, 1, B(3, 1, B(3, 1, B(2, 2, S(6), Z), S(5)), S(3, 1)), S(0, 1), 1)),
		params: { swell: 0.3, ring: 1200, move: 1, level: 1.5 },
		host: { bpm: 120, root: 3, scaleName: "Minor" },
		t: 9.1,
	},
	Tubes: {
		note: "Tall narrow bells in triplets: a turn of 54 pulses against the bar of 24. Everything rings on.",
		state: st(B(4, 2, B(2, 1, B(1, 1, C(8, -1), Z), C(7, -1)), B(1, 2, C(5, -2), B(1, 2, C(6, -1), B(1, 1, C(4, -1), Z))))),
		params: { grid: 3, form: 9, swell: 0.6, ring: 1600, mallet: 0.55, one: 0, level: 4 },
		host: { bpm: 104, root: 7, scaleName: "Major Pentatonic" },
		t: 1.1,
	},
	Drift: {
		note: "Units of 5 and 3 against the bar of 16, running free: the phrase starts somewhere else in every bar.",
		state: st(B(3, 2, B(2, 1, S(6, 1), B(1, 1, S(7), Z)), B(2, 1, B(2, 1, S(3), S(4)), S(0, 1)))),
		params: { form: 0, swell: 0.4, ring: 1000, move: 1, level: 4 },
		host: { bpm: 122, root: 4, scaleName: "Phrygian" },
		t: 4.1,
	},
	Tresillo: {
		note: "6 to 2 with 3 and 3 inside: the 3-3-2 rhythm in long notes. The harmony moves once per bar.",
		state: st(B(6, 2, B(3, 3, B(6, 2, S(8, 2), S(9)), B(6, 2, S(5, 2), B(3, 1, S(7), Z))), B(2, 2, S(0, 1), B(1, 1, S(4), Z)))),
		params: { swell: -0.3, ring: 1400, mallet: 0.35, move: 2, form: 12, level: 5 },
		host: { bpm: 112, root: 9, scaleName: "Dorian" },
		t: 2.1,
	},
	Toms: {
		note: "Low cut plates, hard accents. A turn of 6 bars, the form is 8 bars long.",
		state: st(B(5, 3, B(2, 3, C(4, -1), B(3, 1, S(6), Z)), B(1, 2, C(0, -1), B(1, 2, C(3, -1), B(1, 1, C(4, -1), Z))))),
		params: { form: 8, swell: -0.35, weight: 0.6, ring: 1300, mallet: 0.35, move: 1, level: 2.5 },
		host: { bpm: 124, root: 4, scaleName: "Minor Pentatonic" },
		t: 3.1,
	},
};
