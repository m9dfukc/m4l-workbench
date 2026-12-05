#!/usr/bin/env python3
"""Bootstrap of Corral's shell: `corral.amxd`, a MIDI effect. Nothing here is drawn by hand: the script writes the whole patch
(docs/build-notes.md B1 .. B12).

Starts from Live's own template (Max MIDI Effect.amxd) and builds
- the clock: metro / transport, locked to Live's song position in steps of 10 ticks (Riffle's clock, B1);
- the player: reads the score from a buffer~ at the song position and plays it (patch objects only, so that it runs at high
  priority); a pulse that came late plays the sub-steps it missed; every layer and voice has its own slot that ends its own
  note (B2 .. B4);
- MIDI in: notes are taken, never passed on; everything else passes (B10);
- the face (one v8ui) with the parameters' live.* boxes in front of it, see-through, and the overlay that closes the settings
  (B7, B8); the stored-only settings and the stored pattern; Push banks, info texts;
- the device project that lists every runtime file.

The patch writer, the clock and the voice slot are copied from devices/riffle/scripts/bootstrap_shell.py (nothing is imported
from another device). The parameters come from js/src/device_model.ts, read through scripts/params.ts.

The unfrozen .amxd is the source of truth once the user edits it in Max: the script refuses to overwrite it unless --force is
given, and --force discards every edit made in Max since.

Usage: python3 devices/corral/scripts/bootstrap_shell.py [--template PATH] [--outdir DIR] [--force]
"""

from __future__ import annotations

import argparse
import json
import struct
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent
ROOT = DEVICE.parent.parent
TEMPLATE = Path("/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Misc/Max Devices/Max MIDI Effect.amxd")
FILE = "corral.amxd"
WIDTH = 716

FONT, FS = "Ableton Sans Medium", 9.5
U_INT, U_PCT = 0, 5
MOD_BIPOLAR, MOD_ABSOLUTE = 2, 4
T_FLOAT, T_INT, T_ENUM, T_BLOB = 0, 1, 2, 3
STORED_ONLY, HIDDEN = 1, 2
OUTS = {"live.text": ["", ""], "live.numbox": ["", "float"], "live.menu": ["", "", "float"]}
NEVER = 1000000000
SCORE = "---crscore"
FRAMES, CHANNELS = 32 + 2 * 65536, 9  # js/src/table_model.ts FRAMES, CH
LAYERS = 5  # table_model.ts MAX_LAYERS
PAINTER = "corral_paint_glass.js"

FACE_INFO = ("Click notes on the Tonnetz to fence them in: the loop is the ring of chords around them, and each step moves one voice. "
             "Drag a fenced note to move its loop. The lanes below show when each voice plays; drag a note there for its time.")
TEXT = ("A MIDI sequencer on the Tonnetz. Fence in a few notes: the loop is the chain of chords around them, and each step moves "
        "exactly one of three voices by a small step of Live's scale. Put it on an empty MIDI track before a synth; notes that "
        "come in steer it.")
SHUT_INFO = ("The settings are open. A click here closes them and does nothing else.")


def r(x: float, y: float, w: float, h: float) -> list[float]:
    return [float(x), float(y), float(w), float(h)]


def row_y(k: int) -> float:
    return 4.0 + 16 * k


# ---- parameters -------------------------------------------------------------------------------------------------------
def load_params() -> list[dict]:
    out = subprocess.run(["node", str(HERE / "params.ts")], capture_output=True, text=True, check=True, cwd=ROOT)
    return json.loads(out.stdout)


def valueof(d: dict) -> dict:
    """the live.* parameter of one entry of device_model.ts PARAMS"""
    kind = d["kind"]
    ptype = {"enum": T_ENUM, "int": T_INT, "onoff": T_INT, "float": T_FLOAT}[kind]
    v: dict = {"parameter_longname": d["long"], "parameter_shortname": d["short"], "parameter_type": ptype, "parameter_initial_enable": 1,
               "parameter_initial": [d["init"]], "parameter_unitstyle": U_PCT if d.get("unit") == "%" else U_INT,
               "parameter_modmode": MOD_BIPOLAR if ptype == T_FLOAT else MOD_ABSOLUTE, "parameter_linknames": 0}
    if kind == "enum":
        v["parameter_enum"] = d["labels"]
        v["parameter_mmax"] = len(d["labels"]) - 1
    elif kind == "onoff":
        # 0 / 1 as a whole number with the names Off / On: an enum cannot be modulated by Live's LFO (automata t2)
        v["parameter_mmin"], v["parameter_mmax"], v["parameter_enum"] = 0, 1, ["Off", "On"]
    else:
        v["parameter_mmin"], v["parameter_mmax"] = d["lo"], d["hi"]
    if d["where"] == "stored":
        v["parameter_invisible"] = STORED_ONLY
    v["parameter_info"] = d["info"]
    v["parameter_annotation_name"] = d["long"]
    return v


