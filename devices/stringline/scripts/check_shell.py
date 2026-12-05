#!/usr/bin/env python3
"""Structural checks of the shell `Stringline.amxd` without Max, against docs/build-notes.md. The expectations below are
written out here, not imported from the generator.

Checked: device type and size; every parameter (class, names, type, range or items, default, unit, modulation, rect,
painter, gen~ Param) and that its default equals the gen~ Param's; that Line, Scale, Steps and Grid list what the script
lists; info texts in all four places; the face and what lies in front of it; gen~, its buffers (sizes against the
sources), tempo, MIDI, Live's scale, the stored line; the load order; Push banks; the project list and that every file
exists.

Usage: python3 devices/stringline/scripts/check_shell.py [AMXD ...]   (default: devices/stringline/Stringline.amxd)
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

WIDTH, HEIGHT = 720.0, 169.0
F, I, E = 0, 1, 2
N, X = "live.numbox", "live.text"
LINES = ["Main Line", "Express", "Freight", "One Loop", "Call", "Shuttles", "Sunday", "Rush", "Signal"]
SCALES = ["Live", "Major", "Minor", "Dorian", "Mixolydian", "Lydian", "Phrygian", "Locrian", "Whole Tone", "Minor Blues",
          "Minor Pentatonic", "Major Pentatonic", "Harmonic Minor", "Melodic Minor", "Hirajoshi", "In-Sen", "Iwato", "Kumoi",
          "Pelog Selisir", "Chromatic"]
ROOTS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
HOLDS = ["Off", "Next", "1", "2", "3", "4", "5", "6", "7", "8", "All"]

# Long Name (= Short Name): class, scripting name, type, range or items, default, unit style, rect, gen~ Param, scale
EXPECT = {
    "Steps": (N, "steps", E, ["16", "32", "64"], 2, 1, [668, 68, 22, 16], None, 1),
    "Grid": (N, "grid", E, ["1/8", "1/16", "1/32"], 1, 1, [692, 68, 24, 16], None, 1),
    "One Voice": (X, "voice", I, (0, 1), 0, 0, [604, 84, 112, 16], None, 1),
    "Hold For": (N, "hlen", I, (0, 32), 0, 9, [604, 100, 112, 16], None, 1),
    "Tone": (N, "tone", F, (0, 100), 50, 5, [604, 116, 112, 16], "tone", 0.01),
    "Strike": (N, "strike", F, (0, 100), 40, 5, [604, 132, 112, 16], "strikep", 0.01),
    "Decay": (N, "decay", F, (0.12, 6), 1.4, 9, [604, 148, 112, 16], "decay", 1),
    "Hold": (N, "hold", E, HOLDS, 0, 1, None, "hold", 1),
    "Line": (N, "line", E, LINES, 0, 1, None, None, 1),
    "Scale": (N, "scale", E, SCALES, 3, 1, None, None, 1),
    "Root": (N, "root", E, ROOTS, 2, 1, None, None, 1),
}
PAINTER = "stringline_paint_row.js"
TO_BOXES = ["line", "steps", "grid", "voice", "hlen", "tone", "strike", "decay", "scale", "root"]
BANKS = [("Main", ["Hold", "Hold For", "Tone", "Strike", "Decay", "Line", "Scale", "Root"], ["One Voice"]),
         ("Time", ["Steps", "Grid", "Hold", "Hold For", "Line"], ["One Voice"])]
# the values a fresh device starts with must be the first factory line's (js/src/scenes_model.ts)
FIRST = {"Scale": "Dorian", "Root": "D"}
GEN = "gen~ @gen stringline @slplan ---slplan @slpages ---slpages @slhead ---slhead"
SIZES = {"slplan": 1056, "slpages": 5632, "slhead": 144}
FACE_INFO = "Trains on one track. A train that stands at a station sounds. Put the mouse on something to read what it does."
FILES = {"stringline.gendsp", "stringline_face.js", PAINTER}


def close(a, b) -> bool:
    return a is not None and b is not None and abs(float(a) - float(b)) < 1e-6


def rect_eq(a, b) -> bool:
    return bool(a) and len(a) == 4 and all(close(x, y) for x, y in zip(a, b))


def strings(src: str, name: str) -> list[str]:
    """The string items of a `const NAME = [...]` or the keys of a `const NAME = {...}` in a TypeScript source."""
    m = re.search(rf"\bconst {name}\b[^=]*=\s*([\[{{])(.*?)\n?[\]}}](?: as const)?;", src, re.S)
    if not m:
        return []
    if m[1] == "[":
        return re.findall(r'"([^"]+)"', m[2])
    return [a or b for a, b in re.findall(r'(?:"([^"]+)"|\b([A-Za-z]+)):\s*\[', m[2])]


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
    if set(params) != set(EXPECT) | {"State"}:
        err(f"parameters differ: {sorted(set(params) ^ (set(EXPECT) | {'State'}))}")
    gsrc = (DEVICE / "gen" / "stringline.genexpr").read_text()
    gparams = {m[0]: (float(m[1]), float(m[2]), float(m[3])) for m in re.findall(
        r"\bParam\s+(\w+)\(([-\d.]+),\s*min\s*=\s*([-\d.]+),\s*max\s*=\s*([-\d.]+)\)", gsrc)}
    for n, (cls, vn, ptype, rng, init, unit, rect, gen_p, scale) in EXPECT.items():
        b = params.get(n)
        if b is None:
            continue
        vo = b["saved_attribute_attributes"]["valueof"]
        for what, got, want in (("class", b["maxclass"], cls), ("scripting name", b.get("varname"), vn),
                                ("Short Name", vo.get("parameter_shortname"), n),
                                ("type", vo.get("parameter_type"), ptype),
                                ("unit style", vo.get("parameter_unitstyle"), unit),
                                ("visibility", vo.get("parameter_invisible"), None),
                                ("modulation mode", vo.get("parameter_modmode"), 2 if ptype == F else 4),
                                ("initial enable", vo.get("parameter_initial_enable"), 1),
                                ("painter", b.get("jspainterfile"), PAINTER if rect else None),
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
        if rect is None:
            if b.get("presentation"):
                err(f"{n}: belongs in the patching view only")
        elif not rect_eq(b.get("presentation_rect"), rect) or b.get("presentation") != 1:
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
    for n, key, want in (("Decay", "parameter_exponent", 3), ("Decay", "parameter_units", "%.2f s"),
                         ("Hold For", "parameter_units", "%d steps"), ("One Voice", "parameter_enum", ["Off", "On"])):
        if n in params and params[n]["saved_attribute_attributes"]["valueof"].get(key) != want:
            err(f"{n}: {key}, want {want!r}")
    st = params.get("State")
    if st is not None:
        vo = st["saved_attribute_attributes"]["valueof"]
        soa = st.get("saved_object_attributes") or {}
        if st.get("text") != "dict ---slstate" or vo.get("parameter_type") != 3 or vo.get("parameter_invisible") != 1 \
                or soa.get("parameter_enable") != 1 or soa.get("embed") != 0:
            err("State: want dict ---slstate, a Blob parameter, Stored Only, embed 0")

    for n, want in FIRST.items():
        vo = (params.get(n, {}).get("saved_attribute_attributes") or {}).get("valueof") or {}
        if (vo.get("parameter_enum") or [None])[int((vo.get("parameter_initial") or [0])[0])] != want:
            err(f"{n}: the default must be {want}, so that the first sound is Main Line as it was made")

    # ---- the lists in the script are the lists of the parameters ----
    ts = {p.name: p.read_text() for p in (DEVICE / "js" / "src").glob("*.ts")}
    for name, file, want in (("LINES", "scenes_model.ts", LINES), ("SCALE_NAMES", "music_model.ts", SCALES[1:])):
        got = strings(ts.get(file, ""), name) or (strings(ts.get(file, ""), "SCALES") if name == "SCALE_NAMES" else [])
        if got != want:
            err(f"{file} {name}: {got}, the parameter has {want}")
    for name, const, want in (("LOOP_STEPS", "core_model.ts", [16, 32, 64]), ("GRIDS", "core_model.ts", [0.5, 0.25, 0.125])):
        m = re.search(rf"\bconst {name}\b[^=]*=\s*\[([^\]]*)\]", ts.get(const, ""))
        if not m or [float(x) for x in m[1].split(",") if x.strip()] != [float(x) for x in want]:
            err(f"{const} {name}: {m[1] if m else None}, want {want}")

    # ---- info texts, box details ----
    for b in order:
        who = str(b.get("varname") or b["maxclass"])
        vo = (b.get("saved_attribute_attributes") or {}).get("valueof")
        if b["maxclass"] == "live.text" and (b.get("mode", 1), b.get("outputmode")) != (1, 1):
            err(f"{who}: a switch needs mode 1 and outputmode 1 (mouse-up)")
        if b["maxclass"] == "live.text" and [b.get("automation"), b.get("automationon")] != vo.get("parameter_enum"):
            err(f"{who}: automation labels differ from its items")
        if b["maxclass"].startswith("live.") or b["maxclass"] == "v8ui" or vo:
            t, title = str(b.get("annotation") or ""), str(b.get("annotation_name") or "")
            if not t.strip() or not title.strip():
                err(f"{who}: no info text")
            if vo and (t, title) != (vo.get("parameter_info"), vo.get("parameter_annotation_name")):
                err(f"{who}: the four info texts are not in step")
            if re.search(r"\b(?:S|SL-)\d+\b|decision", t):
                err(f"{who}: a decision number in a user-facing text")

    # ---- face: the native boxes lie in front of the v8ui ----
    face = var.get("face", "")
    fb = boxes.get(face, {})
    if fb.get("maxclass") != "v8ui" or fb.get("filename") != "stringline_face.js" or fb.get("border") != 0 or \
            (fb.get("numinlets"), fb.get("numoutlets")) != (1, 3) or not rect_eq(fb.get("presentation_rect"), [0, 0, 720, 169]):
        err("face: want v8ui stringline_face.js at 0 0 720 169, border 0, 1 inlet, 3 outlets")
    # the script writes hover texts into this box at run time; a save in the Max editor must not keep one
    if (fb.get("annotation_name"), fb.get("annotation")) != ("Stringline", FACE_INFO):
        err(f"face: info text is {fb.get('annotation_name')!r} / {fb.get('annotation')!r}, want the fixed one")
    if FACE_INFO not in ts.get("stringline_face.ts", ""):
        err("stringline_face.ts: its own info text differs from the box's")
    pres = [b for b in order if b.get("presentation")]
    if [b.get("varname") for b in pres] != [e[1] for e in EXPECT.values() if e[6]] + ["face"]:
        err(f"on the face, front to back: {[b.get('varname') for b in pres]}")
    for a, c in itertools.combinations([b for b in pres if b["id"] != face], 2):
        ax, ay, aw, ah = a["presentation_rect"]
        bx, by, bw, bh = c["presentation_rect"]
        if ax < bx + bw and bx < ax + aw and ay < by + bh and by < ay + ah:
            err(f"{a.get('varname')} overlaps {c.get('varname')}")

    # ---- engine ----
    gen = one(GEN)
    texts = [str(b.get("text", "")) for b in order]
    if gen and (boxes[gen]["numinlets"], boxes[gen]["numoutlets"]) != (4, 4):
        err("gen~: want 4 inlets and 4 outlets")
    nin = max(int(x) for x in re.findall(r"\bin(\d+)\b", gsrc))
    nout = max(int(x) for x in re.findall(r"\bout(\d+)\s*=", gsrc))
    if (nin, nout) != (4, 4):
        err(f"the engine has {nin} inlets and {nout} outlets, the shell 4 and 4")
    table = ts.get("table_model.ts", "")
    for name, n in SIZES.items():
        t = f"buffer~ ---{name} @samps {n} 1"
        if one(t) and gen and texts.index(t) > texts.index(GEN):
            err(f"{t} must come before gen~ in the box order")
        if not re.search(rf"^Buffer {name}\b", gsrc, re.M):
            err(f"the engine has no Buffer {name}")
    val: dict[str, int] = {}
    for k, expr in re.findall(r"^(?:export )?const ([A-Z_]+) = ([A-Z_0-9+* ]+);", ts.get("plan_model.ts", "") + table, re.M):
        try:
            val[k] = eval(expr, {}, val)  # numbers and products of the constants above it
        except NameError:
            pass
    for k, name in (("PLAN_SIZE", "slplan"), ("PAGES_SIZE", "slpages"), ("HEAD_SIZE", "slhead")):
        if val and val.get(k) != SIZES[name]:
            err(f"table_model.ts {k} = {val.get(k)}, the buffer~ has {SIZES[name]}")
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
        m = re.match(r"prepend (\w+)", text(s))
        if m:
            driven.setdefault(m[1], []).append(s)
    if set(driven) | {"holdkey"} != set(gparams):
        err(f"gen~ Params {sorted(gparams)}, driven {sorted(driven)} and holdkey (by the face)")
    for n, e in EXPECT.items():
        pid, g, scale = var.get(e[1], ""), e[7], e[8]
        if g:
            src = pid if scale == 1 else next_(pid, 0, f"* {scale}")
            if not feeds(next_(src, 0, f"prepend {g}"), 0, gen):
                err(f"{n}: not wired to 'prepend {g}' -> gen~ (x {scale})")
        if (not g or e[1] in TO_BOXES) and not feeds(next_(pid, 0, f"prepend param {e[1]}"), 0, face):
            err(f"{n}: not wired to 'prepend param {e[1]}' -> face")
    if outs.get((face, 0)) != [(gen, 0)]:
        err("face outlet 0 -> gen~ (holdkey), and nowhere else")
    rt = one("route " + " ".join(TO_BOXES))
    if outs.get((face, 1)) != [(rt, 0)]:
        err("face outlet 1 -> route -> boxes missing")
    for k, v in enumerate(TO_BOXES):
        if outs.get((rt, k)) != [(var.get(v), 0)]:
            err(f"route outlet {k} -> {v} missing")
    dct = var.get("slstate", "")
    if outs.get((face, 2)) != [(dct, 0)] or not feeds(dct, 0, face):
        err("face outlet 2 -> dict ---slstate -> face missing")

    # ---- MIDI, Live's scale ----
    ni, pk = one("notein"), one("pack 0 0")
    if not (feeds(ni, 0, pk, 0) and feeds(ni, 1, pk, 1) and feeds(next_(pk, 0, "prepend note"), 0, face)):
        err("notein -> pack 0 0 -> prepend note -> face missing")
    path, pm = one("live.path"), one("path live_set")
    tbl = next_(path, 0, "t b l")
    if not feeds(pm, 0, path):
        err("path live_set -> live.path missing")
    for prop, name in (("scale_intervals", "livescale"), ("root_note", "liveroot")):
        pr = next_(tbl, 0, f"property {prop}")
        ob = next_(pr, 0, "live.observer")
        if not (ob and feeds(tbl, 1, ob, 1) and feeds(next_(ob, 0, f"prepend {name}"), 0, face)):
            err(f"live.observer {prop} -> prepend {name} -> face missing")

    # ---- load order: buffers (outlet 4, first), values (3), the stored line (2), ready (1), Live's scale (0) ----
    td = one("live.thisdevice")
    init = next_(td, 0, "t b b b b b")
    if len(outs.get((td, 0), [])) != 1 or not init:
        err("live.thisdevice -> t b b b b b missing")
    bm, sm, rdy = one("buffers ---slplan ---slpages ---slhead"), one("stored ---slstate"), one("ready")
    for o, m in ((4, bm), (2, sm), (1, rdy), (0, pm)):
        if outs.get((init, o)) != [(m, 0)] or not (m == pm or feeds(m, 0, face)):
            err(f"load: outlet {o} of t b b b b b -> {text(m)!r} missing")
    ov = one("outputvalue")
    want = {var[e[1]] for e in EXPECT.values() if e[0] != X and e[1] in var} | {ov}
    got = {d for d, _ in outs.get((init, 3), [])}
    if got != want:
        err(f"load: banged controls differ: {sorted(str(boxes[i].get('varname') or text(i)) for i in got ^ want)}")
    if {d for d, _ in outs.get((ov, 0), [])} != {var.get("voice")}:
        err("load: outputvalue must go to the switch One Voice (a bang would toggle it)")

    # ---- Push, project, files ----
    one("live.banks")
    pbanks = (pat.get("parameters") or {}).get("parameterbanks") or {}
    got_banks = [(b["name"], [x for x in b["parameters"] if x != "-"], [x for x in b["buttons"] if x != "-"])
                 for _, b in sorted(pbanks.items(), key=lambda t: int(t[0]))]
    if got_banks != BANKS:
        err(f"Push banks differ: {got_banks}")
    if {n for _, e, b in got_banks for n in e + b} != set(EXPECT):
        err("Push banks: not exactly the automatable parameters")
    reg = {v[0] for k, v in (pat.get("parameters") or {}).items() if k.startswith("obj-")}
    if reg != set(params):
        err(f"patcher.parameters differs from the boxes: {sorted(reg ^ set(params))}")
    files = set(runtime_files([{"box": b} for b in order]))
    code = ((pat.get("project") or {}).get("contents") or {}).get("code") or {}
    if files != FILES or set(code) != FILES:
        err(f"runtime files: used {sorted(files)}, project {sorted(code)}, want {sorted(FILES)}")
    for f in FILES:
        kind = "gendsp" if f.endswith(".gendsp") else "javascript"
        if code.get(f) != {"kind": kind, "local": 1}:
            err(f"project entry of {f}: {code.get(f)}")
        if not (DEVICE / f).is_file():
            err(f"{f} missing in the device folder")

    print(f"check_shell {amxd.name}: " + (f"{len(errors)} problem(s)" if errors else
                                          f"ok ({len(EXPECT)} automatable parameters and the stored line)"))
    for e in errors:
        print("  -", e)
    return 1 if errors else 0


def main(argv: list[str]) -> int:
    return max(check(f) for f in ([Path(a) for a in argv] or [DEVICE / "Stringline.amxd"]))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
