// ops_model: ported unchanged from the prototype (devices/hocket/proto/stringline/ops.ts).
// The running railway: plays the plan step by step and lets delays spread and heal.
//
// Every section and every track is used in the planned order, always (so nothing can lock up: each train only ever
// waits for something that the plan puts before it). No train leaves before its planned time. A late train
// shortens every stand to one step and runs up to one row per step until it is back on plan. An arrival step that is
// already taken by another train makes it wait one step more: at most one arrival per step, also in trouble.
// Trouble that lasts longer than two loops cancels runs (first in the lower half of the ranks, after three loops all
// runs that are due), so every delay ends.
//
// Holds. A hold is set for one train (or for all) and waits until that train is about to leave a station or to run
// through one: there it is caught. It lets go when the hand lets go, at the earliest 2 steps after the catch
// (a set length counts from the catch). So every hold changes the music. "Next" = the train that leaves next.
// Holds come from two sides: written into a scene (steps since start) and played with the Hold parameter.
// With no hold the result is exactly the plan.
import { type Plan, toNext, TRAINS } from "./plan_model.ts";

export interface Hold {
	/** train index, -1 = all, -2 = the train that leaves next */
	train: number;
	/** pressed in step `from`, let go in step `to` (steps since transport start) */
	from: number;
	to: number;
}
/** A hold that is set. */
export interface Live {
	train: number;
	from: number;
	/** length counted from the catch; 0 = as long as the hand holds */
	n: number;
	/** step in which the hand let go, -1 = still pressed */
	up: number;
	/** step in which it caught its train, -1 = it waits for it */
	caught: number;
	/** first step in which the train may go again, -1 = not known yet */
	end: number;
	/** written into the scene: the step in which it lets go; -1 = set by hand */
	until: number;
}
export const NEXT = -2;
/** shortest hold, steps */
export const SHORT = 2;
export interface Ev {
	step: number;
	train: number;
	row: number;
	/** planned length of the stand, or 1 when late; in steps */
	len: number;
	/** true = the note goes on (no new attack) */
	tie: boolean;
	/** rows run before this stand */
	run: number;
	late: number;
	pace: number;
	cars: number;
}
interface Tr {
	/** 0 off the line, 1 stands, 2 runs */
	mode: number;
	inst: number;
	/** step 0 of this run's cycle */
	base: number;
	/** node it stands at, or the node it runs towards */
	q: number;
	/** runs: step in which the section ends */
	end: number;
	/** doors open (= note on) in this step */
	door: number;
	/** the note is already promised up to this step */
	gate: number;
	/** rows since the last stand */
	run: number;
	/** booked arrival, -1 = none */
	book: number;
	/** next run: position in Plan.byTrain and cycle */
	nextI: number;
	nextC: number;
	/** where it last stood, for the face */
	leftRow: number;
	leftAt: number;
}
export interface Sim {
	plan: Plan | null;
	k: number;
	tr: Tr[];
	ptr: number[];
	cyc: number[];
	busy: boolean[];
	/** cancelled runs: key run * 4096 + cycle */
	skip: Set<number>;
	booked: Map<number, number>;
	cancelled: number;
	/** steps since the line was last on plan (holds do not count) */
	sick: number;
	/** Hold parameter as it was in the last step */
	knob: number;
	/** holds that are set */
	live: Live[];
	/** the last arrival: only this train may go on sounding with One voice */
	last: number;
}
export const newSim = (): Sim => ({ plan: null, k: -1, tr: [], ptr: [], cyc: [], busy: [], skip: new Set(), booked: new Map(), cancelled: 0, sick: 0, knob: 0, live: [], last: -1 });

export function cloneSim(s: Sim): Sim {
	return { plan: s.plan, k: s.k, tr: s.tr.map((t) => ({ ...t })), ptr: s.ptr.slice(), cyc: s.cyc.slice(), busy: s.busy.slice(), skip: new Set(s.skip), booked: new Map(s.booked), cancelled: s.cancelled, sick: s.sick, knob: s.knob, live: s.live.map((h) => ({ ...h })), last: s.last };
}

