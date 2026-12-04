#!/usr/bin/env python3
"""Build the visual face style guide: build/style/style-guide.html (local, gitignored).

The page is docs/style/style-guide.md turned into HTML, with live figures where the guide has a
`<!-- figure: NAME -->` marker. Every face is drawn in the browser from its .amxd: panels and
labels as Live draws them, every painted control by the device's own jspainter bundle
(devices/<name>/<name>_paint_*.js) running against a canvas-backed mgraphics; displays (v8ui) are
placeholders. Grid lines, named lines, margins and the findings of tools/check_face.py lie on top.

Fonts: Ableton Sans Medium / Bold from the local Max install are embedded (base64) so the canvas
measures text as Max does; the page then stays local (the fonts are Ableton's, never publish it).
--no-font leaves them out (the page falls back to an installed font).

Usage (repo root):
  python3 tools/style_page.py [--out build/style/style-guide.html] [--no-font]
                              [--extra DEVICE_DIR ...]   e.g. a worktree's devices/riffle
"""

from __future__ import annotations

import argparse
import base64
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_face as cf  # noqa: E402

ROOT = cf.ROOT
GUIDE = ROOT / "docs" / "style" / "style-guide.md"
ASSETS = Path(__file__).resolve().parent / "style_page"
FONTS = Path("/Applications/Max.app/Contents/Resources/C74/fonts")
FONT_FILES = {"SG Ableton Sans Medium": "AbletonSans-Medium.otf", "SG Ableton Sans Bold": "AbletonSans-Bold.otf"}

# Box keys the page needs: everything but nested patchers and code.
DROP_KEYS = {"patcher", "code", "saved_attribute_attributes", "id", "numinlets", "numoutlets", "outlettype", "patching_rect"}


# ---- markdown (the subset the guide uses) -----------------------------------------------------------


def inline(s: str) -> str:
    out = []
    parts = re.split(r"(`[^`]+`)", s)
    for p in parts:
        if p.startswith("`") and p.endswith("`") and len(p) > 1:
            out.append(f"<code>{html.escape(p[1:-1])}</code>")
            continue
        t = html.escape(p, quote=False)
        t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
        t = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", t)
        t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', t)
        out.append(t)
    return "".join(out)


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def markdown(md: str) -> tuple[str, list[tuple[int, str, str]]]:
    lines = md.splitlines()
    out: list[str] = []
    toc: list[tuple[int, str, str]] = []
    i = 0
    para: list[str] = []

    def flush() -> None:
        if para:
            out.append(f"<p>{inline(' '.join(para))}</p>")
            para.clear()

    while i < len(lines):
        ln = lines[i]
        m = re.match(r"<!--\s*figure:\s*([\w-]+)\s*-->", ln.strip())
        if m:
            flush()
            out.append(f'<div class="figure" data-figure="{m.group(1)}"></div>')
            i += 1
            continue
        h = re.match(r"^(#{1,4})\s+(.*)$", ln)
        if h:
            flush()
            lvl = len(h.group(1))
            text = h.group(2).strip()
            sid = slug(text)
            toc.append((lvl, text, sid))
            out.append(f'<h{lvl} id="{sid}">{inline(text)}</h{lvl}>')
            i += 1
            continue
        if ln.startswith("|"):
            flush()
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append(lines[i])
                i += 1
            cells = [[c.strip() for c in r.strip().strip("|").split("|")] for r in rows]
            head, body = cells[0], [r for r in cells[2:]]
            t = ["<div class='tablewrap'><table><thead><tr>"] + [f"<th>{inline(c)}</th>" for c in head] + ["</tr></thead><tbody>"]
            for r in body:
                t.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
            t.append("</tbody></table></div>")
            out.append("".join(t))
            continue
        lm = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)$", ln)
        if lm:
            flush()
            ordered = lm.group(2)[0].isdigit()
            items: list[str] = []
            while i < len(lines):
                mm = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)$", lines[i])
                if mm and len(mm.group(1)) == 0:
                    items.append(mm.group(3))
                elif items and lines[i].startswith("   ") and lines[i].strip():
                    items[-1] += " " + lines[i].strip()
                else:
                    break
                i += 1
            tag = "ol" if ordered else "ul"
            out.append(f"<{tag}>" + "".join(f"<li>{inline(x)}</li>" for x in items) + f"</{tag}>")
            continue
        if not ln.strip():
            flush()
            i += 1
            continue
        para.append(ln.strip())
        i += 1
    flush()
    return "\n".join(out), toc


