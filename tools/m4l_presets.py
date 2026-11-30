#!/usr/bin/env python3
"""Live presets (.adv) of a Max for Live device, generated from versioned JSON.

A device that ships presets keeps them as JSON in devices/<name>/presets/ (aliasing: D97-D105 in
docs/v0.4-design.md). Live's own preset file (.adv, gzip XML) is generated from that JSON and a
template that Live saved once from the frozen release device, so the presets can be rebuilt whenever
the device changes.

  presets/presets.json        manifest: one entry per shell ("faces"), e.g.
                              {"faces": {"A": {"shell": "Aliasing A.amxd", "release": "Aliasing Anti"}},
                               "ui_state": ["Page", ...]}
                              "release" is the file name of the frozen device (without .amxd);
                              "ui_state" names stored parameters that are no part of a sound: a
                              generated preset sets them to their default
  presets/<face>/NN-slug.json one preset: {"name": "Init", "info": "...", "values": {"Long Name": v}}
                              values hold only what differs from the shell's default; an enum value
                              is the item text, a number is the value as Live shows it
  presets/<face>/_template.adv.xml
                              the scrubbed template (command "template")

Commands:
  check DEVICE_DIR                       validate manifest and presets against the shells (exit 1 on errors)
  template DEVICE_DIR FACE SAVED.adv     scrub an .adv saved in Live into presets/<face>/_template.adv.xml
  make DEVICE_DIR FACE OUT_DIR           write one <name>.adv per preset into OUT_DIR
  read DEVICE_DIR FACE PRESET.adv [--name NAME] [--out FILE]
                                         turn an .adv saved in Live into preset JSON (stdout or FILE)

The template keeps everything Live wrote except: the device reference points to "<release>.amxd"
relative to the preset (RelativePathType 1, no absolute Path, as reported by an Ableton developer,
research note m4l-presets-names-steps-2026-11-29.md section 1.6, untested here), LastPresetRef and
BrowserContentPath are dropped, and the Blob (the dict "Table") is emptied. Whether Live loads such a
preset next to the device is the probe D103 [open].
"""

from __future__ import annotations

import argparse
import gzip
import html
import json
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape

sys.path.insert(0, str(Path(__file__).resolve().parent))
from readme_params import read_amxd, params_of  # noqa: E402

T_FLOAT, T_INT, T_ENUM, T_BLOB, T_FILE = 0, 1, 2, 3, 4
PARAM = re.compile(r"<(MxD(?:Float|Int|Enum|Bool)Parameter)\b[^>]*>.*?</\1>", re.S)
NAME = re.compile(r'<Name Value="([^"]*)" />')
MANUAL = re.compile(r'(<Manual Value=")([^"]*)(" />)')
EVENT = re.compile(r'(<(?:Float|Int|Enum|Bool)Event Time="[^"]*" Value=")([^"]*)(")')
PRIVATE = re.compile(r"/Users/|/home/|[A-Za-z]:\\\\Users")
KEYS = {"name", "info", "values"}


class PresetError(Exception):
    pass


# --- device side ---------------------------------------------------------------------------------

def manifest(device_dir: Path) -> dict:
    path = device_dir / "presets" / "presets.json"
    if not path.exists():
        raise PresetError(f"{path}: no manifest")
    m = json.loads(path.read_text())
    if not isinstance(m.get("faces"), dict) or not m["faces"]:
        raise PresetError(f"{path}: 'faces' must name at least one shell")
    for face, f in m["faces"].items():
        if not {"shell", "release"} <= set(f):
            raise PresetError(f"{path}: face {face} needs 'shell' and 'release'")
    m.setdefault("ui_state", [])
    return m


def shell_params(device_dir: Path, shell: str) -> dict[str, dict]:
    d = read_amxd(device_dir / shell)
    return params_of(d.get("patcher", d), {})


def stored(vo: dict) -> bool:
    """Parameters a Live preset holds as a value element (Blob and file are separate)."""
    return vo.get("parameter_type") in (T_FLOAT, T_INT, T_ENUM) and vo.get("parameter_invisible", 0) != 2


def default_of(vo: dict) -> float:
    init = vo.get("parameter_initial") or [vo.get("parameter_mmin", 0)]
    return init[0]


def preset_files(device_dir: Path, face: str) -> list[Path]:
    return sorted((device_dir / "presets" / face).glob("*.json"))


def to_live(vo: dict, v) -> float:
    """A JSON value as the number Live stores (enum: the item index)."""
    if vo.get("parameter_type") == T_ENUM:
        return vo.get("parameter_enum", []).index(v)
    return v


