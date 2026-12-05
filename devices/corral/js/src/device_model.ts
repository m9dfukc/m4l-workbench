// device_model: Corral's Live parameters and its stored pattern (docs/build-notes.md B5, B6). Pure, no Max globals.
// The one list of parameters: the shell generator reads it through scripts/params.ts, the scripts map Live's values to the
// core's (core_model.ts params) with toCore / fromCore. Long Names are Live's identity: never rename one, never reorder an
// enum, once a version is out.
import { core, LENGTHS, migrateState, RATES, type Part, type State, type Step } from "./core_model.ts";

export type Kind = "enum" | "int" | "float" | "onoff";
/** face: drawn by the face, a see-through live.* box on top; sheet: the same, shown only while the settings are open;
 * stored: stored only, not automatable, set by the face's settings (no box on the face) */
export type Where = "face" | "sheet" | "stored";
export interface DevParam {
	id: string;
	long: string;
	short: string;
	kind: Kind;
	labels?: string[];
	lo?: number;
	hi?: number;
	/** the initial value, in Live's units */
	init: number;
	unit?: "%";
	where: Where;
	info: string;
}

const def = (id: string) => {
	const d = core.params.find((q) => q.id === id);
	if (!d) throw new Error("no core parameter " + id);
	return d;
};
const VOICE = ["Low", "Mid", "High"];
const VOICE_LONG = ["low", "middle", "high"];

/** Speed in Live's own displays (automation, Push): ASCII and the × the font has; the face draws the core's labels */
export const SPEED_LIVE = ["×1/4", "×1/2", "×1", "×1.5", "×2", "×4"];
export const SWING_LIVE = ["50 %", "54 %", "58 %", "63 %", "67 %", "71 %", "75 %"];
export const HOLD_LIVE = ["Off", "1", "2", "3", "4"];

export const PARAMS: DevParam[] = [
	{ id: "play", long: "Play", short: "Play", kind: "enum", labels: ["In turn", "Together"], init: 0, where: "face", info: def("play").info },
	{ id: "one", long: "One Voice", short: "One Voice", kind: "onoff", init: 0, where: "face", info: def("one").info },
	{ id: "hold", long: "Hold", short: "Hold", kind: "enum", labels: HOLD_LIVE, init: 0, where: "face",
		info: "Holds one loop: only it plays, the others wait. A click holds the loop on show, a second click lets it go; 1 to 4 hold that loop." },
	{ id: "speed", long: "Speed", short: "Speed", kind: "enum", labels: SPEED_LIVE, init: 2, where: "face", info: def("speed").info },
	...[0, 1, 2].flatMap((v): DevParam[] => [
		{ id: ["vLow", "vMid", "vHigh"][v], long: `${VOICE[v]} Voice`, short: VOICE[v], kind: "onoff", init: 1, where: "face", info: def(["vLow", "vMid", "vHigh"][v]).info },
		{ id: ["oLow", "oMid", "oHigh"][v], long: `${VOICE[v]} Octave`, short: `${VOICE[v]} Oct`, kind: "int", lo: -2, hi: 2, init: 0, where: "face",
			info: `Moves the ${VOICE_LONG[v]} voice by whole octaves. The column shows the note it plays now.` },
		{ id: ["pLow", "pMid", "pHigh"][v], long: `${VOICE[v]} Rate`, short: "Rate", kind: "enum", labels: RATES, init: def(["pLow", "pMid", "pHigh"][v]).def, where: "face",
			info: def(["pLow", "pMid", "pHigh"][v]).info },
		{ id: ["lLow", "lMid", "lHigh"][v], long: `${VOICE[v]} Length`, short: "Length", kind: "enum", labels: LENGTHS, init: def(["lLow", "lMid", "lHigh"][v]).def, where: "face",
			info: def(["lLow", "lMid", "lHigh"][v]).info },
	]),
	{ id: "swing", long: "Swing", short: "Swing", kind: "enum", labels: SWING_LIVE, init: 0, where: "sheet", info: def("swing").info },
	{ id: "turn", long: "Turn", short: "Turn", kind: "enum", labels: ["Left", "Right"], init: 0, where: "sheet", info: def("turn").info },
	{ id: "notes", long: "Notes", short: "Notes", kind: "enum", labels: ["Scale", "Chromatic"], init: 0, where: "stored", info: def("notes").info },
	{ id: "lap", long: "Round", short: "Round", kind: "enum", labels: ["Bar", "Beat", "Free"], init: 0, where: "stored", info: def("lap").info },
	{ id: "keys", long: "Keys", short: "Keys", kind: "enum", labels: ["Fence", "Move", "Step"], init: 0, where: "stored",
		info: "What held MIDI keys do; they never pass through. Fence: the held notes are fenced. Move: the lowest key moves the loops onto it. Step: each key plays the next chord. Not built yet: keys do nothing so far. In the settings." },
	{ id: "out", long: "Out", short: "Out", kind: "enum", labels: ["Ports", "Track", "Both"], init: 2, where: "stored",
		info: "Ports: each voice goes to the Port on a synth's track (Low = voice 1, Mid = 2, High = 3, of every loop); the Port is not built yet, so Ports is silent. Track: all notes go on through this track. Both: both. In the settings." },
	{ id: "group", long: "Group", short: "Group", kind: "enum", labels: ["A", "B", "C", "D", "E", "F", "G", "H"], init: 0, where: "stored", info: def("group").info },
	{ id: "accent", long: "Accent", short: "Accent", kind: "float", lo: 0, hi: 100, init: 50, unit: "%", where: "stored", info: def("accent").info },
];
export const IDS = PARAMS.map((d) => d.id);
export const byId = (id: string): DevParam | undefined => PARAMS.find((d) => d.id === id);

