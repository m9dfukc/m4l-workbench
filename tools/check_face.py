#!/usr/bin/env python3
"""Offline face check of a device's .amxd shells against the workbench style guide.

Reads docs/style/tokens.json (the measurable half of docs/style/style-guide.md) and checks every
.amxd face of a device folder: frame, whole pixels, type, panels, painters, control heights, the
house dial width, info texts on labels, near misses of the shared grid lines, the README images'
size, the painter kits' palette against the tokens, and the palette against the contrast minimums.

  errors   rules every face holds today; one fails the check (exit 1)
  warnings deviations to look at; deliberate ones are listed under "exceptions" in tokens.json
           with a reason, and are then reported as excepted instead

Never opens Max or Live. Python standard library only (tools/check.sh runs it with python3).

Usage (repo root):
  python3 tools/check_face.py DEVICE [DEVICE ...]     e.g. tg, devices/tg
  python3 tools/check_face.py --all                   every device folder
  options: --json OUT (the analysis for tools/style_page.py), --strict (warnings fail too),
           --quiet (only the summary line per face and errors), --contrast (the palette's ratios)
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import re
import struct
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOKENS = ROOT / "docs" / "style" / "tokens.json"

# Classes Live draws without a painter or that carry no face of their own.
INVISIBLE = {"ubutton"}
TEXT_CLASSES = {"live.comment", "comment"}


# ---- reading ---------------------------------------------------------------------------------------


def load_tokens(path: Path = TOKENS) -> dict:
    return json.loads(path.read_text(encoding="utf8"))


def load_patcher(path: Path) -> dict:
    """The top-level patcher of an .amxd (binary header, then JSON) or a .maxpat."""
    raw = path.read_bytes()
    i = raw.find(b"{")
    if i < 0:
        raise ValueError(f"{path}: no JSON found")
    text = raw[i:].rstrip(b"\x00").decode("utf8", "replace")
    # an .amxd may carry trailing bytes after the JSON object
    obj, _ = json.JSONDecoder().raw_decode(text)
    return obj["patcher"]


def presentation_boxes(patcher: dict) -> list[dict]:
    """Every box shown in presentation, in z-order (front first), with its subpatchers' boxes."""
    out: list[dict] = []

    def walk(p: dict, depth: int) -> None:
        for b in p.get("boxes", []):
            bx = b.get("box", {})
            if bx.get("presentation"):
                val = bx.get("saved_attribute_attributes", {}).get("valueof", {})
                rect = [float(v) for v in bx.get("presentation_rect", [0, 0, 0, 0])]
                out.append(
                    {
                        "i": len(out),
                        "cls": bx.get("maxclass", ""),
                        "rect": rect,
                        "varname": bx.get("varname", ""),
                        "hidden": bool(bx.get("hidden", 0)),
                        "painter": bx.get("jspainterfile", ""),
                        "longname": val.get("parameter_longname", ""),
                        "text": bx.get("text", "") if isinstance(bx.get("text", ""), str) else "",
                        "box": bx,
                        "valueof": val,
                        "depth": depth,
                    }
                )
            if isinstance(bx.get("patcher"), dict):
                walk(bx["patcher"], depth + 1)

    walk(patcher, 0)
    return out


def label_of(b: dict) -> str:
    return b["varname"] or b["longname"] or (b["text"][:20] if b["text"] else "") or f"{b['cls']}#{b['i']}"


# ---- findings --------------------------------------------------------------------------------------


