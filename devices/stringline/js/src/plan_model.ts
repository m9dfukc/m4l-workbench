// plan_model: ported unchanged from the prototype (devices/hocket/proto/stringline/plan.ts).
// The dispatcher. Fits the trains into the single-track line, one after another, in the order of their rank.
//
// Time is counted in grid steps on a cylinder of H steps (1, 2 or 4 parts of L steps). Places are rows (0 = lowest).
// A row with 1 or 2 tracks is a station; a row without a track is open line. Between two neighbouring stations
// lies one section. Resources: every section and every station track holds one train at a time.
// A train takes a section together with a track at its far end ("the route is set"), so it can always get in.
// Each train takes the earliest way to its last station that the trains above it leave open; it runs as soon as it
// can and waits where it must. It only ever gives way to trains above it, so an edit never moves a higher train.

export const ROWS = 8;
export const TRAINS = 8;
export const PARTS = 4;

/** Train i has the number i + 1. Even numbers run up, odd numbers run down. */
export const isUp = (i: number) => i % 2 === 1;

export interface Train {
	/** step of the loop in which it appears at its first station */
	start: number;
	from: number;
	to: number;
	/** steps per row, 1 (fast) .. 4 (slow) */
	pace: number;
	/** 1 .. 4: number of axles heard in the attack */
	cars: number;
	/** bit d set = runs in part d of the form; 0 = off */
	parts: number;
	/** per row: 0 = run through, n = stand at least n steps */
	stops: number[];
}
export interface Station {
	/** scale degree */
	deg: number;
	/** 0 = no station, 1 = one track (no passing), 2 = passing loop */
	tracks: number;
}
export interface Node {
	/** index in Plan.st */
	st: number;
	row: number;
	track: number;
	/** steps counted on from part 0; may run past H */
	arr: number;
	dep: number;
	/** stands here (else it runs through: arr = dep) */
	halt: boolean;
	/** the stop is in the train's own list (else: only there to let another train pass) */
	own: boolean;
	/** shortest stand */
	min: number;
	/** rows run since the last stand, 0 at the first station */
	run: number;
	/** why it stood longer than `min`: train index, or -1 */
	waitFor: number;
	/** "section" = the next section is taken, "later" = one further on, "track", "slot" (arrival step taken), "ahead" or "" */
	why: string;
}
export interface Inst {
	id: number;
	train: number;
	part: number;
	/** steps later than asked for */
	shift: number;
	/** did not reach its last station */
	cut: boolean;
	nodes: Node[];
}
export interface Use {
	inst: number;
	node: number;
	/** taken in step acq, free again in step rel (half open), 0 <= acq < H */
	acq: number;
	rel: number;
}
export interface Plan {
	L: number;
	/** different parts of the form: 1, 2 or 4 */
	parts: number;
	H: number;
	/** open rows, ascending */
	st: number[];
	nSec: number;
	insts: Inst[];
	/** per train: its runs in the order of their start */
	byTrain: number[][];
	/** per resource (sections first, then 2 tracks per station): planned order */
	uses: Use[][];
	/** per run and node: position in the order of the section it enters at this node, and of the track it uses here */
	secPos: number[][];
	trkPos: number[][];
	/** runs that found no way at all: [train, part] */
	lost: [number, number][];
	order: number[];
	/** arrival steps of the cycle, sorted: at most one per step */
	arrivals: number[];
}

/** Steps from step k (an arrival or any other step) to the next planned arrival after it. */
export function toNext(p: Plan, k: number): number {
	const a = ((k % p.H) + p.H) % p.H;
	for (const q of p.arrivals) if (q > a) return q - a;
	return p.arrivals.length ? p.arrivals[0] + p.H - a : p.H;
}

const periodOf = (trains: Train[]): number => {
	for (const p of [1, 2]) {
		let same = true;
		for (const t of trains) for (let d = 0; d < PARTS; d++) if (((t.parts >> d) & 1) !== ((t.parts >> (d % p)) & 1)) same = false;
		if (same) return p;
	}
	return PARTS;
};

