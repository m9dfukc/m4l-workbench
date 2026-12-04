"use strict";
// page.js: the live figures of the face style guide (tools/style_page.py inlines it with DATA).
// Faces are drawn from their .amxd boxes; painted controls by the devices' own jspainter bundles,
// run against a canvas-backed mgraphics (the same method as devices/*/test/preview/make_preview.mjs,
// which records instead of drawing).

const T = DATA.tokens;
const state = { theme: "dark", zoom: "fit", pixels: false, grid: true, named: true, margins: false, boxes: false, findings: true, paint: true };
try {
	Object.assign(state, JSON.parse(localStorage.getItem("sg-state") || "{}"));
} catch (e) {}
/** The zoom for a figure of logical width w inside root: the chosen one, or "fit" to the column (1/4 steps). */
function zoomFor(root, w, extra = 0) {
	if (state.zoom !== "fit") return Number(state.zoom);
	const avail = (root.clientWidth || 1000) - extra - 34;
	return Math.max(0.5, Math.min(2, Math.floor((avail / w) * 4) / 4));
}
/** An integer zoom for pixel figures (glyphs, type, components). */
function intZoom(min = 1) {
	return state.zoom === "fit" ? Math.max(min, 2) : Math.max(min, Number(state.zoom));
}

function saveState() {
	try {
		localStorage.setItem("sg-state", JSON.stringify(state));
	} catch (e) {}
}

// ---- colours ------------------------------------------------------------------------------------------

