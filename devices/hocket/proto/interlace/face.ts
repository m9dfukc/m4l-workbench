// Interlace: the cloth is the score and the instrument. Text rows: 16 px. Rows of the cloth: 28 px.
import type { Kit } from "../frame/kit.ts";
import type { Face, View } from "../frame/types.ts";
import { BASE_MIDI, clip, NOTE_NAMES, pClamp, pDenorm, pInt, pMax, pMin, pNorm, pText, wrap } from "../frame/util.ts";
import { type Compiled, core, editOn, GAPS, inLine, type Knot, knotAt, PARTS, pull, roll, room, ROWS, slide, type State, swapThreads, toggle, turnAll } from "./core.ts";
import { type Geo, HALF, type Thread, weave, WIDTH, yAt } from "./ribbon.ts";

interface Ui {
	/** what is under the mouse in the cloth (null = nothing, or empty paper) */
	hover: { kind: "site"; k: number; g: number; knot: boolean } | { kind: "thread"; t: number } | { kind: "end"; row: number } | null;
	mode: "" | "press" | "slide" | "pull" | "roll" | "end";
	/** thread that stays marked (-1 = none) */
	trace: number;
	/** loop of the form that is shown although another one plays (-1 = follow) */
	hold: number;
	/** shown while stopped */
	part: number;
	tab: number;
}
type V = View<State, Compiled, Ui>;

const M = 14; // half of a cloth row: a thread changes rows over 28 px
const R = 16; // text row
const Y = 4;
const H = 160;
const NX = 4; // note names
const PX = 20; // paper
const NUM = 16; // thread number column, inside the paper on both sides
const XA = PX + NUM; // ribbons begin
const X0 = XA + 18; // step 0
const SPAN = 448; // px of one loop (32 steps of 14 px: long diagonals stay straight)
const XB = X0 + SPAN - 18 + 4 + 4; // ribbons end
const XN = XB + NUM + 2; // the next loop begins: a preview
const PE = 588; // paper ends
const RX = 604; // text column
const RW = 112;
const FW = 720;
const rowY = (r: number) => 14.5 + (ROWS - 1 - r) * 2 * M;
const gapY = (g: number) => rowY(g) - M;
const base = (y: number) => Math.round(y + 3.5); // baseline of text centred on y
const stepPx = (steps: number) => Math.floor(SPAN / steps);
const geo = (steps: number): Geo => ({ x0: X0, s: stepPx(steps), xa: XA, xb: XB, y: rowY, w: WIDTH, h: HALF, gap: 4 });

/** the loop that plays (abs, since start), and the position in it; the last 18 px of a loop are the lead-in of the next */
function place(v: V): { abs: number; pos: number } {
	if (v.step < 0) return { abs: 0, pos: -9 };
	const lead = Math.min(1, 18 / stepPx(v.c.steps));
	const st = v.beat / v.grid;
	const abs = Math.floor((st + lead) / v.c.steps);
	return { abs, pos: st - abs * v.c.steps };
}
/** the loop of the period that the cloth shows */
function shown(v: V): { line: number; live: boolean } {
	const { abs } = place(v);
	const now = wrap(abs, v.c.period);
	if (v.step < 0) return { line: clip(v.ui.part, 0, v.c.n - 1), live: false };
	if (v.ui.hold >= 0 && v.ui.hold < v.c.n) {
		const l = Math.floor(now / v.c.n) * v.c.n + v.ui.hold;
		return { line: l, live: l === now };
	}
	return { line: now, live: true };
}

