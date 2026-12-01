"""Evaluate the minimal smoke run of tg D (run_smoke_d.sh): Max.log, the probe's record, the render.

Uses A's smoke checker for reading the log and the probe and for the console verdict (imported from
devices/tg/test/smoke/check_smoke.py, unchanged). Checks:
- console: no error line from the patch's load on (A's filter: Max's own start-up is listed apart)
- buffers: ---tgstate has 64 frames and is written (the X/Y factors 1, the read positions carry Listen's 2.8
  slots: every frame 16 - 31 >= 2.8); ---tgscope 2048 x 2 with points in it
- scripts: both displays loaded as v8ui with D's files, every painter class present
- render: finite, not silent, below full scale, and the device's output differs from the test signal

Usage: uv run python check_smoke_d.py OUTDIR    (exit 0 = all pass; writes OUTDIR/summary.txt)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "smoke"))
from check_smoke import Report, check_console, read_log, read_probe  # noqa: E402

LISTEN_SLOTS = 2.8  # Listen's default 35 % x 0.08 (bootstrap_shell_d.py)


def main(argv: list[str]) -> int:
    out = Path(argv[0])
    rep = Report()
    log = read_log(out / "Max.log")
    check_console(rep, log)
    probe = read_probe(out, log)
    if probe is None:
        rep.add("probe", "FAIL", "no probe record")
    else:
        snaps = probe.get("snaps") or {}
        end = snaps.get("end") or snaps.get("init") or {}
        st = end.get("state") or {}
        sc = end.get("scope") or {}
        fr = end.get("stateFrames") or []
        ok_state = st.get("ok") and st.get("frames") == 64 and len(fr) >= 32
        pos = fr[16:32] if len(fr) >= 32 else []
        fx = fr[32:36] if len(fr) >= 36 else []
        rep.add("buffers.state", "PASS" if ok_state and pos and min(pos) >= LISTEN_SLOTS - 1e-3 and all(abs(f - 1) < 1e-4 for f in fx)
                else "FAIL", f"---tgstate {st.get('frames')} frames; read positions with Listen {['%.2f' % p for p in pos]}; "
                f"X/Y factors {fx}")
        sst = end.get("scopeStats") or []
        nz = sum(int(c.get("nonzero", 0)) for c in sst) if isinstance(sst, list) else 0
        rep.add("buffers.scope", "PASS" if sc.get("ok") and sc.get("frames") == 2048 and nz > 0 else "FAIL",
                f"---tgscope {sc.get('frames')} x {sc.get('channels')}, nonzero values {nz}", sc)
        bx = probe.get("boxes") or {}
        disp = bx.get("displays") or {}
        files = {k: v.get("filename") for k, v in disp.items()}
        rep.add("scripts.displays", "PASS" if files.get("voices") == "tg_d_voices.js" and files.get("scope") == "tg_d_scope.js"
                else "FAIL", f"displays as loaded: {files}")
        painters = bx.get("painters") or {}
        want = {"tg_paint_dial.js", "tg_paint_tab.js", "tg_paint_number.js", "tg_paint_sync.js", "tg_paint_toggle.js"}
        got = {k.split()[1] for k in painters}
        rep.add("scripts.painters", "PASS" if want <= got else "FAIL", f"painters per class: {painters}")
    wav = out / "render.wav"
    if not wav.is_file():
        rep.add("render", "FAIL", "no render.wav")
    else:
        x, sr = sf.read(str(wav), dtype="float64", always_2d=True)
        y, inp = x[:, :2], x[:, 3]
        n = int(np.max(np.nonzero(np.any(x != 0, axis=1))[0]) + 1) if np.any(x != 0) else 0
        y, inp = y[:n], inp[:n]
        fin = bool(np.all(np.isfinite(y)))
        pk = float(np.max(np.abs(y))) if n and fin else 0.0
        rms = float(np.sqrt(np.mean(y ** 2))) if n and fin else 0.0
        diff = float(np.max(np.abs(y[:, 0] - inp))) if n else 0.0
        rep.add("render", "PASS" if fin and n > sr and 1e-3 < pk < 1.0 and diff > 1e-3 else "FAIL",
                f"{n / sr:.2f} s recorded: finite {fin}, peak {pk:.3f} ({20 * np.log10(max(pk, 1e-12)):.1f} dBFS), "
                f"RMS {20 * np.log10(max(rms, 1e-12)):.1f} dBFS, test-signal peak {np.max(np.abs(inp)):.2f}, "
                f"max |out - in| {diff:.3f}")
    lines = [f"{it['status']:5} {it['item']}: {it['text']}" for it in rep.items]
    for it in rep.items:
        if it["item"] == "console.errors" and it.get("data"):
            lines += [f"      {d['level']} x{d['count']}: {d['text'][:200]}" for d in it["data"][:20]]
    (out / "summary.txt").write_text("\n".join(lines) + "\n")
    (out / "summary.json").write_text(json.dumps(rep.items, indent=1, default=str))
    print("\n".join(lines))
    return 1 if any(it["status"] == "FAIL" for it in rep.items) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