function hex(h, a = 1) {
	const n = parseInt(String(h).replace("#", ""), 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a];
}
function css(c) {
	return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${c.length > 3 ? c[3] : 1})`;
}
function mix(a, b, t) {
	return a.map((x, i) => x + (b[i] - x) * t);
}
function toHex(c) {
	return "#" + c.slice(0, 3).map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}
const PAL = { dark: {}, light: {} };
for (const [k, v] of Object.entries(T.palette)) if (!k.startsWith("$")) for (const th of ["dark", "light"]) PAL[th][k] = hex(v[th]);
const THEME = {
	dark: { fg: [0.8, 0.8, 0.8, 1], accent: hex(T.roles.accent.dark), modulation: hex(T.roles.modulation.dark) },
	light: { fg: [0.12, 0.12, 0.12, 1], accent: hex(T.roles.accent.light), modulation: hex(T.roles.modulation.light) },
};
function maxShim(theme) {
	const t = THEME[theme];
	return {
		getcolor(id) {
			if (id === "live_control_fg") return t.fg;
			if (id === "live_control_selection") return t.accent;
			if (id === "live_modulation") return t.modulation;
			return null;
		},
	};
}
function fontStack(name) {
	const bold = /Bold/.test(String(name));
	return (bold ? '"SG Ableton Sans Bold","Ableton Sans Bold",' : '"SG Ableton Sans Medium","Ableton Sans Medium",') + '"Inter","Helvetica Neue",Helvetica,Arial,sans-serif';
}

// ---- jspainter shims ------------------------------------------------------------------------------------

const factories = new Map();
function painterFactory(key) {
	if (!factories.has(key)) {
		const src = DATA.painters[key];
		let f = null;
		if (src) {
			try {
				f = new Function("box", "mgraphics", "max", "post", "error", "outlet", "jsarguments", "inlets", "outlets", src + '\n;return {paint: typeof paint === "function" ? paint : null};');
			} catch (e) {
				console.warn("painter does not compile:", key, e);
			}
		}
		factories.set(key, f);
	}
	return factories.get(key);
}

function makeMG(ctx, w, h) {
	let cp = null;
	let face = "Ableton Sans Medium";
	let size = 10;
	const setFont = () => (ctx.font = `${size}px ${fontStack(face)}`);
	const mg = {
		size: [w, h],
		set_source_rgba(r, g, b, a) {
			if (Array.isArray(r)) [r, g, b, a] = r;
			const c = css([r, g, b, a == null ? 1 : a]);
			ctx.fillStyle = c;
			ctx.strokeStyle = c;
		},
		set_source_rgb(r, g, b) {
			if (Array.isArray(r)) [r, g, b] = r;
			mg.set_source_rgba(r, g, b, 1);
		},
		set_line_width(x) { ctx.lineWidth = x; },
		set_line_cap(c) { ctx.lineCap = c; },
		set_line_join(j) { ctx.lineJoin = j; },
		move_to(x, y) { ctx.moveTo(x, y); cp = [x, y]; },
		line_to(x, y) { if (!cp) ctx.moveTo(x, y); else ctx.lineTo(x, y); cp = [x, y]; },
		rel_line_to(dx, dy) { mg.line_to((cp ? cp[0] : 0) + dx, (cp ? cp[1] : 0) + dy); },
		rel_move_to(dx, dy) { mg.move_to((cp ? cp[0] : 0) + dx, (cp ? cp[1] : 0) + dy); },
		curve_to(a, b, c, d, e, f) { if (!cp) ctx.moveTo(a, b); ctx.bezierCurveTo(a, b, c, d, e, f); cp = [e, f]; },
		arc(xc, yc, r, a1, a2) { ctx.arc(xc, yc, r, a1, a2, false); cp = [xc + Math.cos(a2) * r, yc + Math.sin(a2) * r]; },
		arc_negative(xc, yc, r, a1, a2) { ctx.arc(xc, yc, r, a1, a2, true); cp = [xc + Math.cos(a2) * r, yc + Math.sin(a2) * r]; },
		rectangle(x, y, rw, rh) { ctx.rect(x, y, rw, rh); cp = [x, y]; },
		rectangle_rounded(x, y, rw, rh, ow, oh) {
			const r = Math.max(0, Math.min(ow / 2, oh / 2, rw / 2, rh / 2));
			ctx.roundRect(x, y, rw, rh, r);
			cp = [x, y];
		},
		ellipse(x, y, ew, eh) { ctx.moveTo(x + ew, y + eh / 2); ctx.ellipse(x + ew / 2, y + eh / 2, ew / 2, eh / 2, 0, 0, Math.PI * 2); },
		close_path() { ctx.closePath(); },
		new_path() { ctx.beginPath(); cp = null; },
		new_sub_path() { cp = null; },
		fill() { ctx.fill(); ctx.beginPath(); cp = null; },
		fill_preserve() { ctx.fill(); },
		stroke() { ctx.stroke(); ctx.beginPath(); cp = null; },
		stroke_preserve() { ctx.stroke(); },
		select_font_face(n) { face = String(n); setFont(); },
		set_font_size(s) { size = s; setFont(); },
		text_measure(s) { setFont(); return [ctx.measureText(String(s)).width, size]; },
		show_text(s) {
			setFont();
			const [x, y] = cp || [0, 0];
			ctx.fillText(String(s), x, y);
			cp = [x + ctx.measureText(String(s)).width, y];
		},
		save() { ctx.save(); },
		restore() { ctx.restore(); },
		translate(x, y) { ctx.translate(x, y); },
		scale(x, y) { ctx.scale(x, y); },
		rotate(a) { ctx.rotate(a); },
	};
	return new Proxy(mg, {
		get(t, k) {
			if (k in t) return t[k];
			return typeof k === "string" ? function () {} : undefined;
		},
		set(t, k, v) { t[k] = v; return true; },
	});
}

const CLASS_TYPE = { "live.menu": 2, "live.tab": 2, "live.text": 2 };
const CLASS_ENUM = { "live.text": ["off", "on"], "live.tab": ["one", "two", "three"], "live.menu": ["one", "two", "three"] };

function initialOf(b) {
	const v = b.valueof || {};
	if (v.parameter_initial != null && v.parameter_initial_enable !== 0) {
		const x = Array.isArray(v.parameter_initial) ? v.parameter_initial[0] : v.parameter_initial;
		const n = Number(x);
		if (isFinite(n)) return n;
	}
	return 0;
}

function boxShim(b, ov) {
	const val = b.valueof || {};
	const bx = b.box || {};
	const over = ov.attrs || {};
	const ptype = val.parameter_type != null ? Number(val.parameter_type) : CLASS_TYPE[b.cls] || 0;
	function getattr(n) {
		if (n in over) return over[n];
		if (n.indexOf("_parameter_") === 0) {
			const k = n.slice(11);
			if (k === "range") return ptype === 2 ? val.parameter_enum || CLASS_ENUM[b.cls] || ["0", "1"] : [val.parameter_mmin != null ? val.parameter_mmin : 0, val.parameter_mmax != null ? val.parameter_mmax : 127];
			if (k === "type") return ptype;
			if (k === "shortname") return val.parameter_shortname != null ? val.parameter_shortname : val.parameter_longname || "";
			if (k === "unitstyle") return val.parameter_unitstyle != null ? val.parameter_unitstyle : 1;
			if (k === "exponent") return val.parameter_exponent != null ? val.parameter_exponent : 1;
			const x = val["parameter_" + k];
			return x != null ? x : null;
		}
		if (n === "varname") return b.varname;
		if (n in bx) return bx[n];
		return null;
	}
	return {
		maxclass: b.cls,
		varname: b.varname,
		getattr,
		setattr() {},
		getvalueof() { return ov.value != null ? ov.value : initialOf(b); },
	};
}

function runPainter(ctx, dev, b, theme, ov = {}) {
	const fac = painterFactory(dev + "/" + b.painter);
	if (!fac) return false;
	const [x, y, w, h] = b.rect;
	ctx.save();
	ctx.translate(x, y);
	ctx.beginPath();
	ctx.rect(0, 0, w, h);
	ctx.clip();
	ctx.beginPath();
	let ok = true;
	try {
		const r = fac(boxShim(b, ov), makeMG(ctx, w, h), maxShim(theme), () => {}, () => {}, () => {}, [], 1, 1);
		if (r && r.paint) r.paint();
		else ok = false;
	} catch (e) {
		console.warn("painter failed:", dev, b.painter, b.varname, e);
		ok = false;
	}
	ctx.restore();
	return ok;
}

// ---- drawing a face -------------------------------------------------------------------------------------

function roundRectPath(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

function placeholder(ctx, b, theme, label) {
	const p = PAL[theme];
	const [x, y, w, h] = b.rect;
	ctx.save();
	ctx.beginPath();
	ctx.rect(x, y, w, h);
	ctx.clip();
	ctx.fillStyle = css(p.disp);
	ctx.fillRect(x, y, w, h);
	ctx.strokeStyle = css(mix(p.disp, p.label, 0.12));
	ctx.lineWidth = 1;
	ctx.beginPath();
	for (let k = -h; k < w; k += 8) {
		ctx.moveTo(x + k + 0.5, y + h);
		ctx.lineTo(x + k + h + 0.5, y);
	}
	ctx.stroke();
	if (label && w > 40 && h > 14) {
		ctx.font = `9.5px ${fontStack("Ableton Sans Medium")}`;
		const tw = ctx.measureText(label).width;
		ctx.fillStyle = css(p.disp);
		ctx.fillRect(Math.round(x + w / 2 - tw / 2 - 4), Math.round(y + h / 2 - 8), Math.ceil(tw + 8), 14);
		ctx.fillStyle = css(mix(p.disp, p.label, 0.7));
		ctx.fillText(label, Math.round(x + w / 2 - tw / 2), Math.round(y + h / 2 + 3));
	}
	ctx.restore();
}

function drawBox(ctx, face, b, theme) {
	const p = PAL[theme];
	const [x, y, w, h] = b.rect;
	const bx = b.box;
	switch (b.cls) {
		case "panel": {
			roundRectPath(ctx, x, y, w, h, Number(bx.rounded || 0));
			ctx.fillStyle = css(bx.bgcolor || [0, 0, 0, 0]);
			ctx.fill();
			if (Number(bx.border || 0) > 0) {
				ctx.strokeStyle = css(bx.bordercolor || p.track);
				ctx.lineWidth = Number(bx.border);
				ctx.stroke();
			}
			return;
		}
		case "live.comment":
		case "comment": {
			const s = String(bx.text || "");
			ctx.font = `9.5px ${fontStack(bx.fontname || "Ableton Sans Medium")}`;
			ctx.fillStyle = css(bx.textcolor || p.label);
			const tw = ctx.measureText(s).width;
			const j = Number(bx.textjustification || 0);
			const tx = j === 1 ? Math.round(x + w / 2 - tw / 2) : j === 2 ? Math.round(x + w - 4 - tw) : x + 4;
			ctx.fillText(s, tx, y + 11);
			return;
		}
		case "live.line": {
			ctx.strokeStyle = css(p.track);
			ctx.lineWidth = 1;
			ctx.beginPath();
			if (h >= w) {
				ctx.moveTo(Math.floor(x + w / 2) + 0.5, y);
				ctx.lineTo(Math.floor(x + w / 2) + 0.5, y + h);
			} else {
				ctx.moveTo(x, Math.floor(y + h / 2) + 0.5);
				ctx.lineTo(x + w, Math.floor(y + h / 2) + 0.5);
			}
			ctx.stroke();
			return;
		}
		case "live.meter~": {
			ctx.fillStyle = css(p.field);
			ctx.fillRect(x, y, w, h);
			ctx.fillStyle = css(p.meter);
			if (h >= w) ctx.fillRect(x + 1, y + h * 0.4, w - 2, h * 0.6 - 1);
			else ctx.fillRect(x + 1, y + 1, w * 0.55, h - 2);
			return;
		}
		case "v8ui":
		case "jsui":
			placeholder(ctx, b, theme, (bx.filename || b.varname || "display").replace(/\.js$/, ""));
			return;
		case "ubutton":
		case "live.drop":
			return;
		default:
			if (b.painter && state.paint && runPainter(ctx, face.dev, b, theme)) return;
			ctx.strokeStyle = css(mix(p.bg, p.label, 0.5));
			ctx.lineWidth = 1;
			ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
			if (w > 24) {
				ctx.font = `8px ${fontStack("Ableton Sans Medium")}`;
				ctx.fillStyle = css(mix(p.bg, p.label, 0.7));
				ctx.fillText((b.varname || b.cls).slice(0, Math.floor(w / 5)), x + 3, y + Math.min(h - 3, 10));
			}
	}
}

function drawFace(ctx, face, theme) {
	const p = PAL[theme];
	ctx.fillStyle = css(p.bg);
	ctx.fillRect(0, 0, face.width, face.height);
	const vis = face.boxes.filter((b) => !b.hidden);
	// a display as tall as the face is the surface (text family): always behind
	const surfaces = new Set(face.surfaces || []);
	const isSurface = (b) => surfaces.has(boxLabel(b));
	// a small display inside a control is a transparent click layer (Automata's Dir): not drawn
	const inside = (a, b) => a.rect[0] >= b.rect[0] && a.rect[1] >= b.rect[1] && a.rect[0] + a.rect[2] <= b.rect[0] + b.rect[2] && a.rect[1] + a.rect[3] <= b.rect[1] + b.rect[3];
	const clickLayer = (b) => (b.cls === "v8ui" || b.cls === "jsui") && !isSurface(b) && vis.some((o) => o !== b && o.cls !== "panel" && o.cls !== "v8ui" && inside(b, o));
	const back = vis.filter((b) => Number(b.box.background || 0) === 1 && !isSurface(b)).reverse();
	const front = vis.filter((b) => Number(b.box.background || 0) !== 1 && !isSurface(b) && !clickLayer(b)).reverse();
	for (const b of vis.filter(isSurface)) drawBox(ctx, face, b, theme);
	for (const b of back) drawBox(ctx, face, b, theme);
	for (const b of front) drawBox(ctx, face, b, theme);
}

// A canvas of logical size w x h at the page's zoom; draw(ctx) in logical pixels.
function makeCanvas(w, h, draw, opt = {}) {
	const z = opt.zoom || state.zoom;
	const pixels = opt.pixels != null ? opt.pixels : state.pixels;
	const dpr = window.devicePixelRatio || 1;
	const c = document.createElement("canvas");
	const k = pixels ? 1 : z * dpr;
	c.width = Math.round(w * k);
	c.height = Math.round(h * k);
	c.style.width = w * z + "px";
	c.style.height = h * z + "px";
	if (pixels) c.className = "pix";
	const ctx = c.getContext("2d");
	ctx.scale(k, k);
	draw(ctx);
	return c;
}

// ---- overlay --------------------------------------------------------------------------------------------

const SVGNS = "http://www.w3.org/2000/svg";
function el(tag, attrs, parent) {
	const e = document.createElementNS(SVGNS, tag);
	for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
	if (parent) parent.appendChild(e);
	return e;
}
function boxLabel(b) {
	return b.varname || b.longname || (b.box && typeof b.box.text === "string" ? b.box.text.slice(0, 20) : "") || `${b.cls}#${b.i}`;
}

