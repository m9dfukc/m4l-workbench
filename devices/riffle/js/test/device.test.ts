// The real devices, run in the small interpreter of maxsim.ts: clock ticks go in, MIDI notes come out. They must be the core's
// notes, and nothing may hang.
import { test } from "node:test";
import assert from "node:assert/strict";
import { core } from "../src/core_model.ts";
import { ALL, ctxOf, encodeState, entryOf, keysOf, type Song } from "../src/score_model.ts";
import { rng, type NoteOut } from "../src/util_model.ts";
import { ENDINGS, hanging, leads, listen, MAIN, PORT, reopened, second, setup as start, sounding, stored, valuesOf } from "./cases.ts";
import { sceneSong } from "./helpers.ts";
import { Device, World, type Played } from "./maxsim.ts";

const NAMES = ["default", ...Object.keys(core.scenes)];

interface Ev {
	tick: number;
	voice: number;
	pitch: number;
	vel: number;
	len: number;
}
/** what the core plays between two steps, with the chord's pull at play time */
function coreEvents(g: Song, from: number, to: number, held: number[] = [], octave = 0): Ev[] {
	const x = ctxOf(g);
	x.host.held = held;
	const c = core.compile(g.s, x);
	const G = Math.round(core.grid(c, x) * 480);
	const m = core.memory();
	const out: Ev[] = [];
	for (let k = from; k < to; k++)
		core.step(c, k, (n: NoteOut) => {
			const e = entryOf(n, c.N, { ...ALL, octave });
			out.push({ tick: k * G, voice: n.voice + 1, pitch: e[0], vel: e[1], len: e[3] });
		}, x, m);
	return out;
}
/** notes on one track: a voice holds one note, and a pitch is never started twice */
function track(ev: Ev[], end: number): string[] {
	const out: string[] = [];
	ev.forEach((e, i) => {
		let off = e.tick + e.len;
		for (const f of ev.slice(i + 1)) if (f.tick < off && (f.voice === e.voice || f.pitch === e.pitch)) off = f.tick;
		if (e.tick < end) out.push(`${e.tick} ${e.pitch} ${e.vel} ${Math.min(off, end)}`);
	});
	return out;
}
/** pairs note-ons with note-offs; fails on a hanging note, a double note-on and an off without an on */
function pair(log: Played[], dev: string): string[] {
	const on = new Map<number, Played>();
	const out: { t: number; s: string }[] = [];
	for (const e of log) {
		if (e.dev !== dev || (e.kind !== "on" && e.kind !== "off")) continue;
		if (e.kind === "on") {
			assert.ok(!on.has(e.a), `${dev}: ${e.a} starts twice at ${e.tick}`);
			on.set(e.a, e);
		} else {
			const s = on.get(e.a);
			assert.ok(s, `${dev}: ${e.a} ends without a start at ${e.tick}`);
			on.delete(e.a);
			out.push({ t: s.tick, s: `${s.tick} ${s.a} ${s.b} ${e.tick}` });
		}
	}
	assert.equal(on.size, 0, `${dev}: hanging ${[...on.keys()]}`);
	return out.sort((a, b) => a.t - b.t).map((q) => q.s);
}
const setup = (g: Song, ports = 8, main: Record<string, number> = {}, portFirst = false) => start(g, { ports, main, portFirst });
const lastSong = (d: Device) => d.faces.get("riffle_face.js")!.filter((m) => m.s === "song").pop()!.a as number[];
/** does the main device hold this pattern? */
const holds = (d: Device, st: number[]) => assert.deepEqual(lastSong(d).slice(-st.length), st);

test("every scene: the main device's track and the eight ports play the core's notes, on the tick", () => {
	for (const name of NAMES) {
		const { g } = sceneSong(name);
		const { w } = setup(g, 8);
		const G = Math.round([0.5, 1 / 3, 0.25, 1 / 6, 0.125][g.p.grid] * 480);
		const steps = 150;
		const end = steps * G;
		w.start(0);
		w.run(end);
		w.stop();
		const ev = coreEvents(g, 0, steps);
		assert.ok(ev.length > 25, name);
		assert.deepEqual(pair(w.log, "main"), track(ev, end), name + " main");
		for (let v = 1; v <= 8; v++) assert.deepEqual(pair(w.log, "port" + v), track(ev.filter((e) => e.voice === v), end), `${name} port ${v}`);
	}
});

