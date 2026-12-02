"""E4 - strings: (a) Karplus-Strong plucked by an ROI row, (b) LASy-style rings the CA rewrites.

(a) "ks": the CA steps once per trigger (gps). At trigger k the ROI row (k mod H) of the new
    generation, mapped to +-1, excites the string (resonator note §3.1, s3a):
      excite "burst": the W cells one per sample (a W-sample burst);
      excite "table": the row stretched over one loop period (the row is the initial wavetable).
    Loop: y[n] = x[n] + g * mix(d, avg(d), bright), d = y delayed by D (linear fractional read),
    avg = two-point average (Karplus-Strong), g = exp(-ln(1000) / (f0 T60)) per pass ([K1], s3a).
    Two strings alternate per trigger, panned 30 % / 70 %. Pitch: fixed, or "pent": the row's live
    count picks a minor-pentatonic degree. Pitch changes keep the delay line (the tail is retuned,
    as one gen~ delay line would be): implemented per segment with lfiltic from past outputs.

(b) "lasy": a 1-D ring of D cells IS the delay line (Chareyron's LASy, [C1]); every pass (D samples)
    the ring takes one generation of the user's rule along the ring:
      next = cur ? (sum >= survival || ref) : !ref, sum over `radius` cells each side, ref = the cell
      `ref_off` places away (-1 = left neighbour: the rule's direction, along the ring).
    "raw": the ring read one cell per sample (+-1) through a two-point average (the KS averager);
    "inject": a lossy KS loop of length D whose input is the CA's changes (+1 birth, -1 death at the
    cell's position in the pass): the automaton keeps exciting the string it lives in.
"""

from __future__ import annotations

import numpy as np
from scipy import signal

from .common import (SR, EngineResult, ca_cost, clocked_ca, cost, cycle_info, default_snap_times,
                     scale_freq, snapshots_at, static_roi)
from .ca import alive_of


def ks_coeffs(f0: float, t60: float, bright: float):
    """Denominator of the KS loop as an all-pole filter: y[n] - sum c_m y[n-m] = x[n]."""
    total = SR / f0 - 0.5 * bright             # the averager adds half a sample of delay
    Di = int(np.floor(total))
    fr = total - Di
    g = np.exp(-6.907755 / (f0 * max(t60, 0.01)))
    # d(z) = (1-fr) z^-Di + fr z^-(Di+1);  loop = g * ((1-b) d + b * 0.5 (1 + z^-1) d)
    c = np.zeros(Di + 3)
    c[Di] += g * ((1 - bright) * (1 - fr) + bright * 0.5 * (1 - fr))
    c[Di + 1] += g * ((1 - bright) * fr + bright * 0.5 * (fr + (1 - fr)))
    c[Di + 2] += g * bright * 0.5 * fr
    a = np.concatenate([[1.0], -c[1:]])
    return a


def string_segments(x: np.ndarray, seg_starts: list[int], f0s: list[float], t60: float, bright: float):
    """Run one string over x with the pitch changing at seg_starts (state kept across changes)."""
    n = len(x)
    y = np.zeros(n)
    bounds = list(seg_starts) + [n]
    for s, e, f0 in zip(bounds[:-1], bounds[1:], f0s):
        if e <= s:
            continue
        a = ks_coeffs(f0, t60, bright)
        m = len(a) - 1
        past = y[max(0, s - m):s][::-1]
        zi = signal.lfiltic([1.0], a, past) if past.size else np.zeros(m)
        y[s:e], _ = signal.lfilter([1.0], a, x[s:e], zi=zi)
    return y