function findingsByBox(face) {
	const m = new Map();
	for (const f of face.findings || []) for (const name of f.boxes || []) {
		if (!m.has(name)) m.set(name, []);
		m.get(name).push(f);
	}
	return m;
}

const CLASS_COL = { "live.dial": "#5fb3d9", "live.numbox": "#c58fe0", "live.menu": "#c58fe0", "live.text": "#7fd18b", "live.tab": "#e0c060", "live.comment": "#9a9a9a", v8ui: "#e07f7f", panel: "#777" };

function overlay(stage, face, z, opt = {}) {
	const W = face.width;
	const H = face.height;
	const svg = el("svg", { width: W * z, height: H * z, viewBox: `0 0 ${W} ${H}` });
	const px = 1 / z;
	if (state.margins || opt.margins) {
		const m = T.frame.margin;
		el("path", { d: `M0 0H${W}V${H}H0Z M${m} ${m}V${H - m}H${W - m}V${m}Z`, fill: "rgba(255,40,110,.22)", "fill-rule": "evenodd" }, svg);
	}
	if (state.grid || opt.grid) {
		for (const y of Object.keys(face.lines_y || {}).map(Number)) el("line", { x1: 0, x2: W, y1: y, y2: y, stroke: "rgba(0,200,255,.55)", "stroke-width": px, "stroke-dasharray": `${3 * px} ${2 * px}` }, svg);
		for (const x of Object.keys(face.lines_x || {}).map(Number)) el("line", { x1: x, x2: x, y1: 0, y2: H, stroke: "rgba(0,200,255,.28)", "stroke-width": px, "stroke-dasharray": `${3 * px} ${2 * px}` }, svg);
	}
	if (state.named || opt.named) {
		let lastLabel = -1e9;
		const named = Object.entries(face.named_lines || {}).filter(([k]) => !k.startsWith("$")).sort((a, b) => a[1] - b[1]);
		for (const [name, y] of named) {
			el("line", { x1: -6 * px, x2: W + 6 * px, y1: y, y2: y, stroke: "rgba(255,0,200,.85)", "stroke-width": px }, svg);
			const ly = Math.max(y + 3.5 * px, lastLabel + 12 * px);
			lastLabel = ly;
			const t = el("text", { x: W + 10 * px, y: ly, fill: "rgba(255,0,200,.95)", "font-size": 11 * px, "font-family": "Helvetica, Arial, sans-serif" }, svg);
			t.textContent = `${name} ${y}`;
		}
	}
	const vis = face.boxes.filter((b) => !b.hidden);
	if (state.boxes || opt.boxes) {
		for (const b of vis) {
			const [x, y, w, h] = b.rect;
			if (b.cls === "ubutton") continue;
			el("rect", { x, y, width: w, height: h, fill: "none", stroke: CLASS_COL[b.cls] || "#bbb", "stroke-width": px, opacity: b.cls === "panel" ? 0.5 : 0.9 }, svg);
		}
	}
	if (state.findings) {
		const fb = findingsByBox(face);
		for (const b of vis) {
			const fs = fb.get(boxLabel(b));
			if (!fs) continue;
			const lv = fs.some((f) => f.level === "error") ? "error" : fs.some((f) => f.level === "warning") ? "warning" : "excepted";
			const [x, y, w, h] = b.rect;
			const col = lv === "error" ? "rgb(255,59,48)" : lv === "warning" ? "rgb(255,159,10)" : "rgb(127,209,139)";
			const fill = lv === "error" ? "rgba(255,59,48,.14)" : lv === "warning" ? "rgba(255,159,10,.10)" : "none";
			el("rect", { x: x - px, y: y - px, width: w + 2 * px, height: h + 2 * px, fill, stroke: col, "stroke-width": 1.5 * px, "stroke-dasharray": lv === "excepted" ? `${2 * px} ${2 * px}` : "none" }, svg);
		}
	}
	stage.appendChild(svg);
	// hover
	stage.addEventListener("mousemove", (ev) => {
		const r = stage.getBoundingClientRect();
		const fx = (ev.clientX - r.left) / z;
		const fy = (ev.clientY - r.top) / z;
		const hit = vis.filter((b) => b.cls !== "ubutton" && fx >= b.rect[0] && fx < b.rect[0] + b.rect[2] && fy >= b.rect[1] && fy < b.rect[1] + b.rect[3]);
		const front = hit.filter((b) => b.cls !== "panel")[0] || hit[0];
		showTip(ev, front ? tipFor(face, front) : `<span class="x">${Math.floor(fx)}, ${Math.floor(fy)}</span>`);
	});
	stage.addEventListener("mouseleave", hideTip);
}

