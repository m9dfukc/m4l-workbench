#!/usr/bin/env python3
"""Design check of tg's reverb on the numerical reference (reverb_ref.py). Never plays audio.

    UV_CACHE_DIR=.uv-cache uv run --project tools python devices/tg/test/reverb/check_reverb.py \
        [--out build/tg/reverb] [--quick] [--jobs N]

Checks (numbers go to OUT/results.json, a summary to OUT/summary.txt and stdout; exit 1 on a failure):
  corners   every corner of Size/Decay/Mod/Lo Cut/Hi Cut at 44.1, 48 and 96 kHz: finite, bounded, the
            tail does not grow after the input stops
  rt60      impulse response decay time (Schroeder integration) against the RT formula
  dc        silence in -> silence out, no DC in the tail, a DC input stays bounded
  sweeps    Size and Decay jumping under full modulation with noise running: finite and bounded
  mix0      Mix 0 with Boost off returns the input bit for bit
  reset     a reset reproduces a fresh start exactly (the rings are not cleared, only aged out)
  cross     an impulse on L reaches the R wet output after the L loop delay (the figure of eight)
  levels    loop levels with full-scale noise and with a sine held on a resonance; the same sine
            at 1/40 of the limiter's threshold (26214 times full scale) must run into the feedback
            limiter and stay below its bound
"""

from __future__ import annotations

import argparse
import itertools
import json
import math
import sys
import time
from multiprocessing import Pool
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from reverb_ref import LIM, TgReverb, delay_ms, rt_ms  # noqa: E402


def noise(n: int, seed: int) -> np.ndarray:
    return np.random.default_rng(seed).uniform(-1.0, 1.0, n)


def db(x: float) -> float:
    return 20.0 * math.log10(x) if x > 0 else -999.0


def rms(a: np.ndarray) -> float:
    return float(np.sqrt(np.mean(np.square(a)))) if len(a) else 0.0


# ---------------------------------------------------------------- corners
def run_corner(job):
    sr, size, decay, mod, lo, hi, secs = job
    n = int(sr * secs)
    b0, b1 = int(0.1 * sr), int(0.4 * sr)
    xl = np.zeros(n)
    xr = np.zeros(n)
    xl[0] = 1.0
    xl[b0:b1] = noise(b1 - b0, 11)
    xr[b0:b1] = noise(b1 - b0, 12)
    rv = TgReverb(sr)
    ol, orr = rv.process(xl.tolist(), xr.tolist(), size=size, decay=decay, mod=mod, mix=1.0,
                         locut=lo, hicut=hi, boost=1.0)
    o = np.array([ol, orr])
    q = int(0.25 * sr)
    burst = rms(o[:, b0:b1])
    mid = rms(o[:, b1 + q:b1 + 2 * q])
    tail = rms(o[:, -q:])
    return {
        "sr": sr, "size": size, "decay": decay, "mod": mod, "locut": lo, "hicut": hi,
        "finite": bool(np.all(np.isfinite(o))), "peak_out": float(np.max(np.abs(o))),
        "peak_loop": rv.peak_loop, "lim_hits": rv.lim_hits,
        "burst_db": db(burst), "mid_db": db(mid), "tail_db": db(tail),
    }


# ---------------------------------------------------------------- rt60
def run_rt60(job):
    sr, size, decay, lo, hi = job
    rt = rt_ms(decay) / 1000.0
    dl, dr = delay_ms(size)
    ratio = (sum(dl) + sum(dr)) / (dl[3] + dr[3])
    pred = rt * ratio
    secs = min(pred * 1.0 + 1.0, 40.0)
    n = int(sr * secs)
    x = [0.0] * n
    x[0] = 1.0
    rv = TgReverb(sr)
    ol, orr = rv.process(x, x, size=size, decay=decay, mod=0.0, mix=1.0, locut=lo, hicut=hi, boost=0.0)
    e = np.square(np.array(ol)) + np.square(np.array(orr))
    edc = np.cumsum(e[::-1])[::-1]
    edc_db = 10.0 * np.log10(edc / edc[0] + 1e-300)
    i5 = int(np.argmax(edc_db <= -5.0))
    i35 = int(np.argmax(edc_db <= -35.0))
    t60 = None
    if i35 > i5 > 0:
        t = np.arange(i5, i35) / sr
        slope = np.polyfit(t, edc_db[i5:i35], 1)[0]
        t60 = -60.0 / slope
    return {"sr": sr, "size": size, "decay": decay, "locut": lo, "hicut": hi, "rt_formula_s": rt,
            "t60_pred_s": pred, "t60_meas_s": t60, "ratio_meas": (t60 / rt) if t60 else None,
            "ratio_pred": ratio, "render_s": secs}


