// Counts how often something goes wrong, in this build or in another folder with the device files:
//   RIFFLE_DIR=/path/to/older/files/ node devices/riffle/js/test/measure.ts
import { ENDINGS, hanging, reopened, second } from "./cases.ts";

for (const mode of ["pass", "moment", "none"] as const)
	for (const e of ENDINGS) {
		const r = hanging(e, mode);
		console.log(`hanging, ${mode.padEnd(6)} ${e.name.padEnd(16)} main ${e.main ? r.main : "-"} ports ${e.ports ? r.ports : "-"} of ${r.tried}`);
	}
const SEEDS = 60;
const re = Array.from({ length: SEEDS }, (_, i) => reopened(i + 1));
const why = (a: (string | null)[]) => JSON.stringify(a.reduce((m: Record<string, number>, q) => (q ? { ...m, [q]: (m[q] ?? 0) + 1 } : m), {}));
console.log(`Set opened again: wrong ${re.filter((q) => q.wrong).length} of ${SEEDS} ${why(re.map((q) => q.wrong))}, the first to load leads ${re.filter((q) => q.firstLeads).length}, the original leads ${re.filter((q) => q.originalLeads).length}`);
const se = Array.from({ length: SEEDS }, (_, i) => second(i + 1));
console.log(`second Riffle: wrong ${se.filter((q) => q.wrong).length} of ${SEEDS} ${why(se.map((q) => q.wrong))}, the first one leads ${se.filter((q) => q.leads).length}`);
const pl = Array.from({ length: SEEDS }, (_, i) => second(i + 1, true));
console.log(`second Riffle while playing: a gap or wrong notes ${pl.filter((q) => q.gap).length} of ${SEEDS}, wrong afterwards ${pl.filter((q) => q.wrong).length}`);