// ------------------------------------------------------------------------------------------------ cloth
function cloth(k: Kit, v: V): void {
	const c = v.c;
	const { ink, paper } = k.t;
	const { line, live } = shown(v);
	const { pos } = place(v);
	const g = geo(c.steps);
	const S = g.s;
	const faint = k.mix(paper, ink, 0.3);
	k.rect(PX, Y, PE - PX, H, paper);
	const spb = Math.round(1 / v.grid) > 1 ? Math.round(1 / v.grid) : 4;
	const dots: number[] = [];
	for (let q = 0; q < c.steps - 1; q += spb) for (let i = 0; i < GAPS; i++) dots.push(X0 + q * S, gapY(i) - 0.5 - (q % (4 * spb) ? 0 : 2), 1, q % (4 * spb) ? 1 : 5);
	k.rects(dots, ink);
	const th = weave(c, line, g);
	const tr = focus(v, line);
	// what comes next: the start of the following loop, in grey
	const soon = k.mix(paper, ink, 0.45);
	const next = weave(c, (line + 1) % c.period, { ...g, xa: XN, xb: PE, x0: XN + 18 });
	const main = th.filter((t) => tr < 0 || t.t === tr);
	if (tr >= 0) paint(k, th.filter((t) => t.t !== tr), faint, paper);
	paint(k, main, ink, paper);
	paint(k, next.filter((t) => tr < 0 || t.t === tr), soon, paper);
	if (tr >= 0) paint(k, next.filter((t) => t.t !== tr), faint, paper);
	// thread numbers at both ends: the loop closes
	for (let r = 0; r < ROWS; r++) {
		for (const [t, x] of [[c.starts[line][r], PX + 8], [c.starts[line + 1][r], XB + 8]]) {
			const dim = !c.on[t] || (tr >= 0 && tr !== t);
			k.text(String(t + 1), x, base(rowY(r)), dim ? k.mix(paper, ink, 0.45) : ink, "center");
		}
	}
	for (let i = 0; i < GAPS; i++) k.text(gapName(v, i, c.shifts[line]), NX, base(gapY(i)), k.t.text);
	if (pos > -9 && live) {
		const x = Math.round(Math.max(XA, X0 + pos * S));
		const bands = th.filter((t) => t.sung.some((s) => x >= s[0] && x < s[1])).map((t) => [Math.round(yAt(t.up, x)), Math.round(yAt(t.lo, x + 1))]);
		k.vline(x, Y, Y + H, ink);
		for (const [a, b] of bands) k.vline(x, a, b, paper);
	}
	if (!c.lines[line].length) {
		const say = "Click between two threads to tie a knot.";
		const w = k.measure(say) + 12;
		k.rect((XA + XB) / 2 - w / 2, gapY(2) - 8, w, 16, paper);
		k.text(say, (XA + XB) / 2, base(gapY(2)), ink, "center");
	}
	affordance(k, v);
	zones(k, v, line, th);
}
function paint(k: Kit, th: Thread[], ink: string, paper: string): void {
	fillAll(k, th.flatMap((t) => t.ink), ink);
	fillAll(k, th.flatMap((t) => t.hollow), paper);
}
function fillAll(k: Kit, polys: number[][], color: string): void {
	const g = k.g;
	g.beginPath();
	for (const p of polys) {
		for (let i = 0; i + 1 < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]);
		g.closePath();
	}
	g.fillStyle = color;
	g.fill();
}
/** the thread that stands out: being pulled, or under the mouse, or marked */
function focus(v: V, line: number): number {
	if (v.ui.mode === "pull" && press) return press.thread;
	const h = v.ui.hover;
	if (h && h.kind === "thread") return h.t;
	if (h && h.kind === "end") return v.c.starts[line][h.row];
	return v.ui.trace;
}
function gapName(v: V, g: number, shift: number): string {
	const held = v.host.held;
	const sc = v.host.scale;
	const m = held.length ? held[g % held.length] : BASE_MIDI + v.host.root + sc[wrap(v.c.tune[g] + shift, sc.length)];
	return NOTE_NAMES[wrap(m, 12)];
}
/** what a click would do, drawn at the place: X = tie, = untie */
function affordance(k: Kit, v: V): void {
	const h = v.ui.hover;
	if (!h || v.ui.mode) return;
	const { ink, paper } = k.t;
	if (h.kind === "end") {
		k.frame(PX + 2, rowY(h.row) - 7.5, 13, 15, ink);
		return;
	}
	if (h.kind !== "site") return;
	const S = stepPx(v.c.steps);
	const x = X0 + h.k * S;
	const y = Math.floor(gapY(h.g));
	k.rect(x - 7, y - 7, 15, 15, paper);
	k.frame(x - 7, y - 7, 15, 15, ink);
	if (h.knot) {
		k.rect(x - 4, y - 2, 9, 1, ink);
		k.rect(x - 4, y + 2, 9, 1, ink);
	} else {
		const a: number[] = [];
		for (let i = -3; i <= 3; i++) a.push(x + i, y + i, 1, 1, x + i, y - i, 1, 1);
		k.rects(a, ink);
	}
}

