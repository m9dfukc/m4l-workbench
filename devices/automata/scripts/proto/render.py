#!/usr/bin/env python3
"""Render the automaton sound-engine prototypes deterministically: WAV + PNG per render and one
metrics.json (devices/automata/docs/prototypes.md explains them).

Run from the repo root:
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/render.py
Options: --out DIR, --only SUBSTR [SUBSTR ...], --list, --no-png, --quick (2 s per render, for tests).

Nothing here plays audio. All WAVs end with the safety stage of .claude/rules/gen.md and a render
gain to a -6 dBFS peak (the gain is in metrics.json).
"""

from __future__ import annotations

import argparse
import contextlib
import hashlib
import io
import json
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(HERE.parent))

DEFAULT_OUT = ROOT / "build" / "automaton" / "proto"
os.environ.setdefault("MPLCONFIGDIR", str(DEFAULT_OUT / ".mplconfig"))

import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402

from proto import (ca_check, e1_raster, e2_oscillator, e3_modal, e4_string, e5_events, e6_fdn,  # noqa: E402
                   e7_spectrum, x_extras)
from proto.common import GESTURE_SEGMENTS, SR, gesture_roi, output_stage  # noqa: E402
from proto.metrics import analyse  # noqa: E402

USER = {"rule": "user", "dir": 0, "surv": 6}          # the original rule NW6, seed spacing n/6
GEST = gesture_roi(64, 32)

