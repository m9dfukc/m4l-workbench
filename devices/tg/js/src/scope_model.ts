// scope_model: geometry and hit-testing of tg's scope / network display (tg_scope.ts, v8ui 160 x 157
// at 380 6, gui.md §4.2). Pure: no Max API; unit-tested in js/test/scope_model.test.ts.
// Coordinates are local to the box (face x - 380, face y - 6).

import { MACRO_MAX, NV, RING_FRAMES, type EngineState } from "./engine_model.ts";
import type { FrameKey } from "./frame_model.ts";

export const W = 160;
export const H = 157;

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export function inRect(x: number, y: number, r: Rect): boolean {
	return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

export function clamp(x: number, lo: number, hi: number): number {
	return x < lo ? lo : x > hi ? hi : x;
}

/** Header (y 0-15): "SCOPE" and "NET" as click targets, baseline 12; the Center pill at the right. */
export const HEADER_BASE = 12;
export const SCOPE_TAB: Rect = { x: 2, y: 0, w: 37, h: 16 };
export const NET_TAB: Rect = { x: 39, y: 0, w: 26, h: 16 };
export const SCOPE_TEXT_X = 5;
export const NET_TEXT_X = 41;
export const CENTER_PILL: Rect = { x: 115, y: 3, w: 41, h: 12 };
/** The scope square (face 395 22 130 130). */
export const SQUARE: Rect = { x: 15, y: 16, w: 130, h: 130 };
/** Footer baseline (face y 160). */
export const FOOTER_BASE = 154;
export const FOOTER_X = 5;
export const FOOTER_W = W - 8;

export const VIEW_SCOPE = 0;
export const VIEW_NET = 1;
/** r3 (tg A): the scope showing the output, x = left, y = right (Display View 2; tg B / tg D never send it) */
export const VIEW_LR = 2;

/** r3: the scope's L/R switch at the bottom right of the scope view: the glyph (a 14 x 7 slide switch, the
 * knob left = freq / amp, right = L / R) and its click area (larger, over the footer's right end). */
export const LR_GLYPH: Rect = { x: 140, y: 147, w: 14, h: 7 };
export const LR_HIT: Rect = { x: 132, y: 141, w: 27, h: 16 };
/** r3: the L/R trace: the newest 480 L/R ring frames (20 ms: the engine writes every 2 samples at 48 kHz). */
export const LR_FRAMES = 480;

/** f, a (-1 .. 1) to a point in the square; y up. */
export function scopePoint(f: number, a: number): [number, number] {
	return [SQUARE.x + ((clamp(f, -1, 1) + 1) / 2) * SQUARE.w, SQUARE.y + (1 - (clamp(a, -1, 1) + 1) / 2) * SQUARE.h];
}

/** The crosshair at (Macro X, Macro Y), both 0 .. 0.7, mapped onto the square; y up. */
export function crossPoint(mx: number, my: number): [number, number] {
	return [SQUARE.x + clamp(mx / MACRO_MAX, 0, 1) * SQUARE.w, SQUARE.y + (1 - clamp(my / MACRO_MAX, 0, 1)) * SQUARE.h];
}

/** Macro X / Y from a point (dragging in the square; outside it the values clip to the edges). */
export function macroAt(x: number, y: number): [number, number] {
	const nx = clamp((x - SQUARE.x) / SQUARE.w, 0, 1);
	const ny = clamp(1 - (y - SQUARE.y) / SQUARE.h, 0, 1);
	return [round5(nx * MACRO_MAX), round5(ny * MACRO_MAX)];
}

function round5(x: number): number {
	return Math.round(x * 1e5) / 1e5;
}

export type HeaderHit = "scope" | "net" | "center" | null;

/** What a click in the header hits (the Center pill only in the scope view). */
export function headerHit(x: number, y: number, view: number): HeaderHit {
	if (inRect(x, y, SCOPE_TAB)) return "scope";
	if (inRect(x, y, NET_TAB)) return "net";
	if (view === VIEW_SCOPE && inRect(x, y, CENTER_PILL)) return "center";
	return null;
}

// ---- network view (round 1 ring: 8 voice nodes and the empty slot at the top) ----

export const NET_CX = 80;
export const NET_CY = 82;
export const NET_R = 54;
export const NODE_R = 7.5;

/** Angle of ring position pos (0 .. 8; 8 = the empty slot at the top): -90° + (pos + 1) 40°. */
export function ringAngle(pos: number): number {
	return ((-90 + (clamp(pos, 0, 8) + 1) * 40) * Math.PI) / 180;
}

export function ringPoint(pos: number, r = NET_R): [number, number] {
	const a = ringAngle(pos);
	return [NET_CX + Math.cos(a) * r, NET_CY + Math.sin(a) * r];
}

/** The empty slot (∅) sits at the top. */
export function nullPoint(): [number, number] {
	return [NET_CX, NET_CY - NET_R];
}

/** The node of voice k (0-based) under (x, y), or -1 (a 2-px margin around the node). */
export function nodeAt(x: number, y: number): number {
	for (let k = 0; k < NV; k++) {
		const [nx, ny] = ringPoint(k);
		if ((x - nx) * (x - nx) + (y - ny) * (y - ny) <= (NODE_R + 2) * (NODE_R + 2)) return k;
	}
	return -1;
}

/**
 * An arrow from read position pos to voice k's node: a quadratic curve pulled towards the centre,
 * flattened to n + 1 points.
 */
export function arrowPath(pos: number, k: number, n = 24): number[][] {
	const [sx, sy] = ringPoint(pos);
	const [tx, ty] = ringPoint(k, NET_R - 8);
	const mx = (sx + tx) / 2;
	const my = (sy + ty) / 2;
	const qx = mx + (NET_CX - mx) * 0.55;
	const qy = my + (NET_CY - my) * 0.55;
	const pts: number[][] = [];
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const u = 1 - t;
		pts.push([u * u * sx + 2 * u * t * qx + t * t * tx, u * u * sy + 2 * u * t * qy + t * t * ty]);
	}
	return pts;
}

