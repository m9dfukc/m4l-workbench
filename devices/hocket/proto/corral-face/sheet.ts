// Corral's face, built from a layout (grid.ts). The three variants A, B, C are this file with another layout.
// The paper: the Tonnetz above decides WHAT, the lanes below decide WHEN. Between them: the navigator (the whole form,
// the part on show in ink) and the ruler (Live's bars, at the lanes' scale).
// Time has ONE scale: 1 px = 1/48 beat. A 1/16 is 12 px at every Speed, Rate and loop length. The lanes are a window on
// the layer's timeline; it follows the song page by page, or stays where the user put it (Follow off).
// One type size (9.5). One mark for "next": a square frame. Orange: not the normal plan. An inverted chip: on, or now.
// The core is ../corral/core.ts, unchanged. 1 px = one Max point.
import type { Kit } from "../frame/kit.ts";
import type { Face, FaceMouse, ParamDef, View } from "../frame/types.ts";
import { pText } from "../frame/util.ts";
import type { Compiled, Ev, Layer, State, Step } from "../corral/core.ts";
import { isOn, nudge, nudgeOf, stepOfNote, VOICES } from "../corral/core.ts";
import { addHub, canMove, moveRing, removeHub, removePart, setStep } from "../corral/face.ts";
import { chordName, clusters, corners, mod, noteAt, onPaper, pcName, pitchOf, ringOf, sharedEdge, vkey, voiceOf, voiceVx, type Tri, type Tuning, type Vx } from "../corral/lattice.ts";
import { BANDS, BAR, BARW, BEAT, baseY, CHIP, H, INSET, LANE0, LAT, M, NAV, Q, rowY, RULER, SHEET_H, TOP, type Cell, type Cfg } from "./grid.ts";

export interface Ui {
	/** the loop chosen in the Form; null = the one that plays */
	look: number | null;
	/** the lanes follow the song */
	follow: boolean;
	/** Follow off: the window's start in the layer's cycle, in 1/48 beat */
	off: number;
	/** the settings are open (not stored) */
	menu: boolean;
	/** the Form cells' body: paper cells or outlined cells */
	form: "paper" | "outline";
	/** what the lanes showed at the last drawing (for scripts and tests; never read by the face) */
	seen?: { part: number; start: number; win: number; size: number; follow: boolean; now: number; fine?: boolean; nav?: { x0: number; sc: number; grab: boolean; hover: boolean } };
}
type V = View<State, Compiled, Ui>;

/** What the prototype page may choose before the face starts (page query: form=paper|outline). A switch outside the
 * face writes here too, so a new scene keeps the choice. (The tape lanes went with the user's decision U30.) */
const asked = (key: string): string | null => {
	const l = (globalThis as { location?: { search?: string } }).location;
	return l?.search ? new URLSearchParams(l.search).get(key) : null;
};
export const pref: { form: "paper" | "outline" } = { form: asked("form") === "paper" ? "paper" : "outline" };

const LETTERS = "1234";
const SHORT: Record<string, string> = {
	Mixolydian: "Mixolyd.", "Whole Tone": "Whole T.", "Minor Blues": "Min. Blues", "Minor Pentatonic": "Min. Pent.", "Major Pentatonic": "Maj. Pent.",
	"Harmonic Minor": "Harm. Min.", "Melodic Minor": "Mel. Min.", "Pelog Selisir": "Pelog Sel.",
};
/** the settings surface: Live's display colours, near-black in both themes */
// title and helper text: 5.1 : 1 on the sheet; word and value: 9.6 : 1 and 8.7 : 1
const LCD = { bg: "#1f232c", title: "#8e929b", word: "#c8cbd2", value: "#ffb532" };
const ROUND_TEXT = ["Rest to the bar", "Rest to the beat", "No rest, it drifts"];

