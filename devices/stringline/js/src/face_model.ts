// face_model: the picture (584 x 160) and the text column, ported from the prototype (devices/hocket/proto/stringline/face.ts).
// The picture: 10 rows of 16 px. Bar numbers, 8 stations, one pad per train. The text column: form, Hold; the rows below
// are native live.* boxes (stringline_paint_row.ts). Family rules: devices/hocket/docs/concepts/family.md.
// New here: the name of the line in the top left cell; a click opens the text page (lines, scales, root notes).
import { type Compiled, type State } from "./core_model.ts";
import { Mirror, type Path, planned, type Stand } from "./graph_model.ts";
import { clip, type FaceMouse, type Kit, wrap } from "./kit_model.ts";
import { NOTE_NAMES, noteName, SCALE_NAMES } from "./music_model.ts";
import type { Ev, Sim } from "./ops_model.ts";
import { isUp, makePlan, PARTS, type Plan, ROWS, type Train, TRAINS } from "./plan_model.ts";
import { LINES } from "./scenes_model.ts";
import { copy } from "./state_model.ts";

const ROW = 16;
const PX = 4; // picture
const PY = 4;
const PW = 584;
const NX = 44; // station names end here
const GX = 60; // graph
const GW = 512;
const CX = 604; // text column
const CW = 112;
const ORANGE = "#ff5a00";
const GRID_NAMES = ["1/8", "1/16", "1/32"];
const STEP_NAMES = ["16", "32", "64"];
const HOLD_ALL = TRAINS + 2;

const top = (row: number) => PY + ROW * row; // text row 0 .. 9
const TOP = top(1); // graph
const BOTTOM = top(9);
/** centre of a station */
const Y = (r: number) => top(ROWS - r) + 8;
const base = (row: number) => top(row) + 11;

type Kind = "stand" | "pass" | "line" | "head" | "tail" | "none";
interface Hit {
	kind: Kind;
	train: number;
	row: number;
	path?: Path;
	stand?: Stand;
	at?: number;
}
interface Drag {
	hit: Hit;
	moved: boolean;
	axis: "" | "x" | "y";
	before: State;
	plan: Plan;
	draw?: { a: number; rowA: number; b: number; rowB: number } | null;
}
/** something that stays on the picture until the mouse goes on; id = control it was over */
interface Note {
	x: number;
	y: number;
	id?: string | null;
}
export interface Ui {
	sel: number;
	/** part that is looked at; follow: the playing one while the song runs */
	part: number;
	follow: boolean;
	hover: Hit | null;
	drag: Drag | null;
	/** Hold pad under the mouse: value of Hold, 0 = none */
	over: number;
	pad: number;
	list: { from: number; to: number; x: number } | null;
	acc: number;
	moved: boolean;
	/** the last click on a train number */
	tap: { train: number; part: number } | null;
	/** the plan before the last edit: its lines stay as grey lines until the mouse goes on */
	was: Note & { plan: Plan } | null;
	say: Note & { text: string } | null;
	/** the text page is open */
	page: boolean;
}
export const newUi = (): Ui => ({ sel: -1, part: 0, follow: true, hover: null, drag: null, over: 0, pad: 0, list: null, acc: 0, moved: false, tap: null, was: null, say: null, page: false });

/** what the face reads and does */
export interface V {
	s: State;
	c: Compiled;
	p: { steps: number; grid: number; voice: number; hlen: number; hold: number; line: number; scale: number; root: number };
	/** root note and name of the scale that is heard, with Scale on Live too */
	heard: { root: number; scale: number };
	ui: Ui;
	playing: boolean;
	/** song position in beats */
	beat: number;
	/** step that was played last, -1 = stopped */
	step: number;
	/** beats per step */
	grid: number;
	sim: Sim;
	ev: Ev[];
	set(id: "hold" | "line" | "scale" | "root", value: number): void;
	edit(fn: (s: State) => void): void;
	info(title: string | null, text?: string): void;
}
const none: Hit = { kind: "none", train: -1, row: -1 };
const mirror = new Mirror();

const steps = (v: V) => v.c.plan.L;
const dxOf = (v: V) => GW / steps(v);
const playing = (v: V) => (v.step >= 0 ? Math.floor(v.step / steps(v)) % PARTS : -1);
const shownPart = (v: V) => (v.ui.follow && playing(v) >= 0 ? playing(v) : v.ui.part);
const isNow = (v: V) => v.step >= 0 && shownPart(v) === playing(v);
const nowAt = (v: V) => (isNow(v) ? wrap(v.beat / v.grid, steps(v)) : -1);
const one = (v: V) => v.p.voice > 0;
const barH = (cars: number) => 2 + 2 * cars; // 4 6 8 10

function pictures(v: V): { plan: Path[]; real: Path[] | null } {
	const plan = planned(v.c.plan, shownPart(v), one(v));
	if (v.step < 0) return { plan, real: null };
	const real = mirror.update(v.c, v.sim, v.ev, one(v));
	return { plan, real: isNow(v) ? real : null };
}

// ---- geometry of a path ------------------------------------------------------------------------------------------
const midY = (s: Stand) => Y(s.row) + s.lane * 4;
const thick = (s: Stand, cars: number) => (s.lane ? Math.min(6, barH(cars)) : barH(cars));

