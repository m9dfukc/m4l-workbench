// ad_probe.js: the controller of automaton's display probe (devices/automata/test/display/, never shipped;
// docs/display-probe.md). Plain JavaScript for `v8` in standalone Max, written by hand (a test instrument).
//
// It drives every phase itself and logs each one ("ad_phase <name> <json>", with Date.now()):
//   boot        seed lines into ad_seed, buffer names to the candidates (at load)
//   painter     values into the painted live.numbox / live.text rows; their painter posts what it drew
//   exportcheck a 4 x 4 test picture through both export paths (matrix and Image): the bytes read back
//               before the export ("ad_exportcheck") and the PNGs, to find where 255 turns into 254
//   pubfill     generations 1000..1239 computed HERE (caRun: the same kernel as the engine) and poked
//               into ad_pub; checked against the Python model's slot sums
//   cells       the display cells: per cell one candidate polls ad_head at its frame-rate cap while a
//               timer here publishes the slots in WALL time at the cell's generations per second; the
//               idle cell (nothing runs) comes last since r4 (in r3 it overlapped Max's own start-up work)
//   exports     one PNG per candidate and slot
//   engine      the gen~ check: four copies of probe_engine (ENGINES: one seed trigger each) and six fact
//               boxes (FACTS: one gen~ semantic each) run side by side under the NonRealTime driver; this
//               script polls the copies' headers (sample counter = the positive control, generation, seeds),
//               sends the seed request and the fact messages, stops when all copies reached generation 64
//               (requests 1.5 s old) or after ENGINE_MS; then posts one verdict per copy and per fact and
//               dumps generations 0, 1, 2, 60 and 64 of each copy
//   done        a phase summary, then `done` (the patch quits Max)
// `engineonly 1` (from the patch, run_display_probe.sh --engine-only) skips painter, pubfill, cells and
// exports. `safety` (the patch's wall-clock limit) posts the phase it was stuck in.
//
// Messages: seedrows, seedcols, outdir, names, pubinfo, pubsum, engineonly, start, dspstate, dspsr, safety.
// Outlet 0: "<target> <message ...>", routed by the patch: runs setpixel matrix pwindow (candidates),
// numbox, text (the painted rows), dspdriver, dspstart, dspoff, done, eng (all engine copies), f3, f5
// (fact boxes 3 and 5).
// Posts start with "ad_".

inlets = 1;
outlets = 1;

const N = 160;
const CELLS = N * N;
const CANDIDATES = ["runs", "setpixel", "matrix", "pwindow"];
const GPS = [8, 32, 64];
const FPS = [15, 30];
const SETTLE_MS = 300;            // after a candidate starts, before its profile is reset
const CELL_MS = 3500;             // measured part of a cell
const GAP_MS = 400;               // idle between cells
const IDLE_MS = 2000;             // the idle cell: nothing runs (process CPU floor)
const DUMP_SLOTS = [0, 4];        // ad_pub slots dumped (the JS kernel check)
const EXPORT_SLOTS = [0, 239];
const WIN = 16;                   // window side, cells (G14 default)
// the engine copies: buffer suffix and seed trigger (make_display_probe.py writes one .gendsp each)
const ENGINES = [
	{ k: 0, trig: "fixed engine, all three triggers" },
	{ k: 1, trig: "fixed engine, sample counter == 1 only" },
	{ k: 2, trig: "fixed engine, request message only" },
	{ k: 3, trig: "fixed engine with the constants first put back (comparisons kept), all three triggers" },
];
// the r7 bisection boxes: buffer suffix, name (probe_bis_<name>.genexpr), what each one tests
const BISECT = [
	{ k: 1, name: "b4", what: "control: the seed block body triggered by if (n < 1.5) (worked in r6)" },
	{ k: 2, name: "b5", what: "negative control: seed = 0 first, later seed = <expression>, then if (seed)" },
	{ k: 3, name: "b6", what: "b5 without seed = 0 first, still a bare if (seed)" },
	{ k: 4, name: "b7", what: "b5 with seed = 0 first, but if (seed > 0.5)" },
	{ k: 5, name: "s1", what: "negative control: tick = 0 first, later tick = ctick, then if (tick)" },
	{ k: 6, name: "s3", what: "s1 without tick = 0 first, still a bare if (tick)" },
	{ k: 7, name: "s4", what: "s1 with tick = 0 first, but if (tick > 0.5)" },
];
// the fact boxes: buffer suffix, name (probe_fact_<name>.genexpr)
const FACTS = [
	{ k: 1, name: "history" },
	{ k: 2, name: "firstblock" },
	{ k: 3, name: "param" },
	{ k: 4, name: "elapsed" },
	{ k: 5, name: "request" },
	{ k: 6, name: "nested" },
];
const ENG_MAXGEN = 64;            // = probe_engine's Param defaults (warm 0, slots 65, maxgen 64)
const ENG_DUMP = [0, 1, 2, 60, 64]; // slots = generations (warm 0)
const REQ_MS = 500;               // after `dsp start`: the seed request and the fact messages
const DRIVER_MS = 500;            // between `dsp setdriver NonRealTime` and `dsp start`
const ENGINE_MS = 20000;          // the engine check stops after this (wall time from `dsp start`)
const POLL_MS = 250;

