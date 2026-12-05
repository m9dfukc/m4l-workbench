// The whole script stringline_face.ts in Node: bundled in memory as tools/js-build.mjs does, with stand-ins for Max's objects
// and the engine code (gen_interp.ts) behind the buffers. Every gesture of the face, loading, the stored line, presets.
// Not covered: what Max and Live themselves do (order of messages, mouse events, text drawing).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";
import { compileLine, LOOP_STEPS } from "../src/core_model.ts";
import { SCALES } from "../src/music_model.ts";
import { factory, factoryParams, LINES } from "../src/scenes_model.ts";
import { decode, encode } from "../src/state_model.ts";
import { HEAD_SIZE, PAGES_SIZE, PLAN_SIZE } from "../src/table_model.ts";
import { load } from "./gen_interp.ts";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const bundle = (file: string) => buildSync({ entryPoints: [here("../src/" + file)], bundle: true, write: false, format: "cjs", platform: "neutral", target: "es2020", treeShaking: false }).outputFiles[0].text.replace(/^"use strict";\n/, "");
const FACE = bundle("stringline_face.ts");
const GENEXPR = readFileSync(here("../../gen/stringline.genexpr"), "utf8");
const HANDLERS = "buffers param livescale liveroot note stored dictionary ready diag onclick ondblclick ondrag onidle onidleout paint notifydeleted".split(" ");
const SR = 4000;
const VS = 16;

