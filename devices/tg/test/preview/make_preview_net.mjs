#!/usr/bin/env node
// Preview of the network ("NET") view of tg's scope display without Max: runs the real bundle
// devices/tg/tg_scope.js against a recording mgraphics (the recorder of make_preview.mjs, copied: that
// script is a whole-face generator with its own command line) and rasterises the scenes with
// render_preview.py's render() (imported unchanged). Scope panel only (168 x 165 px around the 160 x 157
// box), light and dark, at 1x and 2x:
//   net-before-<theme>   the bundle of git HEAD (before the NET work), the same state, voice 3 selected
//   net-idle-<theme>     rewire on, nothing selected
//   net-sel3-<theme>     voice 3 selected (its arrows bright with heads, tails bigger, the accent ring)
//   net-drag-<theme>     voice 3's freq tail dragged from node 2 towards node 7 (snapped), the reach arc
//   net-reach-<theme>    the same drag to ∅ with the Freq factor at 0.7: ∅ out of reach, the tail stops
// The displays are driven through their real message interface (buffers, view, rewire, parameter
// messages, onclick / ondrag, tick).
//
//   node devices/tg/test/preview/make_preview_net.mjs [OUTDIR]      (default build/tg/preview)
// Needs uv (render_preview.py runs in the tools project: Pillow, fontTools) and Node >= 23 (imports the
// TypeScript model directly for the demo values).
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import * as N from "../../js/src/net_model.ts";
import * as S from "../../js/src/scope_model.ts";

const here = dirname(fileURLToPath(import.meta.url));
const dev = join(here, "..", "..");
const root = join(dev, "..", "..");
const out = process.argv[2] ?? join(root, "build", "tg", "preview");
mkdirSync(out, { recursive: true });
const env = { ...process.env, UV_CACHE_DIR: process.env.UV_CACHE_DIR ?? join(root, ".uv-cache") };

function py(code) {
	const r = spawnSync("uv", ["run", "--quiet", "--project", join(root, "tools"), "python", "-B", "-c", code], { env, stdio: "inherit" });
	if (r.status !== 0) throw new Error(`python failed (${r.status})`);
}

// 1. font metrics (render_preview.write_metrics)
const metricsPath = join(out, "net-metrics.json");
py(`import sys; sys.path.insert(0, ${JSON.stringify(here)}); import render_preview as R; from pathlib import Path; R.write_metrics(Path(${JSON.stringify(metricsPath)}))`);
const METRICS = JSON.parse(readFileSync(metricsPath, "utf8"));
function textWidth(s, size, bold) {
	const m = bold ? METRICS.bold : METRICS.medium;
	let u = 0;
	for (const ch of String(s)) u += m.adv[ch.codePointAt(0)] ?? m.dflt;
	return (u / m.upm) * size;
}

// ---- recording mgraphics (copied from make_preview.mjs) ------------------------------------------

