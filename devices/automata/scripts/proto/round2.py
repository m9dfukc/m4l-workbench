#!/usr/bin/env python3
"""Round 2 of the automaton offline prototypes (devices/automata/docs/prototypes-round2.md):
experiments R1-R8, deterministic, written to build/automata/proto/round2/ (WAV, PNG, round2.json,
tables.md). Round-1 modules are imported read-only; their renders are not touched.

Run from the repo root:
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/round2.py
Options: --out DIR, --only r1 r3 ..., --quick (short runs, for testing), --no-png.

Nothing here plays audio. Every WAV ends with the safety stage of .claude/rules/gen.md and a render
gain to a -6 dBFS peak (the gain is in round2.json).
"""

from __future__ import annotations

import argparse
import contextlib
import hashlib
import io
import json
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(HERE.parent))
DEFAULT_OUT = ROOT / "build" / "automaton" / "proto" / "round2"
os.environ.setdefault("MPLCONFIGDIR", str(ROOT / "build" / "automaton" / "proto" / ".mplconfig"))

import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402

from proto import r2_engines as E  # noqa: E402
from proto.ca import ARROWS, UserRuleCA, make_ca  # noqa: E402
from proto.ca2 import (BatchUserCA, UserCA2, colour_rgb, default_dist, frontier, run_schedule,  # noqa: E402
                       survival_field)
from proto.common import (GESTURE_SEGMENTS, SR, EngineResult, dc_block, gesture_roi, midi_hz,  # noqa: E402
                          output_stage, roi_per_sample, roi_track_and_changes)
from proto.e2_oscillator import series_period  # noqa: E402
from proto.metrics import analyse, band_matrix, nsdf_pitch, stft_mag  # noqa: E402

QUICK = False
NO_PNG = False


def jdump(o):
    return json.dumps(o, indent=1, default=lambda v: v.tolist() if hasattr(v, "tolist") else str(v))


def health_line(path: Path) -> tuple[bool, str]:
    from m4l_tools.analyze import health, load
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        x, sr = load(str(path))
        ok = health(path.name, x, sr)
    return bool(ok), buf.getvalue().strip()


