// Unit tests of tg C "Chord"'s display laws (js/src/chord_model.ts; docs/variant-c.md): the ratio steps
// against gen/tg_c.genexpr, the inverse read curve and the default chain, note names, the note row,
// the zone lines and the footer.
import assert from "node:assert/strict";
import { test } from "node:test";

import * as C from "../src/chord_model.ts";
import * as E from "../src/engine_model.ts";

const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test("ratio steps: 16 equal steps of the FM channel, the table of tg_c.genexpr", () => {
	assert.equal(C.RATIOS.length, 16);
	assert.deepEqual(C.RATIOS.map((r) => Math.round(r * 1000) / 1000), [0.125, 0.25, 0.333, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 12, 16]);
	assert.equal(C.RATIOS[C.RATIO_ONE], 1);
	// gen: clamp(floor(v m 16), 0, 15)
	assert.equal(C.ratioIndex(0), 0);
	assert.equal(C.ratioIndex(1), 15);
	assert.equal(C.ratioIndex(0.2499), 3);
	assert.equal(C.ratioIndex(0.25), 4);
	assert.equal(C.ratioIndex(0.5), 8); // A's default 0.5 would be x4
	assert.equal(C.ratioIndex(0.6, 1.49), 14);
	assert.equal(C.ratioIndex(-1), 0);
	assert.equal(C.ratioIndex(Number.NaN), 0);
	for (let k = 0; k < 16; k++) {
		assert.equal(C.ratioIndex(C.ratioValue(k)), k);
		near(C.snapRatio(C.ratioValue(k) + 0.02), C.ratioValue(k));
	}
	near(C.ratioValue(C.RATIO_ONE), 0.28125); // the default bar value (x1)
	assert.equal(C.ratioOf(C.ratioValue(5)), 1.5);
});

test("ratio text", () => {
	assert.equal(C.ratioText(1), "×1");
	assert.equal(C.ratioText(1.5), "×1.5");
	assert.equal(C.ratioText(16), "×16");
	assert.equal(C.ratioText(0.5), "÷2");
	assert.equal(C.ratioText(1 / 3), "÷3");
	assert.equal(C.ratioText(0.125), "÷8");
	assert.equal(C.ratioText(0), "");
});

test("inverse read curve: 8 corr(x, alt) hits every slot; the default chain", () => {
	for (const alt of [0, 0.3, 0.504, 1]) {
		for (let p = 0; p <= 8; p += 0.5) near(E.freqRead(C.inverseRead(p, alt), 1, alt), p, 1e-9);
	}
	near(C.inverseRead(0), 0);
	near(C.inverseRead(8), 1);
	const ch = C.chainFreqReads();
	assert.equal(ch.length, 8);
	near(ch[0], 1); // node 1: the empty slot
	near(E.freqRead(ch[0], 1, C.ALT_DEFAULT), 8);
	for (let k = 2; k <= 8; k++) near(E.freqRead(ch[k - 1], 1, C.ALT_DEFAULT), k - 2, 1e-9); // node k reads node k - 1
	// the values host/check_renders_c.py prints for the renders (same bisection)
	near(ch[1], 0);
	near(ch[2], 0.0037837, 1e-6); // = check_renders_c.py --default-args fr3
	for (let k = 1; k < 8; k++) assert.ok(ch[k] < 1 && (k === 1 || ch[k] > ch[k - 1]));
	// the amp reads park on the empty slot at value 1 at any curve
	for (const alt of [0, 0.504, 1]) near(E.ampRead(1, 1, alt), 8);
});

test("band offset and note names", () => {
	near(C.bandOffsetSt(0.5), 0);
	near(C.bandOffsetSt(1), 48);
	near(C.bandOffsetSt(0), -48);
	assert.equal(C.bandText(0.2), "key");
	assert.equal(C.bandText(12), "+12 st");
	assert.equal(C.bandText(-7.4), "−7 st");
	assert.equal(C.noteName(60), "C3");
	assert.equal(C.noteName(69), "A3");
	assert.equal(C.noteName(61), "C♯3");
	assert.equal(C.noteName(0), "C-2");
	assert.equal(C.noteName(127), "G8");
	assert.equal(C.noteName(48), "C2");
});

