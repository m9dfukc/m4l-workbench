// automata_picture: the picture of the automaton in a 173 x 162 v8ui (162 the picture, then the gutter with the tie), with the window's frame, the mouse gestures and
// the drawing (docs/automata-design.md 6). Built by tools/js-build.mjs into devices/automata/automata_picture.js.
//
// In:  buffers <pub> <head> | palette <0..2> | fps <n> | winx / winy / winw / winh <v> from the number boxes
//      toolmode <0 window, 1 draw> | brush <1..48> | cellsize <0..3> (1, 2, 4, 8 pixels)
// Out: 0 winx / winy / winw / winh <v> during a drag; drawval, drawa, drawb, drawreq (a stroke; drawreq last);
//        pubreq <n> (please publish again): all straight to gen~
//        brush <n> when its size is changed with Cmd
//      1 winx .. winh once at mouse-up, only for values that changed, and brush (to the number boxes)
//
// The image is built from a Jitter matrix and drawn 1:1 (test/display, candidate b2). It is rebuilt only for a
// new picture; the frame is redrawn when the window or its exposure changes.

import { brushDrag, brushSpan, cellAt, paintStroke, strokeValue } from "./draw_model.ts";
import { CELLS, N } from "./field_model.ts";
import { columnTone, themePalette } from "./paint_model.ts";
import { drag, fit, frameRects, PALETTES, press, tieRects, type Drag, type Win } from "./window_model.ts";

declare const JitterMatrix: any;
declare const Image: any;

inlets = 1;
outlets = 2;
mgraphics.init();
(mgraphics as any).relative_coords = 0;
(mgraphics as any).autofill = 0;

const ORANGE = [1, 0x5a / 255, 0];
const REQ0 = Math.floor(Date.now() % 900000) + 1;
let names: string[] = [];
let pubBuf: any = null;
let headBuf: any = null;
let task: any = null;
let rate = 15;
let pal = 0;
let lastPub = -1;
let dirtyImage = true;
let classes: number[] | null = null;
let img: any = null;
let mat: any = null;
let argb: Uint8Array | null = null;
let win: Win = { x: 72, y: 72, w: 16, h: 16 };
let lastHead = "";
let expo = 0;
let dg: Drag | null = null;
let polls = 0;
let seen = 0;      // polls since the first picture
let told = false;
let errors = 0;
let req = REQ0;
let tool = 0;
let brushN = 4;
let cs = 1;        // pixels per cell
let hover = -1;    // the cell under the pointer (Draw), -1 = outside
// a stroke: its value, the cell that was sent last, the newest cell
let st: { val: number; sent: number; now: number } | null = null;
// the brush size while it is changed with Cmd: the size with its fraction (NaN = not being changed), where the pointer
// was before, and the pause after which the number box gets it
let sizeF = NaN;
let lastX = 0;
let lastY = 0;
let sizeTask: any = null;
let stTime = 0;
let stTask: any = null;

function buffers(pub: string, head: string): void {
	names = [String(pub), String(head)];
	bind();
	if (task) task.cancel();
	task = new Task(poll);
	task.interval = 1000 / rate;
	task.repeat();
}

function bind(): void {
	pubBuf = new Buffer(names[0]);
	headBuf = new Buffer(names[1]);
	lastPub = -1;
	errors = 0;
}

function fps(n: number): void {
	rate = Math.min(Math.max(Number(n) || 15, 1), 30);
	if (task) task.interval = 1000 / rate;
}

function setWin(p: Partial<Win>): void {
	if (dg) return;
	win = fit({ ...win, ...p });
	mgraphics.redraw();
}

function toolmode(v: number): void {
	tool = Number(v) > 0.5 ? 1 : 0;
	dg = null;
	endSize();
	hover = -1;
	mgraphics.redraw();
}

function brush(v: number): void {
	brushN = Math.min(Math.max(Math.round(Number(v)) || 1, 1), 48);
	if (tool) mgraphics.redraw();
}

function cellsize(v: number): void {
	cs = 1 << Math.min(Math.max(Math.round(Number(v)) || 0, 0), 3);
	if (tool) mgraphics.redraw();
}

function nextReq(): number {
	req = (req % 999999) + 1;
	return req;
}

function winx(v: number): void {
	setWin({ x: Number(v) });
}

function winy(v: number): void {
	setWin({ y: Number(v) });
}

function winw(v: number): void {
	setWin({ w: Number(v) });
}

function winh(v: number): void {
	setWin({ h: Number(v) });
}

function palette(n: number): void {
	pal = Math.min(Math.max(Math.round(Number(n)) || 0, 0), PALETTES.length - 1);
	dirtyImage = true;
	mgraphics.redraw();
}

/** No picture yet: ask for one three times a second, look the buffers up again, and say once in the console what the
 *  engine reports (Live test t2: a white picture while the sound was heard; cause not found yet). */
function waiting(h: number[] | null): void {
	polls++;
	if (polls % 5 === 0) outlet(0, "pubreq", nextReq());
	if (polls % 15 === 0) bind();
	if (polls === 45 && !told) {
		told = true;
		post("automata_picture: no picture after 3 s. header " + (h ? h.join(" ") : "not readable") + " frames " + pubBuf.framecount() + " " + headBuf.framecount() + "\n");
	}
}