interface Opt {
	/** the dict as the Set holds it */
	dict?: any;
	/** parameter values as the Set holds them */
	values?: Record<string, number>;
	/** buffers exist only after this many ms */
	late?: number;
	/** false: the dict box does not answer at once */
	echo?: boolean;
}
function device(o: Opt = {}) {
	let clock = 1e6;
	const tasks: { fn: () => void; at: number; interval: number; on: boolean }[] = [];
	class Task {
		t: (typeof tasks)[number];
		interval = 10;
		constructor(fn: () => void) {
			tasks.push((this.t = { fn, at: 0, interval: 10, on: false }));
		}
		repeat() {
			Object.assign(this.t, { interval: this.interval, at: clock + this.interval, on: true });
		}
		cancel() {
			this.t.on = false;
		}
	}
	const bufs: Record<string, Float32Array> = { plan: new Float32Array(PLAN_SIZE), pages: new Float32Array(PAGES_SIZE), head: new Float32Array(HEAD_SIZE) };
	const there = () => clock >= 1e6 + (o.late ?? 0);
	class Buf {
		a: Float32Array;
		constructor(name: string) {
			this.a = bufs[name];
		}
		peek(_c: number, at: number, n: number) {
			return there() ? Array.from(this.a.subarray(at, at + n)) : null;
		}
		poke(_c: number, at: number, v: number | number[]) {
			if (!there()) return;
			if (typeof v === "number") this.a[at] = v;
			else this.a.set(v, at);
		}
		framecount() {
			return there() ? this.a.length : 0;
		}
	}
	const dicts: Record<string, any> = { state: o.dict ?? {} };
	let n = 0;
	class Dict {
		name: string;
		constructor(name?: string) {
			this.name = name ?? "u" + ++n;
		}
		parse(s: string) {
			dicts[this.name] = JSON.parse(s);
		}
		get(k: string) {
			return dicts[this.name]?.[k] ?? null;
		}
	}
	const values: Record<string, number> = { steps: 2, grid: 1, voice: 0, hlen: 0, tone: 50, strike: 40, decay: 1.4, line: 0, scale: 3, root: 2, ...o.values };
	const eng = load(GENEXPR, { slplan: bufs.plan, slpages: bufs.pages, slhead: bufs.head }, SR, VS);
	const errors: string[] = [];
	const posts: string[] = [];
	const stores: any[] = [];
	const out1: string[] = [];
	const info = { annotation: "", annotation_name: "" };
	let frames = 0;
	let face: any;
	const outlet = (k: number, ...a: any[]) => {
		if (k === 0) eng.params[a[0]] = a[1];
		else if (k === 1) {
			out1.push(a[0]);
			values[a[0]] = a[1];
			face.param(a[0], a[1]); // the box answers with its value
		} else {
			dicts.state = JSON.parse(JSON.stringify(dicts[a[1]]));
			stores.push(dicts.state);
			if (o.echo !== false) face.dictionary("state"); // the dict box answers with its content
		}
	};
	const texts: string[] = [];
	const mg = new Proxy({} as any, {
		get: (_t, k) => (k === "text_measure" ? (s: string) => [s.length * 5, 10] : k === "redraw" ? () => void frames++ : k === "show_text" ? (s: string) => void texts.push(s) : () => {}),
		set: () => true,
	});
	const max = { getcolor: () => [0.82, 0.82, 0.82, 1] };
	const box = { setboxattr: (k: keyof typeof info, v: string) => void (info[k] = v) };
	face = new Function("inlets", "outlets", "mgraphics", "max", "box", "Task", "Buffer", "Dict", "outlet", "post", "error", "Date", FACE + `;return {${HANDLERS.join(",")}};`)(1, 3, mg, max, box, Task, Buf, Dict, outlet, (s: string) => posts.push(s), (s: string) => errors.push(s), { now: () => clock });
	let playing = false;
	let pos = 0;
	const ins = [0, 1, 2, 3].map(() => new Float64Array(VS));
	const outs = [0, 1, 2, 3].map(() => new Float64Array(VS));
	const spb = (60 * SR) / 120;
	const d = {
		face, values, errors, posts, stores, out1, info, eng, bufs, dicts, texts,
		frames: () => frames,
		notes: 0,
		go(beats: number) {
			for (let left = beats * spb; left > 0; left -= VS) {
				const at = pos;
				for (let s = 0; s < VS; s++) {
					ins[0][s] = pos - Math.floor(pos);
					ins[1][s] = at;
					ins[2][s] = playing ? 1 : 0;
					ins[3][s] = spb;
					if (playing) pos += 1 / spb;
				}
				eng.run(ins, outs, VS);
				for (let s = 0; s < VS; s++) if (outs[2][s] !== 0) d.notes++;
				clock += (1000 * VS) / SR;
				for (const t of tasks) if (t.on && clock >= t.at) {
					t.at += t.interval;
					t.fn();
				}
			}
		},
		play(at = 0) {
			pos = at;
			d.go(0.1);
			playing = true;
		},
		stop() {
			playing = false;
			d.go(0.1);
		},
		/** what the head says: 7 = hold wanted */
		want: () => bufs.head[7],
		state: () => {
			assert.equal(d.errors.length, 0, d.errors.join());
			return decode(dicts.state.data)!;
		},
		draw() {
			texts.length = 0;
			face.paint();
			return texts.slice();
		},
		hover(x: number, y: number) {
			face.paint();
			face.onidle(x, y, 0, 0, 0, 0, 0, 0);
			face.paint();
		},
		press(x: number, y: number, soon = false) {
			clock += soon ? 100 : 1000;
			d.hover(x, y);
			face.onclick(x, y, 1, 0, 0, 0, 0, 0);
		},
		release(x: number, y: number) {
			face.ondrag(x, y, 0, 0, 0, 0, 0, 0);
			face.paint();
		},
		click(x: number, y: number) {
			d.press(x, y);
			d.release(x, y);
		},
		dbl(x: number, y: number) {
			d.click(x, y);
			d.press(x, y, true);
			d.release(x, y);
		},
		drag(x0: number, y0: number, x1: number, y1: number) {
			d.press(x0, y0);
			for (let i = 1; i <= 8; i++) face.ondrag(x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8, 1, 0, 0, 0, 0, 0);
			d.release(x1, y1);
		},
		/** the load order of the shell */
		load() {
			face.buffers("plan", "pages", "head");
			for (const k of ["steps", "grid", "voice", "hlen", "tone", "strike", "decay", "line", "scale", "root"]) face.param(k, values[k]);
			face.stored("state");
			face.ready();
			face.livescale(0, 2, 3, 5, 7, 9, 10);
			face.liveroot(2);
			d.go(0.3);
		},
	};
	return d;
}
function loaded(o: Opt = {}) {
	const d = device(o);
	d.load();
	assert.deepEqual(d.errors, []);
	return d;
}
// places in the picture (64 steps: 8 px each)
const X = (step: number) => 60 + step * 8;
const Y = (row: number) => 4 + 16 * (8 - row) + 8;
const T = factory(0).state.trains;

