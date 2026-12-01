// engine_model: what the displays need to know about tg's engine, as pure functions (no Max API).
// - the adapter laws of gen/tg.genexpr (corr, the FM / Band pitch, the read positions), so the
//   displays can draw zone lines and units without asking gen~;
// - the layout of the state buffer ---tgstate and the scope ring ---tgscope (gui.md §4), and their
//   decoding;
// - the parameter names (overnight-2026-12-01.md N2).
// Unit-tested in js/test/engine_model.test.ts.

/** Voices and channels. Channel order = the Edit Channel tab (gui.md §3.1): FM, Freq, Amp, Band. */
export const NV = 8;
export const CHANNELS = ["FM", "Freq", "Amp", "Band"] as const;
/** gen~ Param prefix per channel (N2): fm1..8, fr1..8, ar1..8, bd1..8. */
export const CH_PREFIX = ["fm", "fr", "ar", "bd"] as const;
export const CH_FM = 0;
export const CH_FREQ = 1;
export const CH_AMP = 2;
export const CH_BAND = 3;

/** Macro X / Y (N2): 0 .. 0.7, centre 0.35355. */
export const MACRO_MAX = 0.7;
export const MACRO_CENTER = 0.35355;

/** Pitch of 20 Hz (the FM page's rhythm/tone line; the Band page's lower end). */
export const P20 = 69 + 12 * Math.log2(20 / 440);

/** corr(x, s) = (1 - s) x^4 + s x^(1/4), x clipped at 0 (tg.genexpr adapter; the original's POWER/ALT). */
export function corr(x: number, s: number): number {
	const v = Math.max(0, x);
	return (1 - s) * v * v * v * v + s * Math.sqrt(Math.sqrt(v));
}

/** The Amp Read curve: the read law with the shape swapped (tg.genexpr arxt). */
export function corr2(x: number, s: number): number {
	const v = Math.max(0, x);
	return (1 - s) * Math.sqrt(Math.sqrt(v)) + s * v * v * v * v;
}

export function hzOfPitch(p: number): number {
	return 440 * Math.pow(2, (p - 69) / 12);
}

/** FM frequency in Hz of a voice: value v, X/Y factor m, FM Curve (power). */
export function fmHz(v: number, m: number, power: number): number {
	return hzOfPitch(Math.min(216 * corr(v * m, power) - 80, 250));
}

/** Band-pass frequency in Hz: value v, X/Y factor m. */
export function bandHz(v: number, m: number): number {
	return hzOfPitch(216 * v * m - 80);
}

/** Freq read position 0 .. 8 (target of the 500 ms smoother) from value, factor and Read Curve (alt). */
export function freqRead(v: number, m: number, alt: number): number {
	return 8 * corr(v * m, alt);
}

/** Amp read position 0 .. 8. */
export function ampRead(v: number, m: number, alt: number): number {
	return 8 * corr2(v * m, alt);
}

/** x in [lo, hi] with fn(x) = target for an increasing fn (bisection). */
export function solve(fn: (x: number) => number, target: number, lo = 0, hi = 2): number {
	let a = lo;
	let b = hi;
	for (let i = 0; i < 60; i++) {
		const m = (a + b) / 2;
		if (fn(m) < target) a = m;
		else b = m;
	}
	return (a + b) / 2;
}

/** A zone line on the bars (gui.md §4.1): the bar value where it lies and its mark. */
export interface Zone {
	value: number;
	mark: "20 Hz" | "null";
}

/**
 * Zone lines of a channel page, moving with the X/Y factor m and the curves (gui.md §4.1): FM and Band
 * the 20 Hz line, Freq and Amp the line where the read position reaches 7 (the empty slot follows).
 * Only lines inside 0 < value < 1 are returned.
 */
export function zoneLines(ch: number, m: number, power: number, alt: number): Zone[] {
	const f = m > 1e-6 ? m : 1;
	let v: number;
	let mark: Zone["mark"];
	if (ch === CH_FM) {
		v = solve((x) => corr(x, power), (P20 + 80) / 216) / f;
		mark = "20 Hz";
	} else if (ch === CH_FREQ) {
		v = solve((x) => corr(x, alt), 7 / 8) / f;
		mark = "null";
	} else if (ch === CH_AMP) {
		v = solve((x) => corr2(x, alt), 7 / 8) / f;
		mark = "null";
	} else {
		v = (P20 + 80) / 216 / f;
		mark = "20 Hz";
	}
	return v > 0 && v < 1 ? [{ value: v, mark }] : [];
}

/** The FM page's hatched band "beyond audio": bar values above 1 / m while m > 1, else null. */
export function beyondAudio(ch: number, m: number): { lo: number; hi: number } | null {
	if (ch !== CH_FM || !(m > 1)) return null;
	return { lo: 1 / m, hi: 1 };
}

// ---- the state buffer ---tgstate (engine-interface.md §5.1, which refines gui.md §4) ----

