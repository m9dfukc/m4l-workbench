// The engine: transport, sample-accurate grid, notes -> dsp. Same code in the AudioWorklet, in Node (render.mjs) and for frozen scenes.
import type { Check, Core, Ctx, Dsp, DspDef, Host, Note, NoteOut, Params, Scene } from "./types.ts";
import { degreeToMidi, inScale, mtof, pClamp, pDefaults, SCALES } from "./util.ts";

const EPS = 1e-7; // beats; far below one sample

export function makeHost(core: Core, over?: Partial<Host>): Host {
	const o = { ...core.host, ...over };
	const name = o.scaleName && SCALES[o.scaleName] ? o.scaleName : "Minor Pentatonic";
	return { bpm: o.bpm ?? 120, root: o.root ?? 0, scaleName: name, scale: SCALES[name], held: [...(o.held ?? [])].sort((a, b) => a - b) };
}

export interface Setup {
	state: any;
	params: Params;
	host: Host;
}
/** State, parameters and host of a scene ("default" or unknown = the concept's own start). */
export function setupOf(core: Core, sceneName?: string): Setup {
	const sc: Scene = (sceneName && core.scenes?.[sceneName]) || {};
	const params = pDefaults(core.params);
	for (const d of core.params) if (sc.params && d.id in sc.params) params[d.id] = pClamp(d, sc.params[d.id]);
	return { state: structuredClone(sc.state ?? core.init()), params, host: makeHost(core, sc.host) };
}

export function resolve(n: NoteOut, k: number, grid: number, host: Host): Note {
	const octave = n.octave ?? 0;
	const midi = n.midi ?? degreeToMidi(n.degree, octave, host);
	return { voice: n.voice, degree: n.degree, octave, midi, hz: mtof(midi), beat: k * grid + (n.delay ?? 0), step: k, len: n.len, vel: n.vel, x: n.x ? n.x.slice() : [], samples: 0, at: 0 };
}

/** All notes that start in [0, beats). */
export function enumerate(core: Core, c: any, x: Ctx, beats: number): Note[] {
	const out: Note[] = [];
	const grid = core.grid(c, x);
	const m = core.memory ? core.memory(c, x) : undefined;
	const n = Math.min(20000, Math.ceil(beats / grid - EPS));
	for (let k = 0; k < n; k++) core.step(c, k, (o) => out.push(resolve(o, k, grid, x.host)), x, m);
	return out.filter((o) => o.beat < beats - EPS).sort((a, b) => a.beat - b.beat || a.voice - b.voice);
}

/** The frame's checks plus the concept's own. */
/** notes: any notes to test for scale, grid and range; loopNotes: exactly one loop, for the concept's rule. */
export function runChecks(core: Core, c: any, x: Ctx, notes: Note[], loopNotes = notes): Check[] {
	const grid = core.grid(c, x);
	const own = x.host.held.map((m) => ((m % 12) + 12) % 12);
	const off = notes.filter((n) => !inScale(n.midi, x.host) && own.indexOf(((n.midi % 12) + 12) % 12) < 0).length;
	const frac = notes.filter((n) => Math.abs(n.beat / grid - Math.round(n.beat / grid)) > 1e-6).length;
	const bad = notes.filter((n) => !(n.len > 0) || !(n.vel >= 0 && n.vel <= 1) || n.voice < 0 || n.voice >= core.voices || !Number.isInteger(n.voice) || !Number.isFinite(n.hz)).length;
	const r: Check[] = [
		{ rule: "pitch on scale", ok: off === 0, detail: `${notes.length - off} of ${notes.length} notes on ${x.host.scaleName}${own.length ? " or held notes" : ""}` },
		{ rule: "onset on grid", ok: frac === 0, detail: `${notes.length - frac} of ${notes.length} onsets on the ${grid}-beat grid` },
		{ rule: "valid notes", ok: bad === 0, detail: `${bad} with bad length, velocity, voice or pitch` },
	];
	return core.check ? r.concat(core.check(loopNotes, c, x)) : r;
}

/** Display state of one voice in Engine.voices: on, degree, midi, start, len, vel. */
export const VW = 6;