class Findings:
    def __init__(self, face: str, exceptions: list[dict]):
        self.face = face
        self.items: list[dict] = []
        self.exceptions = [e for e in exceptions if fnmatch.fnmatch(face, e.get("face", "*"))]

    def _excepted(self, rule: str, boxes: list[str]) -> tuple[list[str], list[str], str]:
        hit: list[str] = []
        why = ""
        for e in self.exceptions:
            if e.get("rule") != rule:
                continue
            pats = e.get("boxes", ["*"])
            for b in boxes:
                if any(fnmatch.fnmatch(b, p) for p in pats) and b not in hit:
                    hit.append(b)
                    why = e.get("why", "")
        rest = [b for b in boxes if b not in hit]
        return rest, hit, why

    def add(self, level: str, rule: str, msg: str, boxes: list[str] | None = None, detail: dict | None = None) -> None:
        boxes = boxes or []
        detail = detail or {}
        if boxes and level == "warning":
            rest, hit, why = self._excepted(rule, boxes)
            if hit:
                self.items.append({"level": "excepted", "rule": rule, "msg": msg, "boxes": hit, "why": why, "detail": {b: detail[b] for b in hit if b in detail}})
            if not rest:
                return
            boxes = rest
        elif not boxes and level == "warning":
            _, hit, why = self._excepted(rule, ["*"])
            if hit:
                self.items.append({"level": "excepted", "rule": rule, "msg": msg, "boxes": [], "why": why})
                return
        self.items.append({"level": level, "rule": rule, "msg": msg, "boxes": boxes, "detail": {b: detail[b] for b in boxes if b in detail}})

    def count(self, level: str) -> int:
        return sum(1 for f in self.items if f["level"] == level)


def near(a: float, b: float, eps: float = 0.01) -> bool:
    return abs(a - b) < eps


def fmt_rect(r: list[float]) -> str:
    return " ".join(str(int(v)) if v == int(v) else f"{v:g}" for v in r)


# ---- grid analysis ---------------------------------------------------------------------------------


def grid_lines(boxes: list[dict], axis: str, min_members: int = 3) -> dict[float, int]:
    """Edge lines shared by at least min_members visible boxes: y (top / bottom) or x (left / right)."""
    c: Counter = Counter()
    for b in boxes:
        x, y, w, h = b["rect"]
        a, s = (y, h) if axis == "y" else (x, w)
        c[a] += 1
        c[a + s] += 1
    return {k: v for k, v in sorted(c.items()) if v >= min_members}


def near_misses(boxes: list[dict], axis: str) -> list[tuple[dict, str, float, float]]:
    """Boxes with an edge 1-2 px off a shared line (>= 3 members) and on no shared line of their own (>= 2)."""
    c: Counter = Counter()
    for b in boxes:
        x, y, w, h = b["rect"]
        a, s = (y, h) if axis == "y" else (x, w)
        c[a] += 1
        c[a + s] += 1
    strong = [k for k, v in c.items() if v >= 3]
    out = []
    for b in boxes:
        x, y, w, h = b["rect"]
        a, s = (y, h) if axis == "y" else (x, w)
        edges = (("top", a), ("bottom", a + s)) if axis == "y" else (("left", a), ("right", a + s))
        for name, e in edges:
            if c[e] >= 2:
                continue
            for line in strong:
                if 1 <= abs(e - line) <= 2:
                    out.append((b, name, e, line))
                    break
    return out


# ---- checks of one face ----------------------------------------------------------------------------


