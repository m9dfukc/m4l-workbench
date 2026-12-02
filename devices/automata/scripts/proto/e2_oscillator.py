"""E2 - the CA as oscillator: a small grid stepped every N samples on the audio clock, read raw.

Idea I3 of the web PoC (source-analysis §3, "N 64-256: the CA is the oscillator") and the prior-art
note's open ground #5 (one rate control from rhythm into pitch). The CA itself does not depend on
N: N only stretches time. So a CA that loops with period P generations after a transient of T
generations gives, at step size N, a transient of T*N/sr seconds and then a periodic signal with
f0 = sr / (N * P) (or a harmonic of it, if the readout repeats faster than the grid).

Readouts (one value per generation, held for its N samples, unless "scan"):
  "probe": mean CA.level() over a small patch (default 4 x 4 at the centre): a multi-level pulse wave;
  "pop":   mean CA.level() over the whole grid (centred population);
  "scan":  the generation's L cells spread over its N samples, cell = floor(L * n / N) (at N = L one
           cell per sample = the PoC's table; at N < L cells are skipped, at N > L each is held).
"""

from __future__ import annotations

import numpy as np

from .common import SR, EngineResult, ca_cost, cost, default_snap_times, snapshots_at
from .ca import make_ca, run


def n_schedule(n: int, n_start: float, n_end: float) -> np.ndarray:
    """Exponential sweep of the step size N (samples per generation) over n samples."""
    return n_start * (n_end / n_start) ** (np.arange(n) / max(1, n - 1))


def series(levels: np.ndarray, readout: str, probe=None) -> np.ndarray:
    """Per-generation readout values (scan: returns the flat levels)."""
    G = levels.shape[1]
    if readout == "probe":
        py, px, ph, pw = probe or (G // 2 - 2, G // 2 - 2, 4, 4)
        return levels[:, py:py + ph, px:px + pw].reshape(len(levels), -1).mean(axis=1)
    if readout == "pop":
        return levels.reshape(len(levels), -1).mean(axis=1)
    return levels.reshape(len(levels), -1)


def render(dur: float, rule: dict, grid: int = 16, n_start: float = 4800, n_end: float = 8,
           readout: str = "probe") -> EngineResult:
    n = int(dur * SR)
    N = n_schedule(n, n_start, n_end)
    gpos = np.cumsum(1.0 / N) - 1.0 / N[0]           # generation position per sample
    k = np.floor(gpos).astype(np.int64)
    ngen = int(k[-1]) + 1
    ca = make_ca(rule, grid, grid)
    states, levels, cycle = run(ca, ngen)
    if readout == "scan":
        flat = levels.reshape(len(levels), -1)
        L = flat.shape[1]
        j = np.floor((gpos - k) * L).astype(np.int64)
        v = flat[k, j]
    else:
        v = series(levels, readout)[k]
    audio = np.stack([v, v], axis=1).astype(np.float64)

    # snapshots: at fixed times, generation index from the schedule
    times = default_snap_times(dur)
    snaps = []
    from .ca import colour_image
    for tt in times:
        kk = int(k[min(n - 1, int(tt * SR))])
        snaps.append((tt, colour_image(ca, states[kk]), None))

    info = {"engine": "E2", "rule": ca.label(), "grid": grid, "readout": readout,
            "N_start": n_start, "N_end": n_end, "generations": ngen,
            "ca_cycle": cycle}
    if cycle:
        info["f0_at_N"] = {str(int(x)): round(SR / (x * cycle["period"]), 3) for x in (4800, 1200, 300, 64, 16, 8)}
    gps_max = SR / min(n_start, n_end)
    parts = {"ca_step_at_fastest_N": ca_cost(grid * grid, gps_max), "readout": 6 if readout != "scan" else 12,
             "counter": 4}
    return EngineResult(audio, info, snaps, cost(parts), dc_block=True, grid_shape=(grid, grid))


def sweep_table(rules: list[tuple[str, dict, int]], ngen: int = 20000) -> list[dict]:
    """For each (name, rule spec, grid size): transient and period of the whole grid and of the
    probe/pop readout series, and the f0 they imply at several N. Pure CA facts (N-independent)."""
    out = []
    for name, spec, G in rules:
        ca = make_ca(spec, G, G)
        states, levels, cycle = run(ca, ngen)
        row = {"name": name, "rule": ca.label(), "grid": G, "grid_cycle": cycle}
        for ro in ("probe", "pop"):
            s = series(levels, ro)
            row[f"{ro}_period"] = series_period(s)
            row[f"{ro}_std"] = round(float(np.std(s[ngen // 2:])), 4)
        P = (row["probe_period"] or {}).get("period") or (cycle or {}).get("period")
        if P:
            row["f0_probe_hz_at_N"] = {str(N): round(SR / (N * P), 2) for N in (4800, 1200, 300, 64, 16, 8)}
            T = (row["probe_period"] or {}).get("start", (cycle or {}).get("start", 0))
            row["transient_s_at_N"] = {str(N): round(T * N / SR, 3) for N in (4800, 300, 16)}
        out.append(row)
    return out


def series_period(s: np.ndarray, max_p: int = 4096):
    """Smallest p such that the series is exactly periodic with p over its last half, and the first
    generation from which that holds. None if no p <= max_p fits."""
    s = np.round(np.asarray(s, dtype=np.float64), 9)
    n = len(s)
    tail = s[n // 2:]
    for p in range(1, min(max_p, len(tail) // 2)):
        if np.array_equal(tail[p:], tail[:-p]):
            eq = s[p:] == s[:-p]
            # first index from which s[t] == s[t+p] for all later t
            bad = np.flatnonzero(~eq)
            start = int(bad[-1] + 1) if bad.size else 0
            return {"start": start, "period": p}
    return None


def f0_track(y: np.ndarray, dur: float, n_start: float, n_end: float, period: int | None) -> list[dict]:
    """Per second of a sweep: N at the middle, the f0 the CA period predicts (sr / (N P)), the measured
    NSDF f0 (median of frames with clarity >= 0.8) and the median clarity."""
    from .metrics import nsdf_pitch
    pit = nsdf_pitch(y.mean(axis=1).astype(np.float64))
    out = []
    for s in range(int(dur)):
        fr = [(f, c) for st, f, c in pit if s * SR <= st < (s + 1) * SR]
        N = n_start * (n_end / n_start) ** ((s + 0.5) / dur)
        good = [f for f, c in fr if c >= 0.8]
        out.append({"t": s, "N": round(N, 1), "gens_per_s": round(SR / N, 1),
                    "f0_predicted": round(SR / (N * period), 2) if period else None,
                    "f0_measured": round(float(np.median(good)), 2) if good else None,
                    "clarity": round(float(np.median([c for _, c in fr])), 3) if fr else None})
    return out
