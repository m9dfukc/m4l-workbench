// Layout test of Corral's face variants: node --test devices/hocket/proto/corral-face/layout.test.mjs
// Needs the built pages (node devices/hocket/proto/build.mjs corral-vA ...) and a headless Chromium (as shoot.mjs).
// 1. Every variant, light and dark, in every state of layout-check.mjs (both Form bodies, the hovers of 2026-12-05):
//    no rule is broken.
// 2. The lanes keep one scale and can be navigated: a 1/16 is 12 px in every scene; the slider (the overview line and
//    the whole row of the ruler) jumps on a click and moves on a drag, at the line and anywhere in the row; it shows
//    its handle under the pointer; the Follow chip brings the lanes back; a Form number shows that loop.
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { check, record, STATES } from "./layout-check.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const VARIANTS = ["corral-vA", "corral-vB", "corral-vC"];

for (const concept of VARIANTS)
	for (const theme of ["light", "dark"])
		test(`${concept}, ${theme}: every text in its cell, on its row, inside its panel`, () => {
			const rec = record(concept, theme);
			for (const [name] of STATES) {
				const broken = check(rec[name], rec.width, rec.layout);
				assert.deepEqual(broken, [], `${concept} / ${name}`);
				assert.ok(rec[name].cells.length > 10, `${concept} / ${name}: the face declared its cells`);
			}
		});

function page(concept, expr) {
	const html = join(here, "..", concept, "index.html");
	const tmp = join(process.env.TMPDIR || "/tmp", `nav-${concept}-${process.pid}.png`);
	const r = spawnSync(process.execPath, [join(here, "..", "shoot.mjs"), html, tmp, "--w", "760", "--h", "200", "--query", "face=1&font=live", "--eval", `(async () => { ${expr} })()`], { encoding: "utf8" });
	const line = r.stderr.split("\n").find((l) => l.startsWith("[eval] "));
	assert.ok(line, r.stderr.slice(0, 1500));
	return JSON.parse(line.slice(7));
}

for (const concept of VARIANTS)
	test(`${concept}: one time scale, and a window that can be moved`, () => {
		const r = page(
			concept,
			`
			const G = HK.face.layout, ui = HK.view.ui, out = { lanes: G.lanes, scale: [] };
			const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
			// 1 px per 1/48 beat in every scene: the first two note starts of a voice are as far apart on the page as in the pattern
			for (const [scene, t] of [['fifth', 1], ['minor', 1], ['triplets', 1], ['thirds', 1], ['together', 1]]) {
				HK.scene(scene); await HK.goto(t); await frame();
				out.scale.push({ scene, win: ui.seen.win, size: ui.seen.size });
			}
			HK.scene('minor'); await HK.goto(4.6); await frame();
			out.follow0 = { follow: ui.follow, start: ui.seen.start, now: ui.seen.now, part: ui.seen.part };
			// The slider. Its track is the whole row of the ruler; nav.sc = px per 1/48 beat of the form.
			const nav = ui.seen.nav, max = Math.ceil((ui.seen.size - ui.seen.win) / 48) * 48;   // the last whole beat a window can start on
			out.nav = { sc: nav.sc, max };
			// a click on the line (y 101) at the track's right end, beside the window's line: the window jumps to the form's end, Follow goes off
			await HK.click(nav.x0 + ui.seen.size * nav.sc - 3, 101); await frame();
			out.clickLine = { follow: ui.follow, start: ui.seen.start };
			// the song moves on, the window stays
			await HK.goto(6.6); await frame();
			out.stays = { start: ui.seen.start };
			const at = (u) => nav.x0 + u * nav.sc;   // the pointer over that place of the form
			// a click anywhere in the ruler's row (y 112), left of the window's line: the window jumps to the form's start
			await HK.click(at(0) + 2, 112); await frame();
			out.clickRow = { start: ui.seen.start };
			// a drag that starts on the window's line (y 101): the window moves with the hand, by dx / sc, in whole beats
			await HK.drag(at(100), 101, at(196), 101); await frame();
			out.dragLine = { start: ui.seen.start, grab: ui.seen.nav.grab };
			// the same in the middle of the ruler's row (y 110), back to the left
			await HK.drag(at(200), 110, at(152), 110); await frame();
			out.dragRow = { start: ui.seen.start };
			// a drag held: the handle is in the hand (the script does not release)
			await HK.drag(at(200), 110, at(200) + 2, 110, undefined, false); await frame();
			out.held = { grab: ui.seen.nav.grab };
			await HK.click(at(200), 110); await frame();
			// hover: the handle shows without a press
			await HK.hover(at(200), 108); await frame();
			out.hover = { hover: ui.seen.nav.hover, grab: ui.seen.nav.grab };
			// the Follow chip: back to the song
			await HK.click(G.lanes.x + G.lanes.w - 16, 108); await frame();
			out.back = { follow: ui.follow, start: ui.seen.start, now: ui.seen.now };
			// a Form number: the lanes show that loop
			await HK.click(G.form.x + 28 * 3 + 14, 20); await frame();
			out.form = { follow: ui.follow, part: ui.seen.part, start: ui.seen.start };
			return out;`,
		);
		// the window is as many 1/48 beats as it is pixels wide, whatever the scene
		for (const s of r.scale) assert.equal(s.win, r.lanes.w, `${s.scene}: ${s.win} ticks on ${r.lanes.w} px`);
		assert.equal(r.follow0.follow, true);
		assert.ok(r.follow0.now >= r.follow0.start && r.follow0.now < r.follow0.start + r.lanes.w, "following: now is on show");
		assert.equal(r.clickLine.follow, false, "a click on the slider switches Follow off");
		assert.equal(r.clickLine.start, r.nav.max, "a click right of the window's line jumps to the form's end");
		assert.equal(r.stays.start, r.clickLine.start, "the window stays while the song moves on");
		assert.equal(r.clickRow.start, 0, "a click anywhere in the ruler's row, beside the line, jumps there");
		assert.equal(r.dragLine.start, 96, "a drag on the line moves the window by dx / scale");
		assert.equal(r.dragLine.grab, false, "released: the slider is free");
		assert.equal(r.dragRow.start, 48, "a drag in the ruler's row moves the window too");
		assert.equal(r.held.grab, true, "held: the handle is in the hand");
		assert.deepEqual(r.hover, { hover: true, grab: false }, "hover shows the handle");
		assert.equal(r.back.follow, true);
		assert.ok(r.back.now >= r.back.start && r.back.now < r.back.start + r.lanes.w, "Follow: now is on show again");
		assert.equal(r.form.part, 3, "a Form number shows that loop");
		assert.equal(r.form.follow, false);
	});