# name -> (callable, kwargs, duration s, one-line description)
RENDERS: dict[str, tuple] = {
    # E1 raw raster race
    "e1_swap_poc_32x32": (e1_raster.render, dict(rule=USER, mode="swap", gps=8, xfade_ms=0, interp="zoh", note="poc"), 15,
                          "PoC reference: 32x32 ROI, one cell per sample (46.9 Hz), table swapped hard 8x/s"),
    "e1_swap_tuned_xf5_lin": (e1_raster.render, dict(rule=USER, mode="swap", gps=8, xfade_ms=5, interp="lin", note=36), 15,
                              "32x32 ROI tuned to C2 (65.4 Hz), linear read, 5 ms crossfade between generations"),
    "e1_race_d1002": (e1_raster.render, dict(rule=USER, mode="race", drift=1.002, interp="zoh", note=36), 15,
                      "read/write race at drift 1.002: CA writes one generation per table pass, seam crawls"),
    "e1_race_d0125": (e1_raster.render, dict(rule=USER, mode="race", drift=0.125, interp="zoh", note=36), 15,
                      "race at drift 0.125: one generation per 8 table passes, the seam sweeps the table at 57 Hz"),
    "e1_race_d075_strip": (e1_raster.render, dict(rule=USER, mode="race", roi=(16, 28, 32, 8), drift=0.75, interp="zoh", note=48), 15,
                           "32x8 strip, race at drift 0.75 (careless speed), C3"),
    "e1_swap_edge_16x16": (e1_raster.render, dict(rule=USER, mode="swap", roi=(24, 24, 16, 16), gps=16, xfade_ms=0, interp="zoh", mapping="edge", note=48), 15,
                           "16x16 ROI, edge mapping (births +1, deaths -1, else 0), C3, 16 gen/s"),
    "e1_gesture_poc": (e1_raster.render, dict(rule=USER, mode="swap", roi=None, roi_fn=GEST, gps=8, xfade_ms=5, interp="zoh", note="poc"), 20,
                       "GESTURE, PoC pitch (one cell per sample: size = pitch), 5 ms crossfade"),
    "e1_gesture_tuned": (e1_raster.render, dict(rule=USER, mode="swap", roi=None, roi_fn=GEST, gps=8, xfade_ms=5, interp="lin", note=36), 20,
                         "GESTURE, pitch held at C2 (size = timbre), linear read, 5 ms crossfade"),
    # E2 CA as oscillator
    "e2_sweep_user16_probe": (e2_oscillator.render, dict(rule=USER, grid=16, readout="probe"), 20,
                              "user NW6 16x16, N 4800 -> 8 samples/generation, 4x4 probe readout"),
    "e2_sweep_user16_scan": (e2_oscillator.render, dict(rule=USER, grid=16, readout="scan"), 20,
                             "user NW6 16x16, N 4800 -> 8, scan readout (generation spread over its N samples)"),
    "e2_sweep_cyclic16_probe": (e2_oscillator.render, dict(rule={"rule": "cyclic", "n": 8, "t": 1, "seed": 3}, grid=16, readout="probe"), 20,
                                "cyclic CA n8 t1 16x16, N 4800 -> 8, probe"),
    "e2_sweep_gh16_probe": (e2_oscillator.render, dict(rule={"rule": "gh", "refr": 3, "k": 1}, grid=16, readout="probe"), 20,
                            "Greenberg-Hastings R3 16x16, N 4800 -> 8, probe"),
    "e2_sweep_brian16_probe": (e2_oscillator.render, dict(rule={"rule": "brian"}, grid=16, readout="probe"), 20,
                               "Brian's Brain 16x16, N 4800 -> 8, probe"),
    # E3 births -> modal bank
    "e3_harm_8gps_short": (e3_modal.render, dict(rule=USER, tune="harm", base=110, t60=0.25, gps=8), 15,
                           "16x16 ROI rows -> harmonics of 110 Hz, T60 0.25 s, 1/16 at 120 BPM"),
    "e3_pent_8gps_long": (e3_modal.render, dict(rule=USER, tune="pent", base=110, t60=2.5, gps=8), 15,
                          "rows -> minor pentatonic over 3 octaves from 110 Hz, T60 2.5 s, 8 gen/s"),
    "e3_bar_32gps_short": (e3_modal.render, dict(rule=USER, tune="bar", base=55, t60=0.3, gps=32), 15,
                           "rows -> free-free bar ratios from 55 Hz, T60 0.3 s, free 32 gen/s"),
    "e3_pent_births_deaths": (e3_modal.render, dict(rule=USER, tune="pent", base=110, t60=1.0, gps=8, deaths=True), 15,
                              "pentatonic, births +, deaths - (opposite sign), T60 1 s"),
    "e3_pent_brian": (e3_modal.render, dict(rule={"rule": "brian"}, tune="pent", base=110, t60=1.0, gps=8), 15,
                      "Brian's Brain instead of the user rule, pentatonic, T60 1 s"),
    "e3_gesture_pent_grid": (e3_modal.render, dict(rule=USER, grid=64, roi=None, roi_fn=GEST, tune="pent", base=55, t60=0.8, gps=8, row_map="grid"), 20,
                             "GESTURE, grid rows = fixed pentatonic keyboard (2 rows/degree, 55 Hz at the bottom), no normalisation"),
    "e3_gesture_pent_grid_sqrt": (e3_modal.render, dict(rule=USER, grid=64, roi=None, roi_fn=GEST, tune="pent", base=55, t60=0.8, gps=8, row_map="grid", normalise="sqrt"), 20,
                                  "GESTURE, as above, strikes scaled by 1/sqrt(ROI cells) (level compensation)"),
    # E4 strings
    "e4_ks_table_pent": (e4_string.render_ks, dict(rule=USER, excite="table", pitch="pent", gps=4, t60=1.5), 15,
                         "KS, ROI row as the initial wavetable, row live count -> pentatonic note, 1/8 at 120 BPM"),
    "e4_ks_burst_fixed": (e4_string.render_ks, dict(rule=USER, excite="burst", pitch="fixed", f0=110, gps=8, t60=0.8), 15,
                          "KS at 110 Hz, the 32 row cells as a 32-sample burst, 8 plucks/s"),
    "e4_lasy_raw": (e4_string.render_lasy, dict(variant="raw", f0=110, radius=2, survival=3, passes_per_gen=4), 15,
                    "1-D ring of 436 cells = the loop, user rule along the ring (r2 s3, ref left), 1 gen per 4 passes"),
    "e4_lasy_inject": (e4_string.render_lasy, dict(variant="inject", f0=110, radius=2, survival=3, passes_per_gen=1, t60=0.8), 15,
                       "the ring's changes (+birth/-death) excite a KS loop of the same length every pass"),
    # E5 event layer
    "e5_clicks": (e5_events.render, dict(rule=USER, layers=("clicks",)), 15, "births in an 8x8 ROI -> 1-sample clicks, strummed, hard L/R"),
    "e5_sine_gate": (e5_events.render, dict(rule=USER, layers=("sine",), sine_hz=55), 15, "55 Hz sine gated by ROI density above its 60 % quantile"),
    "e5_bitburst": (e5_events.render, dict(rule=USER, layers=("bits",)), 15, "raw ROI bits gated by activity above its 80 % quantile"),
    "e5_mix": (e5_events.render, dict(rule=USER, layers=("clicks", "sine", "bits"), click_ms=0.5), 15, "clicks + density sine + bit bursts"),
    "e5_gesture_mix": (e5_events.render, dict(rule=USER, grid=64, roi=None, roi_fn=GEST, layers=("clicks", "sine", "bits"), click_ms=0.5), 20,
                       "GESTURE, all three layers"),
    # E6 CA-routed FDN
    "e6_box_xf5": (e6_fdn.render, dict(rule=USER, xfade_ms=5), 15, "8 lines 2-9 ms, routing from an 8x8 ROI, 5 ms matrix crossfade, T60 1.5 s"),
    "e6_box_hard": (e6_fdn.render, dict(rule=USER, xfade_ms=0), 15, "same, routing hard-switched at the tick"),
    "e6_room_xf5": (e6_fdn.render, dict(rule=USER, xfade_ms=5, lengths=(1499, 1789, 2131, 2557, 2879, 3271, 3613, 3989), t60=3.0, damp_hz=4000), 15,
                    "8 lines 31-83 ms (a room), T60 3 s, 5 ms crossfade"),
    # E7 cells as spectrum
    "e7_add_smooth": (e7_spectrum.render, dict(rule=USER, kind="additive", smooth_ms=30), 15, "32 columns -> 32 harmonics of 110 Hz, 30 ms smoothing"),
    "e7_add_stepped": (e7_spectrum.render, dict(rule=USER, kind="additive", smooth_ms=0), 15, "same, amplitudes stepped at the tick"),
    "e7_noise_smooth": (e7_spectrum.render, dict(rule=USER, kind="noisebank", roi=(8, 8, 16, 16), smooth_ms=20), 15,
                        "16 columns -> 16 noise bands 120 Hz-9 kHz, 20 ms smoothing"),
    "e7_gesture_add": (e7_spectrum.render, dict(rule=USER, grid=64, roi=None, roi_fn=GEST, kind="additive", smooth_ms=30), 20,
                       "GESTURE, additive, columns -> harmonics (width = number of partials), no normalisation"),
    # extras
    "x1_orbit": (x_extras.render_orbit, dict(rule=USER), 15, "EXTRA: elliptic orbit pickup over the 32x32 grid at 110 Hz, bilinear, centre drifts"),
    "x2_scanned": (x_extras.render_scanned, dict(rule=USER), 15, "EXTRA: scanned mass-spring ring pulled toward an ROI row, scanned at 110 Hz"),
}

