"""E7 - cells as spectrum (prior-art mapping #5 "cells = partials" and #6 "cells = filter-bank gains").

Per generation, the live count of each ROI column (0..H) / H is one amplitude:
  "additive": column c -> partial c+1 of f0 (left = low), sin((c+1) w t + phase_c), amplitude
              a_c * (c+1)^-tilt; partials at or above 0.45 fs are muted (resonator note §5, s5b);
  "noisebank": column c -> the gain of band c of a band-pass bank on white noise (centres log-spaced
              from lo to hi, constant Q; 2nd-order Butterworth band-pass per band).
Amplitudes "stepped" (jump at the tick) or "smooth" (one-pole, `smooth_ms`).
normalise: "none" | "count" (divide by the number of columns, i.e. partials) | "sqrt".
"""

from __future__ import annotations

import numpy as np
from scipy import signal

from .common import (SR, EngineResult, ca_cost, clocked_ca, cost, cycle_info, default_snap_times,
                     one_pole_smooth, roi_per_sample, roi_track_and_changes, snapshots_at, static_roi)
from .ca import alive_of


def render(dur: float, rule: dict, grid: int = 32, roi=(0, 8, 32, 16), roi_fn=None, gps: float = 8.0,
           kind: str = "additive", f0: float = 110.0, tilt: float = 0.5, smooth_ms: float = 30.0,
           lo: float = 120.0, hi: float = 9000.0, q: float = 6.0, normalise: str = "none",
           seed: int = 3) -> EngineResult:
    n = int(dur * SR)
    gesture = roi_fn is not None
    roi_fn = roi_fn or static_roi(roi)
    ca, states, levels, cycle, ticks = clocked_ca(rule, grid, grid, dur, gps)
    alive = alive_of(ca.kind, states, ca.nstates)
    ngen = min(len(states) - 1, int(np.ceil(n * gps / SR)))
    rois = [roi_fn(ticks[k] / SR) for k in range(ngen + 1)]
    ncol = max(r[2] for r in rois)
    amps = np.zeros((ngen + 1, ncol))
    for k, (x, y, w, h) in enumerate(rois):
        col = alive[k, y:y + h, x:x + w].mean(axis=0)
        norm = {"none": 1.0, "count": 1.0 / w, "sqrt": 1.0 / np.sqrt(w)}[normalise]
        amps[k, :w] = col * norm
    gen_idx = np.minimum((np.arange(n) * gps / SR).astype(np.int64), ngen)
    a = amps[gen_idx].T                                # (ncol, n), stepped
    if smooth_ms > 0:
        a = one_pole_smooth(a, smooth_ms, axis=1)
    rng = np.random.default_rng(seed)
    t = np.arange(n) / SR
    out = np.zeros(n)
    if kind == "additive":
        phases = rng.random(ncol) * 2 * np.pi
        for c in range(ncol):
            f = (c + 1) * f0
            if f >= 0.45 * SR:
                continue
            out += a[c] * (c + 1) ** (-tilt) * np.sin(2 * np.pi * f * t + phases[c])
        centres = (np.arange(ncol) + 1) * f0
    else:
        noise = rng.standard_normal(n)
        centres = lo * (hi / lo) ** (np.arange(ncol) / max(1, ncol - 1))
        for c in range(ncol):
            fc = centres[c]
            bw = fc / q
            lo_e, hi_e = max(10.0, fc - bw / 2), min(0.45 * SR, fc + bw / 2)
            b, aa = signal.butter(1, [lo_e, hi_e], btype="bandpass", fs=SR)
            out += a[c] * signal.lfilter(b, aa, noise) * np.sqrt(q)
    audio = np.stack([out, out], axis=1)
    info = {"engine": "E7", "kind": kind, "rule": ca.label(), "grid": grid, "roi": None if gesture else list(roi),
            "gens_per_s": gps, "columns": ncol, "f0": f0 if kind == "additive" else None, "tilt": tilt,
            "smooth_ms": smooth_ms, "normalise": normalise,
            "band_hz": [round(float(centres[0]), 1), round(float(centres[-1]), 1)],
            "ca_cycle": cycle_info(cycle, gps)}
    snaps = snapshots_at(ca, states, default_snap_times(dur, gesture=gesture), gps, roi_fn)
    per = 5 if kind == "additive" else 14
    parts = {"ca_step": ca_cost(grid * grid, gps), "column_counts_per_tick": 3.0 * 32 * 16 * gps / SR,
             "voices": per * ncol, "smoothing": 3 * ncol if smooth_ms > 0 else 0,
             "transcendentals": 40 if kind == "additive" else 5}
    res = EngineResult(audio, info, snaps, cost(parts), dc_block=False, grid_shape=(grid, grid))
    if gesture:
        x, y, w, h = roi_per_sample(roi_fn, n)
        res.roi_track, res.roi_changes = roi_track_and_changes(x, y, w, h)
    return res