/** Live's value -> the core's parameter value (core_model.ts params). Hold is not a core parameter: see holdOf. */
export function toCore(id: string, v: number): number {
	if (id === "oLow" || id === "oMid" || id === "oHigh") return Math.round(v) + 2;
	if (id === "accent") return Math.max(0, Math.min(1, v / 100));
	return v;
}
/** the core's value -> Live's (what the face sets through a box) */
export function fromCore(id: string, v: number): number {
	if (id === "oLow" || id === "oMid" || id === "oHigh") return Math.round(v) - 2;
	if (id === "accent") return v * 100;
	return v;
}
/** the core's default parameters, as a fresh device has them */
export function coreDefaults(): Record<string, number> {
	const p: Record<string, number> = {};
	for (const d of core.params) p[d.id] = d.def;
	for (const d of PARAMS) if (d.id !== "hold") p[d.id] = toCore(d.id, d.init);
	return p;
}
/** Hold's value (Off, 1 .. 4) -> the core's state.hold (-1 = none, else a part index). A hold on a loop that is not there is
 * no hold (nothing is written back, so Live's undo and automation stay the user's). */
export const holdOf = (v: number, parts: number) => {
	const h = Math.round(v) - 1;
	return h >= 0 && h < parts ? h : -1;
};

// ---- the stored pattern: one dict entry "state", a JSON text with a format number
export const FORMAT = 1;
const int = (x: unknown) => typeof x === "number" && Number.isInteger(x);
const vx = (x: unknown): x is [number, number] => Array.isArray(x) && x.length === 2 && int(x[0]) && int(x[1]);

export function encodeState(s: State): string {
	return JSON.stringify({ v: FORMAT, parts: s.parts });
}
/** null for anything that is not a pattern of this device (a broken store is ignored, the device keeps what it has) */
export function decodeState(text: string): State | null {
	let o: any;
	try {
		o = JSON.parse(String(text));
	} catch {
		return null;
	}
	if (!o || typeof o !== "object" || !int(o.v) || o.v < 1 || o.v > FORMAT || !Array.isArray(o.parts) || o.parts.length > 4) return null;
	const parts: Part[] = [];
	for (const q of o.parts) {
		if (!q || !Array.isArray(q.hubs) || !q.hubs.every(vx)) return null;
		const st = q.start;
		if (st !== null && st !== undefined && !(int(st.a) && int(st.b) && typeof st.up === "boolean")) return null;
		const p: Part = { hubs: q.hubs.map((h: number[]) => [h[0], h[1]]), start: st ? { a: st.a, b: st.b, up: st.up } : null };
		if (q.o !== undefined) {
			if (!vx(q.o)) return null;
			p.o = [q.o[0], q.o[1]];
		}
		if (q.steps !== undefined) {
			if (typeof q.steps !== "object" || q.steps === null) return null;
			const steps: Record<string, Step> = {};
			for (const [k, v] of Object.entries(q.steps as Record<string, any>)) {
				if (!v || typeof v !== "object") return null;
				const one: Step = {};
				for (const f of ["r", "a", "l", "n", "d"] as const) if (v[f] !== undefined) {
					if (typeof v[f] !== "number" || !Number.isFinite(v[f])) return null;
					one[f] = v[f];
				}
				steps[k] = one;
			}
			p.steps = steps;
		}
		if (q.mute) p.mute = true;
		parts.push(p);
	}
	return migrateState({ parts, hold: -1 });
}
