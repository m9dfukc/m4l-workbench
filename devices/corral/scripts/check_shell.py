#!/usr/bin/env python3
"""Structural checks of `corral.amxd` without Max. The expectations below are written out here, not imported from the
generator. What the patch does is checked by js/test/device.test.ts, which runs the file in a small interpreter.

Checked: device type and size; every parameter (class, names, type, range or items, default, visibility, rect); info texts in all
four places; the face (one v8ui) and the see-through boxes in front of it (painter, places inside the device, no overlap, targets
of 13 px or more, z-order, Hold lets the clicks through); the overlay of the settings; cords and ports, also in the subpatchers;
the clock; that no script lies between the clock and the notes; the 15 voice slots and how their notes end; names of the buffer
and the dict; MIDI in (notes taken, the rest passed); Push banks; the load order; the project list and that every file exists.

Usage: python3 devices/corral/scripts/check_shell.py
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

F, I, E, B = 0, 1, 2, 3
N, X = "live.numbox", "live.text"
OO = ["Off", "On"]
RATES = ["1/32T", "1/32", "1/16T", "1/16", "1/8T", "1/16D", "1/8", "1/4T", "1/8D", "1/4", "1/4D", "1/2"]
WIDTH, TITLE, FILE = 716.0, "Corral", "corral.amxd"
PAINTER = "corral_paint_glass.js"
STORED = 1


def row(k: int) -> int:
    return 4 + 16 * k


# Long Name: class, scripting name, Short Name, type, range or items, default, visibility, rect (None = not on the face)
EXPECT: dict[str, tuple] = {
    "Swing": (N, "swing", "Swing", E, ["50 %", "54 %", "58 %", "63 %", "67 %", "71 %", "75 %"], 0, None, [408, row(1), 76, 15]),
    "Turn": (X, "turn", "Turn", E, ["Left", "Right"], 0, None, [408, row(2), 76, 15]),
    "Play": (X, "play", "Play", E, ["In turn", "Together"], 0, None, [600, row(3), 48, 15]),
    "One Voice": (X, "one", "One Voice", I, (0, 1), 0, None, [664, row(3), 48, 15]),
    "Hold": (N, "hold", "Hold", E, ["Off", "1", "2", "3", "4"], 0, None, [600, row(4), 112, 15]),
    "Speed": (N, "speed", "Speed", E, ["×1/4", "×1/2", "×1", "×1.5", "×2", "×4"], 2, None, [600, row(5), 112, 15]),
    "Notes": (N, "notes", "Notes", E, ["Scale", "Chromatic"], 0, STORED, None),
    "Round": (N, "lap", "Round", E, ["Bar", "Beat", "Free"], 0, STORED, None),
    "Keys": (N, "keys", "Keys", E, ["Fence", "Move", "Step"], 0, STORED, None),
    "Out": (N, "out", "Out", E, ["Ports", "Track", "Both"], 2, STORED, None),
    "Group": (N, "group", "Group", E, list("ABCDEFGH"), 0, STORED, None),
    "Accent": (N, "accent", "Accent", F, (0, 100), 50, STORED, None),
    "Pattern": ("newobj", "crstate", "Pattern", B, None, None, STORED, None),
}
for _v, (_n, _rate) in enumerate((("Low", 9), ("Mid", 6), ("High", 6))):
    _y = row(9 - _v)  # High's lane is row 7, Mid 8, Low 9 (js/src/grid_model.ts)
    EXPECT[f"{_n} Voice"] = (X, "v" + _n, _n, I, (0, 1), 1, None, [600, _y, 20, 15])
    EXPECT[f"{_n} Octave"] = (N, "o" + _n, f"{_n} Oct", I, (-2, 2), 0, None, [620, _y, 24, 15])
    EXPECT[f"{_n} Rate"] = (N, "p" + _n, "Rate", E, RATES, _rate, None, [648, _y, 28, 15])
    EXPECT[f"{_n} Length"] = (N, "l" + _n, "Length", E, RATES + ["Full"], 12, None, [680, _y, 32, 15])
SHEET = {"swing", "turn"}  # hidden boxes, shown while the settings are open
SHUT = [588, 0, 128, 169]
FACE = {"corral_face.js": [0, 0, 716, 169]}
SLOTS = 15
# object name -> (inlets, outlets); None = depends on the arguments. Ports from Max-saved boxes (m4l-boxref, 2026-12-03)
PORTS = {"metro": (2, 1), "qmetro": (2, 1), "transport": (2, 9), "plugsync~": (1, 9), "peek~": (3, 1), "buffer~": (1, 2), "flush": (2, 2),
         "noteout": (3, 0), "midiin": (1, 1), "midiout": (2, 0), "midiparse": (1, 8), "midiformat": (7, 2), "delay": (2, 1),
         "deferlow": (1, 1), "change": (1, 3), "round": (2, 1), "freebang": (1, 1), "dict": (2, 5), "live.thisdevice": (1, 3),
         "live.banks": (1, 1), "i": (2, 1), "prepend": (1, 1), "uzi": (2, 3), "thispatcher": (1, 2), "stop": (1, 1)}


class Check:
    def __init__(self, name: str) -> None:
        self.name, self.errors, self.n = name, [], 0

    def ok(self, cond: bool, text: str) -> None:
        self.n += 1
        if not cond:
            self.errors.append(f"{self.name}: {text}")


def vo_of(b: dict) -> dict | None:
    return (b.get("saved_attribute_attributes") or {}).get("valueof")


def check_ports(c: Check, pat: dict, where: str) -> None:
    ids = {}
    for b in pat["boxes"]:
        b = b["box"]
        c.ok(b["id"] not in ids, f"{where}: id {b['id']} twice")
        ids[b["id"]] = b
        if b["maxclass"] == "newobj":
            t = b["text"].split()
            if t[0] == "p":
                inner = [x["box"]["maxclass"] for x in b["patcher"]["boxes"]]
                c.ok((b["numinlets"], b["numoutlets"]) == (inner.count("inlet"), inner.count("outlet")), f"{where}: ports of {b['text']}")
                for kind in ("inlet", "outlet"):
                    ports = sorted((x["box"] for x in b["patcher"]["boxes"] if x["box"]["maxclass"] == kind), key=lambda q: q["patching_rect"][0])
                    c.ok([q["index"] for q in ports] == list(range(1, len(ports) + 1)), f"{where}: {b['text']} {kind}s from left to right")
                check_ports(c, b["patcher"], f"{where} / {b['text']}")
                continue
            got = (b["numinlets"], b["numoutlets"])
            if t[0] in PORTS:
                c.ok(got == PORTS[t[0]], f"{where}: {b['text']} has ports {got}")
            elif t[0] == "t":
                c.ok(got == (1, len(t) - 1), f"{where}: {b['text']} {got}")
            elif t[0] == "route":
                c.ok(got == (len(t), len(t)), f"{where}: {b['text']} {got}")
            elif t[0] in ("expr", "if"):
                used = max(int(k) for k in re.findall(r"\$i(\d)", b["text"]))
                c.ok(got == (used, 1), f"{where}: {b['text']} {got}")
            elif t[0] == "sel":
                c.ok(got == (len(t), len(t)), f"{where}: {b['text']} {got}")  # as Max saves it: one inlet more than arguments
            elif t[0] == "gate":
                c.ok(got == (2, int(t[1]) if len(t) > 1 else 1), f"{where}: {b['text']} {got}")
            elif t[0] in ("pack", "pak"):
                c.ok(got == (len(t) - 1, 1), f"{where}: {b['text']} {got}")
            elif t[0] == "unpack":
                c.ok(got == (1, len(t) - 1), f"{where}: {b['text']} {got}")
            elif t[0] == "v8":
                c.ok(b["numinlets"] == 1, f"{where}: {b['text']}")
            else:
                c.ok(t[0] in ("+", "*", "/", "%", ">", ">=", "==") and got == (2, 1), f"{where}: unknown object {b['text']}")
            c.ok(len(b.get("outlettype", [])) == b["numoutlets"], f"{where}: outlettype of {b['text']}")
    for ln in pat["lines"]:
        (s, o), (d, i) = ln["patchline"]["source"], ln["patchline"]["destination"]
        c.ok(s in ids and d in ids and o < ids[s]["numoutlets"] and i < ids[d]["numinlets"], f"{where}: cord {s}.{o} -> {d}.{i}")


def texts(pat: dict) -> list[str]:
    out = []
    for b in pat["boxes"]:
        b = b["box"]
        if b.get("text") and b["maxclass"] != "comment":
            out.append(b["text"])
        if "patcher" in b:
            out += texts(b["patcher"])
    return out


def overlaps(a: list[float], b: list[float]) -> bool:
    ax, ay, aw, ah = a
    bx, by, bw, bh = b
    return not (ax + aw <= bx or bx + bw <= ax or ay + ah <= by or by + bh <= ay)


def check(path: Path) -> Check:
    c = Check(path.name)
    head, patch = read_amxd(path)
    pat = patch["patcher"]
    c.ok(head.startswith(b"ampf") and b"mmmm" in head, "not a MIDI effect")
    c.ok(pat["devicewidth"] == WIDTH and pat["openinpresentation"] == 1, "width or presentation")
    c.ok(pat.get("title") == TITLE, "title")
    boxes = [b["box"] for b in pat["boxes"]]
    check_ports(c, pat, "top")

    # ---- parameters
    params = {v["parameter_longname"]: b for b in boxes if (v := vo_of(b))}
    c.ok(set(params) == set(EXPECT), f"parameters differ: {set(params) ^ set(EXPECT)}")
    for long, (cls, var, short, typ, rng, init, vis, rect) in EXPECT.items():
        b = params.get(long)
        if not b:
            continue
        v = vo_of(b)
        c.ok(b["maxclass"] == cls and b["varname"] == var, f"{long}: class or scripting name")
        c.ok(v["parameter_shortname"] == short and v["parameter_type"] == typ, f"{long}: short name or type")
        c.ok(v.get("parameter_invisible") == vis, f"{long}: visibility {v.get('parameter_invisible')}")
        if isinstance(rng, list):
            c.ok(v["parameter_enum"] == rng and v["parameter_mmax"] == len(rng) - 1, f"{long}: items")
        elif rng:
            c.ok((v["parameter_mmin"], v["parameter_mmax"]) == rng, f"{long}: range")
        if init is not None:
            c.ok(v["parameter_initial"] == [init] and v["parameter_initial_enable"] == 1, f"{long}: default")
        if cls == X:
            labels = v["parameter_enum"]
            c.ok(len(labels) == 2 and b["text"] == labels[0] and b["texton"] == labels[1] and b["mode"] == 1, f"{long}: switch")
            c.ok(typ == E or labels == OO, f"{long}: an on/off switch is Off / On")
        if cls != "newobj":
            c.ok(b.get("jspainterfile") == PAINTER, f"{long}: not see-through")
            c.ok(b.get("parameter_enable") == 1, f"{long}: not a parameter")
        c.ok((b.get("presentation_rect") if b.get("presentation") else None) == rect, f"{long}: rect {b.get('presentation_rect')}")
        c.ok(bool(b.get("hidden")) == (var in SHEET), f"{long}: hidden")
        c.ok(bool(b.get("ignoreclick")) == (var == "hold"), f"{long}: clicks (only Hold lets them through to the face)")
        c.ok(v["parameter_info"] and v["parameter_info"] == b["annotation"], f"{long}: info text")
        c.ok(v["parameter_annotation_name"] == b["annotation_name"] == long, f"{long}: info title")
        c.ok(len(v["parameter_info"]) < 260 and not re.search(r"\(B\d|\(Q\d|\(U\d", v["parameter_info"]), f"{long}: info text too long or with a decision number")
        c.ok(pat["parameters"].get(b["id"]) == [long, short, 0], f"{long}: not in the patcher's list")
    pb = params.get("Pattern")
    if pb:
        c.ok(pb["text"] == "dict ---crstate" and (pb.get("saved_object_attributes") or {}).get("parameter_enable") == 1, "Pattern: the stored dict")
    names = [b["varname"] for b in boxes if b.get("varname")]
    c.ok(len(names) == len(set(names)), "a scripting name twice")

    # ---- the face: one v8ui, every live.* box see-through in front of it, the overlay in front of the column
    ui = {b["filename"]: b for b in boxes if b["maxclass"] == "v8ui"}
    c.ok({k: b["presentation_rect"] for k, b in ui.items()} == FACE, "v8ui boxes")
    for b in ui.values():
        c.ok(b["annotation"] and b["annotation_name"] and b["parameter_enable"] == 0, f"{b['filename']}: info text")
    shown = [b for b in boxes if b.get("presentation")]
    ctl = [b for b in shown if b["maxclass"].startswith("live.")]
    for b in shown:
        x, y, w, h = b["presentation_rect"]
        c.ok(x >= 0 and y >= 0 and x + w <= WIDTH and y + h <= 169, f"{b.get('varname')}: outside the device")
        c.ok(all(v == int(v) for v in (x, y, w, h)), f"{b.get('varname')}: not on whole pixels")
    for b in ctl:
        c.ok(min(b["presentation_rect"][2:]) >= 13, f"{b['varname']}: smaller than 13 px")
    for a, b in itertools.combinations(ctl, 2):
        c.ok(not overlaps(a["presentation_rect"], b["presentation_rect"]), f"{a['varname']} and {b['varname']} overlap")
    first_ui = min(i for i, b in enumerate(boxes) if b["maxclass"] == "v8ui")
    c.ok(max(i for i, b in enumerate(boxes) if b in shown and b["maxclass"] != "v8ui") < first_ui, "z-order: a box lies behind the face")
    shut = [b for b in boxes if b["maxclass"] == "ubutton"]
    c.ok(len(shut) == 1 and shut[0].get("varname") == "shut", "one overlay, scripting name shut")
    if shut:
        s = shut[0]
        c.ok(s["presentation_rect"] == SHUT and s.get("hidden") == 1 and s.get("hilite", 1) == 0, "shut: rect, hidden at first, no highlight")
        c.ok(s.get("annotation") and s.get("annotation_name"), "shut: info text")
        under = [b for b in ctl if overlaps(b["presentation_rect"], SHUT)]
        c.ok(under and boxes.index(s) < min(boxes.index(b) for b in under), "z-order: the overlay lies behind a box of the column")
        sheet = [b for b in ctl if b["varname"] in SHEET]
        c.ok(not any(overlaps(b["presentation_rect"], SHUT) for b in sheet), "a box of the settings lies under the overlay")

    # ---- names, clock, notes
    tx = texts(pat)
    for t in tx:
        w = t.split()
        if w[0] in ("buffer~", "peek~", "dict"):
            c.ok(w[1] in ("---crscore", "---crstate"), f"{t}: not a device-local name")
    c.ok("buffer~ ---crscore @samps 131104 9" in tx, "the score: 32 + 2 x 65536 frames of 9 channels (js/src/table_model.ts)")
    c.ok(not any(t.split()[0] in ("send", "receive", "s", "r") for t in tx), "a bus: Out = Ports is not built yet")
    c.ok(not any(t.split()[0] in ("loadbang", "loadmess", "makenote", "pipe", "adc~", "dac~", "js") for t in tx), "an object that must not be here")
    c.ok(tx.count("metro @interval 10 ticks @quantize 10 ticks") == 1 and tx.count("plugsync~") == 1, "clock")
    c.ok(not any(re.search(r"(^|[^\\]),|<<|>>", t) for t in tx if t.split()[0] in ("expr", "if")), "expr: a comma without a backslash, or a shift")
    slots = [b for b in boxes if re.fullmatch(r"p slot\d+", str(b.get("text")))]
    c.ok(sorted(b["text"] for b in slots) == sorted(f"p slot{i}" for i in range(SLOTS)), "the 15 voice slots")

    # no script between the clock and the notes: take the v8 boxes away, the way must still be there; and nothing else leads to noteout
    by = {b["id"]: b for b in boxes}
    out_of: dict[str, list] = {}
    into: dict[str, list] = {}
    for ln in pat["lines"]:
        (s, o), (d, i) = ln["patchline"]["source"], ln["patchline"]["destination"]
        out_of.setdefault(s, []).append((o, d, i))
        into.setdefault(d, []).append((s, o, i))
    txt = lambda i: str(by[i].get("text", by[i].get("varname", by[i]["maxclass"])))  # noqa: E731
    clock = next(b["id"] for b in boxes if b.get("text") == "p clock")
    noteout = next(b["id"] for b in boxes if b.get("text") == "noteout")
    seen, todo = {clock}, [clock]
    while todo:
        for _, d, _ in out_of.get(todo.pop(), []):
            if d not in seen and by[d]["maxclass"] != "v8ui" and not txt(d).startswith("v8 "):
                seen.add(d)
                todo.append(d)
    c.ok(noteout in seen, "no way from the clock to the notes without a script")
    c.ok({txt(s) for s, _, _ in into[noteout]} == {b["text"] for b in slots}, "something other than a voice slot plays notes")
    player = next(b["id"] for b in boxes if b.get("text") == "p player")
    for v in slots:
        ins = {i: {txt(s) for s, _, j in into[v["id"]] if j == i} for i in range(4)}
        c.ok(ins[1] == {"p player"} and ins[2] == {"p player"}, f"{v['text']}: song position and pitch broadcast from the player")
        ends = [s for s, _, i in into[v["id"]] if i == 3]
        c.ok(len(ends) == 1, f"{v['text']}: no way to end its note")
        if len(ends) == 1:
            srcs = {txt(s) for s, _, _ in into[ends[0]]} | {txt(q) for s, _, _ in into[ends[0]] if txt(s) == "sel 0" for q, _, _ in into[s]}
            c.ok({"p player", "freebang", "route set flush", "sel 0"} <= srcs, f"{v['text']}: flush from {srcs}")
    c.ok(any(txt(d) == "gate" for o, d, _ in out_of[player] if o == 0), "the notes pass the gate of Out")
    c.ok(sorted(txt(s) for s, _, _ in into[player]) == ["p clock", "p clock"], "the player hears only the clock")

    # MIDI that comes in: notes are taken (they steer, B10), everything else passes on its own channel
    mp = next(b["id"] for b in boxes if str(b.get("text")).startswith("midiparse"))
    mf = next(b["id"] for b in boxes if str(b.get("text")).startswith("midiformat"))
    passed = sorted((o, i) for o, d, i in out_of.get(mp, []) if d == mf)
    c.ok(passed == [(k, k) for k in range(1, 7)], f"MIDI in: passed {passed}")
    c.ok(any(txt(s) == "midiin" for s, _, _ in into[mp]) and any(txt(d) == "midiout" for _, d, _ in out_of[mf]), "MIDI in to out")

    # the settings: the face opens them, the shell shows the overlay and the two boxes, a press on the overlay tells the face
    face = next(b["id"] for b in boxes if b["maxclass"] == "v8ui")
    c.ok([txt(d) for _, d, _ in out_of[face]] == ["route menu"], "the face's outlet")
    for verb in ("show", "hide"):
        c.ok(f"script {verb} shut, script {verb} swing, script {verb} turn" in tx, f"settings: {verb}")
    s_id = shut[0]["id"] if shut else ""
    c.ok([(o, txt(d)) for o, d, _ in out_of.get(s_id, [])] == [(1, "shut")], "shut: the press tells the face")

    # ---- load order
    this = [b for b in boxes if b.get("text") == "live.thisdevice"]
    c.ok(len(this) == 1, "one live.thisdevice")
    init = next(d for o, d, _ in out_of[this[0]["id"]] if o == 0)
    c.ok(by[init]["text"] == "t b b b b b", "init chain")
    order = [[txt(d) for o, d, _ in out_of[init] if o == k] for k in range(5)]
    c.ok(order[4] == ["buffers ---crscore ---crstate"], "buffers first")
    c.ok("ready" in order[2] and "i 1" in order[1] and "getstate" in order[0], "values, then the script, then the clock")
    for long, (cls, var, *_rest) in EXPECT.items():
        if cls == N:
            c.ok(var in order[3], f"{long}: no value at load")
        elif cls == X:
            ov = next((d for o, d, _ in out_of[init] if o == 3 and txt(d) == "outputvalue"), None)
            c.ok(ov is not None and any(by[d].get("varname") == var for _, d, _ in out_of.get(ov, [])), f"{long}: no value at load")

    # ---- Push banks, files
    for b in pat["parameters"]["parameterbanks"].values():
        for n in b["parameters"] + b["buttons"]:
            c.ok(n == "-" or (n in EXPECT and EXPECT[n][6] is None), f"Push bank {b['name']}: {n}")
        c.ok(len(b["parameters"]) == 8 and len(b["buttons"]) == 8, f"Push bank {b['name']}")
    banked = {n for b in pat["parameters"]["parameterbanks"].values() for n in b["parameters"]} - {"-"}
    c.ok(banked == {n for n, e in EXPECT.items() if e[6] is None}, f"Push banks miss {sorted({n for n, e in EXPECT.items() if e[6] is None} - banked)}")
    code = pat["project"]["contents"]["code"]
    need = runtime_files(pat["boxes"])
    c.ok(sorted(code) == need and all(v == {"kind": "javascript", "local": 1} for v in code.values()), f"project list {sorted(code)} != {need}")
    c.ok(need == ["corral_face.js", "corral_main.js", PAINTER], f"runtime files {need}")
    for f in need:
        c.ok((DEVICE / f).exists(), f"{f} does not exist")
    return c


def main() -> int:
    c = check(DEVICE / FILE)
    for e in c.errors:
        print(f"check_shell: {e}")
    if c.errors:
        return 1
    print(f"check_shell: OK ({c.name}: {c.n} checks)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
