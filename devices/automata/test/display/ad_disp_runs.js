// ad_disp_runs.js: display candidate (a) of automaton's display probe (devices/automata/test/display/,
// never shipped; docs/display-probe.md). Plain JavaScript for a 160 x 160 `v8ui`, written by hand.
//
// The baseline: the newest published generation drawn with mgraphics as one integer-aligned 1-px-high
// rectangle per horizontal run of blue cells and of black cells (white is the background fill), one path
// and one fill per colour; then the readout window's frame (orange, 1 px) as rectangles. Expected to be
// too slow at 160 x 160 (7300-9700 runs per frame, prototypes-round3.md T2).
//
// Messages (from the probe's controller, ad_probe.js):
//   bind <pub> <head>   buffer~ names (published classes, header)
//   fps <n>             frame-rate cap: the poll timer runs every 1000 / n ms
//   active <0|1>        start / stop polling (a stopped display never repaints)
//   reset               clear the profile
//   report <cell>       post "ad_prof runs <json>" with the profile since `reset`
//   exportframe <gen> <path>   draw generation <gen> without overlay into an offscreen surface and write
//                       it as PNG (MGraphics -> Image -> jit.matrix -> exportimage); posts "ad_export ..."
// Header (ad_head): 0 slot, 1 generation, 2 N, 3 slots, 4..7 window x y w h (cells), 8 exposure 0..1.

inlets = 1;
outlets = 1;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

const NAME = "runs";
const N = 160;
const CELLS = N * N;
const ORANGE = [1, 0x5a / 255, 0]; // #ff5a00, design-system-radical.md §3
const hasPerf = typeof performance !== "undefined" && performance && typeof performance.now === "function";
const clock = hasPerf ? () => performance.now() : () => Date.now();
const clockName = hasPerf ? "performance.now" : "Date.now";

let pubName = "";
let headName = "";
let pubBuf = null;
let headBuf = null;
let rate = 15;
let task = null;
let lastGen = -1;
let cls = null;
let win = [0, 0, 16, 16, 0];
let prof = newProf();

function newProf() {
	return { t0: Date.now(), ticks: 0, newGens: 0, skipped: 0, paints: 0, runs: 0, sec: { read: [], paint: [] } };
}

function say(s) {
	post("ad_disp " + NAME + ": " + s + "\n");
}

function arr(x) {
	return typeof x === "number" ? [x] : x;
}

function bind(pub, head) {
	pubName = String(pub);
	headName = String(head);
	try {
		pubBuf = new Buffer(pubName);
		headBuf = new Buffer(headName);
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

// Poll: read the header; on a new generation read the slot and request one repaint.
function tick() {
	if (!headBuf || !pubBuf) return;
	prof.ticks++;
	const t0 = clock();
	const h = arr(headBuf.peek(1, 0, 9));
	const gen = h[1];
	if (gen === lastGen) return;
	if (lastGen >= 0 && gen > lastGen + 1) prof.skipped += gen - lastGen - 1;
	lastGen = gen;
	cls = arr(pubBuf.peek(1, h[0] * CELLS, CELLS));
	win = [h[4], h[5], h[6], h[7], h[8]];
	prof.sec.read.push(clock() - t0);
	prof.newGens++;
	mgraphics.redraw();
}

// Overlay segments: each side of a 1-px frame around the window grows in from both corners with the
// exposure (G15); at exposure 0 only the corner pixels show.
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

// The picture: white ground, then runs of class 2 (blue) and class 1 (black). Returns the run count.
function drawCells(g, c) {
	let n = 0;
	g.set_source_rgba(1, 1, 1, 1);
	g.rectangle(0, 0, N, N);
	g.fill();
	for (let k = 2; k >= 1; k--) {
		if (k === 2) g.set_source_rgba(0, 0, 1, 1);
		else g.set_source_rgba(0, 0, 0, 1);
		for (let y = 0; y < N; y++) {
			const row = y * N;
			let x = 0;
			while (x < N) {
				if (c[row + x] !== k) {
					x++;
					continue;
				}
				const xs = x;
				while (x < N && c[row + x] === k) x++;
				g.rectangle(xs, y, x - xs, 1);
				n++;
			}
		}
		g.fill();
	}
	return n;
}

function paint() {
	if (!cls) {
		mgraphics.set_source_rgba(0.5, 0.5, 0.5, 1);
		mgraphics.rectangle(0, 0, N, N);
		mgraphics.fill();
		return;
	}
	const t0 = clock();
	const n = drawCells(mgraphics, cls);
	mgraphics.set_source_rgba(ORANGE[0], ORANGE[1], ORANGE[2], 1);
	for (const r of frameRects(win)) mgraphics.rectangle(r[0], r[1], r[2], r[3]);
	mgraphics.fill();
	prof.sec.paint.push(clock() - t0);
	prof.paints++;
	prof.runs += n;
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
		runsPerPaint: prof.paints ? Math.round(prof.runs / prof.paints) : 0,
		msPerSec: Math.round((busy * 100000) / wall) / 100, sections: sec,
	}) + "\n");
}

function exportframe(gen, path) {
	let res = "ok";
	try {
		const c = arr(pubBuf.peek(1, Number(gen) * CELLS, CELLS));
		const off = new MGraphics(N, N);
		off.relative_coords = 0;
		off.autofill = 0;
		drawCells(off, c);
		const img = new Image(off);
		const m = new JitterMatrix(4, "char", N, N);
		img.tonamedmatrix(m.name);
		m.exportimage(String(path), "png");
		m.freepeer();
	} catch (e) {
		res = "failed: " + e;
	}
	post("ad_export " + NAME + " " + JSON.stringify({ gen: Number(gen), path: String(path), result: res }) + "\n");
}
