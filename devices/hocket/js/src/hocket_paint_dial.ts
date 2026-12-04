// hocket_paint_dial: jspainter for every live.dial of tg's face (gui.md §3). Adapted from aliasing's dial
// painter. Bundled (ES5) by tools/js-build.mjs into devices/hocket/hocket_paint_dial.js. ES5 ONLY (see kit.ts).
// Three layouts, chosen by the box height Live gives the painter (fixed by showname / shownumber /
// appearance, not by the saved rect):
// - 48-px box (showname 1, shownumber 1): the short name on top (9.5 pt, baseline 10), a 270° ring
//   r 12.5 centred at y 26, the value below (baseline 47). X, Y, FM, Read, the reverb, Damping, Output.
// - 32..43 px (showname 0): ring r = min(w/2 - 3.5, (h - 10)/2), the value at the bottom.
// - below 32 px (Tiny, no name, no value: the eight Level dials, 25 x 23): ring r = min(w, h)/2 - 3,
//   2-px arc, needle; nothing else (the value shows in the scope footer, gui.md G3).
// Under Live's LFO (Modulate) the pointer stays at the base and the ring shows the modulation (G126).
// Arc colour: the dial accent of the mock-up; the dial with the scripting name "damping" takes Live's
// theme accent (gui.md G15, §2).

import { compactValue, FONT_SIZE, fitName, formatValue, normOf } from "./kit.ts";
import { attrStr, baseValue, currentPalette, dim, enableAutomationDots, font, isActive, isModulated, measure, modulationColor, paramInfo, setColor, text, value, varnameOf } from "./paint_max.ts";

enableAutomationDots();

/** Dials whose arc and needle take the theme accent (gui.md §2: Damping). */
var ACCENT_DIALS = ["damping"];

function paint(): void {
	var w = mgraphics.size[0];
	var h = mgraphics.size[1];
	var p = currentPalette();
	var active = isActive();
	var info = paramInfo();
	// G126: pointer, arc and number at the base value (Live's, without an LFO) once hocket_modbase.js has carried it;
	// while Live modulates the control, the stretch of the ring between the base and the box's (modulated) value
	var boxv = value();
	var base = baseValue(info);
	var v = isNaN(base) ? boxv : base;
	var modulated = !isNaN(base) && isModulated();
	var accent = dim(ACCENT_DIALS.indexOf(varnameOf()) >= 0 ? p.accent : p.dialArc, active, p);
	var layout = h >= 44 ? "tall" : h >= 32 ? "mid" : "tiny";
	var cx = w / 2;
	var r: number;
	var cy: number;
	var lw: number;
	var needle: number;
	if (layout === "tall") {
		cx = Math.round(w / 2);
		r = 12.5;
		cy = 26;
		lw = 2.5;
		needle = 1.5;
	} else if (layout === "mid") {
		cx = Math.round(w / 2);
		r = Math.max(4, Math.min(w / 2 - 3.5, (h - 10) / 2));
		cy = r + 2;
		lw = 2.5;
		needle = 1.5;
	} else {
		r = Math.max(3, Math.min(w, h) / 2 - 3);
		cy = h / 2 + 0.5;
		lw = 2;
		needle = 1.3;
	}
	var a0 = Math.PI * 0.75;
	var sweep = Math.PI * 1.5;
	var n = normOf(v, info.lo, info.hi, info.exponent);
	var av = a0 + sweep * n;
	var bipolar = !info.labels && info.lo < 0 && info.hi > 0;
	var ac = bipolar ? a0 + sweep * normOf(0, info.lo, info.hi, info.exponent) : a0;

	mgraphics.set_line_cap("round");
	mgraphics.set_line_width(lw);
	setColor(dim(p.dialTrack, active, p));
	mgraphics.arc(cx, cy, r, a0, a0 + sweep);
	mgraphics.stroke();
	if (Math.abs(av - ac) > 0.01) {
		setColor(accent);
		mgraphics.arc(cx, cy, r, Math.min(ac, av), Math.max(ac, av));
		mgraphics.stroke();
	}
	if (modulated) {
		var am = a0 + sweep * normOf(boxv, info.lo, info.hi, info.exponent);
		if (Math.abs(am - av) > 0.01) {
			setColor(dim(modulationColor(p), active, p));
			mgraphics.arc(cx, cy, r, Math.min(av, am), Math.max(av, am));
			mgraphics.stroke();
		}
	}
	setColor(accent);
	mgraphics.set_line_width(needle);
	mgraphics.move_to(cx, cy);
	mgraphics.line_to(cx + Math.cos(av) * r * 0.71, cy + Math.sin(av) * r * 0.71);
	mgraphics.stroke();
	if (layout === "tiny") return;

	font(layout === "tall" ? FONT_SIZE : 9, false);
	if (layout === "tall") {
		var short = attrStr("_parameter_shortname");
		if (short) text(fitName(short, w - 1, measure), cx, 10, dim(p.label, active, p), "center");
	}
	var s = compactValue(formatValue(v, info.unitstyle, info.units, info.labels), w - 3, measure);
	text(s, cx, layout === "tall" ? 47 : h - 1, dim(p.text, active, p), "center");
}
