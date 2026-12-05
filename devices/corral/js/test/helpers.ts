// Shared by the tests: every scene of the prototype as the device would compile it.
import { core, type Compiled, type State } from "../src/core_model.ts";
import type { Host } from "../src/types_model.ts";
import { SCALES } from "../src/util_model.ts";

export interface Case {
	name: string;
	state: State;
	p: Record<string, number>;
	host: Host;
}
/** the default and every scene, with the prototype's parameters and host (its scale by name) */
export function cases(): Case[] {
	const out: Case[] = [];
	const base = (): Record<string, number> => Object.fromEntries(core.params.map((d) => [d.id, d.def]));
	const host = (h: Partial<Host> = {}): Host => {
		const name = h.scaleName ?? core.host?.scaleName ?? "Minor";
		return { bpm: h.bpm ?? 100, root: h.root ?? core.host?.root ?? 2, scaleName: name, scale: h.scale ?? SCALES[name] ?? SCALES.Minor, held: h.held ?? [] };
	};
	out.push({ name: "default", state: core.init(), p: base(), host: host() });
	for (const [name, sc] of Object.entries(core.scenes ?? {})) {
		out.push({ name, state: structuredClone(sc.state ?? core.init()), p: { ...base(), ...(sc.params ?? {}) }, host: host({ ...core.host, ...(sc.host ?? {}) }) });
	}
	return out;
}
export const compile = (c: Case): Compiled => core.compile(c.state, { p: c.p, host: c.host });
