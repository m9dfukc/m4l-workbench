"""Round-2 engine models (prototypes-round2.md). They take a precomputed alive stack (generations x
rows x cols, bool) so that the same CA run can feed several engines (Weaver, slots), and a ROI per
generation tick or per sample. Round-1 modules are imported read-only; nothing here changes them.

  strikes()        births in the ROI -> strike events, with the R3 selections (all, deterministic
                   density, hard cap by lowest neighbour count or by an even stride, frontier only)
  struck_audio()   strike events -> stereo rotor bank (E3's resonator), static or retuned per segment
  pickup()         E1 tuned: ROI raster read at a pitch, linear, generation crossfade (swap model)
  orbit()          X1 with the orbit inscribed in the ROI rectangle (centre and radii from the ROI)
  lpg_env()        an LPG-like envelope opened by strikes (Weaver "Hybrid")
  gate()           causal gate laws for R4 (absolute, EMA-relative, EMA-relative with floor, quantile tracker)
  lasy2d()         R6: a 1-D ring of the user's rule as the delay loop, re-injected from a ROI row
"""

from __future__ import annotations

import numpy as np
from scipy import signal

from .common import SR, midi_hz, neighbour_count, one_pole_smooth, pan_gains, scale_freq
from .ca2 import frontier

# ---- hashing (deterministic thinning) ----------------------------------------------------------


def chash(r, c, k) -> np.ndarray:
    """Integer hash of (row, col, generation) -> [0, 1). Plain uint32 arithmetic (gen~-portable)."""
    r = np.asarray(r, dtype=np.uint64)
    c = np.asarray(c, dtype=np.uint64)
    k = np.uint64(int(k) & 0xFFFFFFFF)
    m = np.uint64(0xFFFFFFFF)
    h = ((r * np.uint64(73856093)) ^ (c * np.uint64(19349663)) ^ (k * np.uint64(83492791))) & m
    h ^= h >> np.uint64(13)
    h = (h * np.uint64(0x5BD1E995)) & m
    h ^= h >> np.uint64(15)
    return (h & np.uint64(0xFFFFFF)).astype(np.float64) / float(1 << 24)


# ---- Struck --------------------------------------------------------------------------------------