test("load: a fresh device has the first factory line, stores nothing and is ready to play", () => {
	const d = loaded();
	assert.deepEqual(d.stores, []);
	assert.deepEqual(d.out1, []);
	d.play();
	d.go(8);
	assert.ok(d.notes > 10, `${d.notes} notes`);
	assert.deepEqual(d.errors, []);
});

test("load: the edited line in the Set comes back; a damaged one falls back to the factory line", () => {
	const s = factory(2).state;
	s.trains[0].stops[4] = 7;
	const d = loaded({ dict: { v: 1, line: 2, data: encode(s) }, values: { line: 2 } });
	assert.deepEqual(d.stores, []);
	d.click(670, 76); // beside every zone
	d.drag(X(0), Y(7) - 20, X(0), Y(7) - 20);
	d.drag(30, Y(0), 30, Y(0) - 6); // retune a station: the edit must build on the stored line
	assert.equal(d.state().trains[0].stops[4], 7);
	const e = loaded({ dict: { v: 1, line: 2, data: [1, 2, 3] }, values: { line: 2 } });
	e.drag(30, Y(0), 30, Y(0) - 6);
	assert.deepEqual(e.state().trains, factory(2).state.trains);
	// another line in the Set than the Line parameter says: the parameter wins
	const f = loaded({ dict: { v: 1, line: 2, data: encode(s) }, values: { line: 5 } });
	f.drag(30, Y(0), 30, Y(0) - 6);
	assert.deepEqual(f.state().trains, factory(5).state.trains);
});

test("the buffers are not there at first: the script looks again and then plays", () => {
	const d = device({ late: 800 });
	d.load();
	d.go(3);
	d.play();
	d.go(8);
	assert.ok(d.notes > 10);
	assert.deepEqual(d.errors, []);
});

test("state: encode and decode, damaged lists", () => {
	for (let i = 0; i < LINES.length; i++) {
		const s = factory(i).state;
		assert.deepEqual(decode(encode(s)), s);
	}
	const a = encode(factory(8).state);
	assert.equal(decode(a.slice(1)), null);
	assert.equal(decode(a.concat(1)), null);
	assert.equal(decode(null), null);
	assert.equal(decode("x" as any), null);
	for (let i = 0; i < a.length; i++)
		for (const v of [NaN, 999, -99, 0.5]) {
			const b = a.slice();
			b[i] = v;
			const s = decode(b);
			// what passes must be playable; only the hold times at the end may be any whole number
			if (s) assert.ok(Number.isInteger(v) && i >= a.length - 6, `place ${i} value ${v}`);
		}
});

test("drag the start of a train: time and first station", () => {
	const d = loaded();
	// train 3 (index 2) starts at step 10 on row 7 and has room for its number
	d.hover(X(10) - 6, Y(7) + 1);
	const t = d.info.annotation_name;
	assert.match(t, /Train \d (starts here|stands|runs)/);
	d.drag(X(T[2].start) - 5, Y(7), X(T[2].start) - 5 + 32, Y(7));
	const n = d.state().trains.map((q, i) => (q.start !== T[i].start ? [i, q.start - T[i].start] : null)).filter(Boolean);
	assert.deepEqual(n, [[2, 4]]);
	assert.equal(d.stores.length, 1, "stored once, at the end of the gesture");
});

