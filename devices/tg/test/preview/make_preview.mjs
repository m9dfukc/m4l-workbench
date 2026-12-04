#!/usr/bin/env node
// Preview of tg's face without Max: runs the real bundles (devices/tg/tg_paint_*.js, tg_voices.js,
// tg_scope.js) against a recording mgraphics and writes their drawing as flat ops (filled polygons,
// stroked polylines, text) in face pixels, one scene per state, for render_preview.py to rasterise.
// The face boxes are those of face revision 5 (828 px since G42, no meter; docs/gui.md §3, the rects of
// scripts/check_shell.py EXPECT / PANELS / LABELS / CAPTIONS / RESETS / DICE; not read from the .amxd):
// the row resets in front of Value / Level / Sync, the dice one px lower, Sync On as a power glyph
// (536 112) that dims Sync Length and its "Sync Len" caption, Hard Sync above the Phase box (592 128, no
// Phase caption), Reverb On as a power glyph on the same row (652 112) that dims the reverb's controls and
// captions, DC above the three-step AA number box (770 128 / 770 147). Panels and label comments
// are drawn here approximately, every painter and both displays by their own code. Demo state
// follows the approved mock-up (build/tg/design/make_v7.py): values, oscillators, table, sync menus; the
// ring buffer holds Lissajous-like figures and a stereo figure for the L/R view. The displays are driven
// through their real message interface (buffers, channel, onidle, onclick, tick) and their outlets are
// routed as the shell would (hover / select between the displays, flash -> the Sync menus' tricolor);
// tg A's shell sends `xyinside 1` to the voices display (the X/Y factor is drawn inside it; the Sync
// menus' values reach it as `sync<k>`) and `contrast 1`, `trail 1`, `lrswitch 1` to the scope (the
// scope's line trail at the levels of the bundle, scope_model.ts TRAIL_LO / TRAIL_HI).
//
//   node devices/tg/test/preview/make_preview.mjs METRICS.json OUT.json
// METRICS.json: advance widths of Ableton Sans Medium / Bold (render_preview.py writes it).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const dev = join(here, "..", "..");
const [metricsPath, outPath] = process.argv.slice(2);
if (!metricsPath || !outPath) {
	console.error("usage: node make_preview.mjs METRICS.json OUT.json");
	process.exit(2);
}
const METRICS = JSON.parse(readFileSync(metricsPath, "utf8"));
const W = 828; // r2c (gui.md §1, unchanged through r5): the page column 18 px, everything right of the Voices panel 12 px left
const H = 169;

function textWidth(s, size, bold) {
	const m = bold ? METRICS.bold : METRICS.medium;
	let u = 0;
	for (const ch of String(s)) u += m.adv[ch.codePointAt(0)] ?? m.dflt;
	return (u / m.upm) * size;
}

// ---- recording mgraphics (cairo-like path model, flattened) ----------------------------------------

