// Face: a staircase. Time runs to the right; this bar on the left, the next bar on the right. The ruler stands upright.
// A note is a bar from the mark of the old voice to the mark of the new one, so its height is the distance.
// Its texture is the light of the two voices: level * cos^2(pi d y / H)^P above a threshold. Wide jump = fine comb,
// short jump = broad daggers; the daggers get thinner as the note fades. Up = ink on paper, down = the negative.
// A rest is a thin line at the voice that waits. The note's name stands above it.
import type { Kit, Zone } from "../frame/kit.ts";
import type { Face, FaceMouse, View } from "../frame/types.ts";
import { clip, degreeToMidi, NOTE_NAMES, noteName, pClamp, pDenorm, pNorm, pText } from "../frame/util.ts";
import { allowed, BARS, core, groundPitch, LEN, moveMark, nearest, pitch, VOICES, type Compiled, type Ev, type State } from "./core.ts";

interface Ui {
	bar: number;
	pin: boolean;
}
type V = View<State, Compiled, Ui>;
export const WIDTH = 720;
const PX = 4; // picture
const PW = 584;
const RX = 44; // first step
const SPAN = 544;
let ST = 17; // px per step: 17 with 16 steps per bar, 22 with 12; set once per draw
const NY = 4; // name row
const Y0 = 20; // top of the ruler: position 32
const U = 4;
const YB = Y0 + LEN * U; // position 0
const LY = 148; // bass lane
const XL = 604;
const LW = 112;
const THR = 0.3;

const half = (lev: number, P: number) => (lev <= THR ? 0 : Math.acos(Math.pow(THR / lev, 1 / (2 * P))) / Math.PI);
const yOf = (m: number) => YB - m * U;

/** Picture of one bar of the line in device pixels, as rectangles of ink. */
interface Pic {
	key: string;
	c: Compiled | null;
	a: number[][];
}
let memo: Pic[] = [
	{ key: "", c: null, a: [] },
	{ key: "", c: null, a: [] },
];

/** Steps of this bar that belong to a note which began earlier are drawn from its age on. */
function barInk(v: V, bar: number, ss: number): number[][] {
	const c = v.c;
	const ink: number[] = [];
	const cut: number[] = []; // paper inside an ink block
	const edge: number[] = []; // outlines, drawn last
	const X = (s: number) => RX + s * ST;
	const first = bar * c.per;
	const seen = new Set<number>();
	for (let s = 0; s < c.per; s++) {
		const i = c.at[(first + s) % c.steps];
		if (i < 0 || seen.has(i)) continue;
		seen.add(i);
		const e: Ev = c.ev[i];
		const age = ((first + s - e.k) % c.steps + c.steps) % c.steps;
		const from = s;
		const to = Math.min(c.per, s + e.len - age);
		const x0 = X(from);
		const w = (to - from) * ST - (to - from > 0 && to < c.per ? 1 : 1);
		if (e.s === 0) {
			ink.push(x0, yOf(c.marks[e.nw]), w, 1);
			continue;
		}
		const a = yOf(c.marks[e.old]);
		const b = yOf(c.marks[e.nw]);
		const top = Math.min(a, b);
		const h = Math.abs(a - b);
		const neg = e.s < 0;
		const P = Math.max(1, v.p.sharp * (neg ? 0.55 : 1));
		const d = Math.abs(e.s);
		const per = (LEN * U) / d;
		const out: number[] = neg ? cut : ink;
		if (neg) ink.push(x0, top, w, h);
		// the light, one column of device pixels at a time
		const cols = w * ss;
		for (let i = 0; i < cols; i++) {
			const t = (age + (from - s) + (i + 0.5) / (ss * ST)) / e.len;
			const lev = e.vel * Math.pow(10, (-v.p.fall * t) / 20);
			const hw = half(lev, P) * per;
			if (hw <= 0) continue;
			for (let k = Math.ceil((top - b - hw) / per); k <= Math.floor((top + h - b + hw) / per); k++) {
				const y0 = Math.max(top, Math.round((b + k * per - hw) * ss) / ss);
				const y1 = Math.min(top + h, Math.round((b + k * per + hw) * ss) / ss);
				if (y1 > y0) out.push(x0 + i / ss, y0, 1 / ss, y1 - y0);
			}
		}
		// outline of the pair, thick where the new voice enters
		edge.push(x0, top, w, 1, x0, top + h - 1, w, 1, x0, top, 1, h, x0 + w - 1, top, 1, h);
		edge.push(x0, neg ? b - 2 : b, w, 2);
	}
	return [ink, cut, edge];
}

