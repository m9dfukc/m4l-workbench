// the preset files are the prototype's scenes
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { core } from "../src/core_model.ts";
import { decodeState } from "../src/score_model.ts";
import { sceneSong } from "./helpers.ts";

const dir = new URL("../../presets/", import.meta.url);
test("every preset holds the values and the pattern of its scene", () => {
	const files = readdirSync(new URL("R/", dir)).sort();
	const patterns = JSON.parse(readFileSync(new URL("patterns.json", dir), "utf8"));
	const names = ["start", ...Object.keys(core.scenes)];
	assert.deepEqual(files, names.map((n, i) => `${String(i + 1).padStart(2, "0")}-${n}.json`));
	files.forEach((f, i) => {
		const pre = JSON.parse(readFileSync(new URL("R/" + f, dir), "utf8"));
		const g = sceneSong(names[i]).g;
		// syn names the prototype's stand-in synths; in the device the track does that
		assert.deepEqual({ ...decodeState(patterns[pre.name])!, syn: 0 }, { ...g.s, syn: 0 }, f);
		for (const d of core.params) {
			if (["padR", "padL", "out"].includes(d.id)) continue;
			const long = d.id === "right" ? "Ring Right Hand" : d.id === "left" ? "Ring Left Hand" : d.name;
			const v = pre.values[long] ?? (d.id === "dyn" ? d.def * 100 : d.labels && !["one", "hands"].includes(d.id) ? d.labels[d.def] : d.def);
			const got = typeof v === "string" ? d.labels!.indexOf(v) : d.id === "dyn" ? v / 100 : v;
			assert.equal(got, g.p[d.id], `${f} ${long}`);
		}
	});
});
