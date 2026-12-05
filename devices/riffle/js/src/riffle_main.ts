// riffle_main: the pattern of the main device (docs/build-notes.md). It fills the table that the player in the patch reads,
// sends the pattern to the ports and to the two parts of the face, stores it in the Set, and follows what is played by hand.
// Nothing here is on time: v8 runs at low priority. Built into devices/riffle/riffle_main.js.
//
// In:  buffers <score> <magnet> <dict>, ready
//      p <id> <value>              a parameter (line voices grid rot right left one dyn hands out octave cc group)
//      step <k> <keys> <line choice> <epoch> <source>   the player has played a step
//      choice <0..4>               the line choice (clip key or parameter Line)
//      playing <0|1>, enabled <0|1>
//      ask, hb <id> <s> <ms>       from the group's ports, from another main device that leads (s, ms: since when)
//      edit <done> <state ...>     from the face;  show <entry>;  order;  scene <n>;  slot <place> <item>
//      dictionary <name>           the stored pattern
// Out: 0 to both faces   1 to the ports   2 to the shell (set <id> <v>, menu <place> <item>, again, lead <0|1>)   3 to the dict
import { core, LINES, at } from "./core_model.ts";
import { ALL, decodeState, defaultSong, encodeSong, encodeState, goodScale, IDS, type Mix, type Song } from "./score_model.ts";
import { put } from "./core_model.ts";
import { Table } from "./table_max.ts";

inlets = 1;
outlets = 4;

const song: Song = defaultSong();
const id = 1 + Math.floor(Math.random() * 2e9);
let octave = 0;
let outMode = 2;
let rev = 1 + Math.floor(Math.random() * 1e9); // a port asks for the pattern when this number is not the one it knows
// who speaks to the ports: a device listens first, and only when it hears no other one it leads (docs/build-notes.md R22)
const NEW = 3; // heartbeats of half a second without another Riffle
const AFTER = 7; // the same after the other one was heard
let lead = 0;
let since = 0; // when this one began to lead
let taken = 0; // another Riffle leads this letter
let quiet = 0;
let patience = NEW;
let beats = 0;
let isPlaying = 0;
let recorded = false;
let loaded = false;
let sentState = "";
const storeDict = new Dict();
let expectEcho = false;
let group = 0;

const mix = (): Mix => ({ ...ALL, octave, cc: song.cc });
const table = new Table(song, mix());

// ---- changes: the face at once, the table and the ports a moment later
let due = false;
const task = new Task(function () {
	due = false;
	table.rebuild(snapshot(), mix());
	sendPattern();
});
/** the table keeps its own copy, so that an edit never changes it halfway */
function snapshot(): Song {
	return { ...song, p: { ...song.p }, scale: song.scale.slice(), s: structured(song.s) };
}
function structured<T>(v: T): T {
	return JSON.parse(JSON.stringify(v));
}
function changed(): void {
	outlet(0, "song", ...encodeSong(song));
	if (due) return;
	due = true;
	task.schedule(30);
}
function sendPattern(): void {
	rev = (rev % 2000000000) + 1;
	if (lead) outlet(1, "pat", rev, ...encodeSong(song));
}
function store(): void {
	const s = encodeState(song.s);
	if (s.join(" ") === sentState) return;
	sentState = s.join(" ");
	storeDict.parse(JSON.stringify({ state: s }));
	expectEcho = true;
	outlet(3, "dictionary", storeDict.name);
	expectEcho = false;
}
function restore(name: string): boolean {
	const d = new Dict(name);
	const raw: any = d.get("state");
	if (raw === null || raw === undefined) return false;
	const s = decodeState(Array.isArray(raw) ? raw : [raw]);
	if (!s) return false;
	song.s = s;
	sentState = encodeState(s).join(" ");
	menus();
	return true;
}