export class Engine {
	core: Core;
	sr: number;
	state: any;
	p: Params;
	host: Host;
	c: any;
	m: any;
	dsp: Dsp;
	playing = false;
	beat = 0;
	/** samples since play */
	pos = 0;
	grid = 0.25;
	nextStep = 0;
	voices: Float64Array;
	disp: Float32Array;
	/** notes started since the last takeNotes() */
	fresh: Note[] = [];
	/** every note, when log is on (offline) */
	log: Note[] | null = null;
	/** later notes of the current step (delay > 0), sorted by beat */
	queue: Note[] = [];
	private emit: (n: NoteOut) => void;
	private k = 0;

	constructor(core: Core, dspDef: DspDef, sr: number, setup: Setup) {
		this.core = core;
		this.sr = sr;
		this.state = setup.state;
		this.p = setup.params;
		this.host = setup.host;
		this.dsp = dspDef.create(sr, this.p, core.voices);
		this.voices = new Float64Array(core.voices * VW);
		this.disp = new Float32Array(dspDef.displaySize);
		this.emit = (o) => {
			const n = resolve(o, this.k, this.grid, this.host);
			if (n.beat <= this.beat + EPS) this.fire(n);
			else this.queue.push(n);
		};
		this.compile();
		this.reset();
	}
	get x(): Ctx {
		return { p: this.p, host: this.host };
	}
	compile(): void {
		const x = this.x;
		this.c = this.core.compile(this.state, x);
		const g = Math.max(1 / 64, this.core.grid(this.c, x));
		if (g !== this.grid) {
			this.grid = g;
			if (this.playing) this.nextStep = Math.floor(this.beat / g + EPS) + 1;
		}
	}
	setState(s: any): void {
		this.state = s;
		this.compile();
	}
	setParams(p: Params): void {
		for (const id in p) this.p[id] = p[id];
		this.compile();
	}
	setHost(h: Host): void {
		this.host = h;
		this.compile();
	}
	private reset(): void {
		this.m = this.core.memory ? this.core.memory(this.c, this.x) : undefined;
		this.queue.length = 0;
		this.fresh.length = 0;
		for (let v = 0; v < this.core.voices; v++) this.voices[v * VW + 3] = -1;
	}
	/** Start at a beat. Cores with memory are replayed silently up to it. */
	play(from = 0): void {
		this.voices.fill(0);
		this.reset();
		this.beat = from;
		this.pos = 0;
		this.nextStep = Math.max(0, Math.ceil(from / this.grid - EPS));
		if (this.core.memory) {
			const x = this.x;
			const sink = () => {};
			for (let k = Math.max(0, this.nextStep - 8192); k < this.nextStep; k++) this.core.step(this.c, k, sink, x, this.m);
		}
		this.playing = true;
	}
	stop(): void {
		this.playing = false;
		this.beat = 0;
		this.queue.length = 0;
		this.voices.fill(0);
		for (let v = 0; v < this.core.voices; v++) this.voices[v * VW + 3] = -1;
		this.dsp.stop();
	}
	private fire(n: Note): void {
		n.samples = Math.max(1, Math.round((n.len * 60 * this.sr) / this.host.bpm));
		n.at = this.pos;
		const o = n.voice * VW;
		this.voices[o] = 1;
		this.voices[o + 1] = n.degree;
		this.voices[o + 2] = n.midi;
		this.voices[o + 3] = n.beat;
		this.voices[o + 4] = n.len;
		this.voices[o + 5] = n.vel;
		this.dsp.noteOn(n);
		if (this.fresh.length < 256) this.fresh.push(n);
		if (this.log) this.log.push(n);
	}
	/** Samples until a beat is reached (0 = now). */
	private until(b: number, inc: number): number {
		return Math.max(0, Math.ceil((b - this.beat - EPS) / inc));
	}
	/** Raw dsp output, no limiter. */
	process(L: Float32Array, R: Float32Array, n: number): void {
		if (!this.playing) {
			this.dsp.process(L, R, 0, n, this.beat, 0);
			return;
		}
		const inc = this.host.bpm / 60 / this.sr;
		let i = 0;
		while (i < n) {
			// everything due at this sample
			while (this.queue.length && this.until(this.queue[0].beat, inc) === 0) this.fire(this.queue.shift()!);
			while (this.until(this.nextStep * this.grid, inc) === 0) {
				this.k = this.nextStep++;
				this.core.step(this.c, this.k, this.emit, this.x, this.m);
				if (this.queue.length > 1) this.queue.sort((a, b) => a.beat - b.beat);
			}
			let m = Math.min(n - i, this.until(this.nextStep * this.grid, inc));
			if (this.queue.length) m = Math.min(m, Math.max(1, this.until(this.queue[0].beat, inc)));
			this.dsp.process(L, R, i, i + m, this.beat, inc);
			this.beat += inc * m;
			this.pos += m;
			i += m;
		}
	}
	/** Refresh `on` flags and the dsp's display floats. */
	snapshot(): void {
		for (let v = 0; v < this.core.voices; v++) {
			const o = v * VW;
			if (this.voices[o] && this.beat >= this.voices[o + 3] + this.voices[o + 4]) this.voices[o] = 0;
		}
		if (this.dsp.display) this.dsp.display(this.disp);
	}
}