const moving = (v: V) => v.step >= 0;
const loopStep = (v: V) => (moving(v) ? v.step % v.c.steps : -1);
/** the bar on the left */
const shownBar = (v: V) => (moving(v) && !v.ui.pin ? Math.floor(loopStep(v) / v.c.per) : v.ui.bar % v.c.bars.length);

let acc = 0;
let erase = false;
let drawn = -1;
let grabbed = -1;
let nameAcc = 0;

const name = (m: number) => noteName(m).replace("♭", "b");

/** Voices that can follow `old`, as [voice, midi], low to high. Without `next`: the note after must not become a rest. */
function choices(v: V, old: number, next: number, shift: number): [number, number][] {
	const r: [number, number][] = [];
	for (let i = 0; i < VOICES; i++) if (i !== old && i !== next) r.push([i, pitch(v.c.marks[i] - v.c.marks[old], shift, { p: v.p, host: v.host })]);
	return r.sort((a, b) => a[1] - b[1]);
}

/** The bar of the pattern that a column belongs to. */
function cell(v: V, x: number): { side: number; step: number } | null {
	if (x < RX || x >= RX + 2 * v.c.per * ST) return null;
	const s = Math.floor((x - RX) / ST);
	return s < v.c.per ? { side: 0, step: s } : { side: 1, step: s - v.c.per };
}

function textRow(k: Kit, v: V, id: string, row: number): void {
	const def = core.params.find((d) => d.id === id)!;
	const y = 4 + 32 + row * 16;
	const st = k.zone({
		id: "row:" + id, x: XL, y, w: LW, h: 16, title: def.long ?? def.name, text: def.info,
		down: () => void (acc = pNorm(def, v.p[id])),
		drag: (e) => {
			const n = def.labels ? (def.labels.length - 1) * 14 : def.int ? Math.max(1, (def.max ?? 1) - (def.min ?? 0)) * 14 : 150;
			acc = clip(acc - (e.dy / n) * (e.shift || e.cmd ? 0.1 : 1), 0, 1);
			v.set(id, pClamp(def, pDenorm(def, acc)));
		},
		dbl: () => v.set(id, def.def),
	});
	k.text(def.name, XL, y + 11, k.t.label);
	const val = pText(def, v.p[id]);
	k.text(val, XL + LW, y + 11, k.t.text, "right");
	if (st.hover || st.active) k.hline(XL + LW - Math.round(k.measure(val)), XL + LW, y + 14, k.t.text);
}