// ---- load
function buffers(score: string, magnet: string, dict: string): void {
	table.bind(String(score), String(magnet));
	if (dict && !loaded) restore(String(dict));
}
let api: any = null;
let api2: any = null;
function ready(): void {
	const first = !loaded; // live.thisdevice also bangs when a preset is loaded or the device is saved
	loaded = true;
	menus();
	changed();
	if (first) {
		outlet(0, "group", group, 0);
		beat.repeat();
	}
	askLive();
}
/** Live's root note and scale. Riffle plays without them too, in the last scale it knows. */
function askLive(): void {
	if (api && api2) return;
	try {
		api = new LiveAPI(function (a: any) {
			if (a && String(a[0]) === "root_note") rootNote(Number(a[1]));
		}, "live_set");
		api.property = "root_note";
		api2 = new LiveAPI(function (a: any) {
			if (a && String(a[0]) === "scale_intervals") scaleSteps(Array.from(a as number[]).slice(1));
		}, "live_set");
		api2.property = "scale_intervals";
		rootNote(Number(api.get("root_note")));
		const steps = api2.get("scale_intervals");
		if (steps && steps.length) scaleSteps(Array.from(steps as number[]));
	} catch (e) {
		post("Riffle: Live's scale could not be read\n");
	}
}
function rootNote(n: number): void {
	if (!Number.isFinite(n)) return;
	const r = ((Math.round(n) % 12) + 12) % 12;
	if (r === song.root) return;
	song.root = r;
	changed();
}
function scaleSteps(a: number[]): void {
	const s = goodScale(a);
	if (s.join() === song.scale.join()) return;
	song.scale = s;
	changed();
}
function notifydeleted(): void {
	outlet(1, "bye");
	beat.cancel();
	task.cancel();
}

// ---- parameters
function p(name: string, v: number): void {
	const x = Number(v);
	if (!Number.isFinite(x)) return;
	const n = String(name);
	if (n === "out") {
		outMode = Math.round(x);
		return;
	}
	if (n === "group") {
		group = Math.round(x);
		taken = 0;
		quiet = 0;
		patience = NEW;
		setLead(0); // listen first
		outlet(0, "group", group, 0);
		return;
	}
	if (n === "octave") octave = Math.round(x);
	else if (n === "cc") song.cc = x > 0.5 ? 1 : 0;
	else if (n === "dyn") song.p.dyn = Math.round(x * 10) / 1000;
	else if (IDS.indexOf(n) >= 0) {
		if (n === "hands" && song.p.hands > 0.5 && x < 0.5) finishRecording();
		song.p[n] = Math.round(x);
		if (n === "line") menus();
	} else return;
	if (loaded) changed();
}

// ---- the player's reports
function step(k: number, keys: number, sel: number, epoch: number, src: number): void {
	const hand = table.step(k, keys, sel, epoch, src);
	const t = table.tracker;
	if (song.p.hands > 0.5 && isPlaying) {
		// By Hand: every step that has passed is written into the line, notes and silences
		const a = at(t.compiled(sel), k);
		if (a.si === 0) finishRecording(); // a Set that is saved while it plays keeps all bars but the last
		const ch = hand > 0 ? "/" : hand < 0 ? "\\" : "-";
		const line = song.s.lines[a.part.line];
		if (line.steps[a.i] !== ch) {
			line.steps = put(line.steps, a.i, ch);
			recorded = true;
			changed();
		}
	}
	const dev = t.deviation();
	if (keys || dev || song.p.hands > 0.5) {
		if (lead) outlet(1, "mem", t.mem.k, t.mem.u, t.mem.d, t.mem.hand);
		outlet(0, "mem", t.mem.k, t.mem.u, t.mem.d);
		told = true;
	} else if (told) {
		outlet(0, "mem", -1, 0, 0);
		told = false;
	}
}
let told = false;
function choice(sel: number): void {
	table.choose(Math.round(sel));
	outlet(0, "choice", Math.round(sel));
}
function playing(v: number): void {
	isPlaying = Number(v) > 0 ? 1 : 0;
	if (!isPlaying) finishRecording();
}
function finishRecording(): void {
	if (!recorded) return;
	recorded = false;
	store();
}

