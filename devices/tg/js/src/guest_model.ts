// guest_model: the laws of the variant tg D "Guest" that A's models do not have (docs/variant-d.md):
// the 64-frame state buffer of gen/tg_d.genexpr, where a read head lands (the table or the "In" band),
// the "In" zone line on the Freq and Amp pages, and the voices display's shorter bars. Pure: no Max API;
// unit-tested in js/test/tg_d_guest.test.ts. A's models (engine_model.ts, voices_model.ts) are imported,
// never changed.

import { CH_AMP, CH_FREQ, NV, corr, corr2, decodeState, decodeStateInto, solve, type EngineState } from "./engine_model.ts";
import type { FrameKey } from "./frame_model.ts";
import { BAR_H, BAR_Y, HEAD_EDGE, HEAD_X0, PITCH, clamp, oscY } from "./voices_model.ts";

// ---- the state buffer ---tgstate of tg_d (gen/tg_d.genexpr header) ----
export const GUEST_STATE_FRAMES = 64;
export const ST_GUEST = 48; // [48-55] the guest slots 8 .. 15 (the input band under voice 1 .. 8), -1 .. 1
export const ST_LISTEN = 56; // [56] Listen in slots (0 .. 8, ramped)
export const ST_FOLLOW = 57; // [57] the input's envelope x 4, clipped to 0 .. 1 (Follow's gain)
export const ST_BLEND = 58; // [58] Blend 0 .. 1
export const ST_MIX = 59; // [59] Mix 0 .. 1
/** The table's slots: 0 .. 7 the voices, 8 .. 15 the guest, 16 on empty. */
export const GUEST0 = 8;
export const EMPTY0 = 16;
export const LISTEN_MAX = 8;

export interface GuestState {
	/** A's frames 0 - 47; its frx / arx are clipped to 0 .. 8 there, so use rf / ra below */
	base: EngineState;
	/** freq / amp read positions with Listen added, 0 .. 64 */
	rf: number[];
	ra: number[];
	guest: number[];
	listen: number;
	follow: number;
	blend: number;
	mix: number;
}

function fin(x: unknown): number {
	const n = Number(x);
	return Number.isFinite(n) ? n : 0;
}

export function emptyGuest(): GuestState {
	return {
		base: decodeState(null),
		rf: new Array<number>(NV).fill(0),
		ra: new Array<number>(NV).fill(0),
		guest: new Array<number>(NV).fill(0),
		listen: 0,
		follow: 0,
		blend: 0,
		mix: 0,
	};
}

/** Decode a peek of the 64 state frames of tg_d (short or garbage input gives zeros). */
export function decodeGuest(a: ArrayLike<number> | null | undefined): GuestState {
	const s = emptyGuest();
	if (!a) return s;
	s.base = decodeState(a);
	const at = (i: number): number => (i < a.length ? fin(a[i]) : 0);
	for (let v = 0; v < NV; v++) {
		s.rf[v] = clamp(at(16 + v), 0, 64);
		s.ra[v] = clamp(at(24 + v), 0, 64);
		s.guest[v] = clamp(at(ST_GUEST + v), -1, 1);
	}
	s.listen = clamp(at(ST_LISTEN), 0, LISTEN_MAX);
	s.follow = clamp(at(ST_FOLLOW), 0, 1);
	s.blend = clamp(at(ST_BLEND), 0, 1);
	s.mix = clamp(at(ST_MIX), 0, 1);
	return s;
}

/** Decode into an existing state (no allocation; the displays decode 20 times a second). A garbage or
 * missing buffer keeps the last state. */
export function decodeGuestInto(a: ArrayLike<number> | null | undefined, s: GuestState): GuestState {
	if (!a) return s;
	decodeStateInto(a, s.base);
	const at = (i: number): number => (i < a.length ? fin(a[i]) : 0);
	for (let v = 0; v < NV; v++) {
		s.rf[v] = clamp(at(16 + v), 0, 64);
		s.ra[v] = clamp(at(24 + v), 0, 64);
		s.guest[v] = clamp(at(ST_GUEST + v), -1, 1);
	}
	s.listen = clamp(at(ST_LISTEN), 0, LISTEN_MAX);
	s.follow = clamp(at(ST_FOLLOW), 0, 1);
	s.blend = clamp(at(ST_BLEND), 0, 1);
	s.mix = clamp(at(ST_MIX), 0, 1);
	return s;
}

/** Where a read head at table position p is drawn: in the table bands (slots 0 .. 8, as A), in the "In"
 * band (slots 8 .. 16: the guest slot under that column), or parked at the right edge beyond slot 16 (the
 * empty entries). A read between slots 7 and 8 interpolates into the guest slot under voice 1 once
 * Listen is up; it stays in the table band (A's edge position) until it crosses 8. */
export type HeadRow = "table" | "in" | "parked";