function edits(k: Kit, v: V): void {
	const c = v.c;
	const cols = 2 * c.per;
	const plateOf = (side: number) => c.bars[(shownBar(v) + side) % c.bars.length].plate;
	const at = (e: FaceMouse) => cell(v, e.x);
	const write = (e: FaceMouse, first: boolean) => {
		const q = at(e);
		if (!q) return;
		const voice = nearest(c.marks, (YB - e.y) / U);
		const plate = plateOf(q.side);
		if (first) {
			erase = v.s.plates[plate][q.step] === voice;
			drawn = q.side * 64 + q.step;
		} else {
			if (q.side * 64 + q.step === drawn && erase) return;
			drawn = q.side * 64 + q.step;
			erase = false;
		}
		const want = erase ? -1 : voice;
		if (v.s.plates[plate][q.step] !== want) v.edit((s) => void (s.plates[plate][q.step] = want));
	};
	const shift = (side: number) => c.bars[(shownBar(v) + side) % c.bars.length].shift;
	const draw: Zone = {
		id: "draw", x: RX, y: Y0, w: cols * ST, h: LEN * U, title: "Draw", text: "Draw from column to column. Each column takes the nearest voice. Its note is the jump from the voice before. Staying on the same voice is a rest. Press a note's own place again to let the note before it ring on.",
		down: (e) => write(e, true),
		drag: (e) => write(e, false),
		move: (e) => {
			const q = at(e);
			if (!q) return;
			const voice = nearest(c.marks, (YB - e.y) / U);
			const ls = (shownBar(v) + q.side) * c.per + q.step;
			const prev = [...c.ev].reverse().find((x) => x.k < ls) ?? c.ev[c.ev.length - 1];
			if (!prev) return;
			const m = c.marks[voice] - c.marks[prev.nw];
			draw.title = "Draw: voice " + (voice + 1) + ", " + (m === 0 ? "a rest" : name(pitch(m, shift(q.side), { p: v.p, host: v.host })) + ", " + (m > 0 ? "up " : "down ") + Math.abs(m));
		},
	};
	k.zone(draw);
	k.zone({
		id: "names", x: RX, y: NY, w: cols * ST, h: 16, title: "Note", text: "Drag a note name up or down to choose from the notes that can stand here. The note after it changes too, because it starts from this one, but it stays a note.",
		down: () => void (nameAcc = 0),
		drag: (e) => {
			const q = cell(v, e.x0);
			if (!q) return;
			nameAcc -= e.dy;
			const plate = plateOf(q.side);
			const ls = (shownBar(v) + q.side) * c.per + q.step;
			const i = c.at[ls % c.steps];
			const ev = c.ev[i];
			if (!ev || ev.k !== ls % c.steps || ev.s === 0) return;
			const after = c.ev[(i + 1) % c.ev.length];
			const list = choices(v, ev.old, after.s !== 0 ? after.nw : -1, shift(q.side));
			const cur = list.findIndex((p) => p[0] === ev.nw);
			const want = clip(cur + Math.trunc(nameAcc / 14), 0, list.length - 1);
			if (Math.trunc(nameAcc / 14) !== 0) nameAcc -= Math.trunc(nameAcc / 14) * 14;
			if (want !== cur) v.edit((s) => void (s.plates[plate][q.step] = list[want][0]));
		},
	});
	k.zone({
		id: "ruler", x: PX, y: Y0, w: 36, h: LEN * U, title: "Marks", text: "Drag a mark. Every note with this voice changes. Places that would make two equal distances are skipped.",
		down: (e) => {
			grabbed = nearest(v.s.marks, (YB - e.y) / U);
			v.redraw();
		},
		drag: (e) => v.edit((s) => moveMark(s, grabbed, Math.round((YB - e.y) / U))),
		up: () => {
			grabbed = -1;
			v.redraw();
		},
	});
	const lane = (side: number) => ({
		x: RX + side * c.per * ST, w: c.per * ST,
	});
	for (const side of [0, 1]) {
		const b = (shownBar(v) + side) % BARS;
		k.zone({ id: "bass" + side, x: lane(side).x, y: LY, w: lane(side).w, h: 16, title: "Bass", text: "The slow pair. Drag up or down to choose the voice that enters in this bar; it moves the root. The same voice as in the bar before: the root stays and the bass is silent.",
			down: () => void (nameAcc = 0),
			drag: (e) => {
				nameAcc -= e.dy;
				const n = Math.trunc(nameAcc / 14);
				if (!n) return;
				nameAcc -= n * 14;
				v.edit((s) => void (s.form[b].slow = clip(s.form[b].slow + n, 0, VOICES - 1)));
			},
		});
	}
	for (let b = 0; b < BARS; b++)
		k.zone({ id: "form" + b, x: XL + b * 14, y: 4, w: 14, h: 32, title: "Form", text: "Letter: the written plate this bar plays. Click to look at the bar, drag up or down to choose another plate. Under it: the root.",
			down: () => {
				nameAcc = 0;
				v.ui.bar = Math.floor(shownBar(v) / BARS) * BARS + b;
				v.ui.pin = true;
				v.redraw();
			},
			drag: (e) => {
				nameAcc -= e.dy;
				const n = Math.trunc(nameAcc / 14);
				if (!n) return;
				nameAcc -= n * 14;
				v.edit((s) => void (s.form[b].plate = clip(s.form[b].plate + n, 0, 3)));
			},
			dbl: () => {
				v.ui.pin = false;
				v.redraw();
			},
		});
}

