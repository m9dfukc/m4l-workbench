// The cases for the comparison with the prototype, and both sides of it.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { compileLine, GRIDS, LOOP_STEPS, velStep } from "../src/core_model.ts";
import type { Host } from "../src/music_model.ts";
import { SCALES } from "../src/music_model.ts";
import { advance, knob, newSim } from "../src/ops_model.ts";
import { factory, factoryParams } from "../src/scenes_model.ts";

/** [first step, value of Hold from then on] */
export type Script = [number, number][];
export interface Case {
	name: string;
	line: number;
	hlen: number;
	voice?: number;
	script: Script;
	steps: number;
}
const SCRIPTS: [string, number, Script][] = [
	["no hold", 0, []],
	["Next, 9 steps", 0, [[13, 1], [22, 0]]],
	["train 3, pressed", 0, [[5, 4], [19, 0]]],
	["train 2 and 7, one after the other", 0, [[21, 3], [29, 8], [45, 0]]],
	["All, 8 steps", 0, [[64, 10], [72, 0]]],
	["tap of one step, Hold For 4", 4, [[30, 1], [31, 0], [70, 1], [71, 0]]],
	["tap of one step, Hold For 16", 16, [[10, 6], [11, 0], [90, 10], [91, 0]]],
	["many quick changes", 0, [[7, 1], [8, 2], [9, 3], [10, 0], [12, 10], [13, 0], [40, 5], [41, 6], [44, 7], [60, 0]]],
	["held for 60 steps", 0, [[33, 1], [93, 0]]],
];
export const CASES: Case[] = [];
for (let line = 0; line < 9; line++)
	for (const [name, hlen, script] of SCRIPTS) CASES.push({ name: `line ${line}: ${name}`, line, hlen, script, steps: line === 8 ? 260 : 224 });
CASES.push({ name: "line 0, One Voice: Next, 9 steps", line: 0, hlen: 0, voice: 1, script: SCRIPTS[1][2], steps: 200 });
CASES.push({ name: "line 3, One Voice: many quick changes", line: 3, hlen: 0, voice: 1, script: SCRIPTS[7][2], steps: 200 });

export const holdAt = (s: Script, k: number) => {
	let v = 0;
	for (const [from, value] of s) if (k >= from) v = value;
	return v;
};

/** one note as numbers: step, train, row, length in steps, loudness step (-1 = the note goes on), pace, cars, MIDI note, late */
export type N = number[];

export function hostOf(line: number): Host {
	const d = factory(line);
	return { root: d.host.root, scale: SCALES[d.host.scaleName], held: [] };
}

/** the device's own models */
export function ours(c: Case): N[] {
	const d = factory(c.line);
	const p = { ...factoryParams(c.line), hlen: c.hlen };
	if (c.voice !== undefined) p.voice = c.voice;
	const x = compileLine(d.state, LOOP_STEPS[p.steps], hostOf(c.line));
	const sim = newSim();
	const out: N[] = [];
	for (let k = 0; k < c.steps; k++) {
		knob(sim, x.plan, holdAt(c.script, k), c.hlen, k);
		advance(sim, x.plan, x.holds, (i) => [x.trains[i].pace, x.trains[i].cars], k, (e) => void out.push([e.step, e.train, e.row, e.len, e.tie ? -1 : velStep(e.run), e.pace, e.cars, x.midi[e.row], e.late]), p.voice > 0);
	}
	return out;
}

const PROTO = fileURLToPath(new URL("../../../hocket/proto/stringline/core.ts", import.meta.url));
export const hasProto = existsSync(PROTO);

/** the prototype's core, driven as its engine drives it */
export async function protos(): Promise<(c: Case) => N[]> {
	const dir = new URL("../../../hocket/proto/", import.meta.url).href;
	const { core } = await import(dir + "stringline/core.ts");
	const util = await import(dir + "frame/util.ts");
	const keys = ["default", "express", "freight", "oneloop", "call", "shuttles", "sunday", "rush", "signal"];
	return (c) => {
		const s = core.scenes[keys[c.line]] ?? {};
		const host = { bpm: 112, root: 2, scaleName: "Dorian", held: [], ...core.host, ...s.host };
		host.scale = util.SCALES[host.scaleName];
		const p = { ...util.pDefaults(core.params), ...s.params, hlen: c.hlen };
		if (c.voice !== undefined) p.voice = c.voice;
		const x = { p, host };
		const st = s.state ?? core.init();
		const comp = core.compile(st, x);
		const m = core.memory(comp, x);
		const g = core.grid(comp, x);
		const out: N[] = [];
		for (let k = 0; k < c.steps; k++) {
			p.hold = holdAt(c.script, k);
			core.step(comp, k, (n: any) => {
				const vel = n.vel === 0 ? -1 : [0.42, 0.68, 1].indexOf(n.vel);
				out.push([k, n.voice, n.x[0], Math.round(n.len / g), vel, n.x[2], n.x[3], n.midi ?? util.degreeToMidi(n.degree, 0, host), n.x[1]]);
			}, x, m);
		}
		if (Math.abs(g - GRIDS[p.grid]) > 1e-9) throw new Error("grid");
		return out;
	};
}
export const hash = (n: N[]) => createHash("sha1").update(JSON.stringify(n)).digest("hex").slice(0, 16);

/** what must sound in every step, from notes: [note code, mask]. Written apart from table_model.ts on purpose. */
export function sounding(notes: N[], steps: number, oneVoice: boolean): [number, number][] {
	const end = new Array(8).fill(-1);
	const out: [number, number][] = [];
	let q = 0;
	for (let k = 0; k < steps; k++) {
		let code = 0;
		for (; q < notes.length && notes[q][0] === k; q++) {
			const [, v, row, len, vel, pace, cars] = notes[q];
			if (vel >= 0) {
				if (oneVoice) end.fill(-1);
				code = 1 + v + 8 * row + 64 * vel + 256 * (pace - 1) + 1024 * (cars - 1);
			}
			// the prototype also sends "goes on" for a train that stood at the start and was never struck: silent there, no gate here
			if (vel >= 0 || end[v] === k) end[v] = k + len;
		}
		let mask = 0;
		for (let v = 0; v < 8; v++) if (end[v] > k) mask |= 1 << v;
		out.push([code, mask]);
	}
	return out;
}
