#!/usr/bin/env python3
"""Build the preset probe of D103 (docs/v0.4-design.md): which layout lets Live load generated presets.

Into build/aliasing/probe/<variant>/ goes a copy of the frozen device from dist/ plus its generated
presets (only Init, v0.2 Alias and one modulated preset per device, enough to see values arrive):

  1-next      Aliasing Anti.amxd + *.adv in the same folder; reference "Aliasing Anti.amxd"
  2-sub-up    Aliasing Anti.amxd + Presets/*.adv; reference "../Aliasing Anti.amxd"
  3-sub-name  Aliasing Anti.amxd + Presets/*.adv; reference "Aliasing Anti.amxd" (does Live fall back
              to the file name?)
  4-next-crc  as 1-next, but the preset's OriginalFileSize / OriginalCrc are wrong, as after the device
              was frozen again (does a re-freeze break the presets?)

Same for Aliasing Rungler. Every preset's name ends with the variant number, so the device title in
Live shows which one was loaded.

Usage: devices/aliasing/test/presets/make_probe.py
"""

from __future__ import annotations

import gzip
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
DEVICE = ROOT / "devices" / "aliasing"
sys.path.insert(0, str(ROOT / "tools"))
import m4l_presets as mp  # noqa: E402

OUT = ROOT / "build" / "aliasing" / "probe"
PICK = {"A": ["Init", "v0.2 Alias", "Slow Tide"], "R": ["Init", "v0.2 Alias", "Carousel"]}
VARIANTS = [("1-next", "", None, False), ("2-sub-up", "Presets", "../{r}.amxd", False),
            ("3-sub-name", "Presets", "{r}.amxd", False), ("4-next-crc", "", None, True)]


def main() -> int:
    m = mp.manifest(DEVICE)
    if OUT.exists():
        shutil.rmtree(OUT)
    for face, f in m["faces"].items():
        frozen = ROOT / "dist" / f["release"] / f"{f['release']}.amxd"
        if not frozen.exists():
            print(f"make_probe: {frozen} missing (freeze first)", file=sys.stderr)
            return 1
        for name, sub, ref, bad_crc in VARIANTS:
            folder = OUT / name / f["release"]
            folder.mkdir(parents=True)
            shutil.copy2(frozen, folder / frozen.name)
            tmp = OUT / "_tmp"
            ref_s = ref.format(r=f["release"]) if ref else None
            for adv in mp.make(DEVICE, face, tmp, device_ref=ref_s):
                stem = adv.stem
                if stem not in PICK[face]:
                    continue
                xml = gzip.decompress(adv.read_bytes()).decode("utf-8")
                if bad_crc:
                    xml = re.sub(r'(<PatchSlot>.*?<OriginalFileSize Value=")\d+', r"\g<1>12345", xml, count=1, flags=re.S)
                    xml = re.sub(r'(<PatchSlot>.*?<OriginalCrc Value=")\d+', r"\g<1>1", xml, count=1, flags=re.S)
                dst = folder / sub / f"{stem} {name[0]}.adv"
                dst.parent.mkdir(exist_ok=True)
                dst.write_bytes(gzip.compress(xml.encode("utf-8"), mtime=0))
            shutil.rmtree(tmp)
    for p in sorted(OUT.rglob("*")):
        if p.is_file():
            print(p.relative_to(ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