const tip = document.getElementById("tip");
function esc(s) {
	return String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
}
function tipFor(face, b) {
	const fs = findingsByBox(face).get(boxLabel(b)) || [];
	let s = `<b>${esc(boxLabel(b))}</b> · ${esc(b.cls)}<br>${b.rect.join(" ")}`;
	if (b.longname) s += `<br>Long Name: ${esc(b.longname)}`;
	if (b.painter) s += `<br>painter: ${esc(b.painter)}`;
	for (const f of fs) s += `<br><span class="${f.level === "excepted" ? "x" : "f"}">${esc(f.rule)}: ${esc(f.msg)}${f.why ? " — " + esc(f.why) : ""}</span>`;
	return s;
}
function showTip(ev, html) {
	tip.innerHTML = html;
	tip.hidden = false;
	const pad = 14;
	let x = ev.clientX + pad;
	let y = ev.clientY + pad;
	const r = tip.getBoundingClientRect();
	if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - pad;
	if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - pad;
	tip.style.left = x + "px";
	tip.style.top = y + "px";
}
function hideTip() {
	tip.hidden = true;
}

function faceStage(face, opt = {}) {
	const z = opt.zoom || state.zoom;
	const wrap = document.createElement("div");
	wrap.className = "scroll";
	const stage = document.createElement("div");
	stage.className = "stage";
	stage.style.marginRight = (state.named || opt.named) && Object.keys(face.named_lines || {}).length ? "110px" : "0";
	stage.appendChild(makeCanvas(face.width, face.height, (ctx) => drawFace(ctx, face, opt.theme || state.theme), { zoom: z }));
	overlay(stage, face, z, opt);
	wrap.appendChild(stage);
	return wrap;
}

function counts(face) {
	const c = { error: 0, warning: 0, excepted: 0 };
	for (const f of face.findings || []) c[f.level] = (c[f.level] || 0) + 1;
	return c;
}
function badges(c) {
	return (c.error ? `<span class="badge err">${c.error} error${c.error > 1 ? "s" : ""}</span> ` : "") + (c.warning ? `<span class="badge warn">${c.warning} warning${c.warning > 1 ? "s" : ""}</span> ` : `<span class="badge ok">no warnings</span> `) + (c.excepted ? `<span class="badge">${c.excepted} excepted</span>` : "");
}

// ---- figures --------------------------------------------------------------------------------------------

const FIG = {};

FIG.faces = (root) => {
	for (const face of DATA.faces) {
		const d = document.createElement("div");
		d.className = "fig";
		const visible = face.boxes.filter((b) => !b.hidden).length;
		d.innerHTML = `<div class="fighead"><span class="t">${esc(face.title)}</span><span class="m">${esc(face.file)} · ${face.width} × ${face.height} · ${esc(face.family)} · ${visible} visible boxes${face.extra ? ` · <em>${esc(face.branch ? "branch " + face.branch : "not on main")}</em>` : ""}</span>${badges(counts(face))}</div>`;
		root.appendChild(d);
		d.appendChild(faceStage(face, { zoom: zoomFor(root, face.width, state.named && Object.keys(face.named_lines || {}).length ? 110 : 0) }));
	}
	root.insertAdjacentHTML("beforeend", `<div class="legend"><span><i style="border-color:rgba(0,200,255,.7);border-top-style:dashed"></i>shared lines (≥ 3 edges)</span><span><i style="border-color:#ff00c8"></i>named lines of the register or face</span><span><i style="border-color:#ff9f0a"></i>warning</span><span><i style="border-color:#7fd18b;border-top-style:dashed"></i>excepted (reason in tokens.json)</span><span>Displays are placeholders; hover any box for its name, rect and findings.</span></div>`);
};

FIG["grid-classical"] = (root) => {
	const face = DATA.faces.find((f) => f.face === "tg/tg.amxd") || DATA.faces[0];
	const d = document.createElement("div");
	d.className = "fig";
	d.innerHTML = `<div class="fighead"><span class="t">Classical lines on ${esc(face.title)}</span><span class="m">named lines, shared edges and the 4-px margin</span></div>`;
	root.appendChild(d);
	d.appendChild(faceStage(face, { named: true, grid: true, margins: true, zoom: zoomFor(root, face.width, 110) }));
};