/** Output stage: -12 dB headroom, non-finite guard, 5-ms lookahead limiter, volume, fade-in. */
export class Chain {
	volume = 0.5;
	peak = 0;
	/** strongest gain reduction since the last read (1 = none) */
	gr = 1;
	/** number of non-finite samples seen */
	bad = 0;
	latency: number;
	private ceil = Math.pow(10, -3 / 20);
	private pre = Math.pow(10, -12 / 20);
	private N: number;
	private dl: Float32Array;
	private dr: Float32Array;
	private need: Float32Array;
	private avg: Float32Array;
	private dq: Int32Array;
	private h = 0;
	private t = 0;
	private w = 0;
	private sum: number;
	private rel = 1;
	private kRel: number;
	private vol = 0;
	private kVol: number;
	private fade = 0;
	private fadeInc = 0;

	constructor(sr: number) {
		const N = (this.N = this.latency = Math.round(sr * 0.005));
		this.dl = new Float32Array(N);
		this.dr = new Float32Array(N);
		this.need = new Float32Array(N + 1).fill(1);
		this.avg = new Float32Array(N).fill(1);
		this.dq = new Int32Array(N + 2);
		this.sum = N;
		this.kRel = 1 - Math.exp(-1 / (0.08 * sr));
		this.kVol = 1 - Math.exp(-1 / (0.02 * sr));
	}
	/** fade in from silence over this many samples */
	start(samples: number): void {
		this.fade = 0;
		this.fadeInc = 1 / Math.max(1, samples);
	}
	process(L: Float32Array, R: Float32Array, n: number): void {
		const { N, dl, dr, need, avg, dq, ceil, pre } = this;
		const W = N + 1; // window of the sliding minimum
		const Q = N + 2; // deque ring
		for (let i = 0; i < n; i++) {
			let l = L[i] * pre;
			let r = R[i] * pre;
			if (!(l - l === 0) || !(r - r === 0)) {
				l = r = 0;
				this.bad++;
			}
			const a = Math.max(Math.abs(l), Math.abs(r));
			const g = a > ceil ? ceil / a : 1;
			const w = this.w;
			need[w % W] = g;
			while (this.t !== this.h && need[dq[(this.t + Q - 1) % Q] % W] >= g) this.t = (this.t + Q - 1) % Q;
			dq[this.t] = w;
			this.t = (this.t + 1) % Q;
			if (dq[this.h] <= w - W) this.h = (this.h + 1) % Q;
			const lo = need[dq[this.h] % W];
			this.rel = lo < this.rel ? lo : this.rel + (lo - this.rel) * this.kRel;
			const j = w % N;
			this.sum += this.rel - avg[j];
			avg[j] = this.rel;
			const gain = Math.min(1, this.sum / N);
			if (gain < this.gr) this.gr = gain;
			const ol = dl[j];
			const or = dr[j];
			dl[j] = l;
			dr[j] = r;
			this.vol += (this.volume - this.vol) * this.kVol;
			if (this.fade < 1) this.fade = Math.min(1, this.fade + this.fadeInc);
			const f = gain * this.vol * this.fade * this.fade;
			const yl = Math.max(-1, Math.min(1, ol * f));
			const yr = Math.max(-1, Math.min(1, or * f));
			L[i] = yl;
			R[i] = yr;
			const pk = Math.max(Math.abs(yl), Math.abs(yr));
			if (pk > this.peak) this.peak = pk;
			this.w = w + 1;
			if (this.w >= 0x3fffffff - (0x3fffffff % (W * N))) this.rebase();
		}
	}
	private rebase(): void {
		const d = this.w - (this.w % (this.N * (this.N + 1))) - this.N * (this.N + 1);
		this.w -= d;
		for (let i = 0; i < this.dq.length; i++) this.dq[i] -= d;
	}
}
