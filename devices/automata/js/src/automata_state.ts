// automata_state: keeps the picture in the Set (docs/automata-design.md 9). The seed picture is gen~'s own. Built into devices/automata/automata_state.js.
//
// In:  buffers <kept> <pub> <head>   binds the buffers
//      seed <1..999>                 only noted in the kept picture
//      keep <0|1>                    Keep State
//      keepenable <0|1>              development flag: 0 (default) = no capture, no restore (G28, G29)
//      hold <0|1>, playing <0|1>     a capture when Hold goes on, and when the transport stops
//      keepnow                       a capture now
//      dictionary <name>             the State parameter's dict, at load or preset recall
// Out: 0 loadreq <n>                 to gen~: copy the kept picture
//      1 dictionary <name>           to the State parameter
// The kept picture is a plain text of 25,600 bits: {v: 1, seed, bits}.

import { CELLS, fieldFromClasses, packField, unpackField } from "./field_model.ts";

inlets = 1;
outlets = 2;

let keptBuf: any = null;
let waiting: any = null;
let pubBuf: any = null;
let headBuf: any = null;
let seedNo = 1;
let keepOn = 0;
let enabled = 0;
let holdOn = 0;
let playOn = 0;
let loads = 0;
let pending: Float32Array | null = null;
let echo = "";

function buffers(k: string, p: string, h: string): void {
	keptBuf = new Buffer(String(k));
	pubBuf = new Buffer(String(p));
	headBuf = new Buffer(String(h));
	if (pending) applyKept(pending);
	pending = null;
}

function seed(n: number): void {
	seedNo = Math.min(Math.max(Math.round(Number(n)) || 1, 1), 999);
}

function keep(v: number): void {
	keepOn = Number(v) > 0 ? 1 : 0;
}

function keepenable(v: number): void {
	enabled = Number(v) > 0 ? 1 : 0;
}

function hold(v: number): void {
	const on = Number(v) > 0 ? 1 : 0;
	if (on && !holdOn) captureSoon();
	holdOn = on;
}

function playing(v: number): void {
	const on = Number(v) > 0 ? 1 : 0;
	if (!on && playOn) captureSoon();
	playOn = on;
}

function keepnow(): void {
	captureSoon();
}

/** gen~ publishes at most 20 pictures a second: wait until the newest one is out (cahead frame 12). */
function captureSoon(): void {
	if (!enabled || !keepOn || !headBuf) return;
	if (waiting) waiting.cancel();
	let tries = 0;
	waiting = new Task(() => {
		tries += 1;
		const v = headBuf.peek(1, 12, 1);
		if ((typeof v === "number" ? v : v[0]) < 0.5 || tries > 10) {
			waiting.cancel();
			capture();
		}
	});
	waiting.interval = 60;
	waiting.repeat();
}

function capture(): void {
	if (!enabled || !keepOn || !pubBuf || !headBuf) return;
	const slot = headBuf.peek(1, 0, 1);
	const at = (typeof slot === "number" ? slot : slot[0]) * CELLS;
	const c = pubBuf.peek(1, at, CELLS);
	if (c.length !== CELLS || c[0] < 0.5) return;
	const d = new Dict();
	d.parse(JSON.stringify({ v: 1, seed: seedNo, bits: packField(fieldFromClasses(c)) }));
	echo = d.name;
	outlet(1, "dictionary", d.name);
}

function dictionary(name: string): void {
	if (String(name) === echo) {
		echo = "";
		return;
	}
	if (!enabled || !keepOn) return;
	const d = new Dict(String(name));
	const bits = d.get("bits");
	const f = bits ? unpackField(String(bits)) : null;
	if (!f) return;
	if (keptBuf) applyKept(f);
	else pending = f;
}

function applyKept(f: Float32Array): void {
	// two channels in turn: gen~ reads channel loadreq % 2 (JS channels count from 1), after the write
	loads += 1;
	keptBuf.poke((loads % 2) + 1, 0, Array.from(f));
	outlet(0, "loadreq", loads);
}
