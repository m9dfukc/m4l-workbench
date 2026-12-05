// Corral's face (family rules, 720 x 169). One sheet of paper: the Tonnetz above decides WHAT, the lanes below decide WHEN.
// Lattice and lanes share their left and right edge (x 9 and 585, the lanes' outer grid lines): the lattice is cut there.
// Above: the lattice as hairlines and dots, your fenced notes in ink, each loop round them as a light band, the chord that
// sounds as a solid triangle (Together: one per loop). A thick line across a band with the loop's number marks where its
// round starts. Below: three lanes (High, Mid, Low), level with the voice rows of the column. The lanes show one round of
// one loop, in Live's time; the strip above them says which loop and which bars, and carries Live's bar numbers.
// In a lane a bar is a note (its width = its Length) with a 1-px tick at its start, a bar split into parts with a digit is
// a ratchet, a taller bar an accent, an orange edge a note moved by hand. One mark means "next" everywhere: a square frame, round the next note on
// the lattice, in its voice's row and round its bar in the lane. Orange: held by hand, or changed by held keys.
// The settings (sliders glyph, top right of the column) open over the column: Notes, Round, Keys, Accent, Clear all.
// 1 px = one Max point.
import type { Kit } from "../frame/kit.ts";
import type { Face, FaceMouse, ParamDef, View } from "../frame/types.ts";
import { pText } from "../frame/util.ts";
import type { Compiled, Ev, Layer, State, Step } from "./core.ts";
import { isOn, nudge, nudgeOf, stepOfNote, VOICES } from "./core.ts";
import { centre, chordName, clusters, corners, mod, NEAR, noteAt, onPaper, pcName, pitchOf, ringOf, rebaseKey, sharedEdge, vkey, voiceOf, voiceVx, vxy, type Tri, type Tuning, type Vx } from "./lattice.ts";

type V = View<State, Compiled, Ui>;
export interface Ui {
	/** the loop on show in the lanes; null = follow the one that plays */
	look: number | null;
	/** the page of a long round while looking (following turns the pages itself) */
	page: number;
	/** the settings are open (not stored) */
	menu: boolean;
	/** what the lanes showed at the last drawing (for scripts and tests; never read by the face) */
	seen?: { part: number; label: string; page: number; pages: number; following: boolean; now: boolean };
}

const W = 720;
const X0 = 4;
const Y0 = 4;
const PICW = 584;
const PX = 604; // text column
const PW = 112;
const OX = 296; // lattice: vertex (0, 0)
const OY = 57.5; // half a pixel: horizontal hairlines cover exactly one pixel row at 1x
const ROWS = [2, 1, 0, -1, -2];
const XL = 14; // vertices drawn between XL and XR
const XR = 578;
const SY = 116; // lanes: three of 16 px, rows 7, 8, 9 of the column
const SX = 10;
const LANEW = 576; // px of one page
const CUT0 = SX - 1; // the lanes' first grid line; the lattice is cut here too
const CUT1 = SX + LANEW; // one past the lanes' last grid line (x 585)
const STRIP = 113; // baseline of the label between lattice and lanes
/** a page holds one round: one beat, two beats, one, two or four bars (sub-steps of 1/48 beat) */
const SPANS = [48, 96, 192, 384, 768];
/** loops are numbered: on a Tonnetz the letters A to G are notes */
const LETTERS = "1234";
const base = (r: number) => Y0 + 16 * r + 11;
const laneY = (voice: number) => SY + 16 * (2 - voice);
const SHORT: Record<string, string> = {
	Mixolydian: "Mixolyd.", "Whole Tone": "Whole T.", "Minor Blues": "Min. Blues", "Minor Pentatonic": "Min. Pent.", "Major Pentatonic": "Maj. Pent.",
	"Harmonic Minor": "Harm. Min.", "Melodic Minor": "Mel. Min.", "Pelog Selisir": "Pelog Sel.",
};
/** the settings surface: Live's display colours, near-black in both themes */
const LCD = { bg: "#1f232c", head: "#c8cbd2", label: "#8e929b", value: "#ffb532", sep: "#3a3f4a", quiet: "#6b707a" };
const GLYPH = { x: PX + PW - 24, y: Y0 + 32, w: 24, h: 16 };
/** the note chips of the voice table: one width, the header centred over them */
const NOTE_X = PX + 29;
const NOTE_W = 24;

// ---- drag memory (one mouse, one face) ------------------------------------------------------------------------------
let hover: { v: Vx | null; t: Tri | null } = { v: null, t: null };
interface Press {
	v: Vx | null;
	t: Tri | null;
	part: number;
	mode: "" | "move" | "paint" | "click" | "lane" | "edge" | "time" | "accent";
	da: number;
	db: number;
	/** lanes: the note grabbed */
	ev: number;
	voice: number;
	x0: number;
	step0: Step;
	/** alt-click: the note becomes plain again */
	plain: boolean;
}
const NOPRESS: Press = { v: null, t: null, part: -1, mode: "", da: 0, db: 0, ev: -1, voice: -1, x0: 0, step0: {}, plain: false };
let press: Press = { ...NOPRESS };
let refusal = "";
/** the bars drawn in the lanes, for the mouse */
interface Hit {
	x0: number;
	x1: number;
	y: number;
	ev: number;
	voice: number;
	k: number;
	/** left end of the note's first bar */
	xs: number;
}
let hits: Hit[] = [];
let laneHover: { ev: number; voice: number; edge: boolean } | null = null;
/** the page on show, for the mouse: px per sub-step and sub-steps per step */
let pg = { pxs: 1, U: 12 };

const vxy0 = (a: number, b: number) => vxy(a, b, OX, OY);
const cen0 = (t: Tri) => centre(t, OX, OY);
const visible = (a: number, b: number) => {
	const [x] = vxy0(a, b);
	return b >= -2 && b <= 2 && x >= XL && x <= XR;
};
const vertsOfRow = (b: number) => {
	const out: number[] = [];
	for (let a = -14; a <= 14; a++) if (visible(a, b)) out.push(a);
	return out;
};
const name = (midi: number) => pcName(mod(midi, 12)) + (Math.floor(midi / 12) - 2);
const def = (v: V, id: string) => (v as unknown as { defs: Record<string, ParamDef> }).defs[id];
const keyName = (v: V) => `${pcName(v.host.root)} ${v.p.notes > 0.5 ? "Chromatic" : (SHORT[v.host.scaleName] ?? v.host.scaleName)}`;
const pcList = (pcs: number[]) => pcs.map(pcName).join(" ");

// ---- what sounds -----------------------------------------------------------------------------------------------------
interface Now {
	li: number;
	ev: Ev | null;
	next: Ev;
	/** sub-step in the layer's cycle, -1 while stopped (or when the clock does not move the loop) */
	k: number;
	cycle: number;
}
/** what a layer plays now */
function nowOf(v: V, li: number): Now | null {
	const c = v.c;
	const L = c.layers[li];
	if (!L || L.to <= L.from) return null;
	const E = L.to - L.from;
	const first = { li, ev: null, next: c.events[L.from], k: -1, cycle: 0 };
	if (L.ghost || v.step < 0) return first;
	if (c.keys.mode === 2) {
		// Step: the clock does not move the loop; what sounded last tells where it is
		let vo = -1;
		for (let i = 0; i < 3; i++) if (v.voices[i].start >= 0 && (vo < 0 || v.voices[i].start > v.voices[vo].start)) vo = i;
		if (vo < 0) return first;
		const all = v.voices.every((x) => Math.abs(x.start - v.voices[vo].start) < 1e-6);
		for (let i = L.from; i < L.to; i++) {
			const e = c.events[i];
			if (e.midi[vo] === v.voices[vo].midi && (all ? e.strike : e.voice === vo && !e.strike)) return { li, ev: e, next: c.events[L.from + ((i - L.from + 1) % E)], k: -1, cycle: 0 };
		}
		return first;
	}
	const k = mod(v.step, L.size);
	const i = Math.max(L.from, L.cur[k]);
	return { li, ev: c.events[i], next: c.events[L.from + ((i - L.from + 1) % E)], k, cycle: Math.floor(v.step / L.size) };
}
const layerOfPart = (c: Compiled, part: number) => c.layers.findIndex((L) => L.parts.includes(part));
const isPlaying = (c: Compiled, part: number) => c.play.includes(part);

/** the loop on show in the lanes */
interface Shown {
	part: number;
	li: number;
	/** the lanes follow what plays */
	following: boolean;
}
function shownOf(v: V, nows: (Now | null)[]): Shown | null {
	const c = v.c;
	const ok = (i: number | null) => i !== null && i >= 0 && i < c.parts.length && c.parts[i].ring.length > 0 && layerOfPart(c, i) >= 0;
	const look = v.ui.look;
	if (ok(look)) {
		const li = layerOfPart(c, look!);
		const n = nows[li];
		// Together: every loop plays now, so the one on show has its now line too
		const playsNow = !c.layers[li].ghost && !!n?.ev && n.k >= 0 && (c.together || n.ev.part === look);
		return { part: look!, li, following: playsNow };
	}
	const L0 = c.layers.findIndex((L) => !L.ghost);
	if (L0 < 0) return c.layers.length ? { part: c.layers[0].parts[0], li: 0, following: true } : null;
	// following: In turn the loop that plays now; Together the keys' loop or the first one
	const li = c.together && c.keys.part >= 0 ? layerOfPart(c, c.keys.part) : L0;
	const n = nows[li];
	return { part: n?.ev ? n.ev.part : c.layers[li].parts[0], li, following: true };
}

