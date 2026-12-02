import { test } from "node:test";
import assert from "node:assert/strict";
import { CELLS, fieldFromClasses, isRing, N, packField, unpackField } from "../src/field_model.ts";
import { dirAt } from "../src/dir_model.ts";
import { brushCells, brushDrag, brushSpan, cellAt, grid, paintStroke, strokeValue } from "../src/draw_model.ts";
import { cellMeans, fieldFromImage, isImageFile, isNoPath, threshold } from "../src/image_model.ts";
import { drag, fit, frameRects, PALETTES, press, tieRects, zoneAt } from "../src/window_model.ts";

const picture = (k: number) => {
	const f = new Float32Array(CELLS);
	for (let i = 0; i < CELLS; i++) f[i] = (i * 7 + k * 13) % 5 > 1 || isRing(i % N, Math.floor(i / N)) ? 1 : 0;
	return f;
};
test("packing a field and back", () => {
	const f = picture(5);
	const t = packField(f);
	assert.equal(t.length, 4267);
	assert.deepEqual(unpackField(t), f);
	assert.equal(unpackField("abc"), null);
	assert.equal(unpackField("*" + t.slice(1)), null);
	assert.deepEqual(fieldFromClasses(f), f);
});
const W0 = { x: 72, y: 72, w: 16, h: 16 };
test("zones", () => {
	assert.equal(zoneAt(W0, 80, 80), "move");
	assert.equal(zoneAt(W0, 70, 70), "nw");
	assert.equal(zoneAt(W0, 89, 89), "se");
	assert.equal(zoneAt(W0, 80, 70), "n");
	assert.equal(zoneAt(W0, 80, 90), "s");
	assert.equal(zoneAt(W0, 70, 80), "w");
	assert.equal(zoneAt(W0, 86, 80), "e");
	assert.equal(zoneAt({ x: 0, y: 0, w: 160, h: 160 }, 159, 80), "e");
	assert.equal(zoneAt({ x: 0, y: 0, w: 160, h: 160 }, 80, 80), "move");
	assert.equal(zoneAt(W0, 20, 20), "draw");
	assert.equal(zoneAt({ x: 50, y: 50, w: 2, h: 2 }, 50, 50), "move");
});
test("a thin strip can be moved", () => {
	assert.equal(zoneAt({ x: 50, y: 50, w: 1, h: 64 }, 52, 80), "move");
	assert.equal(zoneAt({ x: 50, y: 50, w: 64, h: 1 }, 80, 47), "move");
	assert.equal(zoneAt({ x: 50, y: 50, w: 1, h: 64 }, 50, 48), "nw");
	assert.equal(zoneAt({ x: 50, y: 50, w: 1, h: 64 }, 51, 115), "se");
	assert.equal(zoneAt({ x: 50, y: 50, w: 1, h: 1 }, 50, 50), "move");
	assert.equal(zoneAt({ x: 50, y: 50, w: 1, h: 1 }, 52, 52), "se");
	assert.equal(zoneAt({ x: 50, y: 50, w: 1, h: 64 }, 60, 80), "draw");
});
test("a plain click changes nothing", () => {
	assert.deepEqual(drag(press(W0, 20, 20), 21, 20, false), W0);
});
test("move stays inside", () => {
	assert.deepEqual(drag(press(W0, 80, 80), 300, -300, false), { x: 144, y: 0, w: 16, h: 16 });
});
test("resize keeps the opposite corner, up to the whole field", () => {
	assert.deepEqual(drag(press(W0, 88, 88), 98, 93, false), { x: 72, y: 72, w: 26, h: 21 });
	assert.deepEqual(drag(press(W0, 71, 71), -40, -40, false), { x: 0, y: 0, w: 88, h: 88 });
	assert.deepEqual(drag(press({ x: 0, y: 0, w: 160, h: 100 }, 80, 100), 80, 300, false), { x: 0, y: 0, w: 160, h: 160 });
});
test("Shift = square", () => {
	assert.deepEqual(drag(press({ x: 10, y: 10, w: 20, h: 10 }, 30, 20), 50, 20, true), { x: 10, y: 10, w: 40, h: 40 });
	assert.deepEqual(drag(press(W0, 71, 71), 61, 70, true), { x: 62, y: 62, w: 26, h: 26 });
	assert.deepEqual(drag(press(W0, 89, 80), 99, 80, true), { x: 72, y: 72, w: 26, h: 26 });
	const s = drag(press({ x: 100, y: 10, w: 20, h: 20 }, 120, 30), 300, 30, true);
	assert.deepEqual(s, { x: 100, y: 10, w: 60, h: 60 });
});
test("Cmd = one direction only", () => {
	assert.deepEqual(drag(press(W0, 88, 88), 98, 93, false, true), { x: 72, y: 72, w: 26, h: 16 });
	assert.deepEqual(drag(press(W0, 88, 88), 91, 98, false, true), { x: 72, y: 72, w: 16, h: 26 });
	assert.deepEqual(drag(press(W0, 80, 80), 90, 83, false, true), { x: 82, y: 72, w: 16, h: 16 });
	assert.deepEqual(drag(press(W0, 20, 20), 50, 25, false, true), { x: 20, y: 72, w: 31, h: 16 });
});
test("a side moves on its own axis", () => {
	assert.deepEqual(drag(press(W0, 70, 80), 60, 99, false), { x: 62, y: 72, w: 26, h: 16 });
	assert.deepEqual(drag(press(W0, 80, 89), 99, 99, false), { x: 72, y: 72, w: 16, h: 26 });
	assert.deepEqual(drag(press(W0, 80, 70), 80, -50, false), { x: 72, y: 0, w: 16, h: 88 });
});
test("drawing: cells, value, stroke", () => {
	assert.equal(cellAt(-5, 3.9), 480);
	assert.equal(cellAt(500, 500), 25599);
	assert.deepEqual(brushSpan(80, 1), [80, 80]);
	assert.deepEqual(brushSpan(80, 4), [78, 81]);
	assert.deepEqual(brushSpan(0, 48), [2, 23]);
	assert.deepEqual([[0, 0], [30, 0], [0, -30], [-30, 0], [0, 30], [500, 0], [30, 30]].map(([x, y]) => brushDrag(10, x, y)), [10, 20, 20, 1, 1, 48, 10]);
	let n = 4;
	for (let k = 0; k < 9; k++) n = brushDrag(n, 1, 0);
	assert.ok(Math.abs(n - 7) < 1e-9);
	const c: number[] = new Array(CELLS).fill(2);
	assert.equal(strokeValue(c, 0), 0);
	paintStroke(c, 80 * N + 70, 80 * N + 90, 4, 0);
	assert.equal(c.filter((v) => v === 0).length, 24 * 4);
	assert.equal(strokeValue(c, 80 * N + 70), 1);
	assert.equal(c[80 * N + 92], 1);
	assert.equal(c[80 * N + 93], 2);
	paintStroke(c, 80 * N + 75, 80 * N + 75, 1, 1);
	assert.equal(c[80 * N + 75], 1);
	paintStroke(c, 0, 25599, 48, 0);
	assert.equal(c[0], 2);
	assert.equal(c[N + 1], 2);
});
test("draw in every direction", () => {
	assert.deepEqual(drag(press(W0, 20, 20), 29, 24, false), { x: 20, y: 20, w: 10, h: 5 });
	assert.deepEqual(drag(press(W0, 29, 24), 20, 20, false), { x: 20, y: 20, w: 10, h: 5 });
	assert.deepEqual(drag(press(W0, 20, 20), 40, 25, true), { x: 20, y: 20, w: 21, h: 21 });
});
test("fit", () => {
	assert.deepEqual(fit({ x: 159, y: -5, w: 99, h: 0 }), { x: 61, y: 0, w: 99, h: 1 });
});
test("frame: inside the picture, whole at full exposure", () => {
	for (const r of [W0, { x: 0, y: 0, w: 1, h: 64 }, { x: 96, y: 96, w: 64, h: 64 }])
		for (const e of [0, 0.5, 1]) for (const held of [false, true])
			for (const [x, y, w, h] of frameRects(r, e, held)) assert.ok(x >= 0 && y >= 0 && x + w <= N && y + h <= N && w > 0 && h > 0);
	const top = frameRects(W0, 1, false);
	assert.ok(top[0][2] + top[1][2] >= 18);
	assert.ok(frameRects(W0, 0, false)[0][2] < 8);
});
test("the tie stays in the gutter and moves with the window", () => {
	for (const r of [W0, { x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 159, w: 160, h: 1 }, { x: 0, y: 0, w: 160, h: 160 }])
		for (const [x, y, w, h] of tieRects(r)) assert.ok(x >= 163 && x + w <= 173 && y >= 1 && y + h <= 161 && w > 0 && h > 0);
	assert.equal(tieRects(W0)[0][1], 81);
	assert.equal(tieRects({ ...W0, y: 10 })[0][1], 19);
});
test("palettes: three colours or two, no grey", () => {
	for (const p of PALETTES) for (const c of p) assert.ok(c[0] === 255 && c.slice(1).every((v) => v === 0 || v === 255));
});
test("a click on the direction glyph", () => {
	const want = [[0, 1, 2], [7, -1, 3], [6, 5, 4]];
	for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) assert.equal(dirAt(c * 10 + 4, r * 10 + 4), want[r][c]);
	assert.equal(dirAt(-1, 4), -1);
	assert.equal(dirAt(30, 4), -1);
});