test("drag a running train: sideways = time, up or down = pace", () => {
	const line = (d: ReturnType<typeof device>) => {
		// look for a place on a free line
		for (let x = X(1); x < X(63); x += 3)
			for (let y = Y(7); y < Y(0); y += 3) {
				d.hover(x, y);
				const i = Number(/Train (\d) runs, silent/.exec(d.info.annotation_name)?.[1]) - 1;
				// a train that runs in part A, and not the end of its line from part D
				if (i >= 0 && T[i].parts & 1 && x > X(T[i].start)) return [x, y, i];
			}
		throw new Error("no line found");
	};
	const d = loaded();
	const [x, y, i] = line(d);
	d.drag(x, y, x + 24, y);
	assert.equal(d.state().trains[i].start, (T[i].start + 3) % 64);
	const e = loaded();
	e.drag(x, y, x, y + 17);
	assert.equal(e.state().trains[i].pace, T[i].pace + 1);
	// double-click: off in this part
	const f = loaded();
	f.dbl(x, y);
	assert.equal(f.state().trains[i].parts, T[i].parts & ~1);
	// one click: look at this train, nothing stored
	const g = loaded();
	g.click(x, y);
	assert.deepEqual(g.stores, []);
});

test("a stop: drag it longer, thicker; click it away; click a station that a train runs through", () => {
	const find = (re: RegExp, from = 0) => {
		const d = loaded();
		let seen = 0;
		for (let x = X(1); x < X(63); x += 4)
			for (let r = 7; r >= 0; r--) {
				d.hover(x, Y(r));
				if (re.test(d.info.annotation_name) && seen++ >= from) return { x, y: Y(r), r, i: Number(/Train (\d)/.exec(d.info.annotation_name)![1]) - 1 };
			}
		throw new Error("not found: " + re);
	};
	const at = find(/stands at/);
	const longer = loaded();
	longer.drag(at.x, at.y, at.x + 24, at.y);
	assert.ok(longer.state().trains[at.i].stops[at.r] > T[at.i].stops[at.r]);
	const thicker = loaded();
	thicker.drag(at.x, at.y, at.x, at.y - 11);
	assert.equal(thicker.state().trains[at.i].cars, Math.min(4, T[at.i].cars + 1));
	// an inner stop goes away with a click; the ends of a line stay and say why
	let gone = 0;
	let stays = 0;
	for (let q = 0; q < 60 && (!gone || !stays); q++) {
		const s = find(/stands at/, q);
		const d = loaded();
		d.click(s.x, s.y);
		if (!d.stores.length) stays += d.draw().includes("a train must stop at both ends") ? 1 : 0;
		else {
			const stop = d.state().trains[s.i].stops[s.r];
			assert.ok(stop === 0 || stop === 2);
			gone++;
		}
	}
	assert.ok(gone && stays, `${gone} removed, ${stays} stayed`);
	const pass = find(/runs through/);
	const add = loaded();
	add.click(pass.x, pass.y);
	assert.equal(add.state().trains[pass.i].stops[pass.r], 2);
});

test("station names: click = two tracks, one track, closed; drag = retune", () => {
	const d = loaded();
	const tracks = factory(0).state.stations[3].tracks;
	for (let k = 1; k <= 3; k++) {
		d.click(30, Y(3));
		assert.equal(d.state().stations[3].tracks, (tracks + 2 * k) % 3);
	}
	d.drag(30, Y(3), 30, Y(3) - 13);
	assert.equal(d.state().stations[3].deg, factory(0).state.stations[3].deg + 2);
	assert.equal(d.state().stations[3].tracks, tracks, "a drag does not change the tracks");
});

test("train numbers: click = on or off in this part; drag = other order; double-click = look at it", () => {
	const d = loaded();
	const order = factory(0).state.order;
	d.click(X(0) + 8, 156);
	assert.equal(d.state().trains[order[0]].parts, T[order[0]].parts ^ 1);
	d.drag(60 + 64 * 1 + 8, 156, 60 + 64 * 3 + 8, 156);
	const want = order.slice();
	want.splice(3, 0, want.splice(1, 1)[0]);
	assert.deepEqual(d.state().order, want);
});

