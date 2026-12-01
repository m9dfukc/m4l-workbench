#!/usr/bin/env python3
"""Checks of the Levels' 20-ms ramps (user, 2026-12-01; gen/tg.genexpr `lsm`) on the host renders.

1. lv_up: every Level from 0 to 1 at 1.0 s (the jump of Live round 6, finding 3): the voice sum (the tap,
   out3, before the output normaliser) rises over about 20 ms instead of in one sample: its peak in the
   first millisecond after the change stays below a fifth of its peak 30 .. 60 ms after it.
2. lv_down: every Level from 1 to 0 at 1.0 s: the tap is still non-zero 15 ms after the change and exactly
   zero from 21 ms on (the ramp ends at 0, the voices write nothing).
3. With --prev5 DIR (the r5 engine's renders, kept before this change): every render there is equal sample
   for sample, except the three with a Level change mid-render (jumps, rv_tail, rv_tail_long, and their taps), which must be
   equal up to the change and differ after it. A reset (load, Run) sets the Levels at once, so every render
   whose Levels are constant is the r5 engine bit for bit.

Usage: check_levels.py OUT_DIR [--prev5 DIR]   (run with `uv run --project tools python`)
Exit 0 when every check passes. Never plays audio.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import soundfile as sf

CHANGED = {"jumps.wav": 5.0, "rv_tail.wav": 2.0, "rv_tail_long.wav": 2.0}  # render -> time of the Level change
NEW = {"lv_up.wav", "lv_down.wav"}


def main(argv: list[str]) -> int:
    d = Path(argv[0])
    prev5 = Path(argv[argv.index("--prev5") + 1]) if "--prev5" in argv else None
    fails = 0

    def ok(cond: bool, msg: str) -> None:
        nonlocal fails
        print(("PASS " if cond else "FAIL ") + msg)
        fails += 0 if cond else 1

    def wav(path: Path) -> tuple[np.ndarray, int]:
        x, sr = sf.read(path, dtype="float64", always_2d=True)
        return x, sr

    def seg(x: np.ndarray, sr: int, t0: float, t1: float) -> np.ndarray:
        return x[int(round(t0 * sr)):int(round(t1 * sr))]

    tap, sr = wav(d / "lv_up.tap.wav")
    early = float(np.max(np.abs(seg(tap, sr, 1.0, 1.001))))
    late = float(np.max(np.abs(seg(tap, sr, 1.03, 1.06))))
    ok(late > 0.05 and early < 0.2 * late,
       f"lv_up: Levels 0 -> 1 rise over the ramp (tap peak {early:.4f} in the first ms, {late:.4f} at 30-60 ms)")
    out, _ = wav(d / "lv_up.wav")
    ok(bool(np.all(np.isfinite(out))) and float(np.max(np.abs(out))) <= 1.0, "lv_up: finite, |x| <= 1")

    tap, sr = wav(d / "lv_down.tap.wav")
    mid = float(np.max(np.abs(seg(tap, sr, 1.014, 1.016))))
    after = float(np.max(np.abs(seg(tap, sr, 1.021, 1.5))))
    ok(mid > 0.0 and after == 0.0, f"lv_down: Levels 1 -> 0 fade over 20 ms (tap at 15 ms {mid:.4f}, from 21 ms {after:g})")

    if prev5 is not None and prev5.is_dir():
        same, diff = [], []
        for ref in sorted(prev5.glob("*.wav")):
            if ref.name in NEW or not (d / ref.name).exists() or ref.name.startswith("cpu_"):
                continue
            a, sra = wav(ref)
            b, _ = wav(d / ref.name)
            base = ref.name.replace(".tap.wav", ".wav")
            if base in CHANGED:
                t = CHANGED[base]
                n = int(round(t * sra))
                ok(a.shape == b.shape and np.array_equal(a[:n], b[:n]) and not np.array_equal(a, b),
                   f"{ref.name}: equal to r5 up to the Level change at {t} s, different after it")
            elif a.shape == b.shape and np.array_equal(a, b):
                same.append(ref.name)
            else:
                diff.append(ref.name)
        ok(not diff, f"r5 renders with constant Levels equal sample for sample: {len(same)}"
           + (f"; differ: {' '.join(diff)}" if diff else ""))
    else:
        print("INFO no --prev5 reference: the comparison with the r5 engine is skipped")

    print(f"check_levels: {'OK' if not fails else f'{fails} FAIL'}")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
