"""Sample-by-sample Python transliteration of devices/automata/gen/automata_sketch.genexpr.

Same variable names, same statement order, same state discipline as the GenExpr text:

- every History (``*_h``) is read into a plain variable at the top of the sample and written once at
  the end, so a History read inside the sample always gives the previous sample's value (the GenExpr
  text never reads a History after writing it in the same sample);
- Data and Buffer: a ``poke`` is visible to every later ``peek`` of the same sample (statement order;
  assumption S2 in docs/engine-sketch.md); ``peek`` with boundmode "ignore" reads 0 outside the
  table, ``poke`` outside the table does nothing;
- the Buffer ``cagrid`` is float32 in Max; every value poked into it here is 0, 1 or a small integer,
  all exact in float32, so plain Python floats hold the same values;
- GenExpr operators: ``%`` = fmod (sign of the left operand, x % 0 = 0), ``round`` half away from
  zero, ``||``/``&&``/comparisons give 1.0/0.0, ``selector(i, ...)`` 1-based (0 -> 0), ``fixnan``
  turns nan and inf into 0, ``fixdenorm`` flushes subnormals, ``clip(x, lo, hi)``.
- Param values are clamped to their min/max when set, as gen~ does.

Floating point: Python evaluates a*b + c with two roundings; Max's compiler may contract it into a
fused multiply-add. So the float paths (bank, raw interpolation) are expected to match gen~ to about
1e-12, not bit for bit; the CA kernel is integer arithmetic and must match exactly (S1).

Run from the repo root (checks against the proto engines, then renders; ~3-6 min):
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/gen_sketch_ref.py
Options: --only ca|struck|raw|render (several allowed), --quick, --out DIR.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
if str(HERE.parent) not in sys.path:
    sys.path.insert(0, str(HERE.parent))

INF = float("inf")
DBL_MIN = sys.float_info.min
TWOPI = 2.0 * math.pi
HALFPI = math.pi / 2.0

# name: (default, min, max) as declared in the GenExpr text
PARAMS = {
    "size": (1, 0, 2), "dir": (0, 0, 7), "surv": (6, 1, 8), "edges": (0, 0, 1), "spacing": (0, 0, 32),
    "reseed": (0, 0, 1000000),
    "clock": (0, 0, 1), "frate": (8, 0.1, 1000), "gpb": (4, 0.0625, 16), "hold": (0, 0, 1),
    "stepreq": (0, 0, 1000000),
    "winx": (8, 0, 63), "winy": (8, 0, 63), "winw": (8, 1, 64), "winh": (8, 1, 64),
    "root": (45, 12, 96), "tuning": (1, 0, 2), "rowmap": (0, 0, 1), "decay": (1.2, 0.02, 8),
    "tilt": (1, 0, 4), "dens": (0.5, 0, 1), "strum": (0.7, 0, 1), "spread": (0.8, 0, 1),
    "rawmode": (0, 0, 1), "rawnote": (36, 0, 96), "smooth": (0.5, 0, 1), "glide": (3, 0, 50),
    "xmix": (0.5, 0, 1), "gain": (0, -70, 6),
}

HISTORY_INIT = {
    "started_h": 0.0, "gph_h": 0.0, "laststep_h": 0.0, "lastreseed_h": 0.0, "nlast_h": 0.0, "splast_h": -1.0,
    "cur_h": 0.0, "prv_h": 0.0, "gcount_h": 0.0, "ax_h": 0.0, "ay_h": 0.0, "aw_h": 1.0, "ah_h": 1.0,
    "bx_h": 0.0, "by_h": 0.0, "bw_h": 1.0, "bh_h": 1.0, "wxf_h": 1.0, "nextc_h": 0.0, "wpop_h": 0.0,
    "xfc_h": 1000000000.0, "rph_h": 0.0, "rcell_h": 0.0, "dcx_h": 0.0, "dcy_h": 0.0,
    "kroot_h": -1.0, "kdecay_h": -1.0, "ktilt_h": -1.0, "ktun_h": -1.0, "ksr_h": -1.0,
    "mixs_h": 0.5, "gains_h": 1.0,
}


# ---- GenExpr operators ---------------------------------------------------------------------------

def gmod(a: float, b: float) -> float:
    return math.fmod(a, b) if b != 0 else 0.0


def ground(x: float) -> float:
    return float(math.floor(x + 0.5)) if x >= 0 else -float(math.floor(-x + 0.5))


def fixnan(x: float) -> float:
    return 0.0 if (x != x or x == INF or x == -INF) else x


def fixdenorm(x: float) -> float:
    return 0.0 if (x != 0.0 and abs(x) < DBL_MIN) else x


def clip(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else (hi if x > hi else x)


def clamp(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else (hi if x > hi else x)


def selector(i: float, *args: float) -> float:
    k = int(i)
    return args[k - 1] if 1 <= k <= len(args) else 0.0


def b2f(v: bool) -> float:
    return 1.0 if v else 0.0


def cellidx(cj: float, ww: float, wx: float, wy: float, n: float) -> float:
    cy = math.floor(cj / ww)
    cx = cj - cy * ww
    return gmod(wy + cy, n) * 64 + gmod(wx + cx, n)


class GenSketch:
    """One gen~ instance: Params, Buffer cagrid, Data tables, Histories."""

    def __init__(self, sr: float = 48000.0, **params):
        self.sr = float(sr)
        self.p = {k: float(v[0]) for k, v in PARAMS.items()}
        self.set(**params)
        self.cagrid = [[0.0] * 4096 for _ in range(4)]   # Buffer: [channel][frame]
        self.bayer = [0.0] * 16                          # Data bayer(16, 1)
        self.strk = [[0.0] * 64 for _ in range(16)]      # Data strk(64, 16): [mode = channel][column]
        self.exc = [[0.0] * 16 for _ in range(2)]        # Data exc(16, 2): [L/R][mode]
        self.bank = [[0.0] * 16 for _ in range(7)]       # Data bank(16, 7): [xL yL xR yR ca sa on][mode]
        self.h = dict(HISTORY_INIT)

    def set(self, **params):
        for k, v in params.items():
            if k not in PARAMS:
                raise KeyError(k)
            _, lo, hi = PARAMS[k]
            self.p[k] = clamp(float(v), lo, hi)

    def grid(self, ch: int | None = None) -> np.ndarray:
        """The N x N cells of channel ch (default: the newest generation), as uint8."""
        N = int(self.cagrid[3][3])
        ch = int(self.h["cur_h"]) if ch is None else ch
        a = np.array(self.cagrid[ch], dtype=np.float64).reshape(64, 64)[:N, :N]
        return a.astype(np.uint8)

    def run(self, n: int, schedule: dict | None = None, ins=None, snap: bool = False, taps: bool = True):
        """Run n samples. schedule = {sample: {param: value}} (applied before that sample, as a
        message between vectors would be). ins = (in1..in4) arrays or None (zeros). Returns a dict
        with out1..out4 and, with taps, accL, accR, raw (before the DC blocker), tick sample indices
        rpos (the new window's read position in cells) and, with snap, a list of (gcount, grid) per
        published generation."""
        schedule = schedule or {}
        sr = self.sr
        samplerate = sr
        cg = self.cagrid
        bayer, strk, exc, bank = self.bayer, self.strk, self.exc, self.bank
        H = self.h
        P = self.p
        o1 = np.zeros(n)
        o2 = np.zeros(n)
        o3 = np.zeros(n)
        o4 = np.zeros(n)
        tL = np.zeros(n) if taps else None
        tR = np.zeros(n) if taps else None
        tRaw = np.zeros(n) if taps else None
        tPos = np.zeros(n) if taps else None
        ticks: list[int] = []
        snaps: list = []
        zeros = np.zeros(n)
        if ins is None:
            ins = (zeros, zeros, zeros, zeros)
        IN1, IN2, IN3, IN4 = [np.asarray(v, dtype=np.float64) for v in ins]

        def pk(ch, i):
            i = int(i)
            return cg[int(ch)][i] if 0 <= i < 4096 else 0.0

        def pkd(d, i, ch):  # peek on a Data [channel][index], boundmode ignore
            row = d[int(ch)]
            i = int(i)
            return row[i] if 0 <= i < len(row) else 0.0

        def load_params():
            return (P["size"], P["dir"], P["surv"], P["edges"], P["spacing"], P["reseed"], P["clock"], P["frate"],
                    P["gpb"], P["hold"], P["stepreq"], P["winx"], P["winy"], P["winw"], P["winh"], P["root"],
                    P["tuning"], P["rowmap"], P["decay"], P["tilt"], P["dens"], P["strum"], P["spread"],
                    P["rawmode"], P["rawnote"], P["smooth"], P["glide"], P["xmix"], P["gain"])

        (size, dir_, surv, edges, spacing, reseed, clock, frate, gpb, hold, stepreq, winx, winy, winw, winh, root,
         tuning, rowmap, decay, tilt, dens, strum, spread, rawmode, rawnote, smooth, glide, xmix, gain) = load_params()

        for t in range(n):
            if t in schedule:
                self.set(**schedule[t])
                (size, dir_, surv, edges, spacing, reseed, clock, frate, gpb, hold, stepreq, winx, winy, winw, winh,
                 root, tuning, rowmap, decay, tilt, dens, strum, spread, rawmode, rawnote, smooth, glide, xmix,
                 gain) = load_params()
            in1, in2, in3, in4 = IN1[t], IN2[t], IN3[t], IN4[t]

            # ---- read the state; top-level names ----
            started = H["started_h"]
            gph = H["gph_h"]
            cur = H["cur_h"]
            prv = H["prv_h"]
            gcount = H["gcount_h"]
            ax = H["ax_h"]
            ay = H["ay_h"]
            aw = H["aw_h"]
            ah = H["ah_h"]
            bx = H["bx_h"]
            by = H["by_h"]
            bw = H["bw_h"]
            bh = H["bh_h"]
            wxf = H["wxf_h"]
            nextc = H["nextc_h"]
            wpop = H["wpop_h"]
            xfc = H["xfc_h"]
            rph = H["rph_h"]
            rcell = H["rcell_h"]
            NMAX = 64
            N = selector(math.floor(clamp(size, 0, 2)) + 1, 16, 32, 64)
            torus = b2f(edges > 0.5)
            dr = math.floor(clamp(dir_, 0, 7))
            svint = math.floor(surv)
            sfrac = surv - svint
            sp = max(2, ground(N / 6)) if spacing < 1 else math.floor(spacing)
            tick = 0.0
            ctick = 0.0
            gnew = 0.0
            seed = 0.0
            scan = 0.0
            rescan = 0.0
            Lold = 1.0
            L = 1.0
            accL = 0.0
            accR = 0.0

            # ---- 1. clock ----
            spb = in4 if in4 > 1 else samplerate * 0.5
            inc = frate / samplerate if clock < 0.5 else gpb / spb
            if clock > 0.5 and in3 > 0.5:
                pos = ground(in2 - in1) + in1
                gnew = pos * gpb - math.floor(pos * gpb)
                ctick = b2f(started > 0.5 and gnew < gph)
            else:
                gnew = gph + started * inc
                ctick = b2f(gnew >= 1)
                gnew = gnew - math.floor(gnew)
            gph = gnew
            tick = b2f((ctick != 0 and hold < 0.5) or (stepreq != H["laststep_h"]))

            # ---- 2. window ----
            tw = clamp(math.floor(winw), 1, N)
            th = clamp(math.floor(winh), 1, N)
            tx = gmod(math.floor(winx), N)
            ty = gmod(math.floor(winy), N)
            if wxf >= 1 and (tx != ax or ty != ay or tw != aw or th != ah):
                Lold = aw * ah
                bx = ax
                by = ay
                bw = aw
                bh = ah
                ax = tx
                ay = ty
                aw = tw
                ah = th
                wxf = 0.0
                rcell = math.floor(rcell * tw * th / Lold)
                rescan = 1.0

            # ---- 3. init and seed ----
            seed = b2f(started < 0.5 or N != H["nlast_h"] or sp != H["splast_h"] or reseed != H["lastreseed_h"])
            if started < 0.5:
                for k, v in enumerate((0, 0.5, 0.125, 0.625, 0.75, 0.25, 0.875, 0.375,
                                       0.1875, 0.6875, 0.0625, 0.5625, 0.9375, 0.4375, 0.8125, 0.3125)):
                    bayer[k] = v
            if N != H["nlast_h"]:
                ax = tx
                ay = ty
                aw = tw
                ah = th
                bx = tx
                by = ty
                bw = tw
                bh = th
                wxf = 1.0
                rcell = 0.0
            if seed:
                w = 0.0 if started < 0.5 else gmod(cur + 1, 3)
                wch = cg[int(w)]
                Ni = int(N)
                for y in range(Ni):
                    for x in range(Ni):
                        dead = b2f(gmod(x, sp) == 0 or gmod(y, sp) == 0)
                        wch[y * NMAX + x] = 1 - dead
                prv = w if started < 0.5 else cur
                cur = w
                gcount = gmod(gcount + 1, 1048576)
                xfc = 0.0
                scan = b2f(started > 0.5)

            # ---- 4. step ----
            if tick:
                w = gmod(cur + 1, 3)
                rd = cg[int(cur)]
                wr = cg[int(w)]
                Ni = int(N)
                for y in range(Ni):
                    yT = y - 1 if y > 0 else ((N - 1) if torus else 0)
                    yB = y + 1 if y < N - 1 else 0
                    oT = int(yT * NMAX)
                    oM = int(y * NMAX)
                    oB = int(yB * NMAX)
                    t0 = rd[oT]
                    m0 = rd[oM]
                    b0 = rd[oB]
                    xlft = int(N - 1 if torus else 0)
                    tl = rd[oT + xlft]
                    ml = rd[oM + xlft]
                    bl = rd[oB + xlft]
                    tc = t0
                    mc = m0
                    bc = b0
                    yb = (y % 4) * 4
                    for x in range(Ni):
                        if x < N - 1:
                            tr = rd[oT + x + 1]
                            mr = rd[oM + x + 1]
                            br = rd[oB + x + 1]
                        else:
                            tr = t0
                            mr = m0
                            br = b0
                        s = tl + tc + tr + ml + mr + bl + bc + br
                        ref = (tl, tc, tr, ml, mr, bl, bc, br)[dr] if 0 <= dr <= 7 else 0.0
                        sv = svint + b2f(bayer[yb + x % 4] < sfrac)
                        if mc > 0.5:
                            nx = b2f(s >= sv or ref > 0.5)
                        else:
                            nx = b2f(ref < 0.5)
                        wr[oM + x] = nx
                        tl = tc
                        tc = tr
                        ml = mc
                        mc = mr
                        bl = bc
                        bc = br
                prv = cur
                cur = w
                gcount = gmod(gcount + 1, 1048576)
                xfc = 0.0
                scan = 1.0
            if seed or tick:
                cg[3][0] = cur
                cg[3][1] = prv
                cg[3][2] = gcount
                cg[3][3] = N
            if seed or tick or rescan:
                cg[3][4] = ax
                cg[3][5] = ay
                cg[3][6] = aw
                cg[3][7] = ah
            if taps and (seed or tick):
                ticks.append(t)
            if snap and (seed or tick):
                snaps.append((gcount, np.array(cg[int(cur)], dtype=np.float64).reshape(64, 64)[:int(N), :int(N)]
                              .astype(np.uint8)))

            # ---- 5. scan ----
            if scan or rescan:
                L = aw * ah
                norm = 1 / math.sqrt(L)
                for c in range(int(aw)):
                    for m in range(16):
                        strk[m][c] = 0.0
                popc = 0.0
                cp = cg[int(prv)]
                cc_ = cg[int(cur)]
                for j in range(int(L)):
                    ry = math.floor(j / aw)
                    rx = j - ry * aw
                    gy = gmod(ay + ry, N)
                    gx = gmod(ax + rx, N)
                    ci = int(gy * NMAX + gx)
                    a = cp[ci]
                    b = cc_[ci]
                    popc += b
                    born = b > 0.5 and a < 0.5
                    if born:
                        h1 = gmod((ci + 1) * 2654435761.0, 4294967296.0)
                        h2 = gmod((h1 + gmod(gcount, 65536) * 40503 + 12345) * 69069 + 1, 4294967296.0)
                        if h2 / 4294967296.0 < dens:
                            nb = 0.0
                            nb += b2f(gy > 0 and gx > 0) * pk(cur, ci - NMAX - 1)
                            nb += b2f(gy > 0) * pk(cur, ci - NMAX)
                            nb += b2f(gy > 0 and gx < N - 1) * pk(cur, ci - NMAX + 1)
                            nb += b2f(gx > 0) * pk(cur, ci - 1)
                            nb += b2f(gx < N - 1) * pk(cur, ci + 1)
                            nb += b2f(gy < N - 1 and gx > 0) * pk(cur, ci + NMAX - 1)
                            nb += b2f(gy < N - 1) * pk(cur, ci + NMAX)
                            nb += b2f(gy < N - 1 and gx < N - 1) * pk(cur, ci + NMAX + 1)
                            amp = norm * max(nb, 1) / 8
                            if rowmap > 0.5:
                                mode = (ah - 1 - ry) if ah <= 16 else math.floor((ah - 1 - ry) * 16 / ah)
                            else:
                                mode = math.floor((N - 1 - gy) * 16 / N)
                            pp = pkd(strk, rx, mode) + amp
                            strk[int(mode)][int(rx)] = pp
                wpop = popc / L
                nextc = 0.0 if scan else (min(aw, math.ceil(gph * aw / strum)) if strum > 0 else aw)

            # ---- 6. strum ----
            c = nextc
            while c < aw:
                if gph < strum * c / aw:
                    break
                pp = 0.5 + spread * (c / max(1, aw - 1) - 0.5)
                gl = math.cos(pp * HALFPI)
                gr = math.sin(pp * HALFPI)
                ci_ = int(c)
                eL, eR = exc[0], exc[1]
                for m in range(16):
                    amp = strk[m][ci_]
                    el = eL[m] + amp * gl
                    er = eR[m] + amp * gr
                    eL[m] = el
                    eR[m] = er
                nextc = c + 1
                c += 1

            # ---- 7. bank ----
            base = 440 * math.pow(2, (root - 69) / 12)
            recalc = (root != H["kroot_h"] or decay != H["kdecay_h"] or tilt != H["ktilt_h"]
                      or tuning != H["ktun_h"] or samplerate != H["ksr_h"])
            if recalc:
                for m in range(16):
                    oc = math.floor(m / 5)
                    dg = m - oc * 5
                    rat = m + 1.0
                    if tuning > 0.5 and tuning < 1.5:
                        rat = math.pow(2, (oc * 12 + selector(dg + 1, 0, 3, 5, 7, 10)) / 12)
                    if tuning >= 1.5:
                        rat = math.pow((m + 1.5) / 1.50562, 2)
                    fk = base * rat
                    on = b2f(fk < 0.45 * samplerate)
                    tk = decay / (1 + tilt * (rat - 1) * 0.25)
                    rr = math.exp(-6.907755 / (max(tk, 0.001) * samplerate))
                    wk = TWOPI * min(fk, 0.45 * samplerate) / samplerate
                    bank[4][m] = rr * math.cos(wk)
                    bank[5][m] = rr * math.sin(wk)
                    bank[6][m] = on
            bxL, byL, bxR, byR, bca, bsa, bon = bank
            eL, eR = exc[0], exc[1]
            for m in range(16):
                ca = bca[m]
                sa = bsa[m]
                on = bon[m]
                xl = bxL[m]
                yl = byL[m]
                xr = bxR[m]
                yr = byR[m]
                el = eL[m]
                er = eR[m]
                nxl = ca * xl - sa * yl + el
                nyl = sa * xl + ca * yl
                nxr = ca * xr - sa * yr + er
                nyr = sa * xr + ca * yr
                bxL[m] = fixdenorm(nxl)
                byL[m] = fixdenorm(nyl)
                bxR[m] = fixdenorm(nxr)
                byR[m] = fixdenorm(nyr)
                eL[m] = 0.0
                eR[m] = 0.0
                accL += on * nyl
                accR += on * nyr

            # ---- 8. raw ----
            L = aw * ah
            Lold = bw * bh
            finc = 440 * math.pow(2, (rawnote - 69) / 12) / samplerate
            if rawmode > 0.5:
                rcell = rcell + started
                rcell = gmod(rcell, L)
                rph = rcell / L
                rpos = rcell
            else:
                rph = rph + started * finc
                rph = rph - math.floor(rph)
                rpos = rph * L
                rcell = math.floor(rpos)
            if taps:
                tPos[t] = rpos                  # tap only: the new window's read position
            xf = min(xfc / (glide * 0.001 * samplerate), 1) if glide > 0 else 1.0
            cprv = cg[int(prv)]
            ccur = cg[int(cur)]
            j0 = math.floor(rpos)
            fr = (rpos - j0) * smooth
            j1 = gmod(j0 + 1, L)
            i0 = int(cellidx(j0, aw, ax, ay, N))
            i1 = int(cellidx(j1, aw, ax, ay, N))
            va = cprv[i0]
            va = va + xf * (ccur[i0] - va)
            vb = cprv[i1]
            vb = vb + xf * (ccur[i1] - vb)
            vnew = va + fr * (vb - va)
            rpos = rph * Lold
            j0 = math.floor(rpos)
            fr = (rpos - j0) * smooth
            j1 = gmod(j0 + 1, Lold)
            i0 = int(cellidx(j0, bw, bx, by, N))
            i1 = int(cellidx(j1, bw, bx, by, N))
            va = cprv[i0]
            va = va + xf * (ccur[i0] - va)
            vb = cprv[i1]
            vb = vb + xf * (ccur[i1] - vb)
            vold = va + fr * (vb - va)
            raw = (vold + wxf * (vnew - vold)) * 2 - 1
            Rdc = math.exp(-TWOPI * 10 / samplerate)
            rawd = raw - H["dcx_h"] + Rdc * H["dcy_h"]

            # ---- 9. out ----
            ksm = 1 - math.exp(-1000 / (20 * samplerate))
            mixs = H["mixs_h"] + (xmix - H["mixs_h"]) * ksm
            gains = H["gains_h"] + (math.pow(10, gain / 20) - H["gains_h"]) * ksm
            outL = ((1 - mixs) * rawd * 0.125 + mixs * accL * 0.5) * gains
            outR = ((1 - mixs) * rawd * 0.125 + mixs * accR * 0.5) * gains

            # ---- write the state ----
            H["started_h"] = 1.0
            H["gph_h"] = gph
            H["laststep_h"] = stepreq
            H["lastreseed_h"] = reseed
            H["nlast_h"] = N
            H["splast_h"] = sp
            H["cur_h"] = cur
            H["prv_h"] = prv
            H["gcount_h"] = gcount
            H["ax_h"] = ax
            H["ay_h"] = ay
            H["aw_h"] = aw
            H["ah_h"] = ah
            H["bx_h"] = bx
            H["by_h"] = by
            H["bw_h"] = bw
            H["bh_h"] = bh
            H["wxf_h"] = min(wxf + 1 / (0.003 * samplerate), 1)
            H["nextc_h"] = nextc
            H["wpop_h"] = wpop
            H["xfc_h"] = xfc + 1
            H["rph_h"] = rph
            H["rcell_h"] = rcell
            H["dcx_h"] = raw
            H["dcy_h"] = fixdenorm(rawd)
            H["kroot_h"] = root
            H["kdecay_h"] = decay
            H["ktilt_h"] = tilt
            H["ktun_h"] = tuning
            H["ksr_h"] = samplerate
            H["mixs_h"] = mixs
            H["gains_h"] = gains

            o1[t] = clip(fixdenorm(fixnan(outL)), -1, 1)
            o2[t] = clip(fixdenorm(fixnan(outR)), -1, 1)
            o3[t] = b2f(seed != 0 or tick != 0)
            o4[t] = wpop
            if taps:
                tL[t] = accL
                tR[t] = accR
                tRaw[t] = raw
        res = {"out1": o1, "out2": o2, "out3": o3, "out4": o4}
        if taps:
            res.update(accL=tL, accR=tR, raw=tRaw, rpos=tPos, ticks=ticks)
        if snap:
            res["snaps"] = snaps
        return res


# ==== checks against the vectorised proto engines ===============================================

SR = 48000
DIST = {16: 3, 32: 5, 64: 11}          # max(2, round(N / 6)), as proto make_ca
SIZE = {16: 0, 32: 1, 64: 2}


def _ref_user_ca(N: int, ref_dir: int, surv: float, torus: bool = False):
    """The proto's UserRuleCA, optionally with torus edges and a dithered survival (Bayer 4x4),
    for the two options the proto does not have. Integer survival + mixed edges = the proto itself."""
    from proto.ca import UserRuleCA
    ca = UserRuleCA(N, N, DIST[N], ref_dir, int(math.floor(surv)))
    if torus:
        j = np.arange(N)
        ca.colL = (j - 1) % N
        ca.colR = (j + 1) % N
        ca.rowT = (j - 1) % N
        ca.rowB = (j + 1) % N
        ca.set_rule(ref_dir, int(math.floor(surv)))
    frac = surv - math.floor(surv)
    if frac > 0:
        bay = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
        sv = math.floor(surv) + (np.tile(bay, (N // 4, N // 4)) < frac)

        def step():
            g = ca.state
            T, B, Lc, R = ca.rowT, ca.rowB, ca.colL, ca.colR
            gT, gB = g[T], g[B]
            s = (g[:, Lc].astype(np.int16) + g[:, R] + gT + gB + gT[:, Lc] + gT[:, R] + gB[:, Lc] + gB[:, R])
            ref = g[ca.refRow][:, ca.refCol]
            ca.state = np.where(g == 1, (s >= sv) | (ref == 1), ref == 0).astype(np.uint8)
        ca.step = step
    return ca


def check_ca(ngen: int = 250) -> dict:
    """CA states bit for bit: 3 rules x 3 grid sizes (proto's own rule, mixed edges), plus torus and
    dither variants against the extended numpy reference."""
    cases = []
    for N in (16, 32, 64):
        for d, s in ((0, 6), (2, 7), (6, 4)):
            cases.append((N, d, s, False))
    cases += [(32, 0, 6, True), (32, 0, 6.4, False), (64, 5, 6.75, True)]
    rows = []
    allok = True
    for N, d, s, torus in cases:
        g = GenSketch(size=SIZE[N], dir=d, surv=s, edges=1 if torus else 0, frate=750, winx=0, winy=0,
                      winw=4, winh=4, dens=1)
        # 750 Hz = 64 samples per generation, increment 1/64 exact: ngen generations
        r = g.run(64 * ngen + 1, snap=True, taps=False)
        snaps = r["snaps"]
        ref = _ref_user_ca(N, d, s, torus)
        diffs = 0
        cells = 0
        for k, (gc, st) in enumerate(snaps):
            if k > 0:
                ref.step()
            diffs += int(np.count_nonzero(st != ref.state))
            cells += st.size
        ok = diffs == 0 and len(snaps) == ngen + 1
        allok &= ok
        rows.append({"N": N, "dir": d, "surv": s, "torus": torus, "generations": len(snaps) - 1,
                     "cells_compared": cells, "differences": diffs, "ok": ok})
        print(f"  CA N={N:2d} dir={d} surv={s} {'torus' if torus else 'mixed'}: {len(snaps) - 1} gens, "
              f"{cells} cells, {diffs} differences", flush=True)
    return {"ok": allok, "cases": rows}


# exact clock: 48000 / 11.71875 = 4096 samples per generation, increment 1/4096 exact in binary
GPS_EXACT = 11.71875
GPS_EXACT2 = 5.859375      # 8192 samples per generation


def _err(a: np.ndarray, b: np.ndarray) -> dict:
    d = np.abs(a - b)
    peak = float(np.max(np.abs(b))) or 1.0
    return {"max_abs": float(d.max()), "rel_to_peak": float(d.max() / peak), "rms_ref": float(np.sqrt(np.mean(b ** 2))),
            "samples_over_1e-9": int(np.count_nonzero(d > 1e-9 * peak))}


def check_struck(dur: float) -> dict:
    """Struck bank sum (accL, accR, before trims) against proto e3_modal.render."""
    from proto import e3_modal
    cases = [
        ("pent_roi_16x16", dict(grid=32, roi=(8, 8, 16, 16), gps=GPS_EXACT, tune="pent", base=110.0, t60=0.4,
                                tilt=1.0, strum=0.75, row_map="roi", normalise="sqrt"),
         dict(size=1, winx=8, winy=8, winw=16, winh=16, frate=GPS_EXACT, tuning=1, root=45, decay=0.4, tilt=1,
              strum=0.75, rowmap=1, dens=1, spread=1)),
        ("harm_grid_24x20", dict(grid=32, roi=(4, 6, 24, 20), gps=GPS_EXACT, tune="harm", base=110.0, t60=0.25,
                                 tilt=1.0, strum=0.75, row_map="grid", grid_rows_per_degree=2, normalise="sqrt"),
         dict(size=1, winx=4, winy=6, winw=24, winh=20, frate=GPS_EXACT, tuning=0, root=45, decay=0.25, tilt=1,
              strum=0.75, rowmap=0, dens=1, spread=1)),
        ("bar_grid64_32x32", dict(grid=64, roi=(16, 16, 32, 32), gps=GPS_EXACT2, tune="bar", base=55.0, t60=1.0,
                                  tilt=1.0, strum=0.5, row_map="grid", grid_rows_per_degree=4, normalise="sqrt"),
         dict(size=2, winx=16, winy=16, winw=32, winh=32, frate=GPS_EXACT2, tuning=2, root=33, decay=1.0, tilt=1,
              strum=0.5, rowmap=0, dens=1, spread=1)),
        ("pent_roi_strum09", dict(grid=32, roi=(8, 8, 16, 16), gps=GPS_EXACT, tune="pent", base=110.0, t60=0.4,
                                  tilt=1.0, strum=0.9, row_map="roi", normalise="sqrt"),
         dict(size=1, winx=8, winy=8, winw=16, winh=16, frate=GPS_EXACT, tuning=1, root=45, decay=0.4, tilt=1,
              strum=0.9, rowmap=1, dens=1, spread=1)),
    ]
    out = {}
    for name, pkw, gkw in cases:
        n = int(dur * SR)
        res = e3_modal.render(dur, {"rule": "user", "dir": 0, "surv": 6}, **pkw)
        g = GenSketch(**gkw)
        r = g.run(n)
        e = {"L": _err(r["accL"], res.audio[:n, 0]), "R": _err(r["accR"], res.audio[:n, 1]),
             "proto_events": res.info["events"]}
        if pkw["strum"] * 4096 / pkw["roi"][2] != int(pkw["strum"] * 4096 / pkw["roi"][2]):
            # strike times are not whole samples: the proto rounds to the nearest sample, the sketch
            # fires on the first sample at or after the time (gph >= strum c / W). Re-render the proto
            # with its times rounded up: if that matches, the only difference is that rounding.
            orig = np.round
            try:
                np.round = lambda v, *a, **k: np.ceil(orig(v, 6))
                res2 = e3_modal.render(dur, {"rule": "user", "dir": 0, "surv": 6}, **pkw)
            finally:
                np.round = orig
            e["L_vs_proto_rounded_up"] = _err(r["accL"], res2.audio[:n, 0])
            e["R_vs_proto_rounded_up"] = _err(r["accR"], res2.audio[:n, 1])
            print(f"    with the proto's strike times rounded up: max |diff| L "
                  f"{e['L_vs_proto_rounded_up']['max_abs']:.3g}, R {e['R_vs_proto_rounded_up']['max_abs']:.3g}",
                  flush=True)
        out[name] = e
        print(f"  struck {name}: max |diff| L {e['L']['max_abs']:.3g} ({e['L']['rel_to_peak']:.3g} of peak), "
              f"R {e['R']['max_abs']:.3g}; samples > 1e-9 of peak: {e['L']['samples_over_1e-9']}", flush=True)
    return out


def check_raw(dur: float) -> dict:
    """Raw readout (before the DC blocker) against proto e1_raster.render (swap mode)."""
    from proto import e1_raster
    from proto.common import gesture_roi, roi_per_sample
    user = {"rule": "user", "dir": 0, "surv": 6}
    out = {}
    n = int(dur * SR)
    cases = [
        ("size_poc_32x32_zoh", dict(grid=64, roi=(16, 16, 32, 32), mode="swap", gps=GPS_EXACT, xfade_ms=5,
                                    interp="zoh", note="poc"),
         dict(size=2, winx=16, winy=16, winw=32, winh=32, frate=GPS_EXACT, rawmode=1, smooth=0, glide=5)),
        ("key_c2_32x32_lin", dict(grid=64, roi=(16, 16, 32, 32), mode="swap", gps=GPS_EXACT, xfade_ms=5,
                                  interp="lin", note=36),
         dict(size=2, winx=16, winy=16, winw=32, winh=32, frate=GPS_EXACT, rawmode=0, rawnote=36, smooth=1,
              glide=5)),
        ("key_c2_16x8_zoh", dict(grid=32, roi=(4, 10, 16, 8), mode="swap", gps=GPS_EXACT, xfade_ms=0,
                                 interp="zoh", note=36),
         dict(size=1, winx=4, winy=10, winw=16, winh=8, frate=GPS_EXACT, rawmode=0, rawnote=36, smooth=0,
              glide=0)),
    ]
    for name, pkw, gkw in cases:
        res = e1_raster.render(dur, user, **pkw)
        g = GenSketch(**gkw)
        r = g.run(n)
        ref = res.audio[:n, 0]
        e = _err(r["raw"], ref)
        e["samples_differing_by_1"] = int(np.count_nonzero(np.abs(r["raw"] - ref) > 0.5))
        out[name] = e
        print(f"  raw {name}: max |diff| {e['max_abs']:.3g}, samples > 1e-9: {e['samples_over_1e-9']}, "
              f"samples off by a whole cell step (> 0.5): {e['samples_differing_by_1']}", flush=True)
    # gesture (window dragged and resized, Size mode): the sketch fades every window change over
    # 3 ms and keeps the read position normalised by its own rule; the proto jumps
    gdur = min(20.0, dur * 2)
    n = int(gdur * SR)
    gest = gesture_roi(64, 32)
    res = e1_raster.render(gdur, user, roi=None, roi_fn=gest, mode="swap", gps=GPS_EXACT, xfade_ms=5, interp="zoh",
                           note="poc", grid=64)
    x, y, w, h = roi_per_sample(gest, n)
    sched = {}
    chg = np.flatnonzero((np.diff(x) != 0) | (np.diff(y) != 0) | (np.diff(w) != 0) | (np.diff(h) != 0)) + 1
    sched[0] = dict(winx=int(x[0]), winy=int(y[0]), winw=int(w[0]), winh=int(h[0]))
    for t in chg:
        sched[int(t)] = dict(winx=int(x[t]), winy=int(y[t]), winw=int(w[t]), winh=int(h[t]))
    g = GenSketch(size=2, frate=GPS_EXACT, rawmode=1, smooth=0, glide=5, **sched.pop(0))
    r = g.run(n, schedule=sched)
    ref = res.audio[:n, 0]
    d = np.abs(r["raw"] - ref) > 1e-9
    near = np.zeros(n, dtype=bool)
    fade = int(0.003 * SR) + 2
    for t in chg:
        near[t:t + fade] = True
    first = int(chg[0]) if len(chg) else n
    # where do they come from? the proto's read index: phase = cumsum(1/L), index floor(phase L);
    # with L not a power of two, 1/L is inexact and floor() sometimes repeats or skips a cell
    L = (w * h).astype(np.float64)
    inc = 1.0 / L
    ph = np.cumsum(inc) - inc[0]
    ph -= np.floor(ph)
    pj = (np.floor(ph * L).astype(np.int64)) % L.astype(np.int64)
    sj = np.floor(r["rpos"]).astype(np.int64)
    same_L = np.concatenate([[False], L[1:] == L[:-1]])
    glitch = same_L & (pj != (np.roll(pj, 1) + 1) % L.astype(np.int64))
    sglitch = same_L & (sj != (np.roll(sj, 1) + 1) % L.astype(np.int64))
    idx_differs = (pj != sj) & ~near
    out["gesture_size_poc_index"] = {
        "proto_index_glitches_without_a_window_change": int(glitch.sum()),
        "sketch_index_glitches_without_a_window_change": int(sglitch.sum()),
        "samples_outside_fades_where_the_read_index_differs": int(idx_differs.sum()),
        "differing_outside_fades_with_the_same_index": int((d & ~near & (pj == sj)).sum())}
    print(f"    proto index repeats/skips without a window change: {int(glitch.sum())}; sketch: {int(sglitch.sum())}; "
          f"outside the fades the read index differs on {int(idx_differs.sum())} samples, "
          f"differing samples with the same index: {int((d & ~near & (pj == sj)).sum())}", flush=True)
    out["gesture_size_poc"] = {"window_changes": int(len(chg)), "samples": n,
                               "differing_samples": int(d.sum()),
                               "differing_within_3ms_after_a_change": int((d & near).sum()),
                               "differing_elsewhere": int((d & ~near).sum()),
                               "first_change_sample": first,
                               "differing_before_first_change": int(d[:first].sum())}
    print(f"  raw gesture_size_poc: {len(chg)} window changes; differing samples {int(d.sum())} "
          f"(within 3 ms after a change {int((d & near).sum())}, elsewhere {int((d & ~near).sum())}, "
          f"before the first change {int(d[:first].sum())})", flush=True)
    return out


# ==== renders ====================================================================================

def _render_one(args):
    name, dur, kw, desc, outdir = args
    from proto.common import GESTURE_SEGMENTS, gesture_roi, roi_per_sample, roi_track_and_changes
    from proto.metrics import analyse
    import soundfile as sf
    n = int(dur * SR)
    sched = {}
    gesture = kw.pop("gesture", False)
    roi_track = roi_changes = None
    if gesture:
        gest = gesture_roi(64, 32)
        x, y, w, h = roi_per_sample(gest, n)
        chg = np.flatnonzero((np.diff(x) != 0) | (np.diff(y) != 0) | (np.diff(w) != 0) | (np.diff(h) != 0)) + 1
        kw.update(winx=int(x[0]), winy=int(y[0]), winw=int(w[0]), winh=int(h[0]))
        for t in chg:
            sched[int(t)] = dict(winx=int(x[t]), winy=int(y[t]), winw=int(w[t]), winh=int(h[t]))
        roi_track, roi_changes = roi_track_and_changes(x, y, w, h)
    t0 = time.time()
    g = GenSketch(**kw)
    r = g.run(n, schedule=sched)
    y2 = np.stack([r["out1"], r["out2"]], axis=1)
    wav = Path(outdir) / f"{name}.wav"
    sf.write(wav, y2.astype(np.float32), SR, subtype="PCM_24")
    m = analyse(y2, GESTURE_SEGMENTS if gesture else None, roi_changes,
                raw=y2.mean(axis=1) if gesture else None, roi_track=roi_track)
    bank_peak = float(max(np.max(np.abs(r["accL"])), np.max(np.abs(r["accR"]))))
    return name, {"description": desc, "file": wav.name, "duration_s": dur, "gesture": gesture,
                  "settings": kw, "metrics": m, "struck_bank_peak_dbfs": round(20 * math.log10(max(bank_peak, 1e-12)), 2),
                  "generations": len(r["ticks"]), "seconds_python": round(time.time() - t0, 1),
                  "sha256": hashlib.sha256(wav.read_bytes()).hexdigest()}


RENDERS = {
    "gen_sketch_default_32": (15, dict(), "the sketch's defaults: 32x32, 8x8 window, 8 gen/s, mix 0.5"),
    "gen_sketch_gesture_mix": (20, dict(size=2, frate=8, gesture=True),
                               "GESTURE on 64x64, defaults otherwise (Key raw C2, struck pentatonic, mix 0.5)"),
    "gen_sketch_gesture_struck": (20, dict(size=2, frate=8, xmix=1, gesture=True),
                                  "GESTURE on 64x64, Struck only (dens 0.5, strum 0.7, grid rows)"),
    "gen_sketch_gesture_raw_size": (20, dict(size=2, frate=8, xmix=0, rawmode=1, smooth=0, gesture=True),
                                    "GESTURE on 64x64, Raw only, Size mode (one cell per sample), stepped"),
}


def do_renders(outdir: Path, quick: bool) -> dict:
    outdir.mkdir(parents=True, exist_ok=True)
    jobs = []
    for name, (dur, kw, desc) in RENDERS.items():
        d = 4.0 if quick and not kw.get("gesture") else dur
        jobs.append((name, d, dict(kw), desc, str(outdir)))
    out = {}
    if True:
        for name, entry in map(_render_one, jobs):
            from proto.render import health_line  # the proto's m4l-analyze health wrapper
            ok, hl = health_line(Path(outdir) / entry["file"])
            entry["m4l_analyze_health"] = hl
            entry["health_ok"] = ok
            out[name] = entry
            m = entry["metrics"]
            print(f"  {name:30s} peak {m['peak_dbfs']:6.1f}  rms {m['rms_dbfs']:6.1f}  cen {m['centroid_hz_median']}  "
                  f"on/s {m['onsets_per_s']}  sil {m['silence_fraction']}  pitched {m['pitched_fraction']} "
                  f"f0 {m['f0_hz_median']}  jumps/s {m['jumps_per_s']}  health {'ok' if ok else 'FAIL'}  "
                  f"({entry['seconds_python']} s)", flush=True)
    return out


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Check the GenExpr sketch's Python transliteration against the "
                                             "proto engines and render it (WAV + metrics).")
    ap.add_argument("--only", nargs="*", default=None, choices=["ca", "struck", "raw", "render"],
                    help="run only these parts")
    ap.add_argument("--quick", action="store_true", help="shorter audio comparisons and renders")
    ap.add_argument("--out", default=str(ROOT / "build" / "automaton" / "proto"), help="output folder")
    args = ap.parse_args(argv)
    parts = args.only or ["ca", "struck", "raw", "render"]
    outdir = Path(args.out)
    outdir.mkdir(parents=True, exist_ok=True)
    report = {}
    path = outdir / "gen_sketch_metrics.json"
    if path.exists():
        report = json.loads(path.read_text())
    dur = 3.0 if args.quick else 10.0
    ok = True
    if "ca" in parts:
        print("CA kernel, bit for bit against proto ca.py ...", flush=True)
        report["ca"] = check_ca()
        ok &= report["ca"]["ok"]
    if "struck" in parts:
        print("Struck against proto e3_modal ...", flush=True)
        report["struck"] = check_struck(dur)
    if "raw" in parts:
        print("Raw against proto e1_raster ...", flush=True)
        report["raw"] = check_raw(dur)
    if "render" in parts:
        print("Renders ...", flush=True)
        report["renders"] = do_renders(outdir, args.quick)
        ok &= all(v["health_ok"] for v in report["renders"].values())
    path.write_text(json.dumps(report, indent=1, default=lambda o: o.tolist() if hasattr(o, "tolist") else str(o)))
    print(f"wrote {path}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
