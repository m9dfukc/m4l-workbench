// Interlace: six threads, plaited. Where two threads cross, the one on top sings, the other one rests.
//
// Rows 0 (low) .. 5 (high) hold one thread each. A knot sits at (step k, gap g) and swaps the threads of rows g and g + 1.
// THE RULE: the thread that comes from the even row goes over. Every knot moves a thread by one row, so a thread comes
// from an even row, then from an odd one, then from an even one: it goes over, under, over, under, whatever is drawn.
// At every knot exactly one of the two comes from an even row: exactly one sings. Nothing can break this.
import type { Check, Note } from "../frame/types.ts";

export const ROWS = 6;
export const GAPS = 5;
/** steps in the longest line */
export const MAXSTEPS = 32;
/** loops in the form */
export const PARTS = 4;
/** choices of the parameter Steps */
export const STEPS = [12, 16, 20, 24, 28, 32];

/** [step 0 .. steps-2, gap 0..4]. The last step of a line is the seam: all threads run straight there. */
export type Knot = [number, number];
/** one loop of the form. pat: 0 = A, 1 = B, 2 = not used. side: bit 0 = upside down, bit 1 = backwards. shift: scale degrees */
export interface Part {
	pat: number;
	side: number;
	shift: number;
}
export interface State {
	/** the two drawn patterns, A and B */
	knots: [Knot[], Knot[]];
	/** thread (0 = thickest .. 5 = thinnest) on each row at the start of the song */
	order: number[];
	/** scale degree of each gap */
	tune: number[];
	/** always PARTS entries; the form ends before the first unused one */
	form: Part[];
}
export interface Event {
	/** step inside its line */
	k: number;
	gap: number;
	over: number;
	under: number;
	/** steps the singer has rested: from its last dive to this knot */
	rest: number;
	/** steps until the singer dives under the next thread */
	run: number;
	/** sung length in steps */
	sung: number;
	/** a real handover: the thread that dives here sang right up to this knot */
	hand: boolean;
	vel: number;
	shift: number;
	line: number;
}
export interface Compiled {
	/** steps in a line */
	steps: number;
	/** lines of the form */
	n: number;
	/** pattern of each line of the period */
	pats: number[];
	/** lines until everything repeats: every thread is home and the form starts again */
	period: number;
	/** thread on each row at the start of each line, starts[line][row]; one entry more than period */
	starts: number[][];
	/** side of each line of the period */
	sides: number[];
	shifts: number[];
	/** knots of each line as seen on its side, sorted by step, then gap */
	lines: Event[][];
	/** events by step of the period */
	at: Event[][];
	tune: number[];
	octave: number[];
	on: boolean[];
	/** every note ends when the next one starts */
	one: boolean;
}

// ---------------------------------------------------------------------------------------------- geometry of the cloth
/** Turn the cloth over. The back of the cloth follows the same rule, so every side may follow every other side. */
export const turned = (n: Knot, side: number, steps: number): Knot => [side & 2 ? steps - 2 - n[0] : n[0], side & 1 ? GAPS - 1 - n[1] : n[1]];
export const turnAll = (kn: Knot[], side: number, steps: number): Knot[] => sorted(kn.map((n) => turned(n, side, steps)));
export const sorted = (kn: Knot[]): Knot[] => kn.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
/** Two knots need room: if they share a row they must be two steps apart (a thread needs two steps for one row). */
export const clash = (a: Knot, b: Knot): boolean => Math.abs(a[1] - b[1]) <= 1 && Math.abs(a[0] - b[0]) < 2;
export const inLine = (n: Knot, steps: number): boolean => n[0] >= 0 && n[0] <= steps - 2;
export function valid(kn: Knot[], steps: number): boolean {
	for (let i = 0; i < kn.length; i++) {
		const [k, g] = kn[i];
		if (!(Number.isInteger(k) && inLine(kn[i], steps) && Number.isInteger(g) && g >= 0 && g < GAPS)) return false;
		for (let j = 0; j < i; j++) if (clash(kn[i], kn[j])) return false;
	}
	return true;
}
/** the knot drawn at or next to a site (a knot is two steps wide) */
export function knotAt(kn: Knot[], k: number, g: number): number {
	let best = -1;
	let d = 1.51;
	for (let i = 0; i < kn.length; i++)
		if (kn[i][1] === g && Math.abs(kn[i][0] - k) < d) {
			d = Math.abs(kn[i][0] - k);
			best = i;
		}
	return best;
}

