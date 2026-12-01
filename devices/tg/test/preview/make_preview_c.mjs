#!/usr/bin/env node
// Preview of tg C "Chord"'s face without Max (docs/variant-c.md): a copy of make_preview.mjs (tg A's,
// with its round-2 values: Damping exponent 6, Size / Decay as whole numbers) for C's face, 918 px: the
// real bundles tg_c_voices.js, tg_c_scope.js, tg_c_notes.js and the painters draw into a recording
// mgraphics; the face boxes are those of scripts/bootstrap_shell_c.py. Demo state: C's default chain
// (node k reads node k - 1), some ratios, three keys held (C3 E3 G3) and one releasing (B3).
//
//   node devices/tg/test/preview/make_preview_c.mjs METRICS.json OUT.json   (render_preview_c.py runs it)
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
const W = 918;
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
	dark: { bg: hex("#363636"), panel: hex("#424242"), label: hex("#b0b0b0"), field: hex("#262626"), meter: hex("#9a9a9a"), fg: [0.8, 0.8, 0.8, 1], accent: hex("#ffad56") },
	light: { bg: hex("#a5a5a5"), panel: hex("#989898"), label: hex("#262626"), field: hex("#dedede"), meter: hex("#3c3c3c"), fg: [0.12, 0.12, 0.12, 1], accent: hex("#c47800") },
};

// ---- the face (gui.md §3) ---------------------------------------------------------------------------

const SYNC_ITEMS = ["1/32T", "1/16T", "1/8T", "1/4T", "1/2T", "1/1T", "1/32", "1/16", "1/8", "1/4", "1/2", "1/1", "2/1", "4/1", "Off"];
const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G"];
// C's demo state: ratio steps (index 0 .. 15), the default chain, amp reads on the empty slot
const RATIO_IX = [4, 6, 5, 4, 7, 4, 3, 4];
const RATIO_TXT = ["÷8", "÷4", "÷3", "÷2", "×1", "×1.5", "×2", "×3", "×4", "×5", "×6", "×7", "×8", "×9", "×12", "×16"];
const corr0 = (x, s) => ((x = Math.max(0, x)), (1 - s) * x ** 4 + s * x ** 0.25);
function invRead(p) {
	if (p <= 0) return 0;
	if (p >= 8) return 1;
	let a = 0, b = 1;
	for (let i = 0; i < 60; i++) {
		const m = (a + b) / 2;
		if (8 * corr0(m, 0.504) < p) a = m;
		else b = m;
	}
	return (a + b) / 2;
}
const ST = {
	fm: RATIO_IX.map((k) => (k + 0.5) / 16),
	fr: [1, 0, 1, 2, 3, 4, 5, 6].map((p, k) => (k === 0 ? 1 : invRead(p))),
	ar: [1, 1, 1, 1, 1, 1, 1, 1],
	bd: [0.5, 0.5, 0.56, 0.5, 0.62, 0.5, 0.5, 0.5],
	lv: [1, 1, 1, 0.9, 1, 1, 1, 1],
	power: 0.504,
	alt: 0.504,
};
// keys: C3 E3 G3 held on nodes 1 - 3, B3 on node 4 in its release
const NOTE = [48, 52, 55, 59, 60, 60, 60, 60];
const GATE = [0.8, 0.7, 0.9, 0, 0, 0, 0, 0];
const ENV = [1, 1, 1, 0.35, 0, 0, 0, 0];
const RAW = [0.85, -0.6, 0.3, -0.95, 0.7, -0.2, 0.55, -0.75];
const TBL = [0.62, -0.35, 0.9, -0.3, 0, 0, 0, 0];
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

