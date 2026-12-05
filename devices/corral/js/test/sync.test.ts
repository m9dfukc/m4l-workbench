// The device runs the prototype's code: core, lattice, rates, scenes, the frame's types, util and kit, the face (sheet,
// grid) and the edit operations. These copies may differ from the prototype in their import paths and in one type name
// (CanvasRenderingContext2D -> Canvas2D, because Max's typings declare a class of that name); nothing else.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const at = (p: string) => readFileSync(new URL("../../../" + p, import.meta.url), "utf8");
const norm = (s: string) =>
	s
		.split("\n")
		.filter((l) => !/^(import|export) .* from "[^"]+";$/.test(l))
		.join("\n")
		.replace(/import\("[^"]+"\)/g, 'import("")')
		.replace(/CanvasRenderingContext2D/g, "Canvas2D");

const PAIRS: [string, string][] = [
	["hocket/proto/corral/core.ts", "corral/js/src/core_model.ts"],
	["hocket/proto/corral/lattice.ts", "corral/js/src/lattice_model.ts"],
	["hocket/proto/corral/rates.ts", "corral/js/src/rates_model.ts"],
	["hocket/proto/corral/scenes.ts", "corral/js/src/scenes_model.ts"],
	["hocket/proto/frame/types.ts", "corral/js/src/types_model.ts"],
	["hocket/proto/frame/util.ts", "corral/js/src/util_model.ts"],
	["hocket/proto/frame/kit.ts", "corral/js/src/kit_model.ts"],
	["hocket/proto/corral-face/grid.ts", "corral/js/src/grid_model.ts"],
	["hocket/proto/corral-face/sheet.ts", "corral/js/src/sheet_model.ts"],
];

test("the device's copies are the prototype's code", () => {
	for (const [proto, dev] of PAIRS) assert.equal(norm(at(dev)), norm(at(proto)), `${dev} differs from ${proto}`);
});

test("the edit operations are the prototype's", () => {
	const proto = at("hocket/proto/corral/face.ts");
	const block = proto.slice(proto.indexOf("const partOf = "), proto.indexOf("\nfunction hitAt(")).trimEnd();
	const dev = at("corral/js/src/ops_model.ts");
	assert.ok(dev.includes(block), "ops_model.ts is not the block of face.ts from `const partOf` to the end of setStep");
});
