// Riffle's face, round 4b. One sheet of paper: the tune on the left, the field on the right, on one pitch axis.
// The idea you see at once: every step plays the next note of the tune forwards or backwards, or rests. A filled note plays;
// beside it an outline shows the note this step could play instead (the other direction). A bar without notes shows the two
// threads (solid = forwards, dashed = backwards) as the guide for drawing. Pointing shows in grey what a click will do.
// The first note of a bar may be any note of the tune: its column shows them all as short marks. Under the field: the player of
// each note. The field always shows the part whose letter is on paper; it never jumps with the music. Only rectangles on whole
// pixels. The two keys (Forward Key, Backward Key) are parameters, not on the face.
import type { Kit } from "../frame/kit.ts";
import type { Face, FaceMouse, ParamDef, View } from "../frame/types.ts";
import { degreeToMidi, NOTE_NAMES, noteName, pText } from "../frame/util.ts";
import { at, core, LINES, LOW, MAXSTEPS, md, nextOf, pick, pitchOfCard, resize, ringOf, TOP, velocityOf, type At, type Compiled, type Part, type State } from "./core.ts";
import { listen } from "./live.ts";

type V = View<State, Compiled, Ui>;
interface Ui {
	/** the part on show: a line, 0..3 (A..D). It changes only when you click a letter. */
	line: number;
}

const W = 720;
const X0 = 4; // the picture: 4 .. 584
const PICW = 580;
const DX = 20; // tune: 144 wide, so 12 notes get 12 px each
const DW = 144;
const SX = 168; // field: 416 wide
const SW = 416;
const PX = 600; // text column, 112 wide, 16 px to the right of the picture
const PW = 112;
const Y0 = 4;
const FY = 20; // field
const FH = 128;
const ROW = 8; // px per scale degree
const base = (r: number) => Y0 + 16 * r + 11;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** the pixel row of a degree: tune, threads and notes all use it */
const lineY = (deg: number) => FY + FH - ROW * (clamp(Math.round(deg), LOW, TOP) - LOW) - 4;

// mouse memory (one mouse, one face)
let acc = 0;
let mouse = { x: -1, y: -1, in: "" };
let mode: "draw" | "erase" | "wait" | "" = "";
let lastCol = -1;
let lastY = 0;

/** notes played with a key: step -> thread (1 forward, -1 backward). Kept for the bar they were played in. */
const keyed = new Map<number, number>();

/** One column of the field: a step of the part on show, in the pass that plays now or plays next. */
export interface Col {
	k: number;
	a: At;
	/** 1 forward thread, -1 backward thread, 0 rest */
	t: number;
	/** tune notes of each thread taken in this bar before this step */
	u: number;
	d: number;
	/** tune index of the next note of each thread */
	f: number;
	b: number;
	/** the note of this step, null = rest */
	m: number;
	voice: number;
	degree: number;
	/** the first note of its bar (or the first step of an empty bar): it may be any note of the tune */
	fan: boolean;
	/** played with a key, not by the part */
	key: boolean;
	/** length in steps */
	len: number;
}

/** What is on show: the line, its part in the form, the first step and the width of a step. Never follows the music. */
export function shown(v: V) {
	const c = v.c;
	const has = (l: number) => c.parts.some((p) => p.line === l);
	const line = has(v.ui.line) ? v.ui.line : c.parts[0].line;
	let part: Part = c.parts.find((p) => p.line === line)!;
	let k0 = part.at;
	let live = false;
	if (v.step >= 0) {
		const a = at(c, v.step);
		const r = v.step - a.pass * c.F;
		if (a.part.line === line) {
			part = a.part;
			k0 = a.pass * c.F + part.at;
			live = true;
		} else {
			// the next time this line plays
			const next = c.parts.find((p) => p.line === line && p.at > r);
			part = next ?? part;
			k0 = (next ? a.pass : a.pass + 1) * c.F + part.at;
		}
	}
	const s = clamp(Math.floor(SW / part.len), 13, 26);
	return { line, part, k0, n: part.len, s, live };
}

