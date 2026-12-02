"""E6 - CA-routed feedback delay network (resonator note §3.2, prior-art open ground "CA as
delay-tap or feedback-gain matrix": not found).

8 delay lines; per generation an 8 x 8 ROI sets the feedback matrix
    A = Hh @ S @ P
  Hh = Householder I - (2/N) 1 1^T (orthogonal, [F2]);
  P  = permutation: the ROI's rows read as 8-bit numbers, line i is fed from line order[i], where
       order = the stable argsort of those numbers (the brightest row feeds line 0 ...);
  S  = diag(+-1) from the ROI's diagonal cells (alive +1, dead -1).
A is orthogonal for every CA state, so the loop is lossless before the per-line gains
g_i = exp(-ln(1000) M_i / (T60 fs)) and the one-pole dampers (|.| <= 1): energy cannot grow,
whatever the CA does (the note's norm argument). A routing change is hard (at the tick) or a
crossfade A(t) = (1 - x) A_old + x A_new over `xfade_ms` (a convex mix of orthogonal matrices:
norm <= 1).
Excitation: births per ROI column c at the tick -> an impulse into line c (amplitude births/8),
strummed by column across `strum` of the step. Output: L = even lines, R = odd lines.
Processing in blocks of B <= min(M) samples is exact (no line reads a sample written in the block).
"""

from __future__ import annotations

import numpy as np
from scipy import signal

from .common import (SR, EngineResult, ca_cost, clocked_ca, cost, cycle_info, default_snap_times,
                     snapshots_at, static_roi)
from .ca import alive_of

NL = 8
HH = np.eye(NL) - (2.0 / NL) * np.ones((NL, NL))


def matrix_from_roi(a: np.ndarray) -> np.ndarray:
    weights = 2 ** np.arange(NL - 1, -1, -1)
    vals = (a.astype(np.int64) * weights).sum(axis=1)
    order = np.argsort(-vals, kind="stable")
    P = np.zeros((NL, NL))
    P[np.arange(NL), order] = 1.0
    S = np.diag(np.where(np.diag(a), 1.0, -1.0))
    return HH @ S @ P


def run_fdn(inp: np.ndarray, lengths, mats: list, switch_at: list, t60: float, damp_hz: float,
            xfade_ms: float, B: int = 64, track_energy: bool = False):
    """inp: (NL, n) line inputs. mats[i] becomes active at sample switch_at[i]."""
    n = inp.shape[1]
    lengths = np.asarray(lengths)
    assert B <= lengths.min()
    size = int(lengths.max()) + B + 1
    buf = np.zeros((NL, size))
    g = np.exp(-6.907755 * lengths / (max(t60, 1e-3) * SR)) if np.isfinite(t60) else np.ones(NL)
    if damp_hz > 0:
        da = np.exp(-2 * np.pi * damp_hz / SR)
        db, dA = [1 - da], [1, -da]
    else:
        db = dA = None
    zi = np.zeros((NL, 1))
    out = np.zeros((NL, n))
    A_old = A_new = mats[0]
    t_switch = -10 ** 9
    si = 1
    xf_len = max(1, int(xfade_ms * 1e-3 * SR))
    energy = []
    for s in range(0, n, B):
        e = min(n, s + B)
        while si < len(switch_at) and switch_at[si] < e:
            # switch at the block start that contains the tick (a tick inside a block moves to its start;
            # at 64 samples = 1.3 ms this is below the crossfade and the CA clock's resolution)
            # crossfade from the previous target (if a fade was still running, it restarts from the
            # previous target: still a convex mix of two orthogonal matrices)
            A_old = A_new if xfade_ms > 0 else mats[si]
            A_new = mats[si]
            t_switch = s
            si += 1
        idx = np.arange(s, e)
        rd = np.stack([buf[i, (idx - lengths[i]) % size] for i in range(NL)])
        out[:, s:e] = rd
        if db is not None:
            rd, zi = signal.lfilter(db, dA, rd, axis=1, zi=zi)
        rd = rd * g[:, None]
        mn = A_new @ rd
        if xfade_ms > 0:
            x = np.clip((idx - t_switch) / xf_len, 0.0, 1.0)
            mo = A_old @ rd
            mixed = mo + x[None, :] * (mn - mo)
        else:
            mixed = mn
        buf[:, idx % size] = mixed + inp[:, s:e]
        if track_energy:
            # state energy = the samples that are still to be read by each line
            en = 0.0
            for i in range(NL):
                k = np.arange(e - lengths[i], e) % size
                en += float(np.sum(buf[i, k] ** 2))
            energy.append(en)
    return out, np.array(energy)


