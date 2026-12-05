#!/usr/bin/env python3
"""Bootstrap of the shell of Stringline, `Stringline.amxd`: an instrument (MIDI in, stereo out) on the gen~ engine
`stringline`, with the face of devices/hocket/docs/concepts/stringline.md and the parameters of docs/build-notes.md.

Starts from Live's own template (Max Instrument.amxd), keeps its patcher settings and plugout~, and builds
(box JSON after real Max-saved boxes, m4l-boxref; the pattern of devices/automata/scripts/bootstrap_shell.py):
- the face, 720 x 169: one v8ui (picture, form letters, Hold pads) and the native boxes of the text column in front of it;
- the engine: gen~ with its three buffer~s; plugphasor~ / plugsync~ into in1 .. in4 (as tg and automata);
- parameters: Hold, Tone, Strike and Decay into gen~, the others into the v8ui script;
- Hold, Line, Scale and Root have their boxes in the patching view only (automation, Push); the face sets them;
- MIDI: notein -> v8ui (chord for the stations, hold keys);
- Live's scale: live.observer -> v8ui;
- the dict parameter "State": the edited line, saved with the Set;
- the load order (live.thisdevice): buffers, then every value, then the stored line, then `ready`;
- Push banks, and the device project that lists every runtime file.

The unfrozen .amxd is the source of truth once the user edits it in Max: this script refuses to overwrite it unless
--force is given, and --force discards every edit made in Max since.

Usage: python3 devices/stringline/scripts/bootstrap_shell.py [--template PATH] [--out PATH] [--force]
"""

from __future__ import annotations

import argparse
import json
import struct
import sys
from dataclasses import dataclass, field
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent
TEMPLATE = Path("/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Misc/Max Devices/Max Instrument.amxd")
OUT_FILE = "Stringline.amxd"
TITLE = "Stringline"

WIDTH = 720.0
FONT = "Ableton Sans Medium"
FS = 9.5

# unit styles / modulation modes / types / visibility (Max refpage m4l-ref/parameters.maxref.xml)
U_INT, U_FLOAT, U_PCT, U_CUSTOM = 0, 1, 5, 9
MOD_BIPOLAR, MOD_ABSOLUTE = 2, 4
T_FLOAT, T_INT, T_ENUM, T_BLOB = 0, 1, 2, 3
STORED_ONLY = 1

OUTS = {"live.text": ["", ""], "live.numbox": ["", "float"]}

STEPS = ["16", "32", "64"]
GRIDS = ["1/8", "1/16", "1/32"]
HOLDS = ["Off", "Next", "1", "2", "3", "4", "5", "6", "7", "8", "All"]
LINES = ["Main Line", "Express", "Freight", "One Loop", "Call", "Shuttles", "Sunday", "Rush", "Signal"]
SCALES = ["Live", "Major", "Minor", "Dorian", "Mixolydian", "Lydian", "Phrygian", "Locrian", "Whole Tone", "Minor Blues",
          "Minor Pentatonic", "Major Pentatonic", "Harmonic Minor", "Melodic Minor", "Hirajoshi", "In-Sen", "Iwato", "Kumoi",
          "Pelog Selisir", "Chromatic"]
ROOTS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
OFFON = ["Off", "On"]

DEVICE_INFO = ("Trains on one track. Left to right is time, bottom to top is pitch. A train that runs is silent, a train that "
               "stands at a station sounds. Trains pass each other only at stations with two tracks, so one waits until "
               "the other is in. Press Hold while the song plays: the next train stays, the others wait, late is orange. "
               "Let go and everything heals.")
FACE_INFO = ("Trains on one track. A train that stands at a station sounds. Put the mouse on something to read what it does.")
STATE_INFO = "The edited line (trains, stations, order), saved with the Set."


@dataclass
class Ctl:
    cls: str
    var: str
    rect: list[float] | None        # None = patching view only
    vo: dict
    gen: str | None = None          # gen~ Param ("prepend <gen>")
    scale: float | None = None      # multiply before gen~
    js: str | None = None           # "param <js> <value>" to the v8ui
    extra: dict = field(default_factory=dict)


def r(x: float, y: float, w: float, h: float) -> list[float]:
    return [float(x), float(y), float(w), float(h)]


