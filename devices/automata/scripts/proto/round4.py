#!/usr/bin/env python3
"""Round 4 of the automaton offline prototypes (devices/automata/docs/prototypes-round4.md):
two clocks (Rate drives the automaton, Sample decides when the sound takes a snapshot of the window),
the Width control (a second read head), the output limiter. Deterministic; written to
build/automata/proto/round4/ (WAV, PNG, round4.json, tables.md). Earlier modules are imported read-only.

Run from the repo root:
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/round4.py [stage ...]
Stages (default all): check, c1, decor, c2, c3, c4, c5, figs, tables.   Options: --out DIR, --workers N (max 4), --quick.

Nothing here plays audio. WAVs of C1-C4 end with round 3's output stage (DC block, -6 dBFS peak render gain,
fixnan/clip); the C5 WAVs keep their absolute level minus a fixed audition offset (see the report).

Model, shared by every stage
- Field: round 3b's `fixA2` on 160 x 160 (ring of 2 alive cells held, clamp edges under it), jittered lattice 27 (seed 1),
  one rule; generation 0 is the seed, the sound starts at generation G0 = 64 (the warm-up).
- Rate: generations per second of the automaton (free: Hz; synced: a note division of Live's transport at a tempo).
  Generation at time t: G0 + floor(t * rate).
- Sample: the instants at which the sound takes a snapshot of the window ("coupled" = every generation, otherwise a
  tick rate: a divider of the transport or Hz). A snapshot is the window's cells at the generation current at the tick.
- Readout: tuned phasor (C2 = 65.41 Hz), linear interpolation, the new snapshot fades in over 5 ms (round 2/3 readout).
"""

from __future__ import annotations

import argparse
import concurrent.futures as cf
import hashlib
import json
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(HERE.parent))
DEFAULT_OUT = ROOT / "build" / "automaton" / "proto" / "round4"
os.environ.setdefault("MPLCONFIGDIR", str(ROOT / "build" / "automaton" / "proto" / ".mplconfig"))

import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402
from scipy import signal  # noqa: E402

from proto import r3_audio as A  # noqa: E402
from proto import round3 as R3  # noqa: E402
from proto import round3b as R3B  # noqa: E402
from proto.ca import ARROWS  # noqa: E402
from proto.common import (GESTURE_SEGMENTS, SR, dc_block, gesture_roi, midi_hz, output_stage, roi_per_sample,  # noqa: E402
                          roi_track_and_changes)
from proto.metrics import analyse  # noqa: E402
from proto.round2 import health_line, jdump  # noqa: E402

OUT = DEFAULT_OUT
QUICK = False
WORKERS = 4
G0 = 64                       # warm-up generations before the sound starts
C2 = midi_hz(36)              # 65.41 Hz
HZ = C2
H = W = 160
MODE, KIND = "fixA2", "jit27"
RULES = {"NW6": (0, 6), "NE7": (2, 7), "SE6": (7, 6), "NW8": (0, 8)}
WINDOWS = {"16x16": (72, 72, 16, 16), "32x8": (64, 76, 32, 8), "128x1": (16, 80, 128, 1), "32x32": (64, 64, 32, 32)}
DUR = 8.0
BPM = 120.0


def pmap(fname: str, tasks: list) -> list:
    """Run module-level function `fname` on each JSON-able task in a separate Python process (at most WORKERS at a
    time; subprocesses instead of multiprocessing, whose semaphores the sandbox refuses). Results come back as JSON."""
    import subprocess
    import tempfile
    tmp = Path(tempfile.mkdtemp(prefix="r4_"))
    running, results = [], [None] * len(tasks)
    queue = list(enumerate(tasks))
    while queue or running:
        while queue and len(running) < WORKERS:
            i, task = queue.pop(0)
            (tmp / f"in{i}.json").write_text(json.dumps(task))
            cmd = [sys.executable, str(Path(__file__).resolve()), "--worker", fname, str(tmp / f"in{i}.json"), str(tmp / f"out{i}.json")]
            if QUICK:
                cmd.append("--quick")
            running.append((i, subprocess.Popen(cmd)))
        time.sleep(0.2)
        for i, pr in list(running):
            if pr.poll() is not None:
                if pr.returncode != 0:
                    raise RuntimeError(f"worker {fname} task {i} failed")
                results[i] = json.loads((tmp / f"out{i}.json").read_text())
                running.remove((i, pr))
    return results


def rnd(v, d=3):
    return None if v is None else round(float(v), d)


# ---- the automaton ---------------------------------------------------------------------------------


def sim(rule: tuple[int, int], G: int) -> np.ndarray:
    """Generations 0..G of the framed field (fixA2, jit27, 160x160): uint8 (G + 1, 160, 160)."""
    d, s = rule
    edges, fixw, fixv, flags = R3B.MODES[MODE]
    st = R3B.make_seed(KIND, flags, H, W).copy()
    mask = R3B.ring_mask(H, W, fixw)
    st[mask] = fixv
    out = np.empty((G + 1, H, W), dtype=np.uint8)
    for k in range(G + 1):
        out[k] = st
        if k < G:
            st = R3B._step1(st, d, s, edges)
            st[mask] = fixv
    return out


def crop_tables(stack: np.ndarray, win) -> np.ndarray:
    x, y, w, h = win
    return A.pm1(stack[:, y:y + h, x:x + w] == 1).reshape(len(stack), w * h)


# ---- the two clocks --------------------------------------------------------------------------------


def tick_times(rate: float, sample, dur: float) -> np.ndarray:
    """Snapshot instants (s) in [0, dur). sample: 'coupled' (every generation), or ticks per second."""
    if sample == "coupled":
        t = np.arange(0, int(dur * rate) + 2) / rate
    else:
        t = np.arange(0, int(dur * sample) + 2) / sample
    return t[t < dur - 1e-9]


def snap_gens(t: np.ndarray, rate: float) -> np.ndarray:
    return G0 + np.floor(t * rate + 1e-9).astype(np.int64)


def tick_samples(t: np.ndarray) -> np.ndarray:
    return np.round(t * SR).astype(np.int64)


def read_tables(tables: np.ndarray, tick_idx: np.ndarray, n: int, hz: float = HZ, xf_ms: float = 5.0,
                offsets=(0.0,)) -> np.ndarray:
    """Tuned readout of one table per tick (tables: (S, L), tick_idx: first sample of each snapshot, ascending).
    The new snapshot fades in over xf_ms. offsets: extra read heads shifted by that fraction of the table
    (returns (n,) for one head, (n, len(offsets)) otherwise)."""
    S, L = tables.shape
    idx = np.arange(n)
    k = np.maximum(np.searchsorted(tick_idx, idx, side="right") - 1, 0)
    since = idx - tick_idx[k]
    xf = np.clip(since / max(1.0, xf_ms * 1e-3 * SR), 0.0, 1.0)
    xf[k == 0] = 1.0
    kp = np.maximum(k - 1, 0)
    phase0 = np.cumsum(np.full(n, hz / SR)) - hz / SR
    outs = []
    for off in offsets:
        pos = ((phase0 + off) % 1.0) * L
        j0 = np.floor(pos).astype(np.int64) % L
        fr = pos - np.floor(pos)
        j1 = (j0 + 1) % L
        cur = (1 - fr) * tables[k, j0] + fr * tables[k, j1]
        old = (1 - fr) * tables[kp, j0] + fr * tables[kp, j1]
        outs.append(xf * cur + (1 - xf) * old)
    return outs[0] if len(offsets) == 1 else np.stack(outs, axis=1)


def snap_distance(tables_a: np.ndarray, tables_b: np.ndarray, hz: float = HZ) -> np.ndarray:
    """Mean |dB| difference of the 40-band tuned spectra of paired tables (what the ear gets from a snapshot change)."""
    da = A.band_db(A.table_bands(tables_a, hz))
    db_ = A.band_db(A.table_bands(tables_b, hz))
    return np.mean(np.abs(da - db_), axis=-1)


def step_stats(tables: np.ndarray, gens: np.ndarray, hz: float = HZ) -> dict:
    """Between successive snapshots: generations passed, repeats, Hamming change, spectral distance (dB)."""
    if len(gens) < 2:
        return {}
    dg = np.diff(gens)
    ch = tables[gens[1:]] != tables[gens[:-1]]
    ham = ch.mean(axis=1)
    dist = snap_distance(tables[gens[1:]], tables[gens[:-1]], hz)
    new = dg > 0
    return {"snapshots": int(len(gens)), "dG_mean": rnd(dg.mean(), 2), "dG_min": int(dg.min()), "dG_max": int(dg.max()),
            "repeat_fraction": rnd(np.mean(~new), 3),
            "hamming_mean": rnd(ham[new].mean() if new.any() else 0.0, 3),
            "dist_db_mean": rnd(dist[new].mean() if new.any() else 0.0, 2),
            "dist_db_median": rnd(np.median(dist[new]) if new.any() else 0.0, 2)}


# ---- measurement -----------------------------------------------------------------------------------


def measure(audio: np.ndarray, ticks: np.ndarray | None, dur: float, segments=None) -> dict:
    """The metrics of Out.wav without writing a file."""
    if audio.ndim == 1:
        audio = np.stack([audio, audio], axis=1)
    raw_rms = float(np.sqrt(np.mean(audio.astype(np.float64) ** 2)))
    raw_peak = float(np.max(np.abs(audio)))
    y, facts = output_stage(audio, True)
    changes = None
    if ticks is not None:
        changes = np.asarray(ticks[(ticks > 0) & (ticks < len(y) - 48)])
    m = analyse(y, segments or [("all", 0.0, len(y) / SR)], changes)
    m["flatness_median"] = A.flatness(y.mean(axis=1))
    m["raw_rms_dbfs"] = rnd(20 * np.log10(max(raw_rms, 1e-12)), 2)
    m["raw_crest_db"] = rnd(20 * np.log10(max(raw_peak, 1e-12) / max(raw_rms, 1e-12)), 2)
    return m


