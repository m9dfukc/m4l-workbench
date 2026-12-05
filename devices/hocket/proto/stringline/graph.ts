// What the face shows of one part: one path per run, planned and real. Pure, so tests can use it.
import type { Compiled } from "./core.ts";
import { advance, cloneSim, type Ev, knob, letGo, newSim, nextToLeave, press, type Sim, sync } from "./ops.ts";
import { type Inst, type Plan, toNext, TRAINS } from "./plan.ts";

/** One stand. Times are steps since the left edge of the shown part (they may lie outside). */
export interface Stand {
	row: number;
	a: number;
	b: number;
	/** the note ends here (One voice: before the train leaves) */
	e: number;
	/** from here on it is late (= b: on time) */
	m: number;
	/** node in its planned run, -1 in the real graph */
	node: number;
	/** two trains stand in this row at once: -1 = upper, 1 = lower; 0 = alone */
	lane: number;
	/** another train starts here in the step in which this one leaves */
	cut: boolean;
}
export interface Path {
	train: number;
	inst: Inst | null;
	stands: Stand[];
	/** stations it runs through: click to make it stop */
	passes: { row: number; at: number; node: number }[];
	/** any part of it is late */
	late: boolean;
	/** it really starts / ends here (not at the edge of what is known) */
	head: boolean;
	tail: boolean;
}

function neighbours(paths: Path[]): void {
	const all = paths.flatMap((p) => p.stands.map((s) => ({ s, t: p.train })));
	for (const x of all) {
		x.s.lane = 0;
		x.s.cut = false;
		for (const y of all) {
			if (x.t === y.t || x.s.row !== y.s.row) continue;
			if (x.s.a < y.s.b && y.s.a < x.s.b) x.s.lane = x.s.a < y.s.a || (x.s.a === y.s.a && x.t < y.t) ? -1 : 1;
			if (y.s.a === x.s.b) x.s.cut = true;
		}
	}
}

/** The planned graph of one part (runs that come over from the part before included). */
export function planned(p: Plan, part: number, oneVoice = false): Path[] {
	const t0 = (part % p.parts) * p.L;
	const out: Path[] = [];
	for (const it of p.insts)
		for (const shift of [0, -p.H, p.H]) {
			const N = it.nodes;
			const o = shift - t0;
			if (N[0].arr + o >= p.L || N[N.length - 1].dep + o <= 0) continue;
			const path: Path = { train: it.train, inst: it, stands: [], passes: [], late: false, head: true, tail: true };
			N.forEach((n, q) => {
				const e = oneVoice ? Math.min(n.dep, n.arr + toNext(p, n.arr)) : n.dep;
				if (n.halt) path.stands.push({ row: n.row, a: n.arr + o, b: n.dep + o, e: e + o, m: n.dep + o, node: q, lane: 0, cut: false });
				else path.passes.push({ row: n.row, at: n.arr + o, node: q });
			});
			out.push(path);
		}
	neighbours(out);
	return out;
}

/** Keeps a copy of the running railway for the face: what really happened, and what follows if every hand lets go now. */
export class Mirror {
	private sim: Sim = newSim();
	private ev: Ev[] = [];
	private paths: Path[] | null = null;
	private key = "";

	/**
	 * Real graph of the part that holds step k; null when nothing in it is late.
	 * change(q) = [Hold, Hold for] as the engine saw them in step q.
	 */
	update(c: Compiled, k: number, change: (q: number) => [number, number], oneVoice = false): Path[] | null {
		const p = c.plan;
		const pace = (i: number): [number, number] => [c.trains[i].pace, c.trains[i].cars];
		const first = c.holds.length ? Math.min(...c.holds.map((h) => h.from)) : k;
		if (this.sim.plan !== p || this.sim.k > k) {
			this.sim = newSim();
			this.ev = [];
		}
		const fresh = this.sim.k < 0;
		let from = this.sim.k + 1;
		if (fresh) from = Math.max(0, Math.min(first, k) - p.L);
		if (k - from > 6 * p.H) from = k - 6 * p.H;
		for (let q = from; q <= k; q++) {
			const [value, length] = change(q);
			knob(this.sim, p, value, length, q);
			advance(this.sim, p, c.holds, pace, q, (e) => void this.ev.push(e));
		}
		const t0 = Math.floor(k / p.L) * p.L;
		if (this.ev.length > 400) this.ev = this.ev.filter((e) => e.step + 2 * p.L > t0);
		const key = k + ":" + t0 + ":" + oneVoice;
		if (!fresh && key === this.key) return this.paths;
		this.key = key;
		const any = this.sim.live.length > 0 || this.sim.sick > 0 || this.ev.some((e) => e.late > 0 && e.step + p.L > t0);
		return (this.paths = any ? this.build(c, this.forecast(), k, t0, oneVoice) : null);
	}