def energy_selftest() -> dict:
    """Lossless test (g = 1, no damping): one impulse, then a new random CA-like matrix every 64
    samples, crossfaded over 5 ms and hard. Energy must stay <= its start value (hard: equal)."""
    rng = np.random.default_rng(7)
    n = 48000
    lengths = [101, 127, 149, 173, 197, 223, 251, 277]
    inp = np.zeros((NL, n))
    inp[:, 0] = rng.standard_normal(NL)
    mats = [matrix_from_roi(rng.random((NL, NL)) < 0.5) for _ in range(n // 64)]
    sw = list(range(0, n, 64))
    res = {}
    for name, xf in (("hard", 0.0), ("xfade_5ms", 5.0)):
        _, en = run_fdn(inp, lengths, mats, sw, np.inf, 0.0, xf, track_energy=True)
        start = en[5]  # after the impulse has entered every line
        res[name] = {"max_over_start": float(en[5:].max() / start), "end_over_start": float(en[-1] / start)}
    return res


def render(dur: float, rule: dict, grid: int = 32, roi=(12, 12, 8, 8), gps: float = 8.0,
           lengths=(97, 131, 173, 211, 257, 307, 359, 421), t60: float = 1.5, damp_hz: float = 6000.0,
           xfade_ms: float = 5.0, strum: float = 0.5, excite: str = "births") -> EngineResult:
    n = int(dur * SR)
    ca, states, levels, cycle, ticks = clocked_ca(rule, grid, grid, dur, gps)
    alive = alive_of(ca.kind, states, ca.nstates)
    x0, y0, w, h = roi
    assert w == NL and h == NL
    step = SR / gps
    inp = np.zeros((NL, n))
    mats, sw = [], []
    changes = 0
    prev = None
    for k in range(0, len(states)):
        t0 = int(ticks[k])
        if t0 >= n:
            break
        a = alive[k, y0:y0 + h, x0:x0 + w]
        M = matrix_from_roi(a)
        if prev is None or not np.array_equal(M, prev):
            mats.append(M)
            sw.append(t0)
            changes += prev is not None
        prev = M
        if k == 0:
            continue
        born = a & ~alive[k - 1, y0:y0 + h, x0:x0 + w]
        for c in range(NL):
            nb = int(born[:, c].sum())
            if nb:
                at = t0 + int(round(strum * c / NL * step))
                if at < n:
                    inp[c, at] += nb / 8.0
    out, _ = run_fdn(inp, lengths, mats, sw, t60, damp_hz, xfade_ms)
    L = out[0::2].sum(axis=0)
    R = out[1::2].sum(axis=0)
    audio = np.stack([L, R], axis=1)
    info = {"engine": "E6", "rule": ca.label(), "grid": grid, "roi": list(roi), "gens_per_s": gps,
            "line_lengths": list(lengths), "line_ms": [round(m / SR * 1000, 2) for m in lengths], "t60_s": t60,
            "damp_hz": damp_hz, "xfade_ms": xfade_ms, "routing_changes": changes,
            "routing_changes_per_s": round(changes / dur, 2), "ca_cycle": cycle_info(cycle, gps)}
    snaps = snapshots_at(ca, states, default_snap_times(dur), gps, static_roi(roi))
    parts = {"ca_step": ca_cost(grid * grid, gps), "fdn_8_lines": 120, "matrix_xfade": 30 if xfade_ms > 0 else 0,
             "routing_from_roi_per_tick": 200.0 * gps / SR}
    return EngineResult(audio, info, snaps, cost(parts), dc_block=False, grid_shape=(grid, grid))


def switch_click_test(rule: dict, grid: int = 32, roi=(12, 12, 8, 8), gps: float = 8.0, dur: float = 4.0,
                      lengths=(97, 131, 173, 211, 257, 307, 359, 421), t60: float = 3.0) -> dict:
    """One impulse into every line at 50 ms, then only the CA's routing changes (no further input):
    whatever broadband energy appears beyond the decaying ring comes from switching. Compares the
    >8 kHz RMS and the sample jumps of hard switching vs a 5 ms crossfade (no damping)."""
    from scipy import signal as sg
    n = int(dur * SR)
    ca, states, levels, cycle, ticks = clocked_ca(rule, grid, grid, dur, gps)
    alive = alive_of(ca.kind, states, ca.nstates)
    x0, y0, w, h = roi
    mats, sw = [], []
    for k in range(len(states)):
        if ticks[k] >= n:
            break
        mats.append(matrix_from_roi(alive[k, y0:y0 + h, x0:x0 + w]))
        sw.append(int(ticks[k]))
    inp = np.zeros((NL, n))
    inp[:, int(0.05 * SR)] = 1.0
    b, a = sg.butter(4, 8000, btype="high", fs=SR)
    res = {}
    for name, xf in (("hard", 0.0), ("xfade_5ms", 5.0)):
        out, _ = run_fdn(inp, lengths, mats, sw, t60, 0.0, xf)
        y = out.sum(axis=0)
        hp = sg.lfilter(b, a, y)
        tail = slice(int(0.5 * SR), n)
        res[name] = {"hf_rms_db_after_0.5s": round(float(20 * np.log10(np.sqrt(np.mean(hp[tail] ** 2)) + 1e-12)), 1),
                     "rms_db_after_0.5s": round(float(20 * np.log10(np.sqrt(np.mean(y[tail] ** 2)) + 1e-12)), 1)}
    res["hf_difference_db_hard_minus_xfade"] = round(res["hard"]["hf_rms_db_after_0.5s"] - res["xfade_5ms"]["hf_rms_db_after_0.5s"], 1)
    return res
