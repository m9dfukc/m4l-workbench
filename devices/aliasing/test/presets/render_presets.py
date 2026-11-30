#!/usr/bin/env python3
"""Render every aliasing preset offline through the gen~ C++ export and report its health.

Each preset (presets/<face>/*.json, D99) becomes a full set of gen~ Params: the shell's cords lead
from each live.* parameter, through at most a few arithmetic boxes ("* 0.01"), to a "prepend <param>"
into gen~; that chain is applied to the preset's value (or the default) and passed to the host
renderer (test/host/render.cpp) as --set. Gate on MIDI: a note is held from 0.25 s to the end - 1 s.
Live's transport runs at 120 BPM (--bpm) so synced rates move.

Output: build/aliasing/presets/<face>/<NN-slug>.wav and one line per preset (rms, peak, finite, DC,
level of the last second). Never plays audio. Needs the renderer built by test/host/run.sh
(build/aliasing/host/render) from a current export (tools/gen-export.sh aliasing).

Usage: devices/aliasing/test/presets/render_presets.py [--seconds S] [--face A|R] [--sr HZ] [NAME ...]
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np  # from the tools uv project: run with `uv run --project tools python …`
import soundfile as sf

ROOT = Path(__file__).resolve().parents[4]
DEVICE = ROOT / "devices" / "aliasing"
sys.path.insert(0, str(ROOT / "tools"))
import m4l_presets as mp  # noqa: E402
from readme_params import read_amxd  # noqa: E402

RENDER = ROOT / "build" / "aliasing" / "host" / "render"
OUT = ROOT / "build" / "aliasing" / "presets"
ARITH = re.compile(r"^([*+/-]) (-?[\d.]+)$")


def gen_map(shell: str) -> dict[str, tuple[str, list[tuple[str, float]]]]:
    """Long name -> (gen~ Param, arithmetic chain) from the shell's cords."""
    d = read_amxd(DEVICE / shell)
    p = d.get("patcher", d)
    boxes = {b["box"]["id"]: b["box"] for b in p["boxes"]}
    outs: dict[str, list[str]] = {}
    for line in p["lines"]:
        pl = line["patchline"]
        outs.setdefault(pl["source"][0], []).append(pl["destination"][0])
    gen_ids = {i for i, b in boxes.items() if (b.get("text") or "").startswith("gen~")}
    result = {}
    for i, b in boxes.items():
        vo = (b.get("saved_attribute_attributes") or {}).get("valueof") or {}
        name = vo.get("parameter_longname")
        if not name:
            continue

        def walk(j: str, chain: list, depth: int):
            for k in outs.get(j, []):
                t = boxes[k].get("text") or ""
                m = re.match(r"prepend (\w+)$", t)
                if m and any(g in gen_ids for g in outs.get(k, [])):
                    return m.group(1), chain
                a = ARITH.match(t)
                if a and depth < 3:
                    r = walk(k, chain + [(a.group(1), float(a.group(2)))], depth + 1)
                    if r:
                        return r
            return None

        r = walk(i, [], 0)
        if r:
            result[name] = r
    return result


def apply(chain: list[tuple[str, float]], x: float) -> float:
    for op, v in chain:
        x = {"*": x * v, "+": x + v, "-": x - v, "/": x / v if v else 0.0}[op]
    return x


def read_wav(path: Path) -> tuple[np.ndarray, int]:
    x, sr = sf.read(str(path), dtype="float32", always_2d=True)  # render.cpp writes float32 WAV
    return x, sr


def db(x: float) -> str:
    return f"{20 * np.log10(x):6.1f}" if x > 0 else "  -inf"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Render every aliasing preset offline and report its health.")
    ap.add_argument("names", nargs="*", help="only these preset names")
    ap.add_argument("--face", choices=["A", "R"], help="only this device")
    ap.add_argument("--seconds", type=float, default=6.0)
    ap.add_argument("--sr", type=int, default=48000)
    ap.add_argument("--bpm", type=float, default=120.0, help="Live's transport (0 = stopped)")
    a = ap.parse_args(argv)
    if not RENDER.exists():
        print(f"render_presets: {RENDER} missing: run devices/aliasing/test/host/run.sh first", file=sys.stderr)
        return 2
    m = mp.manifest(DEVICE)
    bad = 0
    for face, f in m["faces"].items():
        if a.face and face != a.face:
            continue
        gmap = gen_map(f["shell"])
        print(f"== {f['release']} ({f['shell']}): {len(gmap)} parameters reach gen~")
        print(f"   {'preset':<24} {'rms dB':>7} {'peak dB':>7} {'last s':>7}  notes")
        (OUT / face).mkdir(parents=True, exist_ok=True)
        for p in mp.preset_files(DEVICE, face):
            preset = json.loads(p.read_text())
            if a.names and preset["name"] not in a.names:
                continue
            values = mp.values_for(DEVICE, face, preset)
            args = [str(RENDER), str(OUT / face / f"{p.stem}.wav"), "--seconds", str(a.seconds),
                    "--sr", str(a.sr)] + (["--transport", f"{a.bpm:g}"] if a.bpm else [])
            for name, v in values.items():
                if name in gmap:
                    param, chain = gmap[name]
                    args += ["--set", f"{param}={apply(chain, v):.10g}"]
            gate = preset.get("values", {}).get("Gate")
            if gate is not None and gate != "Drone":
                args += ["--gate", f"0.25:{a.seconds - 1:.3f}", "--note", "0.25"]
            r = subprocess.run(args, capture_output=True, text=True)
            if r.returncode:
                print(f"   {preset['name']:<24} render failed: {r.stderr.strip()[:200]}")
                bad += 1
                continue
            x, sr = read_wav(OUT / face / f"{p.stem}.wav")
            notes = []
            finite = bool(np.isfinite(x).all())
            if not finite:
                notes.append("NOT FINITE")
                x = np.nan_to_num(x)
            rms = float(np.sqrt(np.mean(x ** 2)))
            peak = float(np.max(np.abs(x)))
            last = float(np.sqrt(np.mean(x[-sr:] ** 2)))
            dc = float(np.abs(x.mean(axis=0)).max())
            if rms < 10 ** (-60 / 20):
                notes.append("silent")
            if peak >= 0.999:
                notes.append("hits full scale")
            if dc > 0.05:
                notes.append(f"DC {dc:.2f}")
            if not finite or rms < 10 ** (-60 / 20):
                bad += 1
            print(f"   {preset['name']:<24} {db(rms):>7} {db(peak):>7} {db(last):>7}  {', '.join(notes) or 'ok'}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
