// Stringline: a train graph that plays. Running is silent, standing sounds.
//   plan.ts  the dispatcher: trains -> timetable      ops.ts  the running railway: delays and recovery
import type { Core, Ctx, Host, Note } from "../frame/types.ts";
import { BASE_MIDI, degreeToMidi } from "../frame/util.ts";
import { advance, type Ev, type Hold, knob, newSim, type Sim } from "./ops.ts";
import { faults, isUp, makePlan, type Plan, ROWS, type Station, type Train, TRAINS } from "./plan.ts";
import { scenes, start } from "./scenes.ts";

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
export function velocity(run: number): number {
	return run <= 1 ? 0.42 : run <= 2 ? 0.68 : 1;
}

// one plan is kept: holds, pitches and sound do not need a new one
let cacheKey = "";
let cachePlan: Plan | null = null;
function planOf(s: State, L: number): Plan {
	const key = JSON.stringify([s.trains.map((t) => [t.start, t.from, t.to, t.pace, t.parts, t.stops]), s.order, s.stations.map((x) => x.tracks), L]);
	if (key !== cacheKey || !cachePlan) {
		cacheKey = key;
		cachePlan = makePlan({ trains: s.trains, order: s.order, stations: s.stations, L });
	}
	return cachePlan;
}

export const loopSteps = (x: Ctx) => LOOP_STEPS[x.p.steps];

export const core: Core<State, Compiled, Sim> = {
	voices: TRAINS,
	host: { bpm: 112, root: 2, scaleName: "Dorian" },
	params: [
		{ id: "steps", name: "Steps", labels: ["16", "32", "64"], def: 2, info: "Steps from the left edge to the right edge: one part of the form. What leaves at the right comes back at the left." },
		{ id: "grid", name: "Grid", labels: ["1/8", "1/16", "1/32"], def: 1, info: "Length of one step. Every train arrives and leaves on this grid." },
		{ id: "voice", name: "One voice", labels: ["off", "on"], def: 0, info: "On: each note ends when the next one starts. The train still stands, but silent: its block is open there." },
		{ id: "hlen", name: "Hold for", long: "Hold for", def: 0, min: 0, max: 32, int: true, fmt: (v) => (v ? `${Math.round(v)} steps` : "press"), info: "press: a train is held as long as you press. A number: one tap holds it for that many steps." },
		{ id: "tone", name: "Tone", def: 0.5, min: 0, max: 1, unit: "%", info: "Brightness. Fast trains are brighter than slow ones." },
		{ id: "strike", name: "Strike", def: 0.4, min: 0, max: 1, unit: "%", info: "How loud the wheels strike the rail when a train arrives. A thick train strikes more often." },
		{ id: "decay", name: "Decay", def: 1.4, min: 0.12, max: 6, exp: 3, fmt: (v) => v.toFixed(2) + " s", info: "How fast a standing train fades away. A train that leaves stops sounding at once." },
		{ id: "hold", name: "Hold", labels: ["Off", "Next", "1", "2", "3", "4", "5", "6", "7", "8", "All"], def: 0, info: "Stops a train: for a pad, a key or automation. Next = the train that leaves next. The others wait for it." },
	],
	init: start,
	compile(s, x) {
		return { plan: planOf(s, loopSteps(x)), trains: s.trains, holds: s.holds, midi: pitches(s, x.host), keys: x.host.held.length > 0, stations: s.stations };
	},
	grid: (_c, x) => [0.5, 0.25, 0.125][x.p.grid],
	loop(c, x) {
		return c.plan.H * this.grid(c, x);
	},
	memory: newSim,
	step(c, k, emit, x, m) {
		const g = this.grid(c, x);
		knob(m, c.plan, x.p.hold, x.p.hlen, k);
		const one = x.p.voice > 0;
		advance(m, c.plan, c.holds, (i) => [c.trains[i].pace, c.trains[i].cars], k, (e: Ev) => {
			emit({
				voice: e.train,
				degree: c.stations[e.row].deg,
				midi: c.keys ? c.midi[e.row] : undefined,
				len: e.len * g,
				// velocity 0 = the note goes on (a tie); only when a train stands longer than planned
				vel: e.tie ? 0 : velocity(e.run),
				x: [e.row, e.late, e.pace, e.cars, isUp(e.train) ? 1 : 0, e.run, one ? 1 : 0],
			});
		}, one);
	},
	check(notes, c, x) {
		const g = this.grid(c, x);
		const on = notes.filter((n) => n.vel > 0);
		const steps = new Map<number, number>();
		for (const n of on) steps.set(n.step, (steps.get(n.step) ?? 0) + 1);
		const twice = [...steps.values()].filter((q) => q > 1).length;
		let over = 0;
		for (let v = 0; v < TRAINS; v++) {
			const l = on.filter((n) => n.voice === v);
			for (let i = 1; i < l.length; i++) if (l[i].beat <= l[i - 1].beat + l[i - 1].len - g * 0.5) over++;
		}
		const bad = faults(c.plan);
		return [
			{ rule: "one arrival per step", ok: twice === 0, detail: `${on.length} arrivals, ${twice} steps with more than one` },
			{ rule: "single track", ok: bad.length === 0, detail: bad.length ? bad[0] : `${c.plan.insts.length} runs, no section or track used twice` },
			...(x.p.voice > 0 && !c.holds.length ? [{ rule: "one voice", ok: sounding(on, g) === 0, detail: `${sounding(on, g)} notes sound into the next one` }] : []),
			{ rule: "a running train is silent", ok: over === 0, detail: `${over} overlaps within one train` },
		];
	},
	scenes,
};

/** how many notes still sound when the next one starts */
function sounding(on: Note[], g: number): number {
	let n = 0;
	for (let i = 1; i < on.length; i++) if (on[i - 1].beat + on[i - 1].len > on[i].beat + g * 0.1) n++;
	return n;
}

/** Notes that the plan holds back for an oncoming train: [waiting run, node]. */
export function waits(p: Plan): [number, number][] {
	const r: [number, number][] = [];
	for (const it of p.insts) it.nodes.forEach((n, q) => n.halt && n.dep - n.arr > n.min && r.push([it.id, q]));
	return r;
}
export type { Note };
