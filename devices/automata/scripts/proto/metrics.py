"""Measurements of a render (the final, normalised output unless stated).

level       peak / RMS dBFS, crest factor dB, DC per channel
spectrum    STFT 2048 / hop 512 (Hann): spectral centroid per frame (median, and its spread over
            time as the std of log2(centroid) in octaves); spectral flux (mean positive change of the
            normalised magnitude spectrum)
events      onsets per second: peaks of the log-magnitude spectral flux above a moving median +
            3 x moving MAD, at least 30 ms apart (rates above ~30/s saturate)
silence     fraction of 10 ms frames with RMS below -60 dBFS
loop        spectral novelty d(t) = min over lags 0.3 .. 4 s of the mean |dB difference| of 40
            log-spaced band energies between frame t and frame t - lag ("is this frame new compared
            with anything 0.3-4 s ago?"); "settled" when d stays below 1.5 dB for 95 % of the remaining
            frames (at least 3 s remaining); settle time = the first such frame
pitch       McLeod NSDF on 4096-sample frames (hop 2048, frames above -45 dB re peak), lag range
            30 Hz .. 2 kHz, the first key maximum >= 0.9 x the highest; clarity = its NSDF value;
            pitched frames = clarity >= 0.8; f0 = median over pitched frames
clicks      sample-to-sample jumps |x[n] - x[n-1]| above 0.25 x peak, per second (max over channels).
            For raw binary engines every cell edge counts: read together with the engine.
"""

from __future__ import annotations

import numpy as np

SR = 48000


def db(v):
    return float(20 * np.log10(max(float(v), 1e-12)))


def stft_mag(x: np.ndarray, n: int = 2048, hop: int = 512):
    if len(x) < n:
        x = np.pad(x, (0, n - len(x)))
    frames = np.lib.stride_tricks.sliding_window_view(x, n)[::hop]
    win = np.hanning(n)
    return np.abs(np.fft.rfft(frames * win, axis=1)), np.fft.rfftfreq(n, 1 / SR)


def band_matrix(freqs: np.ndarray, nb: int = 40, lo: float = 40.0, hi: float = 20000.0):
    edges = lo * (hi / lo) ** (np.arange(nb + 1) / nb)
    Bm = np.zeros((nb, len(freqs)))
    for i in range(nb):
        Bm[i, (freqs >= edges[i]) & (freqs < edges[i + 1])] = 1.0
    return Bm


def onsets(mag: np.ndarray, hop: int = 512):
    lm = np.log1p(100 * mag / (mag.max() + 1e-12))
    flux = np.maximum(np.diff(lm, axis=0), 0).sum(axis=1)
    flux = np.concatenate([[0], flux])
    w = max(3, int(0.5 * SR / hop))
    from scipy.ndimage import median_filter
    med = median_filter(flux, size=w, mode="nearest")
    mad = median_filter(np.abs(flux - med), size=w, mode="nearest")
    thr = med + 3 * mad + 0.02 * flux.max()
    peaks = []
    gap = int(0.03 * SR / hop) + 1
    last = -10 ** 9
    for i in range(1, len(flux) - 1):
        if flux[i] > thr[i] and flux[i] >= flux[i - 1] and flux[i] >= flux[i + 1] and i - last >= gap:
            peaks.append(i)
            last = i
    return np.array(peaks, dtype=np.int64), flux


def nsdf_pitch(x: np.ndarray, n: int = 4096, hop: int = 2048, fmin: float = 30.0, fmax: float = 2000.0):
    peak = np.max(np.abs(x)) + 1e-12
    res = []
    for s in range(0, len(x) - n, hop):
        f = x[s:s + n]
        if np.sqrt(np.mean(f ** 2)) < peak * 10 ** (-45 / 20):
            res.append((s, np.nan, 0.0))
            continue
        F = np.fft.rfft(f, 2 * n)
        r = np.fft.irfft(F * np.conj(F))[:n]
        cs = np.cumsum(f[::-1] ** 2)[::-1]           # sum_{j>=tau} x_j^2
        cs2 = np.cumsum(f ** 2)[::-1]                # sum_{j<n-tau} x_j^2
        m = cs + cs2
        nsdf = 2 * r / np.maximum(m, 1e-12)
        lo, hi = int(SR / fmax), min(n - 2, int(SR / fmin))
        # McLeod: key maxima only after the NSDF first goes negative (else a slow staircase
        # "repeats" at the smallest lag)
        neg = np.flatnonzero(nsdf[1:hi] < 0)
        if neg.size == 0:
            res.append((s, np.nan, 0.0))
            continue
        lo = max(lo, int(neg[0]) + 1)
        seg = nsdf[lo:hi]
        if len(seg) < 3:
            res.append((s, np.nan, 0.0))
            continue
        # key maxima: maxima between positive-going zero crossings
        best = seg.max()
        if best <= 0:
            res.append((s, np.nan, 0.0))
            continue
        mid = seg[1:-1]
        cand = np.flatnonzero((mid >= 0.9 * best) & (mid >= seg[:-2]) & (mid >= seg[2:]))
        idx = int(cand[0] + 1) if cand.size else int(np.argmax(seg))
        idx = min(max(1, idx), len(seg) - 2)
        a, b, c = seg[idx - 1], seg[idx], seg[idx + 1] if idx + 1 < len(seg) else seg[idx]
        den = a - 2 * b + c
        off = float(np.clip(0.5 * (a - c) / den, -0.5, 0.5)) if den != 0 else 0.0
        lag = lo + idx + off
        res.append((s, SR / lag, float(b)))
    return res


