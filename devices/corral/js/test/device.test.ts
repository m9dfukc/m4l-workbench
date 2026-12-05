// The real corral.amxd, run in the small interpreter of maxsim.ts: clock ticks go in, MIDI notes come out. They must be the
// prototype core's notes, on the tick, and nothing may hang (docs/build-notes.md B2 .. B5).
import assert from "node:assert/strict";
import { test } from "node:test";
import { core, type State } from "../src/core_model.ts";
import { encodeState, fromCore, PARAMS } from "../src/device_model.ts";
import { cases, type Case } from "./helpers.ts";
import { Device, World, type Played } from "./maxsim.ts";

const FILE = "corral.amxd";
const FACE = "corral_face.js";

/** Live's values (by Long Name) for a case's core parameters and hold */
function valuesOf(cs: Case): Record<string, number> {
	const v: Record<string, number> = {};
	for (const d of PARAMS) {
		if (d.id === "hold") v[d.long] = cs.state.hold >= 0 ? cs.state.hold + 1 : 0;
		else v[d.long] = fromCore(d.id, cs.p[d.id]);
	}
	return v;
}
function setup(cs: Case, extra: Record<string, number> = {}, seed = 1): { w: World; d: Device } {
	const w = new World(seed);
	w.root = cs.host.root;
	w.scale = cs.host.scale.slice();
	const dicts = new Map<string, any>([["crstate", { state: encodeState({ ...cs.state, hold: -1 }) }]]);
	const d = new Device(w, FILE, "corral", dicts);
	d.load({ ...valuesOf(cs), ...extra });
	return { w, d };
}
interface Ev {
	tick: number;
	slot: number;
	pitch: number;
	vel: number;
	len: number;
}
/** what the core plays from sub-step `from` to `to` (each layer and voice its slot) */
function coreEvents(cs: Case, from: number, to: number): Ev[] {
	const c = core.compile({ ...cs.state }, { p: cs.p, host: cs.host });
	const out: Ev[] = [];
	for (let k = from; k < to; k++) {
		let li = 0;
		for (const L of c.layers) {
			if (L.ghost) continue;
			for (const n of L.table[k % L.size]) out.push({ tick: k * 10, slot: 3 * li + n.voice, pitch: n.midi!, vel: Math.max(1, Math.min(127, Math.round(n.vel * 127))), len: Math.max(10, Math.round(n.len * 480)) });
			li++;
		}
	}
	return out;
}
/** one slot holds one note, and a pitch is never started twice on the track */
function track(ev: Ev[], end: number): string[] {
	const out: string[] = [];
	ev.forEach((e, i) => {
		let off = e.tick + e.len;
		for (const f of ev.slice(i + 1)) if (f.tick < off && f.tick > e.tick && (f.slot === e.slot || f.pitch === e.pitch)) off = f.tick;
		// the same pitch in two slots at one tick: the patch plays the slots from 14 down to 0, so the lowest slot keeps it (B4)
		for (const f of ev) if (f !== e && f.tick === e.tick && f.pitch === e.pitch && f.slot < e.slot) off = e.tick;
		if (off > e.tick && e.tick < end) out.push(`${e.tick} ${e.pitch} ${e.vel} ${Math.min(off, end)}`);
	});
	return out.sort();
}
/** pairs note-ons with note-offs; fails on a double note-on, an off without an on and (unless the song still plays) a hanging note */
function pair(log: Played[], dev = "corral", playing = false): string[] {
	const on = new Map<number, Played>();
	const out: string[] = [];
	for (const e of log) {
		if (e.dev !== dev || (e.kind !== "on" && e.kind !== "off")) continue;
		if (e.kind === "on") {
			assert.ok(!on.has(e.a), `${e.a} starts twice at ${e.tick}`);
			on.set(e.a, e);
		} else {
			const s = on.get(e.a);
			assert.ok(s, `${e.a} ends without a start at ${e.tick}`);
			on.delete(e.a);
			if (e.tick > s.tick) out.push(`${s.tick} ${s.a} ${s.b} ${e.tick}`);
		}
	}
	if (!playing) assert.equal(on.size, 0, `hanging ${[...on.keys()]}`);
	return out.sort();
}
const playable = () => cases().filter((c) => !c.host.held.length && Math.round(c.p.keys) !== 2);

test("every scene: the device plays the core's notes, on the tick, and ends them", () => {
	let n = 0;
	for (const cs of playable()) {
		const { w } = setup(cs);
		const c = core.compile({ ...cs.state }, { p: cs.p, host: cs.host });
		const steps = Math.min(c.size + 96, 48 * 24);
		const end = steps * 10;
		w.start(0);
		w.run(end);
		w.stop();
		assert.deepEqual(pair(w.log), track(coreEvents(cs, 0, steps), end), cs.name);
		n++;
	}
	assert.ok(n >= 15, `${n} scenes`);
});

test("a late script changes nothing: the patch plays from the score", () => {
	const cs = cases().find((c) => c.name === "steps")!;
	const { w } = setup(cs);
	w.lag = 40;
	w.start(0);
	w.run(48 * 8 * 10);
	w.stop();
	assert.deepEqual(pair(w.log), track(coreEvents(cs, 0, 48 * 8), 48 * 8 * 10));
});