function faceBoxes(sc) {
	const ch = CHANS[sc.chan];
	const b = [];
	for (const r of [[4, 4, 370, 161], [378, 4, 164, 161], [546, 4, 112, 161], [662, 4, 112, 161], [778, 4, 136, 161]]) b.push({ kind: "panel", rect: r });
	// voices panel
	b.push(comment(8, 4, 38, "Osc"), comment(8, 16, 38, "Table"));
	b.push({ kind: "painter", file: "tg_paint_tab.js", rect: [8, 35, 38, 60], value: sc.chan, varname: "edit_channel",
		attrs: { _parameter_type: 2, _parameter_range: ["Ratio", "Freq", "Amp", "Band"], num_lines_presentation: 4, multiline: 1 } });
	b.push({ kind: "voices", rect: [48, 7, 288, 94] });
	b.push(comment(8, 103, 38, "Value"), comment(8, 125, 38, "Level"), comment(8, 146, 38, "Note"));
	for (let k = 0; k < 8; k++) {
		b.push(numbox(48 + 36 * k, 104, 34, ST[ch][k], {}, `${ch}${k + 1}`));
		b.push({ kind: "painter", file: "tg_paint_dial.js", rect: [52 + 36 * k, 121, 25, 23], value: ST.lv[k], varname: `lvl${k + 1}`, attrs: { _parameter_type: 0, _parameter_range: [0, 1] } });
	}
	b.push({ kind: "notes", rect: [48, 147, 288, 15] });
	b.push({ kind: "painter", file: "tg_paint_tab.js", rect: [340, 7, 30, 45], value: sc.edit ?? 0, varname: "edit_mode",
		attrs: { _parameter_type: 2, _parameter_range: ["Draw", "Morph", "Rand"], num_lines_presentation: 3, multiline: 1 } });
	b.push(comment(340, 54, 30, "XY", { center: true, dim: true }), comment(340, 68, 30, sc.xyText ?? "×1.00", { center: true }));
	// scope panel
	b.push({ kind: "scope", rect: [380, 6, 160, 157] });
	// perform panel
	b.push(dial(550, 6, "X", "macx", 0, 0.7, sc.macx), dial(604, 6, "Y", "macy", 0, 0.7, sc.macy));
	b.push(dial(550, 58, "FM", "fmdepth", 0, 100, sc.fmd ?? 50, { unitstyle: 5 }), dial(604, 58, "AM", "amdepth", 0, 100, sc.amd ?? 0, { unitstyle: 5 }));
	b.push(comment(550, 128, 52, "Mode", { center: true }), comment(604, 128, 52, "Glide", { center: true }));
	b.push(numbox(550, 147, 52, sc.cmode ?? 0, { _parameter_type: 2, _parameter_range: ["Poly", "Stack", "Drone"] }, "mode"));
	b.push(numbox(604, 147, 52, sc.glide ?? 0, { _parameter_range: [0, 1000], _parameter_unitstyle: 2, _parameter_exponent: 3 }, "glide"));
	// reverb panel (as A)
	b.push(dial(666, 6, "Size", "rvsize", -48, 60, 12, { unitstyle: 9, units: "%0.0f" }), dial(720, 6, "Decay", "rvdecay", 0, 120, 36, { unitstyle: 9, units: "%0.0f" }));
	b.push(dial(666, 58, "Mod", "rvmod", 0, 2, 0.5), dial(720, 58, "Mix", "rvmix", 0, 100, 30, { unitstyle: 5 }));
	b.push(comment(666, 109, 52, "Reverb"), comment(666, 128, 52, "Lo Cut", { center: true }), comment(720, 128, 52, "Hi Cut", { center: true }));
	b.push(numbox(666, 147, 52, 0, { _parameter_range: [0, 30], _parameter_unitstyle: 4 }, "rvlocut"), numbox(720, 147, 52, 6, { _parameter_range: [0, 30], _parameter_unitstyle: 4 }, "rvhicut"));
	// out panel: Attack · Damping / Release · Output / Velocity · Run, DC; the meter at the right edge
	b.push(dial(782, 6, "Attack", "attack", 1, 2000, 5, { unitstyle: 2, exponent: 4 }));
	b.push(dial(782, 58, "Release", "release", 10, 10000, 400, { unitstyle: 2, exponent: 4 }));
	b.push(dial(836, 6, "Damping", "damping", 2.302585, 23025.85, 2302.585, { unitstyle: 2, exponent: 6, varname: "damping" }));
	b.push(dial(836, 58, "Output", "outdb", -48, 0, -6, { unitstyle: 4 }));
	b.push(comment(782, 128, 52, "Velocity", { center: true }));
	b.push(numbox(782, 147, 52, 100, { _parameter_range: [0, 100], _parameter_unitstyle: 5 }, "velocity"));
	b.push({ kind: "painter", file: "tg_paint_toggle.js", rect: [836, 128, 52, 15], value: 1, varname: "run", attrs: { text: "Run", texton: "Run" } });
	b.push({ kind: "painter", file: "tg_paint_toggle.js", rect: [836, 147, 52, 15], value: 1, varname: "dcblock", attrs: { text: "DC", texton: "DC" } });
	b.push({ kind: "meter", rect: [894, 8, 14, 153] });
	return b;
}

// ---- demo buffers -----------------------------------------------------------------------------------