def check_face(path: Path, tokens: dict, face_key: str, face_cfg: dict) -> dict:
    patcher = load_patcher(path)
    F = Findings(face_key, tokens.get("exceptions", []))
    frame = tokens["frame"]
    H = frame["height"]
    M = frame["margin"]
    W = float(patcher.get("devicewidth", 0) or 0)
    boxes = presentation_boxes(patcher)
    # a v8ui as tall as the face is a drawn surface (the text family's paper), not a box on the grid
    surfaces = [b for b in boxes if b["cls"] in ("v8ui", "jsui") and near(b["rect"][1], 0) and near(b["rect"][3], H)]
    regs = face_cfg.get("registers") or (["type"] if surfaces else ["instrument"])
    family = "+".join(regs)
    reg_defs = [tokens.get("registers", {}).get(r, {}) for r in regs]
    fam = {"heights": {}, "lines": face_cfg.get("lines") or (reg_defs[0].get("lines", {}) if reg_defs else {})}
    for rd in reg_defs:
        for cls, hs in rd.get("heights", {}).items():
            fam["heights"].setdefault(cls, [])
            fam["heights"][cls] = sorted(set(fam["heights"][cls]) | set(hs))
        if "module" in rd:
            fam["module"] = rd["module"]
    visible = [b for b in boxes if not b["hidden"] and b["cls"] not in INVISIBLE and b not in surfaces]

    # frame
    if int(patcher.get("openinpresentation", 0)) != 1:
        F.add("error", "presentation", "the device does not open in presentation (openinpresentation 1)")
    if W <= 0:
        F.add("error", "width", "no devicewidth")
    out_of_face = [b for b in boxes if b["rect"][0] < 0 or b["rect"][1] < 0 or b["rect"][0] + b["rect"][2] > W + 0.01 or b["rect"][1] + b["rect"][3] > H + 0.01]
    if out_of_face:
        F.add("error", "frame", f"{len(out_of_face)} box(es) outside the {W:g} x {H} face", [label_of(b) for b in out_of_face])

    # whole pixels
    frac = [b for b in boxes if any(v != int(v) for v in b["rect"])]
    if frac:
        F.add("error", "whole-pixel", "presentation rects off whole pixels", [f"{label_of(b)} ({fmt_rect(b['rect'])})" for b in frac])

    # margins
    if visible and W > 0:
        right = max(b["rect"][0] + b["rect"][2] for b in visible)
        if not near(W - right, M):
            F.add("warning", "right-margin", f"right margin {W - right:g} px (house: {M}; devicewidth {W:g}, rightmost edge {right:g})")
        outside = [b for b in visible if b["rect"][0] < M or b["rect"][1] < M or b["rect"][0] + b["rect"][2] > W - M + 0.01 or b["rect"][1] + b["rect"][3] > H - M + 0.01]
        if outside:
            F.add("warning", "margin", f"inside the {M}-px margin", [label_of(b) for b in outside], {label_of(b): fmt_rect(b["rect"]) for b in outside})

    # type
    ty = tokens["type"]
    bad_font = []
    bold = []
    for b in boxes:
        fn = b["box"].get("fontname")
        fs = b["box"].get("fontsize")
        if fn is not None and fn not in ty["fonts_allowed"]:
            bad_font.append(f"{label_of(b)} ({fn})")
        if fs is not None and not any(near(float(fs), s) for s in ty["sizes_allowed"]):
            bad_font.append(f"{label_of(b)} ({fs:g} pt)")
        if fn == ty["font_bold"] and not b["hidden"]:
            bold.append(label_of(b))
        if b["cls"] in TEXT_CLASSES and fn is None:
            bad_font.append(f"{label_of(b)} (no fontname: Live's default)")
    if bad_font:
        F.add("error", "font", f"type outside {', '.join(ty['fonts_allowed'])} {'/'.join(str(s) for s in ty['sizes_allowed'])} pt", bad_font)
    if bold:
        F.add("warning", "bold", "bold type (target: one weight; sections named by place and a word in the label tone)", bold)

    # panels
    pnl = frame["panel"]
    bad_panel = []
    for b in boxes:
        if b["cls"] != "panel" or not b["varname"].startswith(pnl["varname_prefix"]) or b["hidden"]:
            continue
        bx = b["box"]
        bg = [float(v) for v in bx.get("bgcolor", [])]
        problems = []
        if int(bx.get("rounded", -1)) != pnl["rounded"]:
            problems.append(f"rounded {bx.get('rounded')}")
        if int(bx.get("border", 0)) != pnl["border"]:
            problems.append(f"border {bx.get('border')}")
        if int(bx.get("background", 0)) != pnl["background"]:
            problems.append("not in the background layer")
        if len(bg) != 4 or any(not near(a, c, 0.002) for a, c in zip(bg, pnl["bgcolor"])):
            problems.append(f"bgcolor {bg}")
        if problems:
            bad_panel.append(f"{label_of(b)}: {', '.join(problems)}")
        if not near(b["rect"][1], M) and b["rect"][3] == pnl["height"]:
            bad_panel.append(f"{label_of(b)}: top {b['rect'][1]:g}")
    if bad_panel:
        F.add("error", "panel", "panel surface differs (rounded 4, no border, background layer, black at 7 %)", bad_panel)

    # painters
    ctl = tokens["controls"]
    unpainted = [label_of(b) for b in visible if b["cls"] in ctl["painted_classes"] and not b["painter"]]
    if unpainted:
        F.add("error", "painter", "live.* control without a jspainterfile (drawn by Live, outside the palette)", unpainted)

    # heights: the union of the face's registers (the instrument register's are tokens "controls.heights")
    def allowed_heights(cls: str) -> list[float]:
        hs = set(fam["heights"].get(cls, []))
        if "instrument" in regs or not hs:
            hs |= set(ctl["heights"].get(cls, []))
        return sorted(hs)

    by_cls: dict[str, list[str]] = {}
    for b in boxes:
        allowed = allowed_heights(b["cls"])
        if not allowed:
            continue
        h = b["rect"][3]
        if b["cls"] == "live.tab":
            continue
        if not any(near(h, a) for a in allowed):
            by_cls.setdefault(f"{b['cls']} {int(b['rect'][2])} x {h:g}", []).append(label_of(b))
    for k, names in by_cls.items():
        cls = k.split()[0]
        allowed = allowed_heights(cls)
        F.add("warning", "height", f"{k} ({family} heights: {', '.join(f'{a:g}' for a in allowed)})", names)
    for b in boxes:
        if b["cls"] == "live.tab" and not near(b["rect"][3], fam.get("module", ctl["single_line"])) and not near(b["rect"][3], ctl["single_line"]):
            lines = int(b["box"].get("num_lines_presentation", 0) or 0)
            if lines <= 1:
                F.add("warning", "height", f"live.tab {fmt_rect(b['rect'])}: one row but not {ctl['single_line']} px high", [label_of(b)])

    # dial width (tall dials)
    d = ctl["dial"]
    odd_dials: dict[float, list[str]] = {}
    for b in boxes:
        if b["cls"] == "live.dial" and near(b["rect"][3], d["tall_height"]) and not near(b["rect"][2], d["tall_width"]):
            odd_dials.setdefault(b["rect"][2], []).append(label_of(b))
    for wdt, names in sorted(odd_dials.items()):
        F.add("warning", "dial-width", f"{len(names)} tall dial(s) {wdt:g} px wide (house: {d['tall_width']})", names)

    # dial rows: a face's tall dials stand on the dial rows of its layout (guide 5.1)
    rows = {float(v) for k, v in named_lines_of(fam).items() if k.startswith("dial row")}
    if rows:
        off_rows = [label_of(b) for b in visible if b["cls"] == "live.dial" and near(b["rect"][3], d["tall_height"]) and b["rect"][1] not in rows]
        if off_rows:
            F.add("warning", "dial-rows", f"tall dial(s) off the dial rows {', '.join(f'{r:g}' for r in sorted(rows))}", off_rows, {label_of(b): f"y {b['rect'][1]:g}" for b in visible if label_of(b) in off_rows})

    # hit targets: everything clickable at least min_target px in both directions (guide 8.3)
    mt = ctl.get("min_target", 0)
    if mt:
        small = [b for b in visible if b["cls"] in ctl["painted_classes"] and not int(b["box"].get("ignoreclick", 0)) and min(b["rect"][2], b["rect"][3]) < mt and not (b["cls"] == "live.dial" and min(b["rect"][2], b["rect"][3]) >= 20)]
        if small:
            F.add("warning", "target", f"hit zone under {mt} px", [label_of(b) for b in small], {label_of(b): f"{b['rect'][2]:g} x {b['rect'][3]:g}" for b in small})

    # face text drawn by Live (guide principle 9: every face text is painted)
    comments = [label_of(b) for b in visible if b["cls"] in TEXT_CLASSES]
    if comments:
        F.add("warning", "comment", "text drawn by Live (live.comment): paint it as a caption", comments)

    # info texts on labels: a live.comment shows none; an ubutton of its size in front carries it
    ub = {tuple(b["rect"]) for b in boxes if b["cls"] == "ubutton"}
    noinfo = [label_of(b) for b in visible if b["cls"] in TEXT_CLASSES and tuple(b["rect"]) not in ub]
    if noinfo:
        F.add("warning", "info", "label without an ubutton of its size (no info text in Live)", noinfo)

    # grid near misses
    grid = [b for b in visible if b["cls"] not in ("panel",)]
    for axis in ("y", "x"):
        for b, edge, e, line in near_misses(grid, axis):
            F.add("warning", "near-miss", f"{edge} edge {axis} {e:g}, {abs(e - line):g} px off the shared line {axis} {line:g}", [label_of(b)])

    # README images: 2x renders of the face
    dev_dir = path.parent
    for rel in face_cfg.get("images", []):
        img = dev_dir / rel
        if not img.exists():
            F.add("warning", "image", f"README image {rel} missing")
            continue
        size = png_size(img)
        if size and W > 0 and (size[0] != 2 * W or size[1] != 2 * H):
            F.add("warning", "image", f"README image {rel} is {size[0]} x {size[1]}, the face at 2x is {2 * W:g} x {2 * H} (stale)")

    named = fam.get("lines", {})
    return {
        "face": face_key,
        "title": face_cfg.get("title", face_key),
        "family": family,
        "registers": regs,
        "branch": face_cfg.get("branch", ""),
        "surfaces": [label_of(b) for b in surfaces],
        "file": rel_to_root(path),
        "width": W,
        "height": H,
        "named_lines": {k: v for k, v in named.items() if not k.startswith("$")},
        "lines_y": grid_lines(grid, "y"),
        "lines_x": grid_lines(grid, "x"),
        "boxes": [
            {k: b[k] for k in ("i", "cls", "rect", "varname", "hidden", "painter", "longname", "text")}
            for b in boxes
        ],
        "findings": F.items,
    }