test("port before main, and main before port: the same notes", () => {
	const { g } = sceneSong("trio");
	for (const first of [true, false]) {
		const { w } = setup(g, 3, {}, first);
		w.start(0);
		w.run(1920 * 2);
		w.stop();
		const ev = coreEvents(g, 0, 32);
		for (let v = 1; v <= 3; v++) assert.deepEqual(pair(w.log, "port" + v), track(ev.filter((e) => e.voice === v), 3840), `ports first ${first}`);
	}
});

test("start in the middle, loop jumps, stop: the notes of the position, nothing hangs", () => {
	const { g } = sceneSong("bows");
	const { w } = setup(g, 5);
	w.start(1230); // in the middle of a step
	w.run(1170);
	w.jump(480);
	w.run(960);
	w.jump(480);
	w.run(960);
	w.stop();
	// the second pass begins 2400 ticks after the start of the count, and so on
	const at = (a: number, b: number, shift: number) => track(coreEvents(g, a / 240, b / 240).map((e) => ({ ...e, tick: e.tick + shift })), b + shift);
	const want = [...at(1440, 2400, 0), ...at(480, 1440, 1920), ...at(480, 1440, 2880)];
	const got = pair(w.log, "main");
	assert.deepEqual(got, want);
	for (let v = 1; v <= 5; v++) pair(w.log, "port" + v);
});

test("switching off, deleting, changing the group or the output: every note ends", () => {
	const { g } = sceneSong("strums");
	for (const mode of ["pass", "moment", "none"] as const)
		for (const what of ["off", "delete", "group", "out", "portoff", "portdelete", "portgroup"]) {
			const { w, d, ports } = setup(g, 8);
			w.offMidi = mode;
			w.start(0);
			w.run(1000);
			if (what === "off") d.enable(0);
			if (what === "delete") d.remove();
			if (what === "group") d.set("Group", 3);
			if (what === "out") d.set("Out", 0);
			if (what === "portoff") ports.forEach((p) => p.enable(0));
			if (what === "portdelete") ports.slice().forEach((p) => p.remove());
			if (what === "portgroup") ports.forEach((p) => p.set("Group", 2));
			const t = w.tick;
			const before = w.log.length;
			w.run(3000); // the slow queue runs after the next pulse
			w.stop();
			// a device that may play nothing any more cannot end its own note; Live has to (check 62). All others must be silent.
			const cut = mode === "none" && (what === "off" || what === "delete" ? ["main"] : what === "portoff" || what === "portdelete" ? ports.map((p) => p.name) : []);
			for (const n of ["main", "port1", "port2", "port3", "port4", "port5", "port6", "port7", "port8"]) if (!cut || !cut.includes(n)) pair(w.log, n);
			const later = w.log.slice(before).filter((e) => e.kind === "on" && e.tick > t + 20);
			if (what === "off" || what === "delete") assert.equal(later.length, 0, what);
			if (what === "out") assert.ok(later.every((e) => e.dev !== "main") && later.length, what);
			if (what === "group") assert.ok(later.every((e) => e.dev === "main"), what);
			if (what.startsWith("port")) assert.ok(later.every((e) => e.dev === "main"), what);
		}
});

test("switched off, Out changed or stopped at any moment of a bar, also between a pulse and its notes: nothing hangs", () => {
	for (const e of ENDINGS) {
		const r = hanging(e, "pass", 48);
		assert.deepEqual([r.main, r.ports], [0, 0], `${e.name}: hanging in ${r.main} and ${r.ports} of ${r.tried}`);
	}
	// the ports are silent too when the main device plays nothing any more
	for (const e of ENDINGS.slice(0, 2)) assert.equal(hanging(e, "none", 48).ports, 0, e.name);
});