def validate(device_dir: Path) -> list[str]:
    errors: list[str] = []
    m = manifest(device_dir)
    every = {f["shell"]: shell_params(device_dir, f["shell"]) for f in m["faces"].values()}
    for u in m["ui_state"]:
        if not any(u in p for p in every.values()):  # a UI parameter may exist in one shell only
            errors.append(f"presets.json: ui_state {u!r} is in no shell")
    for face, f in m["faces"].items():
        params = every[f["shell"]]
        names: dict[str, Path] = {}
        files = preset_files(device_dir, face)
        if not files:
            errors.append(f"presets/{face}: no presets")
        for p in files:
            rel = p.relative_to(device_dir)
            try:
                data = json.loads(p.read_text())
            except json.JSONDecodeError as e:
                errors.append(f"{rel}: not JSON ({e})")
                continue
            extra = set(data) - KEYS
            if extra:
                errors.append(f"{rel}: unknown keys {sorted(extra)}"
                              + (" (a Table waits for the probe D103)" if "table" in extra else ""))
            name = data.get("name")
            if not isinstance(name, str) or not name.strip():
                errors.append(f"{rel}: 'name' missing")
            elif name in names:
                errors.append(f"{rel}: name {name!r} also in {names[name].name}")
            else:
                names[name] = p
                if re.search(r'[/\\:*?"<>|]', name):
                    errors.append(f"{rel}: name {name!r} is no valid file name")
            for k, v in (data.get("values") or {}).items():
                vo = params.get(k)
                where = f"{rel}: {k!r}"
                if vo is None:
                    errors.append(f"{where}: no such parameter in {f['shell']}")
                    continue
                if k in m["ui_state"]:
                    errors.append(f"{where}: UI state, not part of a preset")
                    continue
                t = vo.get("parameter_type")
                if not stored(vo):
                    errors.append(f"{where}: type {t} cannot be set by a preset value")
                    continue
                if t == T_ENUM:
                    items = [str(e) for e in vo.get("parameter_enum", [])]
                    if v not in items:
                        errors.append(f"{where}: {v!r} is not one of {items}")
                        continue
                else:
                    if isinstance(v, bool) or not isinstance(v, (int, float)):
                        errors.append(f"{where}: {v!r} is not a number")
                        continue
                    lo, hi = vo.get("parameter_mmin", 0), vo.get("parameter_mmax", 1)
                    if not lo <= v <= hi:
                        errors.append(f"{where}: {v} outside {lo} … {hi}")
                    if t == T_INT and v != int(v):
                        errors.append(f"{where}: {v} is no integer")
                if to_live(vo, v) == default_of(vo):
                    errors.append(f"{where}: equals the default, leave it out")
    return errors


def values_for(device_dir: Path, face: str, preset: dict) -> dict[str, float]:
    """Every stored value parameter of the shell: the preset's value or the default."""
    m = manifest(device_dir)
    params = shell_params(device_dir, m["faces"][face]["shell"])
    out = {}
    for k, vo in params.items():
        if not stored(vo):
            continue
        v = (preset.get("values") or {}).get(k) if k not in m["ui_state"] else None
        out[k] = to_live(vo, v) if v is not None else default_of(vo)
    return out


# --- .adv side -----------------------------------------------------------------------------------

def load_adv(path: Path) -> str:
    raw = path.read_bytes()
    return gzip.decompress(raw).decode("utf-8") if raw[:2] == b"\x1f\x8b" else raw.decode("utf-8")


def fmt(x: float) -> str:
    if float(x) == int(x):
        return str(int(x))
    return f"{x:.10g}"


def adv_params(xml: str) -> dict[str, float]:
    out = {}
    for mt in PARAM.finditer(xml):
        block = mt.group(0)
        n, man = NAME.search(block), MANUAL.search(block)
        if n and man:
            out[html.unescape(n.group(1))] = float(man.group(2))
    return out