FIG["grid-text"] = (root) => {
	const fam = T.registers.type;
	const W = 720;
	const H = T.frame.height;
	const M = fam.module;
	const col = fam.column;
	const cx = W - 4 - col;
	const pw = cx - 16 - 4;
	const d = document.createElement("div");
	d.className = "fig";
	d.innerHTML = `<div class="fighead"><span class="t">Type register</span><span class="m">${W} × ${H} · picture at 4 4, ${H - 9} high · text column ${col} px, 16 px right of it · rows of ${M} px, baseline 11 · quantum ${fam.quantum}</span></div>`;
	const theme = state.theme;
	const p = PAL[theme];
	const paper = theme === "dark" ? [0, 0, 0, 1] : [1, 1, 1, 1];
	const ink = theme === "dark" ? [1, 1, 1, 1] : [0, 0, 0, 1];
	const z = zoomFor(root, W);
	const stage = document.createElement("div");
	stage.className = "stage";
	stage.appendChild(
		makeCanvas(W, H, (ctx) => {
			ctx.fillStyle = css(p.bg);
			ctx.fillRect(0, 0, W, H);
			ctx.fillStyle = css(paper);
			ctx.fillRect(4, 4, pw, 160);
			// a few notes on the paper: sound filled, silence outlined, "now" a 1-px line
			ctx.fillStyle = css(ink);
			const notes = [[20, 30, 46, 6], [80, 54, 70, 6], [170, 22, 38, 6], [230, 98, 90, 6], [350, 70, 50, 6], [420, 126, 60, 6]];
			for (const [x, y, w, h] of notes) ctx.fillRect(x, y, w, h);
			ctx.strokeStyle = css(ink);
			ctx.lineWidth = 1;
			ctx.strokeRect(500.5, 46.5, 40, 5);
			ctx.fillRect(300, 4, 1, 160);
			ctx.font = `9.5px ${fontStack("Ableton Sans Medium")}`;
			const rows = [["Grid", "1/16"], ["Steps", "32"], ["Ring", "900 ms"], ["Hold", "50 %"], ["Accent", "70 %"], ["One Voice", "On"], ["Decay", "1.40 s"]];
			const top = 4 + 2 * M;
			// form letters, 32 px
			ctx.font = `30px ${fontStack("Ableton Sans Medium")}`;
			const letters = ["A", "A", "B", "A"];
			letters.forEach((l, i) => {
				const x = cx + i * 28;
				if (i === 0) {
					ctx.fillStyle = css(p.sel);
					ctx.fillRect(x, 4, 26, 32);
					ctx.fillStyle = css(p.selFg);
				} else ctx.fillStyle = css(p.text);
				ctx.fillText(l, x + 4, 4 + 27);
			});
			ctx.font = `9.5px ${fontStack("Ableton Sans Medium")}`;
			rows.forEach(([k, v], i) => {
				const y = top + i * M;
				ctx.fillStyle = css(p.label);
				ctx.fillText(k, cx, y + 11);
				const on = v === "On";
				const tw = ctx.measureText(v).width;
				if (on) {
					ctx.fillStyle = css(p.sel);
					ctx.fillRect(Math.round(cx + 80 - tw - 3), y + 2, Math.ceil(tw + 6), 11);
					ctx.fillStyle = css(p.selFg);
				} else ctx.fillStyle = css(p.text);
				ctx.fillText(v, Math.round(cx + 80 - tw), y + 11);
			});
			// hover line under one value
			ctx.fillStyle = css(p.text);
			const hv = ctx.measureText("900 ms").width;
			ctx.fillRect(Math.round(cx + 80 - hv), top + 2 * M + 13, Math.ceil(hv), 1);
			// orange: "not the normal plan" (held by hand)
			ctx.fillStyle = css(hex("#ffad56"));
			ctx.fillRect(4 + 140, 4 + 74, 3, 20);
		}, { zoom: z }),
	);
	const svg = el("svg", { width: W * z, height: H * z, viewBox: `0 0 ${W} ${H}` });
	const px = 1 / z;
	if (state.named) {
		for (let k = 0; k <= 10; k++) el("line", { x1: cx - 4, x2: W, y1: 4 + k * M, y2: 4 + k * M, stroke: "rgba(255,0,200,.55)", "stroke-width": px }, svg);
		for (let k = 0; k < 10; k++) el("line", { x1: cx, x2: cx + col, y1: 4 + k * M + 11, y2: 4 + k * M + 11, stroke: "rgba(0,200,255,.6)", "stroke-width": px, "stroke-dasharray": `${2 * px} ${2 * px}` }, svg);
		for (const x of [4, 4 + pw, cx, cx + 80, cx + 88, cx + col]) el("line", { x1: x, x2: x, y1: 0, y2: H, stroke: "rgba(255,0,200,.45)", "stroke-width": px }, svg);
	}
	if (state.margins) el("path", { d: `M0 0H${W}V${H}H0Z M4 4V${H - 5}H${W - 4}V4Z`, fill: "rgba(255,40,110,.22)", "fill-rule": "evenodd" }, svg);
	stage.appendChild(svg);
	const wrap = document.createElement("div");
	wrap.className = "scroll";
	wrap.appendChild(stage);
	d.appendChild(wrap);
	d.insertAdjacentHTML("beforeend", `<div class="legend"><span><i style="border-color:#ff00c8"></i>16-px rows, column edges 0 · 80 · 88 · 112</span><span><i style="border-color:rgba(0,200,255,.8);border-top-style:dashed"></i>baselines (+11)</span><span>A schematic from the tokens, not a device: sound filled, silence outlined, "now" a 1-px line, "on" an inverted chip, orange = held by hand.</span></div>`);
	root.appendChild(d);
};

