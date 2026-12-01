#!/usr/bin/env python3
"""Bootstrap of the variant shell `tg C.amxd` ("Chord", docs/variant-c.md, docs/variants-ideas.md §4): an
instrument where MIDI notes switch tg's eight nodes on, built on the engine `gen~ @gen tg_c`.

Imports tg A's generator (bootstrap_shell.py; never edited) for its helpers, box conventions, the reverb
table and the template handling, and builds C's own patch with them:
- the face, 918 x 169 (variants-ideas.md §4): the Voices panel as A with the first page called Ratio and,
  in place of the Sync menus, the Note row (a v8ui, tg_c_notes.js); Trig off the face; the Perform panel
  X · Y / FM · AM (depth dials in place of the FM and Read curves) / Mode · Glide (in place of Sync Length
  and Phase); the Reverb panel as A; the Out panel two columns wide: Attack · Damping / Release · Output /
  Velocity · Run / DC, the meter at its right edge;
- MIDI: notein -> pack i i -> v8 tg_c_alloc.js (the lowest free node; all eight held: the oldest is stolen)
  -> route 1 .. 8 -> per node t l l -> the pitch first (prepend nt<k>), then the velocity / 127 (prepend
  gt<k>), into gen~, the Note row and the scope; bendin -> +-2 semitones (prepend bend); the mod wheel
  (ctlin 1) -> prepend modw; a change of Mode sends `flush` to the allocator (every held node released);
- the displays tg_c_voices.js, tg_c_scope.js, tg_c_notes.js wired as A's (docs/shell-interface.md), plus
  `mode`, `nt<k>`, `gt<k>` to the displays that use them; buffer~ ---tgstate with 56 frames (48 - 55: the
  envelopes, gen/tg_c.genexpr);
- C's default state: the chain (node k reads node k - 1 for its frequency, node 1 the empty slot; every amp
  read on the empty slot), ratios ×1, FM 50 %, AM 0, Attack 5 ms, Release 400 ms; the init chain bangs every
  control that is not a live.text, so the engine gets the shell's values at load;
- Push banks; the device project listing every runtime file.

The unfrozen .amxd is the source of truth once the user edits it in Max: this script refuses to overwrite an
existing file unless --force is given.

Usage: python3 devices/tg/scripts/bootstrap_shell_c.py [--template PATH] [--out PATH] [--force]
       python3 devices/tg/scripts/bootstrap_shell_c.py --list-params
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bootstrap_shell as A  # noqa: E402

OUT_FILE = "tg C.amxd"
TITLE = "tg C"
GEN = "tg_c"
WIDTH = 918.0
NV = A.NV
r = A.r
DIAL_H, LINE_H, LABEL_H = A.DIAL_H, A.LINE_H, A.LABEL_H
STATE_FRAMES = 56   # gen/tg_c.genexpr writes the envelopes into frames 48 - 55
ALLOC = "tg_c_alloc.js"  # the note-to-node allocator (js/src/tg_c_alloc.ts, alloc_model.ts)

# ---- default state (docs/variant-c.md; test/host/check_renders_c.py --default-args renders the same) -------
RATIOS = ["÷8", "÷4", "÷3", "÷2", "×1", "×1.5", "×2", "×3", "×4", "×5", "×6", "×7", "×8", "×9", "×12", "×16"]
RATIO_ONE = 4
ALT = 0.504          # the Read Curve (not on tg C's face; the engine keeps A's default)


def ratio_value(k: int) -> float:
    """FM-channel value at the centre of ratio step k (gen/tg_c.genexpr: floor(v 16))."""
    return (k + 0.5) / 16


def corr(x: float, s: float) -> float:
    x = max(0.0, x)
    return (1 - s) * x ** 4 + s * x ** 0.25


def inverse_read(p: float, alt: float = ALT) -> float:
    if p <= 0:
        return 0.0
    if p >= 8:
        return 1.0
    a, b = 0.0, 1.0
    for _ in range(60):
        m = (a + b) / 2
        if 8 * corr(m, alt) < p:
            a = m
        else:
            b = m
    return (a + b) / 2


def chain_freq_reads() -> list[float]:
    """Node 1 reads the empty slot (8), node k reads node k - 1 (slot k - 2)."""
    return [1.0] + [round(inverse_read(k - 2), 6) for k in range(2, NV + 1)]


DEFAULT = {"fm": [ratio_value(RATIO_ONE)] * NV, "fr": chain_freq_reads(), "ar": [1.0] * NV, "bd": [0.5] * NV}

# ---- face data ------------------------------------------------------------------------------------------
CHANNELS = [
    ("fm", "Ratio", "Ratio",
     "The frequency ratio of node {k} against its key, in 16 steps from ÷8 to ×16 (×1: the key itself). "
     "In Drone mode this is the node's free FM rate, as in tg A (whose default is 0.5)."),
    ("fr", "Freq Read", "FreqRd",
     "Which node's sound bends the pitch of node {k}: where it reads its frequency modulation in the shared "
     "table. A node without a note writes silence, so reading it changes nothing. Near the top it reads the "
     "empty slot and plays unmodulated."),
    ("ar", "Amp Read", "AmpRd",
     "Which node's sound shapes the loudness of node {k} (with the AM dial). Near the top it reads the empty "
     "slot."),
    ("bd", "Band", "Band",
     "The band-pass filter of node {k}, as an offset from its key: the middle sits on the key, the ends four "
     "octaves below or above. In Drone mode it is the filter's pitch, as in tg A."),
]
TAB_ITEMS = ["Ratio", "Freq", "Amp", "Band"]
MODES = ["Poly", "Stack", "Drone"]

DEVICE_INFO = ("tg C plays tg's network of eight modulating voices from the keyboard: each note switches one "
               "node on, and a node without a note is silent, so whoever reads it is unmodulated. One key is a "
               "plain tone; every further key adds a modulator, and the intervals you hold become the timbre. "
               "The order of your keys decides who modulates whom. Ratio, Freq Read, Amp Read and Band set each "
               "node; FM and AM set the depth of the modulation; Mode switches between Poly, Stack (one key "
               "plays all eight nodes) and Drone (tg A). Inspired by the Reaktor ensemble TG-1S.")
VOICES_INFO = ("One column per node: its oscillator at the top, the shared table with the read heads (blue: "
               "frequency, pink: amplitude) and the bars of the selected page. A sounding node's column lights "
               "up. On the Ratio page each bar shows its ratio and snaps to the 16 steps; a double-click sets "
               "×1 there and 0.5 on the other pages. Drag to draw (Shift: a line, Cmd: one bar finely).")
SCOPE_INFO = ("SCOPE: every node as a dot at its frequency read (x) and amplitude read (y); consonant chords "
              "draw closed figures. Drag in the square to move X and Y; a double-click or Center returns them "
              "to the centre. NET: who reads whom; click a node to select it.")
NOTES_INFO = ("The note each node plays, in Live's names (C3 = middle C, MIDI 60): bright while its key is held, "
              "fading in the release. A new key takes the lowest free node, so the order of your keys decides "
              "which node plays which note and who modulates whom.")


def controls() -> list[A.Ctl]:
    """Every live.* parameter of tg C's face."""
    C: list[A.Ctl] = []
    both = ("voices", "scope")
    C.append(A.Ctl("live.tab", "edit_channel", r(8, 35, 38, 60), A.enm(
        "Edit Channel", "Channel", TAB_ITEMS, 0,
        "Which page the bars and the Value row show and edit: Ratio, Freq Read, Amp Read or Band.",
        invisible=A.STORED_ONLY),
        extra={"num_lines_patching": 4, "num_lines_presentation": 4, "multiline": 1, "livemode": 1}))
    for ci, (key, long, short, info) in enumerate(CHANNELS):
        for k in range(NV):
            C.append(A.Ctl("live.numbox", f"v_{key}_{k + 1}", r(A.col_x(k), 104, 34, LINE_H), A.flt(
                f"{k + 1} {long}", f"{k + 1} {short}", 0.0, 1.0, DEFAULT[key][k], info.format(k=k + 1)),
                gen=f"{key}{k + 1}", disp=both, hidden=ci != 0))
    for k in range(NV):
        C.append(A.Ctl("live.dial", f"lvl_{k + 1}", r(A.col_x(k) + 4, 121, 25, 23), A.flt(
            f"{k + 1} Level", f"{k + 1} Level", 0.0, 1.0, 1.0,
            f"Level of node {k + 1}. The node writes its sound into the table at this level too, so turning "
            "it down also weakens what it does to the others."),
            gen=f"lvl{k + 1}", disp=both, extra={"appearance": 1, "showname": 0, "shownumber": 0}))
    C.append(A.Ctl("live.tab", "edit_mode", r(340, 7, 30, 45), A.enm(
        "Edit Mode", "Edit Mode", A.EDIT_MODES, 0,
        "What a drag on the bars does: Draw sets the bars under the mouse, Morph moves all bars by the same "
        "amount, Rand moves the other bars by random amounts up or down.", invisible=A.STORED_ONLY),
        extra={"num_lines_patching": 3, "num_lines_presentation": 3, "multiline": 1, "livemode": 1}))
    C.append(A.Ctl("live.tab", "display_view", None, A.enm(
        "Display View", "View", A.VIEWS, 0,
        "What the right-hand display shows: the scope of the read positions or the network of who reads "
        "whom (SCOPE · NET in its header).", invisible=A.STORED_ONLY),
        extra={"num_lines_patching": 1, "num_lines_presentation": 1, "multiline": 0}))
    # ---- perform panel ----
    xy = ("Moves the X/Y point that scales all four pages of every node at once; at the centre nothing "
          "changes. Towards the Ratio corner the ratios climb. Drag in the scope to move X and Y together.")
    C.append(A.Ctl("live.dial", "macx", r(550, 6, 52, DIAL_H), A.flt("Macro X", "X", 0.0, 0.7, 0.35355, xy),
                   gen="macx", disp=("scope",)))
    C.append(A.Ctl("live.dial", "macy", r(604, 6, 52, DIAL_H), A.flt("Macro Y", "Y", 0.0, 0.7, 0.35355, xy),
                   gen="macy", disp=("scope",)))
    C.append(A.Ctl("live.dial", "fmdepth", r(550, 58, 52, DIAL_H), A.flt(
        "FM Depth", "FM", 0.0, 100.0, 50.0,
        "How far a node's pitch swings with the node it reads: at 100 % down to silence and up to twice "
        "the pitch. Soft notes modulate less. The mod wheel adds to it.", unitstyle=A.U_PCT),
        gen="fmd", scale=0.01))
    C.append(A.Ctl("live.dial", "amdepth", r(604, 58, 52, DIAL_H), A.flt(
        "AM Depth", "AM", 0.0, 100.0, 0.0,
        "How much a node's loudness follows the node it reads on the Amp page: at 0 % the amp reads do "
        "nothing.", unitstyle=A.U_PCT), gen="amd", scale=0.01))
    C.append(A.Ctl("live.numbox", "mode", r(550, 147, 52, LINE_H), A.enm(
        "Mode", "Mode", MODES, 0,
        "Poly: every key switches on the lowest free node at its pitch. Stack: one key plays all eight nodes, "
        "each at its ratio, the most recent key wins (legato with Glide). Drone: tg A's engine, the nodes run "
        "free without notes, and the Ratio bars act as tg A's FM values (tg A's default is 0.5 on every bar; "
        "the ×1 default here, 0.28, gives a slower network). Changing the mode releases every held note."), gen="mode", disp=("voices", "scope", "notes")))
    C.append(A.Ctl("live.numbox", "glide", r(604, 147, 52, LINE_H), A.flt(
        "Glide", "Glide", 0.0, 1000.0, 0.0,
        "Stack mode: the time the nodes take to slide to a new key while another is still held.",
        unitstyle=A.U_CUSTOM, units="%0.0f ms", exponent=3.0), gen="glide"))
    # ---- reverb panel: A's table ----
    for var, long, short, lo, hi, init, us, units, gen, scale, info, rect in A.REVERB:
        cls = "live.dial" if rect[3] == DIAL_H else "live.numbox"
        C.append(A.Ctl(cls, var, r(*rect), A.flt(long, short, lo, hi, init, info, unitstyle=us, units=units),
                       gen=gen, scale=scale))
    # ---- out panel ----
    C.append(A.Ctl("live.dial", "attack", r(782, 6, 52, DIAL_H), A.flt(
        "Attack", "Attack", 1.0, 2000.0, 5.0,
        "How long a node takes to rise when its key goes down. Its modulation onto the others rises with it.",
        unitstyle=A.U_CUSTOM, units="%0.0f ms", exponent=4.0), gen="att"))
    C.append(A.Ctl("live.dial", "release", r(782, 58, 52, DIAL_H), A.flt(
        "Release", "Release", 10.0, 10000.0, 400.0,
        "How long a node takes to fade (to -60 dB) after its key is released; while it fades it still "
        "modulates the nodes that read it.", unitstyle=A.U_MS, exponent=4.0), gen="rel"))
    C.append(A.Ctl("live.dial", "damping", r(836, 6, 52, DIAL_H), A.flt(
        "Damping", "Damping", 2.302585, 23025.85, 2302.585,
        "Release of each node's peak normaliser (time to −20 dB). Short times pull every node straight back "
        "to full level, dense and hard; long times let a loud moment hold a node down for a while.",
        unitstyle=A.U_MS, exponent=6.0), gen="damping"))
    C.append(A.Ctl("live.dial", "output", r(836, 58, 52, DIAL_H), A.flt(
        "Output", "Output", -48.0, 0.0, -6.0, "Output level of the device.", unitstyle=A.U_DB), gen="outdb"))
    C.append(A.Ctl("live.numbox", "velocity", r(782, 147, 52, LINE_H), A.flt(
        "Velocity", "Velocity", 0.0, 100.0, 100.0,
        "How much the key velocity matters: at 100 % the softest note is 24 dB quieter and modulates 40 % "
        "less than the hardest; at 0 % every note plays at full strength.", unitstyle=A.U_PCT),
        gen="velsens", scale=0.01))
    C.append(A.Ctl("live.text", "run", r(836, 128, 52, LINE_H), A.enm(
        "Run", "Run", ["Off", "On"], 1,
        "Runs the nodes. Switching it on starts the network afresh from a quiet state."),
        gen="on", extra={"mode": 1, "text": "Run", "texton": "Run"}))
    C.append(A.Ctl("live.text", "dc", r(836, 147, 52, LINE_H), A.enm(
        "DC Block", "DC", ["Off", "On"], 1, "Removes any DC offset from the output."),
        gen="dcblock", extra={"mode": 1, "text": "DC", "texton": "DC"}))
    return C


