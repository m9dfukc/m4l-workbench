// ad_disp_matrix.js: display candidate (c) of automaton's display probe (devices/automata/test/display/,
// never shipped; docs/display-probe.md). Plain JavaScript for a `v8` (no UI of its own), written by hand.
//
// On each new generation: the classes through a colour table into a 4-plane char array (ARGB, 1 px per
// cell), the window frame (orange, 1 px) written into the same pixels, one `copyarraytomatrix` into a
// 160 x 160 char matrix, then "jit_matrix <name>" out of outlet 0 to a 160 x 160 `jit.pwindow @interp 0`.
// The pwindow's own drawing happens after this script returns, in Max's UI work: only the process CPU
// sample (cpu_sampler.py) sees it.
// API source: C74/help/max/v8.maxhelp, "v8 has some new fast paths to set and get values in a Jitter
// Matrix using TypedArrays" (copyarraytomatrix; the typed array must match type and planecount x dim).
//
// Messages: bind, fps, active, reset, report, exportframe (as ad_disp_runs.js; the export writes the
// matrix that is sent to the pwindow, without overlay).
// Header (ad_head): 0 slot, 1 generation, 2 N, 3 slots, 4..7 window x y w h (cells), 8 exposure 0..1.

inlets = 1;
outlets = 1;

const NAME = "pwindow";
const N = 160;
const CELLS = N * N;
const RGBB = [[255, 255, 255], [0, 0, 0], [0, 0, 255]];
const ORANGE = [255, 0x5a, 0]; // #ff5a00, design-system-radical.md §3
const hasPerf = typeof performance !== "undefined" && performance && typeof performance.now === "function";
const clock = hasPerf ? () => performance.now() : () => Date.now();
const clockName = hasPerf ? "performance.now" : "Date.now";

let pubBuf = null;
let headBuf = null;
let rate = 15;
let task = null;
let lastGen = -1;
let mat = null;
let argb = null;
let failed = "";
let prof = newProf();

function newProf() {
	return { t0: Date.now(), ticks: 0, newGens: 0, skipped: 0, sends: 0, sec: { read: [], build: [], send: [] } };
}

function say(s) {
	post("ad_disp " + NAME + ": " + s + "\n");
}

function arr(x) {
	return typeof x === "number" ? [x] : x;
}

function bind(pub, head) {
	try {
		pubBuf = new Buffer(String(pub));
		headBuf = new Buffer(String(head));
	} catch (e) {
		say("buffers missing: " + e);
	}
	try {
		mat = new JitterMatrix(4, "char", N, N);
		argb = new Uint8Array(CELLS * 4);
		post("ad_api " + JSON.stringify({ name: NAME, perfNow: hasPerf, newJitterMatrix: "ok", matrixName: mat.name,
			copyarraytomatrix: typeof mat.copyarraytomatrix, exportimage: typeof mat.exportimage }) + "\n");
	} catch (e) {
		failed = "JitterMatrix: " + e;
		post("ad_api " + JSON.stringify({ name: NAME, perfNow: hasPerf, newJitterMatrix: "failed: " + e }) + "\n");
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

function fillArgb(c, a) {
	for (let i = 0, j = 0; i < CELLS; i++, j += 4) {
		const col = RGBB[c[i]] || RGBB[0];
		a[j] = 255;
		a[j + 1] = col[0];
		a[j + 2] = col[1];
		a[j + 3] = col[2];
	}
}

function setPx(a, x, y) {
	if (x < 0 || y < 0 || x >= N || y >= N) return;
	const j = (y * N + x) * 4;
	a[j] = 255;
	a[j + 1] = ORANGE[0];
	a[j + 2] = ORANGE[1];
	a[j + 3] = ORANGE[2];
}

// The same frame segments as the v8ui candidates, written as pixels.
function overlay(a, w) {
	const x0 = w[0] - 1;
	const y0 = w[1] - 1;
	const x1 = w[0] + w[2];
	const y1 = w[1] + w[3];
	const e = Math.min(1, Math.max(0, w[4]));
	const sh = Math.max(1, Math.ceil((e * (w[2] + 2)) / 2));
	const sv = Math.max(1, Math.ceil((e * (w[3] + 2)) / 2));
	for (let i = 0; i < sh; i++) {
		setPx(a, x0 + i, y0);
		setPx(a, x1 - i, y0);
		setPx(a, x0 + i, y1);
		setPx(a, x1 - i, y1);
	}
	for (let i = 0; i < sv; i++) {
		setPx(a, x0, y0 + i);
		setPx(a, x0, y1 - i);
		setPx(a, x1, y0 + i);
		setPx(a, x1, y1 - i);
	}
}

function tick() {
	if (!headBuf || !pubBuf || !mat || failed) return;
	prof.ticks++;
	const t0 = clock();
	const h = arr(headBuf.peek(1, 0, 9));
	const gen = h[1];
	if (gen === lastGen) return;
	if (lastGen >= 0 && gen > lastGen + 1) prof.skipped += gen - lastGen - 1;
	lastGen = gen;
	const c = arr(pubBuf.peek(1, h[0] * CELLS, CELLS));
	const t1 = clock();
	try {
		fillArgb(c, argb);
		overlay(argb, [h[4], h[5], h[6], h[7], h[8]]);
		mat.copyarraytomatrix(argb);
	} catch (e) {
		failed = String(e);
		say("build failed: " + failed);
		return;
	}
	const t2 = clock();
	outlet(0, "jit_matrix", mat.name);
	const t3 = clock();
	prof.sec.read.push(t1 - t0);
	prof.sec.build.push(t2 - t1);
	prof.sec.send.push(t3 - t2);
	prof.newGens++;
	prof.sends++;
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
	// "paints" here are matrices sent: whether the pwindow drew each one on screen is not visible to JS
	post("ad_prof " + NAME + " " + JSON.stringify({
		cell: String(cell), clock: clockName, wallMs: wall, ticks: prof.ticks, newGens: prof.newGens, skippedGens: prof.skipped,
		paints: prof.sends, paintsPerSec: Math.round((prof.sends * 100000) / wall) / 100,
		msPerSec: Math.round((busy * 100000) / wall) / 100, sections: sec, failed: failed,
	}) + "\n");
}

function exportframe(gen, path) {
	let res = "ok";
	try {
		fillArgb(arr(pubBuf.peek(1, Number(gen) * CELLS, CELLS)), argb);
		mat.copyarraytomatrix(argb);
		mat.exportimage(String(path), "png");
		outlet(0, "jit_matrix", mat.name);
	} catch (e) {
		res = "failed: " + e;
	}
	post("ad_export " + NAME + " " + JSON.stringify({ gen: Number(gen), path: String(path), result: res }) + "\n");
}
