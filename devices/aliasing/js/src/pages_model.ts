// Pure page logic for aliasing_pages (v8): which objects are visible for a page / mode state, which are
// greyed out, and the theme colours of panels, markers and meters. The two devices (D55): face "hybrid"
// (Aliasing Anti, `aliasing-a.amxd`: four pages, the 72-cell matrix on page Mod, two LFOs) and face "r"
// (Aliasing Rungler, `aliasing-r.amxd`: seven side pages, a modulation strip showing the eight cells of one of
// fourteen targets, one LFO and a Rungler). The former face "b" is gone.
// Scripting names (set by scripts/bootstrap_shell.py) carry the rule:
//   <area>_<rest>       area = a page of the face: hybrid lfo | mod | tone | out (LFO · Env, Mod, Tone,
//                       Global); r lfo1 | rung | env | band | res | lim | out (LFO ... Global);
//                       tbl = hidden on the hybrid's Tone page (R11); w | r = the always visible
//                       pointer rows; in face r, mod_<source>_<target> = a strip cell, visible while
//                       the strip shows its target (Mod Target menu)
//   <area>_<cond>_...   cond free | sync (the row's Hz|Sync mode, w -> wmode, r -> rmode; ignored
//                       outside the pointer rows),
//                       hz1 | sy1 (LFO 1 mode), hz2 | sy2 (LFO 2 mode),
//                       rs1 | rs2 | rsg (LFO 1 / LFO 2 Retrig, Rungler Reset on Sync: the interval
//                       controls show only then, D56),
//   w_symlbl_<group>    the write Sym label of a shape group (D6, D34): curve | skew | duty | width |
//                       smooth, shown for the write shape it belongs to
// Names that match none of these are left alone (null).
// Active (greyed) state, activeFor(): the write controls without effect in Freeze and Clean (D5, D62:
// shape and Sym in both faces, the write rate only in hybrid; in r it drives the Rungler), the resonator Freq while Track
// is on, every control of a switched-off section (D17, D19) except its own power switch (_on),
// Transpose while no pointer runs in Hz and Sync Rate while none runs in Sync (D37). The rule looks at
// the part of the name after the page prefix, so tone_band_center (hybrid) and band_band_center (b)
// behave alike.

export type Face = "hybrid" | "r";

export interface FaceSpec {
	pages: string[];
	tonePages: number[]; // pages on which the display shows the tone curve
	strip: boolean; // mod_ cells follow the Mod Target menu instead of a page
	resize: boolean; // D31: the display grows on the tone page
}

export const FACES: { [k: string]: FaceSpec } = {
	hybrid: { pages: ["lfo", "mod", "tone", "out"], tonePages: [2], strip: false, resize: true },
	r: { pages: ["lfo1", "rung", "env", "band", "res", "lim", "out"], tonePages: [3, 4], strip: true, resize: false },
};

export const PAGES = FACES.hybrid.pages;
export const PAGE_TONE = 2;

/** Matrix targets in the order of the Mod Target menu (D36) = the gen~ Param suffixes: the nine of
 *  Aliasing A (the Write Gate target is gone, D63; Offset added, D72), and Aliasing R's seventeen (Band Width
 *  and Band Res after Band Center, D66; Pan Rotate before Level, D95) in the
 *  order of the signal flow with A's as the skeleton (D60): write, read, both pointers, the window, tone,
 *  the modulators, Level last. */
export const TARGETS = ["wp", "sy", "rp", "sp", "sz", "of", "bc", "rf", "ou"];
const TARGET_NAME: { [t: string]: string } = {
	wp: "Write Pitch", sy: "Write Sym", rp: "Read Pitch", sp: "Read Spread", sz: "Size", bc: "Band Center",
	rf: "Res Freq", ou: "Level", tr: "Transpose", sr: "Sync Rate", lr: "LFO Rate", rc: "Rungler Change",
	rd: "Rungler Divide", of: "Offset", bw: "Band Width", br: "Band Res", pn: "Pan Rotate",
};
export const TARGET_NAMES = TARGETS.map((t) => TARGET_NAME[t]);
export const TARGETS_R = ["wp", "sy", "rp", "sp", "tr", "sr", "sz", "of", "bc", "bw", "br", "rf", "lr", "rc", "rd", "pn", "ou"];
export const TARGET_NAMES_R = TARGETS_R.map((t) => TARGET_NAME[t]);
export const SOURCES = ["l1", "l2", "en", "ve", "mw", "vo", "nb", "ro"];
export const SOURCES_R = ["l1", "rg", "en", "ve", "mw", "vo", "nb", "ro"];
export const MOD_MARK = " \u2022";