let seedRows = [];
let seedCols = [];
let outDir = "";
let pubBuf = null;
let headBuf = null;
let seedBuf = null;
let slots = 0;
let warm = 0;
let pubSums = {};
let engineOnly = 0;
let replay = null;
let seq = null;
let events = [];
let t0 = 0;
let cellStart = 0;
let tLoad = Date.now();
let phase = "boot";
let phaseT = Date.now();
let phases = [];
let failures = [];
let poll = null;
let eng = { dspOn: 0, sr: 0, toggles: 0, tStart: 0, done: false };

function say(s) {
	post("ad_probe: " + s + "\n");
}

function arr(x) {
	return typeof x === "number" ? [x] : x;
}

function enter(name, info) {
	const now = Date.now();
	phases.push({ phase: phase, ms: now - phaseT });
	phase = name;
	phaseT = now;
	post("ad_phase " + name + " " + JSON.stringify(Object.assign({ t: now, sinceLoadMs: now - tLoad }, info || {})) + "\n");
}

function fail(reason, info) {
	const f = Object.assign({ phase: phase, reason: reason, t: Date.now(), inPhaseMs: Date.now() - phaseT }, info || {});
	failures.push(f);
	post("ad_fail " + JSON.stringify(f) + "\n");
}

// ---- boot ---------------------------------------------------------------------------------------

function seedrows() {
	seedRows = Array.prototype.slice.call(arguments).map(Number);
	writeSeed();
}

function seedcols() {
	seedCols = Array.prototype.slice.call(arguments).map(Number);
	writeSeed();
}

function outdir(p) {
	outDir = String(p);
}

// pubinfo <warm> <slots>: which generations the display buffer holds (from make_display_probe.py)
function pubinfo(w, n) {
	warm = Number(w);
	slots = Number(n);
}

// pubsum <slot> <sum of the slot's classes>: the Python model's value, to check the JS kernel in Max
function pubsum(k, s) {
	pubSums[Number(k)] = Number(s);
}

function engineonly(on) {
	engineOnly = Number(on);
}

function names(pub, head, seed) {
	try {
		pubBuf = new Buffer(String(pub));
		headBuf = new Buffer(String(head));
		seedBuf = new Buffer(String(seed));
	} catch (e) {
		fail("buffers missing: " + e);
	}
	writeSeed();
	for (const c of CANDIDATES) {
		if (c === "setpixel" || c === "matrix") outlet(0, c, "mode", c);
		outlet(0, c, "bind", String(pub), String(head));
	}
}

// ad_seed: channel 1 = row lines, channel 2 = column lines (gen~ channels 0 and 1), 1 = a dead line.
function writeSeed() {
	if (!seedBuf) return;
	const r = new Array(N).fill(0);
	const c = new Array(N).fill(0);
	for (const y of seedRows) if (y >= 0 && y < N) r[y] = 1;
	for (const x of seedCols) if (x >= 0 && x < N) c[x] = 1;
	seedBuf.poke(1, 0, r);
	seedBuf.poke(2, 0, c);
}

let patcherPath = "";
try {
	patcherPath = String(this.patcher.filepath);
} catch (e) {
	patcherPath = "";
}

