#!/usr/bin/env python3
"""Live presets (.adv) of a Max for Live device, generated from versioned JSON.

A device that ships presets keeps them as JSON in devices/<name>/presets/ (aliasing: D97-D105 in
docs/v0.4-design.md). Live's own preset file (.adv, gzip XML) is generated from that JSON and a
template that Live saved once from the frozen release device, so the presets can be rebuilt whenever
the device changes.

  presets/presets.json        manifest: one entry per shell ("faces"), e.g.
                              {"faces": {"A": {"shell": "aliasing-a.amxd", "release": "Aliasing Anti"}},
                               "ui_state": ["Page", ...]}
                              "release" is the file name of the frozen device (without .amxd);
                              "ui_state" names stored parameters that are no part of a sound: a
                              generated preset sets them to their default
  presets/<face>/NN-slug.json one preset: {"name": "Init", "info": "...", "values": {"Long Name": v}};
                              presets may also lie in subfolders of the face folder (tg: one per bank),
                              which "make" keeps; names stay unique across the face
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
BrowserContentPath are dropped. Live 12 keeps automatable parameters as value elements and every
Stored Only parameter (UI state, the dict "Table") as hex JSON in the device's Blob; the template must
come from a fresh device (UI state at its defaults, an empty Table) and its Blob is kept as is, so a
generated preset sets no UI state and no table. Whether Live loads such a preset next to the device
is the probe D103 [open].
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
    """Parameters a Live preset holds as a value element: the automatable ones. Stored Only
    parameters sit in the Blob instead (Live 12.4.16, measured on the templates 2026-11-30)."""
    return vo.get("parameter_type") in (T_FLOAT, T_INT, T_ENUM) and not vo.get("parameter_invisible", 0)


def stored_only(vo: dict) -> bool:
    """Parameters a Live preset holds in the Blob (parameter_invisible 1, files excluded)."""
    return vo.get("parameter_invisible", 0) == 1 and vo.get("parameter_type") != T_FILE


def default_of(vo: dict) -> float:
    init = vo.get("parameter_initial") or [vo.get("parameter_mmin", 0)]
    return init[0]


def preset_files(device_dir: Path, face: str) -> list[Path]:
    """Every preset of a face, also in subfolders (tg: one folder per bank of the original's snapshots,
    devices/tg/docs/presets.md §5), sorted by the path below the face folder, i.e. Live's browser order."""
    face_dir = device_dir / "presets" / face
    return sorted(face_dir.rglob("*.json"), key=lambda p: p.relative_to(face_dir).as_posix())


def to_live(vo: dict, v) -> float:
    """A JSON value as the parameter's value (enum: the item index)."""
    if vo.get("parameter_type") == T_ENUM:
        return vo.get("parameter_enum", []).index(v)
    return v


def to_manual(vo: dict, x: float) -> float:
    """A parameter value as Live writes it into an .adv (Timeable › Manual): for a dial with an
    exponent the value before the curve, min + range · ((x − min) / range)^(1/exp)
    [measured: both templates, all 9 exponent parameters to 6 digits; t20 probe, 2026-11-30]."""
    e = vo.get("parameter_exponent", 1) or 1
    if vo.get("parameter_type") == T_ENUM or e == 1:
        return x
    lo, hi = vo.get("parameter_mmin", 0), vo.get("parameter_mmax", 1)
    n = min(max((x - lo) / (hi - lo), 0.0), 1.0)
    return lo + (hi - lo) * n ** (1 / e)


def from_manual(vo: dict, m: float) -> float:
    e = vo.get("parameter_exponent", 1) or 1
    if vo.get("parameter_type") == T_ENUM or e == 1:
        return m
    lo, hi = vo.get("parameter_mmin", 0), vo.get("parameter_mmax", 1)
    n = min(max((m - lo) / (hi - lo), 0.0), 1.0)
    return lo + (hi - lo) * n ** e


def check_template_values(xml: str, params: dict[str, dict]) -> None:
    """A template from a fresh device holds every default: each must match to_manual(default), so the
    value mapping (exponents, enums, ints) is the one Live uses."""
    got = adv_params(xml)
    bad = []
    for k, vo in params.items():
        if not stored(vo) or k not in got:
            continue
        want = to_manual(vo, default_of(vo))
        if abs(got[k] - want) > 1e-5 * max(1.0, abs(want)):
            bad.append(f"{k}: {got[k]:.6g} in the .adv, {want:.6g} expected")
    if bad:
        raise PresetError("template values differ from the defaults as Live stores them (a device not "
                          f"fresh, or a value mapping missing): {bad[:6]}")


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
                    errors.append(f"{where}: not automatable (type {t}, visibility "
                                  f"{vo.get('parameter_invisible', 0)}): a preset sets no value for it")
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
    bad = [i + 1 for i, line in enumerate(xml.splitlines()) if PRIVATE.search(line)]
    if PRIVATE.search(json.dumps(blob(xml))):
        bad.append("Blob")
    if bad:
        raise PresetError(f"private paths left on lines {bad[:10]}")
    return xml