PANELS = [(r(4, 4, 370, 161), "panel_voices"), (r(378, 4, 164, 161), "panel_scope"),
          (r(546, 4, 112, 161), "panel_perform"), (r(662, 4, 112, 161), "panel_reverb"),
          (r(778, 4, 136, 161), "panel_out")]
VOICES_RECT = r(48, 7, 288, 94)
SCOPE_RECT = r(380, 6, 160, 157)
NOTES_RECT = r(48, 147, 288, 15)
METERS = [(r(894, 8, 6, 153), "meter_l", 0), (r(902, 8, 6, 153), "meter_r", 1)]


def labels(by_var: dict[str, A.Ctl]) -> list[A.Label]:
    def tip(var: str) -> tuple[str, str]:
        vo = by_var[var].vo
        return vo["parameter_longname"], vo["parameter_info"]
    osc = ("Oscillators", "Each node's raw oscillator, drawn in the strip at the top of the display.")
    table = ("Table", "The shared table: every node writes its sound into one slot (brightness); a node without "
                      "a note writes silence. The heads show where the nodes read (blue: frequency, pink: "
                      "amplitude).")
    value = ("Value", "The selected page's eight values, one per node: type, drag or map them. The bars above "
                      "edit the same parameters.")
    level = ("Level", "The level of each node (its value shows in the scope's footer while you hover the node).")
    note = ("Note", NOTES_INFO)
    xyf = ("X/Y Factor", "How much the X/Y point scales the selected page right now (×1.00 at the centre).")
    reverb = ("Reverb", "A reverb after the nodes, part of the instrument's sound: Size, Decay, Mod, Mix and the "
                        "two damping filters inside its loop.")
    return [
        A.Label("Osc", r(8, 4, 38, LABEL_H), "lbl_osc", 0, osc),
        A.Label("Table", r(8, 16, 38, LABEL_H), "lbl_table", 0, table),
        A.Label("Value", r(8, 103, 38, LABEL_H), "lbl_value", 0, value),
        A.Label("Level", r(8, 125, 38, LABEL_H), "lbl_level", 0, level),
        A.Label("Note", r(8, 146, 38, LABEL_H), "lbl_note", 0, note),
        A.Label("XY", r(340, 54, 30, LABEL_H), "lbl_xy", 1, xyf),
        A.Label("×1.00", r(340, 68, 30, LABEL_H), "lbl_xyfactor", 1, xyf),
        A.Label("Mode", r(550, 128, 52, LABEL_H), "lbl_mode", 1, tip("mode")),
        A.Label("Glide", r(604, 128, 52, LABEL_H), "lbl_glide", 1, tip("glide")),
        A.Label("Reverb", r(666, 109, 52, LABEL_H), "lbl_reverb", 0, reverb),
        A.Label("Lo Cut", r(666, 128, 52, LABEL_H), "lbl_locut", 1, tip("rv_locut")),
        A.Label("Hi Cut", r(720, 128, 52, LABEL_H), "lbl_hicut", 1, tip("rv_hicut")),
        A.Label("Velocity", r(782, 128, 52, LABEL_H), "lbl_velocity", 1, tip("velocity")),
    ]