E2_TABLE_RULES = [
    ("user NW6", USER, 8), ("user NW6", USER, 12), ("user NW6", USER, 16), ("user NW6", USER, 32),
    ("user SW6", {"rule": "user", "dir": 5, "surv": 6}, 16), ("user NE7", {"rule": "user", "dir": 2, "surv": 7}, 16),
    ("user SE6", {"rule": "user", "dir": 7, "surv": 6}, 16),
    ("life", {"rule": "life"}, 16), ("brian", {"rule": "brian"}, 16), ("brian", {"rule": "brian"}, 32),
    ("cyclic n8 t1", {"rule": "cyclic", "n": 8, "t": 1, "seed": 3}, 16), ("cyclic n8 t1", {"rule": "cyclic", "n": 8, "t": 1, "seed": 3}, 32),
    ("cyclic n4 t2", {"rule": "cyclic", "n": 4, "t": 2}, 16),
    ("GH R1", {"rule": "gh", "refr": 1, "k": 1}, 16), ("GH R3", {"rule": "gh", "refr": 3, "k": 1}, 16),
    ("GH R3", {"rule": "gh", "refr": 3, "k": 1}, 32),
]


def health_line(path: Path) -> tuple[bool, str]:
    """m4l-analyze's health check (tools/src/m4l_tools/analyze.py), captured."""
    try:
        from m4l_tools.analyze import health, load
    except ImportError:
        return True, "m4l_tools not importable: skipped"
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        x, sr = load(str(path))
        ok = health(path.name, x, sr)
    return bool(ok), buf.getvalue().strip()


