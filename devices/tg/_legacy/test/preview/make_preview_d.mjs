#!/usr/bin/env node
// Preview of the variant tg D "Guest" without Max (docs/variant-d.md): a copy of make_preview.mjs (A's, left
// untouched) whose face is read from the shell itself: render_preview_d.py extracts every presentation box
// of `tg D.amxd` (panels, labels, painters with their parameter attributes, the two displays, the meters)
// into FACE.json, so the preview shows the generated shell, not a hand-made layout. The real bundles draw:
// devices/tg/tg_paint_*.js, tg_d_voices.js, tg_d_scope.js. The state buffer is D's (64 frames: the guest
// slots, Listen, the read positions with Listen added).
//
//   node devices/tg/test/preview/make_preview_d.mjs FACE.json METRICS.json OUT.json
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const dev = join(here, "..", "..");
const [facePath, metricsPath, outPath] = process.argv.slice(2);
if (!facePath || !metricsPath || !outPath) {
	console.error("usage: node make_preview_d.mjs FACE.json METRICS.json OUT.json");
	process.exit(2);
}
const METRICS = JSON.parse(readFileSync(metricsPath, "utf8"));
const FACE = JSON.parse(readFileSync(facePath, "utf8"));
const W = 864;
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

// the default voices of tg D (bootstrap_shell_d.py DEFAULTS; the face's twins carry them too)
const ST = {
	fm: [0.0, 0.02, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3],
	fr: [0.2, 0.9, 0.4, 0.7, 0.1, 0.6, 0.3, 0.8],
	ar: [0.5, 0.3, 0.8, 0.1, 0.6, 0.9, 0.2, 0.4],
	bd: [0.8, 0.45, 0.6, 0.5, 0.7, 0.55, 0.75, 0.65],
	lv: [1, 1, 1, 1, 1, 1, 1, 1],
	power: 0.504,
	alt: 0.504,
};
const RAW = [0.85, -0.6, 0.3, -0.95, 0.7, -0.2, 0.55, -0.75];
const TBL = [0.62, -0.35, 0.9, -0.8, 0.15, 0.48, -0.66, 0.3];
// the guest slots a moment after a kick: the low bands full, the high ones fading (bands ordered by Band)
const GUEST = [0.15, 0.95, -0.7, 0.85, -0.3, 0.9, 0.05, -0.5];
const CHANS = ["fm", "fr", "ar", "bd"];

const corr = (x, s) => ((x = Math.max(0, x)), (1 - s) * x ** 4 + s * x ** 0.25);
const corr2 = (x, s) => ((x = Math.max(0, x)), (1 - s) * x ** 0.25 + s * x ** 4);

/** The face of the shell (FACE.json), adjusted to the scene: the selected channel's Value row, the sync
 * flash, the X/Y factor text, the scene's dial values. */
function faceBoxes(sc) {
	const ch = CHANS[sc.chan];
	const out = [];
	for (const b0 of FACE.boxes) {
		const b = { ...b0, attrs: { ...(b0.attrs ?? {}) } };
		const m = /^v_(fm|fr|ar|bd)_(\d)$/.exec(b.varname ?? "");
		if (m) {
			if (m[1] !== ch) continue;
			b.value = ST[m[1]][Number(m[2]) - 1];
		} else if (b.hidden) continue;
		const s = /^sync_(\d)$/.exec(b.varname ?? "");
		if (s) b.attrs.tricolor = sc.flash?.[Number(s[1]) - 1] ? [1, 0, 1, 1] : [1, 0, 1, 0];
		if (b.varname === "edit_channel") b.value = sc.chan;
		if (b.varname === "edit_mode") b.value = sc.mode ?? 0;
		if (b.kind === "comment" && b.varname === "lbl_xyfactor") b.text = sc.xyText ?? "×1.00";
		if (b.varname && sc.dials && b.varname in sc.dials) b.value = sc.dials[b.varname];
		out.push(b);
	}
	return out;
}

// ---- demo buffers -----------------------------------------------------------------------------------

function stateFrames(sc) {
	const a = new Array(64).fill(0);
	const f = sc.factors ?? { fm: 1, fr: 1, ar: 1, bd: 1 };
	const L = sc.listen ?? 0;
	for (let k = 0; k < 8; k++) {
		a[k] = RAW[k];
		a[8 + k] = TBL[k];
		a[16 + k] = 8 * corr(ST.fr[k] * f.fr, ST.alt) + L;
		a[24 + k] = 8 * corr2(ST.ar[k] * f.ar, ST.alt) + L;
		a[36 + k] = 10 + k;
		a[48 + k] = GUEST[k] * Math.min(L, 1);
	}
	a[32] = f.fr; // engine order Freq, Amp, FM, Band (engine-interface.md §5.1)
	a[33] = f.ar;
	a[34] = f.fm;
	a[35] = f.bd;
	a[44] = 1200;
	a[45] = 16;
	a[46] = 120;
	a[47] = 1;
	a[56] = L;
	a[57] = 0.8;
	a[58] = sc.blend ?? 0;
	a[59] = sc.mix ?? 0.5;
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
for (const f of ["tg_paint_dial.js", "tg_paint_sync.js", "tg_paint_tab.js", "tg_paint_toggle.js", "tg_paint_number.js", "tg_d_voices.js", "tg_d_scope.js"]) CODE[f] = code(f);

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
	const vrect = FACE.boxes.find((b) => b.kind === "voices").rect;
	const srect = FACE.boxes.find((b) => b.kind === "scope").rect;
	const voices = loadDisplay("tg_d_voices.js", vrect, theme, buffers, vout);
	const scope = loadDisplay("tg_d_scope.js", srect, theme, buffers, sout);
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
		} else if (b.kind === "painter") {
			runPainter(ops, b, theme);
		}
	}
	return { name, w: W, h: H, ops };
}

const SCENES = [];
for (const theme of ["dark", "light"]) {
	// the default state at load: FM page, Listen 35 % (2.8 slots), Mix 50 %
	const base = { chan: 0, view: 0, macx: 0.35355, macy: 0.35355, flashVoices: [0, 6], listen: 2.8 };
	SCENES.push(scene(`tg-d-${theme}`, theme, base));
	// Freq page at Listen 60 %: heads in the In band, the In zone line; voice 3 hovered
	SCENES.push(scene(`tg-d-${theme}-freq-listen60`, theme, { ...base, chan: 1, flashVoices: [], hoverColumn: 2, listen: 4.8, dials: { listen: 60 } }));
	// Amp page, NET view, Listen 100 %, Blend 50 %
	SCENES.push(scene(`tg-d-${theme}-amp-net-listen100`, theme, { ...base, chan: 2, view: 1, flashVoices: [], netClick: 4, listen: 8, blend: 0.5, dials: { listen: 100, blend: 50 } }));
	// Listen 0: A's look (the In band dark, A's zone lines)
	SCENES.push(scene(`tg-d-${theme}-band-listen0`, theme, { ...base, chan: 3, flashVoices: [3], listen: 0, dials: { listen: 0 } }));
}
writeFileSync(outPath, JSON.stringify({ scenes: SCENES }));
console.log(`wrote ${outPath}: ${SCENES.map((s) => `${s.name} (${s.ops.length} ops)`).join(", ")}`);