/** open: nothing is filled (what would happen) */
function drawPath(k: Kit, v: V, p: Path, color: string, lateColor: string, w: number, open = false): void {
	const dx = dxOf(v);
	const L = steps(v);
	const cars = v.c.trains[p.train].cars;
	const block = (x0: number, x1: number, y: number, h: number, c: string, filled: boolean) => {
		if (x1 <= x0) return;
		if (filled) k.rect(x0, y, x1 - x0, h, c);
		else {
			k.rect(x0, y, x1 - x0, h, k.t.paper);
			k.frame(x0, y, x1 - x0, h, c);
		}
	};
	p.stands.forEach((s, i) => {
		const t = p.stands[i + 1];
		if (t) runLine(k, v, s, t, s.m < s.b ? lateColor : color, w);
	});
	p.stands.forEach((s) => {
		const a = Math.max(0, s.a);
		const b = Math.min(L, s.b);
		if (b <= a) return;
		const h = thick(s, cars);
		const y = midY(s) - h / 2;
		const x = (q: number) => Math.round(GX + clip(q, a, b) * dx);
		const x1 = x(b) - (s.cut && s.b <= L ? 1 : 0);
		const at = (q: number) => Math.min(x(q), x1);
		// filled = it sounds, open = it stands silent (One voice); orange = later than planned
		const cuts = [a, clip(s.m, a, b), clip(s.e, a, b), b].sort((q, r) => q - r);
		for (let j = 0; j < 3; j++) block(at(cuts[j]), at(cuts[j + 1]), y, h, cuts[j] >= s.m ? lateColor : color, cuts[j] < s.e && !open);
	});
}
/** the line from one stand to the next */
function runLine(k: Kit, v: V, s: Stand, t: Stand, color: string, w: number): void {
	const dx = dxOf(v);
	const a = Math.max(s.b, 0);
	const b = Math.min(t.a, steps(v));
	if (b <= a || t.a <= s.b) return;
	const f = (x: number) => midY(s) + ((midY(t) - midY(s)) * (x - s.b)) / (t.a - s.b);
	k.poly([GX + a * dx, f(a), GX + b * dx, f(b)], color, w);
}
/** one hairline: where a train should be, or where it was before the last edit */
function ghost(k: Kit, v: V, p: Path, color: string): void {
	const dx = dxOf(v);
	const L = steps(v);
	p.stands.forEach((s, i) => {
		const a = Math.max(0, s.a);
		const b = Math.min(L, s.b);
		if (b > a) k.hline(GX + a * dx, GX + b * dx, Y(s.row), color);
		const t = p.stands[i + 1];
		if (t) runLine(k, v, { ...s, lane: 0 }, { ...t, lane: 0 }, color, 1);
	});
}
const pathKey = (p: Path) => p.stands.map((s) => [s.row, s.a, s.b].join()).join(";");