/** Put everything where the plan has it just before step k. */
export function sync(s: Sim, p: Plan, k: number): void {
	s.plan = p;
	s.k = k - 1;
	s.skip.clear();
	s.booked.clear();
	s.cancelled = 0;
	s.sick = 0;
	const c0 = Math.floor(k / p.H);
	const at = k - c0 * p.H;
	s.ptr = p.uses.map(() => 0);
	s.cyc = p.uses.map(() => c0);
	s.busy = p.uses.map(() => false);
	p.uses.forEach((u, r) => {
		if (!u.length) return;
		// state just before step `at` acts: taken since before `at` and not yet given back
		let next = u.findIndex((e) => e.acq >= at);
		if (next < 0) next = u.length;
		// the one before may still be in use, also when it comes over from the cycle before
		const prev = next > 0 ? next - 1 : u.length - 1;
		const rel = next > 0 ? u[prev].rel : u[prev].rel - p.H;
		const set = (i: number, c: number) => {
			s.ptr[r] = i;
			s.cyc[r] = c;
		};
		if (rel >= at && (next > 0 ? u[prev].acq < at : true)) {
			s.busy[r] = true;
			set(prev, next > 0 ? c0 : c0 - 1);
		} else if (next === u.length) set(0, c0 + 1);
		else set(next, c0);
	});
	s.tr = [];
	for (let i = 0; i < TRAINS; i++) {
		const t: Tr = { mode: 0, inst: -1, base: 0, q: 0, end: 0, door: 0, gate: 0, run: 0, book: -1, nextI: 0, nextC: c0, leftRow: -1, leftAt: 0 };
		s.tr.push(t);
		const list = p.byTrain[i];
		if (!list.length) continue;
		// next run to start at or after k
		let n = list.findIndex((id) => p.insts[id].nodes[0].arr >= at);
		if (n < 0) {
			n = 0;
			t.nextC = c0 + 1;
		}
		t.nextI = n;
		// the run before: still on the line?
		const pi = n > 0 ? n - 1 : list.length - 1;
		const base = (n > 0 ? t.nextC : t.nextC - 1) * p.H;
		const N = p.insts[list[pi]].nodes;
		if (base + N[0].arr >= k || base + N[N.length - 1].dep < k) continue;
		t.inst = list[pi];
		t.base = base;
		let q = 0;
		while (q < N.length - 1 && base + N[q].dep < k) q++;
		if (base + N[q].arr < k) {
			// stands at q (it leaves in step k or later)
			t.mode = 1;
			t.q = q;
			t.door = base + N[q].arr;
			t.gate = base + N[q].dep;
			t.run = 0;
		} else {
			t.mode = 2;
			t.q = q;
			t.end = base + N[q].arr;
			let h = q;
			while (!N[h].halt) h++;
			t.book = base + N[h].arr;
			s.booked.set(t.book, i);
			let a = q - 1;
			while (!N[a].halt) a--;
			t.run = Math.abs(N[q - 1].row - N[a].row);
			t.leftRow = N[a].row;
			t.leftAt = base + N[a].dep;
		}
	}
}

/**
 * The train that the hand would catch first if it pressed before step k: the one that is about to leave a station and
 * go on, or to run through one. -1 = no train runs.
 */
