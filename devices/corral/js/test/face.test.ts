// The face without Max: the prototype's drawing code through DeviceView and the mgraphics adapter, and the mouse through Pointer
// (docs/build-notes.md B7, B8). What Live shows is an open check; this proves that every scene draws and that a gesture is one
// undo step.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MgCanvas } from "../src/canvas_max.ts";
import { core, type State } from "../src/core_model.ts";
import { coreDefaults } from "../src/device_model.ts";
import { DeviceView, drawFace, H, newKit, NOMODS, Pointer, W } from "../src/face_model.ts";
import { palette } from "../src/theme_model.ts";
import { cases } from "./helpers.ts";

/** a canvas that records every call and fails on a number that is not finite */
function recorder(): { g: any; calls: string[] } {
	const calls: string[] = [];
	const state: Record<string, unknown> = {};
	const g: any = new Proxy(state, {
		get(t, k: string) {
			if (k in t) return t[k];
			if (k === "measureText") return (s: string) => ({ width: String(s).length * 5.5, actualBoundingBoxAscent: 7, actualBoundingBoxDescent: 2 });
			return (...a: unknown[]) => {
				for (const x of a) if (typeof x === "number") assert.ok(Number.isFinite(x), `${k}(${a.join(", ")})`);
				calls.push(k);
			};
		},
		set(t, k: string, v) {
			t[k] = v;
			return true;
		},
	});
	return { g, calls };
}
interface Log {
	edits: { done: boolean }[];
	sets: [string, number][];
	infos: (string | null)[];
}
function viewOf(state: State, p = coreDefaults()): { view: DeviceView; log: Log } {
	const log: Log = { edits: [], sets: [], infos: [] };
	const view = new DeviceView(
		{
			edit: (_s, done) => void log.edits.push({ done }),
			set: (id, v) => void log.sets.push([id, v]),
			info: (t) => void log.infos.push(t),
			redraw: () => {},
		},
		{ ...p },
		JSON.parse(JSON.stringify(state)),
	);
	return { view, log };
}

test("every scene draws in both themes, stopped and playing, with finite numbers only", () => {
	for (const cs of cases()) {
		const { view } = viewOf(cs.state, cs.p);
		view.setHost(cs.host.root, cs.host.scale, cs.host.scaleName);
		view.setHeld(cs.host.held);
		for (const [playing, k] of [[false, 0], [true, 0], [true, 1013], [true, 48 * 64 + 7]] as const) {
			view.setPos(playing, k);
			for (const dark of [true, false]) {
				const { g, calls } = recorder();
				const kit = newKit(g, view);
				view.dark = dark;
				drawFace(kit, view, palette(dark));
				assert.ok(calls.length > 300, `${cs.name}: ${calls.length} calls`);
				assert.ok(calls.includes("fillText"), cs.name + ": no text");
			}
		}
	}
});

test("the mgraphics adapter draws the face with finite numbers, inside the box", () => {
	const calls: string[] = [];
	const mg: any = new Proxy(
		{},
		{
			get(_t, k: string) {
				if (k === "text_measure") return (s: string) => [String(s).length * 5.5, 11];
				if (k === "font_extents") return () => [8, 2, 11];
				return (...a: unknown[]) => {
					for (const x of a) if (typeof x === "number") assert.ok(Number.isFinite(x), `${k}(${a.join(", ")})`);
					if (k === "move_to" || k === "line_to") {
						const [x, y] = a as number[];
						assert.ok(x >= -1 && x <= W + 1 && y >= -1 && y <= H + 1, `${k} ${x} ${y} outside the face`);
					}
					calls.push(k);
				};
			},
		},
	);
	const cs = cases().find((c) => c.name === "minor")!;
	const { view } = viewOf(cs.state, cs.p);
	view.setPos(true, 500);
	const kit = newKit(new MgCanvas(mg), view);
	drawFace(kit, view, palette(true));
	for (const k of ["fill", "stroke", "show_text", "set_source_rgba"]) assert.ok(calls.includes(k), "no " + k);
});

test("a gesture on the paper is one undo step: the pattern is stored when the mouse is let go, not before", () => {
	let edited = 0;
	for (let x = 20; x < 580; x += 23)
		for (let y = 8; y < 100; y += 17) {
			const { view, log } = viewOf(core.init());
			const kit = newKit(recorder().g, view);
			const ptr = new Pointer(kit, view);
			drawFace(kit, view, palette(true));
			ptr.press(x, y, NOMODS, 1000);
			ptr.drag(x + 9, y + 3, NOMODS);
			assert.ok(log.edits.every((e) => !e.done), `stored inside the gesture at ${x} ${y}`);
			const before = log.edits.length;
			ptr.release(x + 9, y + 3, NOMODS);
			const after = log.edits.slice(before);
			if (log.edits.length) {
				edited++;
				assert.deepEqual(after, [{ done: true }], `one store when let go at ${x} ${y}`);
			}
		}
	assert.ok(edited > 5, `${edited} gestures changed the pattern`);
});

test("Hold, the settings and the Info View: the face sets Live's parameter and tells what is under the mouse", () => {
	const cs = cases().find((c) => c.name === "minor")!;
	const { view, log } = viewOf(cs.state, cs.p);
	const kit = newKit(recorder().g, view);
	const ptr = new Pointer(kit, view);
	drawFace(kit, view, palette(true));
	const zone = (id: string) => kit.zones.find((z) => z.id === id)!;
	const hold = zone("hold");
	ptr.press(hold.x + hold.w / 2, hold.y + 8, NOMODS, 1000);
	ptr.release(hold.x + hold.w / 2, hold.y + 8, NOMODS);
	const h = log.sets.filter(([id]) => id === "hold");
	assert.equal(h.length, 1, "a click on Hold sets Live's Hold once");
	assert.ok(h[0][1] >= 1 && h[0][1] <= 4, "it holds a loop");
	assert.equal(log.edits.length, 0, "Hold is not part of the stored pattern");
	// the Info View follows the mouse; leaving the face gives the box its own text back
	ptr.move(hold.x + 4, hold.y + 4, NOMODS);
	assert.equal(log.infos.at(-1), "Hold");
	ptr.leave();
	assert.equal(log.infos.at(-1), null);
	// the settings open with a click on their button
	const st = zone("settings");
	drawFace(kit, view, palette(true));
	ptr.press(st.x + 8, st.y + 8, NOMODS, 3000);
	ptr.release(st.x + 8, st.y + 8, NOMODS);
	drawFace(kit, view, palette(true));
	assert.ok(kit.zones.length !== 0 && kit.zones.some((z) => /swing|turn/i.test(z.id + (z.title ?? ""))), "the settings show Swing and Turn");
});
