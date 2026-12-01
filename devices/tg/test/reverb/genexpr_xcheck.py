#!/usr/bin/env python3
"""Cross-check of the GenExpr library against the numerical reference, without Max.

    UV_CACHE_DIR=.uv-cache uv run --project tools python devices/tg/test/reverb/genexpr_xcheck.py \
        [--lib devices/tg/gen/lib/tg_reverb.genexpr] [--out build/tg/reverb]

The library is straight-line code (no branches, no loops), so its text translates to Python line by
line: `name(args) {` -> `def`, `a = expr;` -> the same expression with gen's operators as Python
functions, peek/poke on lists. The translated rv_process then runs the same stimuli as reverb_ref.py
and the outputs are compared sample by sample. This catches slips in the GenExpr text (a wrong state
slot, a swapped variable) before Max compiles it; it does not replace the Max compile or the host test.
Never plays audio.
"""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from reverb_ref import BLEN, DENORM, NRING, NST, TgReverb  # noqa: E402

ROOT = Path(__file__).resolve().parents[4]


def translate(src: str) -> str:
    out = ["# translated from GenExpr"]
    depth = 0
    for raw in src.splitlines():
        line = raw.split("//")[0].rstrip()
        if not line.strip():
            continue
        m = re.match(r"^(\w+)\((.*)\)\s*\{$", line.strip())
        if m and depth == 0:
            out.append(f"def {m.group(1)}({m.group(2)}):")
            depth = 1
            continue
        if line.strip() == "}":
            depth = 0
            continue
        if depth != 1:
            raise SystemExit(f"xcheck: statement outside a function: {raw!r}")
        stmt = line.strip()
        if not stmt.endswith(";"):
            raise SystemExit(f"xcheck: no semicolon: {raw!r}")
        stmt = stmt[:-1]
        if re.search(r"\b(if|for|while|else)\b|\?", stmt):
            raise SystemExit(f"xcheck: branch in the library (it must stay branch-free): {raw!r}")
        stmt = re.sub(r"\bsamplerate\b", "SR[0]", stmt)
        stmt = re.sub(r"(\d)\.(?=[^\d]|$)", r"\1.0", stmt)          # 1000. -> 1000.0
        stmt = stmt.replace("%", "% ")
        out.append("    " + stmt)
    return "\n".join(out) + "\n"


def make_env(sr: float) -> dict:
    def peek(d, i, ch=0):
        i = int(i)
        return d[int(ch)][i] if 0 <= i < len(d[int(ch)]) else 0.0

    def poke(d, v, i, ch=0, _ov=0):
        i = int(i)
        if 0 <= i < len(d[int(ch)]):
            d[int(ch)][i] = float(v)
        return 0.0

    def clamp(x, lo, hi):
        return lo if x < lo else hi if x > hi else x

    def sign(x):
        return 1.0 if x > 0 else -1.0 if x < 0 else 0.0

    def wrap(x, lo, hi):
        return lo + (x - lo) % (hi - lo)

    return {
        "__builtins__": {}, "SR": [float(sr)], "peek": peek, "poke": poke, "clamp": clamp, "sign": sign,
        "wrap": wrap, "max": max, "min": min, "abs": abs, "floor": math.floor, "exp": math.exp,
        "exp2": lambda x: 2.0 ** x, "sin": math.sin, "cos": math.cos,
        "dbtoa": lambda x: 10.0 ** (x / 20.0),
        "fixdenorm": lambda x: 0.0 if abs(x) < DENORM else x,
        "fixnan": lambda x: x if math.isfinite(x) else 0.0,
        "twopi": 2.0 * math.pi, "halfpi": 0.5 * math.pi, "ln10": math.log(10.0),
        "sqrt1_2": math.sqrt(0.5),
    }


