// tg_c_notes: the Note row of tg C "Chord" (v8ui 288 x 15 at face 48 147, in place of A's Sync menus;
// docs/variant-c.md). Bundled by tools/js-build.mjs into devices/tg/tg_c_notes.js (never edit that file).
// Displays round 3 (docs/display-cost.md): redraws at most 10 fps on its 20-per-second tick (`fps` message).
// One 34-px cell per node under its voice column (x = 36 k): the note the node plays ("C3", Live's
// names), in the theme accent while its key is held, fading with the node's envelope in the release,
// dim once it is silent, "–" before its first note. Stack: the held note on every node. Drone: "·".
// No parameters, no clicks: it only shows what the shell's poly sends to gen~.
// Pure logic: chord_model.ts (noteCells, decodeEnvs).
//
// Messages in (inlet 0):
//   buffers <state>            name of buffer~ ---tgstate (56 frames: 48 - 55 the envelopes); starts the timer
//   nt1..nt8 <pitch>, gt1..gt8 <velocity 0..1>   the shell's note messages to gen~ (same prepends)
//   mode <0..2>                Poly, Stack, Drone
//   rolecolor <role> r g b [a], dark <0|1>   as tg_voices
//   bang                       read the buffer and redraw
// No outlets.
//
// Max calls handlers by message name: they stay top-level function declarations (js-build checks).

import { NV } from "./engine_model.ts";
import { FRAME_MS, FrameGate, FrameKey, VOICES_FPS } from "./frame_model.ts";
import { baselineOf, mixColor } from "./kit.ts";
import { currentPalette, nums, rgba, roundRect, setDark, setOverride, text } from "./display_max.ts";
import { MODE_POLY, STATE_FRAMES_C, decodeEnvs, modeOf, noteCells } from "./chord_model.ts";

inlets = 1;
outlets = 0;

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

const PITCH = 36;
const CELL_W = 34;

let stateBuf: Buffer | null = null;
let envs: number[] | null = null;
const notes: number[] = new Array<number>(NV).fill(60);
const gates: number[] = new Array<number>(NV).fill(0);
const stamps: number[] = new Array<number>(NV).fill(0);
let stampCounter = 0;
let modeValue = MODE_POLY;
// what the row shows: per node the note, the gate and the envelope (1/16 steps), and the mode
const key = new FrameKey(3 * NV + 1);
let dirty = true;

const timer = new Task(tick);
timer.interval = FRAME_MS; // 20 ticks/s; redraws on a change at most VOICES_FPS = 10 per second (A's round 3)
/** changes redraw at most VOICES_FPS times per second (`fps` message) */
const gate = new FrameGate(VOICES_FPS);
let pendingState = false;

function readState(): void {
	if (!stateBuf) return;
	try {
		const a = stateBuf.peek(1, 0, STATE_FRAMES_C);
		envs = decodeEnvs(Array.isArray(a) ? (a as number[]) : null);
	} catch (e) {
		envs = null;
	}
}

/** Redraw now if the timer is not running yet, else at the next tick (coalesces message bursts). */
function invalidate(): void {
	dirty = true;
	if (!timer.running) mgraphics.redraw();
}

function tick(): void {
	readState();
	for (let k = 0; k < NV; k++) {
		key.push(notes[k]);
		key.push(gates[k] > 0 ? stamps[k] : -stamps[k]);
		key.pushQ(envs ? envs[k] : 0, 1 / 16);
	}
	key.push(modeValue);
	if (key.commit()) pendingState = true;
	const now = Date.now();
	if (dirty || (pendingState && gate.due(now))) {
		dirty = false;
		pendingState = false;
		gate.mark(now);
		mgraphics.redraw();
	}
}

/** Frame rate of the redraws (default VOICES_FPS = 10; 1 .. 60). */
function fps(v: number): void {
	gate.setFps(Number(v));
}

function buffers(state: string): void {
	stateBuf = state ? new Buffer(String(state)) : null;
	readState();
	if (!timer.running) timer.repeat();
	mgraphics.redraw();
}

function mode(v: number): void {
	modeValue = modeOf(v);
	invalidate();
}

function rolecolor(role: string, ...c: number[]): void {
	if (setOverride(String(role), nums(c))) invalidate();
}

function dark(v: number): void {
	setDark(Number(v));
	invalidate();
}

/** nt1..8 (pitch), gt1..8 (velocity, 0 = released); other names are ignored. */
function anything(...args: unknown[]): void {
	const m = /^(nt|gt)([1-8])$/.exec(String(messagename));
	const n = Number(args[0]);
	if (!m || !Number.isFinite(n)) return;
	const k = Number(m[2]) - 1;
	if (m[1] === "nt") notes[k] = n;
	else {
		// a note-on (or a new note on a held node) gets the next stamp: Stack shows the most recent
		if (n > 0) stamps[k] = ++stampCounter;
		gates[k] = n;
	}
	invalidate();
}

function bang(): void {
	readState();
	mgraphics.redraw();
}

function notifydeleted(): void {
	timer.cancel();
}

function paint(): void {
	const p = currentPalette();
	const cells = noteCells(modeValue, notes, gates, envs, stamps);
	const h = mgraphics.size[1];
	for (let k = 0; k < NV; k++) {
		const x0 = PITCH * k;
		const c = cells[k];
		rgba(p.field);
		roundRect(x0, 0, CELL_W, h, 3);
		mgraphics.fill();
		let col = mixColor(p.field, p.label, 0.45);
		if (c.state === "held") col = p.accent;
		else if (c.state === "release") col = mixColor(mixColor(p.field, p.label, 0.45), p.accent, Math.min(0.6, 0.1 + 0.5 * c.level));
		else if (c.state === "off") col = mixColor(p.field, p.text, 0.55);
		text(c.text, x0 + CELL_W / 2 + 0.5, baselineOf(h), col, 9.5, false, "center");
	}
}