test("zone lines: Drone as A; none on Ratio, Band key; Freq / Amp the empty slot", () => {
	assert.deepEqual(C.zonesC(E.CH_FM, 1, 0.504, 0.504, C.MODE_DRONE), E.zoneLines(E.CH_FM, 1, 0.504, 0.504));
	assert.deepEqual(C.zonesC(E.CH_FM, 1, 0.504, 0.504, C.MODE_POLY), []); // the bars carry their ratios
	const [b] = C.zonesC(E.CH_BAND, 1.25, 0.504, 0.504, C.MODE_STACK);
	assert.equal(b.mark, "key");
	near(b.value, 0.4);
	assert.deepEqual(C.zonesC(E.CH_FREQ, 1, 0.504, 0.3, C.MODE_POLY), E.zoneLines(E.CH_FREQ, 1, 0.504, 0.3));
	assert.deepEqual(C.zonesC(E.CH_BAND, 0.4, 0.5, 0.5, C.MODE_POLY), []); // 0.5 / 0.4 > 1: outside
});

test("note row: Poly, Stack, Drone; held, release, off, never", () => {
	const notes = [48, 52, 55, 60, 60, 60, 60, 60];
	const gates = [0.8, 0, 0.5, 0, 0, 0, 0, 0];
	const envs = [1, 0.3, 0.9, 0, 0, 0, 0, 0];
	const stamps = [1, 2, 3, 0, 0, 0, 0, 0];
	const p = C.noteCells(C.MODE_POLY, notes, gates, envs, stamps);
	assert.deepEqual(p.slice(0, 4).map((c) => [c.text, c.state]), [["C2", "held"], ["E2", "release"], ["G2", "held"], ["–", "none"]]);
	near(p[1].level, 0.3);
	// without the env frames (a 48-frame buffer): released notes show as off
	assert.equal(C.noteCells(C.MODE_POLY, notes, gates, null, stamps)[1].state, "off");
	// Stack: the most recent held note on every node (G2, stamp 3); after all released, the last one
	const s = C.noteCells(C.MODE_STACK, notes, gates, envs, stamps);
	assert.ok(s.every((c) => c.text === "G2" && c.state === "held"));
	const s2 = C.noteCells(C.MODE_STACK, notes, [0, 0, 0, 0, 0, 0, 0, 0], envs, [1, 4, 3, 0, 0, 0, 0, 0]);
	assert.equal(s2[5].text, "E2");
	assert.equal(s2[0].state, "release");
	assert.equal(s2[3].state, "off");
	const d = C.noteCells(C.MODE_DRONE, notes, gates, envs, stamps);
	assert.ok(d.every((c) => c.state === "none" && c.text === "·"));
	assert.ok(C.noteCells(C.MODE_POLY, notes, gates, envs, [0, 0, 0, 0, 0, 0, 0, 0]).every((c) => c.state === "none"));
});

test("footer, mode, env frames", () => {
	const m = (s: string): number => s.length * 4;
	const u = { voice: 2, ratio: 1.5, note: 60, frx: 2, arx: 8, bandSt: 12, level: 0.9 };
	assert.equal(C.footerTextC(u, 1000, m), "3 · ×1.5 · C3 · 2.0 / 8.0 · +12 st · L 0.90");
	assert.equal(C.footerTextC(u, 4 * 30, m), "3 · ×1.5 · C3 · +12 st");
	assert.ok(C.footerTextC(u, 20, m).endsWith("…"));
	assert.equal(C.footerTextC({ ...u, note: null }, 1000, m), "3 · ×1.5 · 2.0 / 8.0 · +12 st · L 0.90");
	assert.equal(C.modeOf(1), C.MODE_STACK);
	assert.equal(C.modeOf("2"), C.MODE_DRONE);
	assert.equal(C.modeOf(7), C.MODE_POLY);
	const a = new Array<number>(56).fill(0);
	a[48] = 0.5;
	a[55] = 3;
	assert.deepEqual(C.decodeEnvs(a), [0.5, 0, 0, 0, 0, 0, 0, 1]);
	assert.equal(C.decodeEnvs(new Array<number>(48).fill(0)), null);
});