test("draw a line: a new train; five of one direction: the face says no", () => {
	const d = loaded({ dict: { v: 1, line: 0, data: encode({ ...factory(0).state, trains: factory(0).state.trains.map((t) => ({ ...t, parts: 0 })) }) } });
	for (let k = 0; k < 4; k++) {
		d.drag(X(4 + 12 * k) + 1, Y(1), X(4 + 12 * k + 8) + 1, Y(5));
		const up = d.state().trains.filter((t, i) => i % 2 === 1 && t.parts);
		assert.equal(up.length, k + 1);
		assert.deepEqual([up[k].from, up[k].to, up[k].pace, up[k].parts], [1, 5, 2, 15]);
	}
	const n = d.stores.length;
	d.drag(X(56) + 1, Y(1), X(62) + 1, Y(5));
	assert.equal(d.stores.length, n);
});

test("Hold pads: straight to gen~, never to a parameter; a short tap waits for the next step", () => {
	const d = loaded();
	d.press(630, 50);
	assert.equal(d.eng.params.holdkey, 0, "stopped: nothing");
	assert.ok(d.draw().includes("Hold works while the song runs"));
	d.release(630, 50);
	d.play();
	d.go(1.03);
	d.press(630, 50);
	assert.equal(d.eng.params.holdkey, 1);
	d.go(2);
	assert.equal(d.want(), 1);
	d.release(630, 50);
	assert.equal(d.eng.params.holdkey, 0);
	d.go(0.5);
	assert.equal(d.want(), 0);
	d.press(690, 50);
	assert.equal(d.eng.params.holdkey, 10, "All");
	d.release(690, 50);
	const order = factory(0).state.order;
	d.press(60 + 64 * 2 + 40, 156);
	assert.equal(d.eng.params.holdkey, order[2] + 2, "the pad of the third train in the row");
	d.release(60 + 64 * 2 + 40, 156);
	assert.deepEqual([d.out1, d.stores], [[], []]);
});

test("MIDI: notes 0 to 9 hold, the last one wins; a pad wins over keys; notes from 24 tune the stations", () => {
	const d = loaded();
	d.play();
	d.face.note(0, 100);
	assert.equal(d.eng.params.holdkey, 1);
	d.face.note(4, 100);
	assert.equal(d.eng.params.holdkey, 5);
	d.face.note(4, 0);
	assert.equal(d.eng.params.holdkey, 1);
	d.face.note(0, 0);
	assert.equal(d.eng.params.holdkey, 0);
	d.go(0.2);
	const before = Array.from(d.bufs.plan.slice(8, 16));
	for (const p of [48, 52, 55]) d.face.note(p, 90);
	d.go(0.2);
	const chord = Array.from(d.bufs.plan.slice(8, 16));
	assert.notDeepEqual(chord, before);
	assert.ok(chord.every((m) => [0, 4, 7].includes(m % 12)), chord.join());
	for (const p of [48, 52, 55]) d.face.note(p, 0);
	d.go(0.2);
	assert.deepEqual(Array.from(d.bufs.plan.slice(8, 16)), before);
});

test("text page: a factory line sets its sound, time and scale once, and is stored; scale and root", () => {
	const d = loaded();
	d.click(20, 12);
	assert.ok(d.draw().includes("Pelog Selisir"));
	d.click(80, 4 + 16 * 3 + 8); // third line: Freight
	const v = factoryParams(2);
	assert.deepEqual([d.values.line, d.values.steps, d.values.grid, d.values.decay, d.values.tone], [2, v.steps, v.grid, v.decay, v.tone * 100]);
	assert.equal(LOOP_STEPS[d.values.steps], 32);
	assert.equal(d.stores.length, 0, "the Set holds no change of this line: nothing to write");
	assert.deepEqual(d.out1, ["line", "steps", "grid", "tone", "strike", "decay", "scale", "root"], "only what differs");
	d.click(160, 4 + 16 * 1 + 8); // first scale: Live
	assert.equal(d.values.scale, 0);
	d.click(60 + 84 + 92 + 112 + 92 + 10, 4 + 16 * 1 + 8); // root C while Scale is Live: Live's scale is taken over
	assert.equal(d.values.root, 0);
	assert.ok(d.values.scale > 0);
	d.click(20, 12);
	assert.ok(!d.draw().includes("Pelog Selisir"));
	assert.deepEqual(d.errors, []);
});

