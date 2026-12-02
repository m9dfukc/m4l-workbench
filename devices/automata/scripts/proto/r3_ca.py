"""Round-3 CA core: the user's rule on large fields (96-288 cells per side), fast enough for 64 rules
at once, with per-cell rule maps (zones), seedings without a visible lattice, a hidden margin, and the
texture statistics round 3 measures.

    next = cur ? (sum >= survival || ref) : !ref

Edges "mixed" = the original (left/top clamp, right/bottom wrap to index 0), "torus" = wrap on all
four sides. The step uses a padded copy of the grid instead of index maps; `check_against_ca2()`
proves it equals round 2's `ca2.UserCA2` bit for bit (round3.py runs it first).

Rendering, as the artwork (source-analysis.md §1.6), always from the state that is shown (the
pre-step grid): white = dead, black = frontier (alive, left neighbour dead, or row 0 / column 0),
pure blue #0000FF = stable (alive, left neighbour alive).
"""

from __future__ import annotations

import hashlib

import numpy as np

from .ca import ARROWS, DIR_COL, DIR_ROW

# ---- the step ------------------------------------------------------------------------------------


def pad(g: np.ndarray, edges: str) -> np.ndarray:
    """g: (..., H, W) uint8 -> (..., H + 2, W + 2) with the edge rule applied."""
    H, W = g.shape[-2:]
    P = np.empty(g.shape[:-2] + (H + 2, W + 2), dtype=np.uint8)
    P[..., 1:-1, 1:-1] = g
    if edges == "mixed":
        P[..., 1:-1, 0] = g[..., :, 0]        # left clamp: the edge cell stands in for itself
        P[..., 1:-1, -1] = g[..., :, 0]       # right wraps to column 0
        P[..., 0, :] = P[..., 1, :]           # top clamp (row 0, with its padded columns)
        P[..., -1, :] = P[..., 1, :]          # bottom wraps to row 0
    elif edges == "torus":
        P[..., 1:-1, 0] = g[..., :, -1]
        P[..., 1:-1, -1] = g[..., :, 0]
        P[..., 0, :] = P[..., -2, :]
        P[..., -1, :] = P[..., 1, :]
    else:
        raise ValueError(edges)
    return P


def neighbours(P: np.ndarray, H: int, W: int) -> list[np.ndarray]:
    """The 8 neighbour views in the order of ca.ARROWS (NW N NE W E SW S SE)."""
    return [P[..., DIR_ROW[d]:DIR_ROW[d] + H, DIR_COL[d]:DIR_COL[d] + W] for d in range(8)]


def step(g: np.ndarray, dirs, survs, edges: str = "mixed") -> np.ndarray:
    """One generation. dirs: int (one rule) or int array (H, W) (zones); survs: int or array (H, W)."""
    H, W = g.shape[-2:]
    nb = neighbours(pad(g, edges), H, W)
    s = nb[0].astype(np.uint8).copy()
    for a in nb[1:]:
        s += a
    if np.isscalar(dirs) or np.ndim(dirs) == 0:
        ref = nb[int(dirs)]
    else:
        ref = np.choose(np.asarray(dirs), nb)
    return np.where(g == 1, (s >= survs) | (ref == 1), ref == 0).astype(np.uint8)


class Field:
    """One field: state (H, W), rule (dir, surv) or zone maps, edges."""

    def __init__(self, state: np.ndarray, dirs=0, survs=6, edges: str = "mixed"):
        self.state = state.astype(np.uint8).copy()
        self.dirs, self.survs, self.edges = dirs, survs, edges

    def step(self) -> None:
        self.state = step(self.state, self.dirs, self.survs, self.edges)

    def run(self, ngen: int, keep=None) -> dict:
        """Step ngen times; returns {k: state copy} for k in `keep` (a set of generation indices)."""
        keep = set(keep or [])
        out = {}
        for k in range(ngen + 1):
            if k in keep:
                out[k] = self.state.copy()
            if k < ngen:
                self.step()
        return out

    def stack(self, ngen: int) -> np.ndarray:
        """States of generations 0..ngen as a bool stack (ngen + 1, H, W)."""
        out = np.empty((ngen + 1,) + self.state.shape, dtype=bool)
        for k in range(ngen + 1):
            out[k] = self.state == 1
            if k < ngen:
                self.step()
        return out


