#!/usr/bin/env node
// Renders the face variants of Corral into build/hocket/corral-design/ (muted, headless; never clicks Play).
//   node devices/hocket/proto/corral-face/shots.mjs [A B C] [--only state] [--sheets]
// At most 4 Chromium processes at a time.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../../..");
const out = join(root, "build/hocket/corral-design");
mkdirSync(out, { recursive: true });
const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const variants = args.filter((a) => /^[ABC]$/.test(a));
const V = variants.length ? variants : ["A", "B", "C"];

const ui = (o) => `Object.assign(HK.view.ui, ${JSON.stringify(o)}); HK.view.redraw(); 1`;
/** name -> page query and script */
export const STATES = {
	play: { q: "scene=minor", note: "In turn, playing: four loops, loop 2 sounds" },
	stop: { q: "", e: "HK.scene('minor'); 1", note: "stopped: the first chord carries the frame" },
	menu: { q: "scene=minor", e: ui({ menu: true }), note: "the settings open" },
	together: { q: "scene=together", note: "Together: two loops at once" },
	hover: { q: "scene=minor", e: "HK.hover(160, 108)", note: "the pointer in the ruler's row: the window's line shows as a handle" },
	look: { q: "scene=minor&t=17.6", e: ui({ follow: false, off: 192 }), note: "Follow off: the window stays on loops 2 to 4 while loop 1 plays" },
	single: { q: "scene=fifth", note: "one loop of two bars: the lanes show it and how it starts again" },
	rates: { q: "scene=fifth", e: "HK.set('pHigh', HK.core.params.find(p => p.id === 'pHigh').labels.indexOf('1/16T')); HK.set('pMid', HK.core.params.find(p => p.id === 'pMid').labels.indexOf('1/8D')); HK.set('lLow', HK.core.params.find(p => p.id === 'lLow').labels.indexOf('1/16D')); HK.goto(2.3)", note: "High 1/16T, Mid 1/8D, Low 1/4 with Length 1/16D" },
	steps: { q: "scene=steps", note: "ratchets, accents, a note moved by hand, swing" },
	held: { q: "scene=held", note: "a loop held by hand (orange)" },
	empty: { q: "", e: "HK.view.edit(s => { s.parts = []; s.hold = -1; }); 1", note: "no loop yet" },
	// 2026-12-05 (U27, U28, U31): the start's preview under the pointer, a twin's band at the edge, One Voice on
	start: { q: "scene=minor", e: "const t = HK.view.c.parts[1].ring[3], c = t.up ? [[t.a,t.b],[t.a+1,t.b],[t.a,t.b+1]] : [[t.a+1,t.b],[t.a,t.b+1],[t.a+1,t.b+1]], L = HK.face.layout.lat, p = c.map(([a,b]) => [L.ox + 24*a + 12*b, 52.5 - 20*b]); HK.hover((p[0][0]+p[1][0]+p[2][0])/3, (p[0][1]+p[1][1]+p[2][1])/3)", note: "the pointer on a chord of loop 2: where a click would start its round" },
	twin: { q: "scene=fifth", e: "HK.hover(HK.face.layout.lat.ox - 8*24 + 24, 12.5)", note: "the pointer on a top-row note: the loop lands on its twin two rows lower" },
	one: { q: "scene=minor", e: "HK.set('one', 1); 1", note: "One Voice on" },
};
/** the face's width per variant (A: 716 since U29) */
const WIDTH = { A: 716, B: 720, C: 720 };

const jobs = [];
for (const v of V)
	for (const [name, st] of Object.entries(STATES)) {
		if (only && only !== name) continue;
		for (const theme of ["light", "dark"]) for (const scale of [1, 2]) jobs.push({ v, file: `${v}-${name}-${theme}@${scale}x.png`, q: st.q, e: st.e, theme, scale });
	}
/** the two bodies of the Form cells (variant A): loop 1 plays, loop 3 is muted, loop 2 is on show */
const FORM_E = "HK.view.edit(s => { s.parts[2].mute = true; }); " + ui({ follow: false, off: 192 });
if ((!only || only === "form") && V.includes("A"))
	for (const f of ["paper", "outline"]) for (const theme of ["light", "dark"]) for (const scale of [1, 2]) jobs.push({ v: "A", file: `form-${f}-${theme}@${scale}x.png`, q: `scene=minor&t=17.6&form=${f}`, e: FORM_E, theme, scale });

const shoot = (html, png, w, h, scale, theme, q, e) =>
	new Promise((res) => {
		const a = [join(root, "devices/hocket/proto/shoot.mjs"), html, png, "--w", String(w), "--h", String(h), "--scale", String(scale), "--theme", theme, "--query", q];
		if (e) a.push("--eval", e);
		const p = spawn(process.execPath, a, { stdio: ["ignore", "ignore", "pipe"] });
		let err = "";
		p.stderr.on("data", (d) => (err += d));
		p.on("close", (code) => {
			if (code) console.error(`FAILED ${png}\n${err}`);
			res(code);
		});
	});
async function pool(list, n, fn) {
	let i = 0;
	let bad = 0;
	await Promise.all(Array.from({ length: n }, async () => {
		while (i < list.length) bad += (await fn(list[i++])) ? 1 : 0;
	}));
	return bad;
}
let bad = 0;
if (!args.includes("--sheets"))
	bad = await pool(jobs, 4, (j) => shoot(join(root, `devices/hocket/proto/corral-v${j.v}/index.html`), join(out, j.file), WIDTH[j.v], 169, j.scale, j.theme, ["face=1", "font=live", j.q].filter(Boolean).join("&"), j.e));
console.log(`shots: ${jobs.length} pictures, ${bad} failed -> ${out}`);

// sheets: one page per variant and theme with every state, and one for the lane options
const page = (title, rows, dark) => `<!doctype html><meta charset="utf8"><style>body{margin:0;padding:12px 12px 4px;background:${dark ? "#222" : "#d8d8d8"};font:11px -apple-system,Helvetica,sans-serif;color:${dark ? "#bbb" : "#333"}}
h1{font-size:12px;margin:0 0 8px}div{margin:0 0 10px}img{display:block;image-rendering:pixelated}p{margin:0 0 3px}</style><h1>${title}</h1>` +
	rows.map(([cap, f, s, w = 720]) => `<div><p>${cap}</p><img src="${pathToFileURL(join(out, f)).href}" width="${w * s}" height="${169 * s}"></div>`).join("");
const sheets = [];
for (const v of V)
	for (const theme of ["light", "dark"]) {
		const rows = Object.entries(STATES).map(([n, st]) => [`${n}: ${st.note}`, `${v}-${n}-${theme}@1x.png`, 1, WIDTH[v]]);
		sheets.push({ file: `sheet-${v}-${theme}@1x`, html: page(`Corral, face variant ${v}, ${theme}, 1x`, rows, theme === "dark"), h: 32 + rows.length * (169 + 24), w: 744 });
	}
for (const s of sheets) writeFileSync(join(out, s.file + ".html"), s.html);
bad += await pool(sheets, 4, (s) => shoot(join(out, s.file + ".html"), join(out, s.file + ".png"), s.w, s.h, 1, "light", "", ""));
console.log(`sheets: ${sheets.length}`);
process.exit(bad ? 1 : 0);