	/** holds that are set now, for the pads: value per train and for all: 0 free, 1 waits for its train, 2 holds it */
	pads(): number[] {
		const r = new Array<number>(TRAINS + 1).fill(0);
		for (const h of this.sim.live) r[h.train < 0 ? TRAINS : h.train] = h.caught >= 0 ? 2 : 1;
		return r;
	}

	/** the train that Hold would catch if it were pressed now (in step k + 1) */
	target(p: Plan, k: number): number {
		return nextToLeave(this.at(p, k), p, k + 1);
	}
	private at(p: Plan, k: number): Sim {
		if (this.sim.plan === p && this.sim.k === k) return this.sim;
		const s = newSim();
		sync(s, p, k + 1);
		return s;
	}

	/** Graph of the part if train i (-1 = all) is held now for n steps. */
	preview(c: Compiled, k: number, i: number, n: number, oneVoice = false): Path[] | null {
		const f = cloneSim(this.at(c.plan, k));
		press(f, c.plan, i, n, k + 1);
		return this.build(c, f, k, Math.floor(k / c.plan.L) * c.plan.L, oneVoice);
	}

	/** a copy in which every hand lets go now */
	private forecast(): Sim {
		const f = cloneSim(this.sim);
		for (const h of f.live)
			if (h.n === 0 && h.up < 0) letGo(h, f.k + 1);
		return f;
	}

	private build(c: Compiled, f: Sim, k: number, t0: number, oneVoice: boolean): Path[] | null {
		const p = c.plan;
		const pace = (i: number): [number, number] => [c.trains[i].pace, c.trains[i].cars];
		const ev = this.sim.plan === p && this.sim.k === k ? this.ev.slice() : [];
		// the picture only knows the holds that have begun
		for (let q = f.k + 1; q < t0 + 2 * p.L; q++) advance(f, p, [], pace, q, (e) => void ev.push(e));
		ev.sort((a, b) => a.step - b.step);
		const due = new Map<string, number>();
		for (const it of p.insts) for (const n of it.nodes) if (n.halt) due.set([it.train, n.row, ((n.arr % p.H) + p.H) % p.H].join(), n.dep - n.arr);
		const last: (Path | null)[] = Array.from({ length: TRAINS }, () => null);
		const out: Path[] = [];
		for (const e of ev) {
			let path = last[e.train];
			if (e.tie) {
				const s = path?.stands[path.stands.length - 1];
				if (s && s.row === e.row) s.b = Math.max(s.b, e.step + e.len - t0);
				continue;
			}
			if (!path || e.run === 0) {
				path = last[e.train] = { train: e.train, inst: null, stands: [], passes: [], late: false, head: e.run === 0, tail: true };
				out.push(path);
			}
			const a = e.step - t0;
			const plan = due.get([e.train, e.row, ((e.step % p.H) + p.H) % p.H].join());
			path.stands.push({ row: e.row, a, b: a + e.len, e: a + e.len, m: plan === undefined ? a : a + plan, node: -1, lane: 0, cut: false });
		}
		let any = false;
		const shown = out.filter((q) => q.stands[0].a < p.L && q.stands[q.stands.length - 1].b > 0);
		const starts = out.flatMap((q) => q.stands.map((s) => s.a)).sort((a, b) => a - b);
		for (const q of shown)
			for (const s of q.stands) {
				s.m = Math.min(s.m, s.b);
				s.e = s.b;
				if (oneVoice) for (const a of starts) if (a > s.a && a < s.e) s.e = a;
				if (s.m < s.b && s.b > 0 && s.a < p.L) q.late = any = true;
			}
		neighbours(shown);
		return any ? shown : null;
	}
}