FIG.type = (root) => {
	const d = document.createElement("div");
	d.className = "fig";
	d.innerHTML = `<div class="fighead"><span class="t">Ableton Sans Medium 9.5</span><span class="m">baselines on whole pixels: (h + 8) >> 1 · drawn at 1×, pixels enlarged</span></div>`;
	const p = PAL[state.theme];
	const W = 400;
	const H = 140;
	const z = Math.max(2, Math.min(intZoom(2) + 1, Math.floor(((root.clientWidth || 1000) - 34) / W)));
	const cv = makeCanvas(
		W,
		H,
		(ctx) => {
			ctx.fillStyle = css(p.bg);
			ctx.fillRect(0, 0, W, H);
			const f = (sz, bold) => (ctx.font = `${sz}px ${fontStack(bold ? "Ableton Sans Bold" : "Ableton Sans Medium")}`);
			const guide = (y) => {
				if (!state.named) return;
				ctx.fillStyle = "rgba(255,0,200,.55)";
				ctx.fillRect(0, y, W, 1);
			};
			// a 15-px field and a 13-px label
			ctx.fillStyle = css(p.field);
			ctx.beginPath();
			ctx.roundRect(8, 8, 52, 15, 3);
			ctx.fill();
			f(9.5);
			ctx.fillStyle = css(p.text);
			let s = "1/16";
			ctx.fillText(s, Math.round(8 + 26 - ctx.measureText(s).width / 2), 8 + 11);
			ctx.fillStyle = css(p.label);
			ctx.fillText("Rate", 66, 8 + 11);
			guide(8 + 11);
			ctx.fillStyle = css(p.label);
			ctx.fillText("Sync Len", 130, 10 + 10);
			ctx.fillStyle = "rgba(0,200,255,.35)";
			if (state.boxes) {
				ctx.fillRect(130, 10, 1, 13);
				ctx.fillRect(8, 8, 1, 15);
			}
			// sizes
			f(9.5);
			ctx.fillStyle = css(p.text);
			ctx.fillText("9.5  Value 0.50 · −6.0 dB · C♯2 · ×1.12 · 1/32T", 8, 46);
			f(9);
			ctx.fillText("9    painter in a 14-px box", 8, 62);
			f(8);
			ctx.fillStyle = css(p.label);
			ctx.fillText("8    quiet readout inside a display: ×1.12   20 Hz", 8, 76);
			f(9.5, true);
			ctx.fillStyle = css(p.text);
			ctx.fillText("Bold 9.5  Write · Read · LFO 1   (aliasing only, open: Q2)", 8, 94);
			// tabular figures, right-aligned on a value edge
			f(9.5);
			const vals = ["0.25 Hz", "4.00 Hz", "12.0 Hz", "−6.0 dB", "+12 st"];
			vals.forEach((v, i) => {
				ctx.fillStyle = css(p.label);
				ctx.fillText(["Rate", "Rate", "Rate", "Out", "Pitch"][i], 300, 46 + i * 16);
				ctx.fillStyle = css(p.text);
				ctx.fillText(v, Math.round(388 - ctx.measureText(v).width), 46 + i * 16);
			});
			ctx.fillStyle = "rgba(255,0,200,.5)";
			if (state.named) ctx.fillRect(388, 34, 1, 80);
			f(9.5);
			ctx.fillStyle = css(p.label);
			ctx.fillText("Words: Rate · Dir · Surv · Expo   no arrows: N NE E SE S SW W NW", 8, 128);
		},
		{ zoom: z, pixels: true },
	);
	const stage = document.createElement("div");
	stage.className = "stage";
	stage.appendChild(cv);
	const wrap = document.createElement("div");
	wrap.className = "scroll";
	wrap.appendChild(stage);
	d.appendChild(wrap);
	root.appendChild(d);
};

function swatch(name, dark, light, use) {
	return `<div class="sw"><div class="c" style="background:${dark}"><span>${dark}</span></div><div class="c" style="background:${light}"><span>${light}</span></div><div><div class="n">${esc(name)}</div><div class="u">${esc(use || "")}</div></div></div>`;
}

FIG.palette = (root) => {
	const d = document.createElement("div");
	d.className = "fig";
	let h = `<div class="fighead"><span class="t">Graphite palette</span><span class="m">dark · light, as in every kit (check_face compares them)</span></div><div class="swatches swrow">`;
	for (const [k, v] of Object.entries(T.palette)) if (!k.startsWith("$")) h += swatch(k, v.dark, v.light, v.use);
	h += `</div><div class="sub-h">Panel: black at 7 % over the surface</div><div class="swatches swrow">`;
	const pd = toHex(mix(PAL.dark.bg, [0, 0, 0, 1], 0.07));
	const pl = toHex(mix(PAL.light.bg, [0, 0, 0, 1], 0.07));
	h += swatch("panel surface (computed)", pd, pl, "what a panel_* looks like on the device surface");
	h += `</div><div class="sub-h">Device-specific surfaces</div><div class="swatches swrow">`;
	for (const [k, v] of Object.entries(T.surfaces)) {
		if (k.startsWith("$")) continue;
		for (const [n, c] of Object.entries(v)) h += `<div class="sw"><div class="c" style="background:${c}"><span>${c}</span></div><div></div><div><div class="n">${esc(n)}</div><div class="u">${esc(k)}</div></div></div>`;
	}
	h += "</div>";
	d.innerHTML = h;
	root.appendChild(d);
};

FIG.roles = (root) => {
	const d = document.createElement("div");
	d.className = "fig";
	let h = `<div class="fighead"><span class="t">Roles</span><span class="m">one meaning each; "theme" roles come from Live at paint time (fallback shown)</span></div><div class="swatches swrow">`;
	for (const [k, v] of Object.entries(T.roles)) if (!k.startsWith("$")) h += swatch(k + (v.theme ? ` (${v.theme})` : ""), v.dark, v.light, v.use);
	h += `<div class="sw"><div class="c" style="background:#ff5a00"><span>#ff5a00</span></div><div class="c" style="background:#ff5a00"><span>#ff5a00</span></div><div><div class="n">orange (Automata 10 T)</div><div class="u">the readout window only; the same in both themes</div></div></div>`;
	h += `</div><div class="sub-h">Mixed tones of the glyphs (panel → text)</div><div class="swatches swrow">`;
	const g = T.glyphs;
	const tone = (t) => [toHex(mix(PAL.dark.panel, PAL.dark.text, t)), toHex(mix(PAL.light.panel, PAL.light.text, t))];
	for (const [n, t, use] of [["die at rest", g.die.rest, "DICE_REST"], ["reset at rest", g.reset.rest, "RESET_REST"], ["power off", g.power.off, "POWER_OFF"]]) {
		const [a, b] = tone(t);
		h += swatch(`${n} (${t})`, a, b, use);
	}
	const ia = g.inactive_alpha;
	h += swatch(`inactive text (α ${ia.dark} / ${ia.light})`, toHex(mix(PAL.dark.bg, PAL.dark.text, ia.dark)), toHex(mix(PAL.light.bg, PAL.light.text, ia.light)), "any control of a switched-off group");
	h += "</div>";
	d.innerHTML = h;
	root.appendChild(d);
};

