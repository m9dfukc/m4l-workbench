// face_model: the face of the main device, ported from devices/hocket/proto/riffle/face.ts. No Max globals.
// 720 x 169: the picture (riffle_face, x 0 .. 596) and the settings (riffle_side, x 596 .. 720). 16-px module: row 0 = right
// hand, rows 1-8 = field (8 px per scale degree), row 9 = left hand. Only rectangles on whole pixels, and text.
// What stands still goes into an image (layer), what moves is drawn on top of it (top). docs/build-notes.md R14 .. R17.
import { at, cardAt, comb, flip, heightsOf, lengthOf, LINES, LOW, MAXSTEPS, md, nextOf, put, resize, stepsOf, TOP, typesFrom, typesOf, velocityOf, type At, type Compiled, type Ofs, type State } from "./core_model.ts";
import { compileSel, ctxOf, defaultSong, GRID_NAMES, PPQ, pullOf, type Song } from "./score_model.ts";
import { clamp, degreeToMidi, NOTE_NAMES, type Ctx } from "./util_model.ts";

export type RGB = [number, number, number];
export interface Look {
	dark: boolean;
	ink: RGB;
	paper: RGB;
	text: RGB;
	label: RGB;
	slot: RGB;
	sel: RGB;
	selFg: RGB;
	accent: RGB;
}
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
export const DARK: Look = { dark: true, ink: hex("#ffffff"), paper: hex("#000000"), text: hex("#d2d2d2"), label: hex("#b0b0b0"), slot: hex("#393939"), sel: hex("#d6d6d6"), selFg: hex("#1b1b1b"), accent: hex("#ffad56") };
export const LIGHT: Look = { dark: false, ink: hex("#000000"), paper: hex("#ffffff"), text: hex("#111111"), label: hex("#262626"), slot: hex("#8c8c8c"), sel: hex("#1f1f1f"), selFg: hex("#efefef"), accent: hex("#c47800") };
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** what the Max side (or the preview) draws with */
export interface Pen {
	rects(list: number[], c: RGB): void;
	text(s: string, x: number, y: number, c: RGB, align: "left" | "center" | "right", size: number, bold: boolean): void;
	measure(s: string, size: number): number;
}
export interface Rects {
	c: RGB;
	r: number[];
}

export const W = 720;
export const X0 = 4;
export const Y0 = 4;
export const PICW = 580;
export const PICH = 160;
const DX = 20;
const DW = 144;
const SX = 168;
const SW = 416;
export const PX = 600;
export const PW = 112;
const FY = 20;
const FH = 128;
const ROW = 8;
const base = (r: number) => Y0 + 16 * r + 11;
const lineY = (deg: number) => FY + FH - ROW * (clamp(Math.round(deg), LOW, TOP) - LOW) - 4;

/** what both parts of the face know */
export class View {
	song: Song = defaultSong();
	sel = 0;
	c: Compiled = compileSel(this.song, 0);
	x: Ctx = ctxOf(this.song, { line: 0 });
	playing = false;
	ticks = 0;
	/** the part of the order that is shown while Live stands still */
	entry = 0;
	mem: { k: number; u: number; d: number } | null = null;
	/** the held chord as a mask of pitch classes; 0 = none */
	mask = 0;
	/** counts every change of the pattern */
	version = 0;