def valueof(long: str, short: str, ptype: int, info: str, *, lo: float | None = None, hi: float | None = None,
            init: float = 0, unitstyle: int = U_FLOAT, enum: list[str] | None = None, units: str | None = None,
            exponent: float | None = None, invisible: int | None = None, steps: int | None = None,
            button: str | None = None) -> dict:
    v: dict = {"parameter_longname": long, "parameter_shortname": short, "parameter_type": ptype,
               "parameter_initial_enable": 1, "parameter_initial": [init], "parameter_unitstyle": unitstyle,
               "parameter_modmode": MOD_BIPOLAR if ptype == T_FLOAT else MOD_ABSOLUTE, "parameter_linknames": 0}
    if lo is not None:
        v["parameter_mmin"] = lo
    if hi is not None:
        v["parameter_mmax"] = hi
    if enum is not None:
        v["parameter_enum"] = enum
        v["parameter_mmax"] = len(enum) - 1
    for key, val in (("parameter_units", units), ("parameter_exponent", exponent), ("parameter_steps", steps),
                     ("parameter_button_mode", button), ("parameter_invisible", invisible)):
        if val is not None:
            v[key] = val
    v["parameter_info"] = info
    v["parameter_annotation_name"] = long
    return v


def flt(long, short, lo, hi, init, info, **kw) -> dict:
    return valueof(long, short, T_FLOAT, info, lo=float(lo), hi=float(hi), init=float(init), **kw)


def num(long, short, lo, hi, init, info, **kw) -> dict:
    return valueof(long, short, T_INT, info, lo=lo, hi=hi, init=init, **{"unitstyle": U_INT, **kw})


def enm(long, short, items, init, info, **kw) -> dict:
    return valueof(long, short, T_ENUM, info, enum=items, init=init, **kw)


TOGGLE = {"mode": 1, "outputmode": 1}              # a switch acts on mouse-up (Ableton's checklist)


def onoff(long: str, short: str, info: str, **kw) -> dict:
    """0 / 1 as a whole number: an enum cannot be modulated, so Live's LFO could not be mapped to it (measured with Automata 10, Live test t2).
    The same values as in Ableton's own patch (live.toggle in "Ableton DSP Objects")."""
    return {**num(long, short, 0, 1, 0, info, **kw), "parameter_enum": OFFON}


def label(s: str) -> dict:
    return {"text": s, "texton": s}


def controls() -> list[Ctl]:
    """Every parameter box. Rows 4 .. 9 of the text column: 16 px each, x 604 .. 716."""
    top = lambda k: 4 + 16 * k  # noqa: E731
    row = lambda k: r(604, top(k), 112, 16)  # noqa: E731
    return [
        Ctl("live.numbox", "steps", r(668, top(4), 22, 16), enm(
            "Steps", "Steps", STEPS, 2, "Steps from the left edge to the right edge: one part of the form. What leaves at "
            "the right comes back at the left."), js="steps"),
        Ctl("live.numbox", "grid", r(692, top(4), 24, 16), enm(
            "Grid", "Grid", GRIDS, 1, "Length of one step. Every train arrives and leaves on this grid."), js="grid"),
        Ctl("live.text", "voice", row(5), onoff(
            "One Voice", "One Voice", "On: each note ends when the next one starts. The train still stands, but silent: its "
            "block is open there."), js="voice", extra={**TOGGLE, **label("One Voice")}),
        Ctl("live.numbox", "hlen", row(6), num(
            "Hold For", "Hold For", 0, 32, 0, "0 (the face says press): a train is held as long as you press. A number: one tap holds it "
            "for that many steps.", unitstyle=U_CUSTOM, units="%d steps"), js="hlen"),
        Ctl("live.numbox", "tone", row(7), flt(
            "Tone", "Tone", 0, 100, 50, "Brightness. Fast trains are brighter than slow ones.", unitstyle=U_PCT),
            gen="tone", scale=0.01),
        Ctl("live.numbox", "strike", row(8), flt(
            "Strike", "Strike", 0, 100, 40, "How loud the wheels strike the rail when a train arrives. A thick train strikes "
            "more often.", unitstyle=U_PCT), gen="strikep", scale=0.01),
        Ctl("live.numbox", "decay", row(9), flt(
            "Decay", "Decay", 0.12, 6, 1.4, "How fast a standing train fades away. A train that leaves stops sounding at once.",
            unitstyle=U_CUSTOM, units="%.2f s", exponent=3), gen="decay"),
        Ctl("live.numbox", "hold", None, enm(
            "Hold", "Hold", HOLDS, 0, "Stops a train. Next = the train that leaves next. The others wait for it. For automation "
            "and controllers; the pads on the face do the same."), gen="hold"),
        Ctl("live.numbox", "line", None, enm(
            "Line", "Line", LINES, 0, "The line. Another value loads that factory line. Your changes to the trains are kept for one line: the one "
            "you changed last. The menu on the face also sets the line's sound and scale."), js="line"),
        Ctl("live.numbox", "scale", None, enm(
            "Scale", "Scale", SCALES, 3, "The scale of the eight stations. Live = the scale that is set in Live."), js="scale"),
        Ctl("live.numbox", "root", None, enm(
            "Root", "Root", ROOTS, 2, "The root note of the scale. With Scale on Live it comes from Live."), js="root"),
    ]


