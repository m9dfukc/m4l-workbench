#!/usr/bin/env node
// Builds the preview page (preview.ts) and takes pictures of it with the prototype's headless browser tool.
// Usage: node devices/stringline/test/preview/make_preview.mjs build            (page -> build/stringline/preview.html)
//        node devices/stringline/test/preview/make_preview.mjs shot OUT THEME SCALE "javascript on S"
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const page = root + "build/stringline/preview.html";
const [cmd, out, theme, scale, js] = process.argv.slice(2);
if (cmd === "build") {
	const text = (f) => JSON.stringify(readFileSync(root + "devices/stringline/" + f, "utf8"));
	const r = await build({
		entryPoints: [here + "preview.ts"], bundle: true, write: false, format: "iife", target: "es2022",
		define: { __GENEXPR__: text("gen/stringline.genexpr"), __FACE__: text("stringline_face.js"), __ROW__: text("stringline_paint_row.js") },
	});
	mkdirSync(root + "build/stringline", { recursive: true });
	writeFileSync(page, `<!doctype html><meta charset="utf-8"><title>Stringline preview</title><body><script>${r.outputFiles[0].text.replace(/<\/script/g, "<\\/script")}</script>`);
	console.log("wrote " + page);
} else if (cmd === "shot") {
	const r = spawnSync("node", [root + "devices/hocket/proto/shoot.mjs", page, out, "--w", "720", "--h", "169", "--scale", scale, "--theme", theme, "--wait", "50", "--eval", `window.ready.then(() => { ${js}; S.draw(); S.ok(); })`], { encoding: "utf8" });
	process.stdout.write(r.stderr);
	process.exit(r.status ?? 1);
} else {
	console.log("usage: make_preview.mjs build | shot OUT THEME SCALE JS");
	process.exit(2);
}
