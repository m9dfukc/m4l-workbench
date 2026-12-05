// core_model: the state of a line and what follows from it. Ported from the prototype (devices/hocket/proto/stringline/core.ts).
import { BASE_MIDI, degreeToMidi, type Host } from "./music_model.ts";
import type { Hold } from "./ops_model.ts";
import { makePlan, type Plan, ROWS, type Station, type Train } from "./plan_model.ts";

export interface State {
	trains: Train[];
	/** train indices, highest rank first */
	order: number[];
	stations: Station[];
	holds: Hold[];
}
export interface Compiled {
	plan: Plan;
	trains: Train[];
	holds: Hold[];
	/** MIDI pitch per row */
	midi: number[];
	/** the pitch comes from held keys */
	keys: boolean;
	stations: Station[];
}

export const LOOP_STEPS = [16, 32, 64];
/** beats per step */
export const GRIDS = [0.5, 0.25, 0.125];

/** Pitch of each row: its scale degree, or (keys held) the notes of the held chord, stacked upwards from near the lowest row. */
export function pitches(s: State, host: Host): number[] {
	const own = s.stations.map((r) => degreeToMidi(r.deg, 0, host));
	const pcs = [...new Set(host.held.map((m) => ((m % 12) + 12) % 12))];
	if (!pcs.length) return own;
	const out: number[] = [];
	let m = Math.max(BASE_MIDI - 12, Math.min(...own) - 2);
	while (out.length < ROWS) {
		if (pcs.indexOf(m % 12) >= 0) out.push(m);
		m++;
	}
	return out;
}

/** The harder the longer the run before the stop: 3 loudness steps you can see as bar heights. */
export const VELOCITY = [0.42, 0.68, 1];
export const velStep = (run: number) => (run <= 1 ? 0 : run <= 2 ? 1 : 2);
export const velocity = (run: number) => VELOCITY[velStep(run)];

// one plan is kept: holds, pitches and sound do not need a new one
let cacheKey = "";
let cachePlan: Plan | null = null;
export function planOf(s: State, L: number): Plan {
	const key = JSON.stringify([s.trains.map((t) => [t.start, t.from, t.to, t.pace, t.parts, t.stops]), s.order, s.stations.map((x) => x.tracks), L]);
	if (key !== cacheKey || !cachePlan) {
		cacheKey = key;
		cachePlan = makePlan({ trains: s.trains, order: s.order, stations: s.stations, L });
	}
	return cachePlan;
}
export function compileLine(s: State, L: number, host: Host): Compiled {
	return { plan: planOf(s, L), trains: s.trains, holds: s.holds, midi: pitches(s, host), keys: host.held.length > 0, stations: s.stations };
}
