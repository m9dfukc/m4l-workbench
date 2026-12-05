// Lasso face, 720 x 169 (family.md). Picture 584 x 160 at (4, 4), black or white paper. Text column 112 px wide at x 604, ten rows of 16 px: form, two tabs, voices or settings.
import type { Kit } from "../frame/kit.ts";
import type { Ctx, Face, FaceMouse, View } from "../frame/types.ts";
import { clip, noteName } from "../frame/util.ts";
import { addPart, core, FINE, forms, MAX_PINS, moveNote, nudge, plain, pull, putLoop, ROLES, rung, settle, silence, spread, startAt, toMidi, turn, widen, type Compiled, type Ev, type Lap, type State } from "./core.ts";
import { DIRS, faces, FH, FW, heightOf, inside, length, linesOf, pieces, resample, smooth, steep, type Pt } from "./geom.ts";
import { N } from "./loops.ts";
import { loopFromStroke } from "./stroke.ts";

const W = 720;
const PX = 4; // picture
const PY = 4;
const CX = PX + FW / 2;
const CY = PY + FH / 2 + 0.5; // bass lines (2 px, odd distances) end on whole pixels
const TX = 604; // text column
const TR = 716;
const M = 16; // one row
const BASE = 11;
const row = (r: number) => PY + r * M;
const FORM = 0; // two rows
const TAB = 2;
const FIRST = 3; // first row below the tabs
const TABS = ["Voices", "Play"];
const ORDER = [4, 3, 2, 1, 0]; // rows from high to low
const STROKE = [2, 1, 1, 1, 1];
const LETTER = "ABCDEF";
/** a line can be pulled from here: pixels inside the picture's edge (the 4-px margin outside counts too) */
const EDGE = 5;
/** grips appear when the mouse is this near to an edge */
const NEAR = 26;

type Kind = "start" | "place" | "note" | "rope" | "line" | "inside" | "open";
interface Hot { kind: Kind; a: number; b: number; x: number; y: number; key?: string }
interface Ui {
	hot: Hot | null;
	drag: { hot: Hot; s: State; c: Compiled; px: number; py: number; moved: boolean; mode: "" | "along" | "across" } | null;
	/** the stroke being drawn */
	ink: Pt[] | null;
	/** what the stroke would become */
	prev: { s: State; c: Compiled } | null;
	place: number;
	/** a part letter is pressed: show that part as a thin line */
	peek: number;
	/** text column: 0 = voices, 1 = how it is played */
	tab: number;
	/** table: family under the mouse */
	row: number;
}
type V = View<State, Compiled, Ui>;
const ctx = (v: V): Ctx => ({ p: v.p, host: v.host });
const r1 = (q: Pt[]): Pt[] => q.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);

