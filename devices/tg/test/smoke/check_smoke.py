#!/usr/bin/env python3
"""Evaluate a tg smoke run (run_smoke.sh): the probe's record (OUTDIR/probe.json, or the chunks it posted to
Max.log if it could not write the file), Max.log, the two recordings and what make_smoke.py expected
(OUTDIR/smoke-expected.json). Writes OUTDIR/summary.json, OUTDIR/summary.txt and OUTDIR/default_out.wav
(gen~ outs 1-2 of the default-state recording, for m4l-analyze) and prints the summary.

Each item is PASS, FAIL, INFO (a measurement without a pass rule) or N/A (standalone Max cannot answer it).

Face revision 5 (since r2c: no Trig, Man = 21, a dotted Sync value, Reverb On (`rvon`), the three dice, `xyinside 1`:
no `xy` text from the voices display after the init; r3: the buffers' L/R ring; r4 / r5: the painted boxes' rects,
Sync On among the toggles a bang would flip). The expected-file key "face" still reads "r2c" (the format of the
expectations, not the face). A run of the frozen make_smoke_v01.py (no "face" key) is refused: its checker lives
in devices/tg/_legacy/test/smoke/.

Usage: uv run --project tools python devices/tg/test/smoke/check_smoke.py OUTDIR
Exit 0 when no item FAILs, 1 otherwise, 2 when the run left nothing to read.
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

import numpy as np
import soundfile as sf

LOG_RE = re.compile(r"^\[(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d+) (\w+)\] \[\d+\] ?(.*)$")
SUSPECT = re.compile(r"no such object|doesn't understand|does not understand|can't find|cannot find|not found|"
                     r"error|Error|exception|out of range|bad inlet|bad outlet|unknown|invalid", re.I)
NV = 8
CHANNELS = ["fm", "fr", "ar", "bd"]


class Report:
    def __init__(self) -> None:
        self.items: list[dict] = []

    def add(self, key: str, status: str, text: str, data: object = None) -> None:
        self.items.append({"item": key, "status": status, "text": text, **({"data": data} if data is not None else {})})


# ---- inputs ------------------------------------------------------------------------------------------------

def read_log(path: Path) -> list[tuple[datetime, str, str]]:
    out: list[tuple[datetime, str, str]] = []
    if not path.is_file():
        return out
    for raw in path.read_text(errors="replace").splitlines():
        m = LOG_RE.match(raw)
        if m:
            out.append((datetime.strptime(m.group(1), "%Y-%m-%d %H:%M:%S.%f"), m.group(2), m.group(3)))
        elif out and raw.strip():  # continuation line of a multi-line post
            t, lvl, txt = out[-1]
            out[-1] = (t, lvl, txt + " | " + raw.strip())
    return out


def read_probe(out: Path, log: list[tuple[datetime, str, str]]) -> dict | None:
    f = out / "probe.json"
    if f.is_file() and f.stat().st_size > 0:
        return json.loads(f.read_text())
    chunks: dict[int, str] = {}
    total = 0
    for _, _, txt in log:
        m = re.match(r"tg_smoke: JSON (\d+)/(\d+) (.*)$", txt)
        if m:
            chunks[int(m.group(1))] = m.group(3)
            total = int(m.group(2))
    if total and len(chunks) == total:
        return json.loads("".join(chunks[i] for i in range(1, total + 1)))
    return None


# ---- checks ------------------------------------------------------------------------------------------------

def check_console(rep: Report, log: list[tuple[datetime, str, str]]) -> None:
    if not log:
        rep.add("console", "FAIL", "no Max.log")
        return
    marks = [(t, txt.split("step ", 1)[1]) for t, _, txt in log if txt.startswith("tg_smoke: step ")]
    # Max's own start-up ends with "<- startup_load(max-startup)"; then the test patch opens. Errors before
    # that line (e.g. Node for Max / RNBO packages, run 2026-12-01) are Max's, not the device's.
    boot = max((i for i, (_, _, txt) in enumerate(log) if txt.startswith("<- startup_load(max-startup)")), default=-1)

    def step_at(t: datetime) -> str:
        s = "load"
        for mt, name in marks:
            if mt <= t:
                s = name
        return s

    lines, startup = [], []
    for i, (t, lvl, txt) in enumerate(log):
        if txt.startswith("tg_smoke:") or txt.strip() in ("", "|"):
            continue
        if lvl in ("error", "warn", "warning") or (lvl == "info" and SUSPECT.search(txt) and _is_patch_line(txt)):
            if i < boot:
                startup.append((lvl, txt.strip()))
            else:
                lines.append((step_at(t), lvl, txt.strip()))
    counts = Counter(lines)
    listing = [{"step": s, "level": lvl, "text": txt, "count": c} for (s, lvl, txt), c in counts.most_common()]
    errs = [x for x in listing if x["level"] == "error"]
    nso = [x for x in listing if "no such object" in x["text"]]
    rv = [x for x in listing if re.search(r"\brv(size|decay|mod|mix|locut|hicut)\b", x["text"])]
    rep.add("console.errors", "PASS" if not errs else "FAIL",
            f"from the patch's load on: {len(errs)} distinct error lines ({sum(x['count'] for x in errs)} in all; "
            f"{len(rv)} about the rv* reverb Params, {len(nso)} 'no such object')", listing)
    rep.add("console.warnings", "INFO", f"from the patch's load on: {len(listing) - len(errs)} distinct warning / "
            "suspect info lines", [x for x in listing if x["level"] != "error"])
    rep.add("console.startup", "INFO", f"Max's own start-up (before the patch opened): {len(startup)} error / "
            f"warning lines{': ' + '; '.join(sorted({t for _, t in startup})) if startup else ''}", startup)


def _is_patch_line(txt: str) -> bool:
    """Info lines worth listing: those that name an object class or our files (Max's own start-up chatter about
    paths and packages is left out)."""
    return bool(re.search(r"gen~|v8|js|jspainter|tg_|live\.|buffer~|thispatcher|newobj|patcher|sfrecord~", txt))


def check_buffers(rep: Report, snaps: dict) -> None:
    s = snaps.get("load") or next(iter(snaps.values()), None)
    if not s:
        rep.add("buffers.size", "FAIL", "no buffer snapshot")
        return
    st, sc = s["state"], s["scope"]
    # face r3: the buffers hold the L/R ring (tgstate frame 48, tgscope channels 2, 3)
    ok = st.get("frames") == 49 and st.get("channels") == 1 and sc.get("frames") == 2048 and sc.get("channels") == 4
    rep.add("buffers.size", "PASS" if ok else "FAIL",
            f"tgstate {st.get('frames')} x {st.get('channels')} (want 49 x 1), "
            f"tgscope {sc.get('frames')} x {sc.get('channels')} (want 2048 x 4); names {st['name']}, {sc['name']}",
            {"state": st, "scope": sc})


def check_engine(rep: Report, snaps: dict) -> None:
    order = sorted(snaps.items(), key=lambda kv: kv[1]["t"])
    frames = [(k, s.get("stateFrames")) for k, s in order if s.get("stateFrames")]
    if not frames:
        rep.add("engine.writes", "FAIL", "tgstate never readable")
        return
    ring = [(k, f[44]) for k, f in frames]
    changes = sum(1 for a, b in zip(ring, ring[1:]) if a[1] != b[1])
    voice_nz = [k for k, f in frames if any(abs(x) > 0 for x in f[0:16])]
    ok = changes >= max(1, len(ring) // 2) and voice_nz
    rep.add("engine.writes", "PASS" if ok else "FAIL",
            f"frame 44 (ring index) changed between {changes} of {len(ring) - 1} consecutive snapshots; voice frames "
            f"0-15 non-zero in {len(voice_nz)} of {len(frames)} snapshots",
            {"ring": ring})
    last = frames[-1][1]
    rep.add("engine.state", "INFO",
            f"last snapshot ({frames[-1][0]}): D {last[45]:g}, BPM {last[46]:g}, playing {last[47]:g}, X/Y factors "
            f"{', '.join(f'{x:.3f}' for x in last[32:36])}; osc {', '.join(f'{x:+.2f}' for x in last[0:8])}",
            {k: f for k, f in frames})
    scope_last = order[-1][1].get("scopeStats")
    if scope_last:
        nz = [c["nonzero"] for c in scope_last]
        fin = all(c["finite"] for c in scope_last)
        rep.add("engine.scope", "PASS" if fin and min(nz) > 0 else "FAIL",
                f"tgscope at the end: non-zero frames per channel {nz}, max |x| "
                f"{[round(c['maxabs'], 3) for c in scope_last]}, finite {fin}", scope_last)


def events_in(probe: dict, kind: str, step: str | None = None) -> list[dict]:
    return [e for e in probe["events"] if e["kind"] == kind and (step is None or e["step"] == step)]


def check_thisdevice(rep: Report, probe: dict) -> None:
    ev = events_in(probe, "thisdevice")
    rep.add("init.thisdevice", "INFO",
            f"live.thisdevice fired {len(ev)} time(s) in standalone Max"
            + (f" (first at {ev[0]['t']} ms, step {ev[0]['step']})" if ev else
               " (in Live it fires when the device is ready; the smoke test bangs the init chain itself at 1000 ms)"))


def outputs(probe: dict, step: str) -> dict[str, list]:
    d: dict[str, list] = defaultdict(list)
    for e in events_in(probe, "out", step):
        d[e["args"][0]].append(e["args"][1:])
    return d


def check_load_and_bang(rep: Report, probe: dict, exp: dict) -> None:
    load = outputs(probe, "load")
    rep.add("load.outputs", "INFO",
            f"{len(load)} of {len(exp['live'])} live.* objects output a value at load, before any bang",
            {k: v for k, v in sorted(load.items())})
    init = outputs(probe, "init")
    want = set(exp["init_targets"])
    got = set(init)
    rep.add("init.bang", "PASS" if want <= got else "FAIL",
            f"device init chain: {len(want & got)} of {len(want)} banged live.* objects output their value"
            + (f"; silent: {' '.join(sorted(want - got))}" if want - got else "")
            + (f"; also output (not banged): {' '.join(sorted(got - want))}" if got - want else ""),
            {k: init[k] for k in sorted(got)})
    ba = outputs(probe, "bangall")
    live = list(exp["live"])
    silent = [v for v in live if v not in ba]
    multi = {v: ba[v] for v in live if len(ba.get(v, [])) > 1}
    rep.add("bang.all", "PASS" if not silent else "FAIL",
            f"`bang` into each of {len(live)} live.* parameter objects: {len(live) - len(silent)} output once or more"
            + (f"; silent: {' '.join(silent)}" if silent else "")
            + (f"; more than once: {' '.join(multi)}" if multi else ""),
            {k: ba[k] for k in sorted(ba)})
    # a bang that toggles a live.text would be a finding (DC Block / Reverb On / Sync On / Hard Sync; AA is a number box since r4)
    for v in ("aa", "dc", "reverb_on", "sync_on", "hard_sync"):
        before = [e["args"][1:] for e in events_in(probe, "out") if e["args"][0] == v and e["step"] != "bangall"]
        prev = before[-1] if before else None
        after = ba.get(v)
        if after:
            same = prev is None or after[-1] == prev
            rep.add(f"bang.{v}", "INFO",
                    f"{v}: last value before {prev}, output on bang {after}"
                    + ("" if same else " - a bang TOGGLES this live.text (the device's init chain does not bang "
                                        "it; never add it there)"))


def check_rows(rep: Report, probe: dict) -> None:
    rows = probe.get("rows") or {}
    want_ch = {"init": 0, "channel1": 1, "channel2": 2, "channel3": 3, "channel0": 0}
    for label, ch in want_ch.items():
        r = rows.get(label)
        if not r:
            rep.add(f"rows.{label}", "FAIL", "not read")
            continue
        hidden = r["hidden"]
        bad = [v for v, h in hidden.items()
               if h != (0 if v.split("_")[1] == CHANNELS[ch] else 1)]
        shown = sorted({v.split("_")[1] for v, h in hidden.items() if h == 0})
        rep.add(f"rows.{label}", "PASS" if not bad else "FAIL",
                f"Edit Channel {ch} ({CHANNELS[ch]}): rows shown {shown or 'none'}"
                + (f"; wrong: {' '.join(bad[:8])}{' …' if len(bad) > 8 else ''}" if bad else ""), hidden)


def trg_counts(probe: dict, step: str) -> list[int]:
    c = [0] * NV
    for e in probe["events"]:
        if e["step"] == step and re.fullmatch(r"trg[1-8]", e["kind"]):
            c[int(e["kind"][3]) - 1] += 1
    return c


def resets(snaps: dict, label: str) -> list[float] | None:
    f = (snaps.get(label) or {}).get("stateFrames")
    return f[36:44] if f else None


def delta(snaps: dict, a: str, b: str) -> list[int] | None:
    ra, rb = resets(snaps, a), resets(snaps, b)
    if ra is None or rb is None:
        return None
    return [int(round((y - x) % 65536)) for x, y in zip(ra, rb)]


def wav_pulses(out: Path, probe: dict) -> dict[str, list[int]] | None:
    """Pulses per voice (gen~ out4 bit mask) in pulses.wav, per step window: a step runs from its measured
    start (the probe's `mark`, audio clock ms) to the next step's; channel 5 of the recording is the clock."""
    f = out / "pulses.wav"
    if not f.is_file():
        return None
    x, _ = sf.read(str(f), dtype="float64", always_2d=True)
    if x.shape[1] < 5:
        return None
    mask = np.round(np.nan_to_num(x[:, 3])).astype(np.int64)
    clock = x[:, 4]
    marks = [(st["clock"], st["name"]) for st in probe.get("steps", []) if st.get("clock") is not None]
    res: dict[str, list[int]] = {}
    for i, (t0, name) in enumerate(marks):
        t1 = marks[i + 1][0] if i + 1 < len(marks) else float("inf")
        sel = (clock >= t0) & (clock < t1)
        res[name] = [int(np.count_nonzero(mask[sel] & (1 << v))) for v in range(NV)]
    return res


def window_pulses(snaps: dict, exp: dict) -> dict[str, list[int] | None]:
    """Sync pulses per voice per trigger window from the engine's reset counters: the snapshot that opens the
    window (`pre_<name>`) against the one that opens the next (the last MIDI window ends at `pre_dotted`)."""
    notes = exp["notes"]
    ends = {}
    for i, p in enumerate(notes):
        ends[f"midi_{p}"] = f"pre_midi_{notes[i + 1]}" if i + 1 < len(notes) else "pre_dotted"
    return {w: delta(snaps, f"pre_{w}", e) for w, e in ends.items()}


def check_man(rep: Report, probe: dict, exp: dict) -> None:
    man_v = exp["man"]
    man = outputs(probe, "man")
    ok_man = all(man.get(f"sync_{k}", [[None]])[-1][0] == man_v for k in range(1, NV + 1))
    rep.add("sync.man", "PASS" if ok_man else "FAIL", f"the eight Sync menus took {man_v} (Man)"
            if ok_man else f"Sync menus after `{man_v}`: { {k: man.get(f'sync_{k}') for k in range(1, NV + 1)} }")
    trig = [v for v in exp["live"] if v == "trig"]
    rep.add("trig.gone", "PASS" if not trig else "FAIL",
            "no Trig control on the face (face r2c); MIDI A fires every voice on Man (midi.* below)"
            if not trig else "a live.* object named trig is still in the shell")


def check_midi(rep: Report, probe: dict, wn: dict, exp: dict) -> None:
    rows = []
    bad = []
    bad_pulse = []
    for p in exp["notes"]:
        c = trg_counts(probe, f"midi_{p}")
        pc = p % 12
        want = [1 if (pc == v or pc == 9) else 0 for v in range(NV)]
        d = wn.get(f"midi_{p}")
        rows.append({"pitch": p, "trg": c, "pulses": d, "want": want})
        if c != want:
            bad.append(p)
        if d != want:
            bad_pulse.append(p)
    rep.add("midi.trg", "PASS" if not bad else "FAIL",
            f"{len(exp['notes'])} note-on/note-off pairs into stripnote: trg messages per voice as expected for "
            f"{len(exp['notes']) - len(bad)}" + (f"; differ for pitches {bad}" if bad else "")
            + " (C..G one voice each, A all eight, A#/B/G# none, note-offs none)", rows)
    rep.add("midi.pulses", "PASS" if not bad_pulse else "FAIL",
            f"engine sync pulses (reset counters, voices on Man) per note as expected for "
            f"{len(exp['notes']) - len(bad_pulse)} of {len(exp['notes'])}"
            + (f"; differ for pitches {bad_pulse}" if bad_pulse else ""),
            [r for r in rows if r["pitch"] in bad_pulse])


def check_displays(rep: Report, probe: dict) -> None:
    ev = [e for e in probe["events"] if e["kind"] == "disp"]
    by = Counter(e["args"][0] for e in ev)
    xy = [(e["step"], e["args"][2:]) for e in ev if e["args"][0] == "voices3" and e["args"][1] == "xy"]
    xy_late = [x for x in xy if x[0] not in ("load", "init")]
    flash = [e for e in ev if e["args"][0] == "voices3" and e["args"][1] == "flash"]
    on = Counter(int(e["args"][2]) for e in flash if int(e["args"][3]) == 1)
    off = Counter(int(e["args"][2]) for e in flash if int(e["args"][3]) == 0)
    rep.add("display.voices.xyinside", "PASS" if not xy_late else "FAIL",
            f"tg_voices.js outlet 3 `xy`: {len(xy)} message(s), {len(xy_late)} after the init chain sent "
            "`xyinside 1` (want 0: the factor is drawn inside the display, variant c)"
            + (f"; e.g. {xy_late[:4]}" if xy_late else ""), {"outlets": dict(by), "xy": xy})
    rep.add("display.voices.flash", "PASS" if all(on.get(k, 0) > 0 for k in range(1, NV + 1)) else "FAIL",
            f"`flash k 1` per voice {[on.get(k, 0) for k in range(1, NV + 1)]}, `flash k 0` "
            f"{[off.get(k, 0) for k in range(1, NV + 1)]} after the MIDI triggers (proves the buffer binding and the "
            "timer; several triggers inside one timer tick or one flash merge, so fewer than the pulses is fine)")
    rep.add("display.scope", "N/A",
            "tg_scope.js sends only on mouse gestures (pad, SCOPE/NET, node click); standalone has no mouse here, "
            f"so its load shows only as the absence of console errors; outlet messages seen: "
            f"{ {k: v for k, v in by.items() if k.startswith('scope')} }")


def check_boxes(rep: Report, probe: dict, exp: dict) -> None:
    b = probe.get("boxes")
    if not b:
        rep.add("boxes", "FAIL", "probe did not read the boxes")
        return
    d = b["displays"]
    want = {"voices": [48, 7, 288, 94], "scope": [368, 6, 160, 157]}
    ok = all(d.get(k, {}).get("presentation_rect") and [round(x) for x in d[k]["presentation_rect"]] == v
             for k, v in want.items())
    rep.add("display.boxes", "PASS" if ok else "FAIL",
            "; ".join(f"{k}: presentation {v.get('presentation_rect')}, patching {v.get('rect')}, file "
                      f"{v.get('filename')}" for k, v in d.items()), d)
    want_p = Counter(f"{cls} {f}" for cls, f in exp["painters"].values())
    rep.add("painters.boxes", "INFO" if not b["painters"] else ("PASS" if Counter(b["painters"]) == want_p else "FAIL"),
            f"jspainterfile per class as loaded: {b['painters']} (saved: {dict(want_p)}); a painter that fails to "
            "load shows in the console", b["painters"])
    # the rects the painted boxes of face r5 draw in, as the loaded boxes have them (the dice, Edit Mode, the row
    # resets, the power glyphs Sync On / Reverb On on one row, Hard Sync, AA, DC)
    sizes = {"dice_value": [340, 105, 18, 15], "dice_level": [340, 126, 18, 15], "dice_sync": [340, 148, 18, 15],
             "edit_mode": [340, 7, 18, 49], "reverb_on": [652, 112, 15, 15],
             "reset_value": [36, 104, 11, 15], "reset_level": [36, 125, 11, 15], "reset_sync": [36, 147, 11, 15],
             # r4: Sync On's glyph; AA a number box on the bottom line, DC above it
             "sync_on": [536, 112, 15, 15], "hard_sync": [592, 128, 52, 15], "aa": [770, 147, 52, 15], "dc": [770, 128, 52, 15]}
    got = {v: (b.get("painted") or {}).get(v) for v in sizes}
    bad = {v: g for v, g in got.items() if not g or [round(float(x)) for x in (g.get("rect") or [])] != sizes[v]}
    rep.add("painters.sizes", "PASS" if not bad else "FAIL",
            "painted boxes as loaded: " + "; ".join(f"{v} {g.get('rect') if g else None} ({g.get('file') if g else '-'})"
                                                     for v, g in got.items())
            + (f"; differ from r4: {sorted(bad)}" if bad else ""), got)


def check_cords(rep: Report, probe: dict, exp: dict) -> None:
    c = probe.get("cords")
    if not c or "byVarname" not in c:
        rep.add("cords", "FAIL", "probe did not read the cords")
        return
    vn = exp["varname"]
    want = {f"{vn[ln['source'][0]]} {ln['source'][1]}>{vn[ln['destination'][0]]}:{ln['destination'][1]}"
            for ln in exp["lines"]}
    got = {f"{src} {x}" for src, lst in c["byVarname"].items() for x in lst}
    lost = sorted(want - got)
    extra = sorted(got - want)
    rep.add("cords", "PASS" if not lost and not c.get("error") else "FAIL",
            f"{len(got)} of {len(want)} device + smoke cords present after load"
            + (f"; LOST {len(lost)}: {lost[:10]}" if lost else "") + (f"; unexpected {len(extra)}" if extra else "")
            + (f"; probe error {c['error']}" if c.get("error") else ""), {"lost": lost, "extra": extra})


def trim(x: np.ndarray) -> np.ndarray:
    """A recording buffer written whole: keep the frames up to the last one with a running clock (channel 5)."""
    if x.shape[1] < 5:
        return x
    idx = np.nonzero(x[:, 4] > 0)[0]
    return x[: idx[-1] + 1] if idx.size else x[:0]


def check_audio(rep: Report, out: Path, snaps: dict) -> None:
    f = out / "default.wav"
    if not f.is_file():
        rep.add("audio.default", "FAIL", "no default.wav")
    else:
        x, sr = sf.read(str(f), dtype="float64", always_2d=True)
        x = trim(x)
        st = x[:, :2]
        finite = bool(np.isfinite(st).all())
        peak = float(np.max(np.abs(np.nan_to_num(st)))) if st.size else 0.0
        rms = float(np.sqrt(np.mean(np.square(np.nan_to_num(st))))) if st.size else 0.0
        rms_db = 20 * np.log10(max(rms, 1e-12))
        sf.write(str(out / "default_out.wav"), st.astype(np.float32), sr, subtype="FLOAT")
        ok = finite and peak <= 1.0 and rms_db > -90 and x.shape[0] > 0
        clipped = int(np.count_nonzero(np.abs(st) >= 0.9999))
        rep.add("audio.default", "PASS" if ok else "FAIL",
                f"default state, Run on: {x.shape[0] / sr:.3f} s at {sr} Hz ({x.shape[1]} ch), outs 1-2 peak "
                f"{peak:.3f} ({clipped} samples at the ±1 safety clip), rms {rms_db:.1f} dBFS, finite {finite}; out4 pulses {int(np.count_nonzero(x[:, 3]))} "
                "(want 0: all voices Off, transport idle)",
                {"seconds": x.shape[0] / sr, "sr": sr, "peak": peak, "rms_db": rms_db, "finite": finite})
    f = out / "pulses.wav"
    if not f.is_file():
        rep.add("audio.pulses", "FAIL", "no pulses.wav")
        return
    x, sr = trim(sf.read(str(f), dtype="float64", always_2d=True)[0]), sf.info(str(f)).samplerate
    mask = np.round(np.nan_to_num(x[:, 3])).astype(np.int64)
    per = [int(np.count_nonzero(mask & (1 << v))) for v in range(NV)]
    d = delta(snaps, "default_end", "end")
    rep.add("audio.pulses", "INFO",
            f"pulses.wav ({x.shape[0] / sr:.3f} s of audio, from Sync = Man on; the steps run seconds of audio "
            f"apart, so it may end before the MIDI windows): out4 pulses per voice {per}; reset counters over the "
            f"whole trigger part +{d}", {"wav": per, "counters": d})


NA = [
    ("na.params", "live.* parameter host: Live's automation, undo history (check 13), Push banks, Info View texts, "
                  "parameter recall with a Set (Display View persistence)"),
    ("na.tempo", "plugsync~ / plugphasor~ are idle outside Live: no transport, no note-value sync pulses, in4 = 0 "
                 "(the engine falls back to 120 BPM)"),
    ("na.midi", "notein gets no MIDI from Live: the test feeds stripnote (pitch velocity) instead"),
    ("na.mouse", "real clicks and drags (bar drags, the scope pad, a real die click, check 13's undo steps); "
                 "a button-mode live.text may answer a message differently from a click"),
    ("na.rvon", "what Reverb On does to the sound (the 30 ms fade, the cut tail, the empty restart): the host test "
                "measures it (test/host); here only the message path and a finite render"),
    ("na.paint", "whether the face looks right (themes, glyphs, the sync flash repaint of check 14): read only as "
                 "console errors here, judged by the user in Live"),
]


def disp_writes(probe: dict, step: str, outlet: int) -> dict[str, list]:
    """`<name> <value>` messages of the voices display's outlet 0 or 1 in one step, by name."""
    d: dict[str, list] = defaultdict(list)
    for e in events_in(probe, "disp", step):
        if e["args"][0] == f"voices{outlet}" and len(e["args"]) >= 3:
            d[str(e["args"][1])].append(e["args"][2])
    return d


def check_r2c(rep: Report, probe: dict, exp: dict, out: Path) -> None:
    """Face r2c: the dotted Sync value, Reverb On, the dice (decisions R1, R6)."""
    dv = exp["dotted"]
    got = outputs(probe, "dotted").get("sync_1", [])
    rep.add("sync.dotted", "PASS" if got and got[-1][0] == dv else "FAIL",
            f"Sync 1 got {dv} (1/4D, a dotted value of the 22-item menu): output {got} (the engine takes it; its "
            "pulse grid needs Live's transport and is measured by the host test)")
    off, on = outputs(probe, "rv_off").get("reverb_on", []), outputs(probe, "rv_on").get("reverb_on", [])
    ok = bool(off) and off[-1][0] == 0 and bool(on) and on[-1][0] == 1
    rms = {}
    f = out / "pulses.wav"
    if f.is_file():
        x = sf.read(str(f), dtype="float64", always_2d=True)[0]
        marks = {st["name"]: st.get("clock") for st in probe.get("steps", [])}
        for a, b in (("dotted", "rv_off"), ("rv_off", "rv_on"), ("rv_on", "dice_value")):
            if marks.get(a) is not None and marks.get(b) is not None and x.shape[1] >= 5:
                sel = (x[:, 4] >= marks[a]) & (x[:, 4] < marks[b])
                seg = np.nan_to_num(x[sel, :2])
                # pulses.wav holds 30 s of audio; the steps may run later than that (then: not recorded)
                rms[a] = round(float(20 * np.log10(max(float(np.sqrt(np.mean(np.square(seg)))), 1e-12))), 1) \
                    if seg.size else "not recorded"
    rep.add("reverb_on.path", "PASS" if ok else "FAIL",
            f"Reverb On got 0, then 1: outputs {off} / {on} (into `prepend rvon` -> gen~; the cord is in `cords`); "
            f"rms of outs 1-2 per window (dB): {rms}", {"off": off, "on": on, "rms_db": rms})
    # the dice: one click each; the voices display rolls the row and writes each value once on outlet 0 (gen~)
    # and once on outlet 1 (into the live.* object, which outputs it)
    channel = ["fm", "fr", "ar", "bd"][0]  # the timeline left Edit Channel on 0 (FM)
    rows = {"dice_value": [f"{channel}{k}" for k in range(1, NV + 1)],
            "dice_level": [f"lvl{k}" for k in range(1, NV + 1)],
            "dice_sync": ["sync1"]}  # only voice 1 is not on Man (dotted); 2..8 are on Man and stay. r4: it may go Off
    target = {"fm": lambda k: f"v_fm_{k}", "lv": lambda k: f"lvl_{k}", "sy": lambda k: f"sync_{k}"}
    for die, names in rows.items():
        clicked = outputs(probe, die).get(die, [])
        o0, o1 = disp_writes(probe, die, 0), disp_writes(probe, die, 1)
        outs = outputs(probe, die)
        miss = [n for n in names if len(o0.get(n, [])) != 1 or len(o1.get(n, [])) != 1]
        objs = {n: outs.get(target[n[:2]](int(n[-1])), []) for n in names}
        not_out = [n for n, v in objs.items() if not v or abs(v[-1][0] - o1[n][-1]) > 1e-4] if not miss else names
        extra = sorted(set(o1) - set(names))
        bad_range = [n for n in names if o1.get(n) and not (0 <= o1[n][-1] <= (20 if n.startswith("sync") else 1))]
        ok = clicked and not miss and not not_out and not extra and not bad_range
        rep.add(f"dice.{die[5:]}", "PASS" if ok else "FAIL",
                f"{die} got `bang`: its output {clicked}; voices outlet 0 / 1 wrote {len(o0)} / {len(o1)} names "
                f"({' '.join(f'{n}={o1[n][-1]:g}' for n in names if o1.get(n))})"
                + (f"; not written once on both outlets: {miss}" if miss else "")
                + (f"; the live.* object did not output the value: {not_out}" if not_out and not miss else "")
                + (f"; written but should stay: {extra}" if extra else "")
                + (f"; out of range: {bad_range}" if bad_range else ""),
                {"out0": o0, "out1": o1, "objects": objs})


def main(argv: list[str]) -> int:
    if len(argv) != 1:
        print(__doc__)
        return 2
    out = Path(argv[0])
    exp = json.loads((out / "smoke-expected.json").read_text())
    if exp.get("face") != "r2c":  # a run of the frozen v0.1 machinery (tg B): devices/tg/_legacy/test/smoke/
        print("check_smoke: not a run of make_smoke.py (tg B / tg D: devices/tg/_legacy/test/)")
        return 2
    log = read_log(out / "Max.log")
    rep = Report()
    check_console(rep, log)
    probe = read_probe(out, log)
    if probe is None:
        rep.add("probe", "FAIL", "no probe record (probe.json missing and no JSON chunks in Max.log)")
    else:
        snaps = probe.get("snaps") or {}
        st = probe.get("steps") or []
        marked = [x for x in st if x.get("clock") is not None]
        rep.add("timing", "PASS" if len(st) == len(exp["steps_named"]) + 1 else "FAIL",
                f"{len(st) - 1} of {len(exp['steps_named'])} named steps reached the probe ({len(marked)} with a measured "
                f"start); last step at audio {marked[-1]['clock'] if marked else '?'} ms, probe wall "
                f"{st[-1]['t'] if st else '?'} ms",
                [(x["name"], x["t"], x.get("audio"), x.get("clock")) for x in st])
        check_buffers(rep, snaps)
        check_engine(rep, snaps)
        check_thisdevice(rep, probe)
        check_load_and_bang(rep, probe, exp)
        check_rows(rep, probe)
        wp = wav_pulses(out, probe)
        wn = window_pulses(snaps, exp)
        check_man(rep, probe, exp)
        check_midi(rep, probe, wn, exp)
        check_r2c(rep, probe, exp, out)
        check_displays(rep, probe)
        check_boxes(rep, probe, exp)
        check_cords(rep, probe, exp)
        check_audio(rep, out, snaps)
    for k, t in NA:
        rep.add(k, "N/A", t)
    (out / "summary.json").write_text(json.dumps({"items": rep.items}, indent=1, ensure_ascii=False))
    text = "\n".join(f"{i['status']:4} {i['item']}: {i['text']}" for i in rep.items)
    (out / "summary.txt").write_text(text + "\n")
    print(text)
    fails = [i["item"] for i in rep.items if i["status"] == "FAIL"]
    print(f"check_smoke: {'FAIL ' + ' '.join(fails) if fails else 'OK'}")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
