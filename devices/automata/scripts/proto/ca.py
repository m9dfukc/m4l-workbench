"""Cellular-automaton cores for the automaton offline prototypes.

All cores are numpy, one whole-grid synchronous update per `step()`. They share a small
interface so that every engine can run on any of them:

    ca.state      uint8 array (rows, cols), the raw state (0/1 or 0..n-1)
    ca.step()     one generation
    ca.alive()    bool array: the "on" cells (births/deaths are computed from it)
    ca.level()    float array in [-1, 1]: the value a raw readout plays
    ca.key()      bytes, for cycle detection

`run(ca, n)` returns the stack of n+1 states and the first repeat (transient, period).

The user's rule (`UserRuleCA`) is a port of devices/automata/scripts/ca_stats.mjs
(`makeCA`, `setRule`, `populate`, `step`), itself checked bit-exact against the original
Processing sketch. `ca_check.py` checks this port bit-for-bit against that script.
"""

from __future__ import annotations

import numpy as np

# reference directions, as in ca_stats.mjs: tl t tr l r bl b br
DIR_ROW = [0, 0, 0, 1, 1, 2, 2, 2]
DIR_COL = [0, 1, 2, 0, 2, 0, 1, 2]
ARROWS = ["NW", "N", "NE", "W", "E", "SW", "S", "SE"]


class CA:
    kind = "base"
    nstates = 2

    def alive(self) -> np.ndarray:
        return self.state == 1

    def level(self) -> np.ndarray:
        return np.where(self.alive(), 1.0, -1.0)

    def key(self) -> bytes:
        return self.state.tobytes()

    def label(self) -> str:
        return self.kind


class UserRuleCA(CA):
    """The user's rule ("CA experiment 10"), source-analysis.md §1.2:

        next = cur ? (sum >= survival || ref) : !ref

    sum = Moore 8-neighbour sum, ref = the neighbour in direction `ref_dir` (0..7 = NW N NE W E SW S SE),
    mixed edges: left/top clamp (the edge cell uses itself), right/bottom wrap to index 0.
    Seed: a lattice of dead lines every `dist` cells on live ground (`stripes`: horizontal lines only).
    """

    kind = "user"

    def __init__(self, cols: int, rows: int, dist: int, ref_dir: int = 0, survival: int = 6, stripes: bool = False):
        self.cols, self.rows = cols, rows
        self.ref_dir, self.survival, self.dist, self.stripes = ref_dir, survival, dist, stripes
        j = np.arange(cols)
        i = np.arange(rows)
        self.colL = np.where(j > 0, j - 1, j)
        self.colR = np.where(j < cols - 1, j + 1, 0)
        self.rowT = np.where(i > 0, i - 1, i)
        self.rowB = np.where(i < rows - 1, i + 1, 0)
        self.set_rule(ref_dir, survival)
        self.state = self.populate(dist, stripes)

    def set_rule(self, ref_dir: int, survival: int) -> None:
        self.ref_dir, self.survival = ref_dir, survival
        rk, ck = DIR_ROW[ref_dir], DIR_COL[ref_dir]
        self.refRow = self.rowT if rk == 0 else self.rowB if rk == 2 else np.arange(self.rows)
        self.refCol = self.colL if ck == 0 else self.colR if ck == 2 else np.arange(self.cols)

    def populate(self, dist: int, stripes: bool) -> np.ndarray:
        i = np.arange(self.rows)[:, None]
        j = np.arange(self.cols)[None, :]
        iline = (i % dist) == 0
        if stripes:
            dead = iline | (j == 0)
        else:
            dead = ((j % dist) == 0) | iline
        return np.where(dead, 0, 1).astype(np.uint8)

    def step(self) -> None:
        g = self.state
        T, B, L, R = self.rowT, self.rowB, self.colL, self.colR
        gT, gB = g[T], g[B]
        s = (g[:, L].astype(np.int16) + g[:, R] + gT + gB + gT[:, L] + gT[:, R] + gB[:, L] + gB[:, R])
        ref = g[self.refRow][:, self.refCol]
        nx = np.where(g == 1, (s >= self.survival) | (ref == 1), ref == 0)
        self.state = nx.astype(np.uint8)

    def colours(self) -> np.ndarray:
        """0 white (dead), 1 black (frontier), 2 blue (stable): alive with the left neighbour alive
        (not in row 0 / column 0), as `colours()` in ca_stats.mjs."""
        g = self.state
        out = np.zeros_like(g)
        left = np.zeros_like(g)
        left[:, 1:] = g[:, :-1]
        blue = (g == 1) & (left == 1)
        blue[0, :] = False
        blue[:, 0] = False
        out[(g == 1)] = 1
        out[blue] = 2
        return out

    def label(self) -> str:
        return f"user {ARROWS[self.ref_dir]}{self.survival} dist {self.dist}"


