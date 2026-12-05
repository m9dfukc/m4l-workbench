// A small model of Live around the real engine code: transport -> stringline.genexpr (gen_interp.ts) -> head buffer ->
// Follower (table_model.ts) -> buffers. What it cannot show: how late Max's slow thread really is, how Max orders messages.
import { readFileSync } from "node:fs";
import { compileLine, type Compiled, GRIDS, LOOP_STEPS, type State } from "../src/core_model.ts";
import type { Host } from "../src/music_model.ts";
import { factory, factoryParams } from "../src/scenes_model.ts";
import { Follower, HEAD_SIZE, PAGES_SIZE, PLAN_SIZE, readHead } from "../src/table_model.ts";
import { type Engine, load } from "./gen_interp.ts";

export const GENEXPR = readFileSync(new URL("../../gen/stringline.genexpr", import.meta.url), "utf8");

export interface Opt {
	sr?: number;
	vs?: number;
	bpm?: number;
	/** v8 looks at the head every so many samples */
	poll?: number;
	/** the song position message arrives one vector late */
	late?: boolean;
	/** another engine text */
	src?: string;
}
export interface Step {
	k: number;
	at: number;
	/** beats when it was played */
	beat: number;
	src: number;
	hold: number;
	code: number;
	mask: number;
}

export class Rig {
	sr: number;
	vs: number;
	bpm: number;
	poll: number;
	late: boolean;
	state: State;
	host: Host;
	p: ReturnType<typeof factoryParams>;
	c!: Compiled;
	plan = new Float32Array(PLAN_SIZE);
	pages = new Float32Array(PAGES_SIZE);
	head = new Float32Array(HEAD_SIZE);
	eng: Engine;
	fol: Follower;
	playing = false;
	pos = 0;
	loop: [number, number] | null = null;
	/** v8 does not look while this is true */
	stall = false;
	steps: Step[] = [];
	L: number[] = [];
	R: number[] = [];
	keepAudio = false;
	n = 0;
	private sincePoll = 0;
	private lastBeat = 0;
	private ins: Float64Array[];
	private outs: Float64Array[];

	constructor(state: State, p: ReturnType<typeof factoryParams>, host: Host, o: Opt = {}) {
		this.sr = o.sr ?? 4000;
		this.vs = o.vs ?? 16;
		this.bpm = o.bpm ?? 120;
		this.poll = o.poll ?? Math.round(0.01 * this.sr);
		this.late = o.late ?? false;
		this.state = state;
		this.p = p;
		this.host = host;
		this.pages.fill(0);
		this.eng = load(o.src ?? GENEXPR, { slplan: this.plan, slpages: this.pages, slhead: this.head }, this.sr, this.vs);
		this.eng.params.tone = p.tone;
		this.eng.params.strikep = p.strike;
		this.eng.params.decay = p.decay;
		this.fol = new Follower({ plan: (a, v) => this.plan.set(v, a), pages: (a, v) => this.pages.set(v, a) });
		this.fol.setHoldFor(p.hlen);
		this.edit();
		this.fol.setMidi(this.c.midi);
		this.ins = [0, 1, 2, 3].map(() => new Float64Array(this.vs));
		this.outs = [0, 1, 2, 3].map(() => new Float64Array(this.vs));
	}
	/** the line or Steps, Grid, One Voice changed */
	edit(): void {
		this.c = compileLine(this.state, LOOP_STEPS[this.p.steps], this.host);
		this.fol.setPlan(this.c, this.p.voice > 0, GRIDS[this.p.grid]);
	}
	get grid(): number {
		return GRIDS[this.p.grid];
	}
	vector(): void {
		const spb = (60 * this.sr) / this.bpm;
		const now = this.pos;
		const said = this.late ? this.lastBeat : now;
		this.lastBeat = now;
		for (let s = 0; s < this.vs; s++) {
			this.ins[0][s] = this.pos - Math.floor(this.pos);
			this.ins[1][s] = said;
			this.ins[2][s] = this.playing ? 1 : 0;
			this.ins[3][s] = spb;
			if (this.playing) {
				this.pos += 1 / spb;
				if (this.loop && this.pos >= this.loop[1] - 1e-9) this.pos -= this.loop[1] - this.loop[0];
			}
		}
		const count = this.head[1];
		this.eng.run(this.ins, this.outs, this.vs);
		let q = 0;
		for (let s = 0; s < this.vs; s++) {
			if (this.keepAudio) {
				this.L.push(this.outs[0][s]);
				this.R.push(this.outs[1][s]);
			}
			if (this.outs[2][s] > 0) {
				const at = 16 + 4 * ((count + q) % 32);
				this.steps.push({ k: this.head[at], src: this.head[at + 2], hold: this.head[at + 3] % 16, at: this.n + s, beat: this.ins[0][s], code: this.outs[2][s] - 1, mask: this.outs[3][s] });
				q++;
			}
		}
		this.n += this.vs;
		this.sincePoll += this.vs;
		if (this.sincePoll >= this.poll) {
			this.sincePoll = 0;
			if (!this.stall) this.fol.poll(readHead(this.head));
		}
	}
	/** run until so many beats of real time have passed */
	run(beats: number): void {
		const n = (beats * 60 * this.sr) / this.bpm;
		for (const end = this.n + n; this.n < end; ) this.vector();
	}
	runSteps(n: number): void {
		const want = this.steps.length + n;
		for (let guard = 0; this.steps.length < want && guard < 1e6; guard++) this.vector();
	}
	start(pos = this.pos): void {
		this.pos = pos;
		for (let i = 0; i < 4; i++) this.run(0.05);
		this.playing = true;
	}
	stop(): void {
		this.playing = false;
		this.run(0.1);
	}
	gates(): number {
		let m = 0;
		for (let v = 0; v < 8; v++) m += this.eng.data.vs.a[v * 25 + 4] ? 1 << v : 0;
		return m;
	}
}
export function rigOf(line: number, o: Opt = {}, over: Partial<ReturnType<typeof factoryParams>> = {}, scale = [0, 2, 3, 5, 7, 9, 10]): Rig {
	const d = factory(line);
	return new Rig(d.state, { ...factoryParams(line), ...over }, { root: d.host.root, scale, held: [] }, { bpm: 120, ...o });
}
