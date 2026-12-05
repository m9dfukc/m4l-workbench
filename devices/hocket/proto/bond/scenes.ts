// Factory walls. Skyline, openings: one digit per quarter note (4 bars per group). Ground: one number per bar.
import type { Scene } from "../frame/types.ts";
import { course, rubble, type Course, type State } from "./wall.ts";

const digits = (s: string) => s.replace(/[^0-9]/g, "").split("").map(Number);
const ST = 0, HE = 1, FL = 2, MO = 3, SU = 4, HC = 5, RT = 6;
const CLOSED = "0000000000000000000000000000000000000000000000000000000000000000";

function wall(courses: Course[], sky: string, ground: number[], gate = CLOSED): State {
	return { courses, sky: digits(sky), gate: digits(gate), ground };
}

export const ruin = (): State =>
	wall(
		[course(ST, 16, 0, -7), course(FL, 10, 4, 0, [5]), course(ST, 9, 7, 4), course(MO, 10, 2, 7, [4]), course(FL, 11, 8, 9), course(ST, 10, 3, 11, [3]), course(MO, 12, 5, 14)],
		"5667 7766 6555 6677  7765 4433 4556 7777  7766 5443 3456 7777  7777 7766 5544 3322",
		[0, 0, 0, 0, 0, 0, -2, -2, -4, -4, -2, -2, 0, 0, 1, -3],
		"0000 0000 0000 0000  0000 0000 0000 0000  0000 0000 0123 3210  0000 0000 0000 0000",
	);

