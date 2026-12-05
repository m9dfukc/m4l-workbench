#!/usr/bin/env node
// Layout check for Corral's faces: records what a frame draws and holds it against the layout system (grid.ts).
//   node devices/hocket/proto/corral-face/layout-check.mjs <concept> [--theme light|dark] [--json out.json] [--quiet]
// It opens <concept>/index.html in headless Chromium (muted, never plays), with Max's own Ableton Sans, and for a list
// of states records every canvas call of one frame of the 1x face: rectangles, texts (with their measured ink), paths.
// A face built from sheet.ts also declares the cell of every text (globalThis.__corralCells); the old face declares none
// and is checked against the family's nominal lines.
// Rules (each violation is one line):
//   font       one size and weight (9.5 / 500); bigger type only in a declared "big" cell
//   pixel      filled rectangles on whole pixels
//   bounds     nothing outside the face; nothing but the background in the 4-px margin
//   panel      every drawing lies inside one panel (the paper or the column), never across an edge
//   baseline   a text's baseline sits on a row (4 + 16 r + 11); free texts only inside the lattice
//   cell       a text's ink stays inside its declared cell (1 px of glyph overhang allowed)
//   align      left / right / centre on the cell's edge, with the cell's padding
//   grid       cells sit on the 4-px quantum and on the rows; chips are 14 px high blocks, text at least 2 px inside
//   collide    two texts never overlap, and never stand closer than 3 px on one baseline
// Faces built from sheet.ts only (they say their layout):
//   edge       one left and one right content edge: every text and block on the paper stays 4 px inside it (the lattice's
//              own lines and bands run to the paper's edge); Follow ends on the lanes' right edge
//   air        the settings sheet covers the lattice's band exactly and keeps 1 px of paper to whatever is below it;
//              every text of the ruler's row starts at least 2 px under the overview line and its window mark
//   crisp      a horizontal or vertical line covers whole pixels (a stroke between two pixel rows blurs at 1x);
//              the lattice's origin and edges are whole pixels
//   next       one cue for what comes next: no frame in the lanes, at most one frame on the lattice
//   contrast   every text on the settings sheet has at least 4.5 : 1 against it
// Exit code 1 when a rule is broken.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const ROW = 16;
const TOP = 4;
const BASE = 11;
const MARGIN = 4;
const H = 169;

