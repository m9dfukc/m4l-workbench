// Bond face, round 2: one wall, full height. 5 px per step, 8 bars wide. Solid = a brick, gap = mortar, empty = nobody plays.
// A brick that sounds is inverted. The joint above a brick is squeezed thin when much wall rests on it (= loud).
import type { Kit } from "../frame/kit.ts";
import type { Face, FaceMouse, ParamDef, View } from "../frame/types.ts";
import { clip, degreeToMidi, NOTE_NAMES, noteName, pClamp, pDenorm, pNorm, pText, wrap } from "../frame/util.ts";
import { BAR, BARS, bondName, BONDS, COL, COURSES, GAUGE_MAX, GAUGE_MIN, layAll, MIN, relay, RUBBLE, shiftCourse, SKY, soundSteps, STEPS, W, WALLS, type Compiled, type Event, type State } from "./core.ts";

interface Ui {
	/** half of the piece shown while stopped */
	page: number;
	hot: Spot | null;
	drag: Drag | null;
}
/** What lies under the mouse. */
interface Spot {
	kind: "joint" | "brick" | "hole" | "sky" | "foot" | "line";
	c: number;
	/** index of the joint in the course */
	j: number;
	/** quarter-note column, 0 .. SKY-1 */
	q: number;
}
interface Drag extends Spot {
	s0: State;
	/** position of every joint before the drag, "c:j" -> x */
	before: Record<string, number>;
	moved: boolean;
	/** a brick: across = move the row, along the height = draw the skyline */
	axis: "" | "x" | "y";
	/** where the drag began, in steps of the picture */
	from: number;
}
type V = View<State, Compiled, Ui>;

const X = 28; // left edge of the wall
const PX = 5; // pixels per step
const SHOW = 128; // steps in the picture (8 bars = two turns)
const WW = SHOW * PX; // 640
const HS = [28, 26, 24, 22, 20, 18, 16]; // course heights, bottom first: the foot carries more
const YB = 157; // foot of the wall
const LINE = 163; // the ground line, 1 px per scale step
const R0 = 680; // text column
const R1 = 776;
const TOPS: number[] = [];
for (let c = 0, y = YB; c < COURSES; c++) TOPS.push((y -= HS[c]));
/** text baseline of a course row, and of the row on the ground line (7) */
const line = (row: number) => (row < COURSES ? TOPS[row] + ((HS[row] + 8) >> 1) : 166);
/** mortar above a brick in px: 1 = much wall rests on it, 3 = hardly any */
const mortar = (press: number) => (press >= 4 ? 1 : press >= 2.5 ? 2 : 3);

/** absolute step of the playhead (stopped: start of the shown half) */
const nowOf = (v: V) => (v.step < 0 ? v.ui.page * SHOW : wrap(v.beat / v.grid, STEPS));
/** absolute step shown in wall column p (pixels): left of the playhead it is the next half already */
function stepAt(v: V, p: number): number {
	const now = nowOf(v);
	const half = Math.floor(now / SHOW);
	const col = p / PX;
	return wrap((col + 1e-6 < now - half * SHOW ? half + 1 : half) * SHOW + col, STEPS);
}

