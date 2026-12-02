"""Round 3b: framed fields. A numerical audit of edge / frame modes at 160 x 160 (and 320 x 160, 480 x 160)
for the user's rule, plus pictures and a quick raw-readout check near the frame.

    UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/round3b.py [stage ...]

Stages (default: all in order): check, audit160, audit_wide, extra_seeds, pics, audio, tables.
New file only; it imports r3_ca (the step of round 3), r3_audio, r3_pics and round3's `Out` (WAV + health).

Edge / frame modes (outside neighbours of the outermost cells):
  wrap    torus (round 3's default)            mixed   the artwork (left/top clamp, right/bottom wrap, row 0 /
  clamp   every edge cell is its own outside           column 0 coloured black)
          neighbour (F1; equals a "symmetric" mirror at pad width 1)
  refl    outside = the cell one further in (F2, mirror axis through the edge cell)
  fixA<w> / fixD<w>   the outermost w rings held alive / dead and never updated (F3)
  *_fl    the seed has a dead line on all four edges (F5)
  *_symfl the seed is mirrored in both axes about the field centre and has the edge lines (F5, four-fold start)
Seeds: lat27 / lat32 (regular lattice, phase 0), jit27 (round 3's jittered lattice, seed 1), jit20, jit34.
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
OUT = ROOT / "build" / "automaton" / "proto" / "round3b"
os.environ.setdefault("MPLCONFIGDIR", str(ROOT / "build" / "automaton" / "proto" / ".mplconfig"))

import numpy as np  # noqa: E402

from proto import r3_ca as C  # noqa: E402
from proto import r3_pics as P  # noqa: E402
from proto.ca import ARROWS, DIR_COL, DIR_ROW  # noqa: E402

G = 3000
STEP = 4                      # border features are sampled every 4 generations
REPORT = [0, 64, 300, 1000, 3000]
KB = 3                        # band depth (rings) of the border measure
ZVIS = 4.0                    # a side shows a border when its features lie >= 4 interior spreads away
ZSYM = 3.0                    # the four sides are "alike" when their features differ by < 3 spreads
FLOOR = 0.03

# name: (edges, fixed ring width, fixed value, seed flags)
MODES = {
    "wrap": ("torus", 0, 0, ""),
    "mixed": ("mixed", 0, 0, ""),
    "clamp": ("clamp", 0, 0, ""),
    "clamp_fl": ("clamp", 0, 0, "fl"),
    "refl": ("reflect", 0, 0, ""),
    "refl_fl": ("reflect", 0, 0, "fl"),
    "torus_fl": ("torus", 0, 0, "fl"),
    "fixA1": ("clamp", 1, 1, ""),
    "fixA2": ("clamp", 2, 1, ""),
    "fixD1": ("clamp", 1, 0, ""),
    "fixD2": ("clamp", 2, 0, ""),
    "clamp_symfl": ("clamp", 0, 0, "symfl"),
    "torus_symfl": ("torus", 0, 0, "symfl"),
    "refl_symfl": ("reflect", 0, 0, "symfl"),
}
SEEDS = ["lat27", "lat32", "jit27"]


# ---- the generalised batch step ------------------------------------------------------------------


def pad_any(g: np.ndarray, edges: str) -> np.ndarray:
    if edges in ("mixed", "torus"):
        return C.pad(g, edges)
    H, W = g.shape[-2:]
    P_ = np.empty(g.shape[:-2] + (H + 2, W + 2), dtype=np.uint8)
    P_[..., 1:-1, 1:-1] = g
    if edges == "clamp":
        P_[..., 1:-1, 0] = g[..., :, 0]
        P_[..., 1:-1, -1] = g[..., :, -1]
        P_[..., 0, :] = P_[..., 1, :]
        P_[..., -1, :] = P_[..., -2, :]
    elif edges == "reflect":
        P_[..., 1:-1, 0] = g[..., :, 1]
        P_[..., 1:-1, -1] = g[..., :, -2]
        P_[..., 0, :] = P_[..., 2, :]
        P_[..., -1, :] = P_[..., -3, :]
    else:
        raise ValueError(edges)
    return P_


def ring_mask(H: int, W: int, w: int) -> np.ndarray:
    m = np.zeros((H, W), dtype=bool)
    if w:
        m[:w, :] = m[-w:, :] = True
        m[:, :w] = m[:, -w:] = True
    return m


class FBatch:
    """All 64 rules (r = dir * 8 + surv - 1) on one field with edge mode and an optional fixed ring."""

    def __init__(self, seed: np.ndarray, edges: str, fixw: int = 0, fixv: int = 0):
        self.edges, self.fixw, self.fixv = edges, fixw, fixv
        H, W = seed.shape
        self.mask = ring_mask(H, W, fixw)
        s = seed.astype(np.uint8).copy()
        if fixw:
            s[self.mask] = fixv
        self.state = np.repeat(s[None], 64, axis=0)
        self.surv = np.tile(np.arange(1, 9, dtype=np.uint8), 8)[:, None, None]

    def step(self) -> None:
        g = self.state
        H, W = g.shape[-2:]
        nb = C.neighbours(pad_any(g, self.edges), H, W)
        s = nb[0].copy()
        for a in nb[1:]:
            s += a
        ref = np.empty_like(g)
        for d in range(8):
            ref[d * 8:(d + 1) * 8] = nb[d][d * 8:(d + 1) * 8]
        new = np.where(g == 1, (s >= self.surv) | (ref == 1), ref == 0).astype(np.uint8)
        if self.fixw:
            new[:, self.mask] = self.fixv
        self.state = new

    def digests(self) -> list[bytes]:
        return [hashlib.blake2b(np.packbits(self.state[r]).tobytes(), digest_size=12).digest() for r in range(64)]


def single_step(g, d, s, edges, fixw=0, fixv=0):
    """Brute-force reference for one rule (index arithmetic per cell), used by the check."""
    H, W = g.shape
    out = np.zeros_like(g)
    for i in range(H):
        for j in range(W):
            nbs = []
            for dd in range(8):
                ii, jj = i + DIR_ROW[dd] - 1, j + DIR_COL[dd] - 1
                if edges == "clamp":
                    ii, jj = min(max(ii, 0), H - 1), min(max(jj, 0), W - 1)
                elif edges == "reflect":
                    ii = 1 if ii < 0 else (H - 2 if ii >= H else ii)
                    jj = 1 if jj < 0 else (W - 2 if jj >= W else jj)
                elif edges == "torus":
                    ii, jj = ii % H, jj % W
                nbs.append(int(g[ii, jj]))
            ref = nbs[d]
            out[i, j] = ((sum(nbs) >= s) or ref == 1) if g[i, j] else (ref == 0)
    if fixw:
        out[ring_mask(H, W, fixw)] = fixv
    return out


def check() -> dict:
    """FBatch against a brute-force step (clamp, reflect, torus; fixed rings) and against round 3's Batch64
    (mixed, torus), 25 generations on 18 x 23."""
    rng = np.random.default_rng(5)
    n = 0
    for edges, fw, fv in (("clamp", 0, 0), ("reflect", 0, 0), ("torus", 0, 0), ("clamp", 2, 1), ("clamp", 1, 0)):
        seed = (rng.random((18, 23)) < 0.6).astype(np.uint8)
        b = FBatch(seed, edges, fw, fv)
        picks = [(0, 6), (1, 5), (3, 7), (7, 8), (5, 6)]
        sg = {p: (b.state[p[0] * 8 + p[1] - 1].copy()) for p in picks}
        for _ in range(25):
            b.step()
            for (d, s) in picks:
                sg[(d, s)] = single_step(sg[(d, s)], d, s, edges, fw, fv)
                assert np.array_equal(b.state[d * 8 + s - 1], sg[(d, s)]), ("FBatch differs", edges, fw, d, s)
        n += len(picks)
    for edges in ("mixed", "torus"):
        seed = (rng.random((18, 23)) < 0.6).astype(np.uint8)
        a, b = C.Batch64(seed, edges), FBatch(seed, edges)
        for _ in range(25):
            a.step()
            b.step()
        assert np.array_equal(a.state, b.state), ("FBatch vs Batch64", edges)
        n += 64
    return {"configs": n, "ok": True}


# ---- seeds ---------------------------------------------------------------------------------------


def base_lines(n: int, dist: int, rng, jitter: bool, force0: bool) -> np.ndarray:
    if not jitter:
        return np.arange(0, n, dist)
    pos, p = [], 0 if force0 else int(rng.integers(0, dist))
    while p < n:
        pos.append(p)
        p += max(2, int(round(dist * 2.0 ** rng.uniform(-0.5, 0.5))))
    return np.array(pos, dtype=np.int64)


def make_seed(kind: str, flags: str, H: int, W: int) -> np.ndarray:
    jitter = kind.startswith("jit")
    dist = int(kind[3:])
    if "sym" in flags:
        rng = np.random.default_rng(1)
        h2, w2 = (H + 1) // 2, (W + 1) // 2
        rows = base_lines(h2, dist, rng, jitter, True)
        cols = base_lines(w2, dist, rng, jitter, True)
        q = np.ones((h2, w2), dtype=np.uint8)
        q[rows, :] = 0
        q[:, cols] = 0
        top = np.concatenate([q, q[:, ::-1][:, : W - w2]], axis=1)
        g = np.concatenate([top, top[::-1][: H - h2]], axis=0)
    elif jitter:
        g = C.jitter_lattice(H, W, dist, 1)
    else:
        g = C.lattice(H, W, dist)
    if "fl" in flags:
        g[0, :] = g[-1, :] = 0
        g[:, 0] = g[:, -1] = 0
    return g


# ---- the border measure --------------------------------------------------------------------------


def display_masks(S: np.ndarray, mode: str):
    """The artwork's colouring of S (64, H, W) as (alive, black, blue) bool stacks; see `colour_classes`."""
    edges, fixw, fixv, _ = MODES[mode]
    g = S.astype(bool)
    left = np.empty_like(g)
    left[..., 1:] = g[..., :-1]
    if edges == "mixed":
        left[..., 0] = False
    else:
        left[..., 0] = {"clamp": g[..., 0], "reflect": g[..., 1], "torus": g[..., -1]}[edges]
    blue = g & left
    if edges == "mixed":
        blue[:, 0, :] = False
        blue[:, :, 0] = False
    black = g & ~blue
    if fixw:
        rm = ring_mask(*g.shape[-2:], fixw)
        blue[:, rm] = False
        black[:, rm] = bool(fixv)
    return g, black, blue


