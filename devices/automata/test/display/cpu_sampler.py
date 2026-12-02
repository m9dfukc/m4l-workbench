#!/usr/bin/env python3
"""Sample one process's total CPU time while it runs (automaton display probe; docs/display-probe.md).

Every INTERVAL seconds it asks `ps -o time= -p PID` for the process's cumulative CPU time (all threads)
and appends "<epoch ms>\t<cpu seconds>" to OUTFILE, until the process is gone. summarize.py turns the
differences into % of one core per measurement cell. The display probe's run script starts it right
after Max; it needs no extra package (stdlib + /bin/ps).

Usage: python3 cpu_sampler.py PID OUTFILE [--interval 0.25]
"""

from __future__ import annotations

import argparse
import subprocess
import sys
import time


def parse_cputime(s: str) -> float:
    """ps time forms: "0:01.23", "12:34.56", "1:02:03.45", "1-02:03:04" (days)."""
    s = s.strip()
    days = 0
    if "-" in s:
        d, s = s.split("-", 1)
        days = int(d)
    parts = [float(p) for p in s.split(":")]
    sec = 0.0
    for p in parts:
        sec = sec * 60 + p
    return days * 86400 + sec


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pid", type=int)
    ap.add_argument("outfile")
    ap.add_argument("--interval", type=float, default=0.25)
    a = ap.parse_args(argv)
    with open(a.outfile, "w") as fh:
        while True:
            r = subprocess.run(["/bin/ps", "-o", "time=", "-p", str(a.pid)], capture_output=True, text=True)
            if r.returncode != 0 or not r.stdout.strip():
                break
            fh.write(f"{int(time.time() * 1000)}\t{parse_cputime(r.stdout):.3f}\n")
            fh.flush()
            time.sleep(a.interval)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
