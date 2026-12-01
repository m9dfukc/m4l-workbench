#!/usr/bin/env python3
"""Face r3 - r5 checks of the tg host renders (devices/tg/test/host/run.sh): AA (gen~ `aa`, the voices at 2x;
r4: 4x), the L/R ring (tgscope channels 2, 3), Sync On, the FM glide and syncsoft. Never plays audio.

1. AA off is the engine before r3 bit for bit: every render in --prev2 (the r2 engine's renders, made by
   the previous run.sh) equals the render of the same name now, sample for sample.
2. AA on: the renders are finite, within -1 .. 1 and not silent; at 96 kHz it acts (the voices at
   192 kHz), above 96 kHz it does nothing (aa_init192 = init192 sample for sample).
3. The AA switch: the voice sum (out3, the tap) dips to 0 at the switch and comes back; no NaN.
4. The L/R ring: a render with the shell's (tg.amxd) buffer sizes (--lr) sounds as one without (tone_lr = tone), and the
   ring's newest frames are the output's samples every 2 samples at 48 kHz.
5. Info: the share of energy in 4-12, 12-20 and 20-24 kHz with AA off and on (the measure for "brilliance").
6. r4 (user, Live 2026-12-01): every render in --prev3 (the r3 engine's renders) equals the render of the same name
   now (AA Off and 2x unchanged; R and RV set aa=0, since AA's default is 2x now); AA 4x finite, not silent, other
   than 2x, at 96 kHz the same as 2x; the switch 2x -> 4x -> Off dips and comes back; the defaults as shipped are
   AA 2x; Sync On off = every note-value voice on Off, sample for sample; the Sync On switch and the FM glide
   finite; CPU of AA Off / 2x / 4x (info).
7. r5 (face-r4 F10): syncsoft, the declick of Par FM's resets: with Hard Sync on (xsyncfm 2) the default 1 ms
   lowers the click after a grid pulse by more than 5 dB against syncsoft 0; with xsyncfm 1 (the default, Hard
   Sync off) it changes nothing on the grid, sample for sample.

Usage: uv run python check_aa.py BUILD_HOST_DIR [--prev2 R2_RENDER_DIR] [--prev3 R3_RENDER_DIR]
Exit 0 when every check passes.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import soundfile as sf


def main(argv: list[str]) -> int:
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0 if argv else 2
    d = Path(argv[0])
    prev2 = Path(argv[argv.index("--prev2") + 1]) if "--prev2" in argv else None
    prev3 = Path(argv[argv.index("--prev3") + 1]) if "--prev3" in argv else None
    fails: list[str] = []

    def wav(name: str, folder: Path = d) -> tuple[np.ndarray, int]:
        x, sr = sf.read(folder / name, dtype="float32", always_2d=True)
        return x, sr

    def ok(cond: bool, msg: str) -> None:
        print(("ok   " if cond else "FAIL ") + msg)
        if not cond:
            fails.append(msg)

    # 1 AA off = r2
    # the renders with a Level change mid-render differ since the Levels ramp over 20 ms (2026-12-01, user;
    # check_levels.py compares them with the r5 engine: equal up to the change)
    level_ramp = {"jumps.wav", "rv_tail.wav", "rv_tail.tap.wav", "rv_tail_long.wav", "rv_tail_long.tap.wav"}
    if prev2 and prev2.is_dir():
        names = sorted(p.name for p in prev2.glob("*.wav") if p.name not in level_ramp)
        diff = []
        for n in names:
            if not (d / n).exists():
                diff.append(f"{n} (missing)")
                continue
            a, _ = wav(n, prev2)
            b, _ = wav(n)
            if a.shape != b.shape or not np.array_equal(a, b):
                diff.append(n)
        ok(not diff, f"AA off: {len(names) - len(diff)} / {len(names)} renders of the r2 engine equal sample for sample"
           + (f"; differ: {', '.join(diff[:8])}" if diff else ""))
    else:
        print("info no --prev2 folder: the comparison with the r2 engine is skipped")

    # 2 AA on
    for n in ("aa_init.wav", "aa_tone.wav", "aa_rhythm.wav", "aa_rv.wav", "aa_sw.wav"):
        x, _ = wav(n)
        fin = bool(np.isfinite(x).all())
        pk = float(np.max(np.abs(x))) if fin else float("nan")
        rms = float(np.sqrt(np.mean(x.astype(np.float64) ** 2))) if fin else float("nan")
        ok(fin and pk <= 1.0 and rms > 1e-4, f"{n}: finite, peak {pk:.4f}, rms {20 * np.log10(max(rms, 1e-12)):.1f} dBFS")
    a, _ = wav("aa_init96.wav")
    b, _ = wav("init96.wav")
    ok(a.shape == b.shape and np.isfinite(a).all() and not np.array_equal(a, b), "96 kHz: AA acts (the voices at 192 kHz)")
    a, _ = wav("aa_init192.wav")
    b, _ = wav("init192.wav")
    ok(a.shape == b.shape and np.array_equal(a, b), "192 kHz: AA does nothing (aa_init192 = init192)")

    # 3 the switch's dip: AA on at 2 s, off at 4 s; the tap (mono) reaches 0 within 10 ms after each switch
    t, sr = wav("aa_sw.tap.wav")
    t = t[:, 0]
    for at in (2.0, 4.0):
        i0 = int(at * sr)
        win = np.abs(t[i0: i0 + int(0.03 * sr)])
        j = int(np.argmin(win))
        ok(float(win[j]) < 1e-6 and j < int(0.012 * sr) + 64,
           f"switch at {at} s: the voice sum dips to {win[j]:.2e} after {1000 * j / sr:.1f} ms")
        after = np.abs(t[i0 + int(0.05 * sr): i0 + int(0.25 * sr)])
        ok(float(after.max()) > 1e-3, f"switch at {at} s: the voice sum is back after 50 ms (max {after.max():.3f})")

    # 4 the L/R ring
    a, _ = wav("tone_lr.wav")
    b, _ = wav("tone.wav")
    ok(a.shape == b.shape and np.array_equal(a, b), "L/R ring: tg A's buffer sizes do not change the sound (tone_lr = tone)")
    st = np.fromfile(d / "tone_lr.state.f32", dtype=np.float32)
    sc = np.fromfile(d / "tone_lr.scope.f32", dtype=np.float32).reshape(2048, 4)
    ok(st.size == 49, f"tgstate holds 49 frames ({st.size})")
    w = int(st[48]) if st.size == 49 else 0
    best = None
    for o in (0, 1, 2, 3, 4, 63, 64):
        n = 200
        ring = np.array([sc[(w - 1 - k) % 2048, 2:4] for k in range(n)])
        outs = np.array([a[len(a) - 1 - o - 2 * k] for k in range(n)])
        err = float(np.max(np.abs(ring - outs)))
        if best is None or err < best[1]:
            best = (o, err)
    ok(best is not None and best[1] < 1e-6, f"L/R ring = the output every 2 samples (offset {best[0]}, max error {best[1]:.1e})")

    # 5 info: energy above 12 kHz
    for off, on in (("tone.wav", "aa_tone.wav"), ("rhythm.wav", "aa_rhythm.wav"), ("init.wav", "aa_init.wav")):
        for n in (off, on):
            x, sr = wav(n)
            m = x.mean(axis=1).astype(np.float64)
            m = m[int(sr):]  # after the first second
            spec = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
            fr = np.fft.rfftfreq(len(m), 1 / sr)
            tot = max(spec.sum(), 1e-300)
            bands = [(4000, 12000), (12000, 20000), (20000, sr / 2)]
            parts = ", ".join(f"{lo / 1000:.0f}-{hi_ / 1000:.0f} kHz {10 * np.log10(max(spec[(fr >= lo) & (fr < hi_)].sum() / tot, 1e-30)):.1f} dB"
                              for lo, hi_ in bands)
            print(f"info {n}: energy share {parts}")
    # 6 r4
    if prev3 and prev3.is_dir():
        # the renders with AA on from the start differ by design (r4, Gemini's review: a load no longer dips the
        # voice sum for 10 ms; load = reset); every other r3 render must be equal
        load_dip = {"aa_init.wav", "aa_rhythm.wav", "aa_tone.wav", "aa_rv.wav", "aa_init96.wav"}
        names = sorted(p.name for p in prev3.glob("*.wav") if not p.name.startswith("cpu_") and p.name not in load_dip
                       and p.name not in level_ramp)
        diff = []
        for n in names:
            if not (d / n).exists():
                diff.append(f"{n} (missing)")
                continue
            a, _ = wav(n, prev3)
            b, _ = wav(n)
            if a.shape != b.shape or not np.array_equal(a, b):
                diff.append(n)
        ok(not diff, f"r4: {len(names) - len(diff)} / {len(names)} renders of the r3 engine equal sample for sample"
           + (f"; differ: {', '.join(diff[:8])}" if diff else ""))
    else:
        print("info no --prev3 folder: the comparison with the r3 engine is skipped")
    for n in ("aa4_init.wav", "aa4_tone.wav", "aa4_rhythm.wav", "aa4_rv.wav", "aa4_init44.wav", "aa4_sw.wav", "def_rv.wav",
              "syncon_sw.wav", "fmglide.wav"):
        x, _ = wav(n)
        fin = bool(np.isfinite(x).all())
        pk = float(np.max(np.abs(x))) if fin else float("nan")
        rms = float(np.sqrt(np.mean(x.astype(np.float64) ** 2))) if fin else float("nan")
        quiet_ok = n == "fmglide.wav"  # every level 0: the voices are not heard
        ok(fin and pk <= 1.0 and (quiet_ok or rms > 1e-4), f"{n}: finite, peak {pk:.4f}, rms {20 * np.log10(max(rms, 1e-12)):.1f} dBFS")
    for a_, b_ in (("aa4_tone.wav", "aa_tone.wav"), ("aa4_init.wav", "aa_init.wav")):
        a, _ = wav(a_)
        b, _ = wav(b_)
        ok(a.shape == b.shape and not np.array_equal(a, b), f"AA 4x acts: {a_} differs from {b_}")
    a, _ = wav("aa4_init96.wav")
    b, _ = wav("aa_init96.wav")
    ok(a.shape == b.shape and np.array_equal(a, b), "96 kHz: AA 4x acts as 2x (aa4_init96 = aa_init96)")
    a, _ = wav("def_rv.wav")
    b, _ = wav("aa_rv.wav")
    ok(a.shape == b.shape and np.array_equal(a, b), "the defaults as shipped are AA 2x (def_rv = aa_rv)")
    t, sr = wav("aa4_sw.tap.wav")
    t = t[:, 0]
    for at in (2.0, 4.0):
        i0 = int(at * sr)
        win = np.abs(t[i0: i0 + int(0.03 * sr)])
        j = int(np.argmin(win))
        ok(float(win[j]) < 1e-6 and j < int(0.012 * sr) + 64,
           f"AA 4x switch at {at} s: the voice sum dips to {win[j]:.2e} after {1000 * j / sr:.1f} ms")
        after = np.abs(t[i0 + int(0.05 * sr): i0 + int(0.25 * sr)])
        ok(float(after.max()) > 1e-3, f"AA 4x switch at {at} s: the voice sum is back after 50 ms (max {after.max():.3f})")
    for n in ("aa_retrig.wav", "aa4_retrig.wav"):
        x, sr = wav(n)
        first, last = x[: int(sr)], x[2 * int(sr): 3 * int(sr)]
        ok(first.shape == last.shape and np.array_equal(first, last), f"{n}: load = Run's reset (2 .. 3 s equals 0 .. 1 s)")
    for n in ("aa_init.wav", "aa4_init.wav"):
        x, sr = wav(n)
        head = float(np.max(np.abs(x[:16])))
        ok(head > 0 or float(np.max(np.abs(x[: int(0.02 * sr)]))) > 1e-3, f"{n}: no 10-ms dip at load (first 16 samples peak {head:.2e})")
    a, _ = wav("syncon0.wav")
    b, _ = wav("syncon0_ref.wav")
    ok(a.shape == b.shape and np.array_equal(a, b), "Sync On off = every note-value voice on Off (syncon0 = syncon0_ref)")
    pa = (d / "syncon0.pulses.txt").read_text() if (d / "syncon0.pulses.txt").exists() else None
    pb = (d / "syncon0_ref.pulses.txt").read_text() if (d / "syncon0_ref.pulses.txt").exists() else None
    ok(pa is not None and pa == pb, "Sync On off: the same pulses as with the voices on Off (Man's restart only)")
    for n in ("tone", "rhythm", "init"):
        x, sr = wav(f"aa4_{n}.wav")
        m = x.mean(axis=1).astype(np.float64)[int(sr):]
        spec = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
        fr = np.fft.rfftfreq(len(m), 1 / sr)
        tot = max(spec.sum(), 1e-300)
        parts = ", ".join(f"{lo / 1000:.0f}-{hi_ / 1000:.0f} kHz {10 * np.log10(max(spec[(fr >= lo) & (fr < hi_)].sum() / tot, 1e-30)):.1f} dB"
                          for lo, hi_ in [(4000, 12000), (12000, 20000), (20000, sr / 2)])
        print(f"info aa4_{n}.wav: energy share {parts}")
    # r5 syncsoft: the high-frequency energy in the 3 ms after each 1/16 grid point against the 3 ms before it
    def click_db(n: str) -> float:
        x, sr = wav(n)
        m = x.mean(axis=1).astype(np.float64)
        hp = np.diff(m, prepend=m[0])
        n3 = int(0.003 * sr)
        a_, b_ = [], []
        for k in range(8, int((len(m) / sr - 0.6) / 0.125)):
            i = int((0.5 + k * 0.125) * sr)
            a_.append(np.mean(hp[i:i + n3] ** 2))
            b_.append(np.mean(hp[i - n3:i] ** 2))
        return float(10 * np.log10(np.mean(a_) / np.mean(b_)))
    c0, c1 = click_db("ss_hard0.wav"), click_db("ss_hard1.wav")
    ok(c0 - c1 > 5, f"syncsoft 1 ms (default) with Hard Sync on: the click after a pulse {c0:+.1f} -> {c1:+.1f} dB")
    a, _ = wav("ss_grid1.wav")
    b, _ = wav("ss_grid0.wav")
    ok(a.shape == b.shape and np.array_equal(a, b), "Hard Sync off: syncsoft changes nothing on the grid (ss_grid1 = ss_grid0)")
    for k, label in ((0, "Off"), (1, "2x"), (2, "4x")):
        f = d / f"cpu_aa{k}.time"
        if f.exists():
            real = [ln.split()[1] for ln in f.read_text().splitlines() if ln.startswith("real")]
            print(f"info cpu: 60 s of tone with the reverb, AA {label}: {real[0] if real else '?'} s")
    print("check_aa: OK" if not fails else f"check_aa: {len(fails)} problems")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