def short(m: dict) -> dict:
    """The columns the report uses."""
    seg = (m.get("segments") or {}).get("per_segment") or [{}]
    ch = m.get("segments") or {}
    f0 = m.get("f0_hz_median")
    return {"pitched": m["pitched_fraction"], "f0_hz": f0,
            "f0_err_cents": None if f0 is None else rnd(1200 * np.log2(f0 / HZ), 1),
            "f0_iqr_cents": m.get("f0_iqr_cents"), "centroid_hz": m["centroid_hz_median"],
            "centroid_oct_std": m["centroid_oct_std"], "flatness": m["flatness_median"], "crest_db": m["crest_db"],
            "raw_rms_dbfs": m["raw_rms_dbfs"], "flux": m["spectral_flux"],
            "click_pct_med": ch.get("change_step_percentile_median"), "click_above_p95": ch.get("changes_above_p95_fraction"),
            "silence": m["silence_fraction"]}


def write_wav(out, name, audio, desc, info, ticks=None, png=False, segments=None, roi=None, snaps=None):
    R3.NO_PNG = not png
    r = out.wav(name, audio, True, desc, info, snaps=snaps, segments=segments, roi=roi, ticks=ticks)
    return r


# ======================================================================================== check ====


def check() -> dict:
    """The framed-field sim equals round 3b's own run_single (gens 0, 64, 300); the static two-clock readout of one
    table equals a direct phasor readout; coupled ticks hit every generation."""
    st = sim(RULES["NW6"], 300)
    ref = R3B.run_single(MODE, KIND, 0, 6, H, W, [0, 64, 300])
    for g in (0, 64, 300):
        assert np.array_equal(st[g], ref[g]), ("sim differs from run_single", g)
    t = tick_times(8.0, "coupled", 2.0)
    assert np.array_equal(snap_gens(t, 8.0), G0 + np.arange(len(t))), "coupled ticks"
    tabs = crop_tables(st, WINDOWS["16x16"])
    n = SR
    y = read_tables(tabs[[100]], np.array([0]), n)
    ph = (np.arange(n) * HZ / SR) % 1.0 * 256
    j0 = np.floor(ph).astype(int) % 256
    fr = ph - np.floor(ph)
    ref_y = (1 - fr) * tabs[100][j0] + fr * tabs[100][(j0 + 1) % 256]
    assert np.allclose(y, ref_y, atol=1e-6), "readout"
    return {"ok": True, "field_gens_checked": 3}


# ======================================================================================== C1 ====

RATES_FREE = [8, 16, 32, 64, 128, 250]
SAMPLES = [("coupled", "coupled"), ("1/4", 2.0), ("1/8", 4.0), ("1/16", 8.0), ("1/32", 16.0)]   # ticks/s at 120 BPM


def c1_rule(task) -> dict:
    """All C1 renders for one rule; the window set depends on the rule (all windows for NW6)."""
    name, wins, outdir, wav_keys = task
    wav_keys = [set(wav_keys[0]), set(wav_keys[1])]
    out = R3.Out(Path(outdir))
    rule = RULES[name]
    gmax = G0 + int(250 * DUR) + 10
    stack = sim(rule, gmax)
    res = []
    n = int(DUR * SR)
    for wname in wins:
        tabs = crop_tables(stack, WINDOWS[wname])
        for rate in RATES_FREE:
            for slabel, sval in SAMPLES:
                if wname != "16x16" and (rate not in (8, 32, 250)):
                    continue
                t = tick_times(rate, sval, DUR)
                gens = snap_gens(t, rate)
                ti = tick_samples(t)
                y = read_tables(tabs[gens], ti, n)
                audio = np.stack([y, y], axis=1)
                key = f"c1_{name}_{wname}_r{rate}_s{slabel.replace('/', '-')}"
                rec = {"rule": name, "window": wname, "rate": rate, "sample": slabel,
                       "ticks_per_s": (rate if sval == "coupled" else sval)}
                rec.update(step_stats(tabs, gens))
                if key in wav_keys[0]:
                    r = write_wav(out, key, audio, f"{name} {wname} tuned C2, Rate {rate}/s, Sample {slabel} at {BPM:.0f} BPM",
                                  {"rule": name, "window": wname, "rate": rate, "sample": slabel}, ti,
                                  png=key in wav_keys[1])
                    rec.update(short(r["m"]))
                    rec["wav"] = key + ".wav"
                    rec["health_ok"] = out.wavs[key]["health_ok"]
                    rec["sha256"] = out.wavs[key]["sha256"]
                else:
                    rec.update(short(measure(audio, ti, DUR)))
                res.append(rec)
    return {"rule": name, "rows": res, "wavs": out.wavs}


C1_WAV_NW6 = {f"c1_NW6_16x16_r{r}_s{s}" for r in RATES_FREE for s in ("coupled", "1-4", "1-8", "1-16", "1-32")}
C1_WAV_NW6 |= {f"c1_NW6_{w}_r{r}_s{s}" for w in ("32x8", "128x1") for r in (8, 32, 250) for s in ("coupled", "1-8", "1-16")}
C1_PNG = {"c1_NW6_16x16_r8_scoupled", "c1_NW6_16x16_r250_scoupled", "c1_NW6_16x16_r250_s1-8", "c1_NW6_16x16_r64_s1-8",
          "c1_NW6_16x16_r250_s1-16", "c1_NW6_16x16_r32_s1-16", "c1_NW6_128x1_r250_s1-8", "c1_NW6_32x8_r250_s1-8"}


def stage_c1(out_root: Path) -> dict:
    d = out_root / "c1"
    d.mkdir(parents=True, exist_ok=True)
    tasks = [["NW6", ["16x16", "32x8", "128x1"], str(d), [sorted(C1_WAV_NW6), sorted(C1_PNG)]],
             ["NE7", ["16x16"], str(d), [[], []]],
             ["SE6", ["16x16"], str(d), [[], []]],
             ["NW8", ["16x16"], str(d), [[], []]]]
    if QUICK:
        tasks = tasks[:1]
    results = pmap("c1_rule", tasks)
    rows, wavs = [], {}
    for r in results:
        rows += r["rows"]
        wavs.update(r["wavs"])
    return {"rows": rows, "wavs": wavs}


# ======================================================================================== decorrelation ====

LAGS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512]


def decor_rule(name: str) -> dict:
    rule = RULES[name]
    ts = list(range(100, 1500, 50)) if not QUICK else [100, 400]
    gmax = max(ts) + max(LAGS) + 1
    stack = sim(rule, gmax)
    pos = [(x, y) for x in (20, 50, 80, 110, 128) for y in (20, 50, 80, 110, 128)]
    # cell autocorrelation of the interior (the ring cells are constant)
    r_cell = {}
    for lag in LAGS:
        rs = []
        for t in ts:
            a = stack[t, 4:-4, 4:-4].astype(np.float32).ravel()
            b = stack[t + lag, 4:-4, 4:-4].astype(np.float32).ravel()
            sa, sb = a.std(), b.std()
            rs.append(0.0 if sa * sb < 1e-9 else float(((a - a.mean()) * (b - b.mean())).mean() / (sa * sb)))
        r_cell[lag] = float(np.mean(rs))
    # window level, 16 x 16 at 25 places
    def tab(t, x, y):
        return A.pm1(stack[t, y:y + 16, x:x + 16] == 1).reshape(256)
    ham, dist = {}, {}
    for lag in LAGS:
        a = np.array([tab(t, x, y) for t in ts for (x, y) in pos])
        b = np.array([tab(t + lag, x, y) for t in ts for (x, y) in pos])
        ham[lag] = float(np.mean(a != b))
        dist[lag] = float(snap_distance(a, b).mean())
    rng = np.random.default_rng(7)
    ia = rng.integers(0, len(ts) * len(pos), 800)
    allw = np.array([tab(t, x, y) for t in ts for (x, y) in pos])
    ib = (ia + rng.integers(1, len(allw), 800)) % len(allw)
    # unrelated: different place and time (index distance >= one place set)
    d_inf = float(snap_distance(allw[ia], allw[ib]).mean())
    h_inf = float(np.mean(allw[ia] != allw[ib]))

    def cross(series, thr, below=True):
        lags = np.array(LAGS, dtype=float)
        v = np.array([series[g] for g in LAGS])
        hit = np.flatnonzero(v < thr) if below else np.flatnonzero(v >= thr)
        if hit.size == 0:
            return None
        i = int(hit[0])
        if i == 0:
            return float(lags[0])
        x0, x1 = np.log(lags[i - 1]), np.log(lags[i])
        f = (thr - v[i - 1]) / (v[i] - v[i - 1])
        return float(np.exp(x0 + f * (x1 - x0)))
    # best return: the lag (2..600) at which the window comes back closest (exact periods show as Hamming 0)
    tr = [t for t in (100, 300, 500, 700, 900, 1100, 1300, 1400) if t + 600 <= gmax]
    base = np.array([tab(t, x, y) for t in tr for (x, y) in pos])
    hh = []
    for lag in range(2, 601):
        other = np.array([tab(t + lag, x, y) for t in tr for (x, y) in pos])
        hh.append(float(np.mean(base != other)))
    hh = np.array(hh)
    best = int(np.argmin(hh)) + 2
    first_exact = next((i + 2 for i, v in enumerate(hh) if v < 0.02), None)
    d_far = float(np.mean([dist[g] for g in LAGS if g >= 128]))
    sk = lambda dct: {str(k): v for k, v in dct.items()}
    return {"rule": name, "r_cell": sk(r_cell), "ham": sk(ham), "dist_db": sk(dist), "d_inf_db": d_inf, "ham_inf": h_inf, "d_far_db": d_far,
            "best_return_lag": best, "best_return_ham": float(hh[best - 2]), "first_return_lag_ham_lt_0.02": first_exact,
            "ham_lag_1": ham[1], "r_plateau": float(np.mean([r_cell[g] for g in LAGS if g >= 64])),
            "G_r_1e": cross(r_cell, 1 / np.e), "G_r_01": cross(r_cell, 0.1),
            "G_dist_50": cross(dist, 0.5 * d_inf, below=False), "G_dist_90": cross(dist, 0.9 * d_inf, below=False),
            "G_ham_90": cross(ham, 0.9 * h_inf, below=False)}