/** Alternate segments of a polyline (dashes of two segments on, two off). */
export function dashes(pts: number[][], on = 2, off = 2): number[][][] {
	const out: number[][][] = [];
	for (let i = 0; i + 1 < pts.length; i++) {
		if (i % (on + off) < on) out.push([pts[i], pts[i + 1]]);
	}
	return out;
}

/** Brightness of a voice's dots by age (0 oldest .. 1 newest), as the mock-up: 0.25 .. 0.85. */
export function dotLevel(age: number): number {
	return 0.25 + 0.6 * clamp(age, 0, 1);
}

/** r3 (tg A, `contrast 1`): the scope's dots brighter, from 0.5 (oldest) to 1 (newest). */
export function dotLevelHi(age: number): number {
	return 0.5 + 0.5 * clamp(age, 0, 1);
}

/**
 * The line of the trail and the L/R view (`contrast 1`), quieter than the dots (user, Live 2026-12-01, F4: the
 * line drawn at dotLevelHi was "almost too intrusive"): from TRAIL_LO (oldest) to TRAIL_HI (newest).
 */
export const TRAIL_LO = 0.35;
export const TRAIL_HI = 0.85;
export function trailLevel(age: number): number {
	return TRAIL_LO + (TRAIL_HI - TRAIL_LO) * clamp(age, 0, 1);
}

/** Bucket of an age for batching the dots into a few fills per voice. */
export const AGE_BUCKETS = 6;
export function ageBucket(age: number): number {
	return Math.min(AGE_BUCKETS - 1, Math.floor(clamp(age, 0, 1) * AGE_BUCKETS));
}

// ---- the scope's dots without per-frame allocation (Live test 2026-12-01, §2.6) ----------------------

/** Dot groups: 0 = every voice but the focus voice, 1 = the focus voice (accent, bigger dots). */
export const DOT_GROUPS = 2;

/**
 * The scope's dots, sorted into DOT_GROUPS x AGE_BUCKETS lists of square centres, so a frame draws one
 * path and one fill per group and brightness step (at most 12 fills) and changes colour only between
 * them. fill() also tells whether the picture changed: it compares the dots' positions (to 0.5 px)
 * and groups with the previous fill, so a static network or a stopped engine repaints nothing.
 * Preallocated for the whole ring; no allocation per frame.
 */
export class ScopeDots {
	/** centres: list (g * AGE_BUCKETS + b) holds counts[list] points at xy[(list * cap + i) * 2] */
	readonly xy: Float32Array;
	readonly counts: Int32Array;
	readonly cap: number;
	/** r3 trail (tg A, `trail 1`): per voice its kept points in time order, (v * rowCap + j) * 2 in tx, the
	 * age bucket in tb, the count in tn; a non-finite point is stored as NaN (it breaks the line) */
	readonly tx: Float32Array;
	readonly tb: Uint8Array;
	readonly tn: Int32Array;
	readonly rowCap: number;
	private key: Int32Array;
	private lastKey: Int32Array;
	private lastN = -1;
	private lastFocus = -2;

	constructor(cap = RING_FRAMES) {
		this.cap = cap;
		this.xy = new Float32Array(DOT_GROUPS * AGE_BUCKETS * cap * 2);
		this.counts = new Int32Array(DOT_GROUPS * AGE_BUCKETS);
		this.rowCap = Math.ceil(cap / NV) + 1;
		this.tx = new Float32Array(NV * this.rowCap * 2);
		this.tb = new Uint8Array(NV * this.rowCap);
		this.tn = new Int32Array(NV);
		this.key = new Int32Array(cap * 2);
		this.lastKey = new Int32Array(cap * 2);
	}