function poll(): void {
	if (!pubBuf || !headBuf || errors > 100) return;
	try {
		const h = headBuf.peek(1, 0, 16);
		if (!h || h.length < 16) {
			if (!classes) waiting(null);
			return;
		}
		let redraw = false;
		// while a stroke is being drawn, the picture on the screen is the newer one
		if (h[2] !== lastPub && !st) {
			const c = pubBuf.peek(1, h[0] * CELLS, CELLS);
			// a whole picture only: the ring reads black in every published picture
			if (c && c.length === CELLS && c[0] > 0.5) {
				classes = c;
				lastPub = h[2];
				dirtyImage = true;
				redraw = true;
			}
		}
		if (!classes) waiting(h);
		else if (seen < 30) {
			// the first image is built a few times: it may have been built before the box could be seen
			seen++;
			if (seen % 10 === 0) {
				dirtyImage = true;
				redraw = true;
			}
		}
		if (!dg) {
			// the engine's window counts when it changes; between that, the number boxes' values stand
			const r = { x: h[4], y: h[5], w: h[6], h: h[7] };
			const key = r.x + " " + r.y + " " + r.w + " " + r.h;
			const changed = key !== lastHead;
			lastHead = key;
			if (changed && r.w > 0 && (r.x !== win.x || r.y !== win.y || r.w !== win.w || r.h !== win.h)) {
				win = r;
				redraw = true;
			}
		}
		// quantised, so that a slow growth does not redraw every frame
		const e = Math.round(h[8] * 32) / 32;
		if (e !== expo) {
			expo = e;
			redraw = true;
		}
		errors = 0;
		if (redraw) mgraphics.redraw();
	} catch (e) {
		fault(e);
	}
}

function fault(e: unknown): void {
	// said once per run of errors; the next poll tries again
	if (errors++ === 0) error("automata_picture: " + String(e) + "\n");
}

function buildImage(): void {
	if (!classes) return;
	if (!mat) {
		mat = new JitterMatrix(4, "char", N, N);
		argb = new Uint8Array(CELLS * 4);
		img = new Image(N, N);
	}
	const a = argb as Uint8Array;
	const p = PALETTES[pal];
	for (let i = 0, j = 0; i < CELLS; i++, j += 4) {
		const c = p[classes[i] | 0] || p[0];
		a[j] = c[0];
		a[j + 1] = c[1];
		a[j + 2] = c[2];
		a[j + 3] = c[3];
	}
	mat.copyarraytomatrix(a);
	img.fromnamedmatrix(mat.name);
	dirtyImage = false;
}

function paint(): void {
	if (dirtyImage && classes && errors <= 100) {
		try {
			buildImage();
		} catch (e) {
			fault(e);
		}
	}
	const g = mgraphics as any;
	// a thin line around the picture: the ring of living cells may have the colour of the device
	const c = max.getcolor("live_control_fg_zombie") as any;
	if (c && c.length >= 3) g.set_source_rgba(c[0], c[1], c[2], 1);
	else g.set_source_rgba(0.5, 0.5, 0.5, 1);
	g.rectangle(0, 0, N + 2, 1);
	g.rectangle(0, N + 1, N + 2, 1);
	g.rectangle(0, 0, 1, N + 2);
	g.rectangle(N + 1, 0, 1, N + 2);
	g.fill();
	if (!tool) {
		// the line from the window to its numbers
		const t = columnTone(themePalette((id: string) => max.getcolor(id)), "label");
		g.set_source_rgba(t[0], t[1], t[2], t[3]);
		for (const r of tieRects(win)) g.rectangle(r[0], r[1], r[2], r[3]);
		g.fill();
	}
	g.translate(1, 1);
	if (img && classes) g.image_surface_draw(img);
	else {
		// before the first picture: the colour of the living cells
		const f = PALETTES[pal][2];
		g.set_source_rgba(f[1] / 255, f[2] / 255, f[3] / 255, 1);
		g.rectangle(0, 0, N, N);
		g.fill();
	}
	g.set_source_rgba(ORANGE[0], ORANGE[1], ORANGE[2], 1);
	for (const r of frameRects(win, expo, dg !== null && dg.moved)) g.rectangle(r[0], r[1], r[2], r[3]);
	g.fill();
	if (tool && hover >= 0) {
		// the brush: a black and a white line, so that it shows on every palette
		const [x0, x1] = brushSpan(hover % N, brushN, cs);
		const [y0, y1] = brushSpan(Math.floor(hover / N), brushN, cs);
		if (x1 >= x0 && y1 >= y0) {
			outline(g, x0 - 2, y0 - 2, x1 - x0 + 5, y1 - y0 + 5, 0);
			outline(g, x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3, 1);
		}
	}
}

function outline(g: any, x: number, y: number, w: number, h: number, v: number): void {
	g.set_source_rgba(v, v, v, 1);
	g.rectangle(x, y, w, 1);
	g.rectangle(x, y + h - 1, w, 1);
	g.rectangle(x, y, 1, h);
	g.rectangle(x + w - 1, y, 1, h);
	g.fill();
}