function recorder(ops, ox, oy, w, h) {
	let path = [];
	let cur = null;
	let cp = null;
	let color = [0, 0, 0, 1];
	let lw = 1;
	let cap = "butt";
	let join = "miter";
	let size = 10;
	let bold = false;
	const stack = [];
	const P = (x, y) => [x + ox, y + oy];
	const moveTo = (x, y) => {
		cur = { pts: [P(x, y)], closed: false };
		path.push(cur);
		cp = [x, y];
	};
	const lineTo = (x, y) => {
		if (!cur) {
			if (cp) moveTo(cp[0], cp[1]);
			else return moveTo(x, y);
		}
		cur.pts.push(P(x, y));
		cp = [x, y];
	};
	const arcPts = (xc, yc, r, a1, a2) => {
		const n = Math.max(4, Math.ceil(Math.abs(a2 - a1) * Math.max(r, 1) * 1.5));
		for (let i = 0; i <= n; i++) {
			const a = a1 + ((a2 - a1) * i) / n;
			const x = xc + Math.cos(a) * r;
			const y = yc + Math.sin(a) * r;
			if (i === 0 && !cur) moveTo(x, y);
			else lineTo(x, y);
		}
	};
	const closed = (pts) => {
		cur = { pts: pts.map(([x, y]) => P(x, y)), closed: true };
		path.push(cur);
		cp = pts[0];
		cur = null;
	};
	const ellipsePts = (x, y, ew, eh, n = 40) => {
		const out = [];
		for (let i = 0; i < n; i++) {
			const a = (i / n) * 2 * Math.PI;
			out.push([x + ew / 2 + (Math.cos(a) * ew) / 2, y + eh / 2 + (Math.sin(a) * eh) / 2]);
		}
		return out;
	};
	const take = () => {
		const p = path;
		path = [];
		cur = null;
		return p;
	};
	const mg = {
		size: [w, h],
		relative_coords: 0,
		autofill: 0,
		init() {},
		redraw() {},
		set_source_rgba(r, g, b, a) {
			if (Array.isArray(r)) [r, g, b, a] = r;
			color = [r, g, b, a ?? 1];
		},
		set_source_rgb(r, g, b) {
			if (Array.isArray(r)) [r, g, b] = r;
			color = [r, g, b, 1];
		},
		set_line_width(x) {
			lw = x;
		},
		set_line_cap(c) {
			cap = c;
		},
		set_line_join(j) {
			join = j;
		},
		move_to: moveTo,
		line_to: lineTo,
		rel_line_to(dx, dy) {
			lineTo((cp?.[0] ?? 0) + dx, (cp?.[1] ?? 0) + dy);
		},
		curve_to(x1, y1, x2, y2, x3, y3) {
			const [x0, y0] = cp ?? [x1, y1];
			for (let i = 1; i <= 16; i++) {
				const t = i / 16;
				const u = 1 - t;
				lineTo(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3);
			}
		},
		arc(xc, yc, r, a1, a2) {
			while (a2 < a1) a2 += 2 * Math.PI;
			arcPts(xc, yc, r, a1, a2);
		},
		arc_negative(xc, yc, r, a1, a2) {
			while (a2 > a1) a2 -= 2 * Math.PI;
			arcPts(xc, yc, r, a1, a2);
		},
		rectangle(x, y, rw, rh) {
			closed([
				[x, y],
				[x + rw, y],
				[x + rw, y + rh],
				[x, y + rh],
			]);
		},
		rectangle_rounded(x, y, rw, rh, ow, oh) {
			const rx = Math.max(0, Math.min(ow / 2, rw / 2));
			const ry = Math.max(0, Math.min(oh / 2, rh / 2));
			const pts = [];
			const corner = (cx, cy, a0) => {
				for (let i = 0; i <= 6; i++) {
					const a = a0 + ((Math.PI / 2) * i) / 6;
					pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
				}
			};
			corner(x + rw - rx, y + ry, -Math.PI / 2);
			corner(x + rw - rx, y + rh - ry, 0);
			corner(x + rx, y + rh - ry, Math.PI / 2);
			corner(x + rx, y + ry, Math.PI);
			closed(pts);
		},
		ellipse(x, y, ew, eh) {
			closed(ellipsePts(x, y, ew, eh));
		},
		close_path() {
			if (cur) {
				cur.closed = true;
				const [sx, sy] = cur.pts[0];
				cp = [sx - ox, sy - oy];
				cur = null;
			}
		},
		new_path() {
			take();
		},
		fill() {
			ops.push({ t: "fill", c: color, polys: take().map((s) => s.pts) });
		},
		fill_preserve() {
			ops.push({ t: "fill", c: color, polys: path.map((s) => s.pts) });
		},
		stroke() {
			ops.push({ t: "stroke", c: color, w: lw, cap, join, lines: take().map((s) => ({ pts: s.pts, closed: s.closed })) });
		},
		stroke_preserve() {
			ops.push({ t: "stroke", c: color, w: lw, cap, join, lines: path.map((s) => ({ pts: s.pts, closed: s.closed })) });
		},
		select_font_face(name) {
			bold = /Bold/.test(String(name));
		},
		set_font_size(s) {
			size = s;
		},
		text_measure(s) {
			return [textWidth(s, size, bold), size];
		},
		show_text(s) {
			const [x, y] = cp ?? [0, 0];
			ops.push({ t: "text", c: color, s: String(s), x: x + ox, y: y + oy, size, bold });
		},
		save() {
			stack.push([ox, oy]);
		},
		restore() {
			[ox, oy] = stack.pop() ?? [ox, oy];
		},
		translate(dx, dy) {
			ox += dx;
			oy += dy;
		},
		identity_matrix() {},
	};
	return mg;
}