/** Deal the part on show, step by step, as it will play: with the notes already played with keys, and the key held now. */
export function columns(v: V): Col[] {
	const c = v.c;
	const { part, k0, n, live } = shown(v);
	const now = live ? v.step : -1;
	// notes played with a key in this bar (from the preview's display; in Max from the player)
	if (v.step >= 0)
		for (let i = 0; i < 8; i++) {
			const h = v.disp[17 + i * 2];
			if (Math.abs(h) > 1.5) keyed.set(Math.round(v.disp[16 + i * 2]) - 1, Math.sign(h));
		}
	for (const k of keyed.keys()) if (v.step < 0 || k > v.step || k < v.step - 64) keyed.delete(k);
	const r = v.p.padR > 0.5;
	const l = v.p.padL > 0.5;
	const held = r && l ? -Math.sign(v.disp[0] || -1) : r ? 1 : l ? -1 : 0;
	const lastK = Math.round(v.disp[6]);
	const cols: Col[] = [];
	let u = 0;
	let d = 0;
	for (let i = 0; i < n; i++) {
		const k = k0 + i;
		const a = at(c, k);
		if (a.si === 0) u = d = 0;
		// the real count of the bar (after edits while it plays): taken from the player once it has dealt in this bar
		if (live && lastK === k - 1 && (v.disp[3] || v.disp[4]) && at(c, k - 1).bar === a.bar) {
			u = Math.round(v.disp[3]);
			d = Math.round(v.disp[4]);
		}
		let t = a.t;
		let key = false;
		if (live && k <= now && keyed.has(k)) (t = keyed.get(k)!), (key = true);
		if (live && k === now + 1 && held) (t = held), (key = true);
		const start = a.part.starts[a.sec] ?? 0;
		const col: Col = { k, a, t, u, d, f: md(start + u, c.M), b: md(start - 1 - d, c.M), m: -1, voice: -1, degree: 0, fan: false, key, len: 0 };
		if (t) {
			const q = nextOf(c, a, t, u, d);
			col.m = q.m;
			col.voice = q.voice;
			col.degree = c.deck[q.m] + a.part.shift;
			if (c.deck[q.m] < 0 || c.mute[q.voice]) col.m = -2; // a silent turn
			if (t > 0) u++;
			else d++;
		}
		cols.push(col);
	}
	// the first note of every bar
	for (let i = 0; i < n; i++) {
		if (cols[i].a.si !== 0) continue;
		let j = i;
		while (j < n && cols[j].a.sec === cols[i].a.sec && !cols[j].t) j++;
		cols[j < n && cols[j].a.sec === cols[i].a.sec ? j : i].fan = true;
	}
	// lengths, as far as the part on show can tell
	const L = ringOf({ p: v.p, host: v.host });
	for (let i = 0; i < n; i++) {
		const q = cols[i];
		if (q.m < 0) continue;
		let len = L > 0 ? L : n - i;
		for (let j = i + 1; j < n && j - i < len; j++) {
			const o = cols[j];
			if (o.m === -1) continue;
			if ((L === -1 && o.m >= 0) || o.voice === q.voice) len = j - i;
		}
		q.len = len;
	}
	return cols;
}

export const face: Face<State, Compiled, Ui> = {
	width: W,
	page: {
		title: "Riffle",
		line: "A MIDI sequencer that deals one tune out to its players. Every step plays the next note of the tune forwards or backwards, or rests. You choose which.",
		how: [
			"The tune is on the left: draw its notes. In the field, filled notes play. Each has an outline beside it: the note it could play instead. In a rest, two thin threads show both choices: solid = the tune forwards, dashed = backwards.",
			"Click an outline: it plays. Click a note: rest. Drag: draw a melody; it follows the two threads. Point anywhere first: the field shows in grey what the click will do.",
			"The first note of a bar can be any note of the tune: its column shows them all as short marks. Click one.",
			"The figure under a note is its player. In every bar each player plays once before one plays twice. One synth: Out = Track, the players differ in loudness (Accent). Many synths: Out = Ports.",
			"While it plays, hold M (forwards) or V (backwards): every step takes that thread, in orange. The part does not change. In Live: Forward Key and Backward Key.",
			"The letters are the order of the parts. The letter on paper is on show; inverted = plays now. Click a letter to show it, click it again to change it.",
		],
		guarantee: "In every bar each player plays once before one plays twice, and each note of the tune comes once before one comes twice. An edit changes only the rest of its bar.",
		keys: true,
	},
	ui: () => ({ line: 0 }),

	draw(k, v) {
		listen((id, x) => v.set(id, x), (v.grid * 60000) / v.host.bpm);
		k.background(k.t.bg);
		k.rect(X0, Y0, PICW, 160, k.t.paper);
		const cols = columns(v);
		drawTune(k, v);
		drawField(k, v, cols);
		drawForm(k, v);
		drawRows(k, v);
		// nothing may stick out of the paper (Max has no clip)
		k.rect(0, 0, W, Y0, k.t.bg);
		k.rect(0, Y0 + 160, W, 5, k.t.bg);
	},
	mouse(e) {
		if (e.type === "out" || e.type === "move") mouse.in = "";
	},
};