const SPECS = [
	["tg/tg.amxd", "macx", "Dial, tall", "52 × 48, unipolar"],
	["tg/tg.amxd", "rv_size", "Dial, bipolar", "arc from the centre", { value: 30 }],
	["tg/tg.amxd", "damping", "Dial, accent", "the theme accent (G15)"],
	["tg/tg.amxd", "macy", "Dial, modulated", "base at 30 %, Live's LFO further on", { value: 0.52, attrs: { ismodulated: 32, bordercolor: [0.3, 0.25, 0.75, 1] } }],
	["tg/tg.amxd", "rv_mix", "Dial, inactive", "tricolor 0 1 1 1", { attrs: { tricolor: [0, 1, 1, 1] } }],
	["tg/tg.amxd", "lvl_1", "Dial, tiny", "25 × 23, no name, no value", { value: 0.8 }],
	["tg/tg.amxd", "v_fm_1", "Number field", "34 × 15, LCD", { value: 0.5 }],
	["tg/tg.amxd", "synclen", "Number field, enum", "52 × 15"],
	["tg/tg.amxd", "sync_1", "Menu", "no arrow", { value: 7 }],
	["tg/tg.amxd", "sync_2", "Menu, flash", "outline in the accent", { value: 9, attrs: { tricolor: [1, 0, 1, 1] } }],
	["tg/tg.amxd", "sync_3", "Menu, Man", "the note in the accent", { value: 21 }],
	["tg/tg.amxd", "dc", "Toggle, off", "pill outline", { value: 0 }],
	["tg/tg.amxd", "dc", "Toggle, on", "inverted chip", { value: 1 }],
	["tg/tg.amxd", "edit_channel", "Tab, vertical", "rows of 15 px", { value: 1 }],
	["tg/tg.amxd", "edit_mode", "Tab, icons", "10 × 11 icons", { value: 0 }],
	["tg/tg.amxd", "lbl_synclen", "Caption", "live.text \"~Sync Len\""],
	["tg/tg.amxd", "reverb_on", "Power glyph, on", "15 × 15", { value: 1 }],
	["tg/tg.amxd", "reverb_on", "Power glyph, off", "45 % from the panel", { value: 0 }],
	["tg/tg.amxd", "reset_value", "Reset glyph", "11 × 15, no parameter"],
	["tg/tg.amxd", "dice_value", "Die", "2 / 3 / 4 pips by row"],
	["aliasing/aliasing-a.amxd", "w_mode", "Tab (aliasing)", "50 × 15", { value: 0 }],
	["aliasing/aliasing-a.amxd", "w_active", "Menu (aliasing)", "56 × 15"],
	["aliasing/aliasing-a.amxd", "r_smooth", "Toggle (aliasing)", "56 × 15", { value: 1 }],
	["aliasing/aliasing-a.amxd", "w_free_pitch", "Dial, write (aliasing)", "42 × 48: the write role"],
	["aliasing/aliasing-a.amxd", "mod_l1_wp", "Matrix cell (aliasing)", "28 × 12", { value: 0.4 }],
	["automata/automata.amxd", "seed", "Value row (Automata)", "52 × 15, no box"],
	["automata/automata.amxd", "reseed", "Verb (Automata)", "a word"],
	["automata/automata.amxd", "hold", "Latch on (Automata)", "inverted chip", { value: 1 }],
	["automata/automata.amxd", "reseed_in", "Jack (Automata)", "12 × 15 trigger input"],
	["automata/automata.amxd", "direction", "Dir glyph (Automata)", "3 × 3 cells", { value: 2 }],
	["automata/automata.amxd", "pump", "Dial, centre zero (Automata)", "arc from the middle"],
	["automata/automata.amxd", "rate_mode", "Tab (Automata)", "Sync · Free · Notes"],
	["automata/automata.amxd", "settings", "Settings glyph (Automata)", "24 × 18 click area"],
	["fsm/fsm.amxd", "when", "Value row (FSM)", "85 × 15 on the 16-px pitch"],
	["fsm/fsm.amxd", "store", "Verb (FSM)", "a word"],
	["fsm/fsm.amxd", "settings", "Settings glyph (FSM)", "18 × 18"],
	["fsm/fsm.amxd", "name", "Name (FSM)", "the target's name"],
];

function specimen(face, b, theme, ov, z, pixels) {
	const pad = 6;
	const [, , w, h] = b.rect;
	const p = PAL[theme];
	const shifted = Object.assign({}, b, { rect: [pad, pad, w, h] });
	return makeCanvas(
		w + 2 * pad,
		h + 2 * pad,
		(ctx) => {
			ctx.fillStyle = css(p.bg);
			ctx.fillRect(0, 0, w + 2 * pad, h + 2 * pad);
			ctx.fillStyle = css([0, 0, 0, 0.07]);
			ctx.fillRect(0, 0, w + 2 * pad, h + 2 * pad);
			if (!runPainter(ctx, face.dev, shifted, theme, ov)) drawBox(ctx, face, shifted, theme);
		},
		{ zoom: z, pixels },
	);
}

FIG.components = (root) => {
	const d = document.createElement("div");
	d.className = "fig";
	d.innerHTML = `<div class="fighead"><span class="t">Components</span><span class="m">each drawn by its device's own painter, dark and light, at ${intZoom()}×${state.pixels ? " (1× pixels)" : ""}</span></div>`;
	const grid = document.createElement("div");
	grid.className = "specs";
	for (const [fk, v, cap, sub, ov] of SPECS) {
		const face = DATA.faces.find((f) => f.face === fk);
		const b = face && face.boxes.find((x) => x.varname === v);
		if (!b) continue;
		const s = document.createElement("div");
		s.className = "spec";
		const pair = document.createElement("div");
		pair.className = "pair";
		for (const th of ["dark", "light"]) pair.appendChild(specimen(face, b, th, ov || {}, intZoom(), state.pixels));
		s.appendChild(pair);
		s.insertAdjacentHTML("beforeend", `<div class="cap">${esc(cap)}<small>${esc(sub)} · ${esc(b.cls)} ${b.rect[2]} × ${b.rect[3]} · ${esc(b.painter || "")}</small></div>`);
		grid.appendChild(s);
	}
	d.appendChild(grid);
	root.appendChild(d);
};