# ---------------------------------------------------------------- sweeps
def run_sweep(job):
    name, sr, secs = job
    n = int(sr * secs)
    xl, xr = noise(n, 21), noise(n, 22)
    rng = np.random.default_rng(5)
    size = np.zeros(n)
    decay = np.full(n, 120.0)
    mod = np.full(n, 2.0)
    if name == "size_toggle_150ms":
        size[:] = np.where((np.arange(n) // int(0.15 * sr)) % 2 == 0, -48.0, 60.0)
    elif name == "size_random_20ms":
        k = int(0.02 * sr)
        size[:] = np.repeat(rng.uniform(-48, 60, n // k + 1), k)[:n]
    elif name == "size_random_per_sample":
        size[:] = rng.uniform(-48, 60, n)
    elif name == "size_ramp_up_down_1s":
        size[:] = -48.0 + 108.0 * np.abs(((np.arange(n) / sr) % 2.0) - 1.0)
    elif name == "decay_toggle_50ms":
        size[:] = 0.0
        decay[:] = np.where((np.arange(n) // int(0.05 * sr)) % 2 == 0, 0.0, 120.0)
    elif name == "all_random_10ms":
        k = int(0.01 * sr)
        size[:] = np.repeat(rng.uniform(-48, 60, n // k + 1), k)[:n]
        decay[:] = np.repeat(rng.uniform(0, 120, n // k + 1), k)[:n]
        mod[:] = np.repeat(rng.uniform(0, 2, n // k + 1), k)[:n]
    elif name == "small_room_mod2_long":
        size[:] = -48.0
    else:
        raise ValueError(name)
    rv = TgReverb(sr)
    ol, orr = rv.process(xl.tolist(), xr.tolist(), size=size.tolist(), decay=decay.tolist(),
                         mod=mod.tolist(), mix=1.0, locut=0.0, hicut=0.0, boost=1.0)
    o = np.array([ol, orr])
    return {"name": name, "sr": sr, "seconds": secs, "finite": bool(np.all(np.isfinite(o))),
            "peak_out": float(np.max(np.abs(o))), "rms_out": rms(o), "peak_loop": rv.peak_loop,
            "lim_hits": rv.lim_hits}


# ---------------------------------------------------------------- levels
def run_level(job):
    kind, sr, size, decay, secs = job
    n = int(sr * secs)
    if kind == "noise":
        xl, xr = noise(n, 31), noise(n, 32)
    else:  # a sine on a resonance of the loop: the frequency whose round trip is a whole number of cycles
        dl, dr = delay_ms(size)
        loop_s = (sum(dl) + sum(dr)) / 1000.0 + 1.0 / sr
        f = round(1000.0 * loop_s) / loop_s
        amp = LIM / 40.0 if kind == "sine_big" else 1.0     # far above the engine, to reach the limiter
        xl = amp * np.sin(2 * np.pi * f * np.arange(n) / sr)
        xr = xl.copy()
    rv = TgReverb(sr)
    ol, orr = rv.process(xl.tolist(), xr.tolist(), size=size, decay=decay, mod=0.0, mix=1.0,
                         locut=0.0, hicut=0.0, boost=1.0)
    o = np.array([ol, orr])
    return {"kind": kind, "sr": sr, "size": size, "decay": decay, "seconds": secs,
            "finite": bool(np.all(np.isfinite(o))), "peak_out": float(np.max(np.abs(o))),
            "rms_out": rms(o), "peak_loop": rv.peak_loop, "lim_hits": rv.lim_hits}


# ---------------------------------------------------------------- single checks
def check_dc(sr=48000):
    res = {}
    n = sr
    rv = TgReverb(sr)
    ol, orr = rv.process([0.0] * n, [0.0] * n, size=0, decay=120, mod=2.0, mix=1.0, boost=1.0)
    res["silence_peak"] = float(max(np.max(np.abs(ol)), np.max(np.abs(orr))))
    # zero-mean burst, long decay: the mean of the tail against its rms
    n = sr * 6
    x = np.zeros(n)
    y = np.zeros(n)
    b = int(0.5 * sr)
    x[:b] = noise(b, 41) - np.mean(noise(b, 41))
    y[:b] = noise(b, 42) - np.mean(noise(b, 42))
    rv = TgReverb(sr)
    ol, orr = rv.process(x.tolist(), y.tolist(), size=0, decay=96, mod=0.5, mix=1.0, boost=1.0)
    t = np.array([ol, orr])[:, 3 * sr:]
    res["tail_mean_over_rms"] = float(np.max(np.abs(np.mean(t, axis=1))) / max(rms(t), 1e-300))
    res["tail_rms_db"] = db(rms(t))
    # a DC input of 1.0 for 3 s at the longest decay, then 3 s of silence
    n = sr * 6
    x = np.zeros(n)
    x[:3 * sr] = 1.0
    rv = TgReverb(sr)
    ol, orr = rv.process(x.tolist(), x.tolist(), size=0, decay=120, mod=0.0, mix=1.0, boost=0.0)
    o = np.array([ol, orr])
    res["dc_in_peak_out"] = float(np.max(np.abs(o)))
    res["dc_in_peak_loop"] = rv.peak_loop
    res["dc_in_lim_hits"] = rv.lim_hits
    res["dc_in_finite"] = bool(np.all(np.isfinite(o)))
    res["dc_in_end_abs"] = float(np.max(np.abs(o[:, -1])))
    # the same with Lo Cut 6 dB: the loop's DC gain drops by 12 dB per round trip
    rv = TgReverb(sr)
    ol, orr = rv.process(x.tolist(), x.tolist(), size=0, decay=120, mod=0.0, mix=1.0, locut=6.0, boost=0.0)
    res["dc_in_locut6_peak_out"] = float(max(np.max(np.abs(ol)), np.max(np.abs(orr))))
    return res


def check_mix0(sr=48000):
    n = sr // 2
    x, y = noise(n, 51).tolist(), noise(n, 52).tolist()
    rv = TgReverb(sr)
    ol, orr = rv.process(x, y, size=24, decay=96, mod=2.0, mix=0.0, locut=3, hicut=3, boost=0.0)
    ident = ol == x and orr == y
    # Mix moved to 0 mid-render: identical again once the 100 ms ramp has landed
    mixs = [1.0] * (n // 2) + [0.0] * (n - n // 2)
    rv = TgReverb(sr)
    ol, orr = rv.process(x, y, size=24, decay=96, mod=2.0, mix=mixs, boost=0.0)
    k = n // 2 + int(0.1 * sr) + 1
    return {"identical": bool(ident), "identical_after_ramp": bool(ol[k:] == x[k:] and orr[k:] == y[k:])}


def check_reset(sr=48000):
    n = sr
    x, y = noise(n, 61).tolist(), noise(n, 62).tolist()
    kw = dict(size=36, decay=96, mod=2.0, mix=0.7, locut=3, hicut=6, boost=1.0)
    a = TgReverb(sr).process(x, y, **kw)
    rv = TgReverb(sr)
    rv.process(noise(n, 63).tolist(), noise(n, 64).tolist(), size=60, decay=120, mod=1.0, mix=1.0)
    rst = [1.0] + [0.0] * (n - 1)
    b = rv.process(x, y, rst=rst, **kw)
    return {"identical": bool(a[0] == b[0] and a[1] == b[1])}


def check_cross(sr=48000):
    n = sr // 2
    x = [0.0] * n
    x[0] = 1.0
    out = {}
    for size in (0, 24):
        rv = TgReverb(sr)
        ol, orr = rv.process(x, [0.0] * n, size=size, decay=60, mod=0.0, mix=1.0, boost=0.0)
        first_r = next((i for i, v in enumerate(orr) if v != 0.0), None)
        first_l = next((i for i, v in enumerate(ol) if v != 0.0), None)
        d4l = delay_ms(size)[0][3] * sr / 1000.0
        out[f"size_{size}"] = {"first_l": first_l, "first_r": first_r,
                               "expected_first_r": math.floor(d4l) + 1, "d4l_samples": d4l}
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="build/tg/reverb", help="output folder (default build/tg/reverb)")
    ap.add_argument("--quick", action="store_true", help="48 kHz corners only, short decay-time list")
    ap.add_argument("--jobs", type=int, default=8, help="worker processes (default 8)")
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    rates = [48000] if args.quick else [44100, 48000, 96000]
    corners = [(sr, s, d, m, lo, hi, 3.0 if sr == 48000 else 2.0)
               for sr in rates
               for s, d, m, lo, hi in itertools.product((-48, 60), (0, 120), (0, 2), (0, 30), (0, 30))]
    rt_jobs = [(48000, 0, 24, 0, 0), (48000, 0, 36, 0, 0), (48000, 0, 48, 0, 0), (48000, -24, 24, 0, 0),
               (48000, 24, 48, 0, 0), (48000, 0, 48, 0, 6), (48000, 0, 48, 6, 0), (48000, 0, 48, 6, 6)]
    if not args.quick:
        rt_jobs += [(48000, 0, 60, 0, 0), (48000, 24, 60, 0, 0), (48000, 48, 72, 0, 0), (48000, 12, 48, 0, 0),
                    (44100, 0, 48, 0, 0), (96000, 0, 48, 0, 0), (48000, 12, 36, 0, 0), (48000, 12, 36, 0, 6)]
    sweeps = [(nm, 48000, 4.0) for nm in ("size_toggle_150ms", "size_random_20ms", "size_random_per_sample",
                                          "size_ramp_up_down_1s", "decay_toggle_50ms", "all_random_10ms",
                                          "small_room_mod2_long")]
    if not args.quick:
        sweeps += [("size_toggle_150ms", 44100, 3.0), ("size_toggle_150ms", 96000, 3.0),
                   ("all_random_10ms", 96000, 3.0), ("all_random_10ms", 44100, 3.0)]
    levels = [("noise", 48000, s, d, 4.0) for s, d in ((-48, 120), (0, 120), (60, 120), (0, 60), (24, 60))]
    levels += [("sine", 48000, -48, 120, 6.0), ("sine", 48000, 0, 120, 6.0), ("sine", 48000, 0, 60, 6.0),
               ("sine_big", 48000, -48, 120, 6.0)]

    with Pool(args.jobs) as pool:
        r_corners = pool.map(run_corner, corners)
        r_rt = pool.map(run_rt60, rt_jobs)
        r_sweeps = pool.map(run_sweep, sweeps)
        r_levels = pool.map(run_level, levels)
    r_dc = check_dc()
    r_mix0 = check_mix0()
    r_reset = check_reset()
    r_cross = check_cross()

    fails = []
    for r in r_corners:
        tag = f"corner sr {r['sr']} size {r['size']} decay {r['decay']} mod {r['mod']} lo {r['locut']} hi {r['hicut']}"
        if not r["finite"]:
            fails.append(tag + ": not finite")
        if r["peak_loop"] > 3 * LIM:
            fails.append(tag + f": loop peak {r['peak_loop']:.1f}")
        if r["tail_db"] > r["mid_db"] + 0.5:
            fails.append(tag + f": tail grows ({r['mid_db']:.1f} -> {r['tail_db']:.1f} dB)")
    for r in r_sweeps + r_levels:
        if not r["finite"] or r["peak_loop"] > 3 * LIM:
            fails.append(f"{r.get('name', r.get('kind'))} sr {r['sr']}: finite {r['finite']} loop peak {r['peak_loop']:.1f}")
    for r in r_rt:
        if r["t60_meas_s"] is None:
            fails.append(f"rt60 size {r['size']} decay {r['decay']}: no fit")
    big = [r for r in r_levels if r["kind"] == "sine_big"]
    if not big or big[0]["lim_hits"] == 0:
        fails.append("levels: the big sine did not reach the limiter")
    if r_dc["silence_peak"] != 0.0:
        fails.append("dc: silence in gives output")
    if r_dc["tail_mean_over_rms"] > 0.05:
        fails.append(f"dc: tail mean/rms {r_dc['tail_mean_over_rms']:.3f}")
    if not r_dc["dc_in_finite"]:
        fails.append("dc: DC input not finite")
    if not (r_mix0["identical"] and r_mix0["identical_after_ramp"]):
        fails.append("mix0: not bit-identical")
    if not r_reset["identical"]:
        fails.append("reset: not reproducible")
    for k, v in r_cross.items():
        if v["first_l"] != 0 or v["first_r"] != v["expected_first_r"]:
            fails.append(f"cross {k}: first R sample {v['first_r']} (expected {v['expected_first_r']})")

    results = {"corners": r_corners, "rt60": r_rt, "sweeps": r_sweeps, "levels": r_levels, "dc": r_dc,
               "mix0": r_mix0, "reset": r_reset, "cross": r_cross, "fails": fails,
               "limiter": LIM, "seconds": round(time.time() - t0, 1)}
    (out / "results.json").write_text(json.dumps(results, indent=1))

    L = []
    L.append(f"tg reverb reference check ({'quick' if args.quick else 'full'}), {results['seconds']} s")
    L.append("")
    L.append("corners (impulse + 0.3 s noise burst, Mix 1, Boost on): worst per sample rate")
    for sr in rates:
        rs = [r for r in r_corners if r["sr"] == sr]
        L.append(f"  {sr}: {len(rs)} corners, finite {all(r['finite'] for r in rs)}, "
                 f"max |out| {max(r['peak_out'] for r in rs):.2f}, max |loop| {max(r['peak_loop'] for r in rs):.2f}, "
                 f"limiter samples {sum(r['lim_hits'] for r in rs)}, "
                 f"largest tail - mid {max(r['tail_db'] - r['mid_db'] for r in rs):+.2f} dB")
    L.append("")
    L.append("rt60 (impulse, Mod 0, Mix 1): size decay locut hicut sr | RT formula | predicted | measured | measured/RT")
    for r in r_rt:
        L.append(f"  {r['size']:>4} {r['decay']:>4} {r['locut']:>3} {r['hicut']:>3} {r['sr']:>6} | {r['rt_formula_s']:7.3f} s | "
                 f"{r['t60_pred_s']:7.3f} s | {r['t60_meas_s']:7.3f} s | {r['ratio_meas']:.3f}")
    L.append("")
    L.append("sweeps (noise running, Decay 120, Mod 2 unless named): name sr | finite | max |out| | rms | max |loop| | limiter samples")
    for r in r_sweeps:
        L.append(f"  {r['name']:<24} {r['sr']:>6} | {r['finite']} | {r['peak_out']:8.2f} | {r['rms_out']:7.2f} | "
                 f"{r['peak_loop']:8.2f} | {r['lim_hits']}")
    L.append("")
    L.append("levels (Boost on, Mix 1): kind size decay | max |out| | rms | max |loop| | limiter samples")
    for r in r_levels:
        L.append(f"  {r['kind']:<9} {r['size']:>4} {r['decay']:>4} | {r['peak_out']:10.2f} | {r['rms_out']:10.2f} | "
                 f"{r['peak_loop']:10.2f} | {r['lim_hits']}")
    L.append("")
    L.append(f"dc: {json.dumps(r_dc)}")
    L.append(f"mix0: {json.dumps(r_mix0)}")
    L.append(f"reset: {json.dumps(r_reset)}")
    L.append(f"cross: {json.dumps(r_cross)}")
    L.append("")
    L.append("FAILS: " + ("none" if not fails else ""))
    L += ["  " + f for f in fails]
    text = "\n".join(L) + "\n"
    (out / "summary.txt").write_text(text)
    print(text)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
