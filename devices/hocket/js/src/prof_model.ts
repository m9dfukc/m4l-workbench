// prof_model: an off-by-default profiler for tg's displays (paint, state read, key), for the profiling
// run in standalone Max (devices/hocket/test/paintprof/). The entries switch it with a `prof <0|1>` message;
// `prof 0` returns the report the entry posts. Pure: no Max API (the clock is passed in or found).
// Unit-tested in js/test/models.test.ts.

/** The finest clock available: performance.now() when the engine has it, else Date.now(). */
export function profClock(): { now: () => number; name: string } {
	const g = globalThis as unknown as { performance?: { now?: () => number } };
	if (g.performance && typeof g.performance.now === "function") {
		const p = g.performance;
		return { now: () => p.now!(), name: "performance.now" };
	}
	return { now: () => Date.now(), name: "Date.now" };
}

export interface ProfStat {
	n: number;
	/** per second of the profiled wall time */
	rate: number;
	mean: number;
	p95: number;
	max: number;
	/** ms of this section per second of wall time */
	msPerSec: number;
}

const CAP = 4096;

/** Samples per section (ms), kept up to CAP each; started and stopped by the entry's `prof` message. */
export class Prof {
	on = false;
	private t0 = 0;
	private samples: Record<string, Float64Array> = {};
	private counts: Record<string, number> = {};
	private totals: Record<string, number> = {};
	readonly clock: { now: () => number; name: string };

	constructor(clock = profClock()) {
		this.clock = clock;
	}

	start(): void {
		this.on = true;
		this.t0 = this.clock.now();
		this.samples = {};
		this.counts = {};
		this.totals = {};
	}

	now(): number {
		return this.clock.now();
	}

	add(name: string, ms: number): void {
		if (!this.on) return;
		let s = this.samples[name];
		if (!s) {
			s = this.samples[name] = new Float64Array(CAP);
			this.counts[name] = 0;
			this.totals[name] = 0;
		}
		const n = this.counts[name];
		if (n < CAP) s[n] = ms;
		this.counts[name] = n + 1;
		this.totals[name] += ms;
	}

	/** Stop and return the statistics per section, with the wall time and the clock's name. */
	stop(): { wallMs: number; clock: string; sections: Record<string, ProfStat> } {
		const wall = Math.max(1e-9, this.clock.now() - this.t0);
		this.on = false;
		const out: Record<string, ProfStat> = {};
		for (const name of Object.keys(this.samples)) {
			const n = this.counts[name];
			const kept = Array.from(this.samples[name].subarray(0, Math.min(n, CAP))).sort((a, b) => a - b);
			const p95 = kept.length ? kept[Math.min(kept.length - 1, Math.floor(0.95 * kept.length))] : 0;
			out[name] = {
				n,
				rate: round3((n * 1000) / wall),
				mean: round3(this.totals[name] / Math.max(1, n)),
				p95: round3(p95),
				max: round3(kept.length ? kept[kept.length - 1] : 0),
				msPerSec: round3((this.totals[name] * 1000) / wall),
			};
		}
		return { wallMs: Math.round(wall), clock: this.clock.name, sections: out };
	}
}

function round3(x: number): number {
	return Math.round(x * 1000) / 1000;
}
