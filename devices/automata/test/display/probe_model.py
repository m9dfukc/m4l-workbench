"""The offline model of automaton's display probe (devices/automata/test/display/; docs/display-probe.md).

- `seed_lines(dist, seed)`: the row and column positions of round 3's jittered lattice (r3_ca.jitter_lattice,
  numpy default_rng), which the probe's patch writes into ad_seed.
- `expected(gens, d, s, dist, seed)`: the colour classes (0 white, 1 black, 2 blue) of those generations on
  160 x 160 with round 3b's fixA2 ring, from round3b.run_single + colour_classes (the reference).
- `translit(gens, ...)`: probe_engine.genexpr transliterated statement by statement (scalar loops), to show
  that the GenExpr text computes the reference before anything runs in Max.

    UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/test/display/probe_model.py --self-test
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SCRIPTS = HERE.parent.parent / "scripts"
sys.path.insert(0, str(SCRIPTS))

from proto import r3_ca as C  # noqa: E402
from proto import round3b as R3B  # noqa: E402

N = 160
RW = 2


def seed_lines(dist: int = 27, seed: int = 1) -> tuple[list[int], list[int]]:
    """Rows and columns of r3_ca.jitter_lattice(N, N, dist, seed), drawn in the same order (rows first)."""
    rng = np.random.default_rng(seed)

    def lines(n: int) -> list[int]:
        pos, p = [], int(rng.integers(0, dist))
        while p < n:
            pos.append(p)
            p += max(2, int(round(dist * 2.0 ** rng.uniform(-0.5, 0.5))))
        return pos

    rows = lines(N)
    cols = lines(N)
    g = np.ones((N, N), dtype=np.uint8)
    g[rows, :] = 0
    g[:, cols] = 0
    assert np.array_equal(g, C.jitter_lattice(N, N, dist, seed)), "seed_lines differs from r3_ca.jitter_lattice"
    return rows, cols


def expected(gens: list[int], d: int = 0, s: int = 6, dist: int = 27, seed: int = 1) -> dict[int, np.ndarray]:
    """Colour classes of the given generations (reference: round 3b, fixA2, jit<dist>)."""
    edges, fixw, fixv, _ = R3B.MODES["fixA2"]
    rows, cols = seed_lines(dist, seed)
    g0 = np.ones((N, N), dtype=np.uint8)
    g0[rows, :] = 0
    g0[:, cols] = 0
    g0[R3B.ring_mask(N, N, fixw)] = fixv
    mask = R3B.ring_mask(N, N, fixw)
    st = g0
    out = {}
    for k in range(max(gens) + 1):
        if k in gens:
            out[k] = R3B.colour_classes(st, "fixA2")
        st = R3B._step1(st, d, s, edges)
        st[mask] = fixv
    return out


def expected_lost_seed(gens: list[int], d: int = 0, s: int = 6) -> dict[int, np.ndarray]:
    """What gen~ publishes when its Data field is all zeros at the start (the seed lost, ring included),
    as in r2: the kernel then steps a dead field with a dead ring, while the publish loop still draws the
    ring as class 1 and takes column 2's left neighbour from the (dead) Data. This reproduced r2's five
    dumps with 0 differing cells."""
    mask = R3B.ring_mask(N, N, RW)
    st = np.zeros((N, N), dtype=np.uint8)
    out = {}
    for k in range(max(gens) + 1):
        if k in gens:
            left = np.ones_like(st)
            left[:, 1:] = st[:, :-1]
            c = np.where(st == 1, np.where(left == 1, 2, 1), 0).astype(np.uint8)
            c[mask] = 1
            out[k] = c
        st = R3B._step1(st, d, s, "clamp")
        st[mask] = 0
    return out


def translit(gens: list[int], d: int = 0, s: int = 6, dist: int = 27, seed: int = 1) -> dict[int, np.ndarray]:
    """probe_engine.genexpr in Python: the same loops, reads and writes (slow; a few generations only)."""
    rows, cols = seed_lines(dist, seed)
    rl = [1 if y in rows else 0 for y in range(N)]
    cl = [1 if x in cols else 0 for x in range(N)]
    g = [[0.0] * (N * N), [0.0] * (N * N)]
    NI = N - RW
    for y in range(N):
        for x in range(N):
            ring = x < RW or y < RW or x >= NI or y >= NI
            v = 1 if ring else (0 if (rl[y] > 0.5 or cl[x] > 0.5) else 1)
            g[0][y * N + x] = v
            g[1][y * N + x] = v
    cur = 0
    out = {}

    def publish(cur: int) -> np.ndarray:
        c = np.zeros(N * N, dtype=np.uint8)
        for y in range(N):
            left = 1
            for x in range(N):
                v = g[cur][y * N + x]
                ring = x < RW or y < RW or x >= NI or y >= NI
                c[y * N + x] = 1 if ring else ((2 if left > 0.5 else 1) if v > 0.5 else 0)
                left = v
        return c.reshape(N, N)

    for k in range(max(gens) + 1):
        if k in gens:
            out[k] = publish(cur)
        w = 1 - cur
        a = g[cur]
        for y in range(RW, NI):
            oT, oM, oB = (y - 1) * N, y * N, (y + 1) * N
            tl, tc = a[oT + RW - 1], a[oT + RW]
            ml, mc = a[oM + RW - 1], a[oM + RW]
            bl, bc = a[oB + RW - 1], a[oB + RW]
            for x in range(RW, NI):
                tr, mr, br = a[oT + x + 1], a[oM + x + 1], a[oB + x + 1]
                sm = tl + tc + tr + ml + mr + bl + bc + br
                ref = (tl, tc, tr, ml, mr, bl, bc, br)[d]
                nx = (1 if (sm >= s or ref > 0.5) else 0) if mc > 0.5 else (1 if ref < 0.5 else 0)
                g[w][oM + x] = nx
                tl, tc, ml, mc, bl, bc = tc, tr, mc, mr, bc, br
        cur = w
    return out


def translit_spread(gens: list[int], d: int = 0, s: int = 6, kps: int = 3000, period: int = 10,
                    dist: int = 27, seed: int = 1) -> dict[int, np.ndarray]:
    """Spread mode of probe_engine.genexpr, sample by sample: `kps` cells per sample, a tick every
    `period` samples (catch-up at the tick), classes written while preparing. Returns the classes the
    engine publishes for each generation in `gens` (generation 0 from the seed's one-shot publish)."""
    rows, cols = seed_lines(dist, seed)
    NI = N - RW
    CELLS = N * N
    g = [np.zeros(CELLS), np.zeros(CELLS)]
    for y in range(N):
        for x in range(N):
            ring = x < RW or y < RW or x >= NI or y >= NI
            v = 1 if ring else (0 if (y in rows or x in cols) else 1)
            g[0][y * N + x] = g[1][y * N + x] = v
    out = {0: translit([0], d, s, dist, seed)[0]} if 0 in gens else {}
    cur, gcount, pos, lft = 0, 0, 0, 1
    pub = np.zeros(CELLS, dtype=np.uint8)
    n = 0
    while gcount < max(gens):
        n += 1
        tick = n % period == 0
        w = 1 - cur
        pend = CELLS if tick else min(pos + kps, CELLS)
        a = g[cur]
        for i in range(pos, pend):
            y, x = divmod(i, N)
            if x < RW or y < RW or x >= NI or y >= NI:
                nx, cls = 1, 1
            else:
                nb = [a[(y + dy) * N + x + dx] for dy, dx in ((-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1))]
                mc = a[y * N + x]
                nx = (1 if (sum(nb) >= s or nb[d] > 0.5) else 0) if mc > 0.5 else (1 if nb[d] < 0.5 else 0)
                g[w][i] = nx
                cls = (2 if lft > 0.5 else 1) if nx > 0.5 else 0
            pub[i] = cls
            lft = nx
        pos = pend
        if tick:
            cur, gcount, pos, lft = w, gcount + 1, 0, 1
            if gcount in gens:
                out[gcount] = pub.reshape(N, N).copy()
    return out


def engine_flow(maxgen: int = 3, reseed_at: int | None = None, sr: float = 44100.0, frate: float = 1000.0,
                d: int = 0, s: int = 6) -> dict:
    """probe_engine.genexpr's per-sample control flow (r5) in Python: the clock at `sr`, the seed on the
    first sample and (optionally) again on sample `reseed_at` (a request message), one-shot steps (the
    step by the numpy model, proven equal to the GenExpr loops by translit), the publish, and the
    report-only sentinel. Returns the classes published per generation (after the last seed), the
    samples, the seeds and the sentinel count."""
    mask = R3B.ring_mask(N, N, RW)
    rows, cols = seed_lines()
    target = np.ones((N, N), dtype=np.uint8)
    target[rows, :] = 0
    target[:, cols] = 0
    target[mask] = 1
    g = [np.zeros((N, N), dtype=np.uint8), np.zeros((N, N), dtype=np.uint8)]
    started, gph, cur, gcount, nlost, nseed = 0, 0.0, 0, 0, 0, 0
    pub = {}
    n = 0
    while n < 1_000_000:
        n += 1
        nlost += int(g[cur][0, 0] < 1)
        seed = (not started) or (reseed_at is not None and n == reseed_at)
        gnew = gph + started * frate / sr
        ctick = gnew >= 1
        gph = gnew - np.floor(gnew)
        tick = ctick and not seed and gcount < maxgen
        if seed:
            nseed += 1
            cur, gcount, gph = 0, 0, 0.0
            g[0][:] = target
            g[1][:] = target
            pub = {}
        if tick:
            w = 1 - cur
            nxt = R3B._step1(g[cur], d, s, "clamp")
            nxt[mask] = 1
            g[w][:] = nxt
            cur, gcount = w, gcount + 1
        if seed or tick:
            pub[gcount] = R3B.colour_classes(g[cur], "fixA2")
        started = 1
        if gcount >= maxgen and (reseed_at is None or n > reseed_at):
            break
    return {"pub": pub, "samples": n, "nlost": nlost, "seeds": nseed, "gcount": gcount}


def js_test(gens: tuple[int, ...] = (0, 1, 2, 64, 1000, 1239), rules=((0, 6), (2, 7))) -> None:
    """The JS kernel of ad_probe.js (which fills the display buffer in Max) against the model, via Node."""
    import json
    import subprocess
    rows, cols = seed_lines()
    for d, s in rules:
        r = subprocess.run(["node", str(HERE / "test_js_kernel.mjs"), ",".join(map(str, rows)), ",".join(map(str, cols)),
                            str(d), str(s), *map(str, gens)], capture_output=True, text=True, check=True)
        js = json.loads(r.stdout)
        ref = expected(list(gens), d, s)
        for g in gens:
            got = np.array([int(ch) for ch in js[str(g)]], dtype=np.uint8).reshape(N, N)
            assert np.array_equal(got, ref[g]), ("JS kernel differs", d, s, g, int((got != ref[g]).sum()))
        print(f"rule {R3B.ARROWS[d]}{s}: ad_probe.js kernel (Node) == round3b fixA2 for generations {list(gens)}")


def runs(cls: np.ndarray) -> int:
    """Horizontal runs of blue and of black cells (what candidate (a) draws per frame)."""
    n = 0
    for k in (1, 2):
        m = cls == k
        n += int((m[:, 0]).sum() + (m[:, 1:] & ~m[:, :-1]).sum())
    return n


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--self-test", action="store_true", help="transliteration vs reference, 6 generations x 3 rules")
    ap.add_argument("--runs", action="store_true", help="print the run count of the replayed generations")
    a = ap.parse_args(argv)
    if a.self_test:
        gens = [0, 1, 2, 3, 4, 5]
        for d, s in ((0, 6), (2, 7), (6, 8)):
            ref, tr = expected(gens, d, s), translit(gens, d, s)
            for k in gens:
                assert np.array_equal(ref[k], tr[k]), ("differs", d, s, k)
            print(f"rule {R3B.ARROWS[d]}{s}: transliteration == round3b fixA2 for generations {gens}")
        sg = [0, 1, 2, 3]
        ref, sp = expected(sg, 2, 7), translit_spread(sg, 2, 7, kps=3000, period=6)
        for k in sg:
            assert np.array_equal(ref[k], sp[k]), ("spread differs", k)
        print(f"rule NE7: spread-mode transliteration (3000 cells/sample, tick every 6 samples: the tick finishes 7600 cells) == round3b for {sg}")
        js_test()
        ref = expected([0, 1, 2, 3])
        for reseed_at in (None, 100):
            f = engine_flow(3, reseed_at)
            # the sentinel runs before the seed in each sample, so it counts sample 1 (the field is still empty)
            assert f["nlost"] == 1 and f["gcount"] == 3, ("engine flow stalled", reseed_at, f["nlost"], f["gcount"])
            for k in range(4):
                assert np.array_equal(f["pub"][k], ref[k]), ("engine flow differs", reseed_at, k)
            print(f"engine flow ({'seed on sample 1' if reseed_at is None else 'seed on sample 1 and a request on sample 100'}): "
                  f"generations 0..3 published as the model, {f['seeds']} seed(s), {f['samples']} samples at 44.1 kHz, sentinel count 1 (sample 1, before the seed)")
        print("self-test OK")
    if a.runs:
        e = expected(list(range(60, 300)))
        r = np.array([runs(e[k]) for k in sorted(e)])
        print(f"runs per frame, generations 60..299 (NW6): min {r.min()} mean {r.mean():.0f} max {r.max()}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
