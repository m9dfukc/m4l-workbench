// test_js_kernel.mjs: runs the automaton kernel of ad_probe.js (caRun / caStep / caClasses) in Node, with
// Max's globals stubbed, and prints the colour classes of the requested generations as JSON:
//   {"<gen>": "<25600 digits>", ...}
// probe_model.py --self-test compares them with the Python model (round 3b fixA2).
//
//   node devices/automata/test/display/test_js_kernel.mjs ROWS COLS DIR SURV GEN [GEN ...]
//   (ROWS, COLS: comma-separated line positions)
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "ad_probe.js"), "utf8");
const ctx = {
	post: () => {},
	outlet: () => {},
	Buffer: class {},
	Task: class {},
	max: { version: "node" },
};
vm.createContext(ctx);
vm.runInContext(src, ctx);

const [rowsArg, colsArg, dirArg, survArg, ...genArgs] = process.argv.slice(2);
const rows = rowsArg.split(",").map(Number);
const cols = colsArg.split(",").map(Number);
const gens = genArgs.map(Number);
const out = {};
const last = Math.max(...gens);
ctx.caRun(rows, cols, Number(dirArg), Number(survArg), 0, last + 1, (g, cls) => {
	if (gens.includes(g)) out[g] = cls.join("");
});
process.stdout.write(JSON.stringify(out));
