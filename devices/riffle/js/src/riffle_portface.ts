// riffle_portface: the big figure of a port (v8ui, 72 x 169). Built into devices/riffle/riffle_portface.js.
// In:  voice <n>, alive <0|1>, sound <0|1>, synths <n>
import { drawPort } from "./face_model.ts";
import { look, pen } from "./pen_max.ts";

inlets = 1;
outlets = 1;
mgraphics.init();
(mgraphics as any).relative_coords = 0;
(mgraphics as any).autofill = 0;

const now = { voice: 1, alive: 0, sound: 0, synths: 8 };
function set(k: "voice" | "alive" | "sound" | "synths", v: number): void {
	if (now[k] === v) return;
	now[k] = v;
	mgraphics.redraw();
}
set.local = 1;
function voice(v: number): void {
	set("voice", v);
}
function alive(v: number): void {
	set("alive", v);
}
function sound(v: number): void {
	set("sound", v);
}
function synths(v: number): void {
	set("synths", v);
}
function paint(): void {
	// a voice that the Riffle does not use waits too
	drawPort(pen, look(), now.voice, now.sound > 0, now.alive > 0 && now.voice <= now.synths);
}