export interface PlanInput {
	trains: Train[];
	order: number[];
	stations: Station[];
	L: number;
}

/** Stations a train calls at or passes, in running order; [] when there are fewer than two. */
export function routeOf(t: Train, up: boolean, st: number[]): number[] {
	const lo = Math.min(t.from, t.to);
	const hi = Math.max(t.from, t.to);
	const r: number[] = [];
	for (let i = 0; i < st.length; i++) if (st[i] >= lo && st[i] <= hi) r.push(i);
	if (!up) r.reverse();
	return r.length < 2 ? [] : r;
}

export function makePlan(inp: PlanInput): Plan {
	const { trains, order, stations, L } = inp;
	const parts = periodOf(trains);
	const H = parts * L;
	const st: number[] = [];
	for (let r = 0; r < ROWS; r++) if (stations[r].tracks > 0) st.push(r);
	const nSec = Math.max(0, st.length - 1);
	const tracks = st.map((r) => stations[r].tracks);
	const grid = () => new Int16Array(H).fill(-1);
	const secOcc = Array.from({ length: nSec }, grid);
	const trkOcc = st.map(() => [grid(), grid()]);
	const slot = grid();
	const voice = Array.from({ length: TRAINS }, grid);
	const w = (t: number) => ((t % H) + H) % H;
	const free = (a: Int16Array, t0: number, t1: number) => {
		for (let t = t0; t < t1; t++) if (a[w(t)] >= 0) return false;
		return true;
	};
	const fill = (a: Int16Array, t0: number, t1: number, id: number) => {
		for (let t = t0; t < t1; t++) a[w(t)] = id;
	};
	const insts: Inst[] = [];
	const lost: [number, number][] = [];

	for (const ti of order) {
		const tr = trains[ti];
		const up = isUp(ti);
		const route = routeOf(tr, up, st);
		for (let part = 0; part < parts; part++) {
			if (!((tr.parts >> part) & 1)) continue;
			const id = insts.length;
			let done: Inst | null = null;
			const base = part * L + (tr.start % L);
			for (let shift = 0; route.length && !done && shift < L / 2; shift++) {
				const t0 = base + shift;
				const min0 = Math.max(1, tr.stops[st[route[0]]]);
				if (slot[w(t0)] >= 0 || !free(voice[ti], t0, t0 + min0)) continue;
				for (let n = route.length - 1; n >= 1 && !done; n--) {
					const nodes = solve(ti, route.slice(0, n + 1), t0, min0);
					if (nodes) done = { id, train: ti, part, shift, cut: n < route.length - 1, nodes };
				}
			}
			if (!done) {
				lost.push([ti, part]);
				continue;
			}
			insts.push(done);
			const N = done.nodes;
			fill(voice[ti], N[0].arr, N[N.length - 1].dep, id);
			for (let q = 0; q < N.length; q++) {
				const acq = q ? N[q - 1].dep : N[q].arr;
				fill(trkOcc[N[q].st][N[q].track], acq, N[q].dep, id);
				if (q + 1 < N.length) fill(secOcc[Math.min(N[q].st, N[q + 1].st)], N[q].dep, N[q + 1].arr, id);
				if (N[q].halt) slot[w(N[q].arr)] = id;
			}
		}
	}

	/** Earliest way along `route`, standing at its first station from t0 on. */
	function solve(ti: number, route: number[], t0: number, min0: number): Node[] | null {
		const tr = trains[ti];
		const n = route.length - 1;
		const last = t0 + L - 1; // the next run starts after this
		const W = L + 2;
		const memo = new Int32Array(n * W * 2).fill(-1);
		const INF = 1 << 28;
		const own = route.map((s, i) => i === 0 || i === n || tr.stops[st[s]] > 0);
		const min = route.map((s, i) => (own[i] ? Math.max(1, tr.stops[st[s]]) : 1));
		const sec = route.slice(0, n).map((s, i) => Math.min(s, route[i + 1]));
		const len = route.slice(0, n).map((s, i) => Math.abs(st[route[i + 1]] - st[s]) * tr.pace);
		const V = voice[ti];
		/** can it run from i (leaving at t) to k without a stand? returns the arrival or -1 */
		const run = (i: number, k: number, t: number): number => {
			let tt = t;
			for (let m = i; m < k; m++) {
				const e = tt + len[m];
				if (e > last || !free(secOcc[sec[m]], tt, e)) return -1;
				if (m + 1 < k && freeTrack(route[m + 1], tt, e) < 0) return -1;
				tt = e;
			}
			return slot[w(tt)] < 0 ? tt : -1;
		};
		const freeTrack = (s: number, a: number, b: number): number => {
			for (let j = 0; j < tracks[s]; j++) if (free(trkOcc[s][j], a, b)) return j;
			return -1;
		};
		const nextOwn = (i: number) => {
			let k = i + 1;
			while (!own[k]) k++;
			return k;
		};
		/** cost of going from i at t to k, standing there on track j */
		const goCost = (i: number, k: number, t: number, j: number): number => {
			const a = run(i, k, t);
			if (a < 0) return INF;
			const enter = a - len[k - 1];
			if (j >= tracks[route[k]] || !free(trkOcc[route[k]][j], enter, a + min[k]) || a + min[k] > last || !free(V, t, a + min[k])) return INF;
			const extra = own[k] ? 0 : 1;
			if (k === n) return a * 64 + extra;
			const c = ctg(k, a + min[k], j);
			return c >= INF ? INF : c + extra;
		};
		/** best cost from standing at i, ready to leave at t, on track j */
		const ctg = (i: number, t: number, j: number): number => {
			if (t > last) return INF;
			const key = (i * W + (t - t0)) * 2 + j;
			if (memo[key] >= 0) return memo[key];
			let best = INF;
			for (let k = nextOwn(i); k > i; k--) for (let g = 0; g < 2; g++) best = Math.min(best, goCost(i, k, t, g));
			if (trkOcc[route[i]][j][w(t)] < 0 && V[w(t)] < 0) best = Math.min(best, ctg(i, t + 1, j));
			return (memo[key] = best);
		};
		for (let j0 = 0; j0 < tracks[route[0]]; j0++) {
			if (!free(trkOcc[route[0]][j0], t0, t0 + min0)) continue;
			const want = ctg(0, t0 + min0, j0);
			if (want >= INF) continue;
			const mk = (i: number, track: number, arr: number, dep: number, halt: boolean, run: number): Node => ({ st: route[i], row: st[route[i]], track, arr, dep, halt, own: own[i], min: min[i], run, waitFor: -1, why: "" });
			const nodes = [mk(0, j0, t0, 0, true, 0)];
			let i = 0;
			let t = t0 + min0;
			let j = j0;
			let cost = want;
			for (;;) {
				let k = nextOwn(i);
				let g = 0;
				let hit = -1;
				for (; k > i && hit < 0; k--)
					for (g = 0; g < 2; g++)
						if (goCost(i, k, t, g) === cost) {
							hit = k;
							break;
						}
				if (hit < 0) {
					note(nodes[nodes.length - 1], i, t);
					t++;
					continue;
				}
				nodes[nodes.length - 1].dep = t;
				let tt = t;
				for (let m = i; m < hit; m++) {
					const e = tt + len[m];
					const s = route[m + 1];
					const far = Math.abs(st[s] - st[route[i]]);
					if (m + 1 < hit) nodes.push(mk(m + 1, freeTrack(s, tt, e), e, e, false, far));
					else nodes.push(mk(m + 1, g, e, e + min[m + 1], true, far));
					tt = e;
				}
				cost -= own[hit] ? 0 : 1;
				i = hit;
				j = g;
				t = tt + min[hit];
				if (i === n) return nodes;
			}
			/** remember who was in the way (the last reason counts: that one sets the departure) */
			function note(nd: Node, i0: number, at: number): void {
				const k = nextOwn(i0);
				let tt = at;
				const set = (id: number, why: string) => {
					nd.waitFor = id >= 0 ? insts[id].train : -1;
					nd.why = why;
				};
				const first = (a: Int16Array, x: number, y: number) => {
					for (let q = x; q < y; q++) if (a[w(q)] >= 0) return a[w(q)];
					return -1;
				};
				for (let m = i0; m < k; m++) {
					const e = tt + len[m];
					const o = first(secOcc[sec[m]], tt, e);
					if (o >= 0) return set(o, m === i0 ? "section" : "later");
					const s = route[m + 1];
					if (freeTrack(s, tt, e + (m + 1 === k ? min[k] : 0)) < 0) return set(first(trkOcc[s][0], tt, e + min[m + 1]), "track");
					tt = e;
				}
				if (slot[w(tt)] >= 0) return set(slot[w(tt)], "slot");
				set(-1, "ahead");
			}
		}
		return null;
	}

	// every run starts inside the cycle
	for (const it of insts) {
		const o = Math.floor(it.nodes[0].arr / H) * H;
		if (o) for (const n of it.nodes) {
			n.arr -= o;
			n.dep -= o;
		}
	}
	// planned order per resource
	const uses: Use[][] = Array.from({ length: nSec + 2 * st.length }, () => []);
	for (const it of insts)
		for (let q = 0; q < it.nodes.length; q++) {
			const a = it.nodes[q];
			const b = it.nodes[q + 1];
			const acq = q ? it.nodes[q - 1].dep : a.arr;
			const put = (r: number, x: number, y: number) => uses[r].push({ inst: it.id, node: q, acq: w(x), rel: w(x) + (y - x) });
			put(nSec + 2 * a.st + a.track, acq, a.dep);
			if (b) put(Math.min(a.st, b.st), a.dep, b.arr);
		}
	const secPos = insts.map((it) => it.nodes.map(() => -1));
	const trkPos = insts.map((it) => it.nodes.map(() => -1));
	uses.forEach((u, r) => {
		u.sort((a, b) => a.acq - b.acq);
		u.forEach((e, i) => ((r < nSec ? secPos : trkPos)[e.inst][e.node] = i));
	});
	const byTrain = Array.from({ length: TRAINS }, (_, ti) => insts.filter((it) => it.train === ti).sort((a, b) => a.nodes[0].arr - b.nodes[0].arr).map((it) => it.id));
	const arrivals = insts.flatMap((it) => it.nodes.filter((n) => n.halt).map((n) => w(n.arr))).sort((a, b) => a - b);
	return { L, parts, H, st, nSec, insts, byTrain, uses, secPos, trkPos, lost, order: order.slice(), arrivals };
}

