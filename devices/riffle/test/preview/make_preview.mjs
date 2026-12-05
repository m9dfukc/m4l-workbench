// Draws the faces of Riffle and Riffle Port with the real bundles (devices/riffle/riffle_*.js) in a recording mgraphics, laid out
// after the two .amxd files. Writes the drawing steps as JSON for render_preview.py.
//   node devices/riffle/test/preview/make_preview.mjs METRICS.json OPS.json
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { core } from "../../js/src/core_model.ts";
import { defaultSong, encodeSong } from "../../js/src/score_model.ts";
import { SCALES } from "../../js/src/util_model.ts";

const DIR = fileURLToPath(new URL("../../", import.meta.url));
const [metricsFile, outFile] = process.argv.slice(2);
const METRICS = JSON.parse(readFileSync(metricsFile, "utf8"));
const measure = (s, size, bold) => {
	const m = METRICS[bold ? "bold" : "medium"];
	let w = 0;
	for (const ch of s) w += m.adv[String(ch.codePointAt(0))] ?? m.dflt;
	return (w * size) / m.upm;
};
function patch(file) {
	const data = readFileSync(DIR + file);
	const i = data.indexOf("ptch");
	return JSON.parse(data.subarray(i + 8, i + 8 + data.readUInt32LE(i + 4)).toString("utf8").replace(/\0+$/, "")).patcher;
}
/** a recording mgraphics; ox, oy = the place of the box on the face */
function recorder(ops, ox, oy, size) {
	let col = [0, 0, 0, 1];
	let path = [];
	let poly = [];
	let pos = [0, 0];
	let font = { size: 9.5, bold: false };
	return {
		size, init() {}, redraw() {},
		set_source_rgba(...c) { col = c; },
		rectangle(x, y, w, h) { path.push([x + ox, y + oy, w, h]); },
		move_to(x, y) { pos = [x, y]; poly = [[x + ox, y + oy]]; },
		line_to(x, y) { poly.push([x + ox, y + oy]); },
		close_path() {},
		fill() {
			if (path.length) ops.push({ t: "rects", c: col, r: path });
			else if (poly.length > 2) ops.push({ t: "poly", c: col, p: poly });
			path = [];
			poly = [];
		},
		select_font_face(f) { font = { ...font, bold: /Bold/.test(f) }; },
		set_font_size(s) { font = { ...font, size: s }; },
		text_measure(s) { return [measure(s, font.size, font.bold), font.size]; },
		show_text(s) { ops.push({ t: "text", c: col, x: pos[0] + ox, y: pos[1] + oy, s, size: font.size, bold: font.bold }); },
		save() {}, restore() {}, translate(x, y) { this.tr = [x, y]; }, scale(k) { this.k = k; },
		image_surface_draw(img) {
			ops.push({ t: "image", x: this.tr[0] + ox, y: this.tr[1] + oy, w: img.w * this.k, h: img.h * this.k, iw: img.w, ih: img.h, data: Buffer.from(img.mat.bytes).toString("base64") });
		},
	};
}
const themeColor = (dark) => (id) => (id === "live_control_fg" ? (dark ? [0.8, 0.8, 0.8, 1] : [0.1, 0.1, 0.1, 1]) : [0.5, 0.5, 0.5, 1]);
function script(file, ops, rect, dark, extra = {}) {
	const mg = recorder(ops, rect[0], rect[1], [rect[2], rect[3]]);
	class JM {
		constructor(p, t, w, h) { this.name = "m" + Math.random(); JM.all[this.name] = this; this.w = w; this.h = h; }
		copyarraytomatrix(b) { this.bytes = Uint8Array.from(b); }
	}
	JM.all = {};
	class Img {
		constructor(w, h) { this.w = w; this.h = h; }
		fromnamedmatrix(n) { this.mat = JM.all[n]; }
	}
	const ctx = { mgraphics: mg, outlet() {}, post() {}, max: { getcolor: themeColor(dark) }, JitterMatrix: JM, Image: Img, ...extra };
	vm.createContext(ctx);
	vm.runInContext(readFileSync(DIR + file, "utf8"), ctx, { filename: file });
	return ctx;
}
/** one face: boxes back to front */
function draw(p, name, dark, values, send) {
	const ops = [];
	const bg = dark ? [0x36 / 255, 0x36 / 255, 0x36 / 255, 1] : [0xa5 / 255, 0xa5 / 255, 0xa5 / 255, 1];
	ops.push({ t: "rects", c: bg, r: [[0, 0, p.devicewidth, 169]] });
	for (const { box } of [...p.boxes].reverse()) {
		if (!box.presentation) continue;
		const rect = box.presentation_rect;
		if (box.maxclass === "v8ui") {
			const ctx = script(box.filename, ops, rect, dark);
			send(ctx);
			ctx.paint();
		} else if (box.jspainterfile) {
			const vo = box.saved_attribute_attributes.valueof;
			const attrs = {
				text: box.text, hasfocus: 0, _parameter_unitstyle: vo.parameter_unitstyle, _parameter_type: vo.parameter_type,
				_parameter_range: vo.parameter_enum ?? [vo.parameter_mmin, vo.parameter_mmax], _parameter_shortname: vo.parameter_shortname, _parameter_longname: vo.parameter_longname,
			};
			const ctx = script(box.jspainterfile, ops, rect, dark, {
				box: { getattr: (k) => attrs[k] ?? null, getvalueof: () => [values[vo.parameter_longname] ?? vo.parameter_initial[0]], setattr() {}, maxclass: box.maxclass },
			});
			ctx.paint();
		}
	}
	return { name, w: p.devicewidth, h: 169, ops };
}

