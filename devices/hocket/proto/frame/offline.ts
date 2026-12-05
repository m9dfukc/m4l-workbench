// Offline rendering and measuring, for render.mjs and the Node tests. Makes no sound.
import { Chain, Engine, enumerate, runChecks, setupOf, type Setup } from "./engine.ts";
import type { Check, Core, DspDef, Note } from "./types.ts";
import { pClamp } from "./util.ts";

export interface RenderOpt {
	bars?: number;
	/** seconds after stop */
	tail?: number;
	sr?: number;
	/** skip headroom and limiter */
	raw?: boolean;
	/** called with the engine before every 128-sample block (to change parameters while it runs) */
	each?: (e: Engine, block: number) => void;
}
export interface Render {
	L: Float32Array;
	R: Float32Array;
	log: Note[];
	engine: Engine;
	/** samples until stop */
	main: number;
	/** limiter delay in samples */
	latency: number;
	rawPeak: number;
	/** strongest limiter gain (1 = did nothing) */
	gr: number;
	nonFinite: number;
}

/** Scene + parameter overrides -> setup. */
export function setup(core: Core, scene = "default", params: Record<string, number> = {}, host: Partial<Setup["host"]> = {}): Setup {
	const s = setupOf(core, scene);
	for (const d of core.params) if (d.id in params) s.params[d.id] = pClamp(d, params[d.id]);
	Object.assign(s.host, host);
	return s;
}

export function render(core: Core, dsp: DspDef, s: Setup, o: RenderOpt = {}): Render {
	const sr = o.sr ?? 48000;
	const beats = (o.bars ?? 8) * 4;
	const main = Math.round((beats * 60 * sr) / s.host.bpm);
	const total = main + Math.round((o.tail ?? 1) * sr);
	const engine = new Engine(core, dsp, sr, s);
	const chain = new Chain(sr);
	chain.volume = 1;
	chain.start(1);
	const log: Note[] = (engine.log = []);
	const L = new Float32Array(total);
	const R = new Float32Array(total);
	let rawPeak = 0;
	let nonFinite = 0;
	engine.play(0);
	for (let i = 0, b = 0; i < total; b++) {
		if (i === main) engine.stop();
		o.each?.(engine, b);
		const n = Math.min(128, (i < main ? main : total) - i);
		const l = L.subarray(i, i + n);
		const r = R.subarray(i, i + n);
		engine.process(l, r, n);
		for (let j = 0; j < n; j++) {
			if (Number.isFinite(l[j]) && Number.isFinite(r[j])) rawPeak = Math.max(rawPeak, Math.abs(l[j]), Math.abs(r[j]));
			else nonFinite++;
		}
		if (!o.raw) chain.process(l, r, n);
		i += n;
	}
	return { L, R, log, engine, main, latency: o.raw ? 0 : chain.latency, rawPeak, gr: chain.gr, nonFinite };
}

const same = (a: Note, b: Note, shift = 0) => a.voice === b.voice && Math.abs(a.midi - b.midi) < 1e-9 && Math.abs(a.beat + shift - b.beat) < 1e-6 && Math.abs(a.len - b.len) < 1e-9;

/** All checks on a finished render: scale, grid, range, the concept's rule, engine = logic, loop repeats. */
export function checkRender(r: Render): Check[] {
	const { engine: e, log } = r;
	const { core } = e;
	const x = e.x;
	const loop = core.loop(e.c, x);
	const beats = (r.main / e.sr) * (x.host.bpm / 60);
	const one = enumerate(core, e.c, x, loop);
	const out = runChecks(core, e.c, x, log, one);
	const spb = (60 * e.sr) / x.host.bpm;
	const sampleOf = (n: Note) => Math.ceil(n.beat * spb - 1e-3);
	const exact = enumerate(core, e.c, x, beats + 0.01).filter((n) => sampleOf(n) < r.main);
	const played = [...log].sort((a, b) => a.beat - b.beat || a.voice - b.voice);
	const diff = exact.filter((n, i) => !played[i] || !same(n, played[i])).length + Math.max(0, played.length - exact.length);
	out.push({ rule: "engine plays the pattern", ok: diff === 0, detail: `${diff} differences in ${exact.length} notes` });
	let err = 0;
	for (const n of log) err = Math.max(err, Math.abs(n.at - sampleOf(n)));
	out.push({ rule: "onset sample exact", ok: err <= 1, detail: `largest error ${err} samples` });
	// a core with memory (history) need not repeat; one that has memory only in some modes says so with undefined
	if (!core.memory || core.memory(e.c, x) === undefined) {
		const two = enumerate(core, e.c, x, 2 * loop);
		const bad = one.length * 2 !== two.length || one.some((n, i) => !same(n, two[i]) || !same(n, two[i + one.length], loop));
		out.push({ rule: "loop repeats", ok: !bad, detail: `${loop} beats, ${one.length} notes` });
	}
	out.push({ rule: "clean output", ok: r.nonFinite === 0, detail: `${r.nonFinite} non-finite samples` });
	return out;
}

/** Fundamental in Hz of a piece of audio (normalised autocorrelation, best for 40 Hz .. 2 kHz). 0 = none found. */
export function pitchOf(x: Float32Array, from: number, len: number, sr: number, lo = 40, hi = 2000): number {
	const n = Math.min(len, x.length - from);
	const max = Math.min(Math.floor(sr / lo), n >> 1);
	const min = Math.max(2, Math.floor(sr / hi));
	const r = new Float64Array(max + 2);
	for (let d = min - 1; d <= max + 1; d++) {
		let a = 0;
		let p = 0;
		let q = 0;
		for (let i = from; i + d < from + n; i++) {
			a += x[i] * x[i + d];
			p += x[i] * x[i];
			q += x[i + d] * x[i + d];
		}
		r[d] = a / Math.sqrt(p * q + 1e-20);
	}
	let best = 0;
	for (let d = min; d <= max; d++) best = Math.max(best, r[d]);
	if (best < 0.3) return 0;
	// first peak that is nearly as good as the best one (avoids octave errors)
	for (let d = min; d <= max; d++)
		if (r[d] > 0.95 * best && r[d] >= r[d - 1] && r[d] >= r[d + 1]) {
			const c = r[d - 1] - 2 * r[d] + r[d + 1];
			return sr / (d + (c ? (0.5 * (r[d - 1] - r[d + 1])) / c : 0));
		}
	return 0;
}
export const cents = (a: number, b: number) => 1200 * Math.log2(a / b);
