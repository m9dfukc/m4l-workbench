// Lasso: a point walks round a closed loop on a field of lines. Each line it crosses moves that line's voice one rung.
import type { Check, Core, Ctx, Host, Note } from "../frame/types.ts";
import { BASE_MIDI } from "../frame/util.ts";
import { chord, crossings, DIRS, family, FH, FW, heightOf, length, match, prune, quantise, resample, spline, steep, VOICES, type Crossing, type Family, type Pt } from "./geom.ts";
import { N } from "./loops.ts";
import { SCENES } from "./scenes.ts";

export const ROLES = ["Step", "Skip", "Fifth"];
export const ANSWERS = ["None", "Flip", "Back", "Turn"];
export const LAPS = [0, 1, 2, 3, 4, 6, 8];
/** pixels of rope per bar when Lap is Auto */
export const PACE = 185;
export const MAX_PINS = 4;
/** so many pixels of the loop always stay inside the field */
export const KEEP_IN = 24;
/** a line of this length rings longest, px */
const LONGLINE = 440;
/** drawn and walked points per stored point: a smooth curve through the stored points */
export const FINE = 3;

export interface Fam {
	/** index into DIRS */
	dir: number;
	/** odd whole pixels between two lines */
	pitch: number;
	/** whole pixels the lines are moved */
	shift: number;
	/** 0 Step, 1 Skip, 2 Fifth */
	role: number;
	/** note in the middle of the field, semitones above the root in the octave of C2 */
	home: number;
	on: boolean;
	/** the cell in which the voice has its home note */
	zero: number;
}
/** a note changed by hand: other step, or silent */
export interface Mark {
	d?: number;
	off?: boolean;
}
export interface State {
	/** the loop; its first point is the start and hangs on the pin */
	rope: Pt[];
	/** where the start hangs, one place after another */
	pins: Pt[];
	fam: Fam[];
	/** notes changed by hand, by crossing: "voice.line.direction.nth" */
	marks: Record<string, Mark>;
}
export interface Ev {
	/** step in the round; -1 = passes without a note (outside, or no free beat in the rhythm) */
	step: number;
	/** crossing of part A that gives this note its beat ("" = none) */
	key: string;
	/** silenced by hand */
	off: boolean;
	/** moved or silenced by hand */
	hand: boolean;
	/** can be heard */
	on: boolean;
	x: number;
	y: number;
	voice: number;
	degree: number;
	midi: number;
	dir: number;
	h: number;
	/** index of the line that was crossed */
	line: number;
	u: number;
	vel: number;
	/** beats */
	len: number;
	/** 0..1 along the line, and its length as a share of the field width. null = outside the frame, silent */
	at: number;
	size: number;
	out: boolean;
	pan: number;
}
/** one beat of the rhythm */
export interface Slot {
	key: string;
	base: number;
	step: number;
	off: boolean;
	hand: boolean;
}
export interface Lap {
	path: Pt[];
	/** all crossings in walking order */
	ev: Ev[];
	/** those that have a step */
	timed: Ev[];
	byStep: Ev[];
	/** heights at the start */
	h0: number[];
}
export interface Compiled {
	fam: Family[];
	bars: number;
	/** steps per lap */
	S: number;
	laps: Lap[];
	/** scale notes per octave */
	n: number;
	ladder: number[];
	home: number[];
	zero: number[];
	/** the rhythm of part A */
	slots: Slot[];
	one: boolean;
	keep: boolean;
	roles: number[];
	root: number;
	muted: boolean[];
}

export function fams(s: State): Family[] {
	return s.fam.map((f) => family(f.dir, f.pitch, f.shift));
}

