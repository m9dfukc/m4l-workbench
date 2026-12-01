// chord_model: the laws of tg C "Chord" that its displays need (docs/variant-c.md), as pure functions (no
// Max API). Used by tg_c_voices.ts, tg_c_notes.ts and tg_c_scope.ts next to the shared models
// (engine_model.ts, voices_model.ts, scope_model.ts), which stay A's and unchanged.
// - the Ratio page: 16 ratio steps of the FM channel (gen/tg_c.genexpr rtab), snapping, text;
// - the inverse read curve and the default chain wiring (node k reads node k - 1);
// - the Band page as an offset from the key; note names (Live: MIDI 60 = C3);
// - the note row: what each node shows in Poly, Stack and Drone;
// - the scope footer of a node.
// Unit-tested in js/test/tg_c_model.test.ts; test/host/check_renders_c.py mirrors the default state.
// Not named tg_c_*.ts: tools/js-build.mjs builds every tg_*.ts in js/src as an entry.

import { CH_AMP, CH_BAND, CH_FREQ, CH_FM, NV, corr, solve, zoneLines, type Zone } from "./engine_model.ts";

/** Ratio steps of the Ratio page, in the order of the FM channel's 16 equal steps (gen/tg_c.genexpr rtab). */
export const RATIOS = [1 / 8, 1 / 4, 1 / 3, 1 / 2, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 12, 16];
export const RATIO_STEPS = RATIOS.length;
/** The step of ratio x1. */
export const RATIO_ONE = 4;

/** Mode (Param mode): 0 Poly, 1 Stack, 2 Drone (= A). */
export const MODE_POLY = 0;
export const MODE_STACK = 1;
export const MODE_DRONE = 2;
export const MODES = ["Poly", "Stack", "Drone"];

/** The Read Curve's default (A's alt). */
export const ALT_DEFAULT = 0.504;

/** Ratio step of an FM-channel value v at X/Y factor m (gen: clamp(floor(v m 16), 0, 15)). */
export function ratioIndex(v: number, m = 1): number {
	const x = Number.isFinite(v * m) ? v * m : 0;
	return Math.max(0, Math.min(RATIO_STEPS - 1, Math.floor(x * RATIO_STEPS)));
}

export function ratioOf(v: number, m = 1): number {
	return RATIOS[ratioIndex(v, m)];
}

/** The FM-channel value at the centre of step k (what a snapped bar holds). */
export function ratioValue(k: number): number {
	const i = Math.max(0, Math.min(RATIO_STEPS - 1, Math.round(k)));
	return (i + 0.5) / RATIO_STEPS;
}

/** A bar value snapped to the centre of its step (at factor 1). */
export function snapRatio(v: number): number {
	return ratioValue(ratioIndex(v, 1));
}

/** "×1", "×1.5", "×16", and below 1 "÷2", "÷3", "÷4", "÷8". */
export function ratioText(r: number): string {
	if (!(r > 0) || !Number.isFinite(r)) return "";
	if (r < 1) return `÷${Math.round(1 / r)}`;
	return `×${Number.isInteger(r) ? String(r) : String(Math.round(r * 100) / 100)}`;
}

/** The Freq Read value whose read position 8 corr(x, alt) is p (bisection; 0 and 8 exact). */
export function inverseRead(p: number, alt = ALT_DEFAULT): number {
	if (!(p > 0)) return 0;
	if (p >= 8) return 1;
	return solve((x) => 8 * corr(x, alt), p, 0, 1);
}

/** The default chain: node 1 reads the empty slot (Freq Read 1), node k reads node k - 1 (slot k - 2). */
export function chainFreqReads(alt = ALT_DEFAULT): number[] {
	const out = [1];
	for (let k = 2; k <= NV; k++) out.push(inverseRead(k - 2, alt));
	return out;
}

/** Band in Poly and Stack: the band-pass sits this many semitones from the key (gen: (v m - 0.5) 96). */
export function bandOffsetSt(v: number, m = 1): number {
	return (v * m - 0.5) * 96;
}

/** "key", "+12 st", "−7 st". */
export function bandText(st: number): string {
	if (!Number.isFinite(st)) return "";
	const r = Math.round(st);
	if (r === 0) return "key";
	return `${r > 0 ? "+" : "−"}${Math.abs(r)} st`;
}

const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

/** Note name as Live writes it (MIDI 60 = C3, 0 = C-2). */
export function noteName(n: number): string {
	if (!Number.isFinite(n)) return "";
	const k = Math.round(n);
	return `${NAMES[((k % 12) + 12) % 12]}${Math.floor(k / 12) - 2}`;
}

/**
 * Zone lines of a page in tg C. Drone: A's (engine_model.zoneLines). Poly / Stack: none on the Ratio
 * page (every bar carries its ratio as text; a line crossed the labels in the preview), the empty-slot
 * line on Freq and Amp as in A, and on Band the line where the band-pass sits on the key (value 0.5 / m).
 */