def stage_decor() -> dict:
    names = list(RULES)
    return {r["rule"]: r for r in pmap("decor_rule", names)}


# ======================================================================================== C2 ====


def delay_stats(rate: float, sample_rate: float, dur: float = 8.0) -> dict:
    """How long a new generation waits for the tick that picks it up (ticks faster than the automaton)."""
    gen_t = np.arange(1, int(dur * rate)) / rate
    t = tick_times(rate, sample_rate, dur + 1)
    nxt = t[np.searchsorted(t, gen_t - 1e-9)]
    d = (nxt - gen_t) * 1000
    return {"mean_ms": rnd(d.mean(), 2), "max_ms": rnd(d.max(), 2), "std_ms": rnd(d.std(), 2)}


def stage_c2(out_root: Path) -> dict:
    d = out_root / "c2"
    out = R3.Out(d)
    res = {}
    stack = sim(RULES["NW6"], G0 + 250 * 20 + 10)
    tabs = crop_tables(stack, WINDOWS["16x16"])
    n = int(DUR * SR)
    # (a) Sample faster than Rate
    rows = []
    cases = [("aligned: Rate 8, Sample 16/s", 8.0, 16.0), ("Rate 12 (free), Sample 16/s", 12.0, 16.0),
             ("Rate 10 (free), Sample 16/s", 10.0, 16.0), ("Rate 8, Sample 32/s", 8.0, 32.0),
             ("Rate 30 (free), Sample 8/s (slower)", 30.0, 8.0)]
    for label, rate, sr_ in cases:
        t = tick_times(rate, sr_, DUR)
        gens = snap_gens(t, rate)
        ti = tick_samples(t)
        y = read_tables(tabs[gens], ti, n)
        tc = tick_times(rate, "coupled", DUR)
        yc = read_tables(tabs[snap_gens(tc, rate)], tick_samples(tc), n)
        dif = y - yc
        rec = {"case": label, "rate": rate, "sample_per_s": sr_, **step_stats(tabs, gens),
               "max_abs_diff_vs_coupled": rnd(float(np.max(np.abs(dif))), 4),
               "rms_diff_vs_coupled_db": rnd(20 * np.log10(max(np.sqrt(np.mean(dif ** 2)), 1e-12) / np.sqrt(np.mean(yc ** 2))), 1),
               "delay": delay_stats(rate, sr_) if sr_ > rate else None}
        # repeat ticks: is the sample stream different from the stream a tick-free read gives?
        rows.append(rec)
        if label.startswith("Rate 12"):
            m = write_wav(out, "c2_rate12_sample16", np.stack([y, y], 1), "Rate 12/s, Sample 16/s (ticks faster than the automaton, not aligned)",
                          {"rate": rate, "sample": sr_}, ti, png=True)
            rec.update(short(m["m"]))
            m2 = write_wav(out, "c2_rate12_coupled", np.stack([yc, yc], 1), "Rate 12/s, Sample coupled (reference)",
                           {"rate": rate, "sample": "coupled"}, tick_samples(tc))
            rec["ref_coupled"] = short(m2["m"])
    res["a_sample_faster"] = rows
    # tempo drift: Rate free 8/s, Sample synced 1/16 at other tempos -> dG pattern
    drift = []
    for bpm in (120.0, 126.0, 100.0, 90.0):
        sr_ = 8.0 * bpm / 120.0                         # 1/16 note at this tempo
        t = tick_times(8.0, sr_, 16.0)
        g = snap_gens(t, 8.0)
        dg = np.diff(g)
        vals, cnt = np.unique(dg, return_counts=True)
        drift.append({"bpm": bpm, "sample_per_s": rnd(sr_, 3), "dG_values": {int(v): int(c) for v, c in zip(vals, cnt)}})
    res["a_tempo_drift_rate8_free_sample_1_16"] = drift
    # (b) loops. 8 beats, passes at 120 BPM; the tempo of pass 2 may differ.
    def loop_pass(kind, rate_spec, tpb, bpm, restart, pass_idx):
        """Snapshot generations of one pass. rate_spec: ('sync', per_beat) or ('free', gps)."""
        m = np.arange(0, 8 * tpb)
        beats = m / tpb
        secs = beats * 60.0 / bpm
        if rate_spec[0] == "sync":
            g = np.floor(beats * rate_spec[1] + 1e-9)
        else:
            g = np.floor(secs * rate_spec[1] + 1e-9)
        if not restart:
            g = g + pass_idx * (np.floor(8 * rate_spec[1] if rate_spec[0] == "sync" else (8 * 60 / bpm) * rate_spec[1]))
        return G0 + g.astype(np.int64)
    loops = []
    for label, spec, tpb, restart, bpm2 in [
        ("synced Rate 1/16 (4/beat), Sample coupled-like 4/beat, no reseed", ("sync", 4.0), 4, False, 120.0),
        ("same, reseed on loop", ("sync", 4.0), 4, True, 120.0),
        ("same, reseed, tempo 126 in pass 2", ("sync", 4.0), 4, True, 126.0),
        ("free 250/s, Sample 1/8 (2/beat), no reseed", ("free", 250.0), 2, False, 120.0),
        ("free 250/s, Sample 1/8, reseed + clock restart on loop", ("free", 250.0), 2, True, 120.0),
        ("free 250/s, Sample 1/8, reseed + restart, tempo 126 in pass 2", ("free", 250.0), 2, True, 126.0),
        ("free 20/s, Sample 1/8, reseed + restart, tempo 126 in pass 2", ("free", 20.0), 2, True, 126.0),
    ]:
        g1 = loop_pass("", spec, tpb, 120.0, restart, 0)
        g2 = loop_pass("", spec, tpb, bpm2, restart, 1)
        gm = min(len(g1), len(g2))
        same = float(np.mean(g1[:gm] == g2[:gm]))
        dist = float(snap_distance(tabs[np.minimum(g1[:gm], len(tabs) - 1)], tabs[np.minimum(g2[:gm], len(tabs) - 1)]).mean())
        loops.append({"case": label, "identical_snapshot_generations": rnd(same, 3), "mean_spectral_distance_db": rnd(dist, 2)})
    rng = np.random.default_rng(3)
    base = snap_distance(tabs[rng.integers(G0, G0 + 2000, 400)], tabs[rng.integers(G0, G0 + 2000, 400)]).mean()
    res["b_loops"] = {"cases": loops, "unrelated_pair_distance_db": rnd(base, 2)}
    # (c) Hold: the automaton stops at 2 s, Sample keeps ticking
    rate, sr_ = 250.0, 8.0
    t = tick_times(rate, sr_, DUR)
    tg = np.minimum(t, 2.0)
    gens = G0 + np.floor(tg * rate + 1e-9).astype(np.int64)
    ti = tick_samples(t)
    y = read_tables(tabs[gens], ti, n)
    r = write_wav(out, "c2_hold_automaton_sample_running", np.stack([y, y], 1), "Rate 250, Sample 8/s; Hold from 2 s: automaton stopped, Sample ticking",
                  {"hold_at_s": 2.0}, ti, png=True)
    held = y[int(2.5 * SR):]
    mh = measure(np.stack([held, held], 1), None, 5.5)
    res["c_hold"] = {"whole": short(r["m"]), "after_hold": short(mh),
                     "distinct_tables_after_hold": int(len(np.unique(gens[t >= 2.0]))),
                     "wav": "c2_hold_automaton_sample_running.wav", "health_ok": out.wavs["c2_hold_automaton_sample_running"]["health_ok"]}
    # (d) Step: manual steps at irregular times while the Rate is stopped
    steps = np.array([0.9, 1.4, 1.55, 2.6, 3.9, 4.0, 5.2, 6.3, 7.0])
    rows = []
    for label, sval in [("Sample coupled", "coupled"), ("Sample 1/8 (4/s)", 4.0), ("Sample 1/16 (8/s)", 8.0), ("Sample 1/4 (2/s)", 2.0)]:
        cur = G0 + np.searchsorted(steps, np.arange(0, DUR, 1 / 1000.0), side="right")   # generation per ms
        if sval == "coupled":
            t = steps.copy()
            t = np.concatenate([[0.0], t])
            gens = G0 + np.arange(len(t))
            delay = np.zeros(len(steps))
            merged = 0
        else:
            t = tick_times(1.0, sval, DUR)
            gens = G0 + np.searchsorted(steps, t, side="right")
            nxt = t[np.minimum(np.searchsorted(t, steps), len(t) - 1)]
            delay = (nxt - steps) * 1000
            used = np.unique(gens)
            merged = int(len(steps) + 1 - len(used))
            # a step with another step before the next tick is merged (its snapshot is never heard on its own)
        ti = tick_samples(t)
        y = read_tables(tabs[gens], ti, n)
        k = f"c2_step_{label.split()[-1].replace('/', '-').replace('(', '').replace(')', '')}"
        r = write_wav(out, k, np.stack([y, y], 1), f"Manual steps at {steps.tolist()} s, {label}", {"steps": steps.tolist()}, ti)
        rows.append({"case": label, "steps": len(steps), "steps_not_heard_on_their_own": merged,
                     "delay_ms_mean": rnd(delay.mean(), 1), "delay_ms_max": rnd(delay.max(), 1),
                     "wav": k + ".wav", "health_ok": out.wavs[k]["health_ok"]})
    res["d_step"] = rows
    # (e) the crossfade at the snapshot change: 0 / 1 / 5 / 20 ms
    xrows = []
    for label, rate, sval in (("Rate 250, Sample 1/8", 250.0, 4.0), ("Rate 64, Sample 1/16", 64.0, 8.0), ("Rate 8, coupled", 8.0, "coupled")):
        t = tick_times(rate, sval, DUR)
        gens = snap_gens(t, rate)
        ti = tick_samples(t)
        for xf in (0.0, 1.0, 5.0, 20.0):
            y = read_tables(tabs[gens], ti, n, HZ, xf)
            m = short(measure(np.stack([y, y], 1), ti, DUR))
            xrows.append({"case": label, "xfade_ms": xf, **{k: m[k] for k in ("pitched", "click_pct_med", "click_above_p95", "centroid_hz", "flux")}})
    res["e_xfade"] = xrows
    res["wavs"] = out.wavs
    return res