// ---- pitch: every voice has a ladder of scale notes, one rung per line --------------------------------------------
export function ladderOf(host: Host): number[] {
	if (!host.held.length) return host.scale;
	const pcs = [...new Set(host.held.map((m) => (((m - host.root) % 12) + 12) % 12))];
	return pcs.sort((a, b) => a - b);
}
export function toMidi(deg: number, ladder: number[], root: number): number {
	const n = ladder.length;
	const o = Math.floor(deg / n);
	let m = BASE_MIDI + root + ladder[deg - o * n] + 12 * o;
	while (m > 103) m -= 12;
	while (m < 28) m += 12;
	return m;
}
/** ladder index nearest to a semitone distance from the root */
export function nearest(semi: number, ladder: number[]): number {
	const n = ladder.length;
	let best = 0;
	let err = 1e9;
	for (let d = -5 * n; d <= 6 * n; d++) {
		const o = Math.floor(d / n);
		const e = Math.abs(ladder[d - o * n] + 12 * o - semi);
		if (e < err) {
			err = e;
			best = d;
		}
	}
	return best;
}
/** rungs up (negative = down) -> scale steps. Fifth is folded into one octave: up a fifth or down a fourth, always the next key of the circle. */
export function rung(role: number, h: number, ladder: number[]): number {
	if (role === 0) return h;
	if (role === 1) return 2 * h;
	const n = ladder.length;
	let k = 1;
	let err = 1e9;
	for (let d = 1; d < n; d++) if (Math.abs(ladder[d] - 7) < err) {
		err = Math.abs(ladder[d] - 7);
		k = d;
	}
	let r = (((k * h) % n) + n) % n;
	if (r > n / 2) r -= n;
	return r;
}

// ---- geometry of one lap ------------------------------------------------------------------------------------------
function hung(s: State, pin: number, variant: number, x: number, y: number): Pt[] {
	const [px, py] = s.pins[pin];
	const [sx, sy] = s.rope[0];
	const ox = px + x;
	const oy = py - y;
	const put = ([a, b]: Pt, fx: number, fy: number): Pt => [(a - sx) * fx + ox, (b - sy) * fy + oy];
	if (variant === 1) return s.rope.map((p) => put(p, -1, 1));
	if (variant === 3) return s.rope.map((p) => put(p, -1, -1));
	const r = s.rope.map((p) => put(p, 1, 1));
	if (variant === 2) return [r[0], ...r.slice(1).reverse()];
	return r;
}
/** how far a loop must be pushed so that KEEP_IN pixels of it stay inside the field */
function push(p: Pt[]): Pt {
	// at least KEEP_IN of the span lo..hi (or all of it, if it is shorter) lies inside -half..half
	const back = (lo: number, hi: number, half: number) => {
		const need = Math.min(KEEP_IN, hi - lo);
		return Math.max(0, -half + need - hi) - Math.max(0, lo - half + need);
	};
	const xs = p.map((q) => q[0]);
	const dx = back(Math.min(...xs), Math.max(...xs), FW / 2);
	const ys = p.filter((q) => Math.abs(q[0] + dx) <= FW / 2).map((q) => q[1]);
	return [dx, ys.length ? back(Math.min(...ys), Math.max(...ys), FH / 2) : 0];
}
/** X and Y after the limit: the loop never leaves the field */
export function settle(s: State, pin: number, variant: number, x: number, y: number): Pt {
	const [dx, dy] = push(hung(s, pin, variant, x, y));
	return [x + dx, y - dy];
}
/** The loop as it hangs on a pin, kept inside the field. variant 0 = plain, 1 Flip, 2 Back, 3 Turn. */
export function hang(s: State, pin: number, variant: number, x: number, y: number): Pt[] {
	const p = hung(s, pin, variant, x, y);
	const [dx, dy] = push(p);
	return dx || dy ? p.map(([a, b]) => [a + dx, b + dy] as Pt) : p;
}
export function bars(s: State, x: Ctx): number {
	const want = LAPS[x.p.lap];
	return want || Math.max(1, Math.round(length(s.rope) / PACE));
}
/** Steps a note of this line lasts at Ring = 100 %: short lines stop soon, long ones ring. */
export const ringSteps = (size: number) => 1.1 + 5 * Math.pow(size, 1.2);

