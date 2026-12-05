// Factory presets. A pattern is a list of knots: [step, gap], gap 0 = lowest.
import type { Scene } from "../frame/types.ts";
import { type Knot, PARTS, type Part, type State } from "./cloth.ts";

/** form "A B/1 A/3:-2": pattern, /side (1 upside down, 2 mirrored, 3 both), :shift in scale degrees */
function form(s: string): Part[] {
	const a = s.split(" ").map((w): Part => {
		const m = /^([AB])(?:\/(\d))?(?::(-?\d+))?$/.exec(w);
		return { pat: m && m[1] === "B" ? 1 : 0, side: Number((m && m[2]) ?? 0), shift: Number((m && m[3]) ?? 0) };
	});
	while (a.length < PARTS) a.push({ pat: 2, side: 0, shift: 0 });
	return a;
}
/** order: thread numbers 1 (thickest) .. 6 (thinnest), low row first */
const st = (a: Knot[], b: Knot[], order: string, tune: number[], f: string): State => ({ knots: [a, b], order: order.split("").map((c) => Number(c) - 1), tune, form: form(f) });

export const start = (): State => st(
	[[0, 0], [2, 0], [4, 1], [7, 0], [10, 1], [11, 4], [13, 4], [14, 2], [16, 3], [18, 2], [20, 2], [23, 3], [24, 1], [26, 0], [28, 1]],
	[[0, 0], [2, 1], [5, 0], [10, 3], [12, 2], [14, 3], [16, 2], [21, 0], [24, 1], [26, 0], [28, 1]],
	"132546",
	[0, 1, 2, 3, 5],
	"A A:-1 A/2 B",
);

export const scenes: Record<string, Scene<State>> = {
	// A: a lead that climbs, then hands back down. B: the same two rows, slower
	ladder: {
		state: st(
			[[0, 0], [1, 2], [2, 4], [7, 3], [10, 2], [12, 3], [14, 2], [16, 3], [18, 3], [20, 2], [21, 0], [24, 1], [26, 1], [28, 0], [30, 1]],
			[[0, 0], [2, 1], [4, 0], [6, 1], [8, 1], [11, 0], [16, 2], [19, 3], [22, 3], [24, 2], [26, 3]],
			"163254", [0, 2, 4, 5, 7], "A A:2 B A/2"),
		params: { body: 900, level: -2 },
		host: { scaleName: "Dorian", root: 2, bpm: 122 },
		t: 3.2,
		note: "A lead that climbs and hands back down",
	},
	// one voice answers another, handing the tone over on almost every knot
	twist: {
		state: st(
			[[0, 0], [3, 0], [4, 2], [6, 3], [8, 2], [11, 3], [16, 4], [19, 4], [20, 1], [22, 0], [24, 1], [27, 0], [29, 1]],
			[[0, 0], [2, 1], [4, 0], [6, 1], [8, 1], [9, 4], [14, 2], [16, 3], [19, 2], [22, 3], [24, 2], [27, 3]],
			"214365", [0, 2, 3, 4, 6], "A A:-2 A B:-3"),
		params: { body: 700, level: -1 },
		host: { scaleName: "Minor", root: 5, bpm: 118 },
		t: 2.1,
		note: "Two threads pass one line back and forth",
	},
	// half tempo, long phrases, real rests between them
	raft: {
		state: st(
			[[0, 0], [2, 1], [3, 3], [4, 1], [8, 0], [10, 0], [11, 2], [14, 3], [16, 2], [18, 3], [20, 2], [21, 4], [23, 4], [24, 2], [25, 4], [26, 1], [28, 0], [30, 1]],
			[[0, 3], [4, 2], [6, 3], [8, 2], [9, 4], [10, 2], [11, 4], [13, 4], [15, 4], [16, 2], [19, 3], [20, 1], [22, 0], [24, 1], [26, 0], [28, 1], [29, 3]],
			"125634", [0, 2, 4, 5, 7], "A B:1 A/2 B:-1"),
		params: { rate: 1, ring: 1, body: 2600, tone: 0.45, level: -1 },
		host: { scaleName: "Lydian", root: 5, bpm: 112 },
		t: 1.4,
		note: "Half tempo: long phrases, then silence",
	},
	// a tight loom; one thread is out, so the hole wanders as the threads change rows
	loom: {
		state: st(
			[[0, 0], [2, 0], [4, 1], [7, 0], [9, 1], [10, 3], [12, 3], [14, 2], [17, 3], [20, 2], [23, 3], [27, 2], [28, 0], [30, 1]],
			[[0, 0], [2, 1], [5, 0], [7, 1], [10, 0], [12, 1], [13, 3], [16, 2], [18, 3], [20, 3], [23, 2], [24, 4], [26, 4], [28, 4]],
			"153624", [0, 1, 3, 4, 5], "A A:1 A/2 B:-1"),
		params: { body: 600, on4: 0, level: 1 },
		host: { scaleName: "Hirajoshi", root: 4, bpm: 126 },
		t: 5.3,
		note: "A tight loom with one thread out: the hole wanders",
	},
	// one bar: as drawn, backwards, lower, then another one
	four: {
		state: st(
			[[0, 0], [2, 1], [4, 0], [5, 2], [8, 3], [10, 2], [12, 3], [13, 1]],
			[[0, 0], [2, 1], [3, 3], [6, 2], [8, 2], [9, 4], [11, 3], [12, 0]],
			"135246", [0, 2, 3, 4, 6], "A A/2 A:-1 B"),
		params: { steps: 1, body: 800, tone: 0.6, level: -3 },
		host: { scaleName: "Harmonic Minor", root: 0, bpm: 110 },
		t: 5.2,
		note: "One bar: as drawn, backwards, one step lower, then an answer",
	},
	// triplets, two bars of 12
	mill: {
		state: st(
			[[0, 0], [2, 1], [4, 0], [6, 1], [8, 1], [9, 3], [12, 2], [14, 3], [16, 2], [17, 4], [19, 4]],
			[[0, 0], [3, 1], [8, 2], [10, 3], [12, 2], [13, 0], [16, 1], [18, 1], [20, 0], [22, 1]],
			"246135", [0, 2, 4, 5, 6], "A A:-1 B/2 A:1"),
		params: { rate: 2, steps: 3, body: 800, accent: 0.2 },
		host: { scaleName: "Mixolydian", root: 7, bpm: 112 },
		t: 4.4,
		note: "Triplets, two bars of twelve",
	},
	// seven beats; one thread is out
	seven: {
		state: st(
			[[0, 0], [2, 1], [4, 0], [9, 3], [12, 2], [14, 2], [16, 3], [19, 2], [22, 3], [23, 0], [26, 1]],
			[[0, 0], [5, 3], [7, 3], [10, 2], [12, 3], [16, 2], [17, 0], [19, 1], [21, 0], [24, 1], [26, 4]],
			"126543", [0, 1, 2, 3, 5], "A B:1 A/2 B"),
		params: { steps: 4, body: 1100, on3: 0, level: 1 },
		host: { scaleName: "Kumoi", root: 11, bpm: 116 },
		t: 4.6,
		note: "Seven beats, one thread out",
	},
};