// 3. The one open choice of variant A is switched on the page, outside the face: the page query sets it, the button
//    flips it while the face runs, and a new scene keeps it.
test("corral-vA: the Form body is chosen by page query and by the page's button", () => {
	const html = join(here, "..", "corral-vA", "index.html");
	const tmp = join(process.env.TMPDIR || "/tmp", `choice-${process.pid}.png`);
	const expr = `(async () => {
		const ui = () => HK.view.ui, out = { query: { form: ui().form, tape: 'tape' in ui(), lanes: !!document.getElementById('lanes-tape') } };
		document.getElementById('form-paper').click();
		out.clicked = { form: ui().form, search: location.search };
		HK.scene('fifth');
		out.scene = { form: ui().form };
		return out; })()`;
	const r = spawnSync(process.execPath, [join(here, "..", "shoot.mjs"), html, tmp, "--w", "900", "--h", "700", "--query", "font=live&form=outline", "--eval", expr], { encoding: "utf8" });
	const line = r.stderr.split("\n").find((l) => l.startsWith("[eval] "));
	assert.ok(line, r.stderr.slice(0, 1500));
	const o = JSON.parse(line.slice(7));
	assert.deepEqual(o.query, { form: "outline", tape: false, lanes: false }, "the tape lanes are gone (U30)");
	assert.equal(o.clicked.form, "paper");
	assert.match(o.clicked.search, /form=paper/);
	assert.equal(o.scene.form, "paper", "a new scene keeps the choice");
});

// 4. A note in a lane moves by whole 1/16 on a plain drag and by 1/32 with Shift; the 1/32 grid shows only while
//    Shift is held in such a drag.
test("corral-vA: a note moves by 1/16, with Shift by 1/32, and the fine grid shows only then", () => {
	const r = page(
		"corral-vA",
		`
		const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		const G = HK.face.layout, ui = HK.view.ui, out = {};
		HK.scene('fifth'); await frame();
		// the second note of High: a 1/16 is 12 px at this Speed
		const at = () => HK.view.c.layers[0].notes.filter((n) => n.voice === 2)[1].at;
		const a0 = at(), x = G.lanes.x + a0 + 3, y = 4 + 16 * 7 + 8;
		out.a0 = a0; out.U = HK.view.c.U;
		await HK.drag(x, y, x + 13, y); await frame();
		out.plain = at() - a0; out.fineAfterPlain = !!ui.seen.fine;
		await HK.undo(); await frame();
		out.undone = at() - a0;
		await HK.drag(x, y, x + 7, y, { shiftKey: true }, false); await frame();
		out.shift = at() - a0; out.fineHeld = !!ui.seen.fine;
		await HK.click(x + 7, y - 40, {}); await frame();
		out.fineReleased = !!ui.seen.fine;
		return out;`,
	);
	assert.equal(r.U, 12);
	assert.equal(r.plain, 12, "a plain drag of 13 px moves the note by one 1/16");
	assert.equal(r.fineAfterPlain, false);
	assert.equal(r.undone, 0);
	assert.equal(r.shift, 6, "a Shift-drag of 7 px moves it by one 1/32");
	assert.equal(r.fineHeld, true, "the 1/32 grid shows while Shift is held in the drag");
	assert.equal(r.fineReleased, false, "and goes when the note is let go");
});

