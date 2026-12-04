// GENERATED from devices/automata/js/src/automata_paint_dial.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh automata.

// devices/automata/js/src/paint_model.ts
function hex(h) {
  var n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1];
}
function mixColor(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}
function luminance(c) {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function facePalette(dark) {
  if (dark) {
    return {
      dark: true,
      bg: hex("#363636"),
      panel: hex("#424242"),
      text: hex("#d2d2d2"),
      label: hex("#b0b0b0"),
      track: hex("#5c5c5c"),
      dialTrack: hex("#747474"),
      dialArc: hex("#8fb0c4"),
      sel: hex("#d6d6d6"),
      selFg: hex("#1b1b1b")
    };
  }
  return {
    dark: false,
    bg: hex("#a5a5a5"),
    panel: hex("#989898"),
    text: hex("#111111"),
    label: hex("#262626"),
    track: hex("#6e6e6e"),
    dialTrack: hex("#5a5a5a"),
    dialArc: hex("#2f5873"),
    sel: hex("#1f1f1f"),
    selFg: hex("#efefef")
  };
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
function lcdPalette(getcolor) {
  var p = { bg: hex("#1f232c"), head: hex("#c8cbd2"), label: hex("#8e929b"), value: hex("#ffb532"), sep: hex("#3a3f4a") };
  if (!getcolor) return p;
  try {
    var bg = colorOf(getcolor("live_lcd_bg"));
    if (bg && luminance(bg) < 0.25) p.bg = [bg[0], bg[1], bg[2], 1];
    var v = colorOf(getcolor("live_lcd_control_fg"));
    if (v && luminance(v) > 0.35) p.value = [v[0], v[1], v[2], 1];
  } catch (e) {
  }
  return p;
}
var FONT_SIZE = 9.5;
var BASELINE = 11;
function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
function firstNumber(v) {
  if (v === null || v === void 0) return NaN;
  if (typeof v === "object" && v.length !== void 0) return v.length ? parseFloat(v[0]) : NaN;
  return parseFloat(v);
}
function normOf(v, lo, hi, exponent) {
  if (!(hi > lo)) return 0;
  var n = clamp((v - lo) / (hi - lo), 0, 1);
  return Math.pow(n, 1 / (exponent > 0 ? exponent : 1));
}
function fitText(s, maxw, measure2) {
  if (measure2(s) <= maxw) return s;
  var t = s;
  while (t.length > 1 && measure2(t + ".") > maxw) t = t.substring(0, t.length - 1);
  return t + ".";
}
function noteName(n) {
  var names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  var k = Math.round(n);
  return names[(k % 12 + 12) % 12] + String(Math.floor(k / 12) - 2);
}
function formatHz(f) {
  if (f >= 100) return String(Math.round(f)) + " Hz";
  if (f >= 10) return f.toFixed(1) + " Hz";
  return f.toFixed(2) + " Hz";
}
function formatValue(v, unitstyle, units, labels) {
  if (isNaN(v)) return "";
  if (labels && labels.length) return String(labels[clamp(Math.round(v), 0, labels.length - 1)]);
  if (unitstyle === 0) return String(Math.round(v));
  if (unitstyle === 3) return formatHz(v);
  if (unitstyle === 4) return (v <= -69.95 ? "-inf" : (Math.abs(v) < 0.05 ? 0 : v).toFixed(1)) + " dB";
  if (unitstyle === 5) return v.toFixed(Math.abs(v) < 10 && Math.abs(v - Math.round(v)) > 0.05 ? 1 : 0) + " %";
  if (unitstyle === 8) return noteName(v);
  if (unitstyle === 9 && units) return units.replace("%d", String(Math.round(v)));
  return Math.abs(v) >= 100 ? String(Math.round(v)) : v.toFixed(2);
}
function offText(short, v) {
  if (short === "Age" && Math.round(v) <= 1) return "Off";
  if (short === "Expo" && Math.round(v) <= 0) return "Off";
  return "";
}
function survText(v) {
  var n = Math.round(v);
  return Math.abs(v - n) <= 0.1 + 1e-6 ? String(n) : v.toFixed(1);
}
function enumLabelsFrom(range, type) {
  if (type !== 2 || !range || typeof range !== "object" || range.length === void 0) return null;
  var out = [];
  for (var i = 0; i < range.length; i++) out.push(String(range[i]));
  return out.length ? out : null;
}
function dim(c, active, p) {
  if (active) return c;
  return [c[0], c[1], c[2], c[3] * (p.dark ? 0.4 : 0.45)];
}
function columnTone(p, kind) {
  if (kind === "label") return mixColor(p.label, p.bg, 0.3);
  if (kind === "off") return mixColor(p.label, p.bg, 0.62);
  return p.text;
}
var DIR_CELLS = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];
var DIR_X = 12;
var DIR_Y = 16;
function dirCells(index) {
  var k = clamp(Math.round(index), 0, 7);
  var out = [];
  for (var r = 0; r < 3; r++) {
    for (var c = 0; c < 3; c++) {
      var kind = r === 1 && c === 1 ? 2 : DIR_CELLS[k][0] === r && DIR_CELLS[k][1] === c ? 1 : 0;
      out.push([DIR_X + c * 10, DIR_Y + r * 10, kind]);
    }
  }
  return out;
}
function sliderRects(w, h) {
  var x = Math.round((w - 9) / 2);
  var y = Math.floor((h - 7) / 2);
  var knobs = [2, 6, 4];
  var out = [];
  for (var i = 0; i < 3; i++) {
    out.push([x, y + i * 3, 9, 1]);
    out.push([x + knobs[i], y + i * 3 - 1, 1, 3]);
  }
  return out;
}
function settingsEntry(label) {
  var c = label.charAt(0);
  if (c === "#") return ["head", label.substring(2)];
  if (c === "~") return ["word", label.substring(2)];
  if (c === ">") return ["button", label.substring(2)];
  return ["check", label];
}
var CHECK_X = 86;
var CHECK_Y = 3;
var CARRIER_SIG1 = 0.25;
var CARRIER_SIG2 = 0.75;
function carrierAttr(maxclass2) {
  return maxclass2 === "live.slider" ? "tricolor" : "bordercolor";
}
function carrierOf(travel) {
  return [clamp(travel, 0, 1), CARRIER_SIG1, CARRIER_SIG2, 1];
}
function travelOfCarrier(c) {
  var col = colorOf(c);
  if (!col) return NaN;
  if (Math.abs(col[1] - CARRIER_SIG1) > 2e-3 || Math.abs(col[2] - CARRIER_SIG2) > 2e-3 || col[3] < 0.999) return NaN;
  return clamp(col[0], 0, 1);
}
function valueOfTravel(t, lo, hi, exponent) {
  var e = exponent > 0 ? exponent : 1;
  return lo + (hi - lo) * Math.pow(clamp(t, 0, 1), e);
}
function modulationFallback(dark) {
  return dark ? hex("#009aac") : hex("#008cad");
}

// devices/automata/js/src/paint_max.ts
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
function currentLcd() {
  return lcdPalette(getcolorFn());
}
function maxclass() {
  try {
    return String(box.maxclass);
  } catch (e) {
    return "";
  }
}
function isActive() {
  return attrNum("active", 1) !== 0;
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
  var type = attrNum("_parameter_type", 0);
  var range = attr("_parameter_range");
  var labels = enumLabelsFrom(range, type);
  var lo = 0;
  var hi = 1;
  if (labels) {
    hi = labels.length - 1;
  } else if (range && typeof range === "object" && range.length >= 2) {
    lo = parseFloat(range[0]);
    hi = parseFloat(range[1]);
    if (isNaN(lo) || isNaN(hi)) {
      lo = 0;
      hi = 1;
    }
  }
  return {
    lo: lo,
    hi: hi,
    exponent: attrNum("_parameter_exponent", 1),
    type: type,
    unitstyle: attrNum("_parameter_unitstyle", 1),
    units: attrStr("_parameter_units"),
    labels: labels,
    short: attrStr("_parameter_shortname")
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
function roundRect(x, y, w, h, r) {
  mgraphics.rectangle_rounded(x, y, w, h, 2 * r, 2 * r);
}
function enableAutomationDots() {
  try {
    box.setattr("jspainterautomation", 1);
  } catch (e) {
  }
}
function baseValue(info) {
  var cls = "";
  try {
    cls = String(box.maxclass);
  } catch (e) {
  }
  var t = travelOfCarrier(attr(carrierAttr(cls)));
  return isNaN(t) ? NaN : valueOfTravel(t, info.lo, info.hi, info.exponent);
}
function shownValue(info) {
  var b = baseValue(info);
  return isNaN(b) ? value() : b;
}
function isModulated() {
  var m = attrNum("ismodulated", 0);
  return !isNaN(m) && m !== 0;
}
function modulationColor(p) {
  var get = getcolorFn();
  if (get) {
    try {
      var c = colorOf(get("live_modulation"));
      if (c && c[3] > 0.05) return [c[0], c[1], c[2], 1];
    } catch (e) {
    }
  }
  return modulationFallback(p.dark);
}

// devices/automata/js/src/automata_paint_dial.ts
enableAutomationDots();
function paint() {
  var w = mgraphics.size[0];
  var p = currentPalette();
  var active = isActive();
  var info = paramInfo();
  var boxv = value();
  var base = baseValue(info);
  var v = isNaN(base) ? boxv : base;
  var modulated = !isNaN(base) && isModulated();
  var cx = Math.round(w / 2);
  var cy = 26;
  var r = 12.5;
  var a0 = Math.PI * 0.75;
  var sweep = Math.PI * 1.5;
  var av = a0 + sweep * clamp(normOf(v, info.lo, info.hi, info.exponent), 0, 1);
  mgraphics.set_line_cap("round");
  mgraphics.set_line_width(2.5);
  setColor(dim(p.dialTrack, active, p));
  mgraphics.arc(cx, cy, r, a0, a0 + sweep);
  mgraphics.stroke();
  setColor(dim(p.dialArc, active, p));
  var az = info.lo < 0 && info.hi > 0 ? a0 + sweep * normOf(0, info.lo, info.hi, info.exponent) : a0;
  if (Math.abs(av - az) > 0.01) {
    mgraphics.arc(cx, cy, r, Math.min(az, av), Math.max(az, av));
    mgraphics.stroke();
  }
  if (modulated) {
    var am = a0 + sweep * clamp(normOf(boxv, info.lo, info.hi, info.exponent), 0, 1);
    if (Math.abs(am - av) > 0.01) {
      setColor(dim(modulationColor(p), active, p));
      mgraphics.arc(cx, cy, r, Math.min(av, am), Math.max(av, am));
      mgraphics.stroke();
      setColor(dim(p.dialArc, active, p));
    }
  }
  mgraphics.set_line_width(1.5);
  mgraphics.move_to(cx, cy);
  mgraphics.line_to(cx + Math.cos(av) * r * 0.71, cy + Math.sin(av) * r * 0.71);
  mgraphics.stroke();
  font(FONT_SIZE);
  if (info.short) text(fitText(info.short, w - 1, measure), cx, 10, dim(p.label, active, p), "center");
  var s = (info.short === "Surv" ? survText(v) : offText(info.short, v)) || formatValue(v, info.unitstyle, info.units, info.labels);
  text(fitText(s, w - 1, measure), cx, 47, dim(p.text, active, p), "center");
}