export function targetsOf(face: Face = "hybrid"): string[] {
	return face === "r" ? TARGETS_R : TARGETS;
}

export function sourcesOf(face: Face = "hybrid"): string[] {
	return face === "r" ? SOURCES_R : SOURCES;
}

/** Mod Target menu items (D48): a target with any depth != 0 gets a dot after its name. depths maps the
 *  gen~ Param names mx_<source>_<target> to their values; missing names count as 0. */
export function targetLabels(depths: { [k: string]: number }, face: Face = "hybrid"): string[] {
	const names = face === "r" ? TARGET_NAMES_R : TARGET_NAMES;
	return targetsOf(face).map((t, k) => {
		const used = sourcesOf(face).some((s) => Math.abs(Number(depths["mx_" + s + "_" + t]) || 0) >= 0.5);
		return names[k] + (used ? MOD_MARK : "");
	});
}

/** The eight matrix cells (scripting names) of a target index: what Clear resets (D49). */
export function cellsOf(target: number, face: Face = "hybrid"): string[] {
	const t = targetsOf(face)[clampTarget(target, face)];
	return sourcesOf(face).map((s) => "mod_" + s + "_" + t);
}

export function faceOf(name: unknown): Face {
	return String(name) === "r" ? "r" : "hybrid";
}

export interface PageState {
	face: Face;
	page: number;
	target: number;
	wmode: number;
	rmode: number;
	l1mode: number;
	l2mode: number;
	wshape: number;
	l1retrig: number; // 0 Off, 1 Note, 2 Sync (D56)
	l2retrig: number;
	rgreset: number;
}

export function initialState(face: Face = "hybrid"): PageState {
	return { face, page: 0, target: 0, wmode: 0, rmode: 0, l1mode: 0, l2mode: 1, wshape: 1, l1retrig: 0, l2retrig: 2, rgreset: 0 };
}

/** The write Sym label group of a write shape (D6, D34): Ramp curve, Tri skew, Pulsar duty, Spike
 *  width, Noise smooth. */
export function symLabelOf(shape: number): string {
	const k = Math.round(Number(shape)) || 0;
	if (k <= 0) return "curve";
	if (k === 1) return "skew";
	if (k === 2) return "duty";
	if (k === 3) return "width";
	return "smooth";
}

export function clampPage(page: number, face: Face = "hybrid"): number {
	const n = FACES[face].pages.length;
	if (!Number.isFinite(page)) return 0;
	return Math.min(n - 1, Math.max(0, Math.round(page)));
}

export function clampTarget(t: number, face: Face = "hybrid"): number {
	if (!Number.isFinite(t)) return 0;
	return Math.min(targetsOf(face).length - 1, Math.max(0, Math.round(t)));
}

export function isTonePage(page: number, face: Face = "hybrid"): boolean {
	return FACES[face].tonePages.indexOf(clampPage(page, face)) >= 0;
}

function condOk(area: string, cond: string, s: PageState, extra: string): boolean | null {
	const sync = (m: number): boolean => m > 0.5;
	switch (cond) {
		case "free":
			return area === "w" ? !sync(s.wmode) : area === "r" ? !sync(s.rmode) : true;
		case "sync":
			return area === "w" ? sync(s.wmode) : area === "r" ? sync(s.rmode) : true;
		case "hz1":
			return !sync(s.l1mode);
		case "sy1":
			return sync(s.l1mode);
		case "hz2":
			return !sync(s.l2mode);
		case "sy2":
			return sync(s.l2mode);
		case "rs1":
			return s.l1retrig > 1.5;
		case "rs2":
			return s.l2retrig > 1.5;
		case "rsg":
			return s.rgreset > 1.5;
		case "symlbl":
			return area === "w" ? symLabelOf(s.wshape) === extra : true;
		default:
			return true;
	}
}