def _line_edge(x: np.ndarray, axis: int) -> np.ndarray:
    d = np.diff(x, axis=axis) != 0
    return d.mean(axis=tuple(a for a in (1, 2) if a != 0))


def _f(g, black, blue, sl_band, sl_line, along):
    """Features of one band (k rings) and of its outermost line: bbw set (band black, band blue, band edge density of
    the colour image, line black, line blue) and bw set (band alive, band edge, line alive)."""
    def sub(a, s):
        return a[(slice(None),) + s]
    gb, bb, ub = sub(g, sl_band), sub(black, sl_band), sub(blue, sl_band)
    gl, bl, ul = sub(g, sl_line), sub(black, sl_line), sub(blue, sl_line)
    cls = bb.astype(np.int8) + 2 * ub.astype(np.int8)
    edge_c = 0.5 * ((cls[:, :, 1:] != cls[:, :, :-1]).mean(axis=(1, 2)) + (cls[:, 1:] != cls[:, :-1]).mean(axis=(1, 2)))
    edge_a = 0.5 * ((gb[:, :, 1:] != gb[:, :, :-1]).mean(axis=(1, 2)) + (gb[:, 1:] != gb[:, :-1]).mean(axis=(1, 2)))
    return np.stack([bb.mean(axis=(1, 2)), ub.mean(axis=(1, 2)), edge_c, bl.mean(axis=(1, 2)), ul.mean(axis=(1, 2)),
                     gb.mean(axis=(1, 2)), edge_a, gl.mean(axis=(1, 2))])


