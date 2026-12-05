// scenes_model: the factory lines, ported unchanged from the prototype (devices/hocket/proto/stringline/scenes.ts).
// Factory lines. A train is written as: start step, from row, to row, pace, cars, parts, stops.
// `stops` has one character per row, lowest row first: "." = run through, "1".."9" = stand at least that many steps.
import type { State } from "./core_model.ts";
import { ROWS, type Train, TRAINS } from "./plan_model.ts";

export interface SceneDef {
	note: string;
	host: { bpm: number; root: number; scaleName: string };
	params: Record<string, number>;
	/** seconds at which the prototype's pictures were taken */
	t: number;
	state: State;
}

const ALL = 15;
function train(start: number, from: number, to: number, pace: number, cars: number, parts: number, stops: string): Train {
	return { start, from, to, pace, cars, parts, stops: Array.from({ length: ROWS }, (_, r) => Number(stops[r] ?? ".") || 0) };
}
/** a train that is off */
const off = (up: boolean): Train => train(0, up ? 0 : ROWS - 1, up ? ROWS - 1 : 0, 1, 2, 0, "2.1.1.12");

/** trains: index 0 = train 1 (down), index 1 = train 2 (up) ...; null = off */
function line(degs: number[], tracks: string, list: (Train | null)[], order?: number[], holds: State["holds"] = []): State {
	const trains = Array.from({ length: TRAINS }, (_, i) => list[i] ?? off(i % 2 === 1));
	const all = Array.from({ length: TRAINS }, (_, i) => i);
	const first = (order ?? all).filter((i) => i >= 0 && i < TRAINS);
	return {
		trains,
		order: [...first, ...all.filter((i) => first.indexOf(i) < 0)],
		stations: Array.from({ length: ROWS }, (_, r) => ({ deg: degs[r], tracks: Number(tracks[r]) })),
		holds,
	};
}

export const start = (): State =>
	line(
		[4, 5, 6, 7, 8, 9, 11, 12], "22121212",
		[
			train(56, 6, 1, 1, 1, ALL, ".333.12."),
			train(47, 0, 7, 1, 2, ALL, "12.224.1"),
			train(10, 7, 1, 2, 3, ALL, ".1126.31"),
			train(16, 0, 6, 1, 1, ALL, "1122211."),
			train(44, 5, 3, 1, 2, 5, "...211.."),
			train(61, 3, 7, 2, 4, 10, "...2..45"),
			train(3, 7, 0, 1, 2, 10, "1.3.2..2"),
			train(58, 5, 7, 1, 1, 8, ".....113"),
		], [7, 4, 5, 2, 0, 3, 6, 1]
	);

