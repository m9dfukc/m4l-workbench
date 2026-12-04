#!/usr/bin/env node
// Preview of the variant face tg B ("Step", docs/variant-b.md) without Max: a copy of tg A's
// make_preview.mjs (the recording mgraphics, the palette and the display runner, copied unchanged) whose
// face is READ FROM devices/tg/tg B.amxd (every presentation box: panels, labels, painters with their saved
// parameter attributes and initial values, the two v8ui displays, the meters), so the preview shows the
// shell as generated. The displays get a real engine state: a tgstate dump and the scope ring of a host
// render of B's default state (test/host/run_b.sh, s_dev.state.f32 / s_dev.scope.f32).
//
//   node devices/tg/test/preview/make_preview_b.mjs METRICS.json OUT.json AMXD [STATE.f32 SCOPE.f32]
// METRICS.json: advance widths of Ableton Sans Medium / Bold (render_preview_b.py writes it).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const dev = join(here, "..", "..");
const [metricsPath, outPath, amxdPath, statePath, scopePath] = process.argv.slice(2);
if (!metricsPath || !outPath || !amxdPath) {
	console.error("usage: node make_preview_b.mjs METRICS.json OUT.json AMXD [STATE.f32 SCOPE.f32]");
	process.exit(2);
}
const METRICS = JSON.parse(readFileSync(metricsPath, "utf8"));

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

// ---- the face, read from tg B.amxd ------------------------------------------------------------------

const CHANS = ["fm", "fr", "ar", "bd"];

function readAmxd(path) {
	const buf = readFileSync(path);
	const i = buf.indexOf("ptch");
	const n = buf.readUInt32LE(i + 4);
	return JSON.parse(buf.subarray(i + 8, i + 8 + n).toString("utf8").replace(/\0+$/, "").trim());
}

const PATCH = readAmxd(amxdPath).patcher;
const BOXES = PATCH.boxes.map((b) => b.box);
const W = Math.round(PATCH.devicewidth);
const H = 169;

function initial(b) {
	const vo = b.saved_attribute_attributes?.valueof;
	return vo?.parameter_initial?.[0] ?? 0;
}
function painterAttrs(b) {
	const vo = b.saved_attribute_attributes?.valueof ?? {};
	const a = {
		_parameter_type: vo.parameter_type ?? 0,
		_parameter_range: vo.parameter_enum ?? [vo.parameter_mmin ?? 0, vo.parameter_mmax ?? 1],
		_parameter_shortname: vo.parameter_shortname ?? "",
		_parameter_unitstyle: vo.parameter_unitstyle ?? 1,
		_parameter_exponent: vo.parameter_exponent ?? 1,
		_parameter_units: vo.parameter_units ?? "",
	};
	for (const k of ["num_lines_presentation", "multiline", "text", "texton", "tricolor", "appearance"]) if (k in b) a[k] = b[k];
	return a;
}
/** The default state as the shell recalls it: per-voice channel values and levels, the curves. */
function defaults() {
	const st = { fm: [], fr: [], ar: [], bd: [], lv: [], power: 0.504, alt: 0.504 };
	for (const b of BOXES) {
		const m = /^v_(fm|fr|ar|bd)_(\d)$/.exec(b.varname ?? "");
		if (m) st[m[1]][+m[2] - 1] = initial(b);
		const l = /^lvl_(\d)$/.exec(b.varname ?? "");
		if (l) st.lv[+l[1] - 1] = initial(b);
		if (b.varname === "fmcurve") st.power = initial(b);
		if (b.varname === "readcurve") st.alt = initial(b);
	}
	return st;
}
const ST = defaults();

function faceBoxes(sc) {
	const out = [];
	const ch = CHANS[sc.chan];
	for (const b of BOXES) {
		if (!b.presentation || !b.presentation_rect) continue;
		const rect = b.presentation_rect;
		const m = /^v_(fm|fr|ar|bd)_\d$/.exec(b.varname ?? "");
		if (m ? m[1] !== ch : b.hidden) continue;
		if (b.maxclass === "panel") out.push({ kind: "panel", rect });
		else if (b.maxclass === "live.comment") {
			const text = b.varname === "lbl_xyfactor" ? sc.xyText ?? b.text : b.text;
			out.push({ kind: "comment", rect, text, center: b.textjustification === 1, dim: b.varname === "lbl_xy" });
		} else if (b.maxclass === "v8ui") out.push({ kind: b.filename === "hocket_voices.js" ? "voices" : "scope", rect });
		else if (b.maxclass === "live.meter~") out.push({ kind: "meter", rect, level: b.varname === "meter_l" ? 0.78 : 0.72 });
		else if (b.jspainterfile) {
			const attrs = painterAttrs(b);
			const k = /^sync_(\d)$/.exec(b.varname ?? "");
			if (k) attrs.tricolor = sc.flash?.[+k[1] - 1] ? [1, 0, 1, 1] : [1, 0, 1, 0];
			const value = sc.values?.[b.varname] ?? initial(b);
			out.push({ kind: "painter", file: b.jspainterfile, rect, varname: b.varname, value, attrs });
		}
	}
	// panels first (background layer), then the rest in reverse box order (the first box is frontmost)
	const panels = out.filter((b) => b.kind === "panel");
	const rest = out.filter((b) => b.kind !== "panel").reverse();
	return [...panels, ...rest];
}