function folder() {
	if (outDir) return outDir;
	return patcherPath.indexOf("/") >= 0 ? patcherPath.slice(0, patcherPath.lastIndexOf("/")) : "";
}

function env() {
	const r = {
		maxVersion: typeof max !== "undefined" && max ? String(max.version) : "?",
		perfNow: typeof performance !== "undefined" && performance && typeof performance.now === "function",
		Task: typeof Task, Buffer: typeof Buffer, JitterMatrix: typeof JitterMatrix, Image: typeof Image,
		outDir: folder(), engineOnly: engineOnly,
	};
	post("ad_env " + JSON.stringify(r) + "\n");
}

// `start` (from the patch, after loadbang): the phase sequence begins.
function start() {
	env();
	t0 = Date.now();
	events = [];
	seq = new Task(step);
	seq.interval = 20;
	seq.repeat();
	if (engineOnly) {
		exportcheckPhase(enginePhase);
	} else {
		painterPhase();
	}
}

function step() {
	const now = Date.now() - t0;
	while (events.length && events[0].at <= now) events.shift().fn();
}

function at(ms, fn) {
	const t = Date.now() - t0 + ms;
	events.push({ at: t, fn: fn });
	events.sort((a, b) => a.at - b.at);
}

// ---- painter ----------------------------------------------------------------------------------------

function painterPhase() {
	enter("painter");
	outlet(0, "numbox", 12.5);
	outlet(0, "text", 0);
	at(800, () => {
		outlet(0, "numbox", 42.5);
		outlet(0, "text", 1);
	});
	at(2000, () => exportcheckPhase(pubfillPhase));
}

// ---- exportcheck ----------------------------------------------------------------------------------
// r3's frame PNGs held (254, 254, 254) and (0, 0, 254) where the scripts set 255; the painter's grey 54
// came out as 53: (x * 255) >> 8, as if the export premultiplied by alpha. A 4 x 4 picture with white,
// black, blue and grey 54 cells goes through both export paths; the bytes are read back from the matrix
// right before `exportimage` (what the pwindow would be given) and posted, the PNGs go next to the patch.
// check_frames.py compares the PNGs with these bytes.

function exportcheckPhase(next) {
	enter("exportcheck");
	const cols = [[255, 255, 255], [0, 0, 0], [0, 0, 255], [54, 54, 54]];
	const res = {};
	try {
		const m = new JitterMatrix(4, "char", 4, 4);
		const a = new Uint8Array(64);
		for (let i = 0; i < 16; i++) {
			const c = cols[i % 4];
			a[i * 4] = 255;
			a[i * 4 + 1] = c[0];
			a[i * 4 + 2] = c[1];
			a[i * 4 + 3] = c[2];
		}
		m.copyarraytomatrix(a);
		const back = new Uint8Array(64);
		m.copymatrixtoarray(back);
		res.matrixBytes = Array.from(back.slice(0, 16));
		m.exportimage(folder() + "/exportcheck_matrix.png", "png");
		const img = new Image(4, 4);
		for (let i = 0; i < 16; i++) {
			const c = cols[i % 4];
			img.setpixel(i % 4, (i / 4) | 0, c[0] / 255, c[1] / 255, c[2] / 255, 1);
		}
		const m2 = new JitterMatrix(4, "char", 4, 4);
		img.tonamedmatrix(m2.name);
		const back2 = new Uint8Array(64);
		m2.copymatrixtoarray(back2);
		res.imageBytes = Array.from(back2.slice(0, 16));
		m2.exportimage(folder() + "/exportcheck_image.png", "png");
		m.freepeer();
		m2.freepeer();
		res.ok = true;
	} catch (e) {
		res.error = String(e);
	}
	res.wantBytes = [255, 255, 255, 255, 255, 0, 0, 0, 255, 0, 0, 255, 255, 54, 54, 54];
	post("ad_exportcheck " + JSON.stringify(res) + "\n");
	at(300, next);
}

