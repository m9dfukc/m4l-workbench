// Cases that are tried many times: switching off at every moment, two Riffles with one letter. The tests use them, and measure.ts counts
// with them in an older build.
import { encodeState, type Song } from "../src/score_model.ts";
import { sceneSong } from "./helpers.ts";
import { Device, World, type Played } from "./maxsim.ts";

export const MAIN = "riffle.amxd";
export const PORT = "riffle-port.amxd";
export const IDS: Record<string, string> = { voices: "Synths", grid: "Grid", rot: "Players", right: "Ring Right Hand", left: "Ring Left Hand", one: "One Voice", dyn: "Accents", hands: "By Hand", line: "Line" };
export const valuesOf = (g: Song): Record<string, number> => Object.fromEntries(Object.entries(IDS).map(([id, long]) => [long, id === "dyn" ? g.p.dyn * 100 : g.p[id]]));
export const stored = (g: Song) => new Map<string, any>([["rfstate", { state: encodeState(g.s) }]]);
export const leads = (d: Device): boolean => d.nodes.find((n) => /^gate 1 [01]$/.test(n.box.text ?? ""))!.state.o > 0;

export interface SetupOpt {
	ports?: number;
	main?: Record<string, number>;
	portFirst?: boolean;
	seed?: number;
	prepare?: (w: World) => void;
}
export function setup(g: Song, o: SetupOpt = {}) {
	const w = new World(o.seed ?? 1);
	w.root = g.root;
	w.scale = g.scale;
	o.prepare?.(w);
	const dicts = stored(g);
	const ports: Device[] = [];
	const addPorts = () => {
		for (let v = 1; v <= (o.ports ?? 8); v++) {
			const p = new Device(w, PORT, "port" + v);
			p.load({ Voice: v });
			ports.push(p);
		}
	};
	if (o.portFirst) addPorts();
	const d = new Device(w, MAIN, "main", dicts);
	d.load({ ...valuesOf(g), ...o.main });
	if (!o.portFirst) addPorts();
	w.wait(3000);
	return { w, d, ports, dicts };
}
/** notes that sound at the end, per device */
export function sounding(log: Played[], from = 0): Map<string, Set<number>> {
	const m = new Map<string, Set<number>>();
	for (const e of log.slice(from)) {
		if (e.kind !== "on" && e.kind !== "off") continue;
		if (!m.has(e.dev)) m.set(e.dev, new Set());
		if (e.kind === "on") m.get(e.dev)!.add(e.a);
		else m.get(e.dev)!.delete(e.a);
	}
	return m;
}

// ---- something ends the notes, at every moment of a bar
export interface Ending {
	name: string;
	end: (w: World, d: Device, p: Device[]) => void;
	undo: (w: World, d: Device, p: Device[]) => void;
	main: boolean; // the main device's track must be silent afterwards
	ports: boolean; // the ports must be
}
export const ENDINGS: Ending[] = [
	{ name: "main device off", end: (_w, d) => d.enable(0), undo: (_w, d) => d.enable(1), main: true, ports: true },
	{ name: "Out = Track", end: (_w, d) => d.set("Out", 1), undo: (_w, d) => d.set("Out", 2), main: false, ports: true },
	{ name: "Out = Ports", end: (_w, d) => d.set("Out", 0), undo: (_w, d) => d.set("Out", 2), main: true, ports: false },
	{ name: "ports off", end: (_w, _d, p) => p.forEach((q) => q.enable(0)), undo: (_w, _d, p) => p.forEach((q) => q.enable(1)), main: false, ports: true },
	{ name: "transport stops", end: (w) => w.halt(), undo: () => {}, main: true, ports: true },
];
/** how many moments leave a note that hangs on the main device's track, and on a port's track */
export function hanging(e: Ending, offMidi: World["offMidi"], moments = 192): { tried: number; main: number; ports: number } {
	const { w, d, ports } = setup(sceneSong("strums").g, { ports: 4 });
	w.offMidi = offMidi;
	const res = { tried: 0, main: 0, ports: 0 };
	for (let m = 0; m < moments; m++)
		for (const between of [false, true]) {
			w.start(1920 + m * 10 - 300);
			w.run(300);
			if (!between) e.end(w, d, ports);
			// the next pulse comes before the slow queue runs; then half a bar more
			w.step(between ? () => e.end(w, d, ports) : undefined);
			for (let i = 0; i < 100; i++) w.step();
			// what sounds now, long after, and nothing new was allowed to start
			const after = sounding(w.log);
			res.tried++;
			if (e.main && after.get("main")?.size) res.main++;
			if (e.ports && ports.some((p) => after.get(p.name)?.size)) res.ports++;
			if (w.playing) w.stop();
			e.undo(w, d, ports);
			w.runLow();
			w.wait(200);
			w.log.length = 0;
			for (const q of [d, ...ports]) for (const n of q.nodes) if (n.box.text === "flush") n.state.held = [];
		}
	return res;
}

