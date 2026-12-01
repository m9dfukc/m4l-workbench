// tg_c_smoke_probe: the probe of tg C's smoke test in standalone Max (test/smoke_c/, plain JS for v8, not
// a device file). It only logs: steps, the messages it is sent (display outlets, live.thisdevice), snapshots
// of the state buffer (56 frames: A's 48 and the eight envelopes) and the scope ring, and writes them as
// JSON at the end, then answers `done` (the patch quits Max). Modelled on test/smoke/tg_smoke_probe.js.
inlets = 1;
outlets = 1;

const T0 = Date.now();
let curStep = "load";
const steps = [{ name: "load", t: 0 }];
const events = [];
const snaps = {};
let clockName = "";
let stateName = "";
let scopeName = "";
let displays = null;

function now() {
	return Date.now() - T0;
}

function say(s) {
	post("tg_c_smoke: " + s + "\n");
}

function arr(x) {
	if (Array.isArray(x)) return x.map(Number);
	return [Number(x)];
}

function audioMs() {
	if (!clockName) return -1;
	try {
		return arr(new Buffer(clockName).peek(1, 0, 1))[0];
	} catch (e) {
		return -1;
	}
}

function clock(name) {
	clockName = String(name);
}

function bind(state, scope) {
	stateName = String(state);
	scopeName = String(scope);
}

function step(name) {
	curStep = String(name);
	steps.push({ name: curStep, t: now(), audio: Math.round(audioMs()) });
	say("step " + curStep + " (audio " + Math.round(audioMs()) + " ms)");
}

function snap(label) {
	const s = { t: now(), audio: Math.round(audioMs()), step: curStep };
	try {
		const b = new Buffer(stateName);
		s.stateFrames = b.framecount();
		s.stateChannels = b.channelcount();
		s.state = arr(b.peek(1, 0, Math.min(56, s.stateFrames)));
	} catch (e) {
		s.stateError = String(e);
	}
	try {
		const b = new Buffer(scopeName);
		s.scopeFrames = b.framecount();
		s.scopeChannels = b.channelcount();
		let nz = 0;
		let finite = true;
		for (let c = 1; c <= Math.min(2, s.scopeChannels); c++) {
			for (const x of arr(b.peek(c, 0, s.scopeFrames))) {
				if (!Number.isFinite(x)) finite = false;
				else if (x !== 0) nz++;
			}
		}
		s.scopeNonzero = nz;
		s.scopeFinite = finite;
	} catch (e) {
		s.scopeError = String(e);
	}
	snaps[String(label)] = s;
	const f = s.state || [];
	say("snap " + label + ": tgstate " + s.stateFrames + "x" + s.stateChannels + ", envelopes " + f.slice(48, 56).map((x) => x.toFixed(3)).join(" "));
}

function boxes() {
	displays = {};
	let o = patcher.firstobject;
	let total = 0;
	while (o) {
		total++;
		if (String(o.maxclass) === "v8ui") {
			let fn = null;
			try {
				fn = o.getattr("filename");
			} catch (e) {
				fn = "error " + e;
			}
			displays[String(o.varname)] = { filename: Array.isArray(fn) ? fn.join(" ") : String(fn), rect: o.rect };
		}
		o = o.nextobject;
	}
	say("boxes: " + total + " objects, v8ui " + Object.keys(displays).join(" "));
}

function anything(...args) {
	const a = args.map((x) => (typeof x === "number" ? x : String(x)));
	events.push({ t: now(), audio: Math.round(audioMs()), step: curStep, kind: String(messagename), args: a });
}

function report(path) {
	const s = JSON.stringify({ probe: "tg_c_smoke_probe", maxVersion: typeof max !== "undefined" ? String(max.version) : null,
		steps: steps, events: events, snaps: snaps, displays: displays });
	let ok = false;
	try {
		const f = new File(String(path), "write", "TEXT");
		if (f.isopen) {
			for (let i = 0; i < s.length; i += 8192) f.writestring(s.slice(i, i + 8192));
			f.eof = f.position;
			f.close();
			ok = true;
		}
	} catch (e) {
		say("report: File failed: " + e);
	}
	say("report " + (ok ? "written " : "NOT written ") + path + " (" + events.length + " events)");
	outlet(0, "done");
}
