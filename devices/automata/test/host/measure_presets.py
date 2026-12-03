#!/usr/bin/env python3
"""Render presets of Automata 10 with the host engine (no Max, no sound) and measure how different they are.

Run:  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/test/host/measure_presets.py PRESET_JSON ... --out DIR [--seconds 32] [--jobs 4] [--wav]

48 kHz, the transport runs at 120 BPM. A preset in Rate Mode Notes gets a fixed phrase around its Pitch, a note every 0.4 s.
Level: ITU-R BS.1770 loudness, without gating, so a preset with pauses reads lower; "active" counts only 400-ms blocks above -60 LUFS.
Distance of two presets: the log-spectral distance of m4l-analyze (Welch, 8192, above 20 Hz) on renders that were brought to the
same rms, with everything 80 dB below the loudest bin cut off. "motion" is the second measure: how the level moves
(spectrum of the 10-ms level in dB, 0.25 to 25 Hz, in dB).
"""
import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[3] / "tools"))
sys.path.insert(0, str(HERE.parents[1] / "scripts"))

SR, BPM = 48000, 120.0
STEP = 4800  # a picture is compared with the one before every 0.1 s
PHRASE = (0, 7, 12, 3, 10, -5, 0, 15)
RATES = ["1/1", "1/2D", "1/1T", "1/2", "1/4D", "1/2T", "1/4", "1/8D", "1/4T", "1/8", "1/16D", "1/8T", "1/16", "1/32D", "1/16T", "1/32", "1/64D",
         "1/32T", "1/64"]
DIRS = ["NW", "N", "NE", "E", "SE", "S", "SW", "W"]
ENUM = {"Rate": ("rate", RATES), "Direction": ("dir", DIRS), "Rate Mode": ("ratemode", ["Sync", "Free", "Notes"]),
        "Pattern": ("pattern", ["Grid", "Grid Even", "Lines", "Lines Even"]), "Pitch Mode": ("pmode", ["Key", "Size"])}
NUM = {"Rate Free": ("ratehz", 1), "Gap": ("gap", 1), "Survival": ("surv", 1), "Pitch": ("pitch", 1), "Age": ("age", 1),
       "Smooth": ("smooth", 0.01), "Exposure": ("expo", 1), "Width": ("width", 0.01), "Drive": ("drive", 1), "Pump": ("pump", 0.01),
       "Boom": ("boom", 0.01), "Out": ("outdb", 1), "Window X": ("winx", 1), "Window Y": ("winy", 1), "Window W": ("winw", 1),
       "Window H": ("winh", 1), "Seed": ("seed", 1), "Hold": ("hold", 1)}


def to_engine(values):
    p = {}
    for k, v in values.items():
        if k in ENUM:
            name, items = ENUM[k]
            p[name] = items.index(v)
        else:
            name, f = NUM[k]
            p[name] = v * f
    return p


def kweight(x):
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1, -2, 1], [1, -1.99004745483398, 0.99007225036621]
    return signal.lfilter(b2, a2, signal.lfilter(b1, a1, x))


def db(v):
    return 10 * np.log10(np.maximum(v, 1e-12))