/** bar, or bar.beat where a part begins inside a bar (as Live writes it); four beats in a bar */
const barName = (step: number, perBar: number, beat: number) => {
	const bar = String(Math.floor(step / perBar) + 1);
	return step % perBar ? bar + "." + (Math.floor((step % perBar) / beat) + 1) : bar;
};
// ---- drawing -----------------------------------------------------------------------------------------------------
function drawGraph(k: Kit, v: V): void {
	const ink = k.t.ink;
	const paper = k.t.paper;
	const tone = (a: number) => k.mix(paper, ink, a);
	const L = steps(v);
	const dx = dxOf(v);
	const ui = v.ui;
	const now = nowAt(v);
	const perBar = Math.round(4 / v.grid);
	const beat = Math.round(1 / v.grid);
	// time and stations: far behind
	const from = shownPart(v) * L; // step of the left edge in the form
	for (let s = 0; s <= L; s += beat) k.vline(GX + s * dx, TOP, BOTTOM, tone((from + s) % perBar === 0 ? 0.2 : 0.08));
	for (let s = 0; s < L; s++) if (s === 0 || (from + s) % perBar === 0) k.text(barName(from + s, perBar, beat), GX + s * dx, base(0), tone(0.6));
	for (const r of v.c.plan.st) {
		if (v.c.stations[r].tracks === 2) {
			k.hline(GX, GX + GW + 1, Y(r) - 2, tone(0.15));
			k.hline(GX, GX + GW + 1, Y(r) + 1, tone(0.15));
		} else k.hline(GX, GX + GW + 1, Y(r), tone(0.15));
	}
	const { plan, real } = pictures(v);
	const lateTrains = new Set<number>();
	if (real) for (const p of real) if (p.late) lateTrains.add(p.train);
	const shown = real ? plan.filter((p) => !lateTrains.has(p.train)).concat(real.filter((p) => lateTrains.has(p.train))) : plan;
	const faded = (t: number) => ui.sel >= 0 && ui.sel !== t;
	// before the last edit, and where late trains should be
	if (ui.was) {
		const keys = new Set(plan.map(pathKey));
		if (ui.was.plan.L === L) for (const p of planned(ui.was.plan, shownPart(v))) if (!keys.has(pathKey(p))) ghost(k, v, p, tone(0.5));
	}
	for (const p of plan) if (lateTrains.has(p.train)) ghost(k, v, p, tone(0.4));
	for (const pass of [true, false])
		for (const p of shown) if (faded(p.train) === pass) drawPath(k, v, p, pass ? tone(0.3) : ink, pass ? k.mix(paper, ORANGE, 0.45) : ORANGE, 2);
	// the mouse is on a Hold pad: what would happen
	if (ui.over && !ui.pad && now >= 0) {
		const t = ui.over === 1 ? mirror.target(v.c.plan, v.step) : ui.over === HOLD_ALL ? -1 : ui.over - 2;
		const would = t >= -1 && !(ui.over === 1 && t < 0) ? mirror.preview(v.c, v.step, t, v.p.hlen || 8, one(v)) : null;
		for (const p of would ?? []) if (p.late) drawPath(k, v, { ...p, stands: p.stands.filter((s) => s.b > now) }, ORANGE, ORANGE, 1, true);
	}
	// train numbers, only at the start of a line and only where there is room
	for (const b of labels(v, shown)) if (b.ok) k.text(String(b.train + 1), b.x, b.y, faded(b.train) ? tone(0.3) : ink);
	if (ui.sel >= 0) for (const b of tails(v, plan)) if (b.train === ui.sel) handle(k, b.x, b.y, ink, paper);
	if (ui.hover && !ui.drag) underline(k, v, ui.hover, shown, ink);
	const d = ui.drag?.draw;
	if (d) k.poly([GX + d.a * dx, Y(d.rowA), GX + d.b * dx, Y(d.rowB)], ink, 1);
	// what there is to do
	const hint = !v.c.plan.st.length || v.c.plan.st.length < 2 ? "Click station names: trains need two open stations" : v.s.trains.every((t) => !t.parts) ? "Draw a line from one station to another: a new train" : "";
	if (hint) {
		const w = Math.ceil(k.measure(hint));
		k.rect(GX + (GW - w) / 2 - 8, top(4), w + 16, ROW, paper);
		k.text(hint, GX + GW / 2, base(4), ink, "center");
	}
	if (ui.say) {
		const w = Math.ceil(k.measure(ui.say.text));
		const x = clip(Math.round(ui.say.x - w / 2), GX, GX + GW - w);
		const y = clip(ui.say.y - 10, TOP + 12, BOTTOM - 6);
		k.rect(x - 4, y - 11, w + 8, ROW, paper);
		k.text(ui.say.text, x, y, ink);
	}
	if (now >= 0) k.vline(Math.min(GX + now * dx, GX + GW), top(0) + 2, BOTTOM, ink);
}
/** what the mouse is on: a 1-px line under it */
function underline(k: Kit, v: V, h: Hit, shown: Path[], color: string): void {
	const dx = dxOf(v);
	if (h.kind === "stand" && h.stand) {
		const y = midY(h.stand) + thick(h.stand, v.c.trains[h.train].cars) / 2 + 1;
		k.hline(GX + Math.max(0, h.stand.a) * dx, GX + Math.min(steps(v), h.stand.b) * dx, y, color);
	} else if (h.kind === "pass" && h.at !== undefined) k.hline(GX + h.at * dx - 5, GX + h.at * dx + 6, Y(h.row) + 6, color);
	else if ((h.kind === "line" || h.kind === "head") && h.path) {
		const b = labels(v, shown).find((q) => q.train === h.train && q.ok);
		if (b) k.hline(b.x, b.x + 6, b.y + 2, color);
	}
}
function handle(k: Kit, x: number, y: number, ink: string, paper: string): void {
	k.rect(x - 4, y - 4, 9, 9, paper);
	k.frame(x - 4, y - 4, 9, 9, ink);
}

interface Box {
	x: number;
	y: number;
	train: number;
	path: Path;
	ok: boolean;
}
/** where the number of a line goes: left of its first stand, or above, or below */
function labels(v: V, paths: Path[]): Box[] {
	const dx = dxOf(v);
	const out: Box[] = [];
	const bad = (x: number, y: number) => {
		let q = x < GX - 1 || x + 6 > GX + GW + 14 || y - 8 < top(0) + 11 || y > BOTTOM - 2 ? 30 : 0;
		for (const o of out) if (Math.abs(o.x - x) < 9 && Math.abs(o.y - y) < 10) q += 30;
		for (const p of paths) {
			const cars = v.c.trains[p.train].cars;
			p.stands.forEach((s, i) => {
				const h = thick(s, cars) / 2;
				if (x + 7 > GX + s.a * dx && x - 1 < GX + s.b * dx && y > midY(s) - h - 0.5 && y - 8 < midY(s) + h) q += 12;
				const t = p.stands[i + 1];
				if (!t) return;
				for (let z = -1; z <= 7; z += 2) {
					const at = (x + z - GX) / dx;
					if (at <= s.b || at >= t.a) continue;
					const ly = midY(s) + ((midY(t) - midY(s)) * (at - s.b)) / (t.a - s.b);
					if (ly > y - 9 && ly < y + 1) q += 3;
				}
			});
		}
		return q;
	};
	for (const p of paths) {
		const s = p.stands[0];
		if (!p.head || s.a < 0 || s.a > steps(v)) continue;
		const x = GX + s.a * dx;
		const h = thick(s, v.c.trains[p.train].cars) / 2 + 2;
		let best: [number, number] = [x - 9, midY(s) + 4];
		let q = 1e9;
		for (const c of [[x - 9, midY(s) + 4], [x, midY(s) - h], [x, midY(s) + h + 8]] as [number, number][]) {
			const b = bad(Math.round(c[0]), c[1]);
			if (b < q) {
				q = b;
				best = c;
			}
		}
		out.push({ x: Math.round(best[0]), y: best[1], train: p.train, path: p, ok: q < 12 });
	}
	return out;
}
/** end of a line: handles of the picked train */
function tails(v: V, paths: Path[]): Box[] {
	return paths.filter((p) => p.tail).map((p) => {
		const s = p.stands[p.stands.length - 1];
		return { x: Math.round(GX + s.b * dxOf(v)), y: midY(s), train: p.train, path: p, ok: s.b <= steps(v) };
	}).filter((b) => b.ok);
}