// ------------------------------------------------------------------------------------------------------------ gestures
/**
 * Edit the cloth as it is seen on one side: turn, change, turn back. Knots behind the end of a short line are kept as
 * long as nothing is in their way.
 */
export function editOn(knots: Knot[], side: number, steps: number, fn: (kn: Knot[]) => Knot[]): Knot[] {
	const seen = turnAll(knots.filter((n) => inLine(n, steps)), side, steps);
	const out = turnAll(fn(seen), side, steps);
	return sorted([...out, ...knots.filter((n) => !inLine(n, steps) && !out.some((o) => clash(o, n)))]);
}
/** Where a new knot would land: at step k, or one step beside it, or nowhere (-1) when there is no room. */
export function room(kn: Knot[], k: number, g: number, steps: number): number {
	for (const d of [0, 1, -1]) {
		const n: Knot = [k + d, g];
		if (inLine(n, steps) && !kn.some((o) => clash(o, n))) return n[0];
	}
	return -1;
}
/** Tie a knot where there is room. Nothing else is ever untied by this. */
export function put(kn: Knot[], k: number, g: number, steps: number): Knot[] {
	const at = room(kn, k, g, steps);
	return at < 0 ? kn : sorted([...kn, [at, g] as Knot]);
}
/** Click: untie the knot at this place, or tie one. */
export function toggle(kn: Knot[], k: number, g: number, steps: number): Knot[] {
	const i = knotAt(kn, k, g);
	return i >= 0 ? kn.filter((_, j) => j !== i) : put(kn, k, g, steps);
}
/** Drag a knot sideways: it goes to the free place nearest to step k. */
export function slide(kn: Knot[], i: number, k: number, steps: number): Knot[] {
	const rest = kn.filter((_, j) => j !== i);
	const g = kn[i][1];
	for (let d = 0; d <= steps; d++)
		for (const s of [k - d, k + d]) {
			const n: Knot = [s, g];
			if (inLine(n, steps) && !rest.some((o) => clash(o, n))) return sorted([...rest, n]);
		}
	return kn;
}
/**
 * Pull the thread that lies on `row` at step `from` along a drawn path: path = the steps at which it is to change to the next row,
 * dir = +1 (up) or -1 (down). Whatever is in the way is untied, so the thread really goes where the hand went.
 */
export function pull(kn: Knot[], row: number, from: number, path: { k: number; dir: number }[], steps: number): Knot[] {
	const add: Knot[] = [];
	let r = row;
	let last = from;
	const stays: { row: number; a: number; b: number }[] = [];
	for (const p of path) {
		const g = p.dir > 0 ? r : r - 1;
		if (g < 0 || g >= GAPS) continue;
		const k = Math.max(p.k, add.length ? last + 2 : from, 0);
		if (k > steps - 2) break;
		stays.push({ row: r, a: last, b: k });
		add.push([k, g]);
		r += p.dir;
		last = k;
	}
	if (!add.length) return kn;
	const free = (o: Knot) =>
		!add.some((n) => clash(n, o)) &&
		// nothing else may move the pulled thread between its own knots
		!stays.some((s) => (o[1] === s.row || o[1] === s.row - 1) && o[0] > s.a && o[0] < s.b);
	return sorted([...kn.filter(free), ...add]);
}
/** Roll the cloth in time by n steps; amounts that would put a knot on the seam are skipped (in the direction of n). */
export function roll(kn: Knot[], n: number, steps: number): Knot[] {
	if (n === 0) return kn;
	const dir = n < 0 ? -1 : 1;
	for (let i = 0; i < steps; i++) {
		const m = n + dir * i;
		const out = sorted(kn.map(([k, g]): Knot => [(((k + m) % steps) + steps) % steps, g]));
		if (valid(out, steps)) return out;
	}
	return kn;
}
/** Exchange two threads everywhere. */
export const swapThreads = (order: number[], a: number, b: number): number[] => order.map((t) => (t === a ? b : t === b ? a : t));
/** Knots from five lists of steps, low gap first. */
export const lay = (...gaps: number[][]): Knot[] => sorted(gaps.flatMap((ks, g) => ks.map((k): Knot => [k, g])));