/** Visibility of the object named `varname`: true / false, or null for objects not handled here. */
export function visibilityFor(varname: string | null | undefined, s: PageState): boolean | null {
	if (!varname) return null;
	const parts = String(varname).split("_");
	if (parts.length < 2) return null;
	const area = parts[0];
	const spec = FACES[s.face] || FACES.hybrid;
	const p = clampPage(s.page, s.face);
	if (spec.strip && area === "mod") {
		const t = targetsOf(s.face).indexOf(parts[2] || "");
		return t < 0 ? null : t === clampTarget(s.target, s.face);
	}
	let areaOk: boolean;
	const pageIndex = spec.pages.indexOf(area);
	if (pageIndex >= 0) areaOk = pageIndex === p;
	else if (area === "tbl") areaOk = !isTonePage(p, s.face);
	else if (area === "w" || area === "r") areaOk = true;
	else return null;
	const c = condOk(area, parts[1], s, parts[2] || "");
	if (c === null) return null;
	return areaOk && c;
}

export interface ActiveState {
	face: Face; // D62: the write pointer's rate drives the Rungler in face r, so it is never idle there
	track: number; // Res Track
	wactive: number; // write state: 0 Freeze, 1 Write, 2 Clean
	drvon: number;
	bandon: number;
	bmode: number; // the Band Mode tab's index: face r 0 Twin, 1 Pass, 2 Reject (D84); face hybrid 0 Pass, 1 Reject
	reson: number;
	limon: number;
	wmode: number; // pointer modes, for Transpose / Sync Rate (D37)
	rmode: number;
}

export function initialActive(face: Face = "hybrid"): ActiveState {
	return { face, track: 1, wactive: 1, drvon: 1, bandon: 1, bmode: 0, reson: 0, limon: 1, wmode: 0, rmode: 0 };
}

/** D62: the write head's path (shape and its Sym) only matters while the voice writes, i.e. in Write: in
 *  Freeze nothing is written, in Clean the write position follows the read signal. */
const PATH_IDLE = ["w_shape", "w_sym"];
/** The write pointer's rate: idle outside Write in face hybrid; in face r it clocks or feeds the Rungler
 *  (Clock Write | Read) in every Write State, so it stays active there. */
const RATE_IDLE = ["w_mode", "w_free_pitch", "w_sync_note", "w_fine", "w_sync_mult", "w_sync_div"];

/** D65, D84: Twin is face r's Band Mode 0 (face hybrid has no Twin). */
export function isTwin(a: ActiveState): boolean {
	return a.face === "r" && Math.round(Number(a.bmode)) === 0;
}

/** D70: whether a matrix target acts now, by the rules of its control (D62, D37, D17); null for the
 *  targets that always act (their cells are never greyed). Res Freq acts with Track too. */
export function targetActive(t: string, a: ActiveState): boolean | null {
	const writing = Math.round(Number(a.wactive)) === 1;
	switch (t) {
		case "wp":
			return a.face === "r" || writing;
		case "sy":
			return writing;
		case "tr":
			return a.wmode < 0.5 || a.rmode < 0.5;
		case "sr":
			return a.wmode > 0.5 || a.rmode > 0.5;
		case "bc":
		case "bw":
		case "br":
			return a.bandon > 0.5;
		case "rf":
			return a.reson > 0.5;
		default:
			return null;
	}
}