# ---- data -------------------------------------------------------------------------------------------


def face_data(path: Path, key: str, cfg: dict, tokens: dict, painters: dict) -> dict:
    res = cf.check_face(path, tokens, key, cfg)
    patcher = cf.load_patcher(path)
    boxes = cf.presentation_boxes(patcher)
    dev = path.parent.name
    for b in boxes:
        pf = b["painter"]
        if pf:
            pk = f"{dev}/{pf}"
            if pk not in painters:
                src = path.parent / pf
                painters[pk] = src.read_text(encoding="utf8") if src.exists() else None
    res["dev"] = dev
    res["boxes"] = [
        {
            "i": b["i"],
            "cls": b["cls"],
            "rect": b["rect"],
            "varname": b["varname"],
            "hidden": b["hidden"],
            "painter": b["painter"],
            "longname": b["longname"],
            "box": {k: v for k, v in b["box"].items() if k not in DROP_KEYS and not isinstance(v, dict)},
            "valueof": b["valueof"],
        }
        for b in boxes
    ]
    return res


def build(out: Path, embed_font: bool, extra: list[str]) -> Path:
    tokens = cf.load_tokens()
    painters: dict[str, str | None] = {}
    faces = []
    dirs = sorted(p for p in (ROOT / "devices").iterdir() if p.is_dir() and not p.name.startswith((".", "_")))
    for d in dirs + [Path(e).resolve() for e in extra]:
        for path, key, cfg in cf.faces_of(d, tokens):
            if d not in dirs:
                cfg = {**cfg, "title": cfg.get("title", path.stem), "branch": cfg.get("branch", "not on main")}
            faces.append(face_data(path, key, cfg, tokens, painters))
            if d not in dirs:
                faces[-1]["extra"] = str(d)
    kits = cf.check_kits(tokens, None)

    body, toc = markdown(GUIDE.read_text(encoding="utf8"))
    data = {"tokens": tokens, "faces": faces, "kits": kits, "painters": painters}

    fontcss = ""
    if embed_font:
        for fam, fn in FONT_FILES.items():
            p = FONTS / fn
            if p.exists():
                b64 = base64.b64encode(p.read_bytes()).decode("ascii")
                fontcss += f'@font-face{{font-family:"{fam}";src:url(data:font/otf;base64,{b64}) format("opentype");}}\n'

    toc_html = "".join(f'<a class="toc{lvl}" href="#{sid}">{inline(t)}</a>' for lvl, t, sid in toc if lvl in (2, 3))
    page = (ASSETS / "page.html").read_text(encoding="utf8")
    page = page.replace("/*FONTS*/", fontcss)
    page = page.replace("/*CSS*/", (ASSETS / "page.css").read_text(encoding="utf8"))
    page = page.replace("<!--TOC-->", toc_html)
    page = page.replace("<!--BODY-->", body)
    page = page.replace("/*DATA*/null", json.dumps(data, separators=(",", ":")).replace("</", "<\\/"))
    page = page.replace("/*JS*/", (ASSETS / "page.js").read_text(encoding="utf8"))
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page, encoding="utf8")
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Build the visual face style guide (HTML) from docs/style/.")
    ap.add_argument("--out", default=str(ROOT / "build" / "style" / "style-guide.html"), help="output HTML file")
    ap.add_argument("--no-font", action="store_true", help="do not embed Ableton Sans (for a page that leaves this machine)")
    ap.add_argument("--extra", nargs="*", default=[], help="further device folders to draw (e.g. from a worktree)")
    a = ap.parse_args(argv)
    p = build(Path(a.out), not a.no_font, a.extra)
    print(f"style_page: wrote {p} ({p.stat().st_size // 1024} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