export const STATE_FRAMES = 48;
export const ST_OSC = 0; // [0-7] raw oscillator per voice (Par Sync output), -1 .. 1
export const ST_SLOT = 8; // [8-15] table slots (voice outputs)
export const ST_FRX = 16; // [16-23] smoothed freq read positions 0 .. 8
export const ST_ARX = 24; // [24-31] smoothed amp read positions 0 .. 8
export const ST_XYF = 32; // [32-35] X/Y factors in the engine's channel order Freq, Amp, FM, Band
export const ST_RESET = 36; // [36-43] sync-reset counters per voice (+1 per pulse, wrap after 65535)
/** r3 (tg A, 49 frames): [48] the L/R ring's write index (tgscope channels 2, 3) */
export const ST_LR = 48;
export const ST_RING = 44; // [44] scope ring write index: the frame the next write starts at (multiple of 8)
export const ST_D = 45; // [45] the scope's write interval D in samples
export const ST_BPM = 46; // [46] the tempo the engine uses
export const ST_PLAY = 47; // [47] transport playing 0 / 1
/** Buffer offset (from ST_XYF) of each face channel FM, Freq, Amp, Band (engine order Freq, Amp, FM, Band). */
export const XYF_FRAME = [2, 0, 1, 3];

export const RING_FRAMES = 2048;
/**
 * Ring frames drawn per scope frame (all voices; a multiple of 8). gen~ writes 3000 points per voice
 * and second at any sample rate (D = round(16 sr / 48000), engine-interface.md §5.2). 1200 frames
 * (50 ms, gui.md §4.2) were the first choice; the Live test (2026-12-01, §2.6) asked for less work per
 * frame, so 640 frames = 80 points per voice, about 27 ms: the newest stretch of each figure. The
 * `persist` message sets it per display.
 */
export const PERSIST_FRAMES = 640;

/**
 * Rows of 8 ring frames (one point per voice) drawn per row read: 2 draws every other row, so the
 * scope's trail keeps its 27-ms extent with half the squares. Displays round 3 (docs/display-cost.md):
 * the dots are the scope's paint cost; stride 2 took 33-36 % off the scope's time per second at 15 fps.
 */
export const SCOPE_STRIDE = 2;
/** r3 trail (tg A; the original's XY "Scope" fades over 50 ms, inventory.md; the user chose 20 ms): 20 ms of
 * ring frames at the engine's D (16 samples at 48 kHz: 60 rows of 8), every SCOPE_STRIDE-th row joined by a line */
export const TRAIL_FRAMES = 480;

export interface EngineState {
	osc: number[];
	slot: number[];
	frx: number[];
	arx: number[];
	/** X/Y factor per face channel (FM, Freq, Amp, Band); 1 when the buffer holds none (DSP off: 0) */
	xyf: number[];
	resets: number[];
	ring: number;
	/** the scope's write interval in samples (0 = unknown) */
	d: number;
	bpm: number;
	playing: boolean;
	/** true when the buffer looked written (any factor > 0) */
	live: boolean;
}

function fin(x: unknown): number {
	const n = Number(x);
	return Number.isFinite(n) ? n : 0;
}

export function emptyState(): EngineState {
	return {
		osc: new Array<number>(NV).fill(0),
		slot: new Array<number>(NV).fill(0),
		frx: new Array<number>(NV).fill(0),
		arx: new Array<number>(NV).fill(0),
		xyf: [1, 1, 1, 1],
		resets: new Array<number>(NV).fill(0),
		ring: 0,
		d: 0,
		bpm: 0,
		playing: false,
		live: false,
	};
}

/** Decode a peek of the 48 state frames (short or garbage input gives zeros). */
export function decodeState(a: ArrayLike<number> | null | undefined): EngineState {
	return decodeStateInto(a, emptyState());
}

function at(a: ArrayLike<number>, i: number): number {
	return i < a.length ? fin(a[i]) : 0;
}

/**
 * decodeState into an existing state object (no allocation; the displays call it on every timer
 * tick). Missing input leaves s as it is.
 */
export function decodeStateInto(a: ArrayLike<number> | null | undefined, s: EngineState): EngineState {
	if (!a) return s;
	for (let v = 0; v < NV; v++) {
		s.osc[v] = Math.max(-1, Math.min(1, at(a, ST_OSC + v)));
		s.slot[v] = Math.max(-1, Math.min(1, at(a, ST_SLOT + v)));
		s.frx[v] = Math.max(0, Math.min(8, at(a, ST_FRX + v)));
		s.arx[v] = Math.max(0, Math.min(8, at(a, ST_ARX + v)));
		s.resets[v] = at(a, ST_RESET + v);
	}
	let live = false;
	for (let c = 0; c < 4; c++) {
		const f = at(a, ST_XYF + XYF_FRAME[c]);
		if (f > 0) live = true;
		s.xyf[c] = f > 0 ? f : 1;
	}
	s.live = live;
	const r = Math.floor(at(a, ST_RING));
	s.ring = ((r % RING_FRAMES) + RING_FRAMES) % RING_FRAMES;
	s.d = Math.max(0, at(a, ST_D));
	s.bpm = Math.max(0, at(a, ST_BPM));
	s.playing = at(a, ST_PLAY) > 0.5;
	return s;
}

