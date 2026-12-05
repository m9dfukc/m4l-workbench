// GENERATED from devices/riffle/js/src/riffle_paint_row.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh riffle.

// devices/riffle/js/src/paint_model.ts
function hex(h) {
  var n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1];
}
function facePalette(dark) {
  if (dark) return { dark: true, text: hex("#d2d2d2"), label: hex("#b0b0b0"), sel: hex("#d6d6d6"), selFg: hex("#1b1b1b") };
  return { dark: false, text: hex("#111111"), label: hex("#262626"), sel: hex("#1f1f1f"), selFg: hex("#efefef") };
}
function themePalette(getcolor) {
  var dark = true;
  if (getcolor) {
    try {
      var c = getcolor("live_control_fg");
      if (c && c.length >= 3) dark = 0.2126 * Number(c[0]) + 0.7152 * Number(c[1]) + 0.0722 * Number(c[2]) > 0.45;
    } catch (e) {
    }
  }
  return facePalette(dark);
}
var FONT_SIZE = 9.5;
var BASELINE = 11;
function firstNumber(v) {
  if (v === null || v === void 0) return NaN;
  if (typeof v === "object" && v.length !== void 0) return v.length ? parseFloat(v[0]) : NaN;
  return parseFloat(v);
}
function enumLabelsFrom(range, type) {
  if (type !== 2 || !range || typeof range !== "object" || range.length === void 0) return null;
  var out = [];
  for (var i = 0; i < range.length; i++) out.push(String(range[i]));
  return out.length ? out : null;
}
function valueText(v, percent, short, labels) {
  if (isNaN(v)) return "";
  if (labels) {
    var i = Math.round(v);
    return String(labels[i < 0 ? 0 : i >= labels.length ? labels.length - 1 : i]);
  }
  var n = Math.round(v);
  var s = n < 0 ? "\u2212" + String(-n) : String(n);
  if (short === "Octave" && n > 0) s = "+" + s;
  return percent ? s + " %" : s;
}
function rowText(short) {
  if (short === "Grid" || short === "Group main") return ["", ""];
  if (short === "Ring R") return ["", "R "];
  if (short === "Ring L") return ["", "L "];
  if (short === "Out") return ["", "Out "];
  return [short, ""];
}

// devices/riffle/js/src/paint_max.ts
var FONT = "Ableton Sans Medium";
function attr(name) {
  try {
    return box.getattr(name);
  } catch (e) {
    return null;
  }
}
function attrNum(name, fallback) {
  var n = firstNumber(attr(name));
  return isNaN(n) ? fallback : n;
}
function attrStr(name) {
  var a = attr(name);
  if (a === null || a === void 0) return "";
  if (typeof a === "object" && a.length !== void 0) {
    var parts = [];
    for (var i = 0; i < a.length; i++) parts.push(String(a[i]));
    return parts.join(" ");
  }
  return String(a);
}
function currentPalette() {
  var f = null;
  try {
    if (typeof max !== "undefined" && max && typeof max.getcolor === "function") {
      f = function(id) {
        return max.getcolor(id);
      };
    }
  } catch (e) {
  }
  return themePalette(f);
}
function maxclass() {
  try {
    return String(box.maxclass);
  } catch (e) {
    return "";
  }
}
function hasFocus() {
  return attrNum("hasfocus", 0) === 1;
}
function value() {
  var v = 0;
  try {
    v = box.getvalueof();
  } catch (e) {
  }
  var n = firstNumber(v);
  return isNaN(n) ? 0 : n;
}
function paramInfo() {
  return {
    percent: attrNum("_parameter_unitstyle", 0) === 5,
    labels: enumLabelsFrom(attr("_parameter_range"), attrNum("_parameter_type", 0)),
    short: attrStr("_parameter_shortname"),
    long: attrStr("_parameter_longname")
  };
}
function setColor(c) {
  mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]);
}
function font(size) {
  mgraphics.select_font_face(FONT);
  mgraphics.set_font_size(size);
}
function measure(s) {
  return mgraphics.text_measure(s)[0];
}
function text(s, x, y, color, align) {
  var w = measure(s);
  var tx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  setColor(color);
  mgraphics.move_to(Math.round(tx), Math.round(y));
  mgraphics.show_text(s);
}
function fillRect(x, y, w, h, c) {
  setColor(c);
  mgraphics.rectangle(x, y, w, h);
  mgraphics.fill();
}
function enableAutomationDots() {
  try {
    box.setattr("jspainterautomation", 1);
  } catch (e) {
  }
}

// devices/riffle/js/src/riffle_paint_row.ts
enableAutomationDots();
function paint() {
  var w = mgraphics.size[0];
  var h = mgraphics.size[1];
  var p = currentPalette();
  var cls = maxclass();
  font(FONT_SIZE);
  if (cls === "live.text") {
    var word = attrStr("text");
    if (word.length < 2) return;
    var on = value() > 0.5;
    if (on) fillRect(0, 1, Math.ceil(measure(word)) + 5, 14, p.sel);
    text(word, on ? 2 : 0, BASELINE, on ? p.selFg : p.label, "left");
    if (hasFocus() && !on) fillRect(0, BASELINE + 2, Math.ceil(measure(word)), 1, p.label);
    return;
  }
  var info = paramInfo();
  if (cls === "live.menu") {
    if (info.short !== "Scene") return;
    text("Scene", 0, BASELINE, p.label, "left");
    if (hasFocus()) fillRect(0, BASELINE + 2, Math.ceil(measure("Scene")), 1, p.label);
    return;
  }
  if (h > 20) return;
  var parts = rowText(w < 20 ? "Group main" : info.short);
  var v = parts[1] + valueText(value(), info.percent, info.short, info.labels);
  if (parts[0]) text(parts[0], 0, BASELINE, p.label, "left");
  text(v, w, BASELINE, p.text, "right");
  if (hasFocus()) fillRect(w - Math.ceil(measure(v)), BASELINE + 2, Math.ceil(measure(v)), 1, p.text);
}
