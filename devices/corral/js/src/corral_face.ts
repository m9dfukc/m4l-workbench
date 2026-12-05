// corral_face: the face of Corral (v8ui, the whole device: 716 x 169). It runs the prototype's face (sheet_model.ts, layout
// A) on mgraphics; the parameters' live.* boxes lie in front of it, see-through, so Live's automation, mapping and Push
// work on them while this script draws their values (docs/build-notes.md B7, B8). Built into corral_face.js.
//
// In:  state <json>, p <id> <v> (the core's units), hold <v>, host <root> <name> <steps...>, held <notes...>,
//      pos <playing> <ticks>, ready, shut (the overlay over the column was clicked)
// Out: edit <done> <json>, param <id> <v> (Live's units), menu <0|1> (the settings are open: the shell shows Swing and Turn
//      and the overlay over the column)
import "./polyfill_max.ts";
import { MgCanvas } from "./canvas_max.ts";
import { core, type State } from "./core_model.ts";
import { coreDefaults, decodeState, encodeState, fromCore } from "./device_model.ts";
import { DeviceView, drawFace, newKit, Pointer, type Mods } from "./face_model.ts";
import { hexOf, isDark, palette } from "./theme_model.ts";

inlets = 1;
outlets = 1;
mgraphics.init();
(mgraphics as any).relative_coords = 0;
(mgraphics as any).autofill = 0;

let menuShown = false;
let infoShown = "";
const view = new DeviceView(
	{
		edit(s: State, done: boolean) {
			outlet(0, "edit", done ? 1 : 0, encodeState(s));
		},
		set(id: string, v: number) {
			outlet(0, "param", id, id === "hold" ? v : fromCore(id, v));
		},
		info(title: string | null, text: string) {
			// Live's Info View shows the box's annotation; whether it follows a change while the mouse stays: open check (B8)
			const key = title === null ? "" : title + "\u0000" + text;
			if (key === infoShown) return;
			infoShown = key;
			try {
				const b: any = (globalThis as any).box;
				if (!b) return;
				b.setboxattr("annotation_name", title === null ? FACE_TITLE : title);
				b.setboxattr("annotation", title === null ? FACE_INFO : text);
			} catch (e) {
				// no box (preview)
			}
		},
		redraw() {
			due = true;
		},
	},
	coreDefaults(),
	core.init(),
);
const FACE_TITLE = "Corral";
const FACE_INFO =
	"Click notes on the Tonnetz to fence them in: the loop is the ring of chords around them, and each step moves one voice. " +
	"Drag a fenced note to move its loop. The lanes below show when each voice plays; drag a note there for its time.";

const g = new MgCanvas(mgraphics);
const kit = newKit(g, view);
const pointer = new Pointer(kit, view);

// ---- drawing: at most one picture per frame of the clock below
let due = true;
const frame = new Task(function () {
	if (!due) return;
	due = false;
	mgraphics.redraw();
});
frame.interval = 40; // 25 pictures a second at most
frame.repeat();

let colours = palette(true);
function look(): void {
	try {
		const m: any = max;
		const dark = isDark(m.getcolor("live_control_fg"));
		colours = palette(dark);
		view.dark = dark;
		const acc = hexOf(m.getcolor("live_control_selection"));
		if (acc) colours = { ...colours, accent: acc };
	} catch (e) {
		// no max.getcolor (preview): the dark palette
	}
}
let looked = 0;
function paint_(): void {
	// Live's theme colours: asked once a second, not in every picture (check 101)
	const now = Date.now();
	if (now - looked > 1000) {
		looked = now;
		look();
	}
	g.reset();
	drawFace(kit, view, colours);
	const open = !!view.ui.menu;
	if (open !== menuShown) {
		menuShown = open;
		outlet(0, "menu", open ? 1 : 0);
	}
}

// ---- messages
function state(json: string): void {
	const s = decodeState(String(json));
	if (!s) return;
	view.setState(s);
	due = true;
}
function p(id: string, v: number): void {
	view.setParam(String(id), Number(v));
	due = true;
}
function hold(v: number): void {
	view.setParam("hold", Number(v));
	due = true;
}
function host(root: number, name: string, ...steps: number[]): void {
	view.setHost(Number(root), steps.map(Number), String(name));
	due = true;
}
function held(...notes: number[]): void {
	view.setHeld(notes.map(Number));
	due = true;
}
let lastK = -2;
/** Live's transport: playing, and the song position in ticks (480 a beat); the face counts sub-steps of 10 ticks */
function pos(playing: number, ticks: number): void {
	const on = Number(playing) > 0;
	const kk = on ? Math.floor(Number(ticks) / 10 + 1e-6) : -1;
	if (kk === lastK) return;
	lastK = kk;
	view.setPos(on, kk);
	due = true;
}
function ready(): void {
	outlet(0, "ask");
	due = true;
}

// ---- mgraphics calls paint(); the mouse
function paint(): void {
	paint_();
}
const mods = (cmd: number, shift: number, alt: number, ctrl: number): Mods => ({ shift: shift > 0, alt: alt > 0, cmd: cmd > 0 || ctrl > 0 });
function onclick(x: number, y: number, _but: number, cmd: number, shift: number, _caps: number, alt: number, ctrl: number): void {
	pointer.press(x, y, mods(cmd, shift, alt, ctrl), Date.now());
}
function ondrag(x: number, y: number, but: number, cmd: number, shift: number, _caps: number, alt: number, ctrl: number): void {
	if (but) pointer.drag(x, y, mods(cmd, shift, alt, ctrl));
	else pointer.release(x, y, mods(cmd, shift, alt, ctrl));
}
function onidle(x: number, y: number, _but: number, cmd: number, shift: number, _caps: number, alt: number, ctrl: number): void {
	pointer.move(x, y, mods(cmd, shift, alt, ctrl));
}
function onidleout(): void {
	pointer.leave();
}
/** the overlay over the column was clicked while the settings were open: close them, nothing else (U26) */
function shut(): void {
	if (!view.ui.menu) return;
	view.ui.menu = false;
	due = true;
}
outlet(0, "ask");
