#!/usr/bin/env python3
"""Bootstrap of the shells of Riffle: `riffle.amxd` (the main device) and `riffle-port.amxd` (the receiver). Both are MIDI
effects. Nothing here is drawn by hand: the script writes the whole patch (docs/build-notes.md R1 .. R28).

Starts from Live's own template (Max MIDI Effect.amxd) and builds
- the clock: metro / transport, locked to Live's song position in steps of 10 ticks (Ableton's own way, R1);
- the player: reads the score from a buffer~ at the song position and plays it (patch objects only, so that it runs at high
  priority); every voice ends its own note (R2 .. R5);
- the keys, the chord and the choice of line, from MIDI notes and parameters (R6, R7);
- the bus between the devices of one group (send / receive riffle-A-down, riffle-A-up, ..., R9);
- the faces (v8ui) and the live.* parameters, Push banks, info texts;
- the device project that lists every runtime file.

The unfrozen .amxd files are the source of truth once the user edits them in Max: the script refuses to overwrite them unless
--force is given, and --force discards every edit made in Max since.

Usage: python3 devices/riffle/scripts/bootstrap_shell.py [--template PATH] [--outdir DIR] [--force]
"""

from __future__ import annotations

import argparse
import json
import struct
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent
TEMPLATE = Path("/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Misc/Max Devices/Max MIDI Effect.amxd")
MAIN_FILE, PORT_FILE = "riffle.amxd", "riffle-port.amxd"

FONT, FS = "Ableton Sans Medium", 9.5
U_INT, U_PCT = 0, 5
MOD_BIPOLAR, MOD_ABSOLUTE = 2, 4
T_FLOAT, T_INT, T_ENUM, T_BLOB = 0, 1, 2, 3
STORED_ONLY, HIDDEN = 1, 2
OUTS = {"live.text": ["", ""], "live.numbox": ["", "float"], "live.menu": ["", "", "float"]}
LETTERS = "ABCDEFGH"
GRIDS = ["1/8", "1/8T", "1/16", "1/16T", "1/32"]
RINGS = ["1/4", "1/2", "1", "2", "3", "4", "6", "8", "Other", "Long"]
PLAYERS = ["Stay"] + [f"Move {i}" for i in range(1, 8)]
SCENES = ["Scene", "Start", "Interlock", "Bows", "Seven", "Trio", "Strums", "Ternary", "Octave", "Chord", "Drums"]
NEVER = 1000000000

FACE_INFO = ("One tune for many synths. Drag over the threads: up = right hand, down = left hand, flat = silence; with Shift the hands "
             "take turns. Click the top or the bottom row: one note for that hand. On the left: the tune. Click a note to make it silent. "
             "Every bar is fair: each synth has one turn before one has two. Use an empty MIDI track: notes that come in are commands.")
SIDE_INFO = ("The order of the lines and the settings. Click a letter to see its line, the short line below it for a list of lines. "
             "Drag Tune, Steps and Transpose up or down; double-click sets them back.")
PORT_INFO = ("Plays one voice of a Riffle in another track. The figure is the voice; it is inverted while its synth plays and grey "
             "while no Riffle of this group is found.")
MAIN_TEXT = ("A sequencer for several synths. You draw who plays the next note of one tune, the left or the right hand. Put Riffle on a "
             "MIDI track and a Riffle Port on the track of each synth, with the same group letter; or let Riffle play all voices on its "
             "own track. Use an empty track: notes that come in are commands.")
PORT_TEXT = "The receiver of Riffle: put it on a synth's MIDI track and choose the group and the voice."


def r(x: float, y: float, w: float, h: float) -> list[float]:
    return [float(x), float(y), float(w), float(h)]


def row(k: int, x: float = 600, w: float = 112) -> list[float]:
    return r(x, 4 + 16 * k, w, 16)


# ---- parameters -------------------------------------------------------------------------------------------------------
def valueof(long: str, short: str, ptype: int, info: str, *, lo=None, hi=None, init=0, unitstyle=U_INT, enum=None, invisible=None,
            steps=None, button=None, modmode=None) -> dict:
    v: dict = {"parameter_longname": long, "parameter_shortname": short, "parameter_type": ptype, "parameter_initial_enable": 1,
               "parameter_initial": [init], "parameter_unitstyle": unitstyle,
               "parameter_modmode": modmode if modmode is not None else (MOD_BIPOLAR if ptype == T_FLOAT else MOD_ABSOLUTE),
               "parameter_linknames": 0}
    if lo is not None:
        v["parameter_mmin"] = lo
    if hi is not None:
        v["parameter_mmax"] = hi
    if enum is not None:
        v["parameter_enum"] = enum
        v["parameter_mmax"] = len(enum) - 1
    for key, val in (("parameter_steps", steps), ("parameter_button_mode", button), ("parameter_invisible", invisible)):
        if val is not None:
            v[key] = val
    v["parameter_info"] = info
    v["parameter_annotation_name"] = long
    return v


def num(long, short, lo, hi, init, info, **kw):
    return valueof(long, short, T_INT, info, lo=lo, hi=hi, init=init, **kw)


def enm(long, short, items, init, info, **kw):
    return valueof(long, short, T_ENUM, info, enum=items, init=init, **kw)


def onoff(long, short, init, info, **kw):
    """0 / 1 as a whole number with the names Off / On: an enum cannot be modulated by Live's LFO (automata t2)."""
    return {**num(long, short, 0, 1, init, info, **kw), "parameter_enum": ["Off", "On"]}


