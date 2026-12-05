// riffle_face: the picture of Riffle (v8ui, 596 x 169): the keys, the tune and the score. Drawing and gestures: face_model.ts.
// What stands still is an image of two pixels for one face pixel, made anew only when the pattern changes; the now line, the
// figures and the hover are drawn on top. Built into devices/riffle/riffle_face.js.
//
// In:  song <...>, choice <0..4>, mem <k> <u> <d>, down <R> <L>, chord <mask>, show <entry>, pos <playing> <ticks>, group ...
// Out: edit <done> <state ...>, key R|L <0|1>
import { Face, PICH, PICW, raster, X0, Y0 } from "./face_model.ts";
import { decodeSong, encodeState } from "./score_model.ts";
import { look, pen } from "./pen_max.ts";

declare const JitterMatrix: any;
inlets = 1;
outlets = 1;
mgraphics.init();
(mgraphics as any).relative_coords = 0;
(mgraphics as any).autofill = 0;

let held = false;
const face = new Face({
	edit(s, done) {
		if (s) outlet(0, "edit", done ? 1 : 0, ...encodeState(s));
		else outlet(0, "edit", done ? 1 : 0);
	},
	key(hand, v) {
		outlet(0, "key", hand, v);
	},
	redraw() {
		mgraphics.redraw();
	},
});

// ---- messages
function song(...a: number[]): void {
	const g = decodeSong(a);
	if (!g) return;
	face.v.setSong(g);
	mgraphics.redraw();
}
function choice(n: number): void {
	face.v.setSel(Math.round(n));
	mgraphics.redraw();
}
function mem(k: number, u: number, d: number): void {
	face.v.mem = k >= 0 ? { k, u, d } : null;
	mgraphics.redraw();
}
function down(r: number, l: number): void {
	face.down = { R: r, L: l };
	mgraphics.redraw();
}
function chord(m: number): void {
	face.v.setMask(Math.round(m));
	mgraphics.redraw();
}
function show(entry: number): void {
	face.v.entry = Math.round(entry);
	mgraphics.redraw();
}
function group(): void {
	// only for the settings
}
function pos(playing: number, ticks: number): void {
	const v = face.v;
	const was = v.playing;
	v.playing = playing > 0;
	if (v.playing === was && (!v.playing || ticks === v.ticks)) return;
	v.ticks = ticks;
	mgraphics.redraw();
}

// ---- drawing
let key = "";
let img: any = null;
let mat: any = null;
let bytes: Uint8Array | null = null;
let broken = false;
function makeImage(): void {
	if (!mat) {
		mat = new JitterMatrix(4, "char", PICW * 2, PICH * 2);
		bytes = new Uint8Array(PICW * PICH * 16);
		img = new Image(PICW * 2, PICH * 2);
	}
	raster(face.layer(), bytes as Uint8Array);
	mat.copyarraytomatrix(bytes);
	img.fromnamedmatrix(mat.name);
}
function paint(): void {
	face.look = look();
	const k = face.key();
	if (!broken) {
		try {
			if (k !== key) {
				makeImage();
				key = k;
			}
			const g = mgraphics as any;
			g.save();
			g.translate(X0, Y0);
			g.scale(0.5, 0.5);
			g.image_surface_draw(img);
			g.restore();
		} catch (e) {
			broken = true;
			post("riffle_face: no image, drawing every time instead: " + String(e) + "\n");
		}
	}
	if (broken) for (const l of face.layer()) pen.rects(l.r, l.c);
	face.top(pen);
}

// ---- mouse
function onclick(x: number, y: number, _but: number, _cmd: number, shift: number): void {
	held = true;
	face.press(x, y, shift > 0);
}
function ondrag(x: number, y: number, but: number): void {
	if (!held) return;
	if (but) face.drag(x, y);
	else {
		held = false;
		face.release(x, y);
	}
}
function onidle(x: number, y: number): void {
	face.move(x, y);
}
function onidleout(): void {
	face.leave();
}