// ---- palette of the surroundings (mock-up / kit.ts values) -------------------------------------------

const hex = (h, a = 1) => {
	const n = parseInt(h.replace("#", ""), 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a];
};
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const SURR = {
	dark: { bg: hex("#363636"), panel: hex("#424242"), label: hex("#b0b0b0"), field: hex("#262626"), fg: [0.8, 0.8, 0.8, 1], accent: hex("#ffad56") },
	light: { bg: hex("#a5a5a5"), panel: hex("#989898"), label: hex("#262626"), field: hex("#dedede"), fg: [0.12, 0.12, 0.12, 1], accent: hex("#c47800") },
};

// ---- the face (gui.md §3) ---------------------------------------------------------------------------

// r2: 22 choices (triplets, straight, dotted, Off, then "Man <note>" appended per voice)
const SYNC_ITEMS = ["1/32T", "1/16T", "1/8T", "1/4T", "1/2T", "1/1T", "1/32", "1/16", "1/8", "1/4", "1/2", "1/1", "2/1", "4/1",
	"1/32D", "1/16D", "1/8D", "1/4D", "1/2D", "1/1D", "Off"];
const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G"];
const ST = {
	fm: [0.22, 0.31, 0.58, 0.27, 0.66, 0.35, 0.48, 0.18],
	fr: [0.62, 0.4, 0.55, 0.71, 0.3, 0.5, 0.66, 0.45],
	ar: [0.35, 0.58, 0.47, 0.52, 0.64, 0.28, 0.41, 0.7],
	bd: [0.55, 0.6, 0.72, 0.5, 0.8, 0.58, 0.66, 0.52],
	lv: [1.0, 0.8, 0.9, 1.0, 0.7, 1.0, 0.85, 0.6],
	power: 0.504,
	alt: 0.504,
};
const RAW = [0.85, -0.6, 0.3, -0.95, 0.7, -0.2, 0.55, -0.75];
const TBL = [0.62, -0.35, 0.9, -0.8, 0.15, 0.48, -0.66, 0.3];
const SYNC = [7, 16, 20, 2, 20, 9, 21, 20]; // 1/16 1/8D Off 1/8T Off 1/4 Man Off
const CHANS = ["fm", "fr", "ar", "bd"];

const corr = (x, s) => ((x = Math.max(0, x)), (1 - s) * x ** 4 + s * x ** 0.25);
const corr2 = (x, s) => ((x = Math.max(0, x)), (1 - s) * x ** 0.25 + s * x ** 4);

function dial(x, y, name, longname, lo, hi, v, extra = {}) {
	return { kind: "painter", file: "tg_paint_dial.js", rect: [x, y, 52, 48], varname: extra.varname ?? longname.toLowerCase(), value: v,
		attrs: { _parameter_type: 0, _parameter_range: [lo, hi], _parameter_shortname: name, _parameter_unitstyle: extra.unitstyle ?? 1, _parameter_units: extra.units ?? "", _parameter_exponent: extra.exponent ?? 1 } };
}
function numbox(x, y, w, v, attrs, varname = "") {
	return { kind: "painter", file: "tg_paint_number.js", rect: [x, y, w, 15], value: v, varname, attrs: { _parameter_type: 0, _parameter_range: [0, 1], _parameter_unitstyle: 1, ...attrs } };
}
function comment(x, y, w, s, opts = {}) {
	return { kind: "comment", rect: [x, y, w, 13], text: s, center: !!opts.center, dim: !!opts.dim };
}

/** A painter live.text: a glyph ("Power", "Reset", "Dice<n>") or a caption ("~<text>", drawn inactive at active 0). */
function textbox(x, y, w, h, varname, value, text, attrs = {}) {
	return { kind: "painter", file: "tg_paint_toggle.js", rect: [x, y, w, h], value, varname, attrs: { text, texton: text, ...attrs } };
}
const DIMMED = (off) => ({ tricolor: [0, 1, 1, off ? 1 : 0] }); // the shell's inactive look of a power glyph's group

