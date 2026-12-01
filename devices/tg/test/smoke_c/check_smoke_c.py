#!/usr/bin/env python3
"""Evaluate a tg C smoke run (run_smoke_c.sh): Max.log, the probe's record (probe.json) and the recording
(smoke.wav: gen~ outs 1-4 + the audio clock in ms). Writes OUTDIR/summary.txt and OUTDIR/smoke_out.wav (outs 1-2).

Items: the console stays clean from the patch load on; the state buffer is 56 x 1 and written (the envelopes
at frames 48 - 55), the scope ring is written; tg_c_voices.js runs (its X/Y factor text arrives); notes fed
after notein reach their nodes (node 1 .. 3 envelopes open while held, the others closed; all closed after
the release); the recording is finite, not silent while the notes are held, and below full scale.

Usage: uv run --project tools python devices/tg/test/smoke_c/check_smoke_c.py OUTDIR
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "smoke"))
import check_smoke as A  # noqa: E402  (tg A's smoke checker: read_log, check_console, Report)


def main(argv: list[str]) -> int:
    out = Path(argv[0])
    items: list[tuple[str, str, str]] = []

    def add(status: str, name: str, text: str) -> None:
        items.append((status, name, text))

    # the console: tg A's smoke checker (read_log, check_console), imported: errors and warnings from the
    # patch's load on, Max's own start-up apart
    rep = A.Report()
    A.check_console(rep, A.read_log(out / "Max.log"))
    for it in rep.items:
        extra = ""
        if it["status"] != "PASS" and it.get("data"):
            extra = ": " + " | ".join(str(d.get("text", d))[-140:] for d in it["data"][:6])
        add(it["status"], it["item"], it["text"] + extra)

    pf = out / "probe.json"
    if not pf.is_file():
        add("FAIL", "probe", "no probe.json")
        return finish(out, items)
    pr = json.loads(pf.read_text())
    snaps = pr.get("snaps", {})
    held, rel, init = snaps.get("held", {}), snaps.get("released", {}), snaps.get("init", {})
    ok_buf = held.get("stateFrames") == 56 and held.get("stateChannels") == 1 and held.get("scopeFrames") == 2048
    add("PASS" if ok_buf else "FAIL", "buffers", f"tgstate {held.get('stateFrames')} x {held.get('stateChannels')}, "
        f"tgscope {held.get('scopeFrames')} x {held.get('scopeChannels')}")
    st = held.get("state") or []
    written = len(st) == 56 and any(x != 0 for x in st[:48]) and held.get("scopeNonzero", 0) > 0 and held.get("scopeFinite")
    add("PASS" if written else "FAIL", "gen~ writes the buffers",
        f"state nonzero {sum(1 for x in st if x != 0)} / {len(st)}, scope nonzero {held.get('scopeNonzero')}")
    disp = pr.get("displays") or {}
    want = {"voices": "tg_c_voices.js", "scope": "tg_c_scope.js", "notes": "tg_c_notes.js"}
    okd = all(k in disp and want[k] in disp[k]["filename"] for k in want)
    add("PASS" if okd else "FAIL", "displays", ", ".join(f"{k}: {disp.get(k, {}).get('filename')}" for k in want))
    xy = [e for e in pr.get("events", []) if e["kind"] == "disp" and e["args"][:2] == ["voices3", "xy"]]
    add("PASS" if xy else "FAIL", "tg_c_voices.js runs", f"{len(xy)} X/Y factor messages (first: {xy[0]['args'][2] if xy else None})")
    td = [e for e in pr.get("events", []) if e["kind"] == "thisdevice"]
    add("INFO", "live.thisdevice", f"{len(td)} outputs (standalone Max: the init chain is banged by the timeline)")
    env_h = st[48:56] if len(st) == 56 else []
    env_r = (rel.get("state") or [])[48:56]
    env_i = (init.get("state") or [])[48:56]
    ok_n = bool(env_h) and all(e > 0.5 for e in env_h[:3]) and all(e < 1e-3 for e in env_h[3:])
    add("PASS" if ok_n else "FAIL", "notes after notein reach nodes 1 - 3",
        f"envelopes before {['%.3f' % e for e in env_i]}, held {['%.3f' % e for e in env_h]}")
    ok_r = bool(env_r) and all(e < 0.05 for e in env_r)
    add("PASS" if ok_r else "FAIL", "release closes them", f"after the release {['%.4f' % e for e in env_r]}")

    # the chased chord: four note-ons in one scheduler tick -> four gates, the lowest free nodes
    c4 = (snaps.get("chord4", {}).get("state") or [])[48:56]
    ok4 = len(c4) == 8 and all(e > 0.5 for e in c4[:4]) and all(e < 0.05 for e in c4[4:])
    add("PASS" if ok4 else "FAIL", "four simultaneous note-ons open four nodes (1 - 4)",
        f"envelopes {['%.3f' % e for e in c4]}")
    al = [e["args"] for e in pr.get("events", []) if e["kind"] == "alloc"]
    ons = [(int(a[0]), int(a[1])) for a in al if len(a) == 3 and int(a[2]) > 0]
    want = [(1, 48), (2, 52), (3, 55), (1, 60), (2, 64), (3, 67), (4, 71), (2, 62)]
    add("PASS" if ons == want else "FAIL", "allocation: lowest free node, also after releases",
        f"note-ons (node, pitch) {ons}; want {want}")
    offs = sum(1 for a in al if len(a) == 3 and int(a[2]) == 0)
    add("PASS" if offs == 8 else "FAIL", "every note-off reaches its node", f"{offs} note-offs from the allocator (want 8)")

    wav = out / "smoke.wav"
    if not wav.is_file():
        add("FAIL", "recording", "no smoke.wav")
        return finish(out, items)
    x, sr = sf.read(str(wav), dtype="float64", always_2d=True)
    clock = x[:, 4]
    n = int(np.argmax(clock)) + 1 if np.any(clock > 0) else len(x)
    xo = x[:n, :2]
    sf.write(str(out / "smoke_out.wav"), xo.astype(np.float32), sr, subtype="FLOAT")
    fin = bool(np.all(np.isfinite(xo)))
    pk = float(np.max(np.abs(xo))) if len(xo) else 0.0
    # windows by the audio clock (channel 5, ms since DSP on): the recording starts at the first note
    steps = {s["name"]: s for s in pr.get("steps", [])}
    c = clock[:n]
    t0 = steps.get("note3", {}).get("audio") or 0
    t1 = steps.get("release", {}).get("audio") or 0  # three keys held between note3 and release
    sel = (c >= t0) & (c < t1) if t1 > t0 else np.ones(len(c), bool)
    seg = xo[sel]
    rms = float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0
    rel_t = steps.get("end", {}).get("audio") or 0
    tail = xo[c >= rel_t - 200] if rel_t else xo[-100:]
    tail_pk = float(np.max(np.abs(tail))) if len(tail) else 0.0
    add("PASS" if fin and pk < 0.9999 else "FAIL", "recording finite, below full scale",
        f"{n / sr:.2f} s recorded, peak {pk:.4f} ({20 * np.log10(max(pk, 1e-12)):.1f} dBFS)")
    add("PASS" if rms > 10 ** (-50 / 20) else "FAIL", "three held notes are heard",
        f"rms {20 * np.log10(max(rms, 1e-12)):.1f} dBFS over {len(seg) / sr:.2f} s with three keys held (audio {t0} .. {t1} ms); "
        + (f"peak {20 * np.log10(max(tail_pk, 1e-12)):.1f} dBFS at the end, after the release" if len(tail)
           else "the end lies past the recording"))
    return finish(out, items)


def finish(out: Path, items: list[tuple[str, str, str]]) -> int:
    txt = "\n".join(f"{s:4}  {n}: {t}" for s, n, t in items)
    (out / "summary.txt").write_text(txt + "\n")
    print(txt)
    fails = sum(1 for s, _, _ in items if s == "FAIL")
    print(f"check_smoke_c: {len(items) - fails} / {len(items)} without FAIL")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