/** the states every face is checked in: [name, script run in the page]. Each must leave the page frozen or stopped. */
export const STATES = [
	["play", "HK.scene('minor'); await HK.goto(4.6)"],
	["stop", "HK.scene('minor')"],
	["menu", "HK.scene('minor'); await HK.goto(4.6); HK.view.ui.menu = true"],
	["together", "HK.scene('together'); await HK.goto(HK.core.scenes.together.t ?? 9)"],
	["held", "HK.scene('held'); await HK.goto(HK.core.scenes.held.t ?? 9)"],
	["steps", "HK.scene('steps'); await HK.goto(HK.core.scenes.steps.t ?? 9)"],
	["fence", "HK.scene('fence'); await HK.goto(HK.core.scenes.fence.t ?? 9)"],
	["pentatonic", "HK.scene('pentatonic'); await HK.goto(9.6)"],
	// the longest labels: every Rate 1/16T, every Length 1/16D, sharps and octave -1, the longest scale name
	["longest", "HK.scene('minor'); for (const id of ['pLow','pMid','pHigh']) HK.set(id, HK.core.params.find(p => p.id === id).labels.indexOf('1/16T')); for (const id of ['lLow','lMid','lHigh']) HK.set(id, HK.core.params.find(p => p.id === id).labels.indexOf('1/16D')); for (const id of ['oLow','oMid','oHigh']) HK.set(id, 0); HK.set('play', 1); HK.set('one', 1); HK.set('speed', 3); HK.set('swing', 6); HK.host({ root: 6, scaleName: 'Minor Pentatonic' }); await HK.goto(4.6)"],
	// the shortest values (round 7): every Rate and Length 1/32T, the widest label of the two lists
	["shortest", "HK.scene('minor'); for (const id of ['pLow','pMid','pHigh','lLow','lMid','lHigh']) { const l = HK.core.params.find(p => p.id === id).labels; HK.set(id, Math.max(0, l.indexOf('1/32T'))); } await HK.goto(4.6)"],
	["longest-menu", "HK.scene('minor'); HK.set('play', 1); HK.set('one', 1); HK.set('speed', 3); HK.set('swing', 6); HK.set('notes', 1); HK.set('lap', 2); HK.set('accent', 1); HK.host({ root: 6, scaleName: 'Minor Pentatonic' }); await HK.goto(4.6); HK.view.ui.menu = true"],
	["empty", "HK.scene('minor'); HK.view.edit(s => { s.parts = []; s.hold = -1; })"],
	// the window away from the song; the other body of the Form cells (faces without them ignore it)
	["look", "HK.scene('minor'); await HK.goto(17.6); Object.assign(HK.view.ui, { follow: false, off: 192 })"],
	// 2026-12-05: the pointer on a chord of loop 2 (the start's preview, U27), on a top-row note (the twin's band, U28);
	// One Voice on (U31)
	["start-hover", "HK.scene('minor'); await HK.goto(4.6); const t = HK.view.c.parts[1].ring[3], c = t.up ? [[t.a,t.b],[t.a+1,t.b],[t.a,t.b+1]] : [[t.a+1,t.b],[t.a,t.b+1],[t.a+1,t.b+1]], L = HK.face.layout.lat, p = c.map(([a,b]) => [L.ox + 24*a + 12*b, 52.5 - 20*b]); await HK.hover((p[0][0]+p[1][0]+p[2][0])/3, (p[0][1]+p[1][1]+p[2][1])/3)"],
	["twin-hover", "HK.scene('fifth'); await HK.goto(2.3); await HK.hover(HK.face.layout.lat.ox - 8*24 + 24, 12.5)"],
	["one-on", "HK.scene('minor'); HK.set('one', 1); await HK.goto(4.6)"],
	["outline", "HK.scene('minor'); await HK.goto(17.6); HK.view.edit(s => { s.parts[2].mute = true; }); Object.assign(HK.view.ui, { follow: false, off: 192, form: 'outline' })"],
];

// ---- in the page: record one frame ------------------------------------------------------------------------------------
const RECORDER = `
(() => {
	const P = CanvasRenderingContext2D.prototype;
	const cv = document.querySelector('#only') ;
	const rec = (globalThis.__rec = { ops: [], path: null });
	const mine = (g) => g.canvas === cv;
	const wrap = (name, fn) => { const o = P[name]; P[name] = function (...a) { if (mine(this)) fn(this, a); return o.apply(this, a); }; };
	const pt = (x, y) => { const p = rec.path; if (!p) return; p.x0 = Math.min(p.x0, x); p.y0 = Math.min(p.y0, y); p.x1 = Math.max(p.x1, x); p.y1 = Math.max(p.y1, y); };
	wrap('fillRect', (g, [x, y, w, h]) => rec.ops.push({ t: 'rect', x, y, w, h, c: g.fillStyle }));
	wrap('fillText', (g, [s, x, y]) => { const m = g.measureText(s); const f = /(?:(bold|\\d+) )?([\\d.]+)px/.exec(g.font) || []; rec.ops.push({ t: 'text', s, x, y, w: m.width, l: -m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent, size: +f[2], weight: f[1] === 'bold' ? 700 : +(f[1] || 400), c: g.fillStyle }); });
	wrap('beginPath', () => (rec.path = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, rects: [], segs: [], at: null }));
	wrap('rect', (g, [x, y, w, h]) => { pt(x, y); pt(x + w, y + h); rec.path && rec.path.rects.push([x, y, w, h]); });
	wrap('roundRect', (g, [x, y, w, h]) => { pt(x, y); pt(x + w, y + h); });
	wrap('moveTo', (g, [x, y]) => { pt(x, y); if (rec.path) rec.path.at = [x, y]; });
	wrap('lineTo', (g, [x, y]) => { pt(x, y); const p = rec.path; if (p) { if (p.at) p.segs.push([p.at[0], p.at[1], x, y]); p.at = [x, y]; } });
	wrap('arc', (g, [x, y, r]) => { pt(x - r, y - r); pt(x + r, y + r); });
	wrap('fill', (g) => { const p = rec.path; if (p && p.x1 >= p.x0) rec.ops.push({ t: 'fill', x: p.x0, y: p.y0, w: p.x1 - p.x0, h: p.y1 - p.y0, rects: p.rects.slice(), c: g.fillStyle }); });
	wrap('stroke', (g) => { const p = rec.path; const e = g.lineWidth / 2; if (p && p.x1 >= p.x0) rec.ops.push({ t: 'stroke', x: p.x0, y: p.y0, w: p.x1 - p.x0, h: p.y1 - p.y0, lw: g.lineWidth, c: g.strokeStyle, segs: p.segs.slice() }); });
})();`;
const frameOf = (script) => `
	${script};
	globalThis.__corralCells = [];
	__rec.ops.length = 0;
	HK.view.redraw();
	await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
	out[name] = { ops: __rec.ops.slice(), cells: globalThis.__corralCells.slice() };
`;