	setSong(g: Song): void {
		this.song = g;
		this.compile();
	}
	setSel(sel: number): void {
		if (sel === this.sel) return;
		this.sel = sel;
		this.compile();
	}
	setMask(m: number): void {
		if (m === this.mask) return;
		this.mask = m;
		this.version++;
	}
	private compile(): void {
		this.c = compileSel(this.song, this.sel);
		this.x = ctxOf(this.song, { line: this.sel });
		this.version++;
	}
	get s(): State {
		return this.song.s;
	}
	get grid(): number {
		return [0.5, 1 / 3, 0.25, 1 / 6, 0.125][this.song.p.grid] * PPQ;
	}
	/** the step that plays now, -1 while Live stands still */
	get step(): number {
		return this.playing && this.ticks >= 0 ? Math.floor(this.ticks / this.grid + 1e-6) : -1;
	}
	/** what is on show: 32 steps of 13 px, or 16 of 26 px, from the start of the line; after its end the next line begins */
	shown() {
		const c = this.c;
		let part;
		let k0: number;
		if (this.step >= 0) {
			const a = at(c, this.step);
			part = a.part;
			k0 = a.pass * c.F + part.at;
		} else {
			part = c.parts[clamp(this.entry, 0, c.parts.length - 1)];
			k0 = part.at;
		}
		const s = part.len <= 16 ? 26 : 13;
		let ofs: Ofs | undefined;
		if (this.step >= 0 && this.mem && this.mem.k >= 0) {
			const p = at(c, this.mem.k);
			const n = at(c, this.mem.k + 1);
			if (n.bar === p.bar) ofs = { du: this.mem.u - n.u, dd: this.mem.d - n.d, bar: n.bar };
		}
		return { part, k0, n: part.len, s, cols: SW / s, line: part.line, ofs };
	}
}
type Shown = ReturnType<View["shown"]>;
const dealt = (a: At, ofs?: Ofs) => {
	const on = !!ofs && ofs.bar === a.bar;
	return { u: a.u + (on ? ofs!.du : 0), d: a.d + (on ? ofs!.dd : 0) };
};

// ---- the picture -----------------------------------------------------------------------------------------------------------
export interface FaceOut {
	/** a new pattern; done = the gesture is over (store it) */
	edit(s: State | null, done: boolean): void;
	key(hand: "R" | "L", down: number): void;
	redraw(): void;
}
export class Face {
	v = new View();
	look: Look = DARK;
	down = { R: 0, L: 0 };
	out: FaceOut;
	private mouse = { x: -1, y: -1, in: "" };
	private grabbed = "";
	private start = { x: 0, y: 0 };
	private last = -1;
	private paint = "-";
	private heights: number[] = [];
	private grab = { y: 0, h: 0, x: 0, py: 0, moved: false, knit: false };
	private dragBar = -1;
	private changed = false;
	constructor(out: FaceOut) {
		this.out = out;
	}
	/** changes when the image has to be made anew */
	key(): string {
		const v = this.v;
		const sh = v.shown();
		const hand = v.song.p.hands > 0.5 && v.step >= 0;
		const o = sh.ofs ? `${sh.ofs.du},${sh.ofs.dd},${sh.ofs.bar}` : "";
		return [v.version, sh.k0, o, hand ? v.step : "", this.look.dark ? 1 : 0].join(" ");
	}
	private ctx() {
		const v = this.v;
		const sh = v.shown();
		const A: At[] = [];
		const ty: number[] = [];
		const now = v.step >= 0 ? v.step - sh.k0 : -1;
		const byHand = v.song.p.hands > 0.5 && v.step >= 0;
		const h = [0];
		for (let i = 0; i < sh.cols; i++) {
			const a = at(v.c, sh.k0 + i);
			A.push(a);
			ty.push(byHand && i > now ? 0 : a.t); // by hand nobody knows yet what will be played
			h.push(h[i] + ty[i] * ROW);
		}
		return { sh, A, ty, h, now, byHand };
	}
	private grey = () => mix(this.look.paper, this.look.ink, 0.45);

