// stringline_face: logic and face of Stringline in one v8ui (docs/build-notes.md S1). Built by tools/js-build.mjs.
//
// In:  buffers <plan> <pages> <head>     binds the three buffers
//      param <name> <value>              line steps grid voice hlen tone strike decay scale root: the boxes (menus count from 0)
//      livescale <semitones...>          Live's scale;  liveroot <0..11>
//      note <pitch> <velocity>           0..9 = hold keys, from 24 = the chord for the stations
//      dictionary <name>                 the State parameter: load, preset, undo
//      stored <name>                     the same dict by its name, at load
//      ready                             every value is there: start
//      diag                              one line for the console
// Out: 0 holdkey <0..10>                 straight to gen~
//      1 <name> <value>                  to the parameter boxes, only when a line, scale or root is picked on the face, only what differs
//      2 dictionary <name>               to the State parameter, at the end of a gesture
// Notes reach gen~ only through the buffers (table_model.ts, docs/engine-interface.md).

import { type Compiled, compileLine, GRIDS, LOOP_STEPS, type State } from "./core_model.ts";
import { draw, faceMouse, newUi, type V } from "./face_model.ts";
import { DARK, Kit, LIGHT, Pointer, type Surface, type Theme } from "./kit_model.ts";
import { cleanScale, type Host, SCALE_NAMES, SCALES } from "./music_model.ts";
import { colorOf, luminance } from "./paint_model.ts";
import { factory, factoryParams } from "./scenes_model.ts";
import { copy, decode, encode } from "./state_model.ts";
import { Follower, HEAD_SIZE, PAGES_SIZE, PLAN_SIZE, readHead } from "./table_model.ts";

declare const box: any;

inlets = 1;
outlets = 3;
mgraphics.init();
(mgraphics as any).relative_coords = 0;
(mgraphics as any).autofill = 0;

const POLL_MS = 10;
const FRAME_MS = 33;
const FACE_FONT = "Ableton Sans Medium";

// ---- what the device knows
let state: State = factory(0).state;
const p: V["p"] = { steps: 2, grid: 1, voice: 0, hlen: 0, hold: 0, line: 0, scale: 3, root: 2 };
/** the boxes as they stand; tone, strike and decay go to gen~, this script only knows them */
const boxes: Record<string, number> = { line: 0, steps: 2, grid: 1, voice: 0, hlen: 0, tone: 50, strike: 40, decay: 1.4, scale: 3, root: 2 };
let wantLine = 0; // the Line parameter before `ready`
let liveScale = [0, 2, 4, 5, 7, 9, 11];
let liveRoot = 0;
const held: number[] = [];
const keysDown: number[] = [];
let padDown = 0;
let started = false;
let savedText = ""; // what the State dict holds
let savedLine = -1;
let ownNames: string[] = []; // dicts this script has sent
let cleanText = ""; // the line as it was loaded or stored: a gesture that changes nothing stores nothing
let compiled: Compiled = compileLine(state, 64, { root: 0, scale: liveScale, held: [] });
let planKey: unknown[] = [];
let midiKey = "";
let compileDue = false;

// ---- buffers
let planBuf: any = null;
let pagesBuf: any = null;
let headBuf: any = null;
let bound = false;
let names: string[] = [];
const follower = new Follower({
	plan: (at, v) => void planBuf?.poke(1, at, v),
	pages: (at, v) => void pagesBuf?.poke(1, at, v),
});
let pollTask: any = null;
let faults = 0;
let paintFaults = 0;
let polls = 0;

function buffers(plan: string, pages: string, head: string): void {
	names = [String(plan), String(pages), String(head)];
	bound = false;
	if (pollTask) pollTask.cancel();
	pollTask = new Task(tick);
	pollTask.interval = POLL_MS;
	pollTask.repeat();
}
/** The three buffers are there: bind them and write every table again. */
function bind(): void {
	planBuf = new Buffer(names[0]);
	pagesBuf = new Buffer(names[1]);
	headBuf = new Buffer(names[2]);
	bound = !(planBuf.framecount() < PLAN_SIZE || pagesBuf.framecount() < PAGES_SIZE || headBuf.framecount() < HEAD_SIZE);
	if (!bound) return;
	follower.reset();
	planKey = [];
	midiKey = "";
	compileDue = true;
}

