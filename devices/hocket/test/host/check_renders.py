"""Pass/fail checks on the host renders of the tg gen~ export (see run.sh).

Usage: uv run python check_renders.py BUILD_HOST_DIR [--ref V01_RENDER_DIR]

--ref: a folder with renders of the v0.1 engine (before sync, X/Y, the display buffers and the
reverb); the scenarios whose settings did not change must equal them sample for sample. Scenarios
1 - 17 of run.sh render with rvmix 0 and boost 0, so they are the engine before Boost and reverb.
The output ceiling (port-decisions 3.9) came after those references: it is the identity below its
knee at 0.96, so the comparison is exact there; a sample the reference has above the knee (up to
its hard clip at 1) must now lie between the knee and 1, with the same sign.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

# pulses per quarter note of the sync choices 0 .. 13 (tg.genexpr, ppbt)
PPB = [12, 6, 3, 1.5, 0.75, 0.375, 8, 4, 2, 1, 0.5, 0.25, 0.125, 0.0625]
# run.sh SYNCV: voice 1 1/4, 2 1/16, 3 1/4T, 4 4/1, 5 1/32T, 6 1/1, 7 Off, 8 Man
SYNCV = [9, 7, 3, 13, 0, 11, 14, 15]
XYC = 0.35355
KNEE = 0.96      # the output ceiling's knee (tg.genexpr, oceil)


def db(v: float) -> float:
    return 20 * np.log10(max(v, 1e-12))


def ideal_pulses(sr: int, seconds: float, bpm: float, events: list[tuple[float, str, float | None]],
                 loop: tuple[float, float] | None, sync: list[int]) -> list[list[tuple[int, bool]]]:
    """The harness's transport, replayed: per voice the samples where a sync pulse belongs, each
    with a flag "at a discontinuity" (start, jump, loop wrap: the engine may be late there)."""
    frames = int(seconds * sr)
    ev = sorted((int(round(t * sr)), kind, val) for t, kind, val in events)
    out: list[list[tuple[int, bool]]] = [[] for _ in sync]
    pos, playing, prev, disc = 0.0, False, 0.0, True
    ei = 0
    for k in range(frames):
        while ei < len(ev) and ev[ei][0] == k:
            _, kind, val = ev[ei]
            if kind == "tempo":
                bpm = val
            elif kind == "play":
                playing, disc = True, True
                if val is not None:
                    pos = val
            elif kind == "stop":
                playing = False
            elif kind == "jump":
                pos, disc = val, True
            ei += 1
        if playing:
            dbeat = bpm / (60.0 * sr)
            for v, s in enumerate(sync):
                if s > 13:
                    continue
                q = pos * PPB[s]
                if disc:
                    if q - math.floor(q) < 1.5 * dbeat * PPB[s]:
                        out[v].append((k, True))
                elif math.floor(q) != math.floor(prev * PPB[s]):
                    out[v].append((k, False))
            prev, disc = pos, False
            pos += dbeat
            if loop and pos >= loop[1]:
                pos -= loop[1] - loop[0]
                disc = True
    return out


def read_pulses(path: Path, nv: int = 8) -> list[list[int]]:
    out: list[list[int]] = [[] for _ in range(nv)]
    for line in path.read_text().split("\n"):
        if not line.strip():
            continue
        k, mask = (int(x) for x in line.split())
        for v in range(nv):
            if mask & (1 << v):
                out[v].append(k)
    return out


def match(ideal: list[tuple[int, bool]], got: list[int], late: int) -> tuple[bool, str]:
    """Every ideal pulse has exactly one measured pulse: a crossing within +-1 sample, a pulse at a
    discontinuity up to `late` samples after it; no other measured pulses."""
    if len(ideal) != len(got):
        return False, f"{len(got)} pulses, expected {len(ideal)}"
    worst = 0
    for (k, disc), g in zip(ideal, got):
        d = g - k
        if d < -1 or d > (late if disc else 1):
            return False, f"pulse at {g}, expected {k}{' (discontinuity)' if disc else ''}"
        worst = max(worst, abs(d))
    return True, f"{len(got)} pulses, worst offset {worst} samples"


def main(argv: list[str]) -> int:
    ref = None
    if "--ref" in argv:
        i = argv.index("--ref")
        ref = Path(argv[i + 1])
        argv = argv[:i] + argv[i + 2:]
    if len(argv) != 1:
        print(__doc__)
        return 2
    d = Path(argv[0])
    fails: list[str] = []

    def check(ok: bool, msg: str) -> None:
        print(("ok   " if ok else "FAIL ") + msg)
        if not ok:
            fails.append(msg)

    def wav(name: str, folder: Path = d) -> tuple[np.ndarray, int]:
        x, sr = sf.read(folder / f"{name}.wav", dtype="float64", always_2d=True)
        return x, sr

    def f32(name: str) -> np.ndarray:
        return np.fromfile(d / name, dtype="<f4").astype(np.float64)

    def seg(x: np.ndarray, sr: int, t0: float, t1: float) -> np.ndarray:
        return x[int(round(t0 * sr)):int(round(t1 * sr))]

    def rms(x: np.ndarray) -> float:
        return float(np.sqrt(np.mean(x * x))) if x.size else 0.0

    def rate(x: np.ndarray, sr: int) -> float:
        """Strongest repetition rate (Hz, 0.3 .. 20) of the RMS envelope, by autocorrelation."""
        hop = sr // 200
        env = np.sqrt(np.convolve((x * x).mean(axis=1), np.ones(hop) / hop, "valid")[::hop])
        env = env - env.mean()
        if not np.any(env):
            return 0.0
        ac = np.correlate(env, env, "full")[env.size - 1:]
        lo, hi = 200 // 20, min(int(200 / 0.3), ac.size - 1)
        lag = lo + int(np.argmax(ac[lo:hi]))
        return 200.0 / lag

    names = ["init", "init2", "init_nobuf", "off", "retrig", "rhythm", "tone", "tone_nobuf", "tone_x1",
             "tone_x2", "tone_xf0", "ext_hi", "ext_hi2", "ext_lo", "ext_lo_dc0", "dcswitch", "jumps",
             "init44", "init96", "sync120", "sync120_nobuf", "sync90", "sync120_lag1", "sync120_44",
             "syncjump", "syncjump_lag1", "synctempo", "syncloop4", "syncloop3", "syncloop3_lag1",
             "syncstop", "syncstop_lag1", "syncfreeze", "synchold", "syncneg", "man", "syncosc", "sfm_a", "sfm_b", "sfm_c", "sfm_d", "sfm_e", "sfm_f",
             "mfm_0n", "mfm_0", "mfm_1", "mfm_2", "mfm_2p",
             "xy_c32", "xy_00", "xy_07", "xy_77", "xy_70", "xy_move"]
    # the reverb's scenarios (run.sh 18); their taps are the reverb's output before the normaliser
    rv_ext = [f"rv_ext_{k}_{r}" for r in (44100, 48000, 96000) for k in "abc"]
    rv_names = ["rv_init", "rv_init2", "rv_retrig", "rv_shell0", "rv_dryext", "rv_boost", "rv_tail",
                "rv_tail_long", "rv_jumps"] + rv_ext
    names += rv_names
    data = {n: wav(n) for n in names}

    print("file            rms dB   peak     crest dB  L/R corr")
    for n in names:
        x, _ = data[n]
        r = rms(x)
        p = float(np.max(np.abs(x))) if x.size else 0.0
        corr = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1]) if r > 0 else float("nan")
        print(f"{n:14s} {db(r):7.1f}  {p:7.4f}  {db(p) - db(r):7.1f}  {corr:6.2f}")
    print()

    # every render: finite and inside the safety clip
    bad = [n for n in names if not (bool(np.all(np.isfinite(data[n][0]))) and float(np.max(np.abs(data[n][0]))) <= 1.0)]
    check(not bad, f"all {len(names)} renders finite, |x| <= 1" + (f" (not: {', '.join(bad)})" if bad else ""))

    # the output ceiling (port-decisions 3.9): nothing reaches the safety clip, whatever the settings
    top = max(names, key=lambda n: float(np.max(np.abs(data[n][0]))) if data[n][0].size else 0.0)
    ptop = float(np.max(np.abs(data[top][0])))
    check(ptop < 0.9999, f"no render touches the safety clip: largest peak {ptop:.5f} ({top})")
    # the default state (the shell's defaults: every value 0.5, Level 1, Sync Off, Macro centre, the
    # reverb's defaults, Boost on, Output -6 dB) and the reverb values of the smoke test that clipped
    for n, what in [("rv_init", "default state"), ("rv_shell0", "default state with Size 0, Decay 48, Mix 0.25")]:
        x, sr = data[n]
        a = np.max(np.abs(x), axis=1)
        k = int(np.argmax(a))
        check(float(a[k]) < 0.9999 and float(np.max(a[sr:])) < KNEE,
              f"{n}: {what}: peak {float(a[k]):.4f} below the clip (the start transient at {k / sr:.3f} s, "
              f"{int(np.count_nonzero(a > KNEE))} samples in the ceiling's knee); after 1 s the peak is "
              f"{float(np.max(a[sr:])):.3f}")

    # determinism: On's reset at load gives the same trajectory
    check(np.array_equal(data["init"][0], data["init2"][0]), "init = init2 sample for sample")

    # Off from the start: silent
    check(float(np.max(np.abs(data["off"][0]))) == 0.0, "off: silent")

    # Off at 1 s, On at 2 s: 2 .. 3 s repeats 0 .. 1 s exactly (port-decisions 4)
    x, sr = data["retrig"]
    a, b = seg(x, sr, 0.0, 1.0), seg(x, sr, 2.0, 3.0)
    check(a.shape == b.shape and np.array_equal(a, b), "retrig: the restart repeats the first second exactly")
    check(float(np.max(np.abs(seg(x, sr, 1.05, 2.0)))) == 0.0, "retrig: silent while Off (after the 20 ms fade)")

    # audible states
    for n in ["init", "rhythm", "tone", "jumps", "init44", "init96", "sync120", "man"]:
        x, sr = data[n]
        r = rms(seg(x, sr, 0.5, x.shape[0] / sr))
        check(r > 0.03, f"{n}: audible after 0.5 s (rms {db(r):.1f} dB)")

    # the voices reach full scale in the rhythmic range (normaliser floor 1e-30, port-decisions 3.7):
    # the tap is the sum of the 8 voice outputs before the output normaliser, x the output gain (-6 dB)
    for n in ["rhythm", "tone", "init"]:
        t, sr = sf.read(d / f"{n}.tap.wav", dtype="float64")
        r = rms(t[int(0.5 * sr):]) / 10 ** (-6 / 20)
        check(r > 0.3, f"{n}: voice sum before the output normaliser at {db(r):.1f} dB re one full-scale voice")

    # the development switches change the sound
    base = data["tone"][0]
    for n in ["tone_x1", "tone_x2", "tone_xf0"]:
        diff = float(np.max(np.abs(data[n][0] - base)))
        check(diff > 1e-3, f"{n}: differs from tone (max diff {diff:.3g})")

    # DC blocker (port-decisions 3.9): on by default, no DC left; off keeps the original's plateau
    for n in ["init", "ext_lo", "rhythm"]:
        x, sr = data[n]
        m = float(np.max(np.abs(seg(x, sr, 1.0, x.shape[0] / sr).mean(axis=0))))
        check(m < 0.01, f"{n}: DC blocker on, |DC| {m:.4f} < 0.01")
    x, sr = data["ext_lo_dc0"]
    m = float(np.max(np.abs(seg(x, sr, 1.0, 4.0).mean(axis=0))))
    check(m > 0.3, f"ext_lo_dc0: DC blocker off keeps the DC plateau ({m:.3f})")

    # ---- the v0.1 engine is unchanged where its settings are (sync Off, X/Y at the centre) ----
    if ref is not None:
        for n in ["init", "off", "retrig", "rhythm", "tone", "tone_x1", "tone_x2", "tone_xf0", "ext_lo",
                  "ext_lo_dc0", "dcswitch", "init44", "init96"]:
            if not (ref / f"{n}.wav").exists():
                print(f"info {n}: no v0.1 reference render")
                continue
            r, _ = wav(n, ref)
            x, _ = data[n]
            if r.shape != x.shape:
                check(False, f"{n}: shape differs from the v0.1 render")
                continue
            hi = np.abs(r) >= KNEE - 1e-6
            ok = np.array_equal(r[~hi], x[~hi]) and bool(np.all(np.abs(x[hi]) >= KNEE - 1e-6)) \
                and bool(np.all(np.abs(x[hi]) < 1.0)) and bool(np.all(np.sign(x[hi]) == np.sign(r[hi])))
            nhi = int(np.count_nonzero(hi))
            check(ok, f"{n}: equals the v0.1 render sample for sample"
                      + (f" below the ceiling's knee; the {nhi} samples above it lie between {KNEE} and 1" if nhi else ""))
    else:
        print("info no --ref folder: the comparison with the v0.1 renders is skipped")

    # ---- display buffers (docs/engine-interface.md 5) ----
    # the writes do not change the audio
    for a, b in [("init", "init_nobuf"), ("tone", "tone_nobuf"), ("sync120", "sync120_nobuf")]:
        check(np.array_equal(data[a][0], data[b][0]), f"{a}: equal with the display buffers bound and unbound")
    st = f32("tone.state.f32")
    check(st.size == 48 and bool(np.all(np.isfinite(st))), "tone: tgstate has 48 finite frames")
    # run.sh TONE: fr and ar per voice; alt = 0.504 (default); factors 1
    alt = 0.504
    fr = np.array([0.2, 0.9, 0.4, 0.7, 0.1, 0.6, 0.3, 0.8])
    ar = np.array([0.5, 0.3, 0.8, 0.1, 0.6, 0.9, 0.2, 0.4])
    frx = 8 * ((1 - alt) * fr ** 4 + alt * fr ** 0.25)
    arx = 8 * ((1 - alt) * ar ** 0.25 + alt * ar ** 4)
    e1, e2 = float(np.max(np.abs(st[16:24] - frx))), float(np.max(np.abs(st[24:32] - arx)))
    check(e1 < 1e-5 and e2 < 1e-5, f"tone: tgstate frames 16-23 = frx, 24-31 = arx (max error {max(e1, e2):.2g})")
    check(float(np.max(np.abs(st[0:16]))) <= 1.0 + 1e-6 and float(np.max(np.abs(st[8:16]))) > 0.01,
          "tone: tgstate frames 0-7 (oscillators) and 8-15 (table slots) within +-1, slots not empty")
    check(bool(np.all(st[32:36] == 1.0)), "tone: tgstate frames 32-35, the X/Y factors, are exactly 1 at the centre")
    check(st[44] % 8 == 0 and 0 <= st[44] < 2048 and st[45] == 16 and st[46] == 120 and st[47] == 0,
          f"tone: tgstate 44 ring index {st[44]:.0f}, 45 D = {st[45]:.0f}, 46 tempo {st[46]:.0f}, 47 playing {st[47]:.0f}")
    st96 = f32("init96.state.f32")
    check(st96[45] == 32, f"init96: D = {st96[45]:.0f} samples at 96 kHz (3000 points per second)")
    sc = f32("tone.scope.f32").reshape(2048, 2)
    per_voice = [sc[v::8] for v in range(8)]
    check(bool(np.all(np.isfinite(sc))) and float(np.max(np.abs(sc))) <= 1.0 + 1e-6
          and all(float(np.std(p[:, 0])) > 1e-4 for p in per_voice),
          f"tone: tgscope 2048 x 2 finite, within +-1, every voice's f moves (max |.| {float(np.max(np.abs(sc))):.3f})")
    # the ring is full after 6 s and its newest frames are the table reads of the last write: f of a
    # voice reading at frx is an interpolation of slots, so it lies within the slots' range
    check(float(np.count_nonzero(sc[:, 0])) > 2000, "tone: the scope ring is filled")

    # ---- sync (port-decisions 9.1) ----
    def pulse_check(name: str, sr: int, seconds: float, bpm: float, events, loop, vs: int, lag: int) -> list[list[int]]:
        got = read_pulses(d / f"{name}.pulses.txt")
        ideal = ideal_pulses(sr, seconds, bpm, events, loop, SYNCV)
        late = (lag + 1) * vs + 1
        msgs, ok = [], True
        for v in range(8):
            o, m = match(ideal[v], got[v], late)
            ok = ok and o
            if not o:
                msgs.append(f"voice {v + 1}: {m}")
        total = sum(len(g) for g in got)
        check(ok, f"{name}: every sync pulse on the note grid of the song position ({total} pulses"
                  + (")" if ok else "; " + "; ".join(msgs) + ")"))
        return got

    start = [(0.5, "play", 0.0)]
    got120 = pulse_check("sync120", 48000, 10, 120, start, None, 64, 0)
    got90 = pulse_check("sync90", 48000, 10, 90, start, None, 64, 0)
    pulse_check("sync120_lag1", 48000, 10, 120, start, None, 64, 1)
    got44 = pulse_check("sync120_44", 44100, 10, 120, start, None, 256, 0)
    # the pulse period is the note value at both tempi (samples; voice 1 1/4, 2 1/16, 3 1/4T, 5 1/32T, 6 1/1)
    for label, got, sr, bpm in [("sync120", got120, 48000, 120), ("sync90", got90, 48000, 90),
                                ("sync120_44", got44, 44100, 120)]:
        parts, ok = [], True
        for v in [0, 1, 2, 4, 5]:
            per = np.diff(got[v][1:])       # without the first pulse: the start may fire a block late
            want = 60.0 / bpm * sr / PPB[SYNCV[v]]
            ok = ok and per.size >= 2 and float(np.max(np.abs(per - want))) <= 1.0
            parts.append(f"v{v + 1} {float(np.mean(per)):.1f}/{want:.1f}")
        check(ok, f"{label}: pulse periods = note values at {bpm} BPM, +-1 sample (measured/expected: {', '.join(parts)})")
    check(len(got120[6]) == 0 and len(got120[7]) == 0, "sync120: a voice on Off and a voice on Man (no trigger) never pulse")
    st = f32("sync120.state.f32")
    counts = [len(g) for g in got120]
    check([int(c) for c in st[36:44]] == counts and st[46] == 120 and st[47] == 1,
          f"sync120: tgstate 36-43 = the pulse counts {counts}, tempo 120, playing 1")

    jump = start + [(3.2, "jump", 33.3)]
    gj = pulse_check("syncjump", 48000, 8, 120, jump, None, 64, 0)
    pulse_check("syncjump_lag1", 48000, 8, 120, jump, None, 64, 1)
    # after the jump to beat 33.3 at 3.2 s, voice 1 (1/4) fires next on beat 34: 0.7 beat = 16800 samples
    nxt = [g for g in gj[0] if g >= 153600]
    check(bool(nxt) and abs(nxt[0] - (153600 + 16800)) <= 1 and 153600 not in gj[0],
          f"syncjump: no pulse at the jump, the next 1/4 pulse on beat 34 (sample {nxt[0] if nxt else '-'}, expected 170400)")
    pulse_check("synctempo", 48000, 8, 120, start + [(4.5, "tempo", 60.0)], None, 64, 0)
    pulse_check("syncloop4", 48000, 8, 120, start, (0.0, 4.0), 64, 0)
    pulse_check("syncloop3", 48000, 8, 120, start, (0.0, 3.0), 64, 0)
    pulse_check("syncloop3_lag1", 48000, 8, 120, start, (0.0, 3.0), 64, 1)
    stop = start + [(2.11, "stop", None), (3.0, "play", 8.0)]
    gs = pulse_check("syncstop", 48000, 5, 120, stop, None, 64, 0)
    pulse_check("syncstop_lag1", 48000, 5, 120, stop, None, 64, 1)
    k0, k1 = int(round(2.11 * 48000)), 144000
    inside = sum(1 for g in gs for k in g if k0 + 64 <= k < k1)
    check(inside == 0, f"syncstop: no pulse while the transport is stopped ({inside})")

    # in2 standing still for 0.8 beat; a count-in from beat -2
    pulse_check("synchold", 48000, 10, 120, start, None, 64, 0)
    gn = pulse_check("syncneg", 48000, 6, 120, [(0.5, "play", -2.0)], None, 64, 0)
    check(len(gn[0]) >= 3 and gn[0][0] == 24000 and abs(gn[0][2] - 72000) <= 1,
          f"syncneg: 1/4 pulses at beats -2, -1, 0 (samples {gn[0][:3]})")
    gf = read_pulses(d / "syncfreeze.pulses.txt")
    check(gf == [[24000], [24000], [24000], [], [24000], [24000], [], []],
          f"syncfreeze: a song position that stands still on beat 8 fires once at the start, then never: {gf}")

    # Man: one pulse per change of the trigger counter, only for voices on Man
    gm = read_pulses(d / "man.pulses.txt")
    want = [[96000], [], [], [], [], [], [], [48000, 72000, 168000]]
    check(gm == want, f"man: voice 8 fires once per trg8 change (1.0, 1.5, 3.5 s), voice 1 once (2.0 s), "
                      f"voices 2 (1/4, stopped) and 3 (Off) never: {gm}")
    st = f32("man.state.f32")
    check([int(c) for c in st[36:44]] == [1, 0, 0, 0, 0, 0, 0, 3], "man: tgstate 36-43 = the pulse counts")

    # the pulse resets the syncable oscillator to Sync Phase: voice 1 on 1/1 at 120 BPM, Sync Length
    # x1/2 -> 0.0805 + (120 - 40.3855) * 1.0287 / 505.1815 = 0.24262 Hz; phase 0.5 (parabola = 1) at the
    # pulse, 0.5 + 2 * 0.24262 * 2 = 1.4705 -> -0.5295 (parabola -0.9965) just before the next one
    log = f32("syncosc.statelog.f32").reshape(-1, 48)
    gp = read_pulses(d / "syncosc.pulses.txt")[0]
    wantp = [24000, 120000, 216000, 312000, 408000]
    check(len(gp) == 5 and all(abs(g - w) <= 1 for g, w in zip(gp, wantp)), f"syncosc: voice 1 pulses every 4 beats {gp}")
    after = [float(log[k // 64, 0]) for k in gp]
    before = [float(log[k // 64 - 1, 0]) for k in gp[1:]]
    fm = 0.0805 + (120 * 0.5 * 2 - 40.3855) * (1.1092 - 0.0805) / (545.567 - 40.3855)
    ph = (0.5 + 2 * fm * 2 + 1) % 2 - 1
    wantb = 4 * ph * (1 - abs(ph))
    check(all(a > 0.9999 for a in after) and all(abs(b - wantb) < 2e-3 for b in before),
          f"syncosc: the oscillator is at Sync Phase after each pulse ({min(after):.5f}) and at "
          f"{np.mean(before):.4f} before it (expected {wantb:.4f}: the tempo-derived FM value {fm:.5f} Hz)")

    # above 1 Hz the switch plays Par FM, which has no sync in the original. xsyncfm (N8): 0 = no
    # pulse resets Par FM, 1 = only Man pulses, 2 = every pulse (default)
    eq = np.array_equal

    def mdiff(a: str, b: str) -> float:
        return float(np.max(np.abs(data[a][0] - data[b][0])))

    check(eq(data["sfm_a"][0], data["sfm_b"][0]),
          "xsyncfm 0: 1/4 at 120 BPM (1.95 Hz > 1 Hz) - Sync Phase changes nothing, as in the original")
    check(eq(data["sfm_e"][0], data["sfm_a"][0]) and eq(data["sfm_f"][0], data["sfm_a"][0]),
          "xsyncfm 1: note-value pulses do not reset the fast oscillator (equal to xsyncfm 0, whatever Sync Phase)")
    check(mdiff("sfm_c", "sfm_a") > 1e-3 and mdiff("sfm_c", "sfm_d") > 1e-3,
          f"xsyncfm 2 (default): note-value pulses reset the fast oscillator (max diff to xsyncfm 0 "
          f"{mdiff('sfm_c', 'sfm_a'):.3g}; Sync Phase is heard, {mdiff('sfm_c', 'sfm_d'):.3g})")
    check(eq(data["mfm_0"][0], data["mfm_0n"][0]),
          "xsyncfm 0: a Man trigger at 23 Hz FM is not heard (equal to no trigger), as in the original")
    x0, x1, x2, x2p = (data[n][0] for n in ["mfm_0", "mfm_1", "mfm_2", "mfm_2p"])
    check(eq(x1[:48000], x0[:48000]) and float(np.max(np.abs(x1[48000:] - x0[48000:]))) > 1e-3,
          "xsyncfm 1: the Man trigger resets the fast oscillator (equal to xsyncfm 0 up to the trigger at 1 s, different after)")
    check(eq(x2, x1) and eq(x2p[:48000], x2[:48000]) and float(np.max(np.abs(x2p[48000:] - x2[48000:]))) > 1e-3,
          "xsyncfm 2: the Man trigger does the same as with 1; Sync Phase sets the phase it resets to")

    # ---- X/Y (port-decisions 9.3) ----
    def law(x: float, y: float) -> np.ndarray:
        c, dc = 2 * XYC, math.sqrt(2 * XYC * XYC)
        dist = [math.hypot(x, y), math.hypot(x, c - y), math.hypot(c - x, c - y), math.hypot(c - x, y)]
        return np.array([1 + dc - q for q in dist])

    check(bool(np.all(f32("init.state.f32")[32:36] == 1.0)) and bool(np.all(f32("xy_c32.state.f32")[32:36] == 1.0)),
          "xy: every factor is exactly 1 at the centre (0.35355, also as a 32-bit float)")
    check(np.array_equal(data["xy_c32"][0], seg(data["init"][0], 48000, 0.0, 1.0)),
          "xy: the centre as a 32-bit float sounds exactly like the default")
    for n, (x, y), orig in [("xy_00", (0.0, 0.0), [1.5, 0.7929, 0.5, 0.7929]),
                            ("xy_07", (0.0, 0.7), [0.8, 1.4929, 0.7929, 0.505]),
                            ("xy_77", (0.7, 0.7), [0.5101, 0.8, 1.49, 0.8]),
                            ("xy_70", (0.7, 0.0), [0.8, 0.505, 0.7929, 1.4929])]:
        f = f32(f"{n}.state.f32")[32:36]
        e = float(np.max(np.abs(f - law(x, y))))
        eo = float(np.max(np.abs(f - np.array(orig))))
        check(e < 1e-6 and eo < 2e-4,
              f"{n}: factors {np.round(f, 4).tolist()} follow the corner law (error {e:.1g}; "
              f"{eo:.1g} from the original's table, signal-flow 5)")
        check(float(np.max(np.abs(data[n][0] - seg(data['init'][0], 48000, 0.0, 1.0)))) > 1e-3, f"{n}: differs from the centre")
    # a move ramps over 100 ms: at 1.0 s (block 750) the target jumps to the (0, 0) corner
    log = f32("xy_move.statelog.f32").reshape(-1, 48)
    tgt = law(0.0, 0.0)
    mid, end = log[750 + 37, 32:36], log[750 + 80, 32:36]
    half = 1 + (tgt - 1) * (38 * 64 / 4800)
    check(bool(np.all(log[749, 32:36] == 1.0)) and float(np.max(np.abs(mid - half))) < 2e-3
          and float(np.max(np.abs(end - tgt))) < 1e-6,
          f"xy_move: the factors ramp linearly over 100 ms (factor 1 at 50 ms: {mid[0]:.4f}, expected {half[0]:.4f})")

    # ---- Boost and reverb (docs/reverb.md 10 - 12) ----
    def tapf(name: str) -> tuple[np.ndarray, int]:
        return sf.read(d / f"{name}.tap.wav", dtype="float64")

    def wdb(t: np.ndarray, sr: int, t0: float, t1: float) -> float:
        return db(rms(t[int(round(t0 * sr)):int(round(t1 * sr))]))

    check(np.array_equal(data["rv_init"][0], data["rv_init2"][0]),
          "reverb: the default state twice, sample for sample (its random is seeded at the reset)")
    dif = float(np.max(np.abs(data["rv_init"][0] - data["init"][0])))
    check(dif > 1e-2, f"reverb: the defaults (Mix 0.3, Boost on) differ from the dry engine (max diff {dif:.3g})")
    x, sr = data["rv_retrig"]
    a, b = seg(x, sr, 0.0, 1.0), seg(x, sr, 2.0, 3.0)
    check(np.array_equal(a, b) and float(np.max(np.abs(seg(x, sr, 1.05, 2.0)))) == 0.0,
          "reverb: Off cuts the tail (silent after the 20 ms fade), the restart repeats the first second exactly")
    check(np.array_equal(data["rv_dryext"][0], data["init"][0]),
          "reverb: Mix 0 and Boost off with Size 60, Decay 120, Mod 2, both cuts 30 = the dry engine, sample for sample")
    dif = float(np.max(np.abs(data["rv_boost"][0] - seg(data["init"][0], 48000, 0.0, 4.0))))
    check(dif > 1e-3, f"reverb: Mix 0 with Boost on differs from the dry engine (the Boost alone, max diff {dif:.3g})")

    # the tail after every voice level went to 0 at 2 s: half-second windows of the tap fall steadily
    t, sr = tapf("rv_tail")
    win = [wdb(t, sr, 2.0 + 0.5 * k, 2.5 + 0.5 * k) for k in range(12)]
    used = [w for w in win if w > -200.0]
    steps = np.diff(used)
    # decay time from the windows between 2.25 s and 4.75 s (centres), a straight-line fit in dB
    kk = np.arange(5)
    slope = float(np.polyfit(2.25 + 0.5 * kk, win[:5], 1)[0])
    t60 = -60.0 / slope if slope < 0 else float("inf")
    check(bool(np.all(steps < -3.0)) and 1.5 < t60 < 4.0,
          f"rv_tail: silence in, the tail falls in every half second (first windows {win[0]:.1f}, {win[1]:.1f}, "
          f"{win[2]:.1f}, {win[3]:.1f} dB); decay time {t60:.2f} s (reference model at the defaults: 2.5 s)")
    check(wdb(t, sr, 7.0, 8.0) < win[0] - 80.0, f"rv_tail: 5 s later the tail is {win[0] - wdb(t, sr, 7.0, 8.0):.0f} dB down")
    t, sr = tapf("rv_tail_long")
    win = [wdb(t, sr, 2.0 + 0.5 * k, 2.5 + 0.5 * k) for k in range(12)]
    check(max(win) < win[0] + 0.5 and win[-1] < win[0] and float(np.max(np.abs(t))) < 65536.0,
          f"rv_tail_long: Decay 120 (minutes), Mod 2: the tail holds without growing ({win[0]:.1f} dB at 2 s, "
          f"{win[-1]:.1f} dB at 7.5 s, peak {float(np.max(np.abs(t))):.2f})")

    # extremes and jumps: the tap (before the normaliser and the safety clip) stays finite and bounded
    peaks = {}
    for n in rv_ext + ["rv_jumps", "rv_init"]:
        t, _ = tapf(n)
        peaks[n] = float(np.max(np.abs(t))) if np.all(np.isfinite(t)) else float("inf")
    worst = max(peaks, key=lambda n: peaks[n])
    check(peaks[worst] < 65536.0,
          f"reverb: every extreme at 44.1 / 48 / 96 kHz and the dial jumps finite before the normaliser; largest "
          f"|tap| {peaks[worst]:.2f} ({worst}); the feedback limiter starts at 1048576")
    for k, what in [("a", "smallest room, Decay 120, Mod 2"), ("b", "largest room, Decay 120, cuts 30"),
                    ("c", "DC into Decay 120")]:
        print(f"info rv_ext_{k} ({what}): |tap| " + ", ".join(f"{peaks[f'rv_ext_{k}_{r}']:.2f} at {r}" for r in (44100, 48000, 96000)))
    for r in (44100, 96000):
        x, sr = data[f"rv_ext_b_{r}"]
        check(rms(seg(x, sr, 0.5, 4.0)) > 0.03, f"rv_ext_b_{r}: audible at {r} Hz (rms {db(rms(seg(x, sr, 0.5, 4.0))):.1f} dB)")
    ct = d / "cpu_rv.time"
    if ct.exists():
        real = [ln.split()[1] for ln in ct.read_text().splitlines() if ln.startswith("real")]
        print(f"info cost: 60 s of tone at 48 kHz render in {real[0] if real else '?'} s with the reverb "
              f"(the engine before it: 1.02 s, 2026-12-01)")

    # informational: repetition rate of the envelope
    for n in ["rhythm", "tone", "init", "sync120", "sync90"]:
        x, sr = data[n]
        print(f"info {n}: envelope repeats at about {rate(seg(x, sr, 2.0, x.shape[0] / sr), sr):.2f} Hz")

    print()
    if fails:
        print(f"{len(fails)} check(s) failed")
        return 1
    print("all checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