def rel_to_root(p: Path) -> str:
    try:
        return str(p.resolve().relative_to(ROOT))
    except ValueError:
        return str(p)


def named_lines_of(fam: dict) -> dict:
    return {k: v for k, v in fam.get("lines", {}).items() if not str(k).startswith("$")}


def png_size(p: Path) -> tuple[int, int] | None:
    head = p.read_bytes()[:24]
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">II", head[16:24])


# ---- painter kits ----------------------------------------------------------------------------------


def check_kits(tokens: dict, device: str | None) -> dict:
    F = Findings("kits", tokens.get("exceptions", []))
    known = {**tokens["palette"], **tokens["roles"]}
    for kit in tokens["kits"]:
        rel = kit["file"]
        if device and f"devices/{device}/" not in rel:
            continue
        p = ROOT / rel
        if not p.exists():
            F.add("warning", "kit", f"{rel} missing")
            continue
        src = p.read_text(encoding="utf8")
        m = re.search(r"function\s+" + re.escape(kit["palette_fn"]) + r"\s*\(", src)
        if not m:
            F.add("warning", "kit", f"{rel}: no function {kit['palette_fn']}()")
            continue
        end = src.find("\n}\n", m.end())
        body = src[m.end() : end if end > 0 else len(src)]
        seen: dict[str, list[str]] = {}
        for k, h in re.findall(r"(\w+)\s*:\s*hex\(\s*\"(#[0-9a-fA-F]{6})\"\s*\)", body):
            seen.setdefault(k, []).append(h.lower())
        for k, vals in seen.items():
            if k not in known or k.startswith("$"):
                F.add("warning", "kit", f"{rel}: palette key '{k}' is not in tokens.json", [k])
                continue
            want = [known[k]["dark"].lower(), known[k]["light"].lower()]
            if vals[:2] != want[: len(vals[:2])]:
                F.add("warning", "kit", f"{rel}: {k} is {' / '.join(vals[:2])}, tokens {' / '.join(want)}", [k])
        fs = re.search(r"FONT_SIZE\s*=\s*([0-9.]+)", src)
        if fs and float(fs.group(1)) != tokens["type"]["size"]:
            F.add("warning", "kit", f"{rel}: FONT_SIZE {fs.group(1)} (tokens {tokens['type']['size']})")
        g = tokens["glyphs"]
        for name, want in (("DIE_LO", g["die"]["lo"]), ("DIE_HI", g["die"]["hi"]), ("DICE_REST", g["die"]["rest"]), ("RESET_REST", g["reset"]["rest"]), ("POWER_R", g["power"]["radius"]), ("POWER_OFF", g["power"]["off"])):
            mm = re.search(r"\b" + name + r"\s*=\s*(-?[0-9.]+)", src)
            if mm and float(mm.group(1)) != float(want):
                F.add("warning", "kit", f"{rel}: {name} = {mm.group(1)} (tokens {want})", [name])
    return {"face": "kits", "findings": F.items}


