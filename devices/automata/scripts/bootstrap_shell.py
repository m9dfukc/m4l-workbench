#!/usr/bin/env python3
"""Bootstrap of the shell of Automata 10, `automata.amxd`: an instrument (MIDI in, stereo out) on the gen~ engine
`automata`, with the face of docs/automata-design.md 7 and the parameters of 8.

Starts from Live's own template (Max Instrument.amxd), keeps its patcher settings and plugout~, and builds
(box JSON after real Max-saved boxes, m4l-boxref; the pattern of devices/tg/scripts/bootstrap_shell.py):
- the face, 588 x 169: picture (v8ui), text column, three panels, and the settings view that takes the place of the
  two middle panels (thispatcher script show / hide);
- the engine: gen~ with its four buffer~s; every parameter as `prepend <Param>` into the left inlet;
  plugphasor~ / plugsync~ into in1 .. in4 (exactly as tg's engine-interface.md 2);
- Reseed, Step and notes as counters (gen~ acts on any change of the number);
- MIDI: notein -> stripnote -> gen~ pitch, never to the Pitch dial, then one note tick (Rate Mode Notes);
- an image dropped on the picture: a live.drop behind it (its file is kept in the Set) -> automata_image.js -> gen~;
- automata_state.js and the dict parameter "State" (switched off by the development flag keepenable);
- automata_modbase.js (G126): at load `ready`; it carries each painted control's base value to its painter, so a
  control under Live's LFO keeps its pointer at the base and a dial shows the modulation as a ring;
- the load order (live.thisdevice): buffers, then every control's value, then exactly one reseed, then the image;
- development switches in the patching view only (fadems, colour, limatt, keepenable);
- Push banks, and the device project that lists every runtime file.

The unfrozen .amxd is the source of truth once the user edits it in Max: this script refuses to overwrite it unless
--force is given, and --force discards every edit made in Max since.

Usage: python3 devices/automata/scripts/bootstrap_shell.py [--template PATH] [--out PATH] [--force]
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
OUT_FILE = "automata.amxd"
TITLE = "Automata 10"

WIDTH = 588.0
FONT = "Ableton Sans Medium"
FS = 9.5

# unit styles / modulation modes / types / visibility (Max refpage m4l-ref/parameters.maxref.xml)
U_INT, U_FLOAT, U_HZ, U_DB, U_PCT, U_MIDI, U_CUSTOM = 0, 1, 3, 4, 5, 8, 9
MOD_BIPOLAR, MOD_ABSOLUTE = 2, 4
T_FLOAT, T_INT, T_ENUM, T_BLOB, T_FILE = 0, 1, 2, 3, 4
STORED_ONLY, HIDDEN = 1, 2

OUTS = {"live.dial": ["", "float"], "live.tab": ["", "", "float"], "live.text": ["", ""], "live.numbox": ["", "float"]}
PANEL_FILL = [0.0, 0.0, 0.0, 0.07]  # a 7 % black veil: slightly recessed in light and dark themes
SETTINGS_FILL = [0x1f / 255, 0x23 / 255, 0x2c / 255, 1.0]  # shown if Live knows no display colour

RATES = ["1/1", "1/2D", "1/1T", "1/2", "1/4D", "1/2T", "1/4", "1/8D", "1/4T", "1/8", "1/16D", "1/8T", "1/16", "1/32D",
         "1/16T", "1/32", "1/64D", "1/32T", "1/64"]
DIRS = ["NW", "N", "NE", "E", "SE", "S", "SW", "W"]
PALETTES = ["Black", "White", "Blue"]
STEREO = ["Shift", "Mirror", "Drift", "Cross", "Place"]
PATTERNS = ["Grid", "Grid Even", "Lines", "Lines Even"]
CELLS = ["1", "2", "4", "8"]
OFFON = ["Off", "On"]

DEVICE_INFO = ("A drone instrument on a cellular automaton. The picture is a field of cells, at most 160 × 160, that changes step "
               "by step; the cells inside the orange window are read row by row as a waveform. Drag the window to "
               "change the sound, or draw into the picture. Rate sets how fast the picture changes. It sounds without "
               "notes; a MIDI note sets the pitch and, with Rate on Notes, moves the picture on by one step.")
PICTURE_INFO = ("The automaton. You hear the cells inside the orange window. Win: drag inside the window to move it, drag a "
                "corner or a side to resize it, drag outside to draw a new one; Shift makes it square, Cmd keeps to one "
                "direction. Draw: a stroke that begins on a living cell erases, any other draws; with Cmd held, moving "
                "the mouse changes the size of the brush. Drop an image file on it: it becomes the start picture. The "
                "frame's sides grow with the exposure.")
DROP_INFO = ("Drop an image file on the picture: it is stretched over the whole field and becomes the start picture (dark = "
             "living cells, light = dead). It stays until Seed, Gap or Pattern changes. Live keeps the path of the file in "
             "the Set.")
STATE_INFO = "The kept picture of the automaton, saved with the Set. Switched off in this version."


@dataclass
class Ctl:
    cls: str
    var: str
    rect: list[float]
    vo: dict | None                 # valueof; None = no parameter
    painter: str
    gen: str | None = None          # gen~ Param ("prepend <gen>")
    scale: float | None = None      # multiply before gen~
    extra: dict = field(default_factory=dict)
    view: str = ""                  # "" always, "main" middle panels, "settings" settings view, "win" / "draw" the tool's rows
    hidden: bool = False            # saved hidden state
    title: str = ""                 # info title and text of a box without a parameter
    info: str = ""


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
BUTTON = {"mode": 0, "transition": 0}              # transition 0 = a bang when the value goes from 0 to 1
TAB = {"num_lines_patching": 1, "num_lines_presentation": 1, "multiline": 0, "livemode": 1}
DIAL = {"showname": 1, "shownumber": 1}


def onoff(long: str, short: str, info: str, **kw) -> dict:
    """0 / 1 as a whole number: an enum cannot be modulated, so Live's LFO could not be mapped to it (Live test t2).
    The same values as in Ableton's own patch (live.toggle in "Ableton DSP Objects")."""
    return {**num(long, short, 0, 1, 0, info, **kw), "parameter_enum": OFFON}


