// corral_main: the pattern of the device (docs/build-notes.md). It keeps the loops, compiles them with the prototype's core,
// writes the score that the player in the patch reads, stores the pattern in the Set, reads Live's scale, and tells the face.
// Nothing here is on time: v8 runs at low priority, and the script never plays a note (B2). Built into corral_main.js.
//
// In:  buffers <score> <dict>      the device-local names of the score's buffer~ and of the stored pattern
//      ready                       live.thisdevice: the device is there (also after a preset or a save)
//      p <id> <value>              a parameter, in Live's units (device_model.ts PARAMS)
//      edit <done> <json>          the face changed the pattern; done = the gesture is over
//      param <id> <value>          the face sets a parameter (Live's units)
//      ask                         the face (re)loaded: send it everything
//      dictionary <name>           the stored pattern (load, undo, a preset)
// Out: 0 to the face  (state <json>, p <id> <v>, hold <v>, host <root> <name> <steps...>)
//      1 to the shell (set <id> <v>, flush)
//      2 to the dict  (dictionary <name>)
import "./polyfill_max.ts";
import { core, type State } from "./core_model.ts";
import { byId, coreDefaults, decodeState, encodeState, holdOf, toCore } from "./device_model.ts";
import { FIRST, hostScale, intervalsOf, type LiveScale } from "./scale_model.ts";
import { Table } from "./table_max.ts";
import { imageOf } from "./table_model.ts";

inlets = 1;
outlets = 3;

const prm = coreDefaults();
let hold = 0;
let s: State = core.init();
let live: LiveScale = { ...FIRST };
let loaded = false;
let stored = "";
let expectEcho = false;
let out = Math.round(prm.out);
const table = new Table();
const storeDict = new Dict();
let warned = "";

// ---- the score: rebuilt a moment after a change, so a drag rebuilds it once per pass of the queue
let due = false;
const rebuild = new Task(function () {
	due = false;
	const h = hostScale(live);
	s.hold = holdOf(hold, s.parts.length);
	const c = core.compile(s, { p: prm, host: { bpm: 120, root: h.root, scaleName: h.scaleName, scale: h.scale, held: [] } });
	const im = imageOf(c, out !== 0);
	table.write(im);
	const why = im.dropped ? `corral: ${im.dropped} layer(s) too long for the score, left out` : im.clashes ? `corral: ${im.clashes} notes on one voice at once` : "";
	if (why && why !== warned) post(why + "\n");
	warned = why;
});
function changed(): void {
	if (due) return;
	due = true;
	rebuild.schedule(5);
}

// ---- the face
function tellState(): void {
	outlet(0, "state", encodeState(s));
}
function tellHost(): void {
	const h = hostScale(live);
	outlet(0, "host", h.root, h.scaleName, ...h.scale);
}
function tellAll(): void {
	tellState();
	for (const id of Object.keys(prm)) outlet(0, "p", id, prm[id]);
	outlet(0, "hold", hold);
	tellHost();
}

// ---- the stored pattern
function store(): void {
	const text = encodeState(s);
	if (text === stored) return;
	stored = text;
	storeDict.parse(JSON.stringify({ state: text }));
	expectEcho = true;
	outlet(2, "dictionary", storeDict.name);
	expectEcho = false;
}
/** the stored pattern into s. An empty store is the default pattern: a new device has one, and Live's undo back to before
 *  the first edit restores one; keeping the loops then would show a pattern that the Set does not keep (check 95). */
function restore(name: string): boolean {
	const d = new Dict(name);
	const raw: any = d.get("state");
	if (raw === null || raw === undefined) {
		s = core.init();
		stored = "";
		return true;
	}
	const text = Array.isArray(raw) ? raw.join(" ") : String(raw);
	const t = decodeState(text);
	if (!t) {
		post("corral: the stored pattern could not be read; the device keeps its own\n");
		return false;
	}
	s = t;
	stored = encodeState(s);
	return true;
}

// ---- load
function buffers(score: string, dict: string): void {
	table.bind(String(score));
	if (dict && !loaded) restore(String(dict));
	changed();
}
function ready(): void {
	const first = !loaded; // live.thisdevice also bangs when a preset is loaded or the device is saved
	loaded = true;
	changed();
	tellAll();
	if (first) askLive();
}
function ask(): void {
	if (loaded) tellAll();
}
function notifydeleted(): void {
	rebuild.cancel();
	scaleTask.cancel();
}

// ---- parameters
function p(id: string, v: number): void {
	const x = Number(v);
	if (!Number.isFinite(x)) return;
	const d = byId(String(id));
	if (!d) return;
	if (d.id === "hold") {
		hold = Math.round(x);
		outlet(0, "hold", hold);
	} else {
		const cv = toCore(d.id, x);
		if (prm[d.id] === cv) return;
		prm[d.id] = cv;
		if (d.id === "out") {
			const was = out;
			out = Math.round(cv);
			if (out === 0 && was !== 0) outlet(1, "flush"); // the track falls silent: no note may hang
		}
		outlet(0, "p", d.id, cv);
	}
	changed();
}
/** the face sets a parameter: the shell puts the value into its box, which reports it back as p */
function param(id: string, v: number): void {
	if (!loaded || !byId(String(id))) return;
	outlet(1, "set", String(id), Number(v));
}

// ---- the face's edits
function edit(done: number, json: string): void {
	if (!loaded) return;
	const t = decodeState(String(json));
	if (t && encodeState(t) !== encodeState(s)) {
		s = t;
		changed();
	}
	if (Number(done) > 0) store();
}
function dictionary(name: string): void {
	if (expectEcho) return;
	if (restore(String(name))) {
		changed();
		tellState();
	}
}

// ---- Live's scale (B9): four properties, read together a moment after the last one changed
let apis: any[] = [];
const scaleTask = new Task(function () {
	changed();
	tellHost();
});
function scaleChanged(): void {
	scaleTask.cancel();
	scaleTask.schedule(15);
}
function askLive(): void {
	if (apis.length) return;
	const watch = (prop: string, take: (a: any[]) => void) => {
		try {
			const api = new LiveAPI(function (a: any) {
				if (a && String(a[0]) === prop) {
					take(Array.from(a as any[]).slice(1));
					scaleChanged();
				}
			}, "live_set");
			api.property = prop;
			apis.push(api);
			const now = api.get(prop);
			if (now !== undefined && now !== null) take(Array.isArray(now) ? Array.from(now as any[]) : [now]);
		} catch (e) {
			post(`corral: Live's ${prop} could not be read; Corral keeps ${hostScale(live).scaleName}\n`);
		}
	};
	watch("root_note", (a) => {
		const r = Number(a[0]);
		if (Number.isFinite(r)) live.root = r;
	});
	watch("scale_intervals", (a) => {
		const st = intervalsOf(a);
		if (st) live.intervals = st;
	});
	watch("scale_name", (a) => {
		if (a.length) live.name = a.map(String).join(" ");
	});
	watch("scale_mode", (a) => {
		const m = Number(a[0]);
		if (Number.isFinite(m)) live.mode = m > 0;
	});
	scaleChanged();
}