/** the notes that come next and are new: voice, vertex; a frame marks them in all three views */
interface Next {
	voice: number;
	vx: Vx;
	midi: number;
	ev: number;
}
function nextOf(v: V, now: Now | null): Next[] {
	if (!now) return [];
	const c = v.c;
	const nx = now.next;
	const q = c.parts[nx.part];
	if (q.mute || c.layers[now.li].ghost) return [];
	const vxs = voiceVx(q.ring[nx.tri], q.o, c.tu);
	const who = nx.strike && v.p.one < 0.5 ? [0, 1, 2] : [nx.voice];
	const i = c.events.indexOf(nx);
	return who.filter((w) => isOn(v.p, w) && (w === nx.voice || !now.ev || now.ev.midi[w] !== nx.midi[w])).map((w) => ({ voice: w, vx: vxs[w], midi: nx.midi[w], ev: i }));
}

// ---- the band: the loop's chords, one path, so shared edges leave no seam --------------------------------------------
function triPath(k: Kit, tris: Tri[]): void {
	const g = k.g;
	g.beginPath();
	for (const tri of tris) {
		const p = corners(tri).map(([a, b]) => vxy0(a, b));
		g.moveTo(p[0][0], p[0][1]);
		g.lineTo(p[1][0], p[1][1]);
		g.lineTo(p[2][0], p[2][1]);
		g.closePath();
	}
}
const ekey = (e: Vx[]) => e.map(([a, b]) => vkey(a, b)).sort().join("|");
const sameTri = (a: Tri, b: Tri) => a.a === b.a && a.b === b.b && a.up === b.up;

// ---- drawing ---------------------------------------------------------------------------------------------------------
function drawLattice(k: Kit): void {
	const t = k.t;
	const hair = k.mix(t.paper, t.ink, t.dark ? 0.2 : 0.13);
	const g = k.g;
	// the lattice runs on under the edges and is cut where the lanes' outer grid lines are (by hand: mgraphics has no clip)
	g.beginPath();
	for (const b of ROWS)
		for (let a = -16; a <= 16; a++) {
			const [x, y] = vxy0(a, b);
			for (const [da, db] of [[1, 0], [0, 1], [1, -1]]) {
				if (b + db < -2 || b + db > 2) continue;
				const [x1, y1] = vxy0(a + da, b + db);
				// a diagonal is cut half a pixel inside, so its 1-px width ends on the same pixel column as the rows
				const inset = db === 0 ? 0 : 0.75;
				const lo = Math.max(0, (CUT0 + inset - x) / (x1 - x || 1e-9));
				const hi = Math.min(1, (CUT1 - inset - x) / (x1 - x || 1e-9));
				if (x1 === x ? x < CUT0 || x > CUT1 : lo >= hi) continue;
				const [u0, u1] = x1 === x ? [0, 1] : [lo, hi];
				g.moveTo(x + (x1 - x) * u0, y + (y1 - y) * u0);
				g.lineTo(x + (x1 - x) * u1, y + (y1 - y) * u1);
			}
		}
	g.strokeStyle = hair;
	g.lineWidth = 1;
	g.stroke();
}

/** the loops as bands of grey cells; the chords that sound in ink. Where a step repeats its note (the same chord again, in
 * some scales), the two cells join: no edge between them. A loop that cannot sound now (muted, or waiting) is lighter. */
function drawBands(k: Kit, v: V, nows: (Now | null)[], sh: Shown | null): void {
	const t = k.t;
	const c = v.c;
	const d = t.dark ? 1.35 : 1;
	const sounding: Tri[] = [];
	for (const n of nows) if (n?.ev && !c.parts[n.ev.part].mute && (n.k >= 0 || c.keys.mode === 2)) sounding.push(c.parts[n.ev.part].ring[n.ev.tri]);
	for (let i = 0; i < c.parts.length; i++) {
		const q = c.parts[i];
		if (!q.ring.length) continue;
		const live = isPlaying(c, i) && !q.mute;
		const on = sh?.part === i;
		triPath(k, q.ring);
		k.g.fillStyle = k.mix(t.paper, t.ink, d * (!live ? 0.05 : on ? 0.12 : 0.08));
		k.g.fill();
		const join = new Set<string>();
		const N = q.ring.length;
		for (let j = 0; j < N; j++) {
			const a = q.ring[(j - 1 + N) % N];
			const b = q.ring[j];
			const m = corners(a).find(([x, y]) => !corners(b).some(([p, r]) => p === x && r === y))!;
			const n = corners(b).find(([x, y]) => !corners(a).some(([p, r]) => p === x && r === y))!;
			if (pitchOf(m[0], m[1], q.o, c.tu) === pitchOf(n[0], n[1], q.o, c.tu)) join.add(ekey(sharedEdge(a, b)));
		}
		const g = k.g;
		g.beginPath();
		for (const tri of q.ring) {
			const cs = corners(tri);
			for (let e = 0; e < 3; e++) {
				const p = cs[e];
				const r = cs[(e + 1) % 3];
				if (join.has(ekey([p, r]))) continue;
				const [x0, y0] = vxy0(p[0], p[1]);
				const [x1, y1] = vxy0(r[0], r[1]);
				g.moveTo(x0, y0);
				g.lineTo(x1, y1);
			}
		}
		g.strokeStyle = k.mix(t.paper, t.ink, d * (!live ? 0.14 : on ? 0.3 : 0.22));
		g.lineWidth = 1;
		g.stroke();
	}
	for (const tri of sounding) {
		triPath(k, [tri]);
		k.g.fillStyle = t.ink;
		k.g.fill();
		k.g.strokeStyle = t.ink;
		k.g.lineWidth = 1;
		k.g.stroke();
	}
	// the start: a thick line across the band where the round begins (the edge into its first chord), the number beside it
	const moved = c.keys.mode === 1 && c.keys.active;
	for (let i = 0; i < c.parts.length; i++) {
		const q = c.parts[i];
		if (!q.ring.length) continue;
		const first = q.ring[0];
		const held = v.s.hold === i;
		const mark = held || q.keys || moved ? t.accent : isPlaying(c, i) && !q.mute ? t.ink : k.mix(t.paper, t.ink, 0.45);
		const [p0, p1] = sharedEdge(q.ring[q.ring.length - 1], first).map(([a, b]) => vxy0(a, b));
		const flat = Math.abs(p0[1] - p1[1]) < 0.1;
		k.g.beginPath();
		k.g.moveTo(p0[0], p0[1] + (flat ? 0.5 : 0));
		k.g.lineTo(p1[0], p1[1] + (flat ? 0.5 : 0));
		k.g.strokeStyle = mark;
		k.g.lineWidth = 2;
		k.g.stroke();
		if (q.keys) continue;
		const [x, y] = cen0(first);
		const solid = sounding.some((s) => sameTri(s, first));
		k.text(LETTERS[i], x, y + (first.up ? 4.5 : 2), solid ? t.paper : mark, "center", 8.5, 700);
	}
}