// ---- two Riffles with one letter
const ons = (w: World, dev: (n: string) => boolean) => w.log.filter((e) => e.kind === "on" && dev(e.dev)).map((e) => `${e.tick} ${e.a} ${e.b}`).sort().join("|");
/** null = the ports play what their leader plays; otherwise what is wrong */
export function listen(w: World, leader: Device): string | null {
	w.log.length = 0;
	w.start(0);
	w.run(1920 * 2);
	w.stop();
	const want = ons(w, (n) => n === leader.name);
	const got = ons(w, (n) => n.startsWith("port"));
	if (!got) return "the ports are silent";
	return got === want ? null : "the ports play another pattern than their leader";
}
/** a Set with two Riffles and five ports is opened; every device in any order */
export function reopened(seed: number): { wrong: string | null; firstLeads: boolean; originalLeads: boolean } {
	const w = new World(seed);
	const songs = [sceneSong("default").g, sceneSong("trio").g];
	const mains: Device[] = [];
	const order: Device[] = [];
	const make = w.shuffle([0, 1, 2, 3, 4, 5, 6]);
	for (const i of make) {
		if (i < 2) {
			const d = new Device(w, MAIN, "main" + (i + 1), stored(songs[i]));
			mains[i] = d;
			order.push(d);
			d.load(valuesOf(songs[i]), Math.floor(w.random() * 150));
		} else new Device(w, PORT, "port" + (i - 1)).load({ Voice: i - 1 }, Math.floor(w.random() * 150));
	}
	w.wait(20000);
	const l = mains.filter(leads);
	return { wrong: l.length !== 1 ? `${l.length} leaders` : listen(w, l[0]), firstLeads: l[0] === order[0], originalLeads: l[0] === mains[0] };
}
/** a second Riffle comes to one that plays */
export function second(seed: number, playing = false): { wrong: string | null; gap: boolean; leads: boolean } {
	const g = sceneSong("trio").g;
	const { w, d } = setup(g, { ports: 5, seed });
	w.wait(Math.floor(w.random() * 4000));
	if (playing) {
		w.start(0);
		w.run(1920 - 10);
	}
	const bad: string[] = [];
	const heard = w.log.length;
	const d2 = new Device(w, MAIN, "main2");
	d2.load({}, 0);
	if (playing) {
		w.run(1920 * 4);
		const a = w.log.slice(heard).filter((e) => e.dev.startsWith("port") && e.kind !== "cc").map((e) => `${e.tick} ${e.kind} ${e.a}`).sort();
		const b = w.log.slice(heard).filter((e) => e.dev === "main" && e.kind !== "cc").map((e) => `${e.tick} ${e.kind} ${e.a}`).sort();
		if (a.join() !== b.join()) bad.push("gap");
		w.stop();
	}
	w.wait(20000);
	return { wrong: listen(w, d), gap: bad.length > 0, leads: leads(d) && !leads(d2) };
}