// ---- pubfill: the display frames, computed here -------------------------------------------------
// r2: `buffer~ read ad_pub.wav` neither banged its "read finished" outlet nor posted an error within
// 20 s, so the display phases measured nothing. Since r3 there is no file: this script steps the same
// automaton itself (caSeed / caStep / caClasses: the user's rule on 160 x 160 with round 3b's ring of 2
// held alive cells, the same arithmetic as probe_engine.genexpr and probe_model.py; test_js_kernel.mjs
// checks it against the model in Node) and pokes generations warm .. warm + slots - 1 into ad_pub.
// pubsum (from make_display_probe.py, i.e. the Python model) cross-checks two slots in Max.

function caSeed(rows, cols) {
	const a = new Uint8Array(CELLS).fill(1);
	for (let y = 2; y < N - 2; y++) {
		for (let x = 2; x < N - 2; x++) {
			if (rows.indexOf(y) >= 0 || cols.indexOf(x) >= 0) a[y * N + x] = 0;
		}
	}
	return a;
}

// next = cur ? (sum >= surv || ref) : !ref; ref in order NW N NE W E SW S SE. Ring cells (0, 1, 158,
// 159 in x or y) are never written: b must start as a copy of a.
function caStep(a, b, dir, surv) {
	const off = [-N - 1, -N, -N + 1, -1, 1, N - 1, N, N + 1];
	const r = off[dir];
	for (let y = 2; y < N - 2; y++) {
		for (let x = 2; x < N - 2; x++) {
			const i = y * N + x;
			const s = a[i - N - 1] + a[i - N] + a[i - N + 1] + a[i - 1] + a[i + 1] + a[i + N - 1] + a[i + N] + a[i + N + 1];
			const ref = a[i + r];
			b[i] = a[i] ? (s >= surv || ref ? 1 : 0) : (ref ? 0 : 1);
		}
	}
}

// 0 dead, 1 alive with its left neighbour dead or a ring cell, 2 alive with its left neighbour alive.
function caClasses(a, out) {
	for (let y = 0; y < N; y++) {
		for (let x = 0; x < N; x++) {
			const i = y * N + x;
			const ring = x < 2 || y < 2 || x >= N - 2 || y >= N - 2;
			out[i] = ring ? 1 : (a[i] ? (a[i - 1] ? 2 : 1) : 0);
		}
	}
	return out;
}

// Generations first .. first + count - 1 of the seed, as class arrays (for the Node test and pubfill).
function caRun(rows, cols, dir, surv, first, count, each) {
	let a = caSeed(rows, cols);
	let b = new Uint8Array(a);
	for (let g = 0; g < first + count; g++) {
		if (g >= first) each(g, caClasses(a, new Array(CELLS)));
		caStep(a, b, dir, surv);
		const t = a;
		a = b;
		b = t;
	}
}

function pubfillPhase() {
	enter("pubfill", { warm: warm, slots: slots });
	const tStart = Date.now();
	try {
		caRun(seedRows, seedCols, 0, 6, warm, slots, (g, cls) => pubBuf.poke(1, (g - warm) * CELLS, cls));
	} catch (e) {
		fail("pubfill: " + e);
		at(100, enginePhase);
		return;
	}
	const check = {};
	let ok = true;
	for (const k in pubSums) {
		const c = arr(pubBuf.peek(1, Number(k) * CELLS, CELLS));
		let s = 0;
		for (let i = 0; i < CELLS; i++) s += c[i];
		check[k] = { got: s, want: pubSums[k] };
		if (s !== pubSums[k]) ok = false;
	}
	post("ad_pubcheck " + JSON.stringify({ ok: ok, ms: Date.now() - tStart, slots: check }) + "\n");
	dump(pubBuf, DUMP_SLOTS, warm, "pub");
	if (!ok) {
		fail("ad_pub slot sums differ from the Python model's (the JS kernel or Buffer.poke)", { check: check });
		at(100, enginePhase);
		return;
	}
	at(100, cellsPhase);
}

// "ad_dump <source> <generation> <row> <160 digits>": the classes of a slot, one row per line.
function dump(buf, which, base, source) {
	for (const k of which) {
		const c = arr(buf.peek(1, k * CELLS, CELLS));
		for (let y = 0; y < N; y++) {
			let s = "";
			for (let x = 0; x < N; x++) s += String(c[y * N + x]);
			post("ad_dump " + source + " " + (base + k) + " " + y + " " + s + "\n");
		}
	}
}