function drawNotes(k: Kit, v: V, nows: (Now | null)[], next: Next[]): void {
	const t = k.t;
	const c = v.c;
	const root = v.host.root;
	const grey = k.mix(t.paper, t.ink, t.dark ? 0.55 : 0.5);
	const dot = k.mix(t.paper, t.ink, t.dark ? 0.35 : 0.3);
	const hubs = new Set<string>();
	const keyHubs = new Set<string>();
	const loose = new Set<string>();
	const near = new Set<string>();
	for (const q of c.parts) {
		for (const [a, b] of q.hubs) (q.keys ? keyHubs : hubs).add(vkey(a, b));
		for (const [a, b] of q.loose) loose.add(vkey(a, b));
		for (const tri of q.ring) for (const [a, b] of corners(tri)) near.add(vkey(a, b));
	}
	for (const [a, b] of ghostHubs(v)) hubs.add(vkey(a, b));
	// the notes that sound now, with the voice of each (grey when its voice is off)
	const chord = new Map<string, number>();
	for (const n of nows) {
		if (!n?.ev || c.parts[n.ev.part].mute || (n.k < 0 && c.keys.mode !== 2)) continue;
		const q = c.parts[n.ev.part];
		for (const [a, b] of corners(q.ring[n.ev.tri])) chord.set(vkey(a, b), voiceOf(a, b, q.o, c.tu));
	}
	const nextAt = new Map(next.map((n) => [vkey(n.vx[0], n.vx[1]), n]));
	const dots: number[] = [];
	for (const b of ROWS)
		for (const a of vertsOfRow(b)) {
			const [x, y] = vxy0(a, b);
			const key = vkey(a, b);
			const hub = hubs.has(key);
			const kh = keyHubs.has(key);
			const on = chord.has(key);
			const nx = nextAt.get(key);
			const hov = !!hover.v && hover.v[0] === a && hover.v[1] === b && !press.mode;
			if (!(hub || kh || on || near.has(key) || loose.has(key) || nx || hov)) {
				dots.push(x - 1, Math.floor(y) - 1, 2, 3); // 3 rows centred on the half-pixel row of the hairline
				continue;
			}
			const s = pcName(noteAt(a, b, root, c.tu));
			const wt = hub || kh || on || nx ? 700 : 500;
			const tw = k.measure(s, 9, wt);
			const r = Math.max(5.5, tw / 2 + 1.5);
			if (nx) {
				// next: the same frame as in the voice's row and round its bar in the lane
				const w = Math.ceil(tw) + 6;
				const x0 = Math.round(x - w / 2);
				k.rect(x0, y - 7.5, w, 15, t.paper);
				k.frame(x0, y - 7.5, w, 15, isOn(v.p, nx.voice) ? t.ink : grey);
				k.text(s, x, y + 3.5, kh ? t.accent : t.ink, "center", 9, wt);
				continue;
			}
			// a note of a chord that sounds is an inverted chip, joined to the solid triangle; grey when its voice is off
			const mute = on && !isOn(v.p, chord.get(key)!);
			if (on) k.circle(x, y, r + 1, mute ? k.mix(t.paper, t.ink, 0.4) : t.ink);
			else k.circle(x, y, r, t.paper);
			const ink = on ? t.paper : kh ? t.accent : hub ? t.ink : near.has(key) ? grey : dot;
			k.text(s, x, y + 3.5, ink, "center", 9, wt);
			if (hov) {
				const w = Math.ceil(tw);
				k.rect(Math.round(x - w / 2), y + 5, w, 1, t.ink);
			}
		}
	k.rects(dots, dot);
}

/** while a loop is dragged: where it will lie, as a light band; its fenced notes are labelled in drawNotes */
function ghostHubs(v: V): Vx[] {
	if (press.mode !== "move" || (!press.da && !press.db)) return [];
	return v.s.parts[press.part].hubs.map(([a, b]) => [a + press.da, b + press.db] as Vx);
}
function drawGhost(k: Kit, v: V): void {
	const hubs = ghostHubs(v);
	if (!hubs.length) return;
	triPath(k, ringOf(clusters(hubs)[0], v.p.turn < 0.5, null));
	k.g.fillStyle = k.mix(k.t.paper, k.t.ink, k.t.dark ? 0.16 : 0.1);
	k.g.fill();
}

// ---- the lanes: one round of one loop ------------------------------------------------------------------------------
interface Page {
	/** first and one-past-last sub-step of the page, in the layer's cycle */
	a: number;
	b: number;
	/** sub-steps of the page's width */
	span: number;
	/** song sub-step of layer position 0 for the round on show (-1: the loop does not play now) */
	song: number;
	/** this page, pages of the round */
	j: number;
	n: number;
	/** the round: start and end in the layer, end of its walk */
	r0: number;
	r1: number;
	walk: number;
}
function pageOf(v: V, sh: Shown, now: Now | null): Page {
	const c = v.c;
	const L = c.layers[sh.li];
	const strike = c.events.find((e) => e.part === sh.part && e.strike)!;
	const q = c.parts[sh.part];
	const r0 = strike.from;
	const len = q.len * c.U;
	const r1 = r0 + len;
	const span = SPANS.find((s) => s >= len) ?? SPANS[SPANS.length - 1];
	const n = Math.max(1, Math.ceil(len / span));
	let song = 0;
	let j = 0;
	if (L.ghost) song = -1;
	else if (now && now.k >= 0) {
		const here = now.k >= r0 && now.k < r1;
		song = (now.cycle + (here || now.k < r0 ? 0 : 1)) * L.size;
		if (here && sh.following) j = Math.floor((now.k - r0) / span);
	}
	if (!sh.following || !now || now.k < 0) j = Math.min(n - 1, Math.max(0, v.ui.page));
	const a = r0 + j * span;
	return { a, b: Math.min(r1, a + span), span, song, j, n, r0, r1, walk: r0 + q.walk * c.U };
}
const barText = (s: number) => `${Math.floor(s / 192) + 1}.${Math.floor(mod(s, 192) / 48) + 1}`;
function barsText(a: number, b: number): string {
	if (a % 192 === 0 && b % 192 === 0) {
		const x = a / 192 + 1;
		const y = b / 192;
		return x === y ? `bar ${x}` : `bars ${x}–${y}`;
	}
	return `${barText(a)} – ${barText(b - 1)}`;
}
function labelOf(v: V, sh: Shown, pg0: Page, now: Now | null): { text: string; orange: boolean } {
	const c = v.c;
	const q = c.parts[sh.part];
	const L = c.layers[sh.li];
	const at = pg0.song >= 0 ? barsText(pg0.song + pg0.a, pg0.song + pg0.b) : "";
	const more = pg0.n > 1 ? (pg0.j < pg0.n - 1 ? " · continues →" : " · end of round") : "";
	if (c.keys.mode === 2 && c.keys.active) return { text: `Keys step: each new key plays the next chord`, orange: true };
	if (c.keys.mode === 2) return { text: `Keys step: press a key to play the next chord`, orange: true };
	if (q.keys) {
		const held = c.parts[c.keys.part].hubs.map(([a, b]) => noteAt(a, b, v.host.root, c.tu));
		const sn = c.keys.snapped.map(([a, b]) => `${pcName(a)} as ${pcName(b)}`).join(", ");
		return { text: `Keys fence ${pcList(held)}${sn ? ` (${sn})` : ""} · ${at}${more}`, orange: true };
	}
	const nm = `Loop ${LETTERS[sh.part]}`;
	if (L.ghost) return { text: c.keys.part >= 0 ? `${nm} waits: the keys' loop plays` : `${nm} waits: loop ${LETTERS[v.s.hold]} is held`, orange: false };
	const mv = c.keys.mode === 1 && c.keys.active ? ` · keys move it ${pcName(c.keys.ref)} → ${pcName(c.keys.key)}` : "";
	const muted = q.mute ? " · muted" : "";
	const playing = !!now && now.k >= 0;
	if (!c.together && playing && !sh.following) return { text: `${nm} plays next: ${at}${muted}${more}`, orange: false };
	return { text: `${nm} · ${at}${muted}${mv}${more}`, orange: !!mv };
}