class Batch64:
    """All 64 rules (8 directions x survival 1..8) of the family on one field, stepped together.
    Order: rule r = dir * 8 + (surv - 1)."""

    def __init__(self, seed: np.ndarray, edges: str):
        self.edges = edges
        self.state = np.repeat(seed[None].astype(np.uint8), 64, axis=0)
        self.surv = np.tile(np.arange(1, 9, dtype=np.uint8), 8)[:, None, None]

    def step(self) -> None:
        g = self.state
        H, W = g.shape[-2:]
        nb = neighbours(pad(g, self.edges), H, W)
        s = nb[0].copy()
        for a in nb[1:]:
            s += a
        ref = np.empty_like(g)
        for d in range(8):
            ref[d * 8:(d + 1) * 8] = nb[d][d * 8:(d + 1) * 8]
        self.state = np.where(g == 1, (s >= self.surv) | (ref == 1), ref == 0).astype(np.uint8)

    def digests(self) -> list[bytes]:
        return [hashlib.blake2b(np.packbits(self.state[r]).tobytes(), digest_size=12).digest() for r in range(64)]


def rule_name(d: int, s) -> str:
    return f"{ARROWS[d]}{s:g}" if isinstance(s, float) else f"{ARROWS[d]}{s}"


def check_against_ca2() -> dict:
    """Bit-exact check of `step` against round 2's UserCA2 (itself checked against round 1 and the
    artwork's kernel): 8 directions x survival 1..8 x both edges on 24 x 20 and 33 x 33, 40 generations;
    the batch core on 40 x 40, mixed and torus."""
    from .ca2 import UserCA2
    n = 0
    for (H, W) in ((20, 24), (33, 33)):
        for edges in ("mixed", "torus"):
            for d in range(8):
                for s in range(1, 9):
                    a = UserCA2(W, H, 5, d, float(s), edges)
                    g = a.state.copy()
                    for _ in range(40):
                        a.step()
                        g = step(g, d, s, edges)
                        assert np.array_equal(a.state, g), ("r3_ca differs from ca2", H, W, edges, d, s)
                    n += 1
    for edges in ("mixed", "torus"):
        from .ca2 import lattice_seed
        seed = lattice_seed(40, 40, 7)
        b = Batch64(seed, edges)
        singles = [seed.copy() for _ in range(64)]
        for _ in range(30):
            b.step()
            for r in range(64):
                singles[r] = step(singles[r], r // 8, r % 8 + 1, edges)
        for r in range(64):
            assert np.array_equal(b.state[r], singles[r]), ("Batch64 differs", edges, r)
        n += 64
    return {"configs": n, "ok": True}


# ---- seedings ------------------------------------------------------------------------------------


def lattice(H: int, W: int, dist: int, phase: tuple[int, int] = (0, 0)) -> np.ndarray:
    """The artwork's seed: dead lines every `dist` cells on live ground; phase shifts the lines."""
    i = (np.arange(H)[:, None] - phase[0]) % dist == 0
    j = (np.arange(W)[None, :] - phase[1]) % dist == 0
    return np.where(i | j, 0, 1).astype(np.uint8)


def single_line(H: int, W: int) -> np.ndarray:
    """One dead horizontal line through the middle row, live ground."""
    g = np.ones((H, W), dtype=np.uint8)
    g[H // 2, :] = 0
    return g


def random_dots(H: int, W: int, p: float = 0.02, seed: int = 1) -> np.ndarray:
    """Dead cells scattered at density p on live ground (no lines anywhere)."""
    rng = np.random.default_rng(seed)
    return np.where(rng.random((H, W)) < p, 0, 1).astype(np.uint8)


def jitter_lattice(H: int, W: int, dist: int, seed: int = 1, spread: float = 0.5) -> np.ndarray:
    """Dead lines with gaps drawn log-uniformly in dist x 2^[-spread, +spread] (as the artwork's
    poc-varied-reseed-spacing branch does per patch), random phase."""
    rng = np.random.default_rng(seed)

    def lines(n):
        pos = []
        p = int(rng.integers(0, dist))
        while p < n:
            pos.append(p)
            p += max(2, int(round(dist * 2.0 ** rng.uniform(-spread, spread))))
        return np.array(pos, dtype=np.int64)

    g = np.ones((H, W), dtype=np.uint8)
    g[lines(H), :] = 0
    g[:, lines(W)] = 0
    return g


def margin_only(H: int, W: int, M: int, dist: int) -> np.ndarray:
    """The lattice only in the hidden margin (M cells wide on each side); the shown part starts all
    alive (a flood, the rule's fixed point) and gets its structure from the margin."""
    g = lattice(H, W, dist)
    g[M:H - M, M:W - M] = 1
    return g


# ---- colour and pictures -------------------------------------------------------------------------

BLUE = np.array([0, 0, 255], dtype=np.uint8)
WHITE = np.array([255, 255, 255], dtype=np.uint8)
BLACK = np.array([0, 0, 0], dtype=np.uint8)


def colours(state: np.ndarray, rows0_black: bool = True) -> np.ndarray:
    """0 white (dead), 1 black (frontier), 2 blue (stable), as the artwork. rows0_black: row 0 and
    column 0 count as frontier (the artwork's rule for its own edges); for a view cut out of a larger
    field this is False and the left neighbour must be given by the caller (see `colours_view`)."""
    g = state.astype(np.uint8)
    left = np.zeros_like(g)
    left[:, 1:] = g[:, :-1]
    blue = (g == 1) & (left == 1)
    if rows0_black:
        blue[0, :] = False
        blue[:, 0] = False
    out = np.zeros(g.shape, dtype=np.uint8)
    out[g == 1] = 1
    out[blue] = 2
    return out


def colours_view(full: np.ndarray, M: int, N: int) -> np.ndarray:
    """Colour classes of the N x N view at offset M of a larger field: the view's column 0 takes its
    left neighbour from the hidden margin, so the view has no black edge of its own. With M = 0 the
    artwork's own rule applies (row 0 and column 0 black)."""
    if M == 0:
        return colours(full[:N, :N])
    g = full[M - 1:M + N, M - 1:M + N].astype(np.uint8)
    c = colours(g, rows0_black=False)
    return c[1:, 1:]


def rgb_bbw(cls: np.ndarray) -> np.ndarray:
    pal = np.stack([WHITE, BLACK, BLUE])
    return pal[cls]


def rgb_bw_alive(state: np.ndarray) -> np.ndarray:
    """Pure black/white: alive black, dead white."""
    v = np.where(state == 1, 0, 255).astype(np.uint8)
    return np.stack([v, v, v], -1)


def rgb_bw_frontier(cls: np.ndarray) -> np.ndarray:
    """Pure black/white, 'frontier only': the artwork's black state black, everything else white."""
    v = np.where(cls == 1, 0, 255).astype(np.uint8)
    return np.stack([v, v, v], -1)


# ---- texture statistics --------------------------------------------------------------------------


def straight_runs(dead: np.ndarray, L: int) -> np.ndarray:
    """Cells that lie in a horizontal or vertical run of >= L dead cells (the artwork's white rails)."""
    out = np.zeros(dead.shape, dtype=bool)
    for axis in (0, 1):
        a = dead if axis == 1 else dead.T
        o = np.zeros(a.shape, dtype=bool)
        for r in range(a.shape[0]):
            row = a[r].astype(np.int8)
            d = np.diff(np.concatenate([[0], row, [0]]))
            st, en = np.flatnonzero(d == 1), np.flatnonzero(d == -1)
            for s_, e_ in zip(st, en):
                if e_ - s_ >= L:
                    o[r, s_:e_] = True
        out |= o if axis == 1 else o.T
    return out


def texture(state: np.ndarray, prev: np.ndarray | None = None, cls: np.ndarray | None = None,
            rails: bool = True) -> dict:
    """Statistics of one shown picture: alive density; white/black/blue shares; edge density (share
    of horizontally and vertically adjacent cell pairs that differ) and its anisotropy |h - v|/(h + v)
    (the artwork author's measures, CONTEXT.md:154-164, re-defined here on cells); activity (share of
    cells that changed since `prev`); rail share (cells in straight dead runs >= 16)."""
    g = state.astype(np.int8)
    c = colours(state) if cls is None else cls
    h = float(np.mean(g[:, 1:] != g[:, :-1]))
    v = float(np.mean(g[1:] != g[:-1]))
    out = {"density": float(g.mean()), "white": float(np.mean(c == 0)), "black": float(np.mean(c == 1)),
           "blue": float(np.mean(c == 2)), "edge": (h + v) / 2, "aniso": abs(h - v) / (h + v) if h + v > 0 else 0.0}
    if prev is not None:
        out["activity"] = float(np.mean(state != prev))
    if rails:
        out["rails"] = float(straight_runs(state == 0, 16).mean())
    return out


def lattice_ghost(state: np.ndarray, mask: np.ndarray) -> float:
    """How much the seed lattice still shows: |dead share on the seed's lines - dead share off them|,
    in percentage points (0 = no trace of the lattice)."""
    dead = state == 0
    if mask.all() or not mask.any():
        return 0.0
    return float(100 * abs(dead[mask].mean() - dead[~mask].mean()))