function drawStations(k: Kit, v: V): void {
	const ink = k.t.ink;
	const paper = k.t.paper;
	const now = nowAt(v);
	const on = new Set<number>();
	let next: Stand | null = null;
	let who = -1;
	if (now >= 0) {
		const { plan, real } = pictures(v);
		for (const p of real ?? plan)
			for (const s of p.stands) {
				if (s.a <= now && now < s.e) on.add(s.row);
				// at most one train arrives per step, so there is exactly one next note
				if (s.a > now && (!next || s.a < next.a)) {
					next = s;
					who = p.train;
				}
			}
	}
	const kinds = ["closed", "one track", "two tracks"];
	for (let r = 0; r < ROWS; r++) {
		const s = v.c.stations[r];
		const name = noteName(v.c.midi[r]);
		const y = Y(r) - 8;
		const st = k.zone({
			id: "name" + r, x: PX + 2, y, w: 42, h: ROW, title: `${name}: ${kinds[s.tracks]}`,
			text: "Double line: trains can pass here. Single line: one train at a time. No line: closed, all run through. Click to change. Drag up or down to retune.",
			down: () => {
				v.ui.acc = 0;
				v.ui.moved = false;
			},
			drag: (e) => {
				v.ui.acc -= e.dy / 6;
				const n = Math.trunc(v.ui.acc);
				if (!n) return;
				v.ui.acc -= n;
				v.ui.moved = true;
				v.edit((q) => void (q.stations[r].deg = clip(q.stations[r].deg + n, -14, 24)));
			},
			up: (e) => {
				if (!v.ui.moved) change(v, e.x, e.y, (q) => void (q.stations[r].tracks = (q.stations[r].tracks + 2) % 3));
			},
		});
		const lit = s.tracks > 0 && on.has(r);
		const w = Math.ceil(k.measure(name));
		if (lit) k.rect(NX - w - 4, y + 2, w + 8, 12, ink);
		if (next && next.row === r) {
			// the next note: an open shape at its station, and who plays it
			k.frame(NX - w - 5, y + 1, w + 10, 14, ink);
			k.text(String(who + 1), NX + 8, y + 11, ink);
		}
		k.text(name, NX, y + 11, lit ? paper : k.mix(paper, ink, s.tracks ? 0.85 : 0.3), "right");
		if (st.hover) k.hline(NX - w, NX, y + 13, lit ? paper : ink);
	}
}

/** One row of pads under the picture: every train can be held, and switched on or off in this part. */
function drawPads(k: Kit, v: V): void {
	const ink = k.t.ink;
	const paper = k.t.paper;
	const tone = (a: number) => k.mix(paper, ink, a);
	const ui = v.ui;
	const y = top(9);
	const d = shownPart(v);
	const set = mirror.pads();
	const goal = v.step >= 0 ? mirror.target(v.c.plan, v.step) : -1;
	k.text("Trains", NX, y + 11, tone(0.6), "right");
	v.s.order.forEach((ti, i) => {
		const x = GX + 64 * i;
		const runs = ((v.s.trains[ti].parts >> d) & 1) === 1;
		const lost = runs && v.c.plan.lost.some((l) => l[0] === ti && l[1] === d % v.c.plan.parts);
		const nm = k.zone({
			id: "chip" + ti, x, y, w: 18, h: ROW, title: `Train ${ti + 1}: ${lost ? "finds no free way" : runs ? "runs in this part" : "does not run in this part"}`,
			text: `It is number ${i + 1} in the order: it waits only for the trains left of it. Drag sideways: other order. Click: on or off in this part. Double-click: look at this train.`,
			down: (e) => void (ui.list = { from: i, to: i, x: e.x }),
			drag: (e) => {
				if (ui.list) ui.list.to = clip(ui.list.from + Math.round((e.x - ui.list.x) / 64), 0, TRAINS - 1);
			},
			up: (e) => {
				const l = ui.list;
				ui.list = null;
				if (!l) return;
				if (l.to === l.from) {
					change(v, e.x, e.y, (s) => void (s.trains[ti].parts ^= 1 << d));
					ui.tap = { train: ti, part: d };
				} else change(v, e.x, e.y, (s) => void s.order.splice(l.to, 0, s.order.splice(l.from, 1)[0]));
			},
			dbl: () => {
				// the first of the two clicks has switched it: switch it back
				const t = ui.tap;
				if (t && t.train === ti) v.edit((s) => void (s.trains[ti].parts ^= 1 << t.part));
				ui.tap = ui.was = ui.say = null;
				ui.sel = ui.sel === ti ? -1 : ti;
			},
		});
		// inverted = on, open = on but it finds no way, grey = off
		if (runs && !lost) k.rect(x + 1, y + 1, 13, 13, ink);
		else if (lost) k.frame(x + 1, y + 1, 13, 13, ink);
		k.text(String(ti + 1), x + 7.5, y + 11, runs && !lost ? paper : lost ? ink : tone(0.35), "center");
		if (nm.hover) k.hline(x + 1, x + 14, y + 15, ink);
		const can = v.c.plan.byTrain[ti].length > 0;
		pad(k, v, ti + 2, x + 18, y, 42, 14, set[ti], can ? (goal === ti ? ink : tone(0.45)) : tone(0.2), `Hold train ${ti + 1}`, "Press: the train stops at the next station it wants to leave. The others wait for it. Let go: they catch up.");
	});
	if (ui.list && ui.list.to !== ui.list.from) k.vline(GX + 64 * (ui.list.to + (ui.list.to > ui.list.from ? 1 : 0)) - 3, y, y + ROW, ink, 2);
}
/** state: 0 free, 1 set and waiting for its train, 2 holds it */
function pad(k: Kit, v: V, value: number, x: number, y: number, w: number, h: number, state: number, color: string, title: string, text: string): boolean {
	const z = k.zone({ id: "pad" + value, x, y: y - 1, w, h: h + 2, title, text, down: () => presses(v, value), up: () => lets(v) });
	const held = state === 2 || v.p.hold === value;
	if (held) k.rect(x, y + 1, w, h, ORANGE);
	else k.frame(x, y + 1, w, h, state === 1 ? ORANGE : color);
	return held;
}

