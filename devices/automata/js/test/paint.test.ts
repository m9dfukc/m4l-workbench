// The painters' pure data, and every painter bundle (built as tools/js-build.mjs builds it, ES5) run in a Node
// vm with a mock box / mgraphics: no runtime errors, only mgraphics methods that exist, the right texts.
// It does not judge the look (that is the Live test).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { build } from "esbuild";
import { colorOf, dirCells, firstNumber, fitText, formatValue, lcdPalette, normOf, noteName, offText, survText, settingsEntry, sliderRects, themePalette } from "../src/paint_model.ts";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "..", "src");
const root = join(here, "..", "..", "..", "..");

test("value texts", () => {
	assert.equal(noteName(36), "C1");
	assert.equal(noteName(60), "C3");
	assert.equal(noteName(13), "C#-1");
	assert.equal(formatValue(36, 8, "", null), "C1");
	assert.equal(formatValue(8, 3, "", null), "8.00 Hz");
	assert.equal(formatValue(128, 3, "", null), "128 Hz");
	assert.equal(formatValue(100, 5, "", null), "100 %");
	assert.equal(formatValue(2.5, 5, "", null), "2.5 %");
	assert.equal(formatValue(0, 4, "", null), "0.0 dB");
	assert.equal(formatValue(-0.01, 4, "", null), "0.0 dB");
	assert.equal(formatValue(-70, 4, "", null), "-inf dB");
	assert.equal(formatValue(8, 9, "%d gen", null), "8 gen");
	assert.equal(formatValue(17.4, 0, "", null), "17");
	assert.equal(formatValue(12, 0, "", ["a", "b"]), "b");
	assert.equal(formatValue(NaN, 0, "", null), "");
});
test("Off at the lowest Age and Expo only", () => {
	assert.equal(offText("Age", 1), "Off");
	assert.equal(offText("Age", 2), "");
	assert.equal(offText("Expo", 0), "Off");
	assert.equal(offText("Expo", 1), "");
	assert.equal(offText("Drive", 0), "");
});
test("Survival: whole at its holds, one decimal between", () => {
	assert.deepEqual([5, 5.1, 5.15, 5.5, 5.88, 5.95, 6.1, 7.31, 8].map(survText), ["5", "5", "5.2", "5.5", "5.9", "6", "6", "7.3", "8"]);
});
test("direction glyph: clockwise from the top left, one chosen cell, the centre an outline", () => {
	const at = (k: number) => dirCells(k).filter((c) => c[2] === 1).map((c) => [(c[0] - 12) / 10, (c[1] - 16) / 10]);
	const want = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
	for (let k = 0; k < 8; k++) assert.deepEqual(at(k), [want[k]]);
	assert.deepEqual(at(99), [want[7]]);
	assert.equal(dirCells(0).filter((c) => c[2] === 2).length, 1);
});
test("sliders glyph: three lines, three knobs, inside 24 x 18, at the drawing's place", () => {
	const r = sliderRects(24, 18);
	assert.equal(r.length, 6);
	assert.deepEqual(r[0], [8, 5, 9, 1]);
	for (const [x, y, w, h] of r) assert.ok(x >= 0 && y >= 0 && x + w <= 24 && y + h <= 18);
});
test("helpers", () => {
	assert.equal(normOf(5, 0, 10, 1), 0.5);
	assert.ok(Math.abs(normOf(0.25 + 127.75 * Math.pow(0.5, 4.5), 0.25, 128, 4.5) - 0.5) < 1e-9);
	assert.ok(Number.isNaN(firstNumber(null)) && firstNumber([3]) === 3);
	assert.equal(fitText("abcdef", 3, (t) => t.length), "ab.");
	assert.deepEqual(settingsEntry("# Picture"), ["head", "Picture"]);
	assert.deepEqual(settingsEntry("~ Palette"), ["word", "Palette"]);
	assert.deepEqual(settingsEntry("> Keep Now"), ["button", "Keep Now"]);
	assert.deepEqual(settingsEntry("Keep State"), ["check", "Keep State"]);
	assert.equal(colorOf([1, 2]), null);
	assert.equal(themePalette(() => [0.1, 0.1, 0.1, 1]).dark, false);
	assert.equal(themePalette(null).dark, true);
	// a light surface or a dark value colour is not taken
	assert.deepEqual(lcdPalette(() => [0.9, 0.9, 0.9, 1]).bg, lcdPalette(null).bg);
	assert.deepEqual(lcdPalette(() => [0.1, 0.1, 0.1, 1]).value, lcdPalette(null).value);
});