const img = (w: number, h: number, at: (x: number, y: number) => number[]) => {
	const a = new Uint8Array(w * h * 4);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a.set(at(x, y), 4 * (y * w + x));
	return a;
};
const cell = (f: ArrayLike<number>, x: number, y: number) => f[y * N + x];
test("image: dark = alive, light = dead, stretched over the whole field, ring alive", () => {
	// left half black, right half white; wider than high
	for (const [w, h] of [[640, 100], [80, 400], [160, 160], [37, 53]]) {
		const f = fieldFromImage(img(w, h, (x) => (x < w / 2 ? [255, 0, 0, 0] : [255, 255, 255, 255])), w, h);
		assert.equal(cell(f, 10, 80), 1);
		assert.equal(cell(f, 150, 80), 0);
		assert.equal(cell(f, 10, 5), 1);
		assert.equal(cell(f, 150, 155), 0);
		assert.equal(cell(f, 158, 80), 1);
		assert.equal(cell(f, 80, 159), 1);
	}
});
test("image: rows stay rows", () => {
	const f = fieldFromImage(img(320, 320, (_x, y) => (y >= 100 && y < 140 ? [255, 20, 20, 20] : [255, 230, 230, 230])), 320, 320);
	assert.equal(cell(f, 80, 49), 0);
	assert.equal(cell(f, 80, 50), 1);
	assert.equal(cell(f, 80, 69), 1);
	assert.equal(cell(f, 80, 70), 0);
});
test("image: a dim and a pale picture are parted too", () => {
	for (const [d, l] of [[10, 40], [200, 240]]) {
		const f = fieldFromImage(img(64, 64, (x) => (x < 32 ? [255, d, d, d] : [255, l, l, l])), 64, 64);
		assert.equal(cell(f, 20, 80), 1);
		assert.equal(cell(f, 140, 80), 0);
	}
	assert.ok(Math.abs(threshold([10, 10, 40, 40]) - 25) < 1);
});
test("image: transparent counts as white, one colour alone by its own brightness", () => {
	const f = fieldFromImage(img(32, 32, (x) => (x < 16 ? [255, 0, 0, 0] : [0, 0, 0, 0])), 32, 32);
	assert.equal(cell(f, 20, 80), 1);
	assert.equal(cell(f, 140, 80), 0);
	assert.equal(cell(fieldFromImage(img(8, 8, () => [255, 0, 0, 0]), 8, 8), 80, 80), 1);
	assert.equal(cell(fieldFromImage(img(8, 8, () => [255, 255, 255, 255]), 8, 8), 80, 80), 0);
});
test("image: fine detail is averaged", () => {
	const m = cellMeans(img(320, 320, (x, y) => ((x + y) % 2 ? [255, 255, 255, 255] : [255, 0, 0, 0])), 320, 320);
	assert.ok(Math.abs(m[80 * N + 80] - 127.5) < 1);
});
test("image: file names", () => {
	assert.ok(isImageFile("/a b/c.PNG") && isImageFile("Macintosh HD:/x/y.jpeg") && isImageFile("z.tiff"));
	assert.ok(!isImageFile("/a/b.wav") && !isImageFile("/a/b") && !isImageFile("/a.png/b"));
	assert.ok(isNoPath("") && isNoPath("<empty>") && !isNoPath("/a.png"));
});