# ======================================================================================== C3 ====


def weights_stack(stack, gens_needed, ticks_gens, rate, kind, count, K, roi_fn):
    """Cell values at the snapshot generations. kind: plain | age | expo; count: 'gen' (counters step every generation
    of the automaton) or 'tick' (counters step at snapshots only). Returns float32 (S, H, W) in the order of
    ticks_gens (non-decreasing; repeats allowed)."""
    S = len(ticks_gens)
    V = np.empty((S, H, W), dtype=np.float32)
    if kind == "plain":
        for i, g in enumerate(ticks_gens):
            V[i] = A.pm1(stack[g] == 1)
        return V
    cnt = np.zeros((H, W), dtype=np.int32)
    ptr = 0
    if count == "gen":
        for g in range(0, ticks_gens[-1] + 1):
            alive = stack[g] == 1
            if kind == "age":
                cnt = np.where(alive, cnt + 1, 0)
            else:
                t = max(0.0, (g - G0) / rate)
                x0, y0, w, h = roi_fn(t)
                inside = np.zeros((H, W), dtype=bool)
                inside[y0:y0 + h, x0:x0 + w] = True
                cnt = np.where(inside, cnt + 1, 0)
            while ptr < S and ticks_gens[ptr] == g:
                wgt = np.minimum(cnt / K, 1.0)
                V[ptr] = np.where(alive, wgt, 0.0) if kind == "age" else np.where(alive, 1.0, -1.0) * wgt
                ptr += 1
        return V
    # count in ticks: update once per snapshot
    for i, g in enumerate(ticks_gens):
        alive = stack[g] == 1
        if kind == "age":
            cnt = np.where(alive, cnt + 1, 0)
        else:
            raise RuntimeError("expo ticks needs times")  # handled in expo_tick_stack
        wgt = np.minimum(cnt / K, 1.0)
        V[i] = np.where(alive, wgt, 0.0)
    return V


def expo_tick_stack(stack, ticks_gens, ticks_t, K, roi_fn):
    V = np.empty((len(ticks_gens), H, W), dtype=np.float32)
    cnt = np.zeros((H, W), dtype=np.int32)
    for i, (g, t) in enumerate(zip(ticks_gens, ticks_t)):
        x0, y0, w, h = roi_fn(t)
        inside = np.zeros((H, W), dtype=bool)
        inside[y0:y0 + h, x0:x0 + w] = True
        cnt = np.where(inside, cnt + 1, 0)
        V[i] = np.where(stack[g] == 1, 1.0, -1.0) * np.minimum(cnt / K, 1.0)
    return V