interface Cross extends Crossing {
	out: boolean;
	key: string;
}
/** the crossings of a loop, each with a name that stays when the loop is bent a little */
function walk(path: Pt[], fam: Family[]): Cross[] {
	const nth: Record<string, number> = {};
	return prune(crossings(path, fam), path, fam).map((c) => {
		const id = `${c.voice}.${c.dir > 0 ? c.h : c.h + 1}.${c.dir}`;
		nth[id] = (nth[id] ?? -1) + 1;
		return { ...c, out: Math.abs(c.x) > FW / 2 || Math.abs(c.y) > FH / 2, key: `${id}.${nth[id]}` };
	});
}
/** the rhythm of a list of crossings, with the notes moved by hand (each stays between its neighbours) */
function rhythm(cr: Cross[], S: number, marks: Record<string, Mark>): Slot[] {
	const inn = cr.filter((c) => !c.out);
	const base = quantise(inn.map((c) => c.u), S);
	const step = base.slice();
	inn.forEach((c, i) => {
		const d = marks[c.key]?.d;
		if (!d) return;
		const lo = i ? step[i - 1] + 1 : 0;
		const hi = i + 1 < step.length ? step[i + 1] - 1 : S - 1;
		step[i] = Math.max(lo, Math.min(hi, base[i] + d));
	});
	return inn.map((c, i) => ({ key: c.key, base: base[i], step: step[i], off: !!marks[c.key]?.off, hand: step[i] !== base[i] || !!marks[c.key]?.off }));
}

function makeLap(path: Pt[], fam: Family[], S: number, s: State, x: Ctx, ladder: number[], home: number[], beat: Slot[] | null): Lap {
	const cr = walk(path, fam);
	const inn = cr.filter((c) => !c.out);
	// Keep beat: the crossings take the beats of part A in order. Otherwise every round has its own rhythm.
	const own = beat ?? rhythm(cr, S, s.marks);
	const to = beat ? match(inn.map((c) => c.u * S), own.map((q) => q.base)) : inn.map((_, i) => i);
	let n = -1;
	const ev: Ev[] = cr.map((c) => {
		const v = c.voice;
		const slot = c.out ? undefined : own[to[++n]];
		const deg = home[v] + rung(s.fam[v].role, c.h - s.fam[v].zero, ladder);
		const f = chord(fam[v], c.x, c.y);
		const size = f ? Math.min(1, f.len / LONGLINE) : 0;
		const at = f ? f.at : 0.5;
		const pan = Math.min(1, Math.max(-1, c.x / (FW / 2)));
		const vel = Math.min(1, 0.22 + 0.78 * Math.pow(c.angle, 1.4));
		return {
			step: slot ? slot.step : -1, key: slot ? slot.key : "", off: !!slot?.off, hand: !!slot?.hand, on: !!slot && !slot.off && s.fam[v].on, x: c.x, y: c.y,
			voice: v, degree: deg, midi: toMidi(deg, ladder, x.host.root), dir: c.dir, h: c.h, line: c.dir > 0 ? c.h : c.h + 1, u: c.u, vel, len: 0, at, size, out: c.out, pan,
		};
	});
	const byStep: Ev[] = [];
	for (const e of ev) if (e.on) byStep[e.step] = e;
	// the chord at the start, as the walk sees it: a shallow touch right at the start does not count
	const h0 = fam.map((f, v) => {
		const e = ev.find((q) => q.voice === v);
		return e ? e.h - e.dir : Math.floor(heightOf(f, path[0][0], path[0][1]));
	});
	return { path, ev, timed: ev.filter((e) => e.step >= 0), byStep, h0 };
}
/** Note lengths, over all rounds. A line rings as long as it is long. One voice: the note ends when the next one starts. */
function lengths(laps: Lap[], S: number, ring: number, one: boolean): void {
	const all = laps.flatMap((l, m) => l.ev.filter((e) => e.on).map((e) => ({ e, t: m * S + e.step })));
	const total = laps.length * S;
	all.forEach(({ e, t }, i) => {
		let gap = total;
		for (let j = 1; j <= all.length; j++) {
			const o = all[(i + j) % all.length];
			if (!one && o.e.voice !== e.voice) continue;
			gap = (((o.t - t) % total) + total) % total || total;
			break;
		}
		e.len = Math.max(0.5, Math.min(gap, ringSteps(e.size) * ring)) * 0.25;
	});
}

