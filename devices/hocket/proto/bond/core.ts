// Bond: the pattern core. The wall is in wall.ts, the factory walls are in scenes.ts. Pure logic (Max v8 and Node).
import type { Check, Core, Ctx, Note } from "../frame/types.ts";
import { clip } from "../frame/util.ts";
import { BAR, brickDegree, COURSES, lapAmps, layWall, MIN, soundSteps, STEPS, W, weigh, type Compiled, type Event, type State } from "./wall.ts";
import { ruin, scenes } from "./scenes.ts";

export * from "./wall.ts";

export const DEPTHS = [1, 2, 3, COURSES];
/** Pressure (1 = only itself, 7 = the whole wall) -> loudness 0..1; 5 dB from top to bottom at full Weight. */
export const loudness = (press: number, weight: number) => Math.pow(10, (-2.5 + (5 * (Math.log2(clip(press, 1, 8)) / 3 - 0.5)) * weight) / 20);
const RATES = [0.5, 1 / 3, 0.25];

export function compile(s: State, x: Ctx): Compiled {
	const depth = DEPTHS[x.p.break];
	const { wall, lost } = layWall(s.courses, depth);
	const ev = weigh(wall, s, x.p.height);
	const table: Event[][] = Array.from({ length: STEPS }, () => []);
	for (let c = 0; c < ev.length; c++)
		for (const e of ev[c]) {
			if (!e.stands) continue;
			const q = s.courses[c];
			const base = q.root + (s.ground[Math.floor(e.at / BAR)] ?? 0) + x.p.ground;
			e.degree = brickDegree(e.brick.len, q.gauge, base, x.p.pitch, x.host);
			e.vel = loudness(e.press, x.p.weight);
			e.amps = lapAmps(e.laps);
			table[e.at].push(e);
		}
	return { wall, ev, table, lost, depth, len: RATES[x.p.rate] };
}

export const core: Core<State, Compiled> = {
	voices: COURSES,
	host: { bpm: 112, root: 2, scaleName: "Dorian" },
	params: [
		{ id: "break", name: "Avoid", labels: ["1 row", "2 rows", "3 rows", "all rows"], def: 3, info: "How many rows below a voice keeps out of the way of. All rows: no two voices ever start together." },
		{ id: "pitch", name: "Pitch", labels: ["Off", "Steps", "Leaps"], def: 2, info: "How a brick's length becomes pitch. Leaps: half the length is an octave higher. Steps: one scale note per step. Off: every brick plays the row's note (drums)." },
		{ id: "ring", name: "Length", def: 0.55, min: 0.1, max: 1, unit: "%", info: "How much of its brick a note sounds. The rest of the brick is silent." },
		{ id: "bow", name: "Soft", def: 0, min: 0, max: 1, unit: "%", info: "From struck (0 %) to bowed (100 %)." },
		{ id: "tone", name: "Tone", def: 0.6, min: 0, max: 1, unit: "%", info: "How loud the overtones are. Which ones there are depends on the joints above each brick." },
		{ id: "weight", name: "Weight", def: 0.8, min: 0, max: 1, unit: "%", info: "How much the weight of wall on a brick makes it louder." },
		{ id: "rate", name: "Rate", labels: ["1/8", "1/8T", "1/16"], def: 2, info: "Length of one step." },
		{ id: "height", name: "Rows", def: COURSES, min: 0, max: COURSES, int: true, info: "Highest row that may stand. Turn it down to take voices away from the top." },
		{ id: "ground", name: "Transpose", def: 0, min: -7, max: 7, int: true, unit: "int", info: "Moves everything up or down by scale notes." },
	],
	init: () => ruin(),
	scenes,
	compile,
	grid: (_c, x) => RATES[x.p.rate],
	loop: (_c, x) => STEPS * RATES[x.p.rate],
	step(c, k, emit, x) {
		for (const e of c.table[k % STEPS])
			emit({ voice: e.brick.c, degree: e.degree, len: soundSteps(e.brick.len, x.p.ring) * c.len, vel: e.vel, x: e.amps });
	},
	check(_notes: Note[], c: Compiled): Check[] {
		let bad = 0;
		let pairs = 0;
		let short = 0;
		for (let a = 0; a < c.wall.length; a++) {
			let sum = 0;
			for (const b of c.wall[a]) {
				sum += b.len;
				if (b.len < MIN) short++;
			}
			if (c.wall[a].length && sum !== W) short++;
			for (let b = Math.max(0, a - c.depth); b < a; b++)
				for (const p of c.wall[a])
					for (const q of c.wall[b]) {
						pairs++;
						if (p.x === q.x) bad++;
					}
		}
		return [
			{ rule: c.depth >= COURSES - 1 ? "no two voices start together" : `no joint above a joint of ${c.depth} rows below`, ok: bad === 0, detail: `${bad} clashes in ${pairs} pairs` },
			{ rule: "whole turns", ok: short === 0, detail: `${short} bad bricks` },
		];
	},
};
