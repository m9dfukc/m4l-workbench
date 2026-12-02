"""Shared helpers for the engine prototypes: clocks, ROI (static and scripted gestures), events,
resonators, snapshots, the output stage.

Conventions: sample rate SR = 48 kHz; audio arrays are float64 (n, channels); a ROI is
(x0, y0, w, h) in cells, x = column, y = row, origin top-left as on the face.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from scipy import signal

from .ca import colour_image, make_ca, run

SR = 48000


@dataclass
class EngineResult:
    audio: np.ndarray                      # (n, ch) raw engine output, before the output stage
    info: dict                             # settings and engine facts for metrics.json
    snapshots: list                        # [(t_s, rgb image, roi or None)]
    cost: dict                             # ops/sample estimate for a gen~ version, with breakdown
    dc_block: bool = True
    roi_track: dict | None = None          # gesture renders: {"t": seconds, "x","y","w","h": arrays}
    roi_changes: np.ndarray | None = None  # sample indices where the ROI changed (gestures)
    segments: list = field(default_factory=list)  # [(name, t0, t1)]
    grid_shape: tuple | None = None


# ---- ROI ---------------------------------------------------------------------------------------

def static_roi(roi):
    return lambda t: roi


GESTURE_SEGMENTS = [("drag", 0.0, 5.0), ("width", 5.0, 10.0), ("height", 10.0, 15.0), ("jumps", 15.0, 20.0)]


def gesture_roi(G: int = 64, M: int = 32):
    """The scripted ROI gesture asked for by the user (2026-12-01), on a G x G grid, ROI up to M:

    0-5 s   drag: an M x M window dragged diagonally from the top-left to the bottom-right corner;
    5-10 s  width: top-left corner fixed at the centre position, width M -> 4, height M;
    10-15 s height: width M, height M -> 4;
    15-20 s jumps: four rectangles of different aspect ratio, 1.25 s each.
    Positions and sizes are whole cells (a mouse drag moves in cell steps)."""
    c = (G - M) // 2
    jumps = [(c, c, M, M), (G // 8, G - G // 8 - 6, (3 * G) // 4, 6), (G - G // 8 - 6, G // 8, 6, (3 * G) // 4),
             (G // 16, G // 16, G // 5, G // 5)]

    def roi(t: float):
        if t < 5.0:
            p = t / 5.0
            x = int(round(p * (G - M)))
            return (x, x, M, M)
        if t < 10.0:
            p = (t - 5.0) / 5.0
            return (c, c, int(round(M + p * (4 - M))), M)
        if t < 15.0:
            p = (t - 10.0) / 5.0
            return (c, c, M, int(round(M + p * (4 - M))))
        k = min(3, int((t - 15.0) / 1.25))
        return jumps[k]

    return roi


def roi_per_sample(roi_fn, n: int, step: int = 48):
    """Evaluate roi_fn on a grid of `step` samples (1 ms) and hold: arrays x, y, w, h of length n."""
    ts = np.arange(0, n, step)
    vals = np.array([roi_fn(t / SR) for t in ts], dtype=np.int64)
    rep = np.repeat(vals, step, axis=0)[:n]
    return rep[:, 0], rep[:, 1], rep[:, 2], rep[:, 3]


def roi_track_and_changes(x, y, w, h):
    ch = np.flatnonzero((np.diff(x) != 0) | (np.diff(y) != 0) | (np.diff(w) != 0) | (np.diff(h) != 0)) + 1
    dec = slice(None, None, 480)  # 10 ms resolution is enough for the plot
    track = {"t": (np.arange(len(x))[dec] / SR), "x": x[dec], "y": y[dec], "w": w[dec], "h": h[dec]}
    return track, ch


# ---- CA on a generation clock ------------------------------------------------------------------

def clocked_ca(spec: dict, cols: int, rows: int, dur: float, gps: float):
    """Run a CA for a render of `dur` seconds at `gps` generations per second. Returns
    (ca, states, levels, cycle, ticks) where ticks[k] = first sample of generation k."""
    ngen = int(np.ceil(dur * gps)) + 1
    ca = make_ca(spec, cols, rows)
    states, levels, cycle = run(ca, ngen)
    ticks = np.round(np.arange(ngen + 1) * SR / gps).astype(np.int64)
    return ca, states, levels, cycle, ticks


def cycle_info(cycle, gps: float | None):
    if cycle is None:
        return None
    d = dict(cycle)
    if gps:
        d["start_s"] = round(cycle["start"] / gps, 3)
        d["period_s"] = round(cycle["period"] / gps, 5)
    return d


def neighbour_count(alive: np.ndarray) -> np.ndarray:
    """Moore neighbour count with zero padding (the velocity source)."""
    a = np.pad(alive.astype(np.int16), 1)
    s = np.zeros(alive.shape, dtype=np.int16)
    for dy in (0, 1, 2):
        for dx in (0, 1, 2):
            if dy != 1 or dx != 1:
                s += a[dy:dy + alive.shape[0], dx:dx + alive.shape[1]]
    return s


def snapshots_at(ca, states, times, gps, roi_fn):
    out = []
    for t in times:
        k = min(len(states) - 1, int(t * gps))
        out.append((t, colour_image(ca, states[k]), roi_fn(t) if roi_fn else None))
    return out


def default_snap_times(dur: float, n: int = 6, gesture: bool = False):
    if gesture:
        return [1.0, 4.0, 7.5, 12.5, 15.6, 18.4]
    return list(np.round(np.linspace(0.05 * dur, 0.95 * dur, n), 2))


# ---- DSP building blocks -----------------------------------------------------------------------

def rotor_bank(inputs: np.ndarray, freqs: np.ndarray, t60s: np.ndarray) -> np.ndarray:
    """Bank of complex one-pole ("rotor") resonators, s1c in the resonator note §1:
        z[n] = r e^{iw} z[n-1] + in[n];  out = Im z[n]
    (= nx = ca*x - sa*y + in, ny = sa*x + ca*y; out ny), r = exp(-ln(1000) / (T60 fs)).
    inputs: (modes, n). Returns the sum over modes, shape (n,). Modes at or above 0.45 fs are dropped
    (as Rings drops modes at 0.49 fs)."""
    out = np.zeros(inputs.shape[1])
    for k in range(inputs.shape[0]):
        f = freqs[k]
        if f >= 0.45 * SR or not np.any(inputs[k]):
            continue
        r = np.exp(-6.907755 / (max(t60s[k], 1e-3) * SR))
        p = r * np.exp(1j * 2 * np.pi * f / SR)
        out += signal.lfilter([1.0], [1.0, -p], inputs[k].astype(complex)).imag
    return out


def pan_gains(p: np.ndarray):
    """Equal-power pan, p in 0..1 (0 = left)."""
    return np.cos(p * np.pi / 2), np.sin(p * np.pi / 2)


def one_pole_smooth(x: np.ndarray, ms: float, axis: int = -1) -> np.ndarray:
    if ms <= 0:
        return x
    a = np.exp(-1.0 / (ms * 1e-3 * SR))
    first = np.take(x, [0], axis=axis)
    y, _ = signal.lfilter([1 - a], [1, -a], x, axis=axis, zi=first * a)
    return y


def dc_block(x: np.ndarray, hz: float = 10.0) -> np.ndarray:
    """One-pole DC blocker y = x - x1 + R y1, as the web PoC's 20 Hz HPF (here 10 Hz)."""
    R = np.exp(-2 * np.pi * hz / SR)
    return signal.lfilter([1, -1], [1, -R], x, axis=0)


