"""Pass/fail checks on the host renders of the tg gen~ export, v0.1 (see run.sh).

Usage: uv run python check_renders.py BUILD_HOST_DIR
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import soundfile as sf


def db(v: float) -> float:
    return 20 * np.log10(max(v, 1e-12))


def main(argv: list[str]) -> int:
    if len(argv) != 1:
        print(__doc__)
        return 2
    d = Path(argv[0])
    fails: list[str] = []

    def check(ok: bool, msg: str) -> None:
        print(("ok   " if ok else "FAIL ") + msg)
        if not ok:
            fails.append(msg)

    def wav(name: str) -> tuple[np.ndarray, int]:
        x, sr = sf.read(d / f"{name}.wav", dtype="float64", always_2d=True)
        return x, sr

    def seg(x: np.ndarray, sr: int, t0: float, t1: float) -> np.ndarray:
        return x[int(round(t0 * sr)):int(round(t1 * sr))]

    def rms(x: np.ndarray) -> float:
        return float(np.sqrt(np.mean(x * x))) if x.size else 0.0

    def rate(x: np.ndarray, sr: int) -> float:
        """Strongest repetition rate (Hz, 0.3 .. 20) of the RMS envelope, by autocorrelation."""
        hop = sr // 200
        env = np.sqrt(np.convolve((x * x).mean(axis=1), np.ones(hop) / hop, "valid")[::hop])
        env = env - env.mean()
        if not np.any(env):
            return 0.0
        ac = np.correlate(env, env, "full")[env.size - 1:]
        lo, hi = 200 // 20, min(int(200 / 0.3), ac.size - 1)
        lag = lo + int(np.argmax(ac[lo:hi]))
        return 200.0 / lag

    names = ["init", "init2", "off", "retrig", "rhythm", "tone", "tone_x1", "tone_x2", "tone_xf0",
             "ext_hi", "ext_lo", "ext_lo_dc0", "dcswitch", "jumps", "init44", "init96"]
    data = {n: wav(n) for n in names}

    print("file        rms dB   peak     crest dB  L/R corr")
    for n in names:
        x, _ = data[n]
        r = rms(x)
        p = float(np.max(np.abs(x))) if x.size else 0.0
        corr = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1]) if r > 0 else float("nan")
        print(f"{n:10s} {db(r):7.1f}  {p:7.4f}  {db(p) - db(r):7.1f}  {corr:6.2f}")
    print()

    # every render: finite and inside the safety clip
    for n in names:
        x, _ = data[n]
        check(bool(np.all(np.isfinite(x))) and float(np.max(np.abs(x))) <= 1.0, f"{n}: finite, |x| <= 1")

    # determinism: On's reset at load gives the same trajectory
    check(np.array_equal(data["init"][0], data["init2"][0]), "init = init2 sample for sample")

    # Off from the start: silent
    check(float(np.max(np.abs(data["off"][0]))) == 0.0, "off: silent")

    # Off at 1 s, On at 2 s: 2 .. 3 s repeats 0 .. 1 s exactly (port-decisions 4)
    x, sr = data["retrig"]
    a, b = seg(x, sr, 0.0, 1.0), seg(x, sr, 2.0, 3.0)
    check(a.shape == b.shape and np.array_equal(a, b), "retrig: the restart repeats the first second exactly")
    check(float(np.max(np.abs(seg(x, sr, 1.05, 2.0)))) == 0.0, "retrig: silent while Off (after the 20 ms fade)")

    # audible states
    for n in ["init", "rhythm", "tone", "jumps", "init44", "init96"]:
        x, sr = data[n]
        r = rms(seg(x, sr, 0.5, x.shape[0] / sr))
        check(r > 0.03, f"{n}: audible after 0.5 s (rms {db(r):.1f} dB)")

    # the voices reach full scale in the rhythmic range (normaliser floor 1e-30, port-decisions 3.7):
    # the tap is the sum of the 8 voice outputs before the output normaliser, x the output gain (-6 dB)
    for n in ["rhythm", "tone", "init"]:
        t, sr = sf.read(d / f"{n}.tap.wav", dtype="float64")
        r = rms(t[int(0.5 * sr):]) / 10 ** (-6 / 20)
        check(r > 0.3, f"{n}: voice sum before the output normaliser at {db(r):.1f} dB re one full-scale voice")

    # the development switches change the sound
    base = data["tone"][0]
    for n in ["tone_x1", "tone_x2", "tone_xf0"]:
        diff = float(np.max(np.abs(data[n][0] - base)))
        check(diff > 1e-3, f"{n}: differs from tone (max diff {diff:.3g})")

    # DC blocker (port-decisions 3.9): on by default, no DC left; off keeps the original's plateau
    for n in ["init", "ext_lo", "rhythm"]:
        x, sr = data[n]
        m = float(np.max(np.abs(seg(x, sr, 1.0, x.shape[0] / sr).mean(axis=0))))
        check(m < 0.01, f"{n}: DC blocker on, |DC| {m:.4f} < 0.01")
    x, sr = data["ext_lo_dc0"]
    m = float(np.max(np.abs(seg(x, sr, 1.0, 4.0).mean(axis=0))))
    check(m > 0.3, f"ext_lo_dc0: DC blocker off keeps the DC plateau ({m:.3f})")

    # informational: repetition rate of the envelope
    for n in ["rhythm", "tone", "init"]:
        x, sr = data[n]
        print(f"info {n}: envelope repeats at about {rate(seg(x, sr, 2.0, x.shape[0] / sr), sr):.2f} Hz")

    print()
    if fails:
        print(f"{len(fails)} check(s) failed")
        return 1
    print("all checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
