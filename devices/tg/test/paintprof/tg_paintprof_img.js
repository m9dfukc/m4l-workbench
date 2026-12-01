// tg_paintprof_img.js: test-only v8ui of tg's display profiling run (devices/tg/test/paintprof/, never
// shipped). Measures drawing primitives in a 160 x 157 v8ui, the scope's size, to decide the cuts:
//   direct     640 squares (1.2 px) in one path, one fill (the scope's dots at persist 640)
//   direct80   80 squares, one fill (persist 80)
//   cached     an offscreen MGraphics drawn once, wrapped in an Image, drawn with image_surface_draw
//   cachedupd  per frame: a translucent fill over the offscreen surface (fade), 80 new squares on it,
//              a new Image from it, image_surface_draw (the "newest frames onto a cached image" idea)
//   strokes    100 1-px anti-aliased line segments in one path, one stroke (the oscillator strip style)
//   rects      the same 100 segments as 1-px rectangles, one fill
// Whether `new MGraphics(w, h)` / `new Image(mg)` / `image_surface_draw` exist in v8ui is part of the result.
//   start      runs every mode for PAINTS paints (a Task redraws every 50 ms), posts
//              "tg_pp_img <json>", then sends `done`
// Plain JavaScript, written by hand.

inlets = 1;
outlets = 1;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

const W = 160;
const H = 157;
const PAINTS = 60;
const MODES = ["direct", "direct80", "cached", "cachedupd", "strokes", "rects"];
const clock = typeof performance !== "undefined" && performance && typeof performance.now === "function" ? () => performance.now() : () => Date.now();
const clockName = typeof performance !== "undefined" && performance && typeof performance.now === "function" ? "performance.now" : "Date.now";
let seed = 1;
function rnd() {
	seed = (seed * 1664525 + 1013904223) >>> 0;
	return seed / 4294967296;
}
const pts = [];
for (let i = 0; i < 640; i++) pts.push([15 + rnd() * 130, 16 + rnd() * 130]);

let mode = -1;
let count = 0;
let samples = [];
const results = {};
let off = null;
let img = null;
let offErr = "";
let task = null;
let frame = 0;

function setupOffscreen() {
	try {
		off = new MGraphics(W, H);
		off.relative_coords = 0;
		off.autofill = 0;
		off.set_source_rgba(0.85, 0.85, 0.85, 1);
		for (let i = 0; i < 640; i++) off.rectangle(pts[i][0] - 0.6, pts[i][1] - 0.6, 1.2, 1.2);
		off.fill();
		img = new Image(off);
	} catch (e) {
		offErr = String(e);
		off = null;
		img = null;
	}
}

function start() {
	setupOffscreen();
	mode = 0;
	count = 0;
	samples = [];
	task = new Task(function () {
		mgraphics.redraw();
	});
	task.interval = 50;
	task.repeat();
}

function finishMode() {
	const s = samples.slice().sort((a, b) => a - b);
	const mean = s.reduce((a, b) => a + b, 0) / Math.max(1, s.length);
	results[MODES[mode]] = { n: s.length, mean: Math.round(mean * 1000) / 1000, p95: s.length ? Math.round(s[Math.floor(0.95 * (s.length - 1))] * 1000) / 1000 : 0 };
	mode++;
	count = 0;
	samples = [];
	if (mode >= MODES.length) {
		task.cancel();
		post("tg_pp_img " + JSON.stringify({ clock: clockName, offscreen: off ? "ok" : "failed: " + offErr, results: results }) + "\n");
		outlet(0, "done");
	}
}

function paint() {
	mgraphics.set_source_rgba(0.09, 0.09, 0.09, 1);
	mgraphics.rectangle(0, 0, W, H);
	mgraphics.fill();
	if (mode < 0 || mode >= MODES.length) return;
	const m = MODES[mode];
	frame++;
	const t0 = clock();
	try {
		if (m === "direct" || m === "direct80") {
			const n = m === "direct" ? 640 : 80;
			mgraphics.set_source_rgba(0.85, 0.85, 0.85, 1);
			for (let i = 0; i < n; i++) mgraphics.rectangle(pts[i][0] - 0.6 + (frame % 3), pts[i][1] - 0.6, 1.2, 1.2);
			mgraphics.fill();
		} else if (m === "cached") {
			if (img) mgraphics.image_surface_draw(img);
		} else if (m === "cachedupd") {
			if (off) {
				off.set_source_rgba(0.09, 0.09, 0.09, 0.25);
				off.rectangle(0, 0, W, H);
				off.fill();
				off.set_source_rgba(0.85, 0.85, 0.85, 1);
				for (let i = 0; i < 80; i++) off.rectangle(pts[(i + frame * 80) % 640][0] - 0.6, pts[(i + frame * 80) % 640][1] - 0.6, 1.2, 1.2);
				off.fill();
				img = new Image(off);
				mgraphics.image_surface_draw(img);
			}
		} else if (m === "strokes") {
			mgraphics.set_source_rgba(0.85, 0.85, 0.85, 1);
			mgraphics.set_line_width(1.5);
			for (let i = 0; i < 100; i++) {
				const y = 20 + (i % 50) * 2.5 + (frame % 2) * 0.5;
				mgraphics.move_to(10 + (i % 4) * 36, y);
				mgraphics.line_to(40 + (i % 4) * 36, y);
			}
			mgraphics.stroke();
		} else if (m === "rects") {
			mgraphics.set_source_rgba(0.85, 0.85, 0.85, 1);
			for (let i = 0; i < 100; i++) {
				const y = 20 + (i % 50) * 2.5 + (frame % 2) * 0.5;
				mgraphics.rectangle(10 + (i % 4) * 36, y - 0.75, 30, 1.5);
			}
			mgraphics.fill();
		}
	} catch (e) {
		results[m + "_error"] = String(e);
	}
	samples.push(clock() - t0);
	count++;
	if (count >= PAINTS) finishMode();
}