test("a start in the middle, a loop jump, a pulse that comes late: right notes, nothing hangs", () => {
	const cs = cases().find((c) => c.name === "minor")!;
	const { w, d } = setup(cs);
	w.start(48 * 3 * 10);
	w.run(48 * 2 * 10);
	w.jump(48 * 10);
	w.run(48 * 2 * 10);
	w.stop();
	pair(w.log);
	assert.ok(d);
	// a pulse that never comes: the next one plays the missed sub-step with its own, 10 ticks late
	const late = setup(cs).w;
	late.start(0);
	late.run(200);
	late.tick += 10;
	late.abs += 10;
	late.run(48 * 4 * 10);
	late.stop();
	const got = pair(late.log).map((s) => s.split(" ").slice(0, 3).join(" "));
	const ev = coreEvents(cs, 0, 48 * 4 + 21);
	const want = ev.map((e) => `${e.tick === 200 ? 210 : e.tick} ${e.pitch} ${e.vel}`);
	for (const g of got) assert.ok(want.includes(g), "a note the core does not play: " + g);
	const missed = ev.filter((e) => e.tick === 200);
	for (const e of missed) assert.ok(got.includes(`210 ${e.pitch} ${e.vel}`) || ev.some((f) => f.tick === 210 && f.pitch === e.pitch), `sub-step 20 lost: ${e.pitch}`);
});

test("stopped at any sub-step of a beat, also between a pulse and its notes: nothing hangs", () => {
	for (const name of ["minor", "together"]) {
		const cs = cases().find((c) => c.name === name)!;
		for (let k = name === "minor" ? 0 : 1; k < 48; k += 3) {
			const { w } = setup(cs);
			w.start(0);
			w.run(480 + 10 * k);
			if (k % 2) w.halt(); // the transport stops before the slow queue ran
			w.stop();
			pair(w.log);
		}
	}
});

test("switched off, Out = Ports, deleted: silence, and nothing hangs", () => {
	const cs = cases()[0];
	// a device that is off may play nothing, not even its note-offs, when Live drops them at once (offMidi none): then Live has
	// to end the note (Riffle's check 62). Where Live lets the moment through, the device ends its own notes.
	for (const mode of ["pass", "moment"] as const) {
		const { w, d } = setup(cs);
		w.offMidi = mode;
		w.start(0);
		w.run(48 * 2 * 10);
		d.enable(0);
		const before = w.log.length;
		w.run(48 * 4 * 10);
		assert.equal(w.log.filter((e) => e.kind === "on").length, w.log.slice(0, before).filter((e) => e.kind === "on").length, "notes after off");
		d.enable(1);
		w.run(48 * 2 * 10);
		w.stop();
		pair(w.log);
	}
	{
		const { w, d } = setup(cs);
		w.start(0);
		w.run(48 * 2 * 10);
		d.set("Out", 0);
		const ons = w.log.filter((e) => e.kind === "on").length;
		w.run(48 * 4 * 10);
		assert.equal(w.log.filter((e) => e.kind === "on").length, ons, "Ports: the track is silent");
		d.set("Out", 1);
		w.run(48 * 4 * 10);
		assert.ok(w.log.filter((e) => e.kind === "on").length > ons, "Track plays again");
		w.stop();
		pair(w.log);
	}
	for (const mode of ["pass", "moment"] as const) {
		const { w, d } = setup(cs);
		w.offMidi = mode;
		w.start(0);
		w.run(48 * 2 * 10 + 30);
		d.remove();
		pair(w.log);
	}
});

test("the face's edit is stored once per gesture, and a reopened Set plays it", () => {
	const cs = cases()[0];
	const { w, d } = setup(cs);
	const s: State = { parts: [{ hubs: [[0, 0], [1, 0], [0, 1]], start: null }], hold: -1 };
	d.fromFace(FACE, "edit", 0, encodeState(s));
	w.wait(20);
	const stored0 = JSON.stringify(d.dicts.get(d.uid + "crstate") ?? d.dicts.get("crstate"));
	d.fromFace(FACE, "edit", 1, encodeState(s));
	w.wait(20);
	const kept = [...d.dicts.entries()].find(([k, v]) => k.endsWith("crstate") && v && v.state === encodeState(s));
	assert.ok(kept, "the pattern is in the dict after the gesture");
	assert.notEqual(stored0, JSON.stringify(kept![1]), "not before the gesture is over");
	w.start(0);
	w.run(48 * 8 * 10);
	w.stop();
	const want = { ...cs, state: s };
	assert.deepEqual(pair(w.log), track(coreEvents(want, 0, 48 * 8), 48 * 8 * 10));
	// reopened: a new device with the stored dict plays the same
	const w2 = new World(2);
	w2.root = cs.host.root;
	w2.scale = cs.host.scale.slice();
	const d2 = new Device(w2, FILE, "corral", new Map([["crstate", kept![1]]]));
	d2.load(valuesOf(cs));
	w2.start(0);
	w2.run(48 * 8 * 10);
	w2.stop();
	assert.deepEqual(pair(w2.log), pair(w.log));
});