const grey = (k: Kit) => k.mix(k.t.paper, k.t.ink, 0.45);
/** the threads and the marks: quieter than the notes, louder than the grid */
const threadTone = (k: Kit) => k.mix(k.t.paper, k.t.ink, k.t.dark ? 0.56 : 0.42);

const EMPTY = "Drag to draw a melody; it follows the two threads.";
const FIELD_INFO =
	"Filled = plays. Outline = what a step could play instead: click it. Click a note: rest. Drag to draw a melody; it follows the two threads (solid = the tune forwards, dashed = backwards). Pointing shows in grey what a click will do.";

/** note height by loudness: the only place the picture shows Accent */
export const heightOf = (vel: number) => (vel >= 0.75 ? 7 : vel < 0.5 ? 3 : 5);
/** where the thin threads are drawn. "empty" (chosen in round 4b): only in a bar without notes, as the guide for drawing; a bar
 * with notes shows each note's alternative as an outline instead. Tried and dropped: "all" (through every step, with vertical
 * steps: read as links between notes), "rests" (in every rest: the same), "boxes" (two outlines in every rest: a wall of boxes),
 * "none" (an empty bar has nothing to draw along). */
const THREADS: "all" | "rests" | "none" | "boxes" | "empty" = "empty";

/** the pixel row of tune note m in the field, for the player who plays it (a held chord bends it) */
function yOfNote(v: V, m: number, voice: number): number {
	const c = v.c;
	const deg = c.deck[m] + shown(v).part.shift;
	const o = c.oct[Math.max(0, voice)];
	return lineY(deg + (pitchOfCard(deg, o, v.host) - degreeToMidi(deg, o, v.host)) / (12 / v.host.scale.length));
}
/** the column under x */
const colOf = (v: V, x: number) => {
	const { s, n } = shown(v);
	return clamp(Math.floor((x - SX) / s), 0, n - 1);
};
/** the note a step could play instead (the other thread), or -1 */
export function altOf(v: V, q: Col): number {
	if (q.fan || q.m < 0) return -1;
	const m = q.t > 0 ? q.b : q.f;
	return v.c.deck[m] >= 0 && yOfNote(v, m, q.voice) !== yOfNote(v, q.m, q.voice) ? m : -1;
}

/** What a click at (x, y) in the field does. On a note: rest. Elsewhere the nearer thread plays (in a bar's first column: the
 * nearest tune note). null = the click changes nothing. */
export function clickAt(v: V, x: number, y: number): { i: number; hand: number; m?: number } | null {
	const c = v.c;
	const i = colOf(v, x);
	const q = columns(v)[i];
	if (q.m >= 0 && Math.abs(yOfNote(v, q.m, q.voice) - y) <= 5) return { i, hand: 0 };
	if (q.fan) {
		let best = -1;
		let dist = 1e9;
		for (let j = 0; j < c.M; j++) {
			if (c.deck[j] < 0) continue;
			const e = Math.abs(yOfNote(v, j, q.voice) - y) - (j === q.m ? 0.5 : 0);
			if (e < dist) (dist = e), (best = j);
		}
		const hand = q.t || 1;
		return hand !== q.t || best !== q.m ? { i, hand, m: best } : null;
	}
	const ef = Math.abs(yOfNote(v, q.f, q.voice) - y);
	const eb = Math.abs(yOfNote(v, q.b, q.voice) - y);
	const hand = ef < eb ? 1 : eb < ef ? -1 : q.t || 1;
	return hand !== q.t ? { i, hand } : null;
}

