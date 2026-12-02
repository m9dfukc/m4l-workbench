"""Round-2 CA cores: the user's rule with per-cell survival (4 x 4 Bayer dither), two edge modes, and
a batch core that steps many rules at once (the keeper audit).

    next = cur ? (sum >= survival(x, y) || ref) : !ref

Edges "mixed" = the original (left/top clamp: the edge cell stands in for its missing neighbour;
right/bottom wrap to index 0), exactly as ca.UserRuleCA. Edges "torus" = wrap on all four sides.

Continuous Survival (concepts.md §2.2, R3c): cell (x, y) uses floor(s) + (bayer4(x, y) / 16 < frac(s)),
bayer4 = the standard 4 x 4 ordered-dither matrix with entries 0..15. The resolution is 1/16 of a
survival step; s = 8.0 is the top (sum >= 9 never holds).

With integer survival and mixed edges `UserCA2` is the same automaton as `ca.UserRuleCA`
(round2.py checks this bit for bit before anything else runs).
"""

from __future__ import annotations

import hashlib

import numpy as np

from .ca import ARROWS, DIR_COL, DIR_ROW, UserRuleCA

BAYER4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], dtype=np.int16)


def survival_field(s: float, rows: int, cols: int) -> np.ndarray:
    """Per-cell integer survival for a continuous value s in [1, 8] (Bayer 4 x 4 dither)."""
    s = float(np.clip(s, 1.0, 8.0))
    fl = int(np.floor(s))
    fr = s - fl
    b = BAYER4[np.arange(rows)[:, None] % 4, np.arange(cols)[None, :] % 4]
    return (fl + (b / 16.0 < fr)).astype(np.int16)


def edge_index(n: int, edges: str):
    j = np.arange(n)
    if edges == "torus":
        return (j - 1) % n, (j + 1) % n
    if edges == "mixed":
        return np.where(j > 0, j - 1, j), np.where(j < n - 1, j + 1, 0)
    raise ValueError(edges)


def lattice_seed(rows: int, cols: int, dist: int, stripes: bool = False) -> np.ndarray:
    i = np.arange(rows)[:, None]
    j = np.arange(cols)[None, :]
    iline = (i % dist) == 0
    dead = (iline | (j == 0)) if stripes else (((j % dist) == 0) | iline)
    return np.where(dead, 0, 1).astype(np.uint8)


def default_dist(n: int) -> int:
    """Seed spacing as round 1 (and ca.make_ca): about N/6."""
    return max(2, round(n / 6))


class UserCA2:
    kind = "user"
    nstates = 2

    def __init__(self, cols: int, rows: int, dist: int | None = None, ref_dir: int = 0, survival: float = 6.0,
                 edges: str = "mixed", seed: np.ndarray | None = None):
        self.cols, self.rows, self.edges = cols, rows, edges
        self.dist = dist or default_dist(min(cols, rows))
        self.colL, self.colR = edge_index(cols, edges)
        self.rowT, self.rowB = edge_index(rows, edges)
        self.set_rule(ref_dir, survival)
        self.state = lattice_seed(rows, cols, self.dist) if seed is None else seed.astype(np.uint8).copy()

    def set_rule(self, ref_dir: int, survival: float) -> None:
        self.ref_dir, self.survival = int(ref_dir), float(survival)
        self.surv = survival_field(survival, self.rows, self.cols)
        rk, ck = DIR_ROW[self.ref_dir], DIR_COL[self.ref_dir]
        self.refRow = self.rowT if rk == 0 else self.rowB if rk == 2 else np.arange(self.rows)
        self.refCol = self.colL if ck == 0 else self.colR if ck == 2 else np.arange(self.cols)

    def step(self) -> None:
        g = self.state
        T, B, L, R = self.rowT, self.rowB, self.colL, self.colR
        gT, gB = g[T], g[B]
        s = (g[:, L].astype(np.int16) + g[:, R] + gT + gB + gT[:, L] + gT[:, R] + gB[:, L] + gB[:, R])
        ref = g[self.refRow][:, self.refCol]
        self.state = np.where(g == 1, (s >= self.surv) | (ref == 1), ref == 0).astype(np.uint8)

    def alive(self) -> np.ndarray:
        return self.state == 1

    def level(self) -> np.ndarray:
        return np.where(self.state == 1, 1.0, -1.0)

    def key(self) -> bytes:
        return self.state.tobytes()

    def label(self) -> str:
        s = f"{self.survival:g}"
        return f"user {ARROWS[self.ref_dir]}{s} dist {self.dist} {self.edges}"


def frontier(alive: np.ndarray) -> np.ndarray:
    """The artwork's black state: alive and not 'stable blue' (blue = alive with the left neighbour
    alive, not in row 0 / column 0; ca.UserRuleCA.colours). Works on (..., rows, cols)."""
    left = np.zeros_like(alive)
    left[..., :, 1:] = alive[..., :, :-1]
    blue = alive & left
    blue[..., 0, :] = False
    blue[..., :, 0] = False
    return alive & ~blue


def colour_rgb(state: np.ndarray) -> np.ndarray:
    tmp = UserRuleCA.__new__(UserRuleCA)
    tmp.state = state
    c = UserRuleCA.colours(tmp)
    pal = np.array([[1, 1, 1], [0, 0, 0], [0, 0, 1]], dtype=float)
    return pal[c]


def run_schedule(ca: UserCA2, ngen: int, schedule=None, perturb=None) -> np.ndarray:
    """Step `ca` ngen times; schedule(k) -> (dir, survival) or None is applied before step k -> k+1;
    perturb(k, state) -> new state or None is applied to generation k before it is stored.
    Returns the alive stack (ngen + 1, rows, cols) as bool."""
    out = np.empty((ngen + 1, ca.rows, ca.cols), dtype=bool)
    last = None
    for k in range(ngen + 1):
        if perturb is not None:
            new = perturb(k, ca.state)
            if new is not None:
                ca.state = new.astype(np.uint8)
        out[k] = ca.state == 1
        if k == ngen:
            break
        if schedule is not None:
            r = schedule(k)
            if r is not None and r != last:
                ca.set_rule(*r)
                last = r
        ca.step()
    return out


class BatchUserCA:
    """R rules of the user's family on one N x N grid, stepped together. dirs, survs: int arrays (R,)."""

    def __init__(self, n: int, dirs, survs, edges: str = "mixed", dist: int | None = None):
        self.n, self.edges = n, edges
        self.dirs = np.asarray(dirs, dtype=np.int64)
        self.survs = np.asarray(survs, dtype=np.int16)[:, None, None]
        self.R = len(self.dirs)
        self.L, self.Rr = edge_index(n, edges)
        self.T, self.B = edge_index(n, edges)
        self.state = np.repeat(lattice_seed(n, n, dist or default_dist(n))[None], self.R, axis=0)

    def step(self) -> None:
        g = self.state
        T, B, L, R = self.T, self.B, self.L, self.Rr
        gT, gB = g[:, T, :], g[:, B, :]
        nb = np.stack([gT[:, :, L], gT, gT[:, :, R], g[:, :, L], g[:, :, R], gB[:, :, L], gB, gB[:, :, R]])
        s = nb.sum(axis=0, dtype=np.int16)
        ref = nb[self.dirs, np.arange(self.R)]
        self.state = np.where(g == 1, (s >= self.survs) | (ref == 1), ref == 0).astype(np.uint8)

    def digests(self) -> list[bytes]:
        return [hashlib.blake2b(np.packbits(self.state[r]).tobytes(), digest_size=16).digest() for r in range(self.R)]