/** Voices whose sync-reset counter changed since the previous read (0-based). */
export function changedResets(prev: number[] | null, cur: number[]): number[] {
	if (!prev) return [];
	const out: number[] = [];
	for (let v = 0; v < NV; v++) if (cur[v] !== prev[v]) out.push(v);
	return out;
}

/**
 * The ring spans to read for the newest `count` frames before the write index w (the next frame
 * gen~ writes), oldest first, split where the ring wraps.
 */
export function ringSpans(w: number, count: number, size = RING_FRAMES): { start: number; n: number }[] {
	const n = Math.max(0, Math.min(size, Math.floor(count)));
	if (n === 0) return [];
	const end = ((Math.floor(w) % size) + size) % size; // exclusive
	const start = (end - n + size) % size;
	if (start < end) return [{ start, n }];
	if (end === 0) return [{ start, n }];
	return [
		{ start, n: size - start },
		{ start: 0, n: end },
	];
}

export interface Dot {
	voice: number;
	x: number;
	y: number;
	/** 0 = oldest drawn, 1 = newest */
	age: number;
}

/**
 * Dots of the scope from ring frames read oldest first: frames[i] = (f, a) of absolute ring frame
 * first + i, which belongs to voice (first + i) mod 8. Non-finite points are skipped.
 */
export function ringDots(f: ArrayLike<number>, a: ArrayLike<number>, first: number, size = RING_FRAMES): Dot[] {
	const n = Math.min(f.length, a.length);
	const out: Dot[] = [];
	for (let i = 0; i < n; i++) {
		const x = Number(f[i]);
		const y = Number(a[i]);
		if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
		const frame = (first + i) % size;
		out.push({ voice: frame % NV, x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)), age: n > 1 ? i / (n - 1) : 1 });
	}
	return out;
}

/** The gen~ / parameter message name of channel ch, voice v (0-based): "fm1" .. "bd8". */
export function paramName(ch: number, v: number): string {
	return `${CH_PREFIX[ch]}${v + 1}`;
}

/** Parse a parameter message name: { ch, v } for fm1..bd8, { lvl: v } for lvl1..8, else null. */
export function parseParamName(name: string): { ch: number; v: number } | { lvl: number } | null {
	const m = /^(fm|fr|ar|bd|lvl)([1-8])$/.exec(String(name));
	if (!m) return null;
	const v = Number(m[2]) - 1;
	if (m[1] === "lvl") return { lvl: v };
	return { ch: CH_PREFIX.indexOf(m[1] as (typeof CH_PREFIX)[number]), v };
}

/** The voice's values in units for the scope footer (gui.md §4.2, G3). */
export interface VoiceUnits {
	voice: number;
	fm: number;
	frx: number;
	arx: number;
	band: number;
	level: number;
}

/**
 * Footer text of a voice, the longest form that fits (gui.md §4.2 "shortened with … to fit"; G3 puts
 * the Level here, so it outlasts the word "reads"):
 * "3 · 39.2 Hz · reads 3.8 / 3.5 · 641 Hz · L 0.90", then "3 · 39.2 Hz · 3.8 / 3.5 · 641 Hz · L 0.90",
 * then without the level, then cut with "…".
 */
export function footerText(u: VoiceUnits, maxw: number, measure: (s: string) => number): string {
	const head = `${u.voice + 1} · ${hzShort(u.fm)}`;
	const reads = `${u.frx.toFixed(1)} / ${u.arx.toFixed(1)}`;
	const band = hzShort(u.band);
	const lvl = `L ${u.level.toFixed(2)}`;
	const forms = [
		`${head} · reads ${reads} · ${band} · ${lvl}`,
		`${head} · ${reads} · ${band} · ${lvl}`,
		`${head} · ${reads} · ${band}`,
	];
	for (const s of forms) if (measure(s) <= maxw) return s;
	let t = forms[forms.length - 1];
	while (t.length > 1 && measure(`${t}…`) > maxw) t = t.slice(0, -1);
	return `${t}…`;
}

/** Hz with one decimal at most, kHz above 1 kHz ("39.2 Hz", "1.2 kHz", "0.42 Hz"). */
export function hzShort(f: number): string {
	if (!Number.isFinite(f)) return "";
	if (f >= 1000) return `${(f / 1000).toFixed(1)} kHz`;
	if (f >= 100) return `${Math.round(f)} Hz`;
	if (f >= 1) return `${f.toFixed(1)} Hz`;
	return `${f.toFixed(2)} Hz`;
}

/** The page column's X/Y factor text (gui.md §3.1, a live.comment set by the shell): "×1.12". */
export function factorText(m: number): string {
	return `×${(Number.isFinite(m) ? m : 1).toFixed(2)}`;
}