function drawColumn(k: Kit, v: V): void {
	const t = k.t;
	const ui = v.ui;
	// form: A B C D
	const play = playing(v);
	const perBar = Math.round(4 / v.grid);
	const beat = Math.round(1 / v.grid);
	const bars = steps(v) / perBar;
	const where = (d: number) => (bars > 1 ? `bars ${d * bars + 1} to ${(d + 1) * bars}` : (bars < 1 ? "from " : "") + "bar " + barName(d * steps(v), perBar, beat));
	for (let d = 0; d < PARTS; d++) {
		const x = CX + 28 * d;
		const silent = v.s.trains.every((q) => !((q.parts >> d) & 1));
		const st = k.zone({
			id: "part" + d, x, y: top(0), w: 28, h: 32, title: `Part ${"ABCD"[d]}, ${where(d)}`,
			text: "Click: look at this part. While the song runs, click the playing letter to follow the song again.",
			down: () => {
				ui.follow = play < 0 || d === play; // stopped: the picture follows the song when it starts
				ui.part = d;
				ui.was = null;
			},
		});
		const on = d === play;
		if (on) k.rect(x + 1, top(0), 26, 32, t.sel);
		else if (d === shownPart(v)) k.frame(x + 1, top(0), 26, 32, t.text);
		k.text("ABCD"[d], x + 14, top(0) + 24, on ? t.selFg : silent ? t.inactive : t.text, "center", 22);
		if (st.hover) k.hline(x + 7, x + 21, top(0) + 28, on ? t.selFg : t.text);
	}
	// Hold: the train that leaves next
	const goal = v.step >= 0 ? mirror.target(v.c.plan, v.step) : -1;
	const set = mirror.pads();
	const y = top(2) + 2;
	const held = pad(k, v, 1, CX, y, 72, 28, 0, t.text, "Hold the next train", "Press: the train that is about to leave stays. The number shows which one. The others wait for it. Let go: they catch up.");
	const fg = held ? "#000000" : v.step < 0 ? t.inactive : t.text;
	k.text("Hold", CX + 8, y + 19, fg);
	const now = v.p.hold === 1 ? set.findIndex((q, i) => q > 0 && i < TRAINS) : goal;
	if (now >= 0) k.text(String(now + 1), CX + 62, y + 22, fg, "right", 22);
	const all = pad(k, v, HOLD_ALL, CX + 76, y, 36, 28, set[TRAINS], t.text, "Hold all trains", "Press: every train stays at its next station, a chord builds up. Let go: they all catch up.");
	k.text("All", CX + 94, y + 19, all ? "#000000" : v.step < 0 ? t.inactive : t.text, "center");
	// Steps and Grid: one row, two native boxes that draw nothing
	const g = GRID_NAMES[v.p.grid];
	const gw = Math.ceil(k.measure(g));
	const sw = Math.ceil(k.measure(" × "));
	k.text("Steps", CX, base(4), t.label);
	k.text(g, CX + CW, base(4), t.text, "right");
	k.text("×", CX + CW - gw - sw / 2, base(4), t.label, "center");
	k.text(STEP_NAMES[v.p.steps], CX + CW - gw - sw, base(4), t.text, "right");
}