test("Line from outside: loads the trains, changes no other parameter, writes nothing; the edited line comes back", () => {
	const d = loaded();
	d.drag(30, Y(0), 30, Y(0) - 6);
	const edited = d.state();
	const n = d.stores.length;
	d.out1.length = 0;
	d.face.param("line", 3);
	d.face.param("line", 0);
	assert.deepEqual([d.out1, d.stores.length], [[], n]);
	d.drag(30, Y(1), 30, Y(1) - 6);
	assert.equal(d.state().stations[0].deg, edited.stations[0].deg, "the edit of station 1 is still there");
	d.face.param("line", 3);
	d.drag(30, Y(1), 30, Y(1) - 6);
	assert.deepEqual(d.state().trains, factory(3).state.trains);
	assert.equal(d.dicts.state.line, 3);
});

test("Undo and presets: the dict of before; an empty dict means the factory line", () => {
	const d = loaded();
	d.drag(30, Y(0), 30, Y(0) - 6);
	const first = d.dicts.state;
	d.drag(30, Y(1), 30, Y(1) - 6);
	d.dicts.state = first;
	d.face.dictionary("state");
	d.drag(30, Y(2), 30, Y(2) - 6);
	const f = factory(0).state.stations;
	assert.deepEqual(d.state().stations.slice(0, 3).map((s, r) => s.deg - f[r].deg), [1, 0, 1]);
	// a factory preset: an empty dict, and then (or before) the Line parameter
	for (const order of [0, 1]) {
		const e = loaded();
		e.drag(30, Y(0), 30, Y(0) - 6);
		e.dicts.state = {};
		if (order) e.face.param("line", 4);
		e.face.dictionary("state");
		if (!order) e.face.param("line", 4);
		e.drag(30, Y(2), 30, Y(2) - 6);
		const want = factory(4).state;
		want.stations[2].deg++;
		assert.deepEqual(e.state(), want);
	}
	// the same line as a preset: the edit goes away
	const g = loaded();
	g.drag(30, Y(0), 30, Y(0) - 6);
	g.dicts.state = {};
	g.face.dictionary("state");
	g.drag(30, Y(2), 30, Y(2) - 6);
	assert.equal(g.state().stations[0].deg, f[0].deg);
});

test("Live's scale: used while Scale is Live; changes reach gen~ without new pages", () => {
	const d = loaded({ values: { scale: 0 } });
	d.play();
	d.go(2);
	const a = Array.from(d.bufs.plan.slice(8, 16));
	d.face.liveroot(5);
	d.go(0.2);
	assert.deepEqual(Array.from(d.bufs.plan.slice(8, 16)).map((m, r) => m - a[r]), Array(8).fill(3));
	d.face.livescale(); // nothing: a full scale is used
	d.face.livescale("bang");
	d.go(0.2);
	assert.deepEqual(d.errors, []);
	d.face.param("scale", 1);
	d.go(0.2);
	const b = Array.from(d.bufs.plan.slice(8, 16));
	d.face.liveroot(0);
	d.go(0.2);
	assert.deepEqual(Array.from(d.bufs.plan.slice(8, 16)), b, "a fixed scale does not follow Live");
});

test("pictures: at most 30 a second while playing, none while nothing changes", () => {
	const d = loaded();
	d.draw();
	d.go(1);
	const a = d.frames();
	d.go(8);
	assert.equal(d.frames(), a, "stopped: no picture");
	d.play();
	const b = d.frames();
	d.go(16); // 8 s
	assert.ok(d.frames() - b <= 8 * 30.5 + 2, `${(d.frames() - b) / 8} a second`);
	assert.ok(d.frames() - b > 8 * 15);
});

test("strange messages do no harm", () => {
	const d = loaded();
	for (const a of [["tone", 3], ["line", NaN], ["steps", 99], ["grid", -4], ["hlen", 1e9], ["scale", 1e9], ["root", -1], [undefined, undefined]]) d.face.param(a[0], a[1]);
	d.face.note(NaN, NaN);
	d.face.note(200, 1);
	d.face.dictionary("nowhere");
	d.face.liveroot("x");
	d.face.ondblclick(100, 100, 1, 0, 0);
	d.face.ondrag(1e9, -1e9, 1, 0, 0);
	d.face.ondrag(1e9, -1e9, 0, 0, 0);
	d.face.onidleout();
	d.face.diag();
	d.play();
	d.go(4);
	d.draw();
	assert.deepEqual(d.errors, []);
	assert.equal(d.posts.length, 1);
	d.face.notifydeleted();
});