/** the lanes: grid, label, bar numbers, notes, step functions, next, now */
function drawLanes(k: Kit, v: V, nows: (Now | null)[], sh: Shown | null, next: Next[]): void {
	const t = k.t;
	const c = v.c;
	hits = [];
	const gridCol = (w: number) => k.mix(t.paper, t.ink, (t.dark ? [0.09, 0.15, 0.28, 0.5] : [0.05, 0.1, 0.2, 0.5])[w]);
	if (!sh) {
		for (let i = 0; i <= 64; i += 16) k.rect(SX + i * 9 - 1, SY, 1, 48, gridCol(2));
		return;
	}
	const now = nows[sh.li];
	const P = pageOf(v, sh, now);
	const L: Layer = c.layers[sh.li];
	const pxs = LANEW / P.span;
	pg = { pxs, U: c.U };
	const xOf = (s: number) => SX + (s - P.a) * pxs;
	const song = (s: number) => (P.song >= 0 ? P.song : 0) + s;
	// grid: steps faint (only while the loop walks), beats light, bars stronger, the round's start and end darkest
	const lines: number[][] = [[], [], [], []];
	for (let s = P.a; s <= P.a + P.span; s++) {
		const inRound = s >= P.r0 && s <= P.r1;
		const edge = s === P.r0 || s === P.r1;
		const bar = mod(song(s), 192) === 0;
		const beat = mod(song(s), 48) === 0;
		const step = s < P.walk && mod(s - P.r0, c.U) === 0 && c.U * pxs >= 4;
		// after the round's end the page stays blank paper: the next round starts on a new page
		const w = !inRound ? -1 : edge ? 3 : bar ? 2 : beat ? 1 : step ? 0 : -1;
		if (w >= 0) lines[w].push(Math.round(xOf(s)) - 1, SY, 1, 48);
	}
	for (let w = 0; w < 4; w++) k.rects(lines[w], gridCol(w));
	// above the lanes: which loop and which bars; Live's bar numbers at its bar lines; Together: the other loops' round ends
	const lab = labelOf(v, sh, P, now);
	const labCol = lab.orange ? t.accent : t.ink;
	k.text(lab.text, SX + 2, STRIP, labCol, "left", 8.5, 700);
	const labEnd = SX + 2 + Math.ceil(k.measure(lab.text, 8.5, 700));
	const chordTxt = now?.ev && now.ev.part === sh.part && now.k >= 0 && !c.parts[sh.part].mute ? chordName(c.parts[sh.part].ring[now.ev.tri], v.host.root, c.tu) : "";
	const chordX = CUT1 - Math.ceil(k.measure(chordTxt, 8.5, 700));
	if (chordTxt) k.text(chordTxt, CUT1, STRIP, t.ink, "right", 8.5, 700);
	const numCol = k.mix(t.paper, t.ink, t.dark ? 0.5 : 0.45);
	if (P.song >= 0)
		for (let s = P.a; s < P.b; s++) {
			if (mod(song(s), 192) !== 0) continue;
			const x = Math.round(xOf(s)) - 1;
			const txt = String(song(s) / 192 + 1);
			const tw = Math.ceil(k.measure(txt, 7.5, 500));
			if (x + 3 < labEnd + 6 || x + 3 + tw > chordX - 6) continue;
			k.rect(x, STRIP - 6, 1, 8, numCol);
			k.text(txt, x + 3, STRIP, numCol, "left", 7.5, 500);
		}
	// the rest that fills the round (Round, in the settings): its word over it, where there is room
	if (P.walk < P.b && P.walk >= P.a) {
		const x = Math.round(xOf(P.walk)) + 2;
		if (x > labEnd + 6 && x + Math.ceil(k.measure("rest", 7.5, 500)) < chordX - 6) k.text("rest", x, STRIP, numCol, "left", 7.5, 500);
	}
	// Together: where the other loops start a round again, a dotted line through the lanes and the loop's number
	if (c.together && P.song >= 0)
		for (let li = 0; li < c.layers.length; li++) {
			const O = c.layers[li];
			if (li === sh.li || O.ghost || O.to <= O.from) continue;
			const col = O.muted ? k.mix(t.paper, t.ink, 0.3) : k.mix(t.paper, t.ink, 0.6);
			for (let m = Math.ceil(song(P.a) / O.size) * O.size; m < song(P.b); m += O.size) {
				const x = Math.round(xOf(m - P.song)) - 1;
				const p0 = O.parts[0];
				const txt = c.parts[p0].keys ? "K" : LETTERS[p0];
				const dots: number[] = [];
				for (let y = STRIP - 7; y < SY + 48; y += 2) dots.push(x, y, 1, 1);
				k.rects(dots, col);
				const tw = Math.ceil(k.measure(txt, 7.5, 700));
				if (x - 2 - tw > labEnd + 4 && x < chordX - 4) k.text(txt, x - 2, STRIP, col, "right", 7.5, 700);
			}
		}
	// notes: a bar as long as the note; an accent is taller; ratchet repeats are bars of their own, the count in the last
	const ink: number[][] = [[], [], [], [], [], []];
	const marks: number[] = [];
	const count = new Map<string, number>();
	const mine = L.notes.filter((n) => c.events[n.x[0]].part === sh.part);
	for (const n of mine) count.set(`${n.x[0]}:${n.voice}`, (count.get(`${n.x[0]}:${n.voice}`) ?? 0) + 1);
	const digits: { x: number; y: number; r: number }[] = [];
	const accentOf = (i: number, voice: number) => !!stepOfNote(c, v.s, i, voice).step.a;
	// where each note starts, per voice: a bar always ends at least 1 px of paper before the next start in its lane
	const starts: number[][] = [[], [], []];
	for (const n of mine) if (n.at >= P.a && n.at < P.b) starts[n.voice].push(Math.round(xOf(n.at)));
	for (const s of starts) s.sort((a, b) => a - b);
	for (const n of mine) {
		const s0 = n.at;
		const s1 = n.at + n.len;
		if (s1 <= P.a || s0 >= P.b) continue;
		const [i, kk] = n.x;
		const acc = accentOf(i, n.voice);
		const x0 = Math.round(xOf(Math.max(P.a, s0)));
		const nextX = starts[n.voice].find((x) => x > x0) ?? Infinity;
		const x1 = Math.max(x0 + 2, Math.min(nextX - 1, Math.round(xOf(Math.min(P.b, s1))) - 1));
		const y = laneY(n.voice);
		const box = ink[n.voice + (n.muted ? 3 : 0)];
		box.push(x0, y + (acc ? 1 : 4), x1 - x0, acc ? 11 : 8);
		// the start: a 1-px tick up to an accent's height, so a long bar still shows where its note begins
		if (s0 >= P.a && !acc) box.push(x0, y + 1, 1, 3);
		const e = c.events[i];
		const first = mine.find((m) => m.voice === n.voice && m.x[0] === i && m.x[1] === 0);
		hits.push({ x0, x1, y, ev: i, voice: n.voice, k: kk, xs: Math.round(xOf(first ? first.at : n.at)) });
		const r = count.get(`${i}:${n.voice}`) ?? 1;
		if (r > 1 && kk === r - 1 && x1 - x0 >= 8) digits.push({ x: x0 + 2, y, r });
		// a note moved by hand: an orange edge at its start
		if (kk === 0 && e.n !== 0 && n.voice === e.voice && s0 >= P.a) marks.push(x0, y + 1, 1, 14);
	}
	for (let i = 0; i < 3; i++) k.rects(ink[i], isOn(v.p, i) ? t.ink : k.mix(t.paper, t.ink, 0.35));
	for (let i = 3; i < 6; i++) k.rects(ink[i], k.mix(t.paper, t.ink, t.dark ? 0.32 : 0.28));
	for (const d of digits) k.text(String(d.r), d.x, d.y + 11, t.paper, "left", 7.5, 700);
	k.rects(marks, t.accent);
	// hover: a 1-px line under the note's bars
	if (laneHover)
		for (const h of hits) if (h.ev === laneHover.ev && h.voice === laneHover.voice) k.rect(h.x0, h.y + 13, h.x1 - h.x0, 1, t.ink);
	// next: a frame round the first bar of each next note on this page
	for (const nx of next) {
		const n = mine.find((m) => m.voice === nx.voice && m.x[0] === nx.ev && m.x[1] === 0);
		if (!n || n.at < P.a || n.at >= P.b) continue;
		if (now && now.k >= 0 && sh.following && n.at < now.k && !(now.k >= P.r0 && n.at >= P.r0)) continue;
		const w = Math.max(2, Math.round(Math.min(P.b - n.at, n.len) * pxs) - 1);
		k.frame(Math.round(xOf(n.at)) - 2, laneY(nx.voice), w + 4, 15, t.ink);
	}
	// now: a 1-px line, only while the loop on show plays and the clock moves it
	const line = !!now && now.k >= 0 && sh.following && now.k >= P.a && now.k < P.b;
	if (line) k.rect(Math.floor(xOf(now!.k)), SY, 1, 48, t.ink);
	v.ui.seen = { part: sh.part, label: lab.text, page: P.j, pages: P.n, following: sh.following, now: line };
}

