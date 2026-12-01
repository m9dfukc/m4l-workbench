// net_model: the network view of tg's scope display as an editor (hocket_scope.ts, gui.md §4.2, G14):
// tail tracks and arrows, hit-testing of tails, the pointer -> read position mapping (snap / fine), the
// inverse of the read curves (read position -> Freq Read / Amp Read value at the current Read Curve and
// X/Y factor) and the reachable range. Pure: no Max API; unit-tested in js/test/net.test.ts.
// Kept apart from scope_model.ts on purpose: variant D's scope (tg_d_scope.ts) imports scope_model, and
// its bundle should not change with A's editor.
// Coordinates are local to the scope box (as scope_model).

import { CH_AMP, CH_FREQ, NV, corr, corr2, solve } from "./engine_model.ts";
import { NET_CX, NET_CY, NET_R, NODE_R, clamp, ringAngle, ringPoint } from "./scope_model.ts";

/** Read positions run from 0 (slot of voice 1) to 8 (the empty slot ∅ at the top of the ring). */
export const POS_MAX = 8;

/** Tail tracks inside the ring: freq tails on the outer one, amp tails on the inner one (px from the centre). */
export const TRACK_F = NET_R - 14;
export const TRACK_A = NET_R - 22;
/** Where the arrows end: just short of the target node's edge, so the head is not covered by the node. */
export const HEAD_R = NET_R - NODE_R - 1.5;
/** The freq / amp arrows of one voice end this many ring positions apart, so both heads show. */
export const HEAD_SPREAD = 0.1;
/** A read closer than this (in positions) to the voice's own slot is drawn as a self-loop. */
export const SELF_LOOP = 0.35;
/** Radius of a tail marker (others / the focus voice) and of its hit zone along the track (px). */
export const TAIL_R = 2.2;
export const TAIL_R_FOCUS = 3;
export const TAIL_HIT = 6;

/** The radius of a channel's tail track (CH_FREQ or CH_AMP). */
export function trackR(ch: number): number {
	return ch === CH_AMP ? TRACK_A : TRACK_F;
}

/** Where a tail sits: read position pos on the channel's track. */
export function tailPoint(pos: number, ch: number): [number, number] {
	return ringPoint(pos, trackR(ch));
}

/** Where the arrow of voice k (0-based) for channel ch ends (freq a little before, amp a little after). */
export function headPoint(k: number, ch: number): [number, number] {
	return ringPoint(k + (ch === CH_AMP ? HEAD_SPREAD : -HEAD_SPREAD), HEAD_R);
}

/** Distance in ring positions between two positions (the ring has 9 places, 0 .. 8, wrapping). */
export function ringDist(a: number, b: number): number {
	const d = Math.abs(a - b) % 9;
	return Math.min(d, 9 - d);
}

/**
 * The arrow of voice k for channel ch from read position pos, flattened to n + 1 points: a quadratic curve
 * from the tail (on the channel's track) to the head (at the node's edge), pulled towards the centre. A read
 * of the voice's own slot (within SELF_LOOP) is a small loop on the inside of the node instead.
 */
export function netArrow(pos: number, k: number, ch: number, n = 24): number[][] {
	const [sx, sy] = tailPoint(pos, ch);
	const pts: number[][] = [];
	if (ringDist(pos, k) < SELF_LOOP) {
		// self-loop: a small circle between the tail and the node's edge
		const a = ringAngle(k);
		const r0 = trackR(ch);
		const lr = (HEAD_R - r0) / 2 + 3;
		const cx = NET_CX + Math.cos(a) * (r0 + (HEAD_R - r0) / 2 - 3);
		const cy = NET_CY + Math.sin(a) * (r0 + (HEAD_R - r0) / 2 - 3);
		for (let i = 0; i <= n; i++) {
			const t = a + Math.PI + (2 * Math.PI * i) / n;
			pts.push([cx + Math.cos(t) * lr, cy + Math.sin(t) * lr]);
		}
		return pts;
	}
	const [tx, ty] = headPoint(k, ch);
	const mx = (sx + tx) / 2;
	const my = (sy + ty) / 2;
	const qx = mx + (NET_CX - mx) * 0.55;
	const qy = my + (NET_CY - my) * 0.55;
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const u = 1 - t;
		pts.push([u * u * sx + 2 * u * t * qx + t * t * tx, u * u * sy + 2 * u * t * qy + t * t * ty]);
	}
	return pts;
}

/** An arrowhead (triangle, 3 points) at the end of a polyline, pointing along its last segment. */
export function arrowHead(pts: number[][], len = 5, half = 2.5): number[][] {
	const b = pts[pts.length - 1];
	let a = pts[pts.length - 2];
	for (let i = pts.length - 2; i >= 0; i--) {
		a = pts[i];
		if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= 2) break;
	}
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	const l = Math.hypot(dx, dy) || 1;
	const ux = dx / l;
	const uy = dy / l;
	return [
		[b[0], b[1]],
		[b[0] - ux * len - uy * half, b[1] - uy * len + ux * half],
		[b[0] - ux * len + uy * half, b[1] - uy * len - ux * half],
	];
}

// ---- pointer -> read position ------------------------------------------------------------------

/**
 * The read position under the pointer, from its angle around the ring centre (the radius does not matter
 * while dragging). The arc between ∅ (top, 8) and node 1 (0) belongs to the nearer end. snap: whole
 * positions (a node or ∅); otherwise continuous, to 0.01.
 */