// ---- the line's name and the text page ------------------------------------------------------------------------------
function drawName(k: Kit, v: V): void {
	const ink = k.t.ink;
	const name = LINES[v.p.line];
	const w = Math.ceil(k.measure(name));
	const z = k.zone({
		id: "line", x: PX, y: top(0), w: 52, h: ROW, title: `Line: ${name}`,
		text: "Click: choose another line, the scale and the root note. Click again: back to the picture.",
		down: () => {
			v.ui.page = !v.ui.page;
			v.ui.drag = null;
			v.ui.hover = null;
		},
	});
	if (v.ui.page) k.rect(PX + 2, top(0) + 1, w + 8, 14, ink);
	k.text(name, PX + 6, base(0), v.ui.page ? k.t.paper : ink);
	if (z.hover) k.hline(PX + 6, PX + 6 + w, top(0) + 13, v.ui.page ? k.t.paper : ink);
}
/** one column of words; the current one is an inverted chip */
function words(k: Kit, x: number, w: number, row0: number, list: string[], from: number, current: number, dim: boolean, id: string, title: (s: string) => string, text: string, pick: (i: number) => void): void {
	list.forEach((s, q) => {
		const i = from + q;
		const y = top(row0 + q);
		const z = k.zone({ id: id + i, x, y, w, h: ROW, title: title(s), text, down: () => pick(i) });
		const on = i === current;
		const tw = Math.ceil(k.measure(s));
		if (on && !dim) k.rect(x + 2, y + 1, tw + 8, 14, k.t.ink);
		else if (on) k.frame(x + 2, y + 1, tw + 8, 14, k.t.ink);
		k.text(s, x + 6, y + 11, on && !dim ? k.t.paper : k.mix(k.t.paper, k.t.ink, dim && !on ? 0.45 : 1));
		if (z.hover) k.hline(x + 6, x + 6 + tw, y + 13, on && !dim ? k.t.paper : k.t.ink);
	});
}
function drawPage(k: Kit, v: V): void {
	const grey = k.mix(k.t.paper, k.t.ink, 0.6);
	const colW = [84, 92, 112, 92, 44, 44];
	const x = [GX];
	for (const w of colW) x.push(x[x.length - 1] + w);
	const head = (s: string, q: number) => k.text(s, x[q] + 6, base(0), grey);
	head("Line", 0);
	head("Scale", 1);
	head("Root", 4);
	words(k, x[0], colW[0], 1, LINES, 0, v.p.line, false, "lines", (s) => `Line ${s}`, "Loads this factory line with its sound, steps and scale. Your changes to the line that is shown now are replaced.", (i) => v.set("line", i));
	const live = v.p.scale === 0;
	const all = ["Live"].concat(SCALE_NAMES);
	const text = "The scale of the eight stations. Live: the scale that is set in Live.";
	for (let c = 0; c < 3; c++) words(k, x[1 + c], colW[1 + c], 1, all.slice(c * 7, c * 7 + 7), c * 7, v.p.scale, false, "scale", (s) => `Scale: ${s}`, text, (i) => v.set("scale", i));
	// with Scale on Live the root comes from Live: shown open; a click takes Live's scale over and sets the root
	for (let c = 0; c < 2; c++) words(k, x[4 + c], colW[4 + c], 1, NOTE_NAMES.slice(c * 6, c * 6 + 6), c * 6, live ? v.heard.root : v.p.root, live, "root", (s) => `Root: ${s}`, live ? "The root note comes from Live. Click: the device takes Live's scale over and uses this root note." : "The root note of the scale.", (i) => v.set("root", i));
}

// ---- hold: the pads talk to gen~ directly (no undo entries) ------------------------------------------------------------
function presses(v: V, value: number): void {
	v.ui.pad = value;
	if (v.playing) v.set("hold", value);
	else v.ui.say = { text: "Hold works while the song runs", x: GX + GW / 2, y: BOTTOM };
}
/** gen~ keeps a short tap until the next step (S13) */
function lets(v: V): void {
	v.ui.pad = 0;
	v.set("hold", 0);
}

// ---- edits that show what they did ------------------------------------------------------------------------------
const planOf = (v: V) => makePlan({ trains: v.s.trains, order: v.s.order, stations: v.s.stations, L: steps(v) });
/** an edit with one click: the old lines stay grey until the mouse goes on; nothing moved = say so */
function change(v: V, x: number, y: number, fn: (s: State) => void): void {
	const was = v.c.plan;
	const before = JSON.stringify(was.insts.map((i) => [i.train, i.part, i.nodes.map((n) => [n.row, n.arr, n.dep, n.halt])]));
	v.edit(fn);
	const after = JSON.stringify(planOf(v).insts.map((i) => [i.train, i.part, i.nodes.map((n) => [n.row, n.arr, n.dep, n.halt])]));
	v.ui.was = { plan: was, x, y };
	v.ui.say = null;
	if (before === after) v.ui.say = { text: "nothing moves", x, y };
}

// ---- mouse in the graph --------------------------------------------------------------------------------------------
const inGraph = (e: { x: number; y: number }) => e.x >= GX - 12 && e.x < GX + GW + 12 && e.y >= TOP && e.y < BOTTOM;
const timeAt = (v: V, x: number) => (x - GX) / dxOf(v);
const rowAt = (y: number) => clip(Math.round((Y(0) - y) / ROW), 0, ROWS - 1);

