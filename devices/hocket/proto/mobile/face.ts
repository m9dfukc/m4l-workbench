// The strip is the mobile. Every measure means something: arm = pulses, wire = pitch (longer = lower),
// plate height = loudness, plate width = ring time, beam thickness = leverage, tilt = pulses since the last tip.
// Thick = the pulse that sounds now. Dashed = where it goes next. Tall ticks = pulses to come; a beam tips when none is left on the side in use.
import type { Kit } from "../frame/kit.ts";
import type { Face, FaceMouse, View } from "../frame/types.ts";
import { clip, degreeToMidi, noteName, pClamp, pDenorm, pMin, pNorm, pText } from "../frame/util.ts";
import { at, canSplit, canSwap, type Compiled, core, CUT, LEAD, type Leaf, locate, mirror, QMAX, QMIN, ROWS, setDegree, setHook, setKind, setShape, setStart, setUnits, SOLID, split, type State, strikes, swap, unhook, walkOf } from "./core.ts";
import { pose, type Pose, rest, type Rest, toCome } from "./layout.ts";

type Mode = "" | "pick" | "pitch" | "shape" | "lift" | "hook" | "units" | "count" | "octave";
interface Ui {
	mode: Mode;
	/** branch under the hand, branch being lifted, branch under the mouse */
	path: string;
	lift: string | null;
	over: string | null;
	/** value at the press */
	v0: number;
	/** spacing at the press: nothing moves sideways while a hand is on it */
	held: Rest | null;
	/** part that is looked at, -1 = follow the song */
	look: number;
}
type V = View<State, Compiled, Ui>;

const WELL = { x: 4, y: 4, w: 584, h: 160 };
const CEIL = 10; // the pulses to come hang on the ceiling, down to this y
const MX0 = 10;
const MX1 = 556; // right of it: the octave names
const NAMES = 584;
const PX = 604; // text column
const PW = 112;
const CR = PX + PW;
const ROW = 16;

let laid: { c: Compiled; r: Rest } | null = null;
function layout(v: V): Rest {
	const { c, ui } = v;
	if (ui.held && ui.held.hx.length === c.beams.length && ui.held.lx.length === c.leaves.length) {
		const r = { ...ui.held, hx: ui.held.hx.slice() };
		// only the hook in the hand slides along its beam
		const i = c.beams.findIndex((b) => b.path === ui.path);
		if (i >= 0) {
			const b = c.beams[i];
			const xl = b.l < 0 ? r.lx[~b.l] : r.hx[b.l];
			const xr = b.r < 0 ? r.lx[~b.r] : r.hx[b.r];
			if (ui.mode === "hook" || ui.mode === "units") r.hx[i] = Math.round(xl + ((xr - xl) * b.a) / b.n);
		}
		return r;
	}
	if (!laid || laid.c !== c) laid = { c, r: rest(c, MX0, MX1, CEIL) };
	return laid.r;
}

// ---- pitch --------------------------------------------------------------------------------------------------------
const midiOf = (v: V, i: number, p: Pose): number => degreeToMidi(v.c.leaves[i].d + Math.round(p.walk[i]), v.p.octave, v.host);
/** pitch line of a plate, in scale steps above the lowest line */
function rowOf(v: V, i: number, p: Pose): number {
	const f = v.c.leaves[i];
	if (!v.host.held.length) return f.d + p.walk[i];
	// held notes: between two degrees when the note is not in the scale
	const sc = v.host.scale;
	const st = f.midi - 48 - v.host.root - 12 * v.p.octave;
	const o = Math.floor(st / 12);
	const pc = st - 12 * o;
	let d = 0;
	while (d + 1 < sc.length && sc[d + 1] <= pc) d++;
	const hi = d + 1 < sc.length ? sc[d + 1] : 12;
	return clip(o * sc.length + d + (pc - sc[d]) / (hi - sc[d]), 0, ROWS - 1);
}
interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}
const endOf = (c: Compiled, p: Pose, i: number): number => {
	const b = c.beams.findIndex((q) => q.l === ~i || q.r === ~i);
	return c.beams[b].l === ~i ? p.yl[b] : p.yr[b];
};
/** where a plate (or lead) hangs now */
function boxOf(v: V, r: Rest, p: Pose, i: number): Box {
	const f = v.c.leaves[i];
	const end = endOf(v.c, p, i);
	if (f.k === LEAD) return { x: r.lx[i] - 4, y: Math.round(end) + 9, w: 9, h: 9 };
	const y = Math.max(Math.round(r.low - rowOf(v, i, p) * r.row) - (f.h >> 1), Math.round(end) + 4);
	return { x: r.lx[i] - (f.w >> 1), y, w: f.w, h: f.h };
}