def e2_measured(quick: bool) -> list[dict]:
    """Fixed-N renders (not written) of the probe readout: measured f0 and clarity vs. the CA period."""
    from proto.metrics import nsdf_pitch
    rows = []
    for name, spec, G in [("user NW6", USER, 16), ("cyclic n8 t1", {"rule": "cyclic", "n": 8, "t": 1, "seed": 3}, 16),
                          ("GH R3", {"rule": "gh", "refr": 3, "k": 1}, 16), ("brian", {"rule": "brian"}, 16)]:
        for N in (1200, 300, 64, 16, 8):
            dur = 1.0 if quick else 3.0
            res = e2_oscillator.render(dur, spec, grid=G, n_start=N, n_end=N, readout="probe")
            x = res.audio[:, 0]
            x = x[len(x) // 3:]                      # past the transient
            x = x - x.mean()
            pit = [(f, c) for _, f, c in nsdf_pitch(x)] if np.any(x) else []
            cl = [c for f, c in pit]
            f0 = [f for f, c in pit if c >= 0.8]
            cyc = res.info["ca_cycle"]
            rows.append({"name": name, "grid": G, "N": N, "ca_period": cyc and cyc["period"],
                         "f0_predicted_hz": round(SR / (N * cyc["period"]), 2) if cyc else None,
                         "f0_measured_hz": round(float(np.median(f0)), 2) if f0 else None,
                         "clarity_median": round(float(np.median(cl)), 3) if cl else None,
                         "silent_readout": bool(not np.any(x))})
    return rows


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Render the automaton engine prototypes (WAV, PNG, metrics.json).")
    ap.add_argument("--out", default=str(DEFAULT_OUT), help=f"output folder (default {DEFAULT_OUT.relative_to(ROOT)})")
    ap.add_argument("--only", nargs="*", default=None, help="render only names containing one of these substrings")
    ap.add_argument("--list", action="store_true", help="list the renders and exit")
    ap.add_argument("--no-png", action="store_true", help="skip the PNGs")
    ap.add_argument("--quick", action="store_true", help="2 s per render (gesture renders keep 20 s), for testing")
    ap.add_argument("--skip-tables", action="store_true", help="skip the CA check, E2 tables and FDN self-test")
    args = ap.parse_args(argv)

    if args.list:
        for k, (_, _, d, desc) in RENDERS.items():
            print(f"{k:28s} {d:4.0f} s  {desc}")
        return 0
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    names = [k for k in RENDERS if not args.only or any(s in k for s in args.only)]
    report = {"sample_rate": SR, "renders": {}}
    if not args.skip_tables:
        print("CA check against ca_stats.mjs ...", flush=True)
        report["ca_check"] = ca_check.check()
        print(f"  bit-exact: {report['ca_check']['ok']} ({report['ca_check'].get('cells_compared')} cells)")
        print("E2 period table ...", flush=True)
        report["e2_period_table"] = e2_oscillator.sweep_table(E2_TABLE_RULES, ngen=4000 if args.quick else 20000)
        report["e2_fixed_N_measured"] = e2_measured(args.quick)
        report["e6_energy_selftest"] = e6_fdn.energy_selftest()
        report["e6_switch_click_test"] = e6_fdn.switch_click_test(USER)
        print(f"  FDN energy self-test: {report['e6_energy_selftest']}")
    failures = []
    for name in names:
        fn, kw, dur, desc = RENDERS[name]
        gesture = "roi_fn" in kw
        if args.quick and not gesture:
            dur = 2.0
        t0 = time.time()
        res = fn(dur, **kw)
        if gesture:
            res.segments = GESTURE_SEGMENTS
        y, facts = output_stage(res.audio, res.dc_block)
        wav = out / f"{name}.wav"
        sf.write(wav, y, SR, subtype="PCM_24")       # float WAVs carry a timestamp (PEAK chunk)
        m = analyse(y, res.segments or None, res.roi_changes, raw=res.audio.mean(axis=1) if gesture else None,
                    roi_track=res.roi_track)
        if name.startswith("e2_sweep"):
            cyc = res.info.get("ca_cycle")
            m["f0_track"] = e2_oscillator.f0_track(y, dur, kw.get("n_start", 4800), kw.get("n_end", 8),
                                                  cyc and cyc["period"])
        ok, hl = health_line(wav)
        silent = float(np.max(np.abs(y))) == 0.0
        if not ok or silent or not np.isfinite(y).all():
            failures.append(name)
        entry = {"description": desc, "file": wav.name, "duration_s": dur, "gesture": gesture,
                 "settings": res.info, **facts, "metrics": m, "cost_gen_ops_per_sample": res.cost,
                 "m4l_analyze_health": hl, "health_ok": ok and not silent,
                 "sha256": hashlib.sha256(wav.read_bytes()).hexdigest()}
        report["renders"][name] = entry
        if not args.no_png:
            from proto.plots import render_png
            render_png(out / f"{name}.png", name, y, res, m)
        print(f"{name:28s} {time.time() - t0:5.1f} s  peak {m['peak_dbfs']:6.1f}  rms {m['rms_dbfs']:6.1f}  "
              f"cen {m['centroid_hz_median']}  on/s {m['onsets_per_s']}  sil {m['silence_fraction']}  "
              f"pitched {m['pitched_fraction']} f0 {m['f0_hz_median']}  jumps/s {m['jumps_per_s']}", flush=True)
    path = out / "metrics.json"
    old = {}
    if args.only and path.exists():
        old = json.loads(path.read_text())
        old.setdefault("renders", {}).update(report["renders"])
        for k in report:
            if k != "renders":
                old[k] = report[k]
        report = old
    path.write_text(json.dumps(report, indent=1, default=lambda o: o.tolist() if hasattr(o, "tolist") else str(o)))
    print(f"wrote {path}")
    if failures:
        print("FAILED health:", failures)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