function find(v: V, x: number, y: number): Hit {
	const plan = planned(v.c.plan, shownPart(v), one(v));
	const dx = dxOf(v);
	if (v.ui.sel >= 0) for (const b of tails(v, plan)) if (b.train === v.ui.sel && Math.abs(x - b.x) < 7 && Math.abs(y - b.y) < 7) return { kind: "tail", train: b.train, row: b.path.stands[0].row, path: b.path };
	for (const b of labels(v, plan)) if (b.ok && x >= b.x - 4 && x < b.x + 10 && y >= b.y - 11 && y < b.y + 3) return { kind: "head", train: b.train, row: b.path.stands[0].row, path: b.path };
	let best: Hit = none;
	let dist = 8;
	const better = (q: number, h: Hit) => {
		const z = q - (h.train === v.ui.sel ? 1 : 0);
		if (z < dist) {
			dist = z;
			best = h;
		}
	};
	for (const path of plan)
		for (const stand of path.stands) {
			const x0 = GX + Math.max(0, stand.a) * dx;
			const x1 = GX + Math.min(steps(v), stand.b) * dx;
			if (x >= x0 - 2 && x <= x1 + 2 && Math.abs(y - midY(stand)) <= 7) better(Math.abs(y - midY(stand)), { kind: "stand", train: path.train, row: stand.row, path, stand });
		}
	if (best.kind !== "none") return best;
	for (const path of plan)
		for (const p of path.passes) {
			const q = Math.hypot(x - (GX + p.at * dx), y - Y(p.row));
			if (q < 7) better(q, { kind: "pass", train: path.train, row: p.row, path, at: p.at });
		}
	if (best.kind !== "none") return best;
	dist = 7;
	for (const path of plan)
		path.stands.forEach((s, i) => {
			const t = path.stands[i + 1];
			if (!t) return;
			const x0 = GX + s.b * dx;
			const x1 = GX + t.a * dx;
			const f = clip(((x - x0) * (x1 - x0) + (y - midY(s)) * (midY(t) - midY(s))) / ((x1 - x0) ** 2 + (midY(t) - midY(s)) ** 2 || 1), 0, 1);
			better(Math.hypot(x - x0 - f * (x1 - x0), y - midY(s) - f * (midY(t) - midY(s))), { kind: "line", train: path.train, row: rowAt(y), path });
		});
	return best;
}

function tell(v: V, h: Hit): void {
	const t = `Train ${h.train + 1}`;
	const name = h.row >= 0 ? noteName(v.c.midi[h.row]) : "";
	if (h.kind === "none") return v.info("Graph", "Draw a line from one station to another: a new train. Steep is fast.");
	if (h.kind === "stand" && h.stand && h.path?.inst) {
		const n = h.path.inst.nodes[h.stand.node];
		const w = n.dep - n.arr - n.min;
		const why = w <= 0 ? "" : n.waitFor >= 0 ? ` It waits ${w} of them for train ${n.waitFor + 1}.` : ` It waits ${w} of them: the way ahead is taken.`;
		return v.info(`${t} stands at ${name} for ${n.dep - n.arr} steps`, `${why} Drag sideways: longer. Drag up: thicker, more wheels. Click: it runs through.`.trim());
	}
	if (h.kind === "pass") return v.info(`${t} runs through ${name}`, "Click: it stops here and sounds.");
	if (h.kind === "head") return v.info(`${t} starts here`, "Drag: another time, another first station. Click: look at this train.");
	if (h.kind === "tail") return v.info(`${t} ends here`, "Drag up or down: another last station.");
	v.info(`${t} runs, silent`, "Drag sideways: earlier or later. Drag up or down: faster or slower. Click: look at this train. Double-click: off in this part.");
}

function dragGraph(v: V, e: FaceMouse, d: Drag): void {
	const dx = dxOf(v);
	const L = steps(v);
	const h = d.hit;
	const sx = e.x - e.x0;
	const sy = e.y - e.y0;
	if (!d.moved) {
		if (Math.hypot(sx, sy) < 4) return;
		d.moved = true;
		d.axis = Math.abs(sx) >= Math.abs(sy) ? "x" : "y";
	}
	if (h.kind === "none") {
		const a = clip(Math.round(timeAt(v, e.x0)), 0, L - 1);
		const ra = rowAt(e.y0);
		const rb = rowAt(e.y);
		d.draw = null;
		v.ui.say = null;
		if (ra !== rb) {
			const pace = clip(Math.round(Math.max(1, timeAt(v, e.x) - a) / Math.abs(rb - ra)), 1, 4);
			d.draw = { a, rowA: ra, b: a + pace * Math.abs(rb - ra), rowB: rb };
			if (freeTrain(v, rb > ra) < 0) v.ui.say = { text: `all four trains that run ${rb > ra ? "up" : "down"} are in use`, x: e.x, y: e.y };
		}
		return;
	}
	const was = d.before.trains[h.train];
	const put = (fn: (t: Train) => void) =>
		v.edit((s) => {
			s.trains[h.train] = copy(was);
			fn(s.trains[h.train]);
		});
	const up = isUp(h.train);
	const dSteps = Math.round(sx / dx);
	const dRows = -Math.round(sy / ROW);
	if (h.kind === "head")
		put((t) => {
			t.start = wrap(was.start + dSteps, L);
			t.from = up ? clip(was.from + dRows, 0, was.to - 1) : clip(was.from + dRows, was.to + 1, ROWS - 1);
		});
	else if (h.kind === "tail") put((t) => void (t.to = up ? clip(was.to + dRows, was.from + 1, ROWS - 1) : clip(was.to + dRows, 0, was.from - 1)));
	else if (h.kind === "stand" && h.stand && h.path?.inst) {
		const n = h.path.inst.nodes[h.stand.node];
		if (d.axis === "x") put((t) => void (t.stops[h.row] = clip((n.own ? Math.max(1, was.stops[h.row]) : n.dep - n.arr) + dSteps, 1, 16)));
		else put((t) => void (t.cars = clip(was.cars - Math.round(sy / 10), 1, 4)));
	} else if (d.axis === "x") put((t) => void (t.start = wrap(was.start + dSteps, L)));
	else put((t) => void (t.pace = clip(was.pace + Math.round(sy / 16), 1, 4)));
	// every other train that has to give way leaves its old line behind in grey
	v.ui.was = { plan: d.plan, x: e.x, y: e.y };
}