export function nextToLeave(s: Sim, p: Plan, k: number): number {
	let best = -1;
	let at = 1 << 28;
	for (const i of p.order) {
		const t = s.tr[i];
		if (!t || s.live.some((h) => h.train === i || h.train === -1)) continue;
		const list = p.byTrain[i];
		let e = 1 << 28;
		const N = t.mode ? p.insts[t.inst].nodes : null;
		if (N && t.mode === 1 && t.q < N.length - 1) e = Math.max(k, t.door + 1, t.base + N[t.q].dep);
		else if (N && t.mode === 2 && !N[t.q].halt) e = t.end;
		else if (N && t.mode === 2 && t.q < N.length - 1) e = Math.max(t.end + 1, t.base + N[t.q].dep);
		else if (list.length) e = t.nextC * p.H + p.insts[list[t.nextI]].nodes[0].dep; // its next run
		if (e < at && e >= k) {
			at = e;
			best = i;
		}
	}
	return best;
}
/** Set a hold in step k. */
export function press(s: Sim, p: Plan, train: number, n: number, k: number, until = -1): void {
	if (s.plan !== p || s.k !== k - 1) sync(s, p, k);
	const i = train === NEXT ? nextToLeave(s, p, k) : train;
	if (i === NEXT || (train === NEXT && i < 0)) return;
	s.live.push({ train: i, from: k, n, up: -1, caught: -1, end: -1, until });
}
export function letGo(h: Live, k: number): void {
	h.up = k;
	if (h.n === 0 && h.caught >= 0) h.end = Math.max(k, h.caught + SHORT);
}
/**
 * The Hold parameter: 0 = off, 1 = the train that leaves next, 2 .. 9 = train 1 .. 8, 10 = all. Call it before step k.
 * n > 0: the hold lasts that many steps, however long the parameter stays on. n = 0: as long as it stays on.
 */
export function knob(s: Sim, p: Plan, value: number, n: number, k: number): void {
	if (value === s.knob) return;
	for (const h of s.live) if (h.up < 0 && h.until < 0) letGo(h, k);
	s.knob = value;
	if (value > 0) press(s, p, value > TRAINS + 1 ? -1 : value === 1 ? NEXT : value - 2, n, k);
}