export function lapIndex(c: Compiled, m: number): number {
	return m % c.laps.length;
}
/** the rounds of the piece: every part once, or twice with its answer */
export function forms(s: State, x: Ctx): { pin: number; variant: number }[] {
	const a = x.p.answer;
	return s.pins.flatMap((_, pin) => (a > 0 ? [{ pin, variant: 0 }, { pin, variant: a }] : [{ pin, variant: 0 }]));
}

export const core: Core<State, Compiled> = {
	voices: VOICES,
	host: { bpm: 116, root: 2, scaleName: "Dorian" },
	params: [
		{ id: "x", name: "X", long: "Loop X", def: 0, min: -FW / 2, max: FW / 2, info: "Moves the loop sideways. Over the same bass the upper voices take new notes; bring it back and the old notes are there again." },
		{ id: "y", name: "Y", long: "Loop Y", def: 0, min: -FH / 2, max: FH / 2, info: "Moves the loop up and down. Up: the bass goes round the circle of fifths and all other voices rise." },
		{ id: "lap", name: "Lap", labels: ["Auto", "1 bar", "2 bars", "3 bars", "4 bars", "6 bars", "8 bars"], def: 0, info: "How many bars the point needs for one round. Auto: a longer rope takes longer, always in whole bars." },
		{ id: "answer", name: "Answer", labels: ANSWERS, def: 0, info: "Every part is played a second time, changed. Flip: left and right swapped. Back: the point walks the other way. Turn: upside down." },
		{ id: "keep", name: "Keep beat", labels: ["Off", "On"], def: 1, info: "On: all parts share the rhythm of part A, and moving the loop changes only the notes. Off: every place has its own rhythm." },
		{ id: "one", name: "One voice", labels: ["Off", "On"], def: 1, info: "On: each note ends when the next one starts. Off: the notes ring on together." },
		{ id: "ring", name: "Ring", long: "Ring", def: 1, min: 0.2, max: 2.5, unit: "%", info: "How long notes ring. Long lines always ring longer than short ones." },
		{ id: "pick", name: "Pick", long: "Pick", def: 0.5, min: 0, max: 1, unit: "%", info: "Soft fingertip to hard pick: more high partials." },
	],
	init: () => structuredClone(SCENES.bean.state!),
	compile(s, x) {
		const fam = fams(s);
		const ladder = ladderOf(x.host);
		const home = s.fam.map((f) => nearest(f.home, ladder));
		const keep = x.p.keep > 0;
		const path = (pin: number, variant: number, px: number, py: number) => spline(hang(s, pin, variant, px, py), FINE);
		const first = walk(path(0, 0, 0, 0), fam);
		const paths = forms(s, x).map((f) => path(f.pin, f.variant, x.p.x, x.p.y));
		// a round never holds more notes than steps: add whole bars if it must
		let S = bars(s, x) * 16;
		const need = (cr: Cross[]) => Math.ceil(cr.filter((q) => !q.out).length / 16) * 16;
		S = Math.max(S, need(first));
		if (!keep) for (const p of paths) S = Math.max(S, need(walk(p, fam)));
		const slots = rhythm(first, S, s.marks);
		const laps = paths.map((p) => makeLap(p, fam, S, s, x, ladder, home, keep ? slots : null));
		lengths(laps, S, x.p.ring, x.p.one > 0);
		return { fam, bars: S / 16, S, laps, n: ladder.length, ladder, home, zero: s.fam.map((f) => f.zero), slots, one: x.p.one > 0, keep, roles: s.fam.map((f) => f.role), root: x.host.root, muted: s.fam.map((f) => !f.on) };
	},
	grid: () => 0.25,
	loop: (c) => c.laps.length * c.S * 0.25,
	step(c, k, emit) {
		const m = Math.floor(k / c.S);
		const e = c.laps[lapIndex(c, m)].byStep[k % c.S];
		if (!e) return;
		emit({ voice: e.voice, degree: e.degree, midi: e.midi, len: e.len, vel: e.vel, x: [e.at, e.size, e.pan, c.roles[e.voice]] });
	},
	check(notes, c) {
		return rules(notes, c);
	},
	scenes: SCENES,
};