export interface ZoneC {
	value: number;
	mark: Zone["mark"] | "key";
}

export function zonesC(ch: number, m: number, power: number, alt: number, mode: number): ZoneC[] {
	if (mode === MODE_DRONE || ch === CH_FREQ || ch === CH_AMP) return zoneLines(ch, m, power, alt);
	const f = m > 1e-6 ? m : 1;
	let v: number;
	let mark: ZoneC["mark"];
	if (ch === CH_BAND) {
		v = 0.5 / f;
		mark = "key";
	} else return [];
	return v > 0 && v < 1 ? [{ value: v, mark }] : [];
}

/** One cell of the note row. state: held (gate open), release (closed, still sounding), off, none. */
export interface NoteCell {
	text: string;
	state: "held" | "release" | "off" | "none";
	/** envelope 0 .. 1 (brightness in the release) */
	level: number;
}

/** Below this envelope a node counts as silent (the engine's phase-reset threshold, ENVQ). */
export const ENV_SILENT = 0.001;

/**
 * The note row (gui.md-style 34-px cells under the voice columns). Poly: each node its own last note;
 * Stack: the most recent held note (largest stamp among open gates, else the most recent note) on every
 * node; Drone: no notes ("·"). notes/gates per node (gate = velocity, 0 = released), envs from the
 * state buffer (frames 48 - 55; null when unknown), stamps = the order the notes arrived (0 = never).
 */
export function noteCells(mode: number, notes: number[], gates: number[], envs: number[] | null, stamps: number[]): NoteCell[] {
	const out: NoteCell[] = [];
	if (mode === MODE_DRONE) {
		for (let k = 0; k < NV; k++) out.push({ text: "·", state: "none", level: 0 });
		return out;
	}
	let held = false;
	let best = -1;
	let last = -1;
	let lastStamp = 0;
	for (let k = 0; k < NV; k++) {
		if (gates[k] > 0) {
			held = true;
			if (best < 0 || stamps[k] > stamps[best]) best = k;
		}
		if (stamps[k] > lastStamp) {
			lastStamp = stamps[k];
			last = k;
		}
	}
	for (let k = 0; k < NV; k++) {
		const env = envs ? Math.max(0, Math.min(1, envs[k] || 0)) : 0;
		const src = mode === MODE_STACK ? (best >= 0 ? best : last) : k;
		const gate = mode === MODE_STACK ? held : gates[k] > 0;
		if (src < 0 || !(stamps[src] > 0)) {
			out.push({ text: "–", state: "none", level: 0 });
			continue;
		}
		const text = noteName(notes[src]);
		if (gate) out.push({ text, state: "held", level: envs ? env : 1 });
		else if (envs && env > ENV_SILENT) out.push({ text, state: "release", level: env });
		else out.push({ text, state: "off", level: 0 });
	}
	return out;
}

/** The scope footer of node k in Poly and Stack: "3 · ×1.5 · C3 · 2.0 / 8.0 · key · L 0.90", shortened to fit. */
export interface NodeUnits {
	voice: number;
	ratio: number;
	note: number | null;
	frx: number;
	arx: number;
	bandSt: number;
	level: number;
}

export function footerTextC(u: NodeUnits, maxw: number, measure: (s: string) => number): string {
	const head = `${u.voice + 1} · ${ratioText(u.ratio)}${u.note === null ? "" : ` · ${noteName(u.note)}`}`;
	const reads = `${u.frx.toFixed(1)} / ${u.arx.toFixed(1)}`;
	const band = bandText(u.bandSt);
	const lvl = `L ${u.level.toFixed(2)}`;
	const forms = [`${head} · ${reads} · ${band} · ${lvl}`, `${head} · ${reads} · ${band}`, `${head} · ${band}`, head];
	for (const s of forms) if (measure(s) <= maxw) return s;
	let t = forms[forms.length - 1];
	while (t.length > 1 && measure(`${t}…`) > maxw) t = t.slice(0, -1);
	return `${t}…`;
}

/** A mode message value as 0 .. 2 (anything else: Poly). */
export function modeOf(v: unknown): number {
	const m = Math.round(Number(v));
	return m === MODE_STACK || m === MODE_DRONE ? m : MODE_POLY;
}

/** Envelope frames of the state buffer (gen/tg_c.genexpr: frames 48 - 55), or null if the read has none. */
export const ST_ENV = 48;
export const STATE_FRAMES_C = 56;
export function decodeEnvs(a: ArrayLike<number> | null | undefined): number[] | null {
	if (!a || a.length < STATE_FRAMES_C) return null;
	const out: number[] = [];
	for (let k = 0; k < NV; k++) {
		const x = Number(a[ST_ENV + k]);
		out.push(Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0);
	}
	return out;
}
