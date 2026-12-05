// table_model: hands the notes over to gen~ (protocol: docs/engine-interface.md). No Max globals: it writes through `Out`.
//
// gen~ owns the time and decides which hold is on. The Follower reads gen~'s log, plays the same steps in its own copy
// of the railway and writes the next pages. A page holds, for one step, what follows for each value of Hold.
import type { Compiled } from "./core_model.ts";
import { velStep } from "./core_model.ts";
import { advance, cloneSim, type Ev, type Hold, knob, newSim, type Sim, sync } from "./ops_model.ts";
import { PARTS, type Plan, TRAINS } from "./plan_model.ts";

export const PAGES = 8;
export const BRANCHES = TRAINS + 3;
/** steps per branch */
export const SPAN = 16;
export const ENTRY = 4;
export const PAGE = BRANCHES * SPAN * ENTRY;
export const PAGES_SIZE = PAGES * PAGE;
/** pages kept ready */
export const AHEAD = 4;
export const BANK = 512;
export const PLAN_HEAD = 32;
export const PLAN_SIZE = PLAN_HEAD + 2 * BANK;
export const LOG = 32;
export const LOG_AT = 16;
export const HEAD_SIZE = LOG_AT + 4 * LOG;

export interface Out {
	plan(offset: number, values: number[]): void;
	pages(offset: number, values: number[]): void;
}
/** gen~'s head buffer, read as one block */
export interface Head {
	line: number;
	count: number;
	step: number;
	playing: boolean;
	beats: number;
	/** hold that is on */
	hold: number;
	/** 0 page, 1 page that goes on, 2 timetable */
	source: number;
	/** hold that is wanted now */
	want: number;
	log: ArrayLike<number>;
}
export function readHead(a: ArrayLike<number>): Head {
	const log: number[] = [];
	for (let i = 0; i < 4 * LOG; i++) log.push(a[LOG_AT + i]);
	return { line: a[0], count: a[1], step: a[2], playing: a[3] > 0.5, beats: a[4], hold: a[5], source: a[6], want: a[7], log };
}

/** note code of an arrival */
export const noteCode = (e: Ev) => 1 + e.train + 8 * e.row + 64 * velStep(e.run) + 256 * (e.pace - 1) + 1024 * (e.cars - 1);

/** Which trains sound, step by step: the prototype's gates, counted in steps. */
export class Gates {
	end: number[] = new Array<number>(TRAINS).fill(-1e9);
	code = 0;
	clone(): Gates {
		const g = new Gates();
		g.end = this.end.slice();
		return g;
	}
	clear(): void {
		this.end.fill(-1e9);
	}
	begin(): void {
		this.code = 0;
	}
	event(e: Ev, oneVoice: boolean): void {
		if (!e.tie) {
			if (oneVoice) for (let v = 0; v < TRAINS; v++) if (v !== e.train) this.end[v] = -1e9;
			this.code = noteCode(e);
		}
		this.end[e.train] = e.step + e.len;
	}
	mask(k: number): number {
		let m = 0;
		for (let v = 0; v < TRAINS; v++) if (this.end[v] > k) m += 1 << v;
		return m;
	}
}

const paceOf = (c: Compiled) => (i: number): [number, number] => [c.trains[i].pace, c.trains[i].cars];

/** Written holds (the line Signal) come again every time the form A B C D comes round. Those that begin in step k: */
export function written(holds: Hold[], L: number, k: number): Hold[] {
	const round = L * PARTS;
	return holds.filter((h) => k >= h.from && (k - h.from) % round === 0).map((h) => ({ train: h.train, from: k, to: k + h.to - h.from }));
}

/** The plain timetable of one cycle: mask and note code per step. */
export function planTable(c: Compiled, oneVoice: boolean): number[] {
	const p = c.plan;
	const sim = newSim();
	const g = new Gates();
	const out: number[] = [];
	for (let k = p.H; k < 3 * p.H; k++) {
		g.begin();
		advance(sim, p, [], paceOf(c), k, (e) => g.event(e, oneVoice), oneVoice);
		if (k >= 2 * p.H) out.push(g.mask(k), g.code);
	}
	return out;
}

interface Base {
	sim: Sim;
	gates: Gates;
}

export class Follower {
	c: Compiled | null = null;
	oneVoice = false;
	hlen = 0;
	grid = 0.25;
	/** the railway as gen~ has played it so far */
	sim: Sim = newSim();
	private gates = new Gates();
	/** events of the last two loops, for the face */
	ev: Ev[] = [];
	private bank = 0;
	private seen = -1; // log entries read
	private line = -1; // line the pages were written for
	private from = 0; // step at which a fresh railway begins
	private last = 0; // last page written
	private base: Base | null = null; // the railway just before page last + 1 (Hold unchanged)
	private dirty = true;
	private out: Out;
	/** counters for the console and for tests */
	stats = { pages: 0, lines: 0, plain: 0, lost: 0 };

	constructor(out: Out) {
		this.out = out;
	}