test("Live's undo: the stored pattern before comes back; back to the empty Pattern is the default pattern", () => {
	const cs = cases()[0];
	const w = new World(3);
	w.root = cs.host.root;
	w.scale = cs.host.scale.slice();
	const d = new Device(w, FILE, "corral"); // a new device: the Pattern is empty
	d.load(valuesOf(cs));
	const a: State = { parts: [{ hubs: [[0, 0], [1, 0], [0, 1]], start: null }], hold: -1 };
	const b: State = { parts: [{ hubs: [[0, 0], [1, 0], [0, 1]], start: null }, { hubs: [[4, 0]], start: null }], hold: -1 };
	d.fromFace(FACE, "edit", 1, encodeState(a));
	d.fromFace(FACE, "edit", 1, encodeState(b));
	w.wait(20);
	const shown = () => d.faces.get(FACE)!.filter((m) => m.s === "state").at(-1)!.a[0];
	const plays = (s: State) => {
		w.log.length = 0;
		w.start(0);
		w.run(48 * 8 * 10);
		w.stop();
		assert.deepEqual(pair(w.log), track(coreEvents({ ...cs, state: s }, 0, 48 * 8), 48 * 8 * 10));
	};
	// the edit before: Live puts the older value back into the dict
	d.restoreBlob("Pattern", { state: encodeState(a) });
	w.wait(20);
	assert.equal(shown(), encodeState(a));
	plays(a);
	// back to before the first edit: the empty value, which is the default pattern (check 95)
	d.restoreBlob("Pattern", {});
	w.wait(20);
	assert.equal(shown(), encodeState(core.init()));
	plays(core.init());
	// and the next edit is stored again
	d.fromFace(FACE, "edit", 1, encodeState(a));
	w.wait(20);
	assert.ok([...d.dicts.entries()].some(([k, v]) => k.endsWith("crstate") && v?.state === encodeState(a)), "stored after the undo");
});

test("Live's scale: a change while it plays is followed; Scale Mode off plays chromatic", () => {
	const cs = cases()[0];
	const { w } = setup(cs);
	w.start(0);
	w.run(48 * 4 * 10);
	w.setScale(0, [0, 2, 4, 5, 7, 9, 11]);
	w.run(48 * 8 * 10);
	const major = { ...cs, host: { ...cs.host, root: 0, scale: [0, 2, 4, 5, 7, 9, 11], scaleName: "Major" } };
	const want = new Set(track(coreEvents(major, 48 * 6, 48 * 12), 10 ** 9).map((s) => s.split(" ").slice(0, 2).join(" ")));
	const got = pair(w.log, "corral", true).filter((s) => Number(s.split(" ")[0]) >= 48 * 6 * 10).map((s) => s.split(" ").slice(0, 2).join(" "));
	assert.ok(got.length > 4);
	for (const g of got) assert.ok(want.has(g), "not C major: " + g);
	w.setMode(0);
	w.run(48 * 8 * 10);
	w.stop();
	const chrom = { ...cs, host: { ...cs.host, root: 0, scale: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], scaleName: "Chromatic" } };
	const wc = new Set(track(coreEvents(chrom, 48 * 14, 48 * 20), 10 ** 9).map((s) => s.split(" ").slice(0, 2).join(" ")));
	const gc = pair(w.log).filter((s) => Number(s.split(" ")[0]) >= 48 * 14 * 10).map((s) => s.split(" ").slice(0, 2).join(" "));
	assert.ok(gc.length > 4);
	for (const g of gc) assert.ok(wc.has(g), "not chromatic: " + g);
});

test("the settings: the face opens them, the shell shows Swing, Turn and the overlay; a press on the overlay closes them", () => {
	const { w, d } = setup(cases()[0]);
	d.fromFace(FACE, "menu", 1);
	for (const v of ["shut", "swing", "turn"]) assert.equal(d.shown.get(v), true, v);
	d.press("shut");
	w.runLow();
	assert.ok(d.faces.get(FACE)!.some((m) => m.s === "shut"), "the face is told");
	d.fromFace(FACE, "menu", 0);
	for (const v of ["shut", "swing", "turn"]) assert.equal(d.shown.get(v), false, v);
});

test("the face sets a parameter through its box: Hold and the settings reach Live's parameter", () => {
	const { w, d } = setup(cases()[0]);
	d.fromFace(FACE, "param", "hold", 1);
	d.fromFace(FACE, "param", "notes", 1);
	w.runLow();
	w.wait(20);
	assert.equal(d.params.get("Hold")!.state.v, 1);
	assert.equal(d.params.get("Notes")!.state.v, 1);
	const toFace = d.faces.get(FACE)!;
	assert.ok(toFace.some((m) => m.s === "hold" && m.a[0] === 1));
	assert.ok(toFace.some((m) => m.s === "p" && m.a[0] === "notes" && m.a[1] === 1));
});