export function headPlace(p: number): { row: HeadRow; x: number } {
	if (!(p >= 0)) return { row: "table", x: HEAD_X0 };
	if (p < GUEST0) return { row: "table", x: p < 7.5 ? HEAD_X0 + p * PITCH : HEAD_EDGE };
	if (p < EMPTY0) {
		const q = p - GUEST0;
		return { row: "in", x: q < 7.5 ? HEAD_X0 + q * PITCH : HEAD_EDGE };
	}
	return { row: "parked", x: HEAD_EDGE };
}

/**
 * The "In" zone line of the Freq and Amp pages: the bar value above which a voice's read position plus
 * Listen reaches the guest half (position >= 8), at X/Y factor m and Read Curve alt. null on the other
 * pages, while Listen is (nearly) 0, and when the line lies outside 0 < value < 1. At Listen 8 every bar
 * reads the input (value 0: no line).
 */
export function inZone(ch: number, m: number, alt: number, listen: number): number | null {
	if ((ch !== CH_FREQ && ch !== CH_AMP) || !(listen > 0.01)) return null;
	const target = (GUEST0 - listen) / 8;
	if (target <= 0) return null;
	const f = m > 1e-6 ? m : 1;
	const fn = ch === CH_FREQ ? (x: number) => corr(x, alt) : (x: number) => corr2(x, alt);
	const v = solve(fn, target) / f;
	return v > 0 && v < 1 ? v : null;
}

// ---- the voices display of D: an "In" band under the two table bands, bars 62 px instead of 68 ----
// D keeps v0.1's two table bands (face y 20-23 freq, 25-28 amp) with constants of its own: tg A's
// voices display went to one band in face revision r2 (gui.md §4.1), D was not redesigned (R2).
export const D_FB_Y = 13;
export const D_AB_Y = 18;
export const D_BAND_H = 4;
export const IN_Y = 23; // face y 30 - 33
export const IN_H = 4;
export const DBAR_Y = 30; // face y 37 - 98
export const DBAR_H = 62;

/** A y on D's bars mapped to the same bar value on A's bars (so voices_model's gestures work unchanged). */
export function toModelY(y: number): number {
	return BAR_Y + BAR_H - ((DBAR_Y + DBAR_H - y) * (BAR_H - 1)) / (DBAR_H - 1);
}

/** Top edge of a bar of value v on D's bars. */
export function dBarTop(v: number): number {
	return DBAR_Y + DBAR_H - clamp(v, 0, 1) * (DBAR_H - 1);
}

/** y of a zone line at bar value v on D's bars (a whole pixel + 0.5). */
export function dZoneY(v: number): number {
	return Math.round(dBarTop(v)) + 0.5;
}

/** Whether a press at y starts an edit on D's bars (the bars and a 3-px margin above them). */
export function dInBars(y: number, h: number): boolean {
	return y >= DBAR_Y - 3 && y < h;
}

/** The NET view's top node (A: the empty slot ∅). In D every read past slot 8 lands there (scope_model's ring
 * clamps positions at 8); once Listen has faded the guest slots in (Listen >= 0.5 slots: half weight), what
 * lies there is the input, so the node is drawn as "In" with the guest slots' mean magnitude as its fill. */
export function topNode(listen: number, guest: number[]): { label: "in" | "null"; level: number } {
	if (!(listen >= 0.5)) return { label: "null", level: 0 };
	let s = 0;
	for (const g of guest) s += Math.abs(g);
	return { label: "in", level: guest.length ? Math.min(1, s / guest.length) : 0 };
}

// ---- redraw keys (frame_model.ts): what a frame of D's displays shows, quantised to a pixel ----

/** D's voices display: A's voicesStateKey plus the "In" band (the guest slots), the heads by row and
 * pixel (they move with Listen, also between the bands) and Listen itself (the "In" zone line). */
export function guestVoicesKey(key: FrameKey, g: GuestState, chan: number): void {
	const st = g.base;
	for (let k = 0; k < NV; k++) {
		key.pushQ(oscY(st.osc[k]), 0.5);
		key.pushQ(st.slot[k], 1 / 64);
		key.pushQ(g.guest[k], 1 / 64);
		const hf = headPlace(g.rf[k]);
		const ha = headPlace(g.ra[k]);
		key.push(Math.round(hf.x) + (hf.row === "in" ? 1000 : hf.row === "parked" ? 2000 : 0));
		key.push(Math.round(ha.x) + (ha.row === "in" ? 1000 : ha.row === "parked" ? 2000 : 0));
	}
	key.pushQ(st.xyf[chan] ?? 1, 0.01);
	key.pushQ(g.listen, 0.02);
}

/** Size of a FrameKey for guestVoicesKey plus a few entry values. */
export const GUEST_VOICES_KEY_SIZE = 5 * NV + 16;

/** What D's NET view adds to A's scope key (scopeStateKey, fed with D's real read positions): the top node
 * (∅ or In) and its fill. */
export function guestScopeKey(key: FrameKey, g: GuestState): void {
	const t = topNode(g.listen, g.guest);
	key.push(t.label === "in" ? 1 : 0);
	key.pushQ(t.level, 1 / 64);
}

/** Entries guestScopeKey adds. */
export const GUEST_SCOPE_KEY_EXTRA = 2;