FIG.glyphs = (root) => {
	const d = document.createElement("div");
	d.className = "fig";
	const Z = 8;
	d.innerHTML = `<div class="fighead"><span class="t">Glyphs at 1×, enlarged ${Z}×</span><span class="m">every pixel as Live draws it at 1× (pixel grid on top); the dice, the reset, the power glyph and the Edit Mode icons</span></div>`;
	const face = DATA.faces.find((f) => f.face === "tg/tg.amxd");
	const grid = document.createElement("div");
	grid.className = "specs";
	grid.style.gridTemplateColumns = "repeat(auto-fill, minmax(320px, 1fr))";
	const items = [
		["dice_value", "Die, 2 pips", {}],
		["dice_level", "Die, 3 pips", {}],
		["dice_sync", "Die, 4 pips", {}],
		["dice_value", "Die, pressed", { value: 1 }],
		["reset_value", "Reset", {}],
		["reverb_on", "Power, on", { value: 1 }],
		["reverb_on", "Power, off", { value: 0 }],
		["edit_mode", "Edit Mode: Draw selected", { value: 0 }],
	];
	for (const [v, cap, ov] of items) {
		const b = face && face.boxes.find((x) => x.varname === v);
		if (!b) continue;
		const s = document.createElement("div");
		s.className = "spec";
		const pair = document.createElement("div");
		pair.className = "pair";
		for (const th of ["dark", "light"]) {
			const st = document.createElement("div");
			st.className = "stage";
			const c = specimen(face, b, th, ov, Z, true);
			st.appendChild(c);
			const w = b.rect[2] + 12;
			const h = b.rect[3] + 12;
			const svg = el("svg", { width: w * Z, height: h * Z, viewBox: `0 0 ${w} ${h}` });
			const px = 1 / Z;
			for (let x = 0; x <= w; x++) el("line", { x1: x, x2: x, y1: 0, y2: h, stroke: "rgba(128,128,128,.25)", "stroke-width": px }, svg);
			for (let y = 0; y <= h; y++) el("line", { x1: 0, x2: w, y1: y, y2: y, stroke: "rgba(128,128,128,.25)", "stroke-width": px }, svg);
			el("rect", { x: 6, y: 6, width: b.rect[2], height: b.rect[3], fill: "none", stroke: "rgba(0,200,255,.7)", "stroke-width": 1.5 * px }, svg);
			st.appendChild(svg);
			pair.appendChild(st);
		}
		s.appendChild(pair);
		s.insertAdjacentHTML("beforeend", `<div class="cap">${esc(cap)}<small>${esc(v)} · box ${b.rect[2]} × ${b.rect[3]} (cyan)</small></div>`);
		grid.appendChild(s);
	}
	d.appendChild(grid);
	root.appendChild(d);
};

FIG.findings = (root) => {
	const d = document.createElement("div");
	d.className = "fig";
	let h = `<div class="fighead"><span class="t">Gap to the target (check_face.py)</span><span class="m">${DATA.faces.length} faces · tokens ${esc(T.version)}</span></div><div class="tablewrap"><table class="findings"><thead><tr><th>Face</th><th>Level</th><th>Rule</th><th>Finding</th><th>Boxes</th></tr></thead><tbody>`;
	const all = [...DATA.faces, DATA.kits];
	for (const f of all) {
		for (const x of f.findings || []) {
			const det = x.detail || {};
			const boxes = (x.boxes || []).map((b) => (det[b] ? `${b} (${det[b]})` : b));
			const bs = boxes.slice(0, 8).join(", ") + (boxes.length > 8 ? ` … +${boxes.length - 8}` : "");
			h += `<tr><td>${esc(f.face)}</td><td class="lv ${x.level}">${x.level}</td><td>${esc(x.rule)}</td><td>${esc(x.msg)}${x.why ? `<br><span style="color:var(--muted)">${esc(x.why)}</span>` : ""}</td><td>${esc(bs)}</td></tr>`;
		}
	}
	h += "</tbody></table></div>";
	d.innerHTML = h;
	root.appendChild(d);
};

// ---- page ------------------------------------------------------------------------------------------------

function renderAll() {
	for (const node of document.querySelectorAll(".figure")) {
		node.innerHTML = "";
		const f = FIG[node.dataset.figure];
		if (f) {
			try {
				f(node);
			} catch (e) {
				node.textContent = "figure failed: " + e;
				console.error(e);
			}
		}
	}
}

function syncControls() {
	for (const seg of document.querySelectorAll(".seg")) for (const b of seg.querySelectorAll("button")) b.classList.toggle("on", String(state[seg.dataset.ctl]) === b.dataset.v);
	for (const c of document.querySelectorAll("input[data-ctl]")) c.checked = !!state[c.dataset.ctl];
}

for (const seg of document.querySelectorAll(".seg")) {
	seg.addEventListener("click", (ev) => {
		const b = ev.target.closest("button");
		if (!b) return;
		const k = seg.dataset.ctl;
		state[k] = k === "zoom" && b.dataset.v !== "fit" ? Number(b.dataset.v) : b.dataset.v;
		saveState();
		syncControls();
		renderAll();
	});
}
for (const c of document.querySelectorAll("input[data-ctl]")) {
	c.addEventListener("change", () => {
		state[c.dataset.ctl] = c.checked;
		saveState();
		renderAll();
	});
}
document.querySelector(".pagetheme").addEventListener("click", () => {
	const r = document.documentElement;
	const cur = r.dataset.theme || "auto";
	r.dataset.theme = cur === "auto" ? "dark" : cur === "dark" ? "light" : "auto";
	if (r.dataset.theme === "auto") delete r.dataset.theme;
});

let resizeT = 0;
addEventListener("resize", () => {
	if (state.zoom !== "fit") return;
	clearTimeout(resizeT);
	resizeT = setTimeout(renderAll, 200);
});

syncControls();
const fontLoads = [document.fonts.load('9.5px "SG Ableton Sans Medium"'), document.fonts.load('9.5px "SG Ableton Sans Bold"')];
Promise.all(fontLoads)
	.catch(() => {})
	.then(() => document.fonts.ready)
	.then(renderAll);