	/** everything that does not move: rectangles in face pixels, inside the paper */
	layer(): Rects[] {
		const t = this.look;
		const v = this.v;
		const { sh, A, ty, now, byHand } = this.ctx();
		const { k0, s, cols, ofs, n: len, part } = sh;
		const c = v.c;
		const X = (i: number) => SX + i * s;
		const out: Rects[] = [{ c: t.paper, r: [X0, Y0, PICW, PICH] }];
		const thread = mix(t.paper, t.ink, t.dark ? 0.2 : 0.17);
		const grey = this.grey();
		// the threads: one line, drawn at every degree; a step up or down moves it by one degree
		const th: number[] = [];
		for (let i = 0; i < cols; i++)
			for (let y = lineY(TOP) - ROW; y <= lineY(LOW) + ROW; y += ROW) {
				if (!ty[i]) {
					if (y >= FY && y < FY + FH) th.push(X(i), y, s, 1);
					continue;
				}
				for (let j = 0; j < s; j++) {
					const yy = y - ty[i] * Math.round((j * ROW) / s);
					if (yy >= FY && yy < FY + FH) th.push(X(i) + j, yy, 1, 1);
				}
			}
		out.push({ c: thread, r: th });
		// bar lines, and a bracket over one round of the synths
		const bars: number[] = [];
		const brackets: number[] = [];
		let from = -1;
		for (let i = 0; i <= cols; i++) {
			if (i === cols || (i > 0 && (A[i].si === 0 || A[i].part !== A[i - 1].part))) {
				if (from >= 0) brackets.push(from, i);
				from = -1;
				if (i < cols) bars.push(X(i), FY, 1, FH);
			}
			if (i === cols || (byHand && i > now)) break;
			if (ty[i]) {
				const q = dealt(A[i], ofs);
				if ((q.u + q.d) % c.N === 0) {
					if (from >= 0) brackets.push(from, i);
					from = i;
				}
			}
		}
		if (len < cols) bars.push(X(len) - 2, FY, 2, FH);
		out.push({ c: grey, r: bars });
		const br: number[] = [];
		for (let j = 0; j < brackets.length; j += 2) {
			const a0 = X(brackets[j]);
			const b0 = X(brackets[j + 1]) - 3;
			br.push(a0, FY + 2, Math.max(1, b0 - a0), 1, a0, FY + 2, 1, 4, b0 - 1, FY + 2, 1, 4);
		}
		out.push({ c: mix(t.paper, t.ink, 0.6), r: br });
		// notes: a short stroke shows the hand (up = right, down = left), the flat part the length, the weight the velocity
		const ink: number[] = [];
		const hot: number[] = [];
		const seg = (a: number, y: number, w: number, hh: number) => {
			const end = Math.min(SX + SW, a + w);
			a = Math.max(SX, a);
			while (a < end) {
				const col = Math.floor((a - SX) / s);
				const b = Math.min(end, X(col + 1));
				(byHand && col <= now ? hot : ink).push(a, y, b - a, hh);
				a = b;
			}
		};
		for (let k = k0 - 32; k < k0 + cols; k++) {
			if (byHand && k - k0 > now) break;
			const q = cardAt(c, k, ofs);
			if (!q || q.blank || c.mute[q.voice]) continue;
			// a held chord pulls the note to its nearest tone
			const pull = v.mask ? pullOf(v.mask, degreeToMidi(q.degree, 0, v.x.host)) / (12 / v.song.scale.length) : 0;
			const y = lineY(q.degree + pull);
			const vel = velocityOf(c, v.x, q, ofs);
			const w = vel < 0.5 ? 2 : vel < 0.76 ? 3 : 4;
			const up = w >> 1;
			const x0 = X(k - k0);
			const L = Math.round(lengthOf(c, v.x, q, ofs) * s);
			const d = 8;
			for (let j = 0; j < d; j++) seg(x0 + j, q.hand > 0 ? y + d - 1 - j - up : y - d + 1 + j - up, Math.min(w, d - j + 1), w);
			if (L - 2 > d) seg(x0 + d, y - up, L - 2 - d, w);
		}
		out.push({ c: t.ink, r: ink }, { c: t.accent, r: hot });
		// the tune: pitch lines that run on into the threads
		const M = c.M;
		const cx = (i: number) => DX + Math.round((i * DW) / M);
		const pl: number[] = [];
		for (let r = LOW; r <= TOP; r++) pl.push(DX, lineY(r), DW, 1);
		const notes: number[] = [];
		const silent: number[] = [];
		const cols2: number[] = [];
		for (let i = 0; i < M; i++) {
			if (c.deck[i] >= 0) notes.push(cx(i) + 1, lineY(c.deck[i] + part.shift) - 2, cx(i + 1) - cx(i) - 2, 4);
			else silent.push(cx(i) + 1, lineY(LOW), cx(i + 1) - cx(i) - 2, 1);
			if (i) cols2.push(cx(i), FY, 1, FH);
		}
		const poles: number[] = [DX + DW, FY, 1, FH];
		for (const [m] of this.flags(sh)) {
			const mid = Math.round((cx(m) + cx(m + 1)) / 2);
			poles.push(mid, Y0 + 14, 1, Math.max(2, lineY(c.deck[m] < 0 ? LOW : c.deck[m] + part.shift) - 2 - Y0 - 14));
		}
		out.push({ c: thread, r: pl }, { c: t.ink, r: notes }, { c: grey, r: silent }, { c: mix(t.paper, t.ink, 0.08), r: cols2 }, { c: grey, r: poles });
		return out;
	}
	/** which note every bar starts with: tune note -> bars */
	private flags(sh: Shown): Map<number, number[]> {
		const m0 = new Map<number, number[]>();
		for (let b = 0; b < sh.part.bars; b++) {
			const m = md(sh.part.starts[b] ?? 0, this.v.c.M);
			m0.set(m, [...(m0.get(m) ?? []), b]);
		}
		return m0;
	}
	/** what moves, and all text */
	top(k: Pen): void {
		const t = this.look;
		const v = this.v;
		const c = v.c;
		const { sh, A, ty, h, now, byHand } = this.ctx();
		const { k0, s, cols, ofs, part } = sh;
		const X = (i: number) => SX + i * s;
		const grey = this.grey();
		// the thread in the hand: the line itself, full ink (only while dragging)
		if (this.mouse.in === "field" && this.grab.moved) {
			const c0 = clamp(Math.floor((this.mouse.x - SX) / s), 0, cols - 1);
			const here = h[c0] + ty[c0] * Math.round(((this.mouse.x - X(c0)) * ROW) / s);
			const y0 = lineY(0) + Math.round((this.mouse.y + here - lineY(0)) / ROW) * ROW;
			const a: number[] = [];
			for (let i = 0; i < cols; i++)
				for (let j = 0; j < s; j++) {
					const yy = y0 - h[i] - ty[i] * Math.round((j * ROW) / s);
					if (yy >= FY && yy < FY + FH) a.push(X(i) + j, yy, 1, 1);
				}
			k.rects(a, t.ink);
		}
		// figures: the last one dealt is inverted until the next
		let cur = -1;
		for (let i = 0; i <= now && i < cols; i++) if (ty[i]) cur = i;
		for (let i = 0; i < cols; i++) {
			if (byHand && i > now) break;
			const q = cardAt(c, k0 + i, ofs);
			if (!q) continue;
			const silent = q.blank || !!c.mute[q.voice];
			const r = q.hand > 0 ? 0 : 9;
			if (i === cur) k.rects([X(i), Y0 + 16 * r, 13, 16], t.ink);
			const tone = i === cur ? t.paper : i < cur || silent ? grey : t.ink;
			k.text(silent ? "–" : String(q.voice + 1), X(i) + 6.5, base(r) + 1, tone, "center", 12, true);
		}
		if (byHand) {
			// what each hand would play next, so that you see it coming
			const a = A[clamp(now + 1, 0, cols - 1)];
			const q = dealt(a, ofs);
			if (now + 1 < cols) for (const hd of [1, -1]) k.text(String(nextOf(c, a, hd, q.u, q.d).voice + 1), X(now + 1) + 6.5, base(hd > 0 ? 0 : 9) + 1, t.ink, "center", 12, true);
		}
		for (let i = 0; i < cols; i++) if (A[i].si === 0 && A[i].part.bars > 1) k.text(String(A[i].sec + 1), X(i) + 4, FY + 15, grey, "left", 9, false);
		if (v.step >= 0) k.rects([clamp(Math.round(SX + (v.ticks / v.grid - k0) * s), SX, SX + SW - 1), FY, 1, FH], t.ink);
		const st = v.s.lines[part.line].steps;
		if (!/[/\\]/.test(st)) k.text("Drag here: up = right hand, down = left hand.", SX + SW / 2, FY + FH / 2 + 4, grey, "center", 12, false);
		// hover in the rows of the hands: one line under the step, and how far this edit reaches
		for (const [id, row] of [["handR", 0], ["handL", 9]] as const)
			if (this.mouse.in === id) {
				const i = clamp(Math.floor((this.mouse.x - SX) / s), 0, cols - 1);
				let e = i;
				while (e + 1 < cols && A[e + 1].bar === A[i].bar) e++;
				const y = Y0 + 16 * row + (row ? 0 : 15);
				k.rects([X(i), y, X(e + 1) - X(i) - 1, 1], grey);
				k.rects([X(i), y, s - 1, 1], t.ink);
			}
		// the tune's texts: bar numbers above, the next note of each hand below
		const M = c.M;
		const cx = (i: number) => DX + Math.round((i * DW) / M);
		for (const [m, list] of this.flags(sh)) {
			const mid = Math.round((cx(m) + cx(m + 1)) / 2);
			list.forEach((b, i) => k.text(String(b + 1), mid + (i - (list.length - 1) / 2) * 10, base(0) + 1, grey, "center", 9, false));
		}
		const a = at(c, v.step >= 0 ? v.step + 1 : k0);
		if (a.part === part && at(c, k0).pass === a.pass) {
			const q = dealt(a, ofs);
			for (const [hd, name] of [[1, "R"], [-1, "L"]] as const) {
				const { m } = nextOf(c, a, hd, q.u, q.d);
				const both = nextOf(c, a, -hd, q.u, q.d).m === m;
				k.text(name, (cx(m) + cx(m + 1)) / 2 + (both ? -5 * hd : 0), base(9) + 1, grey, "center", 10, true);
			}
		}
		// names of the root, and the two keys
		for (let r = 0; r <= TOP; r += v.song.scale.length) k.text(NOTE_NAMES[v.song.root], DX - 3, lineY(r) + 4, mix(t.paper, t.ink, 0.55), "right", 9, false);
		for (const [name, row] of [["R", 0], ["L", 9]] as const) {
			const on = this.down[name];
			if (on) k.rects([X0, Y0 + 16 * row, 16, 16], t.accent);
			k.text(name, X0 + 6, base(row), on ? t.paper : t.ink, "center", 11, true);
			if (!on && this.mouse.in === "pad" + name) k.rects([X0 + 2, Y0 + 16 * row + 13, 8, 1], t.ink);
		}
	}