function stateFrames(sc) {
	const a = new Array(56).fill(0);
	const f = sc.factors ?? { fm: 1, fr: 1, ar: 1, bd: 1 };
	for (let k = 0; k < 8; k++) {
		a[k] = RAW[k];
		a[8 + k] = TBL[k];
		a[16 + k] = Math.min(8, 8 * corr(ST.fr[k] * f.fr, ST.alt));
		a[24 + k] = Math.min(8, 8 * corr2(ST.ar[k] * f.ar, ST.alt));
		a[36 + k] = 10 + k;
		a[48 + k] = sc.cmode ? 1 : ENV[k]; // tg C: the envelopes (Stack: every node sounds; Drone: open)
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
	return [f, a];
}

// ---- running the bundles ----------------------------------------------------------------------------

const code = (f) => readFileSync(join(dev, f), "utf8");
const CODE = {};
for (const f of ["tg_paint_dial.js", "tg_paint_tab.js", "tg_paint_toggle.js", "tg_paint_number.js", "tg_c_voices.js", "tg_c_scope.js", "tg_c_notes.js"]) CODE[f] = code(f);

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
	const voices = loadDisplay("tg_c_voices.js", [48, 7, 288, 94], theme, buffers, vout);
	const scope = loadDisplay("tg_c_scope.js", [380, 6, 160, 157], theme, buffers, sout);
	const notes = loadDisplay("tg_c_notes.js", [48, 147, 288, 15], theme, buffers, []);
	for (const d of [voices, scope, notes]) d.call("mode", sc.cmode ?? 0);
	for (const d of [scope, notes]) {
		for (let k = 0; k < 8; k++) {
			if (k > 3) continue; // nodes 5 - 8 never played
			d.msg(`nt${k + 1}`, NOTE[k]);
			d.msg(`gt${k + 1}`, k === 3 ? 0.8 : GATE[k]);
			if (k === 3) d.msg(`gt${k + 1}`, 0); // B3 released
		}
	}
	notes.call("buffers", "st");
	notes.tick();
	for (const d of [voices, scope]) {
		for (let c = 0; c < 4; c++) for (let k = 0; k < 8; k++) d.msg(`${CHANS[c]}${k + 1}`, ST[CHANS[c]][k]);
		for (let k = 0; k < 8; k++) d.msg(`lvl${k + 1}`, ST.lv[k]);
		d.msg("power", ST.power);
		d.msg("alt", ST.alt);
	}
	scope.msg("macx", sc.macx);
	scope.msg("macy", sc.macy);
	voices.call("buffers", "st");
	scope.call("buffers", "st", "sc");
	voices.call("channel", sc.chan);
	voices.call("editmode", sc.mode ?? 0);
	scope.call("view", sc.view);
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
	let xyText = "×1.00";
	for (const m of vout) {
		if (m[0] === 2) scope.call(m[1], m[2]);
		if (m[0] === 3 && m[1] === "flash") flash[m[2] - 1] = m[3];
		if (m[0] === 3 && m[1] === "xy") xyText = m[2];
	}
	for (const m of sout) if (m[0] === 2) voices.call(m[1], m[2]);
	scope.tick(); // the scope regroups its dots for the focus voice on its next frame
	const boxes = faceBoxes({ ...sc, flash, xyText });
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
		} else if (b.kind === "meter") {
			const mg = recorder(ops, x, y, w, h);
			const bw = (w - 2) / 2;
			[0.78, 0.72].forEach((v, i) => {
				mg.set_source_rgba(s.field);
				mg.rectangle(i * (bw + 2), 0, bw, h);
				mg.fill();
				mg.set_source_rgba(s.meter);
				mg.rectangle(i * (bw + 2), h * (1 - v), bw, h * v);
				mg.fill();
			});
		} else if (b.kind === "voices") {
			voices.paint(ops);
		} else if (b.kind === "scope") {
			scope.paint(ops);
		} else if (b.kind === "notes") {
			notes.paint(ops);
		} else if (b.kind === "painter") {
			runPainter(ops, b, theme);
		}
	}
	return { name, w: W, h: H, ops };
}

const SCENES = [];
for (const theme of ["dark", "light"]) {
	const base = { chan: 0, view: 0, macx: 0.35355, macy: 0.35355, flashVoices: [] };
	SCENES.push(scene(`tg-c-${theme}`, theme, base));
	SCENES.push(scene(`tg-c-${theme}-hover2-scope`, theme, { ...base, hoverColumn: 1 }));
	SCENES.push(scene(`tg-c-${theme}-freq-net-sel3`, theme, { ...base, chan: 1, view: 1, netClick: 2 }));
	SCENES.push(scene(`tg-c-${theme}-band-stack`, theme, { ...base, chan: 3, cmode: 1, glide: 120 }));
	SCENES.push(scene(`tg-c-${theme}-drone`, theme, { ...base, cmode: 2 }));
}
writeFileSync(outPath, JSON.stringify({ scenes: SCENES }));
console.log(`wrote ${outPath}: ${SCENES.map((s) => `${s.name} (${s.ops.length} ops)`).join(", ")}`);
