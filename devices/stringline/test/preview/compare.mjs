#!/usr/bin/env node
// Takes the device's face for all nine lines at the prototype's picture times and counts the pixels that differ from the
// prototype's pictures (build/hocket/stringline/face-*.png). Usage: node devices/stringline/test/preview/compare.mjs [THEME] [SCALE]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const theme = process.argv[2] ?? "light";
const scale = process.argv[3] ?? "2";
const keys = ["default", "express", "freight", "oneloop", "call", "shuttles", "sunday", "rush", "signal"];
const t = [9.42, 9.4, 9, 7.1, 6.2, 4.4, 20.3, 57.2, 21.4];
const bpm = [112, 124, 116, 120, 108, 126, 110, 122, 118];
const m = fileURLToPath(new URL("./make_preview.mjs", import.meta.url));
const pairs = [];
keys.forEach((k, i) => {
	const out = `${root}build/stringline/face-${k}-${theme}@${scale}x.png`;
	const js = `S.tempo(${bpm[i]}); S.click(30, 12); S.click(80, ${4 + 16 * (1 + i) + 8}); S.click(30, 12); S.face().onidleout(); S.play(0); S.go(${t[i]})`;
	const r = spawnSync("node", [m, "shot", out, theme, scale, js], { encoding: "utf8" });
	if (r.status) console.log(k, r.stdout, r.stderr);
	pairs.push(out, `${root}build/hocket/stringline/face-${k}-${theme}@${scale}x.png`);
});
const py = `
import sys
from PIL import Image, ImageChops
s = int(sys.argv[1]); a = sys.argv[2:]
for i in range(0, len(a), 2):
    try:
        x = Image.open(a[i]).convert("RGB"); y = Image.open(a[i+1]).convert("RGB")
    except FileNotFoundError as e:
        print("no picture of the prototype:", e.filename); continue
    if x.size != y.size: print(a[i].split("/")[-1], "size", x.size, y.size); continue
    d = ImageChops.difference(x, y).convert("L").point(lambda v: 255 if v > 24 else 0)
    n = lambda box: sum(1 for p in d.crop(tuple(q * s for q in box)).getdata() if p)
    print(a[i].split("/")[-1], "graph", n((60, 4, 600, 148)), "stations", n((0, 20, 60, 148)), "pads", n((0, 148, 600, 169)), "name cell (new)", n((0, 0, 60, 20)), "column", n((600, 0, 720, 169)))
`;
const r = spawnSync("uv", ["run", "--project", "tools", "python", "-c", py, scale, ...pairs], { cwd: root, encoding: "utf8", env: { ...process.env, UV_CACHE_DIR: ".uv-cache" } });
console.log(r.stdout, r.stderr);