def main_controls() -> list[dict]:
    """(class, scripting name, id for riffle_main, valueof, rect or None, extra)"""
    C: list[dict] = []

    def add(cls, var, pid, vo, rect=None, **extra):
        C.append({"cls": cls, "var": var, "pid": pid, "vo": vo, "rect": rect, "extra": extra})

    toggle = {"mode": 1, "outputmode": 0}
    add("live.numbox", "voices", "voices", num("Synths", "Synths", 2, 8, 5, "How many synths share the tune. In every bar, each has one "
        "turn before one has two. A silent note of the tune is a turn too, so a synth can be left out."), row(2))
    add("live.numbox", "players", "rot", enm("Players", "Players", PLAYERS, 1, "Which synth opens each bar. Stay: always the same one. "
        "Move 1: the next one in every bar, so the players change while the tune stays. A bar is always four quarter notes, also in 3/4."), row(3))
    add("live.numbox", "grid", "grid", enm("Grid", "Grid", GRIDS, 2, "Length of one step."), row(5, 676, 36))
    add("live.numbox", "ring_r", "right", enm("Ring Right Hand", "Ring R", RINGS, 8, "How long right-hand notes ring, in steps. Other: "
        "until the left hand plays. Long: until the same synth plays again."), row(7, 628, 42))
    add("live.numbox", "ring_l", "left", enm("Ring Left Hand", "Ring L", RINGS, 2, "How long left-hand notes ring, in steps. Other: until "
        "the right hand plays. Long: until the same synth plays again."), row(7, 672, 40))
    add("live.text", "one_voice", "one", onoff("One Voice", "One Voice", 1, "On: each note ends when the next one starts, so one synth "
        "sounds at a time. Off: notes may ring over each other."), row(8, 600, 56), text="One Voice", texton="One Voice", **toggle)
    add("live.text", "by_hand", "hands", onoff("By Hand", "By Hand", 0, "On: the line is silent, you play it with two keys, one for each "
        "hand. Tap = one note, hold = one note per step, both = the hands take turns. What you play becomes the line."),
        row(8, 664, 48), text="By Hand", texton="By Hand", **toggle)
    add("live.text", "key_r", "", onoff("Right Key", "Right Key", 0, "The right hand plays while this is on. Map it to a key or a pad; the "
        "MIDI note D-1 does the same."), r(4, 4, 16, 16), text="R", texton="R", ignoreclick=1, **toggle)
    add("live.text", "key_l", "", onoff("Left Key", "Left Key", 0, "The left hand plays while this is on. Map it to a key or a pad; the "
        "MIDI note C-1 does the same."), r(4, 148, 16, 16), text="L", texton="L", ignoreclick=1, **toggle)
    add("live.numbox", "out", "out", enm("Out", "Out", ["Ports", "Track", "Both"], 2, "Ports: notes go to the Riffle Port devices. Track: "
        "all notes go on through this track, for example to a Drum Rack. Both: both."), row(9, 644, 50))
    add("live.numbox", "group", "group", enm("Group", "Group", list(LETTERS), 0, "Riffle and its ports find each other by this letter. "
        "Use another letter for a second Riffle in the same Set."), row(9, 698, 14))
    # not on the face
    add("live.numbox", "line", "line", enm("Line", "Line", ["Form", "A", "B", "C", "D"], 0, "Form plays the lines in order. A to D: only "
        "this line. A clip can hold one line too, with the notes E-1, F-1, G-1 and A-1."))
    add("live.numbox", "accents", "dyn", valueof("Accents", "Accents", T_FLOAT, "Loud where the hand changes, softer inside a run, louder "
        "again for a synth that has waited long.", lo=0.0, hi=100.0, init=80.0, unitstyle=U_PCT))
    add("live.numbox", "octave", "octave", num("Octave", "Octave", -3, 3, 0, "Moves the notes that Riffle plays on its own track, in octaves. "
        "The ports have their own."))
    add("live.text", "send_cc", "cc", onoff("Send CC", "Send CC", 0, "On: before each note, CC 74 tells how many notes of this round came from "
        "the right hand, and CC 1 (the mod wheel) how long this synth has waited."), text="Send CC", texton="Send CC", **toggle)
    # lists on the face, no parameters for Live
    for i in range(4):
        add("live.menu", f"slot{i + 1}", "", enm(f"Slot {i + 1}", f"Slot {i + 1}", ["A", "B", "C", "D", "None"], 4 if i == 3 else 0,
            "Which line plays here. The line itself is kept, also when it is not in the order. None takes this place away.",
            invisible=HIDDEN), r(600 + 28 * i, 22, 28, 14))
    add("live.menu", "scene", "", enm("Scene", "Scene", SCENES, 0, "Loads a ready pattern: lines, order, tune and settings. Your own "
        "pattern is replaced.", invisible=HIDDEN), row(9, 600, 36))
    return C


def port_controls() -> list[dict]:
    return [
        {"cls": "live.numbox", "var": "voice", "pid": "voice", "rect": r(4, 4, 64, 112), "extra": {},
         "vo": num("Voice", "Voice", 1, 8, 1, "Which voice of the Riffle this track plays.")},
        {"cls": "live.numbox", "var": "group", "pid": "group", "rect": row(7, 4, 64), "extra": {},
         "vo": enm("Group", "Group", list(LETTERS), 0, "The letter of the Riffle that this port listens to.")},
        {"cls": "live.numbox", "var": "octave", "pid": "octave", "rect": row(8, 4, 64), "extra": {},
         "vo": num("Octave", "Octave", -3, 3, 0, "Moves the notes of this voice, in octaves.")},
        {"cls": "live.numbox", "var": "gate", "pid": "gate", "rect": row(9, 4, 64), "extra": {},
         "vo": valueof("Gate", "Gate", T_FLOAT, "How long the notes of this voice are, in percent of what Riffle writes.", lo=10.0, hi=200.0,
                       init=100.0, unitstyle=U_PCT)},
    ]


MAIN_BANKS = [("Riffle", ["Line", "Synths", "Players", "Grid", "Ring Right Hand", "Ring Left Hand", "Accents", "Octave"],
               ["One Voice", "By Hand", "Right Key", "Left Key"]),
              ("Setup", ["Out", "Group", "Octave", "Accents"], ["Send CC", "By Hand", "Right Key", "Left Key"])]
PORT_BANKS = [("Port", ["Voice", "Octave", "Gate", "Group"], [])]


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


# ---- the player (the same in both devices) ----------------------------------------------------------------------------------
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