def scrub(xml: str, release: str) -> str:
    if "<RelativePathElement" in xml:
        raise PresetError("the .adv uses the Live 9 file reference layout; save it again from Live 12")
    if "<MxDeviceInstrument" not in xml and "<MxDeviceAudioEffect" not in xml and "<MxDeviceMidiEffect" not in xml:
        raise PresetError("no Max device in this .adv")
    # the device reference: relative to the preset, file name only
    def patch(mt: re.Match) -> str:
        s = mt.group(0)
        s = re.sub(r'<RelativePathType Value="[^"]*" />', '<RelativePathType Value="1" />', s, count=1)
        s = re.sub(r'<RelativePath Value="[^"]*" />', f'<RelativePath Value="{escape(release)}.amxd" />', s, count=1)
        s = re.sub(r'\n\s*<Path Value="[^"]*" />', "", s, count=1)
        s = re.sub(r'\n\s*<Type Value="[^"]*" />', "", s, count=1)
        return s
    xml, n = re.subn(r"<PatchSlot>.*?</PatchSlot>", patch, xml, count=1, flags=re.S)
    if n != 1:
        raise PresetError("no PatchSlot (device reference) found")
    xml = re.sub(r"(<LastPresetRef>).*?(</LastPresetRef>)", r"\1\n\t\t\t<Value />\n\t\t\2", xml, count=1, flags=re.S)
    xml = re.sub(r"\n\s*<BrowserContentPath [^>]*/>", "", xml)
    xml = re.sub(r"(<Blob>).*?(</Blob>)", r"\1\2", xml, flags=re.S)
    xml = re.sub(r'(<MxDBlob\b[^>]*>.*?<HasData Value=")true(")', r"\1false\2", xml, flags=re.S)
    bad = [i + 1 for i, line in enumerate(xml.splitlines()) if PRIVATE.search(line)]
    if bad:
        raise PresetError(f"private paths left on lines {bad[:10]}")
    return xml


def fill(template: str, values: dict[str, float]) -> str:
    """Set every parameter of the template; template and shell must name the same parameters."""
    seen = set()

    def one(mt: re.Match) -> str:
        block = mt.group(0)
        n = NAME.search(block)
        name = html.unescape(n.group(1)) if n else None
        if name not in values:
            raise PresetError(f"template parameter {name!r} is not in the shell: save a new template")
        seen.add(name)
        v = fmt(values[name])
        block = MANUAL.sub(lambda m: m.group(1) + v + m.group(3), block, count=1)
        return EVENT.sub(lambda m: m.group(1) + v + m.group(3), block)

    out = PARAM.sub(one, template)
    missing = sorted(set(values) - seen)
    if missing:
        raise PresetError(f"shell parameters missing in the template: {missing[:8]}"
                          f"{' …' if len(missing) > 8 else ''}: save a new template")
    return out


def template_path(device_dir: Path, face: str) -> Path:
    return device_dir / "presets" / face / "_template.adv.xml"


def make(device_dir: Path, face: str, out_dir: Path, template: str | None = None) -> list[Path]:
    if template is None:
        tp = template_path(device_dir, face)
        if not tp.exists():
            raise PresetError(f"{tp}: no template yet (command 'template' with an .adv saved in Live)")
        template = tp.read_text()
    out_dir.mkdir(parents=True, exist_ok=True)
    written = []
    for p in preset_files(device_dir, face):
        preset = json.loads(p.read_text())
        xml = fill(template, values_for(device_dir, face, preset))
        # the preset's info text: Live shows a device's Annotation in the Info View
        note = escape(preset.get("info", ""), {'"': "&quot;"})
        xml = re.sub(r'<Annotation Value="[^"]*" />', lambda _: f'<Annotation Value="{note}" />', xml, count=1)
        dst = out_dir / f"{preset['name']}.adv"
        dst.write_bytes(gzip.compress(xml.encode("utf-8"), mtime=0))
        written.append(dst)
    return written


def read(device_dir: Path, face: str, adv: Path, name: str) -> dict:
    m = manifest(device_dir)
    params = shell_params(device_dir, m["faces"][face]["shell"])
    got = adv_params(load_adv(adv))
    values = {}
    for k, vo in params.items():
        if not stored(vo) or k in m["ui_state"] or k not in got:
            continue
        x = got[k]
        if abs(x - default_of(vo)) < 1e-9:
            continue
        t = vo.get("parameter_type")
        if t == T_ENUM:
            values[k] = str(vo.get("parameter_enum", [])[int(round(x))])
        elif t == T_INT:
            values[k] = int(round(x))
        else:
            values[k] = float(f"{x:.6g}")
    unknown = sorted(set(got) - set(params))
    if unknown:
        print(f"note: the .adv has parameters the shell does not: {unknown[:8]}", file=sys.stderr)
    return {"name": name, "info": "", "values": values}


# --- self test (no Live file needed) -------------------------------------------------------------