def run_gen(code: str, sr: float, xl, xr, par, rst):
    env = make_env(sr)
    exec(compile(code, "tg_reverb.genexpr", "exec"), env)  # noqa: S102 - our own library text
    buf = [[0.0] * BLEN for _ in range(NRING)]
    st = [[0.0] * NST]
    f, right = env["rv_process"], env["rv_right"]
    ol, orr = [], []
    for i in range(len(xl)):
        p = [v[i] if hasattr(v, "__len__") else v for v in par]
        ol.append(f(buf, st, BLEN, xl[i], xr[i], *p, rst[i]))
        orr.append(right(st))
    return np.array(ol), np.array(orr), st[0]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--lib", default=str(ROOT / "devices/tg/gen/lib/tg_reverb.genexpr"),
                    help="the GenExpr library to check")
    ap.add_argument("--out", default=str(ROOT / "build/tg/reverb"), help="folder for xcheck.json")
    args = ap.parse_args()
    code = translate(Path(args.lib).read_text())
    rng = np.random.default_rng(7)
    cases = []
    for name, sr, secs, kw in [
        ("default", 48000, 1.5, dict(size=12, decay=36, mod=0.5, mix=0.3, locut=0, hicut=6, boost=1)),
        ("wet_long_mod2", 48000, 1.5, dict(size=24, decay=96, mod=2.0, mix=1.0, locut=3, hicut=9, boost=1)),
        ("small_44k", 44100, 1.0, dict(size=-48, decay=120, mod=2.0, mix=0.7, locut=0, hicut=0, boost=0)),
        ("large_96k", 96000, 1.5, dict(size=60, decay=120, mod=1.0, mix=1.0, locut=30, hicut=30, boost=1)),
        ("sweep", 48000, 2.0, dict(size="sweep", decay="sweep", mod="sweep", mix="sweep", locut=6, hicut=3, boost=1)),
    ]:
        n = int(sr * secs)
        xl = rng.uniform(-1, 1, n)
        xr = rng.uniform(-1, 1, n)
        xl[n // 2:] = 0.0                       # the second half is the tail
        xr[n // 2:] = 0.0
        k = int(0.03 * sr)
        steps = n // k + 1
        sw = {"size": (-48, 60), "decay": (0, 120), "mod": (0, 2), "mix": (0, 1)}
        kw = {key: (np.repeat(rng.uniform(*sw[key], steps), k)[:n].tolist() if val == "sweep" else val)
              for key, val in kw.items()}
        rst = [0.0] * n
        rst[0] = 1.0
        rst[int(0.6 * n)] = 1.0 if name == "default" else 0.0     # a reset inside the tail
        par = [kw["size"], kw["decay"], kw["mod"], kw["mix"], kw["locut"], kw["hicut"], kw["boost"]]
        gl, gr, gst = run_gen(code, sr, xl.tolist(), xr.tolist(), par, rst)
        rv = TgReverb(sr)
        rl, rr = rv.process(xl.tolist(), xr.tolist(), rst=rst, **kw)
        rl, rr = np.array(rl), np.array(rr)
        err = float(max(np.max(np.abs(gl - rl)), np.max(np.abs(gr - rr))))
        peak = float(max(np.max(np.abs(rl)), np.max(np.abs(rr))))
        sterr = float(max(abs(a - b) for a, b in zip(gst, rv.st)))
        cases.append({"name": name, "sr": sr, "samples": n, "peak": peak, "max_abs_diff": err,
                      "max_state_diff": sterr, "finite": bool(np.all(np.isfinite(gl)) and np.all(np.isfinite(gr)))})
    ok = all(c["finite"] and c["max_abs_diff"] <= 1e-9 * max(c["peak"], 1.0) for c in cases)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "xcheck.json").write_text(json.dumps({"lib": str(Path(args.lib)), "cases": cases, "ok": ok}, indent=1))
    for c in cases:
        print(f"{c['name']:<14} sr {c['sr']:>6} n {c['samples']:>7} peak {c['peak']:8.3f} "
              f"max |gen - ref| {c['max_abs_diff']:.3e} state {c['max_state_diff']:.3e}")
    print("xcheck:", "OK" if ok else "FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
