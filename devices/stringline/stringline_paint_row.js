// GENERATED from devices/stringline/js/src/stringline_paint_row.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh stringline.

// devices/stringline/js/src/paint_model.ts
function hex(h) {
  var n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1];
}
function luminance(c) {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function facePalette(dark) {
  if (dark) return { dark: true, text: hex("#d2d2d2"), label: hex("#b0b0b0"), sel: hex("#d6d6d6"), selFg: hex("#1b1b1b") };
  return { dark: false, text: hex("#111111"), label: hex("#262626"), sel: hex("#1f1f1f"), selFg: hex("#efefef") };
}
function colorOf(c) {
  if (!c || typeof c !== "object" || c.length === void 0 || c.length < 3) return null;
  var out = [Number(c[0]), Number(c[1]), Number(c[2]), c.length >= 4 ? Number(c[3]) : 1];
  for (var i = 0; i < 4; i++) if (!isFinite(out[i])) return null;
  return out;
}
function themePalette(getcolor) {
  var dark = true;
  if (getcolor) {
    try {
      var fg = colorOf(getcolor("live_control_fg"));
      if (fg) dark = luminance(fg) > 0.45;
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
function rowText(short, v) {
  if (isNaN(v)) return "";
  if (short === "Hold For") return Math.round(v) > 0 ? String(Math.round(v)) + " steps" : "press";
  if (short === "Decay") return v.toFixed(2) + " s";
  return String(Math.round(v)) + " %";
}

// devices/stringline/js/src/paint_max.ts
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
function getcolorFn() {
  try {
    if (typeof max !== "undefined" && max && typeof max.getcolor === "function") {
      return function(id) {
        return max.getcolor(id);
      };
    }
  } catch (e) {
  }
  return null;
}
function currentPalette() {
  return themePalette(getcolorFn());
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

// devices/stringline/js/src/stringline_paint_row.ts
enableAutomationDots();
function paint() {
  var w = mgraphics.size[0];
  var p = currentPalette();
  var short = attrStr("_parameter_shortname");
  if (short === "Steps" || short === "Grid") return;
  font(FONT_SIZE);
  text(short.charAt(0) + short.substring(1).toLowerCase(), 0, BASELINE, p.label, "left");
  if (maxclass() === "live.text" || short === "One Voice") {
    var on = value() > 0.5;
    var word = on ? "on" : "off";
    var ww = Math.ceil(measure(word));
    var right = w - (on ? 4 : 0);
    if (on) fillRect(right - ww - 4, 1, ww + 8, 14, p.sel);
    text(word, right, BASELINE, on ? p.selFg : p.text, "right");
    if (hasFocus()) fillRect(right - ww, 13, ww, 1, on ? p.selFg : p.text);
    return;
  }
  var s = rowText(short, value());
  text(s, w, BASELINE, p.text, "right");
  var sw = Math.round(measure(s));
  if (hasFocus()) fillRect(w - sw, 13, sw, 1, p.text);
}