// ---- after the review of 2026-12-03 (docs/build-notes.md S27 ...)

test("double-click on a Hold pad, whatever Max sends: the hold ends and the mouse is free again", () => {
	const at = [630, 50];
	// the message after the second release, without it, and instead of the second press
	for (const order of ["down up down up dbl", "down up down up", "down up dbl up", "down up down dbl up", "down up dbl"]) {
		const d = loaded();
		d.play();
		d.go(1);
		d.hover(at[0], at[1]);
		for (const m of order.split(" ")) {
			if (m === "down") d.face.onclick(at[0], at[1], 1, 0, 0, 0, 0, 0);
			if (m === "up") d.face.ondrag(at[0], at[1], 0, 0, 0, 0, 0, 0);
			if (m === "dbl") d.face.ondblclick(at[0], at[1], 1, 0, 0, 0, 0, 0);
			d.go(0.1);
		}
		d.hover(at[0] - 100, at[1] + 10);
		d.go(0.5);
		assert.equal(d.eng.params.holdkey, 0, order);
		assert.equal(d.want(), 0, order);
	}
});

test("double-click on a station name, or a lost release: moving the mouse without a button changes nothing", () => {
	for (const order of ["down up down up dbl", "down"]) {
		const d = loaded();
		d.hover(30, Y(3));
		for (const m of order.split(" ")) {
			if (m === "down") d.face.onclick(30, Y(3), 1, 0, 0, 0, 0, 0);
			if (m === "up") d.face.ondrag(30, Y(3), 0, 0, 0, 0, 0, 0);
			if (m === "dbl") d.face.ondblclick(30, Y(3), 1, 0, 0, 0, 0, 0);
			d.go(0.1);
		}
		for (let y = Y(3); y > Y(7); y -= 3) d.face.onidle(30, y, 0, 0, 0, 0, 0, 0);
		d.face.onidleout();
		d.drag(30, Y(0), 30, Y(0) - 6); // an edit, so that there is a stored line to look at
		assert.equal(d.state().stations[3].deg, factory(0).state.stations[3].deg, order);
	}
});

test("double-click on a train number: look at this train, its parts stay as they are", () => {
	const order = factory(0).state.order;
	for (let i = 0; i < 8; i++) {
		const d = loaded();
		const tone = () => d.draw(); // the picture must be painted between clicks
		d.dbl(60 + 64 * i + 8, 156);
		tone();
		d.drag(30, Y(0), 30, Y(0) - 6);
		assert.deepEqual(d.state().trains, T, `train ${order[i] + 1}`);
	}
	// and it is looked at: its end gets a handle that can be dragged
	const d = loaded();
	d.dbl(60 + 64 * 1 + 8, 156);
	d.click(60 + 64 * 1 + 8, 156); // one click more: off or on again
	assert.equal(d.state().trains[order[1]].parts, T[order[1]].parts ^ 1);
});

test("a letter clicked while the song is stopped: after the start the picture follows the song again", () => {
	const d = loaded();
	d.click(604 + 28 + 14, 20); // B
	assert.ok(d.draw().includes("5"), "part B is shown: bars 5 to 8");
	d.play();
	d.go(1);
	const t = d.draw();
	assert.ok(t.includes("1") && t.includes("2") && !t.slice(0, 4).includes("5"), "part A plays and is shown: " + t.slice(0, 4).join());
	// while it plays, another letter stays, and the playing one follows again
	d.click(604 + 28 + 14, 20);
	d.go(1);
	assert.ok(d.draw().slice(0, 4).includes("5"));
	d.click(604 + 14, 20);
	d.go(17);
	assert.ok(d.draw().slice(0, 4).includes("5"), "part B plays now");
});

