// riffle_side: the letters and the settings that are part of the pattern (v8ui, 124 x 169, at x 596). The live.* boxes lie in front
// of it with their own painter. Drawing and gestures: face_model.ts. Built into devices/riffle/riffle_side.js.
//
// In:  song <...>, choice <0..4>, show <entry>, pos <playing> <ticks>, group <n> <taken>
// Out: edit <done> <state ...>, show <entry>, order (a held line is let go)
import { Side, type Pen } from "./face_model.ts";
import { decodeSong, encodeState } from "./score_model.ts";
import { look, pen } from "./pen_max.ts";

inlets = 1;
outlets = 1;
mgraphics.init();
(mgraphics as any).relative_coords = 0;
(mgraphics as any).autofill = 0;
const LEFT = 596;

const side = new Side({
	edit(s, done) {
		if (s) outlet(0, "edit", done ? 1 : 0, ...encodeState(s));
		else outlet(0, "edit", done ? 1 : 0);
	},
	show(entry) {
		outlet(0, "show", entry);
	},
	form() {
		outlet(0, "order");
	},
	redraw() {
		mgraphics.redraw();
	},
});
let key = "";
function check(): void {
	const k = side.key();
	if (k === key) return;
	key = k;
	mgraphics.redraw();
}
function song(...a: number[]): void {
	const g = decodeSong(a);
	if (!g) return;
	side.v.setSong(g);
	check();
}
function choice(n: number): void {
	side.v.setSel(Math.round(n));
	check();
}
function mem(): void {
	// only for the picture
}
function show(entry: number): void {
	side.v.entry = Math.round(entry);
	check();
}
function group(_n: number, taken: number): void {
	side.taken = taken;
	check();
}
function pos(playing: number, ticks: number): void {
	side.v.playing = playing > 0;
	side.v.ticks = ticks;
	check();
}
/** the model draws in face pixels; this box begins at x 596 */
const shifted: Pen = {
	rects: (r, c) => pen.rects(r.map((v, i) => (i % 4 ? v : v - LEFT)), c),
	text: (s, x, y, c, a, z, b) => pen.text(s, x - LEFT, y, c, a, z, b),
	measure: (s, z) => pen.measure(s, z),
};
function paint(): void {
	side.look = look();
	side.draw(shifted);
}
let held = false;
function onclick(x: number, y: number): void {
	held = true;
	side.press(x + LEFT, y);
}
function ondrag(x: number, y: number, but: number, cmd: number, shift: number): void {
	if (!held) return;
	if (but) side.drag(x + LEFT, y, shift > 0 || cmd > 0);
	else {
		held = false;
		side.release();
	}
}
function ondblclick(x: number, y: number): void {
	side.dbl(x + LEFT, y);
}
function onidle(x: number, y: number): void {
	side.move(x + LEFT, y);
}
function onidleout(): void {
	side.move(-1, -1);
}