def synthetic_template(device_dir: Path, face: str) -> str:
    """A minimal Live-12-shaped preset with every stored parameter of the shell (for the self test)."""
    m = manifest(device_dir)
    params = shell_params(device_dir, m["faces"][face]["shell"])
    blocks = []
    for i, (k, vo) in enumerate(params.items()):
        if not stored(vo):
            continue
        tag = {T_FLOAT: "MxDFloatParameter", T_INT: "MxDIntParameter", T_ENUM: "MxDEnumParameter"}[vo["parameter_type"]]
        blocks.append(f'\t\t\t\t<{tag} Id="{i}">\n\t\t\t\t\t<Name Value="{escape(k)}" />\n'
                      f'\t\t\t\t\t<Timeable>\n\t\t\t\t\t\t<Manual Value="0" />\n\t\t\t\t\t</Timeable>\n'
                      f'\t\t\t\t</{tag}>')
    body = "\n".join(blocks)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<Ableton MajorVersion="5">\n\t<MxDeviceInstrument>\n'
            '\t\t<LastPresetRef>\n\t\t\t<Value>\n\t\t\t\t<Path Value="/Users/x/User Library/a.adv" />\n'
            '\t\t\t</Value>\n\t\t</LastPresetRef>\n'
            '\t\t<PatchSlot>\n\t\t\t<Value>\n\t\t\t\t<MxPatchRef Id="2">\n\t\t\t\t\t<FileRef>\n'
            '\t\t\t\t\t\t<RelativePathType Value="6" />\n\t\t\t\t\t\t<RelativePath Value="x/Dev.amxd" />\n'
            '\t\t\t\t\t\t<Path Value="/Users/x/Dev.amxd" />\n\t\t\t\t\t\t<Type Value="2" />\n'
            '\t\t\t\t\t</FileRef>\n\t\t\t\t</MxPatchRef>\n\t\t\t</Value>\n\t\t</PatchSlot>\n'
            f'\t\t<ParameterList>\n\t\t\t<ParameterList>\n{body}\n\t\t\t</ParameterList>\n\t\t</ParameterList>\n'
            '\t\t<BlobSlot><Value><MxDBlob Id="9"><Blob>7B7D00</Blob><HasData Value="true" /></MxDBlob></Value></BlobSlot>\n'
            '\t</MxDeviceInstrument>\n</Ableton>\n')


def selftest(device_dir: Path, scratch: Path) -> list[str]:
    """Scrub a synthetic template, generate every preset, read each back: values must survive."""
    errors = []
    m = manifest(device_dir)
    for face, f in m["faces"].items():
        tpl = scrub(synthetic_template(device_dir, face), f["release"])
        if f'<RelativePath Value="{f["release"]}.amxd" />' not in tpl or "/Users/" in tpl:
            errors.append(f"selftest {face}: scrub left the device reference or a private path")
        for adv in make(device_dir, face, scratch / face, tpl):
            want = json.loads(next(p for p in preset_files(device_dir, face)
                                   if json.loads(p.read_text())["name"] == adv.stem).read_text())
            got = read(device_dir, face, adv, want["name"])
            if got["values"] != (want.get("values") or {}):
                errors.append(f"selftest {face}/{adv.name}: read back {got['values']} != {want.get('values')}")
    return errors


# --- CLI -----------------------------------------------------------------------------------------

def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check", help="validate manifest and presets against the shells")
    c.add_argument("device_dir", type=Path)
    t = sub.add_parser("template", help="scrub an .adv saved in Live into the committed template")
    t.add_argument("device_dir", type=Path)
    t.add_argument("face")
    t.add_argument("saved", type=Path)
    k = sub.add_parser("make", help="generate the .adv files of one face")
    k.add_argument("device_dir", type=Path)
    k.add_argument("face")
    k.add_argument("out_dir", type=Path)
    r = sub.add_parser("read", help="turn an .adv saved in Live into preset JSON")
    r.add_argument("device_dir", type=Path)
    r.add_argument("face")
    r.add_argument("adv", type=Path)
    r.add_argument("--name", help="preset name (default: the file name)")
    r.add_argument("--out", type=Path, help="write the JSON here instead of stdout")
    a = ap.parse_args(argv)
    try:
        if a.cmd == "check":
            errs = validate(a.device_dir)
            for e in errs:
                print(f"presets: {e}")
            return 1 if errs else 0
        m = manifest(a.device_dir)
        if a.face not in m["faces"]:
            raise PresetError(f"face {a.face!r} not in the manifest ({', '.join(m['faces'])})")
        if a.cmd == "template":
            xml = scrub(load_adv(a.saved), m["faces"][a.face]["release"])
            fill(xml, values_for(a.device_dir, a.face, {}))  # fails if template and shell differ
            dst = template_path(a.device_dir, a.face)
            dst.write_text(xml)
            print(f"{dst}: written ({len(adv_params(xml))} parameters)")
        elif a.cmd == "make":
            for p in make(a.device_dir, a.face, a.out_dir):
                print(p)
        elif a.cmd == "read":
            data = read(a.device_dir, a.face, a.adv, a.name or a.adv.stem)
            text = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
            if a.out:
                a.out.write_text(text)
                print(f"{a.out}: {len(data['values'])} values")
            else:
                sys.stdout.write(text)
    except PresetError as e:
        print(f"m4l_presets: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