// ---- the text column -------------------------------------------------------------------------------------------------
let acc = 0;
function drawForm(k: Kit, v: V, nows: (Now | null)[], sh: Shown | null): void {
	const t = k.t;
	const c = v.c;
	const w = PW / 4;
	for (let i = 0; i < 4; i++) {
		const x = PX + i * w;
		const has = i < v.s.parts.length && c.parts[i].ring.length > 0;
		const held = v.s.hold === i;
		const muted = has && !!v.s.parts[i].mute;
		const li = has ? layerOfPart(c, i) : -1;
		const n = li >= 0 ? nows[li] : null;
		const now = has && !!n?.ev && n.ev.part === i && (n.k >= 0 || (c.keys.mode === 2 && v.step >= 0)) && !c.layers[li].ghost;
		const onShow = has && sh?.part === i;
		const z = k.zone({
			id: "form" + i, x, y: Y0, w, h: 32, title: has ? `Loop ${LETTERS[i]}${muted ? ", muted" : ""}${held ? ", held" : ""}` : "Empty",
			text: has
				? "Click: show this loop in the lanes (click the one that plays to follow again). Shift-click: mute or unmute it; it keeps its time. Alt-click: remove it; Cmd-Z brings it back."
				: "A new loop: click a note on the paper that touches no loop.",
			down: (e) => {
				if (!has) return;
				if (e.alt) {
					v.edit((s) => removePart(s, i));
					v.ui.look = null;
					v.ui.page = 0;
					v.info(`Loop ${LETTERS[i]} removed`, "Cmd-Z (Ctrl-Z) brings it back.");
					return;
				}
				if (e.shift) {
					v.edit((s) => void (s.parts[i].mute = !s.parts[i].mute || undefined));
					return;
				}
				const plays = !!n?.ev && n.ev.part === i && n.k >= 0 && !c.together;
				v.ui.look = plays || (sh?.part === i && sh.following) ? null : i;
				v.ui.page = sh?.part === i && !plays ? (v.ui.page + 1) % Math.max(1, Math.ceil((c.parts[i].len * c.U) / 768)) : 0;
				v.redraw();
			},
		});
		const fill = !has ? null : now ? (held ? t.accent : muted ? k.mix(t.paper, t.ink, 0.45) : t.ink) : onShow ? t.paper : null;
		if (fill) k.rect(x, Y0, w - 1, 32, fill);
		else if (!has) k.rect(x, Y0, w - 1, 32, t.slot);
		// the digit 1 carries its ink to the left: two pixels to the right put it in the middle as the others (measured)
		if (has) k.text(LETTERS[i], x + (w - 1) / 2 + (LETTERS[i] === "1" ? 2 : 0.25), Y0 + 24, now ? t.paper : held ? t.accent : muted ? t.inactive : onShow ? t.ink : t.text, "center", 22, 500);
		if (z.hover && has) k.rect(x + 4, Y0 + 29, w - 9, 1, now ? t.paper : t.ink);
	}
}
interface RowOpt {
	id: string;
	row: number;
	name: string;
	value: string;
	title: string;
	text: string;
	get: () => number;
	set: (n: number) => void;
	reset?: number;
	px?: number;
	click?: () => void;
	/** part of a row: left edge and width (default: the whole column); the value is right-aligned at x + w */
	x?: number;
	w?: number;
	color?: string;
	bold?: boolean;
}
function row(k: Kit, o: RowOpt): void {
	const t = k.t;
	let moved = false;
	const x0 = o.x ?? PX;
	const w0 = o.w ?? PW;
	const st = k.zone({
		id: o.id, x: x0, y: Y0 + 16 * o.row, w: w0, h: 16, title: o.title, text: o.text,
		move: () => void (hover = { v: null, t: null }),
		down: () => {
			acc = o.get();
			moved = false;
		},
		drag: (e) => {
			acc -= e.dy / (o.px ?? 8) / (e.shift || e.cmd ? 4 : 1);
			if (Math.round(acc) !== o.get()) moved = true;
			o.set(Math.round(acc));
		},
		up: () => {
			if (!moved && o.click) o.click();
		},
		dbl: () => o.reset !== undefined && o.set(o.reset),
	});
	if (o.name) k.text(o.name, x0, base(o.row), t.label);
	// a value wider than its room (1/16T, 1/16D in the Rate column) is set a little smaller, never into its neighbour
	const wt = o.bold ? 700 : 500;
	const room = w0 - (o.name ? Math.ceil(k.measure(o.name)) + 4 : 0);
	let size = 9.5;
	while (size > 7.5 && k.measure(o.value, size, wt) > room) size -= 0.5;
	k.text(o.value, x0 + w0, base(o.row), o.color ?? t.text, "right", size, wt);
	if (st.hover || st.active) {
		const w = Math.ceil(k.measure(o.value, size, wt));
		k.rect(x0 + w0 - w, base(o.row) + 2, w, 1, o.color ?? t.text);
	}
}
function prow(k: Kit, v: V, id: string, r: number, name?: string, more: Partial<RowOpt> = {}): void {
	const d = def(v, id);
	const n = d.labels ? d.labels.length : 0;
	row(k, {
		...more,
		id, row: r, name: name ?? d.name, value: more.value ?? pText(d, v.p[id]), title: more.title ?? d.long ?? d.name, text: more.text ?? d.info, px: 12,
		get: () => Math.round(v.p[id]), set: (x) => v.set(id, x), reset: d.def,
		click: n ? () => v.set(id, (Math.round(v.p[id]) + 1) % n) : undefined,
	});
}
/** a switch that names itself: plain text when off, an inverted chip when on */
function chip(k: Kit, id: string, x: number, r: number, w: number, label: string, on: boolean, title: string, text: string, click: () => void, color?: string): void {
	const t = k.t;
	const z = k.zone({ id, x, y: Y0 + 16 * r, w, h: 16, title, text, down: click, move: () => void (hover = { v: null, t: null }) });
	const tw = Math.ceil(k.measure(label));
	const cx = x + w - tw - 5;
	if (on) k.rect(cx, Y0 + 16 * r + 1, tw + 5, 14, color ?? t.sel);
	k.text(label, x + w - (on ? 2.5 : 0), base(r), on ? (color ? t.paper : t.selFg) : t.label, "right");
	if (z.hover) k.rect(x + w - tw - (on ? 2.5 : 0), base(r) + 2, tw, 1, on ? t.text : t.label);
}
/** what a step to the right and a step up and to the right are in this tuning, in plain words */
function directions(tu: Tuning): [string, string] {
	if (tu.n === 12) return ["a fifth", "a major third"];
	if (tu.n === 7) return ["a fifth", "a third"];
	return [`${tu.F} scale steps`, tu.T === 1 ? "one scale step" : `${tu.T} scale steps`];
}
function tuningText(v: V): string {
	const tu = v.c.tu;
	const rep = tu.d.filter((x) => x === 0).length;
	const kind = tu.n === 12 ? "major and minor chords" : tu.n === 7 ? "the chords of the scale" : "three-note chords of the scale (sus, quartal or clusters)";
	const steps = tu.n === 12 ? "a semitone or a whole tone" : `at most ${Math.max(...tu.d.map(Math.abs))} scale step${Math.max(...tu.d.map(Math.abs)) > 1 ? "s" : ""} (up to ${tu.maxSemis} semitones)`;
	const lost = rep ? " Lost here: a step across one kind of edge plays its note again (the chord repeats; its two cells join)." : "";
	const out = v.c.against ? " Chromatic leaves Live's scale (orange)." : "";
	return `${keyName(v)}: ${kind}; each voice moves ${steps}; every round comes home.${lost}${out} Notes (Scale or Chromatic) is in the settings.`;
}
function glyph(k: Kit, v: V): void {
	const t = k.t;
	const open = v.ui.menu;
	const z = k.zone({
		id: "settings", ...GLYPH, title: open ? "Close" : "Settings",
		text: "Opens or closes the settings: Notes, Round, Keys, Out, Accent, Group, Clear all loops. They are stored with the Set, not automated.",
		down: () => {
			v.ui.menu = !v.ui.menu;
			v.redraw();
		},
		move: () => void (hover = { v: null, t: null }),
	});
	if (open) k.rrect(GLYPH.x, GLYPH.y + 1, GLYPH.w, GLYPH.h - 2, 3, t.sel);
	const col = open ? t.selFg : z.hover ? t.text : t.label;
	const x = GLYPH.x + Math.round((GLYPH.w - 9) / 2);
	const y = GLYPH.y + Math.floor((GLYPH.h - 7) / 2);
	const knobs = [2, 6, 4];
	for (let i = 0; i < 3; i++) {
		k.rect(x, y + i * 3, 9, 1, col);
		k.rect(x + knobs[i], y + i * 3 - 1, 1, 3, col);
	}
}
function drawRows(k: Kit, v: V, nows: (Now | null)[], sh: Shown | null, next: Next[]): void {
	const t = k.t;
	const c = v.c;
	// row 2: the key (a readout; Notes is in the settings) and the settings glyph
	const kz = k.zone({ id: "key", x: PX, y: Y0 + 32, w: Math.ceil(k.measure(keyName(v))), h: 16, title: "Notes", text: tuningText(v), move: () => void (hover = { v: null, t: null }) });
	k.text(keyName(v), PX, base(2), c.against ? t.accent : t.text);
	if (kz.hover) k.rect(PX, base(2) + 2, Math.ceil(k.measure(keyName(v))), 1, t.text);
	glyph(k, v);
	if (v.ui.menu) return drawMenu(k, v);
	// row 3: the form: In turn or Together (a switch that names itself), and Hold
	const tog = v.p.play > 0.5;
	chip(k, "play", PX, 3, 52, tog ? "Together" : "In turn", tog, def(v, "play").long ?? "Play", def(v, "play").info + " Click to switch.", () => v.set("play", tog ? 0 : 1));
	const hl = v.s.hold;
	const target = sh && !c.parts[sh.part].keys ? sh.part : -1;
	const hx = PX + 58;
	const hw = PW - 58;
	const hz = k.zone({
		id: "hold", x: hx, y: Y0 + 48, w: hw, h: 16, title: "Hold",
		text: hl >= 0 ? `Loop ${LETTERS[hl]} is held: only it plays, again and again. Click: ${target >= 0 && target !== hl ? `hold loop ${LETTERS[target]} instead` : "let go, the form plays on"}.` : "Click: only the loop on show plays, again and again, until you click again.",
		down: () => {
			if (target < 0 && hl < 0) return;
			v.edit((s) => void (s.hold = hl === target || target < 0 ? -1 : target));
		},
		move: () => void (hover = { v: null, t: null }),
	});
	k.text("Hold", hx, base(3), t.label);
	const hv = hl >= 0 ? LETTERS[hl] : "Off";
	const hvw = Math.ceil(k.measure(hv));
	if (hl >= 0) k.rect(PX + PW - hvw - 5, Y0 + 49, hvw + 5, 14, t.accent);
	k.text(hv, PX + PW - (hl >= 0 ? 2.5 : 0), base(3), hl >= 0 ? t.paper : t.text, "right");
	if (hz.hover) k.rect(PX + PW - hvw - (hl >= 0 ? 2.5 : 0), base(3) + 2, hvw, 1, t.text);
	// row 4: time: Speed and Turn; row 5: Swing and One Voice
	prow(k, v, "speed", 4, "Speed", { w: 52 });
	prow(k, v, "turn", 4, "Turn", { x: PX + 58, w: 54 });
	prow(k, v, "swing", 5, "Swing", { w: 52 });
	chip(k, "one", PX + 58, 5, 54, "One Voice", v.p.one > 0.5, "One Voice", def(v, "one").info, () => v.set("one", v.p.one > 0.5 ? 0 : 1));
	// the voice table: note now (or next, in its frame), Rate (the step), Length (the note). The notes sit in chips of one
	// width, centred under their header, as Rate and Length sit right-aligned under theirs.
	k.text("Note", NOTE_X + NOTE_W / 2, base(6), t.label, "center");
	k.text("Rate", PX + 76, base(6), t.label, "right");
	k.text("Length", PX + PW, base(6), t.label, "right");
	const nextOfVoice = new Map(next.map((n) => [n.voice, n]));
	const now = sh ? nows[sh.li] : null;
	const e = now?.ev ?? null;
	const moving = !!now && (now.k >= 0 || (c.keys.mode === 2 && v.step >= 0)) && !!e && !c.parts[e.part].mute;
	for (let voice = 2; voice >= 0; voice--) {
		const r = 7 + (2 - voice);
		const y = Y0 + 16 * r;
		const on = isOn(v.p, voice);
		const vid = ["vLow", "vMid", "vHigh"][voice];
		const oid = ["oLow", "oMid", "oHigh"][voice];
		const zn = k.zone({
			id: vid, x: PX, y, w: 28, h: 16, title: def(v, vid).long ?? VOICES[voice], text: def(v, vid).info + " Click to switch.",
			down: () => v.set(vid, on ? 0 : 1), move: () => void (hover = { v: null, t: null }),
		});
		k.text(VOICES[voice], PX, base(r), on ? t.label : t.inactive);
		if (zn.hover) k.rect(PX, base(r) + 2, Math.ceil(k.measure(VOICES[voice])), 1, t.text);
		// the note: filled = sounds now; in the frame = comes next; drag up or down = octave
		const x = NOTE_X;
		const zo = k.zone({
			id: oid, x, y, w: NOTE_W, h: 16, title: def(v, oid).long ?? "Octave", text: `${def(v, oid).info} Drag up or down; double-click: back.`,
			move: () => void (hover = { v: null, t: null }),
			down: () => void (acc = v.p[oid]),
			drag: (ev) => {
				acc -= ev.dy / 16;
				v.set(oid, Math.max(0, Math.min(4, Math.round(acc))));
			},
			dbl: () => v.set(oid, 2),
		});
		const nx = nextOfVoice.get(voice);
		let s = "";
		const mid = x + NOTE_W / 2;
		if (nx) {
			s = name(nx.midi);
			k.frame(x, y + 1, NOTE_W, 14, on ? t.text : t.inactive);
			k.text(s, mid, base(r), on ? t.text : t.inactive, "center");
		} else if (e && moving) {
			s = name(e.midi[voice]);
			const sounding = v.voices[voice]?.on && v.step >= 0;
			if (sounding && on) k.rect(x, y + 1, NOTE_W, 14, t.sel);
			k.text(s, mid, base(r), !on ? t.inactive : sounding ? t.selFg : t.text, "center");
		}
		if ((zo.hover || zo.active) && s) {
			const tw = Math.ceil(k.measure(s));
			k.rect(Math.round(mid - tw / 2), base(r) + 2, tw, 1, t.text);
		}
		prow(k, v, ["pLow", "pMid", "pHigh"][voice], r, "", { x: PX + 54, w: 22, color: on ? undefined : t.inactive });
		prow(k, v, ["lLow", "lMid", "lHigh"][voice], r, "", { x: PX + 84, w: 28, color: on ? undefined : t.inactive });
	}
}

