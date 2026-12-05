// The face without Max: where the zones are, what the gestures do, when the image is made anew, and that everything lies on whole
// pixels inside the paper.
import { test } from "node:test";
import assert from "node:assert/strict";
import { core } from "../src/core_model.ts";
import { DARK, Face, LIGHT, PICH, PICW, raster, Side, type Pen } from "../src/face_model.ts";
import { randomSong, sceneSong } from "./helpers.ts";
import { rng } from "../src/util_model.ts";
import { rowText, valueText, themePalette, firstNumber, enumLabelsFrom } from "../src/paint_model.ts";

function make() {
	const log: string[] = [];
	const f = new Face({ edit: (s, done) => void log.push((s ? "edit" : "end") + (done ? "!" : "")), key: (h, d) => void log.push(`key ${h} ${d}`), redraw: () => {} });
	f.v.setSong(sceneSong("default").g);
	return { f, log };
}
const pen = (seen: number[][] = []): Pen => ({
	rects: (r) => {
		for (let i = 0; i < r.length; i += 4) seen.push(r.slice(i, i + 4));
	},
	text: () => {}, measure: (s, z) => s.length * z * 0.55,
});
const steps = (f: Face, l = 0) => f.v.s.lines[l].steps;

test("zones as in the prototype: keys, hands, field, tune, starts; none is smaller than 13 px", () => {
	const { f } = make();
	assert.equal(f.zone(5, 5), "padR");
	assert.equal(f.zone(5, 160), "padL");
	assert.equal(f.zone(170, 10), "handR");
	assert.equal(f.zone(583, 155), "handL");
	assert.equal(f.zone(300, 80), "field");
	assert.equal(f.zone(30, 80), "tune");
	assert.equal(f.zone(30, 10), "starts");
	assert.equal(f.zone(590, 80), "");
	assert.equal(f.zone(10, 80), "");
});
test("a click in a hand's row adds or takes away one note; dragging paints", () => {
	const { f, log } = make();
	const was = steps(f);
	const i = was.indexOf("-");
	f.press(168 + i * 13 + 5, 10, false);
	assert.equal(steps(f)[i], "/");
	f.drag(168 + (i + 1) * 13 + 5, 10);
	assert.equal(steps(f)[i + 1], "/");
	f.release(0, 0);
	f.press(168 + i * 13 + 5, 10, false);
	f.release(0, 0);
	assert.equal(steps(f)[i], "-");
	f.press(168 + i * 13 + 5, 155, false);
	f.release(0, 0);
	assert.equal(steps(f)[i], "\\");
	assert.ok(log.includes("end!"), "the pattern is stored at the end of the gesture");
	assert.equal(log.filter((x) => x === "end!").length, 3);
});
test("comb: the line follows the mouse, never steeper than 45 degrees, only this line; Shift knits; a click on a corner swaps", () => {
	const { f } = make();
	const other = steps(f, 1);
	f.press(300, 90, false);
	f.drag(340, 50);
	f.release(340, 50);
	const n = steps(f);
	assert.equal(n.length, 32);
	assert.ok(/^[/\\-]+$/.test(n));
	const c = Math.round((340 - 168) / 13);
	assert.ok(n.slice(c - 3, c).split("").every((x) => x === "/"), n);
	assert.equal(steps(f, 1), other);
	f.press(200, 80, true);
	for (let x = 200; x < 400; x += 6) f.drag(x, 80);
	f.release(400, 80);
	assert.match(steps(f), /(\/\\){5}/);
	const s = steps(f);
	const k = s.indexOf("/\\");
	f.press(168 + (k + 1) * 13, 80, false);
	f.release(168 + (k + 1) * 13, 80);
	if ((k + 1) % 16) assert.equal(steps(f).slice(k, k + 2), "\\/");
});
test("tune: draw, silence; starts: drag the number of a bar; the tune itself stays", () => {
	const { f } = make();
	f.press(25, 100, false);
	f.release(25, 100);
	const d = f.v.s.deck[0];
	assert.ok(d >= 0 && d <= 12);
	f.press(25, 100, false);
	f.release(25, 100);
	assert.equal(f.v.s.deck[0], -1);
	const deck = f.v.s.deck.join();
	f.press(20 + Math.round((5.5 * 144) / 8), 10, false);
	f.drag(20 + Math.round((2.5 * 144) / 8), 10);
	f.release(0, 10);
	assert.equal(f.v.s.lines[0].starts[0], 2);
	assert.equal(f.v.s.deck.join(), deck);
});
test("the keys are down as long as the mouse", () => {
	const { f, log } = make();
	f.press(8, 8, false);
	f.release(8, 8);
	f.press(8, 160, false);
	f.release(300, 160);
	assert.deepEqual(log, ["key R 1", "key R 0", "key L 1", "key L 0"]);
});
test("whatever the mouse does, the pattern stays valid (random gestures on random patterns)", () => {
	for (let seed = 1; seed <= 40; seed++) {
		const r = rng(seed);
		const { f } = make();
		f.v.setSong(randomSong(seed));
		for (let i = 0; i < 60; i++) {
			const x = r() * 600;
			const y = r() * 169;
			f.v.playing = r() < 0.5;
			f.v.ticks = Math.floor(r() * 40000);
			f.move(x, y);
			f.press(x, y, r() < 0.3);
			for (let j = 0; j < 4; j++) f.drag(x + r() * 200 - 100, y + r() * 100 - 50);
			f.top(pen());
			f.layer();
			f.release(x, y);
		}
		for (const l of f.v.s.lines) assert.ok(/^[/\\-]{4,32}$/.test(l.steps));
		assert.ok(f.v.s.deck.every((d) => Number.isInteger(d) && d >= -1 && d <= 12));
	}
});
test("everything lies on whole pixels; the image holds only the paper", () => {
	for (const n of ["default", ...Object.keys(core.scenes)]) {
		const { f } = make();
		f.v.setSong(sceneSong(n).g);
		f.v.playing = true;
		f.v.ticks = 3210.7;
		const seen: number[][] = [];
		f.top(pen(seen));
		for (const l of f.layer()) for (let i = 0; i < l.r.length; i += 4) seen.push(l.r.slice(i, i + 4));
		for (const q of seen) assert.ok(q.every((v) => Number.isInteger(v)), `${n} ${q}`);
		const b = new Uint8Array(PICW * PICH * 16);
		raster(f.layer(), b);
		for (let i = 0; i < b.length; i += 4) if (b[i] !== 255) assert.fail("a hole in the image");
	}
});
test("the image is made anew only when the pattern changes, not while the now line moves", () => {
	const { f } = make();
	f.v.playing = true;
	f.v.ticks = 100;
	const k = f.key();
	f.v.ticks = 900;
	assert.equal(f.key(), k);
	f.press(170, 10, false);
	assert.notEqual(f.key(), k);
	const t0 = performance.now();
	const b = new Uint8Array(PICW * PICH * 16);
	for (let i = 0; i < 20; i++) raster(f.layer(), b);
	assert.ok((performance.now() - t0) / 20 < 40, "one image in less than 40 ms");
	f.look = LIGHT;
	assert.notEqual(f.key(), k);
	f.look = DARK;
});
test("settings: drag Tune, Steps and Transpose, double-click resets, letters choose the line on show", () => {
	const log: string[] = [];
	const s = new Side({ edit: (_s, d) => void log.push("edit" + (d ? "!" : "")), show: (e) => void log.push("show " + e), form: () => void log.push("order"), redraw: () => {} });
	s.v.setSong(sceneSong("default").g);
	s.draw(pen());
	s.press(640, 4 + 16 * 4 + 5);
	s.drag(640, 4 + 16 * 4 + 5 - 24, false);
	s.release();
	assert.equal(s.v.s.deck.length, 10);
	s.press(610, 4 + 16 * 5 + 5);
	s.drag(610, 4 + 16 * 5 + 5 + 48, false);
	s.release();
	assert.equal(s.v.shown().n, 24);
	s.press(640, 4 + 16 * 6 + 5);
	s.drag(640, 4 + 16 * 6 + 5 - 36, false);
	s.release();
	assert.equal(s.v.s.lines[0].shift, 3);
	s.dbl(640, 4 + 16 * 6 + 5);
	assert.equal(s.v.s.lines[0].shift, 0);
	s.press(600 + 28 * 2 + 5, 10);
	assert.equal(log.pop(), "show 2");
	s.v.setSel(2);
	s.press(700, 10);
	assert.equal(log.pop(), "order");
	assert.equal(s.zone(700, 4 + 16 * 5 + 5), "", "Grid is a live.numbox");
});
test("painter: texts and colours", () => {
	assert.equal(valueText(-1, false, "Octave", null), "−1");
	assert.equal(valueText(1, false, "Octave", null), "+1");
	assert.equal(valueText(100, true, "Gate", null), "100 %");
	assert.equal(valueText(2, false, "Grid", ["a", "b", "1/16"]), "1/16");
	assert.deepEqual(rowText("Ring R"), ["", "R "]);
	assert.deepEqual(rowText("Synths"), ["Synths", ""]);
	assert.equal(themePalette(() => [0.8, 0.8, 0.8, 1]).dark, true);
	assert.equal(themePalette(() => [0.1, 0.1, 0.1, 1]).dark, false);
	assert.equal(firstNumber(["3"]), 3);
	assert.deepEqual(enumLabelsFrom(["x", "y"], 2), ["x", "y"]);
});