const COLW = 18; // r2c page column (x 340): Edit Mode tab 340 7 18 49, the dice 18 x 15
const S = -12; // r2c: everything right of the Voices panel moves left by 12 px (v0.1 rects + S)

function faceBoxes(sc) {
	const ch = CHANS[sc.chan];
	const V = sc.vals ?? ST;
	const syncOff = !!sc.syncOff;
	const rvOff = !!sc.reverbOff;
	const b = [];
	for (const r of [[4, 4, 370 + S, 161], [378 + S, 4, 164, 161], [546 + S, 4, 112, 161], [662 + S, 4, 112, 161], [778 + S, 4, 58, 161]]) b.push({ kind: "panel", rect: r });
	// voices panel
	b.push(comment(8, 4, 38, "Osc"), comment(8, 16, 38, "Table"));
	b.push({ kind: "painter", file: "tg_paint_tab.js", rect: [8, 35, 38, 60], value: sc.chan, varname: "edit_channel",
		attrs: { _parameter_type: 2, _parameter_range: ["FM", "Freq", "Amp", "Band"], num_lines_presentation: 4, multiline: 1 } });
	b.push({ kind: "voices", rect: [48, 7, 288, 94] });
	b.push(comment(8, 103, 38, "Value"), comment(8, 125, 38, "Level"), comment(8, 146, 38, "Sync"));
	// r3: a row reset (glyph) between each row label and its row
	[104, 125, 147].forEach((y, i) => b.push(textbox(36, y, 11, 15, "reset", sc.resetPressed === i ? 1 : 0, "Reset")));
	for (let k = 0; k < 8; k++) {
		b.push(numbox(48 + 36 * k, 104, 34, V[ch][k], {}, `${ch}${k + 1}`));
		b.push({ kind: "painter", file: "tg_paint_dial.js", rect: [52 + 36 * k, 121, 25, 23], value: ST.lv[k], varname: `lvl${k + 1}`, attrs: { _parameter_type: 0, _parameter_range: [0, 1] } });
		b.push({ kind: "painter", file: "tg_paint_sync.js", rect: [48 + 36 * k, 147, 34, 15], value: SYNC[k], varname: `sync${k + 1}`,
			attrs: { _parameter_type: 2, _parameter_range: [...SYNC_ITEMS, `Man ${NOTES[k]}`], tricolor: sc.flash?.[k] ? [1, 0, 1, 1] : [1, 0, 1, 0] } });
	}
	// r2c page column: the Edit Mode tab (icons 10 x 11), a frameless die per row (Value, Level, Sync; r3: one
	// px lower, on the rows' axis); no "XY" comments (the factor is inside the voices display), no Trig
	b.push({ kind: "painter", file: "tg_paint_tab.js", rect: [340, 7, COLW, 49], value: sc.mode ?? 0, varname: "edit_mode",
		attrs: { _parameter_type: 2, _parameter_range: ["Draw", "Morph", "Rand"], num_lines_presentation: 3, multiline: 1 } });
	for (const [y, v, label] of [[105, "dice_value", "Dice2"], [126, "dice_level", "Dice3"], [148, "dice_sync", "Dice4"]])
		b.push(textbox(340, y, COLW, 15, v, sc.pressed === v ? 1 : 0, label));
	// scope panel
	b.push({ kind: "scope", rect: [380 + S, 6, 160, 157] });
	// perform panel; r4 (F5): Sync On is a power glyph at 536 112 that dims Sync Length and its caption (a painter
	// caption, r5: "Sync Len"); r5 (F10): Hard Sync right above the Phase box, Phase's caption gone
	const px = 550 + S;
	b.push(dial(px, 6, "X", "macx", 0, 0.7, sc.macx), dial(px + 54, 6, "Y", "macy", 0, 0.7, sc.macy));
	b.push(dial(px, 58, "FM", "power", 0, 1, ST.power), dial(px + 54, 58, "Read", "alt", 0, 1, sc.alt ?? ST.alt));
	b.push(textbox(px, 128, 52, 13, "lbl_synclen", 0, "~Sync Len", { active: syncOff ? 0 : 1 }));
	b.push(numbox(px, 147, 52, 3, { _parameter_type: 2, _parameter_range: ["×8", "×4", "×2", "×1", "×½", "×¼", "×⅛"], ...DIMMED(syncOff) }, "synclen"));
	b.push(numbox(px + 54, 147, 52, 0, { _parameter_range: [-1, 1] }, "syncphase"));
	b.push(textbox(px + 54, 128, 52, 15, "xsyncfm", sc.hardOn ? 1 : 0, "Hard"));
	b.push(textbox(536, 112, 15, 15, "syncon", syncOff ? 0 : 1, "Power"));
	// reverb panel (working ranges); r3: Reverb On is a power glyph (r4 F8: on Sync's row, 652 112) that dims the
	// reverb's controls and its captions
	const rx = 666 + S;
	b.push(dial(rx, 6, "Size", "rvsize", -48, 60, 12, { unitstyle: 9, units: "%0.0f" }), dial(rx + 54, 6, "Decay", "rvdecay", 0, 120, 36, { unitstyle: 9, units: "%0.0f" }));
	b.push(dial(rx, 58, "Mod", "rvmod", 0, 2, 0.5), dial(rx + 54, 58, "Mix", "rvmix", 0, 100, 30, { unitstyle: 5 }));
	for (const e of b.slice(-4)) e.attrs = { ...e.attrs, ...DIMMED(rvOff) };
	b.push(textbox(rx, 128, 52, 13, "lbl_locut", 0, "~Lo Cut", { active: rvOff ? 0 : 1 }), textbox(rx + 54, 128, 52, 13, "lbl_hicut", 0, "~Hi Cut", { active: rvOff ? 0 : 1 }));
	b.push(numbox(rx, 147, 52, 0, { _parameter_range: [0, 30], _parameter_unitstyle: 4, ...DIMMED(rvOff) }, "rvlocut"),
		numbox(rx + 54, 147, 52, 6, { _parameter_range: [0, 30], _parameter_unitstyle: 4, ...DIMMED(rvOff) }, "rvhicut"));
	b.push(textbox(652, 112, 15, 15, "rvon", rvOff ? 0 : 1, "Power"));
	// out panel; r4: DC above, AA in three steps (default 2x) on the number row
	const ox = 782 + S;
	b.push(dial(ox, 6, "Damping", "damping", 2.302585, 23025.85, 2302.585, { unitstyle: 2, exponent: 6, varname: "damping" }));
	b.push(dial(ox, 58, "Output", "outdb", -48, 0, -6, { unitstyle: 4 }));
	b.push(textbox(ox, 128, 52, 15, "dcblock", 1, "DC"));
	b.push(numbox(ox, 147, 52, sc.aaStep ?? 1, { _parameter_type: 2, _parameter_range: ["AA Off", "AA 2×", "AA 4×"] }, "aa"));
	return b;
}