# features 0-4 = the blue/black/white picture, 5-7 = the pure black/white picture
SETS = {"bbw": [0, 1, 2, 3, 4], "bw": [5, 6, 7]}
SYMF = {0: [3, 4], 5: [7]}    # symmetry: the outermost line's shares on the four sides


def border_features(S: np.ndarray, mode: str, k: int = KB):
    """S (64, H, W) -> side features F (4 sides: top bottom left right; 8 feats; 64) and the interior reference
    (mean, sd) per orientation, each (8, 64)."""
    H, W = S.shape[1:]
    g, black, blue = display_masks(S, mode)
    sides = [
        (np.s_[0:k, k:W - k], np.s_[0:1, k:W - k]),
        (np.s_[H - k:H, k:W - k], np.s_[H - 1:H, k:W - k]),
        (np.s_[k:H - k, 0:k], np.s_[k:H - k, 0:1]),
        (np.s_[k:H - k, W - k:W], np.s_[k:H - k, W - 1:W]),
    ]
    F = np.stack([_f(g, black, blue, a, b, 0) for a, b in sides])
    ref = []
    for orient in (0, 1):
        vals = []
        pos = np.linspace(16, (H if orient == 0 else W) - 16 - k, 8).astype(int)
        for p0 in pos:
            if orient == 0:
                vals.append(_f(g, black, blue, np.s_[p0:p0 + k, k:W - k], np.s_[p0 + k // 2:p0 + k // 2 + 1, k:W - k], 0))
            else:
                vals.append(_f(g, black, blue, np.s_[k:H - k, p0:p0 + k], np.s_[k:H - k, p0 + k // 2:p0 + k // 2 + 1], 0))
        v = np.stack(vals)
        ref.append((v.mean(axis=0), np.maximum(v.std(axis=0), FLOOR)))
    return F, ref


def border_scores(F, ref, feats):
    """For a feature subset: visible sides (64,), symmetry distance in spreads (64,), per-side z (4, 64)."""
    z = np.zeros((4, F.shape[2]))
    for s in range(4):
        m, sd = ref[0] if s < 2 else ref[1]
        z[s] = np.max(np.abs(F[s][feats] - m[feats]) / sd[feats], axis=0)
    vis = (z >= ZVIS).sum(axis=0)
    sd_pool = 0.5 * (ref[0][1] + ref[1][1])
    sf = SYMF[feats[0]]    # symmetry compares the outermost line of the four sides (the bands' content depends on where the seed's lines fall)
    sym = np.max(((F.max(axis=0) - F.min(axis=0)) / sd_pool)[sf], axis=0)
    return vis, sym, z


# ---- the audit of one configuration --------------------------------------------------------------


def audit(cfg: dict) -> dict:
    """cfg: mode, seed, H, W, G. Runs all 64 rules; returns per-rule results."""
    mode, kind, H, W, Gn = cfg["mode"], cfg["seed"], cfg["H"], cfg["W"], cfg.get("G", G)
    edges, fixw, fixv, flags = MODES[mode]
    seed = make_seed(kind, flags, H, W)
    b = FBatch(seed, edges, fixw, fixv)
    seed_dead = (b.state[0] == 0)
    seen = [dict() for _ in range(64)]
    cyc = [None] * 64
    c8y, c8x = (H - 8) // 2, (W - 8) // 2
    ys, xs = slice(8, H - 8), slice(8, W - 8)
    dens = np.zeros((Gn + 1, 64))
    act = np.zeros((Gn + 1, 64))
    b8 = np.zeros((Gn + 1, 64))
    nsamp = Gn // STEP + 1
    vis = {n_: np.zeros((nsamp, 64), dtype=np.int8) for n_ in SETS}
    sym = {n_: np.zeros((nsamp, 64)) for n_ in SETS}
    zside = {n_: np.zeros((nsamp, 4, 64)) for n_ in SETS}
    featrep = {}
    ghost = {}
    prev = b.state.copy()
    for k in range(Gn + 1):
        st = b.state
        dens[k] = st.reshape(64, -1).mean(axis=1)
        if k:
            act[k] = (st[:, ys, xs] != prev[:, ys, xs]).reshape(64, -1).mean(axis=1)
            b8[k] = ((st == 1) & (prev == 0))[:, c8y:c8y + 8, c8x:c8x + 8].reshape(64, -1).sum(axis=1)
        if k % STEP == 0:
            F, ref = border_features(st, mode)
            i = k // STEP
            for n_, fs in SETS.items():
                vis[n_][i], sym[n_][i], zside[n_][i] = border_scores(F, ref, fs)
            if k in REPORT:
                featrep[k] = {"F": F, "int": np.stack([ref[0][0], ref[1][0]])}
        if k in (64, 300, 1000):
            inner = st[:, ys, xs] == 0
            mk = seed_dead[ys, xs]
            ghost[k] = 100 * np.abs(inner[:, mk].mean(axis=1) - inner[:, ~mk].mean(axis=1))
        todo = [r for r in range(64) if cyc[r] is None]
        if todo:
            dg = b.digests()
            for r in todo:
                if dg[r] in seen[r]:
                    cyc[r] = (seen[r][dg[r]], k - seen[r][dg[r]])
                else:
                    seen[r][dg[r]] = k
        if k < Gn:
            prev = st.copy()
            b.step()
    late0 = 300
    framed = {n_: (vis[n_] == 4) & (sym[n_] < ZSYM) for n_ in SETS}
    rules = []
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
        active = cls not in ("dies", "freezes", "flood")
        P_ = None if c is None else c[1]
        bm = float(b8[late0:, r].mean())
        keeper = bool(active and (P_ is None or P_ >= 64) and bm >= 1.0)
        pers, fr_frac, rep, fat, fr64, lastun = {}, {}, {}, {}, {}, {}
        for n_ in SETS:
            f = framed[n_][:, r]
            lost = np.flatnonzero(~f[:-1] & ~f[1:])
            pers[n_] = int(lost[0] * STEP) if len(lost) else Gn
            fr_frac[n_] = round(float(f.mean()), 3)
            fr64[n_] = round(float(f[64 // STEP:].mean()), 3)
            nf = np.flatnonzero(~f)
            lastun[n_] = int(nf[-1] * STEP) if len(nf) else -1
            fat[n_] = {str(g): bool(f[g // STEP]) for g in REPORT if g <= Gn}
            rep[n_] = {}
            for g in REPORT:
                if g <= Gn and g in featrep:
                    i = g // STEP
                    rep[n_][str(g)] = {"vis": int(vis[n_][i, r]), "sym": round(float(sym[n_][i, r]), 2),
                                       "z": [round(float(x), 1) for x in zside[n_][i, :, r]]}
        sm = np.convolve(dens[:, r], np.ones(16) / 16, mode="valid")
        late_m = float(dens[2000:, r].mean()) if Gn >= 2000 else float(dens[-500:, r].mean())
        off = np.flatnonzero(np.abs(sm - late_m) > 0.03)
        settle = int(off[-1] + 1) if len(off) else 0
        rules.append({"rule": f"{ARROWS[d_]}{s_}", "dir": d_, "surv": s_, "class": cls, "period": P_,
                      "transient": None if c is None else c[0], "keeper": keeper, "active": active,
                      "density": round(dl, 3), "births8": round(bm, 2),
                      "act_int_late": round(float(act[1000:, r].mean()), 4) if Gn >= 1000 else None,
                      "act_int_300": round(float(act[200:400, r].mean()), 4) if Gn >= 400 else None,
                      "framed_frac": fr_frac, "framed_frac64": fr64, "last_unframed": lastun, "pers": pers["bbw"], "pers_bw": pers["bw"],
                      "framed_at": fat["bbw"], "framed_at_bw": fat["bw"],
                      "settle": settle, "ghost": {str(k_): round(float(v[r]), 1) for k_, v in ghost.items()},
                      "rep": rep["bbw"], "rep_bw": rep["bw"]})
    return {"cfg": cfg, "rules": rules}


def cfg_name(cfg: dict) -> str:
    return f"{cfg['mode']}__{cfg['seed']}__{cfg['H']}x{cfg['W']}"


def run_cfg(cfg: dict) -> str:
    p = OUT / "cache" / (cfg_name(cfg) + ".json")
    if not p.exists():
        t0 = time.time()
        res = audit(cfg)
        p.write_text(json.dumps(res, indent=None, sort_keys=True))
        print(f"  {cfg_name(cfg):40s} {time.time() - t0:6.1f} s  keepers {sum(r['keeper'] for r in res['rules'])}", flush=True)
    return str(p)


def load(cfg: dict) -> dict:
    return json.loads((OUT / "cache" / (cfg_name(cfg) + ".json")).read_text())


def run_many(cfgs: list[dict], workers: int = 2) -> None:
    """Runs the configurations as child processes (the sandbox has no semaphores for multiprocessing)."""
    import subprocess
    (OUT / "cache").mkdir(parents=True, exist_ok=True)
    todo = [c for c in cfgs if not (OUT / "cache" / (cfg_name(c) + ".json")).exists()]
    running: list[subprocess.Popen] = []
    while todo or running:
        while todo and len(running) < workers:
            c = todo.pop(0)
            running.append(subprocess.Popen(["nice", "-n", "15", sys.executable, str(Path(__file__).resolve()), "one", "--cfg", json.dumps(c)]))
        running = [p for p in running if p.poll() is None]
        time.sleep(0.5)


# ---- summaries -----------------------------------------------------------------------------------


def summarise(res: dict, key: str = "bbw") -> dict:
    R = res["rules"]
    kp = [r for r in R if r["keeper"]]
    ac = [r for r in R if r["active"]]
    keeps = [r for r in kp if r["framed_frac64"][key] >= 0.9]
    at0 = [r for r in kp if r["framed_at" if key == "bbw" else "framed_at_bw"]["0"]]
    return {"keepers": len(kp), "active": len(ac), "framed0": len(at0), "keeps": len(keeps),
            "keeps_names": [r["rule"] for r in keeps],
            "act_int": float(np.mean([r["act_int_late"] for r in kp])) if kp else 0.0,
            "ghost": {k_: float(np.mean([r["ghost"][k_] for r in kp])) if kp else 0.0 for k_ in ("64", "300", "1000")},
            "act300": float(np.mean([r["act_int_300"] for r in kp])) if kp else 0.0,
            "classes": {c: sum(1 for r in R if r["class"] == c) for c in ("dies", "freezes", "flood")}}


def stage_audit(H: int, W: int, seeds, modes) -> None:
    run_many([{"mode": m, "seed": s, "H": H, "W": W} for m in modes for s in seeds])


def md_table(header, rows):
    out = ["| " + " | ".join(header) + " |", "|" + "---|" * len(header)]
    for r in rows:
        out.append("| " + " | ".join(str(v) for v in r) + " |")
    return "\n".join(out)


def pool_tables(H: int, W: int, seeds, modes) -> list[str]:
    md = [f"\n### Rule pool and border, {H} x {W}\n",
          "keepers = round 3's definition. framed = a border on all four sides (z >= 4 interior spreads) and alike "
          f"(outermost lines within {ZSYM:g} spreads). 'keeps' = keepers framed in >= 90 % of the samples from gen 64 on "
          "(bbw = blue/black/white picture, bw = pure black/white).\n"]
    for s in seeds:
        rows = []
        for m in modes:
            p = OUT / "cache" / f"{m}__{s}__{H}x{W}.json"
            if not p.exists():
                continue
            res = json.loads(p.read_text())
            sm, sw = summarise(res), summarise(res, "bw")
            rows.append([m, sm["keepers"], sm["active"], sm["framed0"], sm["keeps"], sw["framed0"], sw["keeps"],
                         f"{100 * sm['act300']:.1f} / {100 * sm['act_int']:.1f}",
                         "{:.0f} / {:.0f} / {:.0f}".format(*(sm["ghost"][k_] for k_ in ("64", "300", "1000"))),
                         f"{sm['classes']['freezes']}/{sm['classes']['flood']}/{sm['classes']['dies']}"])
        md.append(f"\n**seed {s}**\n")
        md.append(md_table(["mode", "keepers", "active (any period)", "bbw framed @0", "bbw keeps", "bw framed @0", "bw keeps",
                            "interior activity % (gen 300 / 1000+)", "lattice ghost pp (64 / 300 / 1000)", "freezes/floods/dies"], rows))
    return md


def rule_table(H: int, W: int, mode: str, seed: str) -> list[str]:
    res = load({"mode": mode, "seed": seed, "H": H, "W": W})
    rows = []
    for r in res["rules"]:
        if not r["active"]:
            continue
        rows.append([r["rule"], r["class"], "yes" if r["keeper"] else "no", r["births8"], f"{100 * r['act_int_late']:.1f}",
                     f"{r['framed_frac64']['bbw']:.2f}", "".join("F" if r["framed_at"][str(g)] else "." for g in REPORT),
                     r["rep"]["300"]["vis"], r["rep"]["300"]["sym"], r["settle"], r["ghost"].get("300")])
    return [f"\n**{mode} / {seed} / {H} x {W}** (per active rule; framed-at string = gens {REPORT}; vis/sym at gen 300)\n",
            md_table(["rule", "class", "keeper", "births 8x8", "int. act %", "framed share (64+)", "F at " + ",".join(map(str, REPORT)),
                      "sides visible @300", "sym dist @300", "settle", "ghost @300"], rows)]


# ---- pictures ------------------------------------------------------------------------------------


def colour_classes(state: np.ndarray, mode: str) -> np.ndarray:
    """0 white, 1 black, 2 blue as the artwork. The left neighbour of column 0 is the one the mode uses (clamp:
    itself; reflect: column 1; torus: column W-1); `mixed` is the artwork's own rule (row 0 / column 0 black).
    Fixed rings: alive ring cells are painted black (the artwork's black edge, now on all four sides), dead ring
    cells white."""
    edges, fixw, fixv, _ = MODES[mode]
    g = state.astype(np.uint8)
    if edges == "mixed":
        return C.colours(g)
    left = np.empty_like(g)
    left[:, 1:] = g[:, :-1]
    left[:, 0] = {"clamp": g[:, 0], "reflect": g[:, 1], "torus": g[:, -1]}[edges]
    cls = np.zeros(g.shape, dtype=np.uint8)
    cls[g == 1] = 1
    cls[(g == 1) & (left == 1)] = 2
    if fixw:
        cls[ring_mask(*g.shape, fixw)] = 1 if fixv else 0
    return cls


def run_single(mode: str, kind: str, d: int, s: int, H: int, W: int, gens: list[int]) -> dict:
    edges, fixw, fixv, flags = MODES[mode]
    seed = make_seed(kind, flags, H, W)
    if fixw:
        seed = seed.copy()
        seed[ring_mask(H, W, fixw)] = fixv
    mask = ring_mask(H, W, fixw)
    st = seed.copy()
    out = {}
    for k in range(max(gens) + 1):
        if k in gens:
            out[k] = st.copy()
        if k < max(gens):
            st = C.step(st, d, s, "torus") if False else _step1(st, d, s, edges)
            if fixw:
                st[mask] = fixv
    return out


def _step1(g, d, s, edges):
    H, W = g.shape
    nb = C.neighbours(pad_any(g, edges), H, W)
    sm = nb[0].astype(np.uint8).copy()
    for a in nb[1:]:
        sm += a
    ref = nb[d]
    return np.where(g == 1, (sm >= s) | (ref == 1), ref == 0).astype(np.uint8)


PIC_GENS = [0, 64, 300, 1000, 3000]
CHAR = [(0, 6), (7, 6), (0, 7), (1, 7)]       # filled by choose_pictures() from the audit; defaults = round 3's


def strip(mode, kind, rule, H, W, k, kind_pic):
    d, s = rule
    stt = run_single(mode, kind, d, s, H, W, PIC_GENS)
    tiles = []
    for g in PIC_GENS:
        if kind_pic == "bbw":
            tiles.append(C.rgb_bbw(colour_classes(stt[g], mode)))
        else:
            tiles.append(C.rgb_bw_alive(stt[g]))
    return tiles


def write_strips(mode: str, kind: str, rules: list[tuple[int, int]], H: int, W: int, tag: str) -> list[str]:
    files = []
    for kpic in ("bbw", "bw"):
        for k in (1, 3):
            grid = [strip(mode, kind, r, H, W, k, kpic) for r in rules]
            labels = [f"{ARROWS[d]}{s}" for d, s in rules]
            p = OUT / f"strip_{tag}_{kpic}_{k}x.png"
            P.sheet(p, grid, labels, [f"gen {g}" for g in PIC_GENS], k,
                    f"{mode} / {kind} / {H}x{W} / {kpic} / {k}x")
            files.append(p.name)
    return files


def write_contact(mode: str, kind: str, H: int, W: int, gen: int = 300) -> list[str]:
    res = load({"mode": mode, "seed": kind, "H": H, "W": W})
    act = [(r["dir"], r["surv"]) for r in res["rules"] if r["active"]]
    ncol = 5 if W == H else 3
    tiles = []
    for d, s in act:
        st = run_single(mode, kind, d, s, H, W, [gen])[gen]
        tiles.append(C.rgb_bbw(colour_classes(st, mode)))
    grid = [tiles[i:i + ncol] for i in range(0, len(tiles), ncol)]
    blank = np.full_like(tiles[0], 128)
    grid = [row + [blank] * (ncol - len(row)) for row in grid]
    labs = [" ".join(f"{ARROWS[d]}{s}" for d, s in act[i:i + ncol]) for i in range(0, len(act), ncol)]
    files = []
    for k in (1, 3):
        p = OUT / f"contact_{mode}_{kind}_{H}x{W}_g{gen}_{k}x.png"
        P.sheet(p, grid, [f"r{i + 1}" for i in range(len(grid))], [f"col {i + 1}" for i in range(ncol)], k,
                f"{mode} {kind} {H}x{W} gen {gen}: " + "; ".join(labs))
        files.append(p.name)
    return files


# ---- raw readout near the frame ------------------------------------------------------------------


def audio(mode: str, kind: str, rule: tuple[int, int], dur: float = 6.0) -> list[dict]:
    from proto import r3_audio as A
    from proto import round3 as R3
    from proto.common import SR
    R3.NO_PNG = True
    out = R3.Out(OUT / "audio")
    H = W = 160
    d, s = rule
    warm, gps = 64, 8.0
    n = int(dur * SR)
    states = run_single(mode, kind, d, s, H, W, list(range(warm, warm + int(dur * gps) + 2)))
    alive = np.stack([states[k] for k in sorted(states)]).astype(bool)
    V = A.pm1(alive)
    rows = []
    for name, (x0, y0) in {"interior": (72, 72), "edge_left": (0, 72), "corner": (0, 0)}.items():
        v = A.read_table(V, n, gps, x0, y0, 16, 16, R3.C2, xfade_ms=5.0, mode="tuned")
        r = out.wav(f"r3b_{mode}_{ARROWS[d]}{s}_{name}", v, True, f"{mode} {kind} {ARROWS[d]}{s}, 16x16 at ({x0},{y0}), tuned C2",
                    {"engine": "T", "rule": f"{ARROWS[d]}{s}", "window": [x0, y0, 16, 16]})
        m = r["m"]
        rows.append({"window": name, "xy": [x0, y0], "raw_rms_dbfs": m["raw_rms_dbfs"], "centroid_hz": m["centroid_hz_median"],
                     "pitched": m["pitched_fraction"], "flatness": m["flatness_median"], "crest_db": m["crest_db"],
                     "health": out.wavs[f"r3b_{mode}_{ARROWS[d]}{s}_{name}"]["health_ok"]})
    return rows


# ---- main ----------------------------------------------------------------------------------------


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Round 3b: framed fields audit (see module docstring).")
    ap.add_argument("stages", nargs="*", default=["check", "audit160", "audit_wide", "extra_seeds", "tables"])
    ap.add_argument("--G", type=int, default=G)
    ap.add_argument("--cfg", default=None, help="stage 'one': a configuration as JSON")
    ap.add_argument("--modes", nargs="*", default=None)
    ap.add_argument("--wide-modes", nargs="*", default=None, help="modes for the wide audits (default: those named in WIDE)")
    ap.add_argument("--best", nargs="*", default=None, help="modes for pictures/audio: mode:seed")
    a = ap.parse_args(argv)
    OUT.mkdir(parents=True, exist_ok=True)
    modes = a.modes or list(MODES)
    for st in a.stages:
        t0 = time.time()
        print(f"== {st}", flush=True)
        if st == "one":
            run_cfg(json.loads(a.cfg))
        elif st == "check":
            print(check())
        elif st == "audit160":
            stage_audit(160, 160, SEEDS, modes)
        elif st == "audit_wide":
            for W in (320, 480):
                stage_audit(160, W, ["lat32", "jit27"], a.wide_modes or WIDE)
        elif st == "extra_seeds":
            stage_audit(160, 160, ["jit20", "jit34"], a.wide_modes or WIDE)
        elif st == "tables":
            md = []
            md += pool_tables(160, 160, SEEDS, modes)
            md += pool_tables(160, 160, ["jit20", "jit34"], a.wide_modes or WIDE)
            for W in (320, 480):
                md += pool_tables(160, W, ["lat32", "jit27"], a.wide_modes or WIDE)
            (OUT / "tables.md").write_text("\n".join(md) + "\n")
            print("\n".join(md))
        elif st == "pics":
            rules = [(0, 6), (0, 8), (2, 7), (4, 7)]       # NW6, NW8, NE7, E7
            files = []
            for m in PIC_MODES:
                files += write_strips(m, "jit27", rules, 160, 160, f"{m}_jit27")
                files += write_contact(m, "jit27", 160, 160, 300)
            files += write_strips("fixA2", "jit27", rules, 160, 320, "fixA2_jit27_w320")
            files += write_contact("fixA2", "jit27", 160, 320, 300)
            files += write_strips("wrap", "jit27", rules, 160, 160, "wrap_jit27")
            print("\n".join(files))
        elif st == "audio":
            rows = []
            for r_ in [(0, 6), (2, 7)]:
                rows.append({"rule": f"{ARROWS[r_[0]]}{r_[1]}", "rows": audio("fixA2", "jit27", r_)})
            (OUT / "audio.json").write_text(json.dumps(rows, indent=1))
            print(json.dumps(rows, indent=1))
        elif st == "symmetry":
            md = []
            for m in ("clamp_symfl", "torus_symfl", "refl_symfl"):
                rows = symmetry(m)
                (OUT / f"symmetry_{m}.json").write_text(json.dumps(rows, indent=1))
                keep = {r["rule"] for r in load({"mode": m, "seed": "jit27", "H": 160, "W": 160})["rules"] if r["keeper"]}
                md.append(f"\n**{m} / jit27 (keepers only)**\n")
                md.append(md_table(["rule", "first gen not LR-symmetric", "not UD-symmetric", "not 180-symmetric", "equal share 64", "300", "3000"],
                                   [[r["rule"], r["lr"], r["ud"], r["rot"], r["eq64"], r["eq300"], r["eq3000"]] for r in rows if r["rule"] in keep]))
            (OUT / "symmetry.md").write_text("\n".join(md) + "\n")
            print("\n".join(md))
        elif st == "rules":
            md = []
            for spec in a.best or []:
                m, sd, H, W = (spec.split(":") + ["160", "160"])[:4] if spec.count(":") < 3 else spec.split(":")
                md += rule_table(int(H), int(W), m, sd)
            (OUT / "rules.md").write_text("\n".join(md) + "\n")
            print("\n".join(md))
        print(f"== {st} done in {time.time() - t0:.1f} s", flush=True)
    return 0


PIC_MODES = ["fixA2", "fixA1", "fixD2"]
WIDE = ["wrap", "mixed", "clamp", "clamp_fl", "torus_fl", "fixA1", "fixA2", "fixD1", "fixD2", "clamp_symfl", "torus_symfl"]



def symmetry(mode: str, kind: str = "jit27", H: int = 160, W: int = 160, Gn: int = 3000) -> list[dict]:
    """How long a mirrored (four-fold) start stays symmetric: per rule the first generation at which the field is no
    longer exactly equal to its left-right mirror, up-down mirror, or 180-degree turn, and the share of equal cells at
    gen 64 / 300 / 3000 (the three symmetries averaged)."""
    edges, fixw, fixv, flags = MODES[mode]
    seed = make_seed(kind, flags, H, W)
    b = FBatch(seed, edges, fixw, fixv)
    first = {n: [None] * 64 for n in ("lr", "ud", "rot")}
    share = {}
    for k in range(Gn + 1):
        S = b.state
        eq = {"lr": (S == S[:, :, ::-1]).reshape(64, -1).mean(axis=1), "ud": (S == S[:, ::-1, :]).reshape(64, -1).mean(axis=1),
              "rot": (S == S[:, ::-1, ::-1]).reshape(64, -1).mean(axis=1)}
        for n in eq:
            for r in range(64):
                if first[n][r] is None and eq[n][r] < 1.0:
                    first[n][r] = k
        if k in (64, 300, 3000):
            share[k] = (eq["lr"] + eq["ud"] + eq["rot"]) / 3
        if k < Gn:
            b.step()
    return [{"rule": f"{ARROWS[r // 8]}{r % 8 + 1}", **{n: first[n][r] for n in first}, **{f"eq{k}": round(float(share[k][r]), 3) for k in share}}
            for r in range(64)]


if __name__ == "__main__":
    sys.exit(main())