export function makeFace(G: Cfg): Face<State, Compiled, Ui> {
	const PX0 = G.paper.x;
	const PX1 = G.paper.x + G.paper.w;
	const LX = G.lanes.x;
	const WIN = G.lanes.w; // ticks on show
	// a page turn moves by whole bars and leaves at least 1 1/2 beats of what comes next on show (family rule 6)
	const PAGE = Math.max(BARW, Math.floor((WIN - 72) / BARW) * BARW);
	const OX = G.lat.ox;
	const OY = LAT.oy + 0.5; // the middle of the lattice's pixel row
	const CX0 = G.paper.x + INSET; // content edges of the paper
	const CX1 = G.paper.x + G.paper.w - INSET;
	const ROWS = [2, 1, 0, -1, -2];
	const SY = rowY(LANE0);
	const laneY = (voice: number) => SY + M * (2 - voice);
	const T = G.table;

	// ---- the layout check's hooks: every text of a row is drawn through put() and declares its cell ----------------------
	const cells = (): Cell[] | undefined => (globalThis as unknown as { __corralCells?: Cell[] }).__corralCells;
	function put(k: Kit, s: string, x: number, y: number, w: number, align: Cell["align"], color: string, o: { pad?: number; kind?: Cell["kind"]; id?: string } = {}): number {
		const pad = o.pad ?? 0;
		cells()?.push({ id: o.id ?? s, x, y, w, h: M, align, pad, kind: o.kind ?? "row", text: s });
		const tw = Math.ceil(k.measure(s));
		k.text(s, align === "left" ? x + pad : align === "right" ? x + w - pad : x + w / 2, y + 11, color, align);
		return tw;
	}

	// ---- drag memory (one mouse, one face) --------------------------------------------------------------------------
	let hover: { v: Vx | null; t: Tri | null; part?: number } = { v: null, t: null };
	interface Press {
		v: Vx | null;
		t: Tri | null;
		part: number;
		mode: "" | "move" | "paint" | "click" | "lane" | "edge" | "time" | "accent" | "start";
		da: number;
		db: number;
		ev: number;
		voice: number;
		x0: number;
		step0: Step;
		plain: boolean;
	}
	const NOPRESS: Press = { v: null, t: null, part: -1, mode: "", da: 0, db: 0, ev: -1, voice: -1, x0: 0, step0: {}, plain: false };
	let press: Press = { ...NOPRESS };
	let refusal = "";
	interface Hit {
		x0: number;
		x1: number;
		y: number;
		ev: number;
		voice: number;
		k: number;
		xs: number;
	}
	let hits: Hit[] = [];
	let laneHover: { ev: number; voice: number; edge: boolean } | null = null;
	let unit = 12; // ticks of one step at this Speed
	let fine = false; // Shift is held in a drag in time: the lanes show the 1/32 grid
	let acc = 0;
	const unhover = () => void (hover = { v: null, t: null });

	// ---- lattice geometry ---------------------------------------------------------------------------------------------
	const vxy0 = (a: number, b: number): [number, number] => [OX + LAT.edge * a + (LAT.edge / 2) * b, OY - LAT.row * b];
	const cen0 = (t: Tri): [number, number] => {
		const c = corners(t).map(([a, b]) => vxy0(a, b));
		return [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3];
	};
	const hidden = (x: number, y: number) => !!G.corner && x > G.corner.x - 8 && y < G.corner.y1;
	const visible = (a: number, b: number) => {
		const [x, y] = vxy0(a, b);
		// a note can be shown and touched one edge inside the lattice's ends: its letter must stay on the paper
		return b >= -2 && b <= 2 && x >= G.lat.x0 + LAT.edge && x <= G.lat.x1 - LAT.edge && !hidden(x, y);
	};
	/** where the lattice has a corner of a triangle: out to its ends */
	const drawn = (a: number, b: number) => {
		const [x, y] = vxy0(a, b);
		return b >= -2 && b <= 2 && x >= G.lat.x0 && x <= G.lat.x1 && !hidden(x, y);
	};
	const vertsOfRow = (b: number) => {
		const out: number[] = [];
		for (let a = -20; a <= 20; a++) if (visible(a, b)) out.push(a);
		return out;
	};
	/** a note may be fenced where the core allows it and its loop stays on this paper */
	const fenceable = (a: number, b: number) => {
		const [x] = vxy0(a, b);
		return onPaper(a, b) && x >= G.lat.hub0 && x <= G.lat.hub1;
	};
	// ---- the edge (U28): the lattice repeats. A twin of a note is the same note with the same voice (same lattice
	// class) elsewhere on the plane: in seven-note scales two rows up or down at the same x, in Chromatic three rows and
	// 1 1/2 edges aside. A loop moved by a twin's vector plays exactly the same notes.
	const twinCache = new Map<Tuning, Vx[]>();
	function twinVecs(tu: Tuning): Vx[] {
		let out = twinCache.get(tu);
		if (out) return out;
		out = [];
		for (let db = 1; db <= 4; db++)
			for (let da = -8; da <= 8; da++) {
				if (mod(da - db, 3) !== 0) continue;
				let ok = true;
				for (let a = -2; a <= 2 && ok; a++) for (let b = -2; b <= 2 && ok; b++) if (noteAt(a, b, 0, tu) !== noteAt(a + da, b + db, 0, tu)) ok = false;
				if (ok && Math.abs(LAT.edge * da + (LAT.edge / 2) * db) <= 96) out.push([da, db]);
			}
		out.sort((p, q) => p[1] - q[1]);
		twinCache.set(tu, out);
		return out;
	}
	/** the nearest twin of a note that can be fenced, or null. A click, a stroke or a move past the lattice's top or
	 * bottom lands there: the loop is always whole on the paper */
	function twinOf(tu: Tuning, a: number, b: number, ok: (a: number, b: number) => boolean = fenceable): Vx | null {
		let best: Vx | null = null;
		let bd = Infinity;
		for (const [da, db] of twinVecs(tu))
			for (const k of [-2, -1, 1, 2]) {
				const p: Vx = [a + k * da, b + k * db];
				if (!ok(p[0], p[1])) continue;
				const [x0, y0] = vxy0(a, b);
				const [x1, y1] = vxy0(p[0], p[1]);
				const d = (x1 - x0) ** 2 + (y1 - y0) ** 2;
				if (d < bd) {
					bd = d;
					best = p;
				}
			}
		return best;
	}
	const name = (midi: number) => pcName(mod(midi, 12)) + (Math.floor(midi / 12) - 2);
	const def = (v: V, id: string) => (v as unknown as { defs: Record<string, ParamDef> }).defs[id];
	const keyName = (v: V) => `${pcName(v.host.root)} ${v.p.notes > 0.5 ? "Chromatic" : (SHORT[v.host.scaleName] ?? v.host.scaleName)}`;

	// ---- what sounds --------------------------------------------------------------------------------------------------
	interface Now {
		li: number;
		ev: Ev | null;
		next: Ev;
		/** tick in the layer's cycle, -1 while stopped (or when the clock does not move the loop) */
		k: number;
		cycle: number;
	}
	function nowOf(v: V, li: number): Now | null {
		const c = v.c;
		const L = c.layers[li];
		if (!L || L.to <= L.from) return null;
		const E = L.to - L.from;
		const first = { li, ev: null, next: c.events[L.from], k: -1, cycle: 0 };
		if (L.ghost || v.step < 0) return first;
		if (c.keys.mode === 2) {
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

	/** the rounds of a layer: start, end of the walk, end, in ticks of its cycle */
	interface Round {
		part: number;
		r0: number;
		walk: number;
		r1: number;
	}
	function roundsOf(c: Compiled, L: Layer): Round[] {
		const out: Round[] = [];
		for (const part of L.parts) {
			const strike = c.events.find((e) => e.part === part && e.strike);
			if (!strike) continue;
			const q = c.parts[part];
			out.push({ part, r0: strike.from, walk: strike.from + q.walk * c.U, r1: strike.from + q.len * c.U });
		}
		return out.sort((a, b) => a.r0 - b.r0);
	}
	const roundAt = (rs: Round[], cu: number) => rs.find((r) => cu >= r.r0 && cu < r.r1) ?? rs[0];

	/** the layer and the window on show */
	interface Shown {
		part: number;
		li: number;
		/** the layer plays and the clock moves it: it has a now line */
		runs: boolean;
		/** the window's first tick, counted on from the layer's cycle (may be negative or beyond one cycle) */
		start: number;
		following: boolean;
		rounds: Round[];
	}
	function shownOf(v: V, nows: (Now | null)[]): Shown | null {
		const c = v.c;
		const ok = (i: number | null) => i !== null && i >= 0 && i < c.parts.length && c.parts[i].ring.length > 0 && layerOfPart(c, i) >= 0;
		let li: number;
		if (ok(v.ui.look)) li = layerOfPart(c, v.ui.look!);
		else {
			const L0 = c.layers.findIndex((L) => !L.ghost);
			if (L0 < 0 && !c.layers.length) return null;
			li = L0 < 0 ? 0 : c.together && c.keys.part >= 0 ? layerOfPart(c, c.keys.part) : L0;
		}
		const L = c.layers[li];
		const n = nows[li];
		const rounds = roundsOf(c, L);
		if (!rounds.length) return null;
		const runs = !L.ghost && !!n && n.k >= 0;
		const following = v.ui.follow || L.size <= WIN;
		let start = 0;
		if (L.size > WIN) {
			if (!v.ui.follow) start = mod(v.ui.off, L.size);
			else if (runs) start = Math.floor(n!.k / PAGE) * PAGE;
		}
		// the loop on show: the chosen one, else the one that plays, else the one at the window's start
		const part = ok(v.ui.look) ? v.ui.look! : runs && n!.ev && following ? n!.ev.part : roundAt(rounds, mod(start, L.size)).part;
		return { part, li, runs, start, following, rounds };
	}

	/** the notes that come next and are new. One cue, on the lattice: a frame round the one note, or the outline of the chord when several start */
	interface Next {
		voice: number;
		vx: Vx;
		midi: number;
		ev: number;
		tri: Tri;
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
		return who.filter((w) => isOn(v.p, w) && (w === nx.voice || !now.ev || now.ev.midi[w] !== nx.midi[w])).map((w) => ({ voice: w, vx: vxs[w], midi: nx.midi[w], ev: i, tri: q.ring[nx.tri] }));
	}

	// ---- the lattice ----------------------------------------------------------------------------------------------------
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

	/** The lattice begins and ends on a row of notes, and its lines end exactly on its left and right end (the lanes'
	 * edges). A slanted line is drawn only between two corners inside those ends; a row runs from end to end, so a row
	 * whose last note stands half an edge inside ends with half an edge. Both sides are mirror images. The rows are
	 * rectangles on whole pixel rows; the slanted lines are strokes. */
	function drawLattice(k: Kit): void {
		const t = k.t;
		const g = k.g;
		const hair = k.mix(t.paper, t.ink, t.dark ? 0.13 : 0.08);
		const rows: number[] = [];
		g.beginPath();
		for (const b of ROWS) {
			const as: number[] = [];
			for (let a = -24; a <= 24; a++) if (drawn(a, b)) as.push(a);
			if (!as.length) continue;
			// runs of neighbours: a corner block (C) may cut a row in two. A run that reaches the lattice's end runs to it
			let a0 = as[0];
			for (let i = 1; i <= as.length; i++)
				if (i === as.length || as[i] !== as[i - 1] + 1) {
					let x0 = vxy0(a0, b)[0];
					let x1 = vxy0(as[i - 1], b)[0];
					if (x0 - G.lat.x0 < LAT.edge) x0 = G.lat.x0;
					if (G.lat.x1 - x1 < LAT.edge && !hidden(G.lat.x1, vxy0(0, b)[1])) x1 = G.lat.x1;
					if (x1 > x0) rows.push(x0, LAT.oy - LAT.row * b, x1 - x0, 1);
					a0 = as[i];
				}
			for (const a of as)
				for (const da of [0, 1]) {
					if (!drawn(a + da, b - 1)) continue;
					const [x, y] = vxy0(a, b);
					const [x1, y1] = vxy0(a + da, b - 1);
					g.moveTo(x, y);
					g.lineTo(x1, y1);
				}
		}
		g.strokeStyle = hair;
		g.lineWidth = 1;
		g.stroke();
		k.rects(rows, hair);
	}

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
		// the chord under the pointer (or the start in the hand) is a little darker: it can be clicked or dragged
		const tint = press.mode === "start" ? c.parts[press.part]?.ring[0] : !press.mode && hover.t && (hover.part ?? -1) >= 0 ? hover.t : null;
		if (tint && !sounding.some((x) => sameTri(x, tint))) {
			triPath(k, [tint]);
			k.g.fillStyle = k.mix(t.paper, t.ink, t.dark ? 0.22 : 0.2);
			k.g.fill();
		}
		for (const tri of sounding) {
			triPath(k, [tri]);
			k.g.fillStyle = t.ink;
			k.g.fill();
			k.g.strokeStyle = t.ink;
			k.g.lineWidth = 1;
			k.g.stroke();
		}
		// the start: a 2-px line across the band where the round begins, the loop's number in its first chord
		const startMark = (prev: Tri, first: Tri, col: string, label: string, solid: boolean, held: boolean) => {
			const [p0, p1] = sharedEdge(prev, first).map(([a, b]) => vxy0(a, b));
			if (!p0 || !p1) return;
			const flat = Math.abs(p0[1] - p1[1]) < 0.1;
			k.g.beginPath();
			k.g.moveTo(p0[0], p0[1] + (flat ? 0.5 : 0));
			k.g.lineTo(p1[0], p1[1] + (flat ? 0.5 : 0));
			k.g.strokeStyle = col;
			k.g.lineWidth = held ? 4 : 2;
			k.g.stroke();
			if (!label) return;
			const [x, y] = cen0(first);
			k.text(label, x, y + 3.5, solid ? t.paper : col, "center");
		};
		const hp = hover.t && hover.part !== undefined && hover.part >= 0 && !press.mode ? hover.part : -1;
		for (let i = 0; i < c.parts.length; i++) {
			const q = c.parts[i];
			if (!q.ring.length) continue;
			const first = q.ring[0];
			const mark = isPlaying(c, i) && !q.mute ? t.ink : k.mix(t.paper, t.ink, 0.45);
			const solid = sounding.some((s) => sameTri(s, first));
			const onStart = hp === i && sameTri(hover.t!, q.ring[0]);
			startMark(q.ring[q.ring.length - 1], first, mark, q.keys ? "" : LETTERS[i], solid, onStart || (press.mode === "start" && press.part === i));
			// hover on another chord of the loop: where the round would start after a click, in grey (U27)
			if (hp === i && !onStart && !q.keys) {
				const j = q.ring.findIndex((x) => sameTri(x, hover.t!));
				if (j > 0) startMark(q.ring[j - 1], q.ring[j], k.mix(t.paper, t.ink, t.dark ? 0.62 : 0.55), LETTERS[i], sounding.some((s) => sameTri(s, q.ring[j])), false);
			}
		}
	}

	function ghostHubs(v: V): Vx[] {
		// U28: the pointer on a note that cannot be fenced where it is shows where its loop will land
		if (!press.mode && hover.v && partOf(v.s, hover.v[0], hover.v[1]) < 0 && !fenceable(hover.v[0], hover.v[1])) {
			const tw = twinOf(v.c.tu, hover.v[0], hover.v[1]);
			return tw ? [tw] : [];
		}
		if (press.mode !== "move" || (!press.da && !press.db)) return [];
		return v.s.parts[press.part].hubs.map(([a, b]) => [a + press.da, b + press.db] as Vx);
	}
	function drawGhost(k: Kit, v: V): void {
		const hubs = ghostHubs(v);
		if (!hubs.length) return;
		const ring = ringOf(clusters(hubs)[0], v.p.turn < 0.5, null);
		triPath(k, ring);
		k.g.fillStyle = k.mix(k.t.paper, k.t.ink, k.t.dark ? 0.16 : 0.1);
		k.g.fill();
		k.g.strokeStyle = k.mix(k.t.paper, k.t.ink, k.t.dark ? 0.26 : 0.2);
		k.g.lineWidth = 1;
		k.g.stroke();
		// a dotted hairline from the note under the pointer to the note that will be fenced
		if (!press.mode && hover.v && hubs.length === 1 && !fenceable(hover.v[0], hover.v[1])) {
			const [x0, y0] = vxy0(hover.v[0], hover.v[1]);
			const [x1, y1] = vxy0(hubs[0][0], hubs[0][1]);
			const n = Math.hypot(x1 - x0, y1 - y0);
			const dots: number[] = [];
			for (let d = 9; d < n - 9; d += 3) dots.push(Math.round(x0 + ((x1 - x0) * d) / n), Math.round(y0 - 0.5 + ((y1 - y0) * d) / n), 1, 1);
			k.rects(dots, k.mix(k.t.paper, k.t.ink, 0.6));
		}
	}

	function drawNotes(k: Kit, v: V, nows: (Now | null)[], next: Next[]): void {
		const t = k.t;
		const c = v.c;
		const root = v.host.root;
		const grey = k.mix(t.paper, t.ink, t.dark ? 0.45 : 0.4);
		const dot = k.mix(t.paper, t.ink, t.dark ? 0.24 : 0.18);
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
		const chord = new Map<string, number>();
		for (const n of nows) {
			if (!n?.ev || c.parts[n.ev.part].mute || (n.k < 0 && c.keys.mode !== 2)) continue;
			const q = c.parts[n.ev.part];
			for (const [a, b] of corners(q.ring[n.ev.tri])) chord.set(vkey(a, b), voiceOf(a, b, q.o, c.tu));
		}
		// next: one note = a frame round it; several (a strike) = the chord's outline, drawn below
		const nextAt = new Map((next.length === 1 ? next : []).map((n) => [vkey(n.vx[0], n.vx[1]), n]));
		const nextCorner = new Set(next.length > 1 ? corners(next[0].tri).map(([a, b]) => vkey(a, b)) : []);
		if (next.length > 1) {
			triPath(k, [next[0].tri]);
			k.g.strokeStyle = t.ink;
			k.g.lineWidth = 1;
			k.g.stroke();
		}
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
					dots.push(x - 1, LAT.oy - LAT.row * b - 1, 2, 3);
					continue;
				}
				const s = pcName(noteAt(a, b, root, c.tu));
				const tw = k.measure(s);
				const r = Math.max(6, tw / 2 + 1.5);
				if (nx) {
					// next: a square frame round the note's letter, the only next cue on the face
					const w = Math.ceil(tw) + 6;
					const x0 = Math.round(x - w / 2);
					k.rect(x0, y - 7.5, w, 15, t.paper);
					k.frame(x0, y - 7.5, w, 15, t.ink);
					k.text(s, x, y + 3.5, kh ? t.accent : t.ink, "center");
					continue;
				}
				// a note of a chord that sounds: an inverted chip, joined to the solid triangle; grey when its voice is off
				const mute = on && !isOn(v.p, chord.get(key)!);
				if (on) k.circle(x, y, r + 1, mute ? k.mix(t.paper, t.ink, 0.4) : t.ink);
				else k.circle(x, y, r, t.paper);
				// one size, one weight: fenced notes in ink, the loop's other notes grey
				const ink = on ? t.paper : kh ? t.accent : hub || nextCorner.has(key) || (hov && !fenceable(a, b)) ? t.ink : near.has(key) ? grey : dot;
				k.text(s, x, y + 3.5, ink, "center");
				if (hov) {
					const w = Math.ceil(tw);
					k.rect(Math.round(x - w / 2), y + 5.5, w, 1, t.ink);
				}
			}
		k.rects(dots, dot);
	}

	/** top left of the paper: the chord that sounds; in orange, what held keys do (not the normal plan) */
	/** What sounds or what the keys do, in a few words: the chord's name, or "Keys ..." while keys change the plan (orange).
	 * It stands in the ruler's row, right-aligned before Follow: on the grid, on the paper, and over no note. */
	function statusOf(v: V, sh: Shown | null, nows: (Now | null)[]): { s: string; orange: boolean } | null {
		const c = v.c;
		let s = "";
		let orange = false;
		if (c.keys.mode === 2) {
			s = "Keys step";
			orange = true;
		} else if (c.keys.part >= 0) {
			const held = c.parts[c.keys.part].hubs.map(([a, b]) => pcName(noteAt(a, b, v.host.root, c.tu))).join(" ");
			// the fenced notes are orange on the lattice: that is the one orange mark
			s = `Keys fence ${held}`;
		} else if (c.keys.mode === 1 && c.keys.active) {
			s = `Keys move ${pcName(c.keys.ref)} to ${pcName(c.keys.key)}`;
			orange = true;
		} else if (sh) {
			const n = nows[sh.li];
			if (n?.ev && n.k >= 0 && !c.parts[n.ev.part].mute) s = chordName(c.parts[n.ev.part].ring[n.ev.tri], v.host.root, c.tu);
		}
		return s ? { s, orange } : null;
	}

	// ---- time: navigator, ruler, lanes ----------------------------------------------------------------------------------
	/** the slider in the hand: where in the window's line it was taken (px); null = not held */
	let navGrab: number | null = null;
	let navSeen: { x0: number; sc: number; grab: boolean; hover: boolean } | null = null;
	const maxOff = (size: number) => (size <= WIN ? 0 : Math.ceil((size - WIN) / BEAT) * BEAT);
	function setOff(v: V, sh: Shown, off: number): void {
		const L = v.c.layers[sh.li];
		v.ui.follow = false;
		v.ui.off = Math.max(0, Math.min(maxOff(L.size), Math.round(off)));
		if (!v.c.together && v.ui.look !== null) v.ui.look = null;
		v.redraw();
	}

	/** The overview: a hint line in the first 2 px of the ruler's row, the whole form at one glance. Lower pixel row: a
	 * stroke per round's walk (a muted loop: dashes), a gap for its rest; light, the round that plays a little darker.
	 * Upper pixel row: one line over the part the lanes show, so the hint is 2 px thick there. Two px stay clear between
	 * it and the ruler's text. No now mark: the lanes' line is the only one. A form that fits the lanes is drawn at the
	 * lanes' own scale, stroke over round, and has no window line. It sits back; the lanes and the lattice lead. */
	function drawNavigator(k: Kit, v: V, sh: Shown, now: Now | null, nowU: number, x1: number, fx: number): void {
		const t = k.t;
		const c = v.c;
		const L = c.layers[sh.li];
		const y = NAV.y + 1;
		// x1: the line ends where the ruler's labels end, 8 px before the chord's name and Follow (a flat sign is taller than a capital)
		const fits = L.size <= WIN;
		const sc = fits ? 1 : (x1 - LX) / L.size;
		const fill: number[][] = [[], []];
		const block = (xa: number, xb: number, tone: number, muted: boolean) => {
			const a = Math.max(LX, xa);
			const b = Math.min(x1, xb);
			if (b - a < 3) return;
			if (!muted) fill[tone].push(a, y, b - a, 1);
			else for (let x = a; x + 2 <= b; x += 4) fill[tone].push(x, y, 2, 1);
		};
		const nk = sh.runs && now && !L.ghost ? mod(now.k, L.size) : -1;
		for (const r of sh.rounds) {
			const end = Math.min(r.walk, r.r1 - Math.ceil(NAV.gap / sc));
			const muted = !!c.parts[r.part].mute;
			if (fits) {
				for (let m = Math.floor((sh.start - L.size) / L.size); m * L.size < sh.start + WIN; m++) {
					const on = nowU >= r.r0 + m * L.size && nowU < r.r1 + m * L.size;
					block(LX + r.r0 + m * L.size - sh.start, LX + end + m * L.size - sh.start, on ? 1 : 0, muted);
				}
				continue;
			}
			block(LX + Math.round(r.r0 * sc), LX + Math.round(end * sc), nk >= r.r0 && nk < r.r1 ? 1 : 0, muted);
		}
		k.rects(fill[0], k.mix(t.paper, t.ink, t.dark ? 0.3 : 0.22));
		k.rects(fill[1], k.mix(t.paper, t.ink, t.dark ? 0.7 : 0.6));
		// The slider: the whole row of the ruler is its track. A click beside the window's line jumps there (the window is
		// centred under the pointer), a drag moves the window; a press on the line itself takes it where it is.
		const s0 = mod(sh.start, L.size);
		const hx = LX + Math.round(s0 * sc); // the window's line starts here
		const hw = Math.round(WIN * sc);
		const to = (x: number) => setOff(v, sh, Math.round((x - LX) / sc / BEAT) * BEAT);
		const z = k.zone({
			id: "navigator", x: LX, y: NAV.y, w: fx - LX, h: M, title: "Form",
			text: fits
				? "The whole form fits the lanes: the thin line shows its rounds, and there is nothing to move."
				: "The thin line is the whole form: a stroke for each loop's round, a gap for its rest, darker for the round that plays. The second line is the part the lanes show. Click anywhere in this row to jump there, drag to move; Follow brings the lanes back to the song.",
			move: unhover,
			down: (e) => {
				if (fits) return;
				const onLine = e.x >= hx && e.x < hx + hw;
				navGrab = onLine ? e.x - hx : hw / 2;
				if (!onLine) to(e.x - navGrab);
				v.redraw();
			},
			drag: (e) => {
				if (navGrab !== null) to(e.x - navGrab);
			},
			up: () => {
				navGrab = null;
				v.redraw();
			},
		});
		const live = !fits && (z.hover || navGrab !== null);
		navSeen = { x0: LX, sc, grab: navGrab !== null, hover: z.hover };
		if (fits) return;
		// the window: one line; under the pointer or in the hand, a frame 4 px high. Across the end of the form it is
		// drawn in two parts. While the settings are open the upper pixel row stays free: the sheet ends there.
		const top = v.ui.menu ? NAV.y + 1 : NAV.y;
		const spans = s0 + WIN <= L.size ? [[s0, s0 + WIN]] : [[s0, L.size], [0, s0 + WIN - L.size]];
		const win: number[] = [];
		for (const [w0, w1] of spans) {
			const a = LX + Math.round(w0 * sc);
			const b = Math.min(x1, LX + Math.round(w1 * sc));
			if (b - a < 4) continue;
			if (live) k.frame(a, top, b - a, NAV.y + 4 - top, t.ink);
			else if (!v.ui.menu) win.push(a, NAV.y, b - a, 1);
		}
		k.rects(win, k.mix(t.paper, t.ink, t.dark ? 0.55 : 0.45));
	}

	/** the ruler: Live's bars and beats at the lanes' scale, the loop that starts, the rest, and Follow */
	function drawRuler(k: Kit, v: V, sh: Shown, now: Now | null, songBase: number, nows: (Now | null)[]): { fx: number; lim: number } {
		const t = k.t;
		const c = v.c;
		const L = c.layers[sh.li];
		const y = rowY(RULER);
		const numCol = k.mix(t.paper, t.ink, t.dark ? 0.55 : 0.5);
		// Follow: a chip at the right end; inverted = the lanes follow the song
		const fw = Math.ceil(k.measure("Follow")) + 2 * CHIP.pad;
		const fx = LX + WIN - fw; // its block ends on the lanes' right edge
		const on = v.ui.follow;
		const fz = k.zone({
			id: "follow", x: fx, y, w: fw, h: M, title: "Follow",
			text: on ? "The lanes follow the song: they turn the page when the now line leaves it. Click or drag in the ruler's row to stay on one part." : "The lanes stay where you put them. Click: follow the song again.",
			move: unhover,
			down: () => {
				v.ui.follow = !v.ui.follow;
				if (v.ui.follow && !c.together) v.ui.look = null;
				if (!v.ui.follow) v.ui.off = Math.max(0, Math.min(maxOff(L.size), Math.floor(mod(sh.start, L.size) / BEAT) * BEAT));
				v.redraw();
			},
		});
		// ticks: a bar is a line through ruler and lanes, a beat 4 px, a 1/16 2 px
		const ticks: number[][] = [[], []];
		const labels: { x: number; s: string; col: string; id: string }[] = [];
		// the chord's name (or what the keys do) stands before Follow; the ruler's labels end before it
		const st = statusOf(v, sh, nows);
		const sr = Math.floor((fx - 2 * Q) / Q) * Q;
		const sw = st ? Math.ceil(k.measure(st.s) / Q) * Q : 0;
		if (st) put(k, st.s, sr - sw, y, sw, "right", st.orange ? t.accent : t.ink, { id: "status" });
		const lim = st ? sr - sw - 2 * Q : fx - 2 * Q;
		const first = roundAt(sh.rounds, mod(sh.start, L.size));
		const multi = c.parts.filter((q) => q.ring.length && !q.keys).length > 1;
		const loopName = (part: number) => (c.parts[part].keys ? "Keys" : `Loop ${LETTERS[part]}`);
		if (multi && mod(sh.start, L.size) !== first.r0) labels.push({ x: LX + 3, s: loopName(first.part), col: t.ink, id: "ruler-loop" });
		for (let u = sh.start; u < sh.start + WIN; u++) {
			const x = LX + (u - sh.start);
			const g = songBase + u;
			const cu = mod(u, L.size);
			const rd = sh.rounds.find((r) => r.r0 === cu);
			const bar = mod(g, BARW) === 0;
			if (bar || rd) ticks[1].push(x, y + 4, 1, 12);
			else if (mod(g, BEAT) === 0) ticks[0].push(x, y + 12, 1, 4);
			else if (mod(g, 12) === 0) ticks[0].push(x, y + 14, 1, 2);
			let lx = x + 3;
			if (bar) {
				// (a bar before the song's start has no number)
				const s = g >= 0 ? String(Math.floor(g / BARW) + 1) : "";
				if (s) labels.push({ x: lx, s, col: numCol, id: "ruler-bar" });
				if (s) lx += Math.ceil(k.measure(s)) + 6;
			}
			if (rd && multi) labels.push({ x: lx, s: loopName(rd.part), col: c.parts[rd.part].mute ? numCol : t.ink, id: "ruler-loop" });
			const wk = sh.rounds.find((r) => r.walk === cu && r.walk < r.r1);
			if (wk && wk.r1 - wk.walk >= 36) labels.push({ x: lx, s: "rest", col: numCol, id: "ruler-rest" });
		}
		k.rects(ticks[0], k.mix(t.paper, t.ink, t.dark ? 0.4 : 0.3));
		k.rects(ticks[1], k.mix(t.paper, t.ink, 0.5));
		// labels, left to right; one that would touch the one before it, or Follow, is left out
		let end = -Infinity;
		for (const l of labels.sort((a, b) => a.x - b.x)) {
			const tw = Math.ceil(k.measure(l.s));
			if (l.x < end + 6 || l.x + tw > lim) continue;
			put(k, l.s, l.x, y, tw, "left", l.col, { kind: "free", id: l.id });
			end = l.x + tw;
		}
		if (on) k.rect(fx, y + CHIP.dy, fw, CHIP.h, t.ink);
		put(k, "Follow", fx, y, fw, "center", on ? t.paper : t.label, { kind: "chip", id: "follow" });
		if (fz.hover) k.rect(fx + CHIP.pad, baseY(RULER) + 2, fw - 2 * CHIP.pad, 1, on ? t.paper : t.label);
		return { fx, lim };
	}

	function drawLanes(k: Kit, v: V, nows: (Now | null)[], sh: Shown | null): void {
		const t = k.t;
		const c = v.c;
		hits = [];
		unit = c.U;
		const lineCol = (w: number) => k.mix(t.paper, t.ink, (t.dark ? [0.15, 0.28, 0.5] : [0.1, 0.2, 0.5])[w]);
		if (!sh) {
			// no loop yet: an empty ruler of three bars
			const lines: number[] = [];
			for (let x = 0; x < WIN; x += BARW) lines.push(LX + x, rowY(RULER) + 4, 1, 12 + 3 * M);
			k.rects(lines, lineCol(1));
			return;
		}
		const now = nows[sh.li];
		const L = c.layers[sh.li];
		const S = sh.start;
		// Live's time of the window: the round on show is the current one, or the next one when the song has passed it
		// (if now is on show in a later repetition of the cycle, the bars before it are those of the cycle before)
		let songBase = 0;
		if (sh.runs) {
			let m = 0;
			while (m < 64 && now!.k + m * L.size < S) m++;
			songBase = (now!.cycle - (now!.k + m * L.size < S + WIN ? m : 0)) * L.size;
		}
		const { fx, lim } = drawRuler(k, v, sh, now, songBase, nows);
		let nowU = -1;
		if (sh.runs) for (let m = Math.floor((S - L.size) / L.size); m <= Math.floor((S + WIN) / L.size) + 1 && nowU < 0; m++) if (now!.k + m * L.size >= S && now!.k + m * L.size < S + WIN) nowU = now!.k + m * L.size;
		drawNavigator(k, v, sh, now, nowU, lim, fx);
		const xOf = (u: number) => LX + (u - S);
		// grid in the lanes: beats light, bars stronger, a round's start darkest. Steps are not drawn: every note shows its own start.
		const lines: number[][] = [[], [], []];
		for (let u = S; u < S + WIN; u++) {
			const g = songBase + u;
			const cu = mod(u, L.size);
			const w = sh.rounds.some((r) => r.r0 === cu) ? 2 : mod(g, BARW) === 0 ? 1 : mod(g, BEAT) === 0 ? 0 : -1;
			if (w >= 0) lines[w].push(xOf(u), SY, 1, 3 * M);
		}
		for (let w = 0; w < 3; w++) k.rects(lines[w], lineCol(w));
		// Shift held while a note is dragged in time: the 1/32 grid (half a step at this Speed), and only then.
		// Under 4 px a grid would be a grey field (Speed ×4): it is left out.
		if (fine && press.mode === "time" && unit / 2 >= 4) {
			const half = unit / 2;
			const fl: number[] = [];
			for (let u = Math.ceil(S / half) * half; u < S + WIN; u += half) if (mod(songBase + u, BEAT) !== 0) fl.push(xOf(u), SY, 1, 3 * M);
			k.rects(fl, lineCol(0));
		}
		// notes: every repetition of the cycle that reaches into the window
		const ink: number[][] = [[], [], [], [], [], []];
		const marks: number[] = [];
		const accentOf = (i: number, voice: number) => !!stepOfNote(c, v.s, i, voice).step.a;
		const m0 = Math.floor((S - BARW) / L.size);
		const m1 = Math.floor((S + WIN) / L.size);
		interface Seen {
			u0: number;
			u1: number;
			n: Layer["notes"][number];
		}
		const seen: Seen[] = [];
		for (let m = m0; m <= m1; m++)
			for (const n of L.notes) {
				const u0 = n.at + m * L.size;
				const u1 = u0 + n.len;
				if (u1 > S && u0 < S + WIN) seen.push({ u0, u1, n });
			}
		const starts: number[][] = [[], [], []];
		for (const s of seen) if (s.u0 >= S) starts[s.n.voice].push(xOf(s.u0));
		for (const s of starts) s.sort((a, b) => a - b);
		for (const { u0, u1, n } of seen) {
			const [i, kk] = n.x;
			const accent = accentOf(i, n.voice);
			const x0 = xOf(Math.max(S, u0));
			const nextX = starts[n.voice].find((x) => x > x0) ?? Infinity;
			const x1 = Math.max(x0 + 2, Math.min(nextX - 1, xOf(Math.min(S + WIN, u1)) - 1));
			const y = laneY(n.voice);
			const box = ink[n.voice + (n.muted || L.ghost ? 3 : 0)];
			box.push(x0, y + BAR.y - (accent ? BAR.accent : 0), x1 - x0, BAR.h + (accent ? BAR.accent : 0));
			// the start: a 1-px tick up to an accent's height, so a long bar still shows where its note begins
			if (u0 >= S && !accent) box.push(x0, y + BAR.y - BAR.accent, 1, BAR.accent);
			const e = c.events[i];
			const firstOf = seen.find((o) => o.n.voice === n.voice && o.n.x[0] === i && o.n.x[1] === 0 && o.u0 <= u0 && u0 - o.u0 < L.size);
			hits.push({ x0, x1, y, ev: i, voice: n.voice, k: kk, xs: xOf(firstOf ? firstOf.u0 : u0) });
			// a note moved by hand: an orange edge at its start (not the normal plan)
			if (kk === 0 && e.d !== 0 && n.voice === e.voice && u0 >= S) marks.push(x0, y + 1, 1, 14);
		}
		for (let i = 0; i < 3; i++) k.rects(ink[i], isOn(v.p, i) ? t.ink : k.mix(t.paper, t.ink, 0.35));
		for (let i = 3; i < 6; i++) k.rects(ink[i], k.mix(t.paper, t.ink, t.dark ? 0.32 : 0.28));
		k.rects(marks, t.accent);
		if (laneHover) for (const h of hits) if (h.ev === laneHover.ev && h.voice === laneHover.voice) k.rect(h.x0, h.y + 13, h.x1 - h.x0, 1, t.ink);
		// now: one line through ruler and lanes. What comes next is marked on the lattice only.
		if (nowU >= 0) k.rect(xOf(nowU), rowY(RULER) + 4, 1, 12 + 3 * M, t.ink);
		v.ui.seen = { part: sh.part, start: S, win: WIN, size: L.size, follow: sh.following, now: nowU, fine: fine && press.mode === "time" && unit / 2 >= 4, nav: navSeen ?? undefined };
	}

	// ---- rows -------------------------------------------------------------------------------------------------------------
	interface RowOpt {
		id: string;
		x: number;
		y: number;
		w: number;
		label: string;
		value: string;
		title: string;
		text: string;
		get: () => number;
		set: (n: number) => void;
		reset?: number;
		px?: number;
		click?: () => void;
		/** colours: label, value */
		lc?: string;
		vc?: string;
		/** the value as a chip (on, or held): the block's colour */
		chip?: string;
		chipFg?: string;
	}
	/** one label and one value: the label on the left edge, the value on the right edge; the whole row is one control */
	function row(k: Kit, o: RowOpt): void {
		const t = k.t;
		let moved = false;
		const st = k.zone({
			id: o.id, x: o.x, y: o.y, w: o.w, h: M, title: o.title, text: o.text,
			move: unhover,
			down: () => {
				acc = o.get();
				moved = false;
			},
			drag: (e) => {
				acc -= e.dy / (o.px ?? 12) / (e.shift || e.cmd ? 4 : 1);
				if (Math.round(acc) !== o.get()) moved = true;
				o.set(Math.round(acc));
			},
			up: () => {
				if (!moved && o.click) o.click();
			},
			dbl: () => o.reset !== undefined && o.set(o.reset),
		});
		if (o.label) put(k, o.label, o.x, o.y, o.w, "left", o.lc ?? t.label, { id: o.id + ":label" });
		const tw = Math.ceil(k.measure(o.value));
		if (o.chip) {
			const cw = tw + 2 * CHIP.pad;
			k.rect(o.x + o.w - cw, o.y + CHIP.dy, cw, CHIP.h, o.chip);
			put(k, o.value, o.x + o.w - cw, o.y, cw, "center", o.chipFg ?? t.selFg, { kind: "chip", id: o.id });
		} else put(k, o.value, o.x, o.y, o.w, "right", o.vc ?? t.text, { id: o.id });
		if (st.hover || st.active) k.rect(o.x + o.w - tw - (o.chip ? CHIP.pad : 0), o.y + 13, tw, 1, o.chip ? (o.chipFg ?? t.selFg) : (o.vc ?? t.text));
	}
	/** a parameter as a row; click: the next value, drag: through the values, double-click: default */
	function prow(k: Kit, v: V, id: string, x: number, y: number, w: number, more: Partial<RowOpt> = {}): void {
		const d = def(v, id);
		const n = d.labels ? d.labels.length : 0;
		row(k, {
			id, x, y, w, label: d.name, value: pText(d, v.p[id]).replace(/(\d)%/, "$1 %"), title: d.long ?? d.name, text: d.info, px: 12,
			get: () => Math.round(v.p[id]), set: (z) => v.set(id, z), reset: d.def,
			click: n ? () => v.set(id, (Math.round(v.p[id]) + 1) % n) : undefined,
			...more,
		});
	}
	function holdRow(k: Kit, v: V, sh: Shown | null, x: number, y: number, w: number, lcd = false): void {
		const t = k.t;
		const c = v.c;
		const hl = v.s.hold;
		const target = sh && !c.parts[sh.part].keys ? sh.part : -1;
		row(k, {
			id: "hold", x, y, w, label: "Hold", value: hl >= 0 ? LETTERS[hl] : "Off", title: "Hold",
			text: hl >= 0 ? `Loop ${LETTERS[hl]} is held: only it plays, again and again. Click: ${target >= 0 && target !== hl ? `hold loop ${LETTERS[target]} instead` : "let go, the form plays on"}.` : "Click: only the loop on show plays, again and again, until you click again.",
			get: () => 0, set: () => {},
			click: () => {
				if (target < 0 && hl < 0) return;
				v.edit((s) => void (s.hold = hl === target || target < 0 ? -1 : target));
			},
			chip: hl >= 0 ? t.accent : undefined, chipFg: t.paper,
			lc: lcd ? LCD.title : undefined, vc: lcd ? LCD.word : undefined,
		});
	}
	function playRow(k: Kit, v: V, sh: Shown | null, id: string, x: number, y: number, w: number, lcd = false): void {
		const t = k.t;
		// on the sheet a plain value has the value tone; the display colour is for the chosen word of a list
		const tones = lcd ? { lc: LCD.title, vc: LCD.word } : {};
		if (id === "hold") return holdRow(k, v, sh, x, y, w, lcd);
		if (id === "one") {
			// a latch: On is an inverted chip
			const on = v.p.one > 0.5;
			return prow(k, v, id, x, y, w, { ...tones, chip: on ? (lcd ? LCD.word : t.sel) : undefined, chipFg: lcd ? LCD.bg : t.selFg });
		}
		if (id === "accent") {
			const d = def(v, id);
			return row(k, {
				id, x, y, w, label: d.name, value: pText(d, v.p[id]), title: d.long ?? d.name, text: d.info + " Drag up or down; double-click: back.",
				get: () => Math.round(v.p[id] * 20), set: (z) => v.set(id, Math.max(0, Math.min(20, z)) / 20), reset: Math.round(d.def * 20), px: 6, ...tones,
			});
		}
		prow(k, v, id, x, y, w, tones);
	}

	function drawForm(k: Kit, v: V, nows: (Now | null)[], sh: Shown | null): void {
		const t = k.t;
		const c = v.c;
		const w = 28;
		for (let i = 0; i < 4; i++) {
			const x = G.form.x + i * w;
			const has = i < v.s.parts.length && c.parts[i].ring.length > 0;
			const isHeld = v.s.hold === i;
			// held by hand: one orange mark, the Hold row; a face without one (C) marks the Form cell
			const held = isHeld && !G.rows.includes("hold");
			const muted = has && !!v.s.parts[i].mute;
			const li = has ? layerOfPart(c, i) : -1;
			const n = li >= 0 ? nows[li] : null;
			const now = has && !!n?.ev && n.ev.part === i && (n.k >= 0 || (c.keys.mode === 2 && v.step >= 0)) && !c.layers[li].ghost;
			const onShow = has && sh?.part === i;
			const z = k.zone({
				id: "form" + i, x, y: TOP, w, h: 2 * M, title: has ? `Loop ${LETTERS[i]}${muted ? ", muted" : ""}${isHeld ? ", held" : ""}` : "Empty",
				text: has
					? "Click: show this loop in the lanes. Shift-click: mute or unmute it; it keeps its time. Alt-click: remove it; Cmd-Z brings it back."
					: "A new loop: click a note on the paper that touches no loop.",
				move: unhover,
				down: (e) => {
					if (!has) return;
					if (e.alt) {
						v.edit((s) => removePart(s, i));
						v.ui.look = null;
						v.ui.follow = true;
						v.info(`Loop ${LETTERS[i]} removed`, "Cmd-Z (Ctrl-Z) brings it back.");
						return;
					}
					if (e.shift) {
						v.edit((s) => void (s.parts[i].mute = !s.parts[i].mute || undefined));
						return;
					}
					// the lanes go to this loop's round. Together: its own layer, which is followed
					const L = c.layers[li];
					const r0 = roundsOf(c, L).find((r) => r.part === i)?.r0 ?? 0;
					v.ui.look = i;
					v.ui.follow = c.together || L.ghost || L.size <= WIN;
					v.ui.off = Math.min(maxOff(L.size), Math.floor(r0 / BEAT) * BEAT);
					v.redraw();
				},
			});
			if (!has) {
				// an empty place: a quiet block, 1 px apart, so the row always shows its four places and never a hole (U33). Light: the
				// slot tone; dark: the panel tone, since the dark slot tone is not visible on the device's background (1.04 : 1)
				k.rect(x + (i > 0 ? 1 : 0), TOP, w - (i > 0 ? 1 : 0), 2 * M, t.dark ? t.panel : t.slot);
				continue;
			}
			// The cell's body. Paper: the four cells are one strip of the picture's paper. Outline: a 1-px line around each,
			// shared between neighbours. Plays: inverted. On show without playing: a 1-px ink frame (paper) or a paper fill
			// (outline). Muted: the number in the inactive tone. One cue each.
			const paper = v.ui.form === "paper" && !!G.col;
			const outline = !paper && !!G.col;
			const fill = now ? (held ? t.accent : muted ? k.mix(t.paper, t.ink, 0.45) : t.ink) : paper || onShow ? t.paper : null;
			if (fill) k.rect(x, TOP, w, 2 * M, fill);
			if (paper && onShow && !now) k.frame(x, TOP, w, 2 * M, t.ink);
			if (outline && !now) k.frame(x, TOP, i < 3 && i + 1 < v.s.parts.length && c.parts[i + 1].ring.length > 0 ? w + 1 : w, 2 * M, onShow ? t.ink : t.label);
			const col = now ? t.paper : held ? t.accent : muted ? (paper ? k.mix(t.paper, t.ink, 0.35) : t.inactive) : G.col ? (paper || onShow ? t.ink : t.text) : t.ink;
			cells()?.push({ id: "form" + i, x, y: TOP, w, h: 2 * M, align: "center", pad: 0, kind: "big", text: LETTERS[i] });
			k.text(LETTERS[i], x + w / 2, TOP + 23, col, "center", 19, 500);
			if (z.hover) k.rect(x + Q, TOP + 28, w - 2 * Q, 1, now ? t.paper : t.ink);
		}
	}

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
	let glyphZone: Parameters<Kit["zone"]>[0] | null = null;
	/** the key (a readout) and the settings glyph (16 x 16, the last module of the row) */
	function drawKey(k: Kit, v: V): void {
		const t = k.t;
		const y = rowY(G.key.row);
		const onPaperRow = !G.col;
		const gx = G.key.x + G.key.w - M;
		const open = v.ui.menu;
		const s = keyName(v);
		const tw = Math.ceil(k.measure(s));
		const kx0 = G.key.x;
		// with a column: the key on the column's left edge; on the paper (C): right-aligned before the glyph
		const kx = onPaperRow ? gx - Q - tw : kx0;
		const kz = k.zone({ id: "key", x: kx, y, w: tw, h: M, title: "Notes", text: tuningText(v), move: unhover });
		const kc = onPaperRow ? t.ink : t.text;
		put(k, s, onPaperRow ? G.key.x : kx0, y, onPaperRow ? gx - Q - G.key.x : G.key.x + G.key.w - M - Q - kx0, onPaperRow ? "right" : "left", kc, { id: "key" });
		if (kz.hover) k.rect(kx, y + 13, tw, 1, kc);
		else if (v.c.against) {
			// Chromatic leaves Live's scale: a dotted line under the key. Not orange: nobody's hand is on it.
			const dots: number[] = [];
			for (let x = kx; x < kx + tw - 1; x += 4) dots.push(x, y + 13, 2, 1);
			k.rects(dots, onPaperRow ? t.ink : t.text);
		}
		glyphZone = {
			id: "settings", x: gx, y, w: M, h: M, title: open ? "Close" : "Settings",
			text: "Opens or closes the settings: what is set once and not played. They are stored with the Set.",
			down: () => {
				v.ui.menu = !v.ui.menu;
				v.redraw();
			},
			move: unhover,
		};
		const z = k.zone(glyphZone);
		// icon only, open or closed (the user, U26: a block behind it looked off-centre); the open sheet is the cue
		const fg = onPaperRow ? t.ink : t.text;
		const col = open || z.hover ? fg : onPaperRow ? k.mix(t.paper, t.ink, 0.6) : t.label;
		// three sliders: 8 px wide lines, 3 px apart, with a knob each; the glyph ends on the row's right edge
		const knobs = [1, 5, 3];
		for (let i = 0; i < 3; i++) {
			k.rect(gx + 8, y + 5 + i * 3, 8, 1, col);
			k.rect(gx + 8 + knobs[i], y + 4 + i * 3, 2, 3, col);
		}
	}

	/** the column's rows: one label and one value each */
	function drawColumn(k: Kit, v: V, sh: Shown | null): void {
		if (!G.col) return;
		G.rows.forEach((id, i) => {
			if (id === "play+one") return playOneRow(k, v, G.col!.x, rowY(3 + i), G.col!.w);
			playRow(k, v, sh, id, G.col!.x, rowY(3 + i), G.col!.w);
		});
	}
	/** U31: one row, two words that name themselves: Play's state on the left (a click flips it), One Voice on the
	 * right (a click flips it; on = the value tone, off = the inactive tone, as a voice's name) */
	function playOneRow(k: Kit, v: V, x: number, y: number, w: number): void {
		const t = k.t;
		const q4 = (n: number) => Math.ceil(n / Q) * Q; // cells on the quantum
		const pd = def(v, "play");
		const ps = pd.labels![Math.round(v.p.play)];
		const pw = Math.ceil(k.measure(ps));
		const pz = k.zone({ id: "play", x, y, w: q4(pw), h: M, title: pd.long ?? pd.name, text: pd.info + " Click to switch.", down: () => v.set("play", v.p.play > 0.5 ? 0 : 1), move: unhover });
		put(k, ps, x, y, q4(pw), "left", t.text, { id: "play" });
		if (pz.hover) k.rect(x, y + 13, pw, 1, t.text);
		const od = def(v, "one");
		const on = v.p.one > 0.5;
		const os = "One Voice";
		const ow = Math.ceil(k.measure(os));
		const ox = x + w - q4(ow);
		const oz = k.zone({ id: "one", x: ox, y, w: q4(ow), h: M, title: od.long ?? od.name, text: od.info + " Click to switch.", down: () => v.set("one", on ? 0 : 1), move: unhover });
		const oc = on ? t.text : t.inactive;
		put(k, os, ox, y, q4(ow), "right", oc, { id: "one" });
		if (oz.hover) k.rect(x + w - ow, y + 13, ow, 1, oc);
	}


	/** the voice table: its head in the ruler's row, High, Mid, Low level with their lanes */
	function drawTable(k: Kit, v: V, nows: (Now | null)[], sh: Shown | null, next: Next[]): void {
		const t = k.t;
		const c = v.c;
		const x0 = T.x;
		const onPaperT = x0 < PX1 && x0 >= PX0;
		const lab = onPaperT ? k.mix(t.paper, t.ink, t.dark ? 0.6 : 0.55) : t.label;
		const val = onPaperT ? t.ink : t.text;
		const off = onPaperT ? k.mix(t.paper, t.ink, 0.35) : t.inactive;
		const hy = rowY(RULER);
		const rateX = (T.chip ? T.chip.x + T.chip.w : T.oct!) + Q;
		const lenX = T.rate + Q;
		if (T.chip) put(k, "Note", x0 + T.chip.x, hy, T.chip.w, "center", lab, { id: "head:note", kind: "free" });
		if (T.oct !== null) put(k, T.noteText ? "Note" : "Oct", x0 + T.oct - 24, hy, 24, "right", lab, { id: "head:oct" });
		put(k, "Rate", x0 + rateX, hy, T.rate - rateX, "right", lab, { id: "head:rate" });
		put(k, "Length", x0 + lenX, hy, T.length - lenX, "right", lab, { id: "head:length" });
		const nextOfVoice = new Map(next.map((n) => [n.voice, n]));
		const now = sh ? nows[sh.li] : null;
		const e = now?.ev ?? null;
		const moving = !!now && (now.k >= 0 || (c.keys.mode === 2 && v.step >= 0)) && !!e && !c.parts[e.part].mute;
		for (let voice = 2; voice >= 0; voice--) {
			const y = laneY(voice);
			const on = isOn(v.p, voice);
			const vid = ["vLow", "vMid", "vHigh"][voice];
			const oid = ["oLow", "oMid", "oHigh"][voice];
			const nameW = (T.chip ? T.chip.x : T.oct! - 20) - T.name;
			const zn = k.zone({
				id: vid, x: x0 + T.name, y, w: nameW, h: M, title: def(v, vid).long ?? VOICES[voice], text: def(v, vid).info + " Click to switch.",
				down: () => v.set(vid, on ? 0 : 1), move: unhover,
			});
			const nw = put(k, VOICES[voice], x0 + T.name, y, nameW, "left", on ? lab : off, { id: vid });
			if (zn.hover) k.rect(x0 + T.name, y + 13, nw, 1, val);
			const octZone = (x: number, w: number) =>
				k.zone({
					id: oid, x, y, w, h: M, title: def(v, oid).long ?? "Octave", text: `${def(v, oid).info} Drag up or down; double-click: back.`,
					move: unhover,
					down: () => void (acc = v.p[oid]),
					drag: (ev) => {
						acc -= ev.dy / 16;
						v.set(oid, Math.max(0, Math.min(4, Math.round(acc))));
					},
					dbl: () => v.set(oid, 2),
				});
			if (T.chip) {
				// the note: filled = sounds now; plain = comes next or rests; drag up or down = octave
				const x = x0 + T.chip.x;
				const zo = octZone(x, T.chip.w);
				const nx = nextOfVoice.get(voice);
				let s = "";
				let filled = false;
				if (e && moving) {
					s = name(e.midi[voice]);
					filled = !!v.voices[voice]?.on && v.step >= 0 && on;
				} else if (nx) s = name(nx.midi);
				else if (now) s = name(now.next.midi[voice]);
				if (s) {
					if (filled) k.rect(x, y + CHIP.dy, T.chip.w, CHIP.h, onPaperT ? t.ink : t.sel);
					const tw = put(k, s, x, y, T.chip.w, "center", !on ? off : filled ? (onPaperT ? t.paper : t.selFg) : val, { kind: "chip", id: oid });
					if (zo.hover || zo.active) k.rect(Math.round(x + T.chip.w / 2 - tw / 2), y + 13, tw, 1, filled ? (onPaperT ? t.paper : t.selFg) : val);
				}
			} else {
				const d = def(v, oid);
				if (T.noteText) {
					// U32: the note this voice sounds now (or plays first), with its octave, as plain text; drag: octave
					const nw = 24;
					const zo = octZone(x0 + T.oct! - nw, nw);
					const nx = nextOfVoice.get(voice);
					const s = e && moving ? name(e.midi[voice]) : nx ? name(nx.midi) : now ? name(now.next.midi[voice]) : "";
					const tw = put(k, s, x0 + T.oct! - nw, y, nw, "right", on ? val : off, { id: oid });
					if (zo.hover || zo.active) k.rect(x0 + T.oct! - tw, y + 13, tw, 1, val);
				} else {
				const zo = octZone(x0 + T.oct! - 20, 20);
				const tw = put(k, pText(d, v.p[oid]), x0 + T.oct! - 20, y, 20, "right", on ? val : off, { id: oid });
				if (zo.hover || zo.active) k.rect(x0 + T.oct! - tw, y + 13, tw, 1, val);
				}
			}
			prow(k, v, ["pLow", "pMid", "pHigh"][voice], x0 + rateX, y, T.rate - rateX, { label: "", vc: on ? val : off });
			prow(k, v, ["lLow", "lMid", "lHigh"][voice], x0 + lenX, y, T.length - lenX, { label: "", vc: on ? val : off });
		}
	}

	// ---- the settings: a sheet over the lattice, one column per subject --------------------------------------------------
	function drawMenu(k: Kit, v: V, sh: Shown | null): void {
		const m = G.menu;
		const y0 = TOP;
		const h = SHEET_H; // the lattice's band exactly. The lattice is not drawn under it; the ruler stays free below
		k.rect(m.x, y0, m.w, h, LCD.bg);
		k.zone({ id: "sheet", x: m.x, y: y0, w: m.w, h, title: "Settings", text: "What is set once and not played. Stored with the Set, not automated.", move: unhover });
		{
			// U26: a verb in the sheet's top right corner closes it
			const s = "Close";
			const cw = Math.ceil(k.measure(s));
			const cx = m.x + m.w - m.pad - cw;
			const z = k.zone({ id: "close", x: cx - Q, y: rowY(0), w: cw + Q + m.pad, h: M, title: "Close", text: "Closes the settings. A click anywhere outside them closes them too.", down: () => ((v.ui.menu = false), v.redraw()), move: unhover });
			put(k, s, cx, rowY(0), cw, "right", LCD.word, { id: "close" });
			if (z.hover) k.rect(cx, rowY(0) + 13, cw, 1, LCD.word);
		}
		m.cols.forEach((col, ci) => {
			const x = m.x + m.pad + ci * (m.colW + m.gap);
			const w = m.colW;
			const closeHere = ci === m.cols.length - 1;
			if (!closeHere) put(k, col.title, x, rowY(0), w, "left", LCD.title, { id: "menu:" + col.title });
			if (col.choice) {
				const d = def(v, col.choice);
				const sel = Math.round(v.p[col.choice]);
				d.labels!.forEach((s, i) => {
					const y = rowY(1 + i);
					const z = k.zone({ id: `${col.choice}${i}`, x, y, w, h: M, title: d.long ?? d.name, text: d.info, down: () => v.set(col.choice!, i), move: unhover });
					const tw = put(k, s, x, y, w, "left", i === sel ? LCD.value : LCD.word, { id: `${col.choice}${i}` });
					if (z.hover) k.rect(x, y + 13, tw, 1, i === sel ? LCD.value : LCD.word);
				});
			}
			(col.rows ?? []).forEach((id, i) => playRow(k, v, sh, id, x, rowY(1 + i), w, true));
			for (const [r, what] of Object.entries(col.extra ?? {})) {
				const y = rowY(Number(r));
				if (what === "round-text") put(k, ROUND_TEXT[Math.round(v.p.lap)], x, y, w, "left", LCD.title, { id: "round-text" });
				else if (what === "group") prow(k, v, "group", x, y, w, { lc: LCD.title, vc: LCD.word });
				else if (what === "clear") {
					const s = "Clear all loops";
					const z = k.zone({
						id: "clear", x, y, w, h: M, title: "Clear all loops", text: "Removes every loop. Cmd-Z (Ctrl-Z) brings them back.",
						down: () => {
							v.edit((st) => {
								st.parts = [];
								st.hold = -1;
							});
							v.ui.look = null;
							v.ui.follow = true;
							v.info("All loops removed", "Cmd-Z (Ctrl-Z) brings them back.");
						},
						move: unhover,
					});
					// right-aligned on the sheet's content edge, under "Close": the column has no title whose left edge it could share
					const tw = put(k, s, x, y, w, "right", LCD.word, { id: "clear" });
					if (z.hover) k.rect(x + w - tw, y + 13, tw, 1, LCD.word);
				}
			}
		});
	}

	// ---- editing ------------------------------------------------------------------------------------------------------------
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
	let curTu: Tuning;
	const fence = (s: State, a: number, b: number): string => {
		if (fenceable(a, b)) return addHub(s, a, b);
		const tw = twinOf(curTu, a, b);
		return tw ? addHub(s, tw[0], tw[1]) : "Too close to the edge: the loop would leave the paper.";
	};
	/** the lattice move nearest to a drag */
	function dragMove(dx: number, dy: number): [number, number] {
		const fb = -dy / LAT.row;
		const fa = (dx - (LAT.edge / 2) * fb) / LAT.edge;
		let best: [number, number] = [0, 0];
		let bd = Infinity;
		for (let b = Math.floor(fb) - 1; b <= Math.ceil(fb) + 1; b++)
			for (let a = Math.floor(fa) - 1; a <= Math.ceil(fa) + 1; a++) {
				const d = (LAT.edge * a + (LAT.edge / 2) * b - dx) ** 2 + (-LAT.row * b - dy) ** 2;
				if (d < bd) {
					bd = d;
					best = [a, b];
				}
			}
		return best;
	}
	const mayMove = (s: State, i: number, da: number, db: number) => canMove(s, i, da, db) && s.parts[i].hubs.every(([a, b]) => fenceable(a + da, b + db));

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
		const parts = [name(ev.midi[h.voice]), step.r ? `ratchet ${step.r}×` : "", step.a ? "accent" : "", step.l ? `length ${step.l} steps` : "", ev.d && h.voice === ev.voice ? `moved ${ev.d > 0 ? "+" : "−"}${Math.abs(ev.d)}/32` : ""].filter(Boolean);
		v.info(
			`${VOICES[h.voice]}, step ${ev.tri + 1} of loop ${LETTERS[ev.part]}: ${parts.join(", ")}`,
			h.edge
				? "Drag the right end: the length of this note, in steps. Alt-click: plain again."
				: ev.strike
					? "Click: ratchet, 2, 3, 4 repeats inside the step, then 1 again. Drag up: accent, down: none. Drag the right end: length. Beat 1 of a loop stays on the beat. Alt-click: plain again."
					: "Click: ratchet, 2, 3, 4 repeats inside the step, then 1 again. Drag up: accent, down: none. Drag sideways: move in time, by a 1/16; with Shift by a 1/32; the notes after it move along. Drag the right end: length. Alt-click: plain again.",
		);
	}
	const LANES_INFO =
		"The lanes are a window on the form, in Live's time and always at the same width: a 1/16 is 12 px. High, Mid, Low: a bar is a note, as long as its Length; a taller bar is an accent, a split bar a ratchet, an orange edge a note moved by hand. Click or drag a note to change it.";

	function mouse(e: FaceMouse, v: V): void {
		const inPaper = e.x >= PX0 && e.x < PX1;
		const inLattice = inPaper && e.y < LAT.y + LAT.h && !v.ui.menu; // the overview's row starts where the lattice ends
		const inLanes = e.y >= SY && e.x >= LX && e.x < LX + WIN;
		if (e.type === "out") {
			unhover();
			laneHover = null;
			return;
		}
		if (e.type === "move") {
			laneHover = null;
			if (inLanes) {
				unhover();
				const h = hitAt(e.x, e.y);
				if (h) {
					laneHover = { ev: h.ev, voice: h.voice, edge: h.edge };
					laneInfo(v, laneHover);
				} else v.info("Lanes", LANES_INFO);
				return;
			}
			if (!inLattice) return unhover();
			const vx = nearestVx(e.x, e.y);
			const tr = vx ? null : ringTriAt(v, e.x, e.y);
			hover = { v: vx, t: tr?.t ?? null, part: tr?.part ?? -1 };
			const root = v.host.root;
			const [right, upRight] = directions(v.c.tu);
			if (vx) {
				const n = pcName(noteAt(vx[0], vx[1], root, v.c.tu));
				const i = partOf(v.s, vx[0], vx[1]);
				if (v.c.parts.some((q) => q.keys && q.hubs.some(([a, b]) => a === vx[0] && b === vx[1]))) v.info(`${n}, fenced by a held key`, "The keys' loop plays while the keys are held (Keys: Fence, in the settings).");
				else if (i >= 0) v.info(`${n}, fenced in loop ${LETTERS[i]}`, `Click: let it go. Drag: move the whole loop. Rhythm, voices and steps stay; to the right = ${right} up, up and right = ${upRight} up.`);
				else if (!fenceable(vx[0], vx[1]) && twinOf(v.c.tu, vx[0], vx[1])) v.info(n, "Its loop would leave the paper here. Click: fence the same note where its loop fits (the light band): the same chords, the same sound.");
				else if (!fenceable(vx[0], vx[1])) v.info(n, "Too close to the edge to fence in.");
				else v.info(n, "Click: fence it in. Every chord of the loop keeps one of the fenced notes. Drag over notes to fence several.");
			} else if (tr) {
				const q = v.c.parts[tr.part];
				const isStart = !!q.ring.length && sameTri(q.ring[0], tr.t);
				v.info(chordName(tr.t, root, v.c.tu), isStart ? `The round of loop ${LETTERS[tr.part]} starts on this chord. Drag along the loop to start it elsewhere.` : `Click: start the round of loop ${LETTERS[tr.part]} on this chord (the grey mark). Or drag the start mark along the loop.`);
			}
			else v.info(v.c.parts.length ? "Tonnetz" : "Empty", `To the right: ${right}. Up and to the right: ${upRight}. A triangle is a chord of the notes in use; the loop decides which voice moves, to which note, in which order.`);
			return;
		}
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
			if (!inLattice) {
				press = { ...NOPRESS };
				return;
			}
			if (v.c.keys.mode === 1 && v.c.keys.active) {
				press = { ...NOPRESS };
				v.info("Not possible", "The held key moves the loops. Let go of the keys to edit them.");
				return;
			}
			const vx = nearestVx(e.x, e.y);
			const tr = vx ? null : ringTriAt(v, e.x, e.y);
			press = { ...NOPRESS, v: vx, t: tr?.t ?? null, part: vx ? partOf(v.s, vx[0], vx[1]) : (tr?.part ?? -1), mode: vx || tr ? "click" : "" };
			return;
		}
		if (e.type === "drag") {
			if (!press.mode) return;
			if (press.mode === "edge") {
				const { part, key } = stepOfNote(v.c, v.s, press.ev, press.voice);
				const l = Math.max(1, Math.min(16, Math.round((e.x - press.x0) / unit)));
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
				// a plain drag moves by whole 1/16 (at this Speed), a Shift-drag by 1/32; both from the nudge the note had at the press
				const from = nudgeOf(press.step0);
				const c = v.c;
				fine = e.shift;
				v.edit((s) => void (e.shift ? nudge(s, c, v.p, press.ev, Math.round((2 * (e.x - e.x0)) / unit), 32, from) : nudge(s, c, v.p, press.ev, Math.round((e.x - e.x0) / unit), 16, from)));
				v.redraw();
				return;
			}
			if (press.mode === "accent") {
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
					v.edit((s) => void (refusal = fence(s, p0[0], p0[1])));
				} else if (press.t && press.part >= 0) press.mode = "start";
				else press.mode = "";
			}
			if (press.mode === "start") {
				// the start mark follows the hand along the loop, chord by chord
				const p = press.part;
				const tr = ringTriAt(v, e.x, e.y);
				const q = v.c.parts[p];
				if (tr && tr.part === p && q?.ring.length && !sameTri(q.ring[0], tr.t)) v.edit((s) => void (s.parts[p].start = { a: tr.t.a, b: tr.t.b, up: tr.t.up }));
				return;
			}
			if (press.mode === "move") {
				let [da, db] = dragMove(e.x - e.x0, e.y - e.y0);
				if (!mayMove(v.s, press.part, da, db)) {
					// U28: past the edge the loop lands on its nearest twin that fits
					const h0 = v.s.parts[press.part].hubs[0];
					const tw = twinOf(v.c.tu, h0[0] + da, h0[1] + db, (a, b) => mayMove(v.s, press.part, a - h0[0], b - h0[1]));
					if (tw) [da, db] = [tw[0] - h0[0], tw[1] - h0[1]];
				}
				if (mayMove(v.s, press.part, da, db)) press = { ...press, da, db };
				v.redraw();
			} else if (press.mode === "paint") {
				const vx = nearestVx(e.x, e.y);
				if (vx && partOf(v.s, vx[0], vx[1]) < 0) v.edit((s) => void (refusal = fence(s, vx[0], vx[1]) || refusal));
			}
			return;
		}
		if (e.type === "up") {
			const p = press;
			press = { ...NOPRESS };
			if (p.mode === "lane") {
				const { part, key, step: st, ev } = stepOfNote(v.c, v.s, p.ev, p.voice);
				const r = Math.min(st.r ?? 1, ev.rmax);
				v.edit((s) => setStep(s, part, key, p.plain ? null : { r: r < ev.rmax ? r + 1 : 1 }));
				if (!p.plain && ev.rmax < 4 && r >= ev.rmax) v.info("Ratchet", `This step holds at most ${ev.rmax} repeat${ev.rmax > 1 ? "s" : ""} (each at least 1/32): back to 1.`);
			} else if (p.mode === "click" && p.v) {
				const [a, b] = p.v;
				v.edit((s) => void (refusal = partOf(s, a, b) >= 0 ? removeHub(s, a, b) : fence(s, a, b)));
			} else if (p.mode === "click" && p.t && p.part >= 0) {
				const tri = p.t;
				v.edit((s) => void (s.parts[p.part].start = { a: tri.a, b: tri.b, up: tri.up }));
			} else if (p.mode === "move" && (p.da || p.db)) {
				v.edit((s) => moveRing(s, p.part, p.da, p.db));
			}
			if (refusal) v.info("Not possible", refusal);
		}
	}

	// the layout travels with the face, for the layout check
	return Object.assign(face(), { layout: { ...G, bands: BANDS } });
	function face(): Face<State, Compiled, Ui> {
	return {
		width: G.W,
		page: {
			title: G.title,
			line: "Fence in a few notes on the Tonnetz. The loop is the chain of chords around them; each step flips one triangle, so one voice moves one small step of Live's scale. The Tonnetz decides what plays, the lanes decide when. MIDI only: this page plays a plain preview sound.",
			how: [
				"Click a note to fence it in, click it again to let it go; drag over notes to fence several, drag a fenced note to move its loop. The solid triangle sounds; one frame on the Tonnetz marks what comes next.",
				"The lanes are a window on the form, always at the same width: a 1/16 is 12 px, a bar 192 px. The row of blocks above the ruler is the whole form: a block for each round, black for the one that plays, a second line over what the lanes show. Click or drag anywhere in the ruler's row to look elsewhere; Follow brings the lanes back to the song.",
				"In a lane: click a note for a ratchet, drag it up for an accent, sideways to move it in time, its right end for its length. Alt-click: plain again.",
				"Form: click a number to see that loop, Shift-click to mute it (grey; it keeps its time), Alt-click to remove it; Cmd-Z undoes. Hold keeps the loop on show playing (the Hold row turns orange).",
				"Rate and Length have straight, dotted (D) and triplet (T) values. Speed plays every Rate faster or slower.",
				"Settings (the sliders): what is set once and not played.",
			],
			guarantee: "in each loop one voice moves at a time, by a small step of the scale; every round ends with every voice back on its note; with Round Bar each round fills whole bars; a voice never sounds twice at once within a loop.",
			keys: true,
		},
		ui: () => ({ look: null, follow: true, off: 0, menu: false, form: pref.form }),
		draw(k, v) {
			const t = k.t;
			curTu = v.c.tu;
			k.background(t.bg);
			k.rect(PX0, TOP, G.paper.w, H - 2 * TOP - 1, t.paper);
			const nows = v.c.layers.map((_, li) => nowOf(v, li));
			const sh = shownOf(v, nows);
			const next = press.mode === "move" || !sh ? [] : nextOf(v, nows[sh.li]);
			if (!v.ui.menu) {
				drawLattice(k);
				drawGhost(k, v);
				drawBands(k, v, nows, sh);
				drawNotes(k, v, nows, next);
				if (G.corner) k.rect(G.corner.x, TOP, PX1 - G.corner.x, G.corner.y1 - TOP, t.paper);
				if (!v.c.parts.length) {
					const msg = "Click a note to fence it in.";
					const w = Math.ceil(k.measure(msg));
					const x = Math.round((PX0 + PX1) / 2 - w / 2);
					k.rect(x - 2 * Q, rowY(2), w + 4 * Q, M, t.paper);
					put(k, msg, x, rowY(2), w, "left", t.ink, { kind: "free", id: "empty" });
				}
			}
			drawLanes(k, v, nows, sh);
			drawTable(k, v, nows, sh, next);
			drawForm(k, v, nows, sh);
			drawKey(k, v);
			if (v.ui.menu) drawMenu(k, v, sh);
			drawColumn(k, v, sh);
			if (v.ui.menu) {
				// U26: a click anywhere outside the sheet closes it and does nothing else
				const z = {
					title: "Settings are open", text: "Click: close the settings.", move: () => ((laneHover = null), unhover()),
					down: () => ((v.ui.menu = false), v.redraw()),
				};
				const sx1 = G.menu.x + G.menu.w;
				k.zone({ id: "dismiss-low", x: 0, y: TOP + SHEET_H, w: G.W, h: H - TOP - SHEET_H, ...z });
				k.zone({ id: "dismiss-right", x: sx1, y: 0, w: G.W - sx1, h: TOP + SHEET_H, ...z });
				k.zone({ id: "dismiss-top", x: 0, y: 0, w: sx1, h: TOP, ...z });
				if (glyphZone) k.zone(glyphZone);
			}
			void CX0;
			void CX1;
		},
		mouse,
	};
	}
}