test("the stored line comes back late, while the next drag runs: the drag stays", () => {
	const d = loaded({ echo: false });
	d.drag(30, Y(0), 30, Y(0) - 6);
	assert.equal(d.stores.length, 1);
	d.press(30, Y(1));
	for (let i = 1; i <= 4; i++) d.face.ondrag(30, Y(1) - 3 * i, 1, 0, 0, 0, 0, 0);
	d.face.dictionary("state"); // the late echo of the first drag
	for (let i = 5; i <= 8; i++) d.face.ondrag(30, Y(1) - 3 * i, 1, 0, 0, 0, 0, 0);
	d.release(30, Y(1) - 24);
	const f = factory(0).state.stations;
	assert.deepEqual(d.state().stations.slice(0, 2).map((s, r) => s.deg - f[r].deg), [1, 4]);
});

test("a fresh device is Main Line as it was made (D Dorian); picking Main Line again changes nothing", () => {
	const d = loaded();
	const notes = Array.from(d.bufs.plan.slice(8, 16));
	assert.deepEqual(notes, compileLine(factory(0).state, 64, { root: 2, scale: SCALES.Dorian, held: [] }).midi);
	d.click(20, 12);
	d.click(80, 4 + 16 * 1 + 8);
	d.go(0.2);
	assert.deepEqual([d.out1, d.stores], [[], []]);
	assert.deepEqual(Array.from(d.bufs.plan.slice(8, 16)), notes);
});

test("Undo after a pick, in any order: face and Line parameter never say different things", () => {
	const name = (d: ReturnType<typeof device>) => LINES.find((n) => d.draw().includes(n));
	for (const order of ["line state", "state line"]) {
		const d = loaded();
		d.drag(30, Y(0), 30, Y(0) - 6); // an edit of Main Line
		const before = d.dicts.state;
		d.click(20, 12);
		d.click(80, 4 + 16 * 3 + 8); // Freight
		d.click(20, 12);
		assert.equal(name(d), "Freight");
		// Live gives back the dict and the parameter, one after the other
		for (const what of order.split(" ")) {
			if (what === "line") d.face.param("line", (d.values.line = 0));
			else {
				d.dicts.state = before;
				d.face.dictionary("state");
			}
			assert.equal(name(d), LINES[d.values.line], order + ": after " + what);
		}
		d.drag(30, Y(1), 30, Y(1) - 6);
		assert.equal(d.state().stations[0].deg, factory(0).state.stations[0].deg + 1, "the edit of before is back");
	}
	// a dict of another line than the parameter (an Undo that Live does in two steps): the parameter wins
	const e = loaded();
	e.drag(30, Y(0), 30, Y(0) - 6);
	e.dicts.state = { v: 1, line: 5, data: encode(factory(5).state) };
	e.face.dictionary("state");
	assert.equal(name(e), LINES[0]);
	e.face.param("line", 5);
	assert.equal(name(e), LINES[5]);
	// picking the line that has changes: they go, and they are gone in the Set too
	const f = loaded();
	f.drag(30, Y(0), 30, Y(0) - 6);
	f.click(20, 12);
	f.click(80, 4 + 16 * 1 + 8);
	assert.deepEqual(f.state(), factory(0).state);
	assert.deepEqual(f.out1, []);
});

test("bar numbers: parts shorter than a bar, one bar, four bars", () => {
	const cases: [number, number, number, string[], RegExp][] = [
		[2, 1, 1, ["5", "6", "7", "8"], /Part B, bars 5 to 8/],
		[0, 1, 1, ["2"], /Part B, bar 2/],
		[0, 2, 1, ["1.3"], /Part B, from bar 1\.3/],
		[0, 2, 2, ["2"], /Part C, from bar 2/],
	];
	for (const [steps, grid, part, want, title] of cases) {
		const d = loaded({ values: { steps, grid } });
		d.click(604 + 28 * part + 14, 20);
		assert.deepEqual(d.draw().slice(0, want.length), want);
		d.hover(604 + 28 * part + 14, 20);
		assert.match(d.info.annotation_name, title);
	}
});