export function record(concept, theme = "light") {
	const html = join(here, "..", concept, "index.html");
	const body = STATES.map(([name, script]) => `{ const name = ${JSON.stringify(name)}; try { ${frameOf(script)} } catch (e) { out[name] = { error: String(e) }; } }`).join("\n");
	const expr = `(async () => { ${RECORDER}\n const out = { width: HK.face.width, layout: HK.face.layout ?? null };\n ${body}\n return out; })()`;
	const tmp = join(process.env.TMPDIR || "/tmp", `layout-${concept}-${process.pid}.png`);
	const r = spawnSync(process.execPath, [join(here, "..", "shoot.mjs"), html, tmp, "--w", "760", "--h", "200", "--theme", theme, "--query", "face=1&font=live", "--eval", expr], { encoding: "utf8", maxBuffer: 1 << 28 });
	const line = r.stderr.split("\n").find((l) => l.startsWith("[eval] "));
	if (!line) throw new Error(`layout-check: no result from ${concept}\n${r.stderr.slice(0, 2000)}`);
	return JSON.parse(line.slice(7));
}

// ---- the rules --------------------------------------------------------------------------------------------------------
const near = (a, b, tol = 0.51) => Math.abs(a - b) <= tol;
const whole = (x) => Math.abs(x - Math.round(x)) < 1e-6;
const onRow = (y) => (y - TOP) % ROW === 0;
const inkOf = (t) => ({ x0: t.x + t.l, x1: t.x + t.r, y0: t.y - t.a, y1: t.y + t.d });

/** panels of a face: sheet.ts faces say theirs; the old face has the family's (paper 584, column 112) */
function panelsOf(width, layout) {
	if (layout) {
		const p = [{ name: "paper", x0: layout.paper.x, x1: layout.paper.x + layout.paper.w }];
		if (layout.col) p.push({ name: "column", x0: layout.col.x, x1: layout.col.x + layout.col.w });
		return p;
	}
	return [{ name: "paper", x0: 4, x1: 588 }, { name: "column", x0: 604, x1: 716 }];
}

