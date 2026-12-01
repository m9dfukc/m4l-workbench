#!/usr/bin/env python3
"""Bootstrap of the shell of Tangled Geometry, `tg.amxd` (face revision 5): an instrument (MIDI in, stereo out) on
the gen~ engine `tg` with the face of docs/gui.md (§1-§3, §7, §8). docs/shell.md describes the patch it builds,
docs/shell-interface.md the messages between the shell, the displays and gen~.

History, one line each (the file was `tg A.amxd` until 2026-12-01; the variants tg B / tg D and the frozen v0.1
generator live in _legacy/scripts/): r2c (docs/face-r2-2026-12-01.md R1-R8), r3 (face-r3-2026-12-01.md), r4 and
r5 (face-r4-2026-12-01.md F1-F10).

Starts from Live's own instrument template (Max Instrument.amxd), keeps its patcher settings and plugout~,
and builds (box JSON after real Max-saved boxes, m4l-boxref; pattern of devices/aliasing/scripts/
bootstrap_shell.py):
- the face, 852 x 169: five theme panels, 67 automatable live.* parameters and 3 stored-only UI states (Edit
  Channel, Edit Mode, Display View) with the Long / Short names, ranges, defaults and rects of gui.md §3, each
  with an info text for users; the 4 x 8 Value row with only the selected channel's row visible (Edit Channel
  -> thispatcher script show / hide); five labels as live.comment and three captions (Sync Len, Lo Cut, Hi Cut)
  as painter live.texts, each with an invisible ubutton hover zone in front;
- the switches on the face: Sync On and Reverb On as power glyphs (536 112, 652 112) that draw their group
  inactive while off (Sync Length / the six reverb controls through a tricolor signature, so they stay
  editable; the captions through `active`); Hard Sync, a pill above the Phase box (gen~ `xsyncfm` 1 / 2
  through `+ 1.0`); AA an enum number box (AA Off · AA 2× · AA 4×, default 2×) with DC Block above it; Run is
  off the face (gen~ `on` stays at 1);
- three dice and three row resets (live.text buttons without a parameter): a click sends `dice <n>` /
  `reset <n>` to the voices display, which writes the row like a bar edit; the Value die and the Value reset
  read Shift at the click (`modifiers`; `dice 0 1` / `reset 0 1` = all four channels); the Sync die is drawn
  inactive while every voice is on Man (`dicesync` from the voices display);
- box order = z-order (the first box frontmost): every overlay is listed right before what it covers;
- the engine: `gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope` with its two buffer~s (49 frames, 4
  channels: room for the L/R ring), every parameter as a `prepend <Param>` message into the left inlet
  (docs/engine-interface.md §4), the tempo / transport signals into in1..in4 exactly as engine-interface.md §2
  says, outs 1/2 -> plugout~ and the meters (out3 and out4 unconnected);
- MIDI (gui.md §7): notein -> stripnote -> pitch class -> the trigger counters trg1..trg8 (C .. G one
  voice, A all voices);
- the two v8ui displays and the painters wired as docs/shell-interface.md says (bar drags straight to
  gen~, the twins, Level dials and Sync menus at mouse-up or a die / reset click, the scope's X/Y pad into
  Macro X / Y, the Display View echo, the NET view's rewiring, the sync flash through the Sync menus'
  tricolor; at load `xyinside 1`, `rewire 1`, `contrast 1`, `trail 1`, `lrswitch 1`);
- one development switch in the patching view only (boost): a comment, a loadmess with the default and
  clickable message boxes into gen~, for A/B in the Max editor (no parameter);
- live.banks for Push (gui.md §8) as the patcher's parameterbanks; the device project listing every
  runtime file (Freeze embeds only what the project lists).

The unfrozen .amxd is the source of truth once the user edits it in Max: this script refuses to overwrite
an existing file unless --force is given, and --force discards every edit made in Max since.

Usage: python3 devices/tg/scripts/bootstrap_shell.py [--template PATH] [--out PATH] [--force]
       python3 devices/tg/scripts/bootstrap_shell.py --list-params    (parameter table, Markdown)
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
OUT_FILE = "tg.amxd"  # user, 2026-12-01: the file stays tg.amxd; the instrument is "Tangled Geometry" (B, D: _legacy/)
TITLE = "Tangled Geometry"
GEN = "tg"
VERSION = "r5"

WIDTH = 852.0
HEIGHT = 169.0
FONT = "Ableton Sans Medium"
FS = 9.5
DIAL_H = 48.0
LINE_H = 15.0
LABEL_H = 13.0
NV = 8

# unit styles / modulation modes / types / visibility (Max refpage m4l-ref/parameters.maxref.xml)
U_INT, U_FLOAT, U_MS, U_HZ, U_DB, U_PCT, U_ST, U_CUSTOM = 0, 1, 2, 3, 4, 5, 7, 9
MOD_NONE, MOD_BIPOLAR, MOD_ABSOLUTE = 0, 2, 4
T_FLOAT, T_INT, T_ENUM = 0, 1, 2
STORED_ONLY = 1

PAINTER = {"live.dial": "tg_paint_dial.js", "live.tab": "tg_paint_tab.js", "live.text": "tg_paint_toggle.js",
           "live.menu": "tg_paint_sync.js", "live.numbox": "tg_paint_number.js"}
OUTS = {"live.dial": ["", "float"], "live.tab": ["", "", "float"], "live.text": ["", ""],
        "live.menu": ["", "", "float"], "live.numbox": ["", "float"]}
# Panel fill: a 7 % black veil reads as a slightly recessed surface in light and dark themes alike (no
# script recolours it yet; aliasing's pages script does, from live.colors).
PANEL_FILL = [0.0, 0.0, 0.0, 0.07]
BYPASS_OFF = [0.0, 1.0, 1.0, 0.0]  # r3: tricolor signature of the dial / number painters: cyan, alpha 1 = inactive look
FLASH_OFF = [1.0, 0.0, 1.0, 0.0]  # tricolor signature of tg_paint_sync.js: magenta, alpha = flash strength

# ---- face data (gui.md §3) ------------------------------------------------------------------------------

# channels in the face's tab order (FM · Freq · Amp · Band); key = gen~ Param prefix (engine-interface.md §4)
CHANNELS = [
    ("fm", "FM", "FM",
     "The FM rate of voice {k}: below the 20 Hz line in the display it pulses as a rhythm, above it sounds "
     "as a tone. While the voice syncs to a note value, Live's tempo sets the rate instead."),
    ("fr", "Freq Read", "FreqRd",
     "Where voice {k} reads its frequency modulation in the shared table, i.e. which voice's output bends "
     "its pitch. Near the top it reads the empty slot and runs on its own."),
    ("ar", "Amp Read", "AmpRd",
     "Where voice {k} reads its amplitude modulation in the shared table, i.e. which voice's output shapes "
     "its loudness. Near the top it reads the empty slot."),
    ("bd", "Band", "Band",
     "The pitch of voice {k}'s band-pass filter: it colours the voice and decides which part of its "
     "spectrum feeds the others."),
]
TAB_ITEMS = ["FM", "Freq", "Amp", "Band"]
EDIT_MODES = ["Draw", "Morph", "Rand"]  # exactly these: tg_paint_tab.js draws them as icons
VIEWS = ["Scope", "Net", "L/R"]  # r3: L/R = the scope view showing the output (x left, y right)
NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G"]  # voice 1 .. 8 on Man (gui.md §7, shell-interface §6)
# decision R1 (face-r2-2026-12-01.md): 20 note values by family (triplets, straight, dotted), Off = 20, and
# "Man <note>" = 21 (engine-interface.md §4 sync1..8)
SYNC_VALUES = ["1/32T", "1/16T", "1/8T", "1/4T", "1/2T", "1/1T",
               "1/32", "1/16", "1/8", "1/4", "1/2", "1/1", "2/1", "4/1",
               "1/32D", "1/16D", "1/8D", "1/4D", "1/2D", "1/1D", "Off"]
SYNC_OFF = 20
assert SYNC_VALUES[SYNC_OFF] == "Off" and len(SYNC_VALUES) == 21
SYNC_LENGTHS = ["×8", "×4", "×2", "×1", "×½", "×¼", "×⅛"]
AA_STEPS = ["AA Off", "AA 2×", "AA 4×"]  # r4: index 1 = r3's On


def col_x(k: int) -> float:
    """Voice column k (0-based): x = 48 + 36 k (gui.md §1 Grid)."""
    return 48.0 + 36.0 * k


# Reverb (gui.md §3.4; DSP and defaults: docs/reverb.md §10 RV14, decision N13; rects unchanged since r2c). ONE table, so
# a change is one line: key, Long, Short, min, max, default, unit style, units, gen~ Param, scale to the Param, info
# text, rect. Size, Decay and Mod are the original's own scales (plain numbers: Size and Decay as whole numbers
# through the sprintf-style custom unit "%0.0f", the parameter stays float [sourced: m4l-ref/parameters.maxref.xml
# "Custom Units"]), Mix in %, the cuts in dB.
REVERB = [
    ("rv_size", "Reverb Size", "Size", -48.0, 60.0, 12.0, U_CUSTOM, "%0.0f", "rvsize", None,
     "Size of the reverb's space: +12 doubles every delay time, so turning it bends the pitch of the tail "
     "for a moment. Low values give a short, metallic resonator.", [654, 6, 52, 48]),
    ("rv_decay", "Reverb Decay", "Decay", 0.0, 120.0, 36.0, U_CUSTOM, "%0.0f", "rvdecay", None,
     "How long the tail rings: +12 doubles the decay time (about 2.5 s at 36, about 10 s at 60).",
     [708, 6, 52, 48]),
    ("rv_mod", "Reverb Mod", "Mod", 0.0, 2.0, 0.5, U_FLOAT, None, "rvmod", None,
     "A slow wobble of the reverb's delay times: higher values move them further and faster, a chorus "
     "that keeps a long tail from ringing on one pitch.", [654, 58, 52, 48]),
    ("rv_mix", "Reverb Mix", "Mix", 0.0, 100.0, 30.0, U_PCT, None, "rvmix", 0.01,
     "Balance between the dry voices and the reverb.", [708, 58, 52, 48]),
    ("rv_locut", "Reverb Lo Cut", "Lo Cut", 0.0, 30.0, 0.0, U_DB, None, "rvlocut", None,
     "Cuts the lows inside the reverb's loop, by this much on every pass, so the low end of the tail dies "
     "first.", [654, 147, 52, 15]),
    ("rv_hicut", "Reverb Hi Cut", "Hi Cut", 0.0, 30.0, 6.0, U_DB, None, "rvhicut", None,
     "Cuts the highs inside the reverb's loop, by this much on every pass, so the tail grows darker as it "
     "fades.", [708, 147, 52, 15]),
]

# Development switches (patching view only: no live.* object, no parameter, not on the face). Each: gen~
# Param, its default (sent by a loadmess; the same as the Param's own default), clickable values, comment.
DEV_SWITCHES = [
    ("boost", 1, [0, 1],
     "boost: the original's fixed +9 dB shelves (500 Hz, 2 kHz) before the reverb. 1 = on (as the original), "
     "0 = off. Click to A/B (reverb.md RV13)."),
    # r5: xsyncfm left the development switches: the face's Hard Sync drives it (1 / 2)
]

DEVICE_INFO = ("Eight voices in a ring of mutual modulation: each voice writes its output into one slot of a "
               "shared table and reads its frequency and its amplitude from other slots, so every voice bends "
               "the others. Per voice: FM rate, where it reads, a band-pass, level and sync (a note value at "
               "Live's tempo, Off, or Man: MIDI notes C to G fire voices 1 to 8, A fires all). X and Y scale "
               "all channels at once; Damping sets how hard the voices push back; a reverb closes the chain. "
               "Inspired by the Reaktor ensemble TG-1S.")
VOICES_INFO = ("One column per voice: its oscillator at the top, the shared table with the read heads (blue: "
               "frequency, pink: amplitude) and the bars of the selected channel. Drag across the bars to draw "
               "(Shift: a line, Cmd: one bar finely); a double-click sets a bar to 0.5. Edit Mode changes what "
               "a drag does. At the top right of the bars: how much the X/Y point scales the shown channel "
               "right now (×1.00 at the centre).")
# The dice (decision R6; build/tg/r2/display-notes.md "Shell needs" (a)): live.text buttons WITHOUT a parameter,
# drawn by tg_paint_toggle.js from their label; a click sends `dice <n>` to the voices display (the Value die
# `dice 0 $1` with Shift, r5: shift_click in build()), which rolls the row's values and writes them as a bar edit
# does (outlet 0 to gen~, outlet 1 once to each live.* object).
# (scripting name, label = the painter's glyph, rect, message, info title, info text)
DICE = [
    ("dice_value", "Dice2", [340, 105, 18, 15], "dice 0", "Roll Values",
     "Rolls the eight values of the shown channel (FM, Freq Read, Amp Read or Band) to random values. "
     "Shift-click rolls all four channels at once."),
    ("dice_level", "Dice3", [340, 126, 18, 15], "dice 1", "Roll Levels",
     "Rolls the eight voice levels to random values."),
    ("dice_sync", "Dice4", [340, 148, 18, 15], "dice 2", "Roll Syncs",
     "Rolls every voice not on Man to a random note value or Off (about one in four goes Off); voices on Man "
     "stay as they are. Inactive while every voice is on Man."),
]
# r3: the row resets, right of each row label (in front of the row label's hover zone, so listed before it; F2): live.text
# buttons WITHOUT a parameter, drawn by tg_paint_toggle.js as the reset glyph; a click sends `reset <n>` to the voices
# display (the Value reset `reset 0 $1` with Shift, r5), which writes the row's defaults as a die does.
# (scripting name, rect, message, info title, info text)
RESETS = [
    ("reset_value", [36, 104, 11, 15], "reset 0", "Reset Values",
     "Sets the eight values of the shown channel (FM, Freq Read, Amp Read or Band) back to 0.5. Shift-click sets "
     "all four channels back."),
    ("reset_level", [36, 125, 11, 15], "reset 1", "Reset Levels", "Sets the eight voice levels back to full."),
    ("reset_sync", [36, 147, 11, 15], "reset 2", "Reset Syncs", "Sets every voice's sync back to Off, Man included."),
]
# the label each reset sits in front of
RESET_LABEL = {"reset_value": "lbl_value", "reset_level": "lbl_level", "reset_sync": "lbl_sync"}
# r3: the reverb's controls drawn inactive while Reverb On is off (dials and numbers through tricolor, the captions
# through active)
REVERB_DIM = ["rv_size", "rv_decay", "rv_mod", "rv_mix", "rv_locut", "rv_hicut"]
SCOPE_INFO = ("SCOPE: every voice as a dot at its frequency read (x) and amplitude read (y). Drag in the square "
              "to move X and Y; a double-click or Center returns them to the centre. NET: who reads whom. Click a "
              "voice to select it; drag a dot (where a voice reads) to another voice or to the empty slot to "
              "rewire it, with Cmd for in-between positions.")
METER_INFO = [("Output Meter", "Output level, left channel."), ("Output Meter", "Output level, right channel.")]


@dataclass
class Ctl:
    cls: str
    var: str
    rect: list[float] | None        # presentation rect; None = off the face (hidden box)
    vo: dict
    gen: str | None = None          # gen~ Param ("prepend <gen>")
    scale: float | None = None      # multiply before gen~
    offset: float | None = None     # r5: add before gen~ (after the scale)
    disp: tuple[str, ...] = ()      # displays that also get "<gen> <value>": "voices", "scope"
    extra: dict = field(default_factory=dict)
    hidden: bool = False            # saved hidden state (Value rows of channels 1..3)


@dataclass
class Label:
    text: str
    rect: list[float]
    var: str
    just: int                       # 0 left, 1 centre
    tip: tuple[str, str]            # (info title, info text) of the hover zone
    caption: bool = False           # r3: a painter live.text (no parameter, ignoreclick) that can be drawn inactive


def r(x: float, y: float, w: float, h: float) -> list[float]:
    return [float(x), float(y), float(w), float(h)]


def valueof(long: str, short: str, ptype: int, *, mmin: float | None = None, mmax: float | None = None,
            initial: float = 0, unitstyle: int = U_FLOAT, modmode: int = MOD_NONE, enum: list[str] | None = None,
            units: str | None = None, exponent: float | None = None, info: str = "",
            invisible: int | None = None, steps: int | None = None) -> dict:
    v: dict = {"parameter_longname": long, "parameter_shortname": short, "parameter_type": ptype,
               "parameter_initial_enable": 1, "parameter_initial": [initial], "parameter_unitstyle": unitstyle,
               "parameter_modmode": modmode, "parameter_linknames": 0}
    if mmin is not None:
        v["parameter_mmin"] = mmin
    if mmax is not None:
        v["parameter_mmax"] = mmax
    if enum is not None:
        v["parameter_enum"] = enum
        v["parameter_mmax"] = len(enum) - 1
    if units is not None:
        v["parameter_units"] = units
    if exponent is not None:
        v["parameter_exponent"] = exponent
    if steps is not None:
        v["parameter_steps"] = steps
    v["parameter_info"] = info
    v["parameter_annotation_name"] = long
    if invisible is not None:
        v["parameter_invisible"] = invisible
    return v


def flt(long: str, short: str, lo: float, hi: float, init: float, info: str, **kw) -> dict:
    return valueof(long, short, T_FLOAT, mmin=lo, mmax=hi, initial=init, modmode=MOD_BIPOLAR, info=info, **kw)


def enm(long: str, short: str, items: list[str], init: int, info: str, **kw) -> dict:
    return valueof(long, short, T_ENUM, enum=items, initial=init, modmode=MOD_ABSOLUTE, info=info, **kw)


def sync_items(k: int) -> list[str]:
    return SYNC_VALUES + [f"Man {NOTES[k]}"]


def controls() -> list[Ctl]:
    """Every live.* parameter of the face in gui.md §3 order (67 automatable + 3 stored-only; the dice and the
    resets are not parameters, see DICE, RESETS)."""
    C: list[Ctl] = []
    both = ("voices", "scope")
    # ---- voices panel (gui.md §3.1) ----
    C.append(Ctl("live.tab", "edit_channel", r(8, 35, 38, 60), enm(
        "Edit Channel", "Channel", TAB_ITEMS, 0,
        "Which channel the bars and the Value row show and edit: FM, Freq Read, Amp Read or Band.",
        invisible=STORED_ONLY),
        extra={"num_lines_patching": 4, "num_lines_presentation": 4, "multiline": 1, "livemode": 1}))
    for ci, (key, long, short, info) in enumerate(CHANNELS):
        for k in range(NV):
            C.append(Ctl("live.numbox", f"v_{key}_{k + 1}", r(col_x(k), 104, 34, LINE_H), flt(
                f"{k + 1} {long}", f"{k + 1} {short}", 0.0, 1.0, 0.5, info.format(k=k + 1)),
                gen=f"{key}{k + 1}", disp=both, hidden=ci != 0))
    for k in range(NV):
        C.append(Ctl("live.dial", f"lvl_{k + 1}", r(col_x(k) + 4, 121, 25, 23), flt(
            f"{k + 1} Level", f"{k + 1} Level", 0.0, 1.0, 1.0,
            f"Level of voice {k + 1}. The voice writes its output into the table at this level too, so "
            "turning it down also weakens what it does to the others."),
            gen=f"lvl{k + 1}", disp=both, extra={"appearance": 1, "showname": 0, "shownumber": 0}))
    for k in range(NV):
        C.append(Ctl("live.menu", f"sync_{k + 1}", r(col_x(k), 147, 34, LINE_H), enm(
            f"{k + 1} Sync", f"{k + 1} Sync", sync_items(k), SYNC_OFF,
            f"What restarts voice {k + 1}'s oscillator: a note value at Live's tempo (triplet, straight or "
            f"dotted; it then also sets the voice's FM rate from the tempo), Off, or Man: the MIDI note "
            f"{NOTES[k]} in any octave or the note A. The outline flashes on every restart."),
            # the voices display hears the choices: its Sync die rolls only voices on a note value
            gen=f"sync{k + 1}", disp=("voices",), extra={"tricolor": list(FLASH_OFF)}))
    C.append(Ctl("live.tab", "edit_mode", r(340, 7, 18, 49), enm(
        "Edit Mode", "Edit Mode", EDIT_MODES, 0,
        "What a drag on the bars does: Draw sets the bars under the mouse, Morph moves all bars by the same "
        "amount, Rand moves the other bars by random amounts up or down.", invisible=STORED_ONLY),
        extra={"num_lines_patching": 3, "num_lines_presentation": 3, "multiline": 1, "livemode": 1}))
    # ---- scope panel (gui.md §3.2): the view switch is drawn by the display, stored by a hidden tab ----
    C.append(Ctl("live.tab", "display_view", None, enm(
        "Display View", "View", VIEWS, 0,
        "What the right-hand display shows: the scope of the read positions, the network of who reads "
        "whom (SCOPE · NET in its header), or the scope of the output, left against right (the switch at "
        "the scope's bottom right).", invisible=STORED_ONLY),
        extra={"num_lines_patching": 1, "num_lines_presentation": 1, "multiline": 0}))
    # ---- perform panel (gui.md §3.3) ----
    xy = ("Moves the X/Y point that scales all four channels of every voice at once; at the centre nothing "
          "changes. Drag in the scope to move X and Y together.")
    C.append(Ctl("live.dial", "macx", r(538, 6, 52, DIAL_H), flt("Macro X", "X", 0.0, 0.7, 0.35355, xy),
                 gen="macx", disp=("scope",)))
    C.append(Ctl("live.dial", "macy", r(592, 6, 52, DIAL_H), flt("Macro Y", "Y", 0.0, 0.7, 0.35355, xy),
                 gen="macy", disp=("scope",)))
    C.append(Ctl("live.dial", "fmcurve", r(538, 58, 52, DIAL_H), flt(
        "FM Curve", "FM", 0.0, 1.0, 0.504,
        "Bends the response of all FM values: how much of each FM bar lies in rhythm and how much in tone."),
        gen="power", disp=both))
    C.append(Ctl("live.dial", "readcurve", r(592, 58, 52, DIAL_H), flt(
        "Read Curve", "Read", 0.0, 1.0, 0.504,
        "Bends the response of all Freq Read and Amp Read values: how they spread across the table's slots."),
        gen="alt", disp=both))
    C.append(Ctl("live.numbox", "synclen", r(538, 147, 52, LINE_H), enm(
        "Sync Length", "Sync Len", SYNC_LENGTHS, 3,
        "Scales the tempo-derived FM rate of every voice that syncs to a note value; the restarts keep "
        "their note value."), gen="synclen", extra={"tricolor": list(BYPASS_OFF)}))  # r4: dimmed while Sync On is off
    C.append(Ctl("live.numbox", "syncphase", r(592, 147, 52, LINE_H), flt(
        "Sync Phase", "Phase", -1.0, 1.0, 0.0,
        "Where in its cycle an oscillator starts again on a restart: 0 is the rising zero crossing, ±1 a "
        "whole cycle away."), gen="syncphase"))
    # r5 (F10, user 2026-12-01): Hard Sync, a pill right above the Phase box (Phase's caption gone): off = xsyncfm 1 (a
    # grid pulse resets only the slow oscillator, as the original, no click; a MIDI trigger on Man resets the fast one
    # too, so it is heard: Gemini's point, the user took it), on = xsyncfm 2 (every pulse resets the fast one too)
    C.append(Ctl("live.text", "hard_sync", r(592, 128, 52, LINE_H), enm(
        "Hard Sync", "Hard", ["Off", "On"], 0,
        "Off: a restart on the grid resets only the slow oscillator, as in the original, so voices above 1 Hz go "
        "on without a click; a MIDI trigger on Man still restarts the fast one, so you hear it. On: every restart "
        "also resets the fast oscillator, so each grid pulse is heard at any FM rate, tight, with a short soft "
        "attack."),
        gen="xsyncfm", offset=1.0, extra={"mode": 1, "text": "Hard", "texton": "Hard"}))
    # r4 (F5, user 2026-12-01): Sync On, a power glyph above Sync Length (2 px from the panel's left edge, as the
    # reverb's); off: every voice on a note value runs as on Off, Sync Length drawn dimmed
    C.append(Ctl("live.text", "sync_on", r(536, 112, 15, 15), enm(
        "Sync On", "Sync", ["Off", "On"], 1,
        "Switches the clock sync of the voices on note values on or off. Off, they run free as on Off: no "
        "restarts on the grid, and their FM glides to its own value in half a second. Voices on Man still "
        "restart from MIDI. The note values and the Sync Length stay; Sync Length is drawn dimmed while it is off."),
        gen="syncon", extra={"mode": 1, "text": "Power", "texton": "Power"}))
    # ---- reverb panel (gui.md §3.4) ----
    for var, long, short, lo, hi, init, us, units, gen, scale, info, rect in REVERB:
        cls = "live.dial" if rect[3] == DIAL_H else "live.numbox"
        C.append(Ctl(cls, var, r(*rect), flt(long, short, lo, hi, init, info, unitstyle=us, units=units),
                     gen=gen, scale=scale, extra={"tricolor": list(BYPASS_OFF)}))
    # Reverb On (gen~ `rvon`): a power glyph at the Sync glyph's height, 652 112, above Lo Cut, overlapping nothing
    # (r2c: a pill, r3: at the panel's top left over Size's box; F8 moved it). build() still lists it before Size
    C.append(Ctl("live.text", "reverb_on", r(652, 112, 15, 15), enm(
        "Reverb On", "Reverb", ["Off", "On"], 1,
        "Switches the reverb after the voices on or off. Off bypasses it with a short fade: the tail is cut, "
        "and the reverb starts empty when you switch it on again. While it is off its controls are drawn "
        "dimmed; they keep their settings and can still be changed."),
        gen="rvon", extra={"mode": 1, "text": "Power", "texton": "Power"}))
    # ---- out panel (gui.md §3.5) ----
    # Damping: 2.3 ms .. 23 s to -20 dB (the gen~ Param takes ms). Live has no true exponential scale; the
    # exponent 6 puts 23 ms / 230 ms / 2.3 s at about 31 / 46 / 68 % of the dial (an exponential law: 25 /
    # 50 / 75 %). Unit style ms: Live shows values from 1000 ms on in seconds.
    C.append(Ctl("live.dial", "damping", r(770, 6, 52, DIAL_H), flt(
        "Damping", "Damping", 2.302585, 23025.85, 2302.585,
        "Release of each voice's peak normaliser (time to −20 dB). Short times pull every voice straight "
        "back to full level, dense and hard; long times let a loud moment hold a voice down for a while.",
        unitstyle=U_MS, exponent=6.0), gen="damping"))
    C.append(Ctl("live.dial", "output", r(770, 58, 52, DIAL_H), flt(
        "Output", "Output", -48.0, 0.0, -6.0, "Output level of the device.", unitstyle=U_DB), gen="outdb"))
    # r3: AA in place of Run (gen~ `aa`; Run's `on` stays at its default 1). r4 (user 2026-12-01): three steps,
    # default 2x, an enum number box on the number row (y 147) with the name in each item; DC above it
    C.append(Ctl("live.numbox", "aa", r(770, 147, 52, LINE_H), enm(
        "Anti-Aliasing", "AA", AA_STEPS, 1,
        "Runs the voices at a higher rate inside the device and filters the result back down: less fold-back "
        "and a finer sound. 2× is like the original with 2x oversampling; 4× goes further and costs about twice "
        "as much CPU again. The voices keep playing when you switch. 4× works up to 48 kHz (above it acts as "
        "2×), 2× up to 96 kHz."),
        gen="aa"))
    C.append(Ctl("live.text", "dc", r(770, 128, 52, LINE_H), enm(
        "DC Block", "DC", ["Off", "On"], 1, "Removes any DC offset from the output."),
        gen="dcblock", extra={"mode": 1, "text": "DC", "texton": "DC"}))
    return C


# face r2c (build/tg/design/r2/r2c-rects.md §1): the page column 18 px, everything right of the Voices panel -12
PANELS = [(r(4, 4, 358, 161), "panel_voices"), (r(366, 4, 164, 161), "panel_scope"),
          (r(534, 4, 112, 161), "panel_perform"), (r(650, 4, 112, 161), "panel_reverb"),
          (r(766, 4, 78, 161), "panel_out")]
VOICES_RECT = r(48, 7, 288, 94)
SCOPE_RECT = r(368, 6, 160, 157)
# gui.md §3.5: one stereo meter at 826 8 14 153 -> two mono live.meter~ (L, R), 6 px each, 2 px apart
METERS = [(r(826, 8, 6, 153), "meter_l", 0), (r(834, 8, 6, 153), "meter_r", 1)]


def labels(by_var: dict[str, Ctl]) -> list[Label]:
    def ctl_tip(var: str) -> tuple[str, str]:
        vo = by_var[var].vo
        return vo["parameter_longname"], vo["parameter_info"]
    osc = ("Oscillators", "Each voice's raw oscillator, drawn in the strip at the top of the display.")
    table = ("Table", "The shared table: every voice writes its output into one slot (brightness); the heads "
                      "show where the voices read (blue: frequency, pink: amplitude).")
    value = ("Value", "The selected channel's eight values, one per voice: type, drag or map them. The bars "
                      "above edit the same parameters.")
    level = ("Level", "The level of each voice (its value shows in the scope's footer while you hover the "
                      "voice).")
    sync = ("Sync", "What restarts each voice: a note value, Off, or Man (MIDI notes C to G, or A for all). The "
                    "outline flashes on every restart.")
    return [
        Label("Osc", r(8, 4, 38, LABEL_H), "lbl_osc", 0, osc),
        Label("Table", r(8, 16, 38, LABEL_H), "lbl_table", 0, table),
        Label("Value", r(8, 103, 38, LABEL_H), "lbl_value", 0, value),
        Label("Level", r(8, 125, 38, LABEL_H), "lbl_level", 0, level),
        Label("Sync", r(8, 146, 38, LABEL_H), "lbl_sync", 0, sync),
        # r4: Sync Length's caption dims with Sync On; r5 (user): "Sync Len", and Phase's caption gone (Hard sits there;
        # the Phase box's info text names it)
        Label("Sync Len", r(538, 128, 52, LABEL_H), "lbl_synclen", 1, ctl_tip("synclen"), caption=True),
        Label("Lo Cut", r(654, 128, 52, LABEL_H), "lbl_locut", 1, ctl_tip("rv_locut"), caption=True),
        Label("Hi Cut", r(708, 128, 52, LABEL_H), "lbl_hicut", 1, ctl_tip("rv_hicut"), caption=True),
    ]


# Push banks (gui.md §8): (name <= 11 characters, 8 encoders by Long Name, buttons)
def banks() -> list[tuple[str, list[str], list[str]]]:
    per = lambda fmt: [fmt.format(k=k) for k in range(1, NV + 1)]  # noqa: E731
    return [
        ("Main", ["Damping", "Output", "Macro X", "Macro Y", "FM Curve", "Read Curve", "Sync Length", "Sync Phase"],
         ["Sync On", "Hard Sync", "Anti-Aliasing", "DC Block"]),  # r4: Sync On; r5: Hard Sync; AA (3 steps) on a button [open: Push]
        ("Reverb", ["Reverb Size", "Reverb Decay", "Reverb Mod", "Reverb Mix", "Reverb Lo Cut", "Reverb Hi Cut",
                    "Damping", "Output"], ["Reverb On"]),
        ("FM", per("{k} FM"), []),
        ("Freq Read", per("{k} Freq Read"), []),
        ("Amp Read", per("{k} Amp Read"), []),
        ("Band", per("{k} Band"), []),
        ("Level", per("{k} Level"), []),
        ("Sync", per("{k} Sync"), []),
    ]


def visible_rows(channel: int) -> dict[str, bool]:
    """Edit Channel rule: the Value twins of the selected channel are shown, the other three rows hidden."""
    return {f"v_{key}_{k + 1}": ci == channel for ci, (key, *_) in enumerate(CHANNELS) for k in range(NV)}


# ---- patch building -----------------------------------------------------------------------------------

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
                         "outlettype": outs, "patching_rect": [x, y, w or max(40.0, 7.0 * len(text)), 22.0],
                         **extra})

    def msg(self, text: str, x: float, y: float, w: float = 0) -> str:
        return self.add({"maxclass": "message", "text": text, "numinlets": 2, "numoutlets": 1,
                         "outlettype": [""], "patching_rect": [x, y, w or max(40.0, 7.0 * len(text)), 22.0]})

    def wire(self, src: str, outlet: int, dst: str, inlet: int) -> None:
        self.lines.append({"patchline": {"source": [src, outlet], "destination": [dst, inlet]}})


def annotate(box: dict, name: str = "", text: str = "") -> dict:
    """Info title and text in all four places (box annotation / annotation_name, valueof parameter_info /
    parameter_annotation_name): Live and Max read the box attributes, the README the valueof."""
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


def build(template: dict) -> dict:
    pat = template["patcher"]
    plugout = next(b["box"] for b in pat["boxes"] if b["box"].get("text") == "plugout~")
    C = controls()
    by_var = {c.var: c for c in C}
    p = Patch()

    # ---- panels (background layer, first in the box order) ----------------------------------------------
    for rect, var in PANELS:
        p.add({"maxclass": "panel", "varname": var, "numinlets": 1, "numoutlets": 0, "background": 1,
               "mode": 0, "border": 0, "rounded": 4, "bgcolor": PANEL_FILL, "bgfillcolor": PANEL_FILL,
               "patching_rect": prect(rect), "presentation": 1, "presentation_rect": rect})

    # ---- face controls ------------------------------------------------------------------------------------
    ids: dict[str, str] = {}
    # the first box is the frontmost (.claude/rules/max-patch.md): Reverb On goes right before Size (fix F1, Live
    # 2026-12-01: in r3 it overlapped Size's box and, emitted after it, lay behind it; since F8 it overlaps nothing)
    order = [c for c in C if c.var != "reverb_on"]
    order.insert(next(k for k, c in enumerate(order) if c.var == "rv_size"), by_var["reverb_on"])
    for c in order:
        box: dict = {"maxclass": c.cls, "varname": c.var, "fontname": FONT, "fontsize": FS,
                     "numinlets": 1, "numoutlets": len(OUTS[c.cls]), "outlettype": OUTS[c.cls],
                     "parameter_enable": 1}
        if c.rect is not None:
            box.update({"patching_rect": prect(c.rect), "presentation": 1, "presentation_rect": c.rect,
                        "jspainterfile": PAINTER[c.cls]})
        else:
            box["patching_rect"] = [1560.0, 640.0, 60.0, 15.0]
        if c.cls == "live.dial":
            box.update({"showname": 1, "shownumber": 1})
        if c.cls == "live.text" and c.extra.get("mode") == 1:
            box["outputmode"] = 1  # toggles switch on mouse-up (Ableton checklist)
        box.update(c.extra)
        if c.cls == "live.text":
            box["automation"], box["automationon"] = c.vo["parameter_enum"]
        if c.hidden:
            box["hidden"] = 1
        saa: dict = {"valueof": c.vo}
        if "tricolor" in c.extra:
            saa["tricolor"] = {"expression": ""}
        box["saved_attribute_attributes"] = saa
        ids[c.var] = p.add(annotate(box))
    # the dice: button-mode live.text with no parameter (nothing stored, automated or in a Push bank)
    for var, label, rect, _msg, title, info in DICE:
        ids[var] = p.add(annotate({
            "maxclass": "live.text", "varname": var, "fontname": FONT, "fontsize": FS, "numinlets": 1,
            "numoutlets": len(OUTS["live.text"]), "outlettype": OUTS["live.text"], "parameter_enable": 0,
            "mode": 0, "text": label, "texton": label, "patching_rect": prect(rect), "presentation": 1,
            "presentation_rect": r(*rect), "jspainterfile": PAINTER["live.text"]}, title, info))

    # ---- displays -----------------------------------------------------------------------------------------
    def v8ui(fname: str, rect: list[float], var: str, nout: int, title: str, text: str) -> str:
        return p.add(annotate({
            "maxclass": "v8ui", "filename": fname, "embed": 0, "border": 0, "numinlets": 1, "numoutlets": nout,
            "outlettype": [""] * nout, "parameter_enable": 0, "patching_rect": prect(rect), "presentation": 1,
            "presentation_rect": list(rect), "varname": var,
            "textfile": {"filename": fname, "flags": 0, "embed": 0, "autowatch": 1}}, title, text))
    voices = v8ui("tg_voices.js", VOICES_RECT, "voices", 4, "Voices", VOICES_INFO)
    scope = v8ui("tg_scope.js", SCOPE_RECT, "scope", 3, "Scope", SCOPE_INFO)

    # ---- meters ---------------------------------------------------------------------------------------------
    meter_ids = []
    for rect, var, outlet in METERS:
        meter_ids.append((p.add(annotate({
            "maxclass": "live.meter~", "numinlets": 1, "numoutlets": 2, "outlettype": ["float", "int"],
            "patching_rect": prect(rect), "presentation": 1, "presentation_rect": rect, "varname": var},
            *METER_INFO[outlet])), outlet))

    # ---- labels, each with its hover zone right before it (in front) --------------------------------------
    label_ids: dict[str, str] = {}
    resets = {RESET_LABEL[row[0]]: row for row in RESETS}
    for lb in labels(by_var):
        if lb.var in resets:
            # r3: the row's reset in front of the label's hover zone (fix F2, Live 2026-12-01: emitted after the
            # zones, it lay behind them and the zone took its clicks)
            var, rect, _msg, title, info = resets[lb.var]
            ids[var] = p.add(annotate({
                "maxclass": "live.text", "varname": var, "fontname": FONT, "fontsize": FS, "numinlets": 1,
                "numoutlets": len(OUTS["live.text"]), "outlettype": OUTS["live.text"], "parameter_enable": 0,
                "mode": 0, "text": "Reset", "texton": "Reset", "patching_rect": prect(rect), "presentation": 1,
                "presentation_rect": r(*rect), "jspainterfile": PAINTER["live.text"]}, title, info))
        p.add(annotate({"maxclass": "ubutton", "varname": lb.var + "_tip", "handoff": "", "hilite": 0,
                        "numinlets": 1, "numoutlets": 4, "outlettype": ["bang", "bang", "", "int"],
                        "parameter_enable": 0, "patching_rect": prect(lb.rect), "presentation": 1,
                        "presentation_rect": list(lb.rect)}, *lb.tip))
        if lb.caption:
            # r3: a caption the reverb can dim: a live.text without a parameter, drawn by the toggle painter from
            # its "~" label; ignoreclick, so the hover zone behind it shows the info text
            label_ids[lb.var] = p.add({
                "maxclass": "live.text", "varname": lb.var, "fontname": FONT, "fontsize": FS, "numinlets": 1,
                "numoutlets": len(OUTS["live.text"]), "outlettype": OUTS["live.text"], "parameter_enable": 0,
                "mode": 0, "text": "~" + lb.text, "texton": "~" + lb.text, "ignoreclick": 1, "active": 1,
                "patching_rect": prect(lb.rect), "presentation": 1, "presentation_rect": list(lb.rect),
                "jspainterfile": PAINTER["live.text"]})
            continue
        label_ids[lb.var] = p.add({
            "maxclass": "live.comment", "text": lb.text, "numinlets": 1, "numoutlets": 0,
            "patching_rect": prect(lb.rect), "presentation": 1, "presentation_rect": list(lb.rect),
            "fontname": FONT, "fontsize": FS, "textjustification": lb.just, "varname": lb.var})

    # ---- engine -------------------------------------------------------------------------------------------
    p.boxes.append({"box": {**plugout, "id": "obj-plugout", "patching_rect": [40.0, 1000.0, 120.0, 22.0]}})
    gen = p.obj(f"gen~ @gen {GEN} @tgstate ---tgstate @tgscope ---tgscope", 40.0, 940.0, 4,
                ["signal", "signal", "signal", "signal"], w=360.0)
    # r3: tgstate 49 frames (frame 48: the L/R ring's write index), tgscope 4 channels (2, 3: the L/R ring)
    p.obj("buffer~ ---tgstate @samps 49 1", 440.0, 940.0, 1, ["float", "bang"], w=200.0)
    p.obj("buffer~ ---tgscope @samps 2048 4", 440.0, 970.0, 1, ["float", "bang"], w=200.0)
    p.wire(gen, 0, "obj-plugout", 0)
    p.wire(gen, 1, "obj-plugout", 1)
    for mid, outlet in meter_ids:
        p.wire(gen, outlet, mid, 0)

    # tempo and transport (engine-interface.md §2), exactly:
    #   plugphasor~ -> in1; plugsync~ out6 -> sig~ -> in2; out0 -> sig~ -> in3; out5 -> sig~ -> in4
    phasor = p.obj("plugphasor~", 40.0, 820.0, 1, ["signal", "list"], w=90.0)
    psync = p.obj("plugsync~", 160.0, 820.0, 1, ["int", "int", "int", "float", "list", "float", "float", "int",
                                                 "int"], w=200.0)
    p.wire(phasor, 0, gen, 0)
    for outlet, inlet, x in ((6, 1, 160.0), (0, 2, 240.0), (5, 3, 320.0)):
        s = p.obj("sig~", x, 870.0, 1, ["signal"])
        p.wire(psync, outlet, s, 0)
        p.wire(s, 0, gen, inlet)

    # ---- MIDI -> trigger counters (gui.md §7, engine-interface.md trg1..8; face r2c has no Trig button) ------
    notein = p.obj("notein", 40.0, 560.0, 1, ["int", "int", "int"])
    strip = p.obj("stripnote", 40.0, 590.0, 2, ["int", "int"], w=70.0)
    pclass = p.obj("% 12", 40.0, 620.0, 2, ["int"])
    sel = p.obj("sel 0 1 2 3 4 5 6 7 9", 40.0, 650.0, 10, ["bang"] * 9 + [""], w=170.0)
    p.wire(notein, 0, strip, 0)
    p.wire(notein, 1, strip, 1)  # note-ons only (velocity > 0)
    p.wire(strip, 0, pclass, 0)
    p.wire(pclass, 0, sel, 0)
    allv = p.obj("t b b b b b b b b", 240.0, 680.0, 1, ["bang"] * NV, w=140.0)
    p.wire(sel, 8, allv, 0)  # A: every voice
    for k in range(NV):
        # counter min 1 max 65535: the first bang outputs 1, a change from the Param's default 0; any
        # change fires the voice's sync pulse if it is on Man; wrapping back to 1 is a change too
        cnt = p.obj("counter 1 65535", 40.0 + 110.0 * k, 720.0, 5, ["int", "", "", "int"], w=100.0)
        pre = p.obj(f"prepend trg{k + 1}", 40.0 + 110.0 * k, 750.0, 1, [""], w=90.0)
        p.wire(sel, k, cnt, 0)
        p.wire(allv, NV - 1 - k, cnt, 0)
        p.wire(cnt, 0, pre, 0)
        p.wire(pre, 0, gen, 0)

    # ---- parameters -> gen~ and the displays -------------------------------------------------------------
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
        if c.offset is not None:
            of = p.obj(f"+ {c.offset}", x, y + 25.0, 2, ["float"])
            p.wire(src, 0, of, 0)
            src = of
        pre = p.obj(f"prepend {c.gen}", x, y + 28.0, 1, [""], w=110.0)
        p.wire(src, 0, pre, 0)
        p.wire(pre, 0, gen, 0)
        if "voices" in c.disp:
            p.wire(pre, 0, voices, 0)
        if "scope" in c.disp:
            p.wire(pre, 0, scope, 0)

    # UI states -> displays
    for i, (var, name, disp) in enumerate((("edit_channel", "channel", voices), ("edit_mode", "editmode", voices),
                                           ("display_view", "view", scope))):
        pre = p.obj(f"prepend {name}", 1400.0 + 130.0 * i, 600.0, 1, [""], w=110.0)
        p.wire(ids[var], 0, pre, 0)
        p.wire(pre, 0, disp, 0)

    # Edit Channel -> show the selected channel's Value row, hide the other three (thispatcher scripting)
    tp = p.obj("thispatcher", 1400.0, 760.0, 1, ["", ""], w=90.0)
    csel = p.obj("sel 0 1 2 3", 1400.0, 680.0, 5, ["bang"] * 4 + [""], w=90.0)
    p.wire(ids["edit_channel"], 0, csel, 0)
    for ci in range(len(CHANNELS)):
        rows = visible_rows(ci)
        text = ", ".join(f"script {'show' if v else 'hide'} {var}" for var, v in rows.items())
        m = p.msg(text, 1400.0 + 160.0 * ci, 720.0, w=150.0)
        p.wire(csel, ci, m, 0)
        p.wire(m, 0, tp, 0)

    # ---- display outlets (shell-interface.md §3, §4, §7) ---------------------------------------------------
    p.wire(voices, 0, gen, 0)  # bar drags and die rolls straight to gen~ (no undo entries)
    # outlet 1 (mouse-up of a bar edit, a die click): each changed value once into its live.* object, which
    # outputs it and whose prepend re-sends it to gen~ and the displays: the 32 Value twins, the 8 Level dials
    # (a float 0 .. 1) and the 8 Sync menus (an int 0 .. 20: a note value or Off)
    twin_names = [f"{key}{k + 1}" for key, *_ in CHANNELS for k in range(NV)]
    write_targets = [(n, f"v_{n[:2]}_{n[2:]}") for n in twin_names] + \
        [(f"lvl{k + 1}", f"lvl_{k + 1}") for k in range(NV)] + [(f"sync{k + 1}", f"sync_{k + 1}") for k in range(NV)]
    troute = p.obj("route " + " ".join(n for n, _ in write_targets), 900.0, 400.0, len(write_targets) + 1,
                   [""] * (len(write_targets) + 1), w=900.0)
    p.wire(voices, 1, troute, 0)
    for i, (_name, var) in enumerate(write_targets):
        p.wire(troute, i, ids[var], 0)
    # the dice: a click (a button-mode live.text outputs on a click) -> `dice <n>` -> the voices display. r5 (user,
    # 2026-12-01): the Value die and the Value reset read Shift at the click: the click bangs `modifiers` first (its
    # Shift outlet into the cold inlet of an `i`, so a Shift press alone never rolls), then the `i` into
    # `dice 0 $1` / `reset 0 $1` (1 = all four channels)
    def shift_click(var: str, message: str, x: float, y: float) -> None:
        t = p.obj("t b b", x, y, 1, ["bang", "bang"], w=40.0)
        p.wire(ids[var], 0, t, 0)
        mod = p.obj("modifiers", x + 50.0, y + 25.0, 1, ["int"] * 5, w=65.0)
        p.wire(t, 1, mod, 0)
        iv = p.obj("i", x, y + 50.0, 2, ["int"], w=30.0)
        p.wire(mod, 0, iv, 1)
        p.wire(t, 0, iv, 0)
        m = p.msg(message + " $1", x, y + 75.0, w=70.0)
        p.wire(iv, 0, m, 0)
        p.wire(m, 0, voices, 0)
    for i, (var, _label, _rect, message, _t, _i) in enumerate(DICE):
        if var == "dice_value":
            shift_click(var, message, 1400.0 + 80.0 * i, 300.0)
            continue
        m = p.msg(message, 1400.0 + 80.0 * i, 400.0, w=60.0)
        p.wire(ids[var], 0, m, 0)
        p.wire(m, 0, voices, 0)
    # r3: the row resets: a click -> `reset <n>` -> the voices display (r5: the Value reset reads Shift as the die)
    for i, (var, _rect, message, _t, _i) in enumerate(RESETS):
        if var == "reset_value":
            shift_click(var, message, 1650.0, 300.0)
            continue
        m = p.msg(message, 1400.0 + 80.0 * i, 430.0, w=60.0)
        p.wire(ids[var], 0, m, 0)
        p.wire(m, 0, voices, 0)
    # r3: Reverb On -> the six reverb controls' inactive look (tricolor alpha = 1 - on; they stay editable) and the
    # two captions' active state
    inv = p.obj("!- 1.", 1700.0, 1460.0, 2, ["float"], w=50.0)
    p.wire(ids["reverb_on"], 0, inv, 0)
    tri = p.msg("tricolor 0. 1. 1. $1", 1700.0, 1490.0, w=130.0)
    p.wire(inv, 0, tri, 0)
    for var in REVERB_DIM:
        p.wire(tri, 0, ids[var], 0)
    act = p.msg("active $1", 1850.0, 1490.0, w=70.0)
    p.wire(ids["reverb_on"], 0, act, 0)
    for var in ("lbl_locut", "lbl_hicut"):
        p.wire(act, 0, label_ids[var], 0)
    # r4 (F5): Sync On -> Sync Length's inactive look (tricolor) and its caption's active state, as the reverb's
    sinv = p.obj("!- 1.", 1700.0, 1540.0, 2, ["float"], w=50.0)
    p.wire(ids["sync_on"], 0, sinv, 0)
    stri = p.msg("tricolor 0. 1. 1. $1", 1700.0, 1570.0, w=130.0)
    p.wire(sinv, 0, stri, 0)
    p.wire(stri, 0, ids["synclen"], 0)
    sact = p.msg("active $1", 1850.0, 1570.0, w=70.0)
    p.wire(ids["sync_on"], 0, sact, 0)
    p.wire(sact, 0, label_ids["lbl_synclen"], 0)
    p.wire(voices, 2, scope, 0)
    p.wire(scope, 2, voices, 0)
    # outlet 3: `flash k 0|1` only (with `xyinside 1` the script draws the X/Y factor itself and sends no `xy`)
    fx = p.obj("route flash", 900.0, 440.0, 2, ["", ""], w=80.0)
    p.wire(voices, 3, fx, 0)
    fk = p.obj("route 1 2 3 4 5 6 7 8", 900.0, 470.0, 9, [""] * 9, w=150.0)
    p.wire(fx, 0, fk, 0)
    for k in range(NV):
        m = p.msg("tricolor 1. 0. 1. $1", 900.0 + 130.0 * k, 500.0, w=125.0)
        p.wire(fk, k, m, 0)
        p.wire(m, 0, ids[f"sync_{k + 1}"], 0)
    # r4 (F3): `dicesync 0|1` -> the Sync die's active state (inactive while every voice is on Man)
    dsr = p.obj("route dicesync", 900.0, 530.0, 2, ["", ""], w=95.0)
    p.wire(fx, 1, dsr, 0)
    dsa = p.msg("active $1", 900.0, 560.0, w=70.0)
    p.wire(dsr, 0, dsa, 0)
    p.wire(dsa, 0, ids["dice_sync"], 0)
    mroute = p.obj("route macx macy", 1120.0, 440.0, 3, ["", "", ""], w=110.0)
    p.wire(scope, 0, mroute, 0)
    p.wire(mroute, 0, ids["macx"], 0)
    p.wire(mroute, 1, ids["macy"], 0)
    # NET rewiring (build/tg/r2/net-notes.md "Shell needs", NV8): during a tail drag the scope sends
    # `fr<k>` / `ar<k>` on outlet 0 -> the reject outlet -> gen~ (as the voices display's outlet 0) ...
    p.wire(mroute, 2, gen, 0)
    vroute = p.obj("route view", 1240.0, 440.0, 2, ["", ""], w=80.0)
    p.wire(scope, 1, vroute, 0)
    p.wire(vroute, 0, ids["display_view"], 0)
    # ... and at mouse-up the value once on outlet 1 -> the reject outlet -> the voices display's write router
    # (-> the Value twin, whose prepend re-sends it to gen~ and both displays)
    p.wire(vroute, 1, troute, 0)

    # ---- development switches (patching view only) --------------------------------------------------------
    for i, (name, default, values, note) in enumerate(DEV_SWITCHES):
        x, y = 40.0 + 420.0 * i, 1100.0
        p.add({"maxclass": "comment", "text": note, "numinlets": 1, "numoutlets": 0,
               "patching_rect": [x, y, 400.0, 48.0], "linecount": 3, "varname": f"dev_{name}_note"})
        lm = p.obj(f"loadmess {name} {default}", x, y + 56.0, 1, [""], w=110.0)
        p.wire(lm, 0, gen, 0)
        for j, v in enumerate(values):
            m = p.msg(f"{name} {v}", x + 120.0 + 80.0 * j, y + 56.0, w=75.0)
            p.wire(m, 0, gen, 0)

    # ---- init: buffers to the displays, then every value the displays draw (shell-interface.md §2) -------
    thisdev = p.obj("live.thisdevice", 900.0, 300.0, 1, ["bang", "int", "int"], w=105.0)
    init = p.obj("t b b", 900.0, 330.0, 1, ["bang", "bang"])  # right to left: buffers first, then the values
    p.wire(thisdev, 0, init, 0)
    bv = p.msg("buffers ---tgstate", 1000.0, 360.0)
    bs = p.msg("buffers ---tgstate ---tgscope", 1150.0, 360.0)
    p.wire(init, 1, bv, 0)
    p.wire(init, 1, bs, 0)
    p.wire(bv, 0, voices, 0)
    p.wire(bs, 0, scope, 0)
    # The switches below default to 0 (v0.1's behaviour, which the legacy shells in _legacy/ rely on); this shell
    # sends 1 for each. r2c: the voices display draws the X/Y factor inside the bars
    xyin = p.msg("xyinside 1", 1000.0, 390.0)
    p.wire(init, 1, xyin, 0)
    p.wire(xyin, 0, voices, 0)
    # r2c: the NET view's rewiring gesture (net-notes NV1)
    rew = p.msg("rewire 1", 1150.0, 390.0)
    p.wire(init, 1, rew, 0)
    p.wire(rew, 0, scope, 0)
    # r3: the scope's higher contrast
    con = p.msg("contrast 1", 1250.0, 390.0)
    p.wire(init, 1, con, 0)
    p.wire(con, 0, scope, 0)
    # r3: the scope as fading 1-px lines over 20 ms (after the original's XY Scope)
    trl = p.msg("trail 1", 1350.0, 390.0)
    p.wire(init, 1, trl, 0)
    p.wire(trl, 0, scope, 0)
    # r3: the scope's L/R switch (its view needs the L/R ring of the buffers above)
    lrs = p.msg("lrswitch 1", 1450.0, 390.0)
    p.wire(init, 1, lrs, 0)
    p.wire(lrs, 0, scope, 0)
    # then bang the controls whose values the displays draw; the recalled values reach gen~ again too,
    # which changes nothing. NEVER a live.text: a bang fires a button (the dice, the resets) and TOGGLES DC Block,
    # Reverb On, Sync On [measured: standalone smoke test, build/tg/smoke/summary.txt bang.dc / bang.reverb_on];
    # check_shell.py enforces it. The Sync menus are banged too: the voices display needs their choices.
    for c in C:
        if c.disp or c.var in ("edit_channel", "edit_mode", "display_view"):
            assert c.cls != "live.text", f"init bang into the live.text {c.var} would toggle or fire it"
            p.wire(init, 0, ids[c.var], 0)

    # ---- Push banks (gui.md §8) and the patcher ------------------------------------------------------------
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
    new["default_fontname"] = FONT
    new["default_fontsize"] = FS
    new["dependency_cache"] = []
    new["parameters"] = params
    new["project"] = with_runtime_files(new.get("project") or {}, p.boxes)
    return {"patcher": new}


def runtime_files(boxes: list[dict]) -> list[str]:
    """Every file the shell loads from its folder at run time: gen~ @gen <name>.gendsp, the v8 / v8ui scripts
    and the jspainter painters (referenced by attribute only)."""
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
    """The device project lists the runtime files so that Freeze embeds them (max-patch.md, aliasing t7)."""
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


def param_table() -> str:
    rows = ["| Long name | Short | Control | Range / items | Initial | gen~ Param | P | Scripting name |",
            "|---|---|---|---|---|---|---|---|"]
    for c in controls():
        vo = c.vo
        if "parameter_enum" in vo:
            e = vo["parameter_enum"]
            rng = " / ".join(e) if len(e) <= 8 else f"{e[0]} … {e[-1]} ({len(e)})"
            init = e[int(vo["parameter_initial"][0])]
        else:
            rng = f"{vo['parameter_mmin']:g} … {vo['parameter_mmax']:g}"
            init = f"{vo['parameter_initial'][0]:g}"
        gen = (c.gen or "-") + (f" (× {c.scale:g})" if c.scale else "")
        vis = "S" if vo.get("parameter_invisible") == STORED_ONLY else "A"
        rows.append(f"| {vo['parameter_longname']} | {vo['parameter_shortname']} | {c.cls} | {rng} | {init} | "
                    f"{gen} | {vis} | `{c.var}` |")
    return "\n".join(rows)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--template", type=Path, default=TEMPLATE, help="Live's Max Instrument.amxd")
    ap.add_argument("--out", type=Path, default=None, help=f"output .amxd (default: devices/tg/{OUT_FILE})")
    ap.add_argument("--force", action="store_true", help="overwrite an existing output (discards Max edits)")
    ap.add_argument("--list-params", action="store_true", help="print the parameter table (Markdown) and exit")
    args = ap.parse_args(argv)
    if args.list_params:
        print(param_table())
        return 0
    out = args.out or DEVICE / OUT_FILE
    if out.exists() and not args.force:
        print(f"bootstrap_shell: {out} exists - it is the source of truth now; use --force to overwrite",
              file=sys.stderr)
        return 3
    head, template = read_amxd(args.template)
    if not head.startswith(b"ampf") or b"iiii" not in head:
        print("bootstrap_shell: template is not an instrument .amxd", file=sys.stderr)
        return 2
    write_amxd(out, head, build(template))
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