// ------------------------------------------------------------------------------------------------ gestures
interface Press {
	knots: Knot[];
	order: number[];
	line: number;
	pat: number;
	side: number;
	k: number;
	row: number;
	/** the pressed knot (-1 = none) */
	i: number;
	thread: number;
	kind: "site" | "thread" | "end" | "paper";
	path: { k: number; dir: number }[];
	r: number;
	moved: boolean;
}
let press: Press | null = null;
let dragSum = 0;

function zones(k: Kit, v: V, line: number, th: Thread[]): void {
	const c = v.c;
	const S = stepPx(c.steps);
	const stepAt = (x: number) => clip(Math.round((x - X0) / S), 0, c.steps - 2);
	const gapAt = (y: number) => clip(GAPS - 1 - Math.floor((y - rowY(ROWS - 1)) / (2 * M)), 0, GAPS - 1);
	const rowAt = (y: number) => clip(Math.round((rowY(0) - y) / (2 * M)), 0, ROWS - 1);
	const side = c.sides[line];
	const pat = c.pats[line];
	const seen = () => turnAll(v.s.knots[pat].filter((n) => inLine(n, c.steps)), side, c.steps);
	/** the thread under the mouse (at most 5 px beside it), or -1: empty paper */
	const threadAt = (x: number, y: number) => {
		let best = -1;
		let d = 1e9;
		for (const t of th) {
			const m = Math.abs((yAt(t.up, x) + yAt(t.lo, x)) / 2 - y);
			const half = (yAt(t.lo, x) - yAt(t.up, x)) / 2;
			if (m < d && m <= half + 5) {
				d = m;
				best = t.t;
			}
		}
		return best;
	};
	const what = (x: number, y: number): Ui["hover"] => {
		const g = gapAt(y);
		const q = stepAt(x);
		const i = knotAt(seen(), q, g);
		// a knot is a target over its whole width; free places only near the middle of the gap
		if (i >= 0 && Math.abs(y - gapY(g)) <= 10) return { kind: "site", k: seen()[i][0], g, knot: true };
		if (Math.abs(y - gapY(g)) <= 7) {
			const at = room(seen(), q, g, c.steps);
			if (at >= 0) return { kind: "site", k: at, g, knot: false };
		}
		const t = threadAt(x, y);
		return t < 0 ? null : { kind: "thread", t };
	};
	const h = v.ui.hover;
	const title = h && h.kind === "site" ? (h.knot ? "Knot" : "Free place") : h && h.kind === "thread" ? `Thread ${h.t + 1}` : "Empty paper";
	const text = h && h.kind === "site" ? (h.knot ? "Click: untie this knot, the note is gone. Drag sideways: move it in time." : "Click: tie a knot here. The thread on top sings this note.") : h && h.kind === "thread" ? "Drag up or down: pull this thread across the others. Click: keep it marked so that you can follow it." : "Click: frees a marked thread. Shift-drag: move the whole cloth in time.";
	k.zone({
		id: "cloth", x: XA, y: Y, w: XB - XA, h: H, title, text,
		move: (e) => void (v.ui.hover = what(e.x, e.y)),
		down: (e) => {
			const w = what(e.x, e.y);
			const kn = seen();
			const row = rowAt(e.y);
			press = { knots: v.s.knots[pat], order: v.s.order, line, pat, side, k: stepAt(e.x), row, i: w && w.kind === "site" && w.knot ? knotAt(kn, w.k, w.g) : -1, thread: threadAt(e.x, e.y), kind: w && w.kind === "site" ? "site" : w && w.kind === "thread" ? "thread" : "paper", path: [], r: row, moved: false };
			v.ui.mode = e.shift ? "roll" : "press";
		},
		drag: (e) => {
			const p = press;
			if (!p) return;
			const dx = e.x - e.x0;
			const dy = e.y - e.y0;
			if (v.ui.mode === "press" && Math.hypot(dx, dy) > 5) {
				if (p.kind === "paper") return;
				v.ui.mode = p.i >= 0 && Math.abs(dx) > 1.6 * Math.abs(dy) ? "slide" : "pull";
				v.ui.hover = null;
			}
			const apply = (fn: (kn: Knot[]) => Knot[]) => v.edit((s) => void (s.knots[p.pat] = editOn(p.knots, p.side, c.steps, fn)));
			if (v.ui.mode === "roll") apply((kn) => roll(kn, Math.round(dx / S), c.steps));
			if (v.ui.mode === "slide") apply((kn) => slide(kn, p.i, Math.round((e.x - X0) / S), c.steps));
			if (v.ui.mode === "pull") {
				const rho = (rowY(0) - e.y) / (2 * M);
				const kk = stepAt(e.x);
				let guard = 0;
				while (Math.abs(rho - p.r) > 0.55 && guard++ < ROWS) {
					const dir = rho > p.r ? 1 : -1;
					const lastP = p.path[p.path.length - 1];
					if (lastP && lastP.dir !== dir && kk <= lastP.k + 1) p.path.pop();
					else if (p.r + dir >= 0 && p.r + dir < ROWS) p.path.push({ k: Math.max(kk, lastP ? lastP.k + 2 : p.k), dir });
					else break;
					p.r += dir;
				}
				apply((kn) => (p.path.length ? pull(kn, p.row, p.k, p.path, c.steps) : kn));
			}
		},
		up: () => {
			const p = press;
			press = null;
			if (p && v.ui.mode === "press") {
				const w = what(upX, upY);
				if (p.kind === "thread") v.ui.trace = v.ui.trace === p.thread ? -1 : p.thread;
				else if (p.kind === "paper") v.ui.trace = -1;
				else if (w && w.kind === "site") v.edit((q) => void (q.knots[p.pat] = editOn(q.knots[p.pat], p.side, c.steps, (kn) => toggle(kn, w.k, w.g, c.steps))));
			}
			v.ui.mode = "";
		},
	});
	// remember where the mouse went up (the kit's up event has no extra state)
	const z = k.zones[k.zones.length - 1];
	const up0 = z.up!;
	z.up = (e) => {
		upX = e.x;
		upY = e.y;
		up0(e);
		v.ui.hover = what(e.x, e.y);
	};
	// thread ends: click = lift out / lay in, drag = exchange two threads
	for (let r = 0; r < ROWS; r++) {
		const t = c.starts[line][r];
		k.zone({
			id: "end" + r, x: PX, y: rowY(r) - 14, w: NUM, h: 28, title: `Thread ${t + 1}${c.on[t] ? "" : " (out)"}`,
			text: c.on[t] ? "Click: lift this thread out, its notes become rests. Drag up or down: exchange it with another thread." : "Click: lay this thread in again. Drag up or down: exchange it with another thread.",
			move: () => void (v.ui.hover = { kind: "end", row: r }),
			down: () => {
				press = { knots: [], order: v.s.order, line, pat, side, k: 0, row: r, i: -1, thread: t, kind: "end", path: [], r, moved: false };
				v.ui.mode = "end";
			},
			drag: (e) => {
				const p = press;
				if (!p) return;
				const to = rowAt(e.y);
				if (to === p.r) return;
				p.r = to;
				p.moved = true;
				v.edit((s) => void (s.order = swapThreads(p.order, p.thread, startOf(c, p.order, p.line, to))));
			},
			up: () => {
				if (press && !press.moved) v.set("on" + t, c.on[t] ? 0 : 1);
				press = null;
				v.ui.mode = "";
			},
		});
	}
	for (let g = 0; g < GAPS; g++) {
		k.zone({
			id: "tune" + g, x: NX - 4, y: gapY(g) - 14, w: PX - NX + 4, h: 28, title: "Note", text: "The note of the knots in this gap. Drag up or down along the scale. Double-click to reset.",
			move: quiet(v),
			down: () => void (dragSum = 0),
			drag: (e) => {
				dragSum -= e.dy;
				const n = Math.trunc(dragSum / 8);
				if (!n) return;
				dragSum -= n * 8;
				v.edit((s) => void (s.tune[g] = clip(s.tune[g] + n, -7, 14)));
			},
			dbl: () => v.edit((s) => void (s.tune[g] = [0, 1, 2, 3, 5][g])),
		});
	}
}
let upX = 0;
let upY = 0;
/** thread that lies on `row` at the start of `line`, if `order` were the start order of the song */
function startOf(c: Compiled, order: number[], line: number, row: number): number {
	const t = c.starts[line][row];
	// c.starts uses the present order; map back through it
	return order[c.starts[0].indexOf(t)];
}