// ---- the mobile -----------------------------------------------------------------------------------------------------
function pitchLines(k: Kit, v: V, r: Rest): void {
	const t = k.t;
	const N = v.host.scale.length;
	const dots: number[] = [];
	const ui = v.ui;
	const held = ui.mode === "pitch" ? v.c.leaves.findIndex((f) => f.path === ui.path) : -1;
	for (let d = 0; d < ROWS; d++) {
		const y = r.low - d * r.row;
		// a ladder of all degrees beside the plate that is being moved
		if (held >= 0) {
			const w = (v.c.leaves[held].w >> 1) + 4;
			dots.push(r.lx[held] - w - 3, y, 3, 1, r.lx[held] + w + 1, y, 3, 1);
		}
		if (d % N) continue;
		for (let x = WELL.x + 4; x < NAMES - 22; x += 4) dots.push(x, y, 1, 1);
		k.text(noteName(48 + v.host.root + 12 * (d / N + v.p.octave)), NAMES, y + 4, t.label, "right");
	}
	k.rects(dots, k.mix(t.paper, t.ink, 0.5));
}
/** the parts of the picture a pulse runs through: beam index * 2 + side */
function wayOf(c: Compiled, k: number): Set<number> {
	const s = new Set<number>();
	locate(c, k);
	for (let j = 0; j < c.pn; j++) s.add(c.pb[j] * 2 + (c.pr[j] < c.beams[c.pb[j]].a ? 0 : 1));
	return s;
}
/** the next step whose pulse goes to another plate */
function nextStep(c: Compiled, k: number): number {
	if (k < 0) return 0;
	const i = locate(c, k);
	for (let q = k + 1; q < k + 65; q++) if (locate(c, q) !== i) return q;
	return k + 1;
}
/** a line of dashes, 5 px on, 3 px off, starting at its end */
function dashes(k: Kit, x0: number, y0: number, x1: number, y1: number, half: number): void {
	const len = Math.hypot(x1 - x0, y1 - y0);
	const ux = (x1 - x0) / len;
	const uy = (y1 - y0) / len;
	for (let a = len; a > 0; a -= 8) {
		const b = Math.max(0, a - 5);
		const p = [x0 + ux * a, y0 + uy * a, x0 + ux * b, y0 + uy * b];
		k.fillPoly([p[0] - uy * half, p[1] + ux * half, p[2] - uy * half, p[3] + ux * half, p[2] + uy * half, p[3] - ux * half, p[0] + uy * half, p[1] - ux * half], k.t.ink);
	}
}
/** The pulses to come: they hang on the ceiling and move to the top hook. Block = strike (height = loudness), bar = the note goes on, gap = lead. */
function queue(k: Kit, v: V, r: Rest, step: number): void {
	const c = v.c;
	const X = r.hx[0];
	const P = clip(Math.floor((NAMES - X) / 8), 7, 16); // at least eight pulses fit
	const phase = v.step >= 0 && v.ui.look < 0 ? clip(v.beat / v.grid - v.step, 0, 1) : 0;
	const from = step < 0 ? 0 : step;
	const ink: number[] = [];
	for (let j = step < 0 ? 0 : 1; j <= 16; j++) {
		const q = from + j;
		const i = locate(c, q);
		const f = c.leaves[i];
		const x = Math.round(X + (j - phase) * P);
		if (f.k === LEAD || x > NAMES) continue;
		if (strikes(c, q)) ink.push(x - 1, WELL.y, 3, Math.round(7 * f.amp));
		else ink.push(Math.max(X, x - P), WELL.y, x - Math.max(X, x - P), 1);
	}
	k.rects(ink, k.t.ink);
}
function drawMobile(k: Kit, v: V, r: Rest, p: Pose, step: number): void {
	const t = k.t;
	const c = v.c;
	const on = step >= 0 ? wayOf(c, step) : new Set<number>();
	const next = wayOf(c, nextStep(c, step));
	const ink: number[] = [];
	const wire = (x: number, y0: number, y1: number, id: number) => {
		const a = Math.round(y0);
		const b = Math.round(y1);
		if (b <= a) return;
		if (on.has(id)) ink.push(x - 1, a, 3, b - a);
		else if (next.has(id)) for (let y = b; y > a; y -= 8) ink.push(x, Math.max(a, y - 5), 1, Math.min(5, y - a));
		else ink.push(x, a, 1, b - a);
	};
	ink.push(r.hx[0] - (step >= 0 ? 1 : 0), WELL.y, step >= 0 ? 3 : 1, Math.round(p.hy[0]) - WELL.y);
	for (let i = 0; i < c.beams.length; i++) {
		const b = c.beams[i];
		const X = r.hx[i] + 0.5;
		const Y = p.hy[i];
		const used = on.has(i * 2) || on.has(i * 2 + 1);
		// thickness at the hook = leverage (arm x weight), at the ends nothing
		const mom = 1 + 3 * Math.min(1, 2 * Math.sqrt((b.w * b.a * (b.n - b.a)) / (b.n * b.n)));
		for (const side of [0, 1]) {
			const ref = side ? b.r : b.l;
			const id = i * 2 + side;
			const x = ref < 0 ? r.lx[~ref] : r.hx[ref];
			const y = side ? p.yr[i] : p.yl[i];
			const thick = on.has(id);
			if (!thick && next.has(id)) dashes(k, X, Y, x + 0.5, y, 0.7);
			else {
				const h = thick ? 2.5 : mom / 2;
				const e = thick ? 2.5 : 0.7;
				const xe = x + 0.5 + (side ? 1 : -1) * (thick ? 1.5 : 0.5); // closes the corner with the wire
				k.fillPoly([X, Y - h, xe, y - e, xe, y + e, X, Y + h], t.ink);
			}
			// one tick per pulse: tall = still to come in this round, short = gone
			const arm = side ? b.n - b.a : b.a;
			for (let q = 0; q < arm; q++) {
				const unit = side ? b.a + q : q;
				const todo = toCome(unit, p.u[i], used);
				const f = (q + 0.5) / arm;
				const tx = Math.round(X + (x + 0.5 - X) * f);
				const ty = Math.round(Y + (y - Y) * f);
				if (todo) ink.push(tx - 1, ty - 5, 2, 10);
				else ink.push(tx - 1, ty - 2, 1, 4);
			}
			if (ref >= 0) wire(x, y, y + r.wire[ref], id);
			else {
				const f = c.leaves[~ref];
				const z = boxOf(v, r, p, ~ref);
				wire(x, y, z.y, id);
				if (f.k === LEAD) continue;
				if (f.k === SOLID) ink.push(z.x, z.y, z.w, z.h);
				else {
					// cut into as many pieces as pulses come in a row
					const m = Math.min(f.arm, (z.w + 1) >> 1);
					for (let q = 0; q < m; q++) {
						const x0 = Math.round((q * (z.w + 1)) / m);
						ink.push(z.x + x0, z.y, Math.round(((q + 1) * (z.w + 1)) / m) - x0 - 1, z.h);
					}
				}
			}
		}
	}
	k.rects(ink, t.ink);
	// leads: rings, they make no sound
	c.leaves.forEach((f, i) => {
		if (f.k !== LEAD) return;
		const z = boxOf(v, r, p, i);
		k.circle(z.x + 4.5, z.y + 4.5, 4, t.paper, t.ink, 1);
	});
}