	// ---- mouse
	zone(x: number, y: number): string {
		const sh = this.v.shown();
		if (y < Y0 || y >= Y0 + PICH || x < X0 || x >= SX + SW) return "";
		const top = y < FY;
		const bottom = y >= FY + FH;
		if (x < DX) return top ? "padR" : bottom ? "padL" : "";
		if (x < DX + DW) return top ? "starts" : bottom ? "" : "tune";
		if (x < SX) return "";
		if (top) return "handR";
		if (bottom) return "handL";
		return x < SX + sh.n * sh.s ? "field" : "";
	}
	private edit(fn: (s: State) => void): void {
		const s: State = JSON.parse(JSON.stringify(this.v.s));
		fn(s);
		this.v.setSong({ ...this.v.song, s });
		this.changed = true;
		this.out.edit(s, false);
		this.out.redraw();
	}
	private cellOf(i: number) {
		const a = at(this.v.c, this.v.shown().k0 + i);
		return { line: a.part.line, i: a.i };
	}
	private col(x: number): number {
		const sh = this.v.shown();
		return clamp(Math.floor((x - SX) / sh.s), 0, sh.cols - 1);
	}
	private tuneCol = (x: number) => clamp(Math.floor(((x - DX) * this.v.c.M) / DW), 0, this.v.c.M - 1);
	private degree = (y: number) => clamp(Math.round((lineY(0) - y) / ROW) - this.v.shown().part.shift, 0, TOP);
	private write(i: number, what: string): void {
		const q = this.cellOf(i);
		this.edit((s) => void (s.lines[q.line].steps = put(s.lines[q.line].steps, q.i, what)));
	}
	private bound(x: number): number {
		const sh = this.v.shown();
		return clamp(Math.round((x - SX) / sh.s), 0, sh.n);
	}