// ---- cells ------------------------------------------------------------------------------------------

function cellsPhase() {
	const plan = [];
	for (const gps of GPS) {
		plan.push(["none", gps, 0, CELL_MS]);
		for (const cand of CANDIDATES) for (const fps of FPS) plan.push([cand, gps, fps, CELL_MS]);
	}
	plan.push(["idle", 0, 0, IDLE_MS]);
	enter("cells", { cells: plan.length, plannedMs: plan.reduce((a, p) => a + SETTLE_MS + p[3] + GAP_MS, 0) });
	let t = 0;
	plan.forEach((p, k) => {
		const [cand, gps, fps, dur] = p;
		const id = cand + "_g" + gps + "_f" + fps;
		at(t, () => startCell(k, cand, gps, fps));
		at(t + SETTLE_MS, () => measureCell(k, id, cand, gps, fps));
		at(t + SETTLE_MS + dur, () => endCell(k, id, cand));
		t += SETTLE_MS + dur + GAP_MS;
	});
	at(t, exportsPhase);
}

function publish(k) {
	const wx = 8 + (k % (N - WIN - 8));
	const e = ((Date.now() - cellStart) % 2000) / 2000;
	headBuf.poke(1, 0, [k % Math.max(1, slots), warm + k, N, slots, wx, 72, WIN, WIN, e]);
}

function startCell(k, cand, gps, fps) {
	cellStart = Date.now();
	if (gps > 0) {
		let n = 0;
		publish(n);
		replay = new Task(function () {
			n++;
			publish(n);
		});
		replay.interval = 1000 / gps;
		replay.repeat();
	}
	if (cand !== "none" && cand !== "idle") {
		outlet(0, cand, "fps", fps);
		outlet(0, cand, "active", 1);
	}
}

function measureCell(k, id, cand, gps, fps) {
	if (cand !== "none" && cand !== "idle") outlet(0, cand, "reset");
	post("ad_cell start " + JSON.stringify({ k: k, id: id, cand: cand, gps: gps, fps: fps, t: Date.now() }) + "\n");
}

function endCell(k, id, cand) {
	post("ad_cell end " + JSON.stringify({ k: k, id: id, cand: cand, t: Date.now() }) + "\n");
	if (cand !== "none" && cand !== "idle") {
		outlet(0, cand, "report", id);
		outlet(0, cand, "active", 0);
	}
	if (replay) {
		replay.cancel();
		replay = null;
	}
}

// ---- exports ----------------------------------------------------------------------------------------

function exportsPhase() {
	enter("exports");
	let t = 0;
	for (const cand of CANDIDATES) {
		for (const k of EXPORT_SLOTS) {
			at(t, () => outlet(0, cand, "exportframe", k, folder() + "/frame_" + cand + "_g" + (warm + k) + ".png"));
			t += 200;
		}
	}
	at(t + 300, enginePhase);
}

// ---- engine -----------------------------------------------------------------------------------------
// Each copy's header ad_eh<k> (probe_engine.genexpr section 5): 1 generation, 4 triggers, 5 seeds done,
// 6 samples with ring cell 0 dead, 7 samples computed, 8 seed-loop iterations, 9..12 readbacks right after
// the seed, 13 cell 0 on the next sample, 14 sample of the last seed, 15 last seedreq served.
// Messages: `f3 p 7` before `dsp start`; after DSP is on `eng seedreq 1`, `f3 p 9`, `f5 req 1`, then
// `f5 req 1` again and `f5 req 2` (fact 5 must count 2).

const HEAD_KEYS = ["slot", "gen", "N", "slots", "triggers", "seeds", "lostSamples", "samples", "seedIters",
	"rbCell0Ch0", "rbCell0Ch1", "rbCell0ChCur", "rbCell2020", "nextCell0", "seedAtSample", "served"];

function readBuf(name, n) {
	try {
		return Array.from(arr(new Buffer(name).peek(1, 0, n)));
	} catch (e) {
		return null;
	}
}

function readHead(k) {
	const h = readBuf("ad_eh" + k, 16);
	if (!h) return { error: "no buffer ad_eh" + k };
	const o = {};
	HEAD_KEYS.forEach((key, i) => (o[key] = h[i]));
	return o;
}

