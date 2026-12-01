#!/usr/bin/env python3
"""Bootstrap of the variant tg D "Guest", `tg D.amxd`: an AUDIO EFFECT (stereo in, stereo out) on the gen~
engine `tg_d` (gen/tg_d.genexpr), with the face of docs/variant-d.md (from docs/variants-ideas.md §3).

Imports A's v0.1 generator (scripts/bootstrap_shell_v01.py, frozen by decision R2 of docs/face-r2-2026-12-01.md,
never edited here) and reuses its build(): the module's
face tables and helpers are replaced for the duration of one build, then the patch is post-processed:
- the container starts from Live's own `Max Audio Effect.amxd` (its header `aaaa`, its patcher settings,
  its project type, its plugin~ and plugout~), never from the instrument template;
- plugin~ outlets 0 / 1 -> gen~ inlets 4 / 5 (in5, in6: the track's audio); the dry / wet mix is inside
  gen~ (Mix), so plugin~ goes nowhere else; gen~ outs 1 / 2 -> plugout~ and the meters, as A;
- `gen~ @gen tg_d ...` with 6 inlets, `buffer~ ---tgstate @samps 64 1` (64 state frames), the displays
  `tg_d_voices.js` (the "In" band) and `tg_d_scope.js` (the input as the NET view's top node);
- no Reverb panel and no reverb / Boost Params (the engine has none); an Input panel at the left (Listen,
  Sens, In Gain) and Mix, Blend, Follow in the Out panel; A's Voices, Scope and Perform panels 62 px to the
  right; Damping, Output, Run, DC in the Out panel's first column, the meters at its right edge;
- no MIDI: an audio effect gets none in Live; voices on Man restart from the Trig button only;
- the default state of variants-ideas §10.3 item 8: Listen 35 %, Blend 0, Mix 50 %, Follow on, A's
  rhythm-range voices (FM 0 .. 0.3) so a drum loop visibly and audibly drives them.

The unfrozen .amxd is the source of truth once the user edits it in Max: refuses to overwrite without --force.

Usage: python3 devices/tg/scripts/bootstrap_shell_d.py [--template PATH] [--out PATH] [--force]
       python3 devices/tg/scripts/bootstrap_shell_d.py --list-params
"""

from __future__ import annotations

import argparse
import contextlib
import copy
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bootstrap_shell_v01 as bs  # noqa: E402  (A's frozen v0.1 generator, decision R2; read-only use)
from bootstrap_shell_v01 import (DIAL_H, LABEL_H, LINE_H, MOD_BIPOLAR, NV, STORED_ONLY, U_DB, U_PCT, Ctl,  # noqa: E402
                             Label, enm, flt, r)

DEVICE = HERE.parent
TEMPLATE = Path("/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Misc/Max Devices/Max Audio Effect.amxd")
OUT_FILE = "tg D.amxd"
TITLE = "tg D"
GEN = "tg_d"
VOICES_JS = "tg_d_voices.js"
SCOPE_JS = "tg_d_scope.js"
DX = 62.0            # A's Voices, Scope and Perform panels move right by the Input panel's width + gutter
OUT_X0 = 728.0       # the Out panel's first column (A: 782)
OUT_X1 = 782.0       # its second column: Mix, Blend, Follow

# The default voices (variants-ideas §10.3 item 8): A's rhythm-range set of the host test (test/host/run.sh
# RHYTHM): FM 0 .. 0.3 = about 0.08 .. 8 Hz, band-passes 17 .. 93 (MIDI pitch), reads spread.
DEFAULTS = {
    "fm": [0.0, 0.02, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3],
    "bd": [0.8, 0.45, 0.6, 0.5, 0.7, 0.55, 0.75, 0.65],
    "fr": [0.2, 0.9, 0.4, 0.7, 0.1, 0.6, 0.3, 0.8],
    "ar": [0.5, 0.3, 0.8, 0.1, 0.6, 0.9, 0.2, 0.4],
}

DEVICE_INFO = ("tg D \"Guest\": eight voices in a ring of mutual modulation that can listen to this track. Each "
               "voice writes its output into a shared table and reads its frequency and amplitude from other "
               "slots; the track's audio, split into eight bands at the voices' Band pitches, fills the other "
               "half of the table. Listen moves every voice's reading from the other voices towards the input, "
               "so a drum loop bends, gates and pans the network. Blend swaps the oscillators for the input "
               "itself, cut into eight bands that the network gates and pans; Mix sets dry against wet. "
               "Inspired by the Reaktor ensemble TG-1S. Use a limiter after it: it has internal feedback.")
