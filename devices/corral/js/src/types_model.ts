// Interfaces between a concept (core.ts, dsp.ts, face.ts) and the frame. Read this file first.
//
//   core.ts  exports `core: Core<S, C, M>`   pure pattern logic: which note starts at grid step k
//   dsp.ts   exports `dsp: DspDef`           sample loop: turns notes into sound
//   face.ts  exports `face: Face<S, C, U>`   draws the 169-px strip, handles the mouse
//
// Data flow (as in the real device, gen~ -> buffer~ -> v8):
//   user edits S -> compile -> C -> step(k) -> notes -> dsp -> audio + a few display floats -> face

/** Parameter values by id. The same object lives as long as the engine; read it, never replace it. */
export type Params = Record<string, number>;

export type Unit = "int" | "float" | "%" | "dB" | "Hz" | "ms" | "st" | "oct" | "none";

/** One Live parameter (automatable, stored). */
export interface ParamDef {
	id: string;
	/** short name drawn on the face ("Decay") */
	name: string;
	/** full name for Info View and automation; default = name */
	long?: string;
	/** enum: the item names; min/max are then 0 .. n-1 */
	labels?: string[];
	min?: number;
	max?: number;
	def: number;
	/** whole numbers only */
	int?: boolean;
	/** Live's exponent: value = min + (max-min) * pos^exp. 1 = linear */
	exp?: number;
	unit?: Unit;
	/** own value text */
	fmt?: (v: number) => string;
	/** Info View text: one or two plain sentences */
	info: string;
}

/** What Live gives the device: tempo, the Set's scale, held MIDI notes. */
export interface Host {
	bpm: number;
	/** 0 = C .. 11 = B */
	root: number;
	scaleName: string;
	/** semitones of the scale above the root, ascending, first = 0 */
	scale: number[];
	/** held MIDI notes, ascending (the page's keyboard) */
	held: number[];
}

/** Read-only context handed to every core function. */
export interface Ctx {
	p: Params;
	host: Host;
}

/** What a core emits for a note that starts in this step. */
export interface NoteOut {
	voice: number;
	/** scale degree, 0 = root in the octave of MIDI 48 (Live's C2); may be negative or beyond one octave */
	degree: number;
	/** shift in octaves */
	octave?: number;
	/** take this MIDI pitch instead of degree (held chords) */
	midi?: number;
	/** length in beats (quarter notes) */
	len: number;
	/** 0..1 */
	vel: number;
	/** start this many beats after the grid step (0 <= delay < grid): swing, triplets inside a step */
	delay?: number;
	/** free numbers for the dsp (partial masks, pan, brightness ...) */
	x?: number[];
}

/** A resolved note (event log, face, dsp). */
export interface Note {
	voice: number;
	degree: number;
	octave: number;
	midi: number;
	hz: number;
	/** start in beats since transport start */
	beat: number;
	/** grid step it belongs to */
	step: number;
	len: number;
	vel: number;
	x: number[];
	/** length in samples at the current tempo (engine only) */
	samples: number;
	/** sample index of the onset since play (engine only) */
	at: number;
}

export type Emit = (n: NoteOut) => void;

export interface Check {
	rule: string;
	ok: boolean;
	/** what was counted, e.g. "32 of 32 steps have one note" */
	detail: string;
}

/** A frozen start state for screenshots, presets and offline renders. */
export interface Scene<S = any, U = any> {
	state?: S;
	params?: Params;
	host?: Partial<Host>;
	/** default beat for ?scene= without &t= */
	t?: number;
	/** face-only state (selected tab ...) */
	ui?: Partial<U>;
	/** one line for the page's scene menu */
	note?: string;
}

/**
 * Pattern logic. Pure: no DOM, no Date, no Math.random (use rng(seed) from util.ts), so it runs in Max v8 and in Node.
 * S = what the user edits (plain JSON, stored in the Set). C = compiled tables. M = memory (only when needed).
 */