def voice_y(v: int) -> float:
    """High's lane is row 7, Mid 8, Low 9 (js/src/grid_model.ts LANE0)"""
    return row_y(9 - v)


# Where each parameter's box lies on the face: over the cell that sheet_model.ts (layout A) draws for it. Rows are 15-px boxes
# on the 16-px pitch (style guide Q13). Hold lets the clicks through: the face decides what a click holds (B8).
TOGGLE = {"mode": 1, "outputmode": 0}
FACE_BOXES: dict[str, tuple[str, list[float], dict]] = {
    "play": ("live.text", r(600, row_y(3), 48, 15), TOGGLE),
    "one": ("live.text", r(664, row_y(3), 48, 15), TOGGLE),
    "hold": ("live.numbox", r(600, row_y(4), 112, 15), {"ignoreclick": 1}),
    "speed": ("live.numbox", r(600, row_y(5), 112, 15), {}),
    "swing": ("live.numbox", r(408, row_y(1), 76, 15), {"hidden": 1}),
    "turn": ("live.text", r(408, row_y(2), 76, 15), {"hidden": 1, **TOGGLE}),
}
for _v, _n in enumerate(("Low", "Mid", "High")):
    _y = voice_y(_v)
    FACE_BOXES["v" + _n] = ("live.text", r(600, _y, 20, 15), TOGGLE)
    FACE_BOXES["o" + _n] = ("live.numbox", r(620, _y, 24, 15), {})
    FACE_BOXES["p" + _n] = ("live.numbox", r(648, _y, 28, 15), {})
    FACE_BOXES["l" + _n] = ("live.numbox", r(680, _y, 32, 15), {})
SHEET_BOXES = ["swing", "turn"]  # shown while the settings are open
SHUT_RECT = r(588, 0, 128, 169)  # the overlay over the column while the settings are open (U26; the face handles the paper)

BANKS = [("Corral", ["Play", "Hold", "Speed", "Swing", "Turn", "One Voice"], []),
         ("Rates", ["Low Rate", "Mid Rate", "High Rate", "Low Length", "Mid Length", "High Length"], []),
         ("Voices", ["Low Voice", "Mid Voice", "High Voice", "Low Octave", "Mid Octave", "High Octave"], [])]

