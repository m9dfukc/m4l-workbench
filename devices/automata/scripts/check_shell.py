#!/usr/bin/env python3
"""Structural checks of the shell `automata.amxd` without Max, against docs/automata-design.md 3 and 6-9. The
expectations below are written out here, not imported from the generator.

Checked: device type and size; every parameter (class, names, type, range or items, default, unit, modulation,
visibility, rect, painter, gen~ Param) and that its default equals the gen~ Param's; info texts in all four places;
the boxes without a parameter; panels, picture, what is shown in each of the three view states and that nothing
overlaps in any of them; gen~, buffers, tempo, MIDI, counters, greying, the picture's drags, the state script and its
dict, the development switches; the load order; Push banks; the project list and that every file exists.

Usage: python3 devices/automata/scripts/check_shell.py [AMXD ...]   (default: devices/automata/automata.amxd)
Exit 0 when all checks pass, 1 otherwise.
"""

from __future__ import annotations

import itertools
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent
sys.path.insert(0, str(HERE))
from bootstrap_shell import read_amxd, runtime_files  # noqa: E402

WIDTH, HEIGHT = 588.0, 169.0
F, I, E = 0, 1, 2
A, S, H_ = None, 1, 2  # parameter_invisible: automatable / stored only / hidden
RATES = ["1/1", "1/2D", "1/1T", "1/2", "1/4D", "1/2T", "1/4", "1/8D", "1/4T", "1/8", "1/16D", "1/8T", "1/16", "1/32D",
         "1/16T", "1/32", "1/64D", "1/32T", "1/64"]
DIRS = ["NW", "N", "NE", "E", "SE", "S", "SW", "W"]
STEREO = ["Shift", "Mirror", "Drift", "Cross", "Place"]
PATTERNS = ["Grid", "Grid Even", "Lines", "Lines Even"]
OO = ["Off", "On"]
D, N, T, X = "live.dial", "live.numbox", "live.tab", "live.text"