/** The rules of the concept on the compiled pattern. */
export function rules(notes: Note[], c: Compiled): Check[] {
	let away = 0;
	let jump = 0;
	let walked = 0;
	let strange = 0;
	const beats = new Set(c.slots.map((q) => q.step));
	for (const l of c.laps) {
		const sum = [0, 0, 0, 0, 0];
		const prev = l.h0.slice();
		let last = -1;
		for (const e of l.ev) {
			sum[e.voice] += e.dir;
			if (e.h - prev[e.voice] !== e.dir) jump++;
			prev[e.voice] = e.h;
			walked++;
			if (e.step < 0) continue;
			if (e.step <= last || e.step >= c.S || (c.keep && !beats.has(e.step))) strange++;
			last = e.step;
		}
		if (sum.some((q) => q !== 0)) away++;
	}
	const same = new Set(notes.map((n) => n.step)).size;
	let over = 0;
	if (c.one) for (let i = 0; i + 1 < notes.length; i++) if (notes[i].beat + notes[i].len > notes[i + 1].beat + 1e-6) over++;
	return [
		{ rule: "one voice at a time", ok: same === notes.length && over === 0, detail: `${notes.length} notes on ${same} different steps, ${c.one ? over : "any number of"} may ring into the next` },
		{ rule: "one rung per crossing", ok: jump === 0, detail: `${jump} of ${walked} crossings moved more than one rung` },
		{ rule: "the loop comes home", ok: away === 0, detail: `${c.laps.length - away} of ${c.laps.length} rounds end on their first chord` },
		{ rule: c.keep ? "all rounds share one rhythm" : "steps rise along the rope", ok: strange === 0, detail: `${strange} crossings off the beat list` },
	];
}

// ---- what the player can do (pure edits, all keep the rule) -------------------------------------------------------