/** Play step k (call with k = last + 1, else it is put on plan first). Events go to `out`. */
export function advance(s: Sim, p: Plan, written: Hold[], pace: (train: number) => [number, number], k: number, out: (e: Ev) => void, oneVoice = false): void {
	if (s.plan !== p || s.k !== k - 1) sync(s, p, k);
	for (const h of written) if (h.from === k) press(s, p, h.train, 0, k, h.to);
	for (const h of s.live) if (h.until === k && h.up < 0) letGo(h, k);
	s.k = k;
	s.live = s.live.filter((h) => (h.end < 0 || h.end > k) && (h.caught >= 0 || k < h.from + 2 * p.L));
	const held = (i: number) => s.live.some((h) => (h.train < 0 || h.train === i) && k >= h.from && (h.end < 0 || k < h.end));
	/** the hold keeps it here */
	const caught = (i: number) => {
		for (const h of s.live)
			if ((h.train < 0 || h.train === i) && h.caught < 0) {
				h.caught = k;
				if (h.n > 0) h.end = k + h.n;
				else if (h.up >= 0) h.end = Math.max(h.up, k + SHORT);
			}
	};
	const trkRes = (n: { st: number; track: number }) => p.nSec + 2 * n.st + n.track;
	const key = (inst: number, c: number) => inst * 4096 + c;
	const skipOn = (r: number) => {
		const u = p.uses[r];
		for (let guard = 0; guard < 4096 && s.skip.size && s.skip.has(key(u[s.ptr[r]].inst, instCycle(r, s.ptr[r], s.cyc[r]))); guard++) next(r);
	};
	// a use that comes after the cycle's seam belongs to a run that started in the cycle before
	const instCycle = (r: number, i: number, c: number) => {
		const e = p.uses[r][i];
		const n = p.insts[e.inst].nodes[e.node];
		const real = r < p.nSec ? n.dep : e.node ? p.insts[e.inst].nodes[e.node - 1].dep : n.arr;
		return c - Math.floor(real / p.H);
	};
	const next = (r: number) => {
		if (++s.ptr[r] >= p.uses[r].length) {
			s.ptr[r] = 0;
			s.cyc[r]++;
		}
	};
	const may = (r: number, pos: number, inst: number, base: number) => {
		skipOn(r);
		return !s.busy[r] && s.ptr[r] === pos && instCycle(r, pos, s.cyc[r]) * p.H === base;
	};
	const release = (r: number) => {
		s.busy[r] = false;
		next(r);
	};
	const nodesOf = (t: Tr) => p.insts[t.inst].nodes;
	const freeStep = (from: number) => {
		let x = from;
		while (s.booked.has(x)) x++;
		return x;
	};
	const unbook = (t: Tr) => {
		if (t.book >= 0) s.booked.delete(t.book);
		t.book = -1;
	};
	const stand = (i: number, t: Tr, forced: boolean) => {
		t.mode = 1;
		if (forced) {
			unbook(t);
			t.door = freeStep(k);
			s.booked.set(t.door, i);
		} else t.door = k;
		t.book = -1;
		t.gate = -1;
	};
	/** section and far track open for it? */
	const open = (t: Tr) => {
		const N = nodesOf(t);
		const a = N[t.q];
		const b = N[t.q + 1];
		const sec = Math.min(a.st, b.st);
		return may(sec, p.secPos[t.inst][t.q], t.inst, t.base) && may(trkRes(b), p.trkPos[t.inst][t.q + 1], t.inst, t.base);
	};
	const enter = (i: number, t: Tr) => {
		const N = nodesOf(t);
		const a = N[t.q];
		const b = N[t.q + 1];
		s.busy[Math.min(a.st, b.st)] = true;
		s.busy[trkRes(b)] = true;
		release(trkRes(a));
		t.mode = 2;
		t.q++;
		t.end = k + runTime(t, t.q - 1, k);
	};
	/** steps for the section after node q, entered in step x: a late train makes up time */
	const runTime = (t: Tr, q: number, x: number) => {
		const N = nodesOf(t);
		const late = Math.max(0, x - t.base - N[q].dep);
		return Math.max(Math.abs(N[q + 1].row - N[q].row), N[q + 1].arr - N[q].dep - late);
	};
	const arrivalFrom = (t: Tr) => {
		const N = nodesOf(t);
		let x = k;
		for (let q = t.q; ; q++) {
			x += runTime(t, q, x);
			if (N[q + 1].halt) return x;
		}
	};
	// 1. trains reach the end of a section and free it
	const edge: number[] = [];
	for (const i of p.order) {
		const t = s.tr[i];
		if (t.mode !== 2 || t.end !== k) continue;
		const N = nodesOf(t);
		release(Math.min(N[t.q - 1].st, N[t.q].st));
		t.run += Math.abs(N[t.q].row - N[t.q - 1].row);
		edge.push(i);
	}
	// 2. planned stands, and trains stopped by hand
	for (const i of edge.slice()) {
		const t = s.tr[i];
		const halt = nodesOf(t)[t.q].halt;
		if (!halt && !held(i)) continue;
		if (!halt) caught(i);
		stand(i, t, !halt);
		edge.splice(edge.indexOf(i), 1);
	}
	// 3. moves, until nothing changes: one departure can free a track for the next train
	const done = new Set<number>();
	for (let again = true; again; ) {
		again = false;
		for (const i of p.order) {
			const t = s.tr[i];
			if (done.has(i)) continue;
			if (edge.indexOf(i) >= 0) {
				if (!open(t)) continue;
				enter(i, t);
				edge.splice(edge.indexOf(i), 1);
				done.add(i);
				again = true;
			} else if (t.mode === 1) {
				const N = nodesOf(t);
				const n = N[t.q];
				if (k < t.door + 1 || k < t.base + n.dep) continue;
				if (t.q === N.length - 1) {
					if (held(i)) {
						caught(i);
						continue;
					}
					release(trkRes(n));
					t.mode = 0;
					t.inst = -1;
					done.add(i);
					again = true;
					continue;
				}
				const a = arrivalFrom(t);
				if (s.booked.has(a) || !open(t)) continue;
				if (held(i)) {
					caught(i);
					continue;
				}
				t.leftRow = n.row;
				t.leftAt = k;
				t.run = 0;
				enter(i, t);
				t.book = a;
				s.booked.set(a, i);
				done.add(i);
				again = true;
			}
		}
		// new runs
		for (const i of p.order) {
			const t = s.tr[i];
			const list = p.byTrain[i];
			if (t.mode !== 0 || !list.length) continue;
			const id = list[t.nextI];
			const base = t.nextC * p.H;
			const due = base + p.insts[id].nodes[0].arr;
			const forth = () => {
				if (++t.nextI >= list.length) {
					t.nextI = 0;
					t.nextC++;
				}
			};
			if (k < due) continue;
			const rank = p.order.indexOf(i);
			if (k > due + p.L / 2 || s.sick > 3 * p.L || (s.sick > 2 * p.L && rank * 2 >= p.order.length)) {
				// too late to run at all: its place in every queue is given up
				s.skip.add(key(id, t.nextC));
				s.cancelled++;
				forth();
				again = true;
				continue;
			}
			if (s.booked.has(k)) continue; // a held train still appears at its first station
			const r = trkRes(p.insts[id].nodes[0]);
			if (!may(r, p.trkPos[id][0], id, base)) continue;
			s.busy[r] = true;
			t.inst = id;
			t.base = base;
			t.q = 0;
			t.run = 0;
			stand(i, t, false);
			s.booked.set(k, i);
			forth();
			done.add(i);
			again = true;
		}
	}
	// 4. no way on: a train that should run through has to stand
	for (const i of edge) stand(i, s.tr[i], true);
	// 5. notes
	let off = s.live.some((h) => h.caught >= 0);
	for (let i = 0; i < TRAINS; i++) {
		const t = s.tr[i];
		if (t.mode === 1) off ||= t.door > t.base + nodesOf(t)[t.q].arr || k >= t.base + nodesOf(t)[t.q].dep;
		else if (t.mode === 2) off ||= t.end > t.base + nodesOf(t)[t.q].arr;
		else if (p.byTrain[i].length) off ||= k >= t.nextC * p.H + p.insts[p.byTrain[i][t.nextI]].nodes[0].arr;
	}
	for (let i = 0; i < TRAINS; i++) if (s.tr[i].mode === 1 && s.tr[i].door === k) s.last = i;
	for (let i = 0; i < TRAINS; i++) {
		const t = s.tr[i];
		if (t.mode !== 1 || k < t.door) continue;
		const n = nodesOf(t)[t.q];
		const planned = t.base + n.dep;
		const [pc, cars] = pace(i);
		if (k === t.door) {
			let len = Math.max(1, n.halt ? planned - k : 1);
			// one voice: the note ends with the next arrival. In trouble that step is not known, so the note goes on step by step.
			if (oneVoice) len = off ? 1 : Math.min(len, toNext(p, k));
			t.gate = k + len;
			out({ step: k, train: i, row: n.row, len, tie: false, run: t.run, late: Math.max(0, k - (t.base + n.arr)), pace: pc, cars });
		} else if (k >= t.gate && (!oneVoice || (s.last === i && k === t.gate))) {
			t.gate = k + 1;
			out({ step: k, train: i, row: n.row, len: 1, tie: true, run: t.run, late: Math.max(0, k + 1 - planned), pace: pc, cars });
		}
	}
	s.booked.delete(k);
	// 6. on plan again?
	if (!off) s.sick = 0;
	else if (!s.live.some((h) => h.caught >= 0 && (h.end < 0 || k < h.end))) s.sick++;
	// old bookings can stay behind when a train was stopped on the way
	if (s.booked.size > 2 * TRAINS) for (const x of [...s.booked.keys()]) if (x < k) s.booked.delete(x);
}

/** Where the train is at time x (steps, not whole): row, and whether it stands. null = not on the line. */
export function where(s: Sim, i: number, x: number): { row: number; stands: boolean } | null {
	const t = s.tr[i];
	if (!t || t.mode === 0) return null;
	const N = s.plan!.insts[t.inst].nodes;
	if (t.mode === 1) return { row: N[t.q].row, stands: true };
	const a = N[t.q - 1].row;
	const b = N[t.q].row;
	const len = N[t.q].arr - N[t.q - 1].dep;
	const f = Math.min(1, Math.max(0, 1 - (t.end - x) / len));
	return { row: a + (b - a) * f, stands: false };
}