# ---- patch writer -------------------------------------------------------------------------------------------------------
class Patch:
    """boxes and cords of one patcher; x and y are only for the eye"""

    def __init__(self) -> None:
        self.boxes: list[dict] = []
        self.lines: list[dict] = []
        self.n = 0
        self.x, self.y = 40.0, 40.0

    def at(self, x: float, y: float) -> "Patch":
        self.x, self.y = float(x), float(y)
        return self

    def add(self, box: dict) -> str:
        self.n += 1
        box = {"id": f"obj-{self.n}", **box}
        self.boxes.append({"box": box})
        return box["id"]

    def obj(self, text: str, nin: int, outs: list[str], **extra) -> str:
        w = extra.pop("w", max(40.0, 6.6 * len(text) + 10))
        oid = self.add({"maxclass": "newobj", "text": text, "numinlets": nin, "numoutlets": len(outs), "outlettype": outs,
                        "patching_rect": [self.x, self.y, w, 22.0], **extra})
        self.y += 30
        return oid

    def msg(self, text: str) -> str:
        oid = self.add({"maxclass": "message", "text": text, "numinlets": 2, "numoutlets": 1, "outlettype": [""],
                        "patching_rect": [self.x, self.y, max(40.0, 6.6 * len(text) + 10), 22.0]})
        self.y += 30
        return oid

    def note(self, text: str, w: float = 300, h: float = 36) -> None:
        self.add({"maxclass": "comment", "text": text, "numinlets": 1, "numoutlets": 0, "patching_rect": [self.x, self.y, w, h],
                  "linecount": 2})
        self.y += h + 6

    def wire(self, src: str, o: int, dst: str, i: int) -> None:
        self.lines.append({"patchline": {"source": [src, o], "destination": [dst, i]}})

    def chain(self, *steps) -> str:
        """chain(a, b, c): outlet 0 of each into inlet 0 of the next; a step may be (id, outlet) or (id, outlet, inlet)"""
        prev, po = None, 0
        for s in steps:
            t = s if isinstance(s, tuple) else (s, 0)
            oid, o = t[0], t[1]
            i = t[2] if len(t) > 2 else 0
            if prev is not None:
                self.wire(prev, po, oid, i)
            prev, po = oid, o
        return prev

    # shorthands
    def t(self, spec: str) -> str:
        kinds = {"b": "bang", "i": "int", "l": ""}
        return self.obj("t " + spec, 1, [kinds[k] for k in spec.split()])

    def expr(self, text: str, n: int) -> str:
        return self.obj("expr " + text, n, [""])

    def iff(self, text: str, n: int) -> str:
        return self.obj("if " + text, n, [""])

    def sel(self, *args) -> str:
        return self.obj("sel " + " ".join(map(str, args)), len(args) + 1, ["bang"] * len(args) + [""])

    def route(self, *args) -> str:
        return self.obj("route " + " ".join(map(str, args)), len(args) + 1, [""] * (len(args) + 1))

    def int_(self, v: int = 0) -> str:
        return self.obj(f"i {v}", 2, ["int"])

    def change(self, init: int = 0) -> str:
        return self.obj(f"change {init}" if init else "change", 1, ["", "int", "int"])

    def prepend(self, word: str) -> str:
        return self.obj("prepend " + word, 1, [""])

    def op(self, text: str, kind: str = "int") -> str:
        return self.obj(text, 2, [kind])

    def peek(self, name: str, ch: int) -> str:
        return self.obj(f"peek~ {name} {ch}", 3, ["float"])


class Sub(Patch):
    """an embedded subpatcher; inlets and outlets are numbered by their x position, as Max does"""

    def __init__(self, inlets: list[str], outlets: list[str]) -> None:
        super().__init__()
        self.ins = [self.add({"maxclass": "inlet", "index": i + 1, "comment": c, "numinlets": 0, "numoutlets": 1, "outlettype": [""],
                              "patching_rect": [40.0 + 150 * i, 20.0, 30.0, 30.0]}) for i, c in enumerate(inlets)]
        self.outs = [self.add({"maxclass": "outlet", "index": i + 1, "comment": c, "numinlets": 1, "numoutlets": 0,
                               "patching_rect": [40.0 + 150 * i, 1400.0, 30.0, 30.0]}) for i, c in enumerate(outlets)]
        self.y = 80.0

    def out(self, src: str, o: int, k: int) -> None:
        self.wire(src, o, self.outs[k], 0)

    def box(self, parent: Patch, name: str, **extra) -> str:
        pat = {"fileversion": 1, "appversion": {"major": 9, "minor": 1, "revision": 5, "architecture": "x64", "modernui": 1},
               "classnamespace": "box", "rect": [100.0, 100.0, 1100.0, 700.0], "boxes": self.boxes, "lines": self.lines}
        oid = parent.add({"maxclass": "newobj", "text": "p " + name, "numinlets": len(self.ins), "numoutlets": len(self.outs),
                          "outlettype": [""] * len(self.outs), "patching_rect": [parent.x, parent.y, 40.0 + 60 * max(len(self.ins), 1), 22.0],
                          "patcher": pat, **extra})
        parent.y += 30
        return oid