def player_sub() -> Sub:
    s = Sub(["song position", "stop", "line choice", "right key", "left key", "chord (mask of pitch classes)"],
            ["note: voice, pitch, velocity, off", "played: step, keys, line choice, epoch, source", "this pitch comes", "CC 74", "CC 1",
             "flush", "song position for the note ends"])
    SC = "---rfscore"
    pos = s.at(40, 80).t("i i i i")
    s.wire(s.ins[0], 0, pos, 0)
    # ---- a jump: backwards, or more than 60 ticks ahead
    jump = s.at(700, 80).expr("($i1 - $i2 <= 0) || ($i1 - $i2 > 60)", 2)
    js = s.sel(1)
    jt = s.t("b b b")
    s.wire(pos, 3, jump, 0)
    s.wire(pos, 0, jump, 1)  # last: remember this position
    s.chain(jump, js, jt)
    s.out(jt, 2, 5)  # flush first
    forget = s.msg("set -1")
    s.wire(jt, 1, forget, 0)
    epoch = s.obj("counter 1 1000000", 5, ["int", "", "", "int"])
    s.wire(jt, 0, epoch, 0)
    # ---- stop
    st = s.at(980, 80).t("b b b")
    s.wire(s.ins[1], 0, st, 0)
    s.out(st, 2, 5)
    s.wire(st, 1, forget, 0)
    far = s.msg("-999999")
    s.wire(st, 0, far, 0)
    s.wire(far, 0, jump, 1)
    # ---- note ends
    s.out(pos, 2, 6)
    # ---- which step? the header of the chosen line
    tb = s.at(40, 140).t("i b")
    s.wire(pos, 1, tb, 0)
    zero = s.msg("0")
    bank = s.peek(SC, 1)
    has = s.op("> 0")
    open_ = s.obj("gate", 2, [""])
    head = s.op("+ 0")
    s.wire(tb, 1, zero, 0)
    s.wire(zero, 0, bank, 0)
    bt = s.t("i i")
    s.wire(bank, 0, bt, 0)
    s.wire(bt, 1, has, 0)
    s.wire(has, 0, open_, 0)
    s.wire(bt, 0, head, 0)
    ht = s.t("i i i i")
    s.wire(head, 0, ht, 0)
    p_start, p_hands, p_grid, p_len = s.peek(SC, 4), s.peek(SC, 3), s.peek(SC, 2), s.peek(SC, 1)
    for o, pk in ((3, p_start), (2, p_hands), (1, p_grid), (0, p_len)):
        s.wire(ht, o, pk, 0)
    s.wire(tb, 0, open_, 1)
    late = s.at(40, 520).iff("($i1 >= 0) && ($i1 % $i2 <= 20) then $i1", 2)
    onset = s.expr("$i1 - $i1 % $i2", 2)
    once = s.change(-1)
    ot = s.t("i i")
    kx = s.expr("$i1 / $i2", 2)
    s.chain(open_, late, onset, once, ot, kx)
    for e in (late, onset, kx):
        s.wire(p_grid, 0, e, 1)
    s.wire(forget, 0, once, 0)
    # ---- the step k
    kt = s.t("b i i i b")
    s.wire(kx, 0, kt, 0)
    # keys: what is down now, or was pressed since the last step
    s.at(420, 520)
    vt = s.t("b b")
    s.wire(kt, 4, vt, 0)
    latch, down = {}, {}
    for j, (hand, inlet) in enumerate((("R", 3), ("L", 4))):
        s.at(420 + 170 * j, 80)
        sl = s.sel(1, 0)
        s.wire(s.ins[inlet], 0, sl, 0)
        m1, m0 = s.msg("1"), s.msg("0")
        s.wire(sl, 0, m1, 0)
        s.wire(sl, 1, m0, 0)
        latch[hand], down[hand] = s.int_(), s.int_()
        s.wire(m1, 0, latch[hand], 1)
        s.wire(m1, 0, down[hand], 1)
        s.wire(m0, 0, down[hand], 1)
        s.wire(down[hand], 0, latch[hand], 1)
    var = s.at(420, 560).expr("$i1 + 2 * $i2", 2)
    s.wire(vt, 1, latch["L"], 0)
    s.wire(vt, 0, latch["R"], 0)
    s.wire(latch["L"], 0, var, 1)
    s.wire(latch["R"], 0, var, 0)
    ct = s.at(620, 520).t("b b")  # after the step: what is still down counts for the next one
    s.wire(kt, 0, ct, 0)
    s.wire(ct, 1, down["L"], 0)
    s.wire(ct, 0, down["R"], 0)
    vv = s.at(420, 600).t("i i i")
    s.wire(var, 0, vv, 0)
    hv = s.op("+ 0")
    s.wire(p_hands, 0, hv, 1)
    ov = s.at(40, 760).expr("8 + ($i1 % 64) * 4 + $i2", 2)
    s.wire(vv, 2, ov, 1)
    s.wire(vv, 1, hv, 0)
    ovt = s.t("i i i")
    s.wire(kt, 3, ov, 0)
    s.wire(ov, 0, ovt, 0)
    ovi = s.int_()
    p_ep, p_tag = s.peek(SC, 8), s.peek(SC, 7)
    pick = s.expr("(($i1 == $i2 * 8 + $i3 + 1) && ($i8 == $i9)) * $i4 + (1 - (($i1 == $i2 * 8 + $i3 + 1) && ($i8 == $i9))) * "
                  "(($i5 == 0) * ($i6 + $i2 % $i7 + 1) - 1)", 9)
    s.wire(ovt, 2, pick, 3)
    s.wire(ovt, 1, p_ep, 0)
    s.wire(ovt, 0, ovi, 1)
    s.wire(p_ep, 0, pick, 7)
    k2 = s.at(240, 760).t("b i")
    s.wire(kt, 2, k2, 0)
    s.wire(k2, 1, pick, 1)
    s.wire(k2, 0, ovi, 0)
    s.chain(ovi, p_tag, pick)
    s.wire(hv, 0, pick, 4)
    s.wire(p_start, 0, pick, 5)
    s.wire(p_len, 0, pick, 6)
    s.wire(epoch, 0, pick, 8)
    # the line choice
    st2 = s.at(40, 900).t("i i i")
    s.wire(s.ins[2], 0, st2, 0)
    s.wire(st2, 2, head, 1)
    s.wire(st2, 1, pick, 2)
    # ---- the note
    ft = s.at(40, 940).t("i i")
    s.wire(pick, 0, ft, 0)
    src = s.at(240, 900).expr("($i1 >= 8) && ($i1 < 512)", 1)
    s.wire(ft, 1, src, 0)
    some = s.at(40, 970).iff("$i1 >= 0 then $i1", 1)
    s.wire(ft, 0, some, 0)
    et = s.t("i i i i i i")
    s.wire(some, 0, et, 0)
    p_l, p_v, p_c1, p_c74, p_p, p_vel = (s.peek(SC, c) for c in (4, 3, 6, 5, 1, 2))
    for o, pk in ((5, p_l), (4, p_v), (3, p_c1), (2, p_c74), (1, p_p), (0, p_vel)):
        s.wire(et, o, pk, 0)
    s.at(240, 960)
    offx = s.op("+ 0")
    s.wire(ot, 1, offx, 1)
    s.wire(p_l, 0, offx, 0)
    vi, c1i, c74i, wi = s.int_(), s.int_(-1), s.int_(-1), s.int_()
    for a, b in ((p_v, vi), (p_c1, c1i), (p_c74, c74i), (p_p, wi)):
        s.wire(a, 0, b, 1)
    loud = s.at(440, 960).iff("$i1 > 0 then $i1", 1)
    s.wire(p_vel, 0, loud, 0)
    nt = s.t("b b b i")
    s.wire(loud, 0, nt, 0)
    pack = s.at(440, 1240).obj("pack 0 0 0 0", 4, [""])
    s.wire(nt, 3, pack, 2)
    s.wire(offx, 0, pack, 3)
    s.wire(nt, 2, c1i, 0)
    s.wire(nt, 1, c74i, 0)
    for inti, k in ((c74i, 3), (c1i, 4)):
        g = s.at(640 + 160 * (k - 3), 1020).iff("$i1 >= 0 then $i1", 1)
        s.wire(inti, 0, g, 0)
        s.out(g, 0, k)
    s.wire(nt, 0, wi, 0)
    # the chord pulls the note to its nearest tone
    wt = s.at(440, 1060).t("i i")
    s.wire(wi, 0, wt, 0)
    pc, idx, mag, add = s.op("% 12"), s.op("+ 0"), s.peek("---rfmag", 1), s.op("+ 0")
    s.chain((wt, 1), pc, idx, mag)
    s.wire(mag, 0, add, 1)
    s.wire(wt, 0, add, 0)
    m12 = s.op("* 12")
    s.wire(s.ins[5], 0, m12, 0)
    s.wire(m12, 0, idx, 1)
    pt = s.t("b i i")
    s.wire(add, 0, pt, 0)
    s.out(pt, 2, 2)
    s.wire(pt, 1, pack, 1)
    s.wire(pt, 0, vi, 0)
    s.wire(vi, 0, pack, 0)
    s.out(pack, 0, 0)
    # ---- the report
    rep = s.at(240, 1240).obj("pack 0 0 0 0 0", 5, [""])
    s.wire(vv, 0, rep, 1)
    s.wire(st2, 0, rep, 2)
    s.wire(epoch, 0, rep, 3)
    s.wire(src, 0, rep, 4)
    s.wire(kt, 1, rep, 0)
    s.out(rep, 0, 1)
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


