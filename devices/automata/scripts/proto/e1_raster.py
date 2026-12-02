"""E1 - raw raster race: the ROI read row-major as a wavetable.

Model of a gen~ readout (engine note §3.1, source-analysis §2 and idea I2 "read/write race"):

- Table: the ROI's W x H cells in raster order, L = W*H entries.
  mapping "pm1":  alive -> +1, dead -> -1 (multi-state rules: CA.level());
  mapping "edge": cells that changed since the previous generation -> births +1, deaths -1, others 0.
- Read: a phasor at f Hz, index = phase * L (pitch decoupled from L), or pitch "poc": one cell per
  sample (f = sr / L, the web PoC; size = pitch). Reading "zoh" (stepped) or "lin" (linear between
  cell j and j+1, wrapping).
- Write, two models:
  "race": a write phasor rewrites the table cell by cell at drift x the read rate; cell j holds the
    generation whose write pass last covered it (the CA steps once per write pass): generation
    k(j, t) = floor((wpos(t) - j) / L). Drift near 1.0 = "careless speeds"; the seam where old and
    new generation meet travels through the table at (drift - 1) x f.
  "swap": the CA steps on its own clock (gps); at each tick the table is swapped (xfade_ms = 0) or
    crossfaded old -> new over xfade_ms: v = mix(v_old, v_new, xf).
- ROI may move/resize per sample (gesture): the phase stays continuous, the index is re-scaled to
  the new L (the PoC instead reset the read index on resize).
"""

from __future__ import annotations

import numpy as np

from .common import (SR, EngineResult, ca_cost, cost, cycle_info, default_snap_times, midi_hz,
                     roi_per_sample, roi_track_and_changes, snapshots_at, static_roi)
from .ca import make_ca, run


def render(dur: float, rule: dict, grid: int = 64, roi=(16, 16, 32, 32), roi_fn=None, mode: str = "swap",
           drift: float = 1.0, gps: float = 8.0, xfade_ms: float = 0.0, interp: str = "zoh",
           mapping: str = "pm1", note: float | str = 36.0) -> EngineResult:
    n = int(dur * SR)
    gesture = roi_fn is not None
    roi_fn = roi_fn or static_roi(roi)
    x0, y0, w, h = roi_per_sample(roi_fn, n)
    L = w * h
    t = np.arange(n)

    # read phase: continuous; increment f/sr (tuned) or 1/L (one cell per sample)
    if note == "poc":
        inc = 1.0 / L
    else:
        inc = np.full(n, midi_hz(float(note)) / SR)
    phase = np.cumsum(inc) - inc[0]
    phase -= np.floor(phase)
    pos = phase * L
    j0 = np.floor(pos).astype(np.int64) % L
    fr = pos - np.floor(pos)
    j1 = (j0 + 1) % L

    # generation index per sample (and per cell for the race)
    if mode == "race":
        assert not gesture, "race mode needs a fixed ROI"
        Lc = int(L[0])
        read_rate = inc * Lc                         # cells per sample
        wpos = Lc + np.cumsum(read_rate * drift)     # cells written; generation 0 fully written at start
        ngen = int(np.ceil(wpos[-1] / Lc)) + 2
        gen_rate = float(np.mean(read_rate) * drift * SR / Lc)
        k0 = np.floor((wpos - j0) / Lc).astype(np.int64) - 1
        k1 = np.floor((wpos - j1) / Lc).astype(np.int64) - 1
        kprev0 = kprev1 = None
        xf = None
    else:
        gen_rate = gps
        ngen = int(np.ceil(dur * gps)) + 2
        tick_pos = t * gps / SR
        k = np.floor(tick_pos).astype(np.int64)
        k0 = k1 = k
        kprev0 = kprev1 = np.maximum(k - 1, 0)
        if xfade_ms > 0:
            since = (tick_pos - k) / gps             # seconds since the tick
            xf = np.clip(since / (xfade_ms * 1e-3), 0.0, 1.0)
            xf[k == 0] = 1.0
        else:
            xf = None

    ca = make_ca(rule, grid, grid)
    states, levels, cycle = run(ca, ngen)
    if mapping == "edge":
        alive = (levels > 0).astype(np.int8)
        table = np.zeros_like(levels)
        table[1:] = alive[1:] - alive[:-1]
    else:
        table = levels
    flat = table.reshape(table.shape[0], -1)

    def cell(kk, jj):
        r = y0 + jj // w
        c = x0 + jj % w
        return flat[np.clip(kk, 0, flat.shape[0] - 1), r * grid + c]

    def read(ka, kb):
        a = cell(ka, j0)
        if interp == "lin":
            return (1 - fr) * a + fr * cell(kb, j1)
        return a

    v = read(k0, k1)
    if xf is not None:
        v = xf * v + (1 - xf) * read(kprev0, kprev1)

    audio = np.stack([v, v], axis=1)
    f_read = float(np.median(inc * L) * SR / np.median(L)) if note != "poc" else float(SR / np.median(L))
    info = {"engine": "E1", "mode": mode, "rule": ca.label(), "grid": grid, "roi": None if gesture else list(roi),
            "drift": drift if mode == "race" else None, "gens_per_s": round(gen_rate, 3),
            "xfade_ms": xfade_ms if mode == "swap" else None, "interp": interp, "mapping": mapping,
            "pitch": note if note == "poc" else f"MIDI {note} = {midi_hz(float(note)):.2f} Hz",
            "loop_hz": round(f_read, 3), "ca_cycle": cycle_info(cycle, gen_rate)}
    if mode == "race":
        info["seam_hz"] = round(abs(drift - 1.0) * f_read, 4)
    snaps = snapshots_at(ca, states, default_snap_times(dur, gesture=gesture), gen_rate, roi_fn)
    Lm = float(np.max(L))
    parts = {"ca_step": ca_cost(grid * grid, gen_rate), "read_phasor_index": 8,
             "peek": 4 if interp == "zoh" else 10}
    if xf is not None:
        parts["xfade_second_read"] = 4 if interp == "zoh" else 10
    if mapping == "edge":
        parts["edge_diff"] = 3
    res = EngineResult(audio, info, snaps, cost(parts), dc_block=True, grid_shape=(grid, grid))
    if gesture:
        res.roi_track, res.roi_changes = roi_track_and_changes(x0, y0, w, h)
    info["max_cells"] = int(Lm)
    return res
