#!/usr/bin/env bash
# CPU estimate of the engine text without Max: translate, compile, run (about 10 s). Output: build/stringline/host/.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../../../.." && pwd)"
OUT="$ROOT/build/stringline/host"
mkdir -p "$OUT"
python3 "$HERE/genexpr2cpp.py" "$HERE/../../gen/stringline.genexpr" "$OUT/engine.h"
clang++ -std=c++17 -O2 -I"$OUT" -I"$HERE" "$HERE/cpu.cpp" -o "$OUT/cpu"
for sr in "${@:-48000}"; do "$OUT/cpu" "$sr"; done
