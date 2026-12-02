"""E5 - event layer (the web PoC's designed, unbuilt idea I4, source-analysis §3: "births -> 1-sample
clicks, live density -> gate of a sine, edge density -> noise share; the silence <-> burst dynamics a
wavetable lacks").

Three layers, all per generation of the ROI, any combination:
  "clicks": each birth in the ROI = one click (1 sample, or an exponential of `click_ms`), placed by
            column across the step (strum), hard left/right by column half, amplitude = neighbours/8;
  "sine":   a sine (`sine_hz`) gated on while the ROI's live density is above `dens_q` (a quantile of
            the density over the render, so the gate toggles whatever the rule's mean density), 2 ms ramps;
  "bits":   the raw ROI scan (one cell per sample, +-1) gated on for a whole generation when the ROI's
            activity (flipped cells / L) is above the `act_q` quantile, 1 ms ramps; else true silence.
Thresholds as quantiles are a modelling shortcut: a device would expose an absolute threshold.
"""

from __future__ import annotations

import numpy as np

from .common import (SR, EngineResult, ca_cost, clocked_ca, cost, cycle_info, default_snap_times,
                     neighbour_count, one_pole_smooth, roi_per_sample, roi_track_and_changes, snapshots_at,
                     static_roi)
from .ca import alive_of


def ramp_gate(gate: np.ndarray, ms: float) -> np.ndarray:
    """Linear-ish slew of a 0/1 gate (one-pole with a short time constant, then clipped)."""
    return np.clip(one_pole_smooth(gate.astype(np.float64), ms / 3.0), 0.0, 1.0)


def render(dur: float, rule: dict, grid: int = 32, roi=(12, 12, 8, 8), roi_fn=None, gps: float = 12.0,
           layers=("clicks",), click_ms: float = 0.0, strum: float = 0.9, sine_hz: float = 55.0,
           dens_q: float = 0.6, act_q: float = 0.8, mix=(1.0, 0.5, 0.35)) -> EngineResult:
    n = int(dur * SR)
    gesture = roi_fn is not None
    roi_fn = roi_fn or static_roi(roi)
    ca, states, levels, cycle, ticks = clocked_ca(rule, grid, grid, dur, gps)
    alive = alive_of(ca.kind, states, ca.nstates)
    step = SR / gps
    ngen = min(len(states) - 1, int(np.ceil(n / step)))
    rois = [roi_fn(ticks[k] / SR) for k in range(ngen + 1)]
    dens = np.array([alive[k, y:y + h, x:x + w].mean() for k, (x, y, w, h) in enumerate(rois)])
    act = np.zeros(ngen + 1)
    for k in range(1, ngen + 1):
        x, y, w, h = rois[k]
        act[k] = np.mean(alive[k, y:y + h, x:x + w] != alive[k - 1, y:y + h, x:x + w])
    dens_thr = float(np.quantile(dens[1:], dens_q))
    act_thr = float(np.quantile(act[1:], act_q))

    L = np.zeros(n)
    R = np.zeros(n)
    nclicks = 0
    gen_idx = np.minimum((np.arange(n) * gps / SR).astype(np.int64), ngen)
    if "clicks" in layers:
        imp_l = np.zeros(n)
        imp_r = np.zeros(n)
        for k in range(1, ngen + 1):
            x, y, w, h = rois[k]
            born = alive[k, y:y + h, x:x + w] & ~alive[k - 1, y:y + h, x:x + w]
            rr, cc = np.nonzero(born)
            if rr.size == 0:
                continue
            nb = neighbour_count(alive[k])[y:y + h, x:x + w][rr, cc]
            at = (ticks[k] + np.round(strum * cc / max(1, w) * step)).astype(np.int64)
            ok = at < n
            amp = np.maximum(nb, 1) / 8.0
            left = cc < (w / 2)
            np.add.at(imp_l, at[ok & left], amp[ok & left])
            np.add.at(imp_r, at[ok & ~left], amp[ok & ~left])
            nclicks += int(ok.sum())
        if click_ms > 0:
            a = np.exp(-1.0 / (click_ms * 1e-3 * SR))
            from scipy import signal
            imp_l = signal.lfilter([1.0], [1.0, -a], imp_l)
            imp_r = signal.lfilter([1.0], [1.0, -a], imp_r)
        L += mix[0] * imp_l
        R += mix[0] * imp_r
    sine_on = bits_on = 0.0
    if "sine" in layers:
        g = (dens[gen_idx] > dens_thr).astype(np.float64)
        sine_on = float(g.mean())
        s = np.sin(2 * np.pi * sine_hz * np.arange(n) / SR) * ramp_gate(g, 2.0)
        L += mix[1] * s
        R += mix[1] * s
    if "bits" in layers:
        g = (act[gen_idx] > act_thr).astype(np.float64)
        bits_on = float(g.mean())
        # raw scan of the ROI, one cell per sample, of the current generation
        xs, ys, ws, hs = roi_per_sample(roi_fn, n)
        Ln = ws * hs
        j = np.arange(n) % Ln
        flat = levels.reshape(len(levels), -1)
        v = flat[gen_idx, (ys + j // ws) * grid + xs + j % ws] * ramp_gate(g, 1.0)
        L += mix[2] * v * 0.6
        R += mix[2] * v
    audio = np.stack([L, R], axis=1)
    info = {"engine": "E5", "rule": ca.label(), "grid": grid, "roi": None if gesture else list(roi),
            "gens_per_s": gps, "layers": list(layers), "click_ms": click_ms, "sine_hz": sine_hz,
            "density_threshold": round(dens_thr, 4), "activity_threshold": round(act_thr, 4),
            "density_mean": round(float(dens.mean()), 4), "density_std": round(float(dens.std()), 4),
            "activity_mean": round(float(act[1:].mean()), 4), "activity_std": round(float(act[1:].std()), 4),
            "clicks": nclicks, "clicks_per_s": round(nclicks / dur, 1),
            "sine_gate_on_fraction": round(sine_on, 3), "bits_gate_on_fraction": round(bits_on, 3),
            "ca_cycle": cycle_info(cycle, gps)}
    snaps = snapshots_at(ca, states, default_snap_times(dur, gesture=gesture), gps, roi_fn)
    parts = {"ca_step": ca_cost(grid * grid, gps), "roi_stats_per_tick": 8.0 * 32 * 32 * gps / SR,
             "clicks_scheduler": 10, "sine_gate": 25, "bits_scan_gate": 15}
    res = EngineResult(audio, info, snaps, cost(parts), dc_block="bits" in layers, grid_shape=(grid, grid))
    if gesture:
        x, y, w, h = roi_per_sample(roi_fn, n)
        res.roi_track, res.roi_changes = roi_track_and_changes(x, y, w, h)
    return res
