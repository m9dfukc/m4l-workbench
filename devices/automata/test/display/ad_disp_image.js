// ad_disp_image.js: display candidates (b1) and (b2) of automaton's display probe
// (devices/automata/test/display/, never shipped; docs/display-probe.md). Plain JavaScript for a 160 x 160
// `v8ui`, written by hand. The patch has two boxes of this file; the controller sets each one's mode.
//
// Both keep the picture in an offscreen `Image` of 160 x 160 pixels (1 px per cell) and draw it 1:1 with
// `mgraphics.image_surface_draw`, then the readout window's frame (orange, 1 px) as rectangles on top.
//   mode setpixel   (b1) `Image.setpixel` for the cells whose class changed since the last frame
//   mode matrix     (b2) the classes through a colour table into a 4-plane char array (ARGB),
//                   `JitterMatrix.copyarraytomatrix`, then `Image.fromnamedmatrix`
// API sources: Max 9.2.1's own v8ui example Examples/javascript/v8-fft/v8-maxfft-spectrogram.js
// (new Image(w, h), setpixel, image_surface_draw); C74/help/max/v8.maxhelp (copyarraytomatrix, a typed
// array of exactly planecount x dim cells); Examples/jitter-examples/other/jsui_matriximage.js
// (fromnamedmatrix / tonamedmatrix, legacy jsui). Whether each exists in v8ui is part of the result:
// the probe posts "ad_api ..." at load.
//
// Messages: as ad_disp_runs.js (bind, fps, active, reset, report, exportframe), plus
//   mode <setpixel|matrix>
// Header (ad_head): 0 slot, 1 generation, 2 N, 3 slots, 4..7 window x y w h (cells), 8 exposure 0..1.

inlets = 1;
outlets = 1;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

const N = 160;
const CELLS = N * N;
const ORANGE = [1, 0x5a / 255, 0]; // #ff5a00, design-system-radical.md §3
// class -> RGB as floats (setpixel) and bytes (matrix): 0 white, 1 black, 2 blue
const RGBF = [[1, 1, 1], [0, 0, 0], [0, 0, 1]];
const RGBB = [[255, 255, 255], [0, 0, 0], [0, 0, 255]];
const hasPerf = typeof performance !== "undefined" && performance && typeof performance.now === "function";
const clock = hasPerf ? () => performance.now() : () => Date.now();
const clockName = hasPerf ? "performance.now" : "Date.now";

let NAME = "setpixel";
let pubBuf = null;
let headBuf = null;
let rate = 15;
let task = null;
let lastGen = -1;
let img = null;
let mat = null;
let argb = null;
let shown = new Int8Array(CELLS).fill(-1);
let win = [0, 0, 16, 16, 0];
let failed = "";
let prof = newProf();

function newProf() {
	return { t0: Date.now(), ticks: 0, newGens: 0, skipped: 0, paints: 0, changed: 0, sec: { read: [], build: [], paint: [] } };
}

function say(s) {
	post("ad_disp " + NAME + ": " + s + "\n");
}

function arr(x) {
	return typeof x === "number" ? [x] : x;
}

function api() {
	const r = { name: NAME, perfNow: hasPerf, Image: typeof Image, JitterMatrix: typeof JitterMatrix, MGraphics: typeof MGraphics };
	try {
		const t = new Image(N, N);
		r.newImageWH = "ok";
		r.setpixel = typeof t.setpixel;
		r.fromnamedmatrix = typeof t.fromnamedmatrix;
		r.tonamedmatrix = typeof t.tonamedmatrix;
		r.imageSize = t.size;
	} catch (e) {
		r.newImageWH = "failed: " + e;
	}
	try {
		const m = new JitterMatrix(4, "char", N, N);
		r.newJitterMatrix = "ok";
		r.copyarraytomatrix = typeof m.copyarraytomatrix;
		r.exportimage = typeof m.exportimage;
		m.freepeer();
	} catch (e) {
		r.newJitterMatrix = "failed: " + e;
	}
	post("ad_api " + JSON.stringify(r) + "\n");
}

function mode(m) {
	NAME = String(m) === "matrix" ? "matrix" : "setpixel";
	failed = "";
	img = null;
	shown.fill(-1);
	api();
}

function bind(pub, head) {
	try {
		pubBuf = new Buffer(String(pub));
		headBuf = new Buffer(String(head));
	} catch (e) {
		say("buffers missing: " + e);
	}
}

function fps(n) {
	rate = Math.max(1, Number(n));
	if (task) task.interval = 1000 / rate;
}

function active(on) {
	if (task) {
		task.cancel();
		task = null;
	}
	if (Number(on) > 0) {
		lastGen = -1;
		task = new Task(tick);
		task.interval = 1000 / rate;
		task.repeat();
	}
}

function reset() {
	prof = newProf();
}

// b1: setpixel on the changed cells only. Returns the number of pixels set.
function buildSetpixel(c) {
	if (!img) {
		img = new Image(N, N);
		shown.fill(-1);
	}
	let n = 0;
	for (let i = 0; i < CELLS; i++) {
		const k = c[i];
		if (shown[i] === k) continue;
		shown[i] = k;
		const col = RGBF[k] || RGBF[0];
		img.setpixel(i % N, (i / N) | 0, col[0], col[1], col[2], 1);
		n++;
	}
	return n;
}