def label(s: str) -> dict:
    return {"text": s, "texton": s}


def controls() -> list[Ctl]:
    """Every live.* box of the face, in the order of the face (docs/automata-design.md 7, 8)."""
    C: list[Ctl] = []

    def dial(var, x, y, vo, gen, scale=None, view="main", painter="dial", hidden=False):
        C.append(Ctl("live.dial", var, r(x, y, 52, 48), vo, painter, gen, scale, dict(DIAL), view, hidden))
    # ---- text column, 16-px rows ----
    row = lambda k: r(176, 4 + 16 * k, 52, 15)  # noqa: E731
    pos = "How far the window's {} edge lies from the {} side of the picture, in pixels. The window always stays inside the picture."
    size = "The window's {}, in pixels. With Pitch Mode on Size it sets the pitch too (smaller = higher); with Key it only changes the timbre."
    C.append(Ctl("live.tab", "tool", row(0), enm(
        "Tool", "Tool", ["Win", "Draw"], 0, "What the mouse does in the picture. Win: move and resize the window. Draw: draw "
        "and erase cells.", invisible=HIDDEN), "tool", extra=dict(TAB)))
    for k, (var, long, short, lo, hi, init, info) in enumerate([
            ("winx", "Window X", "X", 0, 159, 72, pos.format("left", "left")),
            ("winy", "Window Y", "Y", 0, 159, 72, pos.format("top", "top")),
            ("winw", "Window W", "W", 1, 160, 16, size.format("width")),
            ("winh", "Window H", "H", 1, 160, 16, size.format("height"))]):
        C.append(Ctl("live.numbox", var, row(k + 1), num(long, short, lo, hi, init, info), "row", var, view="win"))
    C.append(Ctl("live.numbox", "brush", row(1), num(
        "Brush", "Brush", 1, 48, 4, "The side of the square brush, in pixels. In the picture: hold Cmd and move the mouse, or draw with Cmd held.", invisible=STORED_ONLY), "row", "brush",
        view="draw", hidden=True))
    C.append(Ctl("live.numbox", "seed", row(5), flt(
        "Seed", "Seed", 1, 999, 1, "The number of the start picture. The same number always gives the same picture. "
        "A new number takes a dropped image away. It starts the automaton again, unless On Seed is off in the settings.", unitstyle=U_INT, steps=999),
        "row", "seed"))
    C.append(Ctl("live.numbox", "pattern", row(6), enm(
        "Pattern", "Pattern", PATTERNS, 0, "The lines of the start picture: a grid, or only horizontal lines. Even: all "
        "gaps are equal, and Seed shifts the lines. A change takes a dropped image away. It starts the automaton again, unless On Seed is off "
        "in the settings."), "row", "pattern"))
    C.append(Ctl("live.text", "reseed", r(176, 116, 38, 15), onoff(
        "Reseed", "Reseed", "Starts the automaton again from its start picture (Seed, Gap, Pattern, or a dropped image).",
        button="Trigger"), "word", extra={**BUTTON, **label("Reseed")}))
    C.append(Ctl("live.text", "hold", r(176, 132, 38, 15), onoff(
        "Hold", "Hold", "Stops the picture. The sound goes on; the window, the notes and drawing still work."),
        "word", "hold", extra={**TOGGLE, **label("Hold")}))
    C.append(Ctl("live.text", "step", r(176, 148, 38, 15), onoff(
        "Step", "Step", "Moves the picture on by one step. Works only while Hold is on.",
        button="Trigger"), "word", extra={**BUTTON, **label("Step"), "active": 0}))
    # the trigger inputs beside the three words, for Live's LFO (G60)
    trig = " Values from 0.6 count as on, from 0.4 down as off."
    for k, (var, long, gen, info) in enumerate([
            ("reseed_in", "Reseed In", "reseedin", "Trigger input: map an LFO to it. Each rising edge restarts the automaton."),
            ("hold_in", "Hold In", "holdin", "Gate input: map an LFO to it. The picture stands while the value is on."),
            ("step_in", "Step In", "stepin", "Trigger input: map an LFO to it. Each rising edge moves the picture on by one step while "
             "it stands.")]):
        C.append(Ctl("live.numbox", var, r(216, 4 + 16 * (7 + k), 12, 15), flt(long, long, 0, 1, 0, info + trig), "jack", gen))
    # ---- automaton panel ----
    dial("rate", 244, 10, enm(
        "Rate", "Rate", RATES, 12, "How often the picture changes, in note values of Live's tempo (D = dotted, "
        "T = triplet). Used while Rate Mode is Sync."), "rate")
    dial("rate_free", 244, 10, flt(
        "Rate Free", "Rate", 0.25, 128, 8, "How often the picture changes, in steps per second. Used while Rate Mode "
        "is Free.", unitstyle=U_HZ, exponent=4.5), "ratehz", hidden=True)
    dial("direction", 298, 10, enm(
        "Direction", "Dir", DIRS, 0, "The neighbour that each cell looks at when it decides to live or die. Click one "
        "of the eight cells, or drag on the name to turn it clockwise."), "dir", painter="dir")
    dial("gap", 244, 70, num(
        "Gap", "Gap", 2, 100, 27, "The distance between the lines of the start picture, in pixels (with uneven gaps: their "
        "mean). A new value takes a dropped image away. It starts the automaton again, unless On Seed is off in the settings."), "gap")
    dial("survival", 298, 70, flt(
        "Survival", "Surv", 5, 8, 6, "How many of its 8 neighbours must be alive for a living cell to stay alive. "
        "The cell also stays alive if the neighbour chosen with Direction lives. Between two whole numbers every step "
        "takes one of them by chance, the same way each time for the same Seed."), "surv")
    C.append(Ctl("live.tab", "rate_mode", r(244, 147, 104, 15), enm(
        "Rate Mode", "Sync", ["Sync", "Free", "Notes"], 0, "What moves the picture on. Sync: note values of Live's tempo. "
        "Free: steps per second. Notes: one step per MIDI note."), "tab", "ratemode", extra=dict(TAB), view="main"))
    # ---- sound panel ----
    dial("pitch", 360, 10, num(
        "Pitch", "Pitch", 12, 96, 36, "Key: the pitch of the sound. Size: transposes it in semitones; C1 = untransposed (one pixel "
        "per audio sample). A MIDI note does the same without moving the dial; the last of the two counts.",
        unitstyle=U_MIDI), "pitch")
    dial("age", 414, 10, num(
        "Age", "Age", 1, 32, 1, "How many steps a cell needs to reach its full loudness after it came alive. Higher "
        "values sound softer. 1 = off.", unitstyle=U_CUSTOM, units="%d gen"), "age")
    dial("smooth", 360, 70, flt(
        "Smooth", "Smooth", 0, 100, 100, "How the wave goes from pixel to pixel: 0 % in hard steps, 100 % in straight "
        "lines. With Pitch Mode on Size and Pitch on C1 it has no effect.", unitstyle=U_PCT), "smooth", 0.01)
    dial("exposure", 414, 70, num(
        "Exposure", "Expo", 0, 16, 0, "How many updates of the sound a cell must lie inside the window before it sounds in full. A jump to a "
        "new place then fades in. The sound is updated at every step of the picture, but at most 6 times per beat (Sync) or "
        "12 times a second (Free), also while Hold is on. 0 = off."), "expo")
    C.append(Ctl("live.tab", "pitch_mode", r(360, 147, 52, 15), enm(
        "Pitch Mode", "Key", ["Key", "Size"], 0, "Key: Pitch and MIDI notes set the pitch. Size: the window's size sets "
        "the pitch (small = high), one pixel per audio sample; Pitch and MIDI notes transpose it (C1 = untransposed)."), "tab", "pmode", extra=dict(TAB), view="main"))
    # ---- output panel ----
    dial("width", 476, 10, flt(
        "Width", "Width", 0, 100, 0, "How far the left and the right side are apart. Stereo in the settings chooses how.",
        unitstyle=U_PCT), "width", 0.01, view="")
    dial("drive", 530, 10, flt(
        "Drive", "Drive", 0, 24, 0, "Pushes the sound harder into the limiter: louder and denser.", unitstyle=U_DB),
        "drive", view="")
    dial("pump", 476, 70, flt(
        "Pump", "Pump", -100, 100, 0, "Dynamics, driven by changes of the sound. To the right every change starts loud and dies away. To the "
        "left the level dips at every change and swells back. It only turns down. A sound that stands keeps its full level. 0 = off.",
        unitstyle=U_PCT), "pump", 0.01, view="")
    dial("boom", 530, 70, flt(
        "Boom", "Boom", 0, 100, 0, "A deep tone at every change of the sound, tuned to it (40 to 80 Hz). It pushes the sound down while it "
        "rings. No tone without a sound that is heard, or while the sound stands. 0 = off.", unitstyle=U_PCT), "boom", 0.01, view="")
    C.append(Ctl("live.numbox", "out", r(506, 147, 66, 15), flt(
        "Out", "Out", -70, 0, 0, "Output level after the limiter. It can only turn down.", unitstyle=U_DB), "row", "outdb"))
    C.append(Ctl("live.text", "settings", r(476, 147, 24, 18), None, "glyph", extra={**BUTTON, **label("Settings")},
                 title="Settings", info="Opens or closes the settings: palette, cell size, stereo, keeping the picture, restart."))
    # ---- settings view (240 .. 468) ----
    def word(var, rect, text, title, info, **kw):
        C.append(Ctl("live.text", var, rect, None, "settings", extra={**BUTTON, **label(text)}, view="settings",
                     hidden=True, title=title, info=info, **kw))
    word("set_h_picture", r(252, 8, 204, 17), "# Picture", "Picture", "How the picture is drawn.")
    word("set_palette", r(252, 25, 50, 15), "~ Palette", "Palette", "The colours of the picture. They do not change the "
         "sound.")
    C.append(Ctl("live.tab", "palette", r(303, 25, 153, 15), enm(
        "Palette", "Palette", PALETTES, 0, "The colours of the picture. Black: living cells black on white. White: living cells "
        "white on black. Blue: living cells blue on white. They do not change the sound.", invisible=STORED_ONLY), "settings", extra=dict(TAB), view="settings",
        hidden=True))
    word("set_cell", r(252, 41, 50, 15), "~ Cell", "Cell Size", "How large one cell is, in pixels.")
    C.append(Ctl("live.tab", "cell", r(303, 41, 153, 15), enm(
        "Cell Size", "Cell", CELLS, 0, "How large one cell is, in pixels. Larger cells are fewer: a coarser picture and a darker "
        "sound. The window, Gap and Brush stay in pixels (Gap and Brush rounded to whole cells). A window smaller than about two cells is often silent. A change starts "
        "the automaton again.", invisible=STORED_ONLY), "settings", "cell", extra=dict(TAB), view="settings", hidden=True))
    word("set_h_sound", r(252, 59, 204, 17), "# Sound", "Sound", "How the sound is made.")
    word("set_stereo", r(252, 76, 50, 15), "~ Stereo", "Stereo", "What the Width dial does.")
    C.append(Ctl("live.tab", "stereo", r(303, 76, 153, 15), enm(
        "Stereo", "Stereo", STEREO, 2, "What the Width dial does. Shift: the sides read the window apart from each other. "
        "Mirror: the right side reads it backwards. Drift: the distance between the sides swings slowly. Cross: the right "
        "side reads it column by column (in a wide window it then sounds higher). Place: Drift, led by the window: left and "
        "right move the sound to that side, up = much drift, down = little.", invisible=STORED_ONLY), "settings",
        "stereo", extra=dict(TAB), view="settings", hidden=True))
    word("set_h_state", r(252, 94, 204, 17), "# State in the Set", "State in the Set",
         "Whether the running picture itself is saved, not only its start picture.")
    C.append(Ctl("live.text", "keep_state", r(252, 111, 100, 15), enm(
        "Keep State", "Keep", OFFON, 1, "Saves the picture with the Set when you switch Hold on, stop Live or click Keep "
        "Now. Not available in this version: after loading, the automaton starts from its start picture.", invisible=STORED_ONLY), "settings",
        extra={**TOGGLE, **label("Keep State"), "active": 0}, view="settings", hidden=True))
    C.append(Ctl("live.text", "keep_now", r(372, 111, 84, 15), None, "settings",
                 extra={**BUTTON, **label("> Keep Now"), "active": 0}, view="settings", hidden=True, title="Keep Now",
                 info="Saves the current picture with the Set. Not available in this version."))
    word("set_h_transport", r(252, 129, 204, 17), "# Restart", "Restart", "When the automaton starts again by itself.")
    C.append(Ctl("live.text", "restart_seed", r(252, 146, 100, 15), enm(
        "Restart on Seed", "On Seed", OFFON, 1, "Starts the automaton again when Seed, Gap or Pattern changes. Off: a change "
        "waits for the next Reseed.", invisible=STORED_ONLY),
        "settings", "autoseed", extra={**TOGGLE, **label("On Seed")}, view="settings", hidden=True))
    C.append(Ctl("live.text", "restart", r(356, 146, 100, 15), enm(
        "Restart on Play", "On Play", OFFON, 0, "Starts the automaton again from its start picture when Live starts to play and at "
        "every loop pass, so the picture runs the same each time. Not while Hold is on.", invisible=STORED_ONLY),
        "settings", "replay", extra={**TOGGLE, **label("On Play")}, view="settings", hidden=True))
    return C


