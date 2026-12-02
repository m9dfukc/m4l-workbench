#!/usr/bin/env python3
"""Offline test of gen/automata.genexpr: the text is translated to C++ (genexpr2cpp.py) and compared with
the Python model. No Max, no sound. It tests the text's logic, not gen~'s compiler.

Run:  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/test/host/check_engine.py
"""
import ctypes as C
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
DEV = ROOT / "devices" / "automata"
OUT = ROOT / "build" / "automata" / "host"
sys.path.insert(0, str(DEV / "scripts"))
from proto import r3_ca, round3b  # noqa: E402

SR = 48000
BAD = []


def ok(cond, what, info=""):
    print(("ok   " if cond else "FAIL ") + what + (f"  [{info}]" if info != "" else ""))
    if not cond:
        BAD.append(what)


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    lib = OUT / "engine.dylib"
    if "--export" in sys.argv:
        # the code that Max exported: make_export.py and tools/gen-export.sh, then this
        exp = ROOT / "build/automata/export/cpp"
        subprocess.run([sys.executable, str(HERE / "make_glue_export.py"), str(exp / "automata_export.cpp"), str(OUT / "glue_export.cpp")], check=True)
        lib = OUT / "engine_export.dylib"
        for c in ("json", "json_builder"):
            subprocess.run(["clang", "-O2", "-w", "-fPIC", "-c", str(exp / f"gen_dsp/{c}.c"), "-o", str(OUT / f"{c}.o")], check=True)
        subprocess.run(["clang++", "-std=c++17", "-O2", "-w", "-shared", "-fPIC", f"-I{exp}", f"-I{exp}/gen_dsp", "-o", str(lib), str(OUT / "glue_export.cpp"),
                        str(exp / "gen_dsp/genlib.cpp"), str(OUT / "json.o"), str(OUT / "json_builder.o")], check=True)
    else:
        subprocess.run([sys.executable, str(HERE / "genexpr2cpp.py"), str(DEV / "gen/automata.genexpr"), str(OUT / "engine.h")], check=True)
        subprocess.run(["clang++", "-std=c++17", "-O2", "-shared", "-fPIC", f"-I{OUT}", f"-I{HERE}", "-o", str(lib), str(HERE / "glue.cpp")], check=True)
    L = C.CDLL(str(lib))
    L.eng_new.restype = C.c_void_p
    L.eng_gen.restype = L.eng_snaps.restype = L.eng_gain.restype = L.eng_hit.restype = C.c_double
    return L


LIB = build()
P = C.c_void_p


def ptr(a):
    return a.ctypes.data_as(P)


class Eng:
    def __init__(self, seed=1, sr=SR, **kw):
        self.sr, self.e = sr, P(LIB.eng_new(C.c_double(sr)))
        self.t = 0
        self.set(seed=seed)
        self.set(ratemode=1, **kw) if "ratemode" not in kw else self.set(**kw)

    def set(self, **kw):
        for k, v in kw.items():
            assert LIB.eng_set(self.e, k.encode(), C.c_double(v)) == 0, k

    def kept(self, f, ch):
        a = np.ascontiguousarray(f, dtype=np.float32)
        LIB.eng_kept(self.e, ptr(a), ch)

    def img(self, f, ch):
        a = np.ascontiguousarray(f, dtype=np.float32)
        LIB.eng_img(self.e, ptr(a), ch)

    def table(self, n):
        a = np.empty(25600)
        LIB.eng_table(self.e, ptr(a))
        return a[:n]

    def run(self, n, in4=None, ins=None):
        a = np.zeros((4, n)) if ins is None else np.ascontiguousarray(ins)
        if in4 is not None:
            a[3] = in4
        o = np.empty((4, n))
        LIB.eng_run(self.e, ptr(a), ptr(o), C.c_long(n))
        return o

    def field(self):
        a = np.empty(25600)
        LIB.eng_field(self.e, ptr(a))
        return a.reshape(160, 160).astype(np.uint8)

    def age(self):
        a = np.empty(25600)
        LIB.eng_age(self.e, ptr(a))
        return a.reshape(160, 160)

    def head(self):
        a = np.empty(16, np.float32)
        LIB.eng_head(self.e, ptr(a))
        return a

    def pub(self):
        a = np.empty(76800, np.float32)
        LIB.eng_pub(self.e, ptr(a))
        return a

    gen = property(lambda s: LIB.eng_gen(s.e))
    snaps = property(lambda s: LIB.eng_snaps(s.e))


def seedfield(k=1, gap=27, pattern=0):
    """The seed picture, written a second time: alive ground, dead lines, gaps gap * 2^(-0.5..0.5) or equal, ring of 2."""
    even, rows = pattern in (1, 3), pattern >= 2
    st = k * 7919 + 13

    def rnd():
        nonlocal st
        st = st * 48271 % (2**31 - 1)
        return st / (2**31 - 1)
    for _ in range(4):
        rnd()
    f = np.ones((160, 160), np.uint8)
    for axis in (0, 1):
        p = int(gap * rnd())
        while p < 160:
            if axis == 0:
                f[p] = 0
            elif not rows:
                f[:, p] = 0
            u = rnd()
            p += gap if even else max(2, int(np.floor(gap * 2 ** (u - 0.5) + 0.5)))
    f[:2] = f[-2:] = 1
    f[:, :2] = f[:, -2:] = 1
    return f


def model_step(g, d, s):
    """The rule, written a second time with numpy (ring of 2 held alive)."""
    p = np.pad(g, 1, mode="edge").astype(int)
    nb = {(dy, dx): p[1 + dy:161 + dy, 1 + dx:161 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy, dx) != (0, 0)}
    order = [(-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1)]
    ref, tot = nb[order[d]], sum(nb.values())
    n = np.where(g == 1, ((tot >= s) | (ref == 1)), ref == 0).astype(np.uint8)
    n[:2] = n[-2:] = 1
    n[:, :2] = n[:, -2:] = 1
    return n


# Dir in the engine, clockwise: 0 NW 1 N 2 NE 3 E 4 SE 5 S 6 SW 7 W
def t_field():
    for d, s in ((0, 6), (2, 7), (4, 8), (5, 5), (7, 6)):
        f = seedfield(3)
        e = Eng(3, dir=d, surv=s, ratehz=100)
        e.run(1)
        ok(np.array_equal(e.field(), f) and e.gen == 0 and e.age()[0, 0] == 64 and e.age()[80, 2:-2].max() == 1, f"generation 0 is the seed (dir {d} surv {s})")
        g, age, k, bad = f, f.astype(int), 0, 0
        while k < 40:
            e.run(1)
            if e.gen == k:
                continue
            k += 1
            g = model_step(g, d, s)
            age = np.where(g == 1, np.minimum(age + 1, 64), 0)
            bad += int((e.field() != g).sum()) + int((e.age()[2:-2, 2:-2] != age[2:-2, 2:-2]).sum())
        ok(bad == 0, "40 generations and ages equal to the model", f"{bad} cells wrong")
    pics = {k: seedfield(k) for k in range(1, 1000, 7)}
    same = all(np.array_equal(one(k), p) for k, p in pics.items())
    ok(same, 'seeds 1 .. 999: picture equal to the second version')
    r = np.stack([round3b_step(seedfield(1))])
    ok(np.array_equal(r[0], model_step(seedfield(1), 0, 6)), "this model equals round 3b's fixA2 step")


def one(k):
    e = Eng(k)
    e.run(1)
    return e.field()


def round3b_step(f):
    S = r3_ca.step(f, 0, 6, "torus")
    S[:2] = S[-2:] = 1
    S[:, :2] = S[:, -2:] = 1
    return S