test("loading: the values that Live's boxes send change nothing, in whatever order they come", () => {
	for (let seed = 1; seed <= 25; seed++) {
		const w = new World(seed);
		const g = sceneSong("default").g;
		const d = new Device(w, MAIN, "main", new Map()); // fresh: nothing is stored
		d.load({});
		holds(d, encodeState(g.s));
		assert.equal(d.dicts.size, 0, "a fresh device stores nothing by itself");
		const t = sceneSong("trio").g;
		t.s.form = "ABAC";
		const dicts = stored(t);
		const before = JSON.stringify(dicts.get("rfstate"));
		const d2 = new Device(w, MAIN, "main2", dicts);
		d2.load(valuesOf(t));
		holds(d2, encodeState(t.s));
		w.wait(500);
		assert.equal(JSON.stringify(dicts.get("rfstate")), before);
		assert.deepEqual([1, 2, 3, 4].map((i) => d2.params.get("Slot " + i)!.state.v), [0, 1, 0, 2]);
	}
	// the port
	const w = new World(3);
	const p = new Device(w, PORT, "port1");
	p.load({ Voice: 3, Group: 2, Octave: 1, Gate: 50 });
	assert.deepEqual(["Voice", "Group", "Octave", "Gate"].map((n) => p.params.get(n)!.state.v), [3, 2, 1, 50]);
});

test("a preset is loaded or the device is saved while it plays: no gap, in Riffle and in the ports", () => {
	const { g } = sceneSong("trio");
	for (const who of ["main", "ports"]) {
		const { w, d, ports } = setup(g, 3);
		w.start(0);
		w.run(1990);
		if (who === "main") d.again();
		else ports.forEach((p) => p.again());
		w.run(1920 * 2 - 70);
		w.stop();
		const ev = coreEvents(g, 0, 64);
		assert.deepEqual(pair(w.log, "main"), track(ev, 5760));
		for (let v = 1; v <= 3; v++) assert.deepEqual(pair(w.log, "port" + v), track(ev.filter((e) => e.voice === v), 5760), who);
	}
});

test("Live stands still for a while: the ports play on, and the second Riffle does not take over", () => {
	for (let seed = 1; seed <= 10; seed++) {
		const { g } = sceneSong("trio");
		const { w, d, ports } = start(g, { ports: 3, seed });
		const d2 = new Device(w, MAIN, "main2", stored(sceneSong("bows").g));
		d2.load(valuesOf(sceneSong("bows").g));
		w.wait(4000);
		w.stall(12000);
		for (const p of ports) assert.equal(p.faces.get("riffle_portface.js")!.filter((m) => m.s === "alive").pop()!.a[0], 1);
		assert.deepEqual([leads(d), leads(d2)], [true, false]);
		assert.equal(listen(w, d), null);
	}
});

test("LiveAPI fails: the device plays in the last scale it knows, and the ports too", () => {
	for (const api of ["null", "throw"] as const) {
		const { g } = sceneSong("default");
		const { w } = start(g, { ports: 5, prepare: (q) => void (q.api = api) });
		w.start(0);
		w.run(1920);
		w.stop();
		const ev = coreEvents(g, 0, 16);
		assert.deepEqual(pair(w.log, "main"), track(ev, 1920), api);
		for (let v = 1; v <= 5; v++) assert.deepEqual(pair(w.log, "port" + v), track(ev.filter((e) => e.voice === v), 1920), api);
	}
});

test("the scale and the root note change while it plays: the notes follow, in every device", () => {
	const { g } = sceneSong("default");
	const { w } = setup(g, 5);
	w.start(0);
	w.run(1800);
	w.setScale(9, [0, 2, 4, 5, 7, 9, 11]);
	w.run(1920 + 120);
	w.stop();
	const h = { ...g, root: 9, scale: [0, 2, 4, 5, 7, 9, 11] };
	// within a step at the latest; compared from the next bar on
	const want = coreEvents(h, 0, 32).filter((e) => e.tick >= 1920).map((e) => `${e.tick} ${e.pitch} ${e.vel}`).sort();
	const ons = (f: (n: string) => boolean) => w.log.filter((e) => e.kind === "on" && e.tick >= 1920 && f(e.dev)).map((e) => `${e.tick} ${e.a} ${e.b}`).sort();
	assert.deepEqual(ons((n) => n === "main"), want);
	assert.deepEqual(ons((n) => n !== "main"), want);
	pair(w.log, "main");
	for (let v = 1; v <= 5; v++) pair(w.log, "port" + v);
});

