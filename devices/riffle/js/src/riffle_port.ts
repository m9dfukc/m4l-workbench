// riffle_port: the copy of the pattern in a port (docs/build-notes.md R9 .. R12). The port compiles the same pattern with the same
// core and fills its own table with the notes of its own synth. Built into devices/riffle/riffle_port.js.
//
// In:  buffers <score> <magnet>, ready, p <id> <value> (voice octave gate group), step ..., choice <0..4>
//      pat <rev> <song ...>, mem <k> <u> <d> <hand>, hb <id> <s> <ms> <rev>, bye   from the main device of the group
//      sound <0|1>, running <0|1>
// Out: 0 to the face   1 to the main device   2 to the shell (alive <0|1>)
import { ALL, decodeSong, defaultSong, type Mix, type Song } from "./score_model.ts";
import { Table } from "./table_max.ts";

inlets = 1;
outlets = 3;

let song: Song = defaultSong();
let voice = 1;
let octave = 0;
let gate = 1;
let rev = 0;
let missed = 0; // how many times in a row this port looked and found no heartbeat
let group = -1;
let alive = 0;
let loaded = false;
let pending: number[] | null = null;

const mix = (): Mix => ({ ...ALL, voice, octave, gate, cc: song.cc });
const table = new Table(song, mix());
let due = false;
const task = new Task(function () {
	due = false;
	if (rev) table.rebuild(song, mix());
});
function changed(): void {
	if (due) return;
	due = true;
	task.schedule(10);
}
function buffers(score: string, magnet: string): void {
	table.bind(String(score), String(magnet));
}
function ready(): void {
	const first = !loaded; // live.thisdevice also bangs when a preset is loaded or the device is saved
	loaded = true;
	face();
	if (!first) return;
	watch.repeat();
	outlet(1, "ask");
}
function notifydeleted(): void {
	watch.cancel();
	task.cancel();
}
function face(): void {
	outlet(0, "voice", voice);
	outlet(0, "alive", alive);
	outlet(0, "synths", song.p.voices);
}
function p(name: string, v: number): void {
	const x = Number(v);
	if (!Number.isFinite(x)) return;
	const n = String(name);
	if (n === "voice") voice = Math.round(x);
	else if (n === "octave") octave = Math.round(x);
	else if (n === "gate") gate = Math.max(0.1, x / 100);
	else if (n === "group") {
		if (Math.round(x) === group) return;
		group = Math.round(x);
		setAlive(0);
		rev = 0;
		if (loaded) outlet(1, "ask");
	} else return;
	face();
	changed();
}
function step(k: number, keys: number, sel: number, epoch: number, src: number): void {
	table.step(k, keys, sel, epoch, src);
	if (pending) correct(pending);
	pending = null;
}
function choice(sel: number): void {
	table.choose(Math.round(sel));
}
/** the main device says which cards were really dealt */
function mem(...m: number[]): void {
	const at = table.tracker.mem.k;
	if (m[0] > at) pending = m;
	else correct(m);
}
function correct(m: number[]): void {
	const t = table.tracker.mem;
	if (m[0] !== t.k || (m[1] === t.u && m[2] === t.d && m[3] === t.hand)) return;
	t.u = m[1];
	t.d = m[2];
	t.hand = m[3];
	table.ahead(0);
}
function pat(...a: number[]): void {
	const g = decodeSong(a.slice(1));
	if (!g) return;
	song = g;
	rev = a[0];
	setAlive(1);
	face();
	changed();
}
function hb(_id: number, _s: number, _ms: number, r: number): void {
	setAlive(rev ? 1 : 0);
	missed = 0;
	if (r !== rev) outlet(1, "ask");
}
function bye(): void {
	setAlive(0);
}
const watch = new Task(function () {
	// counted, not measured: when Live stands still for a while, nothing is missed
	if (alive && ++missed >= 7) setAlive(0);
});
watch.interval = 500;
function setAlive(v: number): void {
	if (v) missed = 0;
	if (v === alive) return;
	alive = v;
	outlet(2, "alive", v);
	outlet(0, "alive", v);
}