/** The part on show as it will play after a click at (x, y): the hover preview. Exactly what the click makes (tested). */
export function preview(v: V, x: number, y: number): Col[] | null {
	const a = clickAt(v, x, y);
	if (!a) return null;
	const { line } = shown(v);
	const s2 = structuredClone(v.s) as State;
	s2.lines[line] = pick(s2.lines[line], a.i, v.c.B, v.c.M, a.hand, a.m);
	const c2 = core.compile(s2, { p: v.p, host: v.host });
	return columns(Object.create(v, { s: { value: s2 }, c: { value: c2 } }) as V);
}

// ---- the field -----------------------------------------------------------------------------------------------------
function drawField(k: Kit, v: V, now0: Col[]): void {
	const t = k.t;
	const c = v.c;
	const { s, n, live, line } = shown(v);
	const X = (i: number) => SX + i * s;
	const end = X(n);
	const yOf = (m: number, voice: number) => yOfNote(v, m, voice);
	const tone = threadTone(k);
	const barInk = grey(k);
	// hover: the field shows what a click here will do. Changed notes are grey until you click (they cannot sound yet).
	const pv = k.inter.hover === "field" && mouse.in === "field" && !mode ? preview(v, mouse.x, mouse.y) : null;
	const cols = pv ?? now0;
	const changed = (i: number) => !!pv && (pv[i].t !== now0[i].t || pv[i].m !== now0[i].m);
	// bar lines
	for (let i = 0; i < n; i++) if (cols[i].a.si === 0) k.rect(X(i), FY, 1, FH, barInk);
	// the two threads, thin: where the next note of each thread lies. Solid = forwards, dashed = backwards (3 on, 2 off).
	const solid: number[] = [];
	const dots: number[] = [];
	const silentBar = new Set<number>();
	for (const q of cols) silentBar.add(q.a.sec);
	for (const q of cols) if (q.t) silentBar.delete(q.a.sec);
	for (let i = 0; i < n && THREADS !== "none" && THREADS !== "boxes"; i++) {
		const q = cols[i];
		if (q.fan || (THREADS === "rests" && q.t) || (THREADS === "empty" && !silentBar.has(q.a.sec))) continue;
		const x0 = X(i) + (q.a.si === 0 ? 1 : 0);
		const nx = i + 1 < n && !cols[i + 1].fan && cols[i + 1].a.si !== 0 ? cols[i + 1] : null;
		for (const [m, next, out, dot] of [[q.f, nx?.f, solid, false], [q.b, nx?.b, dots, true]] as const) {
			const y = yOf(m, q.voice);
			for (let x = x0; x < X(i + 1); x++) if (!dot || (x - SX) % 5 < 3) out.push(x, y, 1, 1);
			if (THREADS === "all" && next !== undefined && next !== m) {
				const y1 = yOf(next, q.voice);
				for (let yy = Math.min(y, y1); yy <= Math.max(y, y1); yy++) if (!dot || yy % 5 < 3) out.push(X(i + 1), yy, 1, 1);
			}
		}
	}
	k.rects(solid, tone);
	k.rects(dots, tone);
	// the first note of a bar: every note of the tune is a mark
	const marks: number[] = [];
	for (let i = 0; i < n; i++) {
		if (!cols[i].fan) continue;
		const seen = new Set<number>();
		for (let j = 0; j < c.M; j++) {
			if (c.deck[j] < 0) continue;
			const y = yOf(j, cols[i].voice);
			if (seen.has(y)) continue;
			seen.add(y);
			marks.push(X(i) + 3, y, s - 5, 1);
		}
	}
	k.rects(marks, tone);
	// notes: filled = plays, at its pitch, as long as it rings; 7, 5 or 3 px high = loud, middle, soft (Accent).
	// Outline = what this step could play instead (the other thread): one step long, 5 px high.
	const ink: number[] = [];
	const hot: number[] = [];
	const wait: number[] = [];
	const alt: number[] = [];
	const box = (i: number, ya: number, wa: number) => alt.push(X(i) + 2, ya - 2, wa, 1, X(i) + 2, ya + 2, wa, 1, X(i) + 2, ya - 1, 1, 3, X(i) + 1 + wa, ya - 1, 1, 3);
	for (let i = 0; i < n; i++) {
		const q = cols[i];
		// a rest: both choices are outlines
		if (THREADS === "boxes" && !q.t && !q.fan) {
			for (const m of [q.f, q.b]) if (c.deck[m] >= 0) box(i, yOf(m, q.voice), s - 3);
			continue;
		}
		if (q.m < 0) continue;
		const y = yOf(q.m, q.voice);
		const w = Math.max(2, Math.min(end - X(i) - 1, Math.round(q.len * s)) - 2);
		const h = heightOf(velocityOf(c, { p: v.p, host: v.host }, q));
		(changed(i) ? wait : q.key ? hot : ink).push(X(i) + 2, y - (h >> 1), w, h);
		const o = altOf(v, q);
		if (o < 0) continue;
		const ya = yOf(o, q.voice);
		const wa = Math.min(w, s - 3);
		box(i, ya, wa);
	}
	k.rects(alt, t.ink);
	k.rects(ink, t.ink);
	k.rects(hot, t.accent);
	k.rects(wait, barInk);
	// the players, one row under the field: the figure stands under its note. Inverted = plays now; grey = played already.
	const now = live ? v.step - shown(v).k0 : -1;
	let cur = -1;
	for (let i = 0; i <= now && i < n; i++) if (cols[i].t) cur = i;
	for (let i = 0; i < n; i++) {
		const q = cols[i];
		if (!q.t) continue;
		const silent = q.m < 0;
		if (i === cur) k.rect(X(i), Y0 + 16 * 9, s, 16, t.ink);
		const col = i === cur ? t.paper : i < cur || silent ? barInk : t.ink;
		k.text(silent ? "–" : String(q.voice + 1), X(i) + s / 2, base(9) + 1, col, "center", 12, 600);
	}
	// row 0: the bars, named by their place in the song. While another part plays: when this one comes.
	const bars = cols.filter((q) => q.a.si === 0).map((q) => q.a.bar + 1);
	if (v.step >= 0 && !live) {
		const span = bars.length > 1 ? `bars ${bars[0]}–${bars[bars.length - 1]}` : `bar ${bars[0]}`;
		k.text(`Part ${LINES[line]} plays next: ${span}`, SX + 3, base(0), t.ink, "left", 9, 600);
	} else for (let i = 0; i < n; i++) if (cols[i].a.si === 0) k.text(`Bar ${cols[i].a.bar + 1}`, X(i) + 3, base(0), barInk, "left", 9, 500);
	// now: one thin line, moving with the beat
	if (live) {
		const px = clamp(Math.round(SX + (v.beat / v.grid - shown(v).k0) * s), SX, end - 1);
		k.rect(px, FY, 1, FH, t.ink);
	}
	// empty part: say what to do
	if (!cols.some((q) => q.t)) {
		const say = EMPTY;
		const w = Math.ceil(k.measure(say, 12, 500)) + 12;
		k.rect(Math.round(SX + SW / 2 - w / 2), FY + FH / 2 - 10, w, 18, t.paper);
		k.text(say, SX + SW / 2, FY + FH / 2 + 3, t.ink, "center", 12, 500);
	}

	// ---- gestures
	const colAt = (x: number) => colOf(v, x);
	const X0c = (i: number) => X(i) + Math.floor(s / 2);
	const edit = (i: number, hand: number, m?: number) =>
		v.edit((st) => void (st.lines[line] = pick(st.lines[line], i, c.B, c.M, hand, m)));
	const onNote = (i: number, y: number) => clickAt(v, X0c(i), y)?.hand === 0;
	const apply = (i: number, y: number) => {
		const q = columns(v)[i];
		if (mode === "erase") {
			if (q.t) edit(i, 0);
			return;
		}
		// drawing never rests a note: the nearer thread (or tune note) plays
		const a = clickAt(v, X0c(i), y);
		if (!a) return;
		if (a.hand === 0) return;
		edit(i, a.hand, a.m);
	};
	const z = k.zone({
		id: "field", x: SX, y: FY, w: n * s, h: FH, title: "The field",
		text: FIELD_INFO,
		move: (e) => {
			mouse = { x: e.x, y: e.y, in: "field" };
			const i = colAt(e.x);
			const q = now0[i];
			const a = clickAt(v, X0c(i), e.y);
			const where = q.fan ? "First note of the bar" : q.t ? `Step ${q.a.si + 1}: a note` : `Step ${q.a.si + 1}: a rest`;
			v.info(
				where,
				q.fan
					? "The bar may start on any note of the tune: click a mark. The field shows in grey what the bar will play."
					: a?.hand === 0
					? "Filled = plays. Click: rest. Drag it up or down: the other thread. The field shows in grey what the bar will play."
					: q.t
					? "Outline = what this step could play instead. Click it: it plays. The field shows in grey what the bar will play."
					: "A rest. Click: the nearer thread plays here. Drag to draw a melody; it follows the two threads.",
			);
			v.redraw();
		},
		down: (e) => {
			const i = colAt(e.x);
			lastCol = i;
			lastY = e.y;
			// on a note: wait. Release = rest; drag sideways = erase; drag up or down = move it to the other thread or a mark
			mode = onNote(i, e.y) ? "wait" : "draw";
			v.redraw();
			if (mode === "draw") apply(i, e.y);
		},
		drag: (e) => {
			mouse = { x: e.x, y: e.y, in: "field" };
			const i = colAt(e.x);
			if (mode === "wait") {
				if (i !== lastCol) {
					mode = "erase";
					apply(lastCol, lastY);
				} else if (Math.abs(e.y - lastY) >= 4) mode = "draw";
				else return;
			}
			if (i === lastCol) {
				if (mode === "draw") apply(i, e.y);
			} else {
				const dir = Math.sign(i - lastCol);
				for (let j = lastCol + dir; j !== i + dir; j += dir) apply(j, Math.round(lastY + ((e.y - lastY) * (j - lastCol)) / (i - lastCol)));
			}
			lastCol = i;
			lastY = e.y;
		},
		up: () => {
			if (mode === "wait") {
				mode = "erase";
				apply(lastCol, lastY);
			}
			mode = "";
		},
	});
	// hover: one line under the step
	if (z.hover && mouse.in === "field") {
		const i = colAt(mouse.x);
		k.rect(X(i) + 1, FY + FH - 1, s - 1, 1, t.ink);
	}
	// the row of players: Info only
	const pz = k.zone({
		id: "figures", x: SX, y: Y0 + 16 * 9, w: n * s, h: 16, title: "Players",
		text: "The figure is the player of the note above it. Inverted = plays now. In every bar each player plays once before one plays twice.",
		move: (e) => {
			mouse = { x: e.x, y: e.y, in: "figures" };
			v.redraw();
		},
	});
	if (pz.hover && mouse.in === "figures") {
		const i = colAt(mouse.x);
		if (cols[i].t) k.rect(X(i) + 2, Y0 + 16 * 9 + 14, s - 4, 1, t.ink);
	}
}