/** Independent test of the rules: no section or track with two trains, one arrival per step. Returns the faults. */
export function faults(p: Plan): string[] {
	const bad: string[] = [];
	const w = (t: number) => ((t % p.H) + p.H) % p.H;
	const claim = (name: string) => {
		const m = new Map<number, number>();
		return (t0: number, t1: number, id: number) => {
			for (let t = t0; t < t1; t++) {
				if (m.has(w(t))) bad.push(`${name} at step ${w(t)}: runs ${m.get(w(t))} and ${id}`);
				m.set(w(t), id);
			}
		};
	};
	const sec = Array.from({ length: p.nSec }, (_, i) => claim("section " + i));
	const trk = p.st.flatMap((_, i) => [claim(`station ${i} track 0`), claim(`station ${i} track 1`)]);
	const voice = Array.from({ length: TRAINS }, (_, i) => claim("train " + (i + 1)));
	const slot = claim("arrivals");
	for (const it of p.insts) {
		const N = it.nodes;
		voice[it.train](N[0].arr, N[N.length - 1].dep, it.id);
		N.forEach((n, q) => {
			if (n.halt) slot(n.arr, n.arr + 1, it.id);
			if (n.halt && n.dep - n.arr < n.min) bad.push(`run ${it.id} stands too short`);
			trk[2 * n.st + n.track](q ? N[q - 1].dep : n.arr, n.dep, it.id);
			const b = N[q + 1];
			if (b) sec[Math.min(n.st, b.st)](n.dep, b.arr, it.id);
		});
	}
	return bad;
}