export function check(frame, width, layout) {
	const out = [];
	const bad = (rule, what) => out.push(`${rule.padEnd(8)} ${what}`);
	if (frame.error) return [`error    ${frame.error}`];
	// the frame starts with the background
	let start = 0;
	frame.ops.forEach((o, i) => {
		if (o.t === "rect" && o.x === 0 && o.y === 0 && o.w === width && o.h === H) start = i;
	});
	const ops = frame.ops.slice(start + 1);
	const texts = ops.filter((o) => o.t === "text");
	const cells = frame.cells ?? [];
	const panels = panelsOf(width, layout);
	const fmt = (o) => (o.t === "text" ? `"${o.s}" at ${+o.x.toFixed(2)}, ${+o.y.toFixed(2)}` : `${o.t} ${+o.x.toFixed(2)}, ${+o.y.toFixed(2)}, ${+o.w.toFixed(2)} × ${+o.h.toFixed(2)}`);

	// font
	const bigCells = cells.filter((c) => c.kind === "big");
	for (const t of texts) {
		const big = bigCells.some((c) => c.text === t.s && t.x >= c.x && t.x <= c.x + c.w && t.y > c.y && t.y < c.y + c.h);
		if (big ? t.size !== 19 || t.weight !== 500 : t.size !== 9.5 || t.weight !== 500) bad("font", `${fmt(t)}: ${t.size} px, weight ${t.weight}`);
	}
	// pixel
	for (const o of ops) {
		if (o.t === "rect" && ![o.x, o.y, o.w, o.h].every(whole)) bad("pixel", fmt(o));
		if (o.t === "fill") for (const r of o.rects) if (!r.every(whole)) bad("pixel", `rect in path ${r.map((n) => +n.toFixed(2)).join(", ")}`);
	}
	// bounds and panel
	for (const o of ops) {
		const b = o.t === "text" ? inkOf(o) : { x0: o.x, x1: o.x + o.w, y0: o.y, y1: o.y + o.h };
		// a glyph's ink may hang up to 1 px over its advance (side bearings): Max aligns text by its advance too
		const e = o.t === "text" ? 1 : 0.01;
		if (b.x0 < MARGIN - e || b.y0 < MARGIN - 0.01 || b.x1 > width - MARGIN + e || b.y1 > H - 1 - MARGIN + 0.01) {
			bad("bounds", `${fmt(o)} reaches ${+b.x0.toFixed(1)}..${+b.x1.toFixed(1)}, ${+b.y0.toFixed(1)}..${+b.y1.toFixed(1)} (face 4..${width - 4}, 4..164)`);
			continue;
		}
		if (!panels.some((p) => b.x0 >= p.x0 - e && b.x1 <= p.x1 + e)) bad("panel", `${fmt(o)} spans ${+b.x0.toFixed(1)}..${+b.x1.toFixed(1)}: in no panel (${panels.map((p) => `${p.name} ${p.x0}..${p.x1}`).join(", ")})`);
	}
	// cells: grid
	for (const c of cells) {
		if (c.kind === "big") {
			if (c.w !== 28 || c.h !== 32 || !onRow(c.y) || c.x % 4) bad("grid", `big cell ${c.id} ${c.x}, ${c.y}, ${c.w} × ${c.h}`);
			continue;
		}
		if (!onRow(c.y)) bad("grid", `cell ${c.id} at y ${c.y} is on no row`);
		// (a chip's block is its text plus 4 px on each side, so only its row is on the grid)
		if (c.kind === "row" && (c.x % 4 || c.w % 4)) bad("grid", `cell ${c.id} x ${c.x}, w ${c.w} is off the 4-px quantum`);
	}
	// cells: each has its text; ink inside; aligned
	const used = new Set();
	for (const c of cells) {
		const by = c.kind === "big" ? null : c.y + BASE;
		const cand = texts.filter((t) => !used.has(t) && t.s === c.text && (by === null ? t.y > c.y && t.y < c.y + c.h : t.y === by) && t.x >= c.x - 60 && t.x <= c.x + c.w + 60);
		const want = c.align === "left" ? c.x + c.pad : c.align === "right" ? c.x + c.w - c.pad : c.x + c.w / 2;
		const at = (t) => (c.align === "left" ? t.x : c.align === "right" ? t.x + t.w : t.x + t.w / 2);
		cand.sort((a, b) => Math.abs(at(a) - want) - Math.abs(at(b) - want));
		const t = cand[0];
		if (!t) {
			bad("cell", `cell ${c.id}: no text "${c.text}" on its baseline`);
			continue;
		}
		used.add(t);
		t.cell = c;
		if (!near(at(t), want)) bad("align", `${fmt(t)}: ${c.align} edge at ${+at(t).toFixed(2)}, cell ${c.id} wants ${want}`);
		const k = inkOf(t);
		if (k.x0 < c.x - 1 || k.x1 > c.x + c.w + 1) bad("cell", `${fmt(t)}: ink ${+k.x0.toFixed(1)}..${+k.x1.toFixed(1)} leaves cell ${c.id} ${c.x}..${c.x + c.w}`);
		if (c.kind === "chip" && (k.x0 - c.x < 2 || c.x + c.w - k.x1 < 2)) bad("grid", `${fmt(t)}: less than 2 px inside its chip ${c.x}..${c.x + c.w} (ink ${+k.x0.toFixed(1)}..${+k.x1.toFixed(1)})`);
	}
	// baseline: texts without a cell
	const lattice = layout ? { x0: layout.paper.x, x1: layout.paper.x + layout.paper.w, y1: layout.bands?.lattice[1] ?? 92 } : { x0: 4, x1: 588, y1: 108 };
	for (const t of texts) {
		if (t.cell) continue;
		if (!whole(t.x) || !whole(t.y)) bad("pixel", `${fmt(t)}: not on whole pixels`);
		const k = inkOf(t);
		const free = k.x0 >= lattice.x0 && k.x1 <= lattice.x1 && k.y1 <= lattice.y1;
		if (free) continue;
		if ((t.y - TOP - BASE) % ROW !== 0) bad("baseline", `${fmt(t)}: baseline ${t.y} is on no row (rows have ${[0, 1, 2].map((r) => TOP + BASE + ROW * r).join(", ")}, ...)`);
		else if (layout) bad("cell", `${fmt(t)}: a text outside the lattice without a declared cell`);
	}
	// collide
	for (let i = 0; i < texts.length; i++)
		for (let j = i + 1; j < texts.length; j++) {
			const a = inkOf(texts[i]);
			const b = inkOf(texts[j]);
			const gx = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1);
			const overlapY = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5;
			if (!overlapY) continue;
			if (gx < -0.5) bad("collide", `${fmt(texts[i])} and ${fmt(texts[j])} overlap by ${(-gx).toFixed(1)} px`);
			else if (gx < 3 && texts[i].y === texts[j].y) bad("collide", `${fmt(texts[i])} and ${fmt(texts[j])} stand ${gx.toFixed(1)} px apart`);
		}
	if (layout) refined(ops, cells, layout, bad, fmt);
	return out;
}

