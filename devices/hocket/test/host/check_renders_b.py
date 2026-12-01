"""Pass/fail checks on the host renders of the variant tg B "Step" (see run_b.sh, docs/variant-b.md).

Usage: uv run python check_renders_b.py BUILD_HOST_B_DIR

- null: every n_<name> pair (A's engine and B's at stepamt 0, stepfm 1) is equal sample for sample on
  out1/out2 and on the tap (out3), and the pulse logs (out4) are identical
- determinism: the default state rendered twice is equal
- health: every render finite and inside +-1, the outputs below full scale (the output ceiling)
- held pitch: between two pulses of a voice on a note value or Man, its F (tgstate test frames 48 - 55,
  written every 64 samples) is constant (glide 0); every held F >= 20 Hz lies on the scale within 1 cent
  (Harmonic: a multiple of the root in octave 1; the 12-tone scales: an allowed pitch class), for every
  scale and two roots; with the scale Off the held F are not on the chromatic grid
- Off voices stay continuous; Man voices step once per trigger change and not otherwise; the stopped
  transport fires no pulse and every stepping voice holds one pitch (a chord)
- Glide moves monotonically towards the new pitch; Decay (20 ms) closes the audible gain (tgstate test
  frames 56 - 63) between pulses and opens it on the pulse
- the default state: every voice audible, held pitches change (distinct values per voice), spectral
  flux on the 1/16 grid well above the held chord (transport stopped; not one static chord), and the
  change concentrated at the steps (all voices on 1/4: flux at the steps against flux between them,
  against A and B at Step 0)
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

NV = 8
SF = 64            # tgstate frames in the host (A's 48 + B's test frames)
BLK = 64           # the harness's vector size and STATE_N: one tgstate write at sample 64 b + 63
SR = 48000
# the default state (run_b.sh BSYNC): voices 1 .. 8 = 1/16 1/8 1/8T 1/4 1/16 1/2 1/8 Man
BSYNC = [7, 8, 2, 9, 7, 10, 8, 15]
SCALES = {2: set(range(12)), 3: {0, 2, 4, 5, 7, 9, 11}, 4: {0, 2, 3, 5, 7, 8, 10}, 5: {0, 3, 5, 7, 10},
          6: {0, 2, 4, 6, 8, 10}}
NAMES = ["Off", "Harmonic", "Chromatic", "Major", "Minor", "Pentatonic", "Whole tone"]

fails: list[str] = []
notes: list[str] = []


def check(ok: bool, what: str) -> None:
    print(("ok    " if ok else "FAIL  ") + what)
    if not ok:
        fails.append(what)


def wav(p: Path) -> tuple[np.ndarray, int]:
    x, sr = sf.read(str(p), dtype="float64", always_2d=True)
    return x, sr


def statelog(p: Path) -> np.ndarray:
    a = np.fromfile(str(p), dtype=np.float32)
    return a.reshape(-1, SF).astype(np.float64)


def pulses(p: Path) -> list[list[int]]:
    out: list[list[int]] = [[] for _ in range(NV)]
    for line in p.read_text().split("\n"):
        if line.strip():
            s, m = line.split()
            for v in range(NV):
                if int(m) >> v & 1:
                    out[v].append(int(s))
    return out


def segments(n_blocks: int, pl: list[int]) -> list[list[int]]:
    """Blocks grouped by the pulses between their tgstate writes (write of block b at 64 b + 63)."""
    segs: list[list[int]] = [[]]
    pi = 0
    for b in range(n_blocks):
        t = BLK * b + BLK - 1
        new = False
        while pi < len(pl) and pl[pi] <= t:
            pi += 1
            new = True
        if new and segs[-1]:
            segs.append([])
        segs[-1].append(b)
    return segs


def held_constant(log: np.ndarray, pl: list[list[int]], voices: list[int]) -> tuple[int, int, list[float]]:
    """Violations of 'F constant between pulses', number of segments, the held F values."""
    bad, nseg, held = 0, 0, []
    for v in voices:
        for seg in segments(len(log), pl[v]):
            f = log[seg, 48 + v]
            nseg += 1
            if np.any(f != f[0]):
                bad += 1
            held.append(float(f[0]))
    return bad, nseg, held


def cents_off(f: float, scale: int, root: int) -> float:
    if scale == 1:
        rh = 440 * 2 ** ((root - 45) / 12)
        n = max(1, round(f / rh))
        return abs(1200 * math.log2(f / (n * rh)))
    m = 69 + 12 * math.log2(f / 440)
    k = round(m)
    if (k - root) % 12 not in SCALES[scale]:
        return 100.0 * max(1.0, abs(m - k) * 100)  # not an allowed pitch class: a large error
    return abs(m - k) * 100


def stepping(sync: list[int]) -> list[int]:
    return [v for v, s in enumerate(sync) if s != 14]


def flux(x: np.ndarray, sr: int, hop_s: float = 0.125) -> float:
    """Mean spectral flux between consecutive frames of hop_s (a 1/16 at 120 BPM), magnitudes normalised
    per frame, over the mono sum."""
    m = x.mean(axis=1)
    n = int(hop_s * sr)
    w = np.hanning(n)
    frames = [np.abs(np.fft.rfft(m[i:i + n] * w)) for i in range(0, len(m) - n, n)]
    fr = [f / (np.linalg.norm(f) + 1e-12) for f in frames]
    d = [np.linalg.norm(fr[i + 1] - fr[i]) for i in range(len(fr) - 1)]
    return float(np.mean(d))


def steppiness(x: np.ndarray, sr: int, pl: list[list[int]], n: int = 1024) -> float:
    """Mean spectral flux between consecutive frames of n samples whose span holds a pulse of any voice,
    divided by the mean flux of the other frame pairs (from 1 s on): high when the sound changes only at
    the steps and stands between them."""
    m = x.mean(axis=1)
    w = np.hanning(n)
    starts = list(range(int(sr), len(m) - n, n))
    fr = [np.abs(np.fft.rfft(m[i:i + n] * w)) for i in starts]
    fr = [f / (np.linalg.norm(f) + 1e-12) for f in fr]
    allp = np.array(sorted({p for v in pl for p in v}))
    at, off = [], []
    for k in range(len(fr) - 1):
        lo, hi = starts[k], starts[k + 1] + n
        hit = allp.size and np.any((allp >= lo) & (allp < hi))
        (at if hit else off).append(float(np.linalg.norm(fr[k + 1] - fr[k])))
    return float(np.mean(at) / max(np.mean(off), 1e-12)) if at and off else 0.0


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__)
        return 2
    d = Path(argv[0])

    print("== null tests: A against B at the neutral setting")
    names = sorted(p.name[2:-6] for p in d.glob("n_*.a.wav"))
    check(len(names) >= 18, f"{len(names)} null scenarios found")
    for n in names:
        a, _ = wav(d / f"n_{n}.a.wav")
        b, _ = wav(d / f"n_{n}.b.wav")
        ta, _ = wav(d / f"n_{n}.a.tap.wav")
        tb, _ = wav(d / f"n_{n}.b.tap.wav")
        pa = (d / f"n_{n}.a.pulses.txt").read_text()
        pb = (d / f"n_{n}.b.pulses.txt").read_text()
        diff = float(np.max(np.abs(a - b))) if a.shape == b.shape else math.inf
        tdiff = float(np.max(np.abs(ta - tb))) if ta.shape == tb.shape else math.inf
        check(diff == 0 and tdiff == 0 and pa == pb,
              f"null {n}: max |A - B| = {diff:g} (outs), {tdiff:g} (tap), pulses {'equal' if pa == pb else 'DIFFER'}"
              f" ({len(pa.splitlines())} pulse samples, peak {np.max(np.abs(a)):.3f})")

    print("== health")
    for p in sorted(d.glob("*.wav")):
        x, _ = wav(p)
        fin = bool(np.all(np.isfinite(x)))
        pk = float(np.max(np.abs(x))) if x.size else 0.0
        tap = p.name.endswith(".tap.wav")
        ok = fin and (tap or pk < 1.0)
        if not ok or p.name.startswith("s_"):
            check(ok, f"{p.name}: finite {fin}, peak {pk:.4f}" + ("" if tap else " (< 1)"))
    a, _ = wav(d / "s_def.wav")
    b, _ = wav(d / "s_def2.wav")
    check(np.array_equal(a, b), "determinism: the default state rendered twice is equal")

    print("== held pitch: the default state at 120 BPM (glide 0)")
    log = statelog(d / "s_def.statelog.f32")
    pl = pulses(d / "s_def.pulses.txt")
    vs = stepping(BSYNC)
    bad, nseg, held = held_constant(log, pl, vs)
    check(bad == 0, f"F constant between pulses: {nseg} segments of {len(vs)} voices, {bad} violations")
    off = [cents_off(f, 1, 0) for f in held if f >= 20]
    check(bool(off) and max(off) < 1.0,
          f"held F on the Harmonic scale (root C1): {len(off)} values, worst {max(off) if off else -1:.4f} cent; "
          f"{sum(1 for f in held if f < 20)} below 20 Hz (unquantised)")
    per_voice = []
    for v in vs:
        segs = segments(len(log), pl[v])
        vals = {round(float(log[s[0], 48 + v]), 3) for s in segs}
        per_voice.append(len(vals))
    check(all(n >= 2 for n in per_voice[:-1]) and sum(per_voice[:-1]) >= 20,
          f"held pitches change: distinct values per voice (1 .. 7 on note values, 8 on Man) {per_voice}")
    notes.append(f"default state: distinct held pitches per voice in 12 s: {per_voice}")
    # every voice audible: table slot (the voice's output after the normaliser) x the audible gain,
    # over the playing part (from 1 s)
    b0 = int(1.0 * SR / BLK)
    rms = [float(np.sqrt(np.mean((log[b0:, 8 + v] * log[b0:, 56 + v]) ** 2))) for v in range(NV)]
    check(min(rms) > 0.1, "every voice audible: RMS of output x gain per voice " +
          " ".join(f"{r:.2f}" for r in rms) + " (> 0.1)")
    notes.append("default state: per-voice RMS (output x decay gain) " + " ".join(f"{r:.2f}" for r in rms))
    # not one static chord: spectral flux per 1/16 on the dry renders, B against A with the same values; and
    # "steps": B's change happens at the steps (frames that hold a pulse of any voice) and the sound stands
    # between them, unlike B at Step 0 (the free network) or A
    fl, stp = {}, {}
    for key in ("s_dry", "s_dryA", "s_dry0", "s_stop"):
        x, sr = wav(d / f"{key}.wav")
        fl[key] = flux(x[int(sr):], sr)
    for key in ("s_q", "s_qA", "s_q0"):
        x, sr = wav(d / f"{key}.wav")
        stp[key] = steppiness(x, sr, pulses(d / f"{key}.pulses.txt"), 4096)
    check(fl["s_dry"] > 3 * fl["s_stop"],
          f"not one static chord: spectral flux per 1/16 (dry) B {fl['s_dry']:.3f}, the same chord held (transport "
          f"stopped) {fl['s_stop']:.3f}; for comparison A with the same values {fl['s_dryA']:.3f}, B at Step 0 "
          f"{fl['s_dry0']:.3f} (the free network changes as much, but everywhere: see 'steps')")
    check(stp["s_q"] > 2 * stp["s_qA"] and stp["s_q"] > 3 * stp["s_q0"],
          f"steps (all voices on 1/4, dry, 85-ms frames): flux at the steps / between them B {stp['s_q']:.1f}, "
          f"A {stp['s_qA']:.1f}, B at Step 0 {stp['s_q0']:.1f}")
    notes.append(f"spectral flux per 1/16 (dry): B {fl['s_dry']:.3f} / held chord {fl['s_stop']:.3f} / A {fl['s_dryA']:.3f} / "
                 f"B at Step 0 {fl['s_dry0']:.3f}")
    notes.append(f"flux at the steps / between them (all on 1/4, dry): B {stp['s_q']:.1f} / A {stp['s_qA']:.1f} / "
                 f"B at Step 0 {stp['s_q0']:.1f}")

    print("== scales and roots")
    for sc in range(7):
        for rt in (0, 7):
            log = statelog(d / f"s_sc{sc}_r{rt}.statelog.f32")
            pl = pulses(d / f"s_sc{sc}_r{rt}.pulses.txt")
            bad, nseg, held = held_constant(log, pl, vs)
            hi = [f for f in held if f >= 20]
            if sc == 0:
                on_grid = sum(1 for f in hi if abs(69 + 12 * math.log2(f / 440) - round(69 + 12 * math.log2(f / 440))) < 0.01)
                check(bad == 0 and on_grid < 0.5 * len(hi),
                      f"scale Off, root {rt}: constant between pulses ({bad} violations), {on_grid} of {len(hi)} held F "
                      "on the chromatic grid (unquantised)")
            else:
                worst = max(cents_off(f, sc, rt) for f in hi) if hi else math.inf
                pcs = sorted({(round(69 + 12 * math.log2(f / 440)) - rt) % 12 for f in hi})
                check(bad == 0 and worst < 1.0,
                      f"scale {NAMES[sc]}, root {rt}: {len(hi)} held F, worst {worst:.4f} cent, {bad} violations; "
                      f"pitch classes above the root {pcs}")

    print("== Man, Off, stopped transport")
    log = statelog(d / "s_man.statelog.f32")
    pl = pulses(d / "s_man.pulses.txt")
    want = [int(t * SR) // BLK * BLK for t in (1.0, 1.5, 2.25, 3.0)]  # the harness applies it at that block's start
    check(pl[7] == want, f"Man (voice 8): pulses at {pl[7]}, want one per trigger change {want}")
    check(all(not pl[v] for v in range(7)), "transport stopped: no pulse on the note-value voices")
    bad, nseg, held = held_constant(log, pl, [7])
    check(bad == 0 and nseg == 5 and len({round(h, 4) for h in held}) >= 2,
          f"Man (scale Chromatic): F constant between triggers ({nseg} segments, {bad} violations), held {', '.join(f'{h:.1f}' for h in held)} Hz")
    f1 = log[:, 48 + 0]
    check(len(np.unique(f1)) > 0.2 * len(f1), f"Off (voice 1) stays continuous: {len(np.unique(f1))} distinct F in {len(f1)} frames")
    log = statelog(d / "s_stop.statelog.f32")
    pl = pulses(d / "s_stop.pulses.txt")
    chord = [float(log[-1, 48 + v]) for v in vs]
    check(not any(pl) and all(np.all(log[:, 48 + v] == log[0, 48 + v]) for v in vs),
          "stopped transport: no pulses, every stepping voice holds one pitch: " + " ".join(f"{c:.1f}" for c in chord) + " Hz")

    print("== Glide and Decay")
    log = statelog(d / "s_glide.statelog.f32")
    pl = pulses(d / "s_glide.pulses.txt")
    mono_bad, moving = 0, 0
    for v in vs:
        for seg in segments(len(log), pl[v]):
            f = log[seg, 48 + v]
            df = np.diff(f)
            if np.any(df != 0):
                moving += 1
            if np.any(df > 1e-9) and np.any(df < -1e-9):
                mono_bad += 1
    check(moving > 10 and mono_bad == 0, f"Glide 200 ms: {moving} segments move, {mono_bad} not monotonic")
    log = statelog(d / "s_decay.statelog.f32")
    pl = pulses(d / "s_decay.pulses.txt")
    closed, opened, n = 0, 0, 0
    for v in vs[:-1]:
        segs = segments(len(log), pl[v])
        for seg in segs[1:-1]:
            g = log[seg, 56 + v]
            n += 1
            closed += g[-1] < 0.01
            opened += g.max() > 0.2
    check(n > 20 and closed == n and opened == n,
          f"Decay 20 ms: gain below 0.01 before the next pulse in {closed} of {n} steps, above 0.2 just after the "
          f"pulse (sampled every 64 samples, 2 ms attack) in {opened}")
    log = statelog(d / "s_sc1_r0.statelog.f32")
    check(bool(np.all(log[:, 56:64] == 1.0)), "Decay Off: the audible gain is exactly 1")

    print("== cost")
    for e in ("b", "a"):
        t = d / f"cpu_{e}.time"
        if t.exists():
            sec = next((ln.split()[1] for ln in t.read_text().splitlines() if ln.startswith("real")), "?")
            notes.append(f"cpu: 60 s of the default state at 48 kHz render in {sec} s ({e.upper()})")
            print(f"      60 s render, {e.upper()}: {sec} s")

    print()
    for n in notes:
        print("note: " + n)
    print(f"check_renders_b: {'OK' if not fails else f'{len(fails)} FAILED'}")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