/** `active` state of objects that depend on a switch, or null for objects not handled here. */
export function activeFor(varname: string | null | undefined, a: ActiveState): boolean | null {
	if (!varname) return null;
	const n = String(varname);
	const writing = Math.round(Number(a.wactive)) === 1;
	if (PATH_IDLE.indexOf(n) >= 0) return writing;
	if (RATE_IDLE.indexOf(n) >= 0) return a.face === "r" || writing;
	if (n.slice(-3) === "_on") return null;
	if (n.indexOf("mod_") === 0) {
		// only the cells mod_<source>_<target>, not the hybrid's row labels / markers (mod_rl_, mod_mark_)
		const parts = n.split("_");
		if (parts.length !== 3 || (SOURCES.indexOf(parts[1]) < 0 && SOURCES_R.indexOf(parts[1]) < 0)) return null;
		return targetActive(parts[2], a);
	}
	const key = n.substring(n.indexOf("_") + 1);
	if (key === "transpose") return a.wmode < 0.5 || a.rmode < 0.5;
	if (key === "syncrate") return a.wmode > 0.5 || a.rmode > 0.5;
	if (key === "drive") return a.drvon > 0.5;
	if (key === "band_colour") return a.bandon > 0.5 && isTwin(a); // D89: Twin only
	if (key.indexOf("band_") === 0) return a.bandon > 0.5;
	if (key === "res_freq") return a.reson > 0.5 && !(a.track > 0.5);
	if (key.indexOf("res_") === 0) return a.reson > 0.5;
	if (key.indexOf("lim_") === 0) return a.limon > 0.5;
	return null;
}

export type RGBA4 = [number, number, number, number];

function lumOf(r: number, g: number, b: number): number {
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Panel fill for the device background colour from live.colors (D22, mock-up v0.3): a bit darker on a
 *  light background (8 % toward black), a bit lighter on a dark one (6 % toward white). */
export function panelColor(r: number, g: number, b: number): RGBA4 {
	const ok = [r, g, b].every((x) => Number.isFinite(x));
	if (!ok) return [0, 0, 0, 0.07];
	if (lumOf(r, g, b) > 0.5) return [r * 0.92, g * 0.92, b * 0.92, 1];
	return [r + (1 - r) * 0.06, g + (1 - g) * 0.06, b + (1 - b) * 0.06, 1];
}

/** Live's device background is dark (the panels and painters then use the dark palette). */
export function surfaceIsDark(r: number, g: number, b: number): boolean {
	return !(lumOf(r, g, b) > 0.5);
}

const hex = (h: string): RGBA4 => {
	const n = parseInt(h.replace("#", ""), 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
};

/** Colour of a matrix row marker (D39, face review §7 option A): write = the graphite write accent,
 *  read = the read blue, neutral = 45 % of the label grey on the panel (palette of paint_kit). */
export function markerColor(role: string, dark: boolean, panel: RGBA4): RGBA4 {
	if (role === "write") return hex(dark ? "#e4e4e4" : "#1c1c1c");
	if (role === "read") return hex(dark ? "#8fb0c4" : "#2f5873");
	const l = hex(dark ? "#b0b0b0" : "#262626");
	return [panel[0] + (l[0] - panel[0]) * 0.45, panel[1] + (l[1] - panel[1]) * 0.45, panel[2] + (l[2] - panel[2]) * 0.45, 1];
}

/** Role of a matrix target (rows of the hybrid's matrix): as paint_kit roleOf for mod_ cells. */
export function targetRole(t: string): string {
	if (t === "wp" || t === "sy") return "write";
	if (t === "rp" || t === "sp") return "read";
	return "neutral";
}

/** live.meter~ colours in the graphite palette instead of stock green (D39, face review §9.2):
 *  light #3c3c3c on #dedede, dark #9a9a9a on #262626; overload in the text colour. */
export function meterColors(dark: boolean): { fill: RGBA4; bg: RGBA4; over: RGBA4 } {
	return dark
		? { fill: hex("#9a9a9a"), bg: hex("#262626"), over: hex("#d2d2d2") }
		: { fill: hex("#3c3c3c"), bg: hex("#dedede"), over: hex("#111111") };
}

/** Presentation rect of the hybrid's v8ui display: on the Tone page the Size slider is hidden, so the
 *  tone curve takes the height of the table display + the slider (D31); x, y and width stay as the shell
 *  saved them (`cur`). Face b keeps its rect (null). */
export const DISPLAY_H = 136;
export const DISPLAY_H_TONE = 157;

export function displayRectFor(page: number, face: Face, cur: number[]): number[] | null {
	if (!FACES[face].resize || !cur || cur.length !== 4 || !cur.every((x) => Number.isFinite(Number(x)))) return null;
	return [Number(cur[0]), Number(cur[1]), Number(cur[2]), isTonePage(page, face) ? DISPLAY_H_TONE : DISPLAY_H];
}