export interface Core<S = any, C = any, M = any> {
	params: ParamDef[];
	voices: number;
	/** start values for tempo and scale */
	host?: Partial<Pick<Host, "bpm" | "root" | "scaleName" | "held">>;
	init(): S;
	/** S + params + host -> tables. Called after every change, never per sample. Must not change S. */
	compile(s: S, x: Ctx): C;
	/** step length in beats (0.25 = 1/16) */
	grid(c: C, x: Ctx): number;
	/** pattern length in beats; the face and the checks look at [0, loop) */
	loop(c: C, x: Ctx): number;
	/** emit every note that starts in step k (k >= 0, counted from transport start) */
	step(c: C, k: number, emit: Emit, x: Ctx, m: M): void;
	/** only for cores with history: a fresh memory. On a jump the frame replays the steps silently. */
	memory?(c: C, x: Ctx): M;
	/** test the concept's own rule; notes = exactly one loop, sorted by beat */
	check?(notes: Note[], c: C, x: Ctx): Check[];
	/** "default" = init() and the parameter defaults, always there */
	scenes?: Record<string, Scene<S>>;
}

/**
 * Voice engine in the style of gen~: fixed state, a plain sample loop, feed-forward, no allocation in process().
 * The frame cuts blocks at note onsets, so noteOn is sample accurate.
 */
export interface Dsp {
	noteOn(n: Note): void;
	/** transport stopped: release all voices */
	stop(): void;
	/** write L[i], R[i] for i0 <= i < i1. beat = song position at i0, inc = beats per sample (0 while stopped) */
	process(L: Float32Array, R: Float32Array, i0: number, i1: number, beat: number, inc: number): void;
	/** write up to displaySize floats for the face (levels, envelopes); called <= 30 times a second */
	display?(out: Float32Array): void;
}

export interface DspDef {
	displaySize: number;
	/** p is live: read it at the start of process(), smooth it yourself */
	create(sr: number, p: Params, voices: number): Dsp;
}

/** One voice as the face sees it. */
export interface VoiceView {
	on: boolean;
	degree: number;
	midi: number;
	/** beat of the last onset (-1 = never) */
	start: number;
	len: number;
	vel: number;
	/** beats since the last onset */
	age: number;
}

/** Everything a face may read and do. One object for the whole session; its fields change. */
export interface View<S = any, C = any, U = any> {
	readonly s: S;
	readonly c: C;
	readonly p: Params;
	readonly host: Host;
	readonly ui: U;
	readonly dark: boolean;
	readonly playing: boolean;
	/** song position in beats; 0 while stopped */
	readonly beat: number;
	/** current grid step (-1 while stopped) */
	readonly step: number;
	readonly grid: number;
	readonly loop: number;
	readonly voices: VoiceView[];
	/** the dsp's display floats */
	readonly disp: Float32Array;
	/** all notes of one loop, [0, loop) beats */
	readonly notes: Note[];
	/** result of the frame's and the concept's checks on that loop */
	readonly checks: Check[];
	/** set a parameter (clamped, rounded) */
	set(id: string, v: number): void;
	/** change the pattern state: fn gets a copy to mutate */
	edit(fn: (s: S) => void): void;
	/** text under the face, like Live's Info View; null clears it */
	info(title: string | null, text?: string): void;
	redraw(): void;
}

/** Mouse event in face pixels, sent to face.mouse when no kit control or zone took it. */
export interface FaceMouse {
	type: "down" | "drag" | "up" | "move" | "out" | "dbl";
	x: number;
	y: number;
	/** where the press started */
	x0: number;
	y0: number;
	/** movement since the last event */
	dx: number;
	dy: number;
	shift: boolean;
	alt: boolean;
	cmd: boolean;
}

export interface Page {
	title: string;
	/** one sentence under the title */
	line: string;
	/** how to play it, at most 6 lines */
	how: string[];
	/** what the rule guarantees, one sentence */
	guarantee: string;
	/** show the small MIDI keyboard (host.held) */
	keys?: boolean;
}

export interface Face<S = any, C = any, U = any> {
	/** whole pixels, at most 900; the height is always 169 */
	width: number;
	page: Page;
	/** face-only state (selection, open tab): not stored, not heard */
	ui?(): U;
	draw(k: import("./kit_model.ts").Kit, v: View<S, C, U>): void;
	mouse?(e: FaceMouse, v: View<S, C, U>): void;
}