// ---- gestures --------------------------------------------------------------------------------------------------------
const reset = (u: Ui) => {
	u.mode = "";
	u.path = "-";
	u.lift = u.over = null;
	u.held = null;
};
function lifting(v: V, r: Rest, p: Pose, e: FaceMouse): void {
	let best: string | null = null;
	let dist = 34 * 34;
	const near = (path: string, x: number, y: number) => {
		const q = (x - e.x) * (x - e.x) + (y - e.y) * (y - e.y);
		if (q < dist && v.ui.lift !== null && canSwap(v.s, v.ui.lift, path)) {
			dist = q;
			best = path;
		}
	};
	v.c.leaves.forEach((f, i) => {
		const z = boxOf(v, r, p, i);
		near(f.path, z.x + z.w / 2, z.y + z.h / 2);
	});
	v.c.beams.forEach((b, i) => near(b.path, r.hx[i], p.hy[i]));
	v.ui.over = best;
	v.redraw();
}
function drop(v: V): void {
	const { lift, over } = v.ui;
	if (lift && over) v.edit((s) => swap(s, lift, over));
	reset(v.ui);
	v.redraw();
}

function zones(k: Kit, v: V, r: Rest, p: Pose, step: number): void {
	const c = v.c;
	const ui = v.ui;
	const t = k.t;
	// hover = a 1-px line at the thing, nothing else
	const under = (x: number, y: number, w: number) => k.rect(x, y, w, 1, t.ink);
	k.zone({
		id: "queue", x: r.hx[0] + 8, y: WELL.y, w: NAMES - r.hx[0] - 8, h: 8, title: "The next pulses",
		text: "They arrive at the top hook from the right. Block: a plate is struck, tall = loud. Line: the note goes on. Gap: a lead, no strike.",
	});
	// wires of the plates: double-click hangs a beam in
	c.leaves.forEach((f, i) => {
		const z = boxOf(v, r, p, i);
		const y = Math.min(Math.round(endOf(c, p, i)) + 3, z.y - 13);
		const st = k.zone({
			id: "wire" + f.path, x: r.lx[i] - 7, y, w: 15, h: z.y - y, title: "Wire",
			text: "Double-click: hang a beam here. One voice becomes two that take turns; nobody else changes.",
			dbl: () => canSplit(v.s, f.path) && v.edit((s) => split(s, f.path)),
		});
		if (st.hover && canSplit(v.s, f.path)) under(r.lx[i] - 6, (y + z.y) >> 1, 13);
	});
	// beams: a zone for every bit of 13 px or more
	c.beams.forEach((b, i) => {
		for (const side of [0, 1]) {
			const ref = side ? b.r : b.l;
			const x1 = ref < 0 ? r.lx[~ref] : r.hx[ref];
			const y1 = side ? p.yr[i] : p.yl[i];
			const len = Math.abs(x1 - r.hx[i]);
			const bits = Math.max(1, Math.floor(len / 14));
			const arm = side ? b.n - b.a : b.a;
			const put = (e: FaceMouse) => {
				const s2 = e.x < r.hx[i] ? 0 : 1;
				const o = s2 ? b.r : b.l;
				const xo = o < 0 ? r.lx[~o] : r.hx[o];
				const m = s2 ? b.n - b.a : b.a;
				const q = clip(Math.floor((Math.abs(e.x - r.hx[i]) / Math.max(1, Math.abs(xo - r.hx[i]))) * m), 0, m - 1);
				const want = s2 ? b.a + q : q;
				if (want !== p.u[i]) v.edit((s) => setStart(s, b.path, b.o + want - p.u[i]));
			};
			let hot = false;
			for (let q = 0; q < bits; q++) {
				const xa = r.hx[i] + ((x1 - r.hx[i]) * q) / bits;
				const xb = r.hx[i] + ((x1 - r.hx[i]) * (q + 1)) / bits;
				const y = p.hy[i] + ((y1 - p.hy[i]) * (q + 0.5)) / bits;
				const st = k.zone({
					id: `arm${b.path}:${side}:${q}`, x: Math.min(xa, xb), y: y - 7, w: Math.abs(xb - xa), h: 14, title: `Beam ${b.a} : ${b.n - b.a}`,
					text: `${arm} pulse${arm > 1 ? "s" : ""} go to this side in every round of ${b.n}. Tall ticks are still to come. Click or drag: the beam is at this pulse now, the phrase moves against the bar.`,
					down: (e) => {
						ui.mode = "count";
						put(e);
					},
					drag: (e) => ui.mode === "count" && put(e),
					up: () => reset(ui),
				});
				if (st.hover || st.active) hot = true;
			}
			if (hot) k.line(r.hx[i] + 0.5, p.hy[i] + 7.5, x1 + 0.5, y1 + 7.5, t.ink, 1);
		}
	});
	c.beams.forEach((b, i) => {
		const y = Math.round(p.hy[i]);
		const st = k.zone({
			id: "hook" + b.path, x: r.hx[i] - 8, y: y - 8, w: 17, h: 17, title: `Hook ${b.a} : ${b.n - b.a}`,
			text: "Drag sideways: how many pulses go left and right. Up or down: more or fewer units. Double-click: take the beam off. Alt-click: turn it over. Shift-drag: swap this branch with another.",
			down: (e) => {
				if (e.alt) return v.edit((s) => mirror(s, b.path));
				ui.mode = e.shift && b.path ? "lift" : "pick";
				ui.path = b.path;
				ui.held = { ...r, hx: r.hx.slice() };
				if (ui.mode === "lift") ui.lift = b.path;
			},
			drag: (e) => {
				if (ui.mode === "lift") return lifting(v, r, p, e);
				const dx = e.x - e.x0;
				const dy = e.y - e.y0;
				if (ui.mode === "pick" && Math.max(Math.abs(dx), Math.abs(dy)) > 5) {
					ui.mode = Math.abs(dx) > Math.abs(dy) ? "hook" : "units";
					ui.v0 = b.n;
				}
				if (ui.mode === "hook") {
					const xl = b.l < 0 ? r.lx[~b.l] : r.hx[b.l];
					const xr = b.r < 0 ? r.lx[~b.r] : r.hx[b.r];
					const a = clip(Math.round(((e.x - xl) / Math.max(1, xr - xl)) * b.n), 1, b.n - 1);
					if (a !== b.a) v.edit((s) => setHook(s, b.path, a));
				} else if (ui.mode === "units") {
					const n = clip(ui.v0 - Math.round(dy / 10), 2, 8);
					if (n !== b.n) v.edit((s) => setUnits(s, b.path, n));
				}
			},
			up: () => drop(v),
			dbl: () => v.edit((s) => unhook(s, b.path)),
		});
		if (st.hover || st.active) under(r.hx[i] - 6, y + 8, 13);
		if (ui.path === b.path && (ui.mode === "hook" || ui.mode === "units")) {
			// the two numbers of the ratio, below the beam
			k.rect(r.hx[i] - 12, y + 10, 25, 11, t.paper);
			k.text(String(b.a), r.hx[i] - 3, y + 19, t.ink, "right");
			k.text(String(b.n - b.a), r.hx[i] + 5, y + 19, t.ink);
		}
	});
	c.leaves.forEach((f, i) => {
		const z = boxOf(v, r, p, i);
		const w = Math.max(15, z.w + 2);
		const h = Math.max(15, z.h + 2);
		const end = endOf(c, p, i);
		const name = noteName(v.host.held.length ? f.midi : midiOf(v, i, p));
		const st = k.zone({
			id: "leaf" + f.path, x: z.x + z.w / 2 - w / 2, y: z.y + z.h / 2 - h / 2, w, h,
			title: f.k === LEAD ? `Lead · ${f.num}/${f.den} of the pulses` : `${name} · ${f.num}/${f.den} of the pulses · rings ${Math.round(v.p.ring * f.ring)} ms`,
			text: f.k === LEAD ? "A silent weight: its pulses are rests. Drag it down: it becomes a plate again. Shift-drag: swap."
				: "Drag up or down: pitch; right up to the beam: a lead, which rests. Drag sideways: wide rings long and softly, tall hits short and hard. Double-click: one long note, or cut: a strike on every pulse. Shift-drag: swap.",
			down: (e) => {
				ui.mode = e.shift ? "lift" : "pick";
				ui.path = f.path;
				ui.held = { ...r, hx: r.hx.slice() };
				if (e.shift) ui.lift = f.path;
			},
			drag: (e) => {
				if (ui.mode === "lift") return lifting(v, r, p, e);
				const dx = e.x - e.x0;
				const dy = e.y - e.y0;
				if (ui.mode === "pick" && Math.max(Math.abs(dx), Math.abs(dy)) > 5) {
					ui.mode = Math.abs(dx) > Math.abs(dy) && f.k !== LEAD ? "shape" : "pitch";
					ui.v0 = ui.mode === "shape" ? f.q : f.d;
				}
				if (ui.mode === "shape") {
					const q = clip(ui.v0 + Math.round(dx / 14), QMIN, QMAX);
					if (q !== (at(v.s, f.path) as Leaf).q) v.edit((s) => setShape(s, f.path, q));
				} else if (ui.mode === "pitch") {
					const now = at(v.s, f.path) as Leaf;
					// into the beam = lead
					const up = e.y < end + 10;
					if (up !== (now.k === LEAD)) v.edit((s) => setKind(s, f.path, up ? LEAD : SOLID));
					if (up) return;
					const q = now.k === LEAD || f.k === LEAD ? clip(Math.round((r.low - e.y) / r.row), 0, ROWS - 1) : clip(ui.v0 - Math.round(dy / r.row), 0, ROWS - 1);
					if (q !== now.d) v.edit((s) => setDegree(s, f.path, q));
				}
			},
			up: () => drop(v),
			dbl: () => f.k !== LEAD && v.edit((s) => setKind(s, f.path, f.k === SOLID ? CUT : SOLID)),
		});
		if ((st.hover || st.active) && !ui.lift) under(z.x, Math.min(z.y + z.h + 2, WELL.y + WELL.h - 1), z.w);
		if (f.k !== LEAD && ui.path === f.path && (ui.mode === "pitch" || ui.mode === "shape")) {
			// the name stands left of the plate, so it never meets the octave names
			const tw = Math.ceil(k.measure(name));
			const tx = z.x - 10 - tw > WELL.x + 2 ? z.x - 10 - tw : z.x + z.w + 10;
			const ty = z.y + (z.h >> 1);
			k.rect(tx - 2, ty - 6, tw + 4, 12, t.paper);
			k.text(name, tx, ty + 4, t.ink);
		}
	});
	const frame = (path: string) => {
		let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
		const add = (a: number, b: number, w: number, h: number) => {
			x0 = Math.min(x0, a);
			y0 = Math.min(y0, b);
			x1 = Math.max(x1, a + w);
			y1 = Math.max(y1, b + h);
		};
		c.leaves.forEach((f, i) => {
			if (!f.path.startsWith(path)) return;
			const z = boxOf(v, r, p, i);
			add(z.x, z.y, z.w, z.h);
		});
		c.beams.forEach((b, i) => {
			if (b.path.startsWith(path)) add(r.hx[i], Math.min(p.yl[i], p.yr[i]) - 2, 1, 1);
		});
		k.frame(Math.round(x0) - 4, Math.round(y0) - 4, Math.round(x1 - x0) + 8, Math.min(163, Math.round(y1) + 4) - Math.round(y0) + 4, t.ink);
	};
	if (ui.lift) {
		frame(ui.lift);
		if (ui.over) frame(ui.over);
	}
	// octave names: drag = octave
	const st = k.zone({
		id: "octave", x: NAMES - 18, y: r.low - (ROWS - 1) * r.row - 8, w: 22, h: (ROWS - 1) * r.row + 16, title: "Octave", text: "Drag up or down: moves the whole mobile by octaves.",
		down: () => void ((ui.mode = "octave"), (ui.v0 = v.p.octave)),
		drag: (e) => v.set("octave", clip(ui.v0 + Math.round((e.y0 - e.y) / 16), -1, 1)),
		up: () => reset(ui),
		dbl: () => v.set("octave", 0),
	});
	if (st.hover || st.active) for (let d = 0; d < ROWS; d += v.host.scale.length) under(NAMES - 13, r.low - d * r.row + 6, 13);
}