def render_ks(dur: float, rule: dict, grid: int = 32, roi=(0, 8, 32, 16), gps: float = 4.0,
              excite: str = "table", pitch: str = "pent", f0: float = 110.0, t60: float = 1.5,
              bright: float = 0.7) -> EngineResult:
    n = int(dur * SR)
    ca, states, levels, cycle, ticks = clocked_ca(rule, grid, grid, dur, gps)
    x0, y0, w, h = roi
    xs = [np.zeros(n), np.zeros(n)]
    seg = [[0], [0]]
    f0s = [[f0], [f0]]
    notes = []
    for k in range(1, len(states)):
        t0 = int(ticks[k])
        if t0 >= n:
            break
        row = levels[k, y0 + (k % h), x0:x0 + w]
        live = int(np.sum(row > 0))
        fk = float(scale_freq(live % 15, f0)) if pitch == "pent" else f0
        notes.append(round(fk, 2))
        s = k % 2
        if excite == "burst":
            exc = row
        else:
            D = int(round(SR / fk))
            exc = row[np.minimum((np.arange(D) * w) // D, w - 1)]
        e = min(n, t0 + len(exc))
        xs[s][t0:e] += exc[:e - t0] * 0.5
        seg[s].append(t0)
        f0s[s].append(fk)
    ys = [string_segments(xs[i], seg[i], f0s[i], t60, bright) for i in range(2)]
    L = 0.84 * ys[0] + 0.55 * ys[1]
    R = 0.55 * ys[0] + 0.84 * ys[1]
    audio = np.stack([L, R], axis=1)
    info = {"engine": "E4a", "rule": ca.label(), "grid": grid, "roi": list(roi), "gens_per_s": gps,
            "excite": excite, "pitch": pitch, "f0_base": f0, "t60_s": t60, "bright": bright,
            "notes_hz_first16": notes[:16], "ca_cycle": cycle_info(cycle, gps)}
    snaps = snapshots_at(ca, states, default_snap_times(dur), gps, static_roi(roi))
    parts = {"ca_step": ca_cost(grid * grid, gps), "strings_x2": 2 * 15, "excite_read": 6}
    return EngineResult(audio, info, snaps, cost(parts), dc_block=True, grid_shape=(grid, grid))


# ---- (b) LASy ring ----------------------------------------------------------------------------

def ring_step(c: np.ndarray, radius: int, survival: int, ref_off: int) -> np.ndarray:
    s = np.zeros(c.shape, dtype=np.int16)
    for d in range(1, radius + 1):
        s += np.roll(c, d) + np.roll(c, -d)
    ref = np.roll(c, -ref_off)                 # ref_off = -1: c[i-1], the left neighbour
    return np.where(c == 1, (s >= survival) | (ref == 1), ref == 0).astype(np.uint8)


def ring_seed(D: int, dist: int) -> np.ndarray:
    return np.where(np.arange(D) % dist == 0, 0, 1).astype(np.uint8)


def render_lasy(dur: float, f0: float = 110.0, radius: int = 2, survival: int = 3, ref_off: int = -1,
                dist: int = 7, variant: str = "raw", t60: float = 0.8, bright: float = 0.6,
                passes_per_gen: int = 1) -> EngineResult:
    n = int(dur * SR)
    D = int(round(SR / f0))
    npass = n // D + 2
    ngen = npass // passes_per_gen + 2
    c = ring_seed(D, dist)
    gens = np.empty((ngen, D), dtype=np.uint8)
    seen = {}
    cycle = None
    for g in range(ngen):
        gens[g] = c
        key = c.tobytes()
        if cycle is None and key in seen:
            cycle = {"start": seen[key], "period": g - seen[key]}
        seen.setdefault(key, g)
        c = ring_step(c, radius, survival, ref_off)
    passes = np.arange(npass) // passes_per_gen
    seq = gens[passes].reshape(-1)[:n].astype(np.float64)
    if variant == "raw":
        v = 2 * seq - 1
        v = 0.5 * (v + np.concatenate([[v[0]], v[:-1]]))
    else:
        chg = np.zeros_like(gens, dtype=np.float64)
        chg[1:] = gens[1:].astype(np.float64) - gens[:-1]
        x = chg[passes].reshape(-1)[:n] * 0.25
        v = string_segments(x, [0], [f0], t60, bright)
    audio = np.stack([v, v], axis=1)
    gens_per_s = SR / (D * passes_per_gen)
    info = {"engine": "E4b", "variant": variant, "ring_cells": D, "f0_hz": round(SR / D, 3), "radius": radius,
            "survival": survival, "ref_off": ref_off, "seed_dist": dist, "passes_per_gen": passes_per_gen,
            "gens_per_s": round(gens_per_s, 3), "ca_cycle": cycle_info(cycle, gens_per_s),
            "live_fraction_late": round(float(gens[-50:].mean()), 3),
            "flips_per_gen_late": round(float(np.mean(np.sum(gens[-50:] != gens[-51:-1], axis=1))), 2)}
    # snapshots: a space-time picture of the ring (generations as rows) instead of a 2-D grid
    snaps = []
    for t in default_snap_times(dur):
        g = min(ngen - 1, int(t * gens_per_s))
        block = gens[max(0, g - 63):g + 1]
        img = np.repeat((1.0 - block)[:, :, None], 3, axis=2)
        img[..., 2] = 1.0                      # alive = pure blue, dead = white
        snaps.append((t, img, None))
    parts = {"ring_rule_per_cell": (2 * radius + 6) * 1.0 / passes_per_gen,
             "read_and_average": 6, "ks_loop": 15 if variant == "inject" else 0}
    return EngineResult(audio, info, snaps, cost(parts), dc_block=True, grid_shape=None)