// ---- the settings: over the column, below the Form and the key -------------------------------------------------------
const ROUND_TEXT = ["A rest fills up to the next bar.", "A rest fills up to the next beat.", "No rest: loops drift against bars."];
function drawMenu(k: Kit, v: V): void {
	const x0 = PX - 4;
	const y0 = Y0 + 48;
	k.rect(x0, y0, W - 2 - x0, Y0 + 160 - y0, LCD.bg);
	const X = PX;
	const R = PX + PW - 2;
	const top = (r: number) => y0 + 4 + 15 * r;
	const words = (id: string, r: number) => {
		const d = def(v, id);
		const labels = d.labels!;
		const sel = Math.round(v.p[id]);
		const y = top(r);
		k.text(d.name, X, y + 11, LCD.label);
		let x = R;
		for (let i = labels.length - 1; i >= 0; i--) {
			const tw = Math.ceil(k.measure(labels[i]));
			x -= tw;
			const z = k.zone({ id: `${id}${i}`, x: x - 2, y, w: tw + 4, h: 15, title: d.long ?? d.name, text: d.info, down: () => v.set(id, i), move: () => void (hover = { v: null, t: null }) });
			k.text(labels[i], x, y + 11, i === sel ? LCD.value : LCD.head);
			if (z.hover) k.rect(x, y + 13, tw, 1, i === sel ? LCD.value : LCD.head);
			x -= 6;
		}
	};
	/** a value dragged up or down, double-click: back */
	const drag = (id: string, r: number, x: number, w: number, perPx: number) => {
		const d = def(v, id);
		const y = top(r);
		const val = pText(d, v.p[id]);
		const tw = Math.ceil(k.measure(val));
		const n = d.labels?.length ?? 0;
		let moved = false;
		const z = k.zone({
			id, x, y, w, h: 15, title: d.long ?? d.name, text: d.info + (n ? " Click: the next one; drag up or down." : " Drag up or down; double-click: back."),
			down: () => {
				acc = v.p[id];
				moved = false;
			},
			drag: (e) => {
				acc = Math.max(d.min ?? 0, Math.min(d.max ?? n - 1, acc - e.dy * perPx));
				moved = true;
				v.set(id, n ? Math.round(acc) : Math.round(acc * 100) / 100);
			},
			up: () => {
				if (!moved && n) v.set(id, (Math.round(v.p[id]) + 1) % n);
			},
			dbl: () => v.set(id, d.def),
			move: () => void (hover = { v: null, t: null }),
		});
		k.text(d.name, x, y + 11, LCD.label);
		k.text(val, x + w, y + 11, LCD.value, "right");
		if (z.hover || z.active) k.rect(x + w - tw, y + 13, tw, 1, LCD.value);
	};
	words("notes", 0);
	words("lap", 1);
	k.text(ROUND_TEXT[Math.round(v.p.lap)], X, top(2) + 11, LCD.quiet, "left", 8.5, 500);
	words("keys", 3);
	words("out", 4);
	drag("accent", 5, X, 62, 1 / 200);
	drag("group", 5, X + 72, R - X - 72, 1 / 12);
	// Clear all loops: away from quick reach, undoable
	{
		const y = top(6);
		const s = "Clear all loops";
		const tw = Math.ceil(k.measure(s));
		const z = k.zone({
			id: "clear", x: X - 2, y, w: tw + 4, h: 15, title: "Clear all loops", text: "Removes every loop. Cmd-Z (Ctrl-Z) brings them back.",
			down: () => {
				v.edit((st) => {
					st.parts = [];
					st.hold = -1;
				});
				v.ui.look = null;
				v.info("All loops removed", "Cmd-Z (Ctrl-Z) brings them back.");
			},
			move: () => void (hover = { v: null, t: null }),
		});
		k.text(s, X, y + 11, LCD.head);
		if (z.hover) k.rect(X, y + 13, tw, 1, LCD.head);
	}
}

