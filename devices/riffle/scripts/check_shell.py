#!/usr/bin/env python3
"""Structural checks of `Riffle.amxd` and `Riffle Port.amxd` without Max. The expectations below are written out here, not
imported from the generator. What the patch does is checked by js/test/device.test.ts, which runs both files in a small interpreter.

Checked: device type and size; every parameter (class, names, type, range or items, default, visibility, rect); info texts in all
four places; places of the boxes (inside the device, no overlap, targets of 13 px or more, z-order); cords and ports, also in the
subpatchers; the clock; that no script lies between the clock and the notes; names of buffers and buses; Push banks; the load
order; the project list and that every file exists.

Usage: python3 devices/riffle/scripts/check_shell.py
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
N, X, M = "live.numbox", "live.text", "live.menu"
OO = ["Off", "On"]
RINGS = ["1/4", "1/2", "1", "2", "3", "4", "6", "8", "Other", "Long"]
LETTERS = list("ABCDEFGH")
LINES = ["A", "B", "C", "D", "None"]
# Long Name: class, scripting name, Short Name, type, range or items, default, visibility, rect (None = not on the face)
MAIN = {
    "Synths": (N, "voices", "Synths", I, (2, 8), 5, None, [600, 36, 112, 16]),
    "Players": (N, "players", "Players", E, ["Stay"] + [f"Move {i}" for i in range(1, 8)], 1, None, [600, 52, 112, 16]),
    "Grid": (N, "grid", "Grid", E, ["1/8", "1/8T", "1/16", "1/16T", "1/32"], 2, None, [676, 84, 36, 16]),
    "Ring Right Hand": (N, "ring_r", "Ring R", E, RINGS, 8, None, [628, 116, 42, 16]),
    "Ring Left Hand": (N, "ring_l", "Ring L", E, RINGS, 2, None, [672, 116, 40, 16]),
    "One Voice": (X, "one_voice", "One Voice", I, (0, 1), 1, None, [600, 132, 56, 16]),
    "By Hand": (X, "by_hand", "By Hand", I, (0, 1), 0, None, [664, 132, 48, 16]),
    "Right Key": (X, "key_r", "Right Key", I, (0, 1), 0, None, [4, 4, 16, 16]),
    "Left Key": (X, "key_l", "Left Key", I, (0, 1), 0, None, [4, 148, 16, 16]),
    "Out": (N, "out", "Out", E, ["Ports", "Track", "Both"], 2, None, [644, 148, 50, 16]),
    "Group": (N, "group", "Group", E, LETTERS, 0, None, [698, 148, 14, 16]),
    "Line": (N, "line", "Line", E, ["Form", "A", "B", "C", "D"], 0, None, None),
    "Accents": (N, "accents", "Accents", F, (0, 100), 80, None, None),
    "Octave": (N, "octave", "Octave", I, (-3, 3), 0, None, None),
    "Send CC": (X, "send_cc", "Send CC", I, (0, 1), 0, None, None),
    "Slot 1": (M, "slot1", "Slot 1", E, LINES, 0, 2, [600, 22, 28, 14]),
    "Slot 2": (M, "slot2", "Slot 2", E, LINES, 0, 2, [628, 22, 28, 14]),
    "Slot 3": (M, "slot3", "Slot 3", E, LINES, 0, 2, [656, 22, 28, 14]),
    "Slot 4": (M, "slot4", "Slot 4", E, LINES, 4, 2, [684, 22, 28, 14]),
    "Scene": (M, "scene", "Scene", E, ["Scene", "Start", "Interlock", "Bows", "Seven", "Trio", "Strums", "Ternary", "Octave", "Chord", "Drums"],
              0, 2, [600, 148, 36, 16]),
    "Pattern": ("newobj", "rfstate", "Pattern", B, None, None, 1, None),
}
PORT = {
    "Voice": (N, "voice", "Voice", I, (1, 8), 1, None, [4, 4, 64, 112]),
    "Group": (N, "group", "Group", E, LETTERS, 0, None, [4, 116, 64, 16]),
    "Octave": (N, "octave", "Octave", I, (-3, 3), 0, None, [4, 132, 64, 16]),
    "Gate": (N, "gate", "Gate", F, (10, 200), 100, None, [4, 148, 64, 16]),
}
FACES = {"Riffle.amxd": {"riffle_face.js": [0, 0, 596, 169], "riffle_side.js": [596, 0, 124, 169]},
         "Riffle Port.amxd": {"riffle_portface.js": [0, 0, 72, 169]}}
# object name -> (inlets, outlets); None = depends on the arguments. Ports from Max-saved boxes (m4l-boxref, 2026-12-03)
PORTS = {"metro": (2, 1), "qmetro": (2, 1), "transport": (2, 9), "plugsync~": (1, 9), "peek~": (3, 1), "buffer~": (1, 2), "flush": (2, 2),
         "noteout": (3, 0), "ctlout": (3, 0), "midiin": (1, 1), "midiout": (2, 0), "midiparse": (1, 8), "midiformat": (7, 2), "delay": (2, 1),
         "deferlow": (1, 1), "change": (1, 3), "round": (2, 1), "counter": (5, 4), "table": (2, 2), "freebang": (1, 1), "dict": (2, 5),
         "live.thisdevice": (1, 3), "live.banks": (1, 1), "i": (2, 1), "prepend": (1, 1), "send": (1, 0), "receive": (1, 1)}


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
            elif t[0] == "switch":
                c.ok(got == (int(t[1]) + 1, 1), f"{where}: {b['text']} {got}")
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


def check(path: Path, expect: dict, width: float, title: str) -> Check:
    c = Check(path.name)
    head, patch = read_amxd(path)
    pat = patch["patcher"]
    c.ok(head.startswith(b"ampf") and b"mmmm" in head, "not a MIDI effect")
    c.ok(pat["devicewidth"] == width and pat["openinpresentation"] == 1, "width or presentation")
    c.ok(pat.get("title") == title, "title")
    boxes = [b["box"] for b in pat["boxes"]]
    check_ports(c, pat, "top")

    # ---- parameters
    params = {v["parameter_longname"]: b for b in boxes if (v := vo_of(b))}
    c.ok(set(params) == set(expect), f"parameters differ: {set(params) ^ set(expect)}")
    for long, (cls, var, short, typ, rng, init, vis, rect) in expect.items():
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
            c.ok(v["parameter_enum"] == OO and b["automation"] == "Off" and b["automationon"] == "On" and b["mode"] == 1, f"{long}: switch")
        c.ok((b.get("presentation_rect") if b.get("presentation") else None) == rect, f"{long}: rect {b.get('presentation_rect')}")
        c.ok(b.get("parameter_enable") == 1 or b["maxclass"] == "newobj", f"{long}: not a parameter")
        c.ok(v["parameter_info"] and v["parameter_info"] == b["annotation"], f"{long}: info text")
        c.ok(v["parameter_annotation_name"] == b["annotation_name"] == long, f"{long}: info title")
        c.ok(len(v["parameter_info"]) < 260 and not re.search(r"\(R\d", v["parameter_info"]), f"{long}: info text too long or with a decision number")
        c.ok(pat["parameters"].get(b["id"]) == [long, short, 0], f"{long}: not in the patcher's list")
    names = [b["varname"] for b in boxes if b.get("varname")]
    c.ok(len(names) == len(set(names)), "a scripting name twice")

    # ---- the face
    ui = {b["filename"]: b for b in boxes if b["maxclass"] == "v8ui"}
    c.ok({k: b["presentation_rect"] for k, b in ui.items()} == FACES[path.name], "v8ui boxes")
    for b in ui.values():
        c.ok(b["annotation"] and b["annotation_name"] and b["parameter_enable"] == 0, f"{b['filename']}: info text")
    shown = [b for b in boxes if b.get("presentation")]
    ctl = [b for b in shown if b["maxclass"].startswith("live.")]
    for b in shown:
        x, y, w, h = b["presentation_rect"]
        c.ok(x >= 0 and y >= 0 and x + w <= width and y + h <= 169, f"{b['varname']}: outside the device")
        c.ok(all(v == int(v) for v in (x, y, w, h)), f"{b['varname']}: not on whole pixels")
    for b in ctl:
        c.ok(min(b["presentation_rect"][2:]) >= 13, f"{b['varname']}: smaller than 13 px")
        c.ok(b.get("jspainterfile") == "riffle_paint_row.js", f"{b['varname']}: painter")
    for a, b in itertools.combinations(ctl, 2):
        ax, ay, aw, ah = a["presentation_rect"]
        bx, by, bw, bh = b["presentation_rect"]
        c.ok(ax + aw <= bx or bx + bw <= ax or ay + ah <= by or by + bh <= ay, f"{a['varname']} and {b['varname']} overlap")
    last_ctl = max(i for i, b in enumerate(boxes) if b in ctl)
    first_ui = min(i for i, b in enumerate(boxes) if b["maxclass"] == "v8ui")
    c.ok(last_ctl < first_ui, "z-order: a control lies behind the face")

    # ---- names, clock, notes
    tx = texts(pat)
    for t in tx:
        w = t.split()
        if w[0] in ("buffer~", "peek~", "dict"):
            c.ok(w[1].startswith("---"), f"{t}: not a device-local name")
        if w[0] in ("send", "receive"):
            c.ok(re.fullmatch(r"riffle-[A-H]-(down|up)", w[1]) is not None, f"{t}: name of a bus")
    c.ok(not any(t.split()[0] in ("loadbang", "loadmess", "makenote", "pipe", "adc~", "dac~") for t in tx), "an object that must not be here")
    c.ok(tx.count("metro @interval 10 ticks @quantize 10 ticks") == 1 and tx.count("plugsync~") == 1, "clock")
    c.ok(not any(re.search(r"(^|[^\\]),|<<|>>", t) for t in tx if t.split()[0] in ("expr", "if")), "expr: a comma without a backslash, or a shift")
    down, up = ([t for t in tx if re.search(rf"^{k} riffle-.-{d}$", t)] for k, d in (("send", "down"), ("send", "up")))
    if width > 100:
        c.ok(len(down) == 8 and not up and sum(t.startswith("receive") for t in tx) == 16, "buses of the main device")
    else:
        c.ok(len(up) == 8 and not down and sum(t.startswith("receive") and t.endswith("down") for t in tx) == 8, "buses of the port")
    voices = [b for b in boxes if re.fullmatch(r"p voice\d", str(b.get("text")))]
    c.ok(len(voices) == (8 if width > 100 else 1), "number of voices")

    # no script between the clock and the notes: take the v8 boxes away, the way must still be there; and nothing else leads to noteout
    by = {b["id"]: b for b in boxes}
    out_of: dict[str, list] = {}
    into: dict[str, list] = {}
    for ln in pat["lines"]:
        (s, o), (d, i) = ln["patchline"]["source"], ln["patchline"]["destination"]
        out_of.setdefault(s, []).append((o, d, i))
        into.setdefault(d, []).append((s, o, i))
    clock = next(b["id"] for b in boxes if b.get("text") == "p clock")
    noteout = next(b["id"] for b in boxes if b.get("text") == "noteout")
    seen, todo = {clock}, [clock]
    while todo:
        for _, d, _ in out_of.get(todo.pop(), []):
            if d not in seen and by[d]["maxclass"] != "v8ui" and not str(by[d].get("text")).startswith("v8 "):
                seen.add(d)
                todo.append(d)
    c.ok(noteout in seen, "no way from the clock to the notes without a script")
    c.ok({by[s].get("text") for s, _, _ in into[noteout]} == {v["text"] for v in voices}, "something other than a voice plays notes")
    for v in voices:
        ends = [s for s, _, i in into[v["id"]] if i == 3]
        c.ok(len(ends) == 1, f"{v['text']}: no way to end its note")
        srcs = {str(by[s].get("text")) for s, _, _ in into[ends[0]]}
        srcs |= {str(by[q].get("text")) for s, _, _ in into[ends[0]] if by[s].get("text") == "t b b" for q, _, _ in into[s]}
        c.ok({"p player", "freebang"} <= srcs, f"{v['text']}: flush from {srcs}")

    # switching off closes a gate at once, in front of the notes; the letter only counts when it changes; the ports hear nobody at first
    cl = next(b for b in boxes if b.get("text") == "p clock")["patcher"]
    ct = {b["box"]["id"]: str(b["box"].get("text", b["box"]["maxclass"])) for b in cl["boxes"]}
    cw = {(ct[ln["patchline"]["source"][0]], ln["patchline"]["source"][1], ct[ln["patchline"]["destination"][0]], ln["patchline"]["destination"][1]) for ln in cl["lines"]}
    c.ok({("inlet", 0, "t i i i", 0), ("t i i i", 2, "gate", 0), ("t i i i", 1, "sel 0 1", 0), ("t i i i", 0, "deferlow", 0), ("* 10", 0, "gate", 1),
          ("gate", 0, "change -999999", 0)} <= cw, "clock: the gate at off")
    c.ok([w for w in cw if w[2] == "change -999999" and w[0] != "gate"] == [("set -999999", 0, "change -999999", 0)], "clock: a way around the gate")
    grp = next(b["id"] for b in boxes if b.get("varname") == "group")
    c.ok([by[d].get("text") for _, d, _ in out_of[grp]] == ["change -1"], "the letter counts only when it changes")
    c.ok(("gate 1 0" in tx) == (width > 100) and "gate 1 1" not in tx, "the ports hear nobody before the script has listened")

    # ---- load order
    this = [b for b in boxes if b.get("text") == "live.thisdevice"]
    c.ok(len(this) == 1, "one live.thisdevice")
    init = next(d for o, d, _ in out_of[this[0]["id"]] if o == 0)
    c.ok(by[init]["text"] == "t b b b b b", "init chain")
    order = [[str(by[d].get("text", by[d].get("varname"))) for o, d, _ in out_of[init] if o == k] for k in range(5)]
    c.ok(any(t.startswith("buffers ---rfscore ---rfmag") for t in order[4]), "buffers first")
    c.ok("ready" in order[2] and "i 1" in order[1] and "getstate" in order[0], "values, then the script, then the clock")
    for long, (cls, var, *_rest) in expect.items():
        if cls in (N,):
            c.ok(any(o == 3 and by[d].get("varname") == var for o, d, _ in out_of[init]), f"{long}: no value at load")

    # ---- Push banks, files
    for b in pat["parameters"]["parameterbanks"].values():
        for n in b["parameters"] + b["buttons"]:
            c.ok(n == "-" or (n in expect and expect[n][6] is None), f"Push bank {b['name']}: {n}")
        c.ok(len(b["parameters"]) == 8 and len(b["buttons"]) == 8, f"Push bank {b['name']}")
    code = pat["project"]["contents"]["code"]
    need = runtime_files(pat["boxes"])
    c.ok(sorted(code) == need and all(v == {"kind": "javascript", "local": 1} for v in code.values()), f"project list {sorted(code)} != {need}")
    for f in need:
        c.ok((DEVICE / f).exists(), f"{f} does not exist")
    return c


def main() -> int:
    res = [check(DEVICE / "Riffle.amxd", MAIN, 720.0, "Riffle"), check(DEVICE / "Riffle Port.amxd", PORT, 72.0, "Riffle Port")]
    for c in res:
        for e in c.errors:
            print(f"check_shell: {e}")
    if any(c.errors for c in res):
        return 1
    print("check_shell: OK (" + ", ".join(f"{c.name}: {c.n} checks" for c in res) + ")")
    return 0


if __name__ == "__main__":
    sys.exit(main())