// ---- the tune -------------------------------------------------------------------------------------------------------
function drawTune(k: Kit, v: V): void {
	const t = k.t;
	const c = v.c;
	const M = c.M;
	const { part } = shown(v);
	const cx = (i: number) => DX + Math.round((i * DW) / M);
	const sh = part.shift;
	const faint = k.mix(t.paper, t.ink, t.dark ? 0.11 : 0.08);
	for (let r = LOW; r <= TOP; r++) k.rect(DX, lineY(r), DW, 1, faint);
	for (let i = 1; i < M; i++) k.rect(cx(i), FY, 1, FH, faint);
	for (let i = 0; i < M; i++) if (c.deck[i] >= 0) k.rect(cx(i) + 2, lineY(c.deck[i] + sh) - 2, cx(i + 1) - cx(i) - 3, 5, t.ink);
	// root names
	const g = k.mix(t.paper, t.ink, 0.55);
	for (let r = 0; r <= TOP; r += v.host.scale.length) k.text(NOTE_NAMES[v.host.root], DX - 3, lineY(r) + 4, g, "right", 9);
	k.text("Tune", DX + 2, base(0), g, "left", 9, 500);
	// the legend of the field, under the tune: filled = plays, outline = could play instead
	const ly = Y0 + 16 * 9 + 6;
	k.rect(DX + 2, ly - 2, 10, 5, t.ink);
	const ox = DX + 50;
	k.rects([ox, ly - 2, 10, 1, ox, ly + 2, 10, 1, ox, ly - 1, 1, 3, ox + 9, ly - 1, 1, 3], t.ink);
	k.text("plays", DX + 15, base(9), g, "left", 9, 500);
	k.text("could play instead", ox + 13, base(9), g, "left", 9, 500);

	const col = (x: number) => clamp(Math.floor(((x - DX) * M) / DW), 0, M - 1);
	const deg = (y: number) => clamp(Math.round((lineY(0) - y) / ROW) - sh, 0, TOP);
	k.zone({
		id: "tune", x: DX, y: FY, w: DW, h: FH, title: "The tune",
		text: "The notes Riffle deals from. Click or drag to draw them. The threads in the field read them forwards and backwards.",
		move: (e) => {
			mouse.in = "";
			const i = col(e.x);
			v.info("The tune", `Note ${i + 1} of ${M}: ${noteName(degreeToMidi(c.deck[i] + sh, 0, v.host))}. Click or drag to change it.`);
		},
		down: (e) => {
			const i = col(e.x);
			const r = deg(e.y);
			if (v.s.deck[i] !== r) v.edit((s) => void (s.deck[i] = r));
		},
		drag: (e) => {
			const i = col(e.x);
			const r = deg(e.y);
			if (v.s.deck[i] !== r) v.edit((s) => void (s.deck[i] = r));
		},
	});
}