// ---- editing ---------------------------------------------------------------------------------------------------------
function nearestVx(x: number, y: number): Vx | null {
	let best: Vx | null = null;
	let bd = 9.5 * 9.5;
	for (const b of ROWS)
		for (const a of vertsOfRow(b)) {
			const [vx, vy] = vxy0(a, b);
			const d = (vx - x) ** 2 + (vy - y) ** 2;
			if (d < bd) {
				bd = d;
				best = [a, b];
			}
		}
	return best;
}
function ringTriAt(v: V, x: number, y: number): { t: Tri; part: number } | null {
	let best: { t: Tri; part: number } | null = null;
	let bd = 10 * 10;
	v.c.parts.forEach((q, i) => {
		if (q.keys) return;
		q.ring.forEach((t) => {
			const [cx, cy] = cen0(t);
			const d = (cx - x) ** 2 + (cy - y) ** 2;
			if (d < bd) {
				bd = d;
				best = { t, part: i };
			}
		});
	});
	return best;
}
const partOf = (s: State, a: number, b: number) => s.parts.findIndex((q) => q.hubs.some(([x, y]) => x === a && y === b));
const touches = (q: { hubs: Vx[] }, a: number, b: number) => q.hubs.some(([x, y]) => (x === a && y === b) || NEAR.some(([da, db]) => x + da === a && y + db === b));
/** step keys are relative to a loop's move; when notes change loops, their steps are moved to the new loop's frame */
function rekey(steps: Record<string, Step> | undefined, from: Vx, to: Vx): Record<string, Step> {
	const out: Record<string, Step> = {};
	for (const [k, st] of Object.entries(steps ?? {})) out[rebaseKey(k, from, to)] = st;
	return out;
}
export function addHub(s: State, a: number, b: number): string {
	if (!onPaper(a, b)) return "Too close to the edge: the loop would leave the paper.";
	if (partOf(s, a, b) >= 0) return "";
	const near = s.parts.map((q, i) => (touches(q, a, b) ? i : -1)).filter((i) => i >= 0);
	if (!near.length) {
		if (s.parts.length >= 4) return "Four loops at most. Add the note next to a loop.";
		s.parts.push({ hubs: [[a, b]], start: null });
		return "";
	}
	const into = near[0];
	const q = s.parts[into];
	q.hubs.push([a, b]);
	for (const j of near.slice(1).reverse()) {
		const p = s.parts[j];
		q.hubs.push(...p.hubs);
		q.steps = { ...rekey(p.steps, p.o ?? [0, 0], q.o ?? [0, 0]), ...q.steps };
		s.parts.splice(j, 1);
		if (s.hold === j) s.hold = into;
		else if (s.hold > j) s.hold--;
	}
	return "";
}
/** remove loop i (Alt-click on its number); the ordinary undo brings it back */
export function removePart(s: State, i: number): void {
	s.parts.splice(i, 1);
	if (s.hold === i) s.hold = -1;
	else if (s.hold > i) s.hold--;
}
export function removeHub(s: State, a: number, b: number): string {
	const i = partOf(s, a, b);
	if (i < 0) return "";
	const left = s.parts[i].hubs.filter(([x, y]) => x !== a || y !== b);
	if (!left.length) {
		removePart(s, i);
		return "";
	}
	const g = clusters(left);
	if (s.parts.length + g.length - 1 > 4) return "That would split the loop into too many loops (four at most).";
	const q = s.parts[i];
	q.hubs = g[0];
	for (const rest of g.slice(1)) s.parts.push({ hubs: rest, start: null, o: q.o, steps: q.steps ? structuredClone(q.steps) : undefined, mute: q.mute });
	return "";
}
/** The lattice move nearest to a drag. Any move is allowed: the loop's offset travels with it (lattice.ts). */
export function dragMove(dx: number, dy: number): [number, number] {
	const fb = -dy / 24;
	const fa = (dx - 14 * fb) / 28;
	let best: [number, number] = [0, 0];
	let bd = Infinity;
	for (let b = Math.floor(fb) - 1; b <= Math.ceil(fb) + 1; b++)
		for (let a = Math.floor(fa) - 1; a <= Math.ceil(fa) + 1; a++) {
			const d = (28 * a + 14 * b - dx) ** 2 + (-24 * b - dy) ** 2;
			if (d < bd) {
				bd = d;
				best = [a, b];
			}
		}
	return best;
}
/** move part i by (da, db): its notes, its start chord and its offset (so voices and steps stay) */
export function moveRing(s: State, i: number, da: number, db: number): void {
	const q = s.parts[i];
	q.hubs = q.hubs.map(([a, b]) => [a + da, b + db] as Vx);
	if (q.start) q.start = { a: q.start.a + da, b: q.start.b + db, up: q.start.up };
	const o = q.o ?? [0, 0];
	q.o = [o[0] + da, o[1] + db];
}
/** can part i move by (da, db)? */
export function canMove(s: State, i: number, da: number, db: number): boolean {
	return s.parts[i].hubs.every(([a, b]) => onPaper(a + da, b + db) && s.parts.every((q, j) => j === i || !touches(q, a + da, b + db)));
}
/** change one step (part, key) of the state; an empty step is removed */
export function setStep(s: State, part: number, key: string, patch: Partial<Step> | null): void {
	const q = s.parts[part];
	// a nudge given the old way (d, in 1/16) is kept as n, in 1/32 (round 7)
	const p = patch && patch.d !== undefined ? { ...patch, n: 2 * patch.d, d: undefined } : patch;
	const st: Step = p === null ? {} : { ...(q.steps?.[key] ?? {}), ...p };
	if (st.n !== undefined) delete st.d;
	for (const k of Object.keys(st) as (keyof Step)[]) if (st[k] === undefined || st[k] === 0 || (k === "r" && st[k] === 1)) delete st[k];
	q.steps = { ...(q.steps ?? {}) };
	if (Object.keys(st).length) q.steps[key] = st;
	else delete q.steps[key];
}

function hitAt(x: number, y: number): (Hit & { edge: boolean }) | null {
	let best: (Hit & { edge: boolean }) | null = null;
	for (const h of hits) {
		if (y < h.y + 1 || y > h.y + 15 || x < h.x0 - 2 || x > h.x1 + 3) continue;
		const last = !hits.some((g) => g.ev === h.ev && g.voice === h.voice && g.k > h.k && Math.abs(g.xs - h.xs) < 1);
		const edge = last && x >= h.x1 - 3;
		if (!best || (edge && !best.edge)) best = { ...h, edge };
	}
	return best;
}
function laneInfo(v: V, h: { ev: number; voice: number; edge: boolean }): void {
	const { step, ev, keys } = stepOfNote(v.c, v.s, h.ev, h.voice);
	if (keys) return v.info(`${VOICES[h.voice]}, step ${ev.tri + 1} of the keys' loop`, "The keys' loop has no step functions; it goes when the keys are let go.");
	const parts = [step.r ? `ratchet ${step.r}×` : "", step.a ? "accent" : "", step.l ? `length ${step.l} steps` : "", ev.n && h.voice === ev.voice ? `moved ${ev.n > 0 ? "+" : "−"}${Math.floor(Math.abs(ev.n) / 2) || ""}${Math.abs(ev.n) % 2 ? "½" : ""} step${Math.abs(ev.n) > 2 ? "s" : ""}` : ""].filter(Boolean);
	const title = `${VOICES[h.voice]}, step ${ev.tri + 1} of loop ${LETTERS[ev.part]}${parts.length ? ": " + parts.join(", ") : ""}`;
	v.info(
		title,
		h.edge
			? "Drag the right end: the length of this note, in steps. Alt-click: plain again."
			: ev.strike
				? "Click: ratchet, 2, 3, 4 repeats inside the step, then 1 again. Drag up: accent, down: none. Drag the right end: length. Beat 1 of a loop stays on the beat. Alt-click: plain again."
				: "Click: ratchet, 2, 3, 4 repeats inside the step, then 1 again. Drag up: accent, down: none. Drag sideways: move in time, by a 1/16 (Shift: by a 1/32); the notes after it move along. Drag the right end: length. Alt-click: plain again.",
	);
}
const LANES_INFO =
	"One round of one loop, in Live's time: the label says which loop and which bars, the small numbers are Live's bars. High, Mid, Low: a bar is a note, as long as its Length; Rate and Speed set how far apart the notes start; after the last step a rest fills the round (Round, in the settings). Click a number in Form to look at another loop. Click or drag a note to change it.";

