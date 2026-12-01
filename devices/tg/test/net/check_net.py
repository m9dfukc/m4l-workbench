#!/usr/bin/env python3
"""Evaluate a NET-view run (run_net.sh): reads OUTDIR/Max.log, groups the probe's posts
("tg_net: <step> <event>") by step and checks what each step must and must not show; lists every error
line of the run. Writes OUTDIR/summary.txt; exit 1 on a FAIL.

Usage: python3 devices/tg/test/net/check_net.py OUTDIR
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ALT = 0.504


def corr(x: float, s: float) -> float:
    x = max(0.0, x)
    return (1 - s) * x ** 4 + s * x ** 0.25


def main(argv: list[str]) -> int:
    out = Path(argv[0])
    log = (out / "Max.log").read_text(encoding="utf-8", errors="replace").splitlines()
    ev: dict[str, list[str]] = {}
    errors: list[str] = []
    started = False
    for ln in log:
        body = re.sub(r"^\[[^\]]*\] \[[0-9]*\] ", "", ln)
        m = re.search(r"tg_net: (\S+) (.*)$", body)
        if m:
            started = True
            ev.setdefault(m.group(1), []).append(m.group(2).strip())
            continue
        if re.search(r"\berror\b", ln, re.I) or re.search(r"TypeError|ReferenceError|SyntaxError|doesn't understand", ln):
            errors.append(body)
    rows: list[tuple[str, str, str]] = []

    def check(name: str, ok: bool, detail: str) -> None:
        rows.append(("PASS" if ok else "FAIL", name, detail))

    def has(step: str, pat: str) -> list[str]:
        return [e for e in ev.get(step, []) if re.fullmatch(pat, e)]

    check("ran", started and "done" in ev.get("end", []), f"steps seen: {', '.join(ev)}")
    check("init.tabs", bool(has("init", r"tab new 1")) and bool(has("init", r"tab old 0")),
          f"the stored Display View values come out on bang: {ev.get('init', [])}")
    check("load.net", bool(has("new_node_at_load", r"disp new2 select 5")) and not has("new_node_at_load", r"dial .*"),
          f"stored value 1 at load: a node press selects (NET), not the pad: {ev.get('new_node_at_load', [])}")
    check("old.header", bool(has("old_header_net", r"disp old1 view 1")) and bool(has("old_header_net", r"tab old 1")),
          f"HEAD bundle: NET click -> view 1 -> route view -> tab -> echo: {ev.get('old_header_net', [])}")
    check("old.node", bool(has("old_node", r"disp old2 select 3")), f"HEAD bundle: node press selects: {ev.get('old_node', [])}")
    check("old.norewire", not has("old_tail_no_rewire", r"(gen|twin) old.*|disp old[01] .*"),
          f"HEAD bundle ignores `rewire` and tails: {ev.get('old_tail_no_rewire', [])}")
    check("new.norewire", not has("new_tail_no_rewire", r"(gen|twin) new.*|disp new[01] .*"),
          f"without `rewire 1` (tg B) a tail drag writes nothing: {ev.get('new_tail_no_rewire', [])}")
    check("new.hover", bool(has("new_rewire_on", r"disp new2 hover 3")), f"hover over a tail: {ev.get('new_rewire_on', [])}")
    gen = has("new_rewire_drag", r"gen new fr3 [0-9.e-]+")
    disp = has("new_rewire_drag", r"disp new2 fr3 [0-9.e-]+")
    check("new.drag", len(gen) >= 2 and len(disp) == len(gen) and not has("new_rewire_drag", r"twin .*"),
          f"during the drag: {len(gen)} values to gen~ (route macx macy reject), {len(disp)} to the voices display, no twin: {ev.get('new_rewire_drag', [])}")
    twins = has("new_rewire_up", r"twin new fr3 [0-9.e-]+")
    ok = len(twins) == 1
    pos = 8 * corr(float(twins[0].split()[-1]), ALT) if ok else -1.0
    check("new.up", ok and abs(pos - 1) < 0.01,
          f"mouse-up: the twin once (route view reject): {twins}; its read position {pos:.4f} (want 1, node 2)")
    check("new.deselect", bool(has("new_empty_deselect", r"disp new2 select 0")), f"{ev.get('new_empty_deselect', [])}")
    check("new.header", bool(has("new_header_scope", r"disp new1 view 0")) and bool(has("new_header_scope", r"tab new 0")),
          f"{ev.get('new_header_scope', [])}")
    check("new.pad", bool(has("new_pad", r"dial macx new .*")) and bool(has("new_pad", r"dial macy new .*")),
          f"scope view again: the pad writes Macro X / Y: {ev.get('new_pad', [])}")
    check("errors", not errors, f"{len(errors)} error lines: {errors[:12]}")
    text = "\n".join(f"{s:4} {n}: {d}" for s, n, d in rows) + "\n"
    (out / "summary.txt").write_text(text, encoding="utf-8")
    print(text, end="")
    return 1 if any(s == "FAIL" for s, _, _ in rows) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