// ---- display buffers: a real state of the engine (host render), else zeros ---------------------------

function f32(path) {
	const b = readFileSync(path);
	return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
}
const STATE = statePath ? Array.from(f32(statePath)).slice(0, 48) : new Array(48).fill(0);
const SCOPE = (() => {
	const f = new Array(2048).fill(0);
	const a = new Array(2048).fill(0);
	if (scopePath) {
		const d = f32(scopePath);
		for (let i = 0; i < 2048; i++) {
			f[i] = d[2 * i];
			a[i] = d[2 * i + 1];
		}
	}
	return [f, a];
})();

// ---- running the bundles ----------------------------------------------------------------------------

const code = (f) => readFileSync(join(dev, f), "utf8");
const CODE = {};
for (const f of new Set(BOXES.filter((b) => b.jspainterfile).map((b) => b.jspainterfile).concat(["hocket_voices.js", "hocket_scope.js"]))) CODE[f] = code(f);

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
	const mg = recorder([], x, y, w, h);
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

function rectOf(file) {
	return BOXES.find((b) => b.maxclass === "v8ui" && b.filename === file).presentation_rect;
}

function scene(name, theme, sc) {
	const ops = [];
	const s = SURR[theme];
	const state = STATE.slice();
	const buffers = { st: [state], sc: SCOPE };
	const vout = [];
	const sout = [];
	const voices = loadDisplay("hocket_voices.js", rectOf("hocket_voices.js"), theme, buffers, vout);
	const scope = loadDisplay("hocket_scope.js", rectOf("hocket_scope.js"), theme, buffers, sout);
	for (const d of [voices, scope]) {
		for (let c = 0; c < 4; c++) for (let k = 0; k < 8; k++) d.msg(`${CHANS[c]}${k + 1}`, ST[CHANS[c]][k]);
		for (let k = 0; k < 8; k++) d.msg(`lvl${k + 1}`, ST.lv[k]);
		d.msg("power", ST.power);
		d.msg("alt", ST.alt);
	}
	scope.msg("macx", sc.values?.macx ?? 0.35355);
	scope.msg("macy", sc.values?.macy ?? 0.35355);
	voices.call("buffers", "st");
	scope.call("buffers", "st", "sc");
	voices.call("channel", sc.chan);
	voices.call("editmode", 0);
	scope.call("view", sc.view);
	voices.tick();
	if (sc.flashVoices) {
		for (const v of sc.flashVoices) state[36 + v] += 1;
		voices.tick();
	}
	scope.tick();
	if (sc.hoverColumn !== undefined) voices.call("onidle", 36 * sc.hoverColumn + 17, 60);
	if (sc.netClick !== undefined) {
		const a = ((-90 + (sc.netClick + 1) * 40) * Math.PI) / 180;
		scope.call("onclick", 80 + Math.cos(a) * 54, 82 + Math.sin(a) * 54);
	}
	const flash = new Array(8).fill(0);
	let xyText;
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
			mg.set_source_rgba(s.field);
			mg.rectangle(0, 0, w, h);
			mg.fill();
			mg.set_source_rgba(s.meter);
			mg.rectangle(0, h * (1 - b.level), w, h * b.level);
			mg.fill();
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
	const base = { chan: 0, view: 0, flashVoices: [0, 4] };
	SCENES.push(scene(`tg-b-${theme}`, theme, base));
	SCENES.push(scene(`tg-b-${theme}-hover3-scope`, theme, { ...base, flashVoices: [], hoverColumn: 2 }));
	SCENES.push(scene(`tg-b-${theme}-freq-net-sel3`, theme, { ...base, chan: 1, view: 1, flashVoices: [], netClick: 2 }));
	SCENES.push(scene(`tg-b-${theme}-pent-pluck`, theme, { ...base, flashVoices: [3], values: { step: 60, pluck: 4, scale: 5, root: 9, glide: 120 } }));
}
writeFileSync(outPath, JSON.stringify({ scenes: SCENES }));
console.log(`wrote ${outPath}: ${SCENES.map((s) => `${s.name} (${s.ops.length} ops)`).join(", ")}`);