def blob(xml: str) -> dict:
    """The device's Blob: hex-encoded JSON of every Stored Only parameter (Live 12: not as value
    elements), one list per Long Name; a dict parameter is a list holding one object."""
    m = re.search(r"<MxDBlob\b[^>]*>\s*<Blob>(.*?)</Blob>", xml, re.S)
    if not m or not m.group(1).strip():
        return {}
    raw = bytes.fromhex(re.sub(r"\s", "", m.group(1))).rstrip(b"\x00").decode("utf-8")
    return json.loads(raw) if raw.strip() else {}


def check_blob(xml: str, params: dict[str, dict]) -> None:
    """The template's Blob must hold exactly the shell's Stored Only parameters, at their defaults,
    with an empty dict for each dict parameter (a fresh device): a generated preset keeps it as is."""
    b = blob(xml)
    want = {k for k, vo in params.items() if stored_only(vo)}
    if set(b) != want:
        raise PresetError(f"template Blob keys {sorted(b)} != the shell's Stored Only parameters "
                          f"{sorted(want)}: save a new template")
    for k, v in b.items():
        vo = params[k]
        if vo.get("parameter_type") == T_BLOB:
            if v not in ([{}], [], {}):
                raise PresetError(f"template Blob: {k!r} holds data; save the template from a fresh device")
        elif not v or v[0] != default_of(vo):
            raise PresetError(f"template Blob: {k!r} = {v}, default {default_of(vo)}; save the template "
                              "from a fresh device (UI state at its defaults)")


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


def make(device_dir: Path, face: str, out_dir: Path, template: str | None = None,
         device_ref: str | None = None, number: bool = False) -> list[Path]:
    """Write one .adv per preset; device_ref replaces the device's RelativePath (default: the release
    file name, i.e. the device lies next to the presets); number prefixes the file names with the
    preset's position ("01 Init.adv"), since Live's browser sorts by file name. A preset in a subfolder
    of the face folder is written into the same subfolder of out_dir, numbered within it (with as many
    digits as that folder needs), and its device reference climbs one "../" per folder level."""
    if template is None:
        tp = template_path(device_dir, face)
        if not tp.exists():
            raise PresetError(f"{tp}: no template yet (command 'template' with an .adv saved in Live)")
        template = tp.read_text()
    m = manifest(device_dir)
    check_blob(template, shell_params(device_dir, m["faces"][face]["shell"]))  # kept as is: UI defaults, no table
    if device_ref is not None:
        template = re.sub(r'(<PatchSlot>.*?<RelativePath Value=")[^"]*(")',
                          lambda mt: mt.group(1) + escape(device_ref) + mt.group(2), template, count=1, flags=re.S)
    out_dir.mkdir(parents=True, exist_ok=True)
    written = []
    face_dir = device_dir / "presets" / face
    files = preset_files(device_dir, face)
    sizes: dict[Path, int] = {}
    for p in files:
        sizes[p.parent] = sizes.get(p.parent, 0) + 1
    counters: dict[Path, int] = {}
    for p in files:
        sub = p.parent.relative_to(face_dir)  # a preset in a subfolder keeps it (counted per folder)
        i = counters[sub] = counters.get(sub, 0) + 1
        width = max(2, len(str(sizes[p.parent])))
        tpl = template
        if sub.parts:  # the device lies where the top-level presets reference it: one "../" per level
            tpl = re.sub(r'(<PatchSlot>.*?<RelativePath Value=")([^"]*)(")',
                         lambda mt: mt.group(1) + "../" * len(sub.parts) + mt.group(2) + mt.group(3),
                         template, count=1, flags=re.S)
        preset = json.loads(p.read_text())
        params = shell_params(device_dir, m["faces"][face]["shell"])
        xml = fill(tpl, {k: to_manual(params[k], v) for k, v in values_for(device_dir, face, preset).items()})
        # the preset's info text: Live shows a device's Annotation in the Info View
        note = escape(preset.get("info", ""), {'"': "&quot;"})
        xml = re.sub(r'<Annotation Value="[^"]*" />', lambda _: f'<Annotation Value="{note}" />', xml, count=1)
        dst = out_dir / sub / (f"{i:0{width}d} {preset['name']}.adv" if number else f"{preset['name']}.adv")
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_bytes(gzip.compress(xml.encode("utf-8"), mtime=0))
        written.append(dst)
    return written