// ---- form: the order of the parts ----------------------------------------------------------------------------------------
function drawForm(k: Kit, v: V): void {
	const t = k.t;
	const c = v.c;
	const sh = shown(v);
	const heldLine = Math.round(v.p.line) - 1;
	const held = heldLine >= 0;
	const w = PW / 4;
	const slots = held ? 1 : 4;
	const playing = v.step >= 0 ? c.parts.indexOf(at(c, v.step).part) : -1;
	for (let i = 0; i < slots; i++) {
		const x = PX + i * w;
		const ch = held ? LINES[heldLine] : (v.s.form[i] ?? "");
		const ln = ch ? LINES.indexOf(ch) : -1;
		const onShow = ln === sh.line;
		const now = !!ch && playing === i;
		const open = () => {
			const items = [...LINES.split(""), ...(ch && !held && v.s.form.length > 1 ? ["Remove"] : [])];
			const pw = 74;
			k.inter.popup = {
				id: "form" + i, labels: items, value: ln, cols: 1, rows: items.length, w: pw, hot: -1, moved: false,
				x: clamp(x, 2, W - pw - 2), y: clamp(Y0 + 32, 2, 169 - items.length * 15 - 4),
				set: (m) => {
					if (held) return void v.set("line", m + 1);
					v.edit((s) => {
						const f = s.form.split("");
						if (m < 4) f[Math.min(i, f.length)] = LINES[m];
						else if (f.length > 1) f.splice(i, 1);
						s.form = f.join("");
					});
					if (m < 4) v.ui.line = m;
				},
			};
		};
		const z = k.zone({
			id: "form" + i, x, y: Y0, w, h: 32,
			title: held ? `Part ${ch}, held by a clip` : ch ? `Part ${ch}` : "Add a part",
			text: held
				? "A clip holds this part (the parameter Part), so only it plays. Click: a list to choose another part."
				: ch
				? "Click: show this part in the field. Click the part on show: a list to change or remove it. On paper = on show, inverted = plays now."
				: "Click: a list to add a part here.",
			down: () => {
				if (ch && !onShow) {
					v.ui.line = ln;
					v.redraw();
				} else open();
			},
			drag: (e) => k.popupMove(e.x, e.y),
			up: () => {
				if (k.inter.popup && k.inter.popup.moved) k.popupPick();
			},
		});
		// a clip holds one part: not the normal plan, so orange
		if (held) k.rect(x, Y0, w - 1, 32, t.accent);
		else if (now) k.rect(x, Y0, w - 1, 32, t.ink);
		else if (onShow) k.rect(x, Y0, w - 1, 32, t.paper);
		if (ch) k.text(ch, x + (w - 1) / 2 + 0.5, Y0 + 23, now || held ? t.paper : onShow ? t.ink : t.text, "center", 22, 500);
		else k.text("+", x + (w - 1) / 2 + 0.5, Y0 + 21, t.label, "center", 14, 500);
		if (z.hover) k.rect(x + 4, Y0 + 30, w - 9, 1, now ? t.paper : t.ink);
	}
}