# ---- palette contrast ------------------------------------------------------------------------------


def _lum(rgb: tuple[float, float, float]) -> float:
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in rgb]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def _rgb(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255)


def _over(fg: tuple, bg: tuple, a: float) -> tuple[float, float, float]:
    return tuple(f * a + b * (1 - a) for f, b in zip(fg, bg))  # type: ignore[return-value]


def contrast(a: tuple, b: tuple) -> float:
    la, lb = _lum(a), _lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def check_palette(tokens: dict) -> dict:
    """The palette against the contrast minimums (guide 7.3), on Live's surface and on the panel (black
    at the panel's alpha over the surface), both themes: value and arc tones, labels, the arc against
    its ring, inactive text. A minimum broken is an error: the tokens are the target."""
    F = Findings("palette", tokens.get("exceptions", []))
    cmin = tokens.get("contrast")
    if not cmin:
        return {"face": "palette", "findings": F.items}
    pal = tokens["palette"]
    pa = tokens["frame"]["panel"]["bgcolor"][3]
    ia = tokens["glyphs"]["inactive_alpha"]
    lo, hi = cmin["inactive"]
    for th in ("dark", "light"):
        bg = _rgb(pal["bg"][th])
        grounds = {"surface": bg, "panel": _over((0, 0, 0), bg, pa)}
        for gname, gr in grounds.items():
            for key, kind in (("text", "value"), ("dialArc", "mark"), ("label", "label")):
                r = contrast(_rgb(pal[key][th]), gr)
                if r < cmin[kind]:
                    F.add("error", "contrast", f"{th}: {key} {pal[key][th]} on the {gname} is {r:.1f}:1 (minimum {cmin[kind]:g}, {kind})", [key])
            r = contrast(_over(_rgb(pal["text"][th]), gr, ia[th]), gr)
            if not lo <= r <= hi:
                F.add("warning", "contrast", f"{th}: inactive text (alpha {ia[th]}) on the {gname} is {r:.1f}:1 (target {lo:g} … {hi:g})", ["inactive"])
        r = contrast(_rgb(pal["dialArc"][th]), _rgb(pal["dialTrack"][th]))
        if r < cmin["mark"]:
            F.add("error", "contrast", f"{th}: the arc {pal['dialArc'][th]} on its ring {pal['dialTrack'][th]} is {r:.1f}:1 (minimum {cmin['mark']:g})", ["dialArc"])
        # the theme colours (Live's, read at paint time): their fallbacks as marks, a warning (guide 7.2, F1)
        for role, v in tokens["roles"].items():
            if role.startswith("$") or not isinstance(v, dict) or "theme" not in v:
                continue
            for gname, gr in (("ring", _rgb(pal["dialTrack"][th])), ("panel", grounds["panel"])):
                r = contrast(_rgb(v[th]), gr)
                if r < cmin["mark"]:
                    F.add("warning", "contrast", f"{th}: {role} fallback {v[th]} on the {gname} is {r:.1f}:1 (marks {cmin['mark']:g}; Live's theme colour, decided in tg's face review)", [role])
    return {"face": "palette", "findings": F.items}