export function posAt(x: number, y: number, snap: boolean): number {
	const deg = (Math.atan2(y - NET_CY, x - NET_CX) * 180) / Math.PI; // -180 .. 180, 0 = right, y down
	// ringAngle(pos) = -90 + (pos + 1) 40 degrees: pos = (deg + 90) / 40 - 1, taken in [-1, 8)
	let p = ((((deg + 90) / 40 - 1 + 1) % 9) + 9) % 9 - 1;
	if (p < 0) p = p < -0.5 ? POS_MAX : 0; // the dead arc between ∅ and node 1
	p = clamp(p, 0, POS_MAX);
	return snap ? Math.round(p) : Math.round(p * 100) / 100;
}

// ---- the read curves and their inverse -----------------------------------------------------------

/** The factor the engine uses: 1 when none is known (DSP off). */
function factorOf(m: number): number {
	return m > 1e-6 && Number.isFinite(m) ? m : 1;
}

/** The read curve of a channel: the share 0 .. 1 of the way to ∅ for x = value x factor. */
export function readCurve(ch: number, x: number, alt: number): number {
	return ch === CH_AMP ? corr2(x, alt) : corr(x, alt);
}

/** The read position of a value at factor m and Read Curve alt (the engine's frxt / arxt target, not clipped). */
export function readPos(ch: number, v: number, m: number, alt: number): number {
	return POS_MAX * readCurve(ch, v * factorOf(m), alt);
}

/** The furthest read position a value in 0 .. 1 reaches at factor m (POS_MAX when ∅ is reachable). */
export function posReach(ch: number, m: number, alt: number): number {
	return Math.min(POS_MAX, readPos(ch, 1, m, alt));
}

export interface ReadTarget {
	/** the value to write (0 .. 1, to 7 decimals: at Read Curve 1 a whole position near 0 needs them) */
	value: number;
	/** the read position it gives (clipped to the reachable range) */
	pos: number;
	/** true when the wanted position was out of reach and the value stopped at 1 */
	clipped: boolean;
}

/**
 * The value of Freq Read (ch = CH_FREQ) or Amp Read (CH_AMP) whose read position is pos at factor m and
 * Read Curve alt: the inverse of readPos. ∅ (pos 8) gives value 1, the top of the range, which reads ∅
 * at every factor >= 1. A position beyond reach (factor < 1) gives 1 and the reachable end.
 */
export function valueForPos(ch: number, pos: number, m: number, alt: number): ReadTarget {
	const f = factorOf(m);
	const reach = posReach(ch, f, alt);
	const want = clamp(pos, 0, POS_MAX);
	if (want >= POS_MAX && reach >= POS_MAX) return { value: 1, pos: POS_MAX, clipped: false };
	if (want > reach + 1e-9) return { value: 1, pos: reach, clipped: true };
	if (want <= 0) return { value: 0, pos: 0, clipped: false };
	const x = solve((t) => readCurve(ch, t, alt), want / POS_MAX, 0, 1);
	const value = clamp(Math.round((x / f) * 1e7) / 1e7, 0, 1);
	return { value, pos: Math.min(POS_MAX, readPos(ch, value, f, alt)), clipped: false };
}

// ---- hit-testing of tails -----------------------------------------------------------------------

export interface TailHit {
	voice: number;
	ch: number;
}

/**
 * The tail under (x, y): the track is chosen by the radius (freq outer, amp inner), then the tail nearest
 * along the track within TAIL_HIT px. Several tails on one spot (all voices read the same place): the
 * focus voice wins if its tail is in reach, else the nearest, else the lowest voice. pos[ch][k] = the
 * read position drawn for voice k. null when no tail is there.
 */
export function tailAt(x: number, y: number, pos: number[][], focus: number): TailHit | null {
	const r = Math.hypot(x - NET_CX, y - NET_CY);
	const mid = (TRACK_F + TRACK_A) / 2;
	let ch: number;
	if (r >= mid && r < TRACK_F + TAIL_HIT) ch = CH_FREQ;
	else if (r < mid && r > TRACK_A - TAIL_HIT) ch = CH_AMP;
	else return null;
	let best = -1;
	let bestD = Infinity;
	for (let k = 0; k < NV; k++) {
		const [tx, ty] = tailPoint(pos[ch][k], ch);
		const d = Math.hypot(x - tx, y - ty);
		if (d > TAIL_HIT) continue;
		if (k === focus) return { voice: k, ch };
		if (d < bestD - 1e-9) {
			bestD = d;
			best = k;
		}
	}
	return best >= 0 ? { voice: best, ch } : null;
}

/** Footer text of a rewiring drag: "3 reads 6 (freq) · 0.62", "3 reads empty (amp) · 1.00", "… · 1.00 max". */
export function rewireText(voice: number, ch: number, t: ReadTarget, snapped: boolean): string {
	const name = ch === CH_FREQ ? "freq" : "amp";
	let src: string;
	if (t.pos >= POS_MAX - 1e-6) src = "empty";
	else if (snapped && !t.clipped && Math.abs(t.pos - Math.round(t.pos)) < 0.005) src = String(Math.round(t.pos) + 1);
	else src = `pos ${t.pos.toFixed(2)}`;
	return `${voice + 1} reads ${src} (${name}) · ${t.value.toFixed(2)}${t.clipped ? " max" : ""}`;
}