BUFFERS = ("buffer~ ---slplan @samps 1056 1", "buffer~ ---slpages @samps 5632 1", "buffer~ ---slhead @samps 144 1")
GEN = "gen~ @gen stringline @slplan ---slplan @slpages ---slpages @slhead ---slhead"
# what the face sends to the boxes, in this order
TO_BOXES = ["line", "steps", "grid", "voice", "hlen", "tone", "strike", "decay", "scale", "root"]


def banks() -> list[tuple[str, list[str], list[str]]]:
    """Push banks: (name, encoders, buttons) by Long Name."""
    return [
        ("Main", ["Hold", "Hold For", "Tone", "Strike", "Decay", "Line", "Scale", "Root"], ["One Voice"]),
        ("Time", ["Steps", "Grid", "Hold", "Hold For", "Line"], ["One Voice"]),
    ]


class Patch:
    def __init__(self) -> None:
        self.boxes: list[dict] = []
        self.lines: list[dict] = []
        self.n = 100

    def add(self, box: dict) -> str:
        self.n += 1
        box = {"id": f"obj-{self.n}", **box}
        self.boxes.append({"box": box})
        return box["id"]

    def obj(self, text: str, x: float, y: float, nin: int, outs: list[str], w: float = 0, **extra) -> str:
        return self.add({"maxclass": "newobj", "text": text, "numinlets": nin, "numoutlets": len(outs),
                         "outlettype": outs, "patching_rect": [x, y, w or max(40.0, 7.0 * len(text)), 22.0], **extra})

    def msg(self, text: str, x: float, y: float, w: float = 0) -> str:
        return self.add({"maxclass": "message", "text": text, "numinlets": 2, "numoutlets": 1, "outlettype": [""],
                         "patching_rect": [x, y, w or max(40.0, 7.0 * len(text)), 22.0]})

    def wire(self, src: str, outlet: int, dst: str, inlet: int) -> None:
        self.lines.append({"patchline": {"source": [src, outlet], "destination": [dst, inlet]}})


def annotate(box: dict, name: str = "", text: str = "") -> dict:
    """Info title and text in all four places: Live and Max read the box, the README the valueof."""
    vo = (box.get("saved_attribute_attributes") or {}).get("valueof")
    if vo is not None:
        text = text or vo.get("parameter_info", "")
        name = name or vo.get("parameter_annotation_name") or vo["parameter_longname"]
        vo["parameter_info"], vo["parameter_annotation_name"] = text, name
    assert name and text, f"no info text for {box.get('varname', box.get('maxclass'))}"
    box["annotation"], box["annotation_name"] = text, name
    return box


def prect(rect: list[float]) -> list[float]:
    """Patching rect of a face object: the face, 600 px below the logic."""
    return [rect[0], rect[1] + 600.0, rect[2], rect[3]]


