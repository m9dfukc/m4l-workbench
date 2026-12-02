"""Extras (not in the brief's list; labelled X1, X2 in the report).

X1 - orbit pickup (wave terrain on the grid). The prior-art note's open ground #1: "a 2-D grid read
     at audio rate through a movable pickup ... was not found anywhere"; the resonator note §5 "wave
     terrain": bilinear read of the grid along an elliptic orbit, pitch = orbit speed, timbre =
     radius/centre. Here: levels in [-1, 1], torus-wrapped bilinear interpolation, the generations
     crossfaded over `xfade_ms`, the orbit centre drifting slowly (a scripted "hand").
        x(t) = cx(t) + rx cos(2 pi f t),  y(t) = cy(t) + ry sin(2 pi f t)

X2 - scanned ring driven by an ROI row (Verplank/Mathews/Shaw scanned synthesis, resonator note §4.2,
     s4b): M masses on a circular string, updated every `hop` samples (semi-implicit Euler)
        v += tn (x[i-1] + x[i+1] - 2 x) - c x - d v + kf (target - x);  x += v
     target = the ROI row (k mod H) of the current generation (+-1). Stable while
     4 tn + c + kf < 4. Scanned at f Hz with linear interpolation around the ring and between hops.
"""

from __future__ import annotations

import numpy as np

from .common import SR, EngineResult, ca_cost, clocked_ca, cost, cycle_info, default_snap_times, midi_hz, snapshots_at, static_roi


def render_orbit(dur: float, rule: dict, grid: int = 32, gps: float = 8.0, note: float = 45.0,
                 rx: float = 6.0, ry: float = 4.0, drift_hz=(0.05, 0.07), xfade_ms: float = 10.0) -> EngineResult:
    n = int(dur * SR)
    ca, states, levels, cycle, ticks = clocked_ca(rule, grid, grid, dur, gps)
    t = np.arange(n) / SR
    f = midi_hz(note)
    cx = grid / 2 + grid / 4 * np.cos(2 * np.pi * drift_hz[0] * t)
    cy = grid / 2 + grid / 4 * np.sin(2 * np.pi * drift_hz[1] * t)
    px = cx + rx * np.cos(2 * np.pi * f * t)
    py = cy + ry * np.sin(2 * np.pi * f * t)
    k = np.minimum((t * gps).astype(np.int64), len(levels) - 1)
    kp = np.maximum(k - 1, 0)
    flat = levels.reshape(len(levels), -1)

    def bil(kk):
        x0 = np.floor(px).astype(np.int64)
        y0 = np.floor(py).astype(np.int64)
        fx, fy = px - x0, py - y0
        x0 %= grid
        y0 %= grid
        x1, y1 = (x0 + 1) % grid, (y0 + 1) % grid
        v00 = flat[kk, y0 * grid + x0]
        v01 = flat[kk, y0 * grid + x1]
        v10 = flat[kk, y1 * grid + x0]
        v11 = flat[kk, y1 * grid + x1]
        return (1 - fy) * ((1 - fx) * v00 + fx * v01) + fy * ((1 - fx) * v10 + fx * v11)

    xf = np.clip((t * gps - k) / gps / (xfade_ms * 1e-3), 0, 1) if xfade_ms > 0 else np.ones(n)
    v = xf * bil(k) + (1 - xf) * bil(kp)
    # stereo: right channel reads the orbit a quarter turn later (phase offset of the pickup)
    lag = int(round(SR / f / 4))
    vr = np.concatenate([v[lag:], v[-lag:]])
    audio = np.stack([v, vr], axis=1)
    info = {"engine": "X1", "rule": ca.label(), "grid": grid, "gens_per_s": gps,
            "orbit_hz": round(f, 3), "rx": rx, "ry": ry, "xfade_ms": xfade_ms, "ca_cycle": cycle_info(cycle, gps)}
    snaps = []
    for tt in default_snap_times(dur):
        i = int(tt * SR)
        roi = (int(cx[i] - rx), int(cy[i] - ry), int(2 * rx), int(2 * ry))
        kk = min(len(states) - 1, int(tt * gps))
        from .ca import colour_image
        snaps.append((tt, colour_image(ca, states[kk]), roi))
    parts = {"ca_step": ca_cost(grid * grid, gps), "orbit_sin_cos": 40, "bilinear_x2_xfade": 2 * 16 + 4}
    return EngineResult(audio, info, snaps, cost(parts), dc_block=True, grid_shape=(grid, grid))


def render_scanned(dur: float, rule: dict, grid: int = 32, roi=(0, 8, 32, 16), gps: float = 8.0,
                   note: float = 45.0, hop: int = 64, tn: float = 0.08, c: float = 0.01, d: float = 0.03,
                   kf: float = 0.02) -> EngineResult:
    n = int(dur * SR)
    ca, states, levels, cycle, ticks = clocked_ca(rule, grid, grid, dur, gps)
    x0, y0, w, h = roi
    M = w
    nh = n // hop + 2
    xs = np.zeros((nh, M))
    x = np.zeros(M)
    v = np.zeros(M)
    for i in range(nh):
        k = min(len(levels) - 1, int(i * hop * gps / SR))
        target = levels[k, y0 + (k % h), x0:x0 + w]
        v += tn * (np.roll(x, 1) + np.roll(x, -1) - 2 * x) - c * x - d * v + kf * (target - x)
        x = x + v
        xs[i] = x
    f = midi_hz(note)
    t = np.arange(n)
    ph = (t * f / SR) % 1.0
    pos = ph * M
    j0 = np.floor(pos).astype(np.int64) % M
    j1 = (j0 + 1) % M
    fr = pos - np.floor(pos)
    hi = t // hop
    hf = (t % hop) / hop
    a = (1 - hf) * xs[hi, j0] + hf * xs[hi + 1, j0]
    b = (1 - hf) * xs[hi, j1] + hf * xs[hi + 1, j1]
    out = (1 - fr) * a + fr * b
    lag = int(round(SR / f / 3))
    audio = np.stack([out, np.concatenate([out[lag:], out[-lag:]])], axis=1)
    info = {"engine": "X2", "rule": ca.label(), "grid": grid, "roi": list(roi), "gens_per_s": gps, "masses": M,
            "hop": hop, "tn": tn, "c": c, "d": d, "kf": kf, "stability_sum": 4 * tn + c + kf,
            "scan_hz": round(f, 3), "ca_cycle": cycle_info(cycle, gps)}
    snaps = snapshots_at(ca, states, default_snap_times(dur), gps, static_roi(roi))
    parts = {"ca_step": ca_cost(grid * grid, gps), "ring_update": 12.0 * M / hop, "scan_read": 14}
    return EngineResult(audio, info, snaps, cost(parts), dc_block=True, grid_shape=(grid, grid))