test("a Set that was saved with Riffle off opens silent; it plays when it is switched on", () => {
	for (const tells of ["load", "middle"] as const) {
		const { g } = sceneSong("default");
		const { w, d } = start(g, { ports: 2, prepare: (q) => void (q.tells = tells) });
		d.enable(0);
		w.wait(100);
		const w2 = new World(5);
		w2.tells = tells;
		const p = new Device(w2, PORT, "port1");
		p.load({ Voice: 1 });
		const m = new Device(w2, MAIN, "main", stored(g));
		m.enabled = 0;
		m.load(valuesOf(g));
		w2.wait(3000);
		w2.start(0);
		w2.run(1920);
		assert.equal(w2.log.length, 0, tells);
		m.enable(1);
		w2.run(1920);
		w2.stop();
		assert.ok(w2.log.some((e) => e.dev === "main" && e.kind === "on") && w2.log.some((e) => e.dev === "port1" && e.kind === "on"), tells);
	}
});

test("two Riffles with one letter: the ports play what their leader plays, however the Set is opened", () => {
	for (let seed = 101; seed <= 150; seed++) {
		const r = reopened(seed);
		assert.equal(r.wrong, null, "seed " + seed);
		assert.ok(r.firstLeads, "seed " + seed);
	}
	for (let seed = 1; seed <= 12; seed++) {
		assert.deepEqual(second(seed), { wrong: null, gap: false, leads: true });
		assert.deepEqual(second(seed, true), { wrong: null, gap: false, leads: true });
	}
});

test("what is played by hand is stored once a bar, so a Set that is saved while it plays keeps it", () => {
	const { g } = sceneSong("interlock");
	g.p.hands = 1;
	const { w, d, dicts } = setup(g, 0);
	const old = JSON.stringify(dicts.get("rfstate"));
	w.start(0);
	w.run(960 * 3, (t) => {
		if (t === 240 || t === 720) d.note(14, 100);
		if (t === 480 || t === 960) d.note(14, 0);
	});
	assert.notEqual(JSON.stringify(dicts.get("rfstate")), old); // still playing
	w.stop();
});

test("Out = Track: the ports are silent; Out = Ports: the main device's track is silent", () => {
	const { g } = sceneSong("default");
	for (const out of [0, 1, 2]) {
		const { w } = setup(g, 5, { Out: out });
		w.start(0);
		w.run(1920);
		w.stop();
		const main = w.log.filter((e) => e.kind === "on" && e.dev === "main").length;
		const port = w.log.filter((e) => e.kind === "on" && e.dev !== "main").length;
		assert.deepEqual([main > 0, port > 0], [out !== 0, out !== 1]);
	}
});

test("a held chord pulls the notes, on the same tick, in every device", () => {
	const { g, held } = sceneSong("chord");
	const { w, d } = setup(g, 6);
	w.start(0);
	w.run(960);
	w.step(() => held.forEach((h) => d.note(h, 100))); // the keys arrive with the step at tick 960
	w.run(950);
	w.step(() => held.forEach((h) => d.note(h, 0)));
	w.run(470);
	w.stop();
	const ev = [...coreEvents(g, 0, 8), ...coreEvents(g, 0, 16, held).filter((e) => e.tick >= 960), ...coreEvents(g, 0, 20).filter((e) => e.tick >= 1920)];
	assert.deepEqual(pair(w.log, "main"), track(ev, 2400));
	for (let v = 1; v <= 6; v++) assert.deepEqual(pair(w.log, "port" + v), track(ev.filter((e) => e.voice === v), 2400));
});

test("clip keys hold a line; the parameter Line does too", () => {
	const { g } = sceneSong("trio");
	const { w, d } = setup(g, 3);
	w.start(0);
	w.run(1920);
	w.step(() => d.note(17, 100)); // line B
	w.run(1910);
	w.step(() => d.note(17, 0));
	w.run(1910);
	d.set("Line", 3); // line C, from the next step on
	w.run(1920);
	w.stop();
	const seg = (line: number, a: number, b: number) => coreEvents({ ...g, p: { ...g.p, line } }, 0, 64).filter((e) => e.tick >= a && e.tick < b);
	const ev = [...seg(0, 0, 1920), ...seg(2, 1920, 3840), ...seg(0, 3840, 5760), ...seg(3, 5760, 7680)];
	assert.deepEqual(pair(w.log, "main"), track(ev, 7680));
	for (let v = 1; v <= 3; v++) assert.deepEqual(pair(w.log, "port" + v), track(ev.filter((e) => e.voice === v), 7680));
});