VOICES_INFO = ("One column per voice: its oscillator at the top, the shared table with the read heads (blue: "
               "frequency, pink: amplitude), under it the In band: the track's audio in the voice's band. A head "
               "that Listen pushes past the table drops into the In band: that voice now reads the input. Drag "
               "across the bars to draw (Shift: a line, Cmd: one bar finely); a double-click sets a bar to 0.5.")

PANELS = [(r(4, 4, 58, 161), "panel_input"), (r(66, 4, 370, 161), "panel_voices"),
          (r(440, 4, 164, 161), "panel_scope"), (r(608, 4, 112, 161), "panel_perform"),
          (r(724, 4, 136, 161), "panel_out")]
VOICES_RECT = r(110, 7, 288, 94)
SCOPE_RECT = r(442, 6, 160, 157)
METERS = [(r(838, 8, 6, 153), "meter_l", 0), (r(846, 8, 6, 153), "meter_r", 1)]
TAB_RECT = r(70, 41, 38, 56)   # Edit Channel: 4 rows of 14 px beside D's shorter bars (A: 8 35 38 60)

# The new controls: var, class, rect, valueof, gen~ Param, scale
LISTEN_INFO = ("How much the voices listen to this track instead of to each other. Every voice's two read "
               "positions move along the table by this much: at 0 the voices hear only each other, at 100 % "
               "every voice reads the track's audio in the band under it. In between, some voices hear the "
               "input and the others hear them.")
SENS_INFO = ("The quietest input the voices still hear at full strength. The track's audio is normalised per "
             "band; anything below this level is heard proportionally quieter, so silence stays silence. Lower "
             "it for quiet tracks, raise it to make the voices ignore soft sounds.")
GAIN_INFO = ("Level of the track's audio into the device: it scales what Follow and Blend hear (the voices' "
             "reading is normalised and depends on it only below Sens).")
MIX_INFO = "Balance between the track's dry audio and the device's sound."
BLEND_INFO = ("What the device sounds like: at 0 the eight oscillators, at 100 % the track's audio itself, cut "
              "into the eight voices' bands, each band gated by its voice's amplitude and panned like it.")
FOLLOW_INFO = ("The oscillators follow the loudness of the track's audio: they play while the input plays and "
               "fall silent when it stops. Off: they drone on whatever the input does.")


def guest_controls() -> list[Ctl]:
    return [
        Ctl("live.dial", "listen", r(8, 6, 52, DIAL_H), flt("Listen", "Listen", 0.0, 100.0, 35.0, LISTEN_INFO,
                                                           unitstyle=U_PCT), gen="listen", scale=0.08),
        Ctl("live.dial", "sens", r(8, 58, 52, DIAL_H), flt("Sens", "Sens", -80.0, -20.0, -50.0, SENS_INFO,
                                                         unitstyle=U_DB), gen="sens"),
        Ctl("live.numbox", "ingain", r(8, 147, 52, LINE_H), flt("In Gain", "Gain", -24.0, 24.0, 0.0, GAIN_INFO,
                                                              unitstyle=U_DB), gen="ingain"),
        Ctl("live.dial", "mix", r(OUT_X1, 6, 52, DIAL_H), flt("Mix", "Mix", 0.0, 100.0, 50.0, MIX_INFO,
                                                            unitstyle=U_PCT), gen="mix", scale=0.01),
        Ctl("live.dial", "blend", r(OUT_X1, 58, 52, DIAL_H), flt("Blend", "Blend", 0.0, 100.0, 0.0, BLEND_INFO,
                                                               unitstyle=U_PCT), gen="blend", scale=0.01),
        Ctl("live.text", "follow", r(OUT_X1, 128, 52, LINE_H), enm("Follow", "Follow", ["Off", "On"], 1, FOLLOW_INFO),
            gen="follow", extra={"mode": 1, "text": "Follow", "texton": "Follow"}),
    ]