function mouse(e: FaceMouse, v: V): void {
	const inLattice = e.y < SY - 12 && e.x >= X0 && e.x < X0 + PICW;
	const inStrip = e.y >= SY - 12 && e.y < SY && e.x >= X0 && e.x < X0 + PICW;
	const inLanes = e.y >= SY && e.x >= X0 && e.x < X0 + PICW;
	if (e.type === "out") {
		hover = { v: null, t: null };
		laneHover = null;
		return;
	}
	if (e.type === "move") {
		laneHover = null;
		if (inLanes || inStrip) {
			hover = { v: null, t: null };
			const h = inLanes ? hitAt(e.x, e.y) : null;
			if (h) {
				laneHover = { ev: h.ev, voice: h.voice, edge: h.edge };
				laneInfo(v, laneHover);
			} else v.info("Lanes", LANES_INFO);
			return;
		}
		if (!inLattice) {
			hover = { v: null, t: null };
			return;
		}
		const vx = nearestVx(e.x, e.y);
		const tr = vx ? null : ringTriAt(v, e.x, e.y);
		hover = { v: vx, t: tr?.t ?? null };
		const root = v.host.root;
		if (vx) {
			const n = pcName(noteAt(vx[0], vx[1], root, v.c.tu));
			const i = partOf(v.s, vx[0], vx[1]);
			const [right, upRight] = directions(v.c.tu);
			if (v.c.parts.some((q) => q.keys && q.hubs.some(([a, b]) => a === vx[0] && b === vx[1]))) v.info(`${n}, fenced by a held key`, "The keys' loop plays while the keys are held (Keys: Fence, in the settings).");
			else if (i >= 0) v.info(`${n}, fenced in loop ${LETTERS[i]}`, `Click: let it go. Drag: move the whole loop. Rhythm, voices and steps stay; to the right = ${right} up, up and right = ${upRight} up.`);
			else if (!onPaper(vx[0], vx[1])) v.info(n, "Too close to the edge to fence in.");
			else v.info(n, "Click: fence it in. Every chord of the loop keeps one of the fenced notes. Drag over notes to fence several.");
		} else if (tr) v.info(chordName(tr.t, root, v.c.tu), "Click: start the round of this loop on this chord.");
		else {
			const [right, upRight] = directions(v.c.tu);
			v.info(v.c.parts.length ? "Tonnetz" : "Empty", `To the right: ${right}. Up and to the right: ${upRight}. A triangle is a chord of the notes in use; the loop decides which voice moves, to which note, in which order.`);
		}
		return;
	}
	// a quick second click arrives as "dbl": everywhere it is a click like any other (so quick clicks step through ratchets)
	if (e.type === "down" || e.type === "dbl") {
		refusal = "";
		if (inLanes) {
			const h = hitAt(e.x, e.y);
			press = h ? { ...NOPRESS, mode: h.edge ? "edge" : "lane", ev: h.ev, voice: h.voice, x0: h.xs, step0: stepOfNote(v.c, v.s, h.ev, h.voice).step, plain: e.alt } : { ...NOPRESS };
			if (h && stepOfNote(v.c, v.s, h.ev, h.voice).keys) {
				press = { ...NOPRESS };
				v.info("Not possible", "The keys' loop has no step functions.");
			}
			return;
		}
		if (inStrip) {
			// the label of a long round: the next page
			v.ui.page = v.ui.page + 1;
			v.redraw();
			return;
		}
		if (inLattice && v.c.keys.mode === 1 && v.c.keys.active) {
			press = { ...NOPRESS };
			v.info("Not possible", "The held key moves the loops. Let go of the keys to edit them.");
			return;
		}
		const vx = inLattice ? nearestVx(e.x, e.y) : null;
		const tr = vx ? null : inLattice ? ringTriAt(v, e.x, e.y) : null;
		press = { ...NOPRESS, v: vx, t: tr?.t ?? null, part: vx ? partOf(v.s, vx[0], vx[1]) : (tr?.part ?? -1), mode: vx || tr ? "click" : "" };
		return;
	}
	const step = pg.pxs * pg.U; // px of one step
	if (e.type === "drag") {
		if (!press.mode) return;
		if (press.mode === "edge") {
			const { part, key } = stepOfNote(v.c, v.s, press.ev, press.voice);
			const l = Math.max(1, Math.min(16, Math.round((e.x - press.x0) / step)));
			v.edit((s) => setStep(s, part, key, { l }));
			return;
		}
		if (press.mode === "lane") {
			if (Math.hypot(e.x - e.x0, e.y - e.y0) < 4) return;
			press.mode = Math.abs(e.x - e.x0) > Math.abs(e.y - e.y0) ? "time" : "accent";
		}
		if (press.mode === "time") {
			const ev = v.c.events[press.ev];
			if (ev.strike) {
				refusal = "Beat 1 of a loop stays on the beat.";
				v.info("Not possible", refusal);
				return;
			}
			// a plain drag moves by whole 1/16, a Shift-drag by 1/32; both from the nudge the note had at the press
			const from = nudgeOf(press.step0);
			const c = v.c;
			v.edit((s) => void (e.shift ? nudge(s, c, v.p, press.ev, Math.round((2 * (e.x - e.x0)) / step), 32, from) : nudge(s, c, v.p, press.ev, Math.round((e.x - e.x0) / step), 16, from)));
			return;
		}
		if (press.mode === "accent") {
			// up: accent, down: none
			const { part, key } = stepOfNote(v.c, v.s, press.ev, press.voice);
			const dy = e.y - e.y0;
			if (Math.abs(dy) >= 5) v.edit((s) => setStep(s, part, key, { a: dy < 0 ? 1 : 0 }));
			return;
		}
		if (press.mode === "click" && Math.hypot(e.x - e.x0, e.y - e.y0) < 4) return;
		if (press.mode === "click") {
			if (press.v && press.part >= 0) press.mode = "move";
			else if (press.v) {
				press.mode = "paint";
				const p0 = press.v;
				v.edit((s) => void (refusal = addHub(s, p0[0], p0[1])));
			} else press.mode = "";
		}
		if (press.mode === "move") {
			const [da, db] = dragMove(e.x - e.x0, e.y - e.y0);
			if (canMove(v.s, press.part, da, db)) press = { ...press, da, db };
			v.redraw();
		} else if (press.mode === "paint") {
			const vx = nearestVx(e.x, e.y);
			if (vx && partOf(v.s, vx[0], vx[1]) < 0) v.edit((s) => void (refusal = addHub(s, vx[0], vx[1]) || refusal));
		}
		return;
	}
	if (e.type === "up") {
		const p = press;
		press = { ...NOPRESS };
		if (p.mode === "lane") {
			// a click on a note: the next ratchet, 1 -> 2 -> 3 -> 4 -> 1 (as many as fit the step); alt-click: plain again
			const { part, key, step: st, ev } = stepOfNote(v.c, v.s, p.ev, p.voice);
			const r = Math.min(st.r ?? 1, ev.rmax);
			v.edit((s) => setStep(s, part, key, p.plain ? null : { r: r < ev.rmax ? r + 1 : 1 }));
			if (!p.plain && ev.rmax < 4 && r >= ev.rmax) v.info("Ratchet", `This step holds at most ${ev.rmax} repeat${ev.rmax > 1 ? "s" : ""} (each at least 1/32): back to 1.`);
		} else if (p.mode === "click" && p.v) {
			const [a, b] = p.v;
			v.edit((s) => void (refusal = partOf(s, a, b) >= 0 ? removeHub(s, a, b) : addHub(s, a, b)));
		} else if (p.mode === "click" && p.t && p.part >= 0) {
			const tri = p.t;
			v.edit((s) => void (s.parts[p.part].start = { a: tri.a, b: tri.b, up: tri.up }));
		} else if (p.mode === "move" && (p.da || p.db)) {
			v.edit((s) => moveRing(s, p.part, p.da, p.db));
		}
		if (refusal) v.info("Not possible", refusal);
	}
}

export const face: Face<State, Compiled, Ui> = {
	width: W,
	page: {
		title: "Corral",
		line: "Fence in a few notes on the Tonnetz. The loop is the chain of chords around them; each step flips one triangle, so one voice moves one small step of Live's scale. The Tonnetz decides what plays, the lanes decide when. MIDI only: this page plays a plain preview sound.",
		how: [
			"Click a note to fence it in, click it again to let it go; drag over notes to fence several, drag a fenced note to move its loop. The solid triangle sounds; a square frame marks what comes next (on the Tonnetz, in the voice's row, in the lane).",
			"The lanes show one round of one loop in Live's time; the label names the loop and its bars, small numbers are Live's bars. Click a number in Form to look at that loop (also to edit it); click the one that plays to follow again.",
			"In a lane: click a note for a ratchet, drag it up for an accent, sideways to move it in time, its right end for its length. Alt-click: plain again.",
			"Form: Shift-click a number to mute its loop (grey; it keeps its time), Alt-click to remove it; Cmd-Z undoes. Hold keeps the loop on show playing (orange). Play: In turn, or Together (every loop at once, each round its own length).",
			"Speed plays every Rate faster or slower (×1½ = triplets). One Voice: one note at a time. The keyboard below plays held keys: see Keys in the settings.",
			"Settings (sliders, right of the key): Notes, Round (the rest after a round), Keys (Fence, Move, Step), Out and Group (ports on other tracks), Accent, Clear all loops.",
		],
		guarantee: "in each loop one voice moves at a time, by a small step of the scale; every round ends with every voice back on its note; with Round Bar each round fills whole bars; a voice never sounds twice at once within a loop.",
		keys: true,
	},
	ui: () => ({ look: null, page: 0, menu: false }),
	draw(k, v) {
		const t = k.t;
		k.background(t.bg);
		k.rect(X0, Y0, PICW, 160, t.paper);
		const nows = v.c.layers.map((_, li) => nowOf(v, li));
		const sh = shownOf(v, nows);
		const next = press.mode === "move" || !sh ? [] : nextOf(v, nows[sh.li]);
		drawLattice(k);
		drawBands(k, v, nows, sh);
		drawGhost(k, v);
		drawNotes(k, v, nows, next);
		if (!v.c.parts.length) {
			const msg = "Click a note to fence it in.";
			const w = Math.ceil(k.measure(msg, 9.5, 700));
			k.rect(X0 + PICW / 2 - w / 2 - 6, OY + 6, w + 12, 14, t.paper);
			k.text(msg, X0 + PICW / 2, OY + 17, t.ink, "center", 9.5, 700);
		}
		drawLanes(k, v, nows, sh, next);
		drawForm(k, v, nows, sh);
		drawRows(k, v, nows, sh, next);
	},
	mouse,
};
