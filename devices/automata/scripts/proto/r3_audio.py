"""Round-3 readouts and measures: the raw window readout on large fields (tuned and "Size" mode, the
web PoC's exact mapping), cell-value weightings (age, exposure), analytic spectra of a window's table
(for counting distinct places without rendering), the 1-D reductions of the rule, a C benchmark.

Readout model, as round 2's E1 tuned pickup (r2_engines.pickup), but on a float value stack V
(generation, row, column) so that weighted cells (age, exposure) can be read:
- table = the window's cells in raster order, L = w * h entries;
- tuned: a phasor at `hz`, index = phase * L, linear between cells; "size": one cell per sample
  (hz = sr / L, the web PoC: the window size is the pitch), no interpolation;
- generation crossfade: the new generation's table fades in over xfade_ms after each tick.
"""

from __future__ import annotations

import subprocess
from pathlib import Path

import numpy as np

from .common import SR, midi_hz
from .metrics import band_matrix, stft_mag

# ---- readout -------------------------------------------------------------------------------------


def gen_index(n: int, gps: float):
    pos = np.arange(n) * gps / SR
    k = np.floor(pos).astype(np.int64)
    return k, (pos - k) / gps


def read_table(V: np.ndarray, n: int, gps: float, x0, y0, w, h, hz=None, xfade_ms: float = 5.0,
               interp: str = "lin", mode: str = "tuned") -> np.ndarray:
    """Read the window (x0, y0, w, h: scalars or per-sample arrays) out of the value stack V.
    mode "tuned": phasor at hz; "size": one cell per sample (phase increment 1 / L), no interpolation."""
    K = V.shape[0]
    x0, y0, w, h = (np.broadcast_to(np.asarray(v, dtype=np.int64), (n,)) for v in (x0, y0, w, h))
    k, since = gen_index(n, gps)
    k = np.minimum(k, K - 1)
    L = w * h
    if mode == "size":
        inc = 1.0 / L
        interp = "zoh"
    else:
        inc = np.broadcast_to(np.asarray(hz, dtype=float) / SR, (n,))
    phase = np.cumsum(inc) - inc[0]
    phase -= np.floor(phase)
    pos = phase * L
    j0 = np.floor(pos).astype(np.int64) % L
    fr = pos - np.floor(pos)
    j1 = (j0 + 1) % L
    H, W = V.shape[1:]
    flat = V.reshape(K, -1)

    def cell(kk, jj):
        return flat[kk, (y0 + jj // w) * W + x0 + jj % w]

    def read(kk):
        a = cell(kk, j0)
        return (1 - fr) * a + fr * cell(kk, j1) if interp == "lin" else a

    v = read(k)
    if xfade_ms > 0:
        xf = np.clip(since / (xfade_ms * 1e-3), 0.0, 1.0)
        xf[k == 0] = 1.0
        v = xf * v + (1 - xf) * read(np.maximum(k - 1, 0))
    return v


def read_moving(V: np.ndarray, n: int, gps: float, roi_arr, hz=None, xfade_ms: float = 5.0, roi_xf_ms: float = 5.0,
                mode: str = "tuned") -> np.ndarray:
    """A moving window with round 2's readout crossfade on every window change (roi_xf_ms; 0 = hard)."""
    x, y, w, h = roi_arr
    new = read_table(V, n, gps, x, y, w, h, hz, xfade_ms, mode=mode)
    if roi_xf_ms <= 0:
        return new
    chg = np.zeros(n, dtype=bool)
    chg[1:] = (np.diff(x) != 0) | (np.diff(y) != 0) | (np.diff(w) != 0) | (np.diff(h) != 0)
    last = np.maximum.accumulate(np.where(chg, np.arange(n), 0))
    pi = np.maximum(last - 1, 0)
    ramp = np.clip((np.arange(n) - last) / max(1.0, roi_xf_ms * 1e-3 * SR), 0.0, 1.0)
    ramp[last == 0] = 1.0
    old = read_table(V, n, gps, x[pi], y[pi], w[pi], h[pi], hz, xfade_ms, mode=mode)
    return ramp * new + (1 - ramp) * old


def pm1(alive: np.ndarray) -> np.ndarray:
    return np.where(alive, 1.0, -1.0).astype(np.float32)


# ---- weights: age and exposure -------------------------------------------------------------------


def ages(alive: np.ndarray):
    """Per generation and cell: generations alive in a row (0 if dead), and generations since the
    cell last changed (its state's age; at generation 0 every cell counts as just set)."""
    K = alive.shape[0]
    age = np.zeros(alive.shape, dtype=np.int32)
    tslc = np.zeros(alive.shape, dtype=np.int32)
    for k in range(1, K):
        age[k] = np.where(alive[k], age[k - 1] + 1, 0)
        tslc[k] = np.where(alive[k] == alive[k - 1], tslc[k - 1] + 1, 0)
    age[0] = alive[0].astype(np.int32)
    return age, tslc


def weighted(alive: np.ndarray, kind: str, K: int) -> np.ndarray:
    """Cell values for the readout.
    alive_age: alive -> min(age / K, 1), dead -> 0 (dead cells silent, young cells quiet);
    settled:   +-1 x min(time since change / K, 1) (a cell sounds once it has held its state K gens);
    fresh:     +-1 x max(0, 1 - time since change / K) (only fresh changes sound, fading over K gens)."""
    age, tslc = ages(alive)
    s = np.where(alive, 1.0, -1.0)
    if kind == "alive_age":
        return np.where(alive, np.minimum(age / K, 1.0), 0.0).astype(np.float32)
    if kind == "settled":
        return (s * np.minimum(tslc / K, 1.0)).astype(np.float32)
    if kind == "fresh":
        return (s * np.maximum(0.0, 1.0 - tslc / K)).astype(np.float32)
    raise ValueError(kind)


def exposure_values(alive: np.ndarray, rois_per_tick: list, K: int) -> np.ndarray:
    """+-1 cells weighted by how long they have been inside the window: exposure counts the
    generations a cell has been inside (reset to 0 when it leaves), weight min(exposure / K, 1)."""
    G = alive.shape[0]
    expo = np.zeros(alive.shape[1:], dtype=np.int32)
    out = np.empty(alive.shape, dtype=np.float32)
    for k in range(G):
        x0, y0, w, h = rois_per_tick[min(k, len(rois_per_tick) - 1)]
        inside = np.zeros(alive.shape[1:], dtype=bool)
        inside[y0:y0 + h, x0:x0 + w] = True
        expo = np.where(inside, expo + 1, 0)
        out[k] = np.where(alive[k], 1.0, -1.0) * np.minimum(expo / K, 1.0)
    return out


# ---- measures -------------------------------------------------------------------------------------


def flatness(x: np.ndarray) -> float:
    """Median spectral flatness (geometric / arithmetic mean of the power spectrum, 40 Hz-16 kHz) of
    2048-sample frames: 0 = pure tones, 1 = white noise."""
    mag, freqs = stft_mag(np.asarray(x, dtype=np.float64))
    sel = (freqs >= 40) & (freqs <= 16000)
    p = mag[:, sel] ** 2 + 1e-20
    tot = p.mean(axis=1)
    live = tot > tot.max() * 1e-6
    if not live.any():
        return None
    fl = np.exp(np.mean(np.log(p[live]), axis=1)) / p[live].mean(axis=1)
    return round(float(np.median(fl)), 4)


_BM = None


def table_bands(tables: np.ndarray, f0: float) -> np.ndarray:
    """40 log-band energies (dB, 40 Hz-20 kHz) of tables (..., L) read tuned at f0 with linear
    interpolation: harmonic k has amplitude |X[k mod L]| / L x sinc^2(k / L) (the linear-interpolation
    kernel). Mean energy over the leading axis if it is a stack of generations."""
    L = tables.shape[-1]
    kmax = int(20000 // f0)
    X = np.abs(np.fft.fft(tables - tables.mean(axis=-1, keepdims=True), axis=-1)) / L
    ks = np.arange(1, kmax + 1)
    amp = X[..., ks % L] * np.sinc(ks / L) ** 2
    freqs = ks * f0
    edges = 40.0 * (20000.0 / 40.0) ** (np.arange(41) / 40)
    idx = np.searchsorted(edges, freqs) - 1
    B = np.zeros((len(ks), 40))
    ok = (idx >= 0) & (idx < 40)
    B[np.flatnonzero(ok), idx[ok]] = 1.0
    return (amp ** 2) @ B


def band_db(E: np.ndarray) -> np.ndarray:
    d = 10 * np.log10(E + 1e-12)
    return np.maximum(d, d.max(axis=-1, keepdims=True) - 60)


def leader_clusters(D: np.ndarray, thr: float) -> int:
    """Greedy leader clustering of spectra (rows of D, dB): a spectrum joins the first leader within
    `thr` dB mean |difference|, else becomes a new leader. Returns the number of leaders."""
    leaders = []
    for v in D:
        if not leaders or np.min(np.mean(np.abs(np.asarray(leaders) - v), axis=1)) > thr:
            leaders.append(v)
    return len(leaders)


# ---- 1-D --------------------------------------------------------------------------------------------


def ring_step(c: np.ndarray, radius: int, survival: int, ref_off: int) -> np.ndarray:
    """The user's rule on a ring (or a batch of rings, last axis): sum over the 2 * radius neighbours,
    ref = the cell at offset ref_off (-1 = left, +1 = right)."""
    s = np.zeros(c.shape, dtype=np.int16)
    for d in range(1, radius + 1):
        s += np.roll(c, d, axis=-1).astype(np.int16) + np.roll(c, -d, axis=-1)
    ref = np.roll(c, -ref_off, axis=-1)
    return np.where(c == 1, (s >= survival) | (ref == 1), ref == 0).astype(np.uint8)


def wolfram_number(survival: int, ref_off: int) -> int:
    """Truth table of the radius-1 reduction over (left, centre, right) = 111 ... 000."""
    num = 0
    for i, (l_, c_, r_) in enumerate([(1, 1, 1), (1, 1, 0), (1, 0, 1), (1, 0, 0), (0, 1, 1), (0, 1, 0), (0, 0, 1), (0, 0, 0)]):
        ring = np.array([l_, c_, r_], dtype=np.uint8)
        nxt = ring_step(ring, 1, survival, ref_off)[1]
        num |= int(nxt) << (7 - i)
    return num


def ring_history(c0: np.ndarray, radius: int, survival: int, ref_off: int, G: int, reseed: int = 0) -> np.ndarray:
    """G + 1 generations of a ring; reseed > 0 restarts from c0 every `reseed` generations (Tonemata's
    r-clock)."""
    out = np.empty((G + 1, len(c0)), dtype=np.uint8)
    c = c0.copy()
    for k in range(G + 1):
        if reseed and k and k % reseed == 0:
            c = c0.copy()
        out[k] = c
        c = ring_step(c, radius, survival, ref_off)
    return out


def lasy(c0: np.ndarray, radius: int, survival: int, ref_off: int, n: int, passes: int, reseed: int = 0) -> np.ndarray:
    """Chareyron's LASy shape: the ring itself is the loop, read one cell per sample (pitch = sr /
    ring length); the rule rewrites it once every `passes` loops; two-point average."""
    D = len(c0)
    npass = n // D + 1
    out = np.empty(npass * D)
    c = c0.copy()
    gen = 0
    for p in range(npass):
        out[p * D:(p + 1) * D] = c
        if (p + 1) % passes == 0:
            gen += 1
            c = c0.copy() if (reseed and gen % reseed == 0) else ring_step(c, radius, survival, ref_off)
    v = 2 * out[:n] - 1
    return 0.5 * (v + np.concatenate([[v[0]], v[:-1]]))


# ---- C benchmark ----------------------------------------------------------------------------------


def c_bench(outdir: Path) -> dict | None:
    """Compile and run r3_bench.c (clang -O2). Returns {N: {...}} or None if no compiler. The numbers
    vary from run to run; round3.py writes them to t2_bench.json, not into round3.json."""
    src = Path(__file__).resolve().parent / "r3_bench.c"
    exe = outdir / "r3_bench"
    try:
        subprocess.run(["clang", "-O2", str(src), "-o", str(exe)], check=True, capture_output=True)
        r = subprocess.run([str(exe)], check=True, capture_output=True, text=True)
    except Exception:
        return None
    res = {}
    for line in r.stdout.strip().splitlines():
        n, med, mn = line.split()
        res[n] = {"ns_per_gen_median": float(med), "ns_per_gen_min": float(mn)}
    return res