def detect_face(m: dict, xml: str) -> str:
    """The face whose release or shell file name the preset's device reference ends with."""
    ps = re.search(r"<PatchSlot>.*?</PatchSlot>", xml, re.S)
    ref = re.search(r'<RelativePath Value="([^"]*)"', ps.group(0)) if ps else None
    name = html.unescape(ref.group(1)).rsplit("/", 1)[-1] if ref else ""
    for face, f in m["faces"].items():
        if name in (f"{f['release']}.amxd", f["shell"]):
            return face
    raise PresetError(f"device {name!r} is none of the manifest's devices")


def read(device_dir: Path, face: str, adv: Path, name: str) -> dict:
    m = manifest(device_dir)
    params = shell_params(device_dir, m["faces"][face]["shell"])
    xml = load_adv(adv)
    got = adv_params(xml)
    for k, v in blob(xml).items():
        vo = params.get(k)
        if vo and vo.get("parameter_type") == T_BLOB and v not in ([{}], [], {}):
            print(f"note: {adv.name} holds a {k!r}; presets carry no table yet (D102), it is left out",
                  file=sys.stderr)
    values = {}
    for k, vo in params.items():
        if not stored(vo) or k in m["ui_state"] or k not in got:
            continue
        x = from_manual(vo, got[k])
        if abs(x - default_of(vo)) < 1e-6 * max(1.0, abs(default_of(vo))):
            continue
        t = vo.get("parameter_type")
        if t == T_ENUM:
            values[k] = str(vo.get("parameter_enum", [])[int(round(x))])
        elif t == T_INT:
            values[k] = int(round(x))
        else:  # a value at the bottom of an exponent curve comes back as e.g. 4.7e-47
            values[k] = 0.0 if abs(x) < 1e-9 else float(f"{x:.6g}")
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
    b = {k: ([{}] if vo.get("parameter_type") == T_BLOB else [default_of(vo)])
         for k, vo in sorted(params.items()) if stored_only(vo)}
    hexed = (json.dumps(b, indent=4).encode() + b"\x00").hex().upper()
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<Ableton MajorVersion="5">\n\t<MxDeviceInstrument>\n'
            '\t\t<LastPresetRef>\n\t\t\t<Value>\n\t\t\t\t<Path Value="/Users/x/User Library/a.adv" />\n'
            '\t\t\t</Value>\n\t\t</LastPresetRef>\n'
            '\t\t<PatchSlot>\n\t\t\t<Value>\n\t\t\t\t<MxPatchRef Id="2">\n\t\t\t\t\t<FileRef>\n'
            '\t\t\t\t\t\t<RelativePathType Value="6" />\n\t\t\t\t\t\t<RelativePath Value="x/Dev.amxd" />\n'
            '\t\t\t\t\t\t<Path Value="/Users/x/Dev.amxd" />\n\t\t\t\t\t\t<Type Value="2" />\n'
            '\t\t\t\t\t</FileRef>\n\t\t\t\t</MxPatchRef>\n\t\t\t</Value>\n\t\t</PatchSlot>\n'
            f'\t\t<ParameterList>\n\t\t\t<ParameterList>\n{body}\n\t\t\t</ParameterList>\n\t\t</ParameterList>\n'
            f'\t\t<BlobSlot><Value><MxDBlob Id="9"><Blob>{hexed}</Blob><HasData Value="true" /></MxDBlob></Value></BlobSlot>\n'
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
    k.add_argument("--device-ref", help="the device's path relative to the presets "
                   "(default: '<release>.amxd', the device next to them; e.g. '../<release>.amxd')")
    k.add_argument("--number", action="store_true", help="prefix the file names with the position (01 Init.adv)")
    r = sub.add_parser("read", help="turn an .adv saved in Live into preset JSON")
    r.add_argument("device_dir", type=Path)
    r.add_argument("face", help="a face of the manifest, or 'auto' (from the device file the preset names)")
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
        if a.cmd == "read" and a.face == "auto":
            a.face = detect_face(m, load_adv(a.adv))
            print(f"note: {a.adv.name} is a preset of {m['faces'][a.face]['release']} ({a.face})", file=sys.stderr)
        if a.face not in m["faces"]:
            raise PresetError(f"face {a.face!r} not in the manifest ({', '.join(m['faces'])})")
        if a.cmd == "template":
            xml = scrub(load_adv(a.saved), m["faces"][a.face]["release"])
            fill(xml, values_for(a.device_dir, a.face, {}))  # fails if template and shell differ
            check_blob(xml, shell_params(a.device_dir, m["faces"][a.face]["shell"]))
            check_template_values(xml, shell_params(a.device_dir, m["faces"][a.face]["shell"]))
            dst = template_path(a.device_dir, a.face)
            dst.write_text(xml)
            print(f"{dst}: written ({len(adv_params(xml))} parameters)")
        elif a.cmd == "make":
            for p in make(a.device_dir, a.face, a.out_dir, device_ref=a.device_ref, number=a.number):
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