def output_stage(x: np.ndarray, do_dc: bool, target_dbfs: float = -6.0):
    """DC blocker (optional) -> render gain to a -6 dBFS peak -> safety stage as .claude/rules/gen.md
    (fixnan -> fixdenorm -> clip(-1, 1)). Returns (y float32, facts)."""
    facts = {}
    x = np.nan_to_num(x, nan=0.0, posinf=0.0, neginf=0.0)
    facts["engine_peak_dbfs"] = float(20 * np.log10(max(np.max(np.abs(x)), 1e-12)))
    facts["engine_dc"] = [float(v) for v in np.mean(x, axis=0)]
    if do_dc:
        x = dc_block(x)
    peak = float(np.max(np.abs(x)))
    gain = (10 ** (target_dbfs / 20)) / peak if peak > 0 else 1.0
    facts["render_gain_db"] = float(20 * np.log10(gain)) if peak > 0 else 0.0
    y = x * gain
    y = np.nan_to_num(y, nan=0.0, posinf=0.0, neginf=0.0)
    y[np.abs(y) < 1e-30] = 0.0
    y = np.clip(y, -1.0, 1.0)
    return y.astype(np.float32), facts


# ---- cost model (operations per sample in a gen~ version) -------------------------------------
# Figures from source-analysis.md §5.2 (about 20 ops per cell and generation) and the resonator
# note (§1-§5: rotor 4 mul + 2 add, about 14 with Data traffic; KS about 15; FDN 8 lines about 120;
# additive about 3 per partial plus 2 transcendentals; raw scan 20-30). Counts, not measurements;
# gen~'s own overhead is unknown (x1-3 [hypothesis]).

def ca_cost(cells: int, gps: float) -> float:
    return 20.0 * cells * gps / SR


def cost(parts: dict) -> dict:
    parts = {k: round(float(v), 2) for k, v in parts.items()}
    return {"ops_per_sample": round(sum(parts.values()), 1), "parts": parts}


# ---- scales ------------------------------------------------------------------------------------

PENT_MINOR = [0, 3, 5, 7, 10]


def scale_freq(degree: np.ndarray | int, base: float, steps=PENT_MINOR) -> np.ndarray:
    d = np.asarray(degree)
    octv, idx = np.divmod(d, len(steps))
    semis = octv * 12 + np.asarray(steps)[idx]
    return base * 2.0 ** (semis / 12.0)


def midi_hz(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)