// ---------------------------------------------------------------------------------------------------------- the rhythm
/** Octave of each thread: thick = low, thin = high. */
export function octaves(spread: number, octave: number): number[] {
	return Array.from({ length: ROWS }, (_, t) => Math.floor((t * (spread + 1)) / ROWS) - Math.floor(spread / 2) + octave);
}
export const RATES = [1, 1 / 2, 1 / 3, 1 / 4, 1 / 6, 1 / 8];
/** choices of the parameter Ring: longest note in steps, 0 = until the knot where the thread dives */
export const RINGS = [1, 2, 3, 4, 6, 8, 16, 0];

/** loops in the form: up to the first unused one, at least 1 */
export function formLength(s: State): number {
	let n = 1;
	while (n < PARTS && s.form[n].pat < 2) n++;
	return n;
}
export function compileCloth(s: State, p: Record<string, number>): Compiled {
	const n = formLength(s);
	const steps = STEPS[p.steps];
	const base = Array.from({ length: n }, (_, j) => turnAll(s.knots[s.form[j].pat & 1].filter((q) => inLine(q, steps)), s.form[j].side, steps));
	// all knots of the form on one endless time line, per row: where are the neighbours of a knot?
	const rowT: number[][] = Array.from({ length: ROWS }, () => []);
	base.forEach((kn, j) => {
		for (const [k, g] of kn) {
			rowT[g].push(j * steps + k);
			rowT[g + 1].push(j * steps + k);
		}
	});
	const total = n * steps;
	const near = (row: number, t: number, dir: number): number => {
		const a = rowT[row];
		let best = total;
		for (const u of a) {
			const d = (((dir * (u - t)) % total) + total) % total;
			if (d > 0 && d < best) best = d;
		}
		return best;
	};
	const cap = RINGS[p.ring] || total;
	const one = p.one > 0.5;
	/** steps from t to the next knot anywhere */
	const nextAny = (t: number): number => {
		let best = total;
		for (const a of rowT) for (const u of a) {
			const d = (((u - t) % total) + total) % total;
			if (d > 0 && d < best) best = d;
		}
		return best;
	};
	const geo = base.map((kn, j) =>
		kn.map(([k, g]) => {
			const t = j * steps + k;
			const even = g % 2 === 0 ? g : g + 1; // the singer comes from here
			const odd = g % 2 === 0 ? g + 1 : g; // and lands here
			const rest = near(even, t, -1);
			const run = near(odd, t, 1);
			const sung = Math.min(run, cap, one ? nextAny(t) : total);
			const acc = Math.min(1, Math.max(0, (rest - 2) / 8));
			return { k, g, rest, run, sung, vel: 1 - p.accent * 0.72 * (1 - acc) };
		}),
	);
	const starts: number[][] = [s.order.slice()];
	const lines: Event[][] = [];
	const sides: number[] = [];
	const shifts: number[] = [];
	const pats: number[] = [];
	let cur = s.order.slice();
	for (let L = 0; L < PARTS * 60; L++) {
		const j = L % n;
		const ev: Event[] = [];
		for (const q of geo[j]) {
			const lo = cur[q.g];
			const hi = cur[q.g + 1];
			const up = q.g % 2 === 0; // the thread of the lower row comes from an even row
			ev.push({ k: q.k, gap: q.g, over: up ? lo : hi, under: up ? hi : lo, rest: q.rest, run: q.run, sung: q.sung, hand: false, vel: q.vel, shift: s.form[j].shift, line: L });
			cur[q.g] = hi;
			cur[q.g + 1] = lo;
		}
		lines.push(ev);
		sides.push(s.form[j].side);
		shifts.push(s.form[j].shift);
		pats.push(s.form[j].pat & 1);
		starts.push(cur.slice());
		if (j === n - 1 && cur.every((v, r) => v === s.order[r])) break;
	}
	const period = lines.length;
	const at: Event[][] = Array.from({ length: period * steps }, () => []);
	lines.forEach((ev, L) => ev.forEach((e) => at[L * steps + e.k].push(e)));
	// real handovers: the thread below is in, and sang right up to this knot
	const on = Array.from({ length: ROWS }, (_, v) => p["on" + v] > 0.5);
	const end: number[] = new Array(ROWS).fill(-1);
	for (let round = 0; round < 2; round++)
		for (const ev of lines)
			for (const e of ev) {
				const t = (round * period + e.line) * steps + e.k;
				e.hand = on[e.over] && on[e.under] && Math.abs(end[e.under] - t) < 1e-9;
				end[e.over] = t + e.sung;
			}
	return { steps, n, pats, period, starts, sides, shifts, lines, at, tune: s.tune.slice(), octave: octaves(p.spread, p.octave), on, one };
}

