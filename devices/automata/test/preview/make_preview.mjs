#!/usr/bin/env node
// Preview of Automata 10's face without Max: runs the real bundles (automata_paint_*.js, automata_picture.js) against a
// recording mgraphics and writes their drawing as flat ops (filled polygons, stroked polylines, text, the picture) in face
// pixels for render_preview.py to rasterise. Boxes, rects and values come from the .amxd, the picture from the engine
// (both in SCENE.json, made by render_preview.py). The recorder is tg's (devices/tg/test/preview/make_preview.mjs).
//
//   node devices/automata/test/preview/make_preview.mjs METRICS.json SCENE.json OUT.json
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const dev = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const [metricsPath, scenePath, outPath] = process.argv.slice(2);
if (!metricsPath || !scenePath || !outPath) {
	console.error("usage: node make_preview.mjs METRICS.json SCENE.json OUT.json");
	process.exit(2);
}
const METRICS = JSON.parse(readFileSync(metricsPath, "utf8"));
const SCENE = JSON.parse(readFileSync(scenePath, "utf8"));
const code = (f) => readFileSync(join(dev, f), "utf8");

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
		image_surface_draw(im) {
			ops.push({ t: "image", x: ox, y: oy, w: im.w, h: im.h, argb: im.data });
		},
	};
	return mg;
}

// Live's background and control colour in the two themes (approximate, as in tg's preview)
const THEME = {
	dark: { bg: [0x36 / 255, 0x36 / 255, 0x36 / 255, 1], fg: [0.8, 0.8, 0.8, 1] },
	light: { bg: [0xa5 / 255, 0xa5 / 255, 0xa5 / 255, 1], fg: [0.12, 0.12, 0.12, 1] },
};
const maxFor = (theme) => ({ getcolor: (id) => (id === "live_control_fg" ? THEME[theme].fg : null) });

function runPainter(ops, b, theme) {
	const [x, y, w, h] = b.rect;
	const box = { maxclass: b.maxclass, getattr: (n) => (n in b.attrs ? b.attrs[n] : null), setattr() {}, getvalueof: () => b.value };
	const ctx = vm.createContext({ box, mgraphics: recorder(ops, x, y, w, h), max: maxFor(theme), post() {}, error() {} });
	vm.runInContext(code(b.painter), ctx);
	vm.runInContext("paint()", ctx);
}

function runPicture(ops, b, theme) {
	const [x, y, w, h] = b.rect;
	const buffers = { pub: SCENE.pub, head: SCENE.head };
	let task = null;
	let last = null;
	const ctx = vm.createContext({
		mgraphics: recorder(ops, x, y, w, h),
		Buffer: class {
			constructor(n) {
				this.d = buffers[n];
			}
			peek(ch, f, n) {
				return this.d.slice(f, f + n);
			}
			framecount() {
				return this.d.length;
			}
		},
		Task: class {
			constructor(fn) {
				task = fn;
			}
			repeat() {}
			schedule() {}
			cancel() {}
		},
		JitterMatrix: class {
			constructor() {
				this.name = "m";
			}
			copyarraytomatrix(a) {
				last = Array.from(a);
			}
		},
		Image: class {
			constructor(iw, ih) {
				this.w = iw;
				this.h = ih;
			}
			fromnamedmatrix() {
				this.data = last;
			}
		},
		outlet() {},
		post() {},
		error(m) {
			throw new Error(m);
		},
		max: maxFor(theme),
		inlets: 0,
		outlets: 0,
		Date,
	});
	vm.runInContext(code("automata_picture.js"), ctx);
	ctx.buffers("pub", "head");
	for (const k of ["winx", "winy", "winw", "winh"]) ctx[k](SCENE.window[k]);
	task();
	ctx.paint();
}

const scenes = [];
for (const theme of ["light", "dark"]) {
	const ops = [{ t: "fill", c: THEME[theme].bg, polys: [[[0, 0], [SCENE.w, 0], [SCENE.w, SCENE.h], [0, SCENE.h]]] }];
	for (const b of SCENE.boxes) {
		if (b.kind === "panel") {
			const [x, y, w, h] = b.rect;
			const mg = recorder(ops, x, y, w, h);
			mg.set_source_rgba(b.color);
			mg.rectangle_rounded(0, 0, w, h, 2 * b.rounded, 2 * b.rounded);
			mg.fill();
		} else if (b.kind === "picture") runPicture(ops, b, theme);
		else runPainter(ops, b, theme);
	}
	scenes.push({ name: theme, w: SCENE.w, h: SCENE.h, ops });
}
writeFileSync(outPath, JSON.stringify({ scenes }));