let reqT = 0;

function enginePhase() {
	enter("engine", { engines: ENGINES.map((e) => e.trig) });
	eng.done = false;
	outlet(0, "f3", "p", 7);
	outlet(0, "dspdriver");
	at(DRIVER_MS, () => {
		eng.tStart = Date.now();
		outlet(0, "dspstart");
		poll = new Task(enginePoll);
		poll.interval = POLL_MS;
		poll.repeat();
	});
	at(DRIVER_MS + REQ_MS, () => {
		reqT = Date.now();
		post("ad_phase requests " + JSON.stringify({ t: reqT, inPhaseMs: reqT - phaseT, dspOn: eng.dspOn }) + "\n");
		outlet(0, "eng", "seedreq", 1);
		outlet(0, "f3", "p", 9);
		outlet(0, "f5", "req", 1);
	});
	at(DRIVER_MS + REQ_MS + 300, () => outlet(0, "f5", "req", 1));
	at(DRIVER_MS + REQ_MS + 600, () => outlet(0, "f5", "req", 2));
}

let lastPollPost = 0;

function enginePoll() {
	if (eng.done) return;
	const ms = Date.now() - eng.tStart;
	const heads = ENGINES.map((e) => readHead(e.k));
	// done: every copy at generation 64 and the requests at least 1.5 s old (a requested seed restarts a copy)
	const allDone = reqT > 0 && Date.now() - reqT > 1500 && heads.every((h) => h.gen >= ENG_MAXGEN);
	if (Date.now() - lastPollPost >= 1000 || allDone) {
		lastPollPost = Date.now();
		post("ad_engpoll " + JSON.stringify({ ms: ms, dspOn: eng.dspOn, v: heads.map((h) => [h.samples, h.gen, h.seeds, h.lostSamples]) }) + "\n");
	}
	if (!allDone && ms < ENGINE_MS) return;
	eng.done = true;
	poll.cancel();
	outlet(0, "dspoff");
	at(500, () => engineReport(ms, allDone));
}

function engineReport(ms, allDone) {
	ENGINES.forEach((e) => {
		const h = readHead(e.k);
		let verdict;
		if (!(h.samples > 0)) verdict = "DEAD ENGINE: gen~ computed no sample";
		else if (!(h.seeds > 0)) verdict = "NO SEED: the seed block never took effect (" + h.samples + " samples, generation " + h.gen + ")";
		else if (!(h.gen > 0)) verdict = "SEEDED, NO STEP: seeds " + h.seeds + " but generation 0";
		else verdict = "seeded " + h.seeds + "x (last on sample " + h.seedAtSample + "), ran to generation " + h.gen;
		// the sentinel runs before the seed in each sample: a working copy counts 1 (sample 1, field still empty)
		if (h.lostSamples > 1 && h.seeds > 0) verdict += "; ring cell 0 read DEAD on " + h.lostSamples + " samples (expected 1): the seed did not stick";
		post("ad_engvar " + JSON.stringify(Object.assign({ k: e.k, trig: e.trig, verdict: verdict, ms: ms }, h)) + "\n");
	});
	FACTS.forEach((f) => factReport(f));
	BISECT.forEach((b) => bisectReport(b));
	seedcheck();
	ENGINES.forEach((e) => {
		try {
			dump(new Buffer("ad_eng" + e.k), ENG_DUMP, 0, "eng" + e.k);
		} catch (err) {
			fail("dump eng" + e.k + ": " + err);
		}
	});
	post("ad_engine " + JSON.stringify({ allDone: allDone, ms: ms, sr: eng.sr, dspToggles: eng.toggles }) + "\n");
	at(500, donePhase);
}