	/** New timetable (edit, Steps, Grid, One Voice): writes the silent bank, then flips. */
	setPlan(c: Compiled, oneVoice: boolean, grid: number): void {
		const fresh = !this.c || this.c.plan !== c.plan;
		this.c = c;
		this.oneVoice = oneVoice;
		this.grid = grid;
		this.bank = 1 - this.bank;
		this.out.plan(PLAN_HEAD + this.bank * BANK, planTable(c, oneVoice));
		this.out.plan(1 + 2 * this.bank, [c.plan.H, grid]);
		this.out.plan(0, [this.bank]);
		if (fresh && this.sim.k >= 0) this.prefill(this.sim.k + 1);
		this.dirty = true;
	}
	/** trains' weights and paces, written holds: the plan stays */
	setCompiled(c: Compiled): void {
		if (!this.c || this.c.plan !== c.plan) return;
		this.c = c;
		this.dirty = true;
	}
	setHoldFor(n: number): void {
		if (n === this.hlen) return;
		this.hlen = n;
		this.dirty = true;
	}
	setMidi(midi: number[]): void {
		this.out.plan(8, midi);
	}
	/** Forget what was written (buffers were made again). */
	reset(): void {
		this.line = -1;
		this.seen = -1;
		this.dirty = true;
	}

	/** One look at gen~: follow its log, then write what is missing. Returns true when a step was played or the line broke. */
	poll(h: Head): boolean {
		const c = this.c;
		if (!c) return false;
		let moved = false;
		if (this.seen < 0 || h.count < this.seen) this.seen = h.count;
		if (h.count - this.seen > LOG - 2) {
			// too late for the log: start again from where gen~ is
			this.stats.lost++;
			this.seen = h.count - 1;
			this.restart(h.step);
		}
		for (; this.seen < h.count; this.seen++) {
			const at = 4 * (this.seen % LOG);
			this.follow(h.log[at], h.log[at + 2], h.log[at + 3] % 16, Math.floor(h.log[at + 3] / 16));
			moved = true;
		}
		const next = h.playing ? h.step + 1 : h.step;
		if (h.line !== this.line) {
			this.line = h.line;
			this.stats.lines++;
			this.dirty = true;
			moved = true;
			// stopped, or jumped to a place beside the grid: a fresh railway from here
			if (!h.playing || this.sim.k !== h.step) this.restart(next);
		}
		if (this.dirty) {
			this.dirty = false;
			this.base = null;
		}
		this.write(next);
		return moved;
	}

	private restart(from: number): void {
		this.sim = newSim();
		this.gates.clear();
		this.from = from;
		this.base = null;
		this.prefill(from);
	}
	/** the face wants to see what the plan did before */
	private prefill(k: number): void {
		const c = this.c!;
		const p = c.plan;
		this.ev = [];
		const s = newSim();
		for (let q = Math.max(0, k - p.L); q < k; q++) advance(s, p, [], paceOf(c), q, (e) => void this.ev.push(e), this.oneVoice);
	}

	private step(sim: Sim, g: Gates, k: number, holds: Hold[], keep: boolean): void {
		const c = this.c!;
		g.begin();
		advance(sim, c.plan, holds.length ? written(holds, c.plan.L, k) : holds, paceOf(c), k, (e) => {
			g.event(e, this.oneVoice);
			if (keep) this.ev.push(e);
		}, this.oneVoice);
	}

	private follow(k: number, source: number, hold: number, hlen: number): void {
		const c = this.c!;
		const p = c.plan;
		if (source > 1.5) {
			// gen~ played the plain timetable
			if (this.sim.k !== k - 1 || this.sim.live.length || this.sim.knob) this.restart(k);
			this.sim = newSim();
			this.gates.clear();
			this.step(this.sim, this.gates, k, [], true);
		} else {
			if (this.sim.k < 0 && k > this.from && k <= this.from + AHEAD) for (let q = this.from; q < k; q++) this.step(this.sim, this.gates, q, c.holds, true);
			else if (this.sim.k >= 0 && this.sim.k !== k - 1) this.restart(k);
			knob(this.sim, p, hold, hlen, k);
			this.step(this.sim, this.gates, k, c.holds, true);
		}
		if (this.ev.length > 600) this.ev = this.ev.filter((e) => e.step + 2 * p.L > k);
	}

	/** Pages up to next + AHEAD - 1. */
	private write(next: number): void {
		const c = this.c!;
		if (!this.base || this.last < next - 1) {
			this.base = { sim: cloneSim(this.sim), gates: this.gates.clone() };
			const from = this.sim.k < 0 ? this.from : this.sim.k + 1;
			for (let q = from; q < next; q++) this.step(this.base.sim, this.base.gates, q, c.holds, false);
			this.last = next - 1;
		}
		for (let f = this.last + 1; f < next + AHEAD; f++) {
			this.page(f, this.base);
			this.step(this.base.sim, this.base.gates, f, c.holds, false);
			this.last = f;
		}
	}

	private page(f: number, b: Base): void {
		const c = this.c!;
		const p: Plan = c.plan;
		const a: number[] = [];
		for (let h = 0; h < BRANCHES; h++) {
			const s = cloneSim(b.sim);
			const g = b.gates.clone();
			if (s.plan !== p || s.k !== f - 1) sync(s, p, f);
			knob(s, p, h, this.hlen, f);
			for (let k = f; k < f + SPAN; k++) {
				this.step(s, g, k, c.holds, false);
				a.push(g.mask(k) + 256 * this.hlen, g.code, this.line, k);
			}
		}
		const at = (((f % PAGES) + PAGES) % PAGES) * PAGE;
		// first make the page invalid, then write it: gen~ never takes half a page
		const none: number[] = [];
		for (let i = 0; i < a.length; i++) none.push(i % ENTRY > 1 ? -1e6 : 0);
		this.out.pages(at, none);
		this.out.pages(at, a);
		this.stats.pages++;
	}
}