const main = patch("riffle.amxd");
const port = patch("riffle-port.amxd");
const LONG = { voices: "Synths", grid: "Grid", rot: "Players", right: "Ring Right Hand", left: "Ring Left Hand", one: "One Voice", dyn: "Accents", hands: "By Hand", line: "Line" };
function song(name, over = {}) {
	const g = defaultSong();
	const sc = core.scenes[name];
	if (sc) {
		if (sc.state) g.s = structuredClone(sc.state);
		Object.assign(g.p, sc.params ?? {});
		g.root = sc.host.root;
		g.scale = SCALES[sc.host.scaleName];
	}
	Object.assign(g.p, over);
	return g;
}
const scenes = [];
/** beats = song position, or -1 while Live stands still */
function face(out, name, beats, o = {}) {
	for (const dark of [true, false]) {
		const g = song(name, o.p);
		if (o.s) o.s(g.s);
		const values = Object.fromEntries(Object.entries(LONG).map(([id, long]) => [long, g.p[id] * (id === "dyn" ? 100 : 1)]));
		scenes.push(draw(main, `${out}-${dark ? "dark" : "light"}`, dark, { ...values, ...(o.values ?? {}) }, (ctx) => {
			ctx.song(...encodeSong(g));
			ctx.choice(o.choice ?? 0);
			if (ctx.chord && o.chord) ctx.chord(o.chord);
			if (ctx.down && o.down) ctx.down(...o.down);
			ctx.pos(beats >= 0 ? 1 : 0, Math.max(0, beats) * 480);
			if (o.mem) ctx.mem(...o.mem);
			if (o.group) ctx.group(...o.group);
			o.mouse?.(ctx);
		}));
	}
}
const D = { interlock: 9.3, bows: 18.2, seven: 7.4, trio: 5.6, strums: 6.4, ternary: 6.1, octave: 5.1, chord: 9.1, drums: 3.1 };
face("face-default", "default", 5.2);
for (const [n, t] of Object.entries(D)) face("face-" + n, n, t, n === "chord" ? { chord: (1 << 9) | (1 << 0) | (1 << 4) | (1 << 7) } : {});
face("state-stopped", "default", -1);
face("state-held", "trio", 5.6, { choice: 2, values: { Line: 2 } });
face("state-byhand", "interlock", 2.55, { p: { hands: 1 }, down: [1, 0], s: (s) => (s.lines[0].steps = "//-\\/-\\/--//-\\/-" + s.lines[0].steps.slice(16)) });
face("state-empty", "default", -1, { s: (s) => (s.lines[0].steps = "-".repeat(32)) });
face("state-hover", "default", -1, { mouse: (ctx) => (ctx.riffle, ctx.onidle(300, 10)) });
face("state-drag", "default", -1, { group: [0, 1], mouse: (ctx) => (ctx.onclick(300, 80, 1, 0, 0), ctx.ondrag(330, 50, 1, 0, 0)) });
for (const dark of [true, false])
	for (const [n, v, oct, gate, st] of [["idle", 1, -1, 100, "idle"], ["sound", 2, 0, 100, "sound"], ["wait", 8, 1, 150, "wait"]])
		scenes.push(draw(port, `port-${n}-${dark ? "dark" : "light"}`, dark, { Voice: v, Octave: oct, Gate: gate, Group: n === "wait" ? 2 : 0 }, (ctx) => {
			ctx.voice(v);
			ctx.alive(st === "wait" ? 0 : 1);
			ctx.sound(st === "sound" ? 1 : 0);
		}));
writeFileSync(outFile, JSON.stringify({ scenes }));