/** The rule, counted on one whole period. */
export function checkCloth(notes: Note[], c: Compiled): Check[] {
	const all = c.lines.flat();
	const state: number[] = new Array(ROWS).fill(0); // +1 went over last, -1 went under last
	let alt = 0;
	let pair = 0;
	for (let turn = 0; turn < 2; turn++)
		for (const e of all) {
			if (e.over === e.under) pair++;
			if (state[e.over] === 1) alt++;
			if (state[e.under] === -1) alt++;
			state[e.over] = 1;
			state[e.under] = -1;
		}
	let twice = 0;
	if (c.on.every((v) => v)) {
		const perStep = c.at.filter((a) => a.length);
		for (let i = 0; i < perStep.length; i++) {
			const nx = perStep[(i + 1) % perStep.length];
			if (perStep.length > 1) for (const a of perStep[i]) if (nx.some((b) => b.over === a.over)) twice++;
		}
	}
	let late = 0;
	const lens = all.filter((e) => e.sung > e.run + 1e-9).length;
	const byVoice: Note[][] = Array.from({ length: ROWS }, () => []);
	for (const n of notes) byVoice[n.voice].push(n);
	for (const v of byVoice) for (let i = 1; i < v.length; i++) if (v[i].beat < v[i - 1].beat + v[i - 1].len - 1e-6) late++;
	let over = 0;
	if (c.one) {
		const s = notes.slice().sort((a, b) => a.beat - b.beat);
		for (let i = 1; i < s.length; i++) if (s[i].beat > s[i - 1].beat + 1e-9 && s[i - 1].beat + s[i - 1].len > s[i].beat + 1e-6) over++;
	}
	const home = c.starts[c.period].every((v, r) => v === c.starts[0][r]);
	return [
		{ rule: "one sings, one rests", ok: pair === 0 && notes.length <= all.length, detail: `${all.length} knots, ${notes.length} notes` },
		{ rule: "over, under, over, under", ok: alt === 0, detail: `${alt} breaks on ${ROWS} threads in ${c.period} lines` },
		{ rule: "no thread sings twice in a row", ok: twice === 0, detail: `${twice} repeats` },
		{ rule: "a diving thread is silent", ok: lens === 0 && late === 0, detail: `${lens + late} notes too long` },
		{ rule: "one voice: a note ends when the next one starts", ok: over === 0, detail: c.one ? `${over} overlaps` : "off" },
		{ rule: "all threads come home", ok: home, detail: `after ${c.period} lines` },
	];
}