// ------------------------------------------------------------------------------------------------ text column
/** the mouse is on something that is not a thread, a knot or a number: nothing stays marked */
const quiet = (v: V) => () => {
	v.ui.hover = null;
	v.ui.trace = -1;
};
const SIDES = ["Same", "Upside down", "Backwards", "Both"];
const TABS: [string, string[]][] = [
	["Plait", ["rate", "steps", "spread", "ring", "one"]],
	["Sound", ["octave", "tone", "body", "accent", "level"]],
];
const defs = new Map(core.params.map((d) => [d.id, d]));
/** baseline of text row i */
const rowBase = (i: number) => Y + R * i + 11;

function column(k: Kit, v: V): void {
	letters(k, v);
	TABS.forEach(([name], i) => {
		const x = RX + i * 46;
		const y = rowBase(2);
		const on = v.ui.tab === i;
		if (on) k.rect(x, y - 11, 42, 14, k.t.sel);
		k.text(name, x + 21, y, on ? k.t.selFg : k.t.label, "center");
		const st = k.zone({ id: "tab" + i, x, y: y - 11, w: 44, h: R, title: name, text: i ? "Sound of the threads." : "How the cloth is read.", move: quiet(v), down: () => void (v.ui.tab = i) });
		if (st.hover && !on) k.rect(x + 8, y + 2, 26, 1, k.t.text);
	});
	TABS[v.ui.tab][1].forEach((id, i) => row(k, v, id, rowBase(3 + i)));
	loopRow(k, v, rowBase(8));
	rounds(k, v, rowBase(9));
}
/** the form: four cells of the same size, one letter in the middle of each. Click = look at that loop. */
const CELL_W = RW / PARTS;
const CELL_H = 30;
export const cellX = (j: number): number => RX + j * CELL_W;
function letters(k: Kit, v: V): void {
	const n = v.c.n;
	const { abs } = place(v);
	const now = v.step >= 0 ? wrap(abs, v.c.period) % n : -1;
	const { line } = shown(v);
	const looked = line % n;
	for (let j = 0; j <= Math.min(n, PARTS - 1); j++) {
		const x = cellX(j);
		const f = v.s.form[j];
		if (j === n) {
			k.text("+", x + CELL_W / 2, Y + 18, k.t.label, "center", 18);
			k.zone({ id: "add", x, y: Y, w: CELL_W, h: CELL_H, title: "One loop more", text: "Click: add a loop to the form.", move: quiet(v), down: () => v.edit((s) => void (s.form[j].pat = 1)) });
			continue;
		}
		const playing = j === now;
		const color = playing ? k.t.paper : k.t.text;
		if (playing) k.rect(x, Y, CELL_W, CELL_H, k.t.ink);
		k.text("AB"[f.pat], x + CELL_W / 2, Y + 18, color, "center", 22, 600);
		signs(k, f.side, f.shift, x + CELL_W / 2, Y + 27, color);
		if (j === looked && !playing) k.rect(x + 6, Y + CELL_H - 1, CELL_W - 12, 1, k.t.text);
		k.zone({
			id: "letter" + j, x, y: Y, w: CELL_W, h: CELL_H, title: `Loop ${j + 1} of ${n}`, text: "Click: look at this loop in the cloth. While the song plays, click it again to follow the song.",
			move: quiet(v),
			down: () => {
				if (v.step < 0) v.ui.part = j;
				else v.ui.hold = v.ui.hold === j ? -1 : j;
			},
		});
	}
}
/** small signs in their own row below a letter, centred: arrow left = backwards, arrow down = upside down, number = shift */
function signs(k: Kit, side: number, shift: number, cx: number, y: number, color: string): void {
	const s = shift ? (shift > 0 ? "+" : "−") + Math.abs(shift) : "";
	const parts = [side & 2 ? 5 : 0, side & 1 ? 5 : 0, s ? Math.ceil(k.measure(s)) : 0].filter((w) => w > 0);
	if (!parts.length) return;
	let x = Math.round(cx - (parts.reduce((m, w) => m + w, 0) + 2 * (parts.length - 1)) / 2);
	const a: number[] = [];
	if (side & 2) {
		a.push(x, y - 4, 5, 1);
		for (let i = 1; i <= 2; i++) a.push(x + i, y - 4 - i, 1, 1, x + i, y - 4 + i, 1, 1);
		x += 7;
	}
	if (side & 1) {
		a.push(x + 2, y - 7, 1, 7);
		for (let i = 1; i <= 2; i++) a.push(x + 2 - i, y - 1 - i, 1, 1, x + 2 + i, y - 1 - i, 1, 1);
		x += 7;
	}
	if (a.length) k.rects(a, color);
	if (s) k.text(s, x, y, color);
}
/** the loop that is looked at: pattern, side, shift, delete */
function loopRow(k: Kit, v: V, y: number): void {
	const n = v.c.n;
	const { line } = shown(v);
	const j = line % n;
	const f = v.s.form[j];
	const put = (id: string, x: number, w: number, title: string, text: string, s: string, color: string, down: () => void, align: "left" | "center" | "right" = "left", tx = x): void => {
		const st = k.zone({ id, x, y: y - 11, w, h: R, title, text, move: quiet(v), down });
		k.text(s, align === "right" ? x + w : align === "center" ? x + w / 2 : tx, y, color, align);
		if (st.hover) {
			const m = k.measure(s);
			const x0 = align === "right" ? x + w - m : align === "center" ? x + (w - m) / 2 : tx;
			k.rect(x0, y + 2, m, 1, k.t.text);
		}
	};
	put("pat", RX, 15, `Pattern of loop ${j + 1}`, "Click: pattern A or pattern B.", "AB"[f.pat], k.t.text, () => v.edit((s) => void (s.form[j].pat = 1 - (f.pat & 1))));
	put("side", RX + 18, 58, "Turn the loop over", "Click: same, upside down, backwards, both.", SIDES[f.side], k.t.text, () => v.edit((s) => void (s.form[j].side = (f.side + 1) & 3)));
	const sh = k.zone({
		id: "shift", x: RX + 76, y: y - 11, w: 20, h: R, title: "Shift", text: "Moves the notes of this loop along the scale. Drag up or down.", move: quiet(v), down: () => void (dragSum = 0),
		drag: (e) => {
			dragSum -= e.dy;
			const d = Math.trunc(dragSum / 8);
			if (!d) return;
			dragSum -= d * 8;
			v.edit((s) => void (s.form[j].shift = clip(s.form[j].shift + d, -7, 7)));
		}, dbl: () => v.edit((s) => void (s.form[j].shift = 0)),
	});
	const s = f.shift ? (f.shift > 0 ? "+" : "−") + Math.abs(f.shift) : "0";
	k.text(s, RX + 94, y, k.t.text, "right");
	if (sh.hover) k.rect(RX + 94 - k.measure(s), y + 2, k.measure(s), 1, k.t.text);
	if (n > 1)
		put("del", RX + 99, 13, "Delete this loop", "Click: take this loop out of the form.", "×", k.t.label, () =>
			v.edit((s) => {
				const kept = s.form.slice(0, n).filter((_, q) => q !== j);
				while (kept.length < PARTS) kept.push({ pat: 2, side: 0, shift: 0 });
				s.form = kept;
				v.ui.part = Math.max(0, Math.min(v.ui.part, n - 2));
				v.ui.hold = -1;
			}), "center");
}
/** one square per round of the form: how many rounds until every thread is home. Nothing else. */
function rounds(k: Kit, v: V, y: number): void {
	const m = v.c.period / v.c.n;
	const { abs } = place(v);
	const now = v.step >= 0 ? Math.floor(wrap(abs, v.c.period) / v.c.n) : 0;
	for (let q = 0; q < m; q++) {
		const x = RX + q * 12;
		k.frame(x, y - 8, 9, 9, k.t.text);
		if (q === now && v.step >= 0) k.rect(x, y - 8, 9, 9, k.t.text);
	}
	k.zone({ id: "round", x: RX, y: y - 11, w: 80, h: R, title: `Round ${now + 1} of ${m}`, text: `One square per round of the form. After ${m} rounds every thread is back on its row and the piece starts again.`, move: quiet(v) });
}
function row(k: Kit, v: V, id: string, y: number): void {
	const d = defs.get(id)!;
	const i = k.inter;
	const n = pInt(d) ? pMax(d) - pMin(d) : 0;
	const span = n ? Math.min(150, n * 12) : 150;
	const st = k.zone({
		id, x: RX, y: y - 11, w: RW, h: R, title: d.long ?? d.name, text: d.info,
		move: quiet(v),
		down: () => void (i.acc = pNorm(d, v.p[id])),
		drag: (e) => {
			i.acc = clip(i.acc - (e.dy / span) * (e.shift || e.cmd ? 0.1 : 1), 0, 1);
			v.set(id, pClamp(d, pDenorm(d, i.acc)));
		},
		dbl: () => v.set(id, d.def),
	});
	k.text(d.name, RX, y, k.t.label);
	const s = pText(d, v.p[id]);
	k.text(s, RX + RW, y, k.t.text, "right");
	if (st.hover) k.rect(RX + RW - k.measure(s), y + 2, k.measure(s), 1, k.t.text);
}