def build(template: dict) -> dict:
    pat = template["patcher"]
    plugout = next(b["box"] for b in pat["boxes"] if b["box"].get("text") == "plugout~")
    C = controls()
    p = Patch()
    ids: dict[str, str] = {}

    # ---- parameter boxes: first in the box order, so they lie in front of the v8ui ---------------------------
    for k, c in enumerate(C):
        box = {"maxclass": c.cls, "varname": c.var, "fontname": FONT, "fontsize": FS, "numinlets": 1,
               "numoutlets": len(OUTS[c.cls]), "outlettype": OUTS[c.cls], "parameter_enable": 1,
               "patching_rect": prect(c.rect) if c.rect else [900.0 + 110.0 * (k - 7), 500.0, 90.0, 15.0], **c.extra}
        if c.rect:
            box.update({"presentation": 1, "presentation_rect": c.rect, "jspainterfile": "stringline_paint_row.js"})
        box["saved_attribute_attributes"] = {"valueof": c.vo}
        if c.cls == "live.text":
            box["automation"], box["automationon"] = c.vo["parameter_enum"]
        ids[c.var] = p.add(annotate(box))

    # ---- the face -------------------------------------------------------------------------------------------
    rect = r(0, 0, 720, 169)
    face = p.add(annotate({
        "maxclass": "v8ui", "filename": "stringline_face.js", "embed": 0, "border": 0, "numinlets": 1, "numoutlets": 3,
        "outlettype": ["", "", ""], "parameter_enable": 0, "patching_rect": prect(rect), "presentation": 1,
        "presentation_rect": rect, "varname": "face",
        "textfile": {"filename": "stringline_face.js", "flags": 0, "embed": 0, "autowatch": 1}}, "Stringline", FACE_INFO))

    # ---- engine -----------------------------------------------------------------------------------------------
    p.boxes.append({"box": {**plugout, "id": "obj-plugout", "patching_rect": [40.0, 440.0, 120.0, 22.0]}})
    # the buffers come first: a gen~ that is made before them may read and write into nothing
    for i, t in enumerate(BUFFERS):
        p.obj(t, 500.0, 380.0 + 30.0 * i, 1, ["float", "bang"], w=220.0)
    gen = p.obj(GEN, 40.0, 380.0, 4, ["signal"] * 4, w=440.0)
    p.wire(gen, 0, "obj-plugout", 0)
    p.wire(gen, 1, "obj-plugout", 1)
    phasor = p.obj("plugphasor~", 40.0, 260.0, 1, ["signal", "list"], w=90.0)
    psync = p.obj("plugsync~", 160.0, 260.0, 1, ["int", "int", "int", "float", "list", "float", "float", "int", "int"],
                  w=200.0)
    p.wire(phasor, 0, gen, 0)
    for outlet, inlet, x in ((6, 1, 160.0), (0, 2, 240.0), (5, 3, 320.0)):
        s = p.obj("sig~", x, 310.0, 1, ["signal"])
        p.wire(psync, outlet, s, 0)
        p.wire(s, 0, gen, inlet)

    # ---- parameters -> gen~ and script ---------------------------------------------------------------------------
    for k, c in enumerate(C):
        x, y = 40.0 + k * 110.0, 800.0
        src = ids[c.var]
        if c.scale is not None:
            sc = p.obj(f"* {c.scale}", x, y, 2, ["float"])
            p.wire(src, 0, sc, 0)
            src = sc
        pre = p.obj(f"prepend {c.gen}" if c.gen else f"prepend param {c.js}", x, y + 28.0, 1, [""], w=105.0)
        p.wire(src, 0, pre, 0)
        p.wire(pre, 0, gen if c.gen else face, 0)
        if c.gen and c.var in TO_BOXES:  # the face knows the value too, so that it only sends what differs
            kn = p.obj(f"prepend param {c.var}", x, y + 56.0, 1, [""], w=105.0)
            p.wire(ids[c.var], 0, kn, 0)
            p.wire(kn, 0, face, 0)

    # ---- the face -> gen~, boxes, state ----------------------------------------------------------------------------
    p.wire(face, 0, gen, 0)        # holdkey <n>: pads and hold keys, straight to gen~ (no undo entries)
    rt = p.obj("route " + " ".join(TO_BOXES), 900.0, 440.0, len(TO_BOXES) + 1, [""] * (len(TO_BOXES) + 1), w=420.0)
    p.wire(face, 1, rt, 0)
    for i, var in enumerate(TO_BOXES):
        p.wire(rt, i, ids[var], 0)
    tdict = p.add(annotate({
        "maxclass": "newobj", "text": "dict ---slstate", "numinlets": 2, "numoutlets": 5,
        "outlettype": ["dictionary", "", "", "", ""], "patching_rect": [900.0, 380.0, 110.0, 22.0], "varname": "slstate",
        "saved_object_attributes": {"embed": 0, "legacy": 1, "parameter_enable": 1, "parameter_mappable": 0},
        "saved_attribute_attributes": {"valueof": {
            "parameter_longname": "State", "parameter_shortname": "State", "parameter_type": T_BLOB,
            "parameter_invisible": STORED_ONLY, "parameter_initial_enable": 0, "parameter_modmode": 0,
            "parameter_info": STATE_INFO, "parameter_annotation_name": "State"}}}))
    p.wire(face, 2, tdict, 0)      # dictionary <name>: the line after a gesture
    p.wire(tdict, 0, face, 0)      # recall, preset, undo

    # ---- MIDI ---------------------------------------------------------------------------------------------------
    notein = p.obj("notein", 500.0, 260.0, 1, ["int", "int", "int"])
    pk = p.obj("pack 0 0", 500.0, 290.0, 2, [""], w=60.0)
    pn = p.obj("prepend note", 500.0, 320.0, 1, [""], w=90.0)
    p.wire(notein, 0, pk, 0)
    p.wire(notein, 1, pk, 1)
    p.wire(pk, 0, pn, 0)
    p.wire(pn, 0, face, 0)

    # ---- load order: buffers, then every value, then the stored line, then ready ----------------------------------
    thisdev = p.obj("live.thisdevice", 700.0, 60.0, 1, ["bang", "int", "int"], w=105.0)
    init = p.obj("t b b b b b", 700.0, 90.0, 1, ["bang"] * 5, w=90.0)  # right to left
    p.wire(thisdev, 0, init, 0)
    m = p.msg("buffers ---slplan ---slpages ---slhead", 1000.0, 130.0)
    p.wire(init, 4, m, 0)
    p.wire(m, 0, face, 0)
    # A bang makes a number box send its value. A live.text would TOGGLE on a bang [measured: tg smoke test], so it gets
    # `outputvalue` ("sends the current value").
    ov = p.msg("outputvalue", 900.0, 130.0, w=80.0)
    p.wire(init, 3, ov, 0)
    for c in C:
        p.wire(ov if c.cls == "live.text" else init, 0 if c.cls == "live.text" else 3, ids[c.var], 0)
    sm = p.msg("stored ---slstate", 800.0, 130.0, w=110.0)
    p.wire(init, 2, sm, 0)
    p.wire(sm, 0, face, 0)
    rdy = p.msg("ready", 740.0, 130.0, w=50.0)
    p.wire(init, 1, rdy, 0)
    p.wire(rdy, 0, face, 0)

    # ---- Live's scale (the pattern of Ableton's own scale-aware devices) ------------------------------------------
    pm = p.msg("path live_set", 700.0, 170.0, w=90.0)
    p.wire(init, 0, pm, 0)
    path = p.obj("live.path", 700.0, 200.0, 1, ["", "", ""], w=60.0)
    p.wire(pm, 0, path, 0)
    tbl = p.obj("t b l", 700.0, 230.0, 1, ["bang", ""], w=40.0)
    p.wire(path, 0, tbl, 0)
    for i, (prop, name) in enumerate((("scale_intervals", "livescale"), ("root_note", "liveroot"))):
        x = 760.0 + 160.0 * i
        pr = p.msg(f"property {prop}", x, 230.0, w=140.0)
        ob = p.obj("live.observer", x, 260.0, 2, ["", ""], w=90.0, saved_object_attributes={"_persistence": 1})
        pre = p.obj(f"prepend {name}", x, 290.0, 1, [""], w=110.0)
        p.wire(tbl, 1, ob, 1)
        p.wire(tbl, 0, pr, 0)
        p.wire(pr, 0, ob, 0)
        p.wire(ob, 0, pre, 0)
        p.wire(pre, 0, face, 0)

    # ---- for tests, patching view only ---------------------------------------------------------------------------
    p.add({"maxclass": "comment", "text": "diag: one line in the Max console about the hand-over of notes", "numinlets": 1,
           "numoutlets": 0, "patching_rect": [110.0, 60.0, 360.0, 20.0]})
    dg = p.msg("diag", 40.0, 60.0, w=50.0)
    p.wire(dg, 0, face, 0)

    # ---- Push banks and the patcher -----------------------------------------------------------------------------
    p.obj("live.banks", 1100.0, 60.0, 1, [""], w=70.0)
    params: dict = {ids[c.var]: [c.vo["parameter_longname"], c.vo["parameter_shortname"], 0] for c in C}
    params[tdict] = ["State", "State", 0]
    params["parameterbanks"] = {
        str(i): {"index": i, "name": name, "parameters": enc + ["-"] * (8 - len(enc)),
                 "buttons": btn + ["-"] * (8 - len(btn))} for i, (name, enc, btn) in enumerate(banks())}
    params["inherited_shortname"] = 1

    new = dict(pat)
    new.update({"boxes": p.boxes, "lines": p.lines, "openinpresentation": 1, "devicewidth": WIDTH,
                "rect": [60.0, 80.0, 1440.0, 900.0], "title": TITLE, "description": DEVICE_INFO,
                "default_fontname": FONT, "default_fontsize": FS, "dependency_cache": [], "parameters": params})
    new["project"] = with_runtime_files(new.get("project") or {}, p.boxes)
    return {"patcher": new}