# Long Name: class, scripting name, Short Name, type, range or items, default, unit style, visibility, rect, painter,
# gen~ Param (None = not into gen~), scale, view ("" always, "main", "settings")
EXPECT = {
    "Tool": (T, "tool", "Tool", E, ["Win", "Draw"], 0, 1, H_, [176, 4, 52, 15], "tool", None, 1, ""),
    "Window X": (N, "winx", "X", I, (0, 159), 72, 0, A, [176, 20, 52, 15], "row", "winx", 1, "win"),
    "Window Y": (N, "winy", "Y", I, (0, 159), 72, 0, A, [176, 36, 52, 15], "row", "winy", 1, "win"),
    "Window W": (N, "winw", "W", I, (1, 160), 16, 0, A, [176, 52, 52, 15], "row", "winw", 1, "win"),
    "Window H": (N, "winh", "H", I, (1, 160), 16, 0, A, [176, 68, 52, 15], "row", "winh", 1, "win"),
    "Brush": (N, "brush", "Brush", I, (1, 48), 4, 0, S, [176, 20, 52, 15], "row", "brush", 1, "draw"),
    "Seed": (N, "seed", "Seed", F, (1, 999), 1, 0, A, [176, 84, 52, 15], "row", "seed", 1, ""),
    "Pattern": (N, "pattern", "Pattern", E, PATTERNS, 0, 1, A, [176, 100, 52, 15], "row", "pattern", 1, ""),
    "Reseed": (X, "reseed", "Reseed", I, (0, 1), 0, 0, A, [176, 116, 38, 15], "word", None, 1, ""),
    "Hold": (X, "hold", "Hold", I, (0, 1), 0, 0, A, [176, 132, 38, 15], "word", "hold", 1, ""),
    "Step": (X, "step", "Step", I, (0, 1), 0, 0, A, [176, 148, 38, 15], "word", None, 1, ""),
    "Reseed In": (N, "reseed_in", "Reseed In", F, (0, 1), 0, 1, A, [216, 116, 12, 15], "jack", "reseedin", 1, ""),
    "Hold In": (N, "hold_in", "Hold In", F, (0, 1), 0, 1, A, [216, 132, 12, 15], "jack", "holdin", 1, ""),
    "Step In": (N, "step_in", "Step In", F, (0, 1), 0, 1, A, [216, 148, 12, 15], "jack", "stepin", 1, ""),
    "Rate": (D, "rate", "Rate", E, RATES, 12, 1, A, [244, 10, 52, 48], "dial", "rate", 1, "main"),
    "Rate Free": (D, "rate_free", "Rate", F, (0.25, 128), 8, 3, A, [244, 10, 52, 48], "dial", "ratehz", 1, "main"),
    "Direction": (D, "direction", "Dir", E, DIRS, 0, 1, A, [298, 10, 52, 48], "dir", "dir", 1, "main"),
    "Gap": (D, "gap", "Gap", I, (2, 100), 27, 0, A, [244, 70, 52, 48], "dial", "gap", 1, "main"),
    "Survival": (D, "survival", "Surv", F, (5, 8), 6, 1, A, [298, 70, 52, 48], "dial", "surv", 1, "main"),
    "Rate Mode": (T, "rate_mode", "Sync", E, ["Sync", "Free", "Notes"], 0, 1, A, [244, 147, 104, 15], "tab", "ratemode", 1, "main"),
    "Pitch": (D, "pitch", "Pitch", I, (12, 96), 36, 8, A, [360, 10, 52, 48], "dial", "pitch", 1, "main"),
    "Age": (D, "age", "Age", I, (1, 32), 1, 9, A, [414, 10, 52, 48], "dial", "age", 1, "main"),
    "Smooth": (D, "smooth", "Smooth", F, (0, 100), 100, 5, A, [360, 70, 52, 48], "dial", "smooth", 0.01, "main"),
    "Exposure": (D, "exposure", "Expo", I, (0, 16), 0, 0, A, [414, 70, 52, 48], "dial", "expo", 1, "main"),
    "Pitch Mode": (T, "pitch_mode", "Key", E, ["Key", "Size"], 0, 1, A, [360, 147, 52, 15], "tab", "pmode", 1, "main"),
    "Width": (D, "width", "Width", F, (0, 100), 0, 5, A, [476, 10, 52, 48], "dial", "width", 0.01, ""),
    "Drive": (D, "drive", "Drive", F, (0, 24), 0, 4, A, [530, 10, 52, 48], "dial", "drive", 1, ""),
    "Pump": (D, "pump", "Pump", F, (-100, 100), 0, 5, A, [476, 70, 52, 48], "dial", "pump", 0.01, ""),
    "Boom": (D, "boom", "Boom", F, (0, 100), 0, 5, A, [530, 70, 52, 48], "dial", "boom", 0.01, ""),
    "Out": (N, "out", "Out", F, (-70, 0), 0, 4, A, [506, 147, 66, 15], "row", "outdb", 1, ""),
    "Palette": (T, "palette", "Palette", E, ["Black", "White", "Blue"], 0, 1, S, [303, 25, 153, 15], "settings", None, 1, "settings"),
    "Cell Size": (T, "cell", "Cell", E, ["1", "2", "4", "8"], 0, 1, S, [303, 41, 153, 15], "settings", "cell", 1, "settings"),
    "Stereo": (T, "stereo", "Stereo", E, STEREO, 2, 1, S, [303, 76, 153, 15], "settings", "stereo", 1, "settings"),
    "Keep State": (X, "keep_state", "Keep", E, OO, 1, 1, S, [252, 111, 100, 15], "settings", None, 1, "settings"),
    "Restart on Seed": (X, "restart_seed", "On Seed", E, OO, 1, 1, S, [252, 146, 100, 15], "settings", "autoseed", 1, "settings"),
    "Restart on Play": (X, "restart", "On Play", E, OO, 0, 1, S, [356, 146, 100, 15], "settings", "replay", 1, "settings"),
}
# live.text boxes without a parameter: rect, painter, label, mode, view
PLAIN = {
    "settings": ([476, 147, 24, 18], "glyph", "Settings", 0, ""),
    "set_h_picture": ([252, 8, 204, 17], "settings", "# Picture", 0, "settings"),
    "set_palette": ([252, 25, 50, 15], "settings", "~ Palette", 0, "settings"),
    "set_cell": ([252, 41, 50, 15], "settings", "~ Cell", 0, "settings"),
    "set_h_sound": ([252, 59, 204, 17], "settings", "# Sound", 0, "settings"),
    "set_stereo": ([252, 76, 50, 15], "settings", "~ Stereo", 0, "settings"),
    "set_h_state": ([252, 94, 204, 17], "settings", "# State in the Set", 0, "settings"),
    "keep_now": ([372, 111, 84, 15], "settings", "> Keep Now", 0, "settings"),
    "set_h_transport": ([252, 129, 204, 17], "settings", "# Restart", 0, "settings"),
}
PANELS = {"panel_automaton": ([240, 4, 112, 161], "main"), "panel_sound": ([356, 4, 112, 161], "main"),
          "panel_out": ([472, 4, 112, 161], ""), "settings_surface": ([240, 4, 228, 161], "settings")}
PICTURE = [3, 3, 173, 162]
SAVED_INACTIVE = {"step", "keep_state", "keep_now"}
BANKS = [
    ("Main", ["Rate", "Rate Free", "Gap", "Direction", "Survival", "Pitch", "Smooth", "Out"],
     ["Rate Mode", "Pitch Mode", "Hold", "Step", "Reseed"]),
    ("Sound", ["Pitch", "Smooth", "Age", "Exposure", "Width"], ["Pitch Mode"]),
    ("Window", ["Window X", "Window Y", "Window W", "Window H", "Seed", "Gap", "Pattern"], ["Hold", "Step", "Reseed"]),
    ("Output", ["Width", "Drive", "Pump", "Boom", "Out"], []),
    ("Triggers", ["Reseed In", "Hold In", "Step In"], []),
]
GEN = "gen~ @gen automata @cakept ---cakept @caimg ---caimg @capub ---capub @cahead ---cahead"
BUFFERS = ["buffer~ ---cakept @samps 25600 2", "buffer~ ---caimg @samps 25600 2", "buffer~ ---capub @samps 76800 1", "buffer~ ---cahead @samps 16 1"]
DEV = {"fadems": ("5.", ["5.", "20."]), "colour": ("0", ["0", "1"]), "limatt": ("0.", ["0.", "0.3", "1."]),
       "keepenable": ("0", ["0", "1"])}