def voices(p: Patch, player: str, n: int, gate_in: str | None) -> tuple[list[str], str]:
    """n voices behind a player. Returns the voice boxes and the bang that ends every note."""
    rt = p.route(*range(1, 9))
    if gate_in:
        p.wire(player, 0, gate_in, 1)
        p.wire(gate_in, 0, rt, 0)
    else:
        p.wire(player, 0, rt, 0)
    flush = p.t("b")
    vs = []
    x0, y0 = p.x, p.y
    out = p.at(x0, y0 + 200).obj("noteout", 3, [])
    for i in range(n):
        v = voice_sub().box(p.at(x0 + 140 * i, y0 + 60), f"voice{i + 1}")
        vs.append(v)
        for o in (range(8) if n == 1 else (i,)):
            p.wire(rt, o, v, 0)
        p.wire(player, 6, v, 1)
        p.wire(player, 2, v, 2)
        p.wire(flush, 0, v, 3)
        p.wire(v, 0, out, 0)
        p.wire(v, 1, out, 1)
    p.wire(player, 5, flush, 0)
    return vs, flush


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


def add_controls(p: Patch, C: list[dict]) -> dict[str, str]:
    ids: dict[str, str] = {}
    for k, c in enumerate(C):
        patching = [c["rect"][0] + 40, c["rect"][1] + 1700, c["rect"][2], c["rect"][3]] if c["rect"] else [900.0 + 90 * (k % 5), 1640.0, 80.0, 15.0]
        box = {"maxclass": c["cls"], "varname": c["var"], "fontname": FONT, "fontsize": FS, "numinlets": 1,
               "numoutlets": len(OUTS[c["cls"]]), "outlettype": OUTS[c["cls"]], "parameter_enable": 1, "patching_rect": patching,
               "jspainterfile": "riffle_paint_row.js", **c["extra"], "saved_attribute_attributes": {"valueof": c["vo"]}}
        if c["rect"]:
            box["presentation"], box["presentation_rect"] = 1, list(c["rect"])
        if c["cls"] == "live.text":
            box["automation"], box["automationon"] = c["vo"]["parameter_enum"]
        ids[c["var"]] = p.add(annotate(box))
    return ids


def v8ui(p: Patch, script: str, var: str, rect: list[float], title: str, info: str, outs: int) -> str:
    return p.add(annotate({"maxclass": "v8ui", "filename": script, "embed": 0, "border": 0, "numinlets": 1, "numoutlets": outs,
                           "outlettype": [""] * outs, "parameter_enable": 0, "patching_rect": [rect[0] + 40, rect[1] + 1700, rect[2], rect[3]],
                           "presentation": 1, "presentation_rect": list(rect), "varname": var,
                           "textfile": {"filename": script, "flags": 0, "embed": 0, "autowatch": 1}}, title, info))


def v8(p: Patch, script: str, outs: int) -> str:
    return p.obj(f"v8 {script}", 1, [""] * outs, saved_object_attributes={"embed": 0, "parameter_enable": 0},
                 textfile={"filename": script, "flags": 0, "embed": 0, "autowatch": 1})