def transport(n, bpm=120.0, start=0.0, sr=SR, lag=64, loop=None, play=None):
    """in1..in4 as Live gives them: in1 sample-exact, in2 and in3 as messages once per vector, one vector late."""
    sp = sr * 60 / bpm
    pos = start + np.arange(n) / sp
    if loop:
        a, b = loop
        pos = np.where(pos >= b, a + (pos - a) % (b - a), pos)
    pl = np.ones(n) if play is None else play.astype(float)
    in1 = np.where(pl > 0, pos - np.floor(pos), 0)
    idx = np.maximum(np.arange(n) // 64 * 64 - lag, 0)
    return np.stack([in1, pos[idx], pl[idx], np.full(n, sp)]), pos


def t_clock():
    f = seedfield()
    for bpm in (90, 120, 173):
        ins, pos = transport(SR * 4, bpm)
        e = Eng(1, ratemode=0, rate=12)
        o = e.run(SR * 4, ins=ins)
        t = np.flatnonzero(o[2] > 0.5)
        q = pos[t] * 4
        late = (q - np.floor(q + 1e-9)) / 4 * (SR * 60 / bpm)
        n = int(np.floor(pos[-1] * 4))
        ok(len(t) >= n and np.all(late < 130) and np.all(late[2:] < 1.01), f"1/16 ticks on the grid at {bpm} BPM", f"{len(t)} ticks, {n} grid points after the first")
    ins, pos = transport(SR * 8, 120, loop=(1, 3))
    e = Eng(1, ratemode=0, rate=12)
    t = np.flatnonzero(e.run(SR * 8, ins=ins)[2] > 0.5)
    ok(abs(len(t) - 32 * 2) <= 2 and np.diff(t).min() > 5000, "loop: no double tick", f"{len(t)} ticks, smallest gap {np.diff(t).min()}")
    e = Eng(1, ratemode=0, rate=12)
    t = np.flatnonzero(e.run(SR * 4, in4=24000.0)[2] > 0.5)
    ok(len(t) in (31, 32) and np.abs(np.diff(t) - 6000).max() <= 1, "stopped: the synced clock runs on at the last tempo", len(t))
    e = Eng(1, ratehz=8)
    t = np.flatnonzero(e.run(SR * 4)[2] > 0.5)
    ok(np.all(np.abs(np.diff(t) - 6000) <= 1), "free 8 Hz", f"{len(t)} ticks")
    for rate, want in ((12, 8), (15, 8), (17, 12), (18, 8)):
        e = Eng(1, ratemode=0, rate=rate)
        c = int((e.run(SR * 2, in4=24000.0)[3] > 0.5).sum()) / 2
        ok(abs(c - want) <= 1, f"'= Rate' at division {rate}: snapshots per second", f"{c} (want {want})")
    for hz in (4, 20, 128):
        e = Eng(1, ratehz=hz)
        c = int((e.run(SR * 2)[3] > 0.5).sum()) / 2
        ok(c <= 12.5 and c >= min(hz, 6) - 1, f"'= Rate' free at {hz} Hz", f"{c} per s")
    # Notes: only a note ticks, and it takes a snapshot at once; Hold keeps the picture
    e = Eng(1, ratemode=2)
    o = e.run(SR, in4=24000.0)
    ok((o[2] > 0.5).sum() == 0 and e.gen == 0, "Notes: without a note nothing moves")
    for k in range(5):
        e.set(notereq=k + 1)
        e.run(100)
    ok(e.gen == 5 and e.snaps == 6, "Notes: one generation and one snapshot per note", f"gen {e.gen}, snapshots {e.snaps}")
    e.set(hold=1, notereq=9)
    e.run(100)
    ok(e.gen == 5, "Notes: Hold keeps the picture")
    # odd values from the host: the picture still moves, and it is published
    for bad in (0.0, 1e9, np.inf, np.nan, 8.0, -5.0):
        e = Eng(1, ratemode=0, rate=12)
        e.run(SR * 4, in4=bad)
        ok(5 <= e.gen <= 300 and e.head()[2] > 3, f"tempo value {bad}: the picture moves and is published", f"gen {e.gen}, pictures {e.head()[2]}")
    a = np.zeros((4, SR * 2))
    a[1], a[3] = np.nan, 24000
    a[2, 1000:5000] = 1
    e = Eng(1, ratemode=0, rate=12)
    e.run(SR * 2, ins=a)
    ok(e.gen > 8, "a song position that is no number does not stop the clock", e.gen)


def freq(x, lo=20, hi=3000):
    """Fundamental by autocorrelation with parabolic refinement."""
    x = x - x.mean()
    n = len(x)
    X = np.fft.rfft(x * np.hanning(n), 4 * n)
    ac = np.fft.irfft(np.abs(X) ** 2)[: n // 2]
    a, b = int(SR / hi), min(int(SR / lo), n // 2 - 2)
    pk = [i for i in range(max(a, 2), b) if ac[i] > ac[i - 1] and ac[i] >= ac[i + 1] and ac[i] > 0.9 * ac[a:b].max()]
    i = pk[0]
    d = (ac[i - 1] - ac[i + 1]) / (2 * (ac[i - 1] - 2 * ac[i] + ac[i + 1]))
    return SR / (i + d)


def t_sound():
    f = seedfield()
    # held field, no exposure, no limiting: check the wave against a direct readout of the cells
    e = Eng(1, ratehz=100, hold=0, expo=0, drive=0, smooth=1)
    e.run(48000)
    e.set(hold=1)
    for wh in ((16, 16), (64, 1), (1, 64), (7, 13), (64, 64)):
        e.set(winx=40, winy=40, winw=wh[0], winh=wh[1])
        e.run(4800)
        o = e.run(48000)[0]
        fr = freq(o)
        ok(abs(1200 * np.log2(fr / 65.406)) < 8, f"Key: {wh[0]} x {wh[1]} sounds at 65.4 Hz", f"{fr:.2f}")
    # exact wave: read a full period back and compare with the cells (Smooth 0: steps)
    e.set(winw=4, winh=4, smooth=0)
    e.run(20000)
    o = e.run(20000)[0]
    cells = e.field()[40:44, 40:44].ravel() * 2.0 - 1
    n = int(SR / 65.406)
    best = 0
    ideal = cells[(np.arange(n * 3) * 65.406391 / SR * 16 % 16).astype(int)]
    ideal = np.tile(cells, 400)[((np.arange(40000) * 65.406391 / SR * 16) + 0.5).astype(int)]
    dc, x1, y1 = np.exp(-2 * np.pi * 10 / SR), 0.0, 0.0
    flt = np.empty(40000)
    for i, v in enumerate(ideal):
        y1 = v - x1 + dc * y1
        x1 = v
        flt[i] = y1
    ideal = flt[39 * n:42 * n]
    for sh in range(0, 2 * n):
        seg = o[sh:sh + n * 3]
        best = max(best, np.corrcoef(seg, ideal)[0, 1])
    ok(best > 0.985, "4 x 4, Smooth 0: the wave is the cells in order", f"correlation {best:.4f}")
    e.set(pmode=1, winw=8, winh=8)
    e.run(20000)
    o = e.run(48000)[0]
    per = o[64:1064] - o[:1000]
    ok(np.abs(per).max() < 0.02, "Size: 8 x 8 repeats every 64 samples exactly", f"{np.abs(per).max():.4f}")
    # Smooth: no jump above 0
    e.set(pmode=0, winw=4, winh=4, pitch=24)
    big = {}
    for s in (0, 0.2, 1):
        e.set(smooth=s)
        e.run(20000)
        big[s] = np.abs(np.diff(e.run(20000)[0])).max()
    ok(big[0] > 5 * big[0.2] > 5 * big[1], "Smooth: edges get softer", {k: round(float(v), 4) for k, v in big.items()})


def t_levels():
    f = seedfield()
    top = {}
    for (w, h), drive, att in (((16, 16), 24, 0), ((64, 1), 24, 0), ((64, 64), 24, 0), ((64, 1), 24, 0.3)):
        e = Eng(1, ratehz=64, expo=0, drive=drive, winw=w, winh=h, limatt=att, width=0.7)
        e.run(24000)
        o = e.run(SR * 3)[:2]
        top[(w, h, att)] = 20 * np.log10(np.abs(o).max())
    ok(all(v <= -0.999 for k, v in top.items() if k[2] == 0), "limiter with immediate attack never passes -1 dBFS", {str(k): round(float(v), 2) for k, v in top.items()})
    e = Eng(1, ratehz=8, expo=0, drive=0)
    e.run(24000)
    o = e.run(SR * 2)[0]
    ok(abs(20 * np.log10(np.sqrt((o ** 2).mean())) + 14) < 2, "raw level at Drive 0 is about -14 dBFS rms (as Drive 6 before)", round(20 * np.log10(np.sqrt((o ** 2).mean())), 2))
    e = Eng(1, outdb=-70, expo=0)
    e.run(SR)
    ok(np.abs(e.run(1000)[:2]).max() < 1e-4, "Out at -70 dB is silent", float(np.abs(e.run(10)[:2]).max()))
    e = Eng(1, width=0.0, expo=0)
    e.run(SR)
    o = e.run(1000)
    ok(np.array_equal(o[0], o[1]), "Width 0: both channels equal")
    for st, name in ((0, "Shift"), (1, "Mirror"), (2, "Drift"), (3, "Columns")):
        for (w, h) in ((16, 16), (64, 1), (1, 20), (9, 31), (150, 150)):
            rhos, lev = [], []
            for k in range(8):
                e = Eng(k + 1, width=1.0, expo=0, stereo=st, winw=w, winh=h, winx=10 + 12 * k, winy=60, ratehz=50, hold=0)
                e.run(SR)
                e.set(hold=1)
                e.run(SR // 2)
                o = e.run(SR // 2)
                if o[0].std() > 0.01 and o[1].std() > 0.01:
                    rhos.append(np.corrcoef(o[0], o[1])[0, 1])
                    lev.append(20 * np.log10(o[1].std() / o[0].std()))
            r = float(np.mean(np.abs(rhos)))
            lim = 1.01 if st == 2 else 0.9 if h == 1 or w == 1 else 0.5
            ok(r < lim and max(map(abs, lev)) < 1.5, f"Width 100 % ({name}), {w} x {h}: channels differ, same level",
               f"mean |r| {r:.2f}, level difference up to {max(map(abs, lev)):.2f} dB")
    # Drift: the sides move against each other all the time, and the pitch stays
    for pm in (0, 1):
        e = Eng(3, width=1.0, expo=0, stereo=2, winw=12, winh=9, ratehz=50, drive=0, pmode=pm)
        e.run(SR)
        e.set(hold=1)
        e.run(SR // 2)
        rh = []
        for _ in range(16):
            o = e.run(SR // 2)
            rh.append(np.corrcoef(o[0], o[1])[0, 1])
        ok(min(rh) < 0.3 and max(rh) - min(rh) > 0.3, f"Drift ({'Size' if pm else 'Key'}): the stereo image moves", f"r {min(rh):.2f} .. {max(rh):.2f}")
        want = SR / 108 if pm else 65.406
        cents = [1200 * np.log2(freq(e.run(SR // 2)[c]) / want) for c in (0, 1) for _ in range(8)]
        ok(max(map(abs, cents)) < 14, "Drift: within a few cents of the pitch", f"{min(cents):.1f} .. {max(cents):.1f}")
    # Place: left / right turns the other side down, up / down sets the depth of the drift
    def place(x, y, w=16, h=16, width=1.0, pm=0):
        e = Eng(3, width=width, stereo=4, ratehz=50, winx=x, winy=y, winw=w, winh=h, drive=0, pmode=pm, expo=0)
        e.run(SR * 2)
        e.set(hold=1)
        e.run(SR)
        lev, rr = [], []
        for _ in range(16):
            o = e.run(SR // 2)
            lev.append(20 * np.log10(o[1].std() / o[0].std()))
            rr.append(np.corrcoef(o[0], o[1])[0, 1])
        return float(np.mean(lev)), float(min(rr))
    L0, R0, M0 = place(2, 72), place(142, 72), place(72, 72)
    ok(-11 < L0[0] < -8 and 8 < R0[0] < 11 and abs(M0[0]) < 0.4, "Place: left and right pan, never all the way", f"{L0[0]:.1f} {M0[0]:.1f} {R0[0]:.1f} dB")
    T0, B0 = place(72, 2), place(72, 142)
    ok(T0[1] < 0.3 and M0[1] < 0.75 and T0[1] < B0[1] and B0[1] > 0.5, "Place: wide at the top, also in the middle, narrow at the bottom", f"smallest r {T0[1]:.2f} {M0[1]:.2f} {B0[1]:.2f}")
    ok(abs(place(0, 0, 160, 160)[0]) < 0.4, "Place: the whole field stays in the middle")
    e = Eng(3, width=1.0, stereo=4, ratehz=8, drive=24)
    e.run(SR)
    for x in (2, 72, 142):
        e.set(winx=x)
        e.run(SR // 2)
        o = e.run(SR)[:2]
        ok(20 * np.log10(np.abs(o).max()) <= -0.999 and 20 * np.log10(np.abs(o).max(axis=1).max()) > -1.5, f"Place at x {x}, Drive 24: the louder side is as loud as in the middle", round(float(20 * np.log10(np.abs(o).max())), 2))
    e = Eng(3, width=1.0, stereo=4, ratehz=8, drive=0, smooth=1)
    e.run(SR)
    e.set(hold=1)
    e.run(SR)
    ref = np.abs(np.diff(e.run(SR)[:2], axis=1)).max()
    top = 0.0
    for k in range(60):
        e.set(winx=2 + 2 * k, winy=10 + 2 * k)
        top = max(top, np.abs(np.diff(e.run(240)[:2], axis=1)).max())
    ok(top < 4 * ref, "Place: a fast drag adds no jumps", f"{top:.4f} against {ref:.4f}")
    # no bend of the pitch in a drag from the bottom to the top
    e = Eng(3, width=1.0, stereo=4, ratehz=8, winy=140, hold=0)
    e.run(SR)
    e.set(hold=1)
    e.run(SR // 2)
    e.set(winy=2)
    e.run(1200)
    c = [1200 * np.log2(freq(e.run(SR // 8)[k]) / 65.406) for k in (0, 1) for _ in range(4)]
    ok(max(map(abs, c)) < 45, "Place: a jump from the bottom to the top bends the pitch by less than a quarter tone", f"{min(c):.0f} .. {max(c):.0f} cents")
    for st in range(5):
        e = Eng(3, width=0.0, stereo=st, ratehz=8)
        e.run(SR)
        o = e.run(SR)
        ok(np.abs(o[0] - o[1]).max() < 1e-9, f"Stereo {st}, Width 0: mono")
    # no click while Width or the model changes slowly: Mirror keeps the register of the left side
    e = Eng(3, width=1.0, stereo=1, winw=60, winh=10, ratehz=50, pmode=1, drive=0)
    e.run(SR)
    e.set(hold=1)
    e.run(SR)
    o = e.run(600 * 20)
    A, B = (np.abs(np.fft.rfft(x - x.mean())) for x in o[:2])
    ok(np.corrcoef(A, B)[0, 1] > 0.999, "Mirror: both sides have the same spectrum (so the same register)", f"{np.corrcoef(A, B)[0, 1]:.4f}")
    # the right side at 100 % is the same window, read column by column
    e = Eng(3, width=1.0, expo=0, stereo=3, winw=12, winh=9, pmode=1, ratehz=50, drive=0)
    e.run(SR)
    e.set(hold=1)
    e.run(SR)
    o = e.run(108 * 4)
    c = e.field()[72:81, 72:84] * 2.0 - 1
    def fits(x, v):
        v = v - v.mean()
        x = x[:108] - x[:108].mean()
        return max(np.corrcoef(np.roll(v, k), x)[0, 1] for k in range(108))
    ok(fits(o[0], c.ravel()) > 0.97 and fits(o[1], c.T.ravel()) > 0.97, "left = rows, right = columns of the window", f"{fits(o[0], c.ravel()):.3f} {fits(o[1], c.T.ravel()):.3f}")


def t_gestures():
    f = seedfield()
    # a jump to a new place waits for the running fade, then the new window sounds without a click
    e = Eng(1, ratehz=8, expo=0, drive=0, smooth=1)
    e.run(SR)
    e.set(hold=1)
    steps = []
    for k in range(40):
        e.set(winx=20 + 2 * k, winy=60)
        steps.append(np.abs(np.diff(e.run(240)[0])).max())
    ref = np.abs(np.diff(e.run(SR)[0])).max()
    ok(max(steps) < 3 * ref, "a fast drag adds no jumps", f"{max(steps):.4f} against {ref:.4f}")
    e.run(SR)
    h = e.head()
    ok(tuple(h[4:8]) == (98, 60, 16, 16), "header shows the sounding window", list(h[4:8]))
    e.set(winx=159, winw=64, winy=159, winh=64)
    e.run(4000)
    ok(tuple(e.head()[4:8]) == (96, 96, 64, 64), "the window stays inside the field", list(e.head()[4:8]))
    e.set(winx=30, winw=160, winy=2, winh=160)
    e.run(4000)
    ok(tuple(e.head()[4:8]) == (0, 0, 160, 160), "the window can be the whole field", list(e.head()[4:8]))
    ok(np.abs(e.run(SR)[0]).max() > 0.05, "the whole field sounds")
    # Expo: new territory is silent, then opens by 1/K per snapshot
    e = Eng(1, ratehz=8, expo=4, drive=0)
    e.run(SR * 2)
    ok(abs(e.head()[8] - 1) < 1e-6, "exposure full after a while", float(e.head()[8]))
    e.set(winx=5, winy=5)
    e.run(1000)
    v0 = float(e.head()[8])
    e.run(6000 * 2)
    v1 = float(e.head()[8])
    ok(v0 < 0.3 and v0 < v1 < 1, "exposure starts low and grows", f"{v0:.2f} then {v1:.2f}")
    # Hold, Step, Reseed
    e = Eng(1, ratehz=8)
    e.run(SR)
    e.set(hold=1)
    e.run(100)
    g0, s0 = e.gen, e.snaps
    e.run(SR)
    ok(e.gen == g0 and e.snaps > s0, "Hold: the field stands, snapshots go on", f"gen {g0}, snapshots {s0} -> {e.snaps}")
    s1 = e.snaps
    e.set(stepreq=1)
    e.run(2)
    ok(e.gen == g0 + 1 and e.snaps == s1 + 1, "Step: one generation, one snapshot at once")
    e.set(hold=0, stepreq=2)
    e.run(2)
    ok(e.gen == g0 + 1, "Step does nothing while running")
    e.set(reseed=1)
    e.run(1)
    ok(e.gen == 0 and np.array_equal(e.field(), f), "Reseed: the seed picture at once")
    f2 = seedfield(9)
    e.kept(f2, 1)
    e.set(loadreq=1)
    e.run(1)
    ok(np.array_equal(e.field(), f2), "restore: the kept picture at once")
    LIB.eng_wipe(e.e)
    e.run(SR // 5)
    ok(e.field()[0, 0] == 1, "guard: a lost field is built again")
    e = Eng(5, ratehz=100)
    e.run(1)
    ok(np.array_equal(e.field(), seedfield(5)), "the picture is there on the first sample, without the script")
    e.set(autoseed=0)
    e.run(SR // 10)
    e.set(seed=6)
    e.run(SR // 10)
    ok(not np.array_equal(e.field(), seedfield(6)), "Restart on Seed off: a new Seed alone changes nothing")
    e.set(autoseed=1)
    e.run(SR // 10)
    ok(e.gen > 0 and not np.array_equal(e.field(), seedfield(6)), "switching the setting on restarts nothing")
    e.set(reseed=1)
    e.run(1)
    ok(np.array_equal(e.field(), seedfield(6)), "Reseed then uses it")


def t_seed():
    """Restart on Seed, Gap, the four patterns."""
    for gap, pat in ((27, 0), (27, 1), (9, 1), (100, 0), (100, 1), (40, 2), (12, 3), (2, 1), (2, 0)):
        e = Eng(4, gap=gap, pattern=pat)
        e.run(1)
        f = seedfield(4, gap, pat)
        ok(np.array_equal(e.field(), f) and (f == 0).sum() > 0, f"Gap {gap}, pattern {pat}: the expected picture", f"{int((f == 0).sum())} dead cells")
    for kw in (dict(seed=8), dict(gap=13), dict(pattern=3)):
        e = Eng(2, ratehz=0.25)
        e.run(SR // 10)
        e.set(**kw)
        e.run(2)
        ok(np.array_equal(e.field(), seedfield(**{"k": kw.get("seed", 2), "gap": kw.get("gap", 27), "pattern": kw.get("pattern", 0)})), f"{kw}: a new picture at once")
    e = Eng(2, ratehz=0.25)
    e.run(SR // 10)
    e.set(hold=1, seed=20)
    e.run(2)
    ok(np.array_equal(e.field(), seedfield(20)), "also while Hold is on")
    h, n = e.head()[2], 0
    for k in range(200):
        e.set(seed=100 + k)
        c0 = e.snaps
        e.run(48)
        n += e.snaps > c0
    e.run(SR // 10)
    ok(4 <= n <= 6 and np.array_equal(e.field(), seedfield(299)), "fast Seed changes: at most 25 restarts a second, the last one counts", f"{n} in 0.2 s")


def swept(a, b, n):
    """The cells a square brush of n touches on the way from a to b, by fine steps (a second version)."""
    m = np.zeros((160, 160), bool)
    o = n // 2
    for t in np.linspace(0, 1, 4001):
        x, y = a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])
        x0, y0 = int(np.ceil(x - o - 0.5 - 1e-9)), int(np.ceil(y - o - 0.5 - 1e-9))
        x1, y1 = int(np.floor(x - o + n - 0.5 + 1e-9)), int(np.floor(y - o + n - 0.5 + 1e-9))
        m[max(y0, 2):min(y1, 157) + 1, max(x0, 2):min(x1, 157) + 1] = True
    return m


def t_surv():
    """Survival between whole numbers."""
    def rnds(seed, n):
        st, out = seed * 6271 + 91, []
        for _ in range(n):
            st = st * 48271 % (2**31 - 1)
            out.append(st / (2**31 - 1))
        return out
    for sv in (5.0, 5.09, 5.5, 5.93, 6.08, 6.5, 7.3, 7.95, 8.0):
        e = Eng(3, ratehz=100, surv=sv)
        e.run(1)
        fl, fr = int(sv), min(max((sv - int(sv) - 0.1) / 0.8, 0), 1)
        fr = 1 - (1 - fr) ** 3 if fl == 5 else fr
        g, k, bad, rn = seedfield(3), 0, 0, rnds(3, 60)
        while k < 60:
            e.run(1)
            if e.gen > k:
                g = model_step(g, 0, fl + (rn[k] < fr))
                k += 1
                bad += int((e.field() != g).sum())
        ok(bad == 0, f"Survival {sv}: 60 generations equal to the model, the chance is {fr:.2f}", f"{bad} cells wrong")
    act = {}
    for sv in (5, 5.2, 5.35, 5.5, 5.65, 5.8, 6, 6.5, 7, 7.5, 8):
        a = []
        for k in (1, 2, 3):
            e = Eng(k, ratehz=100, surv=sv)
            e.run(SR * 4)
            f = []
            for _ in range(60):
                g = e.field().copy()
                e.run(480)
                f.append((e.field() != g).mean())
            a.append(np.mean(f))
        act[sv] = round(float(np.mean(a)), 3)
    ok(act[5] < act[5.35] < act[5.65] < act[6] and act[5.5] > act[5] * 1.8, "between 5 and 6 the picture wakes up step by step", act)
    runs = []
    for _ in range(2):
        e = Eng(5, ratehz=100, surv=5.6)
        e.run(SR)
        e.set(reseed=1)
        e.run(SR)
        runs.append((e.gen, e.field().copy()))
    e.set(reseed=2)
    e.run(1)
    while e.gen < runs[0][0]:
        e.run(1)
    ok(np.array_equal(runs[0][1], runs[1][1]) and np.array_equal(e.field(), runs[0][1]), "the same Seed gives the same run, after every Reseed")


def t_draw():
    e = Eng(1, ratehz=0.25, hold=1)
    e.run(SR // 10)
    q = 0
    for a, b, n, v in (((80, 80), (80, 80), 1, 0), ((20, 20), (60, 33), 4, 0), ((60, 33), (20, 20), 4, 1), ((1, 1), (159, 141), 48, 0), ((100, 10), (30, 150), 7, 1),
                       ((10, 50), (150, 50), 3, 0), ((50, 10), (50, 150), 10, 1), ((0, 0), (159, 0), 1, 0)):
        want = e.field().copy()
        m = swept(a, b, n)
        want[m] = v
        q += 1
        e.set(drawa=a[1] * 160 + a[0], drawb=b[1] * 160 + b[0], brush=n, drawval=v, drawreq=q)
        e.run(1)
        bad = int((e.field() != want).sum())
        ok(bad == 0, f"stroke {a} to {b}, brush {n}, {'draw' if v else 'erase'}", f"{bad} cells differ, {int(m.sum())} touched")
    ok(np.array_equal(e.field() > 0, e.age() > 0), "ages follow the drawn cells")
    ok(e.field()[:2].min() == 1 and e.field()[:, -2:].min() == 1, "the ring cannot be erased")
    e.set(drawa=20 * 160 + 20, drawb=20 * 160 + 25, brush=30, drawval=0, drawreq=90)
    e.set(winx=16, winy=16, winw=12, winh=12)
    e.run(SR)
    ok(np.abs(e.run(2000)[0]).max() < 1e-4, "an erased window is silent, in Hold too")
    h = e.head()[2]
    e.set(drawa=20 * 160 + 20, drawb=20 * 160 + 20, brush=5, drawval=1, drawreq=91)
    e.run(SR // 4)
    ok(np.abs(e.run(2000)[0]).max() > 0.05 and e.head()[2] == h + 1, "drawing into it sounds and is published, in Hold too")
    e = Eng(1, ratehz=8)
    e.run(SR)
    g = e.gen
    for k in range(100):
        e.set(drawa=12000 + k, drawb=12001 + k, brush=8, drawval=k % 2, drawreq=k + 1)
        e.run(480)
    ok(e.gen - g in (7, 8, 9), "drawing does not slow the clock down", e.gen - g)


def t_transpose():
    """Size: Pitch transposes, C1 (36) = one cell per sample."""
    for m, st in ((36, 0), (48, 12), (24, -12), (43, 7), (30, -6), (60, 24)):
        e = Eng(3, pmode=1, winw=8, winh=8, ratehz=50, drive=0, expo=0, pitch=m, width=0)
        e.run(SR)
        e.set(hold=1)
        e.run(SR)
        # the sound lies on multiples of the wanted pitch (a little aliasing at odd ratios), and not on those of its double alone
        want = SR / 64 * 2 ** (st / 12)
        x = e.run(SR * 2)[0]
        F = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2
        fr = np.fft.rfftfreq(len(x), 1 / SR)
        k = np.round(fr / want)
        near = (np.abs(fr - k * want) < 3) & (k > 0)
        on, odd = F[near & (fr < 6000)].sum() / F[(fr > 20) & (fr < 6000)].sum(), F[near & (k % 2 == 1) & (fr < 6000)].sum() / F[near & (fr < 6000)].sum()
        ok(on > 0.9 and odd > 0.02, f"Size at {m}: {st:+d} semitones", f"{100 * on:.1f} % of the energy on multiples of {want:.1f} Hz, {100 * odd:.0f} % on the odd ones")
    e = Eng(3, pmode=1, winw=8, winh=8, ratehz=50, drive=0, expo=0, pitch=36, smooth=0, width=0)
    e.run(SR)
    e.set(hold=1)
    e.run(20000)
    o = e.run(20000)[0]
    ok(np.abs(o[64:10064] - o[:10000]).max() < 0.02, "Size at C1: exactly 64 samples per pass, as before", f"{np.abs(o[64:10064] - o[:10000]).max():.4f}")
    e = Eng(3, pmode=1, ratehz=8, drive=0, width=0)
    e.run(SR)
    top, ref = 0.0, np.abs(np.diff(e.run(SR)[0])).max()
    for k in range(36, 61):
        e.set(pitch=k)
        top = max(top, np.abs(np.diff(e.run(2000)[0])).max())
    ok(top < 2.5 * ref + 0.05, "playing the keyboard in Size makes no jumps beyond the wave's own", f"{top:.3f} against {ref:.3f}")


def imgfield(k):
    """A dropped image as the script writes it: any cells, the ring alive."""
    f = (np.random.default_rng(k).random((160, 160)) < 0.5).astype(np.uint8)
    f[:2] = f[-2:] = 1
    f[:, :2] = f[:, -2:] = 1
    return f


def t_image():
    """A dropped image is the start picture until Seed, Gap or Pattern changes."""
    a, b = imgfield(1), imgfield(2)
    e = Eng(4, ratehz=8)
    e.run(SR // 4)
    e.img(a, 1)
    e.set(imgreq=1)
    e.run(1)
    ok(np.array_equal(e.field(), a) and e.gen == 0, "a dropped image starts at once")
    ok(np.array_equal(e.age() > 0, a > 0), "its cells have an age")
    for what, kw in (("Reseed", dict(reseed=7)), ("Reseed In", dict(reseedin=0.9))):
        e.run(SR // 2)
        g = e.gen
        e.set(**kw)
        e.run(2)
        ok(g > 2 and e.gen == 0 and np.array_equal(e.field(), a), f"{what}: the image again")
    e.img(b, 0)
    e.run(SR // 4)
    ok(not np.array_equal(e.field(), b), "writing the other channel alone changes nothing")
    e.set(imgreq=2)
    e.run(1)
    ok(np.array_equal(e.field(), b), "a second image replaces the first")
    LIB.eng_wipe(e.e)
    e.run(SR // 5)
    e.set(hold=1, reseed=8)
    e.run(1)
    ok(np.array_equal(e.field(), b), "guard, and Reseed in Hold: the image")
    e.set(hold=0)
    for kw, want in ((dict(seed=9), dict(k=9)), (dict(gap=14), dict(k=9, gap=14)), (dict(pattern=2), dict(k=9, gap=14, pattern=2))):
        e.img(a, 1)
        e.set(imgreq=e_next())
        e.run(SR // 4)
        e.set(**kw)
        e.run(2)
        ok(np.array_equal(e.field(), seedfield(**want)), f"a new {next(iter(kw))} takes the image away and restarts")
        e.run(SR // 4)
        e.set(reseed=e_next())
        e.run(1)
        ok(np.array_equal(e.field(), seedfield(**want)), "Reseed then starts from Seed")
        g = e.gen
        e.run(SR // 4)
        g = e.gen
        e.set(imgreq=0)
        e.run(1)
        ok(e.gen >= g > 0, "the script's imgreq 0 afterwards restarts nothing", f"{g} -> {e.gen}")
    # On Seed off: the running picture stays, the next Reseed is the seed
    e = Eng(4, ratehz=8, autoseed=0)
    e.run(100)
    e.img(a, 1)
    e.set(imgreq=1)
    e.run(SR)
    g = e.gen
    e.set(seed=9, imgreq=0)
    e.run(10)
    ok(e.gen >= g > 5, "On Seed off: a new Seed (and imgreq 0 in the same sample) restarts nothing")
    e.set(reseed=1)
    e.run(1)
    ok(np.array_equal(e.field(), seedfield(9)), "the next Reseed starts from the new Seed")
    # taking the image away (undo of a drop) goes back to the seed
    e.set(imgreq=3)
    e.img(a, 1)
    e.run(SR // 4)
    e.set(imgreq=0)
    e.run(1)
    ok(np.array_equal(e.field(), seedfield(9)), "imgreq 0 (undo of a drop): the seed picture at once")
    # load order: values, one reseed, the image last
    e = Eng(1, ratehz=8)
    e.run(1000)
    e.img(a, 1)
    e.set(seed=49, gap=2, pattern=1)
    e.set(reseed=1)
    e.set(imgreq=1)
    e.run(SR // 5)
    e.set(reseed=2)
    e.run(1)
    ok(np.array_equal(e.field(), a), "load: values, reseed and image together: the image wins and stays")
    # a buffer that is not written yet
    e = Eng(6, ratehz=8)
    e.run(1000)
    e.set(imgreq=1)
    e.run(1)
    ok(np.array_equal(e.field(), seedfield(6)), "an image that is not there: the seed picture")
    # an engine that starts anew while an image is set
    e = Eng(6, ratehz=8)
    e.img(a, 1)
    e.set(imgreq=1)
    e.run(1)
    ok(np.array_equal(e.field(), a), "a restarted engine takes the image on its first sample")
    ins, pos = transport(SR * 4, 120, loop=(0, 1))
    e = Eng(1, ratemode=0, rate=12, replay=1)
    e.img(a, 1)
    e.set(imgreq=1)
    e.run(2 * SR // 5, ins=ins[:, :2 * SR // 5])
    x = e.field().copy()
    e.run(SR // 2, ins=ins[:, 2 * SR // 5:2 * SR // 5 + SR // 2])
    ok(np.array_equal(x, e.field()), "Restart on Play: every loop pass starts from the image")


def level(x, w=480):
    """Level of x in windows of w samples, dB."""
    return 10 * np.log10((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(axis=1) + 1e-12)


def t_dynamics():
    """Pump and Boom: depth, grid, pitch of the sub-bass, ceiling, no jumps."""
    def rng(**kw):
        e = Eng(1, ratemode=0, **kw)
        e.run(SR * 2, in4=24000.0)
        o = e.run(SR * 6, in4=24000.0)
        v = level(o[0])
        return np.percentile(v, 95) - np.percentile(v, 5), o
    for drive in (0, 12, 24):
        got = {p: round(float(rng(drive=drive, pump=p)[0]), 1) for p in (-1, 1)}
        ok(all(15 < v < 28 for v in got.values()), f"Pump: as deep at Drive {drive} as elsewhere", got)
    for kw in (dict(), dict(drive=24, stereo=4, width=1, winx=2), dict(rate=12, drive=12), dict(ratemode=1, ratehz=30, drive=24), dict(pmode=1, winw=1, winh=1)):
        for pump, boom in ((0, 1), (1, 1), (-1, 1), (1, 0), (-1, 0)):
            e = Eng(1, pump=pump, boom=boom, **{"ratemode": 0, **kw})
            e.run(SR, in4=24000.0)
            pk = np.abs(e.run(SR * 3, in4=24000.0)[:2]).max()
            ok(pk <= 0.8913, f"ceiling holds: {kw}, Pump {pump}, Boom {boom}", round(float(20 * np.log10(pk + 1e-9)), 2))
    # Pump only turns down
    e0, e1 = Eng(1, ratemode=0), Eng(1, ratemode=0, pump=1)
    a, b = e0.run(SR * 3, in4=24000.0)[0], e1.run(SR * 3, in4=24000.0)[0]
    ok(np.all(level(b) <= level(a) + 1e-6), "Pump never makes it louder")
    # hits at most 2 per beat (Sync), 4 per second (Free); every note
    def hits(e, n, in4=24000.0):
        c, last = 0, LIB.eng_hit(e.e)
        for _ in range(n // 64):
            e.run(64, in4=in4)
            now = LIB.eng_hit(e.e)
            c, last = c + (now < last), now
        return c
    for kw, sec, want in ((dict(ratemode=0, rate=5), 8, (12, 12)), (dict(ratemode=0, rate=12), 8, (32, 32)), (dict(ratemode=0, rate=18), 8, (32, 32)), (dict(ratemode=0, rate=0), 8, (4, 4)), (dict(ratemode=1, ratehz=100), 8, (24, 26)), (dict(ratemode=1, ratehz=3), 8, (23, 25))):
        e = Eng(1, pump=1, drive=24, **kw)
        e.run(SR, in4=24000.0)
        n = hits(e, SR * sec)
        ok(want[0] <= n <= want[1], f"hits in {sec} s at {kw}", f"{n}, want {want}")
    e = Eng(1, ratemode=2, pump=1, drive=24)
    e.run(SR)
    n = 0
    for k in range(6):
        e.set(notereq=k + 1)
        n += hits(e, SR // 2)
    ok(n == 6, "Notes: every note is a hit", n)
    # the sub-bass: the pitch of the sound, moved by octaves into 40..80 Hz, exactly in tune
    def octaves(f):
        return 40 * 2 ** ((np.log2(f / 40)) % 1)
    for kw, f0 in ((dict(pitch=36), 65.406), (dict(pitch=48), 130.813), (dict(pitch=43), 97.999), (dict(pmode=1), SR / 256), (dict(pmode=1, winw=87, winh=48, pitch=36), SR / (87 * 48)), (dict(pmode=1, winw=4, winh=4), SR / 16)):
        e = Eng(1, ratemode=0, rate=0, boom=1, pump=1, drive=0, **kw)
        e.run(SR * 2, in4=24000.0)
        x = e.run(SR * 4, in4=24000.0)[0]
        F = np.abs(np.fft.rfft(x * np.hanning(len(x)), 8 * len(x)))
        fr = np.fft.rfftfreq(8 * len(x), 1 / SR)
        m = (fr > 35) & (fr < 90)
        f = fr[m][F[m].argmax()]
        ok(abs(1200 * np.log2(f / octaves(f0))) < 25, f"Boom at {kw}: {octaves(f0):.1f} Hz", f"{f:.1f}")
    # the same loudness of the sub-bass whatever Drive does
    lev = []
    for drive in (0, 12, 24):
        e = Eng(1, ratemode=0, rate=0, boom=1, pump=1, drive=drive)
        e.run(SR * 2, in4=24000.0)
        x = e.run(SR * 4, in4=24000.0)[0]
        F, fr = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2, np.fft.rfftfreq(len(x), 1 / SR)
        lev.append(round(10 * np.log10(F[(fr > 30) & (fr < 90)].sum()), 1))
    ok(max(lev) - min(lev) < 4, "Boom keeps its loudness at every Drive", lev)
    # the limiter behind the sub-bass ducks the sound
    q = []
    for boom in (0, 1):
        e = Eng(1, ratemode=0, rate=0, drive=24, boom=boom)
        e.run(SR * 2, in4=24000.0)
        q.append(e.run(SR * 4, in4=24000.0)[0])
    hi = [np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2 for x in q]
    fr = np.fft.rfftfreq(len(q[0]), 1 / SR)
    d = 10 * np.log10(hi[1][fr > 200].sum() / hi[0][fr > 200].sum())
    ok(-8 < d < -0.5, "Boom pushes the sound down", f"{d:.1f} dB above 200 Hz")
    # no hit when Seed, Gap or Pattern is turned; a hit from Reseed
    e = Eng(1, ratemode=1, ratehz=0.25, pump=1, drive=12)
    e.run(SR)
    e.set(seed=5)
    n = hits(e, SR // 2)
    e.set(reseed=1)
    n2 = hits(e, SR // 2)
    ok(n == 0 and n2 == 1, "Seed does not hit, Reseed does", (n, n2))
    # ---- only while something is heard, and only when the sound changes ----
    def run(e, sec):
        return e.run(int(SR * sec), in4=24000.0)[0]
    db = lambda x: float(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9))  # noqa: E731
    def low(x):
        F, fr = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2, np.fft.rfftfreq(len(x), 1 / SR)
        return float(10 * np.log10(F[(fr > 30) & (fr < 90)].sum() + 1e-9))
    for kw, what in ((dict(winx=0, winy=0, winw=2, winh=64), "a window on the ring"), (dict(winw=1, winh=1), "one cell")):
        e = Eng(1, ratemode=0, boom=1, pump=-1, drive=24, **kw)
        run(e, 1)
        x = run(e, 4)
        ok(np.abs(x).max() < 1e-6, f"silence: no Boom from {what}", float(np.abs(x).max()))
    pair = [Eng(1, ratemode=0, boom=b, drive=24, expo=0) for b in (0, 1)]
    for e in pair:
        run(e, 2.2)
        e.set(winx=0, winy=0, winw=2, winh=64)
        run(e, 0.15)
    x, y = run(pair[0], 1), run(pair[1], 1)
    ok(np.abs(x - y).max() < 1e-4, "window dragged into silence: the ringing Boom ends at once", float(np.abs(x - y).max()))
    e = pair[1]
    e.set(winx=72, winy=72, winw=16, winh=16)
    n = hits(e, SR * 2)
    ok(n >= 2, "back to a sound: hits again", n)
    # a window whose cells alternate, at C1 in Size: a tone at half the sample rate, which nobody hears; pairs of cells: 12 kHz
    tone = {}
    for name, step in (("24 kHz", 1), ("12 kHz", 2), ("750 Hz", 32)):
        f = np.ones((160, 160), np.uint8)
        f[2:-2, 2:-2] = (np.arange(2, 158) // step) % 2
        e = Eng(1, ratemode=0, pmode=1, boom=1, hold=1, winx=20, winy=41, winw=64, winh=1)
        e.img(f, 1)
        e.set(imgreq=1)
        tone[name] = low(run(e, 1))
    ok(tone["24 kHz"] < tone["750 Hz"] - 40 and tone["12 kHz"] > tone["750 Hz"] - 6, "Boom: none to a tone at half the sample rate, full to 12 kHz", {k: round(v, 1) for k, v in tone.items()})
    # a standing sound: Hold
    for pump in (1, -1):
        e0, e1 = Eng(1, ratemode=0, drive=12), Eng(1, ratemode=0, drive=12, pump=pump, boom=1)
        for e in (e0, e1):
            run(e, 2)
            e.set(hold=1)
        run(e0, 6), run(e1, 6)
        hits(e0, SR * 4)
        n = hits(e1, SR * 4)
        a, b = run(e0, 2), run(e1, 2)
        ok(n == 0 and abs(db(a) - db(b)) < 0.1 and np.abs(a - b).max() < 0.01, f"Hold: no Boom, full level (Pump {pump:+d})", f"{n} hits, {db(a):.2f} / {db(b):.2f} dB")
    # Survival 5: a picture that mostly stands; Lines with Survival 5 freezes
    e = Eng(1, ratemode=0, pattern=2, surv=5, pump=1, boom=1)
    run(e, 8)
    n = hits(e, SR * 8)
    ok(n == 0, "a frozen picture: no hits", n)
    # change by window, drawing, pitch: all hit at the next tick
    e = Eng(1, ratemode=0, pump=1, boom=1)
    run(e, 2)
    e.set(hold=1)
    run(e, 4)
    for what, kw in (("the window", dict(winx=20)), ("its size", dict(winw=24)), ("the pitch", dict(pitch=43)), ("Pitch Mode", dict(pmode=1))):
        n0 = hits(e, SR * 3)
        e.set(**kw)
        n1 = hits(e, SR * 3)
        ok(n0 == 0 and n1 == 1, f"Hold: {what} changes: one hit, then it stands", (n0, n1))
    e.set(drawa=80 * 160 + 26, drawb=80 * 160 + 38, brush=12, drawval=0, drawreq=5)
    n = hits(e, SR * 3)
    ok(n == 1, "Hold: drawing into the window hits once", n)
    # Notes with Hold: a new pitch is a hit, the same pitch again is not
    e = Eng(1, ratemode=2, pump=1, boom=1, hold=1)
    run(e, 1)
    for k, (m, want) in enumerate(((48, 1), (48, 0), (50, 1), (50, 0), (48, 1))):
        e.set(pitch=m, notereq=k + 1)
        n = hits(e, SR // 2)
        ok(n == want, f"Notes in Hold: note {m} {'hits' if want else 'stands'}", n)
    # Notes: after the last note Pump comes back to the full level
    e0, e1 = Eng(1, ratemode=2), Eng(1, ratemode=2, pump=1)
    for e in (e0, e1):
        e.set(notereq=1)
        run(e, 6)
    a, b = run(e0, 1), run(e1, 1)
    ok(abs(db(a) - db(b)) < 0.1, "Notes: the sound that stands comes back to its full level", f"{db(a):.2f} / {db(b):.2f} dB")
    # a change too small to count, and one that counts
    for cells, want in ((1, 0), (60, 1)):
        e = Eng(1, ratemode=0, pump=1, winw=32, winh=32, hold=1)
        run(e, 4)
        e.set(drawa=85 * 160 + 80, drawb=85 * 160 + 80 + cells - 1, brush=1 if cells == 1 else 12, drawval=1, drawreq=3)
        e.set(drawa=85 * 160 + 80, drawb=85 * 160 + 80 + cells - 1, brush=1 if cells == 1 else 12, drawval=0, drawreq=4)
        n = hits(e, SR * 3)
        ok(n <= want if want == 0 else n == 1, f"{cells} cell(s) changed in a window of 1024: {'no hit' if want == 0 else 'a hit'}", n)
    # one cell in a large window in Size: the pause between its clicks is long, Boom must not stumble
    e = Eng(1, ratemode=0, rate=0, pmode=1, winx=2, winy=2, winw=156, winh=156, surv=8, gap=100, boom=1, drive=12)
    run(e, 3)
    ok(hits(e, SR * 4) >= 1, "a large window in Size still hits")
    # no jumps of the kind that clicks: the hardest hit against the hardest step of the plain sound
    e = Eng(1, ratemode=0, rate=12, boom=1, pump=-1, drive=0, pitch=24, smooth=1)
    e.run(SR, in4=24000.0)
    ref = np.abs(np.diff(e.run(SR * 2, in4=24000.0)[0])).max()
    e = Eng(1, ratemode=0, rate=12, boom=0, pump=0, drive=0, pitch=24, smooth=1)
    e.run(SR, in4=24000.0)
    ref0 = np.abs(np.diff(e.run(SR * 2, in4=24000.0)[0])).max()
    ok(ref < ref0 + 0.06, "hits add no hard jumps", f"{ref:.3f} against {ref0:.3f}")


def cellfield(k, cs, gap=27, pattern=0):
    """The seed picture on n = 160 / cs cells, written a second time: Gap in pixels, ring of 2 cells at 1 pixel, else 1."""
    n, rg, gc = 160 // cs, 2 if cs == 1 else 1, max(2, int(np.floor(gap / cs + 0.5)))
    even, rows = pattern in (1, 3), pattern >= 2
    st = k * 7919 + 13

    def rnd():
        nonlocal st
        st = st * 48271 % (2**31 - 1)
        return st / (2**31 - 1)
    for _ in range(4):
        rnd()
    f = np.ones((n, n), np.uint8)
    for axis in (0, 1):
        p = int(gc * rnd())
        while p < n:
            if axis == 0:
                f[p] = 0
            elif not rows:
                f[:, p] = 0
            u = rnd()
            p += gc if even else max(2, int(np.floor(gc * 2 ** (u - 0.5) + 0.5)))
    return cellring(f, rg)


def cellring(f, rg):
    f[:rg] = f[-rg:] = 1
    f[:, :rg] = f[:, -rg:] = 1
    return f


def cellstep(g, d, s, rg):
    n = len(g)
    p = np.pad(g, 1, mode="edge").astype(int)
    nb = {(dy, dx): p[1 + dy:n + 1 + dy, 1 + dx:n + 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy, dx) != (0, 0)}
    ref = nb[[(-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1)][d]]
    return cellring(np.where(g == 1, ((sum(nb.values()) >= s) | (ref == 1)), ref == 0).astype(np.uint8), rg)


def t_cell():
    """Cell Size 1, 2, 4, 8: the automaton on n x n cells; window, Gap and Brush in pixels."""
    for idx, cs in ((1, 2), (2, 4), (3, 8)):
        n, rg = 160 // cs, 1
        for k, gap, pat in ((1, 27, 0), (4, 100, 0), (9, 2, 1), (5, 40, 2), (7, 14, 3)):
            e = Eng(k, gap=gap, pattern=pat, cell=idx, ratehz=100)
            e.run(1)
            g, bad = cellfield(k, cs, gap, pat), 0
            start = np.array_equal(e.field()[:n, :n], g)
            i = 0
            while i < 30:
                e.run(1)
                if e.gen > i:
                    i += 1
                    g = cellstep(g, 0, 6, rg)
                    bad += int((e.field()[:n, :n] != g).sum())
            ok(start and bad == 0, f"Cell {cs}: seed {k}, Gap {gap}, pattern {pat}: start picture and 30 generations equal to the model", f"{bad} cells wrong")
        empty = [k for k in range(1, 1000, 3) for gap in (100, 2, 27) if not (cellfield(k, cs, gap) == 0).any()]
        ok(not empty, f"Cell {cs}: no seed gives an empty start picture", len(empty))
        # the picture as blocks, the colour classes by cell, the ring of one cell
        e = Eng(3, cell=idx, ratehz=100)
        e.run(SR)
        e.set(hold=1)
        e.run(SR // 4)
        h, p = e.head(), e.pub()
        c = p[int(h[0]) * 25600:(int(h[0]) + 1) * 25600].reshape(160, 160)
        f = e.field()[:n, :n]
        left = np.ones_like(f)
        left[:, 1:] = f[:, :-1]
        want = np.where(f == 0, 0, np.where(left == 1, 2, 1))
        ringm = np.ones_like(f, bool)
        ringm[rg:-rg, rg:-rg] = False
        want[ringm] = 1
        ok(np.array_equal(c, np.kron(want, np.ones((cs, cs)))), f"Cell {cs}: the published picture is blocks of {cs} pixels")
        # the wave: the pixels of the window, row by row; pitch in Size and in Key as at Cell 1
        e.set(winx=41, winy=51, winw=37, winh=23, smooth=0, expo=0, age=1)
        e.run(SR // 4)
        px = np.kron(e.field()[:n, :n], np.ones((cs, cs)))[51:74, 41:78].ravel() * 2 - 1
        t = e.table(37 * 23)
        ok(np.allclose(t, px - px.mean()), f"Cell {cs}: the wave is the window's pixels, 37 x 23", f"largest difference {np.abs(t - (px - px.mean())).max():.1e}")
        e.set(pmode=0, winw=32, winh=16)
        e.run(SR // 2)
        ok(abs(1200 * np.log2(freq(e.run(SR)[0]) / 65.406)) < 8, f"Cell {cs}: Key sounds at the same pitch")
        e.set(pmode=1, winw=16, winh=8)
        e.run(SR // 2)
        o = e.run(SR // 2)[0]
        ok(np.abs(o[128:1128] - o[:1000]).max() < 0.02, f"Cell {cs}: Size repeats after 128 samples (16 x 8 pixels)", f"{np.abs(o[128:1128] - o[:1000]).max():.4f}")
        # exposure counts every cell once per snapshot
        e = Eng(1, cell=idx, ratehz=8, expo=4)
        e.run(SR * 2)
        v = float(e.head()[8])
        e.set(winx=5, winy=100)
        e.run(1000)
        v0 = float(e.head()[8])
        e.run(6000 * 5)
        ok(v == 1 and v0 < 0.5 and e.head()[8] == 1, f"Cell {cs}: Exposure opens over the cells", f"{v:.2f} {v0:.2f} {float(e.head()[8]):.2f}")
        # drawing on whole cells
        e = Eng(1, cell=idx, ratehz=0.25, hold=1)
        e.run(SR // 10)
        q, bad = 0, 0
        for a, b, br, v in (((80, 80), (80, 80), 1, 0), ((30, 40), (100, 70), 12, 1), ((0, 0), (159, 159), 48, 0), ((150, 20), (20, 120), 1, 1)):
            want = e.field()[:n, :n].copy()
            bc = max(1, int(np.floor(br / cs + 0.5)))
            o, A, B = bc // 2, np.array(a) // cs, np.array(b) // cs
            m = np.zeros((n, n), bool)
            # every moment at which the brush just touches a cell lies on one of these (the engine counts a touch as a hit)
            ts = np.unique(np.concatenate([np.linspace(0, 1, 4001)] + [np.arange(2 * abs(d) + 1) / (2 * abs(d)) for d in B - A if d != 0]))
            for tt in ts:
                x, y = A + tt * (B - A)
                x0, y0 = int(np.ceil(x - o - 0.5 - 1e-9)), int(np.ceil(y - o - 0.5 - 1e-9))
                x1, y1 = int(np.floor(x - o + bc - 0.5 + 1e-9)), int(np.floor(y - o + bc - 0.5 + 1e-9))
                m[max(y0, 1):min(y1, n - 2) + 1, max(x0, 1):min(x1, n - 2) + 1] = True
            want[m] = v
            q += 1
            e.set(drawa=a[1] * 160 + a[0], drawb=b[1] * 160 + b[0], brush=br, drawval=v, drawreq=q)
            e.run(1)
            bad += int((e.field()[:n, :n] != want).sum())
        ok(bad == 0, f"Cell {cs}: strokes hit whole cells", f"{bad} cells differ")
        ok(e.field()[0, :n].min() == 1 and e.field()[:n, n - 1].min() == 1, f"Cell {cs}: the ring of one cell stays")
        # an image: a cell is alive if half of its pixels are
        a = imgfield(4)
        e = Eng(1, cell=idx, ratehz=8)
        e.run(100)
        e.img(a, 1)
        e.set(imgreq=1)
        e.run(1)
        want = cellring((a.reshape(n, cs, n, cs).sum(axis=(1, 3)) * 2 >= cs * cs).astype(np.uint8), 1)
        ok(np.array_equal(e.field()[:n, :n], want), f"Cell {cs}: an image is scaled to the cells")
    # a change restarts once, also with On Seed off, from the image too; and the ring is right in every channel
    for auto in (1, 0):
        e = Eng(2, ratehz=100, autoseed=auto)
        e.run(SR // 2)
        seen = []
        for idx in (3, 0, 2, 1, 3):
            e.set(cell=idx)
            e.run(1)
            cs = 1 << idx
            n = 160 // cs
            g = cellfield(2, cs)
            ok0 = e.gen == 0 and np.array_equal(e.field()[:n, :n], g)
            bad, i = 0, 0
            while i < 12:
                e.run(1)
                if e.gen > i:
                    i += 1
                    g = cellstep(g, 0, 6, 2 if cs == 1 else 1)
                    bad += int((e.field()[:n, :n] != g).sum())
            seen.append((ok0, bad))
        ok(all(a and b == 0 for a, b in seen), f"a new Cell Size restarts (On Seed {'on' if auto else 'off'}), the field is right afterwards", seen)
    e = Eng(1, ratehz=8)
    e.run(100)
    a = imgfield(5)
    e.img(a, 1)
    e.set(imgreq=1)
    e.run(SR)
    e.set(cell=2)
    e.run(1)
    ok(np.array_equal(e.field()[:40, :40], cellring((a.reshape(40, 4, 40, 4).sum(axis=(1, 3)) * 2 >= 16).astype(np.uint8), 1)), "a new Cell Size keeps the image")
    e.set(cell=0)
    e.run(1)
    ok(np.array_equal(e.field(), a), "and back to 1 it is the image as before")
    # stays inside the ceiling, no click storm, hits only on a change
    for idx in (1, 2, 3):
        e = Eng(1, ratemode=0, cell=idx, pump=-1, boom=1, drive=24)
        e.run(SR, in4=24000.0)
        pk = np.abs(e.run(SR * 3, in4=24000.0)[:2]).max()
        ok(pk <= 0.8913 and pk > 0.05, f"Cell {1 << idx}: sounds, inside the ceiling", round(float(20 * np.log10(pk)), 2))


REQS = [100]


def e_next():
    REQS[0] += 2
    return REQS[0] + 1


def t_triggers():
    """Reseed In, Hold In, Step In: Schmitt triggers for an LFO (on from 0.6, off from 0.4)."""
    e = Eng(1, ratehz=8, reseedin=0.9, stepin=0.9, holdin=0.0)
    e.run(SR)
    ok(e.gen > 5, "values that are high from the start trigger nothing", e.gen)
    e.set(reseedin=0.1)
    e.run(SR)
    g = e.gen
    e.set(reseedin=0.55)
    e.run(100)
    ok(e.gen >= g, "Reseed In below 0.6: nothing")
    e.set(reseedin=0.65)
    e.run(10)
    ok(e.gen == 0 and np.array_equal(e.field(), seedfield(1)), "Reseed In over 0.6: restart")
    e.run(SR)
    g = e.gen
    for v in (0.45, 0.7, 0.5, 0.9):
        e.set(reseedin=v)
        e.run(100)
    ok(e.gen >= g, "noise between 0.4 and 0.6 does not trigger again", f"{g} -> {e.gen}")
    e.set(reseedin=0.3)
    e.run(3000)
    e.set(reseedin=0.8)
    e.run(10)
    ok(e.gen == 0, "below 0.4 and up again: next restart")
    e.set(holdin=0.7)
    e.run(100)
    g, s0 = e.gen, e.snaps
    e.run(SR)
    ok(e.gen == g and e.head()[9] == 1, "Hold In high: the picture stands, the header says so")
    e.set(stepin=0.1)
    e.run(10)
    for k in range(5):
        e.set(stepin=0.8)
        e.run(500)
        e.set(stepin=0.2)
        e.run(500)
    ok(e.gen == g + 5, "Step In: one step per rising edge while the picture stands", e.gen - g)
    e.set(holdin=0.5)
    e.run(SR)
    ok(e.gen == g + 5, "Hold In 0.5: still held")
    e.set(holdin=0.35)
    e.run(SR)
    ok(e.gen > g + 8, "Hold In below 0.4: it runs on")
    n, last = 0, 0
    for k in range(200):
        e.set(reseedin=float(k % 2))
        c0 = e.gen
        e.run(48)
        n += e.gen < c0
    ok(n <= 6, "a very fast LFO on Reseed In: at most 25 restarts a second", n)
    # a restart is a hit for Pump and Boom, from the button and from the trigger input alike (design 5b); the clock's own
    # ticks are 4 s apart here
    for what, kw in (("Reseed", dict(reseed=1)), ("Reseed In", dict(reseedin=1)), ("nothing", {})):
        e = Eng(1, ratehz=0.25, boom=1)
        e.run(int(SR * 9.5))
        e.set(**kw)
        e.run(2000)
        ok((LIB.eng_hit(e.e) < 2000) == bool(kw), f"{what}: {'a' if kw else 'no'} hit", LIB.eng_hit(e.e))


def t_gemini():
    """The points of Gemini's check (docs/automata-design.md 11)."""
    # every table has no DC, with Expo, Age and fast drags
    e = Eng(1, ratehz=8, expo=4, age=8)
    e.run(SR)
    worst, loud = 0.0, 9.0
    for k in range(40):
        e.set(winx=20 + 2 * k, winy=40 + k, winw=16, winh=16)
        e.run(4000)
        worst, loud = max(worst, abs(e.table(256).mean())), min(loud, np.abs(e.table(256)).max())
    ok(worst < 1e-9 and loud > 0.2, "tables have no offset, even with Age and Expo", f"offset {worst:.1e}, quietest table peak {loud:.2f}")
    # a uniform patch (the ring) is silent, new territory too
    e = Eng(1, ratehz=8, expo=4, hold=1)
    e.run(SR)
    e.set(winx=0, winy=0, winw=2, winh=64)
    e.run(SR)
    ok(np.abs(e.run(2000)[0]).max() < 1e-6, "a patch of equal cells is silent")
    # Sample on the grid after a jump to an off-beat position
    ins, pos = transport(SR * 3, 120, start=1.125)
    e = Eng(1, ratemode=0, rate=15)
    t = np.flatnonzero(e.run(SR * 3, ins=ins)[3] > 0.5)
    q = pos[t[1:]] * 4
    ok(np.abs(q - np.round(q)).max() < 0.02, "= Rate thinned out stays on the 1/16 grid after an off-beat start", f"{len(t)}")
    # Rate list sorted by length, and no 1/1D or 1/64T
    n = [1, 1, 3, 1, 2, 3, 1, 4, 3, 2, 8, 3, 4, 16, 6, 8, 32, 12, 16]
    dd = [4, 3, 8, 2, 3, 4, 1, 3, 2, 1, 3, 1, 1, 3, 1, 1, 3, 1, 1]
    r = [a / b for a, b in zip(n, dd)]
    ok(r == sorted(r) and len(set(r)) == 19, "19 divisions in order of length, no duplicates")
    # limiter at low notes
    g = {}
    for m in (12, 24, 36):
        e = Eng(1, ratehz=8, expo=0, drive=12, pitch=m, hold=0, smooth=1)
        e.run(SR)
        e.set(hold=1)
        e.run(SR)
        lo, hi = 9.0, 0.0
        for _ in range(100):
            e.run(300)
            v = 20 * np.log10(LIB.eng_gain(e.e))
            lo, hi = min(lo, v), max(hi if hi != 0.0 else -99, v)
        g[m] = round(hi - lo, 2)
    ok(max(g.values()) < 0.8, "limiter: gain moves little at low notes (hold)", g)
    # Hold blocks Restart on Play
    ins, pos = transport(SR * 4, 120, loop=(0, 1))
    e = Eng(1, ratemode=0, replay=1)
    e.run(SR // 4, ins=ins[:, :SR // 4])
    e.set(hold=1)
    g0 = e.gen
    e.run(SR * 2, ins=ins[:, SR // 4:SR // 4 + SR * 2])
    ok(e.gen == g0, "Hold blocks Restart on Play")
    # a stop: no tick at a false place
    ins, pos = transport(SR * 2, 120, start=3.7)
    for k in (3000, 3001, 3040):
        play = np.ones(SR * 2)
        play[k:] = 0
        a2 = ins.copy()
        a2[0, k:] = 0
        a2[2, k + 64:] = 0
        a2[1, k + 64:] = a2[1, k + 63]
        e = Eng(1, ratemode=0, rate=12)
        o = e.run(SR * 2, ins=a2)
        t = np.flatnonzero(o[2] > 0.5)
        ok(not any(k <= x < k + 400 for x in t), f"stop at sample {k}: no false tick", [int(x) for x in t[:8]])
    # Size mode: both channels at whole cells, Smooth without effect
    e = Eng(1, pmode=1, winw=8, winh=8, width=0.8, ratehz=8, hold=0, expo=0)
    e.run(SR)
    e.set(hold=1)
    e.run(20000)
    o1 = e.run(20000)
    e.set(smooth=0)
    e.run(20000)
    o2 = e.run(20000)
    ok(abs(np.abs(o1[0]).std() - np.abs(o2[0]).std()) < 0.02, "Size: Smooth has no effect")


def t_replay():
    f = seedfield()
    ins, pos = transport(SR * 6, 120, loop=(0, 2))
    for rp in (0, 1):
        e = Eng(1, ratemode=0, rate=12, replay=rp)
        fields = []
        for k in range(6):
            e.run(SR // 2, ins=ins[:, k * SR // 2:(k + 1) * SR // 2])
            fields.append(e.field().copy())
        same = np.array_equal(fields[0], fields[2]) and np.array_equal(fields[1], fields[3])
        ok(same == bool(rp), f"Restart on Play {'on: the loop repeats' if rp else 'off: the loop goes on changing'}")


def t_publish():
    f = seedfield()
    e = Eng(1, ratehz=128)
    e.run(SR)
    h1 = e.head()[2]
    e.run(SR)
    ok(18 <= e.head()[2] - h1 <= 20, "at most 20 pictures a second", float(e.head()[2] - h1))
    n = e.head()[2]
    e.set(hold=1)
    e.run(SR // 4)
    n = e.head()[2]
    e.run(SR // 4)
    ok(e.head()[2] == n, "a standing picture is not published again")
    e.set(pubreq=1)
    e.run(SR // 4)
    ok(e.head()[2] == n + 1, "a request publishes it again")
    e = Eng(1, ratemode=2)
    e.run(SR // 10)
    for k in range(400):
        e.set(notereq=k + 1)
        e.run(100)
    ok(e.head()[2] >= 4, "steps closer than 256 samples: pictures still come", float(e.head()[2]))
    e.set(hold=1)
    e.run(SR // 4)
    h, p = e.head(), e.pub()
    ok(h[12] == 0, "no picture is waiting")
    c = p[int(h[0]) * 25600:(int(h[0]) + 1) * 25600].reshape(160, 160)
    g = e.field()
    left = np.ones_like(g)
    left[:, 1:] = g[:, :-1]
    want = np.where(g == 0, 0, np.where(left == 1, 2, 1))
    ring = np.ones_like(g, bool)
    ring[2:-2, 2:-2] = False
    want[ring] = 1
    ok(np.array_equal(c, want) and h[1] == e.gen, "the last picture is the held field", f"gen {h[1]}")


if __name__ == "__main__":
    for t in (t_field, t_clock, t_sound, t_levels, t_gestures, t_replay, t_publish, t_seed, t_surv, t_draw, t_transpose, t_image, t_dynamics, t_cell, t_triggers, t_gemini):
        print("--", t.__name__)
        t()
    print(f"\n{'ALL OK' if not BAD else str(len(BAD)) + ' FAILED'}")
    sys.exit(1 if BAD else 0)