	/**
	 * Sort the ring frames read oldest first, given as up to two chunks (f0, a0) and (f1, a1) (the wrap),
	 * frame `first` belonging to voice first mod 8. Returns true when the picture differs from the last
	 * fill. Non-finite points are left out. stride > 1 keeps every stride-th row of 8 frames (counted
	 * from the oldest frame read; with `first` a multiple of 8 a row is one point per voice).
	 */
	fill(
		f0: ArrayLike<number>,
		a0: ArrayLike<number>,
		f1: ArrayLike<number> | null,
		a1: ArrayLike<number> | null,
		first: number,
		focus: number,
		stride = 1,
	): boolean {
		const n0 = Math.min(f0.length, a0.length);
		const n1 = f1 && a1 ? Math.min(f1.length, a1.length) : 0;
		const n = Math.min(this.cap, n0 + n1);
		this.counts.fill(0);
		this.tn.fill(0);
		let changed = n !== this.lastN || focus !== this.lastFocus;
		const sx = SQUARE.x;
		const sy = SQUARE.y;
		const sw = SQUARE.w / 2;
		const sh = SQUARE.h / 2;
		const rows = stride > 1 ? Math.floor(stride) : 1;
		for (let i = 0; i < n; i++) {
			if (rows > 1 && Math.floor(i / NV) % rows !== 0) {
				// a skipped row: not drawn, and not part of the change key
				this.key[2 * i] = -200000;
				this.key[2 * i + 1] = -200000;
				continue;
			}
			const fv = i < n0 ? Number(f0[i]) : Number(f1![i - n0]);
			const av = i < n0 ? Number(a0[i]) : Number(a1![i - n0]);
			let kx = -100000;
			let ky = -100000;
			const tv = (first + i) % NV;
			const tj = tv * this.rowCap + this.tn[tv];
			const tk = this.tn[tv] < this.rowCap;
			if (tk) {
				this.tx[2 * tj] = NaN;
				this.tx[2 * tj + 1] = NaN;
				this.tb[tj] = n > 1 ? Math.min(AGE_BUCKETS - 1, Math.floor((i / (n - 1)) * AGE_BUCKETS)) : AGE_BUCKETS - 1;
				this.tn[tv]++;
			}
			if (Number.isFinite(fv) && Number.isFinite(av)) {
				const x = sx + ((fv < -1 ? -1 : fv > 1 ? 1 : fv) + 1) * sw;
				const y = sy + (1 - (av < -1 ? -1 : av > 1 ? 1 : av)) * sh;
				const voice = (first + i) % NV;
				const g = voice === focus ? 1 : 0;
				const b = n > 1 ? Math.min(AGE_BUCKETS - 1, Math.floor((i / (n - 1)) * AGE_BUCKETS)) : AGE_BUCKETS - 1;
				const list = g * AGE_BUCKETS + b;
				const j = (list * this.cap + this.counts[list]) * 2;
				this.xy[j] = x;
				this.xy[j + 1] = y;
				this.counts[list]++;
				if (tk) {
					this.tx[2 * tj] = x;
					this.tx[2 * tj + 1] = y;
				}
				kx = Math.round(x * 2);
				ky = Math.round(y * 2);
			}
			this.key[2 * i] = kx;
			this.key[2 * i + 1] = ky;
			if (!changed && (kx !== this.lastKey[2 * i] || ky !== this.lastKey[2 * i + 1])) changed = true;
		}
		const t = this.lastKey;
		this.lastKey = this.key;
		this.key = t;
		this.lastN = n;
		this.lastFocus = focus;
		return changed;
	}

	/** Forget the last picture (the next fill reports a change). */
	invalidate(): void {
		this.lastN = -1;
	}
}

/**
 * The engine-state part of the scope's frame key: in the network view the read positions (arrows, to
 * 0.01 slot) and the slot values (node fill, to 1/100); in both views the focus voice's reads for the
 * footer (to 0.05, the footer shows 0.1).
 */
export function scopeStateKey(key: FrameKey, st: EngineState, view: number, focus: number): void {
	if (view === VIEW_NET) {
		for (let k = 0; k < NV; k++) {
			key.pushQ(st.frx[k], 0.01);
			key.pushQ(st.arx[k], 0.01);
			key.pushQ(Math.abs(st.slot[k]), 0.01);
		}
	}
	if (focus >= 0 && focus < NV) {
		key.pushQ(st.frx[focus], 0.05);
		key.pushQ(st.arx[focus], 0.05);
	}
	key.push(st.live ? 1 : 0);
}

/** Size of a FrameKey that holds scopeStateKey plus a few entry values. */
export const SCOPE_KEY_SIZE = 3 * NV + 16;