def banks() -> list[tuple[str, list[str], list[str]]]:
    per = lambda fmt: [fmt.format(k=k) for k in range(1, NV + 1)]  # noqa: E731
    return [
        ("Main", ["FM Depth", "AM Depth", "Attack", "Release", "Damping", "Output", "Macro X", "Macro Y"],
         ["Run", "DC Block"]),
        ("Play", ["Mode", "Glide", "Velocity", "FM Depth", "AM Depth", "Attack", "Release", "Output"], []),
        ("Reverb", ["Reverb Size", "Reverb Decay", "Reverb Mod", "Reverb Mix", "Reverb Lo Cut", "Reverb Hi Cut",
                    "Damping", "Output"], []),
        ("Ratio", per("{k} Ratio"), []),
        ("Freq Read", per("{k} Freq Read"), []),
        ("Amp Read", per("{k} Amp Read"), []),
        ("Band", per("{k} Band"), []),
        ("Level", per("{k} Level"), []),
    ]


def visible_rows(channel: int) -> dict[str, bool]:
    return {f"v_{key}_{k + 1}": ci == channel for ci, (key, *_) in enumerate(CHANNELS) for k in range(NV)}


def build(template: dict) -> dict:
    pat = template["patcher"]
    plugout = next(b["box"] for b in pat["boxes"] if b["box"].get("text") == "plugout~")
    C = controls()
    by_var = {c.var: c for c in C}
    p = A.Patch()

    # ---- panels (background layer, first in the box order) ----
    for rect, var in PANELS:
        p.add({"maxclass": "panel", "varname": var, "numinlets": 1, "numoutlets": 0, "background": 1,
               "mode": 0, "border": 0, "rounded": 4, "bgcolor": A.PANEL_FILL, "bgfillcolor": A.PANEL_FILL,
               "patching_rect": A.prect(rect), "presentation": 1, "presentation_rect": rect})

    # ---- face controls ----
    ids: dict[str, str] = {}
    for c in C:
        box: dict = {"maxclass": c.cls, "varname": c.var, "fontname": A.FONT, "fontsize": A.FS,
                     "numinlets": 1, "numoutlets": len(A.OUTS[c.cls]), "outlettype": A.OUTS[c.cls],
                     "parameter_enable": 1}
        if c.rect is not None:
            box.update({"patching_rect": A.prect(c.rect), "presentation": 1, "presentation_rect": c.rect,
                        "jspainterfile": A.PAINTER[c.cls]})
        else:
            box["patching_rect"] = [1560.0, 640.0, 60.0, 15.0]
        if c.cls == "live.dial":
            box.update({"showname": 1, "shownumber": 1})
        if c.cls == "live.text" and c.extra.get("mode") == 1:
            box["outputmode"] = 1
        box.update(c.extra)
        if c.cls == "live.text":
            box["automation"], box["automationon"] = c.vo["parameter_enum"]
        if c.hidden:
            box["hidden"] = 1
        box["saved_attribute_attributes"] = {"valueof": c.vo}
        ids[c.var] = p.add(A.annotate(box))

    # ---- displays ----
    def v8ui(fname: str, rect: list[float], var: str, nout: int, title: str, text: str) -> str:
        return p.add(A.annotate({
            "maxclass": "v8ui", "filename": fname, "embed": 0, "border": 0, "numinlets": 1, "numoutlets": nout,
            "outlettype": [""] * nout, "parameter_enable": 0, "patching_rect": A.prect(rect), "presentation": 1,
            "presentation_rect": list(rect), "varname": var,
            "textfile": {"filename": fname, "flags": 0, "embed": 0, "autowatch": 1}}, title, text))
    voices = v8ui("tg_c_voices.js", VOICES_RECT, "voices", 4, "Nodes", VOICES_INFO)
    scope = v8ui("tg_c_scope.js", SCOPE_RECT, "scope", 3, "Scope", SCOPE_INFO)
    notes = v8ui("tg_c_notes.js", NOTES_RECT, "notes", 0, "Note", NOTES_INFO)
    disp_ids = {"voices": voices, "scope": scope, "notes": notes}

    meter_ids = []
    for rect, var, outlet in METERS:
        meter_ids.append((p.add(A.annotate({
            "maxclass": "live.meter~", "numinlets": 1, "numoutlets": 2, "outlettype": ["float", "int"],
            "patching_rect": A.prect(rect), "presentation": 1, "presentation_rect": rect, "varname": var},
            *A.METER_INFO[outlet])), outlet))

    label_ids: dict[str, str] = {}
    for lb in labels(by_var):
        p.add(A.annotate({"maxclass": "ubutton", "varname": lb.var + "_tip", "handoff": "", "hilite": 0,
                          "numinlets": 1, "numoutlets": 4, "outlettype": ["bang", "bang", "", "int"],
                          "parameter_enable": 0, "patching_rect": A.prect(lb.rect), "presentation": 1,
                          "presentation_rect": list(lb.rect)}, *lb.tip))
        label_ids[lb.var] = p.add({
            "maxclass": "live.comment", "text": lb.text, "numinlets": 1, "numoutlets": 0,
            "patching_rect": A.prect(lb.rect), "presentation": 1, "presentation_rect": list(lb.rect),
            "fontname": A.FONT, "fontsize": A.FS, "textjustification": lb.just, "varname": lb.var})

    # ---- engine ----
    p.boxes.append({"box": {**plugout, "id": "obj-plugout", "patching_rect": [40.0, 1000.0, 120.0, 22.0]}})
    gen = p.obj(f"gen~ @gen {GEN} @tgstate ---tgstate @tgscope ---tgscope", 40.0, 940.0, 4,
                ["signal", "signal", "signal", "signal"], w=360.0)
    p.obj(f"buffer~ ---tgstate @samps {STATE_FRAMES} 1", 440.0, 940.0, 1, ["float", "bang"], w=200.0)
    p.obj("buffer~ ---tgscope @samps 2048 2", 440.0, 970.0, 1, ["float", "bang"], w=200.0)
    p.wire(gen, 0, "obj-plugout", 0)
    p.wire(gen, 1, "obj-plugout", 1)
    for mid, outlet in meter_ids:
        p.wire(gen, outlet, mid, 0)
    # tempo and transport (engine-interface.md §2), as A
    phasor = p.obj("plugphasor~", 40.0, 820.0, 1, ["signal", "list"], w=90.0)
    psync = p.obj("plugsync~", 160.0, 820.0, 1, ["int", "int", "int", "float", "list", "float", "float", "int",
                                                 "int"], w=200.0)
    p.wire(phasor, 0, gen, 0)
    for outlet, inlet, x in ((6, 1, 160.0), (0, 2, 240.0), (5, 3, 320.0)):
        s = p.obj("sig~", x, 870.0, 1, ["signal"])
        p.wire(psync, outlet, s, 0)
        p.wire(s, 0, gen, inlet)

    # ---- MIDI: notes -> nodes (the allocator), bend, mod wheel ----
    # notein -> pack i i -> the allocator (v8 tg_c_alloc.js: the lowest free node, the oldest stolen; poly
    # hands out its voices in rotation, Live test 2026-12-01 round 4) -> "node pitch velocity"
    notein = p.obj("notein", 40.0, 520.0, 1, ["int", "int", "int"])
    pk = p.obj("pack i i", 40.0, 550.0, 2, [""], w=60.0)
    p.wire(notein, 1, pk, 1)    # velocity first (notein outputs right to left), 0 = note-off
    p.wire(notein, 0, pk, 0)    # then the pitch, which sends the pair
    alloc = p.obj(f"v8 {ALLOC}", 40.0, 580.0, 1, [""], w=110.0)
    p.wire(pk, 0, alloc, 0)
    rt = p.obj("route 1 2 3 4 5 6 7 8", 40.0, 610.0, 9, [""] * 9, w=150.0)
    p.wire(alloc, 0, rt, 0)
    note_pre: list[tuple[str, str]] = []
    for k in range(NV):
        x = 40.0 + 130.0 * k
        tl = p.obj("t l l", x, 640.0, 1, ["", ""])
        p.wire(rt, k, tl, 0)
        up_n = p.obj("unpack i i", x, 670.0, 1, ["int", "int"], w=70.0)
        up_g = p.obj("unpack i i", x + 60.0, 700.0, 1, ["int", "int"], w=70.0)
        p.wire(tl, 1, up_n, 0)  # right outlet first: the pitch reaches gen~ before the gate
        p.wire(tl, 0, up_g, 0)
        pre_n = p.obj(f"prepend nt{k + 1}", x, 730.0, 1, [""], w=80.0)
        div = p.obj("/ 127.", x + 60.0, 730.0, 2, ["float"], w=50.0)
        pre_g = p.obj(f"prepend gt{k + 1}", x + 60.0, 760.0, 1, [""], w=80.0)
        p.wire(up_n, 0, pre_n, 0)
        p.wire(up_g, 1, div, 0)
        p.wire(div, 0, pre_g, 0)
        for pre in (pre_n, pre_g):
            p.wire(pre, 0, gen, 0)
            p.wire(pre, 0, notes, 0)
            p.wire(pre, 0, scope, 0)
        note_pre.append((pre_n, pre_g))
    bend = p.obj("bendin", 1100.0, 520.0, 1, ["int", "int"])
    bsub = p.obj("- 64", 1100.0, 550.0, 2, ["int"])
    bmul = p.obj("* 0.03125", 1100.0, 580.0, 2, ["float"], w=70.0)   # 64 steps = 2 semitones
    bpre = p.obj("prepend bend", 1100.0, 610.0, 1, [""], w=90.0)
    p.wire(bend, 0, bsub, 0)
    p.wire(bsub, 0, bmul, 0)
    p.wire(bmul, 0, bpre, 0)
    p.wire(bpre, 0, gen, 0)
    mw = p.obj("ctlin 1", 1220.0, 520.0, 1, ["int", "int"])
    mdiv = p.obj("/ 127.", 1220.0, 550.0, 2, ["float"], w=50.0)
    mpre = p.obj("prepend modw", 1220.0, 580.0, 1, [""], w=90.0)
    p.wire(mw, 0, mdiv, 0)
    p.wire(mdiv, 0, mpre, 0)
    p.wire(mpre, 0, gen, 0)
    # a change of Mode releases every held node (the allocator's flush: note-offs for all held nodes)
    mtb = p.obj("t b", 1340.0, 520.0, 1, ["bang"])
    flush = p.msg("flush", 1340.0, 550.0)
    p.wire(ids["mode"], 0, mtb, 0)
    p.wire(mtb, 0, flush, 0)
    p.wire(flush, 0, alloc, 0)

    # ---- parameters -> gen~ and the displays ----
    k_logic = 0
    for c in C:
        if not c.gen:
            continue
        x, y = 40.0 + (k_logic % 10) * 140.0, 1500.0 + (k_logic // 10) * 60.0
        k_logic += 1
        src = ids[c.var]
        if c.scale is not None:
            sc = p.obj(f"* {c.scale}", x, y, 2, ["float"])
            p.wire(src, 0, sc, 0)
            src = sc
        pre = p.obj(f"prepend {c.gen}", x, y + 28.0, 1, [""], w=110.0)
        p.wire(src, 0, pre, 0)
        p.wire(pre, 0, gen, 0)
        for d in c.disp:
            p.wire(pre, 0, disp_ids[d], 0)

    for i, (var, name, disp) in enumerate((("edit_channel", "channel", voices), ("edit_mode", "editmode", voices),
                                           ("display_view", "view", scope))):
        pre = p.obj(f"prepend {name}", 1400.0 + 130.0 * i, 600.0, 1, [""], w=110.0)
        p.wire(ids[var], 0, pre, 0)
        p.wire(pre, 0, disp, 0)

    tp = p.obj("thispatcher", 1400.0, 760.0, 1, ["", ""], w=90.0)
    csel = p.obj("sel 0 1 2 3", 1400.0, 680.0, 5, ["bang"] * 4 + [""], w=90.0)
    p.wire(ids["edit_channel"], 0, csel, 0)
    for ci in range(len(CHANNELS)):
        text = ", ".join(f"script {'show' if v else 'hide'} {var}" for var, v in visible_rows(ci).items())
        m = p.msg(text, 1400.0 + 160.0 * ci, 720.0, w=150.0)
        p.wire(csel, ci, m, 0)
        p.wire(m, 0, tp, 0)

    # ---- display outlets ----
    p.wire(voices, 0, gen, 0)
    twin_names = [f"{key}{k + 1}" for key, *_ in CHANNELS for k in range(NV)]
    troute = p.obj("route " + " ".join(twin_names), 900.0, 400.0, len(twin_names) + 1,
                   [""] * (len(twin_names) + 1), w=700.0)
    p.wire(voices, 1, troute, 0)
    for i, name in enumerate(twin_names):
        p.wire(troute, i, ids[f"v_{name[:2]}_{name[2:]}"], 0)
    p.wire(voices, 2, scope, 0)
    p.wire(scope, 2, voices, 0)
    # outlet 3: no Sync menus in tg C, so only the X/Y factor text is used (the flash messages end here)
    fx = p.obj("route flash xy", 900.0, 440.0, 3, ["", "", ""], w=100.0)
    p.wire(voices, 3, fx, 0)
    xyset = p.obj("prepend set", 1020.0, 440.0, 1, [""], w=80.0)
    p.wire(fx, 1, xyset, 0)
    p.wire(xyset, 0, label_ids["lbl_xyfactor"], 0)
    mroute = p.obj("route macx macy", 1120.0, 440.0, 3, ["", "", ""], w=110.0)
    p.wire(scope, 0, mroute, 0)
    p.wire(mroute, 0, ids["macx"], 0)
    p.wire(mroute, 1, ids["macy"], 0)
    vroute = p.obj("route view", 1240.0, 440.0, 2, ["", ""], w=80.0)
    p.wire(scope, 1, vroute, 0)
    p.wire(vroute, 0, ids["display_view"], 0)

    # ---- init: buffers to the displays, then every control that is not a live.text ----
    thisdev = p.obj("live.thisdevice", 900.0, 300.0, 1, ["bang", "int", "int"], w=105.0)
    init = p.obj("t b b", 900.0, 330.0, 1, ["bang", "bang"])
    p.wire(thisdev, 0, init, 0)
    bv = p.msg("buffers ---tgstate", 1000.0, 360.0)
    bs = p.msg("buffers ---tgstate ---tgscope", 1150.0, 360.0)
    p.wire(init, 1, bv, 0)
    p.wire(init, 1, bs, 0)
    p.wire(bv, 0, voices, 0)
    p.wire(bv, 0, notes, 0)
    p.wire(bs, 0, scope, 0)
    # a bang makes a live.* object output its value: the engine gets the shell's values even where they
    # differ from its Param defaults (the chain, the ratios). NEVER a live.text: a bang toggles Run and DC
    # Block [measured: tg A's smoke test, build/tg/smoke/summary.txt]
    for c in C:
        if c.cls != "live.text" and (c.gen or c.var in ("edit_channel", "edit_mode", "display_view")):
            p.wire(init, 0, ids[c.var], 0)

    # ---- Push banks and the patcher ----
    long_ids = {c.vo["parameter_longname"]: ids[c.var] for c in C}
    params: dict = {ids[c.var]: [c.vo["parameter_longname"], c.vo["parameter_shortname"], 0] for c in C}
    params["parameterbanks"] = {
        str(i): {"index": i, "name": name, "parameters": enc + ["-"] * (8 - len(enc)),
                 "buttons": btn + ["-"] * (8 - len(btn))}
        for i, (name, enc, btn) in enumerate(banks())}
    params["inherited_shortname"] = 1
    for _, enc, btn in banks():
        for n in enc + btn:
            assert n in long_ids, f"bank names an unknown parameter {n!r}"

    new = dict(pat)
    new["boxes"] = p.boxes
    new["lines"] = p.lines
    new["openinpresentation"] = 1
    new["devicewidth"] = WIDTH
    new["rect"] = [60.0, 80.0, 1440.0, 900.0]
    new["title"] = TITLE
    new["description"] = DEVICE_INFO
    new["default_fontname"] = A.FONT
    new["default_fontsize"] = A.FS
    new["dependency_cache"] = []
    new["parameters"] = params
    new["project"] = A.with_runtime_files(new.get("project") or {}, p.boxes)
    return {"patcher": new}


def param_table() -> str:
    rows = ["| Long name | Short | Control | Range / items | Initial | gen~ Param | P | Scripting name |",
            "|---|---|---|---|---|---|---|---|"]
    for c in controls():
        vo = c.vo
        if "parameter_enum" in vo:
            e = vo["parameter_enum"]
            rng = " / ".join(e)
            init = e[int(vo["parameter_initial"][0])]
        else:
            rng = f"{vo['parameter_mmin']:g} … {vo['parameter_mmax']:g}"
            init = f"{vo['parameter_initial'][0]:g}"
        gen = (c.gen or "-") + (f" (× {c.scale:g})" if c.scale else "")
        vis = "S" if vo.get("parameter_invisible") == A.STORED_ONLY else "A"
        rows.append(f"| {vo['parameter_longname']} | {vo['parameter_shortname']} | {c.cls} | {rng} | {init} | "
                    f"{gen} | {vis} | `{c.var}` |")
    return "\n".join(rows)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--template", type=Path, default=A.TEMPLATE, help="Live's Max Instrument.amxd")
    ap.add_argument("--out", type=Path, default=None, help=f"output .amxd (default: devices/tg/{OUT_FILE})")
    ap.add_argument("--force", action="store_true", help="overwrite an existing output (discards Max edits)")
    ap.add_argument("--list-params", action="store_true", help="print the parameter table (Markdown) and exit")
    args = ap.parse_args(argv)
    if args.list_params:
        print(param_table())
        return 0
    out = args.out or A.DEVICE / OUT_FILE
    if out.exists() and not args.force:
        print(f"bootstrap_shell_c: {out} exists - it is the source of truth now; use --force to overwrite",
              file=sys.stderr)
        return 3
    head, template = A.read_amxd(args.template)
    if not head.startswith(b"ampf") or b"iiii" not in head:
        print("bootstrap_shell_c: template is not an instrument .amxd", file=sys.stderr)
        return 2
    A.write_amxd(out, head, build(template))
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