// ---- values from the patch
function param(name: string, value: number): void {
	const v = Math.round(Number(value)) || 0;
	if (String(name) in boxes) boxes[String(name)] = Number(value);
	switch (String(name)) {
		case "steps":
			p.steps = Math.min(Math.max(v, 0), 2);
			break;
		case "grid":
			p.grid = Math.min(Math.max(v, 0), 2);
			break;
		case "voice":
			p.voice = v > 0 ? 1 : 0;
			break;
		case "hlen":
			p.hlen = Math.min(Math.max(v, 0), 32);
			break;
		case "scale":
			p.scale = Math.min(Math.max(v, 0), SCALE_NAMES.length);
			break;
		case "root":
			p.root = Math.min(Math.max(v, 0), 11);
			break;
		case "line":
			wantLine = Math.min(Math.max(v, 0), 8);
			if (started && wantLine !== p.line) loadLine(wantLine);
			break;
		default:
			return;
	}
	changed();
}
function livescale(): void {
	const list: number[] = [];
	for (let i = 0; i < arguments.length; i++) list.push(Number(arguments[i]));
	liveScale = cleanScale(list);
	changed();
}
function liveroot(n: number): void {
	liveRoot = (((Math.round(Number(n)) || 0) % 12) + 12) % 12;
	changed();
}
function note(pitch: number, velocity: number): void {
	const n = Math.round(Number(pitch));
	const list = n < 10 ? keysDown : held;
	if (n >= 10 && n < 24) return;
	const at = list.indexOf(n);
	if (at >= 0) list.splice(at, 1);
	if (Number(velocity) > 0) list.push(n);
	if (n < 10) sendHold();
	else changed();
}
function sendHold(): void {
	const key = keysDown.length ? keysDown[keysDown.length - 1] + 1 : 0;
	outlet(0, "holdkey", padDown || key);
}

/** The set was loaded: the State dict by its name. Live may send it as a message too, before or after this. */
function stored(name: string): void {
	dictionary(name);
}
function dictionary(name: string): void {
	try {
		const d = new Dict(String(name));
		const data = d.get("data") as any;
		const line = Math.round(Number(d.get("line")));
		const s = decode(data);
		if (!s || !(line >= 0 && line <= 8)) {
			// nothing in it: a fresh device, a factory preset, or Undo back to the factory line
			if (!started || savedLine < 0) return;
			savedText = "";
			savedLine = -1;
			loadLine(p.line);
			changed();
			return;
		}
		const text = encode(s).join(" ");
		// our own line comes back, perhaps late: what the user does meanwhile stays
		if (started && (text === savedText || ownNames.indexOf(String(name)) >= 0) && line === savedLine) return;
		savedText = text;
		savedLine = line;
		// it belongs to another line than the Line parameter shows (Undo, presets): the parameter loads it when it comes
		if (started && line !== wantLine) return;
		state = s;
		p.line = line;
		cleanText = text;
		look.ui.sel = -1;
		look.ui.was = look.ui.say = null;
		changed();
	} catch (e) {
		error("stringline: the stored line cannot be read: " + String(e) + "\n");
	}
}
/** Every restored value is there. The stored line counts when it belongs to the Line parameter, else the factory line. */
function ready(): void {
	if (savedLine !== wantLine) {
		state = factory(wantLine).state;
		p.line = wantLine;
	}
	cleanText = encode(state).join(" ");
	started = true;
	changed();
	mgraphics.redraw();
}

/** The line as it was last changed and stored, else the factory line. Writes nothing into the Set. */
function loadLine(i: number): void {
	state = (i === savedLine && decode(savedText.split(" ").map(Number))) || factory(i).state;
	p.line = i;
	cleanText = encode(state).join(" ");
	look.ui.sel = -1;
	look.ui.was = look.ui.say = null;
}
/** Picked on the face: its sound and its scale too, as the prototype's scenes. */
function pickLine(i: number): void {
	const f = factory(i);
	const v = factoryParams(i);
	// the Set holds changes of this very line: they go. Changes of another line stay in the Set.
	const again = i === savedLine && savedText !== encode(f.state).join(" ");
	if (i === savedLine) savedLine = -1;
	loadLine(i);
	wantLine = i;
	const now: [string, number][] = [
		["line", i], ["steps", v.steps], ["grid", v.grid], ["voice", v.voice], ["hlen", v.hlen], ["tone", v.tone * 100], ["strike", v.strike * 100],
		["decay", v.decay], ["scale", SCALE_NAMES.indexOf(f.host.scaleName) + 1], ["root", f.host.root],
	];
	for (const [name, x] of now) {
		if (Math.abs(boxes[name] - x) < 1e-3) continue; // an unchanged value makes no Undo step
		boxes[name] = x;
		if (name in p) (p as Record<string, number>)[name] = x;
		outlet(1, name, x);
	}
	if (again) {
		cleanText = "";
		store();
	}
	changed();
}
function setScale(i: number): void {
	if (i !== boxes.scale) {
		boxes.scale = p.scale = i;
		outlet(1, "scale", i);
	}
	changed();
}

