#!/usr/bin/env python3
"""Render every tg preset offline through the gen~ C++ export and report its level and health.

The pattern of devices/aliasing/test/presets/render_presets.py. Each preset (every JSON below
presets/<face>/, the bank folders included, docs/presets.md §5) becomes a full set of gen~ Params: the shell's cords lead from
each live.* parameter, through at most a few arithmetic boxes ("* 0.01"), to a "prepend <param>" into
gen~; that chain is applied to the preset's value (or the shell's default) and passed to the host
renderer (test/host/render.cpp) as --set. tg has no gate: it runs as a drone from t = 0. Live's
transport plays at --bpm from t = 0 so synced voices get their pulses.

Before rendering, the shell and the engine must agree: the shell's sync menus must have as many items
as the engine's sync Params accept (face r2: 22 = 0 … 21), else the enum indices would mean different
things (the run is refused).

Output: one line per preset (rms over the time after --settle, peak, rms of the last second, notes:
silent, near-silent, not finite, full scale, DC; with --target the Output value that would put the rms
at the target) and the same as a table, build/tg/presets/levels.tsv (local). The WAVs go to
build/tg/presets/<face>/ and are deleted after measuring unless --keep-wav. measure() is also used by
the local converter's level matching (docs/presets.md §4).
Never plays audio. Needs the renderer built by test/host/run.sh (build/tg/host/render) from a
current export (tools/gen-export.sh tg).

Usage: devices/tg/test/presets/render_presets.py [--face A] [--folder 1a-mongrel]
       [--seconds S] [--settle S] [--sr HZ] [--bpm BPM] [--target DB] [--limit N] [NAME ...]
       (run with `uv run --project tools python …` for numpy and soundfile)
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[4]
DEVICE = ROOT / "devices" / "tg"
sys.path.insert(0, str(ROOT / "tools"))
import m4l_presets as mp  # noqa: E402
from readme_params import read_amxd  # noqa: E402

RENDER = ROOT / "build" / "tg" / "host" / "render"
OUT = ROOT / "build" / "tg" / "presets"
ARITH = re.compile(r"^([*+/-]) (-?[\d.]+)$")


def gen_map(shell: str) -> dict[str, tuple[str, list[tuple[str, float]]]]:
    """Long name -> (gen~ Param, arithmetic chain) from the shell's cords (as aliasing's)."""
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


def engine_params() -> dict[str, tuple[float, float, float]]:
    """name -> (default, min, max) from `render --params`."""
    r = subprocess.run([str(RENDER), "--params"], capture_output=True, text=True, check=True)
    out = {}
    for line in r.stdout.splitlines():
        m = re.match(r"^(\w+)\s+(\S+)\s+\[(\S+), (\S+)\]", line)
        if m:
            out[m.group(1)] = (float(m.group(2)), float(m.group(3)), float(m.group(4)))
    return out


def db(x: float) -> float:
    return float(20 * np.log10(x)) if x > 0 else -float("inf")


SILENT_DB = -60.0  # below this rms a preset counts as silent
QUIET_DB = -40.0   # below this rms (after level matching) as near-silent


def check_setup(m: dict, face: str) -> tuple[dict, dict]:
    """(shell params, gen map) of a face, after checking that shell and engine agree (SystemExit 2)."""
    f = m["faces"][face]
    eng = engine_params()
    params = mp.shell_params(DEVICE, f["shell"])
    n_sync = len(params.get("1 Sync", {}).get("parameter_enum", []))
    if "sync1" in eng and n_sync != int(eng["sync1"][2]) + 1:
        print(f"render_presets: the shell's sync menus have {n_sync} items, the engine's sync Params "
              f"{int(eng['sync1'][2]) + 1}: regenerate the shell first", file=sys.stderr)
        raise SystemExit(2)
    gmap = gen_map(f["shell"])
    missing = sorted({g for g, _ in gmap.values()} - set(eng))
    if missing:
        print(f"render_presets: the engine has no Param {missing[:6]}", file=sys.stderr)
        raise SystemExit(2)
    return params, gmap


def full_values(params: dict, ui_state: list, preset: dict) -> dict:
    """Every stored parameter: the preset's value or the shell's default (as Live would load it)."""
    values = {}
    for k, vo in params.items():
        if not mp.stored(vo) or k in ui_state:
            continue
        v = (preset.get("values") or {}).get(k)
        values[k] = mp.to_live(vo, v) if v is not None else mp.default_of(vo)
    return values


def measure(values: dict, gmap: dict, wav: Path, seconds: float = 8.0, settle: float = 2.0,
            sr: int = 48000, bpm: float = 120.0) -> dict:
    """Render one full value set; return rms (after `settle`), peak, last second, DC (dB / linear) and notes."""
    wav.parent.mkdir(parents=True, exist_ok=True)
    args = [str(RENDER), str(wav), "--seconds", str(seconds), "--sr", str(sr)]
    if bpm:
        args += ["--bpm", f"{bpm:g}", "--play", "0", "0"]
    for name, v in values.items():
        if name in gmap:
            param, chain = gmap[name]
            args += ["--set", f"{param}={apply(chain, v):.10g}"]
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode:
        return {"failed": r.stderr.strip()[:200], "notes": ["render failed"]}
    x, rate = sf.read(str(wav), dtype="float32", always_2d=True)
    notes = []
    finite = bool(np.isfinite(x).all())
    if not finite:
        notes.append("not finite")
        x = np.nan_to_num(x)
    body = x[int(settle * rate):]
    rms = float(np.sqrt(np.mean(body ** 2)))
    peak = float(np.max(np.abs(x)))
    last = float(np.sqrt(np.mean(x[-rate:] ** 2)))
    dc = float(np.abs(body.mean(axis=0)).max())
    if db(rms) < SILENT_DB:
        notes.append("silent")
    elif db(rms) < QUIET_DB:
        notes.append("near-silent")
    if peak >= 0.999:
        notes.append("hits full scale")
    if dc > 0.05:
        notes.append(f"DC {dc:.2f}")
    return {"rms": db(rms), "peak": db(peak), "last": db(last), "dc": dc, "finite": finite, "notes": notes}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Render every tg preset offline and report its level.")
    ap.add_argument("names", nargs="*", help="only these preset names")
    ap.add_argument("--folder", default=None, help="only this bank folder (e.g. 1e-m9dfukc); '.' = top level")
    ap.add_argument("--face", default=None)
    ap.add_argument("--seconds", type=float, default=8.0)
    ap.add_argument("--settle", type=float, default=2.0, help="seconds left out of the rms")
    ap.add_argument("--sr", type=int, default=48000)
    ap.add_argument("--bpm", type=float, default=120.0, help="Live's transport, playing from 0 (0 = stopped)")
    ap.add_argument("--target", type=float, default=None, help="rms target in dBFS: print the Output for it")
    ap.add_argument("--limit", type=int, default=0, help="render only the first N presets (a quick look)")
    ap.add_argument("--tsv", type=Path, default=OUT / "levels.tsv", help="the table (default build/tg/presets/levels.tsv)")
    ap.add_argument("--keep-wav", action="store_true", help="keep the WAVs (default: deleted after measuring)")
    a = ap.parse_args(argv)
    if not RENDER.exists():
        print(f"render_presets: {RENDER} missing: run devices/tg/test/host/run.sh first", file=sys.stderr)
        return 2
    base = DEVICE / "presets"
    m = json.loads((base / "presets.json").read_text())
    bad = 0
    rows = ["face\tfile\tname\trms_db\tpeak_db\tlast_db\tdc\tOutput\tnotes"]
    for face, f in m["faces"].items():
        if a.face and face != a.face:
            continue
        params, gmap = check_setup(m, face)
        print(f"== presets/{face} ({f['shell']}): {len(gmap)} parameters reach gen~")
        print(f"   {'preset':<34} {'rms dB':>7} {'peak dB':>7} {'last s':>7} {'Output':>7}  notes")
        files = mp.preset_files(DEVICE, face)
        if a.folder:
            files = [q for q in files if str(q.relative_to(base / face).parent) == a.folder]
        if a.limit:
            files = files[:a.limit]
        for p in files:
            preset = json.loads(p.read_text())
            if a.names and preset["name"] not in a.names:
                continue
            values = full_values(params, m.get("ui_state", []), preset)
            rel = p.relative_to(base / face)
            wav = OUT / face / rel.with_suffix(".wav")
            s = measure(values, gmap, wav, a.seconds, a.settle, a.sr, a.bpm)
            if not a.keep_wav and wav.exists():
                wav.unlink()
            if "failed" in s:
                print(f"   {preset['name'][:34]:<34} render failed: {s['failed']}")
                bad += 1
                continue
            if not s["finite"] or "silent" in s["notes"]:
                bad += 1
            sug = ""
            if a.target is not None and s["rms"] > -float("inf"):
                sug = f"{min(max(values.get('Output', -6.0) + a.target - s['rms'], -48.0), 0.0):7.1f}"
            print(f"   {preset['name'][:34]:<34} {s['rms']:7.1f} {s['peak']:7.1f} {s['last']:7.1f} {sug:>7}  "
                  f"{', '.join(s['notes']) or 'ok'}")
            rows.append(f"{face}\t{rel.as_posix()}\t{preset['name']}\t{s['rms']:.2f}\t{s['peak']:.2f}\t"
                        f"{s['last']:.2f}\t{s['dc']:.4f}\t{values.get('Output', -6.0):g}\t{', '.join(s['notes'])}")
    a.tsv.parent.mkdir(parents=True, exist_ok=True)
    a.tsv.write_text("\n".join(rows) + "\n")
    print(f"-> {a.tsv}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