def read_snap(V, tick_idx, n, roi, hz=HZ, xf_ms=5.0, roi_xf_ms=5.0):
    """Moving window on a stack of held snapshots: the table is the window of the last snapshot; a window change
    fades over roi_xf_ms, a new snapshot over xf_ms."""
    x0, y0, w, h = roi

    def one(x0, y0, w, h, kk, xf):
        L = w * h
        inc = hz / SR
        phase = (np.arange(n) * inc) % 1.0
        pos = phase * L
        j0 = np.floor(pos).astype(np.int64) % L
        fr = pos - np.floor(pos)
        j1 = (j0 + 1) % L

        def cell(kq, jj):
            return V[kq, y0 + jj // w, x0 + jj % w]
        return (1 - fr) * cell(kk, j0) + fr * cell(kk, j1)
    idx = np.arange(n)
    k = np.maximum(np.searchsorted(tick_idx, idx, side="right") - 1, 0)
    since = idx - tick_idx[k]
    xf = np.clip(since / (xf_ms * 1e-3 * SR), 0.0, 1.0)
    xf[k == 0] = 1.0
    kp = np.maximum(k - 1, 0)

    def read(kk):
        return one(x0, y0, w, h, kk, None)
    v = xf * read(k) + (1 - xf) * read(kp)
    chg = np.zeros(n, dtype=bool)
    chg[1:] = (np.diff(x0) != 0) | (np.diff(y0) != 0) | (np.diff(w) != 0) | (np.diff(h) != 0)
    last = np.maximum.accumulate(np.where(chg, idx, 0))
    pi = np.maximum(last - 1, 0)
    ramp = np.clip((idx - last) / max(1.0, roi_xf_ms * 1e-3 * SR), 0.0, 1.0)
    ramp[last == 0] = 1.0

    def read_old(kk):
        return one(x0[pi], y0[pi], w[pi], h[pi], kk, None)
    old = xf * read_old(k) + (1 - xf) * read_old(kp)
    return ramp * v + (1 - ramp) * old


def seg_rms(raw, segs):
    out = {}
    for name, t0, t1 in segs:
        a, b = int(t0 * SR), int(t1 * SR)
        out[name] = rnd(20 * np.log10(max(np.sqrt(np.mean(raw[a:b] ** 2)), 1e-12)), 1)
    return out


C3_PNG = {"c3_gesture_plain_gen_K0_r250_s1-8", "c3_gesture_expo_gen_K250_r250_s1-8", "c3_gesture_expo_tick_K4_r250_s1-8",
          "c3_gesture_expo_gen_K8_r250_s1-8"}


def stage_c3(out_root: Path) -> dict:
    d = out_root / "c3"
    out = R3.Out(d)
    rate, sr_ = 250.0, 4.0
    dur = 20.0 if not QUICK else 8.0
    segs = GESTURE_SEGMENTS if not QUICK else [("drag", 0.0, 5.0), ("width", 5.0, 8.0)]
    stack = sim(RULES["NW6"], G0 + int(250 * dur) + 10)
    n = int(dur * SR)
    gfn = gesture_roi(H, 32)
    roi = roi_per_sample(gfn, n)
    static_roi = tuple(np.full(n, v, dtype=np.int64) for v in (64, 64, 32, 32))
    sfn = lambda t: (64, 64, 32, 32)
    res = {"setting": f"NW6, Rate {rate}/s free, Sample {sr_}/s (1/8 at 120 BPM)", "rows": []}

    def build(scn_label, roi_arr, roi_fn, kind, count, K, rate, sval, name):
        t = tick_times(rate, sval, dur)
        gens = snap_gens(t, rate)
        ti = tick_samples(t)
        if kind == "expo" and count == "tick":
            V = expo_tick_stack(stack, gens, t, K, roi_fn)
        else:
            V = weights_stack(stack, None, gens, rate, kind, count, K, roi_fn)
        raw = read_snap(V, ti, n, roi_arr)
        vals = V[:, 64:96, 64:96] if scn_label == "static32" else V
        frac_between = float(np.mean((np.abs(vals) > 1e-6) & (np.abs(vals) < 1 - 1e-6)))
        frac_zero = float(np.mean(np.abs(vals) < 1e-6))
        track, changes = roi_track_and_changes(*roi_arr)
        audio = np.stack([raw, raw], 1)
        r = write_wav(out, name, audio, f"C3 {scn_label}: {kind} {count} K={K}, Rate {rate}, Sample {sval}",
                      {"kind": kind, "count": count, "K": K, "rate": rate, "sample": sval}, None,
                      png=scn_label == "gesture" and name in C3_PNG,
                      segments=segs if scn_label == "gesture" else [("all", 0.0, dur)],
                      roi=roi_arr if scn_label == "gesture" else None,
                      snaps=R3.snaps(stack[G0:] == 1, rate, [1.0, 4.0, 7.5, 12.5, 15.6, 18.4], gfn) if scn_label == "gesture" else None)
        rec = {"scenario": scn_label, "weight": kind, "count": count, "K": K, "rate": rate,
               "sample": str(sval), "wav": name + ".wav", "health_ok": out.wavs[name]["health_ok"],
               **short(r["m"]), "frac_between": rnd(frac_between, 3), "frac_zero": rnd(frac_zero, 3),
               "seg_rms_dbfs": seg_rms(raw, segs) if scn_label == "gesture" else None}
        return rec

    # static window: age
    for kind, count, K, label in [("plain", "gen", 0, "plain"), ("age", "gen", 8, "age gen K8"), ("age", "gen", 64, "age gen K64"),
                                  ("age", "gen", 250, "age gen K250 (1 s of automaton time)"),
                                  ("age", "tick", 2, "age tick K2"), ("age", "tick", 4, "age tick K4"),
                                  ("age", "tick", 8, "age tick K8")]:
        nm = f"c3_static32_{kind}_{count}_K{K}_r250_s1-8"
        res["rows"].append(build("static32", static_roi, sfn, kind, count, K, rate, sr_, nm))
    # baseline at the round-3 clock: Rate 8 coupled (gen == tick)
    for kind, count, K in [("plain", "gen", 0), ("age", "gen", 8)]:
        nm = f"c3_static32_{kind}_{count}_K{K}_r8_coupled"
        res["rows"].append(build("static32", static_roi, sfn, kind, count, K, 8.0, "coupled", nm))
    # gesture: exposure
    for kind, count, K in [("plain", "gen", 0), ("expo", "gen", 8), ("expo", "gen", 250), ("expo", "tick", 2), ("expo", "tick", 4),
                           ("expo", "tick", 8)]:
        nm = f"c3_gesture_{kind}_{count}_K{K}_r250_s1-8"
        res["rows"].append(build("gesture", roi, gfn, kind, count, K, rate, sr_, nm))
    for kind, count, K in [("plain", "gen", 0), ("expo", "gen", 8)]:
        nm = f"c3_gesture_{kind}_{count}_K{K}_r8_coupled"
        res["rows"].append(build("gesture", roi, gfn, kind, count, K, 8.0, "coupled", nm))
    res["wavs"] = out.wavs
    return res


# ======================================================================================== C4 ====


def stereo_metrics(L: np.ndarray, R: np.ndarray) -> dict:
    L, R = dc_block(L), dc_block(R)          # the device blocks DC; the readout of a +-1 table carries it
    n = len(L)
    fr = SR // 2
    nf = n // fr
    rho = []
    loss = []
    for i in range(nf):
        a, b = L[i * fr:(i + 1) * fr], R[i * fr:(i + 1) * fr]
        sa, sb = a.std(), b.std()
        rho.append(0.0 if sa * sb < 1e-9 else float(((a - a.mean()) * (b - b.mean())).mean() / (sa * sb)))
        ml = 0.5 * (a + b)
        loss.append(20 * np.log10(max(np.sqrt(np.mean(ml ** 2)), 1e-12) / max(np.sqrt(np.mean(a ** 2)), 1e-12)))
    mono = 0.5 * (L + R)
    mm = analyse(np.stack([mono, mono], 1).astype(np.float32) * 0.5 / max(np.max(np.abs(mono)), 1e-9), None, None)
    ml = analyse(np.stack([L, L], 1).astype(np.float32) * 0.5 / max(np.max(np.abs(L)), 1e-9), None, None)
    mr = analyse(np.stack([R, R], 1).astype(np.float32) * 0.5 / max(np.max(np.abs(R)), 1e-9), None, None)
    return {"rho_median": rnd(np.median(rho), 3), "rho_min": rnd(np.min(rho), 3), "rho_max": rnd(np.max(rho), 3),
            "mono_loss_db_median": rnd(np.median(loss), 2), "mono_loss_db_min": rnd(np.min(loss), 2),
            "L_f0": ml.get("f0_hz_median"), "L_pitched": ml["pitched_fraction"], "R_f0": mr.get("f0_hz_median"),
            "mono_f0": mm.get("f0_hz_median"), "mono_pitched": mm["pitched_fraction"], "mono_centroid_hz": mm["centroid_hz_median"],
            "L_centroid_hz": ml["centroid_hz_median"]}


def table_autocorr(tabs: np.ndarray) -> np.ndarray:
    """Mean circular autocorrelation of a stack of ±1 tables over the lags 0..L-1 (mean removed, normalised)."""
    x = tabs - tabs.mean(axis=1, keepdims=True)
    X = np.fft.rfft(x, axis=1)
    ac = np.fft.irfft(np.abs(X) ** 2, n=tabs.shape[1], axis=1)
    ac = ac / np.maximum(ac[:, :1], 1e-9)
    return ac.mean(axis=0)


def stage_c4(out_root: Path) -> dict:
    d = out_root / "c4"
    out = R3.Out(d)
    stack = sim(RULES["NW6"], G0 + 450)
    n = int(DUR * SR)
    rate = 8.0
    t = tick_times(rate, "coupled", DUR)
    gens = snap_gens(t, rate)
    ti = tick_samples(t)
    res = {"fraction": [], "rows_law": [], "autocorr": {}}
    # (1) the law as fractions of the table on three windows
    fracs = [0.0, 1 / 256, 1 / 64, 1 / 32, 1 / 16, 1 / 8, 1 / 4, 3 / 8, 0.45, 0.49, 0.5]
    for wname in ("16x16", "32x8", "128x1"):
        tabs = crop_tables(stack, WINDOWS[wname])
        L = tabs.shape[1]
        heads = read_tables(tabs[gens], ti, n, HZ, 5.0, offsets=tuple(fracs))
        for i, f in enumerate(fracs):
            Lch, Rch = heads[:, 0], heads[:, i]
            m = stereo_metrics(Lch, Rch)
            rec = {"window": wname, "offset_fraction": rnd(f, 4), "offset_cells": rnd(f * L, 1),
                   "offset_ms_at_C2": rnd(f / HZ * 1000, 2), **m}
            if wname == "16x16" and f in (0.0, 1 / 16, 1 / 8, 1 / 4, 0.45, 0.5):
                nm = f"c4_16x16_width_{int(round(f * 1000)):04d}"
                r = write_wav(out, nm, np.stack([Lch, Rch], 1), f"NW6 16x16 tuned C2 8 gen/s, R head offset {f:.4f} of the table",
                              {"offset": f}, ti, png=f in (0.0625, 0.5))
                rec["wav"] = nm + ".wav"
                rec["health_ok"] = out.wavs[nm]["health_ok"]
            res["fraction"].append(rec)
    # (2) the same offsets as whole rows of the window (16x16: n/16; 32x8: n/8; 128x1: n/1 = a whole table)
    for wname, rows_list in (("16x16", [1, 2, 4, 8]), ("32x8", [1, 2, 3, 4]), ("128x1", [1])):
        w, h = WINDOWS[wname][2:]
        for nr in rows_list:
            f = (nr / h) % 1.0
            res["rows_law"].append({"window": wname, "rows": nr, "offset_fraction": rnd(f, 4), "note":
                                    "a whole table = no offset" if f == 0 else ""})
    # (3) table autocorrelation: the stereo correlation to expect for any offset, over places and generations
    ac = {}
    for wname in ("16x16", "32x8", "128x1"):
        x, y, w, h = WINDOWS[wname]
        tabs = []
        for gg in range(G0, G0 + 400, 8):
            for dx, dy in ((0, 0), (-30, 20), (30, -20), (50, 40), (-40, -40)):
                yy, xx = min(max(2, y + dy), 158 - h), min(max(2, x + dx), 158 - w)
                tabs.append(A.pm1(stack[gg, yy:yy + h, xx:xx + w] == 1).reshape(-1))
        tabs = np.array(tabs)
        a = table_autocorr(tabs)
        L = tabs.shape[1]
        ac[wname] = {"L": L, "rho_at_cells": {int(c): rnd(a[c], 3) for c in (1, 2, 3, 4, 8, 16, 32, 64) if c < L},
                     "rho_at_fraction": {f: rnd(a[int(round(f * L)) % L], 3) for f in (1 / 64, 1 / 32, 1 / 16, 1 / 8, 1 / 4, 3 / 8, 0.5)}}
        # a law for W in 0..1 : offset fraction = 0.5 * W^p
        laws = {}
        for p in (1, 2, 3):
            laws[f"W^{p}"] = {w_: rnd(a[int(round(0.5 * w_ ** p * L)) % L], 3) for w_ in (0.1, 0.25, 0.5, 0.75, 1.0)}
        ac[wname]["law_rho"] = laws
    res["autocorr"] = ac
    # (4) candidate laws W -> offset, measured on renders: stereo correlation, mono loss, and the fundamental / 2nd / 3rd
    # harmonic of the mono sum against L (a held table, so that the harmonics are lines)
    laws = {"linear 0.5*W": lambda W, L: 0.5 * W, "cube 0.5*W^3": lambda W, L: 0.5 * W ** 3,
            "cube 0.25*W^3": lambda W, L: 0.25 * W ** 3, "cells 6*W^2 (window independent)": lambda W, L: 6 * W ** 2 / L}
    Ws = [0.1, 0.2, 0.3, 0.4, 0.5, 0.7, 1.0]
    res["laws"] = []
    for wname in ("16x16", "128x1"):
        tabs = crop_tables(stack, WINDOWS[wname])
        L = tabs.shape[1]
        for lname, fn in laws.items():
            offs = [fn(Wv, L) for Wv in Ws]
            heads = read_tables(tabs[gens], ti, n, HZ, 5.0, offsets=tuple([0.0] + offs))
            stat = read_tables(tabs[[G0 + 40]], np.array([0]), 2 * SR, HZ, 5.0, offsets=tuple([0.0] + offs))
            tt = np.arange(len(stat)) / SR
            win = np.hanning(len(stat))

            def amp(x, k):
                return abs(np.sum((x - x.mean()) * win * np.exp(-2j * np.pi * HZ * k * tt)))
            for i, Wv in enumerate(Ws):
                Lc, Rc = dc_block(heads[:, 0]), dc_block(heads[:, i + 1])
                fr_ = SR // 2
                rho = [float(np.corrcoef(Lc[j * fr_:(j + 1) * fr_], Rc[j * fr_:(j + 1) * fr_])[0, 1]) for j in range(len(Lc) // fr_)]
                ml = 20 * np.log10(np.sqrt(np.mean((0.5 * (Lc + Rc)) ** 2)) / np.sqrt(np.mean(Lc ** 2)))
                sL, sR = stat[:, 0], stat[:, i + 1]
                mono = 0.5 * (sL + sR)
                res["laws"].append({"window": wname, "law": lname, "W": Wv, "offset_fraction": rnd(offs[i], 5), "offset_cells": rnd(offs[i] * L, 2),
                                    "offset_ms_at_C2": rnd(offs[i] / HZ * 1000, 2), "rho_median": rnd(np.median(rho), 3),
                                    "mono_loss_db": rnd(ml, 2),
                                    "mono_vs_L_db_h1": rnd(20 * np.log10(max(amp(mono, 1), 1e-12) / amp(sL, 1)), 1),
                                    "mono_vs_L_db_h2": rnd(20 * np.log10(max(amp(mono, 2), 1e-12) / amp(sL, 2)), 1),
                                    "mono_vs_L_db_h3": rnd(20 * np.log10(max(amp(mono, 3), 1e-12) / amp(sL, 3)), 1)})
    # renders of the recommended law (cells 6 * W^2 on the 16x16 window): the second head offset by that many cells
    tabs = crop_tables(stack, WINDOWS["16x16"])
    for Wv in (0.3, 0.6, 1.0):
        off = 6 * Wv ** 2 / 256
        hh = read_tables(tabs[gens], ti, n, HZ, 5.0, offsets=(0.0, off))
        nm = f"c4_16x16_lawcells_W{int(round(Wv * 100)):03d}"
        write_wav(out, nm, np.stack([hh[:, 0], hh[:, 1]], 1), f"NW6 16x16 tuned C2 8 gen/s, Width {Wv} = {6 * Wv ** 2:.2f} cells (law 6*W^2)",
                  {"W": Wv, "offset_cells": 6 * Wv ** 2}, ti)
    res["wavs"] = out.wavs
    return res


# ======================================================================================== C5 ====


def one_pole_gain(target: np.ndarray, a_att: float, a_rel: float) -> np.ndarray:
    g = 1.0
    out = np.empty(len(target))
    ta = target.tolist()
    for i, t in enumerate(ta):
        g += (t - g) * (a_att if t < g else a_rel)
        out[i] = g
    return out


def limiter(x: np.ndarray, thr_db=-1.0, knee_db=6.0, att_ms=0.2, rel_ms=100.0, lookahead_ms=0.0):
    """Feed-forward peak limiter on a (n, 2) array (linked detector). Soft knee (knee_db 0 = hard). Gain recursion:
    fast attack, slow release, one pole each. lookahead_ms > 0: the input is delayed and the gain target is a running
    minimum over the look-ahead. Returns (y, gain)."""
    det = np.max(np.abs(x), axis=1)
    over = 20 * np.log10(np.maximum(det, 1e-9)) - thr_db
    if knee_db > 0:
        red = np.where(over <= -knee_db / 2, 0.0, np.where(over >= knee_db / 2, over, (over + knee_db / 2) ** 2 / (2 * knee_db)))
    else:
        red = np.maximum(over, 0.0)
    target = 10 ** (-red / 20)
    la = int(round(lookahead_ms * 1e-3 * SR))
    if la > 0:
        tp = np.concatenate([np.ones(la), target])
        target = np.lib.stride_tricks.sliding_window_view(tp, la + 1).min(axis=1)   # min over the last la + 1 targets
    a_att = 1 - np.exp(-1 / max(1.0, att_ms * 1e-3 * SR))
    a_rel = 1 - np.exp(-1 / (rel_ms * 1e-3 * SR))
    g = one_pole_gain(target, a_att, a_rel)
    if la > 0:
        xd = np.concatenate([np.zeros((la, x.shape[1])), x[:-la]])
        return xd * g[:, None], g
    return x * g[:, None], g


def oversampled_tanh(x: np.ndarray, os_: int) -> np.ndarray:
    if os_ == 1:
        return np.tanh(x)
    up = signal.resample_poly(x, os_, 1, axis=0)
    return signal.resample_poly(np.tanh(up), 1, os_, axis=0)


def chain(x: np.ndarray, drive_db: float, structure: str, trim_db: float = -18.0):
    """x: raw mono table render (n,). Returns (y (n,2), gain trace or None)."""
    s = np.stack([x, x], 1) * 10 ** ((trim_db + drive_db) / 20)
    s = dc_block(s)
    g = None
    if structure == "none":
        y = s
    elif structure == "lim_hard":
        y, g = limiter(s, -1.0, 0.0, 0.2, 100.0)
    elif structure == "lim_soft":
        y, g = limiter(s, -1.0, 6.0, 0.2, 100.0)
    elif structure == "lim_soft_la":
        y, g = limiter(s, -1.0, 6.0, 0.5, 100.0, lookahead_ms=1.0)
    elif structure == "tanh":
        y = np.tanh(s)
    elif structure == "tanh_lim":
        y, g = limiter(np.tanh(s), -1.0, 6.0, 0.2, 100.0)
    elif structure == "tanh4_lim":
        y, g = limiter(oversampled_tanh(s, 4), -1.0, 6.0, 0.2, 100.0)
    else:
        raise ValueError(structure)
    return np.clip(y, -1.0, 1.0), g


def inharm_share(x: np.ndarray, f0: float, nfft: int = 1 << 16) -> float:
    seg = x[-nfft:] * np.hanning(nfft)
    P = np.abs(np.fft.rfft(seg)) ** 2
    f = np.fft.rfftfreq(nfft, 1 / SR)
    binw = SR / nfft
    k = np.round(f / f0)
    near = np.abs(f - k * f0) <= 4 * binw
    near &= k >= 1
    return float(P[~near].sum() / P.sum())


def band_spec(x: np.ndarray) -> np.ndarray:
    mag, freqs = A.stft_mag(x.astype(np.float64))
    p = (mag ** 2).mean(axis=0)
    B = A.band_matrix(freqs)
    e = B @ p
    return 10 * np.log10(e + 1e-12)


def stage_c5(out_root: Path) -> dict:
    d = out_root / "c5"
    d.mkdir(parents=True, exist_ok=True)
    out = R3.Out(d)
    stack = sim(RULES["NW6"], G0 + 8 * 20 + 10)
    n = int(DUR * SR)
    rate = 8.0
    t = tick_times(rate, "coupled", DUR)
    gens = snap_gens(t, rate)
    ti = tick_samples(t)
    srcs = {}
    for name, w in (("hiss32x32", "32x32"), ("pitched16x16", "16x16"), ("strip128x1", "128x1")):
        tabs = crop_tables(stack, WINDOWS[w])
        srcs[name] = (read_tables(tabs[gens], ti, n), ti)
    # the gesture (window changes), 20 s, Rate 64 free, Sample 1/8
    nG = 20 * SR if not QUICK else 8 * SR
    stackg = sim(RULES["NW6"], G0 + 64 * 20 + 10)
    tg_ = tick_times(64.0, 4.0, nG / SR)
    gg = snap_gens(tg_, 64.0)
    Vg = weights_stack(stackg, None, gg, 64.0, "plain", "gen", 0, None)
    roig = roi_per_sample(gesture_roi(H, 32), nG)
    srcs["gesture"] = (read_snap(Vg, tick_samples(tg_), nG, roig), tick_samples(tg_))
    # static (held) tables for the harmonic test
    held = {}
    for name, w in (("hiss32x32", "32x32"), ("pitched16x16", "16x16"), ("strip128x1", "128x1")):
        tabs = crop_tables(stack, WINDOWS[w])
        held[name] = read_tables(tabs[[G0 + 40]], np.array([0]), 4 * SR)
    res = {"rows": [], "inharm": [], "pumping": []}
    drives = [0, 6, 12, 18, 24]
    structs = ["none", "lim_hard", "lim_soft", "lim_soft_la", "tanh", "tanh_lim", "tanh4_lim"]
    audition = 10 ** (-9 / 20)
    for sname, (x, tk) in srcs.items():
        ds = drives if sname != "gesture" else [0, 12, 24]
        for st in structs:
            for dr in ds:
                y, g = chain(x, dr, st)
                lin = dc_block(np.stack([x, x], 1) * 10 ** ((-18 + dr) / 20))
                rms = float(np.sqrt(np.mean(y ** 2)))
                peak = float(np.max(np.abs(y)))
                # spectral change: gain-matched to the linear reference (same RMS), 40-band dB difference
                ref = lin * (rms / max(np.sqrt(np.mean(lin ** 2)), 1e-12))
                spec_d = float(np.mean(np.abs(band_spec(y.mean(axis=1)) - band_spec(ref.mean(axis=1)))))
                rec = {"source": sname, "structure": st, "drive_db": dr, "rms_dbfs": rnd(20 * np.log10(max(rms, 1e-12)), 2),
                       "peak_dbfs": rnd(20 * np.log10(max(peak, 1e-12)), 2), "crest_db": rnd(20 * np.log10(max(peak, 1e-12) / max(rms, 1e-12)), 2),
                       "clipped_fraction": rnd(float(np.mean(np.abs(y[:, 0]) >= 0.9999)), 5), "spec_change_db": rnd(spec_d, 2)}
                # input RMS before nonlinearity, for the level gain
                rec["lin_rms_dbfs"] = rnd(20 * np.log10(max(float(np.sqrt(np.mean(lin ** 2))), 1e-12)), 2)
                if g is not None:
                    gr = -20 * np.log10(np.maximum(g, 1e-9))
                    rec.update({"gr_mean_db": rnd(gr.mean(), 2), "gr_p95_db": rnd(np.percentile(gr, 95), 2), "gr_max_db": rnd(gr.max(), 2)})
                    # pumping at snapshot changes: mean |GR step| within 5 ms of a tick vs elsewhere
                    w = int(0.005 * SR)
                    dgr = np.abs(np.diff(gr, prepend=gr[0]))
                    mask = np.zeros(len(gr), dtype=bool)
                    for c in tk:
                        if 0 < c < len(gr) - w:
                            mask[c:c + w] = True
                    rec["gr_step_at_ticks_db_per_ms"] = rnd(float(dgr[mask].mean() * 48), 3) if mask.any() else None
                    rec["gr_step_elsewhere_db_per_ms"] = rnd(float(dgr[~mask].mean() * 48), 3)
                    # level steadiness: 50 ms RMS spread
                    fr = int(0.05 * SR)
                    nfr = len(y) // fr
                    lev = 10 * np.log10(np.mean(y[:nfr * fr, 0].reshape(nfr, fr) ** 2, axis=1) + 1e-12)
                    levi = 10 * np.log10(np.mean(lin[:nfr * fr, 0].reshape(nfr, fr) ** 2, axis=1) + 1e-12)
                    rec["level_std_db_out"] = rnd(lev.std(), 2)
                    rec["level_std_db_in"] = rnd(levi.std(), 2)
                res["rows"].append(rec)
    # audition renders: fixed -9 dB offset, absolute level kept
    aud = [("c5_pitched16x16_lim_soft_d12", "pitched16x16", "lim_soft", 12), ("c5_pitched16x16_tanh_lim_d12", "pitched16x16", "tanh_lim", 12),
           ("c5_hiss32x32_lim_soft_d12", "hiss32x32", "lim_soft", 12), ("c5_hiss32x32_tanh_lim_d24", "hiss32x32", "tanh_lim", 24),
           ("c5_strip128x1_tanh_lim_d18", "strip128x1", "tanh_lim", 18), ("c5_gesture_lim_soft_d12", "gesture", "lim_soft", 12),
           ("c5_pitched16x16_none_d12", "pitched16x16", "none", 12)]
    res["wavs"] = {}
    for nm, sname, st, dr in aud:
        y, g = chain(srcs[sname][0], dr, st)
        y = y * audition
        p = d / f"{nm}.wav"
        sf.write(p, y.astype(np.float32), SR, subtype="PCM_24")
        ok, hl = health_line(p)
        res["wavs"][nm] = {"health_ok": ok, "m4l_analyze_health": hl, "sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
                           "description": f"{sname} through {st}, Drive +{dr} dB, trim -18 dB, audition offset -9 dB (no peak normalisation)"}
    # harmonic purity of the nonlinearity (held table, f0 = C2)
    for sname, x in held.items():
        base = inharm_share(x, HZ)
        for dr in (6, 12, 18, 24):
            sc = x * 10 ** ((-18 + dr) / 20)
            lin_share = inharm_share(sc, HZ)
            row = {"source": sname, "drive_db": dr, "linear_inharm_db": rnd(10 * np.log10(lin_share + 1e-20), 1)}
            for os_ in (1, 2, 4, 8):
                row[f"tanh_os{os_}_inharm_db"] = rnd(10 * np.log10(inharm_share(oversampled_tanh(sc[:, None], os_)[:, 0], HZ) + 1e-20), 1)
            y, _ = limiter(np.stack([sc, sc], 1), -1.0, 6.0, 0.2, 100.0)
            row["lim_soft_inharm_db"] = rnd(10 * np.log10(inharm_share(y[:, 0], HZ) + 1e-20), 1)
            y, _ = limiter(oversampled_tanh(np.stack([sc, sc], 1), 1), -1.0, 6.0, 0.2, 100.0)
            row["tanh_lim_inharm_db"] = rnd(10 * np.log10(inharm_share(y[:, 0], HZ) + 1e-20), 1)
            y, _ = limiter(oversampled_tanh(np.stack([sc, sc], 1), 4), -1.0, 6.0, 0.2, 100.0)
            row["tanh4_lim_inharm_db"] = rnd(10 * np.log10(inharm_share(y[:, 0], HZ) + 1e-20), 1)
            res["inharm"].append(row)
    return res


# ======================================================================================== figures ====


def stage_figs(out_root: Path, R: dict) -> dict:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    files = []
    rows = [r for r in R["c1"]["rows"] if r["rule"] == "NW6" and r["window"] == "16x16"]
    fig, ax = plt.subplots(1, 3, figsize=(15, 4.2), dpi=90)
    for lab in ("coupled", "1/4", "1/8", "1/16", "1/32"):
        sel = sorted([r for r in rows if r["sample"] == lab], key=lambda r: r["rate"])
        ax[0].plot([r["rate"] for r in sel], [r["pitched"] for r in sel], "o-", label=f"Sample {lab}")
        ax[1].plot([r["rate"] for r in sel], [r["flux"] for r in sel], "o-", label=f"Sample {lab}")
        ax[2].plot([r["dG_mean"] for r in sel], [r["dist_db_mean"] for r in sel], "o-", label=f"Sample {lab}")
    for a, t, xl in zip(ax, ["pitched fraction", "spectral flux (audio)", "spectral step between snapshots (dB)"], ["Rate (gen/s)", "Rate (gen/s)", "generations between snapshots"]):
        a.set_xscale("log")
        a.set_title(t, fontsize=9)
        a.set_xlabel(xl)
        a.grid(alpha=0.3)
    ax[0].legend(fontsize=7)
    fig.suptitle("C1: NW6, 16x16, tuned C2, 120 BPM", fontsize=10)
    fig.tight_layout()
    p = out_root / "fig_c1_clocks.png"
    fig.savefig(p)
    plt.close(fig)
    files.append(p.name)
    fig, ax = plt.subplots(1, 3, figsize=(15, 4.2), dpi=90)
    for rule, v in R["decor"].items():
        ax[0].plot(LAGS, [v["r_cell"][str(g)] for g in LAGS], "o-", label=rule)
        ax[1].plot(LAGS, [v["ham"][str(g)] for g in LAGS], "o-", label=rule)
        ax[2].plot(LAGS, [v["dist_db"][str(g)] for g in LAGS], "o-", label=rule)
    for a, t in zip(ax, ["cell correlation r (interior)", "16x16 window: fraction of cells different", "16x16 window: spectral distance (dB)"]):
        a.set_xscale("log")
        a.set_title(t, fontsize=9)
        a.set_xlabel("lag in generations")
        a.grid(alpha=0.3)
    ax[0].legend(fontsize=8)
    fig.tight_layout()
    p = out_root / "fig_decorrelation.png"
    fig.savefig(p)
    plt.close(fig)
    files.append(p.name)
    fig, ax = plt.subplots(1, 3, figsize=(15, 4.2), dpi=90)
    for wname in ("16x16", "32x8", "128x1"):
        sel = [r for r in R["c4"]["fraction"] if r["window"] == wname and r["offset_fraction"] > 0]
        ax[0].plot([r["offset_cells"] for r in sel], [r["rho_median"] for r in sel], "o-", label=wname)
        ax[1].plot([r["offset_fraction"] for r in sel], [r["mono_loss_db_median"] for r in sel], "o-", label=wname)
    sel = [r for r in R["c4"]["laws"] if r["window"] == "16x16"]
    for lname in sorted({r["law"] for r in sel}):
        ss = [r for r in sel if r["law"] == lname]
        ax[2].plot([r["W"] for r in ss], [r["rho_median"] for r in ss], "o-", label=lname)
    ax[0].set_xscale("log")
    ax[0].set_title("L/R correlation vs offset in cells", fontsize=9)
    ax[1].set_xscale("log")
    ax[1].set_title("mono loss (dB) vs offset fraction", fontsize=9)
    ax[2].set_title("L/R correlation vs the Width knob (16x16)", fontsize=9)
    for a in ax:
        a.grid(alpha=0.3)
    ax[0].legend(fontsize=8)
    ax[2].legend(fontsize=7)
    fig.tight_layout()
    p = out_root / "fig_width.png"
    fig.savefig(p)
    plt.close(fig)
    files.append(p.name)
    fig, ax = plt.subplots(1, 3, figsize=(15, 4.2), dpi=90)
    for st in ("none", "lim_hard", "lim_soft", "lim_soft_la", "tanh", "tanh_lim"):
        sel = sorted([r for r in R["c5"]["rows"] if r["source"] == "pitched16x16" and r["structure"] == st], key=lambda r: r["drive_db"])
        ax[0].plot([r["drive_db"] for r in sel], [r["rms_dbfs"] for r in sel], "o-", label=st)
        ax[1].plot([r["drive_db"] for r in sel], [r["crest_db"] for r in sel], "o-", label=st)
        ax[2].plot([r["drive_db"] for r in sel], [r["spec_change_db"] for r in sel], "o-", label=st)
    for a, t in zip(ax, ["output RMS (dBFS)", "crest factor (dB)", "spectral change vs linear gain (dB, 40 bands)"]):
        a.set_title(t, fontsize=9)
        a.set_xlabel("Drive (dB)")
        a.grid(alpha=0.3)
    ax[0].legend(fontsize=7)
    fig.suptitle("C5: pitched 16x16 source, trim -18 dB", fontsize=10)
    fig.tight_layout()
    p = out_root / "fig_c5_output.png"
    fig.savefig(p)
    plt.close(fig)
    files.append(p.name)
    return {"files": files}


# ======================================================================================== tables ====


def md_table(title, header, rows):
    s = [f"\n### {title}\n", "| " + " | ".join(header) + " |", "|" + "---|" * len(header)]
    for r in rows:
        s.append("| " + " | ".join("" if v is None else str(v) for v in r) + " |")
    return s


def make_tables(R: dict) -> list[str]:
    md = []
    if "c1" in R:
        rows = R["c1"]["rows"]
        for rule in ("NW6", "NE7", "SE6", "NW8"):
            for wname in ("16x16", "32x8", "128x1"):
                sel = [r for r in rows if r["rule"] == rule and r["window"] == wname]
                if not sel:
                    continue
                md += md_table(f"C1 {rule} {wname}", ["Rate /s", "Sample", "ticks/s", "dG mean", "repeat", "Hamming", "dist dB", "pitched",
                                                      "f0 err cents", "f0 IQR cents", "centroid Hz", "oct std", "flux", "click pct", ">p95", "raw RMS dBFS"],
                               [[r["rate"], r["sample"], r["ticks_per_s"], r.get("dG_mean"), r.get("repeat_fraction"), r.get("hamming_mean"),
                                 r.get("dist_db_mean"), r["pitched"], r["f0_err_cents"], r["f0_iqr_cents"], r["centroid_hz"], r["centroid_oct_std"],
                                 r["flux"], r["click_pct_med"], r["click_above_p95"], r["raw_rms_dbfs"]] for r in sel])
    if "decor" in R:
        dc = R["decor"]
        md += md_table("Decorrelation (generations)", ["Rule", "r cell < 1/e", "r cell < 0.1", "spectral dist 50 %", "spectral dist 90 %", "Hamming 90 %",
                                                        "D_inf dB", "D_far dB", "Hamming_inf", "best return lag", "its Hamming", "r(1)", "r plateau (G>=64)"],
                       [[k, rnd(v["G_r_1e"], 1), rnd(v["G_r_01"], 1), rnd(v["G_dist_50"], 1), rnd(v["G_dist_90"], 1), rnd(v["G_ham_90"], 1),
                         rnd(v["d_inf_db"], 2), rnd(v["d_far_db"], 2), rnd(v["ham_inf"], 3), v["best_return_lag"], rnd(v["best_return_ham"], 3),
                         rnd(v["r_cell"]["1"], 3), rnd(v["r_plateau"], 3)] for k, v in dc.items()])
        for k, v in dc.items():
            md += md_table(f"Decorrelation curve {k}", ["lag G", "cell r", "Hamming", "spectral dist dB"],
                           [[g, rnd(v["r_cell"][str(g)], 3), rnd(v["ham"][str(g)], 3), rnd(v["dist_db"][str(g)], 2)] for g in LAGS])
    if "c2" in R:
        c2 = R["c2"]
        md += md_table("C2a Sample faster than Rate", ["case", "snapshots", "repeat", "dG mean", "dist dB", "max diff vs coupled", "rms diff dB", "delay mean/max/std ms"],
                       [[r["case"], r["snapshots"], r["repeat_fraction"], r["dG_mean"], r["dist_db_mean"], r["max_abs_diff_vs_coupled"],
                         r["rms_diff_vs_coupled_db"], None if not r["delay"] else f'{r["delay"]["mean_ms"]}/{r["delay"]["max_ms"]}/{r["delay"]["std_ms"]}'] for r in c2["a_sample_faster"]])
        md += md_table("C2a tempo drift (Rate free 8/s, Sample 1/16 synced)", ["BPM", "Sample /s", "dG histogram"],
                       [[r["bpm"], r["sample_per_s"], r["dG_values"]] for r in c2["a_tempo_drift_rate8_free_sample_1_16"]])
        md += md_table("C2b Live loop", ["case", "identical snapshot gens", "mean spectral distance dB"],
                       [[r["case"], r["identical_snapshot_generations"], r["mean_spectral_distance_db"]] for r in c2["b_loops"]["cases"]])
        md.append(f"\nUnrelated pair distance: {c2['b_loops']['unrelated_pair_distance_db']} dB\n")
        md += md_table("C2e crossfade", ["case", "xfade ms", "pitched", "click pct med", ">p95", "centroid Hz", "flux"],
                       [[r["case"], r["xfade_ms"], r["pitched"], r["click_pct_med"], r["click_above_p95"], r["centroid_hz"], r["flux"]] for r in c2["e_xfade"]])
        md += md_table("C2d Step", ["case", "steps", "not heard on their own", "delay mean ms", "delay max ms"],
                       [[r["case"], r["steps"], r["steps_not_heard_on_their_own"], r["delay_ms_mean"], r["delay_ms_max"]] for r in c2["d_step"]])
        md.append("\nC2c Hold: " + json.dumps({k: v for k, v in c2["c_hold"].items() if k != "whole"}) + "\n")
    if "c3" in R:
        md += md_table("C3 " + R["c3"]["setting"], ["scenario", "weight", "count", "K", "rate", "sample", "raw RMS dBFS", "flatness", "centroid", "pitched",
                                                    "between", "zero", "silence", "segment RMS dBFS", "click >p95"],
                       [[r["scenario"], r["weight"], r["count"], r["K"], r["rate"], r["sample"], r["raw_rms_dbfs"], r["flatness"], r["centroid_hz"], r["pitched"],
                         r["frac_between"], r["frac_zero"], r["silence"], r["seg_rms_dbfs"], r["click_above_p95"]] for r in R["c3"]["rows"]])
    if "c4" in R:
        md += md_table("C4 Width as a fraction of the table", ["window", "offset", "cells", "ms @C2", "rho med", "rho min", "mono loss dB med", "mono loss dB min",
                                                              "L f0", "R f0", "mono f0", "mono pitched", "L centroid", "mono centroid"],
                       [[r["window"], r["offset_fraction"], r["offset_cells"], r["offset_ms_at_C2"], r["rho_median"], r["rho_min"], r["mono_loss_db_median"],
                         r["mono_loss_db_min"], r["L_f0"], r["R_f0"], r["mono_f0"], r["mono_pitched"], r["L_centroid_hz"], r["mono_centroid_hz"]] for r in R["c4"]["fraction"]])
        md += md_table("C4 rows law", ["window", "rows", "offset fraction", "note"],
                       [[r["window"], r["rows"], r["offset_fraction"], r["note"]] for r in R["c4"]["rows_law"]])
        md += md_table("C4 candidate laws (rendered)", ["window", "law", "W", "offset", "cells", "ms @C2", "rho", "mono loss dB", "mono h1 dB", "h2", "h3"],
                       [[r["window"], r["law"], r["W"], r["offset_fraction"], r["offset_cells"], r["offset_ms_at_C2"], r["rho_median"], r["mono_loss_db"],
                         r["mono_vs_L_db_h1"], r["mono_vs_L_db_h2"], r["mono_vs_L_db_h3"]] for r in R["c4"]["laws"]])
        for k, v in R["c4"]["autocorr"].items():
            md.append(f"\nTable autocorrelation {k} (L={v['L']}): at cells {v['rho_at_cells']}; at fractions {v['rho_at_fraction']}; laws {v['law_rho']}\n")
    if "c5" in R:
        md += md_table("C5 output stage", ["source", "structure", "drive", "RMS dBFS", "peak dBFS", "crest dB", "clipped", "spec change dB", "GR mean", "GR p95", "GR max",
                                           "GR step at ticks /ms", "GR step elsewhere /ms", "lvl std out/in dB"],
                       [[r["source"], r["structure"], r["drive_db"], r["rms_dbfs"], r["peak_dbfs"], r["crest_db"], r["clipped_fraction"], r["spec_change_db"],
                         r.get("gr_mean_db"), r.get("gr_p95_db"), r.get("gr_max_db"), r.get("gr_step_at_ticks_db_per_ms"), r.get("gr_step_elsewhere_db_per_ms"),
                         None if "level_std_db_out" not in r else f'{r["level_std_db_out"]}/{r["level_std_db_in"]}'] for r in R["c5"]["rows"]])
        md += md_table("C5 inharmonic share (dB rel. total) of a held table", ["source", "drive", "linear", "tanh 1x", "tanh 2x", "tanh 4x", "tanh 8x", "soft limiter",
                                                                              "tanh 1x + lim", "tanh 4x + lim"],
                       [[r["source"], r["drive_db"], r["linear_inharm_db"], r["tanh_os1_inharm_db"], r["tanh_os2_inharm_db"], r["tanh_os4_inharm_db"],
                         r["tanh_os8_inharm_db"], r["lim_soft_inharm_db"], r["tanh_lim_inharm_db"], r["tanh4_lim_inharm_db"]] for r in R["c5"]["inharm"]])
    return md


# ======================================================================================== main ====


def main(argv=None) -> int:
    global OUT, QUICK, WORKERS
    ap = argparse.ArgumentParser(description="Round 4: two clocks, Width, limiter (see module docstring).")
    ap.add_argument("stages", nargs="*", default=["check", "c1", "decor", "c2", "c3", "c4", "c5", "figs", "tables"])
    ap.add_argument("--out", default=str(DEFAULT_OUT))
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--worker", nargs=3, metavar=("FUNC", "IN", "OUT"), help="internal: run one task of pmap")
    a = ap.parse_args(argv)
    OUT = Path(a.out)
    QUICK = a.quick
    WORKERS = max(1, min(4, a.workers))
    if a.worker:
        fn = {"c1_rule": c1_rule, "decor_rule": decor_rule}[a.worker[0]]
        Path(a.worker[2]).write_text(jdump(fn(json.loads(Path(a.worker[1]).read_text()))))
        return 0
    OUT.mkdir(parents=True, exist_ok=True)
    jp = OUT / "round4.json"
    R = json.loads(jp.read_text()) if jp.exists() else {}
    fns = {"check": lambda: check(), "c1": lambda: stage_c1(OUT), "decor": lambda: stage_decor(), "c2": lambda: stage_c2(OUT),
           "c3": lambda: stage_c3(OUT), "c4": lambda: stage_c4(OUT), "c5": lambda: stage_c5(OUT),
           "figs": lambda: stage_figs(OUT, R)}
    for st in a.stages:
        t0 = time.time()
        print(f"== {st}", flush=True)
        if st == "tables":
            md = make_tables(R)
            (OUT / "tables.md").write_text("\n".join(md) + "\n")
            print("tables.md written", len(md), "lines")
            continue
        R[st] = fns[st]()
        # int keys of the decorrelation dicts become strings in JSON; harmless
        jp.write_text(jdump(R))
        print(f"   {st} done in {time.time() - t0:.0f} s", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
