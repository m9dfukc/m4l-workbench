#!/usr/bin/env python3
"""Write a GenExpr file with its require() libraries inlined, so the result is self-contained.

    python3 tools/gen_inline.py SRC.genexpr LIBDIR OUT.genexpr

Every line `require("name");` (or `require "name"`) of SRC is replaced by the text of
LIBDIR/name.genexpr, between two marker comments; a header comment names the sources. tools/check.sh
runs this before it writes a device's .gendsp: Max then needs no library file next to the .gendsp
(a plain clone loads, a frozen device needs no extra file, tools/gen-export.sh copies one file), and
nothing depends on nested require() (Max 9.2 only). The .genexpr files stay the sources of truth.

Exit 1 with a message if a library is missing or requires another library. A file without
require() is copied unchanged.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

REQ = re.compile(r'^\s*require\s*\(?\s*"([^"]+)"\s*\)?\s*;?\s*(//.*)?$')


def inline(src: Path, libdir: Path) -> str:
    lines = src.read_text().split("\n")
    out: list[str] = []
    libs: list[str] = []
    for line in lines:
        m = REQ.match(line)
        if not m:
            out.append(line)
            continue
        name = m.group(1)
        if name in libs:
            out.append(f"// require(\"{name}\"): already inlined above")
            continue
        lib = libdir / f"{name}.genexpr"
        if not lib.is_file():
            raise SystemExit(f"gen_inline: {src.name} requires \"{name}\", but {lib} does not exist")
        text = lib.read_text().rstrip("\n")
        for ln in text.split("\n"):
            if REQ.match(ln):
                raise SystemExit(f"gen_inline: {lib.name} requires another library (nested require fails on Max 9.1.x)")
        libs.append(name)
        out.append(f"// ---- require(\"{name}\"): the text of gen/lib/{name}.genexpr, inlined by tools/gen_inline.py ----")
        out.extend(text.split("\n"))
        out.append(f"// ---- end of gen/lib/{name}.genexpr ----")
    if not libs:
        return src.read_text()
    head = (f"// GENERATED: gen/{src.name} with " + ", ".join(f"gen/lib/{n}.genexpr" for n in libs)
            + " inlined in place of require() (tools/gen_inline.py, run by tools/check.sh).\n"
            "// Edit those sources, never this text.\n")
    return head + "\n".join(out)


def main(argv: list[str]) -> int:
    if len(argv) != 3 or argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0 if argv and argv[0] in ("-h", "--help") else 2
    src, libdir, dst = Path(argv[0]), Path(argv[1]), Path(argv[2])
    if not src.is_file():
        print(f"gen_inline: no file {src}", file=sys.stderr)
        return 2
    dst.write_text(inline(src, libdir))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