const PARTS: ["winx" | "winy" | "winw" | "winh", keyof Win][] = [["winx", "x"], ["winy", "y"], ["winw", "w"], ["winh", "h"]];

function send(o: number, from: Win, to: Win): void {
	for (const [name, k] of PARTS) if (from[k] !== to[k]) outlet(o, name, to[k]);
}

/** The stroke from the cell sent last to the newest one, at most every 12 ms: two requests in one audio vector would
 *  count as one. */
function flushStroke(): void {
	if (stTask) stTask.cancel();
	stTask = null;
	if (!st || st.sent === st.now) return;
	outlet(0, "drawval", st.val);
	outlet(0, "drawa", st.sent < 0 ? st.now : st.sent);
	outlet(0, "drawb", st.now);
	outlet(0, "drawreq", nextReq());
	st.sent = st.now;
	stTime = Date.now();
}

function strokeSoon(): void {
	if (stTask) return;
	const wait = stTime + 12 - Date.now();
	if (wait <= 0) flushStroke();
	else {
		stTask = new Task(flushStroke);
		stTask.schedule(wait);
	}
}

function strokeTo(cell: number): void {
	if (!st || !classes) return;
	paintStroke(classes, st.now < 0 ? cell : st.now, cell, brushN, st.val, cs);
	st.now = cell;
	hover = cell;
	dirtyImage = true;
	strokeSoon();
	mgraphics.redraw();
}

function onclick(x: number, y: number): void {
	if (!tool) {
		// in the gutter only the window's own corner or side counts
		const d = press(win, x - 1, y - 1);
		dg = x > N + 1 && d.zone === "draw" ? null : d;
		return;
	}
	if (!classes || x > N + 1) return;
	lastX = x;
	lastY = y;
	if (st) flushStroke();
	const cell = cellAt(x - 1, y - 1);
	st = { val: strokeValue(classes, cell, cs), sent: -1, now: -1 };
	strokeTo(cell);
}

function ondrag(x: number, y: number, but: number, cmd: number, shift: number): void {
	if (tool) {
		if (!st) return;
		resize(x, y, Number(cmd) > 0);
		strokeTo(cellAt(x - 1, y - 1));
		if (Number(but) === 0) {
			endStroke();
			endSize();
		}
		return;
	}
	if (!dg) return;
	const d = dg;
	const now = drag(d, x - 1, y - 1, Number(shift) > 0, Number(cmd) > 0);
	if (now.x !== win.x || now.y !== win.y || now.w !== win.w || now.h !== win.h) {
		send(0, win, now);
		win = now;
		mgraphics.redraw();
	}
	if (Number(but) === 0) {
		dg = null;
		if (d.moved) send(1, d.start, win);
		mgraphics.redraw();
	}
}

function endStroke(): void {
	const s = st;
	if (!s) return;
	if (s.sent === s.now) {
		st = null;
		return;
	}
	// the last piece goes out after its 12 ms; then the engine's pictures count again
	if (stTask) stTask.cancel();
	stTask = new Task(() => {
		flushStroke();
		st = null;
		endSize();
	});
	stTask.schedule(Math.max(stTime + 12 - Date.now(), 1));
}

/** With Cmd held the size of the brush follows the pointer's way: while a stroke is drawn, and while the mouse only
 *  moves (no button), which changes the size without drawing. */
function resize(x: number, y: number, cmd: boolean): void {
	const dx = x - lastX;
	const dy = y - lastY;
	lastX = x;
	lastY = y;
	if (!cmd) return;
	sizeF = brushDrag(isNaN(sizeF) ? brushN : sizeF, dx, dy);
	const n = Math.round(sizeF);
	if (n !== brushN) {
		brushN = n;
		outlet(0, "brush", n);
		mgraphics.redraw();
	}
	// the number box gets the size once, when the hand rests
	if (sizeTask) sizeTask.cancel();
	sizeTask = new Task(endSize);
	sizeTask.schedule(400);
}

function endSize(): void {
	if (sizeTask) sizeTask.cancel();
	sizeTask = null;
	if (isNaN(sizeF)) return;
	// while the button is down, wait for its release: one undo step per gesture
	if (st) return;
	sizeF = NaN;
	outlet(1, "brush", brushN);
}

function onidle(x: number, y: number, _but?: number, cmd?: number): void {
	if (!tool) return;
	if (hover < 0) {
		lastX = x;
		lastY = y;
	}
	resize(x, y, Number(cmd) > 0);
	const c = x > N + 1 ? -1 : cellAt(x - 1, y - 1);
	if (c !== hover) {
		hover = c;
		mgraphics.redraw();
	}
}

function onidleout(): void {
	endSize();
	if (hover < 0) return;
	hover = -1;
	mgraphics.redraw();
}

function notifydeleted(): void {
	if (task) task.cancel();
	if (stTask) stTask.cancel();
	if (sizeTask) sizeTask.cancel();
	if (mat) mat.freepeer();
}