# rect, scripting name, view
PANELS = [(r(240, 4, 112, 161), "panel_automaton", "main"), (r(356, 4, 112, 161), "panel_sound", "main"),
          (r(472, 4, 112, 161), "panel_out", ""), (r(240, 4, 228, 161), "settings_surface", "settings")]
DROP_RECT = r(3, 3, 162, 162)
PICTURE_RECT = r(3, 3, 173, 162)  # the picture is 162 wide; the gutter beside it holds the tie to X Y W H

# (gen~ Param or flag, default, clickable values, comment)
DEV_SWITCHES = [
    ("fadems", "5.", ["5.", "20."], "fadems: length of the fade at a snapshot, in ms (a moved window always takes 5). "
     "5 or 20: to be decided by ear."),
    ("colour", "0", ["0", "1"], "colour: 1 = soft saturation (tanh) before the limiter. To be decided by ear."),
    ("limatt", "0.", ["0.", "0.3", "1."], "limatt: the limiter's attack in ms. 0 = at once, so peaks stay below the "
     "ceiling; with more, the limiter of Boom catches the peaks."),
    ("keepenable", "0", ["0", "1"], "keepenable: 1 switches Keep State and Keep Now on. Leave at 0 until the checks in "
     "Live (undo, reload) have passed."),
]