// ---- the face
function edit(done: number, ...list: number[]): void {
	if (!loaded) return;
	if (list.length) {
		const s = decodeState(list);
		if (!s) return;
		song.s = s;
		changed();
		menus();
	}
	if (Number(done) > 0) store();
}
function show(entry: number): void {
	outlet(0, "show", Math.round(entry));
}
/** from a held line back to the order */
function order(): void {
	if (!loaded) return;
	outlet(2, "set", "line", 0);
}
/** the lists below the letters: 0..3 = line A..D, 4 = none */
function slot(place: number, item: number): void {
	const i = Math.round(place);
	const n = Math.round(item);
	if (!loaded || n === listed(i)) return; // the lists send their values at load: that is no click
	if (song.p.line > 0) {
		if (i === 0 && n < 4) outlet(2, "set", "line", n + 1);
		else menus();
		return;
	}
	const f = song.s.form.split("");
	if (n < 4) f[Math.min(i, f.length)] = LINES[n];
	else if (f.length > 1 && i < f.length) f.splice(i, 1);
	song.s = { ...song.s, form: f.join("") };
	changed();
	menus();
	store();
}
function menus(): void {
	for (let i = 0; i < 4; i++) outlet(2, "menu", i, listed(i));
}
/** what the list below a letter shows: 0..3 = line A..D, 4 = none */
function listed(i: number): number {
	const ch = song.p.line > 0 ? (i ? "" : LINES[song.p.line - 1]) : (song.s.form[i] ?? "");
	return ch ? LINES.indexOf(ch) : 4;
}
/** the list: 0 = its heading, 1 = the start pattern, 2.. = the scenes of the prototype */
function scene(n: number): void {
	if (!loaded) return;
	const names = Object.keys(core.scenes);
	const i = Math.round(n) - 1;
	if (i < 0 || i > names.length) return;
	const sc = i ? core.scenes[names[i - 1]] : null;
	song.s = structured(sc && sc.state ? sc.state : core.init());
	for (const d of core.params) {
		if (IDS.indexOf(d.id) < 0) continue;
		const v = sc && sc.params && d.id in sc.params ? sc.params[d.id] : d.def;
		outlet(2, "set", d.id, d.id === "dyn" ? v * 100 : v);
	}
	outlet(2, "set", "octave", sc && sc.host.scaleName === "Chromatic" ? -1 : 0);
	outlet(2, "menu", 4, 0);
	changed();
	menus();
	store();
}
function dictionary(name: string): void {
	if (expectEcho) return;
	if (restore(String(name))) changed();
}

// ---- the group
const beat = new Task(function () {
	beats++;
	if (lead) {
		if (beats % 2 === 0) heartbeat();
	} else if (++quiet >= patience) {
		// nobody else speaks to the ports of this letter
		since = Date.now();
		setTaken(0);
		setLead(1);
		sendPattern();
		outlet(2, "again");
		heartbeat();
	}
});
beat.interval = 500;
function heartbeat(): void {
	outlet(1, "hb", id, Math.floor(since / 1000), since % 1000, rev);
}
function ask(): void {
	if (!lead || !loaded) return;
	outlet(1, "pat", rev, ...encodeSong(song));
	outlet(2, "again");
}
/** another main device leads this group */
function hb(other: number, s: number, ms: number): void {
	if (Number(other) === id) return;
	if (lead) {
		// both lead: the one that began first stays. Both compare the same numbers, so they agree.
		const it = Number(s) * 1000 + Number(ms);
		const itStays = it !== since ? it < since : Number(other) > id;
		if (!itStays) return heartbeat();
		setLead(0);
	}
	quiet = 0;
	patience = AFTER;
	setTaken(1);
}
function setTaken(v: number): void {
	if (v === taken) return;
	taken = v;
	outlet(0, "group", group, v);
}
function setLead(v: number): void {
	if (v === lead) return;
	lead = v;
	outlet(2, "lead", v);
}