	press(x: number, y: number, shift: boolean): void {
		const v = this.v;
		const z = this.zone(x, y);
		this.grabbed = z;
		this.start = { x, y };
		this.changed = false;
		const sh = v.shown();
		if (z === "padR" || z === "padL") this.out.key(z === "padR" ? "R" : "L", 1);
		else if (z === "handR" || z === "handL") {
			const ch = z === "handR" ? "/" : "\\";
			this.last = this.col(x);
			const q = this.cellOf(this.last);
			this.paint = v.s.lines[q.line].steps[q.i] === ch ? "-" : ch;
			this.write(this.last, this.paint);
		} else if (z === "field") {
			this.heights = heightsOf(typesOf(v.s.lines[sh.line].steps));
			const i = this.bound(x);
			this.grab = { y, h: this.heights[i], x: i, py: y, moved: false, knit: shift };
			this.mouse = { x, y, in: "field" };
		} else if (z === "starts") {
			const i = this.tuneCol(x);
			const at0 = (b: number) => md(sh.part.starts[b] ?? 0, v.c.M);
			this.dragBar = 0;
			for (let b = 1; b < sh.part.bars; b++) if (Math.abs(at0(b) - i) <= Math.abs(at0(this.dragBar) - i)) this.dragBar = b;
		} else if (z === "tune") {
			const i = this.tuneCol(x);
			const r = this.degree(y);
			this.paint = v.s.deck[i] === r ? "off" : "on";
			this.edit((s) => void (s.deck[i] = this.paint === "off" ? -1 : r));
		}
	}
	drag(x: number, y: number): void {
		const v = this.v;
		const z = this.grabbed;
		const sh = v.shown();
		if (z === "handR" || z === "handL") {
			this.mouse = { x, y, in: z };
			const i = this.col(x);
			if (i === this.last) return;
			this.last = i;
			this.write(i, this.paint);
		} else if (z === "field") this.combTo(x, y, sh);
		else if (z === "starts") {
			const i = this.tuneCol(x);
			const b = this.dragBar;
			if (md(sh.part.starts[b] ?? 0, v.c.M) !== i)
				this.edit((s) => {
					const st = s.lines[sh.line].starts;
					while (st.length < 4) st.push(0);
					st[b] = i;
				});
		} else if (z === "tune") {
			if (this.paint === "off" && Math.abs(y - this.start.y) < 4 && this.tuneCol(x) === this.tuneCol(this.start.x)) return;
			const i = this.tuneCol(x);
			const r = this.degree(y);
			this.paint = "on";
			if (v.s.deck[i] !== r) this.edit((s) => void (s.deck[i] = r));
		}
	}
	private combTo(x: number, y: number, sh: Shown): void {
		const g = this.grab;
		this.mouse = { x, y, in: "field" };
		if (Math.abs(x - this.start.x) + Math.abs(y - this.start.y) < 4 && !g.moved) return;
		const i = this.bound(x);
		const target = g.h + Math.round((g.y - y) / ROW);
		const from = g.moved ? g.x : i;
		const y1 = g.h + Math.round((g.y - g.py) / ROW);
		const n = Math.max(1, Math.abs(i - from));
		if (g.knit) {
			const t2 = typesFrom(this.heights);
			for (let j = 1; j <= n; j++) {
				const b = from + Math.sign(i - from) * j;
				const ci = i >= from ? b - 1 : b;
				if (ci < 0 || ci >= t2.length || i === from) continue;
				const prev = ci > 0 ? t2[ci - 1] : -1;
				const dy = target - y1;
				t2[ci] = dy > 0 ? 1 : dy < 0 ? -1 : prev > 0 ? -1 : 1;
			}
			this.heights = heightsOf(t2);
		} else
			for (let j = 1; j <= n; j++) {
				const b = Math.round(from + ((i - from) * j) / n);
				this.heights = comb(this.heights, b, Math.round(y1 + ((target - y1) * j) / n));
			}
		g.moved = true;
		g.x = i;
		g.py = y;
		const next = stepsOf(typesFrom(this.heights));
		if (next !== this.v.s.lines[sh.line].steps) this.edit((s) => void (s.lines[sh.line].steps = next));
		else this.out.redraw();
	}
	release(x: number, _y: number): void {
		const z = this.grabbed;
		this.grabbed = "";
		if (z === "padR" || z === "padL") return this.out.key(z === "padR" ? "R" : "L", 0);
		if (z === "field" && !this.grab.moved) {
			const sh = this.v.shown();
			const b = this.bound(x);
			const steps = this.v.s.lines[sh.line].steps;
			const next = b % this.v.c.B === 0 ? steps : flip(steps, b); // between two bars nothing may swap
			if (next !== steps) this.edit((s) => void (s.lines[sh.line].steps = next));
		}
		this.grab.moved = false;
		if (this.changed) this.out.edit(null, true);
		this.changed = false;
		this.out.redraw();
	}
	move(x: number, y: number): void {
		const z = this.zone(x, y);
		const was = this.mouse;
		this.mouse = { x, y, in: z };
		const show = (q: string) => q.startsWith("hand") || q.startsWith("pad");
		if (show(z) || show(was.in)) this.out.redraw();
	}
	leave(): void {
		const was = this.mouse.in;
		this.mouse = { x: -1, y: -1, in: "" };
		if (was) this.out.redraw();
	}
}