def d_controls() -> list[Ctl]:
    """A's controls without the reverb, moved, with D's defaults and texts, plus the Guest controls."""
    out: list[Ctl] = []
    for c in _A_CONTROLS():
        if c.var.startswith("rv_"):
            continue
        c = copy.deepcopy(c)
        if c.rect is not None:
            x = c.rect[0]
            if c.var in ("damping", "output", "run", "dc"):
                c.rect = [OUT_X0, *c.rect[1:]]
            else:
                c.rect = [x + DX, *c.rect[1:]]
        if c.var == "edit_channel":
            c.rect = list(TAB_RECT)
        m = c.var.split("_")
        if len(m) == 3 and m[0] == "v" and m[1] in DEFAULTS:
            c.vo["parameter_initial"] = [DEFAULTS[m[1]][int(m[2]) - 1]]
        if c.var.startswith("sync_"):
            k = int(c.var.split("_")[1])
            c.vo["parameter_enum"] = bs.SYNC_VALUES + ["Man"]
            c.vo["parameter_mmax"] = len(c.vo["parameter_enum"]) - 1
            c.vo["parameter_info"] = (f"What restarts voice {k}'s oscillator: a note value at Live's tempo (it then "
                                      "also sets the voice's FM rate from the tempo), Off, or Man: the Trig button. "
                                      "The outline flashes on every restart.")
        if c.var == "trig":
            c.vo["parameter_info"] = "Restarts every voice whose Sync is on Man."
        if c.var == "run":
            c.vo["parameter_info"] = ("Runs the voices. Off passes the track's audio through unchanged; switching it "
                                      "on starts the network afresh from a quiet state.")
        if c.var == "output":
            c.vo["parameter_info"] = "Level of the device's own sound (the wet signal) before Mix."
        if c.var == "damping":
            c.vo["parameter_info"] = (
                "Release of each voice's peak normaliser and of the input bands' normalisers (time to −20 dB). "
                "Short times pull every voice straight back to full level, dense and hard; long times let a loud "
                "moment hold a voice down for a while.")
        out.append(c)
    return out + guest_controls()


def d_labels(by_var: dict[str, Ctl]) -> list[Label]:
    out: list[Label] = []
    # A's labels look up A's reverb controls for their tips; those labels are dropped below
    full = {**{c.var: c for c in _A_CONTROLS()}, **by_var}
    for lb in _A_LABELS(full):
        if lb.var in ("lbl_reverb", "lbl_locut", "lbl_hicut"):
            continue
        out.append(Label(lb.text, [lb.rect[0] + DX, *lb.rect[1:]], lb.var, lb.just, lb.tip))
    tab = by_var["edit_channel"]
    inband = ("In", "The In band: the track's audio in each voice's band, as the voices read it. A read head in "
                    "this band means that voice listens to the input (Listen).")
    gain = (by_var["ingain"].vo["parameter_longname"], by_var["ingain"].vo["parameter_info"])
    assert tab.rect is not None
    out.append(Label("In", r(70, 27, 38, LABEL_H), "lbl_in", 0, inband))
    out.append(Label("Gain", r(8, 128, 52, LABEL_H), "lbl_ingain", 1, gain))
    return out


def d_banks() -> list[tuple[str, list[str], list[str]]]:
    per = lambda fmt: [fmt.format(k=k) for k in range(1, NV + 1)]  # noqa: E731
    return [
        ("Main", ["Listen", "Sens", "Mix", "Blend", "Damping", "Output", "Macro X", "Macro Y"],
         ["Follow", "Run", "DC Block", "Trig"]),
        ("Shape", ["FM Curve", "Read Curve", "Sync Length", "Sync Phase", "In Gain", "Listen", "Mix", "Output"], []),
        ("FM", per("{k} FM"), []),
        ("Freq Read", per("{k} Freq Read"), []),
        ("Amp Read", per("{k} Amp Read"), []),
        ("Band", per("{k} Band"), []),
        ("Level", per("{k} Level"), []),
        ("Sync", per("{k} Sync"), []),
    ]


DEV_SWITCHES = [s for s in bs.DEV_SWITCHES if s[0] != "boost"]  # tg_d has no Boost (variant-d.md D3)
_A_CONTROLS = bs.controls
_A_LABELS = bs.labels