// ---- drawing ---------------------------------------------------------------------------------------------------
/** run over the pixels p0 .. p1 (unwrapped) in pieces that fit between the two ends of the picture */
function pieces(p0: number, p1: number, f: (x: number, n: number, first: boolean) => void): void {
	for (let p = p0; p < p1; ) {
		const at = wrap(p, WW);
		const n = Math.min(p1 - p, WW - at);
		f(X + at, n, p === p0);
		p += n;
	}
}
function drawWall(k: Kit, v: V): void {
	const now = nowOf(v);
	const live = v.step >= 0;
	const ink = k.t.ink;
	const solid: number[] = [];
	const cut: number[] = []; // mortar: wall colour taken away again
	const frame: number[] = [];
	const inner: number[] = [];
	const dr = v.ui.drag;
	plumb(k, v, true);
	for (let c = 0; c < COURSES; c++) {
		const y = TOPS[c];
		const h = HS[c];
		for (const e of v.c.ev[c]) {
			if (!e.stands) continue;
			const len = e.brick.len;
			for (const o of [-STEPS, 0, STEPS]) {
				const at = e.at + o;
				if (at + len <= now || at >= now + SHOW) continue;
				const p0 = Math.round(Math.max(at, now) * PX);
				const p1 = Math.round(Math.min(at + len, now + SHOW) * PX);
				pieces(p0, p1, (x, n) => solid.push(x, y, n, h));
				if (at >= now) joint(cut, dr, v, c, e, at, y, h);
				// mortar on top, when at least one brick stands on it (so every brick stays a plain rectangle)
				if (covered(v, e)) pieces(p0, p1, (x, n) => cut.push(x, y, n, mortar(e.press)));
				if (live && at <= now) {
					const p2 = Math.min(Math.round((at + soundSteps(len, v.p.ring)) * PX), p1);
					// what is left of the sound: the brick inverted, inside a 1-px frame
					if (p2 > p0 + 2)
						pieces(p0, p2, (x, n, first) => {
							frame.push(x, y + (c < COURSES - 1 ? 1 : 0), n, h - 1);
							if (n > 2) inner.push(x + (first ? 0 : 1), y + 2, Math.max(0, n - (first ? 1 : 2)), h - 4);
						});
				}
			}
		}
	}
	k.rects(solid, ink);
	k.rects(cut, k.t.bg);
	k.rects(frame, ink);
	k.rects(inner, k.t.paper);
	drawNames(k, v, now);
	plumb(k, v, false);
}
/** does a standing brick of the row above rest on this one? */
function covered(v: V, e: Event): boolean {
	for (const u of v.c.ev[e.brick.c + 1] ?? []) {
		if (!u.stands) continue;
		const d = wrap(u.at - e.at, STEPS);
		if (d < e.brick.len || STEPS - d < u.brick.len) return true;
	}
	return false;
}
/** the vertical mortar line at the left end of a brick; a joint you hold, or one that your drag pushed, opens as a crack */
function joint(cut: number[], dr: Drag | null, v: V, c: number, e: Event, at: number, y: number, h: number): void {
	const b = e.brick;
	const hot = v.ui.hot;
	const pushed = dr && dr.kind === "joint" && dr.before[c + ":" + b.j] !== undefined && dr.before[c + ":" + b.j] !== b.x;
	const wide = pushed || (hot && hot.kind === "joint" && hot.c === c && hot.j === b.j);
	const x = X + wrap(at * PX, WW);
	cut.push(x - (wide ? 1 : 0), y, wide ? 3 : 1, h);
}
/** dotted line through the whole height on the step of the joint you hold: no other joint may be here */
function plumb(k: Kit, v: V, behind: boolean): void {
	const d = v.ui.drag;
	if (!d || d.kind !== "joint") return;
	const b = v.c.wall[d.c].find((q) => q.j === d.j);
	if (!b) return;
	const x = X + wrap(b.x, SHOW) * PX;
	for (const at of [x, x + W * PX]) {
		if (at >= X + WW) continue;
		// behind the wall: ink (seen in the air); in front: background colour (seen on bricks)
		for (let y = behind ? 2 : 4; y < YB; y += 8) k.rect(at, y, 1, 4, behind ? k.t.ink : k.t.bg);
	}
}
/** note names in the row under the mouse */
function drawNames(k: Kit, v: V, now: number): void {
	const src = v.ui.drag ?? v.ui.hot;
	if (!src || (src.kind !== "joint" && src.kind !== "brick" && src.kind !== "hole")) return;
	const c = src.c;
	for (const e of v.c.ev[c])
		for (const o of [-STEPS, 0, STEPS]) {
			const at = e.at + o;
			const x = wrap(at * PX, WW);
			const name = noteName(degreeToMidi(e.degree, 0, v.host));
			const room = Math.min(e.brick.len * PX, WW - x, (now + SHOW - at) * PX);
			if (e.stands && at >= now && at < now + SHOW && room >= k.measure(name) + 8) k.text(name, X + x + 4, line(c), k.t.paper);
		}
}
/** one line, 16 bars: its height is the note the wall stands on, the dark part is what the wall shows */
function drawLine(k: Kit, v: V): void {
	const now = nowOf(v);
	const bw = WW / BARS;
	for (let b = 0; b < BARS; b++) {
		const g = clip(v.s.ground[b], -5, 5);
		const rel = wrap(b * BAR - now, STEPS);
		const inside = rel < SHOW || rel > STEPS - BAR;
		const st = k.zone({ id: "g" + b, x: X + b * bw, y: YB + 1, w: bw, h: 11, title: "Bar " + (b + 1) + ": " + NOTE_NAMES[wrap(degreeToMidi(v.s.ground[b] + v.p.ground, 0, v.host), 12)], text: "The note this bar stands on. Drag up or down to change the harmony, sideways to copy it. Click to see this half of the piece.", down: () => lineDown(v, b), drag: (e) => lineDrag(v, b, e), up: () => (v.ui.drag = null), dbl: () => v.edit((s) => void (s.ground[b] = 0)) });
		const name = NOTE_NAMES[wrap(degreeToMidi(v.s.ground[b] + v.p.ground, 0, v.host), 12)];
		if (st.hover || st.active) {
			// the bar under the mouse says its note instead of drawing its line
			k.text(name, X + b * bw + 4, line(7), k.t.ink);
			continue;
		}
		const col = inside ? k.t.ink : k.t.inactive;
		k.rect(X + b * bw, LINE - g, bw, 1, col);
		if (b > 0) {
			const p = clip(v.s.ground[b - 1], -5, 5);
			if (p !== g) k.rect(X + b * bw, LINE - Math.max(p, g), 1, Math.abs(p - g) + 1, col);
		}
	}
}

