#!/usr/bin/env python3
"""Round 3 of the automaton offline prototypes (devices/automata/docs/prototypes-round3.md):
experiments T1-T6 on a full-resolution field (160 x 160 cells, 1 px per cell), deterministic,
written to build/automata/proto/round3/ (WAV, PNG, round3.json, tables.md). Modules of rounds 1
and 2 are imported read-only; their renders are not touched.

Run from the repo root:
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/round3.py
Options: --out DIR, --only t1 t3 ..., --quick (short runs, for testing), --no-png.

Nothing here plays audio. Every WAV ends with the safety stage of .claude/rules/gen.md and a render
gain to a -6 dBFS peak (the gain is in round3.json).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(HERE.parent))
DEFAULT_OUT = ROOT / "build" / "automaton" / "proto" / "round3"
os.environ.setdefault("MPLCONFIGDIR", str(ROOT / "build" / "automaton" / "proto" / ".mplconfig"))

import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402

from proto import r3_audio as A  # noqa: E402
from proto import r3_ca as C  # noqa: E402
from proto import r3_pics as P  # noqa: E402
from proto.ca import ARROWS  # noqa: E402
from proto.common import GESTURE_SEGMENTS, SR, EngineResult, dc_block, gesture_roi, midi_hz, output_stage, roi_per_sample, \
    roi_track_and_changes  # noqa: E402
from proto.metrics import analyse  # noqa: E402
from proto.round2 import health_line, jdump  # noqa: E402

QUICK = False
NO_PNG = False

N = 160                      # the shown square, cells = pixels
# the characteristic rules of the contact sheets (one per class the 160^2 audit finds): NW6 the artwork, SE6 bursty,
# NW7 and SE7 dense noise, NW8 long period (P480), N6 sparse, W6 orthogonal weave, N7 bands (P480), NW5 a P2 blink
CHAR_RULES = [(0, 6), (7, 6), (0, 7), (7, 7), (0, 8), (1, 6), (3, 6), (1, 7), (0, 5)]
GEN_SHOTS = [50, 300, 1000, 3000]

# The recommended full-resolution default (T1's verdict; the later experiments run on it).
DEFAULT = dict(edges="torus", margin=0, seed="jitter", dist=27, warmup=64)


def rnd(v, d=3):
    if v is None:
        return None
    return round(float(v), d)


class Out:
    def __init__(self, path: Path):
        self.path = path
        path.mkdir(parents=True, exist_ok=True)
        self.wavs: dict = {}
        self.pngs: list = []
        self.md: list[str] = []

    def wav(self, name: str, audio: np.ndarray, dc: bool, desc: str, info: dict | None = None, snaps=None,
            segments=None, roi=None, ticks=None, grid=None) -> dict:
        """Output stage -> 24-bit WAV -> metrics -> m4l-analyze health -> PNG. roi = per-sample
        (x, y, w, h) arrays for moving windows; ticks = generation tick samples (their step percentile
        is measured like a ROI change: a click at the table swap shows as a high percentile)."""
        if audio.ndim == 1:
            audio = np.stack([audio, audio], axis=1)
        raw_rms = float(np.sqrt(np.mean(audio.astype(np.float64) ** 2)))
        raw_peak = float(np.max(np.abs(audio)))
        y, facts = output_stage(audio, dc)
        p = self.path / f"{name}.wav"
        sf.write(p, y, SR, subtype="PCM_24")
        track = changes = None
        dur = len(y) / SR
        segs = segments
        if roi is not None:
            track, changes = roi_track_and_changes(*roi)
        elif ticks is not None:
            changes = np.asarray(ticks[(ticks > 0) & (ticks < len(y) - 48)])
            segs = segments or [("all", 0.0, dur)]
        m = analyse(y, segs, changes, raw=None, roi_track=track)
        m["flatness_median"] = A.flatness(y.mean(axis=1))
        m["raw_rms_dbfs"] = rnd(20 * np.log10(max(raw_rms, 1e-12)), 2)
        m["raw_crest_db"] = rnd(20 * np.log10(max(raw_peak, 1e-12) / max(raw_rms, 1e-12)), 2)
        ok, hl = health_line(p)
        silent = float(np.max(np.abs(y))) == 0.0
        self.wavs[name] = {"description": desc, "settings": info or {}, **facts, "metrics": m,
                           "health_ok": ok and not silent, "m4l_analyze_health": hl,
                           "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
        if not NO_PNG:
            from proto.plots import render_png
            res = EngineResult(audio, {"engine": (info or {}).get("engine", "T"), "rule": (info or {}).get("rule", "")},
                               snaps or [], {}, dc, roi_track=track, roi_changes=changes if roi is not None else None,
                               segments=segments or [], grid_shape=grid)
            render_png(self.path / f"{name}.png", name, y, res, m)
            self.pngs.append(f"{name}.png")
        print(f"  wav {name:40s} cen {m['centroid_hz_median']} flat {m['flatness_median']} pitched {m['pitched_fraction']} "
              f"crest {m['crest_db']} sil {m['silence_fraction']} health {ok}", flush=True)
        return {"y": y, "m": m, "facts": facts}

    def table(self, title: str, header: list[str], rows: list[list]) -> None:
        self.md.append(f"\n### {title}\n")
        self.md.append("| " + " | ".join(header) + " |")
        self.md.append("|" + "---|" * len(header))
        for r in rows:
            self.md.append("| " + " | ".join("" if v is None else str(v) for v in r) + " |")

    def png(self, name: str) -> Path:
        self.pngs.append(name)
        return self.path / name


# ======================================================================== fields and configs ====


def make_seed(kind: str, H: int, W: int, dist: int, M: int = 0, seed: int = 1) -> np.ndarray:
    if kind == "lattice":
        return C.lattice(H, W, dist)
    if kind == "a100":
        return C.lattice(H, W, 100)
    if kind == "line":
        return C.single_line(H, W)
    if kind == "dots":
        return C.random_dots(H, W, 0.02, seed)
    if kind == "jitter":
        return C.jitter_lattice(H, W, dist, seed)
    if kind == "margin_only":
        return C.margin_only(H, W, M, dist)
    raise ValueError(kind)


def make_field(cfg: dict, d: int, s, n: int = N, dirs=None, survs=None) -> tuple[C.Field, int]:
    """A field for config cfg (edges, margin, seed, dist): the simulated (n + 2M)^2 grid. Zones: pass
    dirs/survs maps of the simulated size."""
    M = cfg.get("margin", 0)
    S = n + 2 * M
    g = make_seed(cfg.get("seed", "lattice"), S, S, cfg.get("dist", round(n / 6)), M)
    f = C.Field(g, d if dirs is None else dirs, s if survs is None else survs, cfg.get("edges", "mixed"))
    return f, M


def view(state: np.ndarray, M: int, n: int = N) -> np.ndarray:
    return state[M:M + n, M:M + n]


def view_classes(state: np.ndarray, M: int, edges: str, n: int = N) -> np.ndarray:
    """Colour classes of the shown square. M = 0 and mixed edges: the artwork's own rendering (row 0
    and column 0 black). Margin: the left neighbour comes from the margin. Torus without margin: from
    the wrapped column."""
    if M > 0:
        return C.colours_view(state, M, n)
    if edges == "torus":
        g = np.concatenate([state[:, -1:], state], axis=1)
        return C.colours(g, rows0_black=False)[:, 1:]
    return C.colours(state[:n, :n])


# ================================================================================ T1 audit ====


def audit(out: Out, n: int, edges: str, seed: str, G: int, M: int = 0) -> list[dict]:
    """All 64 rules on one (n + 2M)^2 field: class by exact whole-grid repeat within G generations,
    late density, births per generation (whole shown square; 8 x 8 and 32 x 32 windows at its centre)."""
    S = n + 2 * M
    dist = round(n / 3) if seed == "n3" else round(n / 6)
    kind = "lattice" if seed in ("n6", "n3") else seed
    b = C.Batch64(make_seed(kind, S, S, dist, M), edges)
    seen = [dict() for _ in range(64)]
    cyc = [None] * 64
    late0 = 300
    dens = np.zeros((G + 1, 64))
    bg = np.zeros((G + 1, 64))
    b8 = np.zeros((G + 1, 64))
    b32 = np.zeros((G + 1, 64))
    c8 = M + (n - 8) // 2
    c32 = M + (n - 32) // 2
    prev = b.state.copy()
    for k in range(G + 1):
        st = b.state
        v = st[:, M:M + n, M:M + n]
        dens[k] = v.reshape(64, -1).mean(axis=1)
        if k:
            born = (st == 1) & (prev == 0)
            bg[k] = born[:, M:M + n, M:M + n].reshape(64, -1).sum(axis=1)
            b8[k] = born[:, c8:c8 + 8, c8:c8 + 8].reshape(64, -1).sum(axis=1)
            b32[k] = born[:, c32:c32 + 32, c32:c32 + 32].reshape(64, -1).sum(axis=1)
        todo = [r for r in range(64) if cyc[r] is None]
        if todo:
            dg = b.digests()
            for r in todo:
                if dg[r] in seen[r]:
                    cyc[r] = (seen[r][dg[r]], k - seen[r][dg[r]])
                else:
                    seen[r][dg[r]] = k
        if k < G:
            prev = st.copy()
            b.step()
    rows = []
    for r in range(64):
        d_, s_ = r // 8, r % 8 + 1
        dl = float(dens[late0:, r].mean())
        c = cyc[r]
        if c is not None and c[1] == 1:
            cls = "dies" if dl == 0 else ("flood" if dl > 0.9 else "freezes")
        elif c is not None:
            cls = f"P{c[1]}"
        else:
            cls = "no repeat"

        def bst(a):
            a = a[late0:, r]
            return {"mean": rnd(a.mean(), 2), "zero_frac": rnd(np.mean(a == 0), 3)}

        row = {"rule": f"{ARROWS[d_]}{s_}", "dir": d_, "surv": s_, "class": cls,
               "transient": None if c is None else c[0], "period": None if c is None else c[1],
               "density": rnd(dl), "births_grid": bst(bg), "births_8x8": bst(b8), "births_32x32": bst(b32)}
        P_ = row["period"]
        active = cls not in ("dies", "freezes", "flood")
        row["keeper"] = bool(active and (P_ is None or P_ >= 64) and row["births_8x8"]["mean"] >= 1.0)
        row["short_period"] = bool(active and P_ is not None and 2 <= P_ < 64)
        row["sparse"] = bool(active and 0.3 <= row["births_8x8"]["mean"] <= 4.0 and row["births_8x8"]["zero_frac"] >= 0.2)
        rows.append(row)
    return rows


def t1_audit(out: Out, res: dict) -> None:
    G = 500 if QUICK else 3000
    configs = []
    for n in (96, 128, 160):
        for edges in ("mixed", "torus"):
            for seed in ("n6", "n3", "a100", "line", "dots", "jitter"):
                configs.append((n, edges, seed, 0))
    configs.append((160, "mixed", "n6", 64))
    res["audit"] = {"generations": G, "grids": {}}
    summ = []
    for n, edges, seed, M in configs:
        t0 = time.time()
        rows = audit(out, n, edges, seed, G, M)
        tag = f"{n}_{edges}_{seed}" + (f"_M{M}" if M else "")
        res["audit"]["grids"][tag] = rows
        kp = [r for r in rows if r["keeper"]]
        sp = [r for r in rows if r["short_period"]]
        sparse = [r for r in rows if r["sparse"]]
        dead = sum(r["class"] in ("dies", "freezes", "flood") for r in rows)
        summ.append([tag, len(kp), ", ".join(r["rule"] for r in kp),
                     ", ".join(f"{r['rule']}:P{r['period']}" for r in sp), ", ".join(r["rule"] for r in sparse), dead])
        print(f"T1 audit {tag}: {len(kp)} keepers {[r['rule'] for r in kp]} ({time.time() - t0:.1f} s)", flush=True)
        if n == 160 and seed in ("n6", "jitter") and M == 0:
            hdr = ["surv"] + ARROWS
            md = []
            for s_ in range(1, 9):
                line = [s_]
                for d_ in range(8):
                    r = rows[d_ * 8 + s_ - 1]
                    cell = {"no repeat": "nr", "dies": "dies", "freezes": "frz", "flood": "flood"}.get(r["class"], r["class"])
                    if r["class"] not in ("dies", "freezes", "flood"):
                        cell += f" d{r['density']:.2f} b{r['births_8x8']['mean']:.1f}/{r['births_32x32']['mean']:.0f}"
                    if r["keeper"]:
                        cell = f"**{cell}**"
                    line.append(cell)
                md.append(line)
            out.table(f"T1 audit {tag}: class, density, births/gen in the centre 8x8 / 32x32 (keepers bold), {G} generations", hdr, md)
    out.table(f"T1 audit summary ({G} generations; keeper = active, no repeat or period >= 64, >= 1 birth/gen in the centre 8x8)",
              ["grid_edges_seed", "keepers", "keeper rules", "short periods (2-63)", "sparse", "dead/frozen/flood (of 64)"], summ)
    # keepers per rule across configs at 160
    rows160 = {k: v for k, v in res["audit"]["grids"].items() if k.startswith("160_")}
    allr = [f"{ARROWS[d]}{s}" for d in range(8) for s in range(1, 9)]
    cnt = []
    for rname in allr:
        ks = [k for k, v in rows160.items() if any(r["rule"] == rname and r["keeper"] for r in v)]
        if ks:
            cnt.append([rname, len(ks), ", ".join(k.replace("160_", "") for k in ks)])
    out.table("T1 audit at 160: in how many of the 160-cell configs each rule is a keeper", ["rule", "configs", "where"], cnt)


# ============================================================================ T1 edge study ====

WIN = 16          # generations per statistics window


def feature_maps(states: list[np.ndarray], classes: list[np.ndarray]) -> dict:
    """Per-cell maps over a window of consecutive shown states: activity (flip rate), density, blue
    share, horizontal and vertical edge share (pair with the right / lower neighbour)."""
    S = np.stack(states).astype(np.int8)
    Cc = np.stack(classes)
    return {"activity": np.mean(S[1:] != S[:-1], axis=0), "density": S[:-1].mean(axis=0),
            "blue": np.mean(Cc[:-1] == 2, axis=0), "edge_h": np.mean(S[:-1, :, 1:] != S[:-1, :, :-1], axis=0),
            "edge_v": np.mean(S[:-1, 1:, :] != S[:-1, :-1, :], axis=0)}


def profiles(F: dict) -> dict:
    """Profiles of each feature map against the distance from each edge (mean along the edge)."""
    out = {}
    for f, m in F.items():
        colm = m.mean(axis=0)
        rowm = m.mean(axis=1)
        out[f] = {"L": colm, "R": colm[::-1], "T": rowm, "B": rowm[::-1]}
    return out


Z_EDGE = 4.0


def edge_depth(prof: dict, z: float = Z_EDGE) -> dict:
    """Depth (cells) per edge to which the picture near that edge differs from its own interior:
    profile values (3-cell running mean) more than z spreads away from the interior's mean, where the
    interior = the central half of the square (its column or row means give mean and spread). Searched
    up to a quarter of the side; a value equal to that limit means 'at least'. 0 = no edge trace."""
    out = {}
    for e in ("L", "R", "T", "B"):
        worst = 0
        for f, p in prof.items():
            a = p[e]
            n = len(a)
            full = a if e in ("L", "T") else a[::-1]
            inner = full[n // 4:n - n // 4]
            mu, sd = float(inner.mean()), float(inner.std()) + 0.005
            sm = np.convolve(a, np.ones(3) / 3, mode="same")
            sm[0] = (a[0] + a[1]) / 2
            dev = np.abs(sm[:n // 4] - mu) / sd
            bad = np.flatnonzero(dev > z)
            if bad.size:
                worst = max(worst, int(bad[-1]) + 1)
        out[e] = worst
    return out


def run_windows(f: C.Field, M: int, edges: str, wins: list[int], n: int = N, keep_full=False):
    """Step a field to the end of the last window; collect the shown states and classes of each
    window [g, g + WIN]. Returns {g: (states, classes)} and the full states at the window starts."""
    need = {}
    for g in wins:
        for k in range(g, g + WIN + 1):
            need[k] = g
    last = max(need)
    out = {g: ([], []) for g in wins}
    full = {}
    for k in range(last + 1):
        if k in need:
            g = need[k]
            out[g][0].append(view(f.state, M, n).copy())
            out[g][1].append(view_classes(f.state, M, edges, n))
            if k == g and keep_full:
                full[g] = f.state.copy()
        if k < last:
            f.step()
    return out, full


EDGE_CONFIGS = [
    ("mixed_M0", dict(edges="mixed", margin=0, seed="lattice", dist=27)),
    ("mixed_M16", dict(edges="mixed", margin=16, seed="lattice", dist=27)),
    ("mixed_M32", dict(edges="mixed", margin=32, seed="lattice", dist=27)),
    ("mixed_M64", dict(edges="mixed", margin=64, seed="lattice", dist=27)),
    ("mixed_M128", dict(edges="mixed", margin=128, seed="lattice", dist=27)),
    ("torus_d27", dict(edges="torus", margin=0, seed="lattice", dist=27)),
    ("torus_d32", dict(edges="torus", margin=0, seed="lattice", dist=32)),
    ("torus_M32_d27", dict(edges="torus", margin=32, seed="lattice", dist=27)),
    ("torus_jitter", dict(edges="torus", margin=0, seed="jitter", dist=27)),
    ("mixed_M32_jitter", dict(edges="mixed", margin=32, seed="jitter", dist=27)),
    ("torus_dots", dict(edges="torus", margin=0, seed="dots", dist=27)),
    ("mixed_M32_dots", dict(edges="mixed", margin=32, seed="dots", dist=27)),
]


def t1_edges(out: Out, res: dict) -> None:
    """Where the border shows. (1) In the shown square: per edge, how deep the picture differs from
    its own interior (edge_depth). (2) On the big mixed field (margin 128, 416^2): how deep the band
    made by the true edges reaches, by generation = the margin needed to hide it. (3) Causal reach:
    when the edge rule first changes any shown cell at all (mixed vs torus from the same start)."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    wins = [50, 300, 1000] if QUICK else GEN_SHOTS
    rules = CHAR_RULES[:3] if QUICK else CHAR_RULES
    res["edges"] = {"z": Z_EDGE, "window_gens": WIN, "rows": [], "band": [], "reach": []}
    rows, band_rows = [], []
    prof_keep = {}
    for d, s in rules:
        rn = f"{ARROWS[d]}{s}"
        for cname, cfg in EDGE_CONFIGS:
            f, M = make_field(cfg, d, s)
            S = f.state.shape[0]
            big = cname == "mixed_M128"
            w, _ = run_windows(f, M, cfg["edges"], wins)
            row = {"rule": rn, "config": cname}
            for g in wins:
                F = feature_maps(*w[g])
                pr = profiles(F)
                row[f"g{g}"] = edge_depth(pr)
                row[f"act{g}"] = rnd(F["activity"].mean())
                if cname in ("mixed_M0", "mixed_M32", "torus_d27", "torus_jitter") and rn in ("NW6", "NE6", "SE7"):
                    prof_keep[(rn, cname, g)] = pr
            if big:
                # the band of the true edges, measured on the whole 416^2 field
                f2, _ = make_field(cfg, d, s)
                w2, _ = run_windows(f2, 0, "mixed", wins, S)
                brow = {"rule": rn}
                for g in wins:
                    brow[f"g{g}"] = edge_depth(profiles(feature_maps(*w2[g])))
                res["edges"]["band"].append(brow)
                band_rows.append([rn] + [" ".join(f"{e}{brow[f'g{g}'][e]}" for e in "LTRB") for g in wins])
            res["edges"]["rows"].append(row)
            rows.append([rn, cname] + [" ".join(f"{e}{row[f'g{g}'][e]}" for e in "LTRB") + f" (a {row[f'act{g}']:.2f})" for g in wins]
                        + [max(max(row[f"g{g}"].values()) for g in wins)])
        for M in (32, 64, 128):
            cfg = dict(edges="mixed", margin=M, seed="lattice", dist=27)
            fa, _ = make_field(cfg, d, s)
            fb = C.Field(fa.state.copy(), d, s, "torus")
            first = None
            frac = {}
            last = max(wins)
            for k in range(last + 1):
                diff = view(fa.state, M) != view(fb.state, M)
                if first is None and diff.any():
                    first = k
                if k in wins:
                    frac[k] = rnd(diff.mean(), 3)
                if k < last:
                    fa.step(); fb.step()
            res["edges"]["reach"].append({"rule": rn, "margin": M, "first_gen_shown_cells_differ": first, "fraction_differing": frac})
        print(f"T1 edges {rn} done", flush=True)
    out.table(f"T1 edge depth in the shown 160^2: cells from each edge (L T R B) over which the picture differs from its own "
              f"interior by > {Z_EDGE:g} spreads (activity, density, blue, edge shares; {WIN}-generation windows; searched to 40 = "
              f"'at least 40'); a = mean activity (cells flipping per generation)",
              ["rule", "config"] + [f"gen {g}" for g in wins] + ["max"], rows)
    out.table("T1 band of the true edges on a 416^2 mixed field (lattice 27): depth per edge (searched to 104) = the margin "
              "that hides it at that generation", ["rule"] + [f"gen {g}" for g in wins], band_rows)
    reach = res["edges"]["reach"]
    out.table("T1 causal reach: first generation at which any shown cell differs between mixed edges and a torus "
              "(same start, margin M), and the share of shown cells that differ (0.5 = unrelated)",
              ["rule", "margin", "first gen"] + [f"differ @ {g}" for g in wins],
              [[r["rule"], r["margin"], r["first_gen_shown_cells_differ"]] + [r["fraction_differing"].get(g) for g in wins] for r in reach])
    if not NO_PNG and prof_keep:
        keys = sorted({(a, b) for a, b, _ in prof_keep})
        fig, axs = plt.subplots(len(keys), 4, figsize=(15, 2.0 * len(keys)), dpi=80, squeeze=False)
        for i, (rn, cname) in enumerate(keys):
            for j, e in enumerate("LTRB"):
                a = axs[i, j]
                for g, col in zip(wins, ("#c0c0c0", "#8080ff", "#2020c0", "#000000")):
                    if (rn, cname, g) not in prof_keep:
                        continue
                    pr = prof_keep[(rn, cname, g)]
                    a.plot(pr["activity"][e][:N // 2], color=col, lw=0.9, label=f"g{g}")
                a.set_title(f"{rn} {cname}: activity vs distance from {e}", fontsize=8)
                a.set_ylim(0, 0.6)
                if i == 0 and j == 0:
                    a.legend(fontsize=6)
        fig.tight_layout()
        fig.savefig(out.png("t1_edge_profiles.png"), metadata={"Software": None})
        plt.close(fig)


# ============================================================ T1 seedings, ghost, artwork look ====


def artwork_reference(rules, wins) -> dict:
    """The artwork itself: 600^2, mixed edges, lattice spacing 100; texture of its centre 400^2."""
    ref = {}
    for d, s in rules:
        f = C.Field(C.lattice(600, 600, 100), d, s, "mixed")
        keep = set()
        for g in wins:
            keep |= {g - 1, g}
        st = f.run(max(wins), keep)
        for g in wins:
            a, b = st[g], st[g - 1]
            cls = C.colours(a)[100:500, 100:500]
            ref[(d, s, g)] = C.texture(a[100:500, 100:500], b[100:500, 100:500], cls)
    return ref


LOOK_KEYS = ("white", "black", "blue", "edge", "rails", "activity")


def look_distance(t: dict, r: dict) -> float:
    """Mean absolute difference over the look features, percentage points."""
    return float(np.mean([100 * abs(t[k] - r[k]) for k in LOOK_KEYS]))


def t1_seedings(out: Out, res: dict) -> None:
    wins = [50, 300, 1000] if QUICK else GEN_SHOTS
    rules = CHAR_RULES[:3] if QUICK else CHAR_RULES
    art = artwork_reference(rules, wins)
    res["artwork_reference"] = {f"{ARROWS[d]}{s}@{g}": {k: rnd(v) for k, v in art[(d, s, g)].items()}
                                for (d, s, g) in art}
    seedcfgs = [("mixed_M0 lattice27", dict(edges="mixed", margin=0, seed="lattice", dist=27)),
                ("mixed_M32 lattice27", dict(edges="mixed", margin=32, seed="lattice", dist=27)),
                ("mixed_M128 lattice27", dict(edges="mixed", margin=128, seed="lattice", dist=27)),
                ("torus lattice27 (seam)", dict(edges="torus", margin=0, seed="lattice", dist=27)),
                ("torus lattice32", dict(edges="torus", margin=0, seed="lattice", dist=32)),
                ("torus_M32 lattice27", dict(edges="torus", margin=32, seed="lattice", dist=27)),
                ("torus jitter", dict(edges="torus", margin=0, seed="jitter", dist=27)),
                ("torus_M32 jitter", dict(edges="torus", margin=32, seed="jitter", dist=27)),
                ("torus dots", dict(edges="torus", margin=0, seed="dots", dist=27)),
                ("mixed_M32 dots", dict(edges="mixed", margin=32, seed="dots", dist=27)),
                ("mixed_M32 jitter", dict(edges="mixed", margin=32, seed="jitter", dist=27)),
                ("mixed_M32 margin_only", dict(edges="mixed", margin=32, seed="margin_only", dist=27)),
                ("mixed_M32 line", dict(edges="mixed", margin=32, seed="line", dist=27)),
                ("mixed_M0 a100", dict(edges="mixed", margin=0, seed="a100", dist=27))]
    rows, ghost_rows = [], []
    res["seedings"] = []
    for d, s in rules:
        rn = f"{ARROWS[d]}{s}"
        for cname, cfg in seedcfgs:
            f, M = make_field(cfg, d, s)
            mask = view(make_seed(cfg["seed"], *f.state.shape, cfg["dist"], M), M) == 0 if cfg["seed"] in ("lattice", "a100", "jitter") else None
            keep = {0}
            for g in wins:
                keep |= {g - 1, g}
            st = f.run(max(wins), keep)
            entry = {"rule": rn, "config": cname}
            line = [rn, cname]
            gl = [rn, cname]
            for g in [0] + list(wins):
                v = view(st[g], M)
                if g == 0:
                    if mask is not None:
                        gl.append(rnd(C.lattice_ghost(v, mask), 1))
                    continue
                cls = view_classes(st[g], M, cfg["edges"])
                t = C.texture(v, view(st[g - 1], M), cls)
                ld = look_distance(t, art[(d, s, g)])
                entry[f"g{g}"] = {**{k: rnd(x) for k, x in t.items()}, "look_dist_pp": rnd(ld, 2)}
                if mask is not None:
                    entry[f"g{g}"]["ghost_pp"] = rnd(C.lattice_ghost(v, mask), 1)
                    gl.append(entry[f"g{g}"]["ghost_pp"])
                line.append(f"{ld:.1f} (bl {100 * t['blue']:.0f} k {100 * t['black']:.0f} r {100 * t['rails']:.0f} a {100 * t['activity']:.0f})")
            rows.append(line)
            if mask is not None:
                ghost_rows.append(gl)
            res["seedings"].append(entry)
        a = [art[(d, s, g)] for g in wins]
        rows.append([rn, "**artwork 600^2 (centre 400^2)**"] + [f"0 (bl {100 * x['blue']:.0f} k {100 * x['black']:.0f} r {100 * x['rails']:.0f} a {100 * x['activity']:.0f})" for x in a])
        print(f"T1 seedings {rn} done", flush=True)
    out.table("T1 look of the shown 160^2 vs the artwork (600^2, spacing 100, centre 400^2) at the same generation: "
              "look distance = mean |difference| in percentage points over white, black, blue, edge, rails, activity; "
              "in brackets blue / black / rails / activity %",
              ["rule", "config"] + [f"gen {g}" for g in wins], rows)
    out.table("T1 lattice ghost: |dead share on the seed's lines - off them|, percentage points (0 = no trace)",
              ["rule", "config", "gen 0"] + [f"gen {g}" for g in wins], ghost_rows)


# ============================================================================ T1 contact sheets ====


def t1_sheets(out: Out, res: dict) -> None:
    if NO_PNG:
        return
    wins = [50, 300, 1000] if QUICK else GEN_SHOTS
    rules = CHAR_RULES[:3] if QUICK else CHAR_RULES
    for cname, cfg in (("asis", dict(edges="mixed", margin=0, seed="lattice", dist=27)), ("default", DEFAULT)):
        tiles = {"bbw": [], "bw": [], "frontier": []}
        labels = []
        for d, s in rules:
            f, M = make_field(cfg, d, s)
            st = f.run(max(wins), set(wins))
            labels.append(f"{ARROWS[d]}{s}")
            for key in tiles:
                rowt = []
                for g in wins:
                    cls = view_classes(st[g], M, cfg["edges"])
                    img = C.rgb_bbw(cls) if key == "bbw" else C.rgb_bw_alive(view(st[g], M)) if key == "bw" else C.rgb_bw_frontier(cls)
                    rowt.append(img)
                tiles[key].append(rowt)
        for key, grid in tiles.items():
            for scale in (1, 3):
                fn = f"t1_sheet_{cname}_{key}_{scale}x.png"
                P.sheet(out.png(fn), grid, labels, [f"gen {g}" for g in wins], scale,
                        f"{cname}: {cfg['edges']} edges, margin {cfg.get('margin', 0)}, seed {cfg['seed']} {cfg.get('dist')}"
                        + (f" ({key})" if key != "bbw" else ""))
    # single full-size views (1x and 3x) for the most telling pictures
    for cname, cfg, (d, s), g in (("asis", dict(edges="mixed", margin=0, seed="lattice", dist=27), (0, 6), 300),
                                  ("default", DEFAULT, (0, 6), 300), ("default", DEFAULT, (0, 6), 1000),
                                  ("torus32", dict(edges="torus", margin=0, seed="lattice", dist=32), (0, 6), 300)):
        f, M = make_field(cfg, d, s)
        st = f.run(g, {g})[g]
        img = C.rgb_bbw(view_classes(st, M, cfg["edges"]))
        for scale in (1, 3):
            P.save(out.png(f"t1_view_{cname}_{ARROWS[d]}{s}_g{g}_{scale}x.png"), img, scale)


def t1_aging(out: Out, res: dict) -> None:
    """How fast the DEFAULT field ages compared with the artwork: for each early generation of the
    160^2 field, the artwork generation (600^2, spacing 100, centre 400^2) whose look is closest."""
    g160 = [0, 16, 32, 48, 64, 100, 150, 200, 300, 500] if not QUICK else [0, 32, 64, 100]
    gart = [0, 25, 50, 100, 150, 200, 300, 500, 1000, 2000, 3000] if not QUICK else [0, 50, 100, 300]
    rows = []
    res["aging"] = []
    for d, s in ((0, 6), (7, 6), (0, 7)):
        f = C.Field(C.lattice(600, 600, 100), d, s, "mixed")
        keep = set(gart) | {g - 1 for g in gart if g}
        st = f.run(max(gart), keep)
        art = {g: C.texture(st[g][100:500, 100:500], st[g - 1][100:500, 100:500] if g else None,
                            C.colours(st[g])[100:500, 100:500]) for g in gart}
        for g in gart:
            art[g].setdefault("activity", 0.0)
        fd, M = make_field(DEFAULT, d, s)
        keep = set(g160) | {g - 1 for g in g160 if g}
        st2 = fd.run(max(g160), keep)
        for g in g160:
            t = C.texture(view(st2[g], M), view(st2[g - 1], M) if g else None, view_classes(st2[g], M, DEFAULT["edges"]))
            t.setdefault("activity", 0.0)
            dists = {ga: look_distance(t, art[ga]) for ga in gart}
            best = min(dists, key=dists.get)
            res["aging"].append({"rule": f"{ARROWS[d]}{s}", "gen": g, "closest_artwork_gen": best, "look_dist_pp": rnd(dists[best], 2)})
            rows.append([f"{ARROWS[d]}{s}", g, best, f"{dists[best]:.1f}", f"{100 * t['blue']:.0f} / {100 * t['black']:.0f} / {100 * t['rails']:.0f} / {100 * t['activity']:.0f}"])
    out.table("T1 aging of the DEFAULT field (torus, jittered lattice 27) against the artwork: closest artwork generation by look",
              ["rule", "160^2 gen", "closest artwork gen", "look distance pp", "blue / black / rails / activity %"], rows)


def t1(out: Out) -> dict:
    res = {"N": N, "default": DEFAULT}
    t1_audit(out, res)
    t1_edges(out, res)
    t1_seedings(out, res)
    t1_aging(out, res)
    t1_sheets(out, res)
    return res


# ===================================================================================== T2 cost ====


def t2(out: Out) -> dict:
    """Operation counts, a C micro-benchmark of the kernel (not gen~), and the display's run counts."""
    res = {}
    # deterministic part: operation counts (tables.md); the timings vary per run and go to t2_bench.*
    rows = []
    for n in (32, 64, 96, 128, 160):
        rows.append([f"{n}^2", n * n, f"{20 * n * n / 1e3:.0f} k"])
    out.table("T2 cost per generation: cells and operations (20 per cell, [code] count)", ["grid", "cells", "ops/gen"], rows)
    n = 160
    rows = []
    for gps in (4, 8, 16, 32, 64, 128, 256):
        spg = SR / gps
        rows.append([gps, f"{spg:.0f}", f"{spg / 64:.1f}", f"{n * n * gps / SR:.1f}", f"{20 * n * n * gps / SR:.0f}"])
    out.table("T2 160^2 at 48 kHz, 64-sample vectors: samples and vectors per generation; cells and ops per sample when the "
              "step is spread evenly over the generation", ["gen/s", "samples per gen", "vectors per gen",
                                                            "cells per sample (spread)", "ops per sample (spread)"], rows)
    bench = A.c_bench(out.path)
    bl = ["# T2 timings (vary per run; C, clang -O2, this machine; NOT gen~)", ""]
    if bench:
        bl += ["| grid | µs per generation (median of 41) | min | ns per cell |", "|---|---|---|---|"]
        for k_, b in bench.items():
            nn = int(k_)
            bl.append(f"| {nn}^2 | {b['ns_per_gen_median'] / 1e3:.1f} | {b['ns_per_gen_min'] / 1e3:.1f} | {b['ns_per_gen_median'] / nn / nn:.2f} |")
        t_gen = bench["160"]["ns_per_gen_median"] * 1e-9
        bl += ["", "| gen/s at 160^2 | mean CPU % of one core (C) | x3 (a guess for gen~) | one-shot step as % of one 64-sample vector (C) | x3 |",
               "|---|---|---|---|---|"]
        for gps in (4, 8, 16, 32, 64, 128, 256, 1000):
            bl.append(f"| {gps} | {100 * gps * t_gen:.3f} | {300 * gps * t_gen:.3f} | {100 * t_gen / (64 / SR):.1f} | {300 * t_gen / (64 / SR):.1f} |")
        bl += ["", f"Highest rate at which one 160^2 generation still fits one 64-sample vector per generation (C): "
               f"{SR / 64:.0f} gen/s only if t_gen < 1.33 ms (t_gen = {t_gen * 1e6:.0f} µs). Rate for 10 % of one core: "
               f"{0.1 / t_gen:.0f} gen/s (C), {0.1 / (3 * t_gen):.0f} gen/s (x3)."]
    else:
        bl.append("clang not available: no benchmark.")
    (out.path / "t2_bench.md").write_text("\n".join(bl) + "\n")
    (out.path / "t2_bench.json").write_text(json.dumps(bench, indent=1))
    # display: runs to draw per frame at 160^2 (blue and black runs; white is the background)
    runs = []
    for d, s in CHAR_RULES[:5]:
        f, M = make_field(DEFAULT, d, s)
        st = f.run(1000, {299, 300, 999, 1000})
        for g in (300, 1000):
            cls = view_classes(st[g], M, DEFAULT["edges"])
            r_bbw = P.count_runs(cls, skip=0)
            r_bw = P.count_runs(view(st[g], M), skip=0)
            ch = int(np.sum(view(st[g], M) != view(st[g - 1], M)))
            runs.append([f"{ARROWS[d]}{s}", g, r_bbw, r_bw, ch])
    res["display_runs"] = runs
    out.table("T2 display at 1 px per cell (DEFAULT config): horizontal runs to draw per frame (non-white runs) and cells "
              "changed per generation", ["rule", "gen", "runs blue/black/white picture", "runs black/white picture",
                                         "changed cells"], runs)
    return res


EXPERIMENTS = {"t1": t1, "t2": t2}


# ============================================================================ shared for T3-T6 ====

C2 = midi_hz(36)          # the tuned pitch of every tuned render (65.41 Hz, as round 2)


def default_alive(d: int, s, ngen: int, cfg: dict | None = None, warm: int | None = None, dirs=None, survs=None,
                  n: int = N) -> np.ndarray:
    """The shown square's alive stack (ngen + 1, n, n) after the warm-up, for config cfg (DEFAULT)."""
    cfg = cfg or DEFAULT
    f, M = make_field(cfg, d, s, n, dirs, survs)
    for _ in range(cfg.get("warmup", 0) if warm is None else warm):
        f.step()
    st = f.stack(ngen)
    return st[:, M:M + n, M:M + n] if M else st


def field32_alive(d: int, s, ngen: int, warm: int) -> np.ndarray:
    """Round 2's proposed field: 32^2, mixed edges, lattice spacing 5."""
    f = C.Field(C.lattice(32, 32, 5), d, s, "mixed")
    for _ in range(warm):
        f.step()
    return f.stack(ngen)


def snaps(alive: np.ndarray, gps: float, times, roi_at=None, edges: str = "torus"):
    out = []
    for t in times:
        k = min(len(alive) - 1, int(t * gps))
        cls = view_classes(alive[k].astype(np.uint8), 0, edges, alive.shape[1])
        out.append((t, C.rgb_bbw(cls), roi_at(t) if roi_at else None))
    return out


def ticks_of(n: int, gps: float) -> np.ndarray:
    return np.round(np.arange(int(n * gps / SR) + 2) * SR / gps).astype(np.int64)


def summary_row(m: dict) -> list:
    seg = m.get("segments", {})
    return [m["pitched_fraction"], m["f0_hz_median"], m["crest_db"], m["centroid_hz_median"], m["centroid_oct_std"],
            m["spectral_flux"], m["flatness_median"], m["novelty_db_median_last_half"], m["silence_fraction"],
            seg.get("change_step_percentile_median")]


SUMMARY_HDR = ["pitched", "f0 Hz", "crest dB", "centroid Hz", "centroid spread oct", "flux", "flatness", "novelty dB",
               "silence", "tick/change step pct"]


def place_spectra(alive: np.ndarray, k0: int, w: int, h: int, step: int, f0: float = C2, ngen: int = 8):
    """Analytic band spectra (dB) of every window position (step cells apart) over generations
    k0 .. k0 + ngen - 1. Returns positions and the (positions, 40) dB matrix."""
    G = alive.shape[1]
    pos = [(x, y) for y in range(0, G - h + 1, step) for x in range(0, G - w + 1, step)]
    lev = np.where(alive[k0:k0 + ngen], 1.0, -1.0)
    D = []
    for x, y in pos:
        tab = lev[:, y:y + h, x:x + w].reshape(ngen, -1)
        D.append(A.band_db(A.table_bands(tab, f0).mean(axis=0)))
    return pos, np.array(D)


def place_stats(pos, D, thr: float = 3.0) -> dict:
    """Distinct places (leader clusters at thr dB), median distance between random pairs, and the
    median distance against the displacement between two positions."""
    rng = np.random.default_rng(7)
    n = len(pos)
    i = rng.integers(0, n, 3000)
    j = rng.integers(0, n, 3000)
    dist = np.mean(np.abs(D[i] - D[j]), axis=1)
    P_ = np.array(pos)
    disp = np.max(np.abs(P_[i] - P_[j]), axis=1)
    bydisp = {}
    for lo, hi in ((1, 4), (4, 8), (8, 16), (16, 32), (32, 64), (64, 200)):
        sel = (disp >= lo) & (disp < hi)
        bydisp[f"{lo}-{hi}"] = rnd(np.median(dist[sel]), 2) if sel.any() else None
    return {"positions": n, "clusters_3dB": A.leader_clusters(D, thr), "median_pair_db": rnd(np.median(dist), 2),
            "p90_pair_db": rnd(np.percentile(dist, 90), 2), "by_displacement": bydisp}


# ===================================================================================== T3 raw ====


def t3(out: Out) -> dict:
    res = {"rows": [], "places": [], "default": DEFAULT}
    dur = 4.0 if QUICK else 10.0
    n = int(dur * SR)
    warm = DEFAULT["warmup"]
    rows = []

    def render(name, alive, gps, win, mode, field, desc, poc=False, xf=5.0):
        x0, y0, w, h = win
        V = A.pm1(alive[:, y0:y0 + h, x0:x0 + w]) * (0.9 if poc else 1.0)
        v = A.read_table(V, n, gps, 0, 0, w, h, C2, xfade_ms=xf, mode=mode)
        info = {"engine": "T3", "rule": "NW6", "field": field, "window": list(win), "mode": mode, "gps": gps,
                "pitch": "C2 65.41 Hz" if mode == "tuned" else f"size: sr/{w * h} = {SR / (w * h):.2f} Hz"}
        r = out.wav(name, v, True, desc, info, snaps(alive, gps, [0.5, 0.3 * dur, 0.6 * dur, 0.9 * dur], lambda t: win,
                                                     "torus" if field == "160" else "mixed"), ticks=ticks_of(n, gps))
        m = r["m"]
        row = {"name": name, "field": field, "window": f"{w}x{h}", "mode": mode, "gps": gps, **{k: m[k] for k in (
            "pitched_fraction", "f0_hz_median", "crest_db", "centroid_hz_median", "centroid_oct_std", "spectral_flux",
            "flatness_median", "novelty_db_median_last_half", "silence_fraction", "raw_rms_dbfs")},
               "tick_step_pct": m.get("segments", {}).get("change_step_percentile_median")}
        cps = 1.0 if mode == "size" else C2 * w * h / SR
        row["cells_per_sample"] = rnd(cps, 2)
        res["rows"].append(row)
        rows.append([name, field, f"{w}x{h}", mode, gps, f"{cps:.2f}"] + summary_row(m))
        return r

    # static windows at 8 gen/s, both modes, both fields
    gps = 8.0
    K = int(dur * gps) + 2
    a160 = default_alive(0, 6, K)
    a32 = field32_alive(0, 6, K, warm)
    wins160 = [(8, 8), (16, 16), (32, 32), (64, 64), (64, 4), (4, 64), (128, 1), (1, 128)]
    wins32 = [(8, 8), (16, 16), (32, 32), (32, 4), (4, 32), (32, 1), (1, 32)]
    for field, alive, wins in (("160", a160, wins160), ("32", a32, wins32)):
        G = alive.shape[1]
        for w, h in wins:
            win = ((G - w) // 2, (G - h) // 2, w, h)
            for mode in ("tuned", "size"):
                render(f"t3_{field}_{w}x{h}_{mode}_8gps", alive, gps, win, mode, field,
                       f"Raw readout, NW6 on the {field}^2 field, window {w}x{h} at the centre, {mode} mode, 8 gen/s, 5 ms generation crossfade")
    # generation rates
    for gps in (4.0, 16.0, 32.0, 64.0):
        K = int(dur * gps) + 2
        b160 = default_alive(0, 6, K)
        b32 = field32_alive(0, 6, K, warm)
        for field, alive in (("160", b160), ("32", b32)):
            G = alive.shape[1]
            for w in (16, 32):
                win = ((G - w) // 2, (G - w) // 2, w, w)
                render(f"t3_{field}_{w}x{w}_tuned_{int(gps)}gps", alive, gps, win, "tuned", field,
                       f"Raw readout, NW6 on the {field}^2 field, window {w}x{w}, tuned C2, {gps:g} gen/s, 5 ms generation crossfade")
    # the web PoC's exact mapping on the 160 field: 32 x 32, one cell per sample, +-0.9, table swapped per generation
    render("t3_160_poc_exact_32x32", a160, 8.0, (64, 64, 32, 32), "size", "160",
           "The web PoC's mapping on the 160^2 field: 32x32 at the centre, one cell per sample, +-0.9, table rewritten per generation (no crossfade), 8 gen/s",
           poc=True, xf=0.0)
    out.table("T3 raw readout (NW6; 160^2 = DEFAULT field after the warm-up, 32^2 = round 2's field: mixed, spacing 5, same warm-up); "
              "window at the centre; tuned = C2, linear, 5 ms generation crossfade; size = one cell per sample",
              ["render", "field", "window", "mode", "gen/s", "cells read per sample"] + SUMMARY_HDR, rows)

    # places: how many clearly different sounds a window finds by moving
    prow = []
    for age in ((16, 400) if not QUICK else (16,)):
        b160 = default_alive(0, 6, 8, warm=age)
        b32 = field32_alive(0, 6, 8, age)
        for field, alive, step in (("160", b160, 4), ("32", b32, 1)):
            for w in (8, 16, 32):
                if w >= alive.shape[1]:
                    continue
                pos, D = place_spectra(alive, 0, w, w, step)
                st = place_stats(pos, D)
                st["clusters_2dB"] = A.leader_clusters(D, 2.0)
                res["places"].append({"field": field, "window": w, "step": step, "age_gens": age, **st})
                prow.append([field, age, f"{w}x{w}", step, st["positions"], st["clusters_2dB"], st["clusters_3dB"], st["median_pair_db"],
                             st["p90_pair_db"], " / ".join(f"{k}: {v}" for k, v in st["by_displacement"].items() if v is not None)])
    out.table("T3 places: window positions (every `step` cells), distinct places (leader clusters of the analytic tuned "
              "spectrum, 3 dB mean band distance, 8 generations averaged), distance between random pairs, and distance by "
              "displacement (cells); age = generations after the seed", ["field", "age", "window", "step", "positions",
                                                                         "distinct places (2 dB)", "distinct places (3 dB)",
                                                                         "median pair dB", "p90 pair dB", "median dB by displacement"], prow)

    # moving and resizing: the gesture on 160^2 (window up to 32 and up to 64), and a slow straight drag
    gdur = 20.0
    gn = int(gdur * SR)
    gps = 8.0
    K = int(gdur * gps) + 2
    g160 = default_alive(0, 6, K)
    mrows = []
    res["moving"] = []
    for M_, mode in ((32, "tuned"), (64, "tuned"), (32, "size")):
        gfn = gesture_roi(N, M_)
        roi = roi_per_sample(gfn, gn)
        v = A.read_moving(A.pm1(g160), gn, gps, roi, C2, 5.0, 5.0, mode)
        name = f"t3_160_gesture{M_}_{mode}"
        r = out.wav(name, v, True, f"Raw readout under the gesture (gesture_roi(160, {M_})), NW6 on the DEFAULT field, {mode}, "
                    f"5 ms generation and window crossfades, 8 gen/s", {"engine": "T3", "rule": "NW6", "mode": mode},
                    snaps(g160, gps, [1.0, 4.0, 7.5, 12.5, 15.6, 18.4], gfn), GESTURE_SEGMENTS, roi)
        m = r["m"]
        ps = m.get("segments", {}).get("per_segment", [])
        res["moving"].append({"name": name, "per_segment": ps, "change_pct": m["segments"].get("change_step_percentile_median")})
        mrows.append([name, " / ".join(f"{p['centroid_hz_median']:.0f}" for p in ps), " / ".join(f"{p['centroid_oct_range_p10_p90']:.2f}" for p in ps),
                      " / ".join(f"{p['rms_dbfs']:.1f}" for p in ps), " / ".join(f"{p['pitched_fraction']:.2f}" for p in ps),
                      m["segments"].get("change_step_percentile_median"), m["segments"].get("changes_above_p95_fraction")])
    # slow straight drag: 32 x 32 along row 64 from x 0 to x 128 (about 1 cell per generation)
    sd = gdur * 0.8

    def drag_fn(t):
        x = int(round(min(t / sd, 1.0) * (N - 32)))
        return (x, 64, 32, 32)
    roi = roi_per_sample(drag_fn, gn)
    v = A.read_moving(A.pm1(g160), gn, gps, roi, C2, 5.0, 5.0, "tuned")
    r = out.wav("t3_160_drag_row64_tuned", v, True, "Raw readout, 32x32 window dragged along row 64 from x 0 to x 128 in 16 s, "
                "tuned C2, NW6 DEFAULT field, 8 gen/s", {"engine": "T3", "rule": "NW6"},
                snaps(g160, gps, [0.5, 4.0, 8.0, 12.0, 16.0, 19.5], drag_fn), [("drag", 0.0, sd), ("still", sd, gdur)], roi)
    m = r["m"]
    # spectral distance along the path (analytic, at the generation the window passes)
    along = []
    for x in range(0, N - 32 + 1, 4):
        t = x / (N - 32) * sd
        k = min(int(t * gps), len(g160) - 9)
        tab = np.where(g160[k:k + 4, 64:96, x:x + 32], 1.0, -1.0).reshape(4, -1)
        along.append(A.band_db(A.table_bands(tab, C2).mean(axis=0)))
    along = np.array(along)
    steps = np.mean(np.abs(np.diff(along, axis=0)), axis=1)
    res["drag_row64"] = {"positions": len(along), "clusters_3dB": A.leader_clusters(along, 3.0),
                         "median_step_db_per_4_cells": rnd(np.median(steps), 2), "max_step_db": rnd(steps.max(), 2),
                         "change_pct": m["segments"].get("change_step_percentile_median")}
    ps = m["segments"]["per_segment"]
    mrows.append(["t3_160_drag_row64_tuned", " / ".join(f"{p['centroid_hz_median']:.0f}" for p in ps),
                  " / ".join(f"{p['centroid_oct_range_p10_p90']:.2f}" for p in ps), " / ".join(f"{p['rms_dbfs']:.1f}" for p in ps),
                  " / ".join(f"{p['pitched_fraction']:.2f}" for p in ps), m["segments"].get("change_step_percentile_median"),
                  m["segments"].get("changes_above_p95_fraction")])
    out.table("T3 moving and resizing on 160^2 (segments drag / width / height / jumps; the straight drag: drag / still)",
              ["render", "centroid Hz per segment", "centroid p10-p90 oct per segment", "RMS dBFS per segment",
               "pitched per segment", "window-change step pct", "changes > p95"], mrows)
    out.table("T3 straight drag along row 64: distinct places on the path (3 dB), spectral step per 4 cells",
              ["positions", "distinct places", "median step dB", "max step dB"],
              [[res["drag_row64"]["positions"], res["drag_row64"]["clusters_3dB"], res["drag_row64"]["median_step_db_per_4_cells"],
                res["drag_row64"]["max_step_db"]]])
    return res


# ======================================================================================= T4 1-D ====


def _jring(L: int, dist: int, seed: int = 3) -> np.ndarray:
    """1-D seed: dead cells at jittered gaps around `dist` on live ground."""
    rng = np.random.default_rng(seed)
    c = np.ones(L, dtype=np.uint8)
    p = int(rng.integers(0, dist))
    while p < L:
        c[p] = 0
        p += max(2, int(round(dist * 2.0 ** rng.uniform(-0.5, 0.5))))
    return c


def ring_class(c0, radius, surv, ref, G=2000):
    seen = {}
    c = c0.copy()
    dens = []
    for k in range(G + 1):
        key = c.tobytes()
        if key in seen:
            P_ = k - seen[key]
            dl = float(np.mean(dens[seen[key]:])) if dens[seen[key]:] else float(c.mean())
            return ("flood" if dl > 0.999 else "dies" if dl == 0 else "freezes") if P_ == 1 else f"P{P_}", seen[key]
        seen[key] = k
        dens.append(float(c.mean()))
        c = A.ring_step(c, radius, surv, ref)
    return "no repeat", None


def t4(out: Out) -> dict:
    res = {}
    dur = 6.0 if QUICK else 20.0
    n = int(dur * SR)
    gps = 8.0
    K = int(dur * gps) + 2
    alive = default_alive(0, 6, max(K, 160))
    # (a) slits: lines through the field over time
    lines = {"row80": alive[:, 80, :], "col80": alive[:, :, 80],
             "diag_along": alive[:, np.arange(N), np.arange(N)],               # NW6 travels toward SE: along the diagonal
             "antidiag_across": alive[:, np.arange(N), N - 1 - np.arange(N)]}  # across the travel
    arow = []
    res["slit"] = []
    art = None
    for name, L_ in lines.items():
        hist = L_[:160]
        if not NO_PNG:
            for kind in ("bbw", "bw"):
                img = P.history(hist, kind)
                for sc in (1, 3):
                    P.save(out.png(f"t4a_slit_{name}_{kind}_{sc}x.png"), img, sc)
        V = A.pm1(L_)[:, None, :]
        v = A.read_table(V, n, gps, 0, 0, N, 1, C2, 5.0)
        r = out.wav(f"t4a_slit_{name}", v, True, f"1-D slit: {name} of the DEFAULT field (NW6) read as a 160-cell wavetable each "
                    f"generation, tuned C2, 8 gen/s", {"engine": "T4a", "rule": "NW6", "line": name})
        m = r["m"]
        hcls = C.colours(hist.astype(np.uint8), rows0_black=False)
        tx = C.texture(hist.astype(np.uint8), None, hcls)
        frac_changed = float(np.mean(L_[1:] != L_[:-1]))
        res["slit"].append({"line": name, **{k: rnd(v_) for k, v_ in tx.items()}, "flip_rate": rnd(frac_changed), "metrics": summary_row(m)})
        arow.append([name, f"{100 * tx['blue']:.0f} / {100 * tx['black']:.0f} / {100 * tx['white']:.0f}", f"{tx['edge']:.2f}",
                     f"{tx['aniso']:.2f}", f"{frac_changed:.2f}"] + summary_row(m)[:8])
    out.table("T4a slits of the DEFAULT field (NW6): history picture (160 generations) blue / black / white %, edge share, "
              "anisotropy (time vs space), cells flipping per generation; raw tuned readout of the line",
              ["line", "picture b/k/w %", "edge", "aniso", "flips/gen"] + SUMMARY_HDR[:8], arow)

    # (b) the rule reduced to 1-D
    wrows = []
    res["wolfram"] = []
    for ref in (-1, 1):
        for s in (0, 1, 2, 3):
            w = A.wolfram_number(s, ref)
            res["wolfram"].append({"ref": "left" if ref < 0 else "right", "survival": s, "rule": w})
            wrows.append(["left" if ref < 0 else "right", s, w, 255 - w])
    out.table("T4b truth table of the 1-D reduction (radius 1: sum of left + right, ref = left or right neighbour): Wolfram number",
              ["ref", "survival", "Wolfram rule", "its complement"], wrows)
    crow = []
    res["ring_classes"] = []
    hist_grid, hist_labels = [], []
    L = 160
    rng = np.random.default_rng(5)
    seeds = {"jitter": _jring(L, 27), "rand20": (rng.random(L) >= 0.2).astype(np.uint8),
             "rand50": (rng.random(L) >= 0.5).astype(np.uint8)}
    for radius in (1, 2, 3, 4):
        rowimgs = []
        for s in range(1, 2 * radius + 1):
            cls_ = {k_: ring_class(c_, radius, s, -1)[0] for k_, c_ in seeds.items()}
            h = A.ring_history(seeds["rand50"], radius, s, -1, 159)
            scaled = "yes" if s in (round(0.75 * 2 * radius), round(0.875 * 2 * radius)) else ""
            res["ring_classes"].append({"radius": radius, "survival": s, **{f"class_{k_}": v_ for k_, v_ in cls_.items()},
                                        "density_late_rand50": rnd(h[60:].mean()), "scaled_6_7": bool(scaled)})
            crow.append([radius, s, scaled, cls_["jitter"], cls_["rand20"], cls_["rand50"], f"{h[60:].mean():.2f}",
                         A.wolfram_number(s, -1) if radius == 1 else ("= r1 s2 (XNOR with ref)" if s == 2 * radius else "")])
            rowimgs.append(P.history(h, "bbw"))
        while len(rowimgs) < 8:
            rowimgs.append(np.full((160, L, 3), 128, dtype=np.uint8))
        hist_grid.append(rowimgs)
        hist_labels.append(f"r{radius}")
    if not NO_PNG:
        for sc in (1, 3):
            P.sheet(out.png(f"t4b_rings_{sc}x.png"), hist_grid, hist_labels, [f"s{s}" for s in range(1, 9)], sc,
                    "1-D user rule, ring 160, ref = left, random seed 50 % (time down, 160 generations)")
    out.table("T4b the 1-D rule on a 160-cell ring (ref = left; ref = right is the same dynamics mirrored): class within "
              "2000 generations from three seeds (sparse jittered dead cells; random 20 % and 50 % dead); 'scaled' = survival "
              "6/8 or 7/8 of the neighbourhood, as the 2-D keepers", ["radius", "survival", "scaled", "class (jitter)",
                                                                       "class (rand 20 %)", "class (rand 50 %)",
                                                                       "density (rand 50 %)", "Wolfram (r1) / note"], crow)
    # raw renders: LASy (ring length = pitch) and a tuned ring read, with an r-clock reseed (Tonemata)
    brow = []
    for radius, s in ((1, 2), (2, 3), (3, 5), (4, 7)):
        D = int(round(SR / 110.0))
        c0 = (np.random.default_rng(radius).random(D) >= 0.5).astype(np.uint8)
        v = A.lasy(c0, radius, s, -1, n, passes=8, reseed=16)
        r = out.wav(f"t4b_lasy_r{radius}s{s}", v, True, f"LASy: ring of {D} cells = 110 Hz, 1-D user rule r{radius} s{s} ref left, "
                    f"random 50 % seed, one rewrite per 8 passes, reseed every 16 ring generations",
                    {"engine": "T4b", "rule": f"1-D r{radius} s{s}"})
        brow.append([f"t4b_lasy_r{radius}s{s}"] + summary_row(r["m"])[:8])
        c64 = (np.random.default_rng(10 + radius).random(64) >= 0.5).astype(np.uint8)
        h = A.ring_history(c64, radius, s, -1, K, reseed=32)
        V = A.pm1(h.astype(bool))[:, None, :]
        v = A.read_table(V, n, gps, 0, 0, 64, 1, C2, 5.0)
        r = out.wav(f"t4b_ring64_r{radius}s{s}", v, True, f"64-cell ring of the 1-D user rule r{radius} s{s} read tuned (C2) as a "
                    f"wavetable, random 50 % seed, 8 gen/s, reseed every 32 generations", {"engine": "T4b", "rule": f"1-D r{radius} s{s}"})
        brow.append([f"t4b_ring64_r{radius}s{s}"] + summary_row(r["m"])[:8])
    out.table("T4b raw renders of the 1-D rule", ["render"] + SUMMARY_HDR[:8], brow)

    # (c) the user's cut-out: 1 x 64 pulled from the 2-D field, shown stretched, dragged
    crow = []
    res["cutout"] = []
    for name, fn in (("vertical", lambda t: (48, int(round(min(t / dur, 1.0) * (N - 1))), 64, 1)),
                     ("horizontal", lambda t: (int(round(min(t / dur, 1.0) * (N - 64))), 80, 64, 1))):
        roi = roi_per_sample(fn, n)
        v = A.read_moving(A.pm1(alive), n, gps, roi, C2, 5.0, 5.0)
        r = out.wav(f"t4c_cutout_{name}_drag", v, True, f"1x64 cut-out of the DEFAULT field (NW6) dragged {name}ly over {dur:g} s, "
                    f"tuned C2, 5 ms crossfades", {"engine": "T4c", "rule": "NW6"},
                    snaps(alive, gps, [0.5, 0.25 * dur, 0.5 * dur, 0.75 * dur, 0.98 * dur], fn), [("drag", 0.0, dur)], roi)
        m = r["m"]
        hist = np.array([alive[min(k, len(alive) - 1), fn(k / gps)[1], fn(k / gps)[0]:fn(k / gps)[0] + 64] for k in range(160)])
        if not NO_PNG:
            img = P.stretch_to(P.history(hist, "bbw"), 160)
            for sc in (1, 3):
                P.save(out.png(f"t4c_cutout_{name}_history_{sc}x.png"), img, sc)
        tabs = np.array([A.band_db(A.table_bands(np.where(alive[min(k, len(alive) - 1), fn(k / gps)[1],
                                                               fn(k / gps)[0]:fn(k / gps)[0] + 64], 1.0, -1.0)[None], C2)[0])
                         for k in range(0, min(K, int(dur * gps)), 2)])
        steps = np.mean(np.abs(np.diff(tabs, axis=0)), axis=1)
        st = {"name": name, "clusters_3dB": A.leader_clusters(tabs, 3.0), "median_step_db": rnd(np.median(steps), 2)}
        res["cutout"].append(st)
        crow.append([f"t4c_cutout_{name}_drag", st["clusters_3dB"], st["median_step_db"]] + summary_row(m)[:8])
    # the same cut-out held still, for comparison
    V = A.pm1(alive[:, 80:81, 48:112])
    v = A.read_table(V, n, gps, 0, 0, 64, 1, C2, 5.0)
    r = out.wav("t4c_cutout_still", v, True, "1x64 cut-out of the DEFAULT field (NW6) held at (48, 80), tuned C2", {"engine": "T4c", "rule": "NW6"})
    crow.append(["t4c_cutout_still", None, None] + summary_row(r["m"])[:8])
    out.table("T4c the 1x64 cut-out: distinct places met while dragging (3 dB), spectral step per 2 generations, sound measures",
              ["render", "places on the path", "median step dB"] + SUMMARY_HDR[:8], crow)
    return res


# ===================================================================================== T5 zones ====


def zone_maps(name: str, S: int) -> tuple[np.ndarray, np.ndarray]:
    """dir and survival maps (S x S) for a zone layout; coordinates relative to the field's centre."""
    i = np.arange(S)[:, None] - S / 2 + 0.5
    j = np.arange(S)[None, :] - S / 2 + 0.5
    dirs = np.zeros((S, S), dtype=np.int64)
    survs = np.full((S, S), 6, dtype=np.uint8)
    top, left = i < 0, j < 0
    if name == "quad_in":            # each quadrant's travel points at the centre
        dirs[top & left], dirs[top & ~left], dirs[~top & left], dirs[~top & ~left] = 0, 2, 5, 7
    elif name == "quad_out":         # each quadrant's travel points away from the centre
        dirs[top & left], dirs[top & ~left], dirs[~top & left], dirs[~top & ~left] = 7, 5, 2, 0
    elif name == "quad_slots":       # four 'preset slots': NW6 | NE7 / SW7 | SE6
        dirs[top & left], dirs[top & ~left], dirs[~top & left], dirs[~top & ~left] = 0, 2, 5, 7
        survs[top & ~left] = 7
        survs[~top & left] = 7
    elif name == "stripes4":         # vertical stripes NW6 / NE6 alternating, 40 cells wide
        dirs[:] = np.where(((np.arange(S) // (S // 4)) % 2)[None, :] == 0, 0, 2)
    elif name == "blob":             # SE7 inside a blob (three discs), NW6 outside
        blob = ((i + 10) ** 2 + (j + 15) ** 2 < 30 ** 2) | ((i - 15) ** 2 + (j - 20) ** 2 < 22 ** 2) | ((i - 30) ** 2 + (j + 30) ** 2 < 14 ** 2)
        dirs[blob] = 7
        survs[blob] = 7
    elif name == "radial_surv":      # one direction, survival 7 inside a disc, 6 outside
        survs[i ** 2 + j ** 2 < 50 ** 2] = 7
    elif name.startswith("single_"):
        d_, s_ = name[7:-1], int(name[-1])
        dirs[:] = ARROWS.index(d_)
        survs[:] = s_
    else:
        raise ValueError(name)
    return dirs, survs


def tile_features(st: np.ndarray, prev: np.ndarray, T: int = 16) -> np.ndarray:
    cls = view_classes(st, 0, "torus")
    g = st.astype(np.int8)
    H = st.shape[0] // T
    feats = []
    for a in range(H):
        for b in range(H):
            sl = (slice(a * T, (a + 1) * T), slice(b * T, (b + 1) * T))
            t = g[sl]
            c = cls[sl]
            feats.append([t.mean(), np.mean(c == 2), np.mean(c == 1), np.mean(t[:, 1:] != t[:, :-1]),
                          np.mean(t[1:] != t[:-1]), np.mean(st[sl] != prev[sl])])
    return np.array(feats)


def leader_count(F: np.ndarray, thr: float) -> int:
    leaders = []
    for v in F:
        if not leaders or np.min(np.linalg.norm(np.asarray(leaders) - v, axis=1)) > thr:
            leaders.append(v)
    return len(leaders)


def t5(out: Out) -> dict:
    res = {"layouts": []}
    G = 600 if QUICK else 3000
    shots = [50, 300] if QUICK else GEN_SHOTS
    layouts = ["quad_in", "quad_out", "quad_slots", "stripes4", "blob", "radial_surv",
               "single_NW6", "single_NE6", "single_SE6", "single_SE7", "single_NW7"]
    rows = []
    sheet_rows, sheet_labels = [], []
    for name in layouts:
        dirs, survs = zone_maps(name, N)
        f, M = make_field(DEFAULT, 0, 6, N, dirs, survs)
        seen = {}
        cyc = None
        act = []
        keep = {}
        feats = {}
        prev = f.state.copy()
        for k in range(G + 1):
            if cyc is None:
                key = hashlib.blake2b(np.packbits(f.state).tobytes(), digest_size=12).digest()
                if key in seen:
                    cyc = (seen[key], k - seen[key])
                else:
                    seen[key] = k
            if k:
                act.append(float(np.mean(f.state != prev)))
            if k in shots:
                keep[k] = f.state.copy()
                feats[k] = tile_features(f.state, prev)
            if k in (1000, 1016) or (QUICK and k in (300, 316)):
                keep[k] = f.state.copy()
            prev = f.state.copy()
            if k < G:
                f.step()
        act = np.array(act)
        blk = act[: len(act) // 32 * 32].reshape(-1, 32).mean(axis=1)
        late = act[300:] if len(act) > 300 else act
        cls = "no repeat" if cyc is None else (("flood" if f.state.mean() > 0.9 else "freezes") if cyc[1] == 1 else f"P{cyc[1]}")
        tex = {g: leader_count(feats[g], 0.08) for g in shots}
        allf = np.concatenate([feats[g] for g in shots[1:]])
        entry = {"layout": name, "class": cls, "activity_late_mean": rnd(late.mean()), "activity_32gen_sd": rnd(blk[10:].std() if len(blk) > 10 else blk.std(), 4),
                 "activity_min_late": rnd(late.min()), "density_end": rnd(f.state.mean()), "textures_per_shot": tex,
                 "textures_all_shots": leader_count(allf, 0.08)}
        # seams: activity against the distance to the vertical centre line (top half), gens 1000-1016 (quad layouts)
        ga = 300 if QUICK else 1000
        if name.startswith("quad") or name == "stripes4":
            w0 = keep[ga]
            fs = C.Field(w0, dirs, survs, DEFAULT["edges"])
            flips = np.zeros((N, N))
            for _ in range(16):
                p_ = fs.state.copy()
                fs.step()
                flips += fs.state != p_
            flips /= 16
            x_seam = N // 2 if name.startswith("quad") else N // 4
            prof = flips[:N // 2].mean(axis=0)
            near = float(prof[x_seam - 3:x_seam + 3].mean())
            left_in = float(prof[x_seam - 30:x_seam - 10].mean())
            right_in = float(prof[x_seam + 10:x_seam + 30].mean())
            entry["seam"] = {"x": x_seam, "activity_at_seam": rnd(near), "left_interior": rnd(left_in), "right_interior": rnd(right_in)}
        res["layouts"].append(entry)
        rows.append([name, cls, entry["activity_late_mean"], entry["activity_32gen_sd"], entry["activity_min_late"],
                     " / ".join(str(tex[g]) for g in shots), entry["textures_all_shots"],
                     "" if "seam" not in entry else f"{entry['seam']['activity_at_seam']:.2f} (L {entry['seam']['left_interior']:.2f}, R {entry['seam']['right_interior']:.2f})"])
        if not NO_PNG:
            pal = np.array([[230, 230, 230], [180, 180, 180], [120, 120, 120], [60, 60, 60]], dtype=np.uint8)
            uniq = {v_: i_ for i_, v_ in enumerate(sorted(set((dirs * 9 + survs).ravel().tolist())))}
            zimg = pal[np.vectorize(lambda v_: uniq[v_] % 4)(dirs * 9 + survs)]
            sheet_rows.append([zimg] + [C.rgb_bbw(view_classes(keep[g], 0, "torus")) for g in shots])
            sheet_labels.append(name[:8])
        print(f"T5 {name}: {cls}, act {entry['activity_late_mean']}, textures {tex}", flush=True)
    out.table(f"T5 zone layouts on the DEFAULT field ({G} generations): class, activity (late mean, sd of 32-generation means, "
              f"late minimum), distinct local textures (16x16 tiles, leader clusters at 0.08) per shot and over all shots, "
              f"activity at a vertical seam vs the two interiors", ["layout", "class", "activity", "activity sd", "activity min",
                                                                   "textures per shot " + "/".join(map(str, shots)),
                                                                   "textures all shots", "seam activity"], rows)
    if not NO_PNG:
        for sc in (1, 3):
            P.sheet(out.png(f"t5_zones_{sc}x.png"), sheet_rows, sheet_labels, ["zone map"] + [f"gen {g}" for g in shots], sc,
                    "zones on the DEFAULT field (zone map: grey levels = rules)")
    # a window dragged across the quad_in seam (top half: NW6 left, NE6 right)
    dur = 6.0 if QUICK else 12.0
    n = int(dur * SR)
    gps = 8.0
    K = int(dur * gps) + 2
    srow = []
    for name in ("quad_in", "quad_slots", "single_NW6"):
        dirs, survs = zone_maps(name, N)
        alive = default_alive(0, 6, K, dirs=dirs, survs=survs, warm=DEFAULT["warmup"] + 300)

        def fn(t):
            return (int(round(24 + min(t / dur, 1.0) * 80)), 24, 32, 32)
        roi = roi_per_sample(fn, n)
        v = A.read_moving(A.pm1(alive), n, gps, roi, C2, 5.0, 5.0)
        half = dur / 2
        r = out.wav(f"t5_seamdrag_{name}", v, True, f"32x32 window dragged from x 24 to x 104 at y 24 (across the vertical "
                    f"centre line) on layout {name}, tuned C2, 8 gen/s", {"engine": "T5", "rule": name},
                    snaps(alive, gps, [0.5, 0.25 * dur, 0.5 * dur, 0.75 * dur, 0.98 * dur], fn),
                    [("left side", 0.0, 0.3 * dur), ("crossing", 0.3 * dur, 0.7 * dur), ("right side", 0.7 * dur, dur)], roi)
        tabs = []
        for k in range(0, K - 2, 2):
            x0, y0, w, h = fn(k / gps)
            tabs.append(A.band_db(A.table_bands(np.where(alive[k, y0:y0 + h, x0:x0 + w], 1.0, -1.0).reshape(1, -1), C2)[0]))
        tabs = np.array(tabs)
        nL = len(tabs)
        Lh, Rh = tabs[: int(0.3 * nL)], tabs[int(0.7 * nL):]
        within = float(np.mean([np.mean(np.abs(a - b)) for X in (Lh, Rh) for a in X for b in X]))
        cross = float(np.mean([np.mean(np.abs(a - b)) for a in Lh for b in Rh]))
        ps = r["m"]["segments"]["per_segment"]
        res.setdefault("seamdrag", []).append({"layout": name, "within_side_db": rnd(within, 2), "across_db": rnd(cross, 2),
                                                "centroids": [p["centroid_hz_median"] for p in ps]})
        srow.append([name, f"{within:.2f}", f"{cross:.2f}", " / ".join(f"{p['centroid_hz_median']:.0f}" for p in ps),
                     " / ".join(f"{p['rms_dbfs']:.1f}" for p in ps), r["m"]["segments"].get("change_step_percentile_median")])
    out.table("T5 a window dragged across the vertical seam: spectral distance within one side vs across (analytic, dB), "
              "centroid and RMS per segment (left / crossing / right)", ["layout", "within side dB", "across dB",
                                                                        "centroid Hz", "RMS dBFS", "change step pct"], srow)
    return res


# ================================================================================== T6 exposure ====


def t6(out: Out) -> dict:
    res = {"rows": []}
    dur = 4.0 if QUICK else 10.0
    n = int(dur * SR)
    gps = 8.0
    K = int(dur * gps) + 2
    rows = []
    for d, s in ((0, 6), (7, 6)):
        rn = f"{ARROWS[d]}{s}"
        # age needs history: run 64 generations before the render window and keep them
        full = default_alive(d, s, K + 64, warm=max(0, DEFAULT["warmup"] - 64))
        win = (64, 64, 32, 32)
        variants = [("pm1", 0)] + [(k_, K_) for k_ in ("alive_age", "settled", "fresh") for K_ in ((1, 2, 4, 8, 16, 32) if rn == "NW6" else (8,))]
        for kind, Kw in variants:
            V = A.pm1(full) if kind == "pm1" else A.weighted(full, kind, Kw)
            V = V[64:, win[1]:win[1] + 32, win[0]:win[0] + 32]
            v = A.read_table(V, n, gps, 0, 0, 32, 32, C2, 5.0)
            tab = V[: int(dur * gps)].reshape(-1)
            inter = float(np.mean((np.abs(tab) > 1e-6) & (np.abs(np.abs(tab) - 1) > 1e-6)))
            zero = float(np.mean(np.abs(tab) < 1e-6))
            name = f"t6a_{rn}_{kind}" + (f"_K{Kw}" if Kw else "")
            r = out.wav(name, v, True, f"Raw readout weighted by cell age ({kind}, K {Kw} generations), {rn} DEFAULT field, 32x32 "
                        f"at the centre, tuned C2, 8 gen/s", {"engine": "T6a", "rule": rn, "kind": kind, "K": Kw},
                        ticks=ticks_of(n, gps))
            m = r["m"]
            res["rows"].append({"name": name, "rule": rn, "kind": kind, "K": Kw, "intermediate_share": rnd(inter), "zero_share": rnd(zero),
                                **{k_: m[k_] for k_ in ("crest_db", "centroid_hz_median", "pitched_fraction", "silence_fraction",
                                                        "flatness_median", "spectral_flux", "raw_rms_dbfs", "novelty_db_median_last_half")}})
            rows.append([name, f"{inter:.2f}", f"{zero:.2f}", m["raw_rms_dbfs"]] + summary_row(m)[:9])
    out.table("T6a age-weighted raw readout (32x32 at the centre, tuned C2, 8 gen/s): share of table values between the "
              "extremes, share at 0, raw RMS before the render gain, sound measures", ["render", "intermediate", "zero",
                                                                                     "raw RMS dBFS"] + SUMMARY_HDR[:9], rows)
    # (b) exposure: the window 'develops' cells that stay inside it
    gdur = 20.0
    gn = int(gdur * SR)
    K = int(gdur * gps) + 2
    alive = default_alive(0, 6, K)
    gfn = gesture_roi(N, 32)
    rois = [gfn(min(k / gps, gdur - 1e-6)) for k in range(K + 1)]
    roi = roi_per_sample(gfn, gn)
    erow = []
    res["exposure"] = []
    for Kx in (0, 4, 8, 16):
        V = A.pm1(alive) if Kx == 0 else A.exposure_values(alive, rois, Kx)
        v = A.read_moving(V, gn, gps, roi, C2, 5.0, 5.0)
        name = f"t6b_exposure_K{Kx}"
        r = out.wav(name, v, True, f"Exposure: cells sound with weight min(generations inside the window / {Kx}, 1) (K 0 = plain), "
                    f"gesture_roi(160, 32), NW6 DEFAULT field, tuned C2", {"engine": "T6b", "rule": "NW6", "K": Kx},
                    snaps(alive, gps, [1.0, 4.0, 7.5, 12.5, 15.6, 18.4], gfn), GESTURE_SEGMENTS, roi)
        m = r["m"]
        ps = m["segments"]["per_segment"]
        res["exposure"].append({"K": Kx, "per_segment_rms": [p["rms_dbfs"] for p in ps], "silence": m["silence_fraction"],
                                "change_pct": m["segments"].get("change_step_percentile_median")})
        erow.append([name, " / ".join(f"{p['rms_dbfs']:.1f}" for p in ps), " / ".join(f"{p['centroid_hz_median']:.0f}" for p in ps),
                     m["silence_fraction"], m["segments"].get("change_step_percentile_median"), m["segments"].get("changes_above_p95_fraction"),
                     m["flatness_median"]])
    out.table("T6b exposure under the gesture (segments drag / width / height / jumps)", ["render", "RMS dBFS per segment",
                                                                                         "centroid Hz per segment", "silence",
                                                                                         "change step pct", "changes > p95", "flatness"], erow)
    # (c) age as a picture
    if not NO_PNG:
        for d, s in ((0, 6), (7, 6), (0, 7)):
            st = default_alive(d, s, 1000, warm=0)
            age, tslc = A.ages(st)
            for g in (300, 1000) if not QUICK else (300,):
                for kind, img in (("age", P.grey_age(age[g], 32, st[g])),
                                  ("held", np.stack([np.full((N, N), 255, np.uint8) - (200 * np.clip(tslc[g] / 32.0, 0, 1)).astype(np.uint8)] * 3, -1))):
                    for sc in (1, 3):
                        P.save(out.png(f"t6c_{kind}_{ARROWS[d]}{s}_g{g}_{sc}x.png"), img, sc)
    return res


EXPERIMENTS.update({"t3": t3, "t4": t4, "t5": t5, "t6": t6})


# ========================================================================================= main ==


def main(argv=None) -> int:
    global QUICK, NO_PNG
    ap = argparse.ArgumentParser(description="Round-3 automaton prototype experiments T1-T6 (WAV, PNG, round3.json, tables.md).")
    ap.add_argument("--out", default=str(DEFAULT_OUT), help="output folder")
    ap.add_argument("--only", nargs="*", default=None, help="run only these experiments (t1 ... t6)")
    ap.add_argument("--quick", action="store_true", help="short runs for testing")
    ap.add_argument("--no-png", action="store_true", help="skip PNGs")
    args = ap.parse_args(argv)
    QUICK, NO_PNG = args.quick, args.no_png
    out = Out(Path(args.out))
    report = {"sample_rate": SR, "quick": QUICK, "r3_ca_equals_ca2": C.check_against_ca2()}
    names = [k for k in EXPERIMENTS if not args.only or k in args.only]
    for k in names:
        t0 = time.time()
        print(f"== {k}", flush=True)
        report[k] = EXPERIMENTS[k](out)
        print(f"== {k} done in {time.time() - t0:.1f} s", flush=True)
    report["wavs"] = out.wavs
    report["pngs"] = out.pngs
    suffix = "" if not args.only else "_" + "_".join(args.only)
    (out.path / f"round3{suffix}.json").write_text(jdump(report))
    (out.path / f"tables{suffix}.md").write_text("\n".join(out.md) + "\n")
    bad = [k for k, v in out.wavs.items() if not v["health_ok"]]
    print(f"wrote {len(out.wavs)} WAVs, {len(out.pngs)} PNGs; health failures: {bad}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