test("cell size: brush and cursor in whole cells, the ring of one cell", () => {
	assert.deepEqual([grid(1), grid(2), grid(4), grid(8)], [[160, 2], [80, 1], [40, 1], [20, 1]]);
	assert.deepEqual([brushCells(1, 8), brushCells(12, 8), brushCells(48, 8), brushCells(4, 1)], [1, 2, 6, 4]);
	assert.deepEqual(brushSpan(80, 4, 1), [78, 81]);
	assert.deepEqual(brushSpan(80, 1, 8), [80, 87]);
	assert.deepEqual(brushSpan(0, 1, 8), [8, 7]); // on the ring: nothing to draw
	assert.deepEqual(brushSpan(100, 16, 4), [92, 107]);
});
test("cell size: a stroke paints whole cells, the block's pixels all alike, and leaves the ring", () => {
	for (const cs of [1, 2, 4, 8]) {
		const [nc, rg] = grid(cs);
		const c = new Array(CELLS).fill(0);
		for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (x < rg * cs || y < rg * cs || x >= N - rg * cs || y >= N - rg * cs) c[y * N + x] = 1;
		const before = c.slice();
		paintStroke(c, 80 * N + 60, 100 * N + 110, 8, 1, cs);
		for (let cy = 0; cy < nc; cy++) for (let cx = 0; cx < nc; cx++) {
			const v = c[cy * cs * N + cx * cs];
			for (let k = 0; k < cs; k++) assert.equal(c[(cy * cs + k) * N + cx * cs + k], v, `cs ${cs} cell ${cx} ${cy}`);
			if (cx < rg || cy < rg || cx >= nc - rg || cy >= nc - rg) assert.equal(v, before[cy * cs * N + cx * cs]);
		}
		assert.ok(c.filter((v) => v === 2).length > 0);
		assert.equal(strokeValue(c, 85 * N + 75, cs), 0);
		assert.equal(strokeValue(c, 20 * N + 20, cs), 1);
	}
});