export const face: Face<State, Compiled, Ui> = {
	width: WIDTH,
	page: {
		title: "Baseline",
		line: "One voice alone makes no note. Two voices together make one, and its pitch is the distance between them.",
		how: [
			"Draw from column to column. A bar stretches from the voice before to the voice you drew. The staircase is the melody.",
			"A tall bar is a far note, a short bar a near one. Up goes up, down goes down. A straight line is a rest; the bass sings there.",
			"Drag a note name up or down to choose that note. Drag a mark: every note with this voice changes.",
			"The lane below is the bass: drag it to move the root of the bar.",
			"Top right is the form. Click a letter to look at that bar, drag it to choose another plate, double-click to follow the music again.",
		],
		guarantee: "no voice ever sounds alone, every distance is different, every note is on the scale and on the grid.",
	},
	ui: () => ({ bar: 0, pin: false }),
	draw(k, v) {
		const t = k.t;
		const c = v.c;
		ST = Math.floor(SPAN / (2 * c.per));
		const ss = Math.max(1, Math.round(k.g.getTransform().a));
		const bar = shownBar(v);
		k.background();
		k.rect(PX, 4, PW, 160, t.paper);
		// the two bars: this one left, the next one right
		const cols = 2 * c.per;
		const ink: number[] = [];
		const cut: number[] = [];
		const edge: number[] = [];
		for (let side = 0; side < 2; side++) {
			const b = (bar + side) % c.bars.length;
			const key = [b, ss, v.p.sharp, v.p.fall, ST].join(" ");
			const m = memo[side];
			if (m.c !== c || m.key !== key) {
				const r = barInk(v, b, ss);
				memo[side] = { key, c, a: r };
			}
			const dx = side * c.per * ST;
			const [i, u, o] = memo[side].a;
			for (let q = 0; q < i.length; q += 4) ink.push(i[q] + dx, i[q + 1], i[q + 2], i[q + 3]);
			for (let q = 0; q < u.length; q += 4) cut.push(u[q] + dx, u[q + 1], u[q + 2], u[q + 3]);
			for (let q = 0; q < o.length; q += 4) edge.push(o[q] + dx, o[q + 1], o[q + 2], o[q + 3]);
		}
		k.rects(ink, t.ink);
		if (cut.length) k.rects(cut, t.paper);
		if (edge.length) k.rects(edge, t.ink);
		// bar line, beats
		for (let s = 0; s <= cols; s += c.per) k.rect(RX + s * ST - (s > 0 && s < cols ? 1 : s === cols ? 1 : 0), NY, 1, 160, t.ink);
		const spb = Math.round(1 / c.grid);
		for (let s = 0; s < cols; s++) if (s % spb === 0 && s % c.per !== 0) k.rect(RX + s * ST, YB - 3, 1, 3, t.ink);
		// ruler
		const ls = loopStep(v);
		const e = ls >= 0 ? c.ev[c.at[ls]] : null;
		if (grabbed >= 0) for (const p of allowed(c.marks, grabbed)) if (c.marks.indexOf(p) < 0) k.rect(34, yOf(p), 4, 1, t.ink);
		c.marks.forEach((m, i) => {
			const on = grabbed === i || (!!e && e.s !== 0 && (i === e.nw || i === e.old));
			const y = clip(yOf(m), Y0, YB - 1);
			k.rect(34, on ? y - 1 : y, 8, on ? 3 : 1, t.ink);
			k.text(String(m), 31, clip(y + 4, Y0 + 8, YB), t.ink, "right");
		});
		// names, and the note that sounds now as an inverted chip
		const nowBar = ls >= 0 ? Math.floor(ls / c.per) : -1;
		for (let side = 0; side < 2; side++) {
			const b = (bar + side) % c.bars.length;
			for (const ev of c.ev) {
				const on = Math.floor(ev.k / c.per) === b && ev.s !== 0;
				if (!on) continue;
				const x = RX + (side * c.per + (ev.k % c.per)) * ST;
				let s = name(pitch(ev.s, c.bars[b].shift, { p: v.p, host: v.host }));
				if (k.measure(s) > ev.len * ST - 3) s = s.replace(/-?\d+$/, "");
				const nowHere = e === ev && b === nowBar;
				if (nowHere) k.rect(x, NY, Math.ceil(k.measure(s)) + 4, 16, t.ink);
				k.text(s, x + 2, NY + 11, nowHere ? t.paper : t.ink);
			}
		}
		// bass lane: outlined where the slow pair waits, filled where it sounds (in the rests of the line)
		for (let side = 0; side < 2; side++) {
			const b = (bar + side) % c.bars.length;
			const q = c.bars[b];
			const x0 = RX + side * c.per * ST;
			const w = c.per * ST;
			const silent = q.s === 0;
			const root = name(groundPitch(q.shift, { p: v.p, host: v.host }));
			if (silent) k.rect(x0 + 4 + Math.ceil(k.measure(root)) + 4, LY + 8, w - 10 - Math.ceil(k.measure(root)), 1, t.ink);
			else k.frame(x0 + 1, LY, w - 2, 16, t.ink);
			for (const ev of c.ev) {
				if (Math.floor(ev.k / c.per) !== b || ev.s !== 0 || !ev.ground || v.p.ground <= -29.9) continue;
				const from = ev.k % c.per;
				const to = Math.min(c.per, from + ev.len);
				k.rect(x0 + from * ST + 1, LY, (to - from) * ST - 2, 16, t.ink);
			}
			k.rect(x0 + 4, LY + 3, Math.ceil(k.measure(root)) + 4, 11, t.paper);
			k.text(root, x0 + 6, LY + 12, t.ink);
		}
		// now: one 1-px line over all of the picture, clear of the ink on both sides
		// with the view held on another bar the line is there only while that bar or the one after it plays
		for (let side = 0; side < 2 && ls >= 0; side++) {
			if ((bar + side) % c.bars.length !== nowBar) continue;
			const lx = RX + side * c.per * ST + Math.round((ls % c.per) * ST + (v.beat / c.grid - Math.floor(v.beat / c.grid)) * ST);
			k.rect(lx - 1, Y0, 3, 164 - Y0, t.paper);
			k.rect(lx, Y0, 1, 164 - Y0, t.ink);
		}
		// empty pattern
		if (!c.ev.length) {
			k.rect(RX + 10, 74, Math.ceil(k.measure("Draw from column to column.")) + 4, 14, t.paper);
			k.text("Draw from column to column.", RX + 12, 84, t.ink);
		}
		// form: plate letters over root names
		for (let b = 0; b < BARS; b++) {
			const q = c.bars[(Math.floor(bar / BARS) * BARS + b) % c.bars.length];
			const x = XL + b * 14;
			const now = ls >= 0 && Math.floor(ls / c.per) % BARS === b;
			if (now) k.rect(x, 4, 13, 32, t.sel);
			else if (bar % BARS === b) k.frame(x, 4, 13, 32, t.label);
			const col = now ? t.selFg : t.text;
			k.text("ABCD"[v.s.form[b].plate], x + 6.5, 4 + 14, col, "center", 12);
			const midi = degreeToMidi(q.shift, 0, v.host);
			k.text(NOTE_NAMES[((midi % 12) + 12) % 12], x + 6.5, 4 + 28, now ? t.selFg : t.label, "center");
		}
		["sharp", "fall", "accent", "ground", "tune", "chords", "rate", "turn"].forEach((id, i) => textRow(k, v, id, i));
		edits(k, v);
	},
};