export const scenes: Record<string, Scene<State>> = {
	headers: {
		note: "Short bricks, quick and dry: half-brick rows over a dotted bass",
		state: wall(
			[course(ST, 12, 0, -5, [3]), course(HE, 10, 2, 0, [3, 8]), rubble([1, 9, 17, 24, 33, 41, 49, 57], 8, 3, [4]), course(FL, 9, 7, 5, [3, 7]), course(ST, 11, 5, 8, [2]), course(FL, 11, 13, 10, [3]), course(ST, 12, 10, 12)],
			"4455 6777 7777 7766  5566 7777 6677 7755  4477 7766 7777 7766  7777 7777 7755 5544",
			[0, 0, 0, 0, 0, 0, 2, 2, -1, -1, -1, -1, 0, 0, 2, 1],
			"0000 0000 0000 0000  0000 0000 0000 0000  2233 2211 0000 0000  0000 0000 1122 2211",
		),
		params: { ring: 0.55, tone: 0.62, weight: 0.75 },
		host: { bpm: 124, root: 7, scaleName: "Minor Pentatonic" },
		t: 40.3,
	},
	cross: {
		note: "English cross: rows of whole and of half bricks in turn. Avoid 1 row, so every second row meets in chords",
		state: wall(
			[course(ST, 12, 0, -7), course(HE, 14, 3, 0, [2, 6]), course(ST, 12, 6, 2, [3]), course(HE, 16, 3, 4, [1, 5]), course(ST, 12, 0, 7, [4]), course(HE, 14, 2, 9, [0, 4, 6]), course(FL, 12, 6, 11)],
			"4455 7777 5566 7777  7777 5544 4457 7777  7777 5555 6677 7777  7777 7766 5577 7544",
			[0, 0, 1, 1, -2, -2, -3, -3, 0, 0, 3, 3, 2, 1, -2, -3],
		),
		params: { break: 0, ring: 0.6, bow: 0.25, tone: 0.5, weight: 0.7 },
		host: { bpm: 96, root: 0, scaleName: "Lydian" },
		t: 38.6,
	},
	rattrap: {
		note: "Half bricks and holes: a dry dance, two towers answer each other",
		state: wall(
			[rubble([0, 6, 12, 16, 22, 32, 38, 44, 48, 54, 60], 8, -5, [2, 5, 9]), course(RT, 10, 4, 0), course(FL, 9, 1, 5, [1, 5]), course(HC, 9, 3, 3), course(RT, 8, 2, 8), course(ST, 13, 6, 10, [2]), course(HC, 11, 7, 13)],
			"3344 6777 5544 7777  6655 7777 6677 7777  3344 6777 5544 7777  7777 7777 7766 5544",
			[0, 0, 0, 0, 0, 0, -1, -1, 0, 0, 0, 0, 2, 2, -1, -1],
		),
		params: { break: 2, ring: 0.85, tone: 0.65, weight: 0.65 },
		host: { bpm: 128, root: 9, scaleName: "Minor Pentatonic" },
		t: 21.2,
	},
	kolumba: {
		note: "Long flat bricks in eighths, bowed: a slow canon",
		state: wall(
			[course(ST, 16, 8, -7), course(MO, 12, 2, -3, [1]), course(ST, 11, 5, 0), course(FL, 13, 9, 2, [3]), course(ST, 10, 1, 4), course(MO, 11, 4, 7, [2, 5]), course(SU, 12, 11, 9)],
			"4455 6777 7766 6666  7777 6655 6677 7777  7777 7755 5555 6777  7777 7777 6677 7544",
			[0, 0, 0, 0, -2, -2, -2, -2, 1, 1, -3, -3, 0, 0, 0, 0],
		),
		params: { rate: 0, ring: 0.5, bow: 0.7, tone: 0.5, weight: 0.6 },
		host: { bpm: 116, root: 5, scaleName: "Major" },
		t: 70.4,
	},
	raking: {
		note: "Only whole bricks, each row set back by three: a stair of notes, one row cut by hand",
		state: wall(
			[course(ST, 16, 0, -7), course(ST, 8, 3, 0, [1, 5]), course(ST, 8, 6, 2, [3]), course(ST, 8, 1, 4, [2, 6]), rubble([4, 11, 18, 28, 39, 44, 52, 59], 8, 7, [3]), course(ST, 12, 7, 9, [4]), course(ST, 16, 2, 11)],
			"4455 7777 5577 7777  7777 5555 6677 7777  7755 4455 6777 7777  7777 7777 7775 5544",
			[0, 0, -1, -1, -2, -2, -3, -3, 2, 2, 1, 1, 0, 0, -3, -3],
		),
		params: { ring: 0.5, tone: 0.5 },
		host: { bpm: 104, root: 4, scaleName: "Minor" },
		t: 25.4,
	},
	arcade: {
		note: "Arches at the foot: the bass drops out and comes back",
		state: wall(
			[course(MO, 10, 0, -7, [4]), course(FL, 10, 4, 0), course(ST, 12, 7, 4), course(ST, 12, 2, 7, [3]), course(ST, 10, 5, 9, [2]), course(MO, 12, 1, 11, [1]), course(HC, 10, 3, 14)],
			"6667 7777 7766 6777  6677 7777 7777 6666  7777 7777 7776 7777  6657 7776 7777 7655",
			[0, 0, 3, 3, -1, -1, 2, 2, -2, -2, 1, 1, 0, 0, 3, 4],
			"0000 0123 3210 0000  0123 4432 1000 0000  0000 1234 4321 0000  0000 0000 0123 3210",
		),
		params: { ring: 0.58, tone: 0.55, weight: 0.9 },
		host: { bpm: 116, root: 10, scaleName: "Mixolydian" },
		t: 45.6,
	},
	drums: {
		note: "Pitch Off: one drum per row, ready for a drum rack",
		state: wall(
			[rubble([0, 10, 14, 24, 32, 42, 46, 50, 58], 8, -5, [3, 7]), course(ST, 8, 4, 0), course(ST, 8, 2, 5, [3]), rubble([7, 13, 21, 27, 39, 45, 53, 61], 8, 3, [1, 5]), rubble([3, 9, 19, 25, 35, 41, 47, 57], 8, 8, [2, 6]), course(ST, 16, 5, 10), rubble([15, 31, 37, 55], 12, 13)],
			"4444 5577 7766 7777  5555 6677 7777 7777  6655 7777 7777 7777  7777 7777 7755 5544",
			new Array(16).fill(0),
		),
		params: { pitch: 0, ring: 0.65, tone: 0.75, weight: 0.5 },
		host: { bpm: 122, root: 0, scaleName: "Minor Pentatonic" },
		t: 46.1,
	},
};