// ---- demo buffers -----------------------------------------------------------------------------------

function stateFrames(sc) {
	const a = new Array(49).fill(0);
	a[48] = 1500; // r3: the L/R ring's write index
	const f = sc.factors ?? { fm: 1, fr: 1, ar: 1, bd: 1 };
	for (let k = 0; k < 8; k++) {
		a[k] = RAW[k];
		a[8 + k] = TBL[k];
		const V = sc.vals ?? ST;
		a[16 + k] = Math.min(8, 8 * corr(V.fr[k] * f.fr, sc.alt ?? ST.alt));
		a[24 + k] = Math.min(8, 8 * corr2(V.ar[k] * f.ar, sc.alt ?? ST.alt));
		a[36 + k] = 10 + k;
	}
	a[32] = f.fr; // engine order Freq, Amp, FM, Band (engine-interface.md §5.1)
	a[33] = f.ar;
	a[34] = f.fm;
	a[35] = f.bd;
	a[44] = 1200;
	a[45] = 16;
	a[46] = 120;
	a[47] = 1;
	return a;
}

function rng(seed) {
	let s = seed >>> 0;
	return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function gauss(r) {
	return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
}

/** Ring of 2048 frames: frame n = voice n mod 8; the newest point of voice v at (w - 8 + v). */
function ringFrames(w) {
	const r = rng(7);
	const figs = [["ell", 0.55, 0.25, 0.3, 0.1], ["line", 0, 0, 0, 0], ["ell", 0.2, 0.7, 1.2, -0.2], ["cloud", 0.3, -0.4, 0, 0],
		["ell", 0.75, 0.6, 2.4, 0], ["fig8", 0.5, 0.45, 0, 0.1], ["cloud", -0.5, 0.5, 0, 0], ["ell", 0.35, 0.35, 0.8, 0.3]];
	const f = new Array(2048).fill(0);
	const a = new Array(2048).fill(0);
	for (let v = 0; v < 8; v++) {
		const [kind, p, q, ph, off] = figs[v];
		for (let j = 0; j < 256; j++) {
			const t = (j / 150) * 2 * Math.PI; // the newest 150 points (50 ms) span a full figure
			let x;
			let y;
			if (kind === "ell") [x, y] = [p * Math.sin(t) + off, q * Math.sin(t + ph)];
			else if (kind === "line") {
				const s = Math.sin(t * 3);
				[x, y] = [s * 0.9, s * 0.88 + 0.02];
			} else if (kind === "fig8") [x, y] = [p * Math.sin(t), q * Math.sin(2 * t) + off];
			else [x, y] = [p + gauss(r) * 0.05, q + gauss(r) * 0.05];
			const frame = (((w - 8 * (256 - j) + v) % 2048) + 2048) % 2048;
			f[frame] = Math.max(-1, Math.min(1, x));
			a[frame] = Math.max(-1, Math.min(1, y));
		}
	}
	// r3: channels 3, 4 = the L/R ring (written every 2 samples): a stereo figure, newest frame before 1500
	const l = new Array(2048).fill(0);
	const rr = new Array(2048).fill(0);
	for (let j = 0; j < 2048; j++) {
		const t = (j / 2048) * 2 * Math.PI * 9;
		l[(1500 - 2048 + j + 2048) % 2048] = 0.62 * Math.sin(t) + 0.18 * Math.sin(3.3 * t);
		rr[(1500 - 2048 + j + 2048) % 2048] = 0.55 * Math.sin(t + 0.9) + 0.15 * Math.sin(2.1 * t);
	}
	return [f, a, l, rr];
}

// ---- running the bundles ----------------------------------------------------------------------------

const code = (f) => readFileSync(join(dev, f), "utf8");
const CODE = {};
for (const f of ["tg_paint_dial.js", "tg_paint_sync.js", "tg_paint_tab.js", "tg_paint_toggle.js", "tg_paint_number.js", "tg_voices.js", "tg_scope.js"]) CODE[f] = code(f);

function maxFor(theme) {
	const s = SURR[theme];
	return { getcolor: (id) => (id === "live_control_fg" ? s.fg : id === "live_control_selection" ? s.accent : null) };
}

function runPainter(ops, box, theme) {
	const [x, y, w, h] = box.rect;
	const mg = recorder(ops, x, y, w, h);
	const mbox = { varname: box.varname, getattr: (n) => (n in box.attrs ? box.attrs[n] : null), setattr() {}, getvalueof: () => box.value };
	const ctx = vm.createContext({ box: mbox, mgraphics: mg, max: maxFor(theme), post() {}, error() {} });
	vm.runInContext(CODE[box.file], ctx);
	vm.runInContext("paint()", ctx);
}

function loadDisplay(file, rect, theme, buffers, outlets) {
	const [x, y, w, h] = rect;
	const live = { ops: null };
	const mg = recorder([], x, y, w, h);
	// the recorder appends to an array chosen at paint time
	const ctx = vm.createContext({
		mgraphics: new Proxy(mg, { get: (t, p) => t[p] }),
		Buffer: class {
			constructor(n) {
				this.n = n;
			}
			peek(ch, f, n) {
				const d = buffers[this.n]?.[ch - 1] ?? [];
				return Array.from({ length: n }, (_, i) => d[f + i] ?? 0);
			}
			poke() {}
		},
		Task: class {
			constructor(fn) {
				this.fn = fn;
				this.running = false;
				ctx.__task = this;
			}
			repeat() {
				this.running = true;
			}
			cancel() {}
		},
		outlet: (...m) => outlets.push(m),
		post() {},
		max: maxFor(theme),
		messagename: "",
		inlets: 0,
		outlets: 0,
		Date,
	});
	vm.runInContext(CODE[file], ctx);
	return {
		call: (fn, ...a) => ctx[fn](...a),
		msg: (name, ...a) => {
			ctx.messagename = name;
			ctx.anything(...a);
		},
		tick: () => ctx.__task?.fn(),
		paint: (ops) => {
			const rec = recorder(ops, x, y, w, h);
			for (const k of Object.keys(rec)) mg[k] = rec[k];
			ctx.paint();
		},
	};
}

function scene(name, theme, sc) {
	const ops = [];
	const s = SURR[theme];
	// displays first (their outlets set the face's flash and factor text)
	const buffers = { st: [stateFrames(sc)], sc: ringFrames(1200) };
	const vout = [];
	const sout = [];
	const voices = loadDisplay("tg_voices.js", [48, 7, 288, 94], theme, buffers, vout);
	const scope = loadDisplay("tg_scope.js", [380 + S, 6, 160, 157], theme, buffers, sout);
	const V = sc.vals ?? ST;
	for (const d of [voices, scope]) {
		for (let c = 0; c < 4; c++) for (let k = 0; k < 8; k++) d.msg(`${CHANS[c]}${k + 1}`, V[CHANS[c]][k]);
		for (let k = 0; k < 8; k++) d.msg(`lvl${k + 1}`, ST.lv[k]);
		d.msg("power", ST.power);
		d.msg("alt", sc.alt ?? ST.alt);
	}
	scope.msg("macx", sc.macx);
	scope.msg("macy", sc.macy);
	voices.call("xyinside", 1); // tg A's shell sends it at load, before the init bangs (shell-interface.md §3)
	voices.call("buffers", "st");
	scope.call("buffers", "st", "sc");
	voices.call("channel", sc.chan);
	voices.call("editmode", sc.mode ?? 0);
	for (let k = 0; k < 8; k++) voices.msg(`sync${k + 1}`, SYNC[k]);
	scope.call("view", sc.view);
	// r3: tg A's shell turns on the scope's higher contrast, its line trail and the L/R view at load
	scope.call("contrast", 1);
	if (sc.trail !== false) scope.call("trail", 1);
	scope.call("lrswitch", 1);
	voices.tick();
	if (sc.flashVoices) {
		for (const v of sc.flashVoices) buffers.st[0][36 + v] += 1;
		voices.tick();
	}
	scope.tick();
	if (sc.hoverColumn !== undefined) voices.call("onidle", 36 * sc.hoverColumn + 17, 60);
	if (sc.netClick !== undefined) {
		const a = ((-90 + (sc.netClick + 1) * 40) * Math.PI) / 180;
		scope.call("onclick", 80 + Math.cos(a) * 54, 82 + Math.sin(a) * 54);
	}
	// route the outlets as the shell would
	const flash = new Array(8).fill(0);
	for (const m of vout) {
		if (m[0] === 2) scope.call(m[1], m[2]);
		if (m[0] === 3 && m[1] === "flash") flash[m[2] - 1] = m[3];
		if (m[0] === 3 && m[1] === "xy") throw new Error("xy sent although xyinside is 1");
	}
	for (const m of sout) if (m[0] === 2) voices.call(m[1], m[2]);
	scope.tick(); // the scope regroups its dots for the focus voice on its next frame
	const boxes = faceBoxes({ ...sc, flash });
	// G126: controls under Live's LFO: sc.mod = { varname: [base, boxValue, modulated] }; the base as tg_modbase.js carries
	// it (kit.ts carrierOf, in bordercolor), the box holding the modulated value, ismodulated 32 as measured (t24)
	for (const b of boxes) {
		const m = sc.mod?.[b.varname];
		if (!m) continue;
		const [lo, hi] = b.attrs._parameter_range;
		const e = b.attrs._parameter_exponent ?? 1;
		const travel = Math.pow(Math.min(1, Math.max(0, (m[0] - lo) / (hi - lo))), 1 / e);
		b.value = m[1];
		b.attrs = { ...b.attrs, bordercolor: [travel, 0.25, 0.75, 1], ismodulated: m[2] ? 32 : 0 };
	}
	ops.push({ t: "fill", c: s.bg, polys: [[[0, 0], [W, 0], [W, H], [0, H]]] });
	for (const b of boxes) {
		const [x, y, w, h] = b.rect;
		if (b.kind === "panel") {
			const mg = recorder(ops, x, y, w, h);
			mg.set_source_rgba(s.panel);
			mg.rectangle_rounded(0, 0, w, h, 8, 8);
			mg.fill();
		} else if (b.kind === "comment") {
			const col = b.dim ? mix(s.panel, s.label, 0.7) : s.label;
			const tw = textWidth(b.text, 9.5, false);
			ops.push({ t: "text", c: col, s: b.text, x: b.center ? Math.round(x + w / 2 - tw / 2) : x + 4, y: y + 11, size: 9.5, bold: false });
		} else if (b.kind === "voices") {
			voices.paint(ops);
		} else if (b.kind === "scope") {
			scope.paint(ops);
		} else if (b.kind === "painter") {
			runPainter(ops, b, theme);
		}
	}
	return { name, w: W, h: H, ops };
}

const SCENES = [];
for (const theme of ["dark", "light"]) {
	// flash on voices 1 and 4 (voice 7 is on Man: its note in the accent, no outline)
	const base = { chan: 0, view: 0, macx: 0.35355, macy: 0.35355, flashVoices: [0, 3] };
	SCENES.push(scene(`tg-${theme}`, theme, base));
	SCENES.push(scene(`tg-${theme}-hover3-scope`, theme, { ...base, flashVoices: [], hoverColumn: 2 }));
	SCENES.push(scene(`tg-${theme}-freq-net-sel3`, theme, { ...base, chan: 1, view: 1, flashVoices: [], netClick: 2 }));
	SCENES.push(scene(`tg-${theme}-fm-xy-morph`, theme, { ...base, mode: 1, macx: 0.56, macy: 0.18, factors: { fm: 1.25, fr: 0.9, ar: 1.1, bd: 1 }, flashVoices: [3] }));
	// V10: the Freq and Amp pages at the default curves (the zone line under the readout: chip, ∅ left of
	// it), and the Freq page at Read Curve 0 (the line at the top: ∅ below it)
	SCENES.push(scene(`tg-${theme}-freq`, theme, { ...base, chan: 1 }));
	SCENES.push(scene(`tg-${theme}-amp`, theme, { ...base, chan: 2 }));
	SCENES.push(scene(`tg-${theme}-freq-read0`, theme, { ...base, chan: 1, alt: 0 }));
	// r2c: bar 8 tall at x1.00 (the factor's chip), the Rand mode, the Value die pressed
	SCENES.push(scene(`tg-${theme}-tall8-rand-dice`, theme, { ...base, vals: { ...ST, fm: [...ST.fm.slice(0, 7), 0.95] }, mode: 2, pressed: "dice_value", flashVoices: [] }));
	// r3: the L/R view
	SCENES.push(scene(`tg-${theme}-lr`, theme, { ...base, view: 2, flashVoices: [] }));
	// r5: the switches away from their defaults: Sync On and Reverb On off (their groups dimmed), Hard Sync on,
	// AA off, the Value row's reset pressed
	SCENES.push(scene(`tg-${theme}-off-hard`, theme, { ...base, syncOff: true, reverbOff: true, hardOn: true, aaStep: 0, resetPressed: 0 }));
	// G126: X ahead of its base, Decay behind, Damping (exponent 6) behind, Levels 1 and 3, Sync Phase (a number: its base);
	// Mix after the LFO let go (the box kept 55, the base is 30, not modulated); Output under a Remote LFO (follows)
	SCENES.push(scene(`tg-${theme}-mod`, theme, { ...base, flashVoices: [], mod: {
		macx: [0.35355, 0.56, true], rvdecay: [36, 18, true], damping: [2302.585, 400, true], lvl1: [1, 0.55, true], lvl3: [0.4, 0.75, true],
		syncphase: [0, 0.4, true], rvmix: [30, 55, false], outdb: [-20, -20, false] } }));
}
writeFileSync(outPath, JSON.stringify({ scenes: SCENES }));
console.log(`wrote ${outPath}: ${SCENES.map((s) => `${s.name} (${s.ops.length} ops)`).join(", ")}`);
