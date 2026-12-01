// Runs tg's entry bundles (tg_*.ts, built here as tools/js-build.mjs builds them: painters ES5, the
// displays es2020) in a Node vm with mock box / mgraphics / Buffer / Task / outlet.
// Catches runtime errors and calls to mgraphics methods that do not exist (the list comes from the
// MGraphics class of @types/maxmsp), and checks the displays' message interface: the write policy of
// the voices display (drag -> outlet 0, mouse-up -> outlet 1 once per changed value), the link
// messages, the sync flash, the X/Y pad and the view switch of the scope. It does not judge the look
// (that is the preview and the Live test).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { build } from "esbuild";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "..", "src");
const root = join(here, "..", "..", "..", "..");

function mgraphicsMethods(): Set<string> {
	const dts = readFileSync(join(root, "node_modules", "@types", "maxmsp", "index.d.ts"), "utf8");
	const start = dts.indexOf("declare class MGraphics {");
	const end = dts.indexOf("\n}", start);
	return new Set([...dts.slice(start, end).matchAll(/^\s{4}([a-z_]+)\(/gm)].map((m) => m[1]));
}
const METHODS = mgraphicsMethods();

function mockMgraphics(w: number, h: number, calls: string[]) {
	const target: Record<string, unknown> = { size: [w, h], relative_coords: 0, autofill: 0 };
	return new Proxy(target, {
		get(t, prop: string) {
			if (prop in t) return t[prop];
			if (!METHODS.has(prop)) throw new Error(`mgraphics.${prop} does not exist in MGraphics`);
			return (...args: unknown[]) => {
				for (const a of args) if (typeof a === "number" && !Number.isFinite(a)) throw new Error(`mgraphics.${prop}: non-finite argument`);
				calls.push(prop);
				if (prop === "text_measure") return [String(args[0]).length * 5, 10];
				return undefined;
			};
		},
		set(t, prop: string, v) {
			t[prop] = v;
			return true;
		},
	});
}

const bundles = new Map<string, string>();
async function bundle(entry: string): Promise<string> {
	if (!bundles.has(entry)) {
		const r = await build({
			entryPoints: [join(src, entry)],
			bundle: true,
			format: "cjs",
			platform: "neutral",
			target: entry.startsWith("tg_paint_") ? "es5" : "es2020",
			treeShaking: false,
			write: false,
			logLevel: "silent",
		});
		bundles.set(entry, r.outputFiles[0].text.replace(/^"use strict";\n/m, ""));
	}
	return bundles.get(entry)!;
}

test("the entries are the files gui.md §3 and §4 need", () => {
	// tg A's entries; the variants' tg_b_* / tg_c_* / tg_d_* entries are tested by their builders
	const entries = readdirSync(src).filter((f) => /^tg_(paint_\w+|voices|scope)\.ts$/.test(f));
	assert.deepEqual(entries.sort(), [
		"tg_paint_dial.ts",
		"tg_paint_number.ts",
		"tg_paint_sync.ts",
		"tg_paint_tab.ts",
		"tg_paint_toggle.ts",
		"tg_scope.ts",
		"tg_voices.ts",
	]);
});

async function runPainter(entry: string, size: [number, number], attrs: Record<string, unknown>, value: unknown, varname: string, dark: boolean, getcolor = true): Promise<string[]> {
	const calls: string[] = [];
	const max = getcolor ? { getcolor: (id: string) => (id === "live_control_fg" ? (dark ? [0.8, 0.8, 0.8, 1] : [0.1, 0.1, 0.1, 1]) : [1, 0.68, 0.34, 1]) } : {};
	const box = { varname, getattr: (n: string) => (n in attrs ? attrs[n] : null), setattr() {}, getvalueof: () => value };
	const ctx = vm.createContext({ box, mgraphics: mockMgraphics(size[0], size[1], calls), max, post() {}, error() {} });
	vm.runInContext(await bundle(entry), ctx);
	vm.runInContext("paint()", ctx);
	return calls;
}

const SYNC = ["1/32T", "1/16T", "1/8T", "1/4T", "1/2T", "1/1T", "1/32", "1/16", "1/8", "1/4", "1/2", "1/1", "2/1", "4/1", "Off", "Man C"];
/** r2 (tg A): 22 items, dotted values before Off; tg B keeps the 16 above */
const SYNC22 = [...SYNC.slice(0, 14), "1/32D", "1/16D", "1/8D", "1/4D", "1/2D", "1/1D", "Off", "Man F♯"];

test("painters: every face case, both themes, without getcolor, garbage", async () => {
	const cases: [string, [number, number], Record<string, unknown>, unknown, string][] = [
		["tg_paint_dial.ts", [52, 48], { _parameter_type: 0, _parameter_range: [0, 0.7], _parameter_shortname: "X" }, 0.35355, "macx"],
		["tg_paint_dial.ts", [52, 48], { _parameter_type: 0, _parameter_range: [2.302585, 23025.85], _parameter_exponent: 3, _parameter_unitstyle: 2, _parameter_shortname: "Damping" }, 2302.585, "damping"],
		["tg_paint_dial.ts", [52, 48], { _parameter_type: 0, _parameter_range: [-48, 60], _parameter_shortname: "Size" }, 0, "rvsize"],
		["tg_paint_dial.ts", [25, 23], { _parameter_type: 0, _parameter_range: [0, 1] }, 0.8, "lvl1"],
		["tg_paint_dial.ts", [40, 36], { _parameter_type: 0, _parameter_range: [0, 1], active: 0 }, 0.2, ""],
		["tg_paint_tab.ts", [38, 60], { _parameter_type: 2, _parameter_range: ["FM", "Freq", "Amp", "Band"], num_lines_presentation: 4, multiline: 1 }, 1, "edit_channel"],
		["tg_paint_tab.ts", [30, 45], { _parameter_type: 2, _parameter_range: ["Draw", "Morph", "Rand"], num_lines_presentation: 3, multiline: 1 }, 2, "edit_mode"],
		["tg_paint_tab.ts", [18, 49], { _parameter_type: 2, _parameter_range: ["Draw", "Morph", "Rand"], num_lines_presentation: 3, multiline: 1 }, 0, "edit_mode"],
		["tg_paint_toggle.ts", [52, 15], { text: "Run", texton: "Run" }, 1, "run"],
		["tg_paint_toggle.ts", [52, 15], { text: "Reverb", texton: "Reverb" }, 0, "rvon"],
		["tg_paint_toggle.ts", [30, 15], { text: "Trig" }, 0, "trig"],
		["tg_paint_toggle.ts", [18, 15], { text: "Dice2", texton: "Dice2" }, 0, "dice_value"],
		["tg_paint_toggle.ts", [18, 15], { text: "Dice3", texton: "Dice3" }, 1, "dice_level"],
		["tg_paint_toggle.ts", [18, 15], { text: "Dice4", texton: "Dice4", active: 0 }, 0, "dice_sync"],
		["tg_paint_number.ts", [34, 15], { _parameter_type: 0, _parameter_range: [0, 1] }, 0.5, "fm1"],
		["tg_paint_number.ts", [52, 15], { _parameter_type: 2, _parameter_range: ["×8", "×4", "×2", "×1"] }, 3, "synclen"],
		["tg_paint_sync.ts", [34, 15], { _parameter_type: 2, _parameter_range: SYNC, tricolor: [1, 0, 1, 1] }, 15, "sync1"],
		["tg_paint_sync.ts", [34, 15], { _parameter_type: 2, _parameter_range: SYNC, tricolor: [0.5, 0.5, 0.5, 1] }, 0, "sync2"],
		["tg_paint_sync.ts", [34, 15], { _parameter_type: 2, _parameter_range: SYNC22, tricolor: [1, 0, 1, 0] }, 21, "sync7"],
		["tg_paint_sync.ts", [34, 15], { _parameter_type: 2, _parameter_range: SYNC22, tricolor: [1, 0, 1, 0] }, 14, "sync1"],
		["tg_paint_sync.ts", [34, 15], {}, "garbage", ""],
	];
	for (const [entry, size, attrs, value, name] of cases) {
		for (const dark of [true, false]) {
			const calls = await runPainter(entry, size, attrs, value, name, dark);
			assert.ok(calls.length > 3, `${entry} ${name} drew nothing`);
		}
		await runPainter(entry, size, attrs, value, name, true, false);
	}
});

/** Like runPainter, but records the text drawn and the colour set before it. */
async function paintedTexts(entry: string, size: [number, number], attrs: Record<string, unknown>, value: unknown): Promise<{ text: string; rgba: number[] }[]> {
	const out: { text: string; rgba: number[] }[] = [];
	let col: number[] = [];
	const calls: string[] = [];
	const mg = mockMgraphics(size[0], size[1], calls);
	const spy = new Proxy(mg as object, {
		get(t, prop: string) {
			const v = (t as Record<string, unknown>)[prop];
			if (prop === "set_source_rgba") return (...a: number[]) => ((col = a), (v as (...x: unknown[]) => unknown)(...a));
			if (prop === "show_text") return (s: string) => (out.push({ text: String(s), rgba: col }), (v as (...x: unknown[]) => unknown)(s));
			return v;
		},
		set(t, prop: string, v) {
			(t as Record<string, unknown>)[prop] = v;
			return true;
		},
	});
	const max = { getcolor: (id: string) => (id === "live_control_fg" ? [0.8, 0.8, 0.8, 1] : [1, 0.68, 0.34, 1]) };
	const box = { varname: "", getattr: (n: string) => (n in attrs ? attrs[n] : null), setattr() {}, getvalueof: () => value };
	const ctx = vm.createContext({ box, mgraphics: spy, max, post() {}, error() {} });
	vm.runInContext(await bundle(entry), ctx);
	vm.runInContext("paint()", ctx);
	return out;
}

test("sync painter: Man found by its text in 16 and 22 items alike, the note in the accent; dotted items as they are", async () => {
	const accent = [1, 0.68, 0.34];
	for (const [items, k] of [[SYNC, 15], [SYNC22, 21]] as [string[], number][]) {
		const t = await paintedTexts("tg_paint_sync.ts", [34, 15], { _parameter_type: 2, _parameter_range: items, tricolor: [1, 0, 1, 0] }, k);
		assert.equal(t.length, 1);
		assert.ok(t[0].text === "C" || t[0].text === "F♯", t[0].text);
		assert.deepEqual(t[0].rgba.slice(0, 3), accent);
	}
	const d = await paintedTexts("tg_paint_sync.ts", [34, 15], { _parameter_type: 2, _parameter_range: SYNC22, tricolor: [1, 0, 1, 0] }, 17);
	assert.equal(d[0].text, "1/4D");
	assert.notDeepEqual(d[0].rgba.slice(0, 3), accent);
	// a voice on Man has no outline: only the flash strokes one
	const man = await runPainter("tg_paint_sync.ts", [34, 15], { _parameter_type: 2, _parameter_range: SYNC22, tricolor: [1, 0, 1, 0] }, 21, "sync7", true);
	assert.equal(man.filter((c) => c === "stroke").length, 0);
});

test("toggle painter: a die is its glyph alone (no pill, no text), 1 outline and its pips", async () => {
	for (const [label, pips] of [["Dice2", 2], ["Dice3", 3], ["Dice4", 4]] as [string, number][]) {
		const c = await runPainter("tg_paint_toggle.ts", [18, 15], { text: label, texton: label }, 0, "", true);
		assert.ok(!c.includes("show_text"), `${label} draws no text`);
		assert.equal(c.filter((x) => x === "stroke").length, 1, `${label}: one outline`);
		assert.equal(c.filter((x) => x === "rectangle").length, pips, `${label}: ${pips} square pips`);
		assert.equal(c.filter((x) => x === "fill").length, 1, `${label}: the pips in one fill`);
	}
	// other labels stay pills with text (Run, DC, Reverb On, tg B's Trig)
	for (const label of ["Run", "Reverb", "Trig"]) {
		const c = await runPainter("tg_paint_toggle.ts", [52, 15], { text: label, texton: label }, 1, "", true);
		assert.ok(c.includes("show_text"));
	}
});

test("tab painter: the Edit Mode icons in tg A's 18 x 49 tab and tg B's 30 x 45 tab, no dots", async () => {
	for (const size of [[18, 49], [30, 45]] as [number, number][]) {
		const c = await runPainter("tg_paint_tab.ts", size, { _parameter_type: 2, _parameter_range: ["Draw", "Morph", "Rand"], num_lines_presentation: 3, multiline: 1 }, 2, "edit_mode", false);
		assert.ok(!c.includes("show_text"));
		assert.ok(!c.includes("ellipse"), "Rand has no dice dots any more");
		assert.equal(c.filter((x) => x === "stroke").length, 1 + 2 + 1 + 5); // frame + pencil + fold + arrows
	}
});

test("sync painter: the flash outline only with the tricolor signature", async () => {
	const lit = await runPainter("tg_paint_sync.ts", [34, 15], { _parameter_type: 2, _parameter_range: SYNC, tricolor: [1, 0, 1, 1] }, 14, "sync1", true);
	const dark = await runPainter("tg_paint_sync.ts", [34, 15], { _parameter_type: 2, _parameter_range: SYNC, tricolor: [0.3, 0.3, 0.3, 1] }, 14, "sync1", true);
	assert.equal(lit.filter((c) => c === "stroke").length, 1);
	assert.equal(dark.filter((c) => c === "stroke").length, 0);
});

// ---- displays -----------------------------------------------------------------------------------

interface Display {
	call(fn: string, ...args: unknown[]): unknown;
	/** move the displays' clock (Date.now in the vm) forward */
	advance(ms: number): void;
	interval(): number;
	msg(name: string, ...args: unknown[]): void;
	out: unknown[][];
	calls: string[];
	tick(): void;
	buffers: Record<string, number[][]>;
}

async function loadDisplay(entry: string, w: number, h: number): Promise<Display> {
	const calls: string[] = [];
	const out: unknown[][] = [];
	const buffers: Record<string, number[][]> = {};
	let task: { fn: () => void; interval: number } | null = null;
	let clockMs = 1_000_000;
	class Buffer {
		name: string;
		constructor(n: string) {
			this.name = n;
		}
		peek(ch: number, f: number, n: number): number[] {
			const d = buffers[this.name]?.[ch - 1] ?? [];
			const o: number[] = [];
			for (let i = 0; i < n; i++) o.push(d[f + i] ?? 0);
			return o;
		}
		poke() {}
	}
	class Task {
		fn: () => void;
		running = false;
		interval = 0;
		constructor(fn: () => void) {
			this.fn = fn;
			task = this;
		}
		repeat() {
			this.running = true;
		}
		cancel() {
			this.running = false;
		}
	}
	const ctx = vm.createContext({
		mgraphics: mockMgraphics(w, h, calls),
		Buffer,
		Task,
		outlet: (...a: unknown[]) => out.push(a),
		post() {},
		max: { getcolor: (id: string) => (id === "live_control_fg" ? [0.8, 0.8, 0.8, 1] : [1, 0.68, 0.34, 1]) },
		messagename: "",
		inlets: 0,
		outlets: 0,
		Date: { now: () => clockMs },
	});
	vm.runInContext(await bundle(entry), ctx);
	const fn = (name: string): ((...a: unknown[]) => unknown) => {
		const f = ctx[name];
		assert.equal(typeof f, "function", `${entry} has no handler ${name}`);
		return f as (...a: unknown[]) => unknown;
	};
	return {
		call: (name, ...a) => fn(name)(...a),
		msg: (name, ...a) => {
			ctx.messagename = name;
			fn("anything")(...a);
		},
		out,
		calls,
		tick: () => task?.fn(),
		advance: (ms: number) => {
			clockMs += ms;
		},
		interval: () => task?.interval ?? 0,
		buffers,
	};
}

function stateFrames(): number[] {
	const a = new Array<number>(48).fill(0);
	for (let v = 0; v < 8; v++) {
		a[v] = Math.sin(v);
		a[8 + v] = Math.cos(v) * 0.8;
		a[16 + v] = v + 0.3;
		a[24 + v] = 7.8 - v * 0.5;
	}
	a[16 + 7] = 8; // parked
	a[34] = 1.25; // FM factor > 1 (engine order Freq, Amp, FM, Band): hatched band
	a[32] = a[33] = a[35] = 1;
	a[44] = 100;
	return a;
}

test("voices display: paints every channel and edit mode; inlet and outlet count", async () => {
	const d = await loadDisplay("tg_voices.ts", 288, 94);
	d.buffers.st = [stateFrames()];
	d.call("buffers", "st");
	for (let c = 0; c < 4; c++) {
		d.call("channel", c);
		d.call("paint");
	}
	d.call("hover", 3);
	d.call("paint");
	d.call("dark", 0);
	d.call("rolecolor", "accent", 0, 1, 0, 1);
	d.call("paint");
	assert.ok(d.calls.includes("fill") && d.calls.includes("show_text"));
});

test("voices display: write policy — drag to gen~ (outlet 0), mouse-up to the twins once (outlet 1)", async () => {
	const d = await loadDisplay("tg_voices.ts", 288, 94);
	d.call("channel", 2); // Amp page
	d.call("editmode", 0);
	for (let v = 1; v <= 8; v++) d.msg(`ar${v}`, 0.5);
	d.msg("ar3", 0.25);
	d.out.length = 0;
	// press in column 0 at value 1, drag across to column 3 at value 0, then back a little
	d.call("onclick", 10, 25, 1, 0, 0);
	d.call("ondrag", 17 + 3 * 36, 92, 1);
	d.call("ondrag", 17 + 2 * 36, 80, 1);
	const gen = d.out.filter((m) => m[0] === 0);
	const twins = () => d.out.filter((m) => m[0] === 1);
	assert.ok(gen.length >= 4, "drag values go to gen~");
	assert.ok(gen.every((m) => /^ar[1-8]$/.test(String(m[1])) && typeof m[2] === "number"));
	assert.equal(twins().length, 0, "no twin writes during the drag");
	d.call("ondrag", 17 + 2 * 36, 80, 0); // mouse-up
	const names = twins().map((m) => m[1]);
	assert.deepEqual([...names].sort(), ["ar1", "ar2", "ar3", "ar4"]);
	assert.equal(new Set(names).size, names.length, "each twin once");
	// link: the pressed voice is selected, hover follows
	assert.ok(d.out.some((m) => m[0] === 2 && m[1] === "select" && m[2] === 1));
	assert.ok(d.out.some((m) => m[0] === 2 && m[1] === "hover"));
	// an echo of a twin during a later drag does not fight the gesture
	d.out.length = 0;
	d.call("editmode", 1); // Morph
	d.call("onclick", 100, 50, 1, 0, 0);
	d.msg("ar1", 0.9); // ignored while dragging this channel
	d.call("ondrag", 100, 40, 1);
	d.call("ondrag", 100, 40, 0);
	const morph = d.out.filter((m) => m[0] === 1);
	assert.equal(morph.length, 8, "Morph moves all eight bars");
});

test("voices display: double-click sets 0.5; a press above the bars only selects", async () => {
	const d = await loadDisplay("tg_voices.ts", 288, 94);
	d.call("channel", 0);
	d.msg("fm5", 0.9);
	d.out.length = 0;
	d.call("onclick", 150, 5, 1, 0, 0);
	d.call("ondrag", 150, 60, 1);
	d.call("ondrag", 150, 60, 0);
	assert.deepEqual(
		d.out.map((m) => m[1]),
		["select", "hover"],
	);
	d.out.length = 0;
	d.call("ondblclick", 4 * 36 + 5, 60);
	assert.deepEqual(d.out, [
		[0, "fm5", 0.5],
		[1, "fm5", 0.5],
	]);
});

test("voices display: sync flash on a reset counter change, off after 80 ms; X/Y factor text", async () => {
	const d = await loadDisplay("tg_voices.ts", 288, 94);
	const s = stateFrames();
	d.buffers.st = [s];
	d.call("buffers", "st");
	d.call("channel", 0);
	d.tick(); // first read: no flash
	assert.ok(!d.out.some((m) => m[1] === "flash"));
	assert.ok(d.out.some((m) => m[0] === 3 && m[1] === "xy" && m[2] === "×1.25"));
	s[36 + 4] += 1;
	d.tick();
	assert.ok(d.out.some((m) => m[0] === 3 && m[1] === "flash" && m[2] === 5 && m[3] === 1));
	d.advance(90); // past the flash time
	d.tick();
	assert.ok(d.out.some((m) => m[0] === 3 && m[1] === "flash" && m[2] === 5 && m[3] === 0));
	d.out.length = 0;
	d.call("channel", 1);
	assert.deepEqual(d.out, [[3, "xy", "×1.00"]]);
});

test("voices display: xyinside 1 draws the factor inside and stops `xy`; 0 is v0.1 (tg B)", async () => {
	const d = await loadDisplay("tg_voices.ts", 288, 94);
	const s = stateFrames();
	d.buffers.st = [s];
	d.call("buffers", "st");
	d.call("channel", 0);
	d.call("xyinside", 1);
	d.out.length = 0;
	d.tick();
	d.call("channel", 1);
	d.tick();
	assert.ok(!d.out.some((m) => m[1] === "xy"), "no xy message while the factor is drawn inside");
	// the factor is drawn: one text more than without it (the chip at ×1.25 on the FM page)
	const texts = (on: number, chan: number): number => {
		d.call("xyinside", on);
		d.call("channel", chan);
		const mark = d.calls.length;
		d.call("paint");
		return d.calls.slice(mark).filter((c) => c === "show_text").length;
	};
	assert.equal(texts(1, 0) - texts(0, 0), 1);
	assert.equal(texts(1, 2) - texts(0, 2), 1);
	// back to 0: the factor text goes out again at the next tick
	d.call("xyinside", 0);
	d.out.length = 0;
	d.tick();
	assert.ok(d.out.some((m) => m[0] === 3 && m[1] === "xy"));
	// the chip: a rounded plate only when the factor is not 1.00 or bar 8 reaches into it
	const plates = (chan: number, bar8: number): number => {
		d.call("xyinside", 1);
		d.call("channel", chan);
		d.msg(["fm8", "fr8", "ar8", "bd8"][chan], bar8);
		const mark = d.calls.length;
		d.call("paint");
		const on = d.calls.slice(mark).filter((c) => c === "rectangle_rounded").length;
		d.call("xyinside", 0);
		const mark2 = d.calls.length;
		d.call("paint");
		return on - d.calls.slice(mark2).filter((c) => c === "rectangle_rounded").length;
	};
	assert.ok(plates(0, 0.2) > 0, "×1.25: chip");
	assert.equal(plates(3, 0.2), 0, "Band page, ×1.00, low bar 8, the line far below: no chip");
	assert.ok(plates(3, 1) > 0, "×1.00 over a tall bar 8: chip");
	// V10: Freq page at the default Read Curve: the ∅ line runs through the readout's rows: chip
	d.msg("alt", 0.504);
	assert.ok(plates(1, 0.2) > 0, "Freq page, ×1.00: the line under the readout gets the chip");
});

test("voices display: dice roll a row, each changed parameter once to gen~ and once to its object", async () => {
	const d = await loadDisplay("tg_voices.ts", 288, 94);
	d.call("channel", 1); // Freq page
	d.out.length = 0;
	d.call("dice", 0);
	const gen = d.out.filter((m) => m[0] === 0);
	const obj = d.out.filter((m) => m[0] === 1);
	assert.deepEqual(gen.map((m) => m[1]), ["fr1", "fr2", "fr3", "fr4", "fr5", "fr6", "fr7", "fr8"]);
	assert.deepEqual(obj, gen.map((m) => [1, m[1], m[2]]), "the same values, once each, after gen~'s");
	assert.ok(gen.every((m) => typeof m[2] === "number" && (m[2] as number) >= 0 && (m[2] as number) <= 1));
	assert.ok(d.out.indexOf(gen[7]) < d.out.indexOf(obj[0]), "all of gen~'s first");
	// the echo of the twins changes nothing
	d.out.length = 0;
	for (const m of obj) d.msg(String(m[1]), m[2]);
	assert.equal(d.out.length, 0);
	// Level die
	d.out.length = 0;
	d.call("dice", 1);
	assert.deepEqual(d.out.filter((m) => m[0] === 0).map((m) => m[1]), ["lvl1", "lvl2", "lvl3", "lvl4", "lvl5", "lvl6", "lvl7", "lvl8"]);
	assert.equal(d.out.filter((m) => m[0] === 1).length, 8);
	// Sync die (r4, F3): before any sync message every voice counts as Off, and a roll moves them
	d.out.length = 0;
	d.call("dice", 2);
	assert.ok(d.out.filter((m) => m[0] === 0).length > 0, "voices on Off are rolled too");
	for (const m of d.out.filter((m) => m[0] === 1)) d.msg(String(m[1]), m[2]);
	// voices 5 Off, 6 Man, the others on note values
	const cur = [9, 9, 9, 9, 20, 21, 9, 9];
	cur.forEach((v, k) => d.msg(`sync${k + 1}`, v));
	for (let i = 0; i < 20; i++) {
		d.out.length = 0;
		d.call("dice", 2);
		const g = d.out.filter((m) => m[0] === 0);
		const o = d.out.filter((m) => m[0] === 1);
		assert.ok(g.length > 0, "a roll always changes something");
		assert.deepEqual(o, g.map((m) => [1, m[1], m[2]]));
		for (const m of g) {
			assert.ok(m[1] !== "sync6", "Man stays");
			assert.ok(Number.isInteger(m[2]) && (m[2] as number) >= 0 && (m[2] as number) <= 20);
		}
		for (const m of o) d.msg(String(m[1]), m[2]); // the menus echo
	}
	assert.equal(d.out.filter((m) => m[0] === 3).length, 0, "the die stays active: no dicesync");
	// every voice on Man: `dicesync 0` once, the die rolls nothing; one voice back: `dicesync 1`
	d.out.length = 0;
	for (let k = 1; k <= 8; k++) d.msg(`sync${k}`, 21);
	assert.deepEqual(d.out, [[3, "dicesync", 0]]);
	d.out.length = 0;
	d.call("dice", 2);
	assert.equal(d.out.length, 0);
	d.msg("sync3", 4);
	assert.deepEqual(d.out, [[3, "dicesync", 1]]);
	// unknown rows do nothing
	d.out.length = 0;
	d.call("dice", 3);
	d.call("dice", -1);
	assert.equal(d.out.length, 0);
});

test("voices display: r5 Shift-click: `dice 0 1` rolls all four channels, `reset 0 1` sets all four back", async () => {
	const d = await loadDisplay("tg_voices.ts", 288, 94);
	d.call("channel", 2); // Amp page shown
	d.out.length = 0;
	d.call("dice", 0, 1);
	const gen = d.out.filter((m) => m[0] === 0);
	const obj = d.out.filter((m) => m[0] === 1);
	const want = ["fm", "fr", "ar", "bd"].flatMap((c) => [1, 2, 3, 4, 5, 6, 7, 8].map((k) => `${c}${k}`));
	assert.deepEqual(gen.map((m) => m[1]).sort(), want.slice().sort(), "32 values, each once to gen~");
	assert.deepEqual(obj, gen.map((m) => [1, m[1], m[2]]), "the same values, once each, after gen~'s");
	assert.ok(d.out.indexOf(gen[gen.length - 1]) < d.out.indexOf(obj[0]));
	assert.ok(gen.every((m) => (m[2] as number) >= 0 && (m[2] as number) <= 1));
	// the echo of the twins changes nothing
	d.out.length = 0;
	for (const m of obj) d.msg(String(m[1]), m[2]);
	assert.equal(d.out.length, 0);
	// a plain `dice 0` (and `dice 0 0`) still rolls only the shown channel
	for (const extra of [[], [0]]) {
		d.out.length = 0;
		d.call("dice", 0, ...extra);
		const g = d.out.filter((m) => m[0] === 0).map((m) => String(m[1]));
		assert.ok(g.length > 0 && g.every((n) => n.startsWith("ar")), `dice 0 ${extra.join(" ")}: the Amp channel only`);
		for (const m of d.out.filter((m) => m[0] === 1)) d.msg(String(m[1]), m[2]);
	}
	// `reset 0 1`: every channel back to 0.5, only the changed values
	d.out.length = 0;
	d.call("reset", 0, 1);
	const r = d.out.filter((m) => m[0] === 0);
	assert.ok(r.length > 8 && r.every((m) => m[2] === 0.5), "values of several channels to 0.5");
	for (const m of d.out.filter((m) => m[0] === 1)) d.msg(String(m[1]), m[2]);
	d.out.length = 0;
	d.call("reset", 0, 1);
	assert.equal(d.out.length, 0, "at the defaults nothing changes");
});

test("voices display: reset sets a row to its defaults, each changed parameter once to gen~ and once to its object", async () => {
	const d = await loadDisplay("tg_voices.ts", 288, 94);
	d.call("channel", 2); // Amp page
	// at the defaults a reset changes nothing
	d.out.length = 0;
	for (const r of [0, 1, 2]) d.call("reset", r);
	assert.equal(d.out.length, 0);
	// Value row: only the selected channel, only the changed voices
	d.msg("ar2", 0.9);
	d.msg("ar7", 0.1);
	d.msg("fm3", 0.8);
	d.out.length = 0;
	d.call("reset", 0);
	const gen = d.out.filter((m) => m[0] === 0);
	const obj = d.out.filter((m) => m[0] === 1);
	assert.deepEqual(gen, [[0, "ar2", 0.5], [0, "ar7", 0.5]]);
	assert.deepEqual(obj, [[1, "ar2", 0.5], [1, "ar7", 0.5]], "the same values, after gen~'s");
	assert.ok(d.out.indexOf(gen[1]) < d.out.indexOf(obj[0]));
	// Level row
	d.msg("lvl4", 0.3);
	d.out.length = 0;
	d.call("reset", 1);
	assert.deepEqual(d.out, [[0, "lvl4", 1], [1, "lvl4", 1]]);
	// Sync row: every voice to Off (20), Man (21) included
	[9, 20, 21, 3, 20, 20, 20, 20].forEach((v, k) => d.msg(`sync${k + 1}`, v));
	d.out.length = 0;
	d.call("reset", 2);
	assert.deepEqual(d.out.filter((m) => m[0] === 0), [[0, "sync1", 20], [0, "sync3", 20], [0, "sync4", 20]]);
	assert.equal(d.out.filter((m) => m[0] === 1).length, 3);
	// after a reset (every voice Off) the Sync die rolls them (r4, F3; before r4 it was inert)
	for (const m of d.out.filter((m) => m[0] === 1)) d.msg(String(m[1]), m[2]);
	d.out.length = 0;
	d.call("dice", 2);
	assert.ok(d.out.filter((m) => m[0] === 0).length > 0);
	// unknown rows do nothing
	d.out.length = 0;
	d.call("reset", 3);
	d.call("reset", -1);
	assert.equal(d.out.length, 0);
});

test("scope display: r3 L/R view: the switch toggles view 0 <-> 2, the trace reads the L/R ring, tg B has no switch", async () => {
	const d = await loadDisplay("tg_scope.ts", 160, 157);
	const s = stateFrames();
	s.push(100); // frame 48: the L/R ring's write index
	const l: number[] = [];
	const r: number[] = [];
	for (let i = 0; i < 2048; i++) {
		l.push(Math.sin(i / 7) * 0.8);
		r.push(Math.cos(i / 7) * 0.8);
	}
	d.buffers.st = [s];
	d.buffers.sc = [new Array(2048).fill(0), new Array(2048).fill(0), l, r];
	d.call("buffers", "st", "sc");
	// without `lrswitch 1` (tg B, tg D) a click at the switch's place does nothing
	d.out.length = 0;
	d.call("onclick", 145, 150);
	assert.ok(!d.out.some((m) => m[1] === "view"), "no view change without lrswitch");
	d.call("lrswitch", 1);
	d.out.length = 0;
	d.call("onclick", 145, 150);
	assert.deepEqual(d.out.filter((m) => m[1] === "view"), [[1, "view", 2]], "the switch: Scope L/R");
	d.tick();
	d.calls.length = 0;
	d.call("paint");
	const lines = d.calls.filter((c) => c === "line_to").length;
	assert.ok(lines > 400, `the L/R trace: ${lines} segments (480 frames)`);
	d.out.length = 0;
	d.call("onclick", 145, 150);
	assert.deepEqual(d.out.filter((m) => m[1] === "view"), [[1, "view", 0]], "back to freq / amp");
	d.tick();
	d.calls.length = 0;
	d.call("paint");
	assert.ok(d.calls.filter((c) => c === "line_to").length < lines / 4, "freq / amp: dots, no trace");
	// recall from the Display View tab, no echo
	d.out.length = 0;
	d.call("view", 2);
	assert.equal(d.out.filter((m) => m[1] === "view").length, 0);
	// the NET view has no switch
	d.call("view", 1);
	d.out.length = 0;
	d.call("onclick", 145, 150);
	assert.ok(!d.out.some((m) => m[1] === "view" && m[2] === 2), "no switch in the NET view");
});

test("scope display: views, pad, Center, node select, footer, ring", async () => {
	const d = await loadDisplay("tg_scope.ts", 160, 157);
	const s = stateFrames();
	const f: number[] = [];
	const a: number[] = [];
	for (let i = 0; i < 2048; i++) {
		f.push(Math.sin(i / 50));
		a.push(Math.cos(i / 31));
	}
	d.buffers.st = [s];
	d.buffers.sc = [f, a];
	d.call("buffers", "st", "sc");
	d.tick();
	d.call("paint");
	const fills = d.calls.filter((c) => c === "fill").length;
	const rects = d.calls.filter((c) => c === "rectangle").length;
	assert.ok(fills >= 3 && fills <= 20, `dots drawn in buckets (${fills} fills)`);
	assert.ok(rects >= 300 && rects <= 330, `640 ring frames, every other row drawn: 320 squares (${rects})`);
	// pad: drag in the square writes macx / macy, double-click centres
	d.out.length = 0;
	d.call("onclick", 15, 145.9);
	d.call("ondrag", 145, 16, 1);
	d.call("ondrag", 145, 16, 0);
	assert.deepEqual(d.out.slice(0, 2), [
		[0, "macx", 0],
		[0, "macy", 0.00054],
	]);
	assert.deepEqual(d.out.slice(2), [
		[0, "macx", 0.7],
		[0, "macy", 0.7],
	]);
	d.out.length = 0;
	d.call("ondblclick", 80, 80);
	assert.deepEqual(d.out, [
		[0, "macx", 0.35355],
		[0, "macy", 0.35355],
	]);
	d.call("onclick", 60, 60);
	d.out.length = 0;
	d.call("onclick", 130, 8); // Center
	assert.equal(d.out.length, 2);
	// echo of the dials does not move the crosshair while dragging; view switch goes out
	d.out.length = 0;
	d.call("onclick", 50, 8);
	assert.deepEqual(d.out, [[1, "view", 1]]);
	d.call("paint");
	// network: click a node selects, hover a node goes out
	d.out.length = 0;
	d.call("onidle", 80 + Math.cos((-50 * Math.PI) / 180) * 54, 82 + Math.sin((-50 * Math.PI) / 180) * 54);
	assert.deepEqual(d.out, [[2, "hover", 1]]);
	d.call("onclick", 80 + Math.cos((-10 * Math.PI) / 180) * 54, 82 + Math.sin((-10 * Math.PI) / 180) * 54);
	assert.deepEqual(d.out[1], [2, "select", 2]);
	d.call("paint");
	// a view message from the shell (recall) does not echo
	d.out.length = 0;
	d.call("view", 0);
	d.msg("macx", 0.1);
	d.msg("lvl2", 0.5);
	d.call("select", 3);
	d.call("paint");
	assert.deepEqual(d.out, []);
});

// ---- redraw gating and drawing cost (Live test 2026-12-01, §2.6) ------------------------------------

function count(calls: string[], from: number, names: string[]): number {
	return calls.slice(from).filter((c) => names.includes(c)).length;
}

test("voices display: a static state redraws nothing after the first frame; a moving one once per tick, batched", async () => {
	const d = await loadDisplay("tg_voices.ts", 288, 94);
	const s = stateFrames();
	d.buffers.st = [s];
	d.call("buffers", "st");
	d.tick();
	let mark = d.calls.length;
	for (let i = 0; i < 10; i++) d.tick();
	assert.equal(count(d.calls, mark, ["redraw"]), 0, "static state: no redraw");
	// the ring index and BPM change while nothing the display shows does: still no redraw
	s[44] = (s[44] + 8) % 2048;
	s[46] = 121;
	d.tick();
	assert.equal(count(d.calls, mark, ["redraw"]), 0, "invisible changes: no redraw");
	// a burst of parameter messages is coalesced into one redraw at the next tick
	for (let k = 1; k <= 8; k++) d.msg(`fm${k}`, 0.1 * k);
	assert.equal(count(d.calls, mark, ["redraw"]), 0);
	d.tick();
	assert.equal(count(d.calls, mark, ["redraw"]), 1, "one redraw for eight messages");
	// another page's values do not redraw
	mark = d.calls.length;
	d.msg("bd3", 0.9);
	d.tick();
	assert.equal(count(d.calls, mark, ["redraw"]), 0);
	// moving: the oscillators change every tick (20 ticks per second); engine-driven redraws at 10 fps
	mark = d.calls.length;
	for (let i = 1; i <= 10; i++) {
		for (let v = 0; v < 8; v++) s[v] = Math.sin(i + v);
		d.advance(50);
		d.tick();
	}
	assert.equal(count(d.calls, mark, ["redraw"]), 5, "moving: 10 fps on a 20-per-second tick");
	d.call("fps", 20);
	mark = d.calls.length;
	for (let i = 11; i <= 20; i++) {
		for (let v = 0; v < 8; v++) s[v] = Math.sin(i + v);
		d.advance(50);
		d.tick();
	}
	assert.equal(count(d.calls, mark, ["redraw"]), 10, "fps 20: one redraw per tick");
	d.call("fps", 10);
	// an edit repaints at once, whatever the gate
	mark = d.calls.length;
	d.call("onclick", 100, 50, 1, 0, 0);
	d.call("ondrag", 100, 40, 1);
	d.call("ondrag", 100, 40, 0);
	assert.ok(count(d.calls, mark, ["redraw"]) >= 2, "edits redraw at once");
	// one paint: batched (was about 90 fills and strokes)
	mark = d.calls.length;
	d.call("hover", 3);
	d.call("paint");
	const ops = count(d.calls, mark, ["fill", "stroke"]);
	assert.ok(ops <= 30, `fills + strokes per paint: ${ops}`);
});

test("scope display: a static network redraws nothing; a moving one once per tick, at most 12 dot fills", async () => {
	const d = await loadDisplay("tg_scope.ts", 160, 157);
	const s = stateFrames();
	const f = new Array<number>(2048).fill(0.2);
	const a = new Array<number>(2048).fill(-0.3);
	d.buffers.st = [s];
	d.buffers.sc = [f, a];
	d.call("buffers", "st", "sc");
	d.tick();
	let mark = d.calls.length;
	// static: the engine runs (the write index moves) but every voice sits on its point
	for (let i = 0; i < 10; i++) {
		s[44] = (s[44] + 8 * 13) % 2048;
		d.tick();
	}
	assert.equal(count(d.calls, mark, ["redraw"]), 0, "static network: no redraw");
	// Run off: nothing moves at all
	for (let i = 0; i < 5; i++) d.tick();
	assert.equal(count(d.calls, mark, ["redraw"]), 0);
	// moving figures: one redraw per tick
	mark = d.calls.length;
	for (let i = 0; i < 10; i++) {
		for (let j = 0; j < 2048; j++) {
			f[j] = Math.sin(j / 40 + i);
			a[j] = Math.cos(j / 23 + i);
		}
		s[44] = (s[44] + 8 * 13) % 2048;
		d.tick();
	}
	assert.equal(count(d.calls, mark, ["redraw"]), 10);
	mark = d.calls.length;
	d.call("hover", 2);
	d.tick();
	d.call("paint");
	const fills = count(d.calls, mark, ["fill"]);
	const rects = count(d.calls, mark, ["rectangle"]);
	assert.ok(fills <= 12 + 4, `fills per paint: ${fills}`);
	assert.ok(rects <= 320 + 4, `squares per paint: ${rects}`);
	assert.equal(d.interval(), 67, "15 fps by default");
	d.call("fps", 10);
	assert.equal(d.interval(), 100);
	// the network view does not read the ring and redraws only when reads or slots move
	d.call("view", 1);
	mark = d.calls.length;
	for (let i = 0; i < 5; i++) {
		s[44] = (s[44] + 8) % 2048;
		d.tick();
	}
	assert.equal(count(d.calls, mark, ["redraw"]), 0);
	s[16] += 0.5;
	d.tick();
	assert.equal(count(d.calls, mark, ["redraw"]), 1);
	// persist rounds to whole ring rows of 8
	d.call("view", 0);
	d.call("persist", 100);
	d.tick();
	mark = d.calls.length;
	d.call("paint");
	assert.ok(count(d.calls, mark, ["rectangle"]) <= 56 + 4); // 104 frames, every other row
});