// ---- the settings ----------------------------------------------------------------------------------------------------------------
export interface SideOut {
	edit(s: State | null, done: boolean): void;
	show(entry: number): void;
	form(): void;
	redraw(): void;
}
const SLOT = PW / 4;
const signed = (n: number) => (n > 0 ? "+" + n : n < 0 ? "−" + -n : "0");
export class Side {
	v = new View();
	look: Look = DARK;
	taken = 0;
	out: SideOut;
	private hover = "";
	private grabbed = "";
	private acc = 0;
	private py = 0;
	private changed = false;
	private gw = 24;
	constructor(out: SideOut) {
		this.out = out;
	}
	/** changes when something to see changes */
	key(): string {
		return `${this.v.version} ${this.v.c.parts.indexOf(this.v.shown().part)} ${this.taken}`;
	}
	draw(k: Pen): void {
		const t = this.look;
		const v = this.v;
		const sh = v.shown();
		const held = v.sel > 0;
		const cur = v.c.parts.indexOf(sh.part);
		for (let i = 0; i < 4; i++) {
			const x = PX + i * SLOT;
			const ch = held ? (i ? "" : LINES[v.sel - 1]) : (v.s.form[i] ?? "");
			if (held && i) continue;
			const on = !!ch && cur === i;
			k.rects([x, Y0, SLOT - 1, 32], on ? t.ink : ch ? t.paper : t.slot);
			if (ch) k.text(ch, x + (SLOT - 1) / 2 + 0.5, Y0 + 23, on ? t.paper : mix(t.paper, t.ink, 0.75), "center", 22, false);
			k.rects([x + 7, Y0 + 27, 14, 1], on ? t.paper : mix(t.slot, t.ink, 0.6)); // the list of lines opens here
			if (this.hover === "form" + i) k.rects([x + 4, Y0 + 31, SLOT - 9, 1], on ? t.paper : t.ink);
		}
		if (held) {
			// one line is held: a word leads back to the order
			k.text("Form", PX + PW, base(1), t.text, "right", 9.5, false);
			if (this.hover === "back") k.rects([PX + PW - Math.ceil(k.measure("Form", 9.5)), base(1) + 2, Math.ceil(k.measure("Form", 9.5)), 1], t.text);
		}
		this.gw = Math.ceil(k.measure(GRID_NAMES[v.song.p.grid], 9.5)) + 3;
		const row = (id: string, r: number, name: string, value: string, right = PX + PW) => {
			k.text(name, PX, base(r), t.label, "left", 9.5, false);
			k.text(value, right, base(r), t.text, "right", 9.5, false);
			const w = Math.ceil(k.measure(value, 9.5));
			if (this.hover === id || this.grabbed === id) k.rects([right - w, base(r) + 2, w, 1], t.text);
		};
		row("cards", 4, "Tune", `${v.c.M} notes`);
		row("steps", 5, "Steps", `${sh.n} ×`, PX + PW - this.gw);
		row("shift", 6, "Transpose", signed(v.s.lines[sh.line].shift));
		k.text("Ring", PX, base(7), t.label, "left", 9.5, false);
		// another Riffle uses this letter: it is struck out
		if (this.taken) k.rects([PX + PW - 10, base(9) - 4, 11, 1], t.text);
	}
	zone(x: number, y: number): string {
		if (x < PX || x >= PX + PW) return "";
		const r = Math.floor((y - Y0) / 16);
		if (r < 2 && y >= Y0) {
			const i = Math.floor((x - PX) / SLOT);
			if (this.v.sel > 0) return i ? "back" : "form0";
			return "form" + i;
		}
		if (r === 4) return "cards";
		if (r === 5) return x < PX + PW - this.gw ? "steps" : "";
		return r === 6 ? "shift" : "";
	}
	private get(id: string): number {
		const sh = this.v.shown();
		return id === "cards" ? this.v.s.deck.length : id === "steps" ? sh.n : this.v.s.lines[sh.line].shift;
	}
	private set(id: string, n: number): void {
		const l = this.v.shown().line;
		const s: State = JSON.parse(JSON.stringify(this.v.s));
		if (id === "cards") {
			const m = clamp(n, 3, 12);
			if (m === s.deck.length) return;
			s.deck = Array.from({ length: m }, (_, i) => (i < s.deck.length ? s.deck[i] : md(i * 5 + 2, 9)));
		} else if (id === "steps") {
			const m = clamp(n, 4, MAXSTEPS);
			if (m === s.lines[l].steps.length) return;
			s.lines[l].steps = resize(s.lines[l].steps, m);
		} else {
			const m = clamp(n, -7, 7);
			if (m === s.lines[l].shift) return;
			s.lines[l].shift = m;
		}
		this.v.setSong({ ...this.v.song, s });
		this.changed = true;
		this.out.edit(s, false);
		this.out.redraw();
	}
	press(x: number, y: number): void {
		const z = this.zone(x, y);
		this.grabbed = "";
		if (z === "back") return this.out.form();
		if (z.startsWith("form")) {
			const i = Number(z[4]);
			if (this.v.sel > 0 || this.v.s.form[i]) this.out.show(this.v.sel > 0 ? 0 : i);
			return;
		}
		if (!z) return;
		this.grabbed = z;
		this.acc = this.get(z);
		this.py = y;
	}
	drag(_x: number, y: number, fine: boolean): void {
		const z = this.grabbed;
		if (!z) return;
		this.acc -= (y - this.py) / (z === "steps" ? 6 : 12) / (fine ? 4 : 1);
		this.py = y;
		this.set(z, Math.round(this.acc));
	}
	release(): void {
		this.grabbed = "";
		if (this.changed) this.out.edit(null, true);
		this.changed = false;
		this.out.redraw();
	}
	dbl(x: number, y: number): void {
		const z = this.zone(x, y);
		const reset: Record<string, number> = { cards: 8, steps: 32, shift: 0 };
		if (z in reset) {
			this.set(z, reset[z]);
			this.release();
		}
	}
	move(x: number, y: number): void {
		const z = this.zone(x, y);
		if (z === this.hover) return;
		this.hover = z;
		this.out.redraw();
	}
}