class Out:
    def __init__(self, path: Path):
        self.path = path
        path.mkdir(parents=True, exist_ok=True)
        self.wavs: dict = {}
        self.pngs: list = []
        self.md: list[str] = []

    def wav(self, name: str, audio: np.ndarray, dc: bool, desc: str, info: dict | None = None, snaps=None,
            segments=None, roi=None, raw=None, grid=None) -> dict:
        """Output stage -> 24-bit WAV -> metrics -> health -> PNG (round-1 layout). roi = (x, y, w, h)
        per-sample arrays for gesture renders."""
        y, facts = output_stage(audio, dc)
        p = self.path / f"{name}.wav"
        sf.write(p, y, SR, subtype="PCM_24")
        track = changes = None
        if roi is not None:
            track, changes = roi_track_and_changes(*roi)
        m = analyse(y, segments, changes, raw=raw, roi_track=track)
        ok, hl = health_line(p)
        silent = float(np.max(np.abs(y))) == 0.0
        self.wavs[name] = {"description": desc, "settings": info or {}, **facts, "metrics": m,
                           "health_ok": ok and not silent, "m4l_analyze_health": hl,
                           "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
        if not NO_PNG:
            from proto.plots import render_png
            res = EngineResult(audio, {"engine": (info or {}).get("engine", "R2"), "rule": (info or {}).get("rule", "")},
                               snaps or [], {}, dc, roi_track=track, roi_changes=changes,
                               segments=segments or [], grid_shape=grid)
            render_png(self.path / f"{name}.png", name, y, res, m)
            self.pngs.append(f"{name}.png")
        print(f"  wav {name:34s} rms {m['rms_dbfs']:6.1f} cen {m['centroid_hz_median']} on/s {m['onsets_per_s']} "
              f"sil {m['silence_fraction']} pitched {m['pitched_fraction']} f0 {m['f0_hz_median']} health {ok}", flush=True)
        return {"y": y, "m": m, "facts": facts}

    def table(self, title: str, header: list[str], rows: list[list]) -> None:
        self.md.append(f"\n### {title}\n")
        self.md.append("| " + " | ".join(header) + " |")
        self.md.append("|" + "---|" * len(header))
        for r in rows:
            self.md.append("| " + " | ".join(str(v) for v in r) + " |")


def snaps_from(alive: np.ndarray, gps: float, times, roi_at=None):
    out = []
    for t in times:
        k = min(len(alive) - 1, int(t * gps))
        out.append((t, colour_rgb(alive[k].astype(np.uint8)), roi_at(t) if roi_at else None))
    return out


def rnd(v, d=2):
    if v is None:
        return None
    return round(float(v), d)


# ======================================================================================== R1 ====

def r1(out: Out) -> dict:
    """Keeper audit: 64 rules x {16, 32, 64} x {mixed, torus} at seed spacing N/6, plus 32^2 mixed at
    spacing 11 (concepts.md's N/3), 4000 generations each."""
    import matplotlib.pyplot as plt
    G = 600 if QUICK else 4000
    late0 = 300
    res = {"generations": G, "late_from": late0, "grids": {}}
    configs = [(16, "mixed", None), (16, "torus", None), (32, "mixed", None), (32, "torus", None), (32, "mixed", 11),
               (64, "mixed", None), (64, "torus", None)]
    for N, edges, dist in configs:
        tag = f"{N}_{edges}" + (f"_d{dist}" if dist else "")
        dirs = np.repeat(np.arange(8), 8)
        survs = np.tile(np.arange(1, 9), 8)
        R = len(dirs)
        b = BatchUserCA(N, dirs, survs, edges, dist)
        seen = [dict() for _ in range(R)]
        cyc = [None] * R
        dens = np.zeros((G + 1, R))
        br = np.zeros((G + 1, R))
        bw8 = np.zeros((G + 1, R))
        bw16 = np.zeros((G + 1, R))
        w8 = ((N - 8) // 2, (N - 8) // 2, 8, 8)
        w16 = ((N - 16) // 2, (N - 4) // 2, 16, 4)
        snap = None
        prev = b.state.copy()
        for k in range(G + 1):
            st = b.state
            dens[k] = st.reshape(R, -1).mean(axis=1)
            if k:
                born = (st == 1) & (prev == 0)
                br[k] = born.reshape(R, -1).sum(axis=1)
                x, y, w, h = w8
                bw8[k] = born[:, y:y + h, x:x + w].reshape(R, -1).sum(axis=1)
                x, y, w, h = w16
                bw16[k] = born[:, y:y + h, x:x + w].reshape(R, -1).sum(axis=1)
            if k == min(300, G):
                snap = st.copy()
            todo = [r for r in range(R) if cyc[r] is None]
            if todo:
                import hashlib as _h
                for r in todo:
                    d = _h.blake2b(np.packbits(st[r]).tobytes(), digest_size=16).digest()
                    if d in seen[r]:
                        cyc[r] = (seen[r][d], k - seen[r][d])
                    else:
                        seen[r][d] = k
            prev = st.copy()
            if k < G:
                b.step()
        rows = []
        for r in range(R):
            d_, s_ = int(dirs[r]), int(survs[r])
            lo = late0
            dl = float(dens[lo:, r].mean())
            c = cyc[r]
            if c is not None and c[1] == 1:
                cls = "dies" if dl == 0 else ("flood" if dl > 0.9 else "freezes")
            elif c is not None:
                cls = f"P{c[1]}"
            else:
                cls = "no repeat"

            def bstats(s):
                s = s[lo:, r]
                mu = float(s.mean())
                sd = float(s.std())
                sm = np.convolve(s, np.ones(16) / 16, mode="valid")
                return {"mean": round(mu, 2), "std": round(sd, 2), "cv": round(sd / mu, 2) if mu > 0 else None,
                        "zero_frac": round(float(np.mean(s == 0)), 3),
                        "breath": round(float(sm.std() / mu), 3) if mu > 0 else None,
                        "max": int(s.max())}
            row = {"dir": ARROWS[d_], "surv": s_, "class": cls,
                   "transient": None if c is None else c[0], "period": None if c is None else c[1],
                   "density": round(dl, 3), "births_grid": bstats(br), "births_8x8": bstats(bw8),
                   "births_16x4": bstats(bw16)}
            P = row["period"]
            active = cls not in ("dies", "freezes", "flood")
            row["keeper"] = bool(active and (P is None or P >= 64) and row["births_8x8"]["mean"] >= 1.0)
            row["short_period"] = bool(active and P is not None and 2 <= P < 64)
            b8 = row["births_8x8"]
            row["sparse"] = bool(active and 0.3 <= b8["mean"] <= 4.0 and b8["zero_frac"] >= 0.2)
            rows.append(row)
        res["grids"][tag] = rows
        # contact sheet: rows = survival 1..8, columns = directions
        if not NO_PNG:
            fig, axs = plt.subplots(8, 8, figsize=(8.4, 9.0), dpi=80)
            for r in range(R):
                d_, s_ = int(dirs[r]), int(survs[r])
                a = axs[s_ - 1, d_]
                a.imshow(colour_rgb(snap[r]), interpolation="nearest")
                a.set_xticks([]); a.set_yticks([])
                row = rows[r]
                a.set_title(f"{ARROWS[d_]}{s_} {row['class'].replace('no repeat', 'nr')}", fontsize=7,
                            color="#c00000" if row["keeper"] else ("#0060c0" if row["short_period"] else "black"))
            fig.suptitle(f"R1 keeper audit {N}x{N}, {edges} edges, seed spacing {dist or default_dist(N)}, generation "
                         f"{min(300, G)} (red = keeper, blue = short period, nr = no repeat in {G})", fontsize=8)
            fig.tight_layout(rect=(0, 0, 1, 0.97))
            fn = f"r1_contact_{tag}.png"
            fig.savefig(out.path / fn, metadata={"Software": None})
            plt.close(fig)
            out.pngs.append(fn)
        # markdown: classification grid
        hdr = ["surv"] + ARROWS
        md_rows = []
        for s_ in range(1, 9):
            line = [s_]
            for d_ in range(8):
                row = rows[d_ * 8 + s_ - 1]
                cell = {"no repeat": "nr", "dies": "dies", "freezes": "frz", "flood": "flood"}.get(row["class"], row["class"])
                if row["class"] not in ("dies", "freezes", "flood"):
                    cell += f" d{row['density']:.2f} b{row['births_8x8']['mean']:.1f}"
                if row["keeper"]:
                    cell = f"**{cell}**"
                line.append(cell)
            md_rows.append(line)
        out.table(f"R1 {N}x{N} {edges}, seed spacing {dist or default_dist(N)}: class, live density, births/gen in the 8x8 window (keepers bold)", hdr, md_rows)
        print(f"R1 {tag}: keepers {[r['dir'] + str(r['surv']) for r in rows if r['keeper']]}", flush=True)
    # summary per grid
    summ = []
    for key, rows in res["grids"].items():
        kp = [r for r in rows if r["keeper"]]
        sp = [r for r in rows if r["short_period"]]
        sparse = [r for r in rows if r["sparse"]]
        summ.append([key, len(kp), ", ".join(f"{r['dir']}{r['surv']}" for r in kp),
                     ", ".join(f"{r['dir']}{r['surv']}:P{r['period']}" for r in sp),
                     ", ".join(f"{r['dir']}{r['surv']}" for r in sparse),
                     sum(r["class"] in ("dies", "freezes", "flood") for r in rows)])
    out.table("R1 summary", ["grid/edges", "keepers", "keeper rules", "short periods (2-63)", "sparse births (8x8 mean 0.3-4, >=20 % empty ticks)", "dead/frozen/flood"], summ)
    # breathing of the keepers
    br_rows = []
    for key, rows in res["grids"].items():
        for r in rows:
            if r["keeper"]:
                g, w8, w16 = r["births_grid"], r["births_8x8"], r["births_16x4"]
                br_rows.append([key, f"{r['dir']}{r['surv']}", r["density"], f"{g['mean']} (cv {g['cv']})",
                                f"{w8['mean']} ± {w8['std']} (cv {w8['cv']}, breath {w8['breath']}, empty {w8['zero_frac']})",
                                f"{w16['mean']} ± {w16['std']} (cv {w16['cv']}, breath {w16['breath']}, empty {w16['zero_frac']})"])
    out.table("R1 keepers: births per generation (whole grid; 8x8 and 16x4 windows at the centre; gens 300-4000)",
              ["grid/edges", "rule", "density", "grid births", "8x8 births", "16x4 births"], br_rows)
    return res


# ======================================================================================== R2 ====

def bayer_ratio_db(a: np.ndarray) -> float:
    """Spatial power at the 4 x 4 dither's lattice frequencies (kx, ky multiples of N/4, not both 0)
    against the mean power of all other non-DC bins, dB. ~0 dB = no dither imprint."""
    N = a.shape[0]
    P = np.abs(np.fft.fft2(a.astype(float) - a.mean())) ** 2
    k = np.arange(N)
    on = (k % (N // 4) == 0)
    mask = on[:, None] & on[None, :]
    mask[0, 0] = False
    other = ~mask
    other[0, 0] = False
    return float(10 * np.log10((P[mask].mean() + 1e-12) / (P[other].mean() + 1e-12)))


def gen_class(digests_seen: dict, d: bytes, k: int):
    if d in digests_seen:
        return digests_seen[d], k - digests_seen[d]
    digests_seen[d] = k
    return None


def per_gen_stats(alive: np.ndarray, roi) -> dict:
    x, y, w, h = roi
    born = alive[1:] & ~alive[:-1]
    flips = alive[1:] != alive[:-1]
    return {"density": alive[1:].reshape(len(alive) - 1, -1).mean(axis=1),
            "births_grid": born.reshape(len(born), -1).sum(axis=1),
            "births_roi": born[:, y:y + h, x:x + w].reshape(len(born), -1).sum(axis=1),
            "flips": flips.reshape(len(flips), -1).mean(axis=1)}


def frame_centroid(y: np.ndarray):
    mag, freqs = stft_mag(y.mean(axis=1).astype(np.float64))
    p = mag ** 2
    tot = p.sum(axis=1)
    cen = (p * freqs).sum(axis=1) / np.maximum(tot, 1e-20)
    cen[tot < tot.max() * 1e-6] = np.nan
    t = (np.arange(len(cen)) * 512 + 1024) / SR
    return t, cen


def r2(out: Out) -> dict:
    """Continuous Survival by 4 x 4 Bayer dither on 32^2: a static scan (every 1/16 from 1 to 8, from the
    seed) and 20-s sweeps 1 -> 8 (and 8 -> 1) through Struck and the raw pickup."""
    import matplotlib.pyplot as plt
    N, gps = 32, 8.0
    dur = 6.0 if QUICK else 20.0
    roi = (8, 8, 16, 16)
    n = int(dur * SR)
    K = int(dur * gps) + 1
    ticks = np.round(np.arange(K + 1) * SR / gps).astype(np.int64)
    dirs = [0, 1, 7]
    svals = 1 + np.arange(113) / 16.0
    G0, G1 = (100, 150) if QUICK else (300, 400)
    res = {"grid": N, "gens_per_s": gps, "roi": roi, "static_scan_gens": [G0, G1], "dirs": {}}
    note = midi_hz(36)
    for d in dirs:
        A = ARROWS[d]
        # --- static scan
        scan = []
        for s in svals:
            ca = UserCA2(N, N, None, d, float(s))
            seen, cyc = {}, None
            dens, brs, flp, bay = [], [], [], []
            prev = ca.state.copy()
            for k in range(G1 + 1):
                if cyc is None:
                    cyc = gen_class(seen, ca.state.tobytes(), k)
                if k >= G0:
                    a = ca.state == 1
                    dens.append(a.mean())
                    bb = a & (prev == 0)
                    brs.append(bb[roi[1]:roi[1] + 16, roi[0]:roi[0] + 16].sum())
                    flp.append(np.mean(ca.state != prev))
                    if k % 10 == 0:
                        bay.append(bayer_ratio_db(a))
                prev = ca.state.copy()
                ca.step()
            dl = float(np.mean(dens))
            if cyc is not None and cyc[1] == 1:
                cls = "dies" if dl == 0 else ("flood" if dl > 0.9 else "freezes")
            elif cyc is not None:
                cls = f"P{cyc[1]}"
            else:
                cls = "nr"
            scan.append({"s": float(s), "class": cls, "density": round(dl, 4),
                         "births_roi": round(float(np.mean(brs)), 2), "flips": round(float(np.mean(flp)), 4),
                         "bayer_db": round(float(np.median(bay)), 2), "snap": ca.state.copy()})
        # jumps between neighbouring s values
        dens_arr = np.array([r["density"] for r in scan])
        br_arr = np.array([r["births_roi"] for r in scan])
        jumps = [{"from": scan[i]["s"], "to": scan[i + 1]["s"], "d_density": round(float(dens_arr[i + 1] - dens_arr[i]), 3),
                  "d_births": round(float(br_arr[i + 1] - br_arr[i]), 2), "class": f"{scan[i]['class']} -> {scan[i + 1]['class']}"}
                 for i in range(len(scan) - 1)
                 if abs(dens_arr[i + 1] - dens_arr[i]) > 0.05 or abs(br_arr[i + 1] - br_arr[i]) > max(3.0, 0.3 * max(br_arr[i], 1))]
        ranges = []
        for r in scan:
            if ranges and ranges[-1][2] == r["class"]:
                ranges[-1][1] = r["s"]
            else:
                ranges.append([r["s"], r["s"], r["class"]])
        frac = [r for r in scan if abs(r["s"] - round(r["s"])) > 1e-9 and r["class"] not in ("flood", "freezes", "dies")]
        ints = [r for r in scan if abs(r["s"] - round(r["s"])) < 1e-9 and r["class"] not in ("flood", "freezes", "dies")]
        bay_frac = float(np.median([r["bayer_db"] for r in frac])) if frac else None
        bay_int = float(np.median([r["bayer_db"] for r in ints])) if ints else None
        dres = {"scan": [{k: v for k, v in r.items() if k != "snap"} for r in scan], "jumps": jumps,
                "class_ranges": [[a, b, c] for a, b, c in ranges],
                "bayer_db_median_fractional_active": rnd(bay_frac), "bayer_db_median_integer_active": rnd(bay_int),
                "bayer_db_max_fractional": rnd(max((r["bayer_db"] for r in frac), default=None))}
        # --- sweeps
        sweeps = {}
        for way in ("up", "down"):
            def s_of(k, way=way):
                p = min(1.0, k / (K - 1))
                s = 1 + 7 * p if way == "up" else 8 - 7 * p
                return float(np.round(s * 16) / 16)
            ca = UserCA2(N, N, None, d, s_of(0))
            alive = run_schedule(ca, K, schedule=lambda k: (d, s_of(k + 1)))
            st = per_gen_stats(alive, roi)
            s_gen = np.array([s_of(k) for k in range(1, K + 1)])
            rois = [roi] * (K + 1)
            ev = E.strikes(alive, ticks, n, rois, select="all", row_map="roi", normalise="sqrt")
            st_audio = E.struck_audio(ev, n, 16, base=110.0, t60=0.8)
            xs, ys, ws, hs = (np.full(n, v) for v in roi)
            pk = E.pickup(alive, n, gps, xs, ys, ws, hs, note, xfade_ms=5.0)
            pk_audio = np.stack([pk, pk], axis=1)
            snaps = snaps_from(alive, gps, list(np.linspace(0.05 * dur, 0.95 * dur, 6)), lambda t: roi)
            info = {"engine": "R2", "rule": f"user {A} survival {way} 1->8 (Bayer)", "grid": N, "roi": roi, "gens_per_s": gps}
            ws_ = out.wav(f"r2_sweep_{A}_{way}_struck", st_audio, False, f"Bayer survival sweep {way} over {dur:g} s, {A}, 32^2, Struck (E3 pent, 1/sqrt cells)", info, snaps, grid=(N, N))
            wp_ = out.wav(f"r2_sweep_{A}_{way}_pickup", pk_audio, True, f"Bayer survival sweep {way}, {A}, 32^2, raw pickup (E1 tuned C2, 5 ms crossfade)", info, snaps, grid=(N, N))
            t_s, cen_s = frame_centroid(ws_["y"])
            t_p, cen_p = frame_centroid(wp_["y"])
            sweeps[way] = {"s": s_gen, "density": st["density"], "births_roi": st["births_roi"], "flips": st["flips"],
                           "cen_struck": (t_s, cen_s), "cen_pickup": (t_p, cen_p)}
            # where does the sweep stop producing births?
            nz = np.flatnonzero(st["births_roi"] > 0)
            last_birth_s = float(s_gen[nz[-1]]) if nz.size else None
            nz16 = nz[nz >= 16]                                       # past the seed's first transient (2 s)
            first_birth_s = float(s_gen[nz16[0]]) if nz16.size else None
            dres[f"sweep_{way}"] = {"final_density": rnd(st["density"][-1], 3),
                                    "gens_with_births_roi": int(nz.size), "of_gens": int(len(s_gen)),
                                    "last_birth_at_s": last_birth_s, "first_birth_after_2s_at_s": first_birth_s,
                                    "flood_reached_at_s": rnd(next((float(s_gen[i]) for i in range(len(s_gen)) if st["density"][i] > 0.999), None)),
                                    "struck_rms_dbfs": ws_["m"]["rms_dbfs"], "pickup_rms_dbfs": wp_["m"]["rms_dbfs"],
                                    "struck_silence": ws_["m"]["silence_fraction"], "pickup_silence": wp_["m"]["silence_fraction"]}
        res["dirs"][A] = dres
        # --- plot
        if not NO_PNG:
            fig = plt.figure(figsize=(13, 9.5), dpi=80)
            gs = fig.add_gridspec(3, 6, height_ratios=[1, 1, 1.1], hspace=0.45, wspace=0.3)
            ax = fig.add_subplot(gs[0, :3])
            ax.plot(svals, dens_arr, "k.-", lw=0.8, ms=3, label="static scan (from seed, gens 300-400)")
            for way, col in (("up", "#c03020"), ("down", "#2060c0")):
                ax.plot(sweeps[way]["s"], sweeps[way]["density"], color=col, lw=1, label=f"20-s sweep {way}")
            ax.set_xlabel("survival"); ax.set_ylabel("live density"); ax.legend(fontsize=7); ax.set_title(f"{A}: density vs survival", fontsize=9, loc="left")
            ax = fig.add_subplot(gs[0, 3:])
            ax.plot(svals, br_arr, "k.-", lw=0.8, ms=3, label="static scan")
            for way, col in (("up", "#c03020"), ("down", "#2060c0")):
                ax.plot(sweeps[way]["s"], sweeps[way]["births_roi"], color=col, lw=0.8, label=f"sweep {way}")
            ax.set_xlabel("survival"); ax.set_ylabel("births / gen in 16x16 ROI"); ax.legend(fontsize=7)
            ax = fig.add_subplot(gs[1, :3])
            for way, col in (("up", "#c03020"), ("down", "#2060c0")):
                t_, c_ = sweeps[way]["cen_struck"]
                s_t = 1 + 7 * np.clip(t_ / dur, 0, 1) if way == "up" else 8 - 7 * np.clip(t_ / dur, 0, 1)
                ax.semilogy(s_t, c_, ".", color=col, ms=1.5, label=f"Struck {way}")
                t_, c_ = sweeps[way]["cen_pickup"]
                ax.semilogy(s_t[:len(c_)], c_, ".", color=col, ms=1.5, alpha=0.3, label=f"Pickup {way}")
            ax.set_xlabel("survival"); ax.set_ylabel("centroid Hz"); ax.legend(fontsize=7, markerscale=5)
            ax = fig.add_subplot(gs[1, 3:])
            ax.plot(svals, [r["bayer_db"] for r in scan], "k.-", lw=0.8, ms=3)
            ax.axhline(0, color="grey", lw=0.5)
            ax.set_xlabel("survival"); ax.set_ylabel("dB"); ax.set_title("4x4 dither imprint: spatial power at N/4 lattice bins vs rest", fontsize=9, loc="left")
            for i, s in enumerate([5.5, 6.0, 6.25, 6.5, 7.0, 7.5]):
                r = scan[int(round((s - 1) * 16))]
                a = fig.add_subplot(gs[2, i])
                a.imshow(colour_rgb(r["snap"]), interpolation="nearest")
                a.set_title(f"s {s:g}: {r['class']}", fontsize=8); a.set_xticks([]); a.set_yticks([])
            fn = f"r2_survival_{A}.png"
            fig.savefig(out.path / fn, metadata={"Software": None})
            plt.close(fig)
            out.pngs.append(fn)
    # tables
    rows = []
    for A, dres in res["dirs"].items():
        rng = "; ".join(f"{a:g}-{b:g} {c}" for a, b, c in dres["class_ranges"])
        rows.append([A, rng, len(dres["jumps"]), dres["bayer_db_median_integer_active"], dres["bayer_db_median_fractional_active"],
                     dres["bayer_db_max_fractional"]])
    out.table("R2 static scan (32^2, from the seed, gens 300-400): class by survival range, jumps, dither imprint",
              ["dir", "class ranges (survival: class)", "jumps between 1/16 steps", "imprint dB, integer s (median)", "imprint dB, fractional s (median)", "imprint dB, fractional max"], rows)
    rows = []
    for A, dres in res["dirs"].items():
        for way in ("up", "down"):
            sw = dres[f"sweep_{way}"]
            rows.append([A, way, sw["flood_reached_at_s"], sw["first_birth_after_2s_at_s"], sw["last_birth_at_s"], f"{sw['gens_with_births_roi']}/{sw['of_gens']}",
                         sw["final_density"], sw["struck_silence"], sw["pickup_silence"]])
    out.table("R2 20-s sweeps (8 gen/s): where the sweep floods and stops", ["dir", "way", "flood reached at s", "first birth in ROI after 2 s at s", "last birth in ROI at s",
                                                                             "gens with births", "final density", "Struck silence", "Pickup silence"], rows)
    jrows = []
    for A, dres in res["dirs"].items():
        for j in dres["jumps"]:
            jrows.append([A, f"{j['from']:.4g} -> {j['to']:.4g}", j["class"], j["d_density"], j["d_births"]])
    out.table("R2 static-scan jumps (density step > 0.05 or births step > 30 %)", ["dir", "s", "class", "d density", "d births/gen"], jrows)
    return res


# ======================================================================================== R3 ====

def struck_metrics(y: np.ndarray, ev: dict, n: int, nmodes: int, dur: float, m: dict) -> dict:
    mono = y.mean(axis=1).astype(np.float64)
    w = int(0.1 * SR)
    nw = n // w
    r = np.sqrt(np.mean(mono[:nw * w].reshape(nw, w) ** 2, axis=1))
    rdb = 20 * np.log10(np.maximum(r, 1e-12))
    live = rdb > -60
    lvl = float(np.subtract(*np.percentile(rdb[live], [90, 10]))) if live.sum() > 3 else None
    tt = np.unique(ev["t"])
    d = int(0.01 * SR)
    ratios = []
    for t in tt:
        if t - d < 0 or t + d > n:
            continue
        a = np.sqrt(np.mean(mono[t:t + d] ** 2))
        b = np.sqrt(np.mean(mono[t - d:t] ** 2))
        ratios.append(20 * np.log10((a + 1e-9) / (b + 1e-9)))
    modes = ev["mode"]
    hist = np.bincount(modes, minlength=nmodes)[:nmodes] if len(modes) else np.zeros(nmodes)
    p = hist / max(1, hist.sum())
    ent = float(-(p[p > 0] * np.log2(p[p > 0])).sum() / np.log2(nmodes)) if hist.sum() else 0.0
    st = ev["strikes_tick"]
    return {"strikes_per_s": round(len(ev["t"]) / dur, 1), "strikes_per_tick_mean": round(float(st.mean()), 2),
            "strikes_per_tick_max": int(st.max()) if len(st) else 0, "births_per_tick_mean": round(float(ev["births_tick"].mean()), 2),
            "rest_ticks": round(float(np.mean(st == 0)), 3), "level_p10_p90_db": rnd(lvl, 1),
            "onset_ratio_db_median": rnd(np.median(ratios), 1) if ratios else None,
            "coverage": round(float(np.mean(hist > 0)), 2), "mode_entropy": round(ent, 2),
            "onsets_per_s": m["onsets_per_s"], "silence": m["silence_fraction"], "rms_dbfs": m["rms_dbfs"],
            "crest_db": m["crest_db"]}


R3_VARIANTS = [("all", dict(select="all")), ("dens40", dict(select="dens", dens=0.4)),
               ("cap4_lownb", dict(select="cap", cap=4, how="lownb")), ("cap4_stride", dict(select="cap", cap=4, how="stride")),
               ("cap8_lownb", dict(select="cap", cap=8, how="lownb")), ("cap8_stride", dict(select="cap", cap=8, how="stride")),
               ("frontier", dict(select="frontier"))]


def r3(out: Out) -> dict:
    dur = 3.0 if QUICK else 10.0
    warm = 200
    n = int(dur * SR)
    res = {"rules": ["user NW6 (32^2, 64^2)", "user SE7 (32^2: R1's sparse keeper)"], "warmup_gens": warm, "rows": []}
    rows = []
    for rname, d, s, grids in (("NW6", 0, 6.0, (32, 64)), ("SE7", 7, 7.0, (32,))):
        for G in grids:
            for (wname, wsz) in (("16x16", 16), ("8x8", 8)):
                roi = ((G - wsz) // 2, (G - wsz) // 2, wsz, wsz)
                for gps, cname in ((8.0, "1/16@120"), (20.0, "free 20 Hz")):
                    K = int(dur * gps) + 1
                    ca = UserCA2(G, G, None, d, s)
                    stack = run_schedule(ca, warm + K)
                    alive = stack[warm:]
                    ticks = np.round(np.arange(K + 1) * SR / gps).astype(np.int64)
                    rois = [roi] * (K + 1)
                    for vname, kw in R3_VARIANTS:
                        ev = E.strikes(alive, ticks, n, rois, row_map="roi", normalise="sqrt", **kw)
                        audio = E.struck_audio(ev, n, wsz, base=110.0, t60=0.8)
                        name = f"r3_{rname}_{G}_{wname}_{int(gps)}gps_{vname}"
                        if rname == "NW6":
                            write = (G == 32 and ((wname == "16x16" and gps == 8.0) or (wname == "8x8" and gps == 20.0)))
                        else:
                            write = ((wname == "16x16" and gps == 8.0 and vname in ("all", "cap4_stride", "frontier"))
                                     or (wname == "8x8" and gps == 8.0 and vname == "frontier"))
                        if write:
                            snaps = snaps_from(alive, gps, list(np.linspace(0.05 * dur, 0.95 * dur, 6)), lambda t: roi)
                            w_ = out.wav(name, audio, False, f"Struck {vname}, {rname}, {G}^2, ROI {wname}, {cname}, pent from 110 Hz, T60 0.8 s",
                                         {"engine": "R3", "rule": f"user {rname} {vname}"}, snaps, grid=(G, G))
                            y, m = w_["y"], w_["m"]
                        else:
                            y, _ = output_stage(audio, False)
                            m = analyse(y)
                        sm = struck_metrics(y, ev, n, wsz, dur, m)
                        row = {"rule": rname, "grid": G, "roi": wname, "clock": cname, "variant": vname, **sm, "wav": name if write else None}
                        res["rows"].append(row)
                        rows.append([rname, G, wname, cname, vname, sm["strikes_per_s"], f"{sm['strikes_per_tick_mean']} / {sm['births_per_tick_mean']}",
                                     sm["rest_ticks"], sm["level_p10_p90_db"], sm["onset_ratio_db_median"], sm["onsets_per_s"],
                                     f"{sm['coverage']} / {sm['mode_entropy']}", sm["crest_db"]])
                    print(f"R3 {rname} {G} {wname} {cname} done", flush=True)
    out.table("R3 Struck strike selection (after 200 warm-up generations, 10 s, pent from 110 Hz, T60 0.8 s, strum 0.9)",
              ["rule", "grid", "ROI", "clock", "variant", "strikes/s", "strikes/tick (births/tick)", "empty ticks",
               "level p10-p90 dB (100 ms)", "onset ratio dB", "onsets/s", "coverage / entropy", "crest dB"], rows)
    return res


# ======================================================================================== R4 ====

R4_RULES = [(0, 6.0), (2, 7.0), (7, 7.0), (1, 7.0)]   # NW6, NE7, SE7, N7 (R1: dense, P768, sparse, P32/P64)
LAWS = ["abs", "ema", "ema_floor", "quant", "quant_floor"]
GATE_LAW = "quant_floor"   # the recommended law (prototypes-round2.md R4); used by the R4 renders
GVALS = [0.1, 0.3, 0.5, 0.7, 0.9]


def tick_features(alive: np.ndarray, rois: list):
    K = len(alive) - 1
    act = np.zeros(K)
    den = np.zeros(K)
    for k in range(1, K + 1):
        x, y, w, h = rois[k]
        a1 = alive[k, y:y + h, x:x + w]
        act[k - 1] = np.mean(a1 != alive[k - 1, y:y + h, x:x + w])
        den[k - 1] = a1.mean()
    return act, den


def gate_stats(o: np.ndarray, gps: float) -> dict:
    dur = len(o) / gps
    cl = E.run_lengths(o, False) / gps
    op = E.run_lengths(o, True) / gps
    opens = int(np.sum(np.diff(np.concatenate([[False], o]).astype(np.int8)) == 1))
    closed = float(1 - o.mean())
    return {"closed": round(closed, 3), "openings_per_s": round(opens / dur, 2),
            "closed_run_med_s": rnd(np.median(cl), 3) if len(cl) else 0.0, "closed_run_max_s": rnd(cl.max(), 3) if len(cl) else 0.0,
            "open_run_med_s": rnd(np.median(op), 3) if len(op) else 0.0, "open_run_max_s": rnd(op.max(), 3) if len(op) else 0.0,
            "stuck_closed": bool(closed >= 0.95 or (len(cl) and cl.max() >= 4.0)), "stuck_open": bool(o.mean() >= 0.95)}


def events_render(alive, ticks, n, rois, roi_arr, gps, g_act, g_den, sine_hz=55.0, mix=(1.0, 0.5, 0.35), click_ms=0.5):
    """Round 1's E5 (clicks, density sine, bit bursts) with causal gates per tick: the activity gate is
    the shared master (clicks and bits pass while it is open), the sine needs the master and the density
    gate; clicks scaled 1/sqrt(cells)."""
    from scipy import signal as sg
    from proto.e5_events import ramp_gate
    G = alive.shape[2]
    step = SR / gps
    K = len(alive) - 1
    imp_l = np.zeros(n)
    imp_r = np.zeros(n)
    for k in range(1, K + 1):
        if ticks[k] >= n or not g_act[k - 1]:
            continue
        x, y, w, h = rois[k]
        born = alive[k, y:y + h, x:x + w] & ~alive[k - 1, y:y + h, x:x + w]
        rr, cc = np.nonzero(born)
        if rr.size == 0:
            continue
        from proto.common import neighbour_count
        nb = neighbour_count(alive[k])[y:y + h, x:x + w][rr, cc]
        at = (ticks[k] + np.round(0.9 * cc / max(1, w) * step)).astype(np.int64)
        ok = at < n
        amp = np.maximum(nb, 1) / 8.0 / np.sqrt(w * h)
        left = cc < (w / 2)
        np.add.at(imp_l, at[ok & left], amp[ok & left])
        np.add.at(imp_r, at[ok & ~left], amp[ok & ~left])
    a = np.exp(-1.0 / (click_ms * 1e-3 * SR))
    L = mix[0] * sg.lfilter([1.0], [1.0, -a], imp_l)
    R = mix[0] * sg.lfilter([1.0], [1.0, -a], imp_r)
    gi = np.clip(np.floor(np.arange(n) * gps / SR).astype(np.int64) - 1, 0, K - 1)   # gate of the tick that started this step
    gk = np.floor(np.arange(n) * gps / SR).astype(np.int64)
    ga = np.where(gk >= 1, g_act[gi], False).astype(float)
    gd = np.where(gk >= 1, g_den[gi] & g_act[gi], False).astype(float)   # the activity gate is the shared master
    s = np.sin(2 * np.pi * sine_hz * np.arange(n) / SR) * ramp_gate(gd, 2.0)
    L += mix[1] * s
    R += mix[1] * s
    xs, ys, ws, hs = roi_arr
    Ln = ws * hs
    j = np.arange(n) % Ln
    lev = np.where(alive, 1.0, -1.0).reshape(len(alive), -1)
    v = lev[np.minimum(gk, K), (ys + j // ws) * G + xs + j % ws] * ramp_gate(ga, 1.0)
    L += mix[2] * v * 0.6
    R += mix[2] * v
    return np.stack([L, R], axis=1), float(ga.mean()), float(gd.mean())


def r4(out: Out) -> dict:
    gps = 8.0
    dur = 20.0
    n = int(dur * SR)
    K = int(dur * gps) + 1
    ticks = np.round(np.arange(K + 1) * SR / gps).astype(np.int64)
    res = {"gens_per_s": gps, "conditions": []}
    cond = []
    for G, M in ((32, 16), (64, 32)):
        gfn = gesture_roi(G, M)
        rois = [gfn(min(ticks[k], n - 1) / SR) for k in range(K + 1)]
        for d, s in R4_RULES:
            alive = run_schedule(UserCA2(G, G, None, d, s), K)
            act, den = tick_features(alive, rois)
            cond.append({"G": G, "rule": f"{ARROWS[d]}{s:g}", "act": act, "den": den, "alive": alive, "rois": rois, "gfn": gfn})
            res["conditions"].append({"grid": G, "rule": f"{ARROWS[d]}{s:g}", "activity_mean": rnd(act.mean(), 3),
                                      "activity_p10_p90": [rnd(np.percentile(act, 10), 3), rnd(np.percentile(act, 90), 3)],
                                      "density_mean": rnd(den.mean(), 3), "activity_zero_ticks": rnd(np.mean(act == 0), 3)})
    table = {}
    rows = []
    for feat in ("act", "den"):
        for law in LAWS:
            for g in GVALS:
                stats = [gate_stats(E.gate(c[feat], law, g), gps) for c in cond]
                cl = [s_["closed"] for s_ in stats]
                op = [s_["openings_per_s"] for s_ in stats]
                mx = [s_["closed_run_max_s"] for s_ in stats]
                key = f"{feat}_{law}_{g}"
                table[key] = stats
                rows.append([{"act": "activity", "den": "density"}[feat], law, g,
                             f"{np.median(cl):.2f} [{min(cl):.2f}-{max(cl):.2f}]", f"{np.median(op):.2f} [{min(op):.2f}-{max(op):.2f}]",
                             f"{max(mx):.2f}", sum(s_["stuck_closed"] for s_ in stats), sum(s_["stuck_open"] for s_ in stats)])
    res["laws"] = table
    out.table("R4 causal gates under the gesture (4 rules x 2 grids = 8 conditions, 160 ticks at 8 gen/s): closed fraction and openings/s "
              "as median [min-max] over the conditions", ["feature", "law", "g", "closed", "openings/s", "longest closed run s (max)",
                                                          "stuck closed (of 8)", "stuck open (of 8)"], rows)
    crow = []
    for c, info in zip(cond, res["conditions"]):
        cells = []
        for law in ("ema_floor", "quant_floor"):
            sa = gate_stats(E.gate(c["act"], law, 0.5), gps)
            cells.append(f"{sa['closed']} / {sa['openings_per_s']} / {sa['closed_run_max_s']}")
        sd = gate_stats(E.gate(c["den"], GATE_LAW, 0.5), gps)
        crow.append([c["G"], c["rule"], info["activity_mean"], info["activity_p10_p90"], info["activity_zero_ticks"], info["density_mean"],
                     *cells, f"{sd['closed']} / {sd['openings_per_s']}"])
    out.table("R4 per condition: ROI activity under the gesture and two gate laws at g = 0.5",
              ["grid", "rule", "activity mean", "activity p10-p90", "ticks with no flip", "density mean",
               "ema_floor on activity: closed / openings/s / longest closed s", "quant_floor on activity: same",
               "quant_floor on density: closed / openings/s"], crow)
    # renders: the event layer with the causal gates (GATE_LAW, g = 0.5) on 32^2
    wrows = []
    for c in cond:
        if c["G"] != 32 or c["rule"] not in ("NW6", "SE7"):
            continue
        for g in (0.5, 0.25):
            ga = E.gate(c["act"], GATE_LAW, g)
            gd = E.gate(c["den"], GATE_LAW, g)
            roi_arr = roi_per_sample(c["gfn"], n)
            audio, fa, fd = events_render(c["alive"], ticks, n, c["rois"], roi_arr, gps, ga, gd)
            name = f"r4_events_gate{int(g * 100)}_{c['rule']}_32"
            snaps = snaps_from(c["alive"], gps, [1.0, 4.0, 7.5, 12.5, 15.6, 18.4], c["gfn"])
            w_ = out.wav(name, audio, True, f"E5 layers with causal gates ({GATE_LAW}, g {g}), {c['rule']}, 32^2, gesture",
                         {"engine": "R4", "rule": f"user {c['rule']}"}, snaps, GESTURE_SEGMENTS, roi_arr, audio.mean(axis=1), (32, 32))
            wrows.append([name, c["rule"], g, round(1 - fa, 3), round(1 - fd, 3), w_["m"]["silence_fraction"], w_["m"]["onsets_per_s"], w_["m"]["rms_dbfs"]])
    out.table(f"R4 renders (event layer, {GATE_LAW} gates on 32^2 under the gesture)",
              ["render", "rule", "g", "activity gate closed", "density gate closed", "silence (<-60 dBFS)", "onsets/s", "RMS dBFS"], wrows)
    for c in cond:
        c.pop("alive")
    return res


# ======================================================================================== R5 ====

R5_RULES = [("cyclic n8 t1", {"rule": "cyclic", "n": 8, "t": 1, "seed": 3}), ("GH R3", {"rule": "gh", "refr": 3, "k": 1}),
            ("brian", {"rule": "brian"}), ("user NW6", {"rule": "user", "dir": 0, "surv": 6})]


def probe_value(level: np.ndarray) -> float:
    G = level.shape[0]
    return float(level[G // 2 - 2:G // 2 + 2, G // 2 - 2:G // 2 + 2].mean())


def e2_series(spec: dict, G: int, ngen: int, perturb=None, schedule=None, reseed=None) -> np.ndarray:
    """Probe series per generation; perturb(k, ca) mutates ca.state; reseed(k) -> new CA or None."""
    if schedule is not None:
        ca = UserCA2(G, G, None, spec.get("dir", 0), schedule(0))
    else:
        ca = make_ca(spec, G, G)
    vals = np.empty(ngen + 1)
    for k in range(ngen + 1):
        if reseed is not None:
            c2 = reseed(k)
            if c2 is not None:
                ca = c2
        if perturb is not None:
            perturb(k, ca)
        vals[k] = probe_value(ca.level())
        if schedule is not None:
            s = schedule(k + 1)
            if s != ca.survival:
                ca.set_rule(ca.ref_dir, s)
        ca.step()
    return vals


def f0_clusters(y: np.ndarray) -> dict:
    pit = nsdf_pitch(y.mean(axis=1).astype(np.float64))
    f0 = np.array([f for _, f, c in pit if c >= 0.8])
    if len(f0) == 0:
        return {"pitched": 0.0, "distinct_semitones": 0, "f0_set": []}
    semis = np.round(12 * np.log2(f0 / 55.0)).astype(int)
    vals, cnt = np.unique(semis, return_counts=True)
    keep = vals[cnt >= 3]
    return {"pitched": round(len(f0) / len(pit), 3), "distinct_semitones": int(len(keep)),
            "f0_set": [round(55.0 * 2 ** (v / 12), 1) for v in keep[:12]]}


def r5(out: Out) -> dict:
    from proto.ca import run
    from proto.e2_oscillator import series
    dur = 3.0 if QUICK else 12.0
    n = int(dur * SR)
    res = {"fixed": [], "perturb": []}
    rows = []
    Ptab = {}
    for name, spec in R5_RULES:
        for G in (8, 16):
            ca = make_ca(spec, G, G)
            _, levels, cyc = run(ca, 20000 if not QUICK else 4000)
            sp = series_period(series(levels, "probe"))
            P = (sp or {}).get("period") or (cyc or {}).get("period")
            T = (sp or {}).get("start", (cyc or {}).get("start", 0))
            Ptab[(name, G)] = (P, T, cyc)
            for f0 in (55.0, 110.0, 220.0):
                row = {"rule": name, "grid": G, "f0_target": f0, "grid_cycle": cyc, "probe_period": P, "probe_transient_gens": T}
                if not P or P == 1:
                    row.update({"silent": True})
                    res["fixed"].append(row)
                    rows.append([name, G, f0, (cyc or {}).get("period"), P, "-", "-", "-", "-", "silent (frozen/dead)", "-", "-", "-", "-"])
                    continue
                Nx = SR / (f0 * P)
                N = max(1, int(round(Nx)))
                f_int = SR / (N * P)
                err = 1200 * np.log2(f_int / f0)
                stepc = 1200 * np.log2((N + 1) / N)
                ngen = int(np.ceil(n / N)) + 1
                s = series(run(make_ca(spec, G, G), ngen)[1], "probe")
                v = s[np.arange(n) // N]
                audio = np.stack([v, v], axis=1)
                y, _ = output_stage(audio, True)
                t_tr = T * N / SR
                a0 = min(n - SR, int((t_tr + 0.25) * SR))
                m_all = analyse(y)
                m_post = analyse(y[a0:])
                ops = 20 * G * G / N + 10
                row.update({"N_exact": round(Nx, 3), "N": N, "f0_integer_N": round(f_int, 2), "cents_error": round(err, 1),
                            "cents_per_N_step": round(stepc, 1), "transient_s": round(t_tr, 4), "ops_per_sample": round(ops, 1),
                            "post": {k: m_post[k] for k in ("spectral_flux", "novelty_db_median_last_half", "pitched_fraction", "f0_hz_median", "centroid_hz_median")},
                            "settle_s": m_all["spectral_settle_s"]})
                if G == 16 and f0 == 110.0:
                    from proto.ca import alive_of
                    c0 = make_ca(spec, G, G)
                    st0 = run(c0, 64)[0]
                    snaps = snaps_from(alive_of(c0.kind, st0, c0.nstates), SR / N, [0.0, 0.0005, 0.001, 0.002, 0.004, 0.008])
                    out.wav(f"r5_fixed_{name.replace(' ', '_')}_16_110", audio, True, f"E2 fixed N={N}, {name} 16^2, probe, target 110 Hz",
                            {"engine": "R5", "rule": name}, snaps, grid=(G, G))
                res["fixed"].append(row)
                rows.append([name, G, f0, (cyc or {}).get("period"), P, round(Nx, 2), N, f"{f_int:.2f} ({err:+.0f} c)", round(stepc, 0),
                             round(t_tr * 1000, 1), m_post["spectral_flux"], m_post["novelty_db_median_last_half"],
                             f"{m_post['pitched_fraction']} / {m_post['f0_hz_median']}", round(ops, 0)])
    out.table("R5 E2 at fixed N (probe readout, 12 s): period, tuning, stationarity, cost",
              ["rule", "grid", "target Hz", "grid period", "probe period P", "N exact", "N", "f0 at integer N", "cents per N step",
               "transient ms", "flux after", "novelty dB after", "pitched / f0 after", "ops/sample"], rows)
    # perturbations on 16^2 at 110 Hz
    prow = []
    for name, spec in R5_RULES:
        P, T, cyc = Ptab[(name, 16)]
        if not P or P == 1:
            continue
        N = max(1, int(round(SR / (110.0 * P))))
        ngen = int(np.ceil(n / N)) + 1
        every_reseed = int(round(0.5 * SR / N))
        every_draw = int(round(0.25 * SR / N))
        variants = {}

        def reseed(k, spec=spec, every=every_reseed):
            if k == 0 or k % every:
                return None
            sp2 = dict(spec)
            if spec["rule"] != "user":
                sp2["seed"] = spec.get("seed", 1) + k // every
            return make_ca(sp2, 16, 16)
        variants["reseed 0.5 s"] = dict(reseed=reseed)

        def draw(k, ca, spec=spec, every=every_draw):
            if k == 0 or k % every:
                return
            i = k // every
            r0 = int(E.chash(np.array([i]), np.array([1]), 7)[0] * 15)
            c0 = int(E.chash(np.array([i]), np.array([2]), 7)[0] * 15)
            st = ca.state
            sl = (slice(r0, r0 + 2), slice(c0, c0 + 2))
            if spec["rule"] == "cyclic":
                st[sl] = (st[sl] + 1) % ca.nstates
            elif spec["rule"] in ("gh", "brian"):
                st[sl] = 1
            else:
                st[sl] = 1 - st[sl]
        variants["draw 2x2 every 0.25 s"] = dict(perturb=draw)
        if spec["rule"] == "user":
            variants["survival sweep 5 -> 8"] = dict(schedule=lambda k, ng=ngen: float(np.round((5 + 3 * min(1, k / ng)) * 16) / 16))
        for vname, kw in variants.items():
            s = e2_series(spec, 16, ngen, **kw)
            v = s[np.arange(n) // N]
            audio = np.stack([v, v], axis=1)
            fname = f"r5_perturb_{name.replace(' ', '_')}_{vname.split()[0]}"
            w_ = out.wav(fname, audio, True, f"E2 16^2 N={N} (~110 Hz), {name}, perturbation: {vname}", {"engine": "R5", "rule": name}, None)
            fc = f0_clusters(w_["y"])
            m = w_["m"]
            res["perturb"].append({"rule": name, "variant": vname, "N": N, **fc, "novelty": m["novelty_db_median_last_half"],
                                   "flux": m["spectral_flux"], "silence": m["silence_fraction"], "settle_s": m["spectral_settle_s"]})
            prow.append([name, vname, N, fc["pitched"], fc["distinct_semitones"], ", ".join(str(x) for x in fc["f0_set"][:6]),
                         m["novelty_db_median_last_half"], m["spectral_flux"], m["silence_fraction"]])
    out.table("R5 perturbations (16^2, N for ~110 Hz, 12 s)", ["rule", "perturbation", "N", "pitched", "distinct f0 (semitone bins >= 3 frames)",
                                                               "f0 set Hz", "novelty dB", "flux", "silence"], prow)
    return res


# ================================================================================= R6 / R7 ====

STRUCK_DEFAULT = dict(select="cap", cap=4, how="stride")   # R3's recommendation, used by Weaver and the slots


def gesture_setup(G: int = 32, M: int = 16, rule=(0, 6.0), dur: float = 20.0, gps: float = 8.0):
    n = int(dur * SR)
    K = int(dur * gps) + 1
    ticks = np.round(np.arange(K + 1) * SR / gps).astype(np.int64)
    gfn = gesture_roi(G, M)
    rois = [gfn(min(ticks[k], n - 1) / SR) for k in range(K + 1)]
    alive = run_schedule(UserCA2(G, G, None, rule[0], rule[1]), K)
    roi_arr = roi_per_sample(gfn, n)
    snaps = snaps_from(alive, gps, [1.0, 4.0, 7.5, 12.5, 15.6, 18.4], gfn)
    return dict(G=G, n=n, K=K, ticks=ticks, gfn=gfn, rois=rois, alive=alive, roi_arr=roi_arr, snaps=snaps, gps=gps)


def seg_summary(m: dict) -> dict:
    seg = m.get("segments", {})
    ps = seg.get("per_segment", [])
    return {"centroids": " / ".join(f"{r['centroid_hz_median']:.0f}" for r in ps),
            "rms": " / ".join(f"{r['rms_dbfs']:.1f}" for r in ps),
            "f0": " / ".join(str(r["f0_hz_median"]) for r in ps),
            "onsets": " / ".join(f"{r['onsets_per_s']:.1f}" for r in ps),
            "cen_range": " / ".join(f"{r['centroid_oct_range_p10_p90']:.2f}" for r in ps),
            "change_pct": seg.get("change_step_percentile_median"), "above_p95": seg.get("changes_above_p95_fraction"),
            "db_per_doubling": seg.get("level_db_per_doubling_of_cells")}


def r6(out: Out) -> dict:
    S = gesture_setup()
    res = {"grid": 32, "rule": "NW6", "gesture": "gesture_roi(32, 16)", "rows": []}
    rows = []
    for f0, amt, passes in ((55.0, 0.5, None), (110.0, 0.5, None), (220.0, 0.5, None), (110.0, 0.0, None), (110.0, 0.25, None),
                            (110.0, 1.0, None), (55.0, 0.5, 4), (220.0, 1.0, None)):
        v, info = E.lasy2d(S["alive"], S["ticks"], S["n"], S["rois"], f0, amt, passes=passes)
        name = f"r6_lasy2d_{int(f0)}_a{int(amt * 100):03d}" + (f"_p{passes}" if passes else "")
        w_ = out.wav(name, np.stack([v, v], axis=1), True,
                     f"LASy ring (1-D user rule r2 s3, {info['ring_gens_per_s']} ring gen/s = 1 per {info['passes_per_ring_gen']} passes) at {f0:g} Hz, "
                     f"re-injected from ROI row (k mod h) with amount {amt}, NW6 32^2, gesture",
                     {"engine": "R6", "rule": "user NW6 + ring r2 s3", **info}, S["snaps"], GESTURE_SEGMENTS, S["roi_arr"], v, (32, 32))
        m = w_["m"]
        ss = seg_summary(m)
        row = {"f0": f0, "amount": amt, **info, "pitched": m["pitched_fraction"], "f0_measured": m["f0_hz_median"],
               "centroid": m["centroid_hz_median"], "centroid_oct_std": m["centroid_oct_std"], "novelty": m["novelty_db_median_last_half"],
               "flux": m["spectral_flux"], **ss, "wav": name}
        res["rows"].append(row)
        rows.append([name, f0, amt, info["passes_per_ring_gen"], info["ring_flip_fraction"], f"{m['pitched_fraction']} / {m['f0_hz_median']}", m["centroid_hz_median"],
                     m["centroid_oct_std"], m["novelty_db_median_last_half"], ss["centroids"], ss["cen_range"], ss["change_pct"], ss["above_p95"]])
    out.table("R6 LASy ring re-injected from the 2-D window (NW6 32^2, gesture, 20 s)",
              ["render", "f0", "amount", "passes per ring gen", "ring flips/gen (fraction)", "pitched / f0", "centroid Hz", "centroid spread oct",
               "novelty dB", "centroid per segment drag/width/height/jumps", "centroid p10-p90 oct per segment", "ROI-change step pct", "changes > p95"], rows)
    return res


def rms(x):
    return float(np.sqrt(np.mean(np.asarray(x, dtype=np.float64) ** 2))) + 1e-12


def r7(out: Out) -> dict:
    S = gesture_setup()
    n, gps = S["n"], S["gps"]
    xs, ys, ws, hs = S["roi_arr"]
    res = {"grid": 32, "rule": "NW6", "struck": STRUCK_DEFAULT, "rows": []}
    rows = []

    def record(name, audio, desc, dc=True, extra=None):
        w_ = out.wav(name, audio, dc, desc, {"engine": "R7", "rule": "user NW6", **(extra or {})}, S["snaps"], GESTURE_SEGMENTS,
                     S["roi_arr"], audio.mean(axis=1), (32, 32))
        m = w_["m"]
        ss = seg_summary(m)
        res["rows"].append({"name": name, **{k: m[k] for k in ("rms_dbfs", "crest_db", "silence_fraction", "onsets_per_s", "pitched_fraction",
                                                                "f0_hz_median", "centroid_hz_median", "centroid_oct_std", "novelty_db_median_last_half",
                                                                "jumps_per_s")}, **ss, **(extra or {})})
        rows.append([name, m["silence_fraction"], m["onsets_per_s"], f"{m['pitched_fraction']} / {m['f0_hz_median']}", m["centroid_hz_median"],
                     ss["centroids"], ss["cen_range"], ss["rms"], ss["change_pct"], ss["above_p95"], ss["db_per_doubling"], m["novelty_db_median_last_half"]])
        return w_

    for slew in (0.0, 20.0):
        a = E.orbit(S["alive"], n, gps, xs.astype(float), ys.astype(float), ws.astype(float), hs.astype(float), 110.0, 10.0, slew)
        record(f"r7_orbit_gesture_{'slew20' if slew else 'hard'}", a,
               f"X1 orbit inscribed in the ROI (centre and radii from the window), 110 Hz, 10 ms gen crossfade, ROI slew {slew:g} ms, NW6 32^2, gesture")
    note = midi_hz(36)
    raw_hard = dc_block(E.pickup(S["alive"], n, gps, xs, ys, ws, hs, note, xfade_ms=5.0))
    record("r7_pickup_gesture_32", np.stack([raw_hard, raw_hard], axis=1),
           "E1 tuned (C2, linear, 5 ms generation crossfade) alone, ROI switched hard, NW6 32^2, gesture (baseline)", dc=False)
    (px, py, pw, ph), ramp = E.roi_xfade(S["roi_arr"], 5.0)
    raw_prev = E.pickup(S["alive"], n, gps, px, py, pw, ph, note, xfade_ms=5.0)
    raw = dc_block(ramp * E.pickup(S["alive"], n, gps, xs, ys, ws, hs, note, xfade_ms=5.0) + (1 - ramp) * raw_prev)
    raw2 = np.stack([raw, raw], axis=1)
    record("r7_pickup_gesture_32_roixf5", raw2, "E1 tuned as above with a 5 ms readout crossfade on every ROI change, NW6 32^2, gesture", dc=False)
    ev = E.strikes(S["alive"], S["ticks"], n, S["rois"], row_map="grid", rows_per_degree=2, normalise="sqrt", **STRUCK_DEFAULT)
    st = E.struck_audio(ev, n, 16, base=note, t60=0.8)
    trim_db = 20 * np.log10(rms(raw2) / rms(st))
    record("r7_struck_gesture_32", st, f"Struck alone ({STRUCK_DEFAULT}), grid rows = pentatonic keyboard from C2, T60 0.8 s, NW6 32^2, gesture", dc=False)
    mix = 0.5 * raw2 / rms(raw2) + 0.5 * st / rms(st)
    record("r7_weaver_mix50", mix, "Weaver: E1 tuned + Struck on the same window, RMS-matched, 50 % mix, NW6 32^2, gesture",
           dc=False, extra={"raw_over_struck_rms_db": round(trim_db, 1)})
    env = E.lpg_env(ev["t"], ev["vel"], n, decay_ms=80.0)
    gated = raw2 * env[:, None]
    hyb = 0.5 * gated / rms(gated) + 0.5 * st / rms(st)
    record("r7_weaver_hybrid", hyb, "Weaver Hybrid: raw through an LPG opened by the strikes (80 ms decay) + Struck, RMS-matched 50 %, NW6 32^2, gesture",
           dc=False, extra={"lpg_open_fraction": round(float(np.mean(env > 0.01)), 3), "gated_over_raw_rms_db": round(20 * np.log10(rms(gated) / rms(raw2)), 1)})
    # the full v1 chain: the shared causal Gate (R4 law, g 0.5, on ROI activity) passes strikes only while open
    act, _ = tick_features(S["alive"], S["rois"])
    for g in (0.5, 0.25):
        gopen = E.gate(act, GATE_LAW, g)
        keep = gopen[np.clip(ev["gen"] - 1, 0, len(gopen) - 1)]
        evg = {k_: (v[keep] if k_ in ("t", "mode", "pan", "amp", "gen", "vel") else v) for k_, v in ev.items()}
        stg = E.struck_audio(evg, n, 16, base=note, t60=0.8)
        envg = E.lpg_env(evg["t"], evg["vel"], n, decay_ms=80.0)
        hg = 0.5 * raw2 * envg[:, None] / rms(gated) + 0.5 * stg / rms(st)      # the ungated trims: the gate only removes events
        record(f"r7_weaver_hybrid_gate{int(g * 100)}", hg,
               f"Weaver Hybrid with the shared Gate ({GATE_LAW}, g {g}, ROI activity): strikes and LPG only while open, NW6 32^2, gesture",
               dc=False, extra={"gate_closed_ticks": round(float(1 - gopen.mean()), 3)})
    res["raw_over_struck_rms_db"] = round(trim_db, 1)
    out.table("R7 gesture renders (NW6 32^2, gesture_roi(32, 16), 8 gen/s)",
              ["render", "silence", "onsets/s", "pitched / f0", "centroid Hz", "centroid per segment drag/width/height/jumps",
               "centroid p10-p90 oct per segment", "RMS per segment", "ROI-change step pct", "changes > p95", "dB per doubling of cells", "novelty dB"], rows)
    return res


# ======================================================================================== R8 ====

SLOTS = [dict(dir=0, surv=6.0, roi=(8, 8, 16, 16), note=36, t60=0.8, mix=0.5),
         dict(dir=2, surv=7.0, roi=(0, 22, 32, 6), note=43, t60=0.3, mix=0.3),
         dict(dir=7, surv=7.0, roi=(22, 0, 6, 32), note=31, t60=1.5, mix=0.7),
         dict(dir=1, surv=7.0, roi=(4, 4, 8, 8), note=48, t60=0.5, mix=0.5),
         dict(dir=5, surv=6.5, roi=(12, 12, 12, 4), note=39, t60=2.0, mix=0.6),
         dict(dir=0, surv=7.5, roi=(2, 16, 28, 14), note=34, t60=0.6, mix=0.4)]
ORDER = [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 3, 0, 5, 2]


def slot_run(restart: bool, glide_ms: float, gps: float = 8.0, seg_s: float = 1.0):
    G = 32
    gens_per_seg = int(round(seg_s * gps))
    nseg = len(ORDER)
    n = int(nseg * seg_s * SR)
    seg_n = int(seg_s * SR)
    K = nseg * gens_per_seg
    ticks = np.round(np.arange(K + 1) * SR / gps).astype(np.int64)
    seeds = []
    for i, sl in enumerate(SLOTS):           # Deck "Capture": a moment of the slot's own evolution is its seed
        c = UserCA2(G, G, None, sl["dir"], sl["surv"])
        for _ in range(24 + 8 * i):
            c.step()
        seeds.append(c.state.copy())
    s0 = SLOTS[ORDER[0]]
    ca = UserCA2(G, G, None, s0["dir"], s0["surv"])
    alive = np.empty((K + 1, G, G), dtype=bool)
    for k in range(K + 1):
        j = min(k // gens_per_seg, nseg - 1)
        sl = SLOTS[ORDER[j]]
        if k == 0:
            if restart:
                ca.state = seeds[ORDER[0]].copy()
        elif k % gens_per_seg == 0 and restart:
            ca.state = seeds[ORDER[j]].copy()
            ca.set_rule(sl["dir"], sl["surv"])
        else:
            if k % gens_per_seg == 0:
                ca.set_rule(sl["dir"], sl["surv"])
            ca.step()
        alive[k] = ca.state == 1
    rois = [SLOTS[ORDER[min(k // gens_per_seg, nseg - 1)]]["roi"] for k in range(K + 1)]
    sidx = np.minimum(np.arange(n) // seg_n, nseg - 1)
    cut = sidx * seg_n
    within = np.arange(n) - cut
    cur = np.array(ORDER)[sidx]
    prev = np.array([ORDER[0]] + ORDER[:-1])[sidx]
    glide = int(glide_ms * 1e-3 * SR)
    ramp = np.ones(n) if glide == 0 else np.clip(within / glide, 0.0, 1.0)
    ramp[sidx == 0] = 1.0

    def cfg(idx):
        arr = lambda key, i: np.array([SLOTS[s][key][i] for s in range(len(SLOTS))])[idx]
        hz = np.array([midi_hz(SLOTS[s]["note"]) for s in range(len(SLOTS))])[idx]
        return arr("roi", 0), arr("roi", 1), arr("roi", 2), arr("roi", 3), hz

    k, since = E.gen_index(n, gps)
    x0, y0, w, h, hz = cfg(cur)
    if restart:
        phase = (within * hz / SR) % 1.0                         # Deck: the read phase restarts with the slot
    else:
        phase = np.cumsum(hz / SR) - hz[0] / SR
        phase -= np.floor(phase)
    raw_cur = E.pickup(alive, n, gps, x0, y0, w, h, hz, xfade_ms=5.0, k=k, since=since, phase=phase)
    # the outgoing slot keeps playing during the glide: its ROI and pitch, its phase continued from the cut
    px0, py0, pw, ph, phz = cfg(prev)
    ph_at_cut = phase[np.maximum(cut - 1, 0)]
    pphase = (ph_at_cut + (within + 1) * phz / SR) % 1.0
    raw_prev = E.pickup(alive, n, gps, px0, py0, pw, ph, phz, xfade_ms=5.0, k=k, since=since, phase=pphase)
    raw = dc_block(ramp * raw_cur + (1 - ramp) * raw_prev)
    raw_cur_only = raw_cur                                       # before the DC blocker (its state carries over)
    ev = E.strikes(alive, ticks, n, rois, row_map="grid", rows_per_degree=2, normalise="sqrt", **STRUCK_DEFAULT)
    starts = [j * seg_n for j in range(nseg)]
    st = E.struck_audio_tv(ev, n, 16, starts, [midi_hz(SLOTS[s]["note"]) for s in ORDER], [SLOTS[s]["t60"] for s in ORDER], glide=glide)
    mixv = np.array([s["mix"] for s in SLOTS])
    mx = ramp * mixv[cur] + (1 - ramp) * mixv[prev]
    g_raw, g_st = 1.0 / rms(raw), 1.0 / rms(st)
    audio = ((1 - mx) * raw * g_raw)[:, None] + mx[:, None] * st * g_st
    return dict(audio=audio, alive=alive, ev=ev, raw_cur=raw_cur_only, n=n, seg_n=seg_n, gens_per_seg=gens_per_seg, starts=starts,
                rois=rois, gps=gps, ticks=ticks)


def r8(out: Out) -> dict:
    res = {"slots": SLOTS, "order": ORDER, "segment_s": 1.0, "struck": STRUCK_DEFAULT, "runs": {}}
    rows = []
    hrows = []
    for restart in (False, True):
        for glide_ms in (0.0, 20.0):
            R = slot_run(restart, glide_ms)
            name = f"r8_slots_{'restart' if restart else 'kept'}_{'glide20' if glide_ms else 'hard'}"
            seg_ts = [s / SR for s in R["starts"]]
            snaps = [(t + 0.5, colour_rgb(R["alive"][min(len(R["alive"]) - 1, int((t + 0.5) * R["gps"]))].astype(np.uint8)),
                      SLOTS[ORDER[i]]["roi"]) for i, t in enumerate(seg_ts[:6])]
            w_ = out.wav(name, R["audio"], False, f"Weaver slots, jumps every 1/2 bar at 120 BPM, seed {'restarted (Deck)' if restart else 'kept'}, "
                         f"{'20 ms glide' if glide_ms else 'hard cut'}", {"engine": "R8", "rule": "6 slots"}, snaps, None, None, None, (32, 32))
            y = w_["y"]
            mono = y.mean(axis=1).astype(np.float64)
            dif = np.abs(np.diff(y, axis=0)).max(axis=1)
            rng = np.random.default_rng(0)
            rnd_c = rng.integers(48, len(dif) - 48, 2000)
            rmax = np.sort([dif[r - 48:r + 48].max() for r in rnd_c])
            cuts = R["starts"][1:]
            cmax = np.array([dif[c - 48:c + 48].max() for c in cuts])
            pct = np.searchsorted(rmax, cmax) / len(rmax) * 100
            jumps_db = []
            for c in cuts:
                a = rms(mono[c - 2400:c]); b = rms(mono[c:c + 2400])
                jumps_db.append(20 * np.log10(b / a))
            # spectral distance between segments
            mag, freqs = stft_mag(mono)
            Bm = band_matrix(freqs)
            e = 10 * np.log10(Bm @ (mag.T ** 2) + 1e-10).T
            fpos = (np.arange(len(e)) * 512 + 1024) / SR
            spec = []
            for i, s0 in enumerate(seg_ts):
                sel = (fpos >= s0 + 0.1) & (fpos < s0 + 1.0)
                spec.append(e[sel].mean(axis=0))
            same, diff = [], []
            for i in range(len(ORDER)):
                for j in range(i + 1, len(ORDER)):
                    dd = float(np.mean(np.abs(spec[i] - spec[j])))
                    (same if ORDER[i] == ORDER[j] else diff).append(dd)
            # determinism of repeats
            hashes = {"ca": {}, "strikes": {}, "strikes_after_first_tick": {}, "raw": {}}
            gs = R["gens_per_seg"]
            for i, sl in enumerate(ORDER):
                a0 = R["alive"][i * gs:(i + 1) * gs]
                hashes["ca"].setdefault(sl, []).append(hashlib.sha256(a0.tobytes()).hexdigest()[:12])
                for key, lo in (("strikes", i * gs), ("strikes_after_first_tick", i * gs + 1)):
                    sel = (R["ev"]["gen"] >= lo) & (R["ev"]["gen"] < (i + 1) * gs)
                    sk = np.stack([R["ev"]["t"][sel] - R["starts"][i], R["ev"]["mode"][sel], np.round(R["ev"]["amp"][sel] * 1e9)]).astype(np.int64)
                    hashes[key].setdefault(sl, []).append(hashlib.sha256(sk.tobytes()).hexdigest()[:12])
                s0 = R["starts"][i] + 1200
                hashes["raw"].setdefault(sl, []).append(R["raw_cur"][s0:R["starts"][i] + R["seg_n"]])
            corr = []
            for sl in set(ORDER):
                idx = [i for i, s in enumerate(ORDER) if s == sl]
                for a_, b_ in zip(idx[:-1], idx[1:]):
                    sa = mono[R["starts"][a_] + 1200:R["starts"][a_] + R["seg_n"]]
                    sb = mono[R["starts"][b_] + 1200:R["starts"][b_] + R["seg_n"]]
                    corr.append(float(np.corrcoef(sa, sb)[0, 1]))
            def identical(d):
                return sum(len(set(v)) == 1 for k_, v in d.items() if len(v) > 1), sum(len(v) > 1 for v in d.values())
            ci, cn = identical(hashes["ca"])
            si, sn = identical(hashes["strikes"])
            si2, _ = identical(hashes["strikes_after_first_tick"])
            # raw path: identical up to float rounding (the model's tick phase uses the absolute sample time)
            rawd = {sl: max(float(np.max(np.abs(v[0] - u))) for u in v[1:]) for sl, v in hashes["raw"].items() if len(v) > 1}
            ri, rn = sum(d < 1e-9 for d in rawd.values()), len(rawd)
            hashes["raw_max_abs_diff"] = {str(k_): v for k_, v in rawd.items()}
            hashes.pop("raw")
            run = {"cut_step_percentile_median": rnd(np.median(pct), 1), "cuts_above_p95": rnd(np.mean(cmax > rmax[int(0.95 * 1999)]), 2),
                   "level_jump_db_abs_mean": rnd(np.mean(np.abs(jumps_db)), 1), "level_jump_db_abs_max": rnd(np.max(np.abs(jumps_db)), 1),
                   "spec_dist_same_slot_db": rnd(np.mean(same), 2), "spec_dist_diff_slot_db": rnd(np.mean(diff), 2),
                   "repeats_identical_ca": f"{ci}/{cn}", "repeats_identical_strikes": f"{si}/{sn}",
                   "repeats_identical_strikes_after_first_tick": f"{si2}/{sn}", "repeats_identical_raw_after_25ms": f"{ri}/{rn}",
                   "repeat_mix_corr_median": rnd(np.median(corr), 3), "hashes": hashes, "metrics": {k: w_["m"][k] for k in ("rms_dbfs", "onsets_per_s", "silence_fraction")}}
            res["runs"][name] = run
            rows.append([name, run["cut_step_percentile_median"], run["cuts_above_p95"], run["level_jump_db_abs_mean"], run["level_jump_db_abs_max"],
                         run["spec_dist_same_slot_db"], run["spec_dist_diff_slot_db"]])
            hrows.append([name, run["repeats_identical_ca"], run["repeats_identical_strikes"], run["repeats_identical_strikes_after_first_tick"],
                          run["repeats_identical_raw_after_25ms"], run["repeat_mix_corr_median"]])
    out.table("R8 slot jumps (6 slots, 16 cuts of 1 s, Weaver mix): clicks, level, difference",
              ["render", "cut step percentile (median)", "cuts above p95", "level jump abs dB mean", "level jump abs dB max",
               "spectral distance same slot dB", "spectral distance different slots dB"], rows)
    out.table("R8 do repeats of a slot repeat? (slots played 2-3 times; identical / slots with repeats)",
              ["render", "CA states", "strike lists", "strike lists without the cut tick", "raw path from +25 ms (before the DC blocker, max abs diff < 1e-9)",
               "full mix correlation (median)"], hrows)
    return res


# ========================================================================================= main ==

EXPERIMENTS = {}


def main(argv=None) -> int:
    global QUICK, NO_PNG
    ap = argparse.ArgumentParser(description="Round-2 automaton prototype experiments R1-R8 (WAV, PNG, round2.json, tables.md).")
    ap.add_argument("--out", default=str(DEFAULT_OUT), help="output folder")
    ap.add_argument("--only", nargs="*", default=None, help="run only these experiments (r1 ... r8)")
    ap.add_argument("--quick", action="store_true", help="short runs for testing")
    ap.add_argument("--no-png", action="store_true", help="skip PNGs")
    args = ap.parse_args(argv)
    QUICK, NO_PNG = args.quick, args.no_png
    out = Out(Path(args.out))
    report = {"sample_rate": SR, "quick": QUICK}
    # the round-2 core must equal round 1's on the shared ground
    eq = 0
    for n in (16, 32, 64):
        for d in range(8):
            for s in range(1, 9):
                a = UserRuleCA(n, n, max(2, round(n / 6)), d, s)
                c = UserCA2(n, n, None, d, float(s))
                for _ in range(24):
                    assert np.array_equal(a.state, c.state), ("ca2 differs from ca", n, d, s)
                    a.step(); c.step()
                eq += 1
    report["ca2_equals_ca"] = {"configs": eq, "generations": 24, "ok": True}
    names = [k for k in EXPERIMENTS if not args.only or k in args.only]
    for k in names:
        t0 = time.time()
        print(f"== {k}", flush=True)
        report[k] = EXPERIMENTS[k](out)
        print(f"== {k} done in {time.time() - t0:.1f} s", flush=True)
    report["wavs"] = out.wavs
    report["pngs"] = out.pngs
    suffix = "" if not args.only else "_" + "_".join(args.only)
    (out.path / f"round2{suffix}.json").write_text(jdump(report))
    (out.path / f"tables{suffix}.md").write_text("\n".join(out.md) + "\n")
    bad = [k for k, v in out.wavs.items() if not v["health_ok"]]
    print(f"wrote {len(out.wavs)} WAVs, {len(out.pngs)} PNGs; health failures: {bad}")
    return 1 if bad else 0


EXPERIMENTS["r1"] = r1
EXPERIMENTS["r2"] = r2
EXPERIMENTS["r3"] = r3
EXPERIMENTS["r4"] = r4
EXPERIMENTS["r5"] = r5
EXPERIMENTS["r6"] = r6
EXPERIMENTS["r7"] = r7
EXPERIMENTS["r8"] = r8

if __name__ == "__main__":
    sys.exit(main())