// ---- text column: form and eight words ----------------------------------------------------------------------------------
let form: { c: Compiled; page: number; letters: string[]; repeats: boolean } | null = null;
/** One letter per four bars; the same letter = the same four bars. */
function letters(v: V): string[] {
	const c = v.c;
	const page = v.step < 0 ? 0 : Math.floor(v.step / (16 * c.bar));
	if (form && form.c === c && form.page === page) return form.letters;
	const seen = new Map<string, string>();
	const out: string[] = [];
	const bars = new Set<string>();
	for (let b = 0; b < 4; b++) {
		let key = "";
		let one = "";
		for (let q = 0; q < 4 * c.bar; q++) {
			const st = (page * 16 + b * 4) * c.bar + q;
			const i = locate(c, st);
			one += `${i}.${walkOf(c, i, st, c.round)} `;
			if (q % c.bar === c.bar - 1) {
				bars.add(one);
				key += one;
				one = "";
			}
		}
		if (!seen.has(key)) seen.set(key, "ABCD"[seen.size]);
		out.push(seen.get(key)!);
	}
	form = { c, page, letters: out, repeats: bars.size < 16 };
	return out;
}
function drawForm(k: Kit, v: V): void {
	const t = k.t;
	const ui = v.ui;
	const L = letters(v);
	const now = v.step < 0 ? -1 : Math.floor(v.step / (4 * v.c.bar)) % 4;
	for (let b = 0; b < 4; b++) {
		const x = PX + b * 28;
		const y = 4 + ROW;
		const on = b === now;
		if (on) k.rect(x, y, 28, 32, t.sel);
		k.text(L[b], x + 14, y + 27, on ? t.selFg : t.text, "center", 32);
		if (ui.look === b) k.frame(x, y, 28, 32, t.text);
		const st = k.zone({
			id: "part" + b, x, y, w: 28, h: 32, title: `Part ${L[b]}, bars ${b * 4 + 1} to ${b * 4 + 4}`,
			text: "Same letter = the same four bars. Click: look at the mobile as it hangs at the start of this part. Click again: follow the song.",
			down: () => {
				ui.look = ui.look === b || b === now ? -1 : b;
				v.redraw();
			},
		});
		if (st.hover || st.active) k.hline(x + 4, x + 24, y + 29, on ? t.selFg : t.text);
	}
}
function word(k: Kit, v: V, line: number, id: string, text?: string): void {
	const def = core.params.find((p) => p.id === id)!;
	const y = 4 + line * ROW;
	const i = k.inter;
	const L = def.labels;
	const st = k.zone({
		id, x: PX - 4, y, w: PW + 8, h: ROW, title: def.long ?? def.name, text: def.info,
		down: (e) => {
			if (!L) return void (i.acc = pNorm(def, v.p[id]));
			const cur = Math.round(v.p[id]);
			if (L.length === 2) return v.set(id, 1 - cur);
			if (e.shift) return v.set(id, (cur + 1) % L.length);
			i.popup = { id, labels: L, value: cur, cols: 1, rows: L.length, w: 62, hot: -1, moved: false, set: (q) => v.set(id, q), x: CR - 60, y: clip(y - cur * 15, 2, 165 - L.length * 15) };
		},
		drag: (e) => {
			if (L) return L.length > 2 ? k.popupMove(e.x, e.y) : undefined;
			i.acc = clip(i.acc - (e.dy / 150) * (e.shift || e.cmd ? 0.1 : 1), 0, 1);
			v.set(id, pClamp(def, pDenorm(def, i.acc)));
		},
		up: () => void (i.popup && i.popup.moved && k.popupPick()),
		dbl: () => v.set(id, def.def),
	});
	k.text(def.name, PX, y + 11, k.t.label);
	const s = text ?? (pMin(def) < 0 && def.unit === "%" && v.p[id] > 0 ? "+" : "") + pText(def, v.p[id]).replace("-", "−");
	k.text(s, CR, y + 11, k.t.text, "right");
	if (st.hover || st.active) k.hline(CR - Math.ceil(k.measure(s)), CR, y + 13, k.t.text);
}

