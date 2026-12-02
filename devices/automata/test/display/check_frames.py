#!/usr/bin/env python3
"""Check the pictures of one display-probe run against the Python model (docs/display-probe.md).

1. Kernel, bit-exact: the "ad_dump eng <gen> <row> <digits>" lines in OUTDIR/Max.log (the colour classes
   gen~ published in the engine check, generations 0, 1, 2, 60, 64) against probe_model.expected() for the same
   generations, seed and rule (round 3b's fixA2 step on round 3's jittered lattice). Any differing cell
   fails. The "ad_dump pub ..." lines (ad_pub, generations 1000 and 1004) are checked the same way;
   since r3 ad_pub is filled by ad_probe.js's own copy of the kernel, so they check that copy in Max.
   For every differing dump it reports the best-matching model generation (g - 10 .. g + 10), the
   distance to r2's failure (the seed lost: an all-zero field), the best shift within 2 cells,
   transposed and flipped copies, where the differing cells are (ring band or inside) and an 8 x 8
   corner of the dump next to the model's.
   Since r4 the engine dumps come from four engine copies (sources eng0..eng3, generations 0, 1, 2, 64).
2. Colours and crispness: each OUTDIR/frame_<candidate>_g<gen>.png (the candidate's image or matrix,
   exported without overlay) must be 160 x 160, every cell of the expected class, and every pixel is
   sorted into: "exact" (a palette colour: white, black, blue #0000FF), "within 1" (one channel off by 1,
   as r3's export turned 255 into 254) or "blended" (anything else: anti-aliasing or interpolation). The
   check passes when no pixel is blended and every cell is right. This checks the image the script built,
   not the screen.
3. The export check (since r4): exportcheck_matrix.png and exportcheck_image.png against the bytes the
   controller read back from the matrix right before `exportimage` ("ad_exportcheck"): where 255 -> 254
   happens.

Writes OUTDIR/frames.json. Exit 0 when every present check passes.

Usage: UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/test/display/check_frames.py OUTDIR
           [--dir 0] [--surv 6] [--dist 27] [--seed 1]
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import probe_model as M  # noqa: E402

PALETTE = np.array([[255, 255, 255], [0, 0, 0], [0, 0, 255]], dtype=np.int16)


def read_dumps(log: str) -> dict[tuple[str, int], np.ndarray]:
    rows: dict[tuple[str, int], dict[int, str]] = {}
    for m in re.finditer(r"ad_dump (\w+) (\d+) (\d+) ([0-2]{160})", log):
        rows.setdefault((m.group(1), int(m.group(2))), {})[int(m.group(3))] = m.group(4)
    out = {}
    for key, r in rows.items():
        if len(r) == M.N:
            out[key] = np.array([[int(ch) for ch in r[y]] for y in range(M.N)], dtype=np.uint8)
    return out


def png_classes(path: Path) -> tuple[np.ndarray | None, dict]:
    import matplotlib.image as mpimg
    a = mpimg.imread(str(path))
    info = {"shape": list(a.shape)}
    if a.dtype != np.uint8:
        a = np.round(a * 255).astype(np.int16)
    rgb = a[..., :3].astype(np.int16)
    if rgb.shape[:2] != (M.N, M.N):
        return None, {**info, "error": "not 160 x 160"}
    d = np.abs(rgb[:, :, None, :] - PALETTE[None, None, :, :]).max(-1)
    cls = d.argmin(-1).astype(np.uint8)
    dmin = d.min(-1)
    info["exactPixels"] = int((dmin == 0).sum())
    info["within1Pixels"] = int((dmin == 1).sum())
    info["blendedPixels"] = int((dmin > 1).sum())
    info["colours"] = [list(map(int, c)) for c in np.unique(rgb.reshape(-1, 3), axis=0)[:8]]
    return cls, info


def diagnose(cls: np.ndarray, g: int, a) -> dict:
    """Where a dump differs from the model and what it matches instead: the best model generation in a
    window around g, the r2 failure (the seed lost, an all-zero field), a shifted copy, transpose/flips,
    and how the differing cells split between the ring band (outer 4 rows/columns) and the inside."""
    lo, hi = max(0, g - 10), g + 10
    ref = M.expected(list(range(lo, hi + 1)), a.dir, a.surv, a.dist, a.seed)
    best = min((int((cls != ref[k]).sum()), k) for k in ref)
    lost = M.expected_lost_seed([g], a.dir, a.surv)[g] if g <= 2000 else None
    lost_d = int((cls != lost).sum()) if lost is not None else None
    m = ref[g]
    shift = min((int((np.roll(cls, (dy, dx), (0, 1))[4:-4, 4:-4] != m[4:-4, 4:-4]).sum()), dy, dx)
                for dy in range(-2, 3) for dx in range(-2, 3))
    orient = {n: int((t != m).sum()) for n, t in (("transposed", cls.T), ("flipped up-down", cls[::-1]),
                                                   ("flipped left-right", cls[:, ::-1]))}
    diff = cls != m
    band = np.zeros_like(diff)
    band[:4, :] = band[-4:, :] = band[:, :4] = band[:, -4:] = True
    where = {"ringBand": int((diff & band).sum()), "inside": int((diff & ~band).sum())}
    parts = [f"best model generation {best[1]} ({best[0]} cells differ)",
             f"lost-seed start: {lost_d} cells differ" + (" -> THE SEED WAS LOST (r2's failure)" if lost_d == 0 else ""),
             f"best shift (dy {shift[1]}, dx {shift[2]}): {shift[0]} inner cells differ",
             "; ".join(f"{k} {v}" for k, v in orient.items()),
             f"differing cells: {where['ringBand']} in the ring band, {where['inside']} inside"]
    return {"bestGen": best[1], "bestGenDiff": best[0], "lostSeedDiff": lost_d, "bestShift": list(shift),
            "orientations": orient, "where": where, "summary": " | ".join(parts)}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("outdir", type=Path)
    ap.add_argument("--dir", type=int, default=0)
    ap.add_argument("--surv", type=int, default=6)
    ap.add_argument("--dist", type=int, default=27)
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args(argv)
    log = (a.outdir / "Max.log").read_text(encoding="utf-8", errors="replace") if (a.outdir / "Max.log").exists() else ""
    dumps = read_dumps(log)
    pngs = sorted(a.outdir.glob("frame_*_g*.png"))
    gens = sorted({g for _, g in dumps} | {int(re.search(r"_g(\d+)\.png$", p.name).group(1)) for p in pngs})
    ref = M.expected(gens, a.dir, a.surv, a.dist, a.seed) if gens else {}
    res: dict = {"kernel": {}, "png": {}, "lines": []}
    ok = True
    what = {"pub": "ad_pub (filled by the JS kernel) vs model"}
    what.update({f"eng{k}": f"gen~ engine copy {k} vs model" for k in range(8)})
    for (src, g), cls in sorted(dumps.items()):
        bad = int((cls != ref[g]).sum())
        info = {"differingCells": bad}
        if bad:
            info.update(diagnose(cls, g, a))
        res["kernel"][f"{src} {g}"] = info
        if not src.startswith("eng"):
            ok &= bad == 0
        res["lines"].append(f"{src} gen {g}: {'bit-exact' if bad == 0 else f'{bad} cells differ'} ({what.get(src, src)})")
        if bad:
            res["lines"].append(f"   {info['summary']}")
            res["lines"] += [f"   corner 8 x 8, got | model:"] + [
                f"   {''.join(map(str, cls[y, :8]))} | {''.join(map(str, ref[g][y, :8]))}" for y in range(8)]
    eng_src = sorted({k[0] for k in dumps if k[0].startswith("eng")})
    exact = [src for src in eng_src if all(v["differingCells"] == 0 for key, v in res["kernel"].items()
                                           if key.split()[0] == src)]
    res["engineExact"] = exact
    if not eng_src:
        res["lines"].append("eng: no ad_dump eng<k> lines in Max.log")
        ok = False
    else:
        gens_by = {src: sorted(g for s2, g in dumps if s2 == src) for src in eng_src}
        res["lines"].append("engine copies bit-exact at every dumped generation: "
                            + (", ".join(f"{src} (generations {gens_by[src]})" for src in exact) if exact else "NONE")
                            + " (pass: at least one)")
        ok &= bool(exact)
    if "ad_pubcheck" in log and not any(k[0] == "pub" for k in dumps):
        res["lines"].append("pub: no ad_dump pub lines in Max.log")
        ok = False
    for p in pngs:
        g = int(re.search(r"_g(\d+)\.png$", p.name).group(1))
        cls, info = png_classes(p)
        if cls is None:
            ok = False
            res["png"][p.name] = info
            res["lines"].append(f"{p.name}: {info.get('error')} (shape {info['shape']})")
            continue
        info["classMismatch"] = int((cls != ref[g]).sum())
        res["png"][p.name] = info
        good = info["blendedPixels"] == 0 and info["classMismatch"] == 0
        ok &= good
        res["lines"].append(f"{p.name}: {info['classMismatch']} wrong cells; pixels {info['exactPixels']} exact palette, "
                            f"{info['within1Pixels']} within 1, {info['blendedPixels']} blended; colours {info['colours']}")
    m = re.search(r"ad_exportcheck (\{.*\})", log)
    if m:
        ec = json.loads(m.group(1))
        res["exportcheck"] = ec
        res["lines"].append(f"export check: matrix bytes before export {ec.get('matrixBytes')}, Image->matrix bytes "
                            f"{ec.get('imageBytes')}, wanted {ec.get('wantBytes')}{', error ' + ec['error'] if ec.get('error') else ''}")
        for name in ("exportcheck_matrix.png", "exportcheck_image.png"):
            f = a.outdir / name
            if not f.exists():
                res["lines"].append(f"{name}: missing")
                continue
            import matplotlib.image as mpimg
            px = mpimg.imread(str(f))
            px = np.round(px * 255).astype(int) if px.dtype != np.uint8 else px.astype(int)
            first4 = [list(map(int, px[0, i, :3])) for i in range(4)]
            res["lines"].append(f"{name}: first row RGB {first4} (wanted [[255,255,255],[0,0,0],[0,0,255],[54,54,54]])")
    if not pngs:
        res["lines"].append("png: no frame_*.png exported")
    res["ok"] = bool(ok)
    (a.outdir / "frames.json").write_text(json.dumps(res, indent=1))
    print("\n".join(res["lines"]))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