/** Pull the rope at point i by (dx, dy): a bump whose width grows with the pull. */
export function pull(s: State, i: number, dx: number, dy: number, reach: number): void {
	const n = s.rope.length;
	for (let k = 0; k < n; k++) {
		let d = Math.abs(k - i);
		d = Math.min(d, n - d);
		const w = Math.exp(-((d / reach) ** 2));
		s.rope[k] = [round1(s.rope[k][0] + dx * w), round1(s.rope[k][1] + dy * w)];
	}
}
const round1 = (v: number) => Math.round(v * 10) / 10;
/** Nearest line of all families to a point, within `max` pixels. */
export function lineAt(fam: Family[], x: number, y: number, max: number): { voice: number; line: number } | null {
	let best: { voice: number; line: number } | null = null;
	let dist = max;
	fam.forEach((f, v) => {
		const hv = heightOf(f, x, y);
		const k = Math.round(hv);
		const d = Math.abs(hv - k) * f.d;
		if (d < dist) {
			dist = d;
			best = { voice: v, line: k };
		}
	});
	return best;
}
/** Make line `k` of a family run through (x, y): the spacing changes, the middle cell stays. Spacing is a whole number of pixels. */
const odd = (v: number, lo = 41, hi = 151) => Math.max(lo, Math.min(hi, 2 * Math.round((v - 1) / 2) + 1));
export function spread(s: State, v: number, k: number, x: number, y: number): void {
	const f = s.fam[v];
	const g = family(f.dir, f.pitch, f.shift);
	const st = steep(f.dir);
	const along = x * g.nx + y * g.ny;
	const s0 = st ? -f.shift * g.nx : f.shift * g.ny;
	const b = (k - 0.5) * Math.abs(st ? g.nx : g.ny);
	if (Math.abs(b) < 1e-6) return;
	const p = (along + s0) / b;
	if (Number.isFinite(p)) f.pitch = odd(p);
}
/** spacing by a number of pixels (table) */
export function widen(s: State, v: number, pitch: number): void {
	s.fam[v].pitch = odd(pitch);
}
/** turn the whole family by steps through the 16 clean directions */
export function turn(s: State, v: number, dir: number): void {
	const f = s.fam[v];
	const n = DIRS.length;
	f.dir = ((Math.round(dir) % n) + n) % n;
}
export function nudge(s: State, v: number, by: number): void {
	const f = s.fam[v];
	const t = (((f.shift + Math.round(by)) % f.pitch) + f.pitch) % f.pitch;
	f.shift = t > f.pitch / 2 ? t - f.pitch : t;
}
/** Let the round begin at `u` (0..1) of the rope. The loop stays where it is. */
export function startAt(s: State, u: number): void {
	const fine = resample(spline(s.rope, FINE), N * 8);
	const k = ((Math.round(u * fine.length) % fine.length) + fine.length) % fine.length;
	const q = resample(fine.slice(k).concat(fine.slice(0, k)), N).map(([a, b]) => [round1(a), round1(b)] as Pt);
	const dx = q[0][0] - s.rope[0][0];
	const dy = q[0][1] - s.rope[0][1];
	s.rope = q;
	for (const p of s.pins) {
		p[0] = round1(p[0] + dx);
		p[1] = round1(p[1] + dy);
	}
}
/** Put a freshly drawn loop (field pixels) at place `pin`. It begins on a bass line near the start of the stroke, so beat 1 is a bass note. */
export function putLoop(s: State, loop: Pt[], pin: number, x: number, y: number): void {
	const at = s.pins[pin];
	const dx = loop[0][0] - x - at[0];
	const dy = loop[0][1] + y - at[1];
	s.rope = loop;
	s.marks = {};
	// the other parts keep their distance: the chord progression stays
	for (const p of s.pins) {
		p[0] = round1(p[0] + dx);
		p[1] = round1(p[1] + dy);
	}
	const fam = fams(s);
	const cr = prune(crossings(spline(loop, FINE), fam), spline(loop, FINE), fam);
	const near = (u: number) => Math.min(u, 1 - u);
	const bass = cr.filter((c) => c.voice === 0 && s.fam[0].on && near(c.u) < 0.3);
	const pool = bass.length ? bass : cr;
	if (pool.length) {
		const best = pool.reduce((a, b) => (near(b.u) < near(a.u) ? b : a));
		startAt(s, best.u - 1.5 / Math.max(100, length(loop)));
	}
	anchor(s);
}
/** The first note of every voice in part A is its home note: the bass begins on the root. */
export function anchor(s: State): void {
	const fam = fams(s);
	const p = spline(hang(s, 0, 0, 0, 0), FINE);
	const cr = walk(p, fam);
	s.fam.forEach((f, v) => {
		const c = cr.find((q) => q.voice === v && !q.out) ?? cr.find((q) => q.voice === v);
		f.zero = c ? c.h : Math.floor(heightOf(fam[v], p[0][0], p[0][1]));
	});
}
/** Move one note to another step (between its neighbours), in every round that uses this beat. */
export function moveNote(s: State, c: Compiled, key: string, step: number): void {
	const i = c.slots.findIndex((q) => q.key === key);
	if (i < 0) return;
	const lo = i ? c.slots[i - 1].step + 1 : 0;
	const hi = i + 1 < c.slots.length ? c.slots[i + 1].step - 1 : c.S - 1;
	setMark(s, key, Math.max(lo, Math.min(hi, Math.round(step))) - c.slots[i].base, !!s.marks[key]?.off);
}
export function silence(s: State, key: string): void {
	setMark(s, key, s.marks[key]?.d ?? 0, !s.marks[key]?.off);
}
export function plain(s: State, key: string): void {
	delete s.marks[key];
}
function setMark(s: State, key: string, d: number, off: boolean): void {
	const m: Mark = {};
	if (d) m.d = d;
	if (off) m.off = true;
	if (d || off) s.marks[key] = m;
	else delete s.marks[key];
}
/** A new part, 24 px to the right of the last one (back to the left when the field ends). */
export function addPart(s: State): void {
	if (s.pins.length >= MAX_PINS) return;
	const q = s.pins[s.pins.length - 1];
	let x = q[0] + 24;
	if (x > FW / 2 - 24) x = q[0] - 24 * MAX_PINS;
	s.pins.push([round1(x), q[1]]);
}
export { DIRS, FH, FW };