export const scenes: Record<string, SceneDef> = {
	express: {
		note: "Express: fast trains, few stops, one voice",
		host: { bpm: 124, root: 9, scaleName: "Minor Pentatonic" },
		params: { steps: 2, decay: 0.6, tone: 0.62, strike: 0.55, voice: 1 },
		t: 9.4,
		state: line(
			[0, 1, 3, 4, 5, 6, 7, 8], "20221022",
			[
				train(56, 7, 0, 1, 1, ALL, "1.523.41"),
				train(19, 1, 7, 1, 1, ALL, "..221.22"),
				train(20, 7, 0, 1, 2, ALL, "2.131.11"),
				train(62, 0, 5, 1, 2, ALL, "4.112..."),
				train(28, 7, 2, 1, 1, ALL, "..134.12"),
				train(42, 1, 4, 1, 1, 5, "...35..."),
				train(51, 7, 0, 1, 3, 10, "3.235..1"),
				train(36, 1, 6, 1, 3, 12, "..612.2."),
			], [6, 3, 5, 0, 7, 4, 2, 1]
		),
	},
	freight: {
		note: "Freight: heavy trains on eighths, long notes",
		host: { bpm: 116, root: 4, scaleName: "Phrygian" },
		params: { steps: 1, grid: 0, decay: 2.2, tone: 0.35, strike: 0.5 },
		t: 9,
		state: line(
			[-5, -4, -3, -2, -1, 0, 2, 3], "12121221",
			[
				train(29, 5, 4, 1, 4, ALL, "....15.."),
				train(9, 0, 4, 1, 4, ALL, "31631..."),
				train(18, 4, 3, 1, 3, ALL, "...13..."),
				train(21, 1, 6, 1, 2, ALL, ".4..321."),
				train(1, 6, 3, 1, 3, 10, "...2..4."),
				train(14, 5, 7, 1, 1, 12, ".....231"),
				null,
				null,
			], [3, 5, 1, 4, 0, 2, 7, 6]
		),
	},
	oneloop: {
		note: "One Loop: few double lines, so all trains meet at the same pitches",
		host: { bpm: 120, root: 1, scaleName: "Hirajoshi" },
		params: { steps: 2, decay: 0.9, tone: 0.45, strike: 0.6 },
		t: 7.1,
		state: line(
			[-4, -2, -1, 0, 1, 2, 3, 6], "21121122",
			[
				train(51, 7, 0, 1, 1, ALL, "11322321"),
				train(3, 2, 3, 1, 1, ALL, "..51...."),
				train(9, 6, 2, 1, 2, ALL, "..13.12."),
				train(28, 1, 5, 1, 2, ALL, ".51214.."),
				train(55, 6, 1, 2, 3, ALL, ".11.414."),
				train(44, 2, 4, 1, 1, 12, "..4.2..."),
				train(31, 7, 0, 1, 1, 5, "2315...1"),
				train(31, 0, 3, 1, 2, 10, "1112...."),
			], [2, 1, 5, 0, 6, 3, 4, 7]
		),
	},
	call: {
		note: "Call: low trains ask for one bar, high trains answer for one bar",
		host: { bpm: 108, root: 2, scaleName: "Minor" },
		params: { steps: 2, decay: 1.6, tone: 0.48, strike: 0.4 },
		t: 6.2,
		state: line(
			[0, 2, 3, 4, 7, 8, 9, 11], "12212221",
			[
				train(16, 7, 5, 1, 1, ALL, ".....311"),
				train(0, 0, 5, 2, 4, ALL, "14.411.."),
				train(49, 7, 3, 1, 1, ALL, "...35.32"),
				train(32, 0, 5, 2, 4, ALL, "2224.1.."),
				train(54, 5, 4, 1, 2, 12, "....53.."),
				train(12, 1, 2, 2, 3, 12, ".11....."),
				train(18, 6, 5, 1, 2, 10, ".....21."),
				train(33, 2, 3, 2, 3, 10, "..32...."),
			], [1, 6, 3, 2, 5, 4, 0, 7]
		),
	},
	shuttles: {
		note: "Shuttles: the same in half bars, one voice",
		host: { bpm: 126, root: 7, scaleName: "Mixolydian" },
		params: { steps: 1, decay: 0.7, tone: 0.55, strike: 0.35, voice: 1 },
		t: 4.4,
		state: line(
			[0, 2, 3, 4, 7, 8, 9, 11], "22212112",
			[
				train(8, 7, 4, 1, 1, ALL, "....11.2"),
				train(1, 1, 2, 1, 3, ALL, ".21....."),
				train(24, 5, 3, 1, 1, ALL, "...161.."),
				train(17, 1, 4, 1, 3, ALL, ".2111..."),
				train(28, 5, 4, 1, 2, 12, "....22.."),
				train(31, 0, 1, 1, 2, 12, "13......"),
				train(10, 7, 6, 1, 2, 10, "......31"),
				train(18, 1, 2, 1, 2, 10, ".31....."),
			], [1, 2, 3, 7, 4, 0, 5, 6]
		),
	},
	sunday: {
		note: "Sunday: few trains, much silence",
		host: { bpm: 110, root: 5, scaleName: "Lydian" },
		params: { steps: 2, decay: 1.8, tone: 0.4, strike: 0.25 },
		t: 20.3,
		state: line(
			[-1, 5, 7, 9, 10, 11, 12, 14], "12112212",
			[
				train(0, 2, 1, 1, 1, ALL, ".13....."),
				train(25, 1, 5, 1, 1, ALL, ".2.232.."),
				train(26, 6, 3, 1, 2, ALL, "...4512."),
				train(46, 3, 5, 1, 2, 5, "...312.."),
				train(48, 6, 0, 1, 1, ALL, "126..32."),
				train(15, 1, 2, 2, 3, 8, ".35....."),
				null,
				null,
			], [7, 0, 6, 5, 4, 1, 3, 2]
		),
	},
	rush: {
		note: "Rush: more trains in every part, one voice",
		host: { bpm: 122, root: 0, scaleName: "Minor" },
		params: { steps: 2, decay: 0.6, tone: 0.6, strike: 0.45, voice: 1 },
		t: 57.2,
		state: line(
			[4, 5, 6, 7, 8, 9, 11, 14], "12222222",
			[
				train(38, 7, 0, 1, 1, ALL, "6.261.24"),
				train(16, 1, 6, 1, 1, ALL, ".2.2211."),
				train(36, 6, 0, 1, 2, ALL, "1643524."),
				train(28, 0, 7, 1, 2, ALL, "4..32335"),
				train(63, 3, 0, 1, 2, ALL, "1314...."),
				train(4, 2, 7, 1, 3, 12, "..224134"),
				train(56, 6, 0, 1, 1, 12, "6.25.31."),
				train(36, 0, 3, 1, 1, 8, "2.26...."),
			], [3, 7, 5, 0, 6, 4, 1, 2]
		),
	},
	signal: {
		note: "Signal: two holds are written into the line: they spread and heal",
		host: { bpm: 118, root: 3, scaleName: "Major" },
		params: { steps: 2, decay: 1.5, tone: 0.42, strike: 0.35 },
		t: 20.4,
		state: line(
			[1, 4, 7, 8, 9, 11, 12, 13], "21222221",
			[
				train(14, 6, 0, 1, 2, ALL, "12.2.32."),
				train(11, 2, 4, 1, 1, ALL, "..311..."),
				train(0, 5, 1, 2, 4, ALL, ".112.4.."),
				train(31, 0, 7, 1, 1, ALL, "222.32.5"),
				train(48, 6, 1, 1, 1, ALL, ".142.62."),
				train(37, 0, 4, 2, 3, ALL, "23311..."),
				train(13, 4, 3, 1, 2, 5, "...26..."),
				train(12, 3, 5, 1, 1, 10, "...411.."),
			], [6, 5, 4, 1, 3, 7, 2, 0], [{ train: 2, from: 74, to: 90 }, { train: -1, from: 206, to: 214 }]
		),
	},
};

/** The nine factory lines in the order of the Line parameter. The first one is the prototype's start. */
export const LINES = ["Main Line", "Express", "Freight", "One Loop", "Call", "Shuttles", "Sunday", "Rush", "Signal"];
const KEYS = ["", "express", "freight", "oneloop", "call", "shuttles", "sunday", "rush", "signal"];
/** A fresh copy of factory line i: its state, its sound and its scale. */
export function factory(i: number): SceneDef {
	const s = scenes[KEYS[i]];
	if (!s) return { note: "Main Line", host: { bpm: 112, root: 2, scaleName: "Dorian" }, params: {}, t: 0, state: start() };
	return JSON.parse(JSON.stringify(s));
}
/** Values of the sound and time parameters of line i, the prototype's defaults filled in. */
export function factoryParams(i: number): { steps: number; grid: number; voice: number; hlen: number; tone: number; strike: number; decay: number } {
	return { steps: 2, grid: 1, voice: 0, hlen: 0, tone: 0.5, strike: 0.4, decay: 1.4, ...factory(i).params };
}