const lum = (c) => {
	const m = /^#([0-9a-f]{6})$/i.exec(c);
	if (!m) return null;
	const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
	const [x, y] = [lum(a), lum(b)];
	return x === null || y === null ? null : (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** the rules of the refinement (edge, air, crisp, next, contrast); the numbers come from the face's own layout */
function refined(ops, cells, layout, bad, fmt) {
	const P = layout.paper;
	const [e0, e1] = [P.x + 4, P.x + P.w - 4];
	const LAT1 = layout.bands?.lattice[1] ?? TOP + 5 * ROW; // the lattice's band
	const LANES = TOP + 7 * ROW;
	const paperAt = ops.findIndex((o) => o.t === "rect" && o.x === P.x && o.y === TOP && o.w === P.w);
	const paper = paperAt >= 0 ? ops[paperAt].c : null;
	const sheetAt = ops.findIndex((o, i) => i > paperAt && o.t === "rect" && o.x === layout.menu.x && o.w === layout.menu.w && o.y === TOP && o.h < H - 2 * TOP - 1 && o.c !== paper);
	const sheet = sheetAt >= 0 ? ops[sheetAt] : null;
	if (sheet && layout.bands && (sheet.y !== layout.bands.lattice[0] || sheet.y + sheet.h !== layout.bands.lattice[1])) bad("air", `the settings sheet covers y ${sheet.y}..${sheet.y + sheet.h}, the lattice's band is ${layout.bands.lattice.join("..")}`);
	// sheet (2026-12-05, after the user rejected a sheet that reached into the column, and a block behind the glyph):
	// the settings surface is one rectangle; nothing else on the face is filled with its colour
	if (sheet)
		for (const o of ops) {
			if (o === sheet || o.c !== sheet.c || (o.t !== "rect" && o.t !== "fill")) continue;
			const rs = o.t === "rect" ? [[o.x, o.y, o.w, o.h]] : o.rects;
			for (const r of rs) if (r[0] < sheet.x || r[1] < sheet.y || r[0] + r[2] > sheet.x + sheet.w || r[1] + r[3] > sheet.y + sheet.h) bad("sheet", `a block in the sheet's colour at ${r[0]}, ${r[1]} (${r[2]} x ${r[3]}) outside the sheet`);
		}
	// every drawn block as a box: [x0, y0, x1, y1, colour, index, op]
	const boxes = [];
	ops.forEach((o, i) => {
		if (o.t === "rect") boxes.push([o.x, o.y, o.x + o.w, o.y + o.h, o.c, i, o]);
		else if (o.t === "fill") for (const r of o.rects) boxes.push([r[0], r[1], r[0] + r[2], r[1] + r[3], o.c, i, o]);
		else if (o.t === "text") {
			const k = inkOf(o);
			boxes.push([k.x0, k.y0, k.x1, k.y1, o.c, i, o]);
		}
	});
	const onPaper = (b) => b[0] < P.x + P.w && b[2] > P.x;
	// edge
	for (const b of boxes) {
		if (!onPaper(b) || b[4] === paper || b[2] - b[0] >= P.w || (sheet && b[6] === sheet)) continue;
		if (b[6].t !== "text" && b[3] <= LAT1 && (!sheet || b[5] < sheetAt)) continue; // the lattice runs to the paper's edge
		const tol = b[6].t === "text" ? 1 : 0.01;
		if (b[0] < e0 - tol || b[2] > e1 + tol) bad("edge", `${fmt(b[6])} reaches ${+b[0].toFixed(1)}..${+b[2].toFixed(1)}: outside the content edges ${e0}..${e1}`);
	}
	const follow = cells.find((c) => c.id === "follow");
	if (follow && follow.x + follow.w !== layout.lanes.x + layout.lanes.w) bad("edge", `Follow ends at ${follow.x + follow.w}, the lanes at ${layout.lanes.x + layout.lanes.w}`);
	// air
	if (sheet) {
		const y1 = sheet.y + sheet.h;
		for (const b of boxes) {
			// whatever was drawn before the sheet and lies under it is hidden; what crosses its lower edge is cut
			if (b[6] === sheet || !onPaper(b) || b[4] === paper || b[4] === sheet.c || b[3] <= y1) continue;
			// The sheet covers the lattice's band to its last pixel row (user, 2026-12-05), so the ruler's row starts right
			// under it: one pixel row of paper must stay between the sheet and whatever comes next.
			if (b[1] < y1 && b[3] > y1) bad("air", `${fmt(b[6])} crosses the sheet's lower edge ${y1}`);
			else if (b[1] >= y1 && b[1] < y1 + 1) bad("air", `${fmt(b[6])} touches the settings sheet (1 px of paper wanted)`);
		}
	}
	// air, in the ruler's row: 2 px between the overview (its line and its window mark) and every text of the row
	const B = layout.bands;
	if (B) {
		const over = boxes.filter((b) => b[6].t !== "text" && b[4] !== paper && onPaper(b) && b[1] >= B.overview[0] - 2 && b[3] <= B.ruler[0] + 5 && b[3] - b[1] <= 4);
		const low = Math.max(-1, ...over.map((b) => b[3]));
		if (low > B.overview[1]) bad("air", `the overview reaches y ${low}, its band ends at ${B.overview[1]}`);
		for (const b of boxes) {
			if (b[6].t !== "text" || !onPaper(b) || b[6].y < B.ruler[0] || b[6].y > B.ruler[1]) continue;
			// what counts is the line over the text, 2 px to each side
			const mine = Math.max(-1, ...over.filter((o) => o[0] < b[2] + 2 && o[2] > b[0] - 2).map((o) => o[3]));
			if (mine >= 0 && b[1] - mine < 2) bad("air", `${fmt(b[6])}: its ink starts ${(b[1] - mine).toFixed(2)} px under the overview line (2 px wanted)`);
		}
	}
	// crisp
	for (const o of ops) {
		if (o.t !== "stroke") continue;
		// a stroked line is crisp when its width covers whole pixels: its centre minus half its width is a whole number
		const n = (o.segs ?? []).filter((s) => (s[1] === s[3] && s[0] !== s[2] && !whole(s[1] - o.lw / 2)) || (s[0] === s[2] && s[1] !== s[3] && !whole(s[0] - o.lw / 2))).length;
		if (n) bad("crisp", `${fmt(o)}: ${n} horizontal or vertical line${n > 1 ? "s" : ""} of width ${o.lw} between two pixel rows`);
	}
	const lat = layout.lat ?? {};
	for (const k of ["ox", "x0", "x1"]) if (k in lat && !whole(lat[k])) bad("crisp", `lattice ${k} = ${lat[k]} is not a whole pixel`);
	// next
	const hl = boxes.filter((b) => b[6].t !== "text" && b[3] - b[1] === 1 && b[2] - b[0] >= 3 && b[4] !== paper && (!sheet || b[5] < sheetAt || b[1] >= sheet.y + sheet.h));
	const pairs = (list, d) => list.filter((a) => list.some((b) => b[0] === a[0] && b[2] === a[2] && b[1] - a[1] === d && b[4] === a[4]));
	for (const a of hl.filter((b) => b[1] >= LANES)) if (hl.some((b) => b !== a && b[0] === a[0] && b[2] === a[2] && b[1] > a[1] && b[1] - a[1] <= 12 && b[4] === a[4])) bad("next", `a frame in the lanes at ${a[0]}, ${a[1]} (${a[2] - a[0]} px wide)`);
	const frames = pairs(hl.filter((b) => b[3] <= LAT1), 14);
	if (frames.length > 1) bad("next", `${frames.length} frames on the lattice: one cue for what comes next`);
	// contrast
	if (sheet)
		for (const o of ops.slice(sheetAt + 1)) {
			if (o.t !== "text" || o.y < sheet.y || o.y > sheet.y + sheet.h || o.x < sheet.x || o.x > sheet.x + sheet.w) continue;
			// a chosen word may stand on its own block: take the last block drawn under it
			const k = inkOf(o);
			const i = ops.indexOf(o);
			const under = boxes.filter((b) => b[5] > sheetAt && b[5] < i && b[6].t !== "text" && b[0] <= k.x0 + 1 && b[2] >= k.x1 - 1 && b[1] <= k.y0 + 1 && b[3] >= k.y1 - 1).pop();
			const r = contrast(o.c, under ? under[4] : sheet.c);
			if (r !== null && r < 4.5) bad("contrast", `${fmt(o)}: ${r.toFixed(2)} : 1 on the settings sheet`);
		}
}

/** what a frame's texts are made of: sizes, weights, the x of their left and right ink edges per baseline (for the audit) */
export function describe(frame, width) {
	let start = 0;
	frame.ops.forEach((o, i) => {
		if (o.t === "rect" && o.x === 0 && o.y === 0 && o.w === width && o.h === H) start = i;
	});
	const texts = frame.ops.slice(start + 1).filter((o) => o.t === "text");
	const fonts = {};
	for (const t of texts) fonts[`${t.size}/${t.weight}`] = (fonts[`${t.size}/${t.weight}`] ?? 0) + 1;
	const rows = {};
	for (const t of texts.filter((t) => t.x >= 596)) (rows[t.y] ??= []).push(`${t.s} [${+(t.x + t.l).toFixed(1)}..${+(t.x + t.r).toFixed(1)}]`);
	return { fonts, rows };
}

// ---- command line -------------------------------------------------------------------------------------------------------
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const args = process.argv.slice(2);
	const concept = args.find((a) => !a.startsWith("--"));
	if (!concept) {
		console.error("usage: layout-check.mjs <concept> [--theme light|dark] [--json out.json] [--describe]");
		process.exit(2);
	}
	const theme = args.includes("--theme") ? args[args.indexOf("--theme") + 1] : "light";
	const rec = record(concept, theme);
	if (args.includes("--json")) writeFileSync(args[args.indexOf("--json") + 1], JSON.stringify(rec));
	let total = 0;
	for (const [name] of STATES) {
		const v = check(rec[name], rec.width, rec.layout);
		total += v.length;
		const n = rec[name].ops ? rec[name].ops.filter((o) => o.t === "text").length : 0;
		console.log(`${concept} / ${name}: ${v.length ? v.length + " broken" : "ok"} (${n} texts, ${rec[name].cells?.length ?? 0} cells)`);
		for (const l of v) console.log("  " + l);
		if (args.includes("--describe")) {
			const d = describe(rec[name], rec.width);
			console.log("  fonts (size/weight: texts): " + JSON.stringify(d.fonts));
			for (const y of Object.keys(d.rows).sort((a, b) => a - b)) console.log(`  column baseline ${y}${(y - 15) % 16 ? " (off the rows)" : ""}: ${d.rows[y].join("  ")}`);
		}
	}
	console.log(`${concept}: ${total} violations in ${STATES.length} states`);
	process.exit(total ? 1 : 0);
}
