// GENERATED from devices/hocket/js/src/hocket_paint_toggle.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh hocket.

// devices/hocket/js/src/kit.ts
function hex(h, a) {
  var n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, a === void 0 ? 1 : a];
}
function withAlpha(c, a) {
  return [c[0], c[1], c[2], a];
}
function mixColor(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}
function luminance(c) {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function palette(dark) {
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
      field: hex("#262626"),
      sel: hex("#d6d6d6"),
      selFg: hex("#1b1b1b"),
      disp: hex("#161616"),
      meter: hex("#9a9a9a"),
      slot: hex("#393939"),
      freq: hex("#3cc6f0"),
      amp: hex("#ff5c8a"),
      accent: hex("#ffad56")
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
    field: hex("#dedede"),
    sel: hex("#1f1f1f"),
    selFg: hex("#efefef"),
    disp: hex("#ececec"),
    meter: hex("#3c3c3c"),
    slot: hex("#8c8c8c"),
    freq: hex("#1f78a0"),
    amp: hex("#c43060"),
    accent: hex("#c47800")
  };
}
function colorOf(c) {
  if (!c || typeof c !== "object" || c.length === void 0 || c.length < 3) return null;
  var r = Number(c[0]);
  var g = Number(c[1]);
  var b = Number(c[2]);
  var a = c.length >= 4 ? Number(c[3]) : 1;
  if (!isFinite(r) || !isFinite(g) || !isFinite(b) || !isFinite(a)) return null;
  return [r, g, b, a];
}
function themePalette(getcolor) {
  var dark = true;
  var accent = null;
  if (getcolor) {
    try {
      var fg = colorOf(getcolor("live_control_fg"));
      if (fg) dark = luminance(fg) > 0.45;
    } catch (e) {
    }
    try {
      accent = colorOf(getcolor("live_control_selection"));
    } catch (e) {
    }
  }
  var p = palette(dark);
  if (accent && accent[3] > 0.05) p.accent = [accent[0], accent[1], accent[2], 1];
  return p;
}
var FONT_SIZE = 9.5;
function baselineOf(h) {
  return Math.round(h) + 8 >> 1;
}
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
  var e = exponent > 0 ? exponent : 1;
  return Math.pow(n, 1 / e);
}
function fitText(s, maxw, measure2) {
  if (measure2(s) <= maxw) return s;
  var t = s;
  while (t.length > 1 && measure2(t + ".") > maxw) t = t.substring(0, t.length - 1);
  return t + ".";
}
function compactValue(s, maxw, measure2) {
  if (measure2(s) <= maxw) return s;
  var t = s.replace(/(\d) (?=[^\d\s])/g, "$1");
  if (measure2(t) <= maxw) return t;
  t = t.replace(/(\.\d*?)0+(?=\D|$)/g, "$1").replace(/\.(?=\D|$)/g, "");
  if (measure2(t) <= maxw) return t;
  return fitText(t, maxw, measure2);
}
function fitName(s, maxw, measure2) {
  if (measure2(s) <= maxw) return s;
  var t = s.substring(0, 3);
  if (s.length > 3 && measure2(t) <= maxw) return t;
  return fitText(s, maxw, measure2);
}
function sprintf1(fmt, v) {
  var out = "";
  var i = 0;
  while (i < fmt.length) {
    var ch = fmt.charAt(i);
    if (ch !== "%") {
      out += ch;
      i++;
      continue;
    }
    var j = i + 1;
    var spec = "";
    while (j < fmt.length && "0123456789.-+ ".indexOf(fmt.charAt(j)) >= 0) {
      spec += fmt.charAt(j);
      j++;
    }
    var conv = fmt.charAt(j);
    if (spec.indexOf("+") >= 0 && v >= 0 && (conv === "d" || conv === "i" || conv === "f")) out += "+";
    if (conv === "%") {
      out += "%";
    } else if (conv === "d" || conv === "i") {
      out += String(Math.round(v));
    } else if (conv === "f") {
      var dot = spec.indexOf(".");
      var prec = dot >= 0 ? parseInt(spec.substring(dot + 1), 10) : 6;
      if (isNaN(prec)) prec = 6;
      out += v.toFixed(prec);
    } else if (conv === "s") {
      out += String(v);
    } else {
      out += "%" + spec + conv;
    }
    i = j + 1;
  }
  return out;
}
function formatHz(f) {
  if (!isFinite(f)) return "";
  if (f >= 1e4) return (f / 1e3).toFixed(1) + " kHz";
  if (f >= 1e3) return (f / 1e3).toFixed(2) + " kHz";
  if (f >= 100) return String(Math.round(f)) + " Hz";
  if (f >= 10) return f.toFixed(1) + " Hz";
  return f.toFixed(2) + " Hz";
}
function formatValue(v, unitstyle, units, enumLabels) {
  if (isNaN(v)) return "";
  if (enumLabels && enumLabels.length) {
    var k = clamp(Math.round(v), 0, enumLabels.length - 1);
    return String(enumLabels[k]);
  }
  switch (unitstyle) {
    case 0:
      return String(Math.round(v));
    case 2:
      return v >= 1e3 ? (v / 1e3).toFixed(2) + " s" : v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + " ms";
    case 3:
      return formatHz(v);
    case 4:
      return (v <= -69.95 ? "-inf" : v.toFixed(1)) + " dB";
    case 5:
      return v.toFixed(Math.abs(v) < 10 ? 1 : 0) + " %";
    case 6:
      return v === 0 ? "C" : Math.abs(Math.round(v)) + (v < 0 ? "L" : "R");
    case 7:
      return (v > 0 ? "+" : "") + Math.round(v) + " st";
    case 9:
      return units ? sprintf1(units, v) : v.toFixed(2);
    default:
      return Math.abs(v) >= 100 ? String(Math.round(v)) : v.toFixed(2);
  }
}
function enumLabelsFrom(range, type) {
  if (type !== 2 || !range || typeof range !== "object" || range.length === void 0) return null;
  var out = [];
  for (var i = 0; i < range.length; i++) out.push(String(range[i]));
  return out.length ? out : null;
}
function syncItem(label) {
  var s = String(label);
  if (s.indexOf("Man ") === 0 && s.length > 4) return [s.substring(4), true];
  if (s === "Man") return [s, true];
  return [s, false];
}
function flashOf(c) {
  var col = colorOf(c);
  if (!col) return 0;
  if (col[0] > 0.99 && col[1] < 0.01 && col[2] > 0.99) return clamp(col[3], 0, 1);
  return 0;
}
function editIcon(label) {
  switch (label) {
    // r2c: the three Edit Mode icons in a 10 x 11 px box (x -5 .. 5, y -5.5 .. 5.5) around an origin
    // on a whole x and a pixel-centre y (hocket_paint_tab places it so): vertical 1-px strokes at
    // x = k + 0.5 and horizontal ones at whole y fill whole pixels (crisp at 1x)
    case "Draw":
      return [
        [[-3.5, 3.5], [4.5, -4.5]],
        [[-3.5, 3.5], [-4.5, 5]]
      ];
    case "Morph":
      return [[[-4.5, 3], [-1.5, -3], [1.5, 3], [4.5, -3]]];
    case "Rand":
      return [
        [[-5, 0], [5, 0]],
        [[-2.5, -1.5], [-2.5, -5.5]],
        [[-4.5, -3.5], [-2.5, -5.5], [-0.5, -3.5]],
        [[2.5, 1.5], [2.5, 5.5]],
        [[0.5, 3.5], [2.5, 5.5], [4.5, 3.5]]
      ];
    case "Dice2":
    case "Dice3":
    case "Dice4":
      return [[[DIE_LO + 1, DIE_LO], [DIE_HI - 1, DIE_LO], [DIE_HI, DIE_LO + 1], [DIE_HI, DIE_HI - 1], [DIE_HI - 1, DIE_HI], [DIE_LO + 1, DIE_HI], [DIE_LO, DIE_HI - 1], [DIE_LO, DIE_LO + 1], [DIE_LO + 1, DIE_LO]]];
    default:
      return null;
  }
}
var DIE_LO = -6;
var DIE_HI = 5;
var PIP_LO = -3.5;
var PIP_A = 2.5;
var PIP_C = -0.5;
var PIP_R = 1;
var DICE_REST = 0.8;
var PIP_REST = 0.8;
var RESET_R = 3;
var RESET_REST = 0.62;
var POWER_R = 3.5;
var POWER_OFF = 0.45;
function bypassOf(c) {
  var col = colorOf(c);
  if (!col) return false;
  return col[0] < 0.01 && col[1] > 0.99 && col[2] > 0.99 && col[3] > 0.5;
}
function iconDots(label) {
  var r = PIP_R;
  var a = PIP_LO;
  var b = PIP_A;
  var c = PIP_C;
  if (label === "Dice2") return [[a, a, r], [b, b, r]];
  if (label === "Dice3") return [[a, a, r], [c, c, r], [b, b, r]];
  if (label === "Dice4") return [[a, a, r], [b, a, r], [a, b, r], [b, b, r]];
  return [];
}
var CARRIER_SIG1 = 0.25;
var CARRIER_SIG2 = 0.75;
function carrierAttr(maxclass) {
  return maxclass === "live.slider" ? "tricolor" : "bordercolor";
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

// devices/hocket/js/src/paint_max.ts
var FONT = "Ableton Sans Medium";
var FONT_BOLD = "Ableton Sans Bold";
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
function varnameOf() {
  try {
    var v = box.varname;
    if (v) return String(v);
  } catch (e) {
  }
  return attrStr("varname");
}
function isActive() {
  if (attrNum("active", 1) === 0) return false;
  var t = null;
  try {
    t = box.getattr("tricolor");
  } catch (e) {
  }
  return !bypassOf(t);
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
    labels: labels
  };
}
function setColor(c) {
  mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]);
}
function font(size, bold) {
  mgraphics.select_font_face(bold ? FONT_BOLD : FONT);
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
function enableAutomationDots() {
  try {
    box.setattr("jspainterautomation", 1);
  } catch (e) {
  }
}
function polyline(pts, x, y) {
  for (var i = 0; i < pts.length; i++) {
    if (i === 0) mgraphics.move_to(x + pts[i][0], y + pts[i][1]);
    else mgraphics.line_to(x + pts[i][0], y + pts[i][1]);
  }
}
function roundRect(x, y, w, h, r) {
  mgraphics.rectangle_rounded(x, y, w, h, 2 * r, 2 * r);
}
function dim(c, active, p) {
  if (active) return c;
  return [c[0], c[1], c[2], c[3] * (p.dark ? 0.4 : 0.45)];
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

// devices/hocket/js/src/hocket_paint_toggle.ts
enableAutomationDots();
function paint() {
  var w = mgraphics.size[0];
  var h = mgraphics.size[1];
  var p = currentPalette();
  var active = isActive();
  var on = value() > 0.5;
  var label = attrStr(on ? "texton" : "text") || attrStr("text");
  var rad = Math.min(h - 1, 16) / 2;
  var die = label.indexOf("Dice") === 0 ? editIcon(label) : null;
  if (die) {
    var fg = dim(on ? p.text : mixColor(p.panel, p.text, DICE_REST), active, p);
    var pipFg = dim(on ? p.text : mixColor(p.panel, p.text, PIP_REST), active, p);
    drawDie(label, die, w, h, fg, pipFg);
    return;
  }
  if (label.charAt(0) === "~") {
    font(FONT_SIZE, false);
    text(fitText(label.substring(1), w, measure), w / 2, 11, dim(p.label, active, p), "center");
    return;
  }
  if (label === "Reset") {
    drawReset(w, h, dim(on ? p.text : mixColor(p.panel, p.text, RESET_REST), active, p));
    return;
  }
  if (label === "Power") {
    drawPower(w, h, dim(on ? p.text : mixColor(p.panel, p.text, POWER_OFF), active, p));
    return;
  }
  if (on) {
    setColor(dim(p.sel, active, p));
    roundRect(0.5, 0.5, w - 1, h - 1, rad);
    mgraphics.fill();
  }
  mgraphics.set_line_width(1);
  setColor(dim(on ? p.sel : p.track, active, p));
  roundRect(0.5, 0.5, w - 1, h - 1, rad);
  mgraphics.stroke();
  font(h >= 15 ? FONT_SIZE : h >= 14 ? 9 : 8, false);
  text(fitText(label, w - 6, measure), w / 2, baselineOf(h), dim(on ? p.selFg : p.text, active, p), "center");
}
function drawDie(label, icon, w, h, fg, pipFg) {
  var cx = Math.floor(w / 2) + 0.5;
  var cy = Math.floor(h / 2) + 0.5;
  mgraphics.set_line_cap("round");
  mgraphics.set_line_join("round");
  mgraphics.set_line_width(1);
  setColor(fg);
  for (var k = 0; k < icon.length; k++) {
    polyline(icon[k], cx, cy);
    mgraphics.stroke();
  }
  var pips = iconDots(label);
  setColor(pipFg);
  for (var d = 0; d < pips.length; d++) {
    mgraphics.rectangle(cx + pips[d][0] - pips[d][2], cy + pips[d][1] - pips[d][2], 2 * pips[d][2], 2 * pips[d][2]);
  }
  if (pips.length) mgraphics.fill();
}
function drawReset(w, h, fg) {
  var cx = Math.floor(w / 2) + 0.5;
  var cy = Math.floor(h / 2) + 0.5;
  var r = RESET_R;
  setColor(fg);
  mgraphics.set_line_width(1);
  mgraphics.set_line_cap("butt");
  mgraphics.arc_negative(cx, cy, r, 200 * Math.PI / 180, -Math.PI / 2);
  mgraphics.stroke();
  var a = 2;
  mgraphics.move_to(cx - a + 0.5, cy - r);
  mgraphics.line_to(cx + 0.5 + a * 0.6, cy - r - a);
  mgraphics.line_to(cx + 0.5 + a * 0.6, cy - r + a);
  mgraphics.close_path();
  mgraphics.fill();
}
function drawPower(w, h, fg) {
  var cx = Math.floor(w / 2) + 0.5;
  var cy = Math.floor(h / 2) + 0.5;
  setColor(fg);
  mgraphics.set_line_width(1.2);
  mgraphics.set_line_cap("round");
  mgraphics.arc(cx, cy + 0.5, POWER_R, -60 * Math.PI / 180, 240 * Math.PI / 180);
  mgraphics.stroke();
  mgraphics.move_to(cx, cy - POWER_R - 0.5);
  mgraphics.line_to(cx, cy);
  mgraphics.stroke();
}