// ---- the port ---------------------------------------------------------------------------------------------------------------------
/** 72 x 169: a block of seven modules with the figure of the voice; rows 7 to 9 are live.* boxes with their own painter */
export function drawPort(k: Pen, t: Look, voice: number, sounding: boolean, alive: boolean): void {
	k.rects([4, 4, 64, 112], sounding ? t.ink : t.paper);
	const off: RGB = t.dark ? hex("#707070") : hex("#606060");
	k.text(String(voice), 36, 97, !alive ? off : sounding ? t.paper : t.ink, "center", 104, false);
}

// ---- the image: rectangles -> ARGB bytes, two device pixels for one face pixel -----------------------------------------------------
export function raster(layers: Rects[], into: Uint8Array): void {
	const w = PICW * 2;
	for (const l of layers) {
		const c = l.c.map((x) => clamp(Math.round(x * 255), 0, 255));
		for (let i = 0; i < l.r.length; i += 4) {
			const x0 = clamp((l.r[i] - X0) * 2, 0, w);
			const x1 = clamp((l.r[i] + l.r[i + 2] - X0) * 2, 0, w);
			const y0 = clamp((l.r[i + 1] - Y0) * 2, 0, PICH * 2);
			const y1 = clamp((l.r[i + 1] + l.r[i + 3] - Y0) * 2, 0, PICH * 2);
			for (let y = y0; y < y1; y++)
				for (let p = (y * w + x0) * 4, e = (y * w + x1) * 4; p < e; p += 4) {
					into[p] = 255;
					into[p + 1] = c[0];
					into[p + 2] = c[1];
					into[p + 3] = c[2];
				}
		}
	}
}
