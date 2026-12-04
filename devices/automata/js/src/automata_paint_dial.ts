// automata_paint_dial: jspainter of every live.dial except Direction (docs/automata-design.md 7). A 48-px box:
// the short name on top (baseline 10), a 270-degree ring r 12.5 around y 26, the value below (baseline 47).
// Age 1 and Expo 0 read "Off". Under Live's LFO (Modulate) the pointer stays at the base and the ring shows the
// modulation (G126). Bundled (ES5) by tools/js-build.mjs. ES5 ONLY (see paint_model.ts).

import { clamp, dim, fitText, FONT_SIZE, formatValue, normOf, offText, survText } from "./paint_model.ts";
import { baseValue, currentPalette, enableAutomationDots, font, isActive, isModulated, measure, modulationColor, paramInfo, setColor, text, value } from "./paint_max.ts";

enableAutomationDots();

function paint(): void {
	var w = mgraphics.size[0];
	var p = currentPalette();
	var active = isActive();
	var info = paramInfo();
	// G126: pointer, arc and value at the base (Live's, without an LFO) once automata_modbase.js has carried it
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
	// a dial with negative values (Pump) grows from its zero in the middle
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