def banks() -> list[tuple[str, list[str], list[str]]]:
    """Push banks: (name, encoders, buttons) by Long Name."""
    return [
        ("Main", ["Rate", "Rate Free", "Gap", "Direction", "Survival", "Pitch", "Smooth", "Out"],
         ["Rate Mode", "Pitch Mode", "Hold", "Step", "Reseed"]),
        ("Sound", ["Pitch", "Smooth", "Age", "Exposure", "Width"], ["Pitch Mode"]),
        ("Window", ["Window X", "Window Y", "Window W", "Window H", "Seed", "Gap", "Pattern"], ["Hold", "Step", "Reseed"]),
        ("Output", ["Width", "Drive", "Pump", "Boom", "Out"], []),
        ("Triggers", ["Reseed In", "Hold In", "Step In"], []),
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
    """Patching rect of a face object: the face, 1200 px below the logic."""
    return [rect[0], rect[1] + 1200.0, rect[2], rect[3]]


def view_states(C: list[Ctl]) -> list[dict[str, bool]]:
    """What is shown in state 0 (closed, Sync), 1 (closed, Free), 2 (settings open): scripting name -> shown."""
    views = {c.var: c.view for c in C if c.view in ("main", "settings")} | {var: v for _, var, v in PANELS if v} | {"dir_click": "main"}
    out = []
    for state in range(3):
        d = {var: (v == "settings") == (state == 2) for var, v in views.items()}
        d["rate"] = state == 0
        d["rate_free"] = state == 1
        out.append(d)
    return out


def tool_states(C: list[Ctl]) -> list[dict[str, bool]]:
    """What is shown in the text column with the tool on 0 (Win) and 1 (Draw)."""
    return [{c.var: c.view == v for c in C if c.view in ("win", "draw")} for v in ("win", "draw")]


def build(template: dict) -> dict:
    pat = template["patcher"]
    plugout = next(b["box"] for b in pat["boxes"] if b["box"].get("text") == "plugout~")
    C = controls()
    p = Patch()
    ids: dict[str, str] = {}

    # ---- panels: background layer, first in the box order ------------------------------------------------
    for rect, var, view in PANELS:
        fill = SETTINGS_FILL if view == "settings" else PANEL_FILL
        box = {"maxclass": "panel", "varname": var, "numinlets": 1, "numoutlets": 0, "background": 1, "mode": 0,
               "border": 0, "rounded": 4, "bgcolor": fill, "bgfillcolor": fill, "patching_rect": prect(rect),
               "presentation": 1, "presentation_rect": rect}
        if view == "settings":
            box["hidden"] = 1
            box["saved_attribute_attributes"] = {"bgfillcolor": {"expression": "themecolor.live_lcd_bg"}}
        p.add(box)

    # ---- controls -----------------------------------------------------------------------------------------
    for c in C:
        box = {"maxclass": c.cls, "varname": c.var, "fontname": FONT, "fontsize": FS, "numinlets": 1,
               "numoutlets": len(OUTS[c.cls]), "outlettype": OUTS[c.cls], "parameter_enable": 1 if c.vo else 0,
               "patching_rect": prect(c.rect), "presentation": 1, "presentation_rect": c.rect,
               "jspainterfile": f"automata_paint_{c.painter}.js", **c.extra}
        if c.vo:
            box["saved_attribute_attributes"] = {"valueof": c.vo}
            if c.cls == "live.text":
                box["automation"], box["automationon"] = c.vo["parameter_enum"]
        if c.hidden:
            box["hidden"] = 1
        ids[c.var] = p.add(annotate(box, c.title, c.info))

    # ---- Dir: a click on a cell (a transparent v8ui over the glyph that the dial's painter draws) ----------------
    dclick = p.add(annotate({
        "maxclass": "v8ui", "filename": "automata_dir.js", "embed": 0, "border": 0, "numinlets": 1, "numoutlets": 1,
        "outlettype": [""], "parameter_enable": 0, "patching_rect": prect(r(310, 26, 28, 28)), "presentation": 1,
        "presentation_rect": r(310, 26, 28, 28), "varname": "dir_click",
        "textfile": {"filename": "automata_dir.js", "flags": 0, "embed": 0, "autowatch": 0}},
        "Direction", "The neighbour that each cell looks at when it decides to live or die. Click one of the eight "
        "cells. The middle cell does nothing."))
    p.boxes.insert(next(i for i, b in enumerate(p.boxes) if b["box"].get("varname") == "direction"), p.boxes.pop())
    p.wire(dclick, 0, ids["direction"], 0)

    # ---- picture --------------------------------------------------------------------------------------------
    pic = p.add(annotate({
        "maxclass": "v8ui", "filename": "automata_picture.js", "embed": 0, "border": 0, "numinlets": 1,
        "numoutlets": 2, "outlettype": ["", ""], "parameter_enable": 0, "patching_rect": prect(PICTURE_RECT),
        "presentation": 1, "presentation_rect": list(PICTURE_RECT), "varname": "picture",
        "textfile": {"filename": "automata_picture.js", "flags": 0, "embed": 0, "autowatch": 0}},
        "Picture", PICTURE_INFO))
    # an image file dropped on the picture: an invisible live.drop of the picture's own size directly behind it (aliasing D50,
    # Ableton's pattern). Stored Only: Live keeps the file in the Set and gives its path again at load.
    clear = [0.3, 0.3, 0.3, 0.0]
    idrop = p.add(annotate({
        "maxclass": "live.drop", "varname": "image_drop", "numinlets": 1, "numoutlets": 2, "outlettype": ["", ""],
        "parameter_enable": 1, "ignoreclick": 1, "decodemode": 0, "legend": "", "bordercolor": clear,
        "focusbordercolor": clear, "textcolor": clear, "patching_rect": prect(DROP_RECT), "presentation": 1,
        "presentation_rect": list(DROP_RECT),
        "saved_attribute_attributes": {
            "bordercolor": {"expression": ""}, "focusbordercolor": {"expression": ""}, "textcolor": {"expression": ""},
            "valueof": {"parameter_longname": "Image", "parameter_shortname": "Image", "parameter_type": T_FILE,
                        "parameter_invisible": STORED_ONLY, "parameter_modmode": 0, "parameter_info": DROP_INFO,
                        "parameter_annotation_name": "Image"}}}))

    # ---- engine -----------------------------------------------------------------------------------------------
    p.boxes.append({"box": {**plugout, "id": "obj-plugout", "patching_rect": [40.0, 1000.0, 120.0, 22.0]}})
    # the buffers come first: a gen~ that is made before them may write its first picture into nothing
    for i, t in enumerate(("buffer~ ---cakept @samps 25600 2", "buffer~ ---caimg @samps 25600 2",
                           "buffer~ ---capub @samps 76800 1", "buffer~ ---cahead @samps 16 1")):
        p.obj(t, 500.0, 940.0 + 30.0 * i, 1, ["float", "bang"], w=220.0)
    gen = p.obj("gen~ @gen automata @cakept ---cakept @caimg ---caimg @capub ---capub @cahead ---cahead", 40.0, 940.0, 4,
                ["signal"] * 4, w=420.0)
    p.wire(gen, 0, "obj-plugout", 0)
    p.wire(gen, 1, "obj-plugout", 1)
    phasor = p.obj("plugphasor~", 40.0, 820.0, 1, ["signal", "list"], w=90.0)
    psync = p.obj("plugsync~", 160.0, 820.0, 1, ["int", "int", "int", "float", "list", "float", "float", "int", "int"],
                  w=200.0)
    p.wire(phasor, 0, gen, 0)
    for outlet, inlet, x in ((6, 1, 160.0), (0, 2, 240.0), (5, 3, 320.0)):
        s = p.obj("sig~", x, 870.0, 1, ["signal"])
        p.wire(psync, outlet, s, 0)
        p.wire(s, 0, gen, inlet)

    # ---- state ------------------------------------------------------------------------------------------------
    state = p.obj("v8 automata_state.js", 900.0, 700.0, 1, ["", ""], w=160.0,
                  saved_object_attributes={"embed": 0, "parameter_enable": 0},
                  textfile={"filename": "automata_state.js", "flags": 0, "embed": 0, "autowatch": 0})
    tdict = p.add(annotate({
        "maxclass": "newobj", "text": "dict ---castate", "numinlets": 2, "numoutlets": 5,
        "outlettype": ["dictionary", "", "", "", ""], "patching_rect": [1000.0, 760.0, 110.0, 22.0],
        "varname": "castate",
        "saved_object_attributes": {"embed": 0, "legacy": 1, "parameter_enable": 1, "parameter_mappable": 0},
        "saved_attribute_attributes": {"valueof": {
            "parameter_longname": "State", "parameter_shortname": "State", "parameter_type": T_BLOB,
            "parameter_invisible": STORED_ONLY, "parameter_initial_enable": 0, "parameter_modmode": 0,
            "parameter_info": STATE_INFO, "parameter_annotation_name": "State"}}}))
    p.wire(state, 0, gen, 0)       # loadreq <n>
    p.wire(state, 1, tdict, 0)     # a captured picture
    p.wire(tdict, 0, state, 0)     # recall
    image = p.obj("v8 automata_image.js", 900.0, 800.0, 1, ["", ""], w=160.0,
                  saved_object_attributes={"embed": 0, "parameter_enable": 0},
                  textfile={"filename": "automata_image.js", "flags": 0, "embed": 0, "autowatch": 0})
    dpath = p.obj("prepend droppath", 1000.0, 830.0, 1, [""], w=110.0)
    p.wire(idrop, 0, dpath, 0)
    p.wire(dpath, 0, image, 0)
    p.wire(image, 0, gen, 0)       # imgreq <n>
    p.wire(image, 1, idrop, 0)     # clear, or set <path>
    chg = p.obj("change", 560.0, 860.0, 1, ["", "int", "int"], w=60.0)
    play = p.obj("prepend playing", 560.0, 890.0, 1, [""], w=110.0)
    p.wire(psync, 0, chg, 0)
    p.wire(chg, 0, play, 0)
    p.wire(play, 0, state, 0)

    # ---- parameters -> gen~, picture, state -----------------------------------------------------------------
    k = 0
    for c in C:
        if not c.gen:
            continue
        x, y = 40.0 + (k % 8) * 140.0, 1500.0 + (k // 8) * 70.0
        k += 1
        src = ids[c.var]
        if c.scale is not None:
            sc = p.obj(f"* {c.scale}", x, y, 2, ["float"])
            p.wire(src, 0, sc, 0)
            src = sc
        pre = p.obj(f"prepend {c.gen}", x, y + 28.0, 1, [""], w=110.0)
        p.wire(src, 0, pre, 0)
        p.wire(pre, 0, gen, 0)
        if c.gen in ("seed", "hold"):
            p.wire(pre, 0, state, 0)
        if c.gen in ("seed", "gap", "pattern"):
            p.wire(pre, 0, image, 0)  # a change takes the image away
        if c.gen in ("winx", "winy", "winw", "winh", "brush"):
            p.wire(pre, 0, pic, 0)  # the frame follows the boxes without waiting for the engine
    for i, (var, name, dst) in enumerate((("palette", "palette", pic), ("keep_state", "keep", state), ("tool", "toolmode", pic), ("cell", "cellsize", pic))):
        pre = p.obj(f"prepend {name}", 1100.0 + 130.0 * i, 640.0, 1, [""], w=110.0)
        p.wire(ids[var], 0, pre, 0)
        p.wire(pre, 0, dst, 0)

    # Reseed and Step: a bang (a click, or the value going to 1) or a 1 counts up; a 0 does nothing
    counters: dict[str, str] = {}
    for i, (var, param) in enumerate((("reseed", "reseed"), ("step", "stepreq"))):
        x = 40.0 + 200.0 * i
        rt = p.obj("route bang 1", x, 640.0, 3, ["", "", ""], w=90.0)
        cnt = p.obj("counter 1 65535", x, 680.0, 5, ["int", "", "", "int"], w=100.0)
        pre = p.obj(f"prepend {param}", x, 720.0, 1, [""], w=110.0)
        p.wire(ids[var], 0, rt, 0)
        p.wire(rt, 0, cnt, 0)
        p.wire(rt, 1, cnt, 0)
        p.wire(cnt, 0, pre, 0)
        p.wire(pre, 0, gen, 0)
        counters[var] = cnt
    kn = p.obj("route bang 1", 1300.0, 600.0, 3, ["", "", ""], w=90.0)
    knm = p.msg("keepnow", 1300.0, 640.0, w=70.0)
    p.wire(ids["keep_now"], 0, kn, 0)
    p.wire(kn, 0, knm, 0)
    p.wire(kn, 1, knm, 0)
    p.wire(knm, 0, state, 0)

    # MIDI: note-ons set the pitch in gen~, never the dial
    notein = p.obj("notein", 500.0, 640.0, 1, ["int", "int", "int"])
    strip = p.obj("stripnote", 500.0, 680.0, 2, ["int", "int"], w=70.0)
    ntb = p.obj("t b i", 500.0, 700.0, 1, ["bang", "int"], w=50.0)  # right to left: the pitch first, then the tick
    npre = p.obj("prepend pitch", 560.0, 730.0, 1, [""], w=110.0)
    ncnt = p.obj("counter 1 65535", 400.0, 730.0, 5, ["int", "", "", "int"], w=100.0)
    nreq = p.obj("prepend notereq", 400.0, 760.0, 1, [""], w=110.0)
    p.wire(notein, 0, strip, 0)
    p.wire(notein, 1, strip, 1)
    p.wire(strip, 0, ntb, 0)
    p.wire(ntb, 1, npre, 0)
    p.wire(ntb, 0, ncnt, 0)
    p.wire(ncnt, 0, nreq, 0)
    p.wire(nreq, 0, gen, 0)
    p.wire(npre, 0, gen, 0)

    # greying: Step outside Hold, Rate in Notes
    rex = p.obj("expr $i1 < 2", 900.0, 1430.0, 1, [""], w=80.0)
    ract = p.msg("active $1", 900.0, 1460.0, w=70.0)
    p.wire(ids["rate_mode"], 0, rex, 0)
    p.wire(rex, 0, ract, 0)
    p.wire(ract, 0, ids["rate"], 0)
    sact = p.msg("active $1", 700.0, 1460.0, w=70.0)
    p.wire(ids["hold"], 0, sact, 0)
    p.wire(sact, 0, ids["step"], 0)

    # the settings view and the two Rate dials: 0 closed + Sync or Notes, 1 closed + Free, 2 open
    pak = p.obj("pak 0 0", 1400.0, 700.0, 2, [""], w=60.0)
    ex = p.obj("expr ($i1 > 0) * 2 + ($i1 == 0) * ($i2 == 1)", 1400.0, 730.0, 2, [""], w=230.0)
    ch = p.obj("change", 1400.0, 760.0, 1, ["", "int", "int"], w=60.0)
    sel = p.obj("sel 0 1 2", 1400.0, 790.0, 4, ["bang", "bang", "bang", ""], w=80.0)
    tp = p.obj("thispatcher", 1400.0, 860.0, 1, ["", ""], w=90.0)
    # a live.text without a parameter is a button here (its clicks are measured, tg's dice); the state is a toggle.
    # As a switch it did not close the view again (Live test t1, 2026-12-02)
    srt = p.obj("route bang 1", 1300.0, 640.0, 3, ["", "", ""], w=90.0)
    stg = p.add({"maxclass": "toggle", "numinlets": 1, "numoutlets": 1, "outlettype": ["int"],
                 "patching_rect": [1300.0, 670.0, 24.0, 24.0], "varname": "settings_open"})
    ssel = p.obj("sel 1 0", 1300.0, 700.0, 3, ["bang", "bang", ""], w=60.0)
    sopen, sclose = p.msg("text Close", 1300.0, 725.0, w=70.0), p.msg("text Settings", 1300.0, 750.0, w=80.0)
    p.wire(ids["settings"], 0, srt, 0)
    p.wire(srt, 0, stg, 0)
    p.wire(srt, 1, stg, 0)
    p.wire(stg, 0, pak, 0)
    p.wire(stg, 0, ssel, 0)
    for o, m in ((0, sopen), (1, sclose)):
        p.wire(ssel, o, m, 0)
        p.wire(m, 0, ids["settings"], 0)
    p.wire(ids["rate_mode"], 0, pak, 1)
    p.wire(pak, 0, ex, 0)
    p.wire(ex, 0, ch, 0)
    p.wire(ch, 0, sel, 0)
    for i, shown in enumerate(view_states(C)):
        # hide first, so that nothing overlaps for a moment
        text = ", ".join(f"script {'show' if v else 'hide'} {var}" for var, v in sorted(shown.items(), key=lambda t: t[1]))
        m = p.msg(text, 1400.0 + 160.0 * i, 825.0, w=150.0)
        p.wire(sel, i, m, 0)
        p.wire(m, 0, tp, 0)

    # the tool's rows in the text column
    tsel = p.obj("sel 0 1", 1700.0, 790.0, 3, ["bang", "bang", ""], w=60.0)
    p.wire(ids["tool"], 0, tsel, 0)
    for i, shown in enumerate(tool_states(C)):
        text = ", ".join(f"script {'show' if v else 'hide'} {var}" for var, v in sorted(shown.items(), key=lambda t: t[1]))
        m = p.msg(text, 1700.0 + 160.0 * i, 900.0, w=150.0)
        p.wire(tsel, i, m, 0)
        p.wire(m, 0, tp, 0)

    # ---- the picture's drags ----------------------------------------------------------------------------------
    p.wire(pic, 0, gen, 0)         # drags, strokes, requests: straight to gen~ (no undo entries)
    wr = p.obj("route winx winy winw winh brush", 900.0, 560.0, 6, [""] * 6, w=210.0)
    p.wire(pic, 1, wr, 0)          # at mouse-up once into the number boxes
    for i, var in enumerate(("winx", "winy", "winw", "winh", "brush")):
        p.wire(wr, i, ids[var], 0)

    # ---- development switches (patching view only) -----------------------------------------------------------
    kact = p.msg("active $1", 900.0 + 400.0, 1190.0, w=70.0)
    for i, (name, default, values, note) in enumerate(DEV_SWITCHES):
        x, y = 40.0 + 420.0 * i, 1080.0
        p.add({"maxclass": "comment", "text": note, "numinlets": 1, "numoutlets": 0,
               "patching_rect": [x, y, 400.0, 48.0], "linecount": 3, "varname": f"dev_{name}_note"})
        srcs = [p.obj(f"loadmess {name} {default}", x, y + 56.0, 1, [""], w=130.0)]
        for j, v in enumerate(values):
            srcs.append(p.msg(f"{name} {v}", x + 140.0 + 90.0 * j, y + 56.0, w=85.0))
        for s in srcs:
            p.wire(s, 0, state if name == "keepenable" else gen, 0)
        if name == "keepenable":
            rk = p.obj("route keepenable", x, y + 84.0, 2, ["", ""], w=110.0)
            for s in srcs:
                p.wire(s, 0, rk, 0)
            p.wire(rk, 0, kact, 0)
            for var in ("keep_state", "keep_now"):
                p.wire(kact, 0, ids[var], 0)

    # ---- load order: buffers, then every value, then one reseed, then the image -------------------------------
    thisdev = p.obj("live.thisdevice", 900.0, 300.0, 1, ["bang", "int", "int"], w=105.0)
    init = p.obj("t b b b b", 900.0, 330.0, 1, ["bang"] * 4, w=70.0)  # right to left
    p.wire(thisdev, 0, init, 0)
    for text, dst, x in (("buffers ---capub ---cahead", pic, 1100.0), ("buffers ---cakept ---capub ---cahead", state, 1320.0),
                         ("buffers ---caimg", image, 1600.0)):
        m = p.msg(text, x, 360.0)
        p.wire(init, 3, m, 0)
        p.wire(m, 0, dst, 0)
    # A bang makes a dial, number box or tab send its value. A live.text would TOGGLE or fire on a bang
    # [measured: tg smoke test], so the switches get `outputvalue` ("sends the current value"), the buttons nothing.
    ov = p.msg("outputvalue", 1000.0, 360.0, w=80.0)
    p.wire(init, 2, ov, 0)
    p.wire(init, 2, idrop, 0)  # its path; the script keeps it until `ready`
    for c in C:
        if c.vo is None:
            continue
        if c.cls != "live.text":
            p.wire(init, 2, ids[c.var], 0)
        elif c.extra.get("mode") == 1:
            p.wire(ov, 0, ids[c.var], 0)
    rdy = p.msg("ready", 840.0, 360.0, w=50.0)
    p.wire(init, 0, rdy, 0)    # the image comes last: the reseed and the restored values would take it away
    p.wire(rdy, 0, image, 0)
    p.wire(init, 1, counters["reseed"], 0)  # gen~ starts with Seed 1 and does not follow a changed Seed by itself
    # G126 (docs/evaluation-2026-12-02.md): automata_modbase.js carries each painted control's base value (Live's,
    # without an LFO) to its painter, so a control under Live's LFO keeps its pointer at the base
    modbase = p.obj("v8 automata_modbase.js", 1100.0, 420.0, 1, [], w=150.0,
                    saved_object_attributes={"embed": 0, "parameter_enable": 0},
                    textfile={"filename": "automata_modbase.js", "flags": 0, "embed": 0, "autowatch": 0})
    p.wire(rdy, 0, modbase, 0)  # the same `ready` as the image script's, last in the load order

    # ---- Push banks and the patcher -----------------------------------------------------------------------------
    p.obj("live.banks", 1100.0, 300.0, 1, [""], w=70.0)
    params: dict = {ids[c.var]: [c.vo["parameter_longname"], c.vo["parameter_shortname"], 0] for c in C if c.vo}
    params[tdict] = ["State", "State", 0]
    params[idrop] = ["Image", "Image", 0]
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
    ap.add_argument("--out", type=Path, default=DEVICE / OUT_FILE, help=f"output (default: devices/automata/{OUT_FILE})")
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
