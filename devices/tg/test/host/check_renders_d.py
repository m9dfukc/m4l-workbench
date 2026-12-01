"""Stimuli and pass/fail checks for the host test of the variant tg D "Guest" (run_d.sh).

Usage:
  uv run python check_renders_d.py stimuli DIR             write the stimuli (48 kHz float32 WAVs)
  uv run python check_renders_d.py splice A.wav B.wav T OUT  the first T seconds of A, then B
  uv run python check_renders_d.py check BUILD_HOST_D_DIR    the checks (exit 0 = all pass)

The stimuli are generated here, never committed and never played: white noise, a click-and-burst loop at
120 BPM (kick, snare, hats; 4 bars), silence, a 0 dBFS square at 100 Hz.

Checks (docs/variants-ideas.md 3 and 10.3, docs/variant-d.md):
  null       the neutral setting (Listen 0, Blend 0, Follow 0, Mix 1): D's out3 equals A's out3 (A with
             its reverb at Mix 0 and Boost off) sample for sample, for noise, silence, the loop and the
             square at +24 dB, for rhythm, tone and extreme values and with the transport running
  silence    silence in with Follow on: silence out (below -90 dBFS; the guest slots hold 0); the loop that
             stops: the output falls below -90 dBFS within 3.5 s
  extremes   +24 dB input, Listen 8, Blend 0 / 1, every value at the top, 44.1 / 96 kHz, jumping dials:
             finite and inside the output ceiling (|y| < 1)
  guest      the guest slots follow the loop (envelope correlation), hold 0 at Listen 0; Listen 8 moves
             every read position by 8 slots in the state buffer
  drive      the input drives the network: the envelope correlation input -> output (Follow off, Blend 0)
             grows with Listen
  bypass     Mix 0 and Run off give the dry signal exactly (below the ceiling's knee); determinism; the
             display buffers do not change the audio
  levels     the default state is audible and below full scale (reported in dBFS)
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import soundfile as sf

SR = 48000
NSTATE = 64       # tgstate frames of tg_d
BLOCK = 64        # render_d's default vector size: --statelog writes one frame set per block
KNEE = 0.96


def db(v: float) -> float:
    return 20 * np.log10(max(float(v), 1e-12))


def write(path: Path, x: np.ndarray) -> None:
    sf.write(str(path), x.astype(np.float32), SR, subtype="FLOAT")


# ---- stimuli -----------------------------------------------------------------------------------------------

def stimuli(d: Path) -> None:
    d.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(20261201)
    n = 10 * SR
    write(d / "noise.wav", rng.uniform(-0.5, 0.5, (n, 2)))
    write(d / "silence.wav", np.zeros((n, 2)))
    t = np.arange(4 * SR) / SR
    write(d / "square.wav", np.stack([np.sign(np.sin(2 * np.pi * 100 * t + 1e-9))] * 2, axis=1))

    # the loop: 120 BPM, 4 bars of 4/4 = 8 s. Kick on every beat, snare on 2 and 4, hats on the off-beats;
    # bar 3 drops the kick (a change the network can follow)
    beat = SR // 2
    loop = np.zeros((16 * beat, 2))

    def add(at: int, x: np.ndarray, pan: float = 0.0) -> None:
        m = min(len(x), len(loop) - at)
        loop[at:at + m, 0] += x[:m] * (1 - pan)
        loop[at:at + m, 1] += x[:m] * (1 + pan)

    tk = np.arange(int(0.4 * SR)) / SR
    f = 50 + 110 * np.exp(-tk / 0.03)
    kick = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tk / 0.12)
    kick[: int(0.002 * SR)] += 0.5
    ts = np.arange(int(0.25 * SR)) / SR
    snare = (0.6 * rng.uniform(-1, 1, len(ts)) + 0.4 * np.sin(2 * np.pi * 185 * ts)) * np.exp(-ts / 0.07)
    th = np.arange(int(0.06 * SR)) / SR
    hat = np.diff(rng.uniform(-1, 1, len(th) + 1)) * np.exp(-th / 0.015) * 0.35
    for b in range(16):
        if b // 4 != 2:
            add(b * beat, kick)
        if b % 2 == 1:
            add(b * beat, snare * 0.7, 0.1)
        add(b * beat + beat // 2, hat, -0.3)
    loop *= 0.8 / np.max(np.abs(loop))
    write(d / "loop.wav", loop)
    print(f"stimuli: noise, loop (peak {np.max(np.abs(loop)):.2f}), silence, square written to {d}")


def splice(a: Path, b: Path, secs: float, out: Path) -> None:
    xa, _ = sf.read(str(a), dtype="float64", always_2d=True)
    xb, _ = sf.read(str(b), dtype="float64", always_2d=True)
    n = int(secs * SR)
    write(out, np.concatenate([xa[:n], xb]))


# ---- checks ------------------------------------------------------------------------------------------------

class Report:
    def __init__(self) -> None:
        self.fails = 0

    def ok(self, cond: bool, what: str) -> None:
        print(("PASS " if cond else "FAIL ") + what)
        if not cond:
            self.fails += 1


def rd(p: Path) -> np.ndarray:
    x, _ = sf.read(str(p), dtype="float64", always_2d=True)
    return x


def env(x: np.ndarray, win: int = 960) -> np.ndarray:
    """RMS per window of 20 ms (mono sum)."""
    m = x.mean(axis=1) if x.ndim == 2 else x
    n = len(m) // win
    return np.sqrt(np.mean(m[: n * win].reshape(n, win) ** 2, axis=1))


def corr(a: np.ndarray, b: np.ndarray) -> float:
    n = min(len(a), len(b))
    a, b = a[:n], b[:n]
    if np.std(a) < 1e-15 or np.std(b) < 1e-15:
        return 0.0
    return float(np.corrcoef(a, b)[0, 1])


def statelog(p: Path) -> np.ndarray:
    v = np.fromfile(str(p), dtype=np.float32)
    return v.reshape(-1, NSTATE).astype(np.float64)


def check(d: Path) -> int:
    R = Report()

    print("-- null: the neutral setting against A (out3, sample for sample)")
    for a, n in (("a_init", "n_init_noise"), ("a_init", "n_init_sil"), ("a_tone", "n_tone_loop"),
                 ("a_rhythm", "n_rhythm_sq"), ("a_ext", "n_ext_noise"), ("a_sync", "n_sync_loop")):
        xa, xn = rd(d / f"{a}.tap.wav")[:, 0], rd(d / f"{n}.tap.wav")[:, 0]
        diff = float(np.max(np.abs(xa - xn))) if len(xa) == len(xn) else float("inf")
        R.ok(len(xa) == len(xn) and diff == 0.0 and np.max(np.abs(xa)) > 0,
             f"{n} = {a}: max |diff| {diff:.3g} over {len(xa)} samples (A's tap peak {np.max(np.abs(xa)):.3f})")

    print("-- silence")
    for n in ("sil_def", "sil_blend"):
        x = rd(d / f"{n}.wav")
        R.ok(np.all(np.isfinite(x)) and db(np.max(np.abs(x))) < -90, f"{n}: silence in, peak {db(np.max(np.abs(x))):.1f} dBFS")
    st = statelog(d / "sil_def.statelog.f32")
    R.ok(np.max(np.abs(st[:, 48:56])) < 1e-6, f"sil_def: guest slots max {np.max(np.abs(st[:, 48:56])):.3g} (want 0)")
    x = rd(d / "gap_def.wav")
    t0 = int(7.5 * SR)
    pk = db(np.max(np.abs(x[t0:])))
    pk_on = db(np.max(np.abs(x[SR: 4 * SR])))
    R.ok(pk < -90 and pk_on > -30, f"gap_def: the loop stops at 4 s; peak 1-4 s {pk_on:.1f} dBFS, after 7.5 s {pk:.1f} dBFS")

    print("-- extremes: finite, inside the output ceiling")
    for n in ("x_noise_b1", "x_square_b1", "x_loop_b1", "x_noise_b0", "x_square_b0", "x_loop_b0", "x_sq_mix",
              "x_loop_44", "x_loop_96", "x_jumps"):
        x = rd(d / f"{n}.wav")
        fin = bool(np.all(np.isfinite(x)))
        pk = float(np.max(np.abs(x))) if fin else float("nan")
        R.ok(fin and pk < 1.0 and pk > 1e-3, f"{n}: peak {pk:.4f} ({db(pk):.2f} dBFS), finite {fin}")

    print("-- guest slots and read positions")
    st = statelog(d / "g_loop.statelog.f32")
    st0 = statelog(d / "g_loop_l0.statelog.f32")
    dry = rd(d / "g_loop.dry.wav")
    nb = min(len(st), len(dry) // BLOCK)
    # per 20 ms (15 blocks): the input's RMS and the largest |guest slot| (the slots hold instantaneous band
    # values: the largest over a window is their envelope)
    w = 15
    nn = nb // w
    din = np.sqrt(np.mean(dry[: nn * w * BLOCK].mean(axis=1).reshape(nn, w * BLOCK) ** 2, axis=1))
    g = np.max(np.abs(st[: nn * w, 48:56]), axis=1).reshape(nn, w).max(axis=1)
    skip = int(1.0 * SR / BLOCK / w)  # after the Listen ramp
    c = corr(din[skip:], g[skip:])
    R.ok(c > 0.5, f"g_loop: envelope correlation input -> guest slots {c:.2f} (want > 0.5); slots max {g.max():.2f}")
    R.ok(np.max(np.abs(st0[:, 48:56])) == 0.0, "g_loop_l0: guest slots hold exactly 0 at Listen 0")
    k1 = int(1.0 * SR / BLOCK)
    n2 = min(len(st), len(st0))
    dpos = st[k1:n2, 16:32] - st0[k1:n2, 16:32]
    R.ok(np.max(np.abs(dpos - 8)) < 1e-3 and np.all(np.abs(st[k1:n2, 56] - 8) < 1e-6),
         f"g_loop: Listen 8 moves every read position by 8 slots (max deviation {np.max(np.abs(dpos - 8)):.2g})")
    fe = st[:, 57]
    R.ok(fe.max() > 0.9 and fe.min() < 0.5, f"g_loop: Follow's envelope in the state buffer swings {fe.min():.2f} .. {fe.max():.2f}")

    print("-- drive: envelope correlation input -> output, Follow off, Blend 0")
    res = {}
    for vs in ("rhythm", "tone"):
        for L in ("0", "2.8", "8"):
            x, dr = rd(d / f"e_{vs}_{L}.wav"), rd(d / f"e_{vs}_{L}.dry.wav")
            s0 = 2 * SR // 960
            res[(vs, L)] = corr(env(dr)[s0:], env(x)[s0:])
        print(f"     {vs}: Listen 0 {res[(vs, '0')]:+.2f}, 35 % {res[(vs, '2.8')]:+.2f}, 100 % {res[(vs, '8')]:+.2f}")
    R.ok(any(res[(vs, "8")] > res[(vs, "0")] + 0.1 for vs in ("rhythm", "tone")),
         "drive: at Listen 100 % the output follows the input more than at Listen 0 (by > 0.1, one value set)")

    print("-- bypass, determinism")
    for n in ("b_mix0", "b_off"):
        x, dr = rd(d / f"{n}.wav"), rd(d / f"{n}.dry.wav")
        below = np.abs(dr) < KNEE
        diff = float(np.max(np.abs(x[below] - dr[below])))
        R.ok(diff == 0.0, f"{n}: output = dry signal, max |diff| {diff:.3g}")
    a, b, c_ = rd(d / "def_loop.wav"), rd(d / "def_loop2.wav"), rd(d / "def_loop_nobuf.wav")
    R.ok(np.array_equal(a, b), "def_loop: two renders are equal")
    R.ok(np.array_equal(a, c_), "def_loop: renders with and without the display buffers are equal")

    print("-- levels (dBFS; RMS over the render after 1 s)")
    for n in ("def_loop", "lv_net", "lv_carve", "lv_net_noise", "lv_carve_noise", "lv_tone"):
        x = rd(d / f"{n}.wav")[SR:]
        rms, pk = db(np.sqrt(np.mean(x ** 2))), db(np.max(np.abs(x)))
        R.ok(np.all(np.isfinite(x)) and rms > -40 and pk < 0, f"{n}: RMS {rms:.1f}, peak {pk:.1f}")
    dr = rd(d / "def_loop.dry.wav")[SR:]
    print(f"     the loop itself: RMS {db(np.sqrt(np.mean(dr ** 2))):.1f}, peak {db(np.max(np.abs(dr))):.1f}")
    tm = d / "cpu_d.time"
    if tm.is_file():
        for line in tm.read_text().splitlines():
            if line.startswith("real"):
                print(f"     cpu: 60 s at 48 kHz rendered in {line.split()[1]} s")

    print(f"check_renders_d: {'all checks passed' if not R.fails else f'{R.fails} FAILED'}")
    return 1 if R.fails else 0


def main(argv: list[str]) -> int:
    if len(argv) >= 2 and argv[0] == "stimuli":
        stimuli(Path(argv[1]))
        return 0
    if len(argv) == 5 and argv[0] == "splice":
        splice(Path(argv[1]), Path(argv[2]), float(argv[3]), Path(argv[4]))
        return 0
    if len(argv) == 2 and argv[0] == "check":
        return check(Path(argv[1]))
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
