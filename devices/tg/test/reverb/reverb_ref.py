#!/usr/bin/env python3
"""Numerical reference of tg's reverb (devices/tg/gen/lib/tg_reverb.genexpr), sample by sample.

The same algorithm as the GenExpr library, statement for statement and with the same state layout
(docs/reverb.md, "Port decisions"), in plain Python floats (64-bit, as gen~). It is the design check
of the port: check_reverb.py drives it (bounds, decay times, sweeps, sample rates) before anything
runs in Max. It never plays audio.

    rv = TgReverb(sr=48000)
    outl, outr = rv.process(inl, inr, size=0, decay=60, mod=0.5, mix=0.3, locut=0, hicut=6, boost=1)

Parameters may be floats or per-sample sequences; `rst` (sequence or None) resets on a 1.
"""

from __future__ import annotations

import math

# ---- constants shared with the GenExpr library (keep in step) ----
BLEN = 200000            # ring length in samples (every one of the 8 rings)
NRING = 8                # 0-2 L AP1-3, 3 L loop delay, 4-6 R AP1-3, 7 R loop delay
NST = 64                 # state slots
KL = (2.0 ** (-8 / 12), 2.0 ** (-4 / 12), 1.0, 2.0 ** (7 / 12))        # L: k = 8, 4, 0, -7
KR = (2.0 ** (-10 / 12), 2.0 ** (-6 / 12), 2.0 ** (-2 / 12), 2.0 ** (5 / 12))  # R: k = 10, 6, 2, -5
F_HI_A = 440.0 * 2.0 ** ((96 - 69) / 12)     # Damp after Diff L (into the R sum): P 96 = 2093.0 Hz
F_HI_B = 440.0 * 2.0 ** ((112 - 69) / 12)    # Damp after Diff R (into the L sum): P 112 = 5274.0 Hz
F_LO = 440.0 * 2.0 ** ((60 - 69) / 12)       # both: P 60 = 261.63 Hz
F_BOOST_LO = 500.0
F_BOOST_HI = 2000.0
G_BOOST = 10.0 ** (9 / 20) - 1.0             # +9 dB shelves: y = x + (G - 1) band
GMAX = 0.99995           # loop gain ceiling per half loop
LIM = 1048576.0          # feedback limiter (2^20): linear below, bounded by 2 LIM
LFO_STEP = 0.125         # phase lag per LFO along the chain, in cycles (written out below)
CTRL_HZ = 400.0          # Reaktor's control rate: step rate of the slow random term
RAMP_S = 0.1             # the original's smoothers: 100 ms linear ramps
SEED0 = 20261201.0
DENORM = 4.450147717014403e-308   # fixdenorm zeroes below this (genlib: exponent field < 2)

# state slots
S_W, S_AGE, S_TK, S_PH, S_SEED = 44, 45, 46, 47, 48
S_R1 = 49                # 49..52 slow random values (ms)
S_HIA, S_LOA, S_HIB, S_LOB = 53, 54, 55, 56
S_BLL, S_BHL, S_BLR, S_BHR = 57, 58, 59, 60
S_OUTR = 61


def fixdenorm(x: float) -> float:
    return 0.0 if abs(x) < DENORM else x


def fixnan(x: float) -> float:
    return x if math.isfinite(x) else 0.0