// ---- state in the Set: once at the end of a gesture
function store(): void {
	const list = encode(state);
	const text = list.join(" ");
	if (!started || text === cleanText) return;
	savedText = cleanText = text;
	savedLine = p.line;
	const d = new Dict();
	ownNames = ownNames.slice(-7).concat(String(d.name));
	d.parse(JSON.stringify({ v: 1, line: p.line, data: list }));
	outlet(2, "dictionary", d.name);
}

// ---- from values to tables
function host(): Host {
	return p.scale === 0 ? { root: liveRoot, scale: liveScale, held } : { root: p.root, scale: SCALES[SCALE_NAMES[p.scale - 1]], held };
}
function heardScale(): number {
	const want = host().scale.join(" ");
	return SCALE_NAMES.findIndex((n) => SCALES[n].join(" ") === want);
}
function changed(): void {
	compileDue = true;
	compiled = compileLine(state, LOOP_STEPS[p.steps], host());
	look.s = state;
	look.c = compiled;
	look.grid = GRIDS[p.grid];
	look.heard.root = host().root;
	look.heard.scale = heardScale();
	redrawSoon = true;
}
function writeTables(): void {
	compileDue = false;
	const key = [compiled.plan, p.voice, p.grid];
	if (key.some((x, i) => x !== planKey[i])) follower.setPlan(compiled, p.voice > 0, GRIDS[p.grid]);
	else follower.setCompiled(compiled);
	planKey = key;
	follower.setHoldFor(p.hlen);
	const midi = compiled.midi.join(" ");
	if (midi !== midiKey) follower.setMidi(compiled.midi);
	midiKey = midi;
}

// ---- face
const look: V = {
	s: state, c: compiled, p, heard: { root: 0, scale: 0 }, ui: newUi(), playing: false, beat: 0, step: -1, grid: 0.25, sim: follower.sim, ev: follower.ev,
	set(id, value) {
		if (id === "hold") {
			padDown = value;
			sendHold();
		} else if (id === "line") pickLine(value);
		else if (id === "scale") setScale(value);
		else {
			if (p.scale === 0) setScale(Math.max(0, heardScale()) + 1);
			if (value !== boxes.root) {
				boxes.root = p.root = value;
				outlet(1, "root", value);
			}
			changed();
		}
	},
	edit(fn) {
		const s = copy(state);
		fn(s);
		state = s;
		changed();
	},
	info(title, text) {
		faceInfo = title === null ? null : [title, text ?? ""];
	},
};
let faceInfo: [string, string] | null = null;
let infoKey = "-";
let infoWorks = true;
const SELF: [string, string] = ["Stringline", "Trains on one track. A train that stands at a station sounds. Put the mouse on something to read what it does."];
function showInfo(): void {
	const z = pointer.over;
	const t = z && z.title ? [z.title, z.text ?? ""] : faceInfo || SELF;
	const key = t.join("\n");
	if (key === infoKey || !infoWorks) return;
	infoKey = key;
	try {
		box.setboxattr("annotation_name", t[0]);
		box.setboxattr("annotation", t[1]);
	} catch (e) {
		infoWorks = false;
	}
}

const rgb: Record<string, number[]> = {};
function setInk(hex: string): void {
	let c = rgb[hex];
	if (!c) {
		const n = parseInt(hex.slice(1), 16);
		c = rgb[hex] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
	}
	mgraphics.set_source_rgba(c[0], c[1], c[2], 1);
}
const surface: Surface = {
	fill(r, c) {
		const g = mgraphics;
		setInk(c);
		for (let i = 0; i < r.length; i += 4) g.rectangle(r[i], r[i + 1], r[i + 2], r[i + 3]);
		g.fill();
	},
	stroke(a, c, w) {
		const g = mgraphics;
		setInk(c);
		g.set_line_width(w);
		g.move_to(a[0], a[1]);
		for (let i = 2; i < a.length; i += 2) g.line_to(a[i], a[i + 1]);
		g.stroke();
	},
	text(s, x, y, c, size) {
		const g = mgraphics;
		setInk(c);
		g.select_font_face(FACE_FONT);
		g.set_font_size(size);
		g.move_to(x, y);
		g.show_text(s);
	},
	measure(s, size) {
		const g = mgraphics;
		g.select_font_face(FACE_FONT);
		g.set_font_size(size);
		return (g.text_measure(s) as any)[0];
	},
};
const kit = new Kit(surface, DARK, { hover: null, active: null });
const pointer = new Pointer(kit, (e) => faceMouse(e, look));

function theme(): Theme {
	try {
		const c = colorOf(max.getcolor("live_control_fg") as any);
		if (c) return luminance(c) > 0.45 ? DARK : LIGHT;
	} catch (e) {}
	return DARK;
}
let lastTheme: Theme | null = null;