def runtime_files(boxes: list[dict]) -> list[str]:
    """Every file the shell loads from its folder: the .gendsp, the v8 / v8ui scripts, the painters."""
    files: set[str] = set()
    for b in boxes:
        x = b["box"]
        t = str(x.get("text", ""))
        if t.startswith("gen~ ") and "@gen " in t:
            files.add(t.split("@gen ", 1)[1].split()[0] + ".gendsp")
        if t.startswith("v8 "):
            files.add(t.split()[1])
        if x.get("maxclass") == "v8ui" and x.get("filename"):
            files.add(x["filename"])
        if x.get("jspainterfile"):
            files.add(x["jspainterfile"])
    return sorted(files)


def with_runtime_files(project: dict, boxes: list[dict]) -> dict:
    """The device project lists the runtime files, so that Freeze embeds them (max-patch.md)."""
    proj = dict(project)
    contents = dict(proj.get("contents") or {})
    contents.setdefault("patchers", {})
    contents["code"] = {f: {"kind": "gendsp" if f.endswith(".gendsp") else "javascript", "local": 1}
                        for f in runtime_files(boxes)}
    proj["contents"] = contents
    return proj


def read_amxd(path: Path) -> tuple[bytes, dict]:
    data = path.read_bytes()
    i = data.index(b"ptch")
    n = struct.unpack("<I", data[i + 4:i + 8])[0]
    return data[:i], json.loads(data[i + 8:i + 8 + n].rstrip(b"\x00").decode("utf-8"))


def write_amxd(path: Path, head: bytes, patch: dict) -> None:
    body = json.dumps(patch, indent="\t", ensure_ascii=False).encode("utf-8") + b"\n\x00"
    path.write_bytes(head + b"ptch" + struct.pack("<I", len(body)) + body)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--template", type=Path, default=TEMPLATE, help="Live's Max Instrument.amxd")
    ap.add_argument("--out", type=Path, default=DEVICE / OUT_FILE, help=f"output (default: devices/stringline/{OUT_FILE})")
    ap.add_argument("--force", action="store_true", help="overwrite an existing output (discards Max edits)")
    args = ap.parse_args(argv)
    if args.out.exists() and not args.force:
        print(f"bootstrap_shell: {args.out} exists - it is the source of truth now; use --force to overwrite",
              file=sys.stderr)
        return 3
    head, template = read_amxd(args.template)
    if not head.startswith(b"ampf") or b"iiii" not in head:
        print("bootstrap_shell: template is not an instrument .amxd", file=sys.stderr)
        return 2
    write_amxd(args.out, head, build(template))
    print(f"wrote {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