function recorder(ops, ox, oy, w, h) {
	let path = [];
	let cur = null;
	let cp = null;
	let color = [0, 0, 0, 1];
	let lw = 1;
	let cap = "butt";
	let join_ = "miter";
	let size = 10;
	let bold = false;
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
		const o = [];
		for (let i = 0; i < n; i++) {
			const a = (i / n) * 2 * Math.PI;
			o.push([x + ew / 2 + (Math.cos(a) * ew) / 2, y + eh / 2 + (Math.sin(a) * eh) / 2]);
		}
		return o;
	};
	const take = () => {
		const p = path;
		path = [];
		cur = null;
		return p;
	};
	return {
		size: [w, h],
		relative_coords: 0,
		autofill: 0,
		init() {},
		redraw() {},
		set_source_rgba(r, g, b, a) {
			if (Array.isArray(r)) [r, g, b, a] = r;
			color = [r, g, b, a ?? 1];
		},
		set_line_width(x) {
			lw = x;
		},
		set_line_cap(c) {
			cap = c;
		},
		set_line_join(j) {
			join_ = j;
		},
		move_to: moveTo,
		line_to: lineTo,
		arc(xc, yc, r, a1, a2) {
			while (a2 < a1) a2 += 2 * Math.PI;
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
		stroke() {
			ops.push({ t: "stroke", c: color, w: lw, cap, join: join_, lines: take().map((s) => ({ pts: s.pts, closed: s.closed })) });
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
	};
}

// ---- surroundings (make_preview.mjs values) --------------------------------------------------------

const hex = (h, a = 1) => {
	const n = parseInt(h.replace("#", ""), 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a];
};
const SURR = {
	dark: { bg: hex("#363636"), panel: hex("#424242"), fg: [0.8, 0.8, 0.8, 1], accent: hex("#ffad56") },
	light: { bg: hex("#a5a5a5"), panel: hex("#989898"), fg: [0.12, 0.12, 0.12, 1], accent: hex("#c47800") },
};

// ---- demo network: who reads whom ----------------------------------------------------------------

// freq reads (positions; slot k = voice k + 1): 1 reads ∅, 2 reads 1, 3 reads 2, 4 between 3 and 4,
// 5 reads itself, 6 reads 5, 7 between 8 and ∅, 8 reads 7; amp reads spread out
const FRX = [8, 0, 1, 2.4, 4, 4, 7.6, 6];
const ARX = [3.6, 2, 5, 3.6, 7, 0.5, 8, 3];
const TBL = [0.62, -0.35, 0.9, -0.8, 0.15, 0.48, -0.66, 0.3];
const ALT = 0.504;

function state(factor) {
	const a = new Array(48).fill(0);
	for (let k = 0; k < 8; k++) {
		a[8 + k] = TBL[k];
		a[16 + k] = Math.min(8, FRX[k]);
		a[24 + k] = ARX[k];
		a[36 + k] = 10 + k;
	}
	a[32] = factor; // engine order Freq, Amp, FM, Band
	a[33] = 1;
	a[34] = 1;
	a[35] = 1;
	a[44] = 1200;
	a[45] = 16;
	a[46] = 120;
	a[47] = 1;
	return a;
}

function maxFor(theme) {
	const s = SURR[theme];
	return { getcolor: (id) => (id === "live_control_fg" ? s.fg : id === "live_control_selection" ? s.accent : null) };
}

const CODE_NOW = readFileSync(join(dev, "tg_scope.js"), "utf8");
let CODE_HEAD = null;
try {
	CODE_HEAD = execFileSync("git", ["show", "HEAD:devices/tg/tg_scope.js"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
} catch {
	console.error("make_preview_net: git show HEAD:devices/tg/tg_scope.js failed; no 'before' scenes");
}

const BOX = [4, 4, 160, 157]; // the v8ui inside the scene (panel at 2 2 164 161)
const SW = 168;
const SH = 165;

function scene(name, theme, code, sc) {
	const ops = [];
	const s = SURR[theme];
	const buffers = { st: [state(sc.factor ?? 1)], sc: [new Array(2048).fill(0), new Array(2048).fill(0)] };
	const outs = [];
	const mg = recorder([], ...BOX);
	const ctx = vm.createContext({
		mgraphics: mg,
		Buffer: class {
			constructor(n) {
				this.n = n;
			}
			peek(ch, f, n) {
				const d = buffers[this.n]?.[ch - 1] ?? [];
				return Array.from({ length: n }, (_, i) => d[f + i] ?? 0);
			}
		},
		Task: class {
			constructor(fn) {
				this.fn = fn;
				ctx.__task = this;
			}
			repeat() {}
			cancel() {}
		},
		outlet: (...m) => outs.push(m),
		post() {},
		max: maxFor(theme),
		messagename: "",
		inlets: 0,
		outlets: 0,
		Date,
	});
	vm.runInContext(code, ctx);
	const msg = (n, v) => {
		ctx.messagename = n;
		ctx.anything(v);
	};
	for (let k = 0; k < 8; k++) {
		msg(`fr${k + 1}`, N.valueForPos(1, Math.min(8, FRX[k]), 1, ALT).value);
		msg(`ar${k + 1}`, N.valueForPos(2, ARX[k], 1, ALT).value);
		msg(`fm${k + 1}`, 0.4);
		msg(`bd${k + 1}`, 0.6);
		msg(`lvl${k + 1}`, 0.9);
	}
	msg("alt", ALT);
	msg("power", 0.504);
	ctx.buffers("st", "sc");
	ctx.view(1);
	if (sc.rewire && typeof ctx.rewire === "function") ctx.rewire(1);
	ctx.__task?.fn();
	if (sc.select !== undefined) {
		const [nx, ny] = S.ringPoint(sc.select);
		ctx.onclick(nx, ny, 1, 0, 0, 0, 0, 0);
		ctx.ondrag(nx, ny, 0, 0, 0, 0, 0, 0);
	}
	if (sc.drag) {
		const [voice, from, to] = sc.drag;
		const [tx, ty] = N.tailPoint(from, 1);
		ctx.onclick(tx, ty, 1, 0, 0, 0, 0, 0);
		const steps = 6;
		for (let i = 1; i <= steps; i++) {
			const p = from + ((to - from) * i) / steps;
			const [x, y] = to >= 8 && i === steps ? S.nullPoint() : S.ringPoint(p, 30);
			ctx.ondrag(x, y, 1, 0, 0, 0, 0, 0);
		}
		if (voice !== undefined && !outs.some((m) => m[1] === `fr${voice + 1}`)) console.error(`make_preview_net: ${name}: the drag sent nothing`);
	}
	ops.push({ t: "fill", c: s.bg, polys: [[[0, 0], [SW, 0], [SW, SH], [0, SH]]] });
	const pm = recorder(ops, 2, 2, 164, 161);
	pm.set_source_rgba(s.panel);
	pm.rectangle_rounded(0, 0, 164, 161, 8, 8);
	pm.fill();
	const rec = recorder(ops, ...BOX);
	for (const k of Object.keys(rec)) mg[k] = rec[k];
	ctx.paint();
	return { name, w: SW, h: SH, ops, outs };
}

const SCENES = [];
for (const theme of ["dark", "light"]) {
	if (CODE_HEAD) SCENES.push(scene(`net-before-${theme}`, theme, CODE_HEAD, { select: 2 }));
	SCENES.push(scene(`net-idle-${theme}`, theme, CODE_NOW, { rewire: true }));
	SCENES.push(scene(`net-sel3-${theme}`, theme, CODE_NOW, { rewire: true, select: 2 }));
	SCENES.push(scene(`net-drag-${theme}`, theme, CODE_NOW, { rewire: true, select: 2, drag: [2, 1, 6.2] }));
	SCENES.push(scene(`net-reach-${theme}`, theme, CODE_NOW, { rewire: true, select: 2, drag: [2, 1, 8], factor: 0.7 }));
}
const opsPath = join(out, "net-ops.json");
writeFileSync(opsPath, JSON.stringify({ scenes: SCENES.map(({ outs: _o, ...sc }) => sc) }));
for (const sc of SCENES) {
	const writes = sc.outs.filter((m) => m[0] !== 2 || m[1] !== "select").map((m) => m.join(" "));
	if (writes.length) console.log(`${sc.name}: outlets ${writes.join(" | ")}`);
}

// 2. rasterise (render_preview.render, unchanged)
py(
	`import sys, json; sys.path.insert(0, ${JSON.stringify(here)}); import render_preview as R; from pathlib import Path\n` +
		`out = Path(${JSON.stringify(out)})\n` +
		`for sc in json.loads(Path(${JSON.stringify(opsPath)}).read_text(encoding="utf-8"))["scenes"]:\n` +
		`    for s in (1, 2):\n` +
		`        p = out / (sc["name"] + (".png" if s == 1 else f"@{s}x.png"))\n` +
		`        R.render(sc, s).save(p)\n` +
		`        print("wrote", p)\n`,
);
console.log(`make_preview_net: ${SCENES.length} scenes in ${relative(root, out) || out}`);