# Params driven by something other than a live.* box of EXPECT
OTHER_PARAMS = {"reseed", "stepreq", "loadreq", "imgreq", "fadems", "colour", "limatt"}
# Params that the picture's script sends (outlet 0)
PIC_PARAMS = {"drawa", "drawb", "drawval", "drawreq", "pubreq"}


def close(a, b) -> bool:
    return a is not None and b is not None and abs(float(a) - float(b)) < 1e-6


def rect_eq(a, b) -> bool:
    return bool(a) and len(a) == 4 and all(close(x, y) for x, y in zip(a, b))


def check(amxd: Path) -> int:
    head, doc = read_amxd(amxd)
    pat = doc["patcher"]
    order = [b["box"] for b in pat["boxes"]]
    boxes = {b["id"]: b for b in order}
    errors: list[str] = []
    err = errors.append

    if not head.startswith(b"ampf") or b"iiii" not in head[:16]:
        err("not an instrument .amxd (ampf ... iiii)")
    if not close(pat.get("devicewidth"), WIDTH):
        err(f"devicewidth {pat.get('devicewidth')}, want {WIDTH}")
    if pat.get("openinpresentation") != 1:
        err("openinpresentation is not 1")
    if not str(pat.get("description") or "").strip():
        err("the device description is empty")

    # ---- cords ----
    outs: dict[tuple[str, int], list[tuple[str, int]]] = {}
    ins: dict[tuple[str, int], list[tuple[str, int]]] = {}
    for ln in pat["lines"]:
        (s, so), (d, di) = ln["patchline"]["source"], ln["patchline"]["destination"]
        if s not in boxes or d not in boxes:
            err(f"cord {s}:{so} -> {d}:{di}: missing box")
            continue
        if so >= boxes[s].get("numoutlets", 0) or di >= boxes[d].get("numinlets", 0):
            err(f"cord {boxes[s].get('text', s)}:{so} -> {boxes[d].get('text', d)}:{di}: no such port")
        outs.setdefault((s, so), []).append((d, di))
        ins.setdefault((d, di), []).append((s, so))

    def text(i: str) -> str:
        return str(boxes[i].get("text", "")) if i in boxes else ""

    def one(t: str) -> str:
        hit = [i for i, b in boxes.items() if str(b.get("text", "")) == t]
        if len(hit) != 1:
            err(f"{len(hit)} boxes {t!r}, want 1")
        return hit[0] if hit else ""

    def feeds(i: str, o: int, j: str, inlet: int = 0) -> bool:
        return (j, inlet) in outs.get((i, o), [])

    def next_(i: str, o: int, t: str) -> str:
        """The box with the text t that outlet o of i feeds ("" if none)."""
        return next((d for d, _ in outs.get((i, o), []) if text(d) == t), "")

    var = {}
    for b in order:
        if b.get("varname"):
            if b["varname"] in var:
                err(f"scripting name used twice: {b['varname']}")
            var[b["varname"]] = b["id"]

    # ---- parameters ----
    params: dict[str, dict] = {}
    for b in order:
        vo = (b.get("saved_attribute_attributes") or {}).get("valueof")
        if vo:
            if vo.get("parameter_longname") in params:
                err(f"Long Name used twice: {vo.get('parameter_longname')}")
            params[vo.get("parameter_longname", "")] = b
    if set(params) != set(EXPECT) | {"State", "Image"}:
        err(f"parameters differ from design 8: {sorted(set(params) ^ (set(EXPECT) | {'State', 'Image'}))}")
    src = (DEVICE / "gen" / "automata.genexpr").read_text()
    gparams = {m[0]: (float(m[1]), float(m[2]), float(m[3])) for m in re.findall(
        r"\bParam\s+(\w+)\(([-\d.]+),\s*min\s*=\s*([-\d.]+),\s*max\s*=\s*([-\d.]+)\)", src)}
    for n, (cls, vn, short, ptype, rng, init, unit, vis, rect, painter, gen_p, scale, _v) in EXPECT.items():
        b = params.get(n)
        if b is None:
            continue
        vo = b["saved_attribute_attributes"]["valueof"]
        for what, got, want in (("class", b["maxclass"], cls), ("scripting name", b.get("varname"), vn),
                                ("Short Name", vo.get("parameter_shortname"), short),
                                ("type", vo.get("parameter_type"), ptype),
                                ("unit style", vo.get("parameter_unitstyle"), unit),
                                ("visibility", vo.get("parameter_invisible"), vis),
                                ("modulation mode", vo.get("parameter_modmode"), 2 if ptype == F else 4),
                                ("initial enable", vo.get("parameter_initial_enable"), 1),
                                ("painter", b.get("jspainterfile"), f"automata_paint_{painter}.js"),
                                ("parameter_enable", b.get("parameter_enable"), 1)):
            if got != want:
                err(f"{n}: {what} {got!r}, want {want!r}")
        if not close((vo.get("parameter_initial") or [None])[0], init):
            err(f"{n}: default {vo.get('parameter_initial')}, want {init}")
        if ptype == E:
            if vo.get("parameter_enum") != rng:
                err(f"{n}: items {vo.get('parameter_enum')}, want {rng}")
            lo, hi = 0, len(rng) - 1
        else:
            lo, hi = rng
            if not (close(vo.get("parameter_mmin", 0), lo) and close(vo.get("parameter_mmax", 1), hi)):
                err(f"{n}: range {vo.get('parameter_mmin')} .. {vo.get('parameter_mmax')}, want {rng}")
            if ptype == I and not (0 <= lo and hi <= 255):
                err(f"{n}: an int parameter must stay within 0 .. 255")
        if not rect_eq(b.get("presentation_rect"), rect) or b.get("presentation") != 1:
            err(f"{n}: rect {b.get('presentation_rect')}, want {rect}")
        if gen_p:
            if gen_p not in gparams:
                err(f"{n}: the engine has no Param {gen_p}")
            else:
                g0, glo, ghi = gparams[gen_p]
                if not close(g0, init * scale):
                    err(f"{n}: default {init} x {scale} differs from Param {gen_p}'s {g0}")
                if lo * scale < glo - 1e-9 or hi * scale > ghi + 1e-9:
                    err(f"{n}: range {lo} .. {hi} (x {scale}) goes beyond Param {gen_p}'s {glo} .. {ghi}")
    for n, key, want in (("Rate Free", "parameter_exponent", 4.5), ("Age", "parameter_units", "%d gen"),
                         ("Seed", "parameter_steps", 999), ("Reseed", "parameter_button_mode", "Trigger"),
                         ("Step", "parameter_button_mode", "Trigger"), ("Hold", "parameter_enum", OO)):
        if n in params and params[n]["saved_attribute_attributes"]["valueof"].get(key) != want:
            err(f"{n}: {key}, want {want!r}")
    st = params.get("State")
    if st is not None:
        vo = st["saved_attribute_attributes"]["valueof"]
        soa = st.get("saved_object_attributes") or {}
        if st.get("text") != "dict ---castate" or vo.get("parameter_type") != 3 or vo.get("parameter_invisible") != 1 \
                or soa.get("parameter_enable") != 1 or soa.get("embed") != 0:
            err("State: want dict ---castate, a Blob parameter, Stored Only, embed 0")

    im = params.get("Image")
    if im is not None:
        vo = im["saved_attribute_attributes"]["valueof"]
        if im["maxclass"] != "live.drop" or im.get("varname") != "image_drop" or vo.get("parameter_type") != 4 or \
                vo.get("parameter_invisible") != 1 or im.get("ignoreclick") != 1 or im.get("decodemode") != 0 or \
                im.get("legend") != "" or not rect_eq(im.get("presentation_rect"), [3, 3, 162, 162]) or \
                any(im.get(k) != [0.3, 0.3, 0.3, 0.0] for k in ("bordercolor", "focusbordercolor", "textcolor")):
            err("Image: want an invisible live.drop (a file parameter, Stored Only, ignoreclick 1, decodemode 0) at 3 3 162 162")
        names = [b.get("varname") for b in order]
        if names.index("image_drop") != names.index("picture") + 1:
            err("image_drop must lie directly behind the picture (next in the box order)")

    # ---- live.text details, boxes without a parameter, info texts ----
    for b in order:
        who = str(b.get("varname") or b["maxclass"])
        vo = (b.get("saved_attribute_attributes") or {}).get("valueof")
        if b["maxclass"] == "live.text":
            button = who in ("reseed", "step") or (who in PLAIN and PLAIN[who][3] == 0)
            if b.get("mode", 1) != (0 if button else 1):
                err(f"{who}: mode {b.get('mode')}")
            if not button and b.get("outputmode") != 1:
                err(f"{who}: a switch needs outputmode 1 (mouse-up)")
            if button and b.get("transition", 0) != 0:
                err(f"{who}: a button must fire on the change to 1 only (transition 0)")
            if vo and ([b.get("automation"), b.get("automationon")] != vo.get("parameter_enum") or vo.get("parameter_mmax") != 1):
                err(f"{who}: automation labels differ from its items")
            if b.get("active", 1) != (0 if who in SAVED_INACTIVE else 1):
                err(f"{who}: saved active {b.get('active', 1)}")
        if b["maxclass"] == "live.dial" and (b.get("showname"), b.get("shownumber")) != (1, 1):
            err(f"{who}: a 48-px dial needs showname 1 and shownumber 1")
        if b["maxclass"] == "live.tab" and (b.get("num_lines_presentation"), b.get("multiline")) != (1, 0):
            err(f"{who}: want one row (num_lines_presentation 1, multiline 0)")
        if b["maxclass"].startswith("live.") or b["maxclass"] == "v8ui" or vo:
            t, title = str(b.get("annotation") or ""), str(b.get("annotation_name") or "")
            if not t.strip() or not title.strip():
                err(f"{who}: no info text")
            if vo and (t, title) != (vo.get("parameter_info"), vo.get("parameter_annotation_name")):
                err(f"{who}: the four info texts are not in step")
            if re.search(r"\b[GUV]\d+\b|decision", t):
                err(f"{who}: a decision number in a user-facing text")
    for vn, (rect, painter, lab, _mode, _view) in PLAIN.items():
        b = boxes.get(var.get(vn, ""), {})
        if b.get("maxclass") != "live.text" or b.get("parameter_enable") != 0 or b.get("text") != lab or \
                b.get("jspainterfile") != f"automata_paint_{painter}.js" or not rect_eq(b.get("presentation_rect"), rect):
            err(f"{vn}: want a live.text {lab!r} without a parameter at {rect}")
        if (b.get("saved_attribute_attributes") or {}).get("valueof"):
            err(f"{vn}: must not be a parameter")

    # ---- face ----
    n_panels = 0
    for k, b in enumerate(order):
        if b["maxclass"] == "panel":
            n_panels += 1
            if k != n_panels - 1 or b.get("background") != 1:
                err(f"{b.get('varname')}: panels come first in the box order, in the background layer")
    for vn, (rect, _v) in PANELS.items():
        b = boxes.get(var.get(vn, ""), {})
        if b.get("maxclass") != "panel" or not rect_eq(b.get("presentation_rect"), rect):
            err(f"panel {vn}: not at {rect}")
    if n_panels != len(PANELS):
        err(f"{n_panels} panels, want {len(PANELS)}")
    surf = boxes.get(var.get("settings_surface", ""), {})
    if ((surf.get("saved_attribute_attributes") or {}).get("bgfillcolor") or {}).get("expression") != "themecolor.live_lcd_bg" \
            or max((surf.get("bgcolor") or [1])[:3]) > 0.2:
        err("settings surface: near-black fill, themecolor.live_lcd_bg")
    pic = var.get("picture", "")
    pb = boxes.get(pic, {})
    if pb.get("maxclass") != "v8ui" or pb.get("filename") != "automata_picture.js" or pb.get("border") != 0 or \
            pb.get("numoutlets") != 2 or not rect_eq(pb.get("presentation_rect"), PICTURE):
        err(f"picture: want v8ui automata_picture.js at {PICTURE}, border 0, 2 outlets")
    pres = [b for b in order if b.get("presentation")]
    dc = boxes.get(var.get("dir_click", ""), {})
    if dc.get("maxclass") != "v8ui" or dc.get("filename") != "automata_dir.js" or dc.get("border") != 0 or \
            not rect_eq(dc.get("presentation_rect"), [310, 26, 28, 28]) or \
            not feeds(var.get("dir_click", ""), 0, var.get("direction", "")):
        err("dir_click: want a v8ui automata_dir.js at 310 26 28 28, outlet 0 -> Direction")
    if [b.get("varname") for b in order].index("dir_click") > [b.get("varname") for b in order].index("direction"):
        err("dir_click must lie in front of the Direction dial")
    known = set(PLAIN) | set(PANELS) | {"picture", "dir_click", "image_drop"} | {e[1] for e in EXPECT.values()}
    for b in pres:
        vn, rc = b.get("varname"), b["presentation_rect"]
        if vn not in known:
            err(f"not in the design, but on the face: {vn or b['maxclass']}")
        if any(float(v) != int(v) for v in rc) or rc[0] < 0 or rc[1] < 0 or rc[0] + rc[2] > WIDTH or rc[1] + rc[3] > HEIGHT:
            err(f"{vn}: rect {rc} not in whole pixels inside the device")

    # ---- the three view states: 0 closed + Sync, 1 closed + Free, 2 settings open ----
    views = {e[1]: e[12] for e in EXPECT.values()} | {v: p[4] for v, p in PLAIN.items()} | {v: p[1] for v, p in PANELS.items()} | {"dir_click": "main"}

    def shown(vn: str, state: int, tool: str = "win") -> bool:
        if vn == "rate":
            return state == 0
        if vn == "rate_free":
            return state == 1
        v = views.get(vn, "")
        if v in ("win", "draw"):
            return v == tool
        return not v or (v == "settings") == (state == 2)
    for b in pres:
        if bool(b.get("hidden")) == shown(b.get("varname", ""), 0):
            err(f"{b.get('varname')}: saved hidden state does not match the closed Sync view")
    for state, tool in itertools.product(range(3), ("win", "draw")):
        vis = [b for b in pres if b["maxclass"] != "panel" and shown(b.get("varname", ""), state, tool)]
        for a, c in itertools.combinations(vis, 2):
            ax, ay, aw, ah = a["presentation_rect"]
            bx, by, bw, bh = c["presentation_rect"]
            if {a.get("varname"), c.get("varname")} in ({"direction", "dir_click"}, {"picture", "image_drop"}):
                continue
            if ax < bx + bw and bx < ax + aw and ay < by + bh and by < ay + ah:
                err(f"state {state}: {a.get('varname')} overlaps {c.get('varname')}")
    pak, ex = one("pak 0 0"), one("expr ($i1 > 0) * 2 + ($i1 == 0) * ($i2 == 1)")
    tp, sel = one("thispatcher"), one("sel 0 1 2")
    ch = next_(ex, 0, "change")
    stg, srt = var.get("settings_open", ""), next_(var.get("settings", ""), 0, "route bang 1")
    ssel, sopen, sclose = next_(stg, 0, "sel 1 0"), one("text Close"), one("text Settings")
    if not (feeds(srt, 0, stg) and feeds(srt, 1, stg) and ssel and feeds(ssel, 0, sopen) and feeds(ssel, 1, sclose)
            and feeds(sopen, 0, var.get("settings", "")) and feeds(sclose, 0, var.get("settings", ""))):
        err("settings glyph -> route bang 1 -> toggle -> sel 1 0 -> text Close / text Settings -> glyph missing")
    if not (feeds(stg, 0, pak, 0) and feeds(var.get("rate_mode", ""), 0, pak, 1) and feeds(pak, 0, ex)
            and ch and feeds(ch, 0, sel)):
        err("settings glyph / Rate Mode -> pak 0 0 -> expr -> change -> sel 0 1 2 missing")
    for state in range(3):
        msgs = [d for d, _ in outs.get((sel, state), []) if boxes[d]["maxclass"] == "message"]
        want = {f"script {'show' if shown(v, state) else 'hide'} {v}" for v, w in views.items() if w in ("main", "settings")}
        got = [s.strip() for s in text(msgs[0]).split(",")] if len(msgs) == 1 else []
        if set(got) != want or len(got) != len(want) or not feeds(msgs[0], 0, tp):
            err(f"view state {state}: the show / hide message is wrong or not wired")

    tsel = next_(var.get("tool", ""), 0, "sel 0 1")
    for k, tool in enumerate(("win", "draw")):
        msgs = [d for d, _ in outs.get((tsel, k), []) if boxes[d]["maxclass"] == "message"]
        want = {f"script {'show' if w == tool else 'hide'} {v}" for v, w in views.items() if w in ("win", "draw")}
        if len(msgs) != 1 or {t.strip() for t in text(msgs[0]).split(",")} != want or not feeds(msgs[0], 0, tp):
            err(f"tool {tool}: the show / hide message is wrong or not wired")

    # ---- engine ----
    gen = one(GEN)
    texts = [str(b.get("text", "")) for b in order]
    if gen and max(texts.index(t) for t in BUFFERS if t in texts) > texts.index(GEN):
        err("the buffer~s must come before gen~ in the box order")
    if gen and (boxes[gen]["numinlets"], boxes[gen]["numoutlets"]) != (4, 4):
        err("gen~: want 4 inlets and 4 outlets")
    nin = max(int(x) for x in re.findall(r"\bin(\d+)\b", src))
    nout = max(int(x) for x in re.findall(r"\bout(\d+)\s*=", src))
    if (nin, nout) != (4, 4):
        err(f"the engine has {nin} inlets and {nout} outlets, the shell 4 and 4")
    for t in BUFFERS:
        one(t)
    po = one("plugout~")
    if not (feeds(gen, 0, po, 0) and feeds(gen, 1, po, 1)):
        err("gen~ outs 1 / 2 -> plugout~ missing")
    if outs.get((gen, 2)) or outs.get((gen, 3)):
        err("gen~ outs 3 and 4 are test taps and stay unconnected")
    ph, ps = one("plugphasor~"), one("plugsync~")
    if not feeds(ph, 0, gen, 0):
        err("plugphasor~ -> gen~ in1 missing")
    for o, i in ((6, 1), (0, 2), (5, 3)):
        srcs = ins.get((gen, i), [])
        if len(srcs) != 1 or text(srcs[0][0]) != "sig~" or not feeds(ps, o, srcs[0][0]):
            err(f"plugsync~ outlet {o} -> sig~ -> gen~ in{i + 1} missing")
    driven: dict[str, list[str]] = {}
    for s, _ in ins.get((gen, 0), []):
        m = re.match(r"(?:prepend|loadmess) (\w+)", text(s)) or (re.match(r"(\w+) ", text(s)) if boxes[s]["maxclass"] == "message" else None)
        if m:
            driven.setdefault(m[1], []).append(s)
            if m[1] not in gparams:
                err(f"{text(s)!r} -> gen~: no such Param")
    for n in sorted(set(gparams) - set(driven) - {"loadreq", "imgreq"} - PIC_PARAMS):
        err(f"Param {n} is not driven by the shell")
    for n, e in EXPECT.items():
        pid, g, scale = var.get(e[1], ""), e[10], e[11]
        if not g:
            continue
        pre = [s for s in driven.get(g, []) if text(s) == f"prepend {g}"]
        ok = any(feeds(pid, 0, s) for s in pre) if scale == 1 else any(
            feeds(pid, 0, m) and any(feeds(m, 0, s) for s in pre) for m, _ in outs.get((pid, 0), []) if text(m) == f"* {scale}")
        if not ok:
            err(f"{n}: not wired to 'prepend {g}' -> gen~ (x {scale})")
    for g in set(gparams) - OTHER_PARAMS - PIC_PARAMS - {"pitch"}:
        if len(driven.get(g, [])) != 1:
            err(f"Param {g}: {len(driven.get(g, []))} sources besides the picture, want 1")

    # Reseed and Step: route bang 1 -> counter -> prepend -> gen~
    counters = {}
    for vn, g in (("reseed", "reseed"), ("step", "stepreq")):
        rt = next_(var.get(vn, ""), 0, "route bang 1")
        cnt = next_(rt, 0, "counter 1 65535") if rt else ""
        pre = next_(cnt, 0, f"prepend {g}") if cnt else ""
        if not (pre and feeds(rt, 1, cnt) and not outs.get((rt, 2)) and feeds(pre, 0, gen) and len(outs.get((var[vn], 0), [])) == 1):
            err(f"{vn} -> route bang 1 -> counter 1 65535 -> prepend {g} -> gen~ missing")
        counters[vn] = cnt

    # MIDI: straight to gen~, never to a control
    ni, sn = one("notein"), one("stripnote")
    ntb = next_(sn, 0, "t b i")
    npre = next_(ntb, 1, "prepend pitch")
    ncnt = next_(ntb, 0, "counter 1 65535")
    nreq = next_(ncnt, 0, "prepend notereq")
    if not (feeds(ni, 0, sn, 0) and feeds(ni, 1, sn, 1) and npre and feeds(npre, 0, gen) and len(outs.get((npre, 0), [])) == 1
            and len(outs.get((sn, 0), [])) == 1 and not ins.get((npre, 0), [None])[1:]):
        err("notein -> stripnote -> t b i -> prepend pitch -> gen~ (and nowhere else) missing")
    if not (nreq and feeds(nreq, 0, gen)):
        err("notes: t b i -> counter 1 65535 -> prepend notereq -> gen~ missing")

    # greying
    if not feeds(next_(var.get("hold", ""), 0, "active $1"), 0, var.get("step", "")):
        err("Hold -> active $1 -> Step missing")
    if not feeds(next_(next_(var.get("rate_mode", ""), 0, "expr $i1 < 2"), 0, "active $1"), 0, var.get("rate", "")):
        err("Rate Mode -> expr $i1 < 2 -> active $1 -> Rate missing")
    if any(boxes[d].get("maxclass") == "message" and text(d).startswith("active") for v in ("pitch", "smooth", "pitch_mode")
           for d, _ in outs.get((var.get(v, ""), 0), [])) or any(
           text(s) == "active $1" for v in ("pitch", "smooth") for s, _ in ins.get((var.get(v, ""), 0), [])):
        err("Pitch and Smooth stay active in Size: nothing may send them active")

    # picture
    if outs.get((pic, 0)) != [(gen, 0)]:
        err("picture outlet 0 -> gen~ (and nowhere else) missing")
    wr = one("route winx winy winw winh brush")
    if not feeds(pic, 1, wr) or not all(feeds(wr, k, var.get(v, "")) for k, v in enumerate(("winx", "winy", "winw", "winh", "brush"))):
        err("picture outlet 1 -> route -> the five number boxes missing")
    pp = next_(var.get("palette", ""), 0, "prepend palette")
    if not feeds(pp, 0, pic):
        err("Palette -> prepend palette -> picture missing")
    if not feeds(next_(var.get("cell", ""), 0, "prepend cellsize"), 0, pic):
        err("Cell Size -> prepend cellsize -> picture missing")
    if not (feeds(next_(var.get("tool", ""), 0, "prepend toolmode"), 0, pic) and feeds(next_(var.get("brush", ""), 0, "prepend brush"), 0, pic)):
        err("Tool -> prepend toolmode, Brush -> prepend brush -> picture missing")

    # state
    state = one("v8 automata_state.js")
    if state and (boxes[state]["numinlets"], boxes[state]["numoutlets"]) != (1, 2):
        err("v8 automata_state.js: want 1 inlet and 2 outlets")
    dct = var.get("castate", "")
    if not (feeds(state, 0, gen) and feeds(state, 1, dct, 0) and feeds(dct, 0, state)):
        err("state -> gen~ (loadreq), state <-> dict ---castate missing")
    for vn, word in (("seed", "seed"), ("hold", "hold"), ("keep_state", "keep")):
        if not feeds(next_(var.get(vn, ""), 0, f"prepend {word}"), 0, state):
            err(f"{vn} -> prepend {word} -> state missing")
    pl = next_(next_(ps, 0, "change"), 0, "prepend playing")
    if not feeds(pl, 0, state):
        err("plugsync~ outlet 0 -> change -> prepend playing -> state missing")
    kr = next_(var.get("keep_now", ""), 0, "route bang 1")
    if not (kr and feeds(next_(kr, 0, "keepnow"), 0, state) and next_(kr, 1, "keepnow")):
        err("Keep Now -> route bang 1 -> keepnow -> state missing")

    # image: live.drop -> prepend droppath -> script; script -> gen~ (imgreq) and back to the drop (clear, set); Seed, Gap, Pattern
    img = one("v8 automata_image.js")
    if img and (boxes[img]["numinlets"], boxes[img]["numoutlets"]) != (1, 2):
        err("v8 automata_image.js: want 1 inlet and 2 outlets")
    drop = var.get("image_drop", "")
    if not (feeds(next_(drop, 0, "prepend droppath"), 0, img) and feeds(img, 0, gen) and feeds(img, 1, drop)):
        err("image: live.drop -> prepend droppath -> script -> gen~ and live.drop missing")
    for vn, word in (("seed", "seed"), ("gap", "gap"), ("pattern", "pattern")):
        if not feeds(next_(var.get(vn, ""), 0, f"prepend {word}"), 0, img):
            err(f"{vn} -> prepend {word} -> image script missing")

    # development switches: patching view only
    for name, (default, values) in DEV.items():
        dst = state if name == "keepenable" else gen
        for t in [f"loadmess {name} {default}"] + [f"{name} {v}" for v in values]:
            i = one(t)
            if i and (not feeds(i, 0, dst) or boxes[i].get("presentation")):
                err(f"development switch {t!r}: not wired, or on the face")
            if name == "keepenable" and i:
                a = next_(next_(i, 0, "route keepenable"), 0, "active $1")
                if not (feeds(a, 0, var.get("keep_state", "")) and feeds(a, 0, var.get("keep_now", ""))):
                    err(f"{t!r} -> route keepenable -> active $1 -> Keep State and Keep Now missing")
        if not any(b["maxclass"] == "comment" and str(b.get("text", "")).startswith(name + ":") for b in order):
            err(f"development switch {name}: no comment")
        if name in gparams and not close(gparams[name][0], default):
            err(f"development switch {name}: default {default}, the engine says {gparams[name][0]}")

    # ---- load order: buffers (outlet 3, first), values (2), one reseed (1), the image (0, last) ----
    td = one("live.thisdevice")
    init = next_(td, 0, "t b b b b")
    b1, b2, b3 = one("buffers ---capub ---cahead"), one("buffers ---cakept ---capub ---cahead"), one("buffers ---caimg")
    if {d for d, _ in outs.get((init, 3), [])} != {b1, b2, b3} or not feeds(b1, 0, pic) or not feeds(b2, 0, state) or not feeds(b3, 0, img):
        err("load: live.thisdevice -> t b b b b, right outlet -> the three buffers messages missing")
    if outs.get((init, 1)) != [(counters.get("reseed"), 0)]:
        err("load: the third bang must go to the Reseed counter, and only there")
    rdy = one("ready")
    if outs.get((init, 0)) != [(rdy, 0)] or not feeds(rdy, 0, img) or not any(d == drop for d, _ in outs.get((init, 2), [])):
        err("load: the image comes last: t b b b b -> live.drop with the values, then ready -> image script")
    mb = one("v8 automata_modbase.js")
    if not feeds(rdy, 0, mb):
        err("modulation ring (G126): ready -> v8 automata_modbase.js missing")
    ov = one("outputvalue")
    want = {var[e[1]] for e in EXPECT.values() if e[0] != X and e[1] in var} | {ov}
    got = {d for d, _ in outs.get((init, 2), [])} - {drop}
    if got != want:
        err(f"load: banged controls differ: {sorted(str(boxes[i].get('varname') or text(i)) for i in got ^ want)}")
    if {d for d, _ in outs.get((ov, 0), [])} != {var.get(v) for v in ("hold", "keep_state", "restart", "restart_seed")}:
        err("load: outputvalue must go to the four switches (a bang would toggle them)")

    # ---- Push, project, files ----
    one("live.banks")
    pbanks = (pat.get("parameters") or {}).get("parameterbanks") or {}
    got_banks = [(b["name"], [x for x in b["parameters"] if x != "-"], [x for x in b["buttons"] if x != "-"])
                 for _, b in sorted(pbanks.items(), key=lambda t: int(t[0]))]
    if got_banks != BANKS:
        err(f"Push banks differ: {got_banks}")
    in_banks = {n for _, e, b in got_banks for n in e + b}
    auto = {n for n, e in EXPECT.items() if e[7] is A}
    if in_banks != auto:
        err(f"Push banks: not exactly the automatable parameters: {sorted(in_banks ^ auto)}")
    reg = {v[0] for k, v in (pat.get("parameters") or {}).items() if k.startswith("obj-")}
    if reg != set(params):
        err(f"patcher.parameters differs from the boxes: {sorted(reg ^ set(params))}")
    files = set(runtime_files([{"box": b} for b in order]))
    want_files = {"automata.gendsp", "automata_picture.js", "automata_state.js", "automata_dir.js", "automata_image.js",
                  "automata_modbase.js"} | {
        f"automata_paint_{n}.js" for n in ("dial", "dir", "glyph", "jack", "row", "settings", "tab", "tool", "word")}
    code = ((pat.get("project") or {}).get("contents") or {}).get("code") or {}
    if files != want_files or set(code) != want_files:
        err(f"runtime files: used {sorted(files)}, project {sorted(code)}")
    for f in want_files:
        kind = "gendsp" if f.endswith(".gendsp") else "javascript"
        if code.get(f) != {"kind": kind, "local": 1}:
            err(f"project entry of {f}: {code.get(f)}")
        if not (DEVICE / f).is_file():
            err(f"{f} missing in the device folder")

    print(f"check_shell {amxd.name}: " + (f"{len(errors)} problem(s)" if errors else
                                          f"ok ({len(auto)} automatable + {len(params) - len(auto)} stored parameters)"))
    for e in errors:
        print("  -", e)
    return 1 if errors else 0


def main(argv: list[str]) -> int:
    return max(check(f) for f in ([Path(a) for a in argv] or [DEVICE / "automata.amxd"]))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