export const face: Face<State, Compiled, Ui> = {
	width: 720,
	page: {
		title: "Mobile",
		line: "Pulses drop through a hanging tree of tipping beams. Each pulse reaches exactly one plate.",
		how: [
			"Thick: the pulse that sounds now. Dashed: where it goes next. Tall ticks: pulses still to come. A beam tips when no tall tick is left on the side in use.",
			"Top edge: the next pulses run to the top hook. Block = strike, line = the note goes on, gap = rest.",
			"Drag a hook along its beam: how many pulses go left before it tips. Rare = heavy: a plate that gets few pulses is louder and rings longer.",
			"Drag a plate up or down: its pitch. Right up to the beam: it becomes a lead (ring), a rest. Sideways: wide rings long and softly, tall hits short and hard.",
			"Double-click a plate: one long note, or cut: a strike on every pulse. Double-click a wire: hang a beam there. Double-click a hook: take the beam off.",
			"Click or drag on a beam: it is at that pulse now. Hook up or down: more or fewer units. Shift-drag: swap two branches.",
			"Letters: four bars each, same letter = same bars. Click: look at that part. Click again: follow the song.",
		],
		guarantee: "every pulse reaches exactly one plate, every beam hangs in balance, every note is on the scale and on the grid.",
		keys: true,
	},
	ui: () => ({ mode: "", path: "-", lift: null, over: null, v0: 0, held: null, look: -1 }),
	draw(k, v) {
		k.rect(WELL.x, WELL.y, WELL.w, WELL.h, k.t.paper);
		const r = layout(v);
		letters(v);
		// a part that is looked at hangs still at its first step
		const look = v.ui.look;
		const page = v.step < 0 ? 0 : Math.floor(v.step / (16 * v.c.bar));
		const step = look < 0 ? v.step : (page * 16 + look * 4) * v.c.bar;
		// the beams that change fall during the second half of the step and arrive exactly on the next one
		const x = look < 0 && v.step >= 0 ? clip((v.beat / v.grid - v.step - 0.45) / 0.55, 0, 1) : 0;
		const p = pose(v.c, r, step, x * x);
		pitchLines(k, v, r);
		drawMobile(k, v, r, p, step);
		queue(k, v, r, step);
		if (v.c.leaves.every((f) => f.k === LEAD)) k.text("Only leads: drag a ring down to make it a plate that sounds.", WELL.x + WELL.w / 2, 100, k.t.ink, "center");
		zones(k, v, r, p, step);
		const bars = Math.round(v.p.form);
		word(k, v, 0, "form", !form!.repeats ? (bars ? `${bars} bars, no repeat` : "Free, no repeat") : undefined);
		drawForm(k, v);
		["grid", "move", "one", "ring", "mallet", "weight", "level"].forEach((id, i) => word(k, v, 3 + i, id));
	},
};
