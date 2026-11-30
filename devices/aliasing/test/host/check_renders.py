"""Pass/fail checks on the host renders of the aliasing gen~ export, v0.3b (see run.sh).

Usage: uv run python check_renders.py BUILD_HOST_DIR
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import soundfile as sf

N, NV, NCH = 1024, 5, 10


def db(v: float) -> float:
    return 20 * np.log10(max(v, 1e-12))


def main(argv: list[str]) -> int:
    if len(argv) != 1:
        print(__doc__)
        return 2
    d = Path(argv[0])
    fails: list[str] = []

    def check(ok: bool, msg: str) -> None:
        print(("ok   " if ok else "FAIL ") + msg)
        if not ok:
            fails.append(msg)

    def wav(name: str) -> tuple[np.ndarray, int]:
        x, sr = sf.read(d / f"{name}.wav", dtype="float64", always_2d=True)
        return x, sr

    def seg(x: np.ndarray, sr: int, t0: float, t1: float) -> np.ndarray:
        return x[int(t0 * sr):int(t1 * sr)]

    def peak(x: np.ndarray) -> float:
        return float(np.max(np.abs(x))) if x.size else 0.0

    def rms(x: np.ndarray) -> float:
        return float(np.sqrt(np.mean(np.square(x)))) if x.size else 0.0

    def table(name: str) -> np.ndarray:
        return np.fromfile(d / f"{name}.table.f32", dtype=np.float32).reshape(NV, N)

    def heads(name: str) -> np.ndarray:
        return np.fromfile(d / f"{name}.heads.f32", dtype=np.float32).reshape(NCH, NV)

    def band_energy(x: np.ndarray, sr: int, lo: float, hi: float) -> float:
        m = x.mean(axis=1)
        spec = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
        f = np.fft.rfftfreq(len(m), 1 / sr)
        return float(spec[(f >= lo) & (f < hi)].sum() / max(spec.sum(), 1e-30))

    names = ("off", "drone", "spread_mult", "alias", "gate", "stress", "stress44", "sync", "frozen", "clean",
             "frozen_mod", "tempo", "tempo_rate", "tempo_slow", "resync_hz", "resync_off", "band_open", "band_pass", "band_reject", "band_pass_r", "band_reject_r",
             "twin_open", "twin_pass", "twin_cross", "twin12_res", "twin18_res", "twin18_mid", "twin18_colour",
             "twin_modw", "twin_modr", "aa", "naive",
             "lim_off", "lim_idle", "lim_color", "drv_zero", "drv_off", "lim_ceil", "env_ref", "env_duck",
             "res_on", "pan_ref", "pan_p25", "pan_m25", "pan_mono0", "pan_mono1", "pan_rot1", "pan_modw", "pan_lfo")
    for name in names:
        x, _ = wav(name)
        check(bool(np.isfinite(x).all()) and peak(x) <= 1.0, f"{name}: finite, peak <= 0 dBFS ({db(peak(x)):.1f})")

    x, sr = wav("off")
    check(peak(x) < 1e-6, f"off: silent in MIDI gate mode without a note (peak {db(peak(x)):.1f} dBFS)")

    x, sr = wav("drone")
    r = rms(seg(x, sr, 0.5, 4))
    check(r > 10 ** (-40 / 20), f"drone: audible from the start in Drone mode (rms {db(r):.1f} dBFS)")
    dc = float(np.abs(seg(x, sr, 1, 4).mean(axis=0)).max())
    check(dc < 0.01, f"drone: |dc| < 0.01 after the DC blocker ({dc:.4f})")
    h = heads("drone")
    check(bool(((h[0:2] >= 0) & (h[0:2] <= 1)).all()), "drone: head positions within 0..1")
    check(bool((h[2] == 1).all()), "drone: write enable 1 for all voices")
    check(bool(np.allclose(h[3], 0.1, atol=1e-6)), f"drone: effective Size 0.1 per voice ({h[3].round(4).tolist()})")
    fw = float(h[4, 0])
    check(abs(fw - 261.63) < 0.05, f"drone: init write frequency = note 60 = 261.63 Hz (D1) ({fw:.2f})")
    fr = float(h[5, 2])
    check(abs(fr - 261.63) < 0.05, f"drone: init read frequency (middle voice) = 261.63 Hz (D1) ({fr:.2f})")
    check(abs(float(h[9, 0]) - sr) < 0.5, f"drone: samplerate in the display data ({h[9, 0]:.0f})")
    t = table("drone")
    check(bool((t >= 0).all() and (t <= 1).all()), "drone: table values within 0..1")
    h = heads("spread_mult")
    lo, hi = 440 * 2 ** ((40.8 - 69) / 12), 440 * 2 ** ((79.2 - 69) / 12)
    check(abs(float(h[5, 0]) - lo) < 0.01 and abs(float(h[5, 4]) - hi) < 0.05,
          f"wide spread: Spread 48 st puts the outer read voices at {lo:.2f} / {hi:.2f} Hz (D73) "
          f"({h[5, 0]:.2f} / {h[5, 4]:.2f})")
    check(abs(float(h[5, 2]) - 261.63) < 0.05, f"wide spread: the middle voice keeps Read Pitch ({h[5, 2]:.2f})")
    ident = np.tile(np.arange(N, dtype=np.float64) / N, (NV, 1))
    changed = int((np.abs(t[:, :103] - ident[:, :103]) > 1e-6).sum())
    check(changed > 50, f"drone: the write pointer rewrites the active span ({changed} cells changed)")
    h = heads("alias")
    fw = float(h[4, 0])
    check(abs(fw - 16004.3) < 2.0, f"alias: v0.2 init write frequency = 16004 Hz (fs/3 + 4 Hz) ({fw:.1f})")
    t = table("alias")
    changed = int((np.abs(t[:, :103] - ident[:, :103]) > 1e-6).sum())
    check(changed > 50, f"alias: the write pointer rewrites the active span ({changed} cells changed)")

    x, sr = wav("gate")
    check(peak(seg(x, sr, 0, 0.45)) < 1e-6, "gate: silent before the MIDI gate")
    r = rms(seg(x, sr, 0.6, 2.4))
    check(r > 10 ** (-40 / 20), f"gate: audible while gated (rms {db(r):.1f})")
    check(peak(seg(x, sr, 2.8, 3.5)) < 1e-3, f"gate: decays after gate off (peak {db(peak(seg(x, sr, 2.8, 3.5))):.1f})")

    t = table("stress")
    check(bool(np.isfinite(t).all() and (t >= 0).all() and (t <= 1).all()), "stress: table values within 0..1")
    h = heads("stress")
    check(bool(np.isfinite(h).all()), "stress: display data finite")
    check(bool(((h[0:2] >= 0) & (h[0:2] <= 1)).all()), "stress: head positions within 0..1")
    x, sr = wav("stress")
    r = rms(x)
    check(r > 10 ** (-60 / 20), f"stress: not silent (rms {db(r):.1f})")

    t = table("frozen").astype(np.float64)
    check(float(np.abs(t - ident).max()) == 0.0, "frozen: write state Freeze keeps the identity table")
    t = table("clean").astype(np.float64)
    near = float((np.abs(t - ident) <= 1.0 / N + 1e-7).mean())
    check(near > 0.99, f"clean: Clean heals an aliased table back to identity ({near * 100:.2f} % of cells "
                       "within one cell value)")
    t = table("frozen_mod").astype(np.float64)
    check(float(np.abs(t - ident).max()) == 0.0, "frozen under modulation: no matrix depth writes in Freeze (D63)")
    t = table("sync").astype(np.float64)
    dev = float(np.abs(t - ident).max())
    check(dev <= 1.0 / N + 1e-7, f"sync: equal pitches keep the table within one cell value of identity "
                                 f"(max dev {dev * N:.3f} cells)")

    h = heads("tempo")
    check(abs(float(h[4, 0]) - 128.0) < 0.2, f"tempo: synced write = 1/16 x 64 / 4 at 120 BPM = 128 Hz ({h[4, 0]:.2f})")
    check(abs(float(h[5, 0]) - 2.0) < 0.01, f"tempo: synced read = 1/4 at 120 BPM = 2 Hz ({h[5, 0]:.3f})")
    check(abs(float(h[9, 3]) - 120.0) < 0.01, f"tempo: BPM in the display data ({h[9, 3]:.2f})")
    h = heads("tempo_rate")
    check(abs(float(h[4, 0]) - 256.0) < 0.4, f"sync rate: x2 doubles the synced write to 256 Hz, Transpose ignored ({h[4, 0]:.2f})")
    check(abs(float(h[5, 0]) - 4.0) < 0.02, f"sync rate: x2 doubles the synced read to 4 Hz ({h[5, 0]:.3f})")
    h = heads("tempo_slow")
    check(abs(float(h[4, 0]) - 8.0) < 0.02, f"sync rate: /16 gives a synced write of 8 Hz ({h[4, 0]:.3f})")
    check(abs(float(h[5, 2]) - 523.25) < 0.1, f"sync rate: Transpose +12 st still moves the Hz read pointer ({h[5, 2]:.2f})")

    # Resync (2026-11-26): bars 2 and 3 of a 120 BPM render (2 s each) with Hz pointers on a frozen table
    def bar_diff(name: str) -> float:
        x, sr_ = wav(name)
        return float(np.abs(seg(x, sr_, 2, 4) - seg(x, sr_, 4, 6)).max())
    dmax = bar_diff("resync_hz")
    check(dmax < 1e-6, f"resync: 1 bar restarts Hz pointers, consecutive bars are equal (max diff {dmax:.2e})")
    dmax = bar_diff("resync_off")
    check(dmax > 1e-3, f"resync: Off leaves Hz pointers alone, consecutive bars differ (max diff {dmax:.2e})")

    xo, sr = wav("band_open")
    xp, _ = wav("band_pass")
    xr, _ = wav("band_reject")
    eo = band_energy(seg(xo, sr, 0.5, 3), sr, 700, 1400)
    ep = band_energy(seg(xp, sr, 0.5, 3), sr, 700, 1400)
    er = band_energy(seg(xr, sr, 0.5, 3), sr, 700, 1400)
    check(ep > 1.5 * eo, f"band: Pass 1 oct at 1 kHz concentrates energy at 0.7-1.4 kHz ({eo:.3f} -> {ep:.3f})")
    check(er < 0.5 * eo, f"band: Reject 1 oct at 1 kHz removes energy at 0.7-1.4 kHz ({eo:.3f} -> {er:.3f})")

    # Aliasing R's Band Mode Param (D84) and Twin (D65, D68, D87-D89)
    def maxdiff(a: str, b: str) -> float:
        return float(np.abs(wav(a)[0] - wav(b)[0]).max())
    for a, b in (("band_pass", "band_pass_r"), ("band_reject", "band_reject_r")):
        dm = maxdiff(a, b)
        check(dm == 0.0, f"band mode: R's bmoder gives A's {a[5:]} sample-exactly (max diff {dm:.2e})")
    xto, _ = wav("twin_open")
    ro, rt = rms(seg(xo, sr, 0.5, 3)), rms(seg(xto, sr, 0.5, 3))
    check(abs(db(rt) - db(ro)) < 1.5, f"twin: Width 10, Res 0 is open like Pass ({db(ro):.1f} vs {db(rt):.1f} dBFS rms)")
    xtp, _ = wav("twin_pass")
    et = band_energy(seg(xtp, sr, 0.5, 3), sr, 700, 1400)
    check(et > 1.5 * eo, f"twin: Width 1 oct at 1 kHz concentrates energy at 0.7-1.4 kHz ({eo:.3f} -> {et:.3f})")
    xtc, _ = wav("twin_cross")
    a, b = seg(xtp, sr, 0.5, 3).ravel(), seg(xtc, sr, 0.5, 3).ravel()
    corr = float(np.dot(a, b) / max(np.linalg.norm(a) * np.linalg.norm(b), 1e-30))
    check(corr < -0.99, f"twin: crossed peaks (Width -1) invert the band (correlation {corr:+.4f})")
    for name in ("twin12_res", "twin18_res", "twin18_mid"):
        x, _ = wav(name)
        check(rms(seg(x, sr, 0.5, 3)) > 1e-3, f"{name}: audible ({db(rms(seg(x, sr, 0.5, 3))):.1f} dBFS rms)")
    dm = maxdiff("twin18_mid", "twin18_colour")
    check(dm > 1e-3, f"twin: Colour changes the sound (max diff {dm:.3f})")
    for name, ref in (("twin_modw", "twin_open"), ("twin_modr", "twin18_mid")):
        dm = maxdiff(name, ref)
        check(dm > 1e-3, f"{name}: the Mod Wheel moves the target (max diff against {ref} {dm:.3f})")

    xa, _ = wav("aa")
    xn, _ = wav("naive")
    diff = float(np.abs(xa - xn).max())
    check(diff > 1e-3, f"aa: anti-aliased ramps change the output (max diff {diff:.3f})")

    # exact bypasses (D17, D19); the section switches fade in 5 ms and snap, so compare after 0.2 s
    def same(a: str, b: str, t0: float = 0.0) -> float:
        xa, sra = wav(a)
        xb, _ = wav(b)
        return float(np.abs(seg(xa, sra, t0, 2) - seg(xb, sra, t0, 2)).max())
    dmax = same("lim_off", "lim_idle")
    check(dmax == 0.0, f"limiter: on but not limiting, Saturation 0 = exact bypass (max diff {dmax:.2e})")
    dmax = same("lim_idle", "lim_color")
    check(dmax == 0.0, f"limiter: Color alone changes nothing (max diff {dmax:.2e})")
    dmax = same("drv_zero", "drv_off")
    check(dmax == 0.0, f"drive: section off = exact bypass, from the first sample (max diff {dmax:.2e})")
    x, sr = wav("lim_ceil")
    p6 = peak(seg(x, sr, 0.05, 2))
    check(p6 <= 10 ** (-6 / 20) + 1e-6, f"limiter: +24 dB into a -6 dB ceiling stays below it ({db(p6):.2f} dBFS)")
    check(rms(x) > 10 ** (-30 / 20), f"limiter: still audible at the ceiling (rms {db(rms(x)):.1f})")
    xr_, sr = wav("env_ref")
    xd, _ = wav("env_duck")
    rr, rd_ = rms(seg(xr_, sr, 0.5, 2)), rms(seg(xd, sr, 0.5, 2))
    check(rd_ < rr * 10 ** (-3 / 20), f"env follower: Env -> Output -100 % lowers the level ({db(rr):.1f} -> {db(rd_):.1f})")
    xo, _ = wav("res_on")
    dmax = same("env_ref", "res_on", 0.2)
    check(dmax > 1e-3, f"resonator: section on changes the output, off is the default (max diff {dmax:.3f})")

    # Pan Rotate (D92-D95). The pan law itself, mirrored from the GenExpr (same formula, numpy double):
    # rotation 0 keeps the five places exactly, whole rotations are permutations of them, and the place
    # moves continuously (the return arc sweeps at most 4x as fast as the rotation).
    def ring_pan(pos: np.ndarray, rot: float) -> np.ndarray:
        lo, span = -1.25, 2.5
        x = pos + 0.5 * rot
        p = x - np.floor((x - lo) / span) * span
        return np.sign(p) * np.minimum(np.abs(p), 5 - 4 * np.abs(p))
    pos = (np.arange(NV) - (NV - 1) * 0.5) / ((NV - 1) * 0.5)
    check(np.array_equal(ring_pan(pos, 0.0), pos), "pan rotate: rotation 0 keeps the places exactly")
    perms = [np.allclose(np.sort(ring_pan(pos, float(k))), pos) for k in range(-2, 3)]
    check(all(perms), "pan rotate: whole rotations -2 ... +2 are permutations of the five places")
    order = [int(np.argmax(ring_pan(pos, float(k)))) + 1 for k in range(0, 3)]
    check(order == [5, 4, 3], f"pan rotate: the rightmost voice at rotation 0 / 1 / 2 is {order} (5, 4, 3)")
    rots = np.linspace(-2.5, 2.5, 50001)
    track = np.array([ring_pan(pos, r) for r in rots])
    jump = float(np.abs(np.diff(track, axis=0)).max()) / (rots[1] - rots[0])
    check(jump <= 2.0 + 1e-6, f"pan rotate: continuous, at most 4x the rotation's own speed ({jump:.3f} per place, 0.5 = 1x)")
    check(np.allclose(ring_pan(pos, 2.5), ring_pan(pos, -2.5)), "pan rotate: +2.5 and -2.5 are the same place")

    # the renders
    def tail(a: str, b: str, t0: float) -> float:
        xa, sra = wav(a)
        xb, _ = wav(b)
        return float(np.abs(seg(xa, sra, t0, 2) - seg(xb, sra, t0, 2)).max())
    dm = tail("pan_p25", "pan_m25", 0.0)
    check(dm < 1e-12, f"pan rotate: Rotate +2.5 and -2.5 render the same (max diff {dm:.2e})")
    dm = tail("pan_mono0", "pan_mono1", 0.0)
    check(dm == 0.0, f"pan rotate: at Width 0 the rotation changes nothing (max diff {dm:.2e})")
    dm = tail("pan_ref", "pan_rot1", 0.0)
    check(dm > 1e-3, f"pan rotate: Rotate +1 changes the stereo image (max diff {dm:.3f})")
    xr0, sr = wav("pan_ref")
    xr1, _ = wav("pan_rot1")
    m0, m1 = seg(xr0, sr, 0.2, 2).sum(axis=1), seg(xr1, sr, 0.2, 2).sum(axis=1)
    check(rms(m0) > 0 and abs(db(rms(m1)) - db(rms(m0))) < 3, f"pan rotate: L+R level stays within 3 dB "
          f"({db(rms(m0)):.1f} -> {db(rms(m1)):.1f} dBFS rms)")
    dm = tail("pan_modw", "pan_rot1", 1.0)
    check(dm < 1e-4, f"pan rotate: target Mod Wheel 40 % = Rotate +1 once the wheel has settled (max diff {dm:.2e})")
    xl, sr = wav("pan_lfo")
    check(bool(np.isfinite(xl).all()) and peak(xl) <= 1.0, f"pan rotate: a Saw LFO at 100 % turns the voices, "
          f"finite (peak {db(peak(xl)):.1f} dBFS)")

    print(f"\n{len(fails)} failed" if fails else "\nall checks passed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