def clock_sub() -> Sub:
    """1 / 0 in -> song position in ticks (multiples of 10, every value once), and a bang at stop or when switched off"""
    s = Sub(["1 = run"], ["song position in ticks", "stop"])
    s.at(40, 80).note("Ableton's own clock: a quantized metro asks the transport. The tiny delay lets the MIDI notes of the same moment "
                      "arrive first.", 420)
    on = s.t("i i i")  # the gate first, then the end of the notes, then the metro in the slow queue
    s.wire(s.ins[0], 0, on, 0)
    dl = s.obj("deferlow", 1, [""])
    metro = s.obj("metro @interval 10 ticks @quantize 10 ticks", 2, ["bang"])
    delay = s.obj("delay 0.00001", 2, ["bang"])
    tr = s.obj("transport", 2, ["int", "int", "float", "float", "float", "", "int", "float", ""])
    div, rnd, mul = s.obj("/ 10.", 2, ["float"]), s.obj("round", 2, [""]), s.op("* 10")
    open_ = s.obj("gate", 2, [""])  # closed as soon as the device is off: the metro stops later, in the slow queue
    ch = s.change(-999999)
    s.chain((on, 0), dl, metro, delay, (tr, 7), div, rnd, mul)
    s.wire(on, 2, open_, 0)
    s.wire(mul, 0, open_, 1)
    s.wire(open_, 0, ch, 0)
    s.out(ch, 0, 0)
    s.at(500, 80)
    ps = s.obj("plugsync~", 1, ["int", "int", "int", "float", "list", "float", "float", "int", "int"])
    c2, s0 = s.change(), s.sel(0, 1)
    s.chain(ps, c2, s0)
    off = s.sel(0, 1)
    s.wire(on, 1, off, 0)
    tt = s.t("b b b")
    s.wire(s0, 0, tt, 0)
    s.wire(off, 0, tt, 0)
    m = s.msg("set -999999")
    s.wire(tt, 2, m, 0)
    s.wire(m, 0, ch, 0)
    s.out(tt, 1, 1)
    # once more a moment later: a pulse that was on its way has started its note by then
    late = s.obj("delay 30", 2, ["bang"])
    cancel = s.msg("stop")
    s.wire(tt, 0, late, 0)
    for q in (s0, off):
        s.wire(q, 1, cancel, 0)
    s.wire(cancel, 0, late, 0)
    lt = s.t("b b")
    s.wire(late, 0, lt, 0)
    s.wire(lt, 1, m, 0)
    s.out(lt, 0, 1)
    return s



def voice_sub() -> Sub:
    """one voice: it holds one note at most and ends it itself"""
    s = Sub(["note: pitch, velocity, off", "song position", "this pitch comes", "flush"], ["pitch", "velocity", "1 = sounds"])
    lt = s.at(40, 80).t("l b")
    s.wire(s.ins[0], 0, lt, 0)
    un = s.obj("unpack 0 0 0", 1, ["int"] * 3)
    s.wire(lt, 0, un, 0)
    pt = s.t("i i b")
    s.wire(un, 0, pt, 0)
    fl = s.at(40, 240).obj("flush", 2, ["int", "int"])
    due = s.at(240, 80).op(f">= {NEVER}")
    same = s.at(440, 80).op("== -1")
    s1, s2 = s.at(240, 120).sel(1), s.at(440, 120).sel(1)
    s.chain(s.ins[1], due, s1)
    s.chain(s.ins[2], same, s2)
    end = s.at(240, 180).t("b b b b")
    for src, o in ((s1, 0), (s2, 0), (lt, 1), (s.ins[3], 0)):
        s.wire(src, o, end, 0)
    never, none, quiet, on = s.at(340, 220).msg(str(NEVER)), s.msg("-1"), s.msg("0"), s.msg("1")
    s.wire(end, 3, fl, 0)
    s.wire(end, 2, never, 0)
    s.wire(end, 1, none, 0)
    s.wire(end, 0, quiet, 0)
    s.wire(never, 0, due, 1)
    s.wire(none, 0, same, 1)
    s.wire(un, 2, due, 1)
    s.wire(un, 1, fl, 1)
    s.wire(pt, 1, same, 1)
    s.wire(pt, 0, fl, 0)
    s.wire(pt, 2, on, 0)
    s.out(fl, 0, 0)
    s.out(fl, 1, 1)
    s.out(quiet, 0, 2)
    s.out(on, 0, 2)
    return s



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



def v8ui(p: Patch, script: str, var: str, rect: list[float], title: str, info: str, outs: int) -> str:
    return p.add(annotate({"maxclass": "v8ui", "filename": script, "embed": 0, "border": 0, "numinlets": 1, "numoutlets": outs,
                           "outlettype": [""] * outs, "parameter_enable": 0, "patching_rect": [rect[0] + 40, rect[1] + 1700, rect[2], rect[3]],
                           "presentation": 1, "presentation_rect": list(rect), "varname": var,
                           "textfile": {"filename": script, "flags": 0, "embed": 0, "autowatch": 1}}, title, info))


def v8(p: Patch, script: str, outs: int) -> str:
    return p.obj(f"v8 {script}", 1, [""] * outs, saved_object_attributes={"embed": 0, "parameter_enable": 0},
                 textfile={"filename": script, "flags": 0, "embed": 0, "autowatch": 1})