def contrast_table(tokens: dict) -> list[str]:
    """The palette's contrast ratios, both themes, on the surface and the panel (guide 7.3)."""
    pal = tokens["palette"]
    pa = tokens["frame"]["panel"]["bgcolor"][3]
    ia = tokens["glyphs"]["inactive_alpha"]
    out = ["theme  ground   value  label  arc   arc/ring  inactive"]
    for th in ("dark", "light"):
        bg = _rgb(pal["bg"][th])
        for gname, gr in (("surface", bg), ("panel", _over((0, 0, 0), bg, pa))):
            vals = [contrast(_rgb(pal[k][th]), gr) for k in ("text", "label", "dialArc")]
            ring = contrast(_rgb(pal["dialArc"][th]), _rgb(pal["dialTrack"][th]))
            inact = contrast(_over(_rgb(pal["text"][th]), gr, ia[th]), gr)
            out.append(f"{th:6} {gname:8} {vals[0]:5.1f}  {vals[1]:5.1f}  {vals[2]:4.1f}  {ring:8.1f}  {inact:8.1f}")
    return out


# ---- driver ----------------------------------------------------------------------------------------


def faces_of(device_dir: Path, tokens: dict) -> list[tuple[Path, str, dict]]:
    out = []
    cfgs = tokens.get("faces", {})
    for p in sorted(device_dir.glob("*.amxd")):
        key = f"{device_dir.name}/{p.name}"
        cfg = cfgs.get(key, {})
        if cfg.get("skip"):
            continue
        out.append((p, key, cfg))
    return out