def strikes(alive: np.ndarray, ticks: np.ndarray, n: int, rois: list, select: str = "all", dens: float = 0.4,
            cap: int = 8, how: str = "lownb", strum: float = 0.9, row_map: str = "grid", rows_per_degree: int = 2,
            normalise: str = "sqrt", k_range=None) -> dict:
    """Strike events. rois[k] = (x0, y0, w, h) at generation tick k. Returns arrays t (sample), mode,
    pan (0..1), amp, gen, and per-tick counts (births, strikes)."""
    G = alive.shape[1]
    step = (ticks[1] - ticks[0]) if len(ticks) > 1 else SR
    T, M, P, A, K, V = [], [], [], [], [], []
    births_tick, strikes_tick, ktick = [], [], []
    ks = range(1, len(alive)) if k_range is None else k_range
    for k in ks:
        t0 = int(ticks[k])
        if t0 >= n:
            break
        x0, y0, w, h = rois[k]
        a1 = alive[k, y0:y0 + h, x0:x0 + w]
        a0 = alive[k - 1, y0:y0 + h, x0:x0 + w]
        born = a1 & ~a0
        nb_all = born.sum()
        if select == "frontier":
            born = born & frontier(alive[k])[y0:y0 + h, x0:x0 + w]
        rr, cc = np.nonzero(born)
        nb = neighbour_count(alive[k])[y0:y0 + h, x0:x0 + w][rr, cc] if rr.size else np.zeros(0)
        if rr.size and select == "dens":
            keep = chash(y0 + rr, x0 + cc, k) < dens
            rr, cc, nb = rr[keep], cc[keep], nb[keep]
        if rr.size > cap and select == "cap":
            if how == "lownb":
                order = np.lexsort((chash(y0 + rr, x0 + cc, k), nb))
                idx = np.sort(order[:cap])
            else:  # "stride": evenly spaced through the raster-ordered list of births
                idx = np.floor((np.arange(cap) + 0.5) * rr.size / cap).astype(np.int64)
            rr, cc, nb = rr[idx], cc[idx], nb[idx]
        births_tick.append(int(nb_all))
        strikes_tick.append(int(rr.size))
        ktick.append(k)
        if rr.size == 0:
            continue
        if normalise == "sqrt":
            norm = 1.0 / np.sqrt(w * h) if select != "cap" else 1.0 / np.sqrt(cap)
        else:
            norm = 1.0
        amp = norm * np.maximum(nb, 1) / 8.0
        mode = ((G - 1 - (y0 + rr)) // rows_per_degree) if row_map == "grid" else (h - 1 - rr)
        at = (t0 + np.round(strum * (cc / max(1, w)) * step)).astype(np.int64)
        ok = at < n
        T.append(at[ok]); M.append(mode[ok]); P.append((cc / max(1, w - 1))[ok]); A.append(amp[ok])
        K.append(np.full(int(ok.sum()), k)); V.append((np.maximum(nb, 1) / 8.0)[ok])
    cat = (lambda L, dt: np.concatenate(L) if L else np.zeros(0, dtype=dt))
    return {"t": cat(T, np.int64), "mode": cat(M, np.int64), "pan": cat(P, float), "amp": cat(A, float),
            "gen": cat(K, np.int64), "vel": cat(V, float), "births_tick": np.array(births_tick), "strikes_tick": np.array(strikes_tick),
            "k_tick": np.array(ktick)}


def mode_freqs(nmodes: int, base: float, tune: str = "pent") -> np.ndarray:
    m = np.arange(nmodes)
    if tune == "pent":
        return scale_freq(m, base)
    if tune == "harm":
        return base * (m + 1)
    raise ValueError(tune)


def _rotor(x: np.ndarray, f: float, t60: float, zi=None):
    r = np.exp(-6.907755 / (max(t60, 1e-3) * SR))
    p = r * np.exp(1j * 2 * np.pi * f / SR)
    y, zf = signal.lfilter([1.0], [1.0, -p], x.astype(complex), zi=zi if zi is not None else np.zeros(1, complex))
    return y, p


def struck_audio(ev: dict, n: int, nmodes: int, base: float = 110.0, t60: float = 0.8, tilt: float = 1.0,
                 tune: str = "pent") -> np.ndarray:
    """Static tuning: one rotor per mode and channel (E3's bank)."""
    freqs = mode_freqs(nmodes, base, tune)
    t60s = t60 / (1 + tilt * (freqs / base - 1) * 0.25)
    out = np.zeros((n, 2))
    gl, gr = pan_gains(ev["pan"]) if len(ev["pan"]) else (np.zeros(0), np.zeros(0))
    for m in range(nmodes):
        sel = ev["mode"] == m
        if not sel.any() or freqs[m] >= 0.45 * SR:
            continue
        for ch, g in ((0, gl), (1, gr)):
            x = np.zeros(n)
            np.add.at(x, ev["t"][sel], ev["amp"][sel] * g[sel])
            out[:, ch] += _rotor(x, freqs[m], t60s[m])[0].imag
    return out


def struck_audio_tv(ev: dict, n: int, nmodes: int, seg_starts: list[int], bases: list[float], t60s_seg: list[float],
                    glide: int = 0, tilt: float = 1.0, tune: str = "pent") -> np.ndarray:
    """Tuning and T60 change per segment (slot recall). A rotor keeps its state across a coefficient
    change (as a gen~ rotor would): hard (glide 0) or ramped in 1-ms blocks over `glide` samples."""
    out = np.zeros((n, 2))
    gl, gr = pan_gains(ev["pan"]) if len(ev["pan"]) else (np.zeros(0), np.zeros(0))
    bounds = list(seg_starts) + [n]
    # piecewise-constant coefficient blocks: (start, end, base, t60)
    blocks = []
    for i, (s, e) in enumerate(zip(bounds[:-1], bounds[1:])):
        if glide > 0 and i > 0:
            nb = max(1, glide // 48)
            for j in range(nb):
                a = (j + 0.5) / nb
                b0 = bases[i - 1] * (bases[i] / bases[i - 1]) ** a
                t0 = t60s_seg[i - 1] + a * (t60s_seg[i] - t60s_seg[i - 1])
                blocks.append((s + j * 48, min(e, s + (j + 1) * 48), b0, t0))
            blocks.append((min(e, s + nb * 48), e, bases[i], t60s_seg[i]))
        else:
            blocks.append((s, e, bases[i], t60s_seg[i]))
    for m in range(nmodes):
        sel = ev["mode"] == m
        if not sel.any():
            continue
        for ch, g in ((0, gl), (1, gr)):
            x = np.zeros(n)
            np.add.at(x, ev["t"][sel], ev["amp"][sel] * g[sel])
            ylast = 0j
            for (s, e, b, tt) in blocks:
                if e <= s:
                    continue
                f = float(mode_freqs(m + 1, b, tune)[m])
                if f >= 0.45 * SR:
                    continue
                t60m = tt / (1 + tilt * (f / b - 1) * 0.25)
                r = np.exp(-6.907755 / (max(t60m, 1e-3) * SR))
                p = r * np.exp(1j * 2 * np.pi * f / SR)
                y, _ = signal.lfilter([1.0], [1.0, -p], x[s:e].astype(complex), zi=np.array([p * ylast]))
                out[s:e, ch] += y.imag
                ylast = y[-1]
    return out


# ---- Pickup (E1 tuned, swap + crossfade) and orbit ----------------------------------------------


def gen_index(n: int, gps: float, offset: int = 0):
    t = np.arange(n)
    pos = t * gps / SR
    k = np.floor(pos).astype(np.int64)
    since = (pos - k) / gps
    return k + offset, since


def pickup(alive: np.ndarray, n: int, gps: float, x0, y0, w, h, hz, xfade_ms: float = 5.0, interp: str = "lin",
           k=None, since=None, phase=None) -> np.ndarray:
    """E1 tuned (swap model): the ROI raster at `hz` (scalar or per-sample), linear read, generation
    crossfade. k/since: generation index per sample and seconds since its tick (default: the clock);
    phase: an explicit read phase (0..1) per sample (for phase resets). Returns mono, +-1 scale."""
    G = alive.shape[2]
    lev = np.where(alive, 1.0, -1.0).reshape(len(alive), -1)
    if k is None:
        k, since = gen_index(n, gps)
    k = np.minimum(k, len(alive) - 1)
    L = (w * h).astype(np.int64)
    if phase is None:
        inc = np.broadcast_to(np.asarray(hz, dtype=float) / SR, (n,))
        phase = np.cumsum(inc) - inc[0]
        phase -= np.floor(phase)
    pos = phase * L
    j0 = np.floor(pos).astype(np.int64) % L
    fr = pos - np.floor(pos)
    j1 = (j0 + 1) % L

    def cell(kk, jj):
        return lev[kk, (y0 + jj // w) * G + x0 + jj % w]

    def read(kk):
        a = cell(kk, j0)
        return (1 - fr) * a + fr * cell(kk, j1) if interp == "lin" else a

    v = read(k)
    if xfade_ms > 0:
        xf = np.clip(since / (xfade_ms * 1e-3), 0.0, 1.0)
        xf[k == 0] = 1.0
        v = xf * v + (1 - xf) * read(np.maximum(k - 1, 0))
    return v


def roi_xfade(roi_arr, ms: float):
    """For per-sample ROI arrays: the ROI that played before the latest change and a 0 -> 1 ramp over
    `ms` after each change (a readout crossfade on ROI changes, as the generation crossfade)."""
    x, y, w, h = roi_arr
    n = len(x)
    chg = np.zeros(n, dtype=bool)
    chg[1:] = (np.diff(x) != 0) | (np.diff(y) != 0) | (np.diff(w) != 0) | (np.diff(h) != 0)
    last = np.maximum.accumulate(np.where(chg, np.arange(n), 0))
    pi = np.maximum(last - 1, 0)
    ramp = np.clip((np.arange(n) - last) / max(1.0, ms * 1e-3 * SR), 0.0, 1.0)
    ramp[last == 0] = 1.0
    return (x[pi], y[pi], w[pi], h[pi]), ramp


def orbit(alive: np.ndarray, n: int, gps: float, x0, y0, w, h, hz: float, xfade_ms: float = 10.0,
          slew_ms: float = 0.0) -> np.ndarray:
    """X1 with the orbit inscribed in the ROI: centre = ROI centre, radii = half the ROI size minus half
    a cell (>= 0.5). Bilinear, torus wrap. Stereo: the right channel reads a quarter turn later."""
    G = alive.shape[2]
    lev = np.where(alive, 1.0, -1.0).reshape(len(alive), -1)
    cx = x0 + w / 2.0 - 0.5
    cy = y0 + h / 2.0 - 0.5
    rx = np.maximum(0.5, w / 2.0 - 0.5)
    ry = np.maximum(0.5, h / 2.0 - 0.5)
    if slew_ms > 0:
        cx, cy, rx, ry = (one_pole_smooth(np.asarray(v, dtype=float), slew_ms) for v in (cx, cy, rx, ry))
    t = np.arange(n) / SR
    k, since = gen_index(n, gps)
    k = np.minimum(k, len(alive) - 1)
    xf = np.clip(since / (xfade_ms * 1e-3), 0, 1) if xfade_ms > 0 else np.ones(n)
    out = []
    for ph in (0.0, np.pi / 2):
        px = cx + rx * np.cos(2 * np.pi * hz * t + ph)
        py = cy + ry * np.sin(2 * np.pi * hz * t + ph)
        xa = np.floor(px).astype(np.int64)
        ya = np.floor(py).astype(np.int64)
        fx, fy = px - xa, py - ya
        xa %= G
        ya %= G
        xb, yb = (xa + 1) % G, (ya + 1) % G

        def bil(kk):
            return ((1 - fy) * ((1 - fx) * lev[kk, ya * G + xa] + fx * lev[kk, ya * G + xb])
                    + fy * ((1 - fx) * lev[kk, yb * G + xa] + fx * lev[kk, yb * G + xb]))

        out.append(xf * bil(k) + (1 - xf) * bil(np.maximum(k - 1, 0)))
    return np.stack(out, axis=1)


def lpg_env(t: np.ndarray, amp: np.ndarray, n: int, decay_ms: float = 80.0, attack_ms: float = 1.0) -> np.ndarray:
    """Peak-hold envelope: at each strike the env jumps to max(env, amp) and decays exponentially
    (time constant decay_ms), then a one-pole attack smoother. Exact via the upper envelope of lines
    in the log domain."""
    env = np.zeros(n)
    if len(t) == 0:
        return env
    lr = -1.0 / (decay_ms * 1e-3 * SR)
    c = np.full(n, -np.inf)
    np.maximum.at(c, t, np.log(np.maximum(amp, 1e-9)) - t * lr)
    c = np.maximum.accumulate(c)
    with np.errstate(over="ignore", invalid="ignore"):
        env = np.exp(np.minimum(c + np.arange(n) * lr, 0.0))
    env[~np.isfinite(env)] = 0.0
    return np.clip(one_pole_smooth(env, attack_ms), 0.0, 1.0)


# ---- R4: causal gates ---------------------------------------------------------------------------


def gate(x: np.ndarray, law: str, g: float, alpha: float = 1 / 16, hyst: float = 0.8, floor: float = 0.02) -> np.ndarray:
    """Causal open/closed per tick for a feature series x (activity or density of the ROI).
    abs:       open when x >= 0.5 (1 - g), close below hyst x that
    ema:       open when x > f m, close below hyst f m; m = EMA(x) of the past ticks, f = 2^(1 - 2g)
    ema_floor: as ema, and x must also exceed `floor` (an absolute minimum activity)
    quant:     a causal quantile tracker: the threshold moves so that the gate is open a fraction g of
               the ticks (step = 0.05 x a running mean absolute deviation); hysteresis 0.2 of that scale
    quant_floor: as quant, and x must also exceed `floor`
    """
    n = len(x)
    out = np.zeros(n, dtype=bool)
    o = False
    m = float(x[0]) if n else 0.0
    mad = 0.0
    thr = float(x[0]) if n else 0.0
    f = 2.0 ** (1.0 - 2.0 * g)
    for i in range(n):
        xi = float(x[i])
        if law == "abs":
            th = 0.5 * (1.0 - g)
            o = (xi >= th * hyst) if o else (xi >= th and xi > 0)
        elif law in ("ema", "ema_floor"):
            th = f * m
            ok_floor = (xi > floor) if law == "ema_floor" else (xi > 0)
            o = ((xi >= hyst * th) and ok_floor) if o else ((xi > th) and ok_floor)
        elif law in ("quant", "quant_floor"):
            h = 0.2 * mad
            o = (xi >= thr - h) if o else (xi > thr + h)
            if law == "quant_floor":
                o = o and xi > floor
            thr += 0.05 * max(mad, 1e-4) * ((1.0 if xi > thr else 0.0) - g) * 4.0
        out[i] = o
        mad = (1 - alpha) * mad + alpha * abs(xi - m)
        m = (1 - alpha) * m + alpha * xi
    return out


def run_lengths(b: np.ndarray, value: bool) -> np.ndarray:
    """Lengths of the runs of `value` in a bool array."""
    if len(b) == 0:
        return np.zeros(0, dtype=int)
    v = (b == value).astype(np.int8)
    d = np.diff(np.concatenate([[0], v, [0]]))
    starts = np.flatnonzero(d == 1)
    ends = np.flatnonzero(d == -1)
    return ends - starts


# ---- R6: LASy ring re-injected from the 2-D window ----------------------------------------------


def ring_step(c: np.ndarray, radius: int, survival: int, ref_off: int = -1) -> np.ndarray:
    s = np.zeros(c.shape, dtype=np.int16)
    for d in range(1, radius + 1):
        s += np.roll(c, d).astype(np.int16) + np.roll(c, -d)
    ref = np.roll(c, -ref_off)
    return np.where(c == 1, (s >= survival) | (ref == 1), ref == 0).astype(np.uint8)


def lasy2d(alive: np.ndarray, ticks: np.ndarray, n: int, rois: list, f0: float, amount: float = 0.5,
           ring_gps: float = 27.5, radius: int = 2, survival: int = 3, dist: int = 7,
           passes: int | None = None) -> tuple[np.ndarray, dict]:
    """A ring of D = round(sr / f0) cells is the loop (read one cell per sample, two-point average).
    The ring takes one generation of the 1-D user rule every m = round(f0 / ring_gps) passes (or m =
    `passes`). At the
    first pass boundary after each 2-D tick k, ring cells whose fixed hash is below `amount` are
    overwritten by ROI row (k mod h) of generation k, stretched to D cells (nearest)."""
    D = int(round(SR / f0))
    m = passes or max(1, int(round(f0 / ring_gps)))
    npass = n // D + 1
    c = np.where(np.arange(D) % dist == 0, 0, 1).astype(np.uint8)
    mask = chash(np.zeros(D, dtype=np.int64), np.arange(D), 0) < amount
    out = np.empty(npass * D)
    tick_ptr = 1
    injections = 0
    flips = []
    for p in range(npass):
        s0 = p * D
        while tick_ptr < len(ticks) and ticks[tick_ptr] <= s0:
            k = tick_ptr
            x0, y0, w, h = rois[k]
            row = alive[k, y0 + (k % h), x0:x0 + w].astype(np.uint8)
            stretched = row[np.minimum((np.arange(D) * w) // D, w - 1)]
            if amount > 0:
                c = np.where(mask, stretched, c).astype(np.uint8)
                injections += 1
            tick_ptr += 1
        out[s0:s0 + D] = c
        if (p + 1) % m == 0:
            nc = ring_step(c, radius, survival)
            flips.append(int(np.sum(nc != c)))
            c = nc
    v = 2 * out[:n] - 1
    v = 0.5 * (v + np.concatenate([[v[0]], v[:-1]]))
    info = {"ring_cells": D, "f0_ring_hz": round(SR / D, 3), "passes_per_ring_gen": m,
            "ring_gens_per_s": round(SR / (D * m), 3), "amount": amount, "injections": injections,
            "ring_flips_per_gen_mean": round(float(np.mean(flips)), 2) if flips else 0.0,
            "ring_flip_fraction": round(float(np.mean(flips)) / D, 3) if flips else 0.0}
    return v, info


def note_hz(m: float) -> float:
    return midi_hz(m)