def finish(pat: dict, p: Patch, width: float, title: str, text: str, params: dict, banks) -> dict:
    params["parameterbanks"] = {str(i): {"index": i, "name": n, "parameters": e + ["-"] * (8 - len(e)), "buttons": b + ["-"] * (8 - len(b))}
                                for i, (n, e, b) in enumerate(banks)}
    params["inherited_shortname"] = 1
    new = dict(pat)
    new.update({"boxes": p.boxes, "lines": p.lines, "openinpresentation": 1, "devicewidth": float(width), "rect": [60.0, 80.0, 1440.0, 900.0],
                "title": title, "description": text, "default_fontname": FONT, "default_fontsize": FS, "dependency_cache": [],
                "parameters": params})
    new["project"] = with_runtime_files(new.get("project") or {}, p.boxes)
    return {"patcher": new}


# ---- files --------------------------------------------------------------------------------------------------------------------
def runtime_files(boxes: list[dict]) -> list[str]:
    files: set[str] = set()
    for b in boxes:
        x = b["box"]
        t = str(x.get("text", ""))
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
    contents["code"] = {f: {"kind": "javascript", "local": 1} for f in runtime_files(boxes)}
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




# ---- the player ---------------------------------------------------------------------------------------------------------------
def player_sub() -> Sub:
    """song position (ticks, every multiple of 10 once) -> the notes of the score that start there (B3, B4).
    A pulse that comes up to 60 ticks after the last one plays every sub-step in between; a jump (backwards, or further) ends
    every note first and plays only where it landed. Each layer l and voice v has its slot 3 l + v."""
    s = Sub(["song position in ticks", "stop"], ["note: slot, pitch, velocity, off", "song position for the note ends", "this pitch comes",
                                                  "flush"])
    pos = s.at(40, 80).t("i i i i")  # right to left: the jump, the note ends, the sub-steps, then remember this position
    s.wire(s.ins[0], 0, pos, 0)
    JUMP = "(($i1 - $i2 <= 0) || ($i1 - $i2 > 60))"
    COUNT = f"({JUMP} + (1 - {JUMP}) * (($i1 - $i2) / 10))"
    jump = s.at(700, 80).expr(JUMP, 2)
    js = s.sel(1)
    s.chain((pos, 3), jump, js)
    s.out(js, 0, 3)  # a jump ends every note first
    s.out(pos, 2, 1)
    # the sub-steps to play: k = t / 10 - count + 1 .. t / 10
    pt = s.at(40, 140).t("i i")
    s.wire(pos, 1, pt, 0)
    base = s.expr(f"$i1 / 10 - {COUNT}", 2)
    count = s.expr(COUNT, 2)
    uzi = s.obj("uzi 1", 2, ["bang", "bang", "int"])
    kx = s.expr("$i1 + $i2", 2)
    s.wire(pt, 1, base, 0)
    s.wire(base, 0, kx, 1)
    s.chain((pt, 0), count, (uzi, 2), kx)
    for e in (jump, base, count):
        s.wire(pos, 0, e, 1)  # last: the position played, for the next pulse
    # stop: every note ends, and the next position counts as a jump
    st = s.at(980, 80).t("b b")
    s.wire(s.ins[1], 0, st, 0)
    s.out(st, 1, 3)
    far = s.msg("-999999")
    s.wire(st, 0, far, 0)
    for e in (jump, base, count):
        s.wire(far, 0, e, 1)

    # ---- one sub-step k: the bank, its layers, their voices
    kt = s.at(40, 260).t("b i")  # k into every cold inlet first, then the reading
    s.wire(kx, 0, kt, 0)
    zero = s.msg("0")
    s.wire(kt, 0, zero, 0)
    bank = s.peek(SCORE, 1)
    head = s.expr("$i1 * 8", 1)
    ht = s.t("i i")
    s.chain(zero, bank, head, ht)
    nl = s.peek(SCORE, 1)
    s.wire(ht, 1, nl, 0)
    lt = s.t(" ".join(["i"] * LAYERS))
    s.wire(ht, 0, lt, 0)
    for l in range(LAYERS):
        x0 = 40 + 1300 * l
        s.at(x0, 340)
        hl = s.op(f"+ {1 + l}")
        s.wire(lt, l, hl, 0)
        ht2 = s.t("i i")
        s.wire(hl, 0, ht2, 0)
        size, first = s.peek(SCORE, 1), s.peek(SCORE, 2)
        frame = s.expr(f"($i4 > {l}) * ($i1 > 0) * ($i3 + $i2 % ($i1 + ($i1 <= 0))) - (1 - ($i4 > {l}) * ($i1 > 0))", 4)
        s.wire(ht2, 1, first, 0)
        s.wire(first, 0, frame, 2)
        s.wire(ht2, 0, size, 0)
        s.wire(size, 0, frame, 0)
        s.wire(kt, 1, frame, 1)
        s.wire(nl, 0, frame, 3)
        some = s.iff("$i1 >= 0 then $i1", 1)
        ft = s.t("i i i")
        s.chain(frame, some, ft)
        for v in range(3):
            slot = 3 * l + v
            s.at(x0 + 420 * v, 600)
            vt = s.t("i i i")
            s.wire(ft, v, vt, 0)
            p_len, p_pitch, p_vel = s.peek(SCORE, 7 + v), s.peek(SCORE, 4 + v), s.peek(SCORE, 1 + v)
            len_i, pitch_i = s.int_(), s.int_()
            s.wire(vt, 2, p_len, 0)
            s.wire(p_len, 0, len_i, 1)
            s.wire(vt, 1, p_pitch, 0)
            s.wire(p_pitch, 0, pitch_i, 1)
            s.wire(vt, 0, p_vel, 0)
            loud = s.iff("$i1 > 0 then $i1", 1)
            vv = s.t("b b i")  # right to left: the velocity, the end, then the pitch, which sends the note
            s.chain(p_vel, loud, vv)
            pk = s.obj("pack 0 0 0", 3, [""])
            s.wire(vv, 2, pk, 1)
            off = s.expr("$i1 + $i2 * 10", 2)
            s.wire(kt, 1, off, 1)
            s.chain((vv, 1), len_i, off)
            s.wire(off, 0, pk, 2)
            ptt = s.t("i i")
            s.chain((vv, 0), pitch_i, ptt)
            s.out(ptt, 1, 2)  # every slot hears the pitch first: the same pitch in another slot ends there
            s.wire(ptt, 0, pk, 0)
            pre = s.prepend(str(slot))
            s.wire(pk, 0, pre, 0)
            s.out(pre, 0, 0)
    return s


