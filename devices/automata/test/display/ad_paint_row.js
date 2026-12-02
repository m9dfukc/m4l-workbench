// ad_paint_row.js: test-only jspainter of automaton's display probe (devices/automata/test/display/, never
// shipped; docs/display-probe.md §10). Plain ES5, written by hand: jspainter runs on Max's legacy JS
// engine (.claude/rules/v8-js.md), so no let/const, arrows or template strings.
//
// Draws one row of the radical face (design-system-radical.md §1.3, §4.1, §4.2) on a 112 x 16 box:
// the label (the parameter's short name) left at x 0, and
//   live.numbox: the value right-aligned on the value edge x 80;
//   live.text:   the current word (text / texton) left-aligned at x 88 (the switch-word slot).
// Baseline 11 px down, Ableton Sans Medium 9.5, the dark theme's tones (§2.7): background #363636,
// label #a0a0a0, value #d2d2d2.
//
// What it reports (to the Max console, "ad_paint <json>"): the first paint and every paint that sees a
// new value: box class, mgraphics.size, the value from box.getvalueof(), the text drawn, its measured
// width, the JS engine (stack style), the paint count. When the value reaches the probe's test value
// (live.numbox 42.5, live.text 1) it draws the same row once more into an offscreen MGraphics and writes
// it as paint_<class>.png next to the patch ("ad_paint_export <json>"), if the legacy engine has
// MGraphics, Image and JitterMatrix.

var BG = [0x36 / 255, 0x36 / 255, 0x36 / 255, 1];
var LABEL = [0xa0 / 255, 0xa0 / 255, 0xa0 / 255, 1];
var VALUE = [0xd2 / 255, 0xd2 / 255, 0xd2 / 255, 1];
var FONT = "Ableton Sans Medium";
var SIZE = 9.5;
var VALUE_EDGE = 80;
var WORD_X = 88;
var BASELINE = 11;
var paints = 0;
var lastKey = "";
var exported = false;

function attr(n) {
	try {
		return box.getattr(n);
	} catch (e) {
		return null;
	}
}
attr.local = 1;

function first(v) {
	if (v === null || v === undefined) return 0;
	if (typeof v === "number") return v;
	if (v.length !== undefined && v.length > 0) return parseFloat(v[0]);
	return parseFloat(v);
}
first.local = 1;

function str(v) {
	if (v === null || v === undefined) return "";
	if (typeof v === "string") return v;
	if (v.length !== undefined && typeof v !== "string") return v.join(" ");
	return String(v);
}
str.local = 1;

// JSON.stringify if the engine has it, else a plain key=value list.
function json(o) {
	if (typeof JSON !== "undefined" && JSON.stringify) return JSON.stringify(o);
	var a = [];
	for (var k in o) a.push(k + "=" + String(o[k]));
	return "{" + a.join(" ") + "}";
}
json.local = 1;

function engine() {
	try {
		throw new Error("probe");
	} catch (e) {
		var s = String(e.stack || "");
		if (s.indexOf("    at ") >= 0) return "v8";
		if (s.indexOf("@") >= 0) return "spidermonkey";
		return s.length ? "other" : "none";
	}
}
engine.local = 1;

function cls() {
	try {
		return String(box.maxclass);
	} catch (e) {
		return "?";
	}
}
cls.local = 1;

// The row's two texts from the box's current value.
function texts() {
	var c = cls();
	var v = 0;
	try {
		v = first(box.getvalueof());
	} catch (e) {}
	var label = str(attr("_parameter_shortname")) || "?";
	var val;
	if (c === "live.text") {
		val = v > 0.5 ? str(attr("texton")) : str(attr("text"));
	} else {
		val = (Math.round(v * 10) / 10).toFixed(1);
		var u = str(attr("_parameter_units"));
		if (u) val = val + " " + u;
	}
	return { cls: c, v: v, label: label, value: val };
}
texts.local = 1;

function draw(g, w, h, t) {
	g.set_source_rgba(BG[0], BG[1], BG[2], BG[3]);
	g.rectangle(0, 0, w, h);
	g.fill();
	g.select_font_face(FONT);
	g.set_font_size(SIZE);
	g.set_source_rgba(LABEL[0], LABEL[1], LABEL[2], LABEL[3]);
	g.move_to(0, BASELINE);
	g.show_text(t.label);
	var vw = g.text_measure(t.value)[0];
	var x = t.cls === "live.text" ? WORD_X : VALUE_EDGE - vw;
	g.set_source_rgba(VALUE[0], VALUE[1], VALUE[2], VALUE[3]);
	g.move_to(Math.round(x), BASELINE);
	g.show_text(t.value);
	return vw;
}
draw.local = 1;

function folder() {
	try {
		var p = String(box.patcher.filepath);
		return p.indexOf("/") >= 0 ? p.slice(0, p.lastIndexOf("/")) : "";
	} catch (e) {
		return "";
	}
}
folder.local = 1;

function exportRow(w, h, t) {
	var res = "ok";
	var path = folder() + "/paint_" + t.cls.replace(".", "_") + ".png";
	try {
		var off = new MGraphics(w, h);
		off.relative_coords = 0;
		off.autofill = 0;
		draw(off, w, h, t);
		var img = new Image(off);
		var m = new JitterMatrix(4, "char", w, h);
		img.tonamedmatrix(m.name);
		m.exportimage(path, "png");
		m.freepeer();
	} catch (e) {
		res = "failed: " + e;
	}
	post("ad_paint_export " + json({ cls: t.cls, path: path, size: [w, h], result: res }) + "\n");
}
exportRow.local = 1;

function paint() {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var t = texts();
	var vw = draw(mgraphics, w, h, t);
	paints++;
	var key = t.cls + "|" + t.value;
	if (key !== lastKey) {
		lastKey = key;
		post("ad_paint " + json({ cls: t.cls, size: [w, h], value: t.v, label: t.label, text: t.value,
			valueWidth: Math.round(vw * 10) / 10, engine: engine(), paints: paints, t: new Date().getTime() }) + "\n");
	}
	var target = t.cls === "live.text" ? t.v > 0.5 : Math.abs(t.v - 42.5) < 1e-6;
	if (target && !exported) {
		exported = true;
		exportRow(w, h, t);
	}
}