const freeTrain = (v: V, up: boolean) => v.s.trains.findIndex((t, q) => isUp(q) === up && !t.parts);
function newTrain(v: V, d: { a: number; rowA: number; b: number; rowB: number }): void {
	const i = freeTrain(v, d.rowB > d.rowA);
	if (i < 0) return; // the message is on the screen
	const pace = clip(Math.round((d.b - d.a) / Math.abs(d.rowB - d.rowA)), 1, 4);
	v.edit((s) => {
		const stops: number[] = s.stations.map((q) => (q.tracks > 0 ? 1 : 0));
		stops[d.rowA] = 2;
		stops[d.rowB] = 2;
		s.trains[i] = { ...s.trains[i], start: d.a, from: d.rowA, to: d.rowB, pace, parts: 15, stops };
	});
	v.ui.sel = -1;
}

function mouse(e: FaceMouse, v: V): void {
	const ui = v.ui;
	if (e.type === "move" || e.type === "out") {
		ui.hover = e.type === "move" && inGraph(e) ? find(v, e.x, e.y) : null;
		if (ui.was && Math.hypot(e.x - ui.was.x, e.y - ui.was.y) > 24) ui.was = null;
		if (ui.say && Math.hypot(e.x - ui.say.x, e.y - ui.say.y) > 24) ui.say = null;
		if (ui.hover) tell(v, ui.hover);
		else v.info(null);
		return;
	}
	if (e.type === "down" || e.type === "dbl") ui.was = ui.say = null;
	// a fast second press only counts as a double-click on a line or a number
	const at = e.type === "down" || e.type === "dbl" ? (inGraph(e) ? find(v, e.x, e.y) : null) : null;
	if (e.type === "dbl" && at && (at.kind === "line" || at.kind === "head")) {
		change(v, e.x, e.y, (s) => void (s.trains[at.train].parts &= ~(1 << shownPart(v))));
		ui.drag = ui.hover = null;
		ui.sel = -1;
	} else if (at) {
		ui.drag = { hit: at, moved: false, axis: "", before: copy(v.s), plan: v.c.plan };
		ui.hover = at;
	} else if (e.type === "drag" && ui.drag) dragGraph(v, e, ui.drag);
	else if (e.type === "up" && ui.drag) {
		const d = ui.drag;
		const h = d.hit;
		ui.drag = null;
		if (d.moved) {
			if (h.kind === "none" && d.draw) newTrain(v, d.draw);
			else if (h.train >= 0) ui.hover = inGraph(e) ? find(v, e.x, e.y) : null;
		} else if (h.kind === "pass") change(v, e.x, e.y, (s) => void (s.trains[h.train].stops[h.row] = 2));
		else if (h.kind === "stand" && h.stand && h.path?.inst) {
			const n = h.path.inst.nodes[h.stand.node];
			if (h.stand.node > 0 && h.stand.node < h.path.inst.nodes.length - 1) change(v, e.x, e.y, (s) => void (s.trains[h.train].stops[h.row] = n.own ? 0 : 2));
			else ui.say = { text: "a train must stop at both ends", x: e.x, y: e.y };
		} else ui.sel = h.train === ui.sel ? -1 : h.train;
	}
}

export function draw(k: Kit, v: V): void {
	const over = k.inter.hover;
	for (const key of ["was", "say"] as const) {
		const n = v.ui[key];
		if (!n || v.ui.drag) continue;
		if (n.id === undefined) n.id = over;
		else if (n.id !== over) v.ui[key] = null;
	}
	v.ui.over = over && over.slice(0, 3) === "pad" ? Number(over.slice(3)) : 0;
	k.rect(PX, PY, PW, 10 * ROW, k.t.paper);
	if (v.ui.page) drawPage(k, v);
	else drawGraph(k, v);
	if (!v.ui.page) drawStations(k, v);
	if (!v.ui.page) drawPads(k, v);
	drawName(k, v);
	drawColumn(k, v);
	k.flush();
}
export function faceMouse(e: FaceMouse, v: V): void {
	if (v.ui.page) {
		// beside the words: nothing to drag here
		if (e.type === "move" || e.type === "out") v.info(null);
		return;
	}
	mouse(e, v);
}
