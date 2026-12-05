#!/usr/bin/env node
// Build one concept into a single self-contained page.
//   node devices/hocket/proto/build.mjs <concept> [--no-check]
// Type-checks (tsc), warns about calls Max does not have, bundles with esbuild, writes <concept>/index.html.
import { spawnSync, execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const concept = process.argv[2];
if (!concept || concept.startsWith("-")) fail("usage: build.mjs <concept> [--no-check]", 2);
const dir = join(here, concept);
const frame = join(here, "frame");
for (const f of ["core.ts", "dsp.ts", "face.ts"]) if (!existsSync(join(dir, f))) fail(`missing ${relative(process.cwd(), join(dir, f))}`, 2);
function fail(m, code = 1) {
	console.error("build: " + m);
	process.exit(code);
}

// esbuild and tsc: from this checkout, else from the main checkout of the git worktree
const common = execFileSync("git", ["-C", here, "rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
const bases = [join(here, "../../.."), dirname(common)].filter((b) => existsSync(join(b, "node_modules", "esbuild")));
if (!bases.length) fail("esbuild not found: run pnpm install in the repo");
const { build } = createRequire(join(bases[0], "package.json"))("esbuild");
const tsc = join(bases[0], "node_modules", ".bin", "tsc");

if (!process.argv.includes("--no-check") && existsSync(tsc)) {
	const flags = ["--noEmit", "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler", "--allowImportingTsExtensions", "--erasableSyntaxOnly", "--verbatimModuleSyntax", "--skipLibCheck", "--ignoreConfig"];
	const run = (lib, files) => {
		const r = spawnSync(tsc, [...flags, "--lib", lib, ...files], { encoding: "utf8" });
		if (r.status !== 0) fail("type errors\n" + r.stdout + r.stderr);
	};
	// page, face and worklet with the DOM; core and dsp without it (they must run in Max v8 / gen~)
	run("es2023,dom,dom.iterable", [join(frame, "concept.d.ts"), join(frame, "page.ts"), ...["core.ts", "dsp.ts", "face.ts"].map((f) => join(dir, f))]);
	const pure = ["core.ts", "dsp.ts"].map((f) => join(dir, f));
	const banned = /\b(document|window|setTimeout|setInterval|requestAnimationFrame|performance|Date)\b|Math\.random/;
	for (const f of pure) {
		const src = strip(readFileSync(f, "utf8"));
		const m = src.match(banned);
		if (m) fail(`${relative(process.cwd(), f)}: "${m[0]}" does not exist in Max v8 or is not repeatable`);
	}
}

// warnings: canvas calls mgraphics lacks; allocation and FFT-like things in the dsp
const face = strip(readFileSync(join(dir, "face.ts"), "utf8"));
for (const [re, why] of [
	[/\.clip\s*\(/, "mgraphics has no clip"],
	[/\.filter\s*=|shadowBlur|shadowColor/, "mgraphics has no filter or shadow"],
	[/createConicGradient|createPattern/, "only simple linear or radial gradients"],
	[/globalCompositeOperation/, "mgraphics has no blend modes"],
	[/getImageData|putImageData/, "no per-pixel access in mgraphics; use runs of rects"],
	[/Math\.random|Date\.now|performance\.now/, "the face must be repeatable: use v.beat"],
]) if (re.test(face)) console.warn(`build: warning: face.ts: ${why} (${re.source})`);
const proc = strip(readFileSync(join(dir, "dsp.ts"), "utf8")).match(/\bprocess\s*\([\s\S]*?\n\t?\t?}/);
if (proc && /\bnew\b|=>|\.push\(|\.map\(|= \[|= {/.test(proc[0])) console.warn("build: warning: dsp.ts: process() seems to allocate (new, =>, push, [] or {})");
function strip(s) {
	return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

const plugin = { name: "concept", setup: (b) => b.onResolve({ filter: /^concept:/ }, (a) => ({ path: join(dir, a.path.slice(8) + ".ts") })) };
const bundle = async (entry, define = {}) => {
	const r = await build({ entryPoints: [join(frame, entry)], bundle: true, write: false, format: "iife", target: "es2022", minifySyntax: true, plugins: [plugin], define, charset: "utf8", logLevel: "error" }).catch(() => process.exit(1));
	return r.outputFiles[0].text;
};
const worklet = await bundle("worklet.ts");
const script = await bundle("page.ts", { __WORKLET__: JSON.stringify(worklet) });
const html = readFileSync(join(frame, "page.html"), "utf8")
	.replace("%TITLE%", () => `Hocket: ${concept}`)
	.replace("%SCRIPT%", () => script.replace(/<\/script/gi, "<\\/script"));
const out = join(dir, "index.html");
writeFileSync(out, html);
console.log(`build: ${relative(process.cwd(), out)} (${(html.length / 1024).toFixed(0)} KB)`);