// ---- texts -----------------------------------------------------------------------------------------------------
function rowZone(k: Kit, id: string, x0: number, x1: number, row: number, z: { title: string; text: string; down?: (e: FaceMouse) => void; drag?: (e: FaceMouse) => void; up?: (e: FaceMouse) => void; dbl?: () => void }) {
	return row < COURSES ? k.zone({ id, x: x0, y: TOPS[row], w: x1 - x0, h: HS[row], ...z }) : k.zone({ id, x: x0, y: YB, w: x1 - x0, h: 12, ...z });
}
function popup(k: Kit, id: string, labels: string[], value: number, x: number, row: number, set: (i: number) => void): void {
	let w = 40;
	for (const s of labels) w = Math.max(w, Math.ceil(k.measure(s)) + 16);
	const h = labels.length * 15 + 2;
	k.inter.popup = { id, labels, value, cols: 1, rows: labels.length, w, hot: -1, moved: false, set, x: clip(x, 2, k.w - w - 2), y: clip(line(row) - 12 - Math.max(0, value) * 15, 2, k.h - h - 2) };
}
const popupDrag = (k: Kit) => ({
	drag: (e: FaceMouse) => k.popupMove(e.x, e.y),
	up: () => {
		if (k.inter.popup && k.inter.popup.moved) k.popupPick();
	},
});
/** left column: only the note of each row. Up/down = note, sideways = brick length, click = bond */
let grip: { c: number; s0: State; axis: string } | null = null;
function drawNotes(k: Kit, v: V): void {
	for (let c = 0; c < COURSES; c++) {
		const q = v.s.courses[c];
		const st = rowZone(k, "note" + c, 0, X - 1, c, {
			title: `${bondName(q.bond)}, whole brick ${q.gauge} steps, note ${noteName(degreeToMidi(q.root, 0, v.host))}`,
			text: "Drag up or down: the note of this row. Drag sideways: the length of its bricks. Click: choose its bond (the pattern of brick lengths).",
			down: () => (grip = { c, s0: JSON.parse(JSON.stringify(v.s)), axis: "" }),
			drag: (e) => {
				if (!grip) return;
				const dx = e.x - e.x0;
				const dy = e.y - e.y0;
				if (!grip.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 4) grip.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
				const old = grip.s0.courses[c];
				if (grip.axis === "y") {
					const d = clip(old.root - Math.round(dy / 8), -14, 24);
					if (d !== v.s.courses[c].root) v.edit((s) => void (s.courses[c].root = d));
				} else if (grip.axis === "x") {
					const n = clip(old.gauge + Math.round(dx / 8), GAUGE_MIN, GAUGE_MAX);
					if (n !== v.s.courses[c].gauge)
						v.edit((s) => {
							s.courses[c].gauge = n;
							relay(s.courses[c]);
						});
				}
			},
			up: (e) => {
				if (grip && !grip.axis && Math.abs(e.x - e.x0) + Math.abs(e.y - e.y0) < 5)
					popup(k, "bond" + c, BONDS.map((b) => b.name), q.bond === RUBBLE ? -1 : q.bond, X + 2, c, (i) => v.edit((s) => {
						s.courses[c].bond = i;
						relay(s.courses[c]);
					}));
				grip = null;
			},
		});
		k.text(noteName(degreeToMidi(q.root, 0, v.host)), X - 4, line(c), st.hover || st.active ? k.t.ink : k.t.text, "right");
	}
}
function paramRow(k: Kit, v: V, id: string, row: number): void {
	const def = (v as unknown as { defs: Record<string, ParamDef> }).defs[id];
	const info = { title: def.long ?? def.name, text: def.info };
	const i = k.inter;
	const st = def.labels
		? rowZone(k, id, R0 - 4, R1 + 4, row, { ...info, down: () => popup(k, id, def.labels!, v.p[id], R1 - 50, row, (n) => v.set(id, n)), ...popupDrag(k) })
		: rowZone(k, id, R0 - 4, R1 + 4, row, {
				...info,
				down: () => void (i.acc = pNorm(def, v.p[id])),
				drag: (e) => {
					i.acc = clip(i.acc - (e.dy / 140) * (e.shift ? 0.1 : 1), 0, 1);
					v.set(id, pClamp(def, pDenorm(def, i.acc)));
				},
				dbl: () => v.set(id, def.def),
			});
	k.text(def.name, R0, line(row), k.t.label);
	k.text(pText(def, v.p[id]), R1, line(row), st.hover || st.active ? k.t.ink : k.t.text, "right");
}
/** name of the textbook wall, if the whole wall is one */
function wallName(s: State): string {
	const w = WALLS.find((q) => s.courses.every((r, c) => r.bond === q.bond(c) && r.shift === wrap(q.shift(c, r.gauge), W)));
	return w ? w.name : "Own";
}
function drawPattern(k: Kit, v: V, row: number): void {
	const st = rowZone(k, "pattern", R0 - 4, R1 + 4, row, {
		title: "Pattern", text: "Builds the whole wall again in a brick pattern from real bricklaying. Notes, skyline and harmony stay.",
		down: () => popup(k, "pattern", WALLS.map((w) => w.name), -1, R0 - 4, row, (i) => v.edit((s) => layAll(s, i, 10))),
		...popupDrag(k),
	});
	k.text("Pattern", R0, line(row), k.t.label);
	k.text(wallName(v.s), R1, line(row), st.hover || st.active ? k.t.ink : k.t.text, "right");
}