// ---- eight rows of settings ----------------------------------------------------------------------------------------------
interface RowOpt {
	id: string;
	row: number;
	name: string;
	value: string;
	title: string;
	text: string;
	x?: number;
	w?: number;
	get: () => number;
	set: (n: number) => void;
	reset?: number;
	px?: number;
}
function row(k: Kit, o: RowOpt): void {
	const t = k.t;
	const x = o.x ?? PX;
	const w = o.w ?? PW;
	const st = k.zone({
		id: o.id, x, y: Y0 + 16 * o.row, w, h: 16, title: o.title, text: o.text,
		move: () => void (mouse.in = ""),
		down: () => void (acc = o.get()),
		drag: (e) => {
			acc -= e.dy / (o.px ?? 8) / (e.shift || e.cmd ? 4 : 1);
			o.set(Math.round(acc));
		},
		dbl: () => o.reset !== undefined && o.set(o.reset),
	});
	if (o.name) k.text(o.name, x, base(o.row), t.label);
	k.text(o.value, x + w, base(o.row), t.text, "right");
	// hover: one line under the value, nothing else
	if (st.hover || st.active) k.rect(x + w - Math.ceil(k.measure(o.value)), base(o.row) + 2, Math.ceil(k.measure(o.value)), 1, t.text);
}
const def = (v: V, id: string) => (v as unknown as { defs: Record<string, ParamDef> }).defs[id];
function prow(k: Kit, v: V, id: string, r: number, px = 8, x?: number, w?: number, name?: string): void {
	const d = def(v, id);
	const f = d.unit === "%" ? 100 : 1;
	row(k, {
		id, x, w, row: r, name: name ?? d.name, value: pText(d, v.p[id]), title: d.long ?? d.name, text: d.info, px: f === 100 ? 1.5 : px,
		get: () => v.p[id] * f, set: (n) => v.set(id, n / f), reset: d.def * f,
	});
}
function drawRows(k: Kit, v: V): void {
	const sh = shown(v);
	const l = sh.line;
	prow(k, v, "out", 2, 14);
	prow(k, v, "players", 3, 12);
	prow(k, v, "accent", 4);
	prow(k, v, "rot", 5, 12);
	row(k, {
		id: "tuneLen", row: 6, name: "Tune", value: `${v.c.M} notes`, title: "Length of the tune", px: 12,
		text: "How many notes the tune has, 3 to 12. New notes copy the tune from its start.",
		get: () => v.s.deck.length,
		set: (n) => {
			const m = clamp(n, 3, 12);
			if (m !== v.s.deck.length) v.edit((s) => void (s.deck = Array.from({ length: m }, (_, i) => (i < s.deck.length ? s.deck[i] : s.deck[i % s.deck.length]))));
		},
		reset: 8,
	});
	const g = pText(def(v, "grid"), v.p.grid);
	const gw = Math.ceil(k.measure(g)) + 3;
	row(k, {
		id: "steps", row: 7, w: PW - gw, name: "Steps", value: `${sh.n} ×`, title: "Steps of the part on show", px: 6,
		text: "Length of the part on show, 4 to 32 steps. Beside it: the length of one step.",
		get: () => sh.n,
		set: (n) => {
			const m = clamp(n, 4, MAXSTEPS);
			if (m !== sh.n) v.edit((s) => void (s.lines[l].steps = resize(s.lines[l].steps, m)));
		},
		reset: 32,
	});
	prow(k, v, "grid", 7, 12, PX + PW - gw, gw, "");
	const ls = v.s.lines[l].shift;
	row(k, {
		id: "shift", row: 8, name: "Transpose", value: ls > 0 ? "+" + ls : ls < 0 ? "−" + -ls : "0", title: "Transpose the part on show", px: 12,
		text: "Moves the tune up or down the scale while this part plays. The tune on the left moves with it.",
		get: () => ls,
		set: (n) => {
			const m = clamp(n, -7, 7);
			if (m !== ls) v.edit((s) => void (s.lines[l].shift = m));
		},
		reset: 0,
	});
	prow(k, v, "ring", 9, 12);
}