// One line per bisection box ("ad_bisect <json>"): samples, times the block ran, cells its loop wrote,
// a cell read back. Expected if the r6 rule holds: b4, b6, b7 ran 1x and wrote 25 600 cells, b5 never ran;
// s3, s4 ran about once per 44 samples (1000 gen/s at 44.1 kHz) and wrote 24 336 cells each time, s1 never.
function bisectReport(bx) {
	const b = readBuf("ad_b" + bx.k, 4);
	let v = "no buffer";
	if (b) {
		const [n, ran, cells, rb] = b;
		if (!(n > 0)) v = "DEAD: the box computed no sample";
		else if (!(ran > 0)) v = "THE BLOCK NEVER RAN (" + n + " samples)";
		else if (!(cells > 0)) v = "the block ran " + ran + "x but its loop wrote nothing";
		else v = "ran " + ran + "x, loop wrote " + cells + " cells, read back " + rb;
	}
	post("ad_bisect " + JSON.stringify({ k: bx.k, name: bx.name, what: bx.what, frames: b, verdict: v }) + "\n");
}

// One verdict line per fact box ("ad_fact <json>"): the raw frames and what they say.
function factReport(f) {
	const b = readBuf("ad_f" + f.k, 16);
	let v = "no buffer";
	if (b) {
		const n = b[0];
		if (!(n > 0)) v = "DEAD: the box computed no sample";
		else if (f.name === "history")
			v = "a History written only with the constant 1 reads " + b.slice(1, 5).join(",") + " on samples 1..4; one written with a run-time value reads "
				+ b.slice(5, 9).join(",") + " (initial value 0 expected: 0,1,1,1)";
		else if (f.name === "firstblock")
			v = "block true on sample 1 only: History condition ran " + b[1] + "x (its loop wrote " + b[3] + "), counter condition ran " + b[2]
				+ "x (its loop wrote " + b[4] + "); block true on samples 1..64 ran " + b[5] + "x (expected 1, 1, 1, 1, 64)";
		else if (f.name === "param")
			v = "p (sent 7 before dsp start, 9 after) read " + b[1] + " on sample 1, " + b[2] + " on sample 2, " + b[3] + " on sample 64, "
				+ b[4] + " now; first 9 on sample " + b[5];
		else if (f.name === "elapsed") v = "elapsed on samples 1..4: " + b.slice(1, 5).join(",");
		else if (f.name === "request")
			v = "a counter Param as trigger fired " + b[1] + "x (expected 2 for req 1, 1, 2), first on sample " + b[2] + "; req now " + b[3];
		else if (f.name === "nested")
			v = "outer block ran " + b[1] + " of " + n + " samples; nested if (every 10th) " + b[2] + "x; if/else-if/else branches " + b.slice(3, 6).join(" / ");
	}
	post("ad_fact " + JSON.stringify({ k: f.k, name: f.name, frames: b, verdict: v }) + "\n");
}

// dspstate <0|1>: dspstate~ outlet 0; dspsr <Hz>: its outlet 1
function dspsr(sr) {
	eng.sr = Number(sr);
}

function dspstate(on) {
	eng.dspOn = Number(on);
	eng.toggles++;
	post("ad_phase dsp " + JSON.stringify({ on: eng.dspOn, sr: eng.sr, t: Date.now(), inPhaseMs: Date.now() - phaseT }) + "\n");
}

// "ad_seedcheck": the seed lines as gen~ reads them (ad_seed channel 1 = gen~ channel 0 = rows,
// channel 2 = columns), against the lines this script was given.
function seedcheck() {
	let r = [];
	let c = [];
	try {
		const a = arr(seedBuf.peek(1, 0, N));
		const b = arr(seedBuf.peek(2, 0, N));
		for (let i = 0; i < N; i++) {
			if (a[i] > 0.5) r.push(i);
			if (b[i] > 0.5) c.push(i);
		}
	} catch (e) {}
	const ok = r.join() === seedRows.join() && c.join() === seedCols.join();
	post("ad_seedcheck " + JSON.stringify({ ok: ok, rows: r, cols: c, wantRows: seedRows, wantCols: seedCols }) + "\n");
}

// ---- done / safety ----------------------------------------------------------------------------------

function donePhase() {
	enter("done", { failures: failures.length });
	post("ad_summary " + JSON.stringify({ phases: phases, failures: failures.length, totalMs: Date.now() - tLoad }) + "\n");
	at(500, () => {
		if (seq) seq.cancel();
		outlet(0, "done");
	});
}

function safety() {
	fail("in-patch safety limit reached; stuck in phase '" + phase + "'", { sinceLoadMs: Date.now() - tLoad });
}
