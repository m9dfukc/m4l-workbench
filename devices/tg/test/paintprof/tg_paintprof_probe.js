// tg_paintprof_probe.js: test-only v8 probe of tg's display profiling run (devices/tg/test/paintprof/,
// never shipped). Plain JavaScript for `v8` in standalone Max, written by hand (a test instrument).
//
// The engine ran under the NonRealTime driver and pp_snap (gen~) captured its display buffers every 50 ms
// of audio time into pp_cst / pp_cring. After DSP off this probe REPLAYS those states in real (wall) time:
// every 50 ms it writes snapshot k into ---tgstate / ---tgscope, while the two displays run their own
// timers and paint as they would in Live. Around each phase it switches the displays' profiler on and
// off (outlet 0: "voices profile 1" ...; the displays post "tg_prof <display> <json>" to the console).
// Replaying with DSP off keeps Max's main thread free, as in Live, where audio runs on its own thread.
//
//   bind <state> <scope>      the device's buffer~ names (the patch substitutes ---)
//   cap <cst> <cring>         the capture buffers
//   replay                    starts the phases (PHASES below), then sends `done`
// Posts start with "tg_pp:".

inlets = 1;
outlets = 1;

const FRAME_MS = 50;
const PHASES = [
	{ name: "default", first: 0, n: 200 },
	{ name: "busy", first: 200, n: 200 },
];
let stateName = "";
let scopeName = "";
let cstName = "";
let cringName = "";
let task = null;

function say(s) {
	post("tg_pp: " + s + "\n");
}

function arr(x) {
	return typeof x === "number" ? [x] : Array.from(x);
}

function bind(state, scope) {
	stateName = String(state);
	scopeName = String(scope);
	say("bind " + stateName + " " + scopeName);
}

function cap(a, b) {
	cstName = String(a);
	cringName = String(b);
}

function replay() {
	let st, sc, cst, cring;
	try {
		st = new Buffer(stateName);
		sc = new Buffer(scopeName);
		cst = new Buffer(cstName);
		cring = new Buffer(cringName);
	} catch (e) {
		say("buffers missing: " + e);
		outlet(0, "done");
		return;
	}
	// how much the captured states move: distinct state frames and ring write indices per phase
	for (const ph of PHASES) {
		const seen = {};
		let distinct = 0;
		let xyf = "";
		for (let k = ph.first; k < ph.first + ph.n; k++) {
			const a = arr(cst.peek(1, k * 48, 48));
			const key = a.map((x) => Math.round(x * 1e4)).join(",");
			if (!seen[key]) {
				seen[key] = 1;
				distinct++;
			}
			if (k === ph.first + ph.n - 1) xyf = a.slice(32, 36).map((x) => x.toFixed(3)).join(" ") + " ring " + a[44] + " bpm " + a[46].toFixed(1);
		}
		say("phase " + ph.name + ": " + distinct + " distinct of " + ph.n + " captured states; last factors " + xyf);
	}
	let p = 0;
	let k = -1;
	let t0 = 0;
	task = new Task(function () {
		const ph = PHASES[p];
		if (k < 0) {
			say("phase " + ph.name + " start");
			outlet(0, "voices", "profile", 1);
			outlet(0, "scope", "profile", 1);
			k = 0;
			t0 = Date.now();
		}
		if (k < ph.n) {
			const slot = ph.first + k;
			st.poke(1, 0, arr(cst.peek(1, slot * 48, 48)));
			sc.poke(1, 0, arr(cring.peek(1, slot * 2048, 2048)));
			sc.poke(2, 0, arr(cring.peek(2, slot * 2048, 2048)));
			k++;
			return;
		}
		outlet(0, "voices", "profile", 0);
		outlet(0, "scope", "profile", 0);
		say("phase " + ph.name + " end (" + (Date.now() - t0) + " ms wall for " + ph.n + " states)");
		p++;
		k = -1;
		if (p >= PHASES.length) {
			task.cancel();
			say("replay done");
			outlet(0, "done");
		}
	});
	task.interval = FRAME_MS;
	task.repeat();
}
