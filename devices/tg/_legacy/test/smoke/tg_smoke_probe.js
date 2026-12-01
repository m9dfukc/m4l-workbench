// tg_smoke_probe.js: test-only v8 probe of the tg smoke test (devices/tg/test/smoke/, never shipped).
// Plain JavaScript for `v8` in standalone Max; written by hand, not built from TypeScript, because it is
// a test instrument, not device logic. make_smoke.py wires it into the smoke patch:
//
//   step <name>               a timeline step starts; every event after it belongs to that step
//   bind <state> <scope>      the two buffer~ names (the patch substitutes ---)
//   snap <label>              reads both buffers (sizes, tgstate's 48 frames, tgscope statistics)
//   rows <label>              reads the hidden state of the 32 Value twins (thispatcher show / hide)
//   boxes                     sizes and files of the displays, painters per class (and each painted box's
//                             presentation rect by scripting name), live.* count
//   cords                     every patch cord as the loaded patcher has it (lost cords on load)
//   report <path>             writes everything as JSON to <path> (and posts it in chunks if that fails)
//   out <varname> <args...>   a live.* object's outlet 0 (via `prepend out <varname>`)
//   disp <display><outlet> …  a v8ui display's outlet (via `prepend disp voices3` …)
//   trg1 … trg8 <n>           the device's trigger counters (its `prepend trg<k>` outputs)
//   thisdevice …              live.thisdevice's left outlet
//
// Every event is kept with its time (ms since the probe loaded) and step. Posts start with "tg_smoke:".

//   clock <buffer>            the 1-sample buffer holding the audio clock (ms since DSP on)
//   mark <ms>                 the audio clock when the patch ran the current step (window start)
//
// The timeline does NOT run here: the NonRealTime driver blocks Max's main thread (where v8 runs) for
// seconds up to minutes while it renders (runs 1 and 2, 2026-12-01), so the patch steps through the
// timeline in the scheduler, driven by its audio clock (see make_smoke.py). The probe only logs: messages
// reach it in the order they were sent (v8 defers them to the main thread's queue), so every event lands
// in the right step even when the probe processes them late; wall times and the clock reading at that
// moment are kept for reference only. After `report` it sends `done` (outlet 0) and the patch quits Max.

inlets = 1;
outlets = 1;

const T0 = Date.now();
let curStep = "load";
const steps = [{ name: "load", t: 0, audio: 0 }];
let clockName = "";
const events = [];
const snaps = {};
const rowsRead = {};
let boxInfo = null;
let cordInfo = null;
let stateName = "";
let scopeName = "";

function now() {
	return Date.now() - T0;
}

function say(s) {
	post("tg_smoke: " + s + "\n");
}

function audioMs() {
	if (!clockName) return -1;
	try {
		return arr(new Buffer(clockName).peek(1, 0, 1))[0];
	} catch (e) {
		return -1;
	}
}

function step(name) {
	curStep = String(name);
	steps.push({ name: curStep, t: now(), audio: Math.round(audioMs()) });
	say("step " + curStep + " (wall " + now() + " ms, audio " + Math.round(audioMs()) + " ms)");
}

/** The audio clock (ms) at which the patch ran the current step (first mark per step counts). */
function mark(v) {
	const st = steps[steps.length - 1];
	if (st.clock === undefined) st.clock = Number(v);
}

function clock(name) {
	clockName = String(name);
}

function bind(state, scope) {
	stateName = String(state);
	scopeName = String(scope);
	say("bind " + stateName + " " + scopeName);
}

function arr(x) {
	if (Array.isArray(x)) return x.map(Number);
	return [Number(x)];
}

function bufInfo(name) {
	const r = { name: name, ok: false };
	try {
		const b = new Buffer(name);
		r.frames = b.framecount();
		r.channels = b.channelcount();
		r.ok = r.frames > 0;
	} catch (e) {
		r.error = String(e);
	}
	return r;
}

function snap(label) {
	const s = { t: now(), audio: Math.round(audioMs()), step: curStep };
	s.state = bufInfo(stateName);
	s.scope = bufInfo(scopeName);
	try {
		if (s.state.ok) s.stateFrames = arr(new Buffer(stateName).peek(1, 0, Math.min(48, s.state.frames)));
	} catch (e) {
		s.stateError = String(e);
	}
	try {
		if (s.scope.ok) {
			const b = new Buffer(scopeName);
			const n = s.scope.frames;
			const st = [];
			for (let c = 1; c <= Math.min(2, s.scope.channels); c++) {
				const v = arr(b.peek(c, 0, n));
				let nz = 0;
				let mx = 0;
				let finite = true;
				for (const x of v) {
					if (!Number.isFinite(x)) finite = false;
					else {
						if (x !== 0) nz++;
						mx = Math.max(mx, Math.abs(x));
					}
				}
				st.push({ channel: c, nonzero: nz, maxabs: mx, finite: finite, first8: v.slice(0, 8) });
			}
			s.scopeStats = st;
		}
	} catch (e) {
		s.scopeError = String(e);
	}
	snaps[String(label)] = s;
	const f = s.stateFrames || [];
	say("snap " + label + ": tgstate " + s.state.frames + "x" + s.state.channels + ", tgscope " + s.scope.frames + "x" +
		s.scope.channels + ", ring " + f[44] + ", D " + f[45] + ", bpm " + f[46] + ", resets " + f.slice(36, 44).join(" "));
}