test("keys played by hand: main and ports deal the same cards as the core, a tap is never lost", () => {
	for (const hands of [0, 1]) {
		const { g } = sceneSong("interlock");
		g.p.hands = hands;
		const { w, d } = setup(g, 4);
		const r = rng(77 + hands);
		const x0 = { ...structuredClone(g), s: structuredClone(g.s) };
		// what the keys do: from step 5 on; a tap between two steps, or held over some steps
		const plan: { on: number; off: number; pitch: number }[] = [];
		for (let k = 5; k < 120; k += 2 + Math.floor(r() * 5)) {
			const on = k * 120 - 10 * (1 + Math.floor(r() * 10));
			plan.push({ on, off: on + (r() < 0.5 ? 10 : 10 * (12 + Math.floor(r() * 20))), pitch: r() < 0.5 ? 12 : 14 });
		}
		const keys = new Map<number, boolean>();
		const variants: number[] = [];
		const down = { 12: 0, 14: 0 } as Record<number, number>;
		const latch = { 12: 0, 14: 0 } as Record<number, number>;
		w.start(0);
		w.run(128 * 120, (t) => {
			for (const q of plan) {
				// a key that is still down is not pressed again
				if (q.on === t && !down[q.pitch]) {
					down[q.pitch] = latch[q.pitch] = 1;
					keys.set(q.on, true);
					d.note(q.pitch, 90);
				} else if (q.off === t && keys.get(q.on)) {
					down[q.pitch] = 0;
					d.note(q.pitch, 0);
				}
			}
			if (t % 120 === 0) {
				variants.push(latch[14] + 2 * latch[12]);
				latch[12] = down[12];
				latch[14] = down[14];
			}
		});
		w.stop();
		assert.ok(variants.filter((v) => v > 0).length > 25);
		// the core with its memory
		const c0 = structuredClone(x0);
		const m = core.memory();
		const ev: Ev[] = [];
		for (let k = 0; k < 128; k++) {
			const x = ctxOf(c0, keysOf(variants[k]));
			const c = core.compile(c0.s, x);
			core.step(c, k, (n) => {
				const e = entryOf(n, c.N, ALL);
				if (e[1]) ev.push({ tick: k * 120, voice: n.voice + 1, pitch: e[0], vel: e[1], len: e[3] });
			}, x, m);
		}
		const got = pair(w.log, "main");
		if (!hands) assert.deepEqual(got, track(ev, 128 * 120));
		else assert.ok(got.length > 20);
		// every port plays exactly its share of what the main device plays
		const ons = w.log.filter((e) => e.kind === "on" && e.dev === "main").map((e) => `${e.tick} ${e.a} ${e.b}`);
		const all = w.log.filter((e) => e.kind === "on" && e.dev !== "main").map((e) => `${e.tick} ${e.a} ${e.b}`);
		assert.deepEqual(all.sort(), ons.sort());
		if (hands) {
			// what was played is the line now, and it is stored
			const state = d.dicts.get("rfstate").state as number[];
			assert.notDeepEqual(state, encodeState(g.s));
		}
	}
});

test("the script comes late (up to 40 clock ticks): notes of the line stay exact", () => {
	const { g } = sceneSong("default");
	const { w } = setup(g, 5);
	w.lag = 40;
	w.start(0);
	w.run(3840);
	w.stop();
	assert.deepEqual(pair(w.log, "main"), track(coreEvents(g, 0, 32), 3840));
});

test("an edit while playing sounds from the next steps on, in every device, and is stored", () => {
	const { g } = sceneSong("default");
	const { w, d } = setup(g, 5);
	const h = structuredClone(g);
	h.s.deck = [0, 1, 2, 3];
	h.s.form = "B";
	w.start(0);
	w.run(1920);
	d.fromFace("riffle_face.js", "edit", 1, ...encodeState(h.s));
	w.run(1920 * 2);
	w.stop();
	// the rest of the bar keeps the cards that are dealt already; from the next bar on it is the new pattern alone
	const ons = (dev: (n: string) => boolean) => w.log.filter((e) => e.kind === "on" && dev(e.dev) && e.tick >= 3840).map((e) => `${e.tick} ${e.a} ${e.b}`).sort();
	const want = coreEvents(h, 0, 48).filter((e) => e.tick >= 3840).map((e) => `${e.tick} ${e.pitch} ${e.vel}`).sort();
	assert.deepEqual(ons((n) => n === "main"), want);
	assert.deepEqual(ons((n) => n !== "main"), want);
	assert.deepEqual(d.dicts.get("rfstate").state, encodeState(h.s));
	// a Set that is opened again
	const w2 = new World();
	const d2 = new Device(w2, MAIN, "main", new Map([["rfstate", d.dicts.get("rfstate")]]));
	d2.load({});
	const song = d2.faces.get("riffle_face.js")!.filter((m) => m.s === "song").pop()!;
	assert.deepEqual(song.a.slice(-encodeState(h.s).length), encodeState(h.s));
});