@contextlib.contextmanager
def as_variant_d():
    """Point A's generator at D's tables for one build; restore them afterwards (nothing is written to A)."""
    names = {"controls": d_controls, "labels": d_labels, "banks": d_banks, "PANELS": PANELS,
             "VOICES_RECT": VOICES_RECT, "SCOPE_RECT": SCOPE_RECT, "METERS": METERS, "TITLE": TITLE,
             "DEVICE_INFO": DEVICE_INFO, "VOICES_INFO": VOICES_INFO, "DEV_SWITCHES": DEV_SWITCHES}
    saved = {k: getattr(bs, k) for k in names}
    try:
        for k, v in names.items():
            setattr(bs, k, v)
        yield
    finally:
        for k, v in saved.items():
            setattr(bs, k, v)


def build(template: dict) -> dict:
    with as_variant_d():
        doc = bs.build(template)
    pat = doc["patcher"]
    boxes = [b["box"] for b in pat["boxes"]]
    by_text = {}
    for b in boxes:
        by_text.setdefault(str(b.get("text", "")), []).append(b)

    # engine box, state buffer, voices display
    gtxt = "gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope"
    (gen,) = by_text[gtxt]
    gen["text"] = f"gen~ @gen {GEN} @tgstate ---tgstate @tgscope ---tgscope"
    gen["numinlets"] = 6
    (buf,) = by_text["buffer~ ---tgstate @samps 48 1"]
    buf["text"] = "buffer~ ---tgstate @samps 64 1"
    (voices,) = [b for b in boxes if b.get("maxclass") == "v8ui" and b.get("filename") == "tg_voices.js"]
    voices["filename"] = VOICES_JS
    voices["textfile"]["filename"] = VOICES_JS
    (scope,) = [b for b in boxes if b.get("maxclass") == "v8ui" and b.get("filename") == "tg_scope.js"]
    scope["filename"] = SCOPE_JS
    scope["textfile"]["filename"] = SCOPE_JS

    # no MIDI in an audio effect: drop notein -> stripnote -> % 12 -> sel (Trig still fires every counter)
    drop = {b["id"] for t in ("notein", "stripnote", "% 12", "sel 0 1 2 3 4 5 6 7 9") for b in by_text.get(t, [])}
    pat["boxes"] = [b for b in pat["boxes"] if b["box"]["id"] not in drop]
    pat["lines"] = [ln for ln in pat["lines"]
                    if ln["patchline"]["source"][0] not in drop and ln["patchline"]["destination"][0] not in drop]

    # the track's audio: Live's plugin~ from the template -> gen~ in5, in6
    plugin = next(b["box"] for b in template["patcher"]["boxes"] if b["box"].get("text") == "plugin~")
    pat["boxes"].append({"box": {**plugin, "id": "obj-plugin", "patching_rect": [440.0, 880.0, 120.0, 22.0]}})
    for o in (0, 1):
        pat["lines"].append({"patchline": {"source": ["obj-plugin", o], "destination": [gen["id"], 4 + o]}})

    pat["project"] = bs.with_runtime_files(pat.get("project") or {}, pat["boxes"])
    return doc


def param_table() -> str:
    with as_variant_d():
        return bs.param_table()


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--template", type=Path, default=TEMPLATE, help="Live's Max Audio Effect.amxd")
    ap.add_argument("--out", type=Path, default=None, help=f"output .amxd (default: devices/tg/{OUT_FILE})")
    ap.add_argument("--force", action="store_true", help="overwrite an existing output (discards Max edits)")
    ap.add_argument("--list-params", action="store_true", help="print the parameter table (Markdown) and exit")
    args = ap.parse_args(argv)
    if args.list_params:
        print(param_table())
        return 0
    out = args.out or DEVICE / OUT_FILE
    if out.exists() and not args.force:
        print(f"bootstrap_shell_d: {out} exists - it is the source of truth now; use --force to overwrite",
              file=sys.stderr)
        return 3
    head, template = bs.read_amxd(args.template)
    if not head.startswith(b"ampf") or b"aaaa" not in head[:16]:
        print("bootstrap_shell_d: template is not an audio effect .amxd (ampf ... aaaa)", file=sys.stderr)
        return 2
    if template["patcher"].get("project", {}).get("amxdtype") != 1633771873:  # 'aaaa'
        print("bootstrap_shell_d: template project is not of the audio effect type", file=sys.stderr)
        return 2
    bs.write_amxd(out, head, build(template))
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
