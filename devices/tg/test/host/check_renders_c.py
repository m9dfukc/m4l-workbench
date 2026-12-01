"""Pass/fail checks on the host renders of tg C "Chord" (run_c.sh; docs/variant-c.md).

Usage: uv run python check_renders_c.py BUILD_HOST_C_DIR      (the checks; exit 0 = all pass)
       python3 check_renders_c.py --default-args              (tg C's default state as render options)
       python3 check_renders_c.py --ratio-value K             (the FM-channel value of ratio step K)

Checks: the Drone null test (mode 2 renders A's engine sample for sample, outputs, tap and sync pulses),
tuning within 1 cent at 48 and 44.1 kHz, a fifth at FM 0.5 with every partial on the grid
|i f1 + j f2|, the release to -90 dBFS, eight notes at full velocity and depth inside the clip,
extremes finite and bounded, Stack (every ratio of one key, legato glide), determinism, silence
without notes, and the default state: the first key a plain tone, every further key adds partials.
Default state and ratio steps mirror js/src/tg_c_model.ts (its Node test checks the same numbers).
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

# ratio steps of the Ratio page (gen/tg_c.genexpr rtab, js/src/tg_c_model.ts RATIOS)
RATIOS = [1 / 8, 1 / 4, 1 / 3, 1 / 2, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 12, 16]
ALT = 0.504          # the Read Curve's default
NV = 8


def ratio_value(k: int) -> float:
    """The FM-channel value at the centre of ratio step k (16 equal steps of 0 .. 1)."""
    return (k + 0.5) / 16


def corr(x: float, s: float) -> float:
    x = max(0.0, x)
    return (1 - s) * x ** 4 + s * x ** 0.25


def inverse_read(p: float, alt: float = ALT) -> float:
    """The Freq Read value whose read position 8 corr(x, alt) is p (bisection, as tg_c_model.ts)."""
    if p <= 0:
        return 0.0
    if p >= 8:
        return 1.0
    a, b = 0.0, 1.0
    for _ in range(60):
        m = (a + b) / 2
        if 8 * corr(m, alt) < p:
            a = m
        else:
            b = m
    return (a + b) / 2


def chain_freq_reads(alt: float = ALT) -> list[float]:
    """The default chain: node 1 reads the empty slot (8), node k reads node k - 1 (slot k - 2)."""
    return [1.0] + [inverse_read(k - 2, alt) for k in range(2, NV + 1)]


def default_args() -> str:
    fr = chain_freq_reads()
    a = [f"--set fr{k + 1}={fr[k]:.9f}" for k in range(NV)]
    a += [f"--set ar{k + 1}=1" for k in range(NV)]
    a += [f"--set fm{k + 1}={ratio_value(4)}" for k in range(NV)]
    a += [f"--set bd{k + 1}=0.5" for k in range(NV)]
    a += ["--set fmd=0.5", "--set amd=0", "--set att=5", "--set rel=400", "--set mode=0"]
    return " ".join(a)


def mtof(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


# ---- the checks (numpy only from here) ----------------------------------------------------------------

def main(argv: list[str]) -> int:
    import numpy as np
    import soundfile as sf

    out = Path(argv[0])
    results: list[tuple[str, bool, str]] = []
    numbers: dict[str, float] = {}

    def ok(name: str, cond: bool, info: str = "") -> None:
        results.append((name, bool(cond), info))

    def rd(n: str):
        x, sr = sf.read(str(out / n), dtype="float64", always_2d=True)
        return x, sr

    def dbfs(v: float) -> float:
        return 20 * math.log10(max(v, 1e-12))

    def spectrum(x, sr, t0, t1, pad=8):
        m = x.mean(axis=1) if x.ndim == 2 else x
        seg = m[int(t0 * sr):int(t1 * sr)]
        w = np.hanning(len(seg))
        n = 1 << int(math.ceil(math.log2(len(seg) * pad)))
        mag = np.abs(np.fft.rfft(seg * w, n))
        return mag, sr / n

    def peak_near(mag, df, f, rel=0.05):
        lo, hi = int(f * (1 - rel) / df), int(f * (1 + rel) / df) + 1
        k = lo + int(np.argmax(mag[lo:hi]))
        a, b, c = (math.log(max(mag[k + d], 1e-30)) for d in (-1, 0, 1))
        den = a - 2 * b + c
        off = 0.5 * (a - c) / den if den != 0 else 0.0
        return (k + off) * df

    def peaks(mag, df, floor_db, fmin=20.0, fmax=8000.0):
        """Local maxima above floor_db relative to the largest, between fmin and fmax (Hz, interpolated)."""
        lo, hi = int(fmin / df), min(int(fmax / df), len(mag) - 2)
        ref = mag[lo:hi].max()
        thr = ref * 10 ** (floor_db / 20)
        # a peak = the maximum within +-1 Hz
        span = max(1, int(1.0 / df))
        out_ = []
        k = lo + 1
        seg = mag
        while k < hi:
            if seg[k] >= thr and seg[k] == seg[max(lo, k - span):k + span + 1].max():
                a, b, c = (math.log(max(seg[k + d], 1e-30)) for d in (-1, 0, 1))
                den = a - 2 * b + c
                off = 0.5 * (a - c) / den if den != 0 else 0.0
                out_.append(((k + off) * df, 20 * math.log10(seg[k] / ref)))
                k += span
            k += 1
        return out_

    def on_grid(f, bases, n=8):
        best = 1e9
        if len(bases) == 1:
            h = max(1, round(f / bases[0]))
            return abs(f - h * bases[0])
        f1, f2 = bases
        for i in range(-n, n + 1):
            for j in range(-n, n + 1):
                best = min(best, abs(f - abs(i * f1 + j * f2)))
        return best

    # ---- Drone null test ----
    for n in ("init", "dry", "tone", "tonexf0", "rhythm", "sync", "man", "ext", "xy", "retrig", "sr44"):
        a, _ = rd(f"null_{n}_a.wav")
        c, _ = rd(f"null_{n}_c.wav")
        ta, _ = rd(f"null_{n}_a.tap.wav")
        tc, _ = rd(f"null_{n}_c.tap.wav")
        pa = (out / f"null_{n}_a.pulses.txt").read_text()
        pc = (out / f"null_{n}_c.pulses.txt").read_text()
        d = float(np.max(np.abs(a - c))) if a.shape == c.shape else float("inf")
        dt = float(np.max(np.abs(ta - tc))) if ta.shape == tc.shape else float("inf")
        ok(f"null {n}: Drone = A (outs, tap, pulses)", d == 0 and dt == 0 and pa == pc,
           f"max |diff| outs {d:.3g}, tap {dt:.3g}, pulses {'equal' if pa == pc else 'DIFFER'}; A peak {np.max(np.abs(a)):.3f}")
    a, _ = rd("null_init_a.wav")
    c, _ = rd("null_notes_c.wav")
    d = float(np.max(np.abs(a - c)))
    ok("null notes: in Drone, notes / depth / envelope / glide / bend change nothing", d == 0, f"max |diff| {d:.3g}")

    # ---- tuning ----
    for n, f, note in (("tune48_69", mtof(69), "A3 (MIDI 69, Live's name)"), ("tune48_60", mtof(60), "C3 (MIDI 60)"),
                       ("tune44_69", mtof(69), "A3 at 44.1 kHz"), ("tune44_60", mtof(60), "C3 at 44.1 kHz"),
                       ("tune48_r15", 1.5 * mtof(57), "MIDI 57 x1.5 on node 3"),
                       ("tune48_bend", mtof(70), "A3 + bend 1 st"), ("tune48_stack", mtof(69), "Stack, key on node 5")):
        x, sr = rd(f"{n}.wav")
        mag, df = spectrum(x, sr, 0.5, 3.9)
        fm = peak_near(mag, df, f)
        cents = 1200 * math.log2(fm / f)
        numbers[f"cents_{n}"] = cents
        ok(f"tuning {n}: {note} within 1 cent", abs(cents) < 1, f"{fm:.4f} Hz, want {f:.4f} Hz ({cents:+.3f} cent)")

    # ---- a fifth at FM 0.5 ----
    x, sr = rd("fifth.wav")
    f1, f2 = mtof(60), mtof(67)
    mag, df = spectrum(x, sr, 0.5, 3.9)
    pk = peaks(mag, df, -50)
    off = [(f, l, on_grid(f, (f1, f2))) for f, l in pk]
    bad = [p for p in off if p[2] > 1.0]
    ok("fifth at FM 0.5: every partial above -50 dB on the grid |i f1 + j f2| (|i|,|j| <= 8, 1 Hz)", not bad,
       f"{len(pk) - len(bad)} / {len(pk)} on the grid" + (f"; off: {[(round(f, 1), round(l, 1)) for f, l, _ in bad[:6]]}" if bad else ""))
    c1 = 1200 * math.log2(peak_near(mag, df, f1, 0.02) / f1)
    c2 = 1200 * math.log2(peak_near(mag, df, f2, 0.02) / f2)
    ok("fifth: both keys' own pitches unchanged (within 1 cent)", abs(c1) < 1 and abs(c2) < 1,
       f"C3 {c1:+.3f} cent, G3 {c2:+.3f} cent; {len(pk)} partials above -50 dB")
    numbers["fifth_partials"] = len(pk)

    # ---- release ----
    for n, relms in (("release", 400.0), ("release2", 2000.0)):
        x, sr = rd(f"{n}.wav")
        m = np.max(np.abs(x), axis=1)
        w = int(0.01 * sr)
        nwin = len(m) // w
        env = m[:nwin * w].reshape(nwin, w).max(axis=1)
        t_off = 1.0
        k_off = int(t_off / 0.01)
        lvl0 = dbfs(float(env[k_off - 10:k_off].max()))
        below = np.where(env < 10 ** (-90 / 20))[0]
        after = [k for k in below if k >= k_off and np.all(env[k:] < 10 ** (-90 / 20))]
        t90 = (after[0] - k_off) * 0.01 if after else float("inf")
        expect = (lvl0 + 90) / 60 * relms / 1000
        numbers[f"t90_{n}"] = t90
        ok(f"{n}: below -90 dBFS after the note-off and stays there (Release {relms:g} ms)",
           t90 <= expect + 0.1, f"level at the off {lvl0:.1f} dBFS, -90 dBFS after {t90:.2f} s (law: {expect:.2f} s)")

    # ---- a node retaken while sounding, a stolen node: no click ----
    x, sr = rd("retake.wav")
    dx = np.max(np.abs(np.diff(x, axis=0)), axis=1)
    calm = float(dx[int(0.5 * sr):int(0.9 * sr)].max())
    ev = max(float(dx[int(1.09 * sr):int(1.2 * sr)].max()), float(dx[int(1.99 * sr):int(2.1 * sr)].max()))
    ok("retake: a sounding node retaken / stolen does not click (max step <= 1.5 x the steady one)", ev <= 1.5 * calm,
       f"largest sample step at the events {ev:.4f}, steady {calm:.4f}")

    # ---- eight notes, extremes, modes: finite and inside the clip ----
    for n in ("chord8", "chord8_rx", "ext_hi_44100", "ext_hi_48000", "ext_hi_96000", "ext_lo_44100", "ext_lo_48000",
              "ext_lo_96000", "modes", "stack"):
        x, sr = rd(f"{n}.wav")
        fin = bool(np.all(np.isfinite(x)))
        pk_ = float(np.max(np.abs(x)))
        knee = int(np.sum(np.abs(x) > 0.96))
        rms = dbfs(float(np.sqrt(np.mean(x ** 2))))
        numbers[f"peak_{n}"] = pk_
        ok(f"{n}: finite and below full scale", fin and pk_ < 0.9999,
           f"peak {pk_:.4f} ({dbfs(pk_):.1f} dBFS), rms {rms:.1f} dBFS, {knee} samples in the ceiling's knee (> 0.96)")
    t, sr = rd("chord8.tap.wav")
    numbers["chord8_tap_peak"] = float(np.max(np.abs(t)))
    ok("chord8: the sum before the output stage stays in the saturator's range (|K sum| < 4)",
       0.5 * float(np.max(np.abs(t))) < 4, f"tap peak {np.max(np.abs(t)):.2f} at Output 0 dB (x K 0.5 = {0.5 * np.max(np.abs(t)):.2f})")

    # ---- Stack: one key plays every ratio; legato glide ----
    x, sr = rd("stack.wav")
    rs = [RATIOS[k] for k in (4, 6, 7, 3, 5, 8, 9, 11)]
    mag, df = spectrum(x, sr, 0.35, 0.95)
    base = mtof(48)
    found = []
    for r in rs:
        fr_ = peak_near(mag, df, r * base, 0.01)
        found.append(abs(1200 * math.log2(fr_ / (r * base))))
    ok("stack: one key (C2, MIDI 48) sounds on all eight ratios", max(found) < 5,
       f"ratios {rs}: worst {max(found):.2f} cent")
    mag, df = spectrum(x, sr, 1.3, 2.4)
    g = peak_near(mag, df, mtof(55), 0.02)
    cg = 1200 * math.log2(g / mtof(55))
    ok("stack: legato to the second key (glide 100 ms), its pitch within 1 cent", abs(cg) < 1, f"{g:.3f} Hz ({cg:+.3f} cent)")

    # ---- default state ----
    a, _ = rd("default.wav")
    b, _ = rd("default2.wav")
    c, _ = rd("default_nobuf.wav")
    ok("default: deterministic (two renders equal)", np.array_equal(a, b))
    ok("default: the display buffers do not change the audio", np.array_equal(a, c))
    x, sr = rd("default_dry.wav")
    keys = [mtof(n) for n in (48, 52, 55, 59)]
    segs = [(0.45, 1.15), (1.45, 2.15), (2.45, 3.15), (3.45, 4.95)]
    counts = []
    for i, (t0, t1) in enumerate(segs):
        mag, df = spectrum(x, sr, t0, t1)
        pk = peaks(mag, df, -50)
        counts.append(len(pk))
        r = float(np.sqrt(np.mean(x[int(t0 * sr):int(t1 * sr)] ** 2)))
        numbers[f"default_seg{i + 1}_rms_dbfs"] = dbfs(r)
        numbers[f"default_seg{i + 1}_partials"] = len(pk)
        if i == 0:
            offh = [f for f, _ in pk if on_grid(f, (keys[0],)) > 1.0]
            ok("default: the first key is audible (rms > -40 dBFS) and a plain harmonic tone",
               dbfs(r) > -40 and not offh, f"rms {dbfs(r):.1f} dBFS; {len(pk)} partials above -50 dB, "
               f"{len(pk) - len(offh)} on the harmonics of {keys[0]:.2f} Hz")
        if i == 1:
            # 0.7 s windows: a Hann main lobe of +-2.9 Hz, so neighbouring partials pull the interpolated
            # peaks by up to about 1 Hz; 2 Hz here (the 3.4 s window of the fifth test keeps 1 Hz)
            offg = [f for f, _ in pk if on_grid(f, (keys[0], keys[1])) > 2.0]
            ok("default: the second key is modulated by the first (partials on |i f1 + j f2|, 2 Hz)", not offg,
               f"{len(pk) - len(offg)} / {len(pk)} partials on the grid")
    ok("default: every further key adds partials (seg 1 < seg 2 < seg 4)", counts[0] < counts[1] < counts[3],
       f"partials above -50 dB with 1, 2, 3, 4 keys: {counts}")
    full, _ = rd("default.wav")
    pkd = float(np.max(np.abs(full)))
    numbers["default_peak"] = pkd
    ok("default (reverb on, Output -6 dB): finite, peak below the ceiling's knee", np.all(np.isfinite(full)) and pkd < 0.96,
       f"peak {pkd:.3f} ({dbfs(pkd):.1f} dBFS)")
    d, _ = rd("default_down.wav")
    md, df = spectrum(d, sr, 3.45, 4.95)
    mu, _ = spectrum(x, sr, 3.45, 4.95)
    lo, hi = int(50 / df), int(4000 / df)
    dist = float(np.sqrt(np.mean((20 * np.log10(md[lo:hi] + 1e-9) - 20 * np.log10(mu[lo:hi] + 1e-9)) ** 2)))
    numbers["rolled_up_vs_down_db"] = dist
    ok("default: the same chord rolled downwards is a different patch (spectra differ)", dist > 3,
       f"rms spectral difference {dist:.1f} dB (4 keys held)")
    s, _ = rd("silent.wav")
    ok("silent: no notes, no sound", float(np.max(np.abs(s))) < 1e-9, f"peak {np.max(np.abs(s)):.3g}")

    # ---- report ----
    npass = sum(1 for _, p, _ in results if p)
    for name, p, info in results:
        print(f"{'PASS' if p else 'FAIL'}  {name}" + (f"  [{info}]" if info else ""))
    print(f"check_renders_c: {npass} / {len(results)} pass")
    (out / "results_c.json").write_text(json.dumps({"results": [{"name": n, "pass": p, "info": i} for n, p, i in results],
                                                     "numbers": numbers}, indent=1))
    return 0 if npass == len(results) else 1


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--default-args":
        print(default_args())
        sys.exit(0)
    if len(sys.argv) > 2 and sys.argv[1] == "--ratio-value":
        print(ratio_value(int(sys.argv[2])))
        sys.exit(0)
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1:]))