const METHODS = (() => {
	const dts = readFileSync(join(root, "node_modules", "@types", "maxmsp", "index.d.ts"), "utf8");
	const start = dts.indexOf("declare class MGraphics {");
	return new Set([...dts.slice(start, dts.indexOf("\n}", start)).matchAll(/^\s{4}([a-z_]+)\(/gm)].map((m) => m[1]));
})();
const bundles = new Map<string, string>();
async function bundle(entry: string): Promise<string> {
	if (!bundles.has(entry)) {
		const r = await build({ entryPoints: [join(src, entry)], bundle: true, format: "cjs", platform: "neutral", target: "es5", treeShaking: false, write: false, logLevel: "silent" });
		bundles.set(entry, r.outputFiles[0].text.replace(/^"use strict";\n/m, ""));
	}
	return bundles.get(entry)!;
}
interface Out { calls: string[]; texts: string[]; rgba: number[][] }
async function run(entry: string, size: [number, number], attrs: Record<string, unknown>, value: unknown, cls = "live.text", dark = true, getcolor = true): Promise<Out> {
	const o: Out = { calls: [], texts: [], rgba: [] };
	const g = new Proxy({ size } as Record<string, unknown>, {
		get(t, k: string) {
			if (k in t) return t[k];
			if (!METHODS.has(k)) throw new Error(`mgraphics.${k} does not exist`);
			return (...a: unknown[]) => {
				for (const x of a) if (typeof x === "number" && !Number.isFinite(x)) throw new Error(`mgraphics.${k}: not a finite number`);
				o.calls.push(k);
				if (k === "show_text") o.texts.push(String(a[0]));
				if (k === "set_source_rgba") o.rgba.push(a as number[]);
				return k === "text_measure" ? [String(a[0]).length * 5, 10] : undefined;
			};
		},
	});
	const max = getcolor ? { getcolor: (id: string) => (id === "live_control_fg" ? (dark ? [0.8, 0.8, 0.8, 1] : [0.1, 0.1, 0.1, 1]) : null) } : {};
	const box = { maxclass: cls, getattr: (n: string) => (n in attrs ? attrs[n] : null), setattr() {}, getvalueof: () => value };
	const ctx = vm.createContext({ box, mgraphics: g, max, post() {}, error() {} });
	vm.runInContext(await bundle(entry), ctx);
	vm.runInContext("paint()", ctx);
	return o;
}
const P = (short: string, type: number, range: unknown[], extra: Record<string, unknown> = {}) => ({ _parameter_shortname: short, _parameter_type: type, _parameter_range: range, ...extra });

test("the painters are these nine files", () => {
	assert.deepEqual(readdirSync(src).filter((f) => f.startsWith("automata_paint_")).sort(),
		["dial", "dir", "glyph", "jack", "row", "settings", "tab", "tool", "word"].map((n) => `automata_paint_${n}.ts`));
});
test("every painter in both themes, inactive, without getcolor, with garbage", async () => {
	const cases: [string, [number, number], Record<string, unknown>, unknown, string][] = [
		["automata_paint_dial.ts", [52, 48], P("Pitch", 1, [12, 96], { _parameter_unitstyle: 8 }), 36, "live.dial"],
		["automata_paint_dir.ts", [52, 48], P("Dir", 2, ["NW", "N", "NE", "E", "SE", "S", "SW", "W"]), 3, "live.dial"],
		["automata_paint_tab.ts", [52, 15], P("Sync", 2, ["Sync", "Free"]), 1, "live.tab"],
		["automata_paint_row.ts", [52, 15], P("X", 1, [0, 159], { _parameter_unitstyle: 0, hasfocus: 1 }), 72, "live.numbox"],
		["automata_paint_row.ts", [52, 15], P("Pattern", 2, ["Grid", "Grid Even", "Lines", "Lines Even"]), 3, "live.numbox"],
		["automata_paint_jack.ts", [12, 15], P("Reseed In", 0, [0, 1]), 0.9, "live.numbox"],
		["automata_paint_tool.ts", [52, 15], P("Tool", 2, ["Win", "Draw"]), 1, "live.tab"],
		["automata_paint_word.ts", [52, 15], { text: "Hold" }, 1, "live.text"],
		["automata_paint_glyph.ts", [24, 18], { text: "Settings" }, 1, "live.text"],
		["automata_paint_settings.ts", [153, 15], P("Palette", 2, ["Black", "White", "Blue"]), 0, "live.tab"],
		["automata_paint_settings.ts", [100, 15], { text: "Keep State" }, 1, "live.text"],
		["automata_paint_settings.ts", [204, 17], { text: "# Picture" }, 0, "live.text"],
	];
	for (const [entry, size, attrs, value, cls] of cases) {
		for (const dark of [true, false]) assert.ok((await run(entry, size, attrs, value, cls, dark)).calls.length > 2, entry);
		await run(entry, size, { ...attrs, active: 0 }, value, cls, true, false);
		await run(entry, size, {}, "garbage", cls);
	}
});
test("dial: name, value, Off", async () => {
	assert.deepEqual((await run("automata_paint_dial.ts", [52, 48], P("Age", 1, [1, 32], { _parameter_unitstyle: 9, _parameter_units: "%d gen" }), 1)).texts, ["Age", "Off"]);
	assert.deepEqual((await run("automata_paint_dial.ts", [52, 48], P("Expo", 1, [0, 16], { _parameter_unitstyle: 0 }), 4)).texts, ["Expo", "4"]);
	assert.deepEqual((await run("automata_paint_dial.ts", [52, 48], P("Rate", 2, ["1/1", "1/2D"]), 1)).texts, ["Rate", "1/2D"]);
	// Pump: the arc grows from the middle, so at 0 there is no arc beyond the track and the hand
	const pump = async (v: number) => (await run("automata_paint_dial.ts", [52, 48], P("Pump", 0, [-100, 100], { _parameter_unitstyle: 5 }), v)).calls.filter((c) => c === "arc").length;
	assert.deepEqual([await pump(0), await pump(-40), await pump(70)], [1, 2, 2]);
	assert.deepEqual((await run("automata_paint_dial.ts", [52, 48], P("Pump", 0, [-100, 100], { _parameter_unitstyle: 5 }), -40)).texts, ["Pump", "-40 %"]);
});
test("direction: name only; row: name and value, a line only while selected", async () => {
	assert.deepEqual((await run("automata_paint_dir.ts", [52, 48], P("Dir", 2, ["NW", "N"]), 1)).texts, ["Dir"]);
	const a = await run("automata_paint_row.ts", [52, 15], P("Seed", 0, [1, 999], { _parameter_unitstyle: 0 }), 17.2);
	assert.deepEqual(a.texts, ["Seed", "17"]);
	assert.ok(!a.calls.includes("rectangle"));
});
test("pattern: the item alone; tool: two words in two tones; glyph: inverted while open", async () => {
	assert.deepEqual((await run("automata_paint_row.ts", [52, 15], P("Pattern", 2, ["Grid", "Grid Even", "Lines", "Lines Even"]), 1)).texts, ["Grid Even"]);
	const t = await run("automata_paint_tool.ts", [52, 15], P("Tool", 2, ["Win", "Draw"]), 1, "live.tab");
	assert.deepEqual(t.texts, ["Win", "Draw"]);
	assert.notDeepEqual(t.rgba[0], t.rgba[1]);
	assert.ok((await run("automata_paint_glyph.ts", [24, 18], { text: "Close" }, 0)).calls.includes("rectangle_rounded"));
	assert.ok(!(await run("automata_paint_glyph.ts", [24, 18], { text: "Settings" }, 0)).calls.includes("rectangle_rounded"));
});
test("trigger input: filled only while on", async () => {
	assert.ok(!(await run("automata_paint_jack.ts", [12, 15], P("Hold In", 0, [0, 1]), 0.2)).calls.includes("fill"));
	assert.ok((await run("automata_paint_jack.ts", [12, 15], P("Hold In", 0, [0, 1]), 0.7)).calls.includes("fill"));
});
test("word: a chip only when on and active", async () => {
	assert.ok((await run("automata_paint_word.ts", [52, 15], { text: "Hold" }, 1)).calls.includes("rectangle_rounded"));
	assert.ok(!(await run("automata_paint_word.ts", [52, 15], { text: "Hold" }, 0)).calls.includes("rectangle_rounded"));
	assert.ok(!(await run("automata_paint_word.ts", [52, 15], { text: "Step", active: 0 }, 1)).calls.includes("rectangle_rounded"));
});
test("settings: a check mark for switches only, the chosen word in the value colour", async () => {
	const on = await run("automata_paint_settings.ts", [100, 15], { text: "Keep State" }, 1);
	const off = await run("automata_paint_settings.ts", [100, 15], { text: "Keep State" }, 0);
	assert.equal(on.calls.filter((c) => c === "rectangle").length, off.calls.filter((c) => c === "rectangle").length + 1);
	assert.deepEqual((await run("automata_paint_settings.ts", [84, 15], { text: "> Keep Now" }, 0)).texts, ["Keep Now"]);
	const words = await run("automata_paint_settings.ts", [153, 15], P("Palette", 2, ["Black", "White", "Blue"]), 1, "live.tab");
	assert.deepEqual(words.rgba.map((c) => Math.round(c[0] * 255)), [0x8e, 0xff, 0x8e]);
});