// 5. The decisions of 2026-12-05 (corral-face.md section 0, U26 to U32): the settings close by Close and by any click
//    outside them, and that click does nothing else; the glyph still toggles; the start of a round is dragged along the
//    loop, one undo step; a click or a move past the lattice's edge lands on the twin; Play and One Voice share a row;
//    the note in the voice table is dragged for its octave.
test("corral-vA: closing the settings, dragging the start, twins at the edge, One Voice, the note's octave", () => {
	const r = page(
		"corral-vA",
		`
		const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		const G = HK.face.layout, ui = HK.view.ui, v = HK.view, out = {};
		const L = G.lat, vx = (a, b) => [L.ox + 24 * a + 12 * b, 52.5 - 20 * b];
		const cen = (t) => { const c = t.up ? [[t.a,t.b],[t.a+1,t.b],[t.a,t.b+1]] : [[t.a+1,t.b],[t.a,t.b+1],[t.a+1,t.b+1]]; const p = c.map(([a, b]) => vx(a, b)); return [(p[0][0]+p[1][0]+p[2][0])/3, (p[0][1]+p[1][1]+p[2][1])/3]; };
		const same = (p, q) => p.a === q.a && p.b === q.b && p.up === q.up;
		HK.scene('minor'); await frame();
		out.width = HK.face.width; out.col = G.col.x;
		// settings: the glyph opens, Close closes; a click in the lanes closes and changes nothing; the glyph closes too
		const glyph = [G.key.x + G.key.w - 8, 4 + 16 * G.key.row + 8];
		await HK.click(...glyph); await frame(); out.open1 = ui.menu;
		await HK.click(G.menu.x + G.menu.w - 12, 12); await frame(); out.close = ui.menu;
		await HK.click(...glyph); await frame();
		const before = JSON.stringify(v.s);
		await HK.click(G.lanes.x + 300, 4 + 16 * 8 + 8); await frame();
		out.dismiss = { menu: ui.menu, same: JSON.stringify(v.s) === before };
		await HK.click(...glyph); await frame(); await HK.click(...glyph); await frame(); out.glyphCloses = ui.menu;
		// the start: drag it three chords on along loop 2 (its hover is drawn in the layout check's state start-hover)
		const ring = v.c.parts[1].ring, target = ring[3];
		await HK.drag(...cen(ring[0]), ...cen(target)); await frame();
		out.start = same(v.c.parts[1].ring[0], target);
		await HK.undo(); await frame();
		out.startUndone = same(v.c.parts[1].ring[0], ring[0]);
		// twins (D minor): a click on a top-row note fences the same note two rows lower, at the same x
		v.edit((s) => { s.parts = []; s.hold = -1; }); await frame();
		await HK.click(...vx(-8, 2)); await frame();
		out.twinClick = v.s.parts.map((q) => q.hubs);
		// a move past the top: a loop on row 1 dragged one row up lands on its twin on row 0
		v.edit((s) => { s.parts = [{ hubs: [[0, 1]], start: null }]; s.hold = -1; }); await frame();
		await HK.drag(...vx(0, 1), ...vx(0, 2)); await frame();
		out.twinMove = v.s.parts[0].hubs;
		// Play and One Voice share row 3: the word on the left flips Play, the word on the right flips One Voice
		HK.scene('minor'); await frame();
		const y3 = 4 + 16 * 3 + 8;
		await HK.click(G.col.x + G.col.w - 10, y3); await frame(); out.one = v.p.one;
		await HK.click(G.col.x + 6, y3); await frame(); out.play = v.p.play;
		// the note of High: drag up one step = one octave up
		const o0 = v.p.oHigh, yh = 4 + 16 * 7 + 8, xn = G.table.x + G.table.oct - 8;
		await HK.drag(xn, yh, xn, yh - 17); await frame();
		out.oct = v.p.oHigh - o0;
		return out;`,
	);
	assert.equal(r.width, 716, "the face is 716 px wide (U29)");
	assert.equal(r.col, 600, "the column stands 12 px beside the paper (U29)");
	assert.equal(r.open1, true, "the glyph opens the settings");
	assert.equal(r.close, false, "Close closes them (U26)");
	assert.deepEqual(r.dismiss, { menu: false, same: true }, "a click outside closes them and does nothing else (U26)");
	assert.equal(r.glyphCloses, false, "the glyph still toggles");
	assert.equal(r.start, true, "a drag moves the start along the loop (U27)");
	assert.equal(r.startUndone, true, "one undo step brings it back");
	assert.deepEqual(r.twinClick, [[[-7, 0]]], "a top-row note lands on its twin two rows lower (U28)");
	assert.deepEqual(r.twinMove, [[1, 0]], "a move past the top lands on the twin (U28)");
	assert.equal(r.one, 1, "One Voice is clicked in the Play row (U31)");
	assert.equal(r.play, 1, "Play's word flips Play (U31)");
	assert.equal(r.oct, 1, "dragging the note moves the voice an octave (U32)");
});
