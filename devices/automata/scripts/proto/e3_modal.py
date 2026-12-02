"""E3 - births -> modal bank.

Every cell birth (dead -> alive between two generations) inside the ROI is one impulse into a bank of
rotor resonators (resonator note §1 s1c, §2 s2; superposition: births into the same mode add, §6).

  mode        = ROI row (row_map "roi": row 0 at the bottom = lowest mode) or absolute grid row
                (row_map "grid": the grid is a fixed keyboard, moving the ROI vertically transposes)
  frequency   = tuning(mode): "harm" (k+1) * base; "pent" minor pentatonic upwards from base;
                "bar" free-free bar ratios ((k+1.5)/1.50562)^2 * base (resonator note §2, [B1])
  T60         = t60 / (1 + tilt * (ratio - 1) * 0.25) (s2: high modes shorter)
  time        = tick + strum * (column / W) * step (column -> strum delay within the step)
  pan         = column / (W - 1), equal power
  amplitude   = Moore neighbour count of the born cell / 8 (deaths: optional, negative sign)
  normalise   = "none" | "sqrt" (1/sqrt(cells)) | "count" (1/cells), cells = W*H of the ROI at the tick
"""

from __future__ import annotations

import numpy as np

from .common import (SR, EngineResult, ca_cost, clocked_ca, cost, cycle_info, default_snap_times,
                     neighbour_count, pan_gains, rotor_bank, scale_freq, snapshots_at, static_roi,
                     roi_per_sample, roi_track_and_changes)
from .ca import alive_of


def tuning(kind: str, modes: np.ndarray, base: float) -> np.ndarray:
    if kind == "harm":
        return base * (modes + 1)
    if kind == "pent":
        return scale_freq(modes, base)
    if kind == "bar":
        return base * ((modes + 1.5) / 1.50562) ** 2
    raise ValueError(kind)


def render(dur: float, rule: dict, grid: int = 32, roi=(8, 8, 16, 16), roi_fn=None, gps: float = 8.0,
           tune: str = "pent", base: float = 110.0, t60: float = 0.4, tilt: float = 1.0, strum: float = 0.9,
           deaths: bool = False, row_map: str = "roi", grid_rows_per_degree: int = 2,
           normalise: str = "none") -> EngineResult:
    n = int(dur * SR)
    gesture = roi_fn is not None
    roi_fn = roi_fn or static_roi(roi)
    ca, states, levels, cycle, ticks = clocked_ca(rule, grid, grid, dur, gps)
    alive = alive_of(ca.kind, states, ca.nstates)
    step = SR / gps
    if row_map == "grid":
        nmodes = (grid + grid_rows_per_degree - 1) // grid_rows_per_degree
    else:
        nmodes = max(roi_fn(t / SR)[3] for t in range(0, n, 480))
    inL = np.zeros((nmodes, n))
    inR = np.zeros((nmodes, n))
    events = 0
    births_per_gen = []
    for k in range(1, len(states)):
        t0 = ticks[k]
        if t0 >= n:
            break
        x0, y0, w, h = roi_fn(t0 / SR)
        a1 = alive[k, y0:y0 + h, x0:x0 + w]
        a0 = alive[k - 1, y0:y0 + h, x0:x0 + w]
        nb = neighbour_count(alive[k])[y0:y0 + h, x0:x0 + w]
        born = a1 & ~a0
        died = a0 & ~a1 if deaths else np.zeros_like(born)
        births_per_gen.append(int(born.sum()))
        norm = {"none": 1.0, "sqrt": 1.0 / np.sqrt(w * h), "count": 1.0 / (w * h)}[normalise]
        for sign, mask in ((1.0, born), (-1.0, died)):
            rr, cc = np.nonzero(mask)
            if rr.size == 0:
                continue
            amp = sign * norm * np.maximum(nb[rr, cc], 1) / 8.0
            if sign < 0:
                amp = sign * norm * np.maximum(8 - nb[rr, cc], 1) / 8.0
            if row_map == "grid":
                mode = (grid - 1 - (y0 + rr)) // grid_rows_per_degree
            else:
                mode = (h - 1 - rr)
            pos = cc / max(1, w - 1)
            at = (t0 + np.round(strum * (cc / max(1, w)) * step)).astype(np.int64)
            ok = at < n
            gl, gr = pan_gains(pos)
            np.add.at(inL, (mode[ok], at[ok]), amp[ok] * gl[ok])
            np.add.at(inR, (mode[ok], at[ok]), amp[ok] * gr[ok])
            events += int(ok.sum())
    modes = np.arange(nmodes)
    freqs = tuning(tune, modes, base)
    ratio = freqs / base
    t60s = t60 / (1 + tilt * (ratio - 1) * 0.25)
    audio = np.stack([rotor_bank(inL, freqs, t60s), rotor_bank(inR, freqs, t60s)], axis=1)

    info = {"engine": "E3", "rule": ca.label(), "grid": grid, "roi": None if gesture else list(roi),
            "gens_per_s": gps, "tuning": tune, "base_hz": base, "t60_s": t60, "tilt": tilt, "strum": strum,
            "deaths": deaths, "row_map": row_map, "normalise": normalise, "modes": nmodes,
            "mode_hz_range": [round(float(freqs[0]), 2), round(float(freqs[freqs < 0.45 * SR][-1]), 2)],
            "events": events, "events_per_s": round(events / dur, 1),
            "births_per_gen_mean": round(float(np.mean(births_per_gen)), 2),
            "ca_cycle": cycle_info(cycle, gps)}
    snaps = snapshots_at(ca, states, default_snap_times(dur, gesture=gesture), gps, roi_fn)
    roi_cells = max(w * h for (_, _, w, h) in [roi_fn(t / SR) for t in range(0, n, 4800)])
    parts = {"ca_step": ca_cost(grid * grid, gps), "birth_scan_per_tick": 6.0 * roi_cells * gps / SR,
             "modes_x2ch": 14.0 * 2 * int(np.sum(freqs < 0.45 * SR)), "strum_scheduler": 10}
    res = EngineResult(audio, info, snaps, cost(parts), dc_block=False, grid_shape=(grid, grid))
    if gesture:
        x, y, w_, h_ = roi_per_sample(roi_fn, n)
        res.roi_track, res.roi_changes = roi_track_and_changes(x, y, w_, h_)
    return res