def jumps_per_s(y: np.ndarray, rel: float = 0.25) -> float:
    peak = np.max(np.abs(y)) + 1e-12
    d = np.abs(np.diff(y, axis=0)) > rel * peak
    return float(d.sum(axis=0).max() / (len(y) / SR))


def spectral_settle(mag: np.ndarray, freqs: np.ndarray, hop: int = 512, min_lag_s: float = 0.3,
                    max_lag_s: float = 4.0, min_rest_s: float = 3.0):
    Bm = band_matrix(freqs)
    e = 10 * np.log10(Bm @ (mag.T ** 2) + 1e-10).T          # frames x bands
    e = np.maximum(e, e.max() - 80)
    lo, hi = int(min_lag_s * SR / hop), int(max_lag_s * SR / hop)
    T = len(e)
    d = np.full(T, np.nan)
    for t in range(lo, T):
        lags = np.arange(lo, min(hi, t) + 1)
        d[t] = np.min(np.mean(np.abs(e[t] - e[t - lags]), axis=1))
    ok = d < 1.5
    settle = None
    rest = int(min_rest_s * SR / hop)
    for t in range(lo, T - rest):
        if ok[t:].mean() >= 0.95:
            settle = t * hop / SR
            break
    return d, settle


def analyse(y: np.ndarray, segments=None, roi_changes=None, raw: np.ndarray | None = None,
            roi_track=None) -> dict:
    mono = y.mean(axis=1).astype(np.float64)
    m = {}
    peak = float(np.max(np.abs(y)))
    rms = float(np.sqrt(np.mean(y.astype(np.float64) ** 2)))
    m["peak_dbfs"] = round(db(peak), 2)
    m["rms_dbfs"] = round(db(rms), 2)
    m["crest_db"] = round(db(peak) - db(rms), 2)
    m["dc"] = [round(float(v), 5) for v in y.mean(axis=0)]
    mag, freqs = stft_mag(mono)
    p = mag ** 2
    tot = p.sum(axis=1)
    live = tot > tot.max() * 1e-6
    cen = (p * freqs).sum(axis=1) / np.maximum(tot, 1e-20)
    m["centroid_hz_median"] = round(float(np.median(cen[live])), 1) if live.any() else None
    m["centroid_oct_std"] = round(float(np.std(np.log2(np.maximum(cen[live], 1)))), 3) if live.any() else None
    nm = mag / np.maximum(np.linalg.norm(mag, axis=1, keepdims=True), 1e-12)
    m["spectral_flux"] = round(float(np.mean(np.maximum(np.diff(nm, axis=0), 0).sum(axis=1))), 4)
    pk, _ = onsets(mag)
    m["onsets_per_s"] = round(len(pk) / (len(mono) / SR), 2)
    fr = 480
    nf = len(mono) // fr
    frms = np.sqrt(np.mean(mono[:nf * fr].reshape(nf, fr) ** 2, axis=1))
    m["silence_fraction"] = round(float(np.mean(frms < 10 ** (-60 / 20))), 3)
    d, settle = spectral_settle(mag, freqs)
    m["novelty_db_median_last_half"] = round(float(np.nanmedian(d[len(d) // 2:])), 2)
    m["spectral_settle_s"] = None if settle is None else round(settle, 2)
    pit = nsdf_pitch(mono)
    cl = np.array([c for _, _, c in pit])
    f0 = np.array([f for _, f, _ in pit])
    pitched = cl >= 0.8
    m["pitch_clarity_median"] = round(float(np.median(cl)), 3)
    m["pitched_fraction"] = round(float(pitched.mean()), 3)
    m["f0_hz_median"] = round(float(np.median(f0[pitched])), 2) if pitched.any() else None
    if pitched.sum() > 2:
        cents = 1200 * np.log2(f0[pitched] / np.median(f0[pitched]))
        m["f0_iqr_cents"] = round(float(np.subtract(*np.percentile(cents, [75, 25]))), 1)
    m["jumps_per_s"] = round(jumps_per_s(y), 1)
    if segments:
        m["segments"] = segment_metrics(y, segments, mag, freqs, pk, pit, roi_changes, raw, roi_track)
    return m


def segment_metrics(y, segments, mag, freqs, onset_frames, pit, roi_changes, raw, roi_track):
    """Per gesture segment: level, centroid, f0, onset rate, jumps; ROI-change clicks; the level's
    dependence on the ROI's cell count (for normalisation)."""
    mono = y.mean(axis=1)
    peak = np.max(np.abs(y)) + 1e-12
    hop = 512
    out = []
    p = mag ** 2
    cen = (p * freqs).sum(axis=1) / np.maximum(p.sum(axis=1), 1e-20)
    on_t = onset_frames * hop / SR
    for name, t0, t1 in segments:
        a, b = int(t0 * SR), int(t1 * SR)
        seg = y[a:b]
        fa, fb = int(t0 * SR / hop), int(t1 * SR / hop)
        f0s = [(f, c) for s, f, c in pit if a <= s < b]
        pitched = [f for f, c in f0s if c >= 0.8]
        row = {"segment": name, "t": [t0, t1],
               "rms_dbfs": round(db(np.sqrt(np.mean(seg.astype(np.float64) ** 2))), 2),
               "centroid_hz_median": round(float(np.median(cen[fa:fb])), 1),
               "centroid_oct_range_p10_p90": round(float(np.subtract(*np.percentile(np.log2(np.maximum(cen[fa:fb], 1)), [90, 10]))), 2),
               "onsets_per_s": round(float(np.sum((on_t >= t0) & (on_t < t1)) / (t1 - t0)), 2),
               "pitched_fraction": round(len(pitched) / max(1, len(f0s)), 2),
               "f0_hz_median": round(float(np.median(pitched)), 1) if pitched else None,
               "f0_hz_p10_p90": [round(float(np.percentile(pitched, 10)), 1), round(float(np.percentile(pitched, 90)), 1)] if len(pitched) > 2 else None,
               "jumps_per_s": round(float((np.abs(np.diff(seg, axis=0)) > 0.25 * peak).sum(axis=0).max() / (t1 - t0)), 1)}
        out.append(row)
    res = {"per_segment": out}
    if roi_changes is not None and len(roi_changes):
        # jumps within +-1 ms of a ROI change vs. the chance of a jump in any 2 ms window
        dif = np.abs(np.diff(y, axis=0)).max(axis=1)
        jump = dif > 0.25 * peak
        w = 48
        hits = sum(bool(jump[max(0, c - w):c + w].any()) for c in roi_changes)
        rng = np.random.default_rng(0)
        rnd = rng.integers(w, len(jump) - w, 2000)
        chance = float(np.mean([jump[r - w:r + w].any() for r in rnd]))
        # the largest sample step within +-1 ms of a change, ranked against the largest step of
        # 2000 random 2 ms windows: percentile 50 = a change looks like any other moment,
        # near 100 = the change itself makes the biggest steps (a click)
        rmax = np.sort([dif[r - w:r + w].max() for r in rnd])
        cmax = np.array([dif[max(0, c - w):c + w].max() for c in roi_changes])
        pct = np.searchsorted(rmax, cmax) / len(rmax) * 100
        p95 = rmax[int(0.95 * (len(rmax) - 1))]
        res["roi_changes"] = int(len(roi_changes))
        res["roi_changes_with_jump_fraction"] = round(hits / len(roi_changes), 3)
        res["jump_chance_in_2ms_window"] = round(chance, 3)
        res["change_step_percentile_median"] = round(float(np.median(pct)), 1)
        res["changes_above_p95_fraction"] = round(float(np.mean(cmax > p95)), 3)
    if raw is not None and roi_track is not None:
        # level vs cell count during the width and height segments (raw engine output, 0.25 s windows)
        cells, lev = [], []
        tt = roi_track["t"]
        for name, t0, t1 in [s for s in segments if s[0] in ("width", "height")]:
            for ws in np.arange(t0, t1 - 0.25 + 1e-9, 0.25):
                a, b = int(ws * SR), int((ws + 0.25) * SR)
                i = int(np.searchsorted(tt, ws + 0.125))
                i = min(i, len(tt) - 1)
                cells.append(float(roi_track["w"][i] * roi_track["h"][i]))
                lev.append(db(np.sqrt(np.mean(raw[a:b] ** 2))))
        cells, lev = np.array(cells), np.array(lev)
        ok = np.isfinite(lev) & (lev > -200)
        if ok.sum() > 3:
            slope = np.polyfit(np.log2(cells[ok]), lev[ok], 1)[0]
            res["level_db_per_doubling_of_cells"] = round(float(slope), 2)
            res["level_range_db_width_height"] = round(float(lev[ok].max() - lev[ok].min()), 1)
    return res