def buses(p: Patch, group: str, down_out: bool) -> dict[str, str]:
    """the eight static send / receive pairs of a direction, chosen by the group letter (R9)"""
    plus = p.op("+ 1")
    p.wire(group, 0, plus, 0)
    tt = p.t("i i i")
    p.wire(plus, 0, tt, 0)
    x, y = p.x, p.y
    out_dir, in_dir = ("down", "up") if down_out else ("up", "down")
    gate = p.at(x, y).obj("gate 8", 2, [""] * 8)
    p.wire(tt, 0, gate, 0)
    for i, ch in enumerate(LETTERS):
        sd = p.at(x + 130 * i, y + 40).obj(f"send riffle-{ch}-{out_dir}", 1, [])
        p.wire(gate, i, sd, 0)
    sw = p.at(x, y + 160).obj("switch 8", 9, [""])
    p.wire(tt, 1, sw, 0)
    for i, ch in enumerate(LETTERS):
        rc = p.at(x + 130 * i, y + 120).obj(f"receive riffle-{ch}-{in_dir}", 1, [""])
        p.wire(rc, 0, sw, i + 1)
    res = {"gate": gate, "in": sw, "num": tt}
    if down_out:  # the main device also listens to its own direction, for another main device
        sw2 = p.at(x, y + 280).obj("switch 8", 9, [""])
        p.wire(tt, 2, sw2, 0)
        for i, ch in enumerate(LETTERS):
            rc = p.at(x + 130 * i, y + 240).obj(f"receive riffle-{ch}-down", 1, [""])
            p.wire(rc, 0, sw2, i + 1)
        res["others"] = sw2
    p.at(x, y + 330)
    return res


def buffers(p: Patch) -> None:
    for t in ("buffer~ ---rfscore @samps 8192 8", "buffer~ ---rfmag @samps 49152 1"):
        p.obj(t, 1, ["float", "bang"])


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