test("two main devices with the same letter: the one that is there first leads, the other takes over when it goes", () => {
	const a = sceneSong("default");
	const b = sceneSong("trio");
	const { w, d } = setup(a.g, 3);
	w.wait(5000);
	const d2 = new Device(w, MAIN, "main2", new Map([["rfstate", { state: encodeState(b.g.s) }]]));
	d2.load({ Synths: 3 });
	w.wait(3000);
	assert.deepEqual([leads(d), leads(d2)], [true, false]);
	const grp = d2.faces.get("riffle_side.js")!.filter((m) => m.s === "group").pop()!;
	assert.equal(grp.a[1], 1, "the face shows that the letter is taken");
	d.remove();
	w.wait(5000);
	assert.equal(leads(d2), true);
	w.start(0);
	w.run(1920);
	w.stop();
	assert.ok(w.log.some((e) => e.kind === "on" && e.dev === "port1"));
	// another letter: both lead
	const d3 = new Device(w, MAIN, "main3");
	d3.load({ Group: 1 });
	w.wait(3000);
	assert.deepEqual([leads(d2), leads(d3)], [true, true]);
});

test("a port without its Riffle waits; it is silent three seconds after the Riffle has gone", () => {
	const { g } = sceneSong("default");
	const { w, d, ports } = setup(g, 2);
	const alive = (p: Device) => p.faces.get("riffle_portface.js")!.filter((m) => m.s === "alive").pop()!.a[0];
	assert.equal(alive(ports[0]), 1);
	// gone without a word
	for (const l of w.buses.values()) for (let i = l.length - 1; i >= 0; i--) if (l[i].dev === d) l.splice(i, 1);
	w.devices.splice(w.devices.indexOf(d), 1);
	w.timers = w.timers.filter((t) => t.dev !== d);
	w.wait(4500);
	assert.equal(alive(ports[0]), 0);
});

test("a scene sets pattern and parameters; the lists below the letters change the order", () => {
	const { g } = sceneSong("default");
	const { w, d } = setup(g, 1);
	d.set("Scene", 1 + 1 + Object.keys(core.scenes).indexOf("seven"));
	w.wait(200);
	assert.equal(d.params.get("Synths")!.state.v, 7);
	assert.equal(d.params.get("Scene")!.state.v, 0);
	assert.deepEqual(d.dicts.get("rfstate").state, encodeState(sceneSong("seven").g.s));
	const form = () => {
		const a = d.faces.get("riffle_face.js")!.filter((m) => m.s === "song").pop()!.a as number[];
		return a;
	};
	const before = form().length;
	d.set("Slot 4", 3); // add D
	w.wait(100);
	assert.equal(form().length, before + 1);
	d.set("Slot 1", 4); // None
	w.wait(100);
	assert.equal(form().length, before);
	assert.equal(d.params.get("Slot 1")!.state.v, 0);
	assert.equal(d.params.get("Slot 3")!.state.v, 3);
	assert.equal(d.params.get("Slot 4")!.state.v, 4);
});

test("tempo does not matter, a changed Grid while playing does not hang a note, CC only when asked for", () => {
	const { g } = sceneSong("default");
	const { w, d } = setup(g, 2);
	w.start(0);
	w.run(700);
	for (const v of [4, 0, 3, 1, 2]) {
		d.set("Grid", v);
		w.run(700);
	}
	w.stop();
	pair(w.log, "main");
	assert.equal(w.log.filter((e) => e.kind === "cc").length, 0);
	d.set("Send CC", 1);
	w.wait(100);
	const n0 = w.log.length;
	w.start(0);
	w.run(960);
	w.stop();
	const cc = w.log.slice(n0).filter((e) => e.kind === "cc" && e.dev === "main");
	const on = w.log.slice(n0).filter((e) => e.kind === "on" && e.dev === "main");
	assert.equal(cc.length, 2 * on.length);
});
