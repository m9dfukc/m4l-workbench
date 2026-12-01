#!/usr/bin/env python3
"""Structural checks of the variant shell `tg C.amxd` ("Chord", docs/variant-c.md) without Max. The
expectations are written from docs/variant-c.md and docs/variants-ideas.md §4 (face, MIDI path, default state),
not imported from the generator (except A's reverb table, as check_shell.py does).

- device: an instrument .amxd, 918 px wide, openinpresentation 1, a description
- parameters: exactly tg C's list (class, Long / Short name, type, range or items, default, visibility, rect);
  the default chain (node k's Freq Read reads node k - 1 by the read-curve law, every Amp Read on the empty
  slot, ratios x1); unique names; info texts in all four places; live.* conventions as tg A
- face: panels, displays, meters, labels and their hover zones; everything inside the device and a panel; no
  overlaps in any Edit Channel state
- engine: `gen~ @gen tg_c @tgstate ---tgstate @tgscope ---tgscope`, buffer~ ---tgstate with 56 frames; every
  Param of gen/tg_c.genexpr driven (A's internals that tg C keeps at their defaults excepted), every prepend
  into gen~ names a Param; tempo / transport as engine-interface.md §2; outs 1/2 to plugout~ and the meters
- MIDI: notein -> pack i i -> v8 tg_c_alloc.js (lowest free node) -> route 1 .. 8 -> per node t l l -> pitch
  (prepend nt<k>) before velocity / 127 (prepend gt<k>), into gen~, the Note row and the scope; no poly;
  bendin -> - 64 -> * 0.03125 -> prepend bend; ctlin 1 -> / 127. -> prepend modw; Mode -> t b -> flush ->
  the allocator
- displays, init chain (never a live.text), Push banks, the device project and the runtime files

Usage: python3 devices/tg/scripts/check_shell_c.py [AMXD]   (default: devices/tg/tg C.amxd)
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
from bootstrap_shell import REVERB, read_amxd, runtime_files  # noqa: E402

WIDTH, HEIGHT = 918.0, 169.0
NV = 8
A_, S_ = "A", "S"
F, E = 0, 2
ALT = 0.504


def cx(k: int) -> float:
    return 48.0 + 36.0 * k


def corr(x: float, s: float) -> float:
    x = max(0.0, x)
    return (1 - s) * x ** 4 + s * x ** 0.25


# long name -> (class, short, type, (min, max) or items, default or None, visibility, rect or None, gen~ Param)
EXPECT: dict[str, tuple] = {}
EXPECT["Edit Channel"] = ("live.tab", "Channel", E, ["Ratio", "Freq", "Amp", "Band"], 0, S_, [8, 35, 38, 60], None)
for key, long, short, dflt in (("fm", "Ratio", "Ratio", 4.5 / 16), ("fr", "Freq Read", "FreqRd", None),
                               ("ar", "Amp Read", "AmpRd", 1.0), ("bd", "Band", "Band", 0.5)):
    for k in range(NV):
        EXPECT[f"{k + 1} {long}"] = ("live.numbox", f"{k + 1} {short}", F, (0, 1), dflt, A_, [cx(k), 104, 34, 15],
                                     f"{key}{k + 1}")
for k in range(NV):
    EXPECT[f"{k + 1} Level"] = ("live.dial", f"{k + 1} Level", F, (0, 1), 1, A_, [cx(k) + 4, 121, 25, 23], f"lvl{k + 1}")
EXPECT["Edit Mode"] = ("live.tab", "Edit Mode", E, ["Draw", "Morph", "Rand"], 0, S_, [340, 7, 30, 45], None)
EXPECT["Display View"] = ("live.tab", "View", E, ["Scope", "Net"], 0, S_, None, None)
EXPECT["Macro X"] = ("live.dial", "X", F, (0, 0.7), 0.35355, A_, [550, 6, 52, 48], "macx")
EXPECT["Macro Y"] = ("live.dial", "Y", F, (0, 0.7), 0.35355, A_, [604, 6, 52, 48], "macy")
EXPECT["FM Depth"] = ("live.dial", "FM", F, (0, 100), 50, A_, [550, 58, 52, 48], "fmd")
EXPECT["AM Depth"] = ("live.dial", "AM", F, (0, 100), 0, A_, [604, 58, 52, 48], "amd")
EXPECT["Mode"] = ("live.numbox", "Mode", E, ["Poly", "Stack", "Drone"], 0, A_, [550, 147, 52, 15], "mode")
EXPECT["Glide"] = ("live.numbox", "Glide", F, (0, 1000), 0, A_, [604, 147, 52, 15], "glide")
# whole milliseconds (Live test round 4: "0.00 ms", "5.00 ms" under the ms unit style)
UNITS = {"Glide": (9, "%0.0f ms"), "Attack": (9, "%0.0f ms"), "Release": (2, None)}
for _var, long, short, lo, hi, init, _us, _u, gen, _sc, _info, rect in REVERB:
    EXPECT[long] = ("live.dial" if rect[3] == 48 else "live.numbox", short, F, (lo, hi), init, A_, rect, gen)
EXPECT["Attack"] = ("live.dial", "Attack", F, (1, 2000), 5, A_, [782, 6, 52, 48], "att")
EXPECT["Release"] = ("live.dial", "Release", F, (10, 10000), 400, A_, [782, 58, 52, 48], "rel")
EXPECT["Damping"] = ("live.dial", "Damping", F, (2.302585, 23025.85), 2302.585, A_, [836, 6, 52, 48], "damping")
EXPECT["Output"] = ("live.dial", "Output", F, (-48, 0), -6, A_, [836, 58, 52, 48], "outdb")
EXPECT["Velocity"] = ("live.numbox", "Velocity", F, (0, 100), 100, A_, [782, 147, 52, 15], "velsens")
EXPECT["Run"] = ("live.text", "Run", E, ["Off", "On"], 1, A_, [836, 128, 52, 15], "on")
EXPECT["DC Block"] = ("live.text", "DC", E, ["Off", "On"], 1, A_, [836, 147, 52, 15], "dcblock")
SCALED = {"fmd": 0.01, "amd": 0.01, "velsens": 0.01, "rvmix": 0.01}

PANELS = {"panel_voices": [4, 4, 370, 161], "panel_scope": [378, 4, 164, 161], "panel_perform": [546, 4, 112, 161],
          "panel_reverb": [662, 4, 112, 161], "panel_out": [778, 4, 136, 161]}
DISPLAYS = {"voices": ("tg_c_voices.js", [48, 7, 288, 94], 4), "scope": ("tg_c_scope.js", [380, 6, 160, 157], 3),
            "notes": ("tg_c_notes.js", [48, 147, 288, 15], 0)}
METER_AREA = [894, 8, 14, 153]
LABELS = {"Osc": [8, 4, 38, 13], "Table": [8, 16, 38, 13], "Value": [8, 103, 38, 13], "Level": [8, 125, 38, 13],
          "Note": [8, 146, 38, 13], "XY": [340, 54, 30, 13], "factor": [340, 68, 30, 13], "Mode": [550, 128, 52, 13],
          "Glide": [604, 128, 52, 13], "Reverb": [666, 109, 52, 13], "Lo Cut": [666, 128, 52, 13],
          "Hi Cut": [720, 128, 52, 13], "Velocity": [782, 128, 52, 13]}
# gen~ Params of A's engine that tg C keeps at their defaults (no face element): the sync row, the curves,
# the development switches
UNDRIVEN = ({f"sync{k}" for k in range(1, NV + 1)} | {f"trg{k}" for k in range(1, NV + 1)}
            | {"synclen", "syncphase", "power", "alt", "boost", "xorder", "xfclip", "xsyncfm"})
TWINS = [f"{key}{k}" for key in ("fm", "fr", "ar", "bd") for k in range(1, NV + 1)]
TO_DISPLAY = {"voices": set(TWINS) | {f"lvl{k}" for k in range(1, NV + 1)} | {"mode"},
              "scope": set(TWINS) | {f"lvl{k}" for k in range(1, NV + 1)} | {"macx", "macy", "mode"},
              "notes": {"mode"}}
RUNTIME = {"tg_c.gendsp", "tg_c_alloc.js", "tg_c_voices.js", "tg_c_scope.js", "tg_c_notes.js", "tg_paint_dial.js", "tg_paint_tab.js",
           "tg_paint_number.js", "tg_paint_toggle.js"}
BANK_NAMES = ["Main", "Play", "Reverb", "Ratio", "Freq Read", "Amp Read", "Band", "Level"]


def close(a, b, eps=1e-6) -> bool:
    return abs(float(a) - float(b)) < eps


def rect_eq(a, b) -> bool:
    return a is not None and b is not None and len(a) == 4 and all(close(x, y) for x, y in zip(a, b))


def check(amxd: Path) -> int:
    head, doc = read_amxd(amxd)
    pat = doc["patcher"]
    order = [b["box"] for b in pat["boxes"]]
    boxes = {b["id"]: b for b in order}
    lines = [l["patchline"] for l in pat["lines"]]
    errors: list[str] = []
    err = errors.append

    if not head.startswith(b"ampf") or b"iiii" not in head[:16]:
        err("not an instrument .amxd (ampf ... iiii)")
    if not close(pat.get("devicewidth", 0), WIDTH):
        err(f"devicewidth {pat.get('devicewidth')} != {WIDTH}")
    if pat.get("openinpresentation") != 1:
        err("openinpresentation is not 1")
    if not str(pat.get("description") or "").strip():
        err("the patcher description is empty")

    outs_of: dict[tuple[str, int], list[tuple[str, int]]] = {}
    ins_of: dict[tuple[str, int], list[tuple[str, int]]] = {}
    for ln in lines:
        (s, so), (d, di) = ln["source"], ln["destination"]
        if s not in boxes or d not in boxes:
            err(f"cord {s}:{so} -> {d}:{di}: missing box")
            continue
        if so >= boxes[s].get("numoutlets", 0):
            err(f"cord from {boxes[s].get('text', boxes[s]['maxclass'])} outlet {so} out of range")
        if di >= boxes[d].get("numinlets", 0):
            err(f"cord into {boxes[d].get('text', boxes[d]['maxclass'])} inlet {di} out of range")
        outs_of.setdefault((s, so), []).append((d, di))
        ins_of.setdefault((d, di), []).append((s, so))

    def text(i: str) -> str:
        return str(boxes[i].get("text", ""))

    def by_text(t: str) -> list[str]:
        return [i for i, b in boxes.items() if str(b.get("text", "")) == t]

    def dests(i: str, o: int) -> list[tuple[str, int]]:
        return outs_of.get((i, o), [])

    def feeds(i: str, o: int, j: str, inlet: int) -> bool:
        return (j, inlet) in dests(i, o)

    def next_by(i: str, o: int, t: str) -> str | None:
        hit = [d for d, _ in dests(i, o) if text(d) == t]
        return hit[0] if hit else None

    # ---- names and parameters ----
    varnames = [b.get("varname") for b in order if b.get("varname")]
    for v in sorted({v for v in varnames if varnames.count(v) > 1}):
        err(f"scripting name used twice: {v}")
    var_id = {b["varname"]: b["id"] for b in order if b.get("varname")}
    params: dict[str, dict] = {}
    for b in order:
        vo = (b.get("saved_attribute_attributes") or {}).get("valueof")
        if vo:
            n = vo.get("parameter_longname", "")
            if n in params:
                err(f"parameter long name used twice: {n}")
            params[n] = b
    for n in sorted(set(params) - set(EXPECT)):
        err(f"unexpected parameter: {n}")
    for n in sorted(set(EXPECT) - set(params)):
        err(f"parameter missing: {n}")
    for n, (cls, short, ptype, rng, init, vis, rect, _g) in EXPECT.items():
        b = params.get(n)
        if b is None:
            continue
        vo = b["saved_attribute_attributes"]["valueof"]
        who = f"parameter {n}"
        if b["maxclass"] != cls:
            err(f"{who}: {b['maxclass']}, want {cls}")
        if vo.get("parameter_shortname") != short:
            err(f"{who}: short name {vo.get('parameter_shortname')!r}, want {short!r}")
        if vo.get("parameter_type") != ptype:
            err(f"{who}: type {vo.get('parameter_type')}, want {ptype}")
        if ptype == E:
            if vo.get("parameter_enum") != rng or vo.get("parameter_modmode") != 4:
                err(f"{who}: items {vo.get('parameter_enum')} or modulation mode not Absolute")
        else:
            if not (close(vo.get("parameter_mmin", 0), rng[0]) and close(vo.get("parameter_mmax", 1), rng[1])):
                err(f"{who}: range {vo.get('parameter_mmin')} … {vo.get('parameter_mmax')}, want {rng}")
            if vo.get("parameter_modmode") != 2:
                err(f"{who}: float without modulation mode Bipolar")
        if vo.get("parameter_initial_enable") != 1 or not vo.get("parameter_initial"):
            err(f"{who}: no initial value")
        elif init is not None and not close(vo["parameter_initial"][0], init):
            err(f"{who}: default {vo['parameter_initial'][0]}, want {init}")
        if vo.get("parameter_invisible") != (1 if vis == S_ else None):
            err(f"{who}: visibility {vo.get('parameter_invisible')}")
        if rect is None:
            if b.get("presentation"):
                err(f"{who}: should be off the face")
        elif not rect_eq(b.get("presentation_rect"), rect) or not b.get("presentation"):
            err(f"{who}: rect {b.get('presentation_rect')}, want {rect}")
    # the default chain: node 1 reads the empty slot, node k reads node k - 1 (the read-curve law)
    for k in range(1, NV + 1):
        b = params.get(f"{k} Freq Read")
        if b:
            x = b["saved_attribute_attributes"]["valueof"]["parameter_initial"][0]
            want = 8.0 if k == 1 else k - 2.0
            if abs(8 * corr(x, ALT) - want) > 1e-3:
                err(f"{k} Freq Read: default {x} reads position {8 * corr(x, ALT):.4f}, the chain wants {want}")
    for n, (us, u) in UNITS.items():
        vo = (params.get(n) or {}).get("saved_attribute_attributes", {}).get("valueof", {})
        if vo.get("parameter_unitstyle") != us or vo.get("parameter_units") != u:
            err(f"{n}: unit style {vo.get('parameter_unitstyle')} {vo.get('parameter_units')!r}, want {us} {u!r}")
    dmp = params.get("Damping")
    if dmp is not None and dmp.get("varname") != "damping":
        err("Damping: scripting name must be 'damping' (the painter's accent arc)")

    # ---- per-class rules ----
    for b in order:
        cls = b["maxclass"]
        who = b.get("varname") or cls
        vo = (b.get("saved_attribute_attributes") or {}).get("valueof")
        if cls == "live.text" and b.get("parameter_enable"):
            if [b.get("automation"), b.get("automationon")] != (vo or {}).get("parameter_enum"):
                err(f"live.text {who}: automation labels differ from its items")
            if b.get("mode", 1) == 1 and b.get("outputmode", 0) != 1:
                err(f"live.text {who}: toggle without outputmode 1")
        if cls == "live.tab" and b.get("presentation"):
            if b.get("num_lines_presentation", 1) != len((vo or {}).get("parameter_enum", [])) or b.get("multiline") != 1:
                err(f"live.tab {who}: vertical tab needs multiline 1 and num_lines_presentation = item count")
        if cls == "live.dial" and b.get("presentation_rect"):
            h = b["presentation_rect"][3]
            if b.get("appearance") == 1:
                if b.get("showname", 1) or b.get("shownumber", 1) or h >= 32:
                    err(f"live.dial {who}: Tiny dial needs showname 0, shownumber 0, box under 32 px")
            elif not (b.get("showname") == 1 and b.get("shownumber") == 1 and close(h, 48)):
                err(f"live.dial {who}: 48-px dial needs showname 1, shownumber 1, h 48")
        if cls.startswith("live.") and b.get("parameter_enable") and b.get("presentation"):
            f = b.get("jspainterfile")
            if not f or not f.startswith("tg_paint_") or not (DEVICE / f).is_file():
                err(f"{who}: no existing tg_paint_*.js jspainterfile")

    # ---- info texts ----
    for k, b in enumerate(order):
        who = str(b.get("varname") or b["maxclass"])
        vo = (b.get("saved_attribute_attributes") or {}).get("valueof")
        txt, title = str(b.get("annotation") or ""), str(b.get("annotation_name") or "")
        if re.search(r"\((?:[DGNQ]\d+|check \d+)\)", txt):
            err(f"info text of {who}: a decision ID or check number")
        if vo is not None:
            if txt != vo.get("parameter_info", "") or title != vo.get("parameter_annotation_name", ""):
                err(f"info text of {who}: annotation differs from parameter_info")
            if not txt.strip() or not title.strip():
                err(f"info text of {who}: missing")
            continue
        if not b.get("presentation"):
            continue
        cls = b["maxclass"]
        if cls in ("panel", "live.comment", "comment"):
            if txt or title:
                err(f"info text of {who}: a {cls} never shows one in Live")
            if cls == "live.comment":
                prv = order[k - 1] if k else {}
                if not (prv.get("maxclass") == "ubutton" and prv.get("varname") == who + "_tip"
                        and prv.get("presentation_rect") == b.get("presentation_rect")):
                    err(f"label {who}: no hover zone {who}_tip at its rect right before it")
            continue
        if not txt.strip() or not title.strip():
            err(f"info text of {who}: missing")
        if cls == "ubutton" and b.get("hilite", 1) != 0:
            err(f"hover zone {who}: hilite must be 0")

    # ---- face ----
    for var, rect in PANELS.items():
        b = boxes.get(var_id.get(var, ""))
        if b is None or b["maxclass"] != "panel" or not rect_eq(b.get("presentation_rect"), rect):
            err(f"panel {var}: missing or not at {rect}")
    first_other = min(k for k, b in enumerate(order) if b["maxclass"] != "panel")
    for k, b in enumerate(order):
        if b["maxclass"] == "panel" and (k > first_other or not b.get("background")):
            err(f"panel {b.get('varname')}: not in the background layer, first in the box order")
    disp_id: dict[str, str] = {}
    for var, (fname, rect, nout) in DISPLAYS.items():
        b = boxes.get(var_id.get(var, ""))
        if b is None or b["maxclass"] != "v8ui" or b.get("filename") != fname:
            err(f"display {var}: no v8ui {fname}")
            continue
        disp_id[var] = b["id"]
        if not rect_eq(b.get("presentation_rect"), rect) or b.get("numoutlets") != nout:
            err(f"display {var}: rect {b.get('presentation_rect')} / {b.get('numoutlets')} outlets")
        if not (DEVICE / fname).is_file():
            err(f"display {var}: {fname} missing")
        src = (DEVICE / "js" / "src" / fname.replace(".js", ".ts"))
        if src.is_file():
            m = re.search(r"^outlets = (\d+);", src.read_text(), re.M)
            if not m or int(m.group(1)) != nout:
                err(f"display {var}: {src.name} declares {m.group(1) if m else '?'} outlets, the box has {nout}")
    meters = [b for b in order if b["maxclass"] == "live.meter~"]
    if len(meters) != 2:
        err(f"{len(meters)} live.meter~ (want 2)")
    for m in meters:
        x, y, w, h = m.get("presentation_rect", [0, 0, 0, 0])
        mx, my, mw, mh = METER_AREA
        if not (x >= mx and x + w <= mx + mw and close(y, my) and close(h, mh)):
            err(f"meter {m.get('varname')} outside {METER_AREA}")
    comments = [b for b in order if b["maxclass"] == "live.comment" and b.get("presentation")]
    for name, rect in LABELS.items():
        if not [b for b in comments if rect_eq(b.get("presentation_rect"), rect)
                and (b.get("text") == name or (name == "factor" and str(b.get("text", "")).startswith("×")))]:
            err(f"label {name!r}: no live.comment at {rect}")
    if len(comments) != len(LABELS):
        err(f"{len(comments)} labels on the face, want {len(LABELS)}")
    pres = [b for b in order if b.get("presentation") and b.get("presentation_rect")]
    panels = [b for b in pres if b["maxclass"] == "panel"]

    def inside(a, o) -> bool:
        return a[0] >= o[0] - 0.01 and a[1] >= o[1] - 0.01 and a[0] + a[2] <= o[0] + o[2] + 0.01 and \
            a[1] + a[3] <= o[1] + o[3] + 0.01
    for b in pres:
        rc = b["presentation_rect"]
        who = b.get("varname", b["maxclass"])
        if any(float(v) != int(v) for v in rc):
            err(f"{who}: rect {rc} not in whole pixels")
        if not inside(rc, [0, 0, WIDTH, HEIGHT]):
            err(f"{who} outside the device: {rc}")
        if b["maxclass"] != "panel" and not any(inside(rc, o["presentation_rect"]) for o in panels):
            err(f"{who} lies in no panel: {rc}")
    idx = {b["id"]: k for k, b in enumerate(order)}

    def visible(b: dict, ch: int) -> bool:
        m = re.fullmatch(r"v_(fm|fr|ar|bd)_\d", str(b.get("varname", "")))
        if m:
            return ["fm", "fr", "ar", "bd"].index(m.group(1)) == ch
        return not b.get("hidden")

    def allowed(a: dict, c: dict) -> bool:
        cl = {a["maxclass"], c["maxclass"]}
        if cl == {"ubutton", "live.comment"}:
            z, lb = (a, c) if a["maxclass"] == "ubutton" else (c, a)
            if z.get("varname") == str(lb.get("varname")) + "_tip" and idx[z["id"]] == idx[lb["id"]] - 1:
                return True
        if cl <= {"ubutton", "live.comment"}:
            ay, ah, cy, ch_ = a["presentation_rect"][1], a["presentation_rect"][3], c["presentation_rect"][1], \
                c["presentation_rect"][3]
            return min(ay + ah, cy + ch_) - max(ay, cy) <= 1.01
        return False
    overlaps: set[tuple[str, str]] = set()
    for ch in range(4):
        vis = [b for b in pres if b["maxclass"] != "panel" and visible(b, ch)]
        for a, c in itertools.combinations(vis, 2):
            ax, ay, aw, ah = a["presentation_rect"]
            bx, by, bw, bh = c["presentation_rect"]
            if ax < bx + bw - 0.5 and bx < ax + aw - 0.5 and ay < by + bh - 0.5 and by < ay + ah - 0.5 and not allowed(a, c):
                overlaps.add(tuple(sorted((str(a.get("varname", a["maxclass"])), str(c.get("varname", c["maxclass"]))))))
    for a, c in sorted(overlaps):
        err(f"overlap: {a} / {c}")
    for b in order:
        m = re.fullmatch(r"v_(fm|fr|ar|bd)_\d", str(b.get("varname", "")))
        if m and bool(b.get("hidden")) != (m.group(1) != "fm"):
            err(f"{b['varname']}: saved hidden state does not match Edit Channel's default (Ratio)")
    tp = by_text("thispatcher")
    csel = next_by(var_id.get("edit_channel", ""), 0, "sel 0 1 2 3")
    if len(tp) != 1 or not csel:
        err("Edit Channel -> sel 0 1 2 3 -> thispatcher missing")
    else:
        for ch, key in enumerate(("fm", "fr", "ar", "bd")):
            msgs = [d for d, _ in dests(csel, ch) if boxes[d]["maxclass"] == "message"]
            want = {f"script {'show' if kk == key else 'hide'} v_{kk}_{k}" for kk in ("fm", "fr", "ar", "bd")
                    for k in range(1, NV + 1)}
            got = set(s.strip() for s in text(msgs[0]).split(",")) if msgs else set()
            if got != want or not feeds(msgs[0], 0, tp[0], 0):
                err(f"Edit Channel {ch}: show / hide message wrong or not wired")

    # ---- engine ----
    gtext = "gen~ @gen tg_c @tgstate ---tgstate @tgscope ---tgscope"
    gens = by_text(gtext)
    src = (DEVICE / "gen" / "tg_c.genexpr").read_text()
    gparams = set(re.findall(r"\bParam\s+(\w+)\s*\(", src))
    gen = gens[0] if len(gens) == 1 else ""
    if not gen:
        err(f"no single '{gtext}' box")
    elif boxes[gen]["numinlets"] != 4 or boxes[gen]["numoutlets"] != 4:
        err("gen~ box: want 4 inlets, 4 outlets")
    for t in ("buffer~ ---tgstate @samps 56 1", "buffer~ ---tgscope @samps 2048 2"):
        if len(by_text(t)) != 1:
            err(f"no single '{t}'")
    if not re.search(r"poke\(tgstate, \w+, 48 \+ v, 0\)", src):
        err("gen/tg_c.genexpr no longer writes the envelopes at frames 48 - 55 (the buffer~ size assumes it)")
    driven: dict[str, list[str]] = {}
    if gen:
        for s, _ in ins_of.get((gen, 0), []):
            t = text(s)
            if t.startswith("prepend "):
                name = t.split()[1]
                driven.setdefault(name, []).append(s)
                if name not in gparams:
                    err(f"prepend {name} -> gen~: no such Param in gen/tg_c.genexpr")
        for prm in sorted(gparams - set(driven) - UNDRIVEN):
            err(f"gen~ Param {prm} is not driven by the shell")
        for prm in sorted(UNDRIVEN & set(driven)):
            err(f"gen~ Param {prm} is driven, but tg C keeps it at the engine's default")
        for name, (_c, _s, _t, _r, _i, _v, _rect, g) in EXPECT.items():
            if not g or name not in params:
                continue
            pid = params[name]["id"]
            ok = False
            for s in driven.get(g, []):
                if feeds(pid, 0, s, 0):
                    ok = g not in SCALED
                for m, _ in dests(pid, 0):
                    if text(m) == f"* {SCALED.get(g)}" and feeds(m, 0, s, 0):
                        ok = True
            if not ok:
                err(f"parameter {name}: not wired to 'prepend {g}' (scale {SCALED.get(g, 1)})")
        for g, srcs in driven.items():
            for s in srcs:
                for disp, names in TO_DISPLAY.items():
                    if g in names and disp in disp_id and not feeds(s, 0, disp_id[disp], 0):
                        err(f"prepend {g}: not wired to the {disp} display")
        ph, ps = by_text("plugphasor~"), by_text("plugsync~")
        if len(ph) != 1 or not feeds(ph[0], 0, gen, 0):
            err("plugphasor~ -> gen~ inlet 0 missing")
        if len(ps) != 1 or boxes[ps[0]]["numoutlets"] != 9:
            err("no single plugsync~ with 9 outlets")
        else:
            for o, i in ((6, 1), (0, 2), (5, 3)):
                if not any(text(s) == "sig~" and feeds(s, 0, gen, i) for s, _ in dests(ps[0], o)):
                    err(f"plugsync~ outlet {o} -> sig~ -> gen~ inlet {i} missing")
        for i in (1, 2, 3):
            if len(ins_of.get((gen, i), [])) != 1:
                err(f"gen~ inlet {i}: want exactly the sig~")
        po = by_text("plugout~")
        if len(po) != 1 or not (feeds(gen, 0, po[0], 0) and feeds(gen, 1, po[0], 1)):
            err("gen~ outs 1 / 2 -> plugout~ missing")
        for m, o in zip(meters, (0, 1)):
            if not feeds(gen, o, m["id"], 0):
                err(f"meter {m.get('varname')}: not fed by gen~ out {o + 1}")
        for o in (2, 3):
            if dests(gen, o):
                err(f"gen~ out {o + 1} is a test tap and stays unconnected")

        # ---- MIDI ----
        ni, al = by_text("notein"), by_text("v8 tg_c_alloc.js")
        if by_text("poly 8 1"):
            err("poly 8 1 is back: it hands out nodes in rotation (Live test round 4); the allocator replaces it")
        if len(ni) != 1 or len(al) != 1:
            err("no single notein / v8 tg_c_alloc.js")
        else:
            av = al[0]
            if boxes[av]["numinlets"] != 1 or boxes[av]["numoutlets"] != 1:
                err("v8 tg_c_alloc.js: want 1 inlet, 1 outlet (js/src/tg_c_alloc.ts)")
            pk = next_by(ni[0], 0, "pack i i")
            if not pk or not feeds(ni[0], 0, pk, 0) or not feeds(ni[0], 1, pk, 1) or not feeds(pk, 0, av, 0):
                err("notein pitch -> pack i i left, velocity -> right, pack -> v8 tg_c_alloc.js missing")
            rt = next_by(av, 0, "route 1 2 3 4 5 6 7 8")
            if not rt:
                err("v8 tg_c_alloc.js -> route 1 2 3 4 5 6 7 8 missing")
            else:
                for k in range(NV):
                    tl = next_by(rt, k, "t l l")
                    ok = False
                    if tl:
                        un = next_by(tl, 1, "unpack i i")
                        ug = next_by(tl, 0, "unpack i i")
                        pn = next_by(un, 0, f"prepend nt{k + 1}") if un else None
                        dv = next_by(ug, 1, "/ 127.") if ug else None
                        pg = next_by(dv, 0, f"prepend gt{k + 1}") if dv else None
                        ok = bool(pn and pg) and all(feeds(x, 0, gen, 0) and feeds(x, 0, disp_id.get("notes", ""), 0)
                                                     and feeds(x, 0, disp_id.get("scope", ""), 0) for x in (pn, pg))
                    if not ok:
                        err(f"MIDI node {k + 1}: route -> t l l -> (right) pitch -> prepend nt{k + 1}, (left) velocity "
                            f"-> / 127. -> prepend gt{k + 1}, each into gen~, notes and scope - missing")
            mode = var_id.get("mode", "")
            tb = next_by(mode, 0, "t b")
            if not tb or not any(boxes[m]["maxclass"] == "message" and text(m) == "flush" and feeds(m, 0, av, 0)
                                 for m, _ in dests(tb, 0)):
                err("Mode -> t b -> flush -> v8 tg_c_alloc.js missing (a mode change must release every node)")
        src_ts = DEVICE / "js" / "src" / "tg_c_alloc.ts"
        if not src_ts.is_file() or not re.search(r"^function flush\(", src_ts.read_text(), re.M) \
                or not re.search(r"^function list\(", src_ts.read_text(), re.M):
            err("js/src/tg_c_alloc.ts: no top-level list / flush handlers")
        bi = by_text("bendin")
        chain = bi and next_by(bi[0], 0, "- 64")
        chain = chain and next_by(chain, 0, "* 0.03125")
        chain = chain and next_by(chain, 0, "prepend bend")
        if not chain or not feeds(chain, 0, gen, 0):
            err("bendin -> - 64 -> * 0.03125 -> prepend bend -> gen~ missing")
        cl = by_text("ctlin 1")
        chain = cl and next_by(cl[0], 0, "/ 127.")
        chain = chain and next_by(chain, 0, "prepend modw")
        if not chain or not feeds(chain, 0, gen, 0):
            err("ctlin 1 -> / 127. -> prepend modw -> gen~ missing")

        # ---- init chain ----
        td = by_text("live.thisdevice")
        if len(td) != 1:
            err("no single live.thisdevice")
        else:
            tbb = next_by(td[0], 0, "t b b")
            banged = {d for d, _ in dests(tbb, 0)} if tbb else set()
            for d in banged:
                if boxes[d]["maxclass"] == "live.text":
                    err(f"init chain bangs the live.text {boxes[d].get('varname')} (would toggle it)")
            for name, (cls, *_rest) in EXPECT.items():
                if cls != "live.text" and name in params and params[name]["id"] not in banged:
                    err(f"init chain does not bang {name}")
            bv = by_text("buffers ---tgstate")
            bs = by_text("buffers ---tgstate ---tgscope")
            if not (tbb and len(bv) == 1 and len(bs) == 1 and feeds(tbb, 1, bv[0], 0) and feeds(tbb, 1, bs[0], 0)
                    and feeds(bv[0], 0, disp_id.get("voices", ""), 0) and feeds(bv[0], 0, disp_id.get("notes", ""), 0)
                    and feeds(bs[0], 0, disp_id.get("scope", ""), 0)):
                err("buffers messages (t b b right -> voices, notes / scope) missing")

    # ---- displays ----
    if len(disp_id) == 3 and gen:
        v, sc = disp_id["voices"], disp_id["scope"]
        if not feeds(v, 0, gen, 0):
            err("voices outlet 0 -> gen~ missing")
        tr = next_by(v, 1, "route " + " ".join(TWINS))
        if not tr:
            err("voices outlet 1 -> route fm1 … bd8 missing")
        else:
            for i, name in enumerate(TWINS):
                if not feeds(tr, i, var_id.get(f"v_{name[:2]}_{name[2:]}", ""), 0):
                    err(f"route outlet {i} -> twin {name} missing")
        if not feeds(v, 2, sc, 0) or not feeds(sc, 2, v, 0):
            err("hover / select between voices and scope missing")
        fx = next_by(v, 3, "route flash xy")
        fac = [b for b in comments if str(b.get("text", "")).startswith("×")]
        if not fx or not fac or not any(text(d) == "prepend set" and feeds(d, 0, fac[0]["id"], 0) for d, _ in dests(fx, 1)):
            err("voices outlet 3 -> route flash xy -> prepend set -> factor comment missing")
        mr = next_by(sc, 0, "route macx macy")
        if not mr or not feeds(mr, 0, var_id.get("macx", ""), 0) or not feeds(mr, 1, var_id.get("macy", ""), 0):
            err("scope -> route macx macy -> dials missing")
        vr = next_by(sc, 1, "route view")
        if not vr or not feeds(vr, 0, var_id.get("display_view", ""), 0):
            err("scope -> route view -> Display View missing")
        for var, name, disp in (("edit_channel", "channel", v), ("edit_mode", "editmode", v), ("display_view", "view", sc)):
            if not any(text(d) == f"prepend {name}" and feeds(d, 0, disp, 0) for d, _ in dests(var_id.get(var, ""), 0)):
                err(f"{var} -> prepend {name} -> display missing")

    # ---- Push banks ----
    pb = (pat.get("parameters") or {}).get("parameterbanks") or {}
    names = [pb[str(i)].get("name") for i in range(len(pb)) if str(i) in pb]
    if names != BANK_NAMES:
        err(f"Push banks {names}, want {BANK_NAMES}")
    for i in range(len(pb)):
        bk = pb.get(str(i), {})
        if len(bk.get("name", "")) > 11:
            err(f"bank name {bk.get('name')!r} longer than 11 characters")
        for x in bk.get("parameters", []) + bk.get("buttons", []):
            if x != "-" and x not in params:
                err(f"bank {bk.get('name')}: unknown parameter {x}")

    # ---- device project ----
    need = runtime_files(pat["boxes"])
    code = ((pat.get("project") or {}).get("contents") or {}).get("code") or {}
    for f in need:
        kind = "gendsp" if f.endswith(".gendsp") else "javascript"
        if (code.get(f) or {}).get("kind") != kind:
            err(f"project: {f} not listed as {kind}")
        if not (DEVICE / f).is_file():
            err(f"runtime file {f} missing")
    if set(need) != RUNTIME:
        err(f"runtime files {sorted(need)}, want {sorted(RUNTIME)}")
    for f in sorted(set(code) - set(need)):
        err(f"project lists {f}, which no box loads")
    if by_text("adc~") or by_text("dac~") or by_text("ezdac~") or by_text("loadbang"):
        err("adc~ / dac~ / ezdac~ / loadbang in a device")

    n_auto = sum(1 for b in params.values() if not b["saved_attribute_attributes"]["valueof"].get("parameter_invisible"))
    print(f"check_shell_c: {amxd.name}: {len(order)} boxes, {len(lines)} cords, {len(params)} parameters "
          f"({n_auto} automatable), {len(gparams)} gen~ Params ({len(UNDRIVEN)} kept at A's defaults), "
          f"{len(pb)} Push banks, {len(need)} runtime files")
    for e in errors:
        print("FAIL", e)
    print("check_shell_c: OK" if not errors else f"check_shell_c: {len(errors)} problems")
    return 1 if errors else 0


def main(argv: list[str]) -> int:
    files = [Path(a) for a in argv] or [DEVICE / "tg C.amxd"]
    missing = [f for f in files if not f.is_file()]
    if missing and not argv:
        print("check_shell_c: no tg C.amxd yet (bootstrap_shell_c.py writes it)")
        return 0
    return max(check(f) for f in files)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