// ---- mouse on the wall -----------------------------------------------------------------------------------------
function spotAt(v: V, mx: number, my: number): Spot | null {
	if (mx < X || mx >= X + WW) return null;
	const p = mx - X;
	const step = stepAt(v, p);
	const q = Math.floor(step / COL);
	const none = { c: 0, j: 0, q };
	if (my >= YB + 1) return { kind: "line", ...none };
	if (my >= YB - 7) {
		// only where the ground is free, or to open the wall
		return { kind: "foot", ...none };
	}
	let c = 0;
	while (c < COURSES && my < TOPS[c]) c++;
	if (c >= COURSES) return { kind: "sky", ...none, c: COURSES };
	const col = wrap(Math.floor((p / PX) * 1000) / 1000, W);
	const row = v.c.wall[c];
	const b = row.find((r) => wrap(col - r.x, W) < r.len);
	if (!b) return { kind: "sky", c, j: 0, q };
	const e = v.c.ev[c].find((r) => r.brick === b && wrap(step - r.at, STEPS) < b.len);
	if (!e) return null;
	const mid = Math.floor(wrap(e.at + b.len / 2, STEPS) / COL);
	const under = c < Math.min(v.p.height, v.s.sky[mid]);
	if (!under) return { kind: "sky", c, j: b.j, q };
	if (c < v.s.gate[mid]) return { kind: "foot", c, j: b.j, q };
	const left = wrap(col - b.x, W) * PX;
	const right = b.len * PX - left;
	if (left < 5.5) return { kind: "joint", c, j: b.j, q };
	if (right <= 5.5) {
		const nx = row[(row.indexOf(b) + 1) % row.length];
		return { kind: "joint", c, j: nx.j, q };
	}
	return { kind: b.out ? "hole" : "brick", c, j: b.j, q };
}
const INFO: Record<Spot["kind"], [string, string]> = {
	joint: ["Joint", "Drag it: the rhythm of this voice changes. One brick gets shorter (higher), the other longer (lower). Joints in the way move aside."],
	brick: ["Brick", "Click: take it out. Drag sideways: move the row. Drag up or down: draw the skyline."],
	hole: ["Hole", "Click to put the brick back."],
	sky: ["Skyline", "Draw how high the wall stands. What stands, plays."],
	foot: ["Arch", "Drag up from the ground: the low voices stop here."],
	line: ["Ground line", "The note each bar stands on. Drag a bar up or down."],
};
function tell(v: V, m: FaceMouse, h: Spot | null): void {
	if (!h) return v.info(null);
	let title = INFO[h.kind][0];
	let text = INFO[h.kind][1];
	if (h.kind === "brick") {
		const step = stepAt(v, clip(m.x - X, 0, WW - 1));
		const e = v.c.ev[h.c].find((q) => q.stands && q.brick.j === h.j && wrap(step - q.at, STEPS) < q.brick.len);
		if (e) {
			title = `${noteName(degreeToMidi(e.degree, 0, v.host))}, ${e.brick.len} steps`;
			const laps = e.laps.map((l) => Math.round(l * e.brick.len) + "/" + e.brick.len).join(", ");
			text = `Loudness ${Math.round(e.vel * 100)} %, carries ${e.press.toFixed(1)} rows. ${laps ? "Joints above it at " + laps + " of its length." : "No joint above it: a plain tone."} ${text}`;
		}
	}
	v.info(title, text);
}
function paint(v: V, gate: boolean, q0: number, q1: number, h: number): void {
	const n = clip(Math.round(h), 0, COURSES);
	const lo = Math.min(q0, q1);
	const hi = Math.max(q0, q1);
	const list = gate ? v.s.gate : v.s.sky;
	let same = true;
	for (let q = lo; q <= hi; q++) if (list[q] !== n) same = false;
	if (same) return;
	v.edit((s) => {
		for (let q = lo; q <= hi; q++) (gate ? s.gate : s.sky)[q] = n;
	});
}
/** number of courses under the mouse, as a height */
function heightAt(my: number): number {
	let c = 0;
	while (c < COURSES && my < TOPS[c]) c++;
	if (c >= COURSES) return COURSES;
	const part = (TOPS[c] + HS[c] - my) / HS[c];
	return c + clip(part, 0, 1);
}
const colAt = (v: V, mx: number) => Math.floor(stepAt(v, clip(mx - X, 0, WW - 1)) / COL);
let lastQ = 0;
function mouse(e: FaceMouse, v: V): void {
	const ui = v.ui;
	if (e.type === "move" || e.type === "out") {
		ui.hot = e.type === "out" ? null : spotAt(v, e.x, e.y);
		return tell(v, e, ui.hot);
	}
	if (e.type === "down" || e.type === "dbl") {
		const sp = spotAt(v, e.x, e.y);
		ui.hot = sp;
		if (!sp || sp.kind === "line") return;
		const before: Record<string, number> = {};
		for (const row of v.c.wall) for (const b of row) before[b.c + ":" + b.j] = b.x;
		ui.drag = { ...sp, s0: JSON.parse(JSON.stringify(v.s)), before, moved: false, axis: "", from: sp.q };
		lastQ = sp.q;
		if (sp.kind === "sky") paint(v, false, sp.q, sp.q, heightAt(e.y));
		return;
	}
	const d = ui.drag;
	if (!d) return;
	if (e.type === "drag") {
		const dx = e.x - e.x0;
		const dy = e.y - e.y0;
		if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
		if (!d.moved) d.axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
		d.moved = true;
		if (d.kind === "joint") return dragJoint(v, d, e);
		if ((d.kind === "brick" || d.kind === "hole") && d.axis === "x") {
			const n = Math.round(dx / PX);
			const q0 = d.s0.courses[d.c];
			if (wrap(v.s.courses[d.c].shift - q0.shift - n, W) !== 0)
				v.edit((s) => {
					s.courses[d.c] = JSON.parse(JSON.stringify(q0));
					shiftCourse(s.courses[d.c], n);
				});
			return;
		}
		const q = colAt(v, e.x);
		// never paint across the jump from the end of the picture to its start
		paint(v, d.kind === "foot", Math.abs(q - lastQ) > SKY / 4 ? q : lastQ, q, heightAt(e.y));
		lastQ = q;
		return;
	}
	if (e.type === "up") {
		if (!d.moved && (d.kind === "brick" || d.kind === "hole"))
			v.edit((s) => {
				const j = s.courses[d.c].joints[d.j];
				j.out = !j.out;
			});
		ui.drag = null;
		ui.hot = spotAt(v, e.x, e.y);
	}
}
function dragJoint(v: V, d: Drag, e: FaceMouse): void {
	const row = v.c.wall[d.c];
	const x0 = d.before[d.c + ":" + d.j];
	// stay between the neighbours of the start
	let lo = -W;
	let hi = W;
	for (const b of row) {
		if (b.j === d.j) continue;
		const at = d.before[d.c + ":" + b.j];
		if (at === undefined) continue;
		const r = wrap(at - x0, W);
		hi = Math.min(hi, r - MIN);
		lo = Math.max(lo, r - W + MIN);
	}
	const n = clip(Math.round((e.x - e.x0) / PX), lo, hi);
	const cur = v.s.courses[d.c];
	const old = d.s0.courses[d.c];
	// back at the start: nothing happened
	const want = n === 0 ? old.joints[d.j].x : wrap(x0 + n, W);
	const bond = n === 0 ? old.bond : RUBBLE;
	if (cur.joints[d.j].x === want && cur.bond === bond) return;
	v.edit((s) => {
		s.courses[d.c].bond = bond;
		s.courses[d.c].joints[d.j].x = want;
	});
}
let groundFrom = 0;
function lineDown(v: V, b: number): void {
	groundFrom = v.s.ground[b];
	if (v.step < 0) v.ui.page = b < BARS / 2 ? 0 : 1;
}
function lineDrag(v: V, b: number, e: FaceMouse): void {
	const n = clip(groundFrom + Math.round((e.y0 - e.y) / 8), -7, 7);
	const to = clip(Math.floor((e.x - X) / (WW / BARS)), 0, BARS - 1);
	const lo = Math.min(b, to);
	const hi = Math.max(b, to);
	let same = true;
	for (let i = lo; i <= hi; i++) if (v.s.ground[i] !== n) same = false;
	if (!same)
		v.edit((s) => {
			for (let i = lo; i <= hi; i++) s.ground[i] = n;
		});
}

export const face: Face<State, Compiled, Ui> = {
	width: 780,
	page: {
		title: "Bond",
		line: "A wall is the score. Every brick is a note, each row is a voice.",
		how: [
			"Read it left to right. A short brick is a high note, a long brick is a low one.",
			"Drag a joint to change a rhythm. Joints in the way move aside, so two voices never start together.",
			"Click a brick to take it out: that is a rest.",
			"Draw the top of the wall: what stands, plays. Drag up from the ground to open an arch: the low voices stop.",
			"A brick that carries much wall is loud. The joint above it is squeezed thin.",
			"The line at the bottom is the harmony of all 16 bars. The left column is the note of each row.",
		],
		guarantee: "with Avoid on all rows, no two voices ever start together. Every note is on the scale and on the grid.",
	},
	ui: () => ({ page: 0, hot: null, drag: null }),
	draw(k, v) {
		drawNotes(k, v);
		drawWall(k, v);
		drawLine(k, v);
		drawPattern(k, v, 6);
		["break", "pitch", "ring", "bow", "tone", "weight"].forEach((id, i) => paramRow(k, v, id, 5 - i));
		paramRow(k, v, "rate", 7);
	},
	mouse,
};
