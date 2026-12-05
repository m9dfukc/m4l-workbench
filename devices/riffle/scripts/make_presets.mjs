// Writes the presets of Riffle from the prototype's scenes (docs/build-notes.md R18): presets/R/NN-name.json in the workbench's form
// (tools/m4l_presets.py; only values that differ from the shell's defaults) and presets/patterns.json, the patterns as the list of
// numbers the device stores. A preset of the workbench holds automatable parameters only, so the pattern lies beside it.
//   node devices/riffle/scripts/make_presets.mjs [--check]     --check: write nothing, exit 1 when a file differs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { core } from "../js/src/core_model.ts";
import { encodeState, IDS } from "../js/src/score_model.ts";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "presets");
const check = process.argv.includes("--check");
const LONG = { right: "Ring Right Hand", left: "Ring Left Hand" };
const files = { "presets.json": { faces: { R: { shell: "Riffle.amxd", release: "Riffle" } }, ui_state: [] } };
const patterns = {};
const title = (n) => n[0].toUpperCase() + n.slice(1);

[["start", null], ...Object.entries(core.scenes)].forEach(([name, sc], i) => {
	const values = {};
	for (const d of core.params) {
		const v = sc?.params?.[d.id];
		if (!IDS.includes(d.id) || v === undefined || v === d.def) continue;
		values[LONG[d.id] ?? d.name] = d.labels && !["one", "hands"].includes(d.id) ? d.labels[v] : d.id === "dyn" ? Math.round(v * 100) : v;
	}
	if (sc?.host.scaleName === "Chromatic") values.Octave = -1;
	const at = sc ? `${sc.host.scaleName}, about ${sc.host.bpm} bpm` : "Dorian, about 112 bpm";
	files[`R/${String(i + 1).padStart(2, "0")}-${name}.json`] = {
		name: title(name),
		info: `${sc?.note ?? "The pattern of a fresh device."} Made for ${at}; the Set decides both.`,
		values,
	};
	patterns[title(name)] = encodeState(sc?.state ?? core.init());
});
let bad = 0;
function put(rel, text) {
	const f = join(dir, rel);
	if (check) {
		if (!existsSync(f) || readFileSync(f, "utf8") !== text) {
			console.error(`make_presets: ${rel} differs`);
			bad = 1;
		}
		return;
	}
	mkdirSync(dirname(f), { recursive: true });
	writeFileSync(f, text);
}
for (const [f, v] of Object.entries(files)) put(f, JSON.stringify(v, null, 2) + "\n");
put("patterns.json", "{\n" + Object.entries(patterns).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n}\n");
if (!bad) console.log(`make_presets: ${check ? "unchanged" : "wrote"} ${Object.keys(patterns).length} presets`);
process.exit(bad);