function rows(label) {
	const r = {};
	for (const key of ["fm", "fr", "ar", "bd"]) {
		for (let k = 1; k <= 8; k++) {
			const v = "v_" + key + "_" + k;
			try {
				const o = patcher.getnamed(v);
				r[v] = o ? (o.hidden ? 1 : 0) : "missing";
			} catch (e) {
				r[v] = "error " + e;
			}
		}
	}
	rowsRead[String(label)] = { t: now(), step: curStep, hidden: r };
	const shown = Object.keys(r).filter((k) => r[k] === 0);
	say("rows " + label + ": shown " + shown.join(" "));
}

function attr(o, name, box) {
	try {
		const v = box ? o.getboxattr(name) : o.getattr(name);
		return Array.isArray(v) ? v.map((x) => (typeof x === "number" ? x : String(x))) : v === undefined ? null : v;
	} catch (e) {
		return "error " + e;
	}
}

function boxes() {
	const info = { displays: {}, painters: {}, painted: {}, liveCount: 0, total: 0 };
	let o = patcher.firstobject;
	while (o) {
		info.total++;
		const cls = String(o.maxclass);
		if (cls.indexOf("live.") === 0) info.liveCount++;
		if (cls === "v8ui") {
			info.displays[String(o.varname)] = {
				rect: o.rect,
				presentation_rect: attr(o, "presentation_rect", true),
				filename: attr(o, "filename", false),
			};
		}
		const pf = attr(o, "jspainterfile", false);
		if (typeof pf === "string" && pf && pf.indexOf("error") !== 0) {
			const k = cls + " " + pf;
			info.painters[k] = (info.painters[k] || 0) + 1;
			// the rect each painter draws in, as the loaded box has it (face r2c: dice, Edit Mode, Reverb On)
			if (o.varname) info.painted[String(o.varname)] = { file: pf, rect: attr(o, "presentation_rect", true) };
		}
		o = o.nextobject;
	}
	boxInfo = info;
	say("boxes: " + info.total + " boxes, " + info.liveCount + " live.*, displays " + JSON.stringify(info.displays));
}

function cords() {
	const out = {};
	let n = 0;
	let o = patcher.firstobject;
	try {
		while (o) {
			const pc = o.patchcords;
			const outs = pc && pc.outputs ? pc.outputs : [];
			const list = [];
			for (const c of outs) {
				const d = c.dstobject;
				list.push(c.srcoutlet + ">" + (d && d.varname ? d.varname : "?") + ":" + c.dstinlet);
			}
			if (list.length) out[String(o.varname || "?" + o.maxclass)] = list.sort();
			n += list.length;
			o = o.nextobject;
		}
		cordInfo = { total: n, byVarname: out };
	} catch (e) {
		cordInfo = { error: String(e), total: n, byVarname: out };
	}
	say("cords: " + n + " patch cords in the loaded patcher");
}

function anything(...args) {
	const name = String(messagename);
	const a = args.map((x) => (typeof x === "number" ? x : String(x)));
	events.push({ t: now(), audio: Math.round(audioMs()), step: curStep, kind: name, args: a });
}

function report(path) {
	const res = {
		probe: "tg_smoke_probe",
		maxVersion: typeof max !== "undefined" ? String(max.version) : null,
		steps: steps,
		events: events,
		snaps: snaps,
		rows: rowsRead,
		boxes: boxInfo,
		cords: cordInfo,
	};
	const s = JSON.stringify(res);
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
	if (!ok) {
		try {
			const d = new Dict("tg_smoke_result");
			d.parse(s);
			d.export_json(String(path));
			ok = true;
		} catch (e) {
			say("report: Dict failed: " + e);
		}
	}
	say("report " + (ok ? "written " : "NOT written ") + path + " (" + s.length + " chars, " + events.length + " events)");
	if (!ok) {
		const n = Math.ceil(s.length / 400);
		for (let i = 0; i < n; i++) say("JSON " + (i + 1) + "/" + n + " " + s.slice(i * 400, (i + 1) * 400));
	}
	outlet(0, "done");
}

say("probe loaded");
