#!/usr/bin/env python3
"""Evaluate a smoke run: Max.log, probe.json and default.wav in OUTDIR. Usage: check_smoke.py OUTDIR"""
import json
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
BAD = []


def ok(c, what, info=""):
    print(("ok   " if c else "FAIL ") + what + (f"  [{info}]" if info != "" else ""))
    if not c:
        BAD.append(what)


def lines(k, gap=27):
    """Row and column line positions of seed k (the second version of check_engine.py)."""
    st = k * 7919 + 13

    def rnd():
        nonlocal st
        st = st * 48271 % (2**31 - 1)
        return st / (2**31 - 1)
    for _ in range(4):
        rnd()
    res = []
    for _ in (0, 1):
        p, a = int(gap * rnd()), []
        while p < 160:
            a.append(p)
            p += max(2, int(np.floor(gap * 2 ** (rnd() - 0.5) + 0.5)))
        res.append(a)
    return res


def is_seed(s, k):
    rows, cols = lines(k)
    r = [0 if y in rows and 2 <= y < 158 else 1 for y in range(160)]
    c = [0 if x in cols and 2 <= x < 158 else 1 for x in range(160)]
    if 80 in cols:
        r = [0 if 2 <= y < 158 else 1 for y in range(160)]
    if 80 in rows:
        c = [0 if 2 <= x < 158 else 1 for x in range(160)]
    return s["rows"] == r and s["cols"] == c


out = Path(sys.argv[1])
P = json.loads((out / "probe.json").read_text().rstrip("\0\n "))
log = (out / "Max.log").read_text(errors="replace")
sus = [l for l in log.splitlines() if re.search(r"error|no such object|doesn't understand|can't find|not found|exception|bad inlet|failed", l, re.I)
       and not re.search(r"maxdb|Package|max-workspace|unauthorized", l, re.I)]
ok(not sus, "Max console: no errors", len(sus))
for l in sus[:15]:
    print("     ", l[:200])
S = P["snaps"]
for k, s in S.items():
    ok("error" not in s, f"snapshot {k} read", s.get("error", ""))
if BAD and not S:
    sys.exit(1)
h = {k: s["head"] for k, s in S.items() if "head" in s}
ok(S["run"]["headFrames"] == 16 and S["run"]["pubFrames"] == 76800, "buffers have their sizes")
ok(h["run"][1] > 3, "the automaton runs after the init", f"generation {h['run'][1]}")
ok(all(s["other"] == 0 for s in S.values()), "pictures hold only the classes 0, 1, 2")
ok(h["run"][4:8] == [72, 72, 16, 16], "window as set at load", h["run"][4:8])
ok(h["hold"][9] == 1, "Hold reaches the engine")
ok(h["step"][1] == h["hold"][1] + 1, "Step: one generation on", f"{h['hold'][1]} -> {h['step'][1]}")
ok(h["reseed"][1] == 0 and is_seed(S["reseed"], 1), "Reseed: the seed picture 1 at generation 0", h["reseed"][1])
ok(h["seed_only"][1] == 0 and is_seed(S["seed_only"], 1), "Restart on Seed off: a new Seed changes nothing")
ok(h["seed5"][1] == 0 and is_seed(S["seed5"], 5), "Restart on Seed on: Seed 5 gives its picture at once", h["seed5"][1])
rows14 = lines(5, 14)[0]
ok(S["lines"]["rows"] == [0 if y in rows14 and 2 <= y < 158 else 1 for y in range(160)] and (sum(S["lines"]["cols"]) in (160, 4)), "Pattern Lines with Gap 14")
d = S["draw"]["cols"]
ok(all(v == 0 for v in d[25:95]) and d[100:] == S["lines"]["cols"][100:], "a drawn stroke (row 80, brush 10) erases", "".join(map(str, d[20:105])))
half = [1 if x < 2 or x < 80 or x >= 158 else 0 for x in range(160)]
ok(S["image"]["cols"] == half and h["image"][1] == 0, "a dropped image: black left half alive, white right half dead", h["image"][1])
ok(S["imgreseed"]["cols"] == half and h["imgreseed"][1] == 0, "Reseed: the image again")
c8 = S["cell8"]["cols"]
ok(h["cell8"][1] == 0 and all(len({c8[k] for k in range(b, b + 8)}) == 1 for b in range(0, 160, 8)) and c8[0] == c8[159] == 1 and
   c8[40] == 1 and c8[120] == 0, "Cell Size 8: blocks of 8 pixels, restarted from the image", h["cell8"][1])
ok(S["cell1"]["cols"] == half, "Cell Size 1: the image as before")
ok(h["pubreq"][2] == h["draw"][2] + 1, "a request publishes the picture again", f"{h['draw'][2]} -> {h['pubreq'][2]}")
ok(h["notes0"][1] + 2 == h["notes2"][1], "Notes: two notes, two steps", f"{h['notes0'][1]} -> {h['notes2'][1]}")
ok(h["whole"][4:8] == [0, 0, 160, 160], "the window is the whole field", h["whole"][4:8])
ok(h["held"][9] == 1 and h["stepped"][1] == h["held"][1] + 2, "Hold In holds, Step In steps twice", f"{h['held'][1]} -> {h['stepped'][1]}")
ok(h["reseeded"][1] == 0, "Reseed In restarts", h["reseeded"][1])
ok(h["window"][4] == 20 and h["window"][6] == 64, "window number boxes reach the engine", h["window"][4:8])
ok(h["free"][1] > 10, "Free 30 Hz runs", h["free"][1])
hid = {}
for name, cls, hidden in P["boxes"]:
    hid.setdefault(name, []).append(hidden)
ok(hid.get("palette", []) == [True, True, True, False, True], "Settings opens and closes", hid.get("palette"))
ok(hid.get("rate_free", [])[0] is True, "Rate Free hidden at the start (Sync)", hid.get("rate_free"))
ok(hid.get("rate", [])[3:] == [True, True], "Rate hidden while Settings is open and in Free", hid.get("rate"))
ok(hid.get("winx") == [False, True, False, False, False] and hid.get("brush") == [True, False, True, True, True], "Win / Draw swaps the rows", (hid.get("winx"), hid.get("brush")))
# the WAV header says 16 kHz whatever the rate is (buffer~ in a patch without a set rate): read the ticks instead
x, sr = sf.read(out / "default.wav", always_2d=True)
ok(np.isfinite(x).all() and np.abs(x[:, :2]).max() <= 0.8913 + 1e-3, "sound: finite, at most -1 dBFS", f"peak {20 * np.log10(np.abs(x[:, :2]).max() + 1e-9):.2f} dBFS")
seg = x[int(0.7 * sr):int(1.5 * sr), 0]
ok(np.sqrt((seg ** 2).mean()) > 0.02, "sound after the load", f"{20 * np.log10(np.sqrt((seg ** 2).mean()) + 1e-9):.1f} dBFS rms")
ok(x[:, 2].sum() > 10 and x[:, 3].sum() > 5, "Rate and snapshot ticks", f"{int(x[:, 2].sum())} and {int(x[:, 3].sum())}")
st = [e for e in P["outs"] if e[1] == "step"]
rs = [e for e in P["outs"] if e[1] == "reseed"]
print("     Step button sends:", [e[2:] for e in st], " Reseed:", [e[2:] for e in rs])
print(f"\n{'ALL OK' if not BAD else str(len(BAD)) + ' FAILED'}")
sys.exit(1 if BAD else 0)