def _moore_sum_torus(a: np.ndarray) -> np.ndarray:
    a = a.astype(np.int16)
    s = np.zeros_like(a)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy or dx:
                s += np.roll(np.roll(a, dy, 0), dx, 1)
    return s


class LifeCA(CA):
    """Conway's Life B3/S23 on a torus, random soup of density `p`."""

    kind = "life"

    def __init__(self, cols: int, rows: int, seed: int = 1, p: float = 0.35):
        rng = np.random.default_rng(seed)
        self.state = (rng.random((rows, cols)) < p).astype(np.uint8)

    def step(self) -> None:
        g = self.state
        s = _moore_sum_torus(g)
        self.state = (((g == 1) & ((s == 2) | (s == 3))) | ((g == 0) & (s == 3))).astype(np.uint8)


class BriansBrainCA(CA):
    """Brian's Brain B2/S/C3 on a torus: 0 off, 1 on, 2 dying. off -> on with exactly 2 'on'
    neighbours; on -> dying; dying -> off. (prior-art note §4)"""

    kind = "brian"
    nstates = 3

    def __init__(self, cols: int, rows: int, seed: int = 1, p: float = 0.2):
        rng = np.random.default_rng(seed)
        self.state = (rng.random((rows, cols)) < p).astype(np.uint8)

    def step(self) -> None:
        g = self.state
        s = _moore_sum_torus(g == 1)
        nx = np.zeros_like(g)
        nx[(g == 0) & (s == 2)] = 1
        nx[g == 1] = 2
        self.state = nx

    def level(self) -> np.ndarray:
        return np.choose(self.state, [-1.0, 1.0, 0.0])