def voices(p: Patch, player: str, gate_in: str) -> str:
    """the 15 slots behind the player, one noteout. Returns the bang that ends every note."""
    rt = p.route(*range(3 * LAYERS))
    p.wire(player, 0, gate_in, 1)
    p.wire(gate_in, 0, rt, 0)
    flush = p.t("b")
    x0, y0 = p.x, p.y
    out = p.at(x0, y0 + 200).obj("noteout", 3, [])
    for i in range(3 * LAYERS):
        v = voice_sub().box(p.at(x0 + 120 * i, y0 + 60), f"slot{i}")
        p.wire(rt, i, v, 0)
        p.wire(player, 1, v, 1)
        p.wire(player, 2, v, 2)
        p.wire(flush, 0, v, 3)
        p.wire(v, 0, out, 0)
        p.wire(v, 1, out, 1)
    p.wire(player, 3, flush, 0)
    p.at(x0, y0 + 260)
    return flush


# ---- the boxes ----------------------------------------------------------------------------------------------------------------
def add_param(p: Patch, d: dict, k: int) -> str:
    """one live.* box: on the face over its cell (see-through), or off the face (stored only)"""
    vo = valueof(d)
    if d["id"] in FACE_BOXES:
        cls, rect, extra = FACE_BOXES[d["id"]]
    else:
        cls, rect, extra = "live.numbox", None, {}
    patching = [rect[0] + 40, rect[1] + 1700, rect[2], rect[3]] if rect else [900.0 + 90 * (k % 6), 1900.0 + 30 * (k // 6), 80.0, 15.0]
    box = {"maxclass": cls, "varname": d["id"], "fontname": FONT, "fontsize": FS, "numinlets": 1, "numoutlets": len(OUTS[cls]),
           "outlettype": OUTS[cls], "parameter_enable": 1, "patching_rect": patching, "jspainterfile": PAINTER, **extra,
           "saved_attribute_attributes": {"valueof": vo}}
    if rect:
        box["presentation"], box["presentation_rect"] = 1, list(rect)
    if cls == "live.text":
        labels = vo["parameter_enum"]
        box["text"], box["texton"] = labels[0], labels[1]
    return p.add(annotate(box))


def build(template: dict, params: list[dict]) -> dict:
    p = Patch()
    # box order is z-order, front to back: the overlay, the settings' boxes, the face's boxes, then the face itself
    shut = p.add(annotate({"maxclass": "ubutton", "varname": "shut", "handoff": "", "hilite": 0, "hidden": 1, "numinlets": 1, "numoutlets": 4,
                           "outlettype": ["bang", "bang", "", "int"], "parameter_enable": 0,
                           "patching_rect": [SHUT_RECT[0] + 40, SHUT_RECT[1] + 1700, SHUT_RECT[2], SHUT_RECT[3]], "presentation": 1,
                           "presentation_rect": list(SHUT_RECT)}, "Settings", SHUT_INFO))
    order = SHEET_BOXES + [d["id"] for d in params if d["id"] in FACE_BOXES and d["id"] not in SHEET_BOXES]
    order += [d["id"] for d in params if d["id"] not in FACE_BOXES]
    by = {d["id"]: d for d in params}
    ids = {pid: add_param(p, by[pid], k) for k, pid in enumerate(order)}
    face = v8ui(p, "corral_face.js", "face", r(0, 0, WIDTH, 169), "Corral", FACE_INFO, 1)

    p.at(40, 40).note("SCORE. corral_main.js writes it ahead of time; the player reads it on time (docs/build-notes.md B3).", 420, 22)
    p.obj(f"buffer~ {SCORE} @samps {FRAMES} {CHANNELS}", 1, ["float", "bang"])
    main = v8(p, "corral_main.js", 3)
    bmsg = p.msg(f"buffers {SCORE} ---crstate")
    p.wire(bmsg, 0, main, 0)
    tdict = p.add(annotate({
        "maxclass": "newobj", "text": "dict ---crstate", "numinlets": 2, "numoutlets": 5, "outlettype": ["dictionary", "", "", "", ""],
        "patching_rect": [300.0, 160.0, 110.0, 22.0], "varname": "crstate",
        "saved_object_attributes": {"embed": 0, "legacy": 1, "parameter_enable": 1, "parameter_mappable": 0},
        "saved_attribute_attributes": {"valueof": {
            "parameter_longname": "Pattern", "parameter_shortname": "Pattern", "parameter_type": T_BLOB, "parameter_invisible": STORED_ONLY,
            "parameter_initial_enable": 0, "parameter_modmode": 0,
            "parameter_info": "The loops: their fenced notes, start chords, moves, mutes and step functions, saved with the Set.",
            "parameter_annotation_name": "Pattern"}}}))
    p.wire(main, 2, tdict, 0)
    p.wire(tdict, 0, main, 0)
    p.wire(main, 0, face, 0)

    # ---- the device is on
    p.at(620, 40)
    thisdev = p.obj("live.thisdevice", 1, ["bang", "int", "int"])
    init = p.t("b b b b b")
    p.wire(thisdev, 0, init, 0)
    getstate = p.msg("getstate")
    ison = p.int_(1)  # on, unless Live says otherwise (Riffle R27)
    p.wire(thisdev, 1, ison, 0)

    # ---- player
    p.at(40, 300).note("PLAYER. Only patch objects: high priority, locked to Live's song position (B2).", 420, 22)
    clock = clock_sub().box(p, "clock")
    player = player_sub().box(p, "player", varname="player")
    p.wire(clock, 0, player, 0)
    p.wire(clock, 1, player, 1)
    con = p.change(-1)
    p.wire(ison, 0, con, 0)
    p.wire(con, 0, clock, 0)
    tgate = p.obj("gate", 2, [""])
    otrack = p.at(400, 420).op("> 0")
    p.wire(ids["out"], 0, otrack, 0)
    ott = p.t("i i")  # Out = Ports: the gate closes first, then the notes end
    p.wire(otrack, 0, ott, 0)
    p.wire(ott, 1, tgate, 0)
    flush = voices(p.at(40, 480), player, tgate)
    mute = p.at(560, 420).sel(0)
    p.wire(ott, 0, mute, 0)
    p.wire(mute, 0, flush, 0)
    fb = p.obj("freebang", 1, ["bang"])
    p.wire(fb, 0, flush, 0)

    # ---- MIDI: notes steer Corral and never pass; everything else passes (B10)
    p.at(1200, 40).note("MIDI. Notes are taken (Keys: a later stage); pitch bend, pressure and controllers pass.", 420)
    midiin = p.obj("midiin", 1, ["int"])
    parse = p.obj("midiparse @hires 2", 1, ["", "", "", "int", "int", "", "int", ""])
    fmt = p.at(1500, 130).obj("midiformat @hires 2", 7, ["int", ""])
    mout = p.obj("midiout", 2, [])
    p.wire(midiin, 0, parse, 0)
    for i in range(1, 7):
        p.wire(parse, i, fmt, i)
    p.wire(fmt, 0, mout, 0)

    # ---- the song position for the face
    p.at(700, 1330)
    qm = p.obj("qmetro 33", 2, ["bang"])
    tr = p.obj("transport", 2, ["int", "int", "float", "float", "float", "", "int", "float", ""])
    ppos = p.obj("pack 0 0.", 2, [""])
    pre = p.prepend("pos")
    p.wire(qm, 0, tr, 0)
    p.wire(tr, 7, ppos, 1)  # the ticks first (right to left), then the state
    p.wire(tr, 6, ppos, 0)
    p.wire(ppos, 0, pre, 0)
    p.wire(pre, 0, face, 0)

    # ---- the face's hands: the settings open or close, everything else to the script
    rf = p.at(1000, 1330).route("menu")
    p.wire(face, 0, rf, 0)
    p.wire(rf, 1, main, 0)
    msel = p.sel(1, 0)
    p.wire(rf, 0, msel, 0)
    tp = p.obj("thispatcher", 1, ["", ""])
    for o, verb in ((0, "show"), (1, "hide")):
        m = p.msg(", ".join(f"script {verb} {var}" for var in ["shut"] + SHEET_BOXES))
        p.wire(msel, o, m, 0)
        p.wire(m, 0, tp, 0)
    shutm = p.msg("shut")
    p.wire(shut, 1, shutm, 0)  # on the press: the click closes the settings and does nothing else
    p.wire(shutm, 0, face, 0)

    # ---- the script moves parameters: the face's settings and Hold
    rs = p.at(1300, 800).route("set", "flush")
    p.wire(main, 1, rs, 0)
    names = [d["id"] for d in params]
    rset = p.route(*names)
    p.wire(rs, 0, rset, 0)
    for i, n in enumerate(names):
        p.wire(rset, i, ids[n], 0)
    p.wire(rs, 1, flush, 0)

    # ---- parameters -> script
    for k, d in enumerate(params):
        pre2 = p.at(40 + 130 * (k % 9), 1500 + 30 * (k // 9)).prepend("p " + d["id"])
        p.wire(ids[d["id"]], 0, pre2, 0)
        p.wire(pre2, 0, main, 0)

    # ---- load order: the buffers, every value, the script, then the clock
    p.wire(init, 4, bmsg, 0)
    ov = p.at(900, 130).msg("outputvalue")
    p.wire(init, 3, ov, 0)
    for d in params:
        if FACE_BOXES.get(d["id"], ("live.numbox",))[0] == "live.text":
            p.wire(ov, 0, ids[d["id"]], 0)
        else:
            p.wire(init, 3, ids[d["id"]], 0)
    rdy, on1 = p.msg("ready"), p.msg("1")
    p.wire(init, 2, rdy, 0)
    p.wire(rdy, 0, main, 0)
    p.wire(rdy, 0, face, 0)
    p.wire(init, 1, ison, 0)
    p.wire(init, 0, getstate, 0)
    p.wire(getstate, 0, thisdev, 0)
    p.wire(init, 1, on1, 0)
    p.wire(on1, 0, qm, 0)

    p.obj("live.banks", 1, [""])
    pp: dict = {ids[d["id"]]: [d["long"], d["short"], 0] for d in params}
    pp[tdict] = ["Pattern", "Pattern", 0]
    return finish(template["patcher"], p, WIDTH, "Corral", TEXT, pp, BANKS)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--template", type=Path, default=TEMPLATE, help="Live's Max MIDI Effect.amxd")
    ap.add_argument("--outdir", type=Path, default=DEVICE, help="output folder (default: devices/corral)")
    ap.add_argument("--force", action="store_true", help="overwrite an existing device (discards Max edits)")
    args = ap.parse_args(argv)
    if (args.outdir / FILE).exists() and not args.force:
        print(f"bootstrap_shell: {args.outdir / FILE} exists - it is the source of truth now; use --force to overwrite", file=sys.stderr)
        return 3
    head, template = read_amxd(args.template)
    if not head.startswith(b"ampf") or b"mmmm" not in head:
        print("bootstrap_shell: template is not a MIDI effect .amxd", file=sys.stderr)
        return 2
    write_amxd(args.outdir / FILE, head, build(template, load_params()))
    print(f"wrote {args.outdir / FILE}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