# ---- Riffle -------------------------------------------------------------------------------------------------------------------
def build_main(template: dict) -> dict:
    p = Patch()
    C = main_controls()
    ids = add_controls(p, C)
    # box order is z-order, front to back: the controls come first, the two parts of the face last
    face = v8ui(p, "riffle_face.js", "face", r(0, 0, 596, 169), "Riffle", FACE_INFO, 1)
    side = v8ui(p, "riffle_side.js", "side", r(596, 0, 124, 169), "Settings", SIDE_INFO, 1)

    p.at(40, 40).note("SCORE. riffle_main.js writes it ahead of time; the player reads it on time.", 420, 22)
    buffers(p)
    main = v8(p, "riffle_main.js", 4)
    bmsg = p.msg("buffers ---rfscore ---rfmag ---rfstate")
    p.wire(bmsg, 0, main, 0)
    tdict = p.add(annotate({
        "maxclass": "newobj", "text": "dict ---rfstate", "numinlets": 2, "numoutlets": 5, "outlettype": ["dictionary", "", "", "", ""],
        "patching_rect": [300.0, 160.0, 110.0, 22.0], "varname": "rfstate",
        "saved_object_attributes": {"embed": 0, "legacy": 1, "parameter_enable": 1, "parameter_mappable": 0},
        "saved_attribute_attributes": {"valueof": {
            "parameter_longname": "Pattern", "parameter_shortname": "Pattern", "parameter_type": T_BLOB, "parameter_invisible": STORED_ONLY,
            "parameter_initial_enable": 0, "parameter_modmode": 0, "parameter_info": "The four lines, their order and the tune, saved with the Set.",
            "parameter_annotation_name": "Pattern"}}}))
    p.wire(main, 3, tdict, 0)
    p.wire(tdict, 0, main, 0)
    p.wire(main, 0, face, 0)
    p.wire(main, 0, side, 0)

    # ---- the device is on
    p.at(620, 40)
    thisdev = p.obj("live.thisdevice", 1, ["bang", "int", "int"])
    init = p.t("b b b b b")
    p.wire(thisdev, 0, init, 0)
    getstate = p.msg("getstate")
    ison = p.int_(1)  # on, unless Live says otherwise
    p.wire(thisdev, 1, ison, 0)

    # ---- player
    p.at(40, 300).note("PLAYER. Only patch objects: high priority, locked to Live's song position.", 420, 22)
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
    ott = p.t("i i")  # the gates close first, then the notes end
    p.wire(otrack, 0, ott, 0)
    p.wire(ott, 1, tgate, 0)
    vs, flush = voices(p.at(40, 480), player, 8, tgate)
    mute = p.at(560, 420).sel(0)
    p.wire(ott, 0, mute, 0)
    p.wire(mute, 0, flush, 0)
    fb = p.obj("freebang", 1, ["bang"])
    fbt = p.t("b b")  # deleted: end the notes, then say good-bye to the ports
    p.wire(fb, 0, fbt, 0)
    p.wire(fbt, 1, flush, 0)
    for o, cc in ((3, 74), (4, 1)):
        g = p.at(700 + 120 * (o - 3), 420).obj("gate", 2, [""])
        co = p.obj(f"ctlout {cc}", 3, [])
        p.wire(ott, 1, g, 0)
        p.wire(player, o, g, 1)
        p.wire(g, 0, co, 0)

    # ---- keys, chord, line choice
    p.at(1200, 40).note("MIDI. C-1 left hand, D-1 right hand, E-1 F-1 G-1 A-1 hold line A to D, from C0 on a chord. Notes are not passed on.",
                        420)
    midiin = p.obj("midiin", 1, ["int"])
    parse = p.obj("midiparse @hires 2", 1, ["", "", "", "int", "int", "", "int", ""])
    fmt = p.at(1500, 130).obj("midiformat @hires 2", 7, ["int", ""])
    mout = p.obj("midiout", 2, [])
    p.wire(midiin, 0, parse, 0)
    for i in range(1, 7):
        p.wire(parse, i, fmt, i)
    p.wire(fmt, 0, mout, 0)
    lt = p.at(1200, 160).t("l l")
    p.wire(parse, 0, lt, 0)
    rk = p.route(14, 12, 16, 17, 19, 21)
    p.wire(lt, 1, rk, 0)
    sums = {}
    for j, (hand, var) in enumerate((("R", "key_r"), ("L", "key_l"))):
        p.at(1200 + 200 * j, 230)
        gt = p.op("> 0")
        p.wire(rk, j, gt, 0)
        # the parameter, the MIDI note and the mouse: any of them holds the key
        ex = p.expr("($i1 + $i2 + $i3) > 0", 3)
        ch = p.change()
        sums[hand] = (ex, ch)
        tb = p.t("b i")
        p.wire(gt, 0, tb, 0)
        p.wire(tb, 1, ex, 1)
        zi = p.int_()
        p.wire(tb, 0, zi, 0)
        p.wire(zi, 0, ex, 0)
        p.wire(ids[var], 0, ex, 0)
        p.wire(ids[var], 0, zi, 1)
        p.wire(ex, 0, ch, 0)
        tm = p.t("b i")
        sums[hand + "mouse"] = tm
        p.wire(tm, 1, ex, 2)
        p.wire(tm, 0, zi, 0)
        p.wire(ch, 0, player, 3 + j)
    p.at(1200, 560)
    clip = p.int_()
    for j, line in enumerate((1, 2, 3, 4)):
        p.at(1620 + 110 * j, 230)
        gt, sl, m1 = p.op("> 0"), p.sel(1, 0), p.msg(str(line))
        p.chain((rk, 2 + j), gt, sl, m1)
        m0, same = p.msg(str(line)), p.iff("$i1 == $i2 then 0", 2)
        p.wire(sl, 1, m0, 0)
        p.wire(m0, 0, same, 0)
        p.wire(clip, 0, same, 1)
        p.wire(m1, 0, clip, 0)
        p.wire(same, 0, clip, 0)
    p.at(1300, 560)
    choose = p.expr("($i1 > 0) * $i1 + ($i1 == 0) * $i2", 2)
    chc = p.change(-1)
    p.wire(clip, 0, choose, 0)
    lb = p.t("b i")
    p.wire(ids["line"], 0, lb, 0)
    p.wire(lb, 1, choose, 1)
    p.wire(lb, 0, clip, 0)
    p.chain(choose, chc)
    p.wire(chc, 0, player, 2)
    pch = p.prepend("choice")
    p.chain(chc, pch, main)
    # the chord: how many keys are down for each pitch class -> a mask of 12 bits
    p.at(2100, 160)
    hi = p.iff("$i1 >= 24 then $i1 $i2", 2)
    p.wire(lt, 0, hi, 0)
    un = p.obj("unpack 0 0", 1, ["int", "int"])
    p.chain(hi, un)
    onf = p.op("> 0")
    p.wire(un, 1, onf, 0)
    pcm = p.op("% 12")
    p.wire(un, 0, pcm, 0)
    pct = p.t("i i i")
    p.wire(pcm, 0, pct, 0)
    tab = p.obj("table", 2, ["int", "bang"], embed=0, showeditor=0, size=128, editor_rect=[100.0, 100.0, 300.0, 300.0],
                saved_object_attributes={"name": "", "parameter_enable": 0, "parameter_mappable": 0, "range": 128, "showeditor": 0, "size": 128})
    p.wire(pct, 1, tab, 0)
    cnt = p.t("i i")
    p.wire(tab, 0, cnt, 0)
    newc = p.expr("($i1 + 2 * ($i2 > 0) > 1) * ($i1 + 2 * ($i2 > 0) - 1)", 2)  # never below 0
    p.wire(onf, 0, newc, 1)
    p.wire(cnt, 1, newc, 0)
    pk = p.obj("pack 0 0", 2, [""])
    p.wire(newc, 0, pk, 1)
    p.wire(pct, 0, pk, 0)
    p.wire(pk, 0, tab, 0)
    delta = p.expr("((($i2 > 0) && ($i1 == 0)) - (($i2 == 0) && ($i1 == 1))) * int(pow(2.\\, $i3) + 0.5)", 3)  # a comma needs its backslash; expr has no documented <<
    p.wire(onf, 0, delta, 1)
    p.wire(pct, 2, delta, 2)
    p.wire(cnt, 0, delta, 0)
    acc = p.op("+ 0")
    p.wire(delta, 0, acc, 0)
    at2 = p.t("i i")
    p.wire(acc, 0, at2, 0)
    p.wire(at2, 1, acc, 1)
    cm = p.change()
    p.wire(at2, 0, cm, 0)
    p.wire(cm, 0, player, 5)
    pcho = p.prepend("chord")
    p.chain(cm, pcho, face)
    # switched off: no key and no chord is held any more
    p.at(2100, 620)
    offs = p.sel(0)
    p.wire(con, 0, offs, 0)
    ot = p.t("b b b b b")
    p.wire(offs, 0, ot, 0)
    clr, z0 = p.msg("clear"), p.msg("0")
    p.wire(ot, 4, clr, 0)
    p.wire(clr, 0, tab, 0)
    p.wire(ot, 3, z0, 0)
    p.wire(z0, 0, acc, 1)
    p.wire(z0, 0, cm, 0)
    z1 = p.msg("0")
    p.wire(ot, 1, z1, 0)
    for hand in "RL":
        p.wire(z1, 0, sums[hand][0], 1)
        p.wire(z1, 0, sums[hand][0], 2)
    z2 = p.msg("0")
    p.wire(ot, 0, z2, 0)
    p.wire(z2, 0, sums["R"][0], 0)
    p.wire(z2, 0, sums["L"][0], 0)
    p.wire(z2, 0, clip, 0)

    # ---- to the ports
    p.at(40, 760).note("PORTS. The pattern travels, the notes do not: every port plays its own copy.", 420, 22)
    run = p.expr("($i1 > 0) && ($i2 != 1)", 2)
    p.wire(ison, 0, run, 0)
    rb = p.t("b i")
    p.wire(ids["out"], 0, rb, 0)
    p.wire(rb, 1, run, 1)
    p.wire(rb, 0, ison, 0)
    crun = p.change(-1)
    p.wire(run, 0, crun, 0)
    gt = p.t("b i")  # group: say good-bye to the old letter first
    old = p.msg("bye")
    num = p.int_()
    ids_group = ids["group"]
    b = buses(p.at(40, 1000), num, True)
    lead = p.at(400, 800).obj("gate 1 0", 2, [""])  # closed until the script has listened for another Riffle (R22)
    p.wire(lead, 0, b["gate"], 1)
    chg = p.change(-1)  # only when the letter really changes, not when a preset is loaded
    sgt = p.t("i i b b")  # good-bye, then nothing more goes out, then the letter, then the script
    p.wire(ids_group, 0, chg, 0)
    p.wire(chg, 0, sgt, 0)
    p.wire(sgt, 3, old, 0)
    p.wire(old, 0, lead, 1)
    p.wire(fbt, 0, old, 0)
    shut = p.msg("0")
    p.wire(sgt, 2, shut, 0)
    p.wire(shut, 0, lead, 0)
    p.wire(sgt, 1, gt, 0)
    p.wire(gt, 1, num, 1)
    p.wire(gt, 0, num, 0)
    p.wire(main, 1, lead, 1)
    again = p.at(700, 800).t("b b b b b")
    for k, (src, word) in enumerate(((crun, "run"), (cm, "mask"), (chc, "choice"), (sums["L"][1], "keyL"), (sums["R"][1], "keyR"))):
        pre = p.at(900 + 130 * k, 830).prepend(word)
        keep = p.int_()
        p.wire(src, 0, pre, 0)
        p.wire(src, 0, keep, 1)
        p.wire(again, k, keep, 0)
        p.wire(keep, 0, pre, 0)
        p.wire(pre, 0, lead, 1)
    ru = p.at(40, 1330).route("ask")
    p.wire(b["in"], 0, ru, 0)
    mask_ = p.msg("ask")
    p.wire(ru, 0, mask_, 0)
    p.wire(mask_, 0, main, 0)
    ro = p.route("hb")
    p.wire(b["others"], 0, ro, 0)
    phb = p.prepend("hb")
    p.wire(ro, 0, phb, 0)
    p.wire(phb, 0, main, 0)

    # ---- reports to the script and to the face
    p.at(400, 1330)
    prep = p.prepend("step")
    p.wire(player, 1, prep, 0)
    p.wire(prep, 0, main, 0)
    pd = p.obj("pak 0 0", 2, [""])
    p.wire(sums["R"][1], 0, pd, 0)
    p.wire(sums["L"][1], 0, pd, 1)
    pdown = p.prepend("down")
    p.chain(pd, pdown, face)
    qm = p.at(700, 1330).obj("qmetro 33", 2, ["bang"])
    tr = p.obj("transport", 2, ["int", "int", "float", "float", "float", "", "int", "float", ""])
    ppos = p.obj("pack 0 0.", 2, [""])
    pre = p.prepend("pos")
    p.wire(qm, 0, tr, 0)
    p.wire(tr, 7, ppos, 1)  # the ticks come first (right to left), then the state
    p.wire(tr, 6, ppos, 0)
    p.wire(ppos, 0, pre, 0)
    p.wire(pre, 0, face, 0)
    p.wire(pre, 0, side, 0)
    playing = p.change(-1)
    p.wire(tr, 6, playing, 0)
    ppl = p.prepend("playing")
    p.wire(playing, 0, ppl, 0)
    p.wire(ppl, 0, main, 0)

    # ---- the face's hands
    rf = p.at(1000, 1330).route("key", "edit")
    p.wire(face, 0, rf, 0)
    kr = p.route("R", "L")
    p.wire(rf, 0, kr, 0)
    p.wire(kr, 0, sums["Rmouse"], 0)
    p.wire(kr, 1, sums["Lmouse"], 0)
    ped = p.prepend("edit")
    p.wire(rf, 1, ped, 0)
    p.wire(ped, 0, main, 0)
    p.wire(side, 0, main, 0)
    for i in range(4):
        ps = p.at(1400 + 120 * i, 1330).prepend(f"slot {i}")
        p.wire(ids[f"slot{i + 1}"], 0, ps, 0)
        p.wire(ps, 0, main, 0)
    psc = p.at(1900, 1330).prepend("scene")
    p.wire(ids["scene"], 0, psc, 0)
    p.wire(psc, 0, main, 0)

    # ---- the script moves parameters (a scene) and the lists below the letters
    rs = p.at(1300, 800).route("set", "menu", "again", "lead")
    p.wire(main, 2, rs, 0)
    by = {c["pid"]: c["var"] for c in C if c["pid"]}
    names = ["line", "voices", "grid", "rot", "right", "left", "one", "dyn", "hands", "octave"]
    rset = p.route(*names)
    p.wire(rs, 0, rset, 0)
    for i, n in enumerate(names):
        p.wire(rset, i, ids[by[n]], 0)
    rmenu = p.route(0, 1, 2, 3, 4)
    p.wire(rs, 1, rmenu, 0)
    for i in range(5):
        pset = p.prepend("set")
        p.wire(rmenu, i, pset, 0)
        p.wire(pset, 0, ids[f"slot{i + 1}" if i < 4 else "scene"], 0)
    p.wire(rs, 2, again, 0)
    p.wire(rs, 3, lead, 0)
    p.y = 1400

    # ---- parameters -> script
    for k, c in enumerate(C):
        if not c["pid"]:
            continue
        pre = p.at(40 + 130 * (k % 9), 1500 + 30 * (k // 9)).prepend("p " + c["pid"])
        p.wire(sgt if c["pid"] == "group" else ids[c["var"]], 0, pre, 0)
        p.wire(pre, 0, main, 0)

    # ---- load order: the buffers, every value, the script, then the clock
    p.wire(init, 4, bmsg, 0)
    ov = p.at(900, 130).msg("outputvalue")
    p.wire(init, 3, ov, 0)
    for c in C:
        if c["var"].startswith("slot") or c["var"] == "scene":
            continue
        if c["cls"] == "live.text":
            p.wire(ov, 0, ids[c["var"]], 0)
        else:
            p.wire(init, 3, ids[c["var"]], 0)
    rdy, on1 = p.msg("ready"), p.msg("1")
    p.wire(init, 2, rdy, 0)
    p.wire(rdy, 0, main, 0)
    p.wire(init, 1, ison, 0)
    p.wire(init, 0, getstate, 0)
    p.wire(getstate, 0, thisdev, 0)
    p.wire(init, 1, on1, 0)
    p.wire(on1, 0, qm, 0)

    p.obj("live.banks", 1, [""])
    params: dict = {ids[c["var"]]: [c["vo"]["parameter_longname"], c["vo"]["parameter_shortname"], 0] for c in C}
    params[tdict] = ["Pattern", "Pattern", 0]
    return finish(template["patcher"], p, 720, "Riffle", MAIN_TEXT, params, MAIN_BANKS)


# ---- Riffle Port ------------------------------------------------------------------------------------------------------------
def build_port(template: dict) -> dict:
    p = Patch()
    C = port_controls()
    ids = add_controls(p, C)
    face = v8ui(p, "riffle_portface.js", "face", r(0, 0, 72, 169), "Riffle Port", PORT_INFO, 1)

    p.at(40, 40).note("SCORE. riffle_port.js compiles the same pattern as the main device and writes this voice ahead of time.", 420, 22)
    buffers(p)
    port = v8(p, "riffle_port.js", 3)
    bmsg = p.msg("buffers ---rfscore ---rfmag")
    p.wire(bmsg, 0, port, 0)
    p.wire(port, 0, face, 0)

    p.at(620, 40)
    thisdev = p.obj("live.thisdevice", 1, ["bang", "int", "int"])
    init = p.t("b b b b b")
    p.wire(thisdev, 0, init, 0)
    getstate = p.msg("getstate")
    ison = p.int_(1)  # on, unless Live says otherwise
    p.wire(thisdev, 1, ison, 0)

    p.at(40, 300).note("PLAYER. The same as in the main device. It runs while this device is on, its Riffle is there and sends to ports.", 520, 22)
    runx = p.expr("($i1 > 0) && ($i2 > 0) && ($i3 > 0)", 3)
    crun = p.change(-1)
    clock = clock_sub().box(p, "clock")
    player = player_sub().box(p, "player", varname="player")
    p.wire(ison, 0, runx, 0)
    p.chain(runx, crun, clock)
    p.wire(clock, 0, player, 0)
    p.wire(clock, 1, player, 1)
    vs, flush = voices(p.at(40, 520), player, 1, None)
    fb = p.at(300, 520).obj("freebang", 1, ["bang"])
    p.wire(fb, 0, flush, 0)
    for o, cc in ((3, 74), (4, 1)):
        co = p.at(400 + 120 * (o - 3), 520).obj(f"ctlout {cc}", 3, [])
        p.wire(player, o, co, 0)
    psound = p.at(40, 800).prepend("sound")
    p.wire(vs[0], 2, psound, 0)
    p.wire(psound, 0, face, 0)
    prep = p.prepend("step")
    p.wire(player, 1, prep, 0)
    p.wire(prep, 0, port, 0)

    # notes played by hand on this track go through
    midiin = p.at(900, 40).obj("midiin", 1, ["int"])
    mout = p.obj("midiout", 2, [])
    p.wire(midiin, 0, mout, 0)

    p.at(40, 860).note("BUS. What the main device sends on time (keys, chord, line choice, run) goes straight to the player.", 520, 22)
    gnum = p.int_()
    tg = p.t("i b i b")  # end the notes, then the letter, then the script
    chg = p.change(-1)  # only when the letter really changes
    p.wire(ids["group"], 0, chg, 0)
    p.wire(chg, 0, tg, 0)
    p.wire(tg, 3, flush, 0)
    p.wire(tg, 2, gnum, 1)
    p.wire(tg, 1, gnum, 0)
    b = buses(p.at(40, 960), gnum, False)
    p.wire(port, 1, b["gate"], 1)
    rd = p.at(40, 1330).route("keyR", "keyL", "choice", "mask", "run")
    p.wire(b["in"], 0, rd, 0)
    p.wire(rd, 0, player, 3)
    p.wire(rd, 1, player, 4)
    p.wire(rd, 2, player, 2)
    p.wire(rd, 3, player, 5)
    pch = p.prepend("choice")
    p.wire(rd, 2, pch, 0)
    p.wire(pch, 0, port, 0)
    p.wire(rd, 5, port, 0)
    rt = p.t("b i")
    p.wire(rd, 4, rt, 0)
    p.wire(rt, 1, runx, 2)
    p.wire(rt, 0, ison, 0)
    ra = p.at(700, 1330).route("alive")
    p.wire(port, 2, ra, 0)
    at_ = p.t("b i")
    p.wire(ra, 0, at_, 0)
    p.wire(at_, 1, runx, 1)
    p.wire(at_, 0, ison, 0)
    # switched off, or no Riffle: keys are no longer held
    ks = p.at(900, 1330).sel(0)
    p.wire(crun, 0, ks, 0)
    kz = p.msg("0")
    p.wire(ks, 0, kz, 0)
    for i in (3, 4, 5):
        p.wire(kz, 0, player, i)

    for k, c in enumerate(C):
        pre = p.at(40 + 130 * k, 1500).prepend("p " + c["pid"])
        p.wire(tg if c["pid"] == "group" else ids[c["var"]], 0, pre, 0)
        p.wire(pre, 0, port, 0)
    p.wire(init, 4, bmsg, 0)
    for c in C:
        p.wire(init, 3, ids[c["var"]], 0)
    rdy = p.at(900, 130).msg("ready")
    p.wire(init, 2, rdy, 0)
    p.wire(rdy, 0, port, 0)
    p.wire(init, 1, ison, 0)
    p.wire(init, 0, getstate, 0)
    p.wire(getstate, 0, thisdev, 0)

    p.obj("live.banks", 1, [""])
    params: dict = {ids[c["var"]]: [c["vo"]["parameter_longname"], c["vo"]["parameter_shortname"], 0] for c in C}
    return finish(template["patcher"], p, 72, "Riffle Port", PORT_TEXT, params, PORT_BANKS)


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


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--template", type=Path, default=TEMPLATE, help="Live's Max MIDI Effect.amxd")
    ap.add_argument("--outdir", type=Path, default=DEVICE, help="output folder (default: devices/riffle)")
    ap.add_argument("--force", action="store_true", help="overwrite existing devices (discards Max edits)")
    args = ap.parse_args(argv)
    for f in (MAIN_FILE, PORT_FILE):
        if (args.outdir / f).exists() and not args.force:
            print(f"bootstrap_shell: {args.outdir / f} exists - it is the source of truth now; use --force to overwrite", file=sys.stderr)
            return 3
    head, template = read_amxd(args.template)
    if not head.startswith(b"ampf") or b"mmmm" not in head:
        print("bootstrap_shell: template is not a MIDI effect .amxd", file=sys.stderr)
        return 2
    for f, build in ((MAIN_FILE, build_main), (PORT_FILE, build_port)):
        write_amxd(args.outdir / f, head, build(template))
        print(f"wrote {args.outdir / f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