def clamp(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else hi if x > hi else x


def rv_lim(x: float) -> float:
    """Feedback limiter: identity up to LIM, then a soft knee that stays below 2 LIM."""
    a = abs(x)
    e = max(a - LIM, 0.0)
    y = min(a, LIM) + e / (1.0 + e / LIM)
    return y if x >= 0 else -y


def rv_lcg(s: float) -> float:
    """Park-Miller step on an integer seed held in a double (exact: 16807 * 2^31 < 2^53)."""
    return math.fmod(s * 16807.0, 2147483647.0)


class TgReverb:
    def __init__(self, sr: float = 48000.0, blen: int = BLEN):
        self.sr = float(sr)
        self.blen = int(blen)
        self.st = [0.0] * NST
        self.buf = [[0.0] * self.blen for _ in range(NRING)]
        self.peak_loop = 0.0      # diagnostics (not in the GenExpr): largest |loop sum| seen
        self.lim_hits = 0         # samples where the limiter left its linear range
        self.first = True         # the caller's reset at load

    # -- one linear ramp (the engine's lramp): slots b..b+3 = value, increment, samples left, target
    def _ramp(self, b: int, tgt: float, n: float, rst: bool) -> float:
        st = self.st
        cur, inc, left = st[b], st[b + 1], st[b + 2]
        if tgt != st[b + 3]:
            inc = (tgt - cur) / n
            left = n
        go = left > 0.5
        left3 = max(left - 1.0, 0.0)
        val = cur + inc if go else cur
        if go and left3 < 0.5:
            val = tgt
        if rst:
            val, inc, left3 = tgt, 0.0, 0.0
        st[b], st[b + 1], st[b + 2], st[b + 3] = val, inc, left3, tgt
        return val

    # -- linear-interpolated read of ring ch, d samples before the sample at w
    def _rd(self, ch: int, w: int, d: float, age: float) -> float:
        bl = self.blen
        i0 = math.floor(d)
        fr = d - i0
        ia = w - i0
        if ia < 0:
            ia += bl
        ib = ia - 1
        if ib < 0:
            ib += bl
        ring = self.buf[ch]
        s0 = ring[ia] if i0 <= age else 0.0
        s1 = ring[ib] if i0 + 1 <= age else 0.0
        return s0 * (1.0 - fr) + s1 * fr

    def step(self, inl, inr, size, decay, mod, mix, locut, hicut, boost, rst):
        st, buf, sr, bl = self.st, self.buf, self.sr, self.blen
        rst = bool(rst)
        # ---- parameters ----
        sz = clamp(size, -48.0, 60.0)
        dc = clamp(decay, 0.0, 120.0)
        db = clamp(mod, 0.0, 2.0)
        mxt = clamp(mix, 0.0, 1.0)
        ghi = 10.0 ** (-clamp(hicut, 0.0, 30.0) / 20.0) - 1.0
        glo = 10.0 ** (-clamp(locut, 0.0, 30.0) / 20.0) - 1.0
        bon = 1.0 if boost > 0.5 else 0.0
        dffs = sz / 240.0 + 0.5
        base = (1000.0 / 440.0) * 2.0 ** ((39.0 + sz) / 12.0)       # ms, the delay with k = 0
        kexp = -3.0 * math.log(10.0) / ((1000.0 / 440.0) * 2.0 ** ((69.0 + dc) / 12.0))
        n100 = max(math.floor(RAMP_S * sr + 0.5), 1.0)
        cn = max(math.floor(sr / CTRL_HZ + 0.5), 1.0)
        ms = sr * 0.001
        dmax = bl - 3.0
        c_hia = 1.0 - math.exp(-2.0 * math.pi * F_HI_A / sr)
        c_hib = 1.0 - math.exp(-2.0 * math.pi * F_HI_B / sr)
        c_lo = 1.0 - math.exp(-2.0 * math.pi * F_LO / sr)
        c_bl = 1.0 - math.exp(-2.0 * math.pi * F_BOOST_LO / sr)
        c_bh = 1.0 - math.exp(-2.0 * math.pi * F_BOOST_HI / sr)

        # ---- modulation ("phases"): one LFO phase, four taps 1/8 cycle apart, four slow randoms ----
        frq = 0.5 * db
        tk = st[S_TK]
        tick = rst or tk < 0.5
        st[S_TK] = (cn - 1.0) if tick else (tk - 1.0)
        ph = 0.0 if rst else (st[S_PH] + frq / sr) % 1.0
        st[S_PH] = ph
        sn = math.sin(2.0 * math.pi * ph)
        cs = math.cos(2.0 * math.pi * ph)
        sd0 = SEED0 if rst else max(st[S_SEED], 1.0)
        s1 = rv_lcg(sd0)
        s2 = rv_lcg(s1)
        s3 = rv_lcg(s2)
        s4 = rv_lcg(s3)
        wan = frq * frq
        crn = 1.0 - math.exp(-2.0 * math.pi * frq * cn / sr)
        rr = [0.0] * 4
        for k, s in enumerate((s1, s2, s3, s4)):
            r0 = 0.0 if rst else st[S_R1 + k]
            if tick:
                r0 = r0 + crn * (wan * (s / 1073741823.5 - 1.0) - r0)
            rr[k] = fixdenorm(r0)
            st[S_R1 + k] = rr[k]
        st[S_SEED] = s4 if tick else sd0
        q = math.sqrt(0.5)
        m1 = db * sn + rr[0]
        m2 = db * (sn - cs) * q + rr[1]
        m3 = -db * cs + rr[2]
        m4 = -db * (sn + cs) * q + rr[3]

        # ---- delay times (ms) and loop gains: targets, then the 100 ms ramps ----
        tl = (base * KL[0] + m1, base * KL[1] + m2, base * KL[2] + m3, base * KL[3] + m4)
        tr = (base * KR[0] - m1, base * KR[1] - m2, base * KR[2] - m3, base * KR[3] - m4)
        gtl = min(math.exp(kexp * max(tl[3], 0.0)), GMAX)
        gtr = min(math.exp(kexp * max(tr[3], 0.0)), GMAX)
        dl = [clamp(self._ramp(4 * k, tl[k], n100, rst) * ms, 1.0, dmax) for k in range(4)]
        dr = [clamp(self._ramp(16 + 4 * k, tr[k], n100, rst) * ms, 1.0, dmax) for k in range(4)]
        gl = self._ramp(32, gtl, n100, rst)
        gr = self._ramp(36, gtr, n100, rst)
        xm = self._ramp(40, mxt, n100, rst)

        # ---- Boost: lo shelf 500 Hz, hi shelf 2 kHz, +9 dB each, per channel ----
        xl = fixnan(inl)
        xr = fixnan(inr)
        if rst:
            st[S_BLL] = st[S_BHL] = st[S_BLR] = st[S_BHR] = 0.0
            st[S_HIA] = st[S_LOA] = st[S_HIB] = st[S_LOB] = 0.0
        bll = fixdenorm(st[S_BLL] + c_bl * (xl - st[S_BLL]))
        y1 = xl + G_BOOST * bll
        bhl = fixdenorm(st[S_BHL] + c_bh * (y1 - st[S_BHL]))
        y2 = y1 + G_BOOST * (y1 - bhl)
        bl_ = xl + bon * (y2 - xl)
        blr = fixdenorm(st[S_BLR] + c_bl * (xr - st[S_BLR]))
        y3 = xr + G_BOOST * blr
        bhr = fixdenorm(st[S_BHR] + c_bh * (y3 - st[S_BHR]))
        y4 = y3 + G_BOOST * (y3 - bhr)
        br_ = xr + bon * (y4 - xr)
        st[S_BLL], st[S_BHL], st[S_BLR], st[S_BHR] = bll, bhl, blr, bhr

        # ---- the loop: one figure of eight through both channels ----
        w = int(st[S_W])
        age = 0.0 if rst else st[S_AGE]
        # R half, fed by the L loop delay (ring 3) read before this sample's write: Z + delay
        fa = self._rd(3, w, dl[3] + 1.0, age) * gl
        hia = fixdenorm(st[S_HIA] + c_hia * (fa - st[S_HIA]))
        ha = fa + ghi * (fa - hia)
        loa = fixdenorm(st[S_LOA] + c_lo * (ha - st[S_LOA]))
        da = ha + glo * loa
        st[S_HIA], st[S_LOA] = hia, loa
        la = rv_lim(da)
        if la != da:
            self.lim_hits += 1
        sr_ = fixnan(br_ + la)
        a = sr_
        for k in range(3):
            rdv = self._rd(4 + k, w, dr[k], age)
            v = fixdenorm(a + dffs * rdv)
            a = rdv - dffs * v
            buf[4 + k][w] = v
        wetr = fixdenorm(a)
        buf[7][w] = wetr                    # R loop delay: written, then read (no Z)
        fb = self._rd(7, w, dr[3], age) * gr
        hib = fixdenorm(st[S_HIB] + c_hib * (fb - st[S_HIB]))
        hb = fb + ghi * (fb - hib)
        lob = fixdenorm(st[S_LOB] + c_lo * (hb - st[S_LOB]))
        dbb = hb + glo * lob
        st[S_HIB], st[S_LOB] = hib, lob
        lb = rv_lim(dbb)
        if lb != dbb:
            self.lim_hits += 1
        sl_ = fixnan(bl_ + lb)
        a = sl_
        for k in range(3):
            rdv = self._rd(k, w, dl[k], age)
            v = fixdenorm(a + dffs * rdv)
            a = rdv - dffs * v
            buf[k][w] = v
        wetl = fixdenorm(a)
        buf[3][w] = wetl                    # L loop delay: written last (its read came first: the Z)
        w2 = w + 1
        st[S_W] = float(0 if w2 >= bl else w2)
        st[S_AGE] = min(age + 1.0, float(bl))
        pk = max(abs(sl_), abs(sr_))
        if pk > self.peak_loop:
            self.peak_loop = pk

        # ---- output: sine-law crossfade dry (boosted input) / wet (third allpass) ----
        w0 = math.cos(0.5 * math.pi * xm)
        w1 = math.sin(0.5 * math.pi * xm)
        outl = bl_ * w0 + wetl * w1
        outr = br_ * w0 + wetr * w1
        st[S_OUTR] = outr
        return outl, outr

    def process(self, inl, inr, size=0.0, decay=60.0, mod=0.5, mix=0.3, locut=0.0, hicut=0.0,
                boost=1.0, rst=None):
        n = len(inl)

        def seq(p):
            return p if hasattr(p, "__len__") else None

        ps = [size, decay, mod, mix, locut, hicut, boost]
        sq = [seq(p) for p in ps]
        outl = [0.0] * n
        outr = [0.0] * n
        step = self.step
        for i in range(n):
            a = [s[i] if s is not None else p for s, p in zip(sq, ps)]
            r = self.first or (rst is not None and rst[i] > 0.5)
            self.first = False
            outl[i], outr[i] = step(inl[i], inr[i], a[0], a[1], a[2], a[3], a[4], a[5], a[6], r)
        return outl, outr


def delay_ms(size: float) -> tuple[tuple[float, ...], tuple[float, ...]]:
    base = (1000.0 / 440.0) * 2.0 ** ((39.0 + size) / 12.0)
    return tuple(base * k for k in KL), tuple(base * k for k in KR)


def rt_ms(decay: float) -> float:
    return (1000.0 / 440.0) * 2.0 ** ((69.0 + decay) / 12.0)