function paint(): void {
	// a fault in the picture must not stop the notes
	try {
		lastTheme = theme();
		kit.begin(lastTheme);
		const g = mgraphics as any;
		g.set_line_cap("butt");
		g.set_line_join("miter");
		draw(kit, look);
		paintFaults = 0;
	} catch (e) {
		if (paintFaults++ === 0) error("stringline: picture: " + String(e) + "\n");
	}
}

// ---- clock of the script: follow gen~, write pages, redraw at most 30 times a second
let redrawSoon = true;
let lastFrame = 0;
let lastPicture = "";
function tick(): void {
	try {
		polls++;
		if (!started) return;
		// not there yet: look them up again ten times a second
		if (!bound && polls % 10 === 1) bind();
		if (!bound) return;
		if (compileDue) writeTables();
		const a = headBuf.peek(1, 0, HEAD_SIZE) as any;
		if (!a || a.length < HEAD_SIZE) {
			bound = false;
			return;
		}
		const h = readHead(a);
		follower.poll(h);
		look.playing = h.playing;
		look.beat = h.beats;
		look.sim = follower.sim;
		look.ev = follower.ev;
		look.step = h.playing ? follower.sim.k : -1;
		look.grid = GRIDS[p.grid];
		p.hold = h.playing ? h.want : 0;
		faults = 0;
		const L = LOOP_STEPS[p.steps];
		const px = h.playing ? Math.round((h.beats / look.grid) * (512 / L)) : -1;
		const picture = [px, look.step, h.want, follower.sim.live.length].join(" ");
		const now = Date.now();
		if (polls % 50 === 0 && theme() !== lastTheme) redrawSoon = true;
		if ((picture !== lastPicture || redrawSoon) && now - lastFrame >= FRAME_MS) {
			lastPicture = picture;
			lastFrame = now;
			redrawSoon = false;
			mgraphics.redraw();
		}
	} catch (e) {
		// said once per run of errors; the next look tries again
		if (faults++ === 0) error("stringline: " + String(e) + "\n");
	}
}

function diag(): void {
	const a = headBuf ? (headBuf.peek(1, 0, 8) as any) : null;
	const s = follower.stats;
	post("stringline: head " + (a ? Array.from(a).join(" ") : "none") + " | step followed " + follower.sim.k + " | pages " + s.pages + " lines " + s.lines + " lost " + s.lost + " | polls " + polls + " | frames " + [planBuf, pagesBuf, headBuf].map((b) => (b ? b.framecount() : 0)).join(" ") + " of " + [PLAN_SIZE, PAGES_SIZE, HEAD_SIZE].join(" ") + "\n");
}

// ---- mouse. A double click is found by time (kit_model.ts); Max's own message only counts when it came alone.
let lastPress = 0;
let pressBefore = 0;
function afterMouse(): void {
	showInfo();
	mgraphics.redraw();
}
function onclick(x: number, y: number, _but: number, cmd: number, shift: number): void {
	pressBefore = lastPress;
	lastPress = Date.now();
	pointer.press(x, y, lastPress, Number(shift) > 0, Number(cmd) > 0);
	afterMouse();
}
/**
 * In which order Max sends this is not known. It only counts when one press came before it and the second one did not
 * come as onclick; and it never leaves the mouse pressed.
 */
function ondblclick(x: number, y: number, _but: number, cmd: number, shift: number): void {
	const now = Date.now();
	if (pointer.isDown || now - lastPress > 700 || now - pressBefore < 1400) return;
	pressBefore = lastPress;
	pointer.press(x, y, lastPress + 1, Number(shift) > 0, Number(cmd) > 0);
	pointer.release(x, y, Number(shift) > 0, Number(cmd) > 0);
	store();
	afterMouse();
}
function ondrag(x: number, y: number, but: number, cmd: number, shift: number): void {
	if (Number(but) > 0) pointer.move(x, y, Number(shift) > 0, Number(cmd) > 0);
	else {
		pointer.release(x, y, Number(shift) > 0, Number(cmd) > 0);
		store();
	}
	afterMouse();
}
let idleKey = "";
function onidle(x: number, y: number, but: number, cmd: number, shift: number): void {
	// the mouse moves without a button: a release got lost
	if (pointer.isDown && !(Number(but) > 0)) {
		pointer.release(x, y, Number(shift) > 0, Number(cmd) > 0);
		store();
	}
	pointer.move(x, y, Number(shift) > 0, Number(cmd) > 0);
	const u = look.ui;
	const key = [kit.inter.hover, u.hover ? [u.hover.kind, u.hover.train, u.hover.row, u.hover.at, u.hover.stand ? u.hover.stand.a : ""].join() : "", !!u.was, !!u.say].join(" ");
	showInfo();
	if (key !== idleKey) mgraphics.redraw();
	idleKey = key;
}
function onidleout(): void {
	pointer.out();
	afterMouse();
}
function notifydeleted(): void {
	if (pollTask) pollTask.cancel();
}
