#!/usr/bin/env python3
"""Write build/automata/host/automata_export.gendsp: the engine with its four Buffers as Data, because exported C++
has no buffer~ outside Max. Then, with Max closed (AGENTS.md):

  GENDSP_FILE=build/automata/host/automata_export.gendsp tools/gen-export.sh automata automata_export
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/test/host/check_engine.py --export

Usage: make_export.py
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
OUT = ROOT / "build" / "automata" / "host"
SIZES = {"cakept": "25600, 2", "caimg": "25600, 2", "capub": "76800, 1", "cahead": "16, 1"}

src = (ROOT / "devices/automata/gen/automata.genexpr").read_text()
new, n = re.subn(r"Buffer (\w+)\([^)]*\);", lambda m: f"Data {m[1]}({SIZES[m[1]]});", src)
assert n == 4, n
OUT.mkdir(parents=True, exist_ok=True)
ge = OUT / "automata_export.genexpr"
ge.write_text(new)
(OUT / "automata_export.gendsp").unlink(missing_ok=True)
sys.exit(subprocess.run([sys.executable, str(ROOT / "tools/vendor/gencheck/gencheck.py"), "--max-version", "9.2.0", "--write-gendsp",
                         str(OUT / "automata_export.gendsp"), str(ge)]).returncode)