// b2: class -> ARGB bytes, one copy into a char matrix, the matrix into the Image.
function fillArgb(c, a) {
	for (let i = 0, j = 0; i < CELLS; i++, j += 4) {
		const col = RGBB[c[i]] || RGBB[0];
		a[j] = 255;
		a[j + 1] = col[0];
		a[j + 2] = col[1];
		a[j + 3] = col[2];
	}
}

function buildMatrix(c) {
	if (!mat) {
		mat = new JitterMatrix(4, "char", N, N);
		argb = new Uint8Array(CELLS * 4);
	}
	if (!img) img = new Image(N, N);
	fillArgb(c, argb);
	mat.copyarraytomatrix(argb);
	img.fromnamedmatrix(mat.name);
	return CELLS;
}

function build(c) {
	return NAME === "matrix" ? buildMatrix(c) : buildSetpixel(c);
}

function tick() {
	if (!headBuf || !pubBuf || failed) return;
	prof.ticks++;
	const t0 = clock();
	const h = arr(headBuf.peek(1, 0, 9));
	const gen = h[1];
	if (gen === lastGen) return;
	if (lastGen >= 0 && gen > lastGen + 1) prof.skipped += gen - lastGen - 1;
	lastGen = gen;
	const c = arr(pubBuf.peek(1, h[0] * CELLS, CELLS));
	win = [h[4], h[5], h[6], h[7], h[8]];
	const t1 = clock();
	try {
		prof.changed += build(c);
	} catch (e) {
		failed = String(e);
		say("build failed: " + failed);
		return;
	}
	const t2 = clock();
	prof.sec.read.push(t1 - t0);
	prof.sec.build.push(t2 - t1);
	prof.newGens++;
	mgraphics.redraw();
}

function frameRects(w) {
	const x0 = w[0] - 1;
	const y0 = w[1] - 1;
	const x1 = w[0] + w[2];
	const y1 = w[1] + w[3];
	const e = Math.min(1, Math.max(0, w[4]));
	const sh = Math.max(1, Math.ceil((e * (w[2] + 2)) / 2));
	const sv = Math.max(1, Math.ceil((e * (w[3] + 2)) / 2));
	return [
		[x0, y0, sh, 1], [x1 - sh + 1, y0, sh, 1], [x0, y1, sh, 1], [x1 - sh + 1, y1, sh, 1],
		[x0, y0, 1, sv], [x0, y1 - sv + 1, 1, sv], [x1, y0, 1, sv], [x1, y1 - sv + 1, 1, sv],
	];
}

function paint() {
	if (!img) {
		mgraphics.set_source_rgba(0.5, 0.5, 0.5, 1);
		mgraphics.rectangle(0, 0, N, N);
		mgraphics.fill();
		return;
	}
	const t0 = clock();
	mgraphics.image_surface_draw(img);
	mgraphics.set_source_rgba(ORANGE[0], ORANGE[1], ORANGE[2], 1);
	for (const r of frameRects(win)) mgraphics.rectangle(r[0], r[1], r[2], r[3]);
	mgraphics.fill();
	prof.sec.paint.push(clock() - t0);
	prof.paints++;
}

function stats(a) {
	if (!a.length) return { n: 0, mean: 0, p95: 0, max: 0, sum: 0 };
	const s = a.slice().sort((p, q) => p - q);
	const sum = s.reduce((p, q) => p + q, 0);
	const r3 = (v) => Math.round(v * 1000) / 1000;
	return { n: s.length, mean: r3(sum / s.length), p95: r3(s[Math.floor(0.95 * (s.length - 1))]), max: r3(s[s.length - 1]), sum: r3(sum) };
}

function report(cell) {
	const wall = Math.max(1, Date.now() - prof.t0);
	const sec = {};
	let busy = 0;
	for (const k in prof.sec) {
		sec[k] = stats(prof.sec[k]);
		busy += sec[k].sum;
	}
	post("ad_prof " + NAME + " " + JSON.stringify({
		cell: String(cell), clock: clockName, wallMs: wall, ticks: prof.ticks, newGens: prof.newGens, skippedGens: prof.skipped,
		paints: prof.paints, paintsPerSec: Math.round((prof.paints * 100000) / wall) / 100,
		pixelsPerBuild: prof.newGens ? Math.round(prof.changed / prof.newGens) : 0,
		msPerSec: Math.round((busy * 100000) / wall) / 100, sections: sec, failed: failed,
	}) + "\n");
}

// The offscreen Image itself (what paint() draws 1:1), without overlay, as PNG.
function exportframe(gen, path) {
	let res = "ok";
	try {
		const c = arr(pubBuf.peek(1, Number(gen) * CELLS, CELLS));
		img = null;
		build(c);
		const m = new JitterMatrix(4, "char", N, N);
		img.tonamedmatrix(m.name);
		m.exportimage(String(path), "png");
		m.freepeer();
	} catch (e) {
		res = "failed: " + e;
	}
	post("ad_export " + NAME + " " + JSON.stringify({ gen: Number(gen), path: String(path), result: res }) + "\n");
}