// ---- what is on the screen now ----------------------------------------------------------------------------------
interface Now { s: State; c: Compiled; lap: Lap; next: Lap; index: number; place: number; variant: number; u: number; inLap: number }
function now(v: V): Now {
	const s = v.ui.prev ? v.ui.prev.s : v.s;
	const c = v.ui.prev ? v.ui.prev.c : v.c;
	const per = v.c.S / 4;
	const list = forms(s, ctx(v));
	const m = v.step >= 0 ? Math.floor(v.beat / per + 1e-9) : 0;
	let k = m % list.length;
	if (v.step < 0) k = Math.max(0, list.findIndex((f) => f.pin === Math.min(v.ui.place, s.pins.length - 1)));
	const inLap = v.step >= 0 ? v.beat - m * per : 0;
	const lap = c.laps[k];
	return { s, c, lap, next: c.laps[(k + 1) % c.laps.length], index: k, place: list[k].pin, variant: list[k].variant, u: v.step >= 0 && !v.ui.prev ? place(lap, inLap * 4, c.S) : 0, inLap };
}
/** step in the lap -> 0..1 along the rope. The point meets every line exactly on its step. */
function place(l: Lap, t: number, S: number): number {
	const e = l.timed;
	if (!e.length) return t / S;
	let i = -1;
	for (let k = 0; k < e.length; k++) if (e[k].step <= t) i = k;
	const z = e[e.length - 1];
	const a = i < 0 ? { step: z.step - S, u: z.u - 1 } : e[i];
	const b = i + 1 < e.length ? e[i + 1] : { step: e[0].step + S, u: e[0].u + 1 };
	return b.step > a.step ? a.u + ((b.u - a.u) * (t - a.step)) / (b.step - a.step) : a.u;
}
/** point and direction at u; lengths are cached per path */
const cum = new WeakMap<Pt[], Float64Array>();
function along(p: Pt[], u: number): [number, number, number, number] {
	let c = cum.get(p);
	if (!c) {
		c = new Float64Array(p.length + 1);
		for (let i = 0; i < p.length; i++) c[i + 1] = c[i] + Math.hypot(p[(i + 1) % p.length][0] - p[i][0], p[(i + 1) % p.length][1] - p[i][1]);
		cum.set(p, c);
	}
	const want = (u - Math.floor(u)) * c[p.length];
	let lo = 0;
	let hi = p.length - 1;
	while (lo < hi) {
		const m = (lo + hi + 1) >> 1;
		if (c[m] <= want) lo = m;
		else hi = m - 1;
	}
	const a = p[lo];
	const b = p[(lo + 1) % p.length];
	const l = c[lo + 1] - c[lo] || 1;
	const t = Math.min(1, (want - c[lo]) / l);
	return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
/** nearest point of a path to the mouse: 0..1 along the rope (by length, not by point number) */
function uAt(p: Pt[], x: number, y: number): number {
	let b = 0;
	let bd = 1e9;
	p.forEach((q, i) => {
		const l = Math.hypot(q[0] - x, q[1] - y);
		if (l < bd) (bd = l), (b = i);
	});
	along(p, 0);
	const c = cum.get(p)!;
	return c[b] / c[p.length];
}
const X = (x: number) => CX + x;
const Y = (y: number) => CY + y;
const flat = (p: Pt[]): number[] => p.flatMap(([x, y]) => [X(x), Y(y)]);
const cells = new WeakMap<Pt[], { key: string; odd: number[][] }>();
function oddCells(p: Pt[], v: Now): number[][] {
	const key = v.s.fam.map((f) => [f.dir, f.pitch, f.shift, f.on]).join();
	const hit = cells.get(p);
	if (hit && hit.key === key) return hit.odd;
	const odd = pieces(p, v.c.fam.filter((_, i) => v.s.fam[i].on)).filter((q) => q.odd).map((q) => flat(q.poly));
	cells.set(p, { key, odd });
	return odd;
}
/** the last note of a voice before now (muted voices and silent crossings do not sound) */
function last(v: V, cur: Now, voice: number): Ev | null {
	if (v.step < 0 || v.ui.prev) return null;
	let best: Ev | null = null;
	const t = cur.inLap * 4 + 1e-6;
	for (const e of cur.lap.ev) if (e.on && e.voice === voice && e.step <= t) best = e;
	return best;
}
const sounding = (cur: Now, e: Ev | null) => !!e && cur.inLap * 4 < e.step + e.len * 4 - 1e-6;
/** the note that comes next, in this round or at the start of the next one */
function next(v: V, cur: Now): Ev | null {
	if (v.step < 0 || v.ui.prev) return null;
	const t = cur.inLap * 4 + 1e-6;
	return cur.lap.ev.find((e) => e.on && e.step > t) ?? cur.next.ev.find((e) => e.on) ?? null;
}
const swell = (v: V, i: number) => Math.round(3.6 * Math.sqrt(Math.max(0, v.disp[i] - 0.02)));
/** the note a voice holds at this moment, counting silent crossings too */
function heldNote(v: V, cur: Now, i: number): string {
	let h = cur.lap.h0[i];
	let first = true;
	for (const e of cur.lap.ev) {
		if (e.voice !== i) continue;
		// before its first note a voice shows the note it begins with
		if (v.step < 0 || v.ui.prev) {
			if (first) h = e.h;
			break;
		}
		if (e.u > cur.u + 1e-6 && !first) break;
		if (first || e.u <= cur.u + 1e-6) h = e.h;
		first = false;
	}
	return noteName(toMidi(cur.c.home[i] + rung(cur.c.roles[i], h - cur.c.zero[i], cur.c.ladder), cur.c.ladder, cur.c.root));
}

// ---- the field ----------------------------------------------------------------------------------------------------
function field(k: Kit, v: V): void {
	const { ink, paper } = k.t;
	k.rect(PX, PY, FW, FH, paper);
	const cur = now(v);
	const { s, lap } = cur;
	const path = lap.path;
	const hot = v.ui.drag ? v.ui.drag.hot : v.ui.hot;
	const held = !!v.ui.drag;
	const lit = hot?.kind === "line" ? hot.a : v.ui.row;
	const nx = next(v, cur);
	const stroke = (flatLine: boolean, l: { x0: number; y0: number; x1: number; y1: number }, w: number, col: string) => {
		if (flatLine) k.rect(PX, Math.round(Y(l.y0)) - Math.floor(w / 2), FW, w, col);
		else k.line(X(l.x0), Y(l.y0), X(l.x1), Y(l.y1), col, w);
	};
	// lines: thick = their note sounds, outline = their note comes next
	for (let i = 0; i < 5; i++) {
		const on = s.fam[i].on;
		const e = last(v, cur, i);
		const flatLine = DIRS[s.fam[i].dir][1] === 0;
		for (const l of linesOf(cur.c.fam[i])) {
			const ring = on && e && e.line === l.k ? swell(v, i) : 0;
			const w = Math.max(STROKE[i] + ring, lit === i ? 2 + (STROKE[i] > 1 ? 1 : 0) : 0);
			stroke(flatLine, l, w, on ? ink : k.mix(paper, ink, 0.3));
			if (nx && nx.voice === i && nx.line === l.k) {
				const o = flatLine ? 6 : 5;
				stroke(flatLine, l, o, ink);
				stroke(flatLine, l, o - 2, paper);
			}
		}
	}
	// the inside, cut by the lines: every change on the rim is a note
	const g = k.g;
	g.beginPath();
	for (const f of faceList(path)) f.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
	g.fillStyle = paper;
	g.fill();
	g.beginPath();
	for (const q of oddCells(path, cur)) for (let i = 0; i < q.length; i += 2) i ? g.lineTo(q[i], q[i + 1]) : g.moveTo(q[i], q[i + 1]);
	g.fillStyle = ink;
	g.fill();
	// where the loop goes next: a thin outline in the last bar of the round; or the part whose letter is pressed
	const ghost = (p: Pt[]) => {
		k.poly(flat(p), paper, 3, true);
		k.poly(flat(p), ink, 1, true);
	};
	if (v.step >= 0 && !v.ui.prev && cur.inLap * 4 >= cur.c.S - 16 && cur.c.S > 16) ghost(cur.next.path);
	const peek = hot?.kind === "place" ? hot.a : v.ui.peek;
	if (peek >= 0 && peek < s.pins.length && peek !== cur.place) {
		const j = forms(s, ctx(v)).findIndex((f) => f.pin === peek);
		if (j >= 0) ghost(cur.c.laps[j].path);
	}
	// the rope
	k.poly(flat(path), ink, hot?.kind === "inside" ? 5 : 3, true);
	if (hot?.kind === "rope") {
		// the stretch that will bend
		const a: number[] = [];
		for (let d = -9; d <= 9; d++) {
			const q = path[(((hot.a + d) * FINE) % path.length + path.length) % path.length];
			a.push(X(q[0]), Y(q[1]));
		}
		k.poly(a, ink, 7);
	}
	marks(k, v, cur);
	// crossings that are not the normal plan: ring = passes without a note; orange = changed by hand
	const muted = (e: Ev) => !s.fam[e.voice].on;
	for (const e of lap.ev) {
		if (e.out || muted(e)) continue;
		if (e.step < 0 || e.off) {
			k.circle(X(e.x), Y(e.y), 4, paper);
			k.circle(X(e.x), Y(e.y), 3, paper, e.off ? k.t.accent : ink, e.off ? 2 : 1);
		} else if (e.hand) {
			k.circle(X(e.x), Y(e.y), 5, paper);
			k.circle(X(e.x), Y(e.y), 3.5, k.t.accent);
		}
	}
	if (hot?.kind === "note") {
		const e = lap.ev.find((q) => q.key === hot.key && !q.out);
		if (e) {
			k.circle(X(e.x), Y(e.y), 7, null, paper, 3);
			k.circle(X(e.x), Y(e.y), 6, null, ink, 1.5);
			if (held && v.ui.drag!.mode === "along" && e.step >= 0) tag(k, `${1 + (e.step >> 4)}.${1 + ((e.step >> 2) & 3)}.${1 + (e.step & 3)}`, X(e.x), Y(e.y) - 16);
		}
	}
	// the other parts: one box each, cross and letter
	if (s.pins.length > 1) s.pins.forEach((p, i) => {
		if (i === cur.place) return;
		const b = boxOf(v, i);
		k.rect(b.x, b.y, 24, 13, paper);
		const over = hot?.kind === "place" && hot.a === i;
		const cx = b.flip ? b.x + 13 : b.x + 2;
		k.rect(cx, b.y + 6 - (over ? 1 : 0), 9, over ? 3 : 1, ink);
		k.rect(cx + 4 - (over ? 1 : 0), b.y + 2, over ? 3 : 1, 9, ink);
		k.text(LETTER[i], b.flip ? cx - 2 : cx + 11, b.y + 10, ink, b.flip ? "right" : "left");
	});
	// the start: a bar across the rope
	const [bx, by, tx, ty] = along(path, 0);
	const bar = hot?.kind === "start" ? 12 : 9;
	k.line(X(bx + ty * (bar + 2)), Y(by - tx * (bar + 2)), X(bx - ty * (bar + 2)), Y(by + tx * (bar + 2)), paper, 7);
	k.line(X(bx + ty * bar), Y(by - tx * bar), X(bx - ty * bar), Y(by + tx * bar), ink, 3);
	// now: the only drop. Its nose shows the way. Standing still it is an outline.
	const [wx, wy, dx, dy] = along(path, v.ui.prev ? 0 : cur.u);
	drop(k, clip(X(wx), PX + 7, PX + FW - 7), clip(Y(wy), PY + 7, PY + FH - 7), dx, dy, v.step >= 0 && !v.ui.prev);
	// the stroke itself
	if (v.ui.ink && v.ui.ink.length > 1 && !v.ui.prev) k.poly(flat(v.ui.ink), ink, 3);
	else if (hot?.kind === "open" && !held) {
		// pen tip: a drag here draws a new loop
		k.circle(hot.x, hot.y, 6, paper);
		k.circle(hot.x, hot.y, 4, null, ink, 1.5);
	}
	if (s.fam.every((f) => !f.on)) tag(k, "All voices are off. Click a line sign to turn one on.", CX, CY + 4);
	// paper ends here: cover what lies outside, then show hidden rope as a thin line along the edge
	const bg = k.t.bg;
	k.rect(0, 0, W, PY, bg);
	k.rect(0, PY + FH, W, 169 - PY - FH, bg);
	k.rect(0, 0, PX, 169, bg);
	k.rect(PX + FW, 0, W - PX - FW, 169, bg);
	hidden(k, path);
	// grips: line ends that can be pulled
	if (v.ui.hot && !held && near(v.ui.hot) || hot?.kind === "line") for (let i = 0; i < 5; i++) for (const l of linesOf(cur.c.fam[i])) for (const [x, y] of [[l.x0, l.y0], [l.x1, l.y1]]) {
		const mine = hot?.kind === "line" && hot.a === i && hot.b === l.k;
		if (!mine && (!hot || Math.hypot(X(x) - hot.x, Y(y) - hot.y) > 44)) continue;
		const z = mine ? 4 : 2.5;
		const gx = clip(Math.round(X(x)), PX, PX + FW);
		const gy = clip(Math.round(Y(y)), PY, PY + FH);
		k.rect(Math.max(0, gx - z), Math.max(0, gy - z), 2 * z, 2 * z, k.t.text);
	}
}
const near = (h: Hot) => h.x < PX + NEAR || h.x > PX + FW - NEAR || h.y < PY + NEAR || h.y > PY + FH - NEAR;
/** solid paper with a word on it */
function tag(k: Kit, t: string, x: number, y: number): void {
	const w = Math.ceil(k.measure(t)) + 8;
	const x0 = clip(Math.round(x - w / 2), PX + 2, PX + FW - w - 2);
	const y0 = clip(Math.round(y - 8), PY + 2, PY + FH - 18);
	k.rect(x0, y0, w, 16, k.t.paper);
	k.text(t, x0 + 4, y0 + BASE, k.t.ink);
}
/** one solid shape, round behind and pointed in front */
function drop(k: Kit, x: number, y: number, dx: number, dy: number, full: boolean): void {
	const shape = (r: number, nose: number): number[] => {
		const a: number[] = [x + dx * nose, y + dy * nose];
		const t0 = Math.atan2(dy, dx);
		const c = Math.acos(r / nose);
		for (let q = 0; q <= 14; q++) {
			const t = t0 + c + ((2 * Math.PI - 2 * c) * q) / 14;
			a.push(x + r * Math.cos(t), y + r * Math.sin(t));
		}
		return a;
	};
	k.fillPoly(shape(9.5, 20), k.t.paper);
	k.fillPoly(shape(6.5, 14), k.t.ink);
	if (!full) k.fillPoly(shape(5, 10.5), k.t.paper);
}
/** the box of a part's place; it never leaves the picture */
function boxOf(v: V, i: number): { x: number; y: number; flip: boolean } {
	const s = v.s;
	const [x, y] = settle(s, i, 0, v.p.x, v.p.y);
	const px = Math.round(X(s.pins[i][0] + x));
	const py = Math.round(Y(s.pins[i][1] - y));
	const flip = px > PX + FW - 20;
	return { x: clip(flip ? px - 17 : px - 6, PX + 6, PX + FW - 30), y: clip(py - 6, PY + 6, PY + FH - 19), flip };
}
/** rope outside the picture: a 1-px line along the edge */
function hidden(k: Kit, p: Pt[]): void {
	const out = (q: Pt) => Math.abs(q[0]) > FW / 2 || Math.abs(q[1]) > FH / 2;
	const n = p.length;
	let from = -1;
	for (let i = 0; i < n; i++) if (out(p[i]) && !out(p[(i + n - 1) % n])) {
		from = i;
		break;
	}
	if (from < 0) return;
	const at = (q: Pt): [number, number] => [clip(Math.floor(X(q[0])), PX + 1, PX + FW - 2), clip(Math.floor(Y(q[1])), PY + 1, PY + FH - 2)];
	const runs: number[][] = [];
	for (let i = 0; i < n; i++) {
		const a = p[(from + i) % n];
		const b = p[(from + i + 1) % n];
		if (!out(a) || !out(b)) continue;
		const q = at(a);
		const r = at(b);
		// along one edge (a step round a corner adds nothing)
		if (q[0] === r[0] || q[1] === r[1]) runs.push([Math.min(q[0], r[0]), Math.min(q[1], r[1]), Math.abs(q[0] - r[0]) + 1, Math.abs(q[1] - r[1]) + 1]);
	}
	// a strip of paper, so that the line can be seen on black cells too
	for (const [x, y, w, h] of runs) {
		const x0 = Math.max(PX, x - 2);
		const y0 = Math.max(PY, y - 2);
		k.rect(x0, y0, Math.min(PX + FW, x + w + 2) - x0, Math.min(PY + FH, y + h + 2) - y0, k.t.paper);
	}
	for (const [x, y, w, h] of runs) k.rect(x, y, w, h, k.t.ink);
}
const faceCache = new WeakMap<Pt[], Pt[][]>();
function faceList(p: Pt[]): Pt[][] {
	let f = faceCache.get(p);
	if (!f) faceCache.set(p, (f = faces(p)));
	return f;
}
/** beat scale on the rope: cuts at the beats, wider at the bars, holes at the other 16ths */
function marks(k: Kit, v: V, cur: Now): void {
	const { paper } = k.t;
	const { path } = cur.lap;
	const S = cur.c.S;
	for (let q = 1; q < S; q++) {
		const [x, y, tx, ty] = along(path, place(cur.lap, q, S));
		const w = q % 16 === 0 ? 5 : 2.5;
		if (q % 4 === 0) k.line(X(x + ty * 3), Y(y - tx * 3), X(x - ty * 3), Y(y + tx * 3), paper, w);
		else k.circle(X(x), Y(y), 1, paper);
	}
}

// ---- the text column -----------------------------------------------------------------------------------------------
function table(k: Kit, v: V): void {
	const { text, label, sel, selFg, inactive } = k.t;
	const cur = now(v);
	const s = cur.s;
	const under = (x0: number, x1: number, r: number) => k.hline(Math.round(x0), Math.round(x1), row(r) + BASE + 2, text);
	// Form: the parts, 32 px high. Filled = plays now (or is shown while stopped).
	const P = s.pins.length;
	for (let i = 0; i < MAX_PINS; i++) {
		const x = TX + i * 24;
		const there = i < P;
		const z = k.zone({
			id: "part" + i, x, y: row(FORM), w: 24, h: 32, title: there ? "Part " + LETTER[i] : "Form",
			text: there ? "The loop at this place. Parts play in order. Click: look at it. Drag its cross in the picture to move it." : "A free part. + adds one.",
			down: () => {
				if (!there) return;
				v.ui.place = i;
				v.ui.peek = i;
				v.redraw();
			},
			up: () => {
				v.ui.peek = -1;
				v.redraw();
			},
		});
		const on = there && i === cur.place;
		if (on) k.rect(x, row(FORM), 23, 30, sel);
		k.text(LETTER[i], x + 11.5, row(FORM) + 26, on ? selFg : there ? text : k.mix(k.t.bg, text, 0.25), "center", 30);
		if (z.hover && there && !on) k.hline(x + 2, x + 21, row(FORM) + 29, text);
	}
	[["+", P < MAX_PINS, "One part more", "Adds a part: the same loop, 24 px further right."], ["\u2212", P > 1, "One part less", "Removes the part that is shown."]].forEach(([t, can, title, info], i) => {
		const z = k.zone({
			id: "pm" + i, x: TX + 96, y: row(FORM + i), w: 16, h: M, title: title as string, text: info as string,
			down: () => {
				if (!can) return;
				if (i === 0) {
					v.ui.place = P;
					v.edit((d) => addPart(d));
				} else {
					const gone = cur.place;
					v.ui.place = Math.max(0, gone - 1);
					v.edit((d) => void d.pins.splice(gone, 1));
				}
			},
		});
		k.text(t as string, TR, row(FORM + i) + BASE, can ? text : inactive, "right", 12);
		if (z.hover && can) under(TR - k.measure(t as string, 12), TR, FORM + i);
	});
	TABS.forEach((name, i) => {
		const on = v.ui.tab === i;
		const x = TX + i * 46;
		const z = k.zone({ id: "tab" + i, x, y: row(TAB), w: 44, h: M, title: name, text: i ? "How the loop is played." : "The five voices, and how long a round is.", down: () => void (v.ui.tab = i) });
		if (on) k.rect(x, row(TAB) + 1, 42, 14, sel);
		k.text(name, x + 21, row(TAB) + BASE, on ? selFg : label, "center");
		if (z.hover && !on) k.hline(x + 8, x + 34, row(TAB) + BASE + 2, text);
	});
	v.ui.row = -1;
	if (v.ui.tab === 0) {
		voices(k, v, cur);
		setting(k, v, "lap", FIRST + 5);
		setting(k, v, "answer", FIRST + 6);
	} else ["keep", "one", "ring", "pick", "x", "y"].forEach((id, i) => setting(k, v, id, FIRST + i));
}
/** the five voices, from high to low: line sign, note, interval */
function voices(k: Kit, v: V, cur: Now): void {
	const { text, sel, selFg, inactive } = k.t;
	const s = cur.s;
	const under = (x0: number, x1: number, r: number) => k.hline(Math.round(x0), Math.round(x1), row(r) + BASE + 2, text);
	const nx = next(v, cur);
	let over = -1;
	ORDER.forEach((i, q) => {
		const r = FIRST + q;
		const y = row(r);
		const f = s.fam[i];
		const col = f.on ? text : inactive;
		const gz = k.zone({
			id: "glyph" + i, x: TX, y, w: 24, h: M, title: "Lines of this voice",
			text: "Drag sideways to turn these lines, up or down to spread them (wider = plays less often). Click: voice on or off.",
			down: () => void (grab = { i, dir: v.s.fam[i].dir, pitch: v.s.fam[i].pitch, x: 0, y: 0, axis: 0 }),
			drag: (e) => {
				if (!grab) return;
				grab.x += e.dx;
				grab.y += e.dy;
				if (!grab.axis && Math.hypot(grab.x, grab.y) > 4) grab.axis = Math.abs(grab.x) > Math.abs(grab.y) ? 1 : 2;
				const q = grab;
				if (q.axis === 1) v.edit((d) => turn(d, q.i, q.dir + Math.round(-q.x / 9)));
				if (q.axis === 2) v.edit((d) => widen(d, q.i, q.pitch - q.y));
			},
			up: () => {
				if (grab && !grab.axis) v.edit((d) => void (d.fam[i].on = !d.fam[i].on));
				grab = null;
			},
		});
		if (gz.hover || gz.active) {
			over = i;
			under(TX, TX + 18, r);
		}
		const [a, b] = DIRS[f.dir];
		const m = 6.5 / Math.max(Math.abs(a), Math.abs(b) * 1.15);
		const gy = y + 7;
		if (b === 0) k.rect(TX, gy - 1, 18, 2, col);
		else k.line(TX + 9 - a * m, gy + b * m, TX + 9 + a * m, gy - b * m, col, 1.25);
		const nz = k.zone({
			id: "note" + i, x: TX + 24, y, w: 40, h: M, title: "Note", text: "The note this voice has here. Filled = sounds now, frame = comes next. Drag up or down to change it.",
			down: () => void (homeAcc = v.s.fam[i].home),
			drag: (e) => {
				homeAcc = clip(homeAcc - e.dy / 5, -24, 40);
				const h = Math.round(homeAcc);
				if (h !== v.s.fam[i].home) v.edit((d) => void (d.fam[i].home = h));
			},
		});
		const now = last(v, cur, i);
		const on = sounding(cur, now);
		const note = on ? noteName(now!.midi) : nx && nx.voice === i ? noteName(nx.midi) : heldNote(v, cur, i);
		const nw = Math.ceil(k.measure(note));
		if (on) k.rect(TX + 25, y + 1, nw + 8, 14, sel);
		else if (nx && nx.voice === i) k.frame(TX + 25, y + 1, nw + 8, 14, text);
		k.text(note, TX + 29, y + BASE, on ? selFg : col);
		if ((nz.hover || nz.active) && !on) under(TX + 29, TX + 29 + nw, r);
		const rz = k.zone({
			id: "role" + i, x: TX + 64, y, w: TR - TX - 64, h: M, title: "Interval", text: "How far this voice moves per line. Step: to the next scale note. Skip: over one note. Fifth: a fifth up or a fourth down. Click to change.",
			down: () => v.edit((d) => void (d.fam[i].role = (d.fam[i].role + 1) % 3)),
		});
		const t = ROLES[f.role];
		k.text(t, TR, y + BASE, col, "right");
		if (rz.hover) under(TR - k.measure(t), TR, r);
	});
	v.ui.row = over;
}
/** one setting in its own row: label left, value right. On = chip. */
function setting(k: Kit, v: V, id: string, r: number): void {
	const { text, label, sel, selFg } = k.t;
	const def = (v as any).defs[id];
	const list = !!def.labels;
	const toggle = list && def.labels[0] === "Off";
	const moves = id === "x" || id === "y";
	const z = k.zone({
		id: "set" + id, x: TX, y: row(r), w: TR - TX, h: M, title: def.long ?? def.name,
		text: def.info + (toggle ? " Click to switch." : list ? " Click for the next value." : " Drag up or down. Double-click: back to normal."),
		down: (e) => (list ? v.set(id, (v.p[id] + (e.shift ? def.labels.length - 1 : 1)) % def.labels.length) : void (setAcc = v.p[id])),
		drag: (e) => {
			if (list) return;
			setAcc = clip(setAcc - ((e.dy * (def.max - def.min)) / 140) * (e.shift ? 0.1 : 1), def.min, def.max);
			v.set(id, moves ? Math.round(setAcc) : setAcc);
		},
		dbl: () => (list ? undefined : v.set(id, def.def)),
	});
	const on = toggle && v.p[id] > 0;
	// a drawn loop sets Lap to Auto
	const val = id === "lap" && v.ui.prev ? 0 : v.p[id];
	const t = list ? def.labels[val] : moves ? Math.round(val) + " px" : Math.round(val * 100) + " %";
	const w = Math.ceil(k.measure(t));
	const xr = TR - (on ? 4 : 0);
	k.text(moves ? def.long : def.name, TX, row(r) + BASE, label);
	if (on) k.rect(xr - w - 4, row(r) + 1, w + 8, 14, sel);
	k.text(t, xr, row(r) + BASE, on ? selFg : text, "right");
	if ((z.hover || z.active) && !on) k.hline(xr - w, xr, row(r) + BASE + 2, text);
}
let grab: { i: number; dir: number; pitch: number; x: number; y: number; axis: number } | null = null;
let homeAcc = 0;
let setAcc = 0;

// ---- mouse on the field -------------------------------------------------------------------------------------------
const inField = (e: { x: number; y: number }) => e.x >= 0 && e.x < PX + FW + PX && e.y >= 0 && e.y < 169;
function pick(v: V, mx: number, my: number): Hot {
	const x = mx - CX;
	const y = my - CY;
	const cur = now(v);
	const path = cur.lap.path;
	const hot = (kind: Kind, a = 0, b = 0, key?: string): Hot => ({ kind, a, b, x: mx, y: my, key });
	const [bx, by] = along(path, 0);
	if (Math.hypot(x - bx, y - by) <= 9) return hot("start");
	if (v.s.pins.length > 1) for (let i = 0; i < v.s.pins.length; i++) {
		if (i === cur.place) continue;
		const q = boxOf(v, i);
		if (mx >= q.x && mx < q.x + 24 && my >= q.y && my < q.y + 13) return hot("place", i);
	}
	// the ends of the lines, at the edge of the picture
	if (mx < PX + EDGE || mx > PX + FW - EDGE || my < PY + EDGE || my > PY + FH - EDGE) {
		let best = -1;
		let line = 0;
		let dist = 9;
		v.c.fam.forEach((f, i) => {
			const h = heightOf(f, x, y);
			const d = Math.abs(h - Math.round(h)) * f.d;
			if (d < dist) (dist = d), (best = i), (line = Math.round(h));
		});
		if (best >= 0) return hot("line", best, line);
	}
	let bi = -1;
	let bd = 7;
	path.forEach((q, i) => {
		const d = Math.hypot(x - q[0], y - q[1]);
		if (d < bd) (bd = d), (bi = i);
	});
	if (bi >= 0) {
		const at = Math.round(bi / FINE) % N;
		let key = "";
		let kd = 6.5;
		for (const e of cur.lap.ev) {
			if (!e.key || e.out || !v.s.fam[e.voice].on) continue;
			const d = Math.hypot(x - e.x, y - e.y);
			if (d < kd) (kd = d), (key = e.key);
		}
		return key ? hot("note", at, cur.variant, key) : hot("rope", at, cur.variant);
	}
	return inside(path, x, y) ? hot("inside") : hot("open");
}
const INFO: Record<Kind, [string, string]> = {
	start: ["Start", "The round begins here, on beat 1. Drag it along the rope: the notes stay, the beat moves."],
	place: ["Part", "The loop comes here for this part. Drag the box to another chord."],
	note: ["Note", "Drag along the rope: this note moves to another step. Click: silent or not. Double-click: back to normal. Drag across: bend the rope."],
	rope: ["Rope", "Pull it: the rope bends round your pull. A longer rope takes more bars."],
	line: ["Lines", "Pull to spread or squeeze this set of lines. With Shift: move it. Wider = this voice plays less often."],
	inside: ["Loop", "Drag to move the loop. Up and down: the bass and everything else. Sideways: new notes over the same bass."],
	open: ["Draw", "Draw a new loop in one stroke. Close it for a loop, leave it open for a band round your line."],
};
const pt = (e: FaceMouse): Pt => [clip(e.x, PX + 2, PX + FW - 2) - CX, clip(e.y, PY + 2, PY + FH - 2) - CY];

function mouse(e: FaceMouse, v: V): void {
	const ui = v.ui;
	if (e.type === "move" || e.type === "out") {
		ui.hot = e.type === "move" && inField(e) ? pick(v, e.x, e.y) : null;
		if (ui.hot) v.info(INFO[ui.hot.kind][0], INFO[ui.hot.kind][1]);
		else v.info(null);
		return v.redraw();
	}
	if (e.type === "down" || e.type === "dbl") {
		if (!inField(e)) return;
		const hot = pick(v, e.x, e.y);
		if (e.type === "dbl" && hot.kind === "note") {
			v.edit((s) => plain(s, hot.key!));
			ui.hot = hot;
			return;
		}
		ui.hot = hot;
		ui.drag = { hot, s: structuredClone(v.s), c: v.c, px: v.p.x, py: v.p.y, moved: false, mode: "" };
		ui.ink = hot.kind === "open" ? [pt(e)] : null;
		return;
	}
	const d = ui.drag;
	if (!d) return;
	const hot = d.hot;
	if (e.type === "drag") {
		if (!d.moved && Math.hypot(e.x - hot.x, e.y - hot.y) < 4) return;
		d.moved = true;
		const dx = e.x - hot.x;
		const dy = e.y - hot.y;
		const cur = now(v);
		if (hot.kind === "open" && ui.ink) {
			ui.ink.push(pt(e));
			const loop = ui.ink.length > 4 ? loopFromStroke(ui.ink) : null;
			if (loop) {
				const s = structuredClone(d.s);
				putLoop(s, loop, Math.min(cur.place, s.pins.length - 1), v.p.x, v.p.y);
				// a new loop gets the length that fits it: Lap goes back to Auto
				ui.prev = { s, c: core.compile(s, { p: { ...v.p, lap: 0 }, host: v.host }) };
			}
			return v.redraw();
		}
		if (hot.kind === "inside") {
			// the drag stops at the edge: some of the loop always stays in the picture
			const [x, y] = settle(v.s, cur.place, cur.variant, d.px + dx, d.py - dy);
			v.set("x", clip(x, -FW / 2, FW / 2));
			v.set("y", clip(y, -FH / 2, FH / 2));
			return;
		}
		if (hot.kind === "place") return v.edit((s) => {
			const q = d.s.pins[hot.a];
			s.pins[hot.a] = [Math.round(clip(q[0] + dx, -FW / 2 + 12 - v.p.x, FW / 2 - 12 - v.p.x)), Math.round(clip(q[1] + dy, -FH / 2 + 7 + v.p.y, FH / 2 - 7 + v.p.y))];
		});
		if (hot.kind === "line") return v.edit((s) => {
			const f = s.fam[hot.a];
			Object.assign(f, d.s.fam[hot.a]);
			if (e.shift) {
				// the lines follow the mouse, whatever way it goes
				const g = v.c.fam[hot.a];
				const by = dx * g.nx + dy * g.ny;
				nudge(s, hot.a, steep(f.dir) ? by / g.nx : by / Math.abs(g.ny));
			}
			else spread(s, hot.a, hot.b, e.x - CX, e.y - CY);
		});
		if (hot.kind === "start") {
			// nearest place on the rope (as it was when the drag began)
			const c = d.c;
			const base = c.laps[Math.max(0, forms(d.s, ctx(v)).findIndex((f) => f.pin === cur.place && f.variant === 0))].path;
			const u = uAt(base, e.x - CX, e.y - CY);
			return v.edit((s) => {
				s.rope = structuredClone(d.s.rope);
				s.pins = structuredClone(d.s.pins);
				startAt(s, u);
			});
		}
		if (hot.kind === "note" && !d.mode) {
			// along the rope = another step, across = pull. The first pixels decide.
			const n = cur.lap.path.length;
			const p = cur.lap.path[(hot.a * FINE + n - 3) % n];
			const q = cur.lap.path[(hot.a * FINE + 3) % n];
			const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
			d.mode = Math.abs(dx * (q[0] - p[0]) + dy * (q[1] - p[1])) / l >= 0.7 * Math.hypot(dx, dy) ? "along" : "across";
		}
		if (hot.kind === "note" && d.mode === "along") {
			const base = d.c.laps[cur.index];
			const ev = base.ev.find((q) => q.key === hot.key && !q.out);
			if (!ev) return;
			// how far the mouse has gone along the rope, in steps
			let du = uAt(base.path, e.x - CX, e.y - CY) - ev.u;
			du -= Math.round(du);
			return v.edit((s) => {
				s.marks = structuredClone(d.s.marks);
				moveNote(s, d.c, hot.key!, ev.step + du * d.c.S);
			});
		}
		// pull the rope; the pulled point follows the mouse, whatever round is shown
		return v.edit((s) => {
			s.rope = structuredClone(d.s.rope);
			s.pins = structuredClone(d.s.pins);
			const i = hot.b === 2 ? (N - hot.a) % N : hot.a;
			const fx = hot.b === 1 || hot.b === 3 ? -1 : 1;
			const fy = hot.b === 3 ? -1 : 1;
			const p0 = s.rope[0].slice();
			pull(s, i, dx * fx, dy * fy, 5 + Math.hypot(dx, dy) * 0.07);
			for (const q of s.pins) {
				q[0] = Math.round((q[0] + (s.rope[0][0] - p0[0]) * fx) * 10) / 10;
				q[1] = Math.round((q[1] + (s.rope[0][1] - p0[1]) * fy) * 10) / 10;
			}
		});
	}
	if (e.type === "up") {
		const prev = ui.prev;
		ui.prev = null;
		ui.ink = null;
		ui.drag = null;
		if (hot.kind === "open" && prev) {
			v.set("lap", 0);
			v.edit((s) => void Object.assign(s, { rope: prev.s.rope, pins: prev.s.pins, marks: prev.s.marks, fam: prev.s.fam }));
		} else if (hot.kind === "note" && !d.moved) v.edit((s) => silence(s, hot.key!));
		else if ((hot.kind === "rope" || d.mode === "across") && d.moved) v.edit((s) => void (s.rope = r1(smooth(resample(s.rope, N), 1))));
		ui.hot = inField(e) ? pick(v, e.x, e.y) : null;
		v.redraw();
	}
}

export const face: Face<State, Compiled, Ui> = {
	width: W,
	page: {
		title: "Lasso",
		line: "A point walks round a loop on a field of lines. Every line it crosses moves one voice: that is a note.",
		how: [
			"Draw a loop anywhere outside the loop, in one stroke. Close it, or leave it open for a band.",
			"Drag inside the loop to move it: up and down changes the bass, sideways the notes above it. The rhythm stays. Pull the rope to bend it.",
			"One note: drag its crossing along the rope = another step, click = silent, double-click = back to normal.",
			"Drag the start bar along the rope: the notes stay, the beat moves.",
			"Pull a line at the edge, or drag its sign in the text column: sideways turns, up and down spreads. Click = voice on or off.",
			"Form: + adds a part. Each part is the same loop at another place: a chord progression. Answer plays each part again, changed.",
		],
		guarantee: "Any closed loop ends on its first chord, and only one voice starts at a time.",
		keys: true,
	},
	ui: () => ({ hot: null, drag: null, ink: null, prev: null, place: 0, peek: -1, tab: 0, row: -1 }),
	draw(k, v) {
		k.background();
		field(k, v as V);
		table(k, v as V);
	},
	mouse: (e, v) => mouse(e, v as V),
};