class CyclicCA(CA):
    """Cyclic CA (Griffeath; Dewdney's 'demons'): n states, a cell advances to (s+1) mod n when at
    least `threshold` Moore neighbours already hold (s+1) mod n. Torus, random seed. Periodic with
    period n once the demons own the grid (prior-art note §4)."""

    kind = "cyclic"

    def __init__(self, cols: int, rows: int, n: int = 8, threshold: int = 1, seed: int = 1):
        rng = np.random.default_rng(seed)
        self.nstates, self.threshold = n, threshold
        self.state = rng.integers(0, n, size=(rows, cols)).astype(np.uint8)

    def step(self) -> None:
        g = self.state
        succ = ((g.astype(np.int16) + 1) % self.nstates).astype(np.uint8)
        cnt = np.zeros(g.shape, dtype=np.int16)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy or dx:
                    cnt += np.roll(np.roll(g, dy, 0), dx, 1) == succ
        self.state = np.where(cnt >= self.threshold, succ, g)

    def alive(self) -> np.ndarray:
        # "on" = the upper half of the cycle; a birth = crossing into it
        return self.state >= (self.nstates // 2)

    def level(self) -> np.ndarray:
        return 2.0 * self.state / (self.nstates - 1) - 1.0

    def label(self) -> str:
        return f"cyclic n{self.nstates} t{self.threshold}"


class GreenbergHastingsCA(CA):
    """Greenberg-Hastings excitable medium: 0 resting, 1 excited, 2..1+R refractory.
    resting -> excited with >= `k` excited von Neumann (or Moore) neighbours; excited -> 2;
    refractory r -> r+1, last -> resting. Torus, random seed (prior-art note §4)."""

    kind = "gh"

    def __init__(self, cols: int, rows: int, refractory: int = 1, k: int = 1, moore: bool = False,
                 seed: int = 1, p_excited: float = 0.1, p_refr: float = 0.1):
        rng = np.random.default_rng(seed)
        self.nstates = 2 + refractory
        self.k, self.moore = k, moore
        r = rng.random((rows, cols))
        st = np.zeros((rows, cols), dtype=np.uint8)
        st[r < p_excited] = 1
        st[(r >= p_excited) & (r < p_excited + p_refr)] = 2
        self.state = st

    def step(self) -> None:
        g = self.state
        ex = (g == 1).astype(np.int16)
        if self.moore:
            s = _moore_sum_torus(ex)
        else:
            s = np.roll(ex, 1, 0) + np.roll(ex, -1, 0) + np.roll(ex, 1, 1) + np.roll(ex, -1, 1)
        nx = np.where(g == 0, np.where(s >= self.k, 1, 0), g + 1)
        nx[nx >= self.nstates] = 0
        self.state = nx.astype(np.uint8)

    def level(self) -> np.ndarray:
        # excited +1, resting -1, refractory in between
        return np.where(self.state == 0, -1.0, np.where(self.state == 1, 1.0, 0.0))

    def label(self) -> str:
        return f"GH R{self.nstates - 2} k{self.k}{' moore' if self.moore else ''}"


def make_ca(spec: dict, cols: int, rows: int) -> CA:
    """Build a CA from a small spec dict: {"rule": "user", "dir": 0, "surv": 6, "dist": 5} etc."""
    r = spec.get("rule", "user")
    if r == "user":
        dist = spec.get("dist") or max(2, round(min(cols, rows) / 6))
        return UserRuleCA(cols, rows, dist, spec.get("dir", 0), spec.get("surv", 6), spec.get("stripes", False))
    if r == "life":
        return LifeCA(cols, rows, spec.get("seed", 1), spec.get("p", 0.35))
    if r == "brian":
        return BriansBrainCA(cols, rows, spec.get("seed", 1), spec.get("p", 0.2))
    if r == "cyclic":
        return CyclicCA(cols, rows, spec.get("n", 8), spec.get("t", 1), spec.get("seed", 1))
    if r == "gh":
        return GreenbergHastingsCA(cols, rows, spec.get("refr", 1), spec.get("k", 1), spec.get("moore", False),
                                   spec.get("seed", 1))
    raise ValueError(f"unknown rule {r}")


def run(ca: CA, ngen: int) -> tuple[np.ndarray, np.ndarray, dict]:
    """Run ngen generations. Returns (states[ngen+1], levels[ngen+1] float32, cycle) where cycle =
    {"start": first generation of the loop, "period": p} or None. Once a whole-grid state repeats,
    the rest is filled from the loop (exact, the CA is deterministic)."""
    shape = ca.state.shape
    states = np.empty((ngen + 1, *shape), dtype=np.uint8)
    levels = np.empty((ngen + 1, *shape), dtype=np.float32)
    seen: dict[bytes, int] = {}
    cycle = None
    g = 0
    while g <= ngen:
        states[g] = ca.state
        levels[g] = ca.level()
        k = ca.key()
        if k in seen:
            s = seen[k]
            cycle = {"start": s, "period": g - s}
            for t in range(g + 1, ngen + 1):
                src = s + (t - s) % cycle["period"]
                states[t] = states[src]
                levels[t] = levels[src]
            break
        seen[k] = g
        if g == ngen:
            break
        ca.step()
        g += 1
    return states, levels, cycle


def alive_of(ca_kind: str, states: np.ndarray, nstates: int) -> np.ndarray:
    """The 'on' view of a state stack, matching CA.alive()."""
    if ca_kind == "cyclic":
        return states >= (nstates // 2)
    return states == 1


def colour_image(ca: CA, state: np.ndarray) -> np.ndarray:
    """RGB image (rows, cols, 3) for a snapshot. User rule: white dead, black frontier, pure blue
    stable (source-analysis.md §1.6). Other rules: a grey/colour scale per state."""
    if isinstance(ca, UserRuleCA):
        tmp = UserRuleCA.__new__(UserRuleCA)
        tmp.state = state
        c = UserRuleCA.colours(tmp)
        pal = np.array([[1, 1, 1], [0, 0, 0], [0, 0, 1]], dtype=float)
        return pal[c]
    n = max(2, getattr(ca, "nstates", 2))
    if ca.kind == "brian":
        pal = np.array([[1, 1, 1], [0, 0, 1], [0.6, 0.6, 1.0]])
        return pal[state]
    if ca.kind == "gh":
        v = np.where(state == 0, 1.0, np.where(state == 1, 0.0, 0.6))
        return np.stack([v, v, np.where(state == 1, 1.0, v)], -1)
    if ca.kind == "cyclic":
        v = state / (n - 1)
        return np.stack([v, v * 0.7, 1 - v * 0.5], -1)
    v = 1.0 - state.astype(float)
    return np.stack([v, v, v], -1)