def report(res: dict, quiet: bool) -> None:
    items = res["findings"]
    e = sum(1 for f in items if f["level"] == "error")
    w = sum(1 for f in items if f["level"] == "warning")
    x = sum(1 for f in items if f["level"] == "excepted")
    if "width" in res:
        print(f"{res['face']} ({res.get('family', '')}): {res['width']:g} x {res['height']}, {len([b for b in res['boxes'] if not b['hidden']])} visible boxes; {e} error(s), {w} warning(s), {x} excepted")
    else:
        print(f"{res['face']}: {e} error(s), {w} warning(s), {x} excepted")
    for f in items:
        if quiet and f["level"] != "error":
            continue
        if f["level"] == "excepted" and not quiet:
            tag = "  ok   "
        else:
            tag = "  ERROR" if f["level"] == "error" else "  warn "
        det = f.get("detail") or {}
        boxes = [f"{b} ({det[b]})" if b in det else b for b in (f.get("boxes") or [])]
        shown = ", ".join(boxes[:6]) + (f" … (+{len(boxes) - 6})" if len(boxes) > 6 else "")
        line = f"{tag} [{f['rule']}] {f['msg']}" + (f": {shown}" if shown else "")
        if f["level"] == "excepted":
            line += f"  (excepted: {f.get('why', '')})"
        print(line)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Check device faces (.amxd) against docs/style/tokens.json.")
    ap.add_argument("devices", nargs="*", help="device folder names under devices/ (or paths)")
    ap.add_argument("--all", action="store_true", help="check every device folder")
    ap.add_argument("--json", metavar="OUT", help="write the analysis (boxes, lines, findings) as JSON")
    ap.add_argument("--strict", action="store_true", help="warnings fail the check too")
    ap.add_argument("--quiet", action="store_true", help="print only summaries and errors")
    ap.add_argument("--tokens", default=str(TOKENS), help="tokens file (default docs/style/tokens.json)")
    ap.add_argument("--contrast", action="store_true", help="print the palette's contrast ratios and exit")
    a = ap.parse_args(argv)

    tokens = load_tokens(Path(a.tokens))
    if a.contrast:
        print("\n".join(contrast_table(tokens)))
        return 0
    if a.all:
        dirs = sorted(p for p in (ROOT / "devices").iterdir() if p.is_dir() and not p.name.startswith((".", "_")))
    else:
        if not a.devices:
            ap.error("name a DEVICE or use --all")
        dirs = []
        for d in a.devices:
            p = Path(d)
            if not p.is_dir():
                p = ROOT / "devices" / d
            if not p.is_dir():
                ap.error(f"no device folder {d}")
            dirs.append(p.resolve())

    results = []
    for d in dirs:
        for path, key, cfg in faces_of(d, tokens):
            try:
                results.append(check_face(path, tokens, key, cfg))
            except Exception as ex:  # a face that cannot be read is an error, not a crash
                results.append({"face": key, "findings": [{"level": "error", "rule": "read", "msg": str(ex), "boxes": []}]})
    results.append(check_kits(tokens, None if a.all or len(dirs) != 1 else dirs[0].name))
    results.append(check_palette(tokens))

    for r in results:
        report(r, a.quiet)
    errors = sum(1 for r in results for f in r["findings"] if f["level"] == "error")
    warnings = sum(1 for r in results for f in r["findings"] if f["level"] == "warning")
    if a.json:
        Path(a.json).parent.mkdir(parents=True, exist_ok=True)
        Path(a.json).write_text(json.dumps({"tokens_version": tokens.get("version"), "faces": results}, indent=1), encoding="utf8")
    print(f"check_face: {errors} error(s), {warnings} warning(s)")
    return 1 if errors or (a.strict and warnings) else 0


if __name__ == "__main__":
    sys.exit(main())