def render(job):
    path, seconds, wav = job
    import check_engine as ce
    data = json.loads(Path(path).read_text())
    p = to_engine(data["values"])
    p.setdefault("ratemode", 0)
    e = ce.Eng(p.pop("seed", 1), **p)
    n = int(SR * seconds)
    ins, _ = ce.transport(n, BPM)
    base, out, act, wact, pics = p.get("pitch", 36), [], [], [], []
    last, note = None, 0
    for a in range(0, n, STEP):
        if p["ratemode"] == 2 and (a // STEP) % 4 == 0:
            note += 1
            e.set(pitch=base + PHRASE[(note - 1) % len(PHRASE)], notereq=note)
        out.append(e.run(STEP, ins=ins[:, a:a + STEP])[:2])
        f = e.field()
        if last is not None:
            act.append((f != last).mean())
            x, y, w, h = (int(v) for v in e.head()[4:8])
            wact.append((f[y:y + h, x:x + w] != last[y:y + h, x:x + w]).mean())
        last = f
        pics.append(np.packbits(f).tobytes())
    o = np.concatenate(out, 1)
    ok = bool(np.isfinite(o).all())
    k = kweight(o)
    blocks = np.array([(k[:, a:a + 19200] ** 2).mean(1).sum() for a in range(0, n - 19200 + 1, 4800)])
    lu = db(blocks) - 0.691
    on = lu > -60
    mono = o.mean(0)
    f, psd = signal.welch(mono, SR, nperseg=8192)
    env = db((mono[: n // 480 * 480].reshape(-1, 480) ** 2).mean(1))
    env = np.maximum(env, env.max() - 60)
    em = env - env.mean()
    _, mp = signal.welch(em, 100, nperseg=400)
    band = f > 20
    if wav:
        import soundfile as sf
        sf.write(wav, o.T.astype(np.float32), SR, subtype="FLOAT")
    m = dict(name=data["name"], file=str(path), finite=ok, peak=float(20 * np.log10(max(np.abs(o).max(), 1e-9))), lufs=float(db(blocks.mean()) - 0.691),
             active=float(db(blocks[on].mean()) - 0.691) if on.any() else -99.0, silent=float(1 - on.mean()), end=float(lu[-1]),
             first=float(np.argmax(on) * 0.1) if on.any() else -1.0, dip=float(np.percentile(env, 95) - np.percentile(env, 5)),
             centroid=float((f[band] * psd[band]).sum() / max(psd[band].sum(), 1e-20)), rms=float(np.sqrt((mono ** 2).mean())),
             side=float(db((((o[0] - o[1]) / 2) ** 2).mean()) - db((mono ** 2).mean())), picture=float(np.mean(act)), window=float(np.mean(wact)),
             pictures=len(set(pics)), late=float(np.mean(wact[-50:])), gens=float(e.gen))
    return m, psd / max((mono ** 2).mean(), 1e-12), mp[1:]


def spectral(a, b):
    f = np.arange(len(a)) * SR / 8192
    A, B = db(a), db(b)
    A, B = np.maximum(A, A.max() - 80)[f > 20], np.maximum(B, B.max() - 80)[f > 20]
    return float(np.sqrt(((A - B) ** 2).mean()))


def motion(a, b):
    # +0.3 dB²/Hz: movements too small to hear count as none
    return float(np.sqrt(((db(a + 0.3) - db(b + 0.3)) ** 2).mean()))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("presets", nargs="+")
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--seconds", type=float, default=32)
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--wav", action="store_true")
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    import check_engine  # noqa: F401  builds the engine once, before the threads start (they run in C, so they run in parallel)
    jobs = [(p, a.seconds, str(a.out / (Path(p).stem + ".wav")) if a.wav else None) for p in a.presets]
    with ThreadPoolExecutor(a.jobs) as ex:
        res = list(ex.map(render, jobs))
    n = len(res)
    S, M = np.zeros((n, n)), np.zeros((n, n))
    for i in range(n):
        for j in range(n):
            S[i, j], M[i, j] = spectral(res[i][1], res[j][1]), motion(res[i][2], res[j][2])
    ms = [r[0] for r in res]
    print(f"{'name':22}{'lufs':>7}{'active':>7}{'peak':>6}{'sil%':>5}{'end':>6}{'dip':>6}{'Hz':>7}{'side':>6}{'pic%':>6}{'win%':>6}{'late':>6}{'pics':>5}{'gens':>6}"
          f"  nearest (spectral dB, motion dB)")
    for i, m in enumerate(ms):
        T = S[i].copy()
        T[i] = 1e9
        j = int(T.argmin())
        m["nearest"], m["distance"], m["motion"] = ms[j]["name"], S[i, j], M[i, j]
        print(f"{m['name']:22}{m['lufs']:7.1f}{m['active']:7.1f}{m['peak']:6.1f}{100 * m['silent']:5.0f}{m['end']:6.0f}{m['dip']:6.1f}{m['centroid']:7.0f}"
              f"{max(m['side'], -99):6.0f}{100 * m['picture']:6.1f}{100 * m['window']:6.1f}{100 * m['late']:6.1f}{m['pictures']:5d}{m['gens']:6.0f}  {m['nearest']} ({S[i, j]:.1f}, {M[i, j]:.1f})"
              + ("" if m["finite"] else "  NOT FINITE"))
    iu = np.triu_indices(n, 1)
    if n > 1:
        print(f"pairs: spectral min {S[iu].min():.1f} median {np.median(S[iu]):.1f} max {S[iu].max():.1f}; motion min {M[iu].min():.1f} median {np.median(M[iu]):.1f}")
    (a.out / "measure.json").write_text(json.dumps(dict(presets=ms, spectral=S.tolist(), motion=M.tolist()), indent=1))


if __name__ == "__main__":
    main()