export const face: Face<State, Compiled, Ui> = {
	width: FW,
	page: {
		title: "Interlace",
		line: "Six plaited threads. Where two threads cross, the one on top sings and the other one rests.",
		how: [
			"Click between two threads to tie a knot (X). Click a knot to untie it (=). Drag a knot sideways to move it in time.",
			"Drag a thread up or down: it is pulled across the others along your path. Click a thread to keep it marked.",
			"Numbers at both ends: which thread it is. Click a left number to lift the thread out, drag it to exchange two threads.",
			"Note names at the left: drag to tune the gap beside them.",
			"Big letters, top right: the loops of the form. Click a letter to look at that loop, + adds one. The line below changes it: pattern, side, shift, delete.",
			"Small squares: rounds of the form until every thread is home again.",
		],
		guarantee: "every thread goes over, under, over, under; at each knot exactly one of two sings; no thread ever sings twice in a row; with One voice on, each note ends when the next one starts.",
		keys: true,
	},
	ui: () => ({ hover: null, mode: "", trace: -1, hold: -1, part: 0, tab: 0 }),
	draw(k, v) {
		k.background();
		cloth(k, v);
		column(k, v);
	},
	mouse(e, v) {
		if (e.type === "out" || e.type === "move") quiet(v)();
	},
};
