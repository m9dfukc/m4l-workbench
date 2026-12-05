// A small interpreter for Corral's .amxd (copied from devices/riffle/js/test/maxsim.ts, with uzi, thispatcher, ubutton and
// messages with commas added): it runs the real boxes and cords (and the real v8 bundles in node:vm) without Max.
// It knows only the objects that these devices use, after their reference pages. Cords of one outlet go right to left, as in Max.
// It is meant to be at least as unkind as Max: every live.* box sends its value before live.thisdevice, in a shuffled order; the slow
// queue waits until after the next clock pulse; LiveAPI can fail and can report changes; a device that is off or deleted plays nothing.
// What it cannot show: Live's own behaviour (transport, load, undo, delete, threads). Those points are open checks in TODO.md.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { rng } from "../src/util_model.ts";

/** another folder with the device files (measure.ts compares an older build) */
const FOLDER = process.env.CORRAL_DIR ?? fileURLToPath(new URL("../../", import.meta.url));

export interface Msg {
	s: string; // int float bang list or a word
	a: (number | string)[];
}
const I = (v: number): Msg => ({ s: "int", a: [Math.trunc(v)] });
const F = (v: number): Msg => ({ s: "float", a: [v] });
const B: Msg = { s: "bang", a: [] };
const isNum = (v: unknown): v is number => typeof v === "number";
/** atoms -> message, as a message box or a script's outlet makes it */
export function msgOf(a: (number | string)[]): Msg {
	if (!a.length) return B;
	if (isNum(a[0])) return a.length > 1 ? { s: "list", a } : Number.isInteger(a[0]) ? I(a[0]) : F(a[0]);
	return { s: String(a[0]), a: a.slice(1) };
}
export const atoms = (m: Msg): (number | string)[] => (m.s === "int" || m.s === "float" || m.s === "list" ? m.a : [m.s, ...m.a]);
const num = (m: Msg) => Number(m.a[0] ?? 0);
const parseAtom = (t: string): number | string => (/^-?\d+(\.\d*)?$/.test(t) ? Number(t) : t);

interface Box {
	id: string;
	maxclass: string;
	text?: string;
	patcher?: any;
	varname?: string;
	filename?: string;
	patching_rect: number[];
	numinlets: number;
	numoutlets: number;
	index?: number;
	saved_attribute_attributes?: any;
	mode?: number;
}
type Cord = { node: Node; inlet: number; x: number; y: number };
export class Node {
	box: Box;
	dev: Device;
	outs: Cord[][] = [];
	handle: (inlet: number, m: Msg) => void = () => {};
	state: any = {};
	constructor(box: Box, dev: Device) {
		this.box = box;
		this.dev = dev;
		for (let i = 0; i < box.numoutlets; i++) this.outs.push([]);
	}
	out(o: number, m: Msg): void {
		if (o >= this.outs.length) throw new Error(`${this.box.text}: no outlet ${o}`);
		if (++this.dev.world.depth > 400) throw new Error("stack overflow at " + this.box.text);
		for (const c of this.outs[o]) c.node.handle(c.inlet, m);
		this.dev.world.depth--;
	}
}

export interface Played {
	tick: number;
	dev: string;
	kind: "on" | "off" | "cc" | "midi";
	a: number;
	b: number;
}
/** Live: transport, the buses, the two queues */
export class World {
	tick = 0;
	/** like tick, but never jumps back: the time stamp of the log */
	abs = 0;
	private count = 0;
	playing = 0;
	ms = 0;
	depth = 0;
	log: Played[] = [];
	devices: Device[] = [];
	buses = new Map<string, Node[]>();
	low: (() => void)[] = [];
	soon: (() => void)[] = [];
	timers: { at: number; every: number; run: () => void; dev?: Device }[] = [];
	root = 2;
	scale: number[] | null = [0, 2, 3, 5, 7, 9, 10];
	/** Live's Scale Mode (1 on, 0 off); null = Live does not report it */
	mode: number | null = null;
	/** what LiveAPI does: "ok", "null" (the scale gives nothing), "throw" (every call fails) */
	api: "ok" | "null" | "throw" = "ok";
	watchers: { dev: Device; property: string; call: (a: any[]) => void }[] = [];
	/** can a device that is switched off or deleted still play? "none" = not even what it sends at that moment, "moment" = that only, "pass" = yes */
	offMidi: "none" | "moment" | "pass" = "none";
	/** what live.thisdevice tells about a device that is off: at load by itself, after getstate from the middle or from the right outlet */
	tells: "load" | "middle" | "right" = "middle";
	random: () => number;
	constructor(seed = 1) {
		this.random = rng(seed);
	}
	shuffle<T>(a: T[]): T[] {
		for (let i = a.length - 1; i > 0; i--) {
			const j = Math.floor(this.random() * (i + 1));
			[a[i], a[j]] = [a[j], a[i]];
		}
		return a;
	}
	/** the user changes the scale or the root note in Live */
	setScale(root: number, scale: number[]): void {
		this.root = root;
		this.scale = scale;
		for (const q of this.watchers)
			if (q.property === "root_note" || q.property === "scale_intervals") this.low.push(() => q.call(q.property === "root_note" ? ["root_note", root] : ["scale_intervals", ...scale]));
	}
	/** the user switches Live's Scale Mode */
	setMode(on: number): void {
		this.mode = on;
		for (const q of this.watchers) if (q.property === "scale_mode") this.low.push(() => q.call(["scale_mode", on]));
	}
	/** Live stands still: every task is late, and each of them comes once, in any order */
	stall(ms: number): void {
		this.ms += ms;
		for (const t of this.shuffle(this.timers.slice())) {
			if (t.at > this.ms || !this.timers.includes(t)) continue;
			if (t.every) t.at = this.ms + t.every;
			else this.timers.splice(this.timers.indexOf(t), 1);
			t.run();
		}
		this.runLow();
	}
	/** how many ticks of the clock the low-priority work comes late */
	lag = 0;
	private waits: (() => void)[][] = [];
	ticksPerMs = (480 * 120) / 60000;

	runLow(): void {
		for (let n = 0; this.low.length; n++) {
			if (n > 100000) throw new Error("low-priority queue never ends");
			this.low.shift()!();
		}
	}
	/** let time pass without the song moving */
	wait(ms: number): void {
		const end = this.ms + ms;
		for (;;) {
			this.runLow();
			const t = this.timers.filter((q) => q.at <= end).sort((a, b) => a.at - b.at)[0];
			if (!t) break;
			this.ms = Math.max(this.ms, t.at);
			if (t.every) t.at += t.every;
			else this.timers.splice(this.timers.indexOf(t), 1);
			t.run();
		}
		this.ms = end;
		this.runLow();
	}
	start(at = 0): void {
		this.tick = at;
		this.abs = at;
		this.playing = 1;
		for (const d of this.devices) d.sync();
	}
	/** only the transport stops; the slow queue has not run yet */
	halt(): void {
		this.playing = 0;
		for (const d of this.devices) d.sync();
	}
	stop(): void {
		this.halt();
		for (const d of this.devices) d.frame();
		this.runLow();
	}
	jump(to: number): void {
		this.tick = to;
	}
	/** one clock step of 10 ticks: the metros bang, MIDI of this moment comes in, then the clocks are read */
	step(midi?: () => void): void {
		if (this.playing && this.tick % 10 === 0) for (const d of this.devices) d.metro();
		midi?.();
		const now = this.soon;
		this.soon = [];
		for (const f of now) f();
		if (this.count++ % 3 === 0) for (const d of this.devices) d.frame();
		if (this.lag) {
			const batch = this.low;
			this.low = [];
			this.waits.push(batch);
			if (this.waits.length > this.lag) {
				this.low = this.waits.shift()!;
				this.runLow();
			}
			this.ms += 10 / this.ticksPerMs;
		} else {
			this.runLow();
			this.wait(10 / this.ticksPerMs);
		}
		if (this.playing) {
			this.tick += 10;
			this.abs += 10;
		}
	}
	run(ticks: number, midi?: (tick: number) => void): void {
		const end = this.tick + ticks;
		while (this.tick < end) {
			const t = this.tick;
			this.step(midi && (() => midi(t)));
		}
	}
}

const patches = new Map<string, any>();
function patchOf(path: string): any {
	if (!patches.has(path)) {
		const data = readFileSync(path);
		const i = data.indexOf("ptch");
		const n = data.readUInt32LE(i + 4);
		patches.set(path, JSON.parse(data.subarray(i + 8, i + 8 + n).toString("utf8").replace(/\0+$/, "")));
	}
	return patches.get(path);
}
const programs = new Map<string, vm.Script>();
function programOf(path: string): vm.Script {
	if (!programs.has(path)) programs.set(path, new vm.Script(readFileSync(path, "utf8"), { filename: path }));
	return programs.get(path)!;
}
let serial = 0;
export class Device {
	world: World;
	name: string;
	uid = `#${++serial}_`;
	nodes: Node[] = [];
	buffers = new Map<string, Float32Array[]>();
	dicts: Map<string, any>;
	scripts: Map<string, { ctx: any; node: Node }> = new Map();
	faces = new Map<string, Msg[]>();
	params = new Map<string, Node>();
	buttons = new Map<string, Node>();
	/** what thispatcher showed (true) or hid (false), by scripting name */
	shown = new Map<string, boolean>();
	enabled = 1;
	/** Live lets its MIDI through */
	plays = true;
	gone = false;
	dir: string;

	constructor(world: World, file: string, name: string, dicts?: Map<string, any>) {
		this.world = world;
		this.name = name;
		this.dicts = dicts ?? new Map();
		this.dir = FOLDER;
		const json = patchOf(this.dir + file);
		this.make(json.patcher);
		world.devices.push(this);
	}
	private local(t: string): string {
		return t.startsWith("---") ? this.uid + t.slice(3) : t;
	}
	private make(p: any): Map<string, Node> {
		const map = new Map<string, Node>();
		for (const b of p.boxes) {
			const node = new Node(b.box, this);
			map.set(b.box.id, node);
			this.nodes.push(node);
			this.build(node);
		}
		for (const l of p.lines) {
			const [a, o] = l.patchline.source;
			const [b, i] = l.patchline.destination;
			const src = map.get(a)!;
			const dst = map.get(b)!;
			if (!src || !dst) throw new Error(`${this.name}: cord to nowhere ${a} -> ${b}`);
			if (o >= src.box.numoutlets) throw new Error(`${this.name}: ${src.box.text} has no outlet ${o}`);
			if (i >= dst.box.numinlets) throw new Error(`${this.name}: ${dst.box.text ?? dst.box.maxclass} has no inlet ${i}`);
			src.outs[o].push({ node: dst, inlet: i, x: dst.box.patching_rect[0], y: dst.box.patching_rect[1] });
		}
		for (const n of map.values()) for (const o of n.outs) o.sort((a, b) => b.x - a.x || b.y - a.y);
		return map;
	}
	metro(): void {
		for (const n of this.nodes) if (n.state.metro && n.state.on) n.out(0, B);
	}
	/** the picture's clock, at low priority */
	frame(): void {
		for (const n of this.nodes) if (n.state.frames) this.later(() => n.out(0, B));
	}
	sync(): void {
		for (const n of this.nodes) if (n.box.text === "plugsync~") n.out(0, I(this.world.playing));
	}
	/** the device is loaded: every parameter has its value and sends it, in any order; then live.thisdevice bangs */
	load(values: Record<string, number> = {}, settle = 60): void {
		for (const [k, v] of Object.entries(values)) this.params.get(k)!.state.v = v;
		for (const n of this.world.shuffle([...this.params.values()])) n.handle(0, { s: "outputvalue", a: [] });
		if (this.world.tells === "load" && !this.enabled) this.tell(1, 0);
		this.tell(0);
		this.sync();
		this.world.runLow();
		this.world.wait(settle);
	}
	private tell(o: number, v?: number): void {
		for (const n of this.nodes) if (n.box.text === "live.thisdevice") n.out(o, v === undefined ? B : I(v));
	}
	/** a preset is loaded or the device is saved: live.thisdevice bangs again */
	again(): void {
		this.tell(0);
		this.world.runLow();
	}
	private silence(f: () => void): void {
		const m = this.world.offMidi;
		if (m === "none") this.plays = false;
		f();
		if (m !== "pass") this.plays = false;
	}
	enable(v: number): void {
		this.enabled = v;
		if (v) {
			this.plays = true;
			this.tell(1, 1);
		} else this.silence(() => this.tell(1, 0));
	}
	remove(): void {
		this.silence(() => {
			for (const n of this.nodes) if (n.box.text === "freebang") n.out(0, B);
		});
		this.gone = true; // a script that is being deleted reaches no cord any more
		for (const s of this.scripts.values()) if (typeof s.ctx.notifydeleted === "function") s.ctx.notifydeleted();
		const w = this.world;
		w.devices.splice(w.devices.indexOf(this), 1);
		w.watchers = w.watchers.filter((q) => q.dev !== this);
		for (const l of w.buses.values()) for (let i = l.length - 1; i >= 0; i--) if (l[i].dev === this) l.splice(i, 1);
		for (let i = w.timers.length - 1; i >= 0; i--) if (w.timers[i].dev === this) w.timers.splice(i, 1);
	}
	/** only its note-ons: what Live lets through */
	private midi(e: Omit<Played, "tick" | "dev">): void {
		if (this.plays) this.world.log.push({ tick: this.world.abs, dev: this.name, ...e });
	}
	set(param: string, v: number): void {
		const n = this.params.get(param);
		if (!n) throw new Error("no parameter " + param);
		n.handle(0, I(v));
	}
	note(pitch: number, vel: number): void {
		for (const n of this.nodes) {
			if (n.box.text?.startsWith("midiparse")) n.out(0, { s: "list", a: [pitch, vel] });
		}
	}
	/** a press on a ubutton (its mouse-down outlet) */
	press(varname: string): void {
		const n = this.buttons.get(varname);
		if (!n) throw new Error("no ubutton " + varname);
		n.out(1, B);
	}
	/** Live sets a Blob parameter (undo, a preset): its dict holds the value and sends its own name [measured: store probe,
	 *  testlog/corral/2026-12-05.md t1] */
	restoreBlob(long: string, value: object): void {
		const n = this.nodes.find((x) => x.box.text?.startsWith("dict ") && (x.box as any).saved_attribute_attributes?.valueof?.parameter_longname === long);
		if (!n) throw new Error("no Blob parameter " + long);
		const name = this.local(n.box.text!.split(/\s+/)[1]);
		this.dicts.set(name.replace(/^#\d+_/, ""), value);
		n.out(0, { s: "dictionary", a: [name] });
		this.world.runLow();
	}
	/** a message from a face script to the patch */
	fromFace(script: string, ...a: (number | string)[]): void {
		for (const n of this.nodes) if (n.box.filename === script) n.out(0, msgOf(a));
	}
	private later(f: () => void): void {
		this.world.low.push(() => {
			if (!this.gone) f();
		});
	}

	private build(node: Node): void {
		const { box } = node;
		const w = this.world;
		const st = node.state;
		const cls = box.maxclass;
		const set = (f: (inlet: number, m: Msg) => void) => void (node.handle = f);
		if (cls === "comment") return;
		if (cls === "inlet" || cls === "outlet") return set((_i, m) => node.out(0, m));
		if (cls === "message") {
			const msgs = box.text!.split(/\s*,\s*/).map((one) => one.split(/\s+/).map((t) => parseAtom(this.local(t))));
			return set((_i, m) => {
				for (const parts of msgs) {
					const a = parts.map((p) => (typeof p === "string" && /^\$\d$/.test(p) ? atoms(m)[Number(p[1]) - 1] : p));
					node.out(0, msgOf(a));
				}
			});
		}
		if (cls === "toggle") return set(() => {});
		if (cls === "ubutton") {
			this.buttons.set(box.varname ?? box.id, node);
			return set(() => {});
		}
		if (cls.startsWith("live.")) {
			const vo = box.saved_attribute_attributes.valueof;
			st.v = vo.parameter_initial[0];
			this.params.set(vo.parameter_longname, node);
			const clip = (v: number) => {
				const hi = vo.parameter_enum ? vo.parameter_enum.length - 1 : vo.parameter_mmax;
				const x = Math.min(hi, Math.max(vo.parameter_mmin ?? 0, v));
				return vo.parameter_type === 0 ? x : Math.round(x);
			};
			const send = () => node.out(0, vo.parameter_type === 0 ? F(st.v) : I(st.v));
			return set((_i, m) => {
				if (m.s === "set") st.v = clip(Number(m.a[0]));
				else if (m.s === "bang" && cls === "live.text") {
					st.v = st.v ? 0 : 1; // a bang toggles a live.text
					send();
				} else if (m.s === "bang" || m.s === "outputvalue") send();
				else if (m.s === "int" || m.s === "float") {
					st.v = clip(num(m));
					send();
				} else throw new Error(`${vo.parameter_longname}: message ${m.s}`);
			});
		}
		if (cls === "v8ui") {
			this.faces.set(box.filename!, []);
			return set((_i, m) => this.faces.get(box.filename!)!.push(m));
		}
		if (cls !== "newobj") throw new Error(`unknown box ${cls}`);
		const words = box.text!.split(/\s+/);
		const name = words[0];
		const args = words.slice(1).map((t) => parseAtom(this.local(t)));
		if (name === "p") {
			const inner = this.make(box.patcher);
			const ports = (k: string) => [...inner.values()].filter((n) => n.box.maxclass === k).sort((a, b) => a.box.patching_rect[0] - b.box.patching_rect[0]);
			const ins = ports("inlet");
			const outs = ports("outlet");
			if (ins.length !== box.numinlets || outs.length !== box.numoutlets) throw new Error(`${box.text}: ports`);
			outs.forEach((n, i) => (n.handle = (_j, m) => node.out(i, m)));
			return set((i, m) => ins[i].out(0, m));
		}
		const A = args as any[];
		const makers: Record<string, () => void> = {
			t: () =>
				set((_i, m) => {
					for (let k = A.length - 1; k >= 0; k--) {
						if (A[k] === "b") node.out(k, B);
						else if (A[k] === "i") node.out(k, I(num(m)));
						else if (A[k] === "l") node.out(k, m);
						else throw new Error("t " + A[k]);
					}
				}),
			i: () => {
				st.v = Math.trunc(A[0] ?? 0);
				set((i, m) => {
					if (i === 1) st.v = Math.trunc(num(m));
					else {
						if (m.s !== "bang") st.v = Math.trunc(num(m));
						node.out(0, I(st.v));
					}
				});
			},
			change: () => {
				st.v = A[0] ?? 0;
				set((_i, m) => {
					if (m.s === "set") st.v = m.a[0];
					else if (num(m) !== st.v) {
						st.v = num(m);
						node.out(0, m);
					}
				});
			},
			round: () => set((_i, m) => node.out(0, F(Math.round(num(m))))),
			sel: () => {
				st.a = A.slice();
				set((i, m) => {
					if (i === 1 && A.length === 1) return void (st.a[0] = num(m));
					const k = st.a.indexOf(Math.trunc(num(m)));
					if (m.s !== "int" && m.s !== "float") throw new Error("sel: " + m.s);
					if (k >= 0) node.out(k, B);
					else node.out(A.length, m);
				});
			},
			gate: () => {
				const n = Number(A[0] ?? 1);
				st.o = Number(A[1] ?? 0);
				set((i, m) => {
					if (i === 0) st.o = Math.max(0, Math.min(n, Math.trunc(num(m))));
					else if (st.o > 0) node.out(st.o - 1, m);
				});
			},
			switch: () => {
				st.o = Number(A[1] ?? 0);
				set((i, m) => {
					if (i === 0) st.o = Math.trunc(num(m));
					else if (i === st.o) node.out(0, m);
				});
			},
			route: () =>
				set((_i, m) => {
					const a = atoms(m);
					const k = A.indexOf(a[0] as never);
					if (k >= 0) node.out(k, a.length > 1 ? msgOf(a.slice(1)) : B);
					else node.out(A.length, m);
				}),
			prepend: () => set((_i, m) => node.out(0, msgOf([...A, ...(m.s === "bang" ? ["bang"] : atoms(m))]))),
			pack: () => {
				st.a = A.slice();
				const put = (k: number, v: any) => (st.a[k] = Number.isInteger(A[k]) && !/\./.test(words[k + 1]) ? Math.trunc(Number(v)) : Number(v));
				set((i, m) => {
					if (m.s !== "bang") atoms(m).forEach((v, j) => i + j < A.length && put(i + j, v));
					if (i === 0) node.out(0, { s: "list", a: st.a.slice() });
				});
			},
			pak: () => {
				st.a = A.slice();
				set((i, m) => {
					if (m.s !== "bang") st.a[i] = Math.trunc(num(m));
					node.out(0, { s: "list", a: st.a.slice() });
				});
			},
			unpack: () =>
				set((_i, m) => {
					const a = atoms(m);
					for (let k = Math.min(a.length, A.length) - 1; k >= 0; k--) node.out(k, I(Number(a[k])));
				}),
			flush: () => {
				st.held = [];
				st.vel = 0;
				set((i, m) => {
					if (i === 1) return void (st.vel = num(m));
					if (m.s === "bang") {
						for (const p of st.held.splice(0)) {
							node.out(1, I(0));
							node.out(0, I(p));
						}
						return;
					}
					if (st.vel > 0) st.held.push(num(m));
					else st.held = st.held.filter((p: number) => p !== num(m));
					node.out(1, I(st.vel));
					node.out(0, I(num(m)));
				});
			},
			counter: () => {
				st.v = A[0];
				set((i, m) => {
					if (i || m.s !== "bang") throw new Error("counter: only bang");
					node.out(0, I(st.v));
					st.v = st.v >= A[1] ? A[0] : st.v + 1;
				});
			},
			table: () => {
				st.t = new Array(128).fill(0);
				set((_i, m) => {
					if (m.s === "clear") st.t.fill(0);
					else if (m.s === "list") st.t[Number(m.a[0])] = Number(m.a[1]);
					else if (m.s === "int") node.out(0, I(st.t[num(m)]));
					else throw new Error("table " + m.s);
				});
			},
			"buffer~": () => {
				const at = A.indexOf("@samps");
				this.buffers.set(A[0], Array.from({ length: Number(A[at + 2] ?? 1) }, () => new Float32Array(Number(A[at + 1]))));
			},
			"peek~": () =>
				set((i, m) => {
					if (i) throw new Error("peek~: only reading");
					const b = this.buffers.get(A[0]);
					if (!b) throw new Error("no buffer " + A[0]);
					const f = Math.trunc(num(m));
					node.out(0, F(f >= 0 && f < b[0].length ? b[A[1] - 1][f] : 0));
				}),
			metro: () => {
				st.metro = 1;
				set((_i, m) => void (st.on = num(m) > 0 ? 1 : 0));
			},
			qmetro: () => set((_i, m) => void (st.frames = num(m) > 0 ? 1 : 0)),
			deferlow: () => set((_i, m) => this.later(() => node.out(0, m))),
			delay: () => {
				const ms = Number(A[0]);
				let e: any = null;
				set((_i, m) => {
					const i = w.timers.indexOf(e);
					if (i >= 0) w.timers.splice(i, 1);
					if (m.s !== "bang") return; // stop
					if (ms < 0.01) w.soon.push(() => node.out(0, B));
					else w.timers.push((e = { at: w.ms + ms, every: 0, run: () => node.out(0, B), dev: this }));
				});
			},
			transport: () =>
				set((_i, m) => {
					if (m.s !== "bang") throw new Error("transport " + m.s);
					node.out(7, F(w.tick + 1e-4)); // raw ticks come as a float, not exactly on the grid
					node.out(6, I(w.playing));
				}),
			"plugsync~": () => {},
			uzi: () =>
				set((i, m) => {
					if (i === 1) return void (st.n = Math.trunc(num(m)));
					const n = m.s === "bang" ? (st.n ?? Number(A[0] ?? 1)) : Math.trunc(num(m));
					const base = Number(A[1] ?? 1);
					for (let k = 0; k < n; k++) {
						node.out(2, I(base + k));
						node.out(0, B);
					}
					node.out(1, B);
				}),
			thispatcher: () =>
				set((_i, m) => {
					if (m.s !== "script") throw new Error("thispatcher " + m.s);
					this.shown.set(String(m.a[1]), m.a[0] === "show");
				}),
			freebang: () => {},
			"live.thisdevice": () => set((_i, m) => m.s === "getstate" && w.tells !== "load" && node.out(w.tells === "right" ? 2 : 1, I(this.enabled))),
			"live.banks": () => {},
			midiin: () => {},
			midiparse: () => set(() => {}),
			midiformat: () => set(() => {}),
			midiout: () => set(() => {}),
			noteout: () =>
				set((i, m) => {
					if (i === 1) return void (st.v = num(m));
					this.midi({ kind: st.v > 0 ? "on" : "off", a: num(m), b: st.v });
				}),
			ctlout: () => set((_i, m) => this.midi({ kind: "cc", a: A[0], b: num(m) })),
			send: () => {
				set((_i, m) => {
					for (const r of (w.buses.get(A[0]) ?? []).slice()) r.out(0, m);
				});
			},
			receive: () => {
				if (!w.buses.has(A[0])) w.buses.set(A[0], []);
				w.buses.get(A[0])!.push(node);
			},
			dict: () =>
				set((_i, m) => {
					if (m.s !== "dictionary") throw new Error("dict " + m.s);
					this.dicts.set(A[0].replace(/^#\d+_/, ""), this.dicts.get(String(m.a[0])));
					node.out(0, m); // an echo, as Max may send one
				}),
			expr: () => {
				const src = words.slice(1).join(" ");
				const n = box.numinlets;
				st.x = new Array(n).fill(0);
				if (/(^|[^\\]),|<<|>>/.test(src)) throw new Error(`expr ${src}: a comma without a backslash, or a shift`);
				const js = src.replace(/\\,/g, ",").replace(/\$i(\d)/g, "x[$1-1]").replace(/\b(max|pow)\(/g, "Math.$1(").replace(/\bint\(/g, "Math.trunc(").replace(/^(x\[1-1\]) \/ (x\[2-1\])$/, "Math.trunc($1 / $2)");
				const used = Math.max(0, ...[...src.matchAll(/\$i(\d)/g)].map((q) => Number(q[1])));
				if (used !== n) throw new Error(`expr ${src}: ${n} inlets, uses ${used}`);
				const f = new Function("x", `return Number(${js});`);
				set((i, m) => {
					if (m.s !== "bang") atoms(m).forEach((v, j) => i + j < n && (st.x[i + j] = Math.trunc(Number(v))));
					if (i === 0) {
						const v = f(st.x);
						if (!Number.isFinite(v)) throw new Error(`expr ${src}: ${v} from ${st.x}`);
						node.out(0, I(v));
					}
				});
			},
			if: () => {
				const src = words.slice(1).join(" ");
				const n = box.numinlets;
				const [cond, then] = src.split(" then ");
				st.x = new Array(n).fill(0);
				const f = new Function("x", `return (${cond.replace(/\$i(\d)/g, "x[$1-1]")});`);
				const parts = then.split(" ");
				set((i, m) => {
					if (m.s !== "bang") atoms(m).forEach((v, j) => i + j < n && (st.x[i + j] = Math.trunc(Number(v))));
					if (i === 0 && f(st.x)) node.out(0, msgOf(parts.map((p) => (p.startsWith("$i") ? st.x[Number(p[2]) - 1] : Number(p)))));
				});
			},
			v8: () => this.script(node, String(A[0])),
		};
		const ops: Record<string, (a: number, b: number) => number> = {
			"+": (a, b) => a + b, "*": (a, b) => a * b, "/": (a, b) => a / b, "%": (a, b) => a % b, ">": (a, b) => (a > b ? 1 : 0),
			">=": (a, b) => (a >= b ? 1 : 0), "==": (a, b) => (a === b ? 1 : 0),
		};
		if (ops[name]) {
			const fl = /\./.test(words[1] ?? "");
			st.b = A[0] ?? 0;
			return set((i, m) => {
				const v = fl ? num(m) : Math.trunc(num(m));
				if (i === 1) return void (st.b = v);
				if (m.s !== "bang") st.a = v;
				const y = ops[name](st.a, st.b);
				node.out(0, fl ? F(y) : I(y));
			});
		}
		if (!makers[name]) throw new Error(`unknown object ${box.text}`);
		makers[name]();
	}

	private script(node: Node, file: string): void {
		const w = this.world;
		const dev = this;
		class FakeBuffer {
			b: Float32Array[];
			constructor(name: string) {
				const q = dev.buffers.get(name);
				if (!q) throw new Error("no buffer " + name);
				this.b = q;
			}
			poke(ch: number, frame: number, v: number | number[]): void {
				const a = Array.isArray(v) ? v : [v];
				if (frame < 0 || frame + a.length > this.b[0].length || ch < 1 || ch > this.b.length) throw new Error("poke out of range");
				a.forEach((x, i) => (this.b[ch - 1][frame + i] = x));
			}
		}
		class FakeTask {
			f: () => void;
			interval = 500;
			e: any = null;
			constructor(f: () => void) {
				this.f = f;
			}
			schedule(ms: number): void {
				this.cancel();
				w.timers.push((this.e = { at: w.ms + ms, every: 0, run: () => this.f(), dev }));
			}
			repeat(): void {
				this.cancel();
				w.timers.push((this.e = { at: w.ms + this.interval, every: this.interval, run: () => this.f(), dev }));
			}
			cancel(): void {
				const i = w.timers.indexOf(this.e);
				if (i >= 0) w.timers.splice(i, 1);
			}
		}
		let dictNo = 0;
		class FakeDict {
			name: string;
			constructor(name?: string) {
				this.name = name ?? `u${++dictNo}${dev.uid}`;
			}
			parse(t: string): void {
				dev.dicts.set(this.name, JSON.parse(t));
			}
			get(k: string): any {
				return (dev.dicts.get(this.name) ?? dev.dicts.get(this.name.replace(/^#\d+_/, "")))?.[k] ?? null;
			}
		}
		class FakeApi {
			private p = "";
			private call: (a: any[]) => void;
			constructor(call: (a: any[]) => void) {
				if (w.api === "throw") throw new Error("LiveAPI");
				this.call = call;
			}
			get property(): string {
				return this.p;
			}
			/** to observe a property; the present value comes at once */
			set property(k: string) {
				this.p = k;
				w.watchers.push({ dev, property: k, call: this.call });
				const v = this.get(k);
				if (v) dev.world.low.push(() => this.call([k, ...v]));
			}
			get(k: string): any {
				if (k === "root_note") return [w.root];
				if (k === "scale_intervals") return w.api === "ok" ? w.scale : null;
				if (k === "scale_mode") return w.api === "ok" && w.mode !== null ? [w.mode] : null;
				return null;
			}
		}
		const ctx: any = {
			outlet: (o: number, ...a: any[]) => void (dev.gone || node.out(o, msgOf(a.flat()))),
			post: () => {},
			Buffer: FakeBuffer, Task: FakeTask, Dict: FakeDict, LiveAPI: FakeApi,
			Date: { now: () => w.ms }, console,
		};
		ctx.globalThis = ctx;
		ctx.seeded = w.random;
		vm.createContext(ctx);
		vm.runInContext("Math.random = seeded", ctx);
		programOf(this.dir + file).runInContext(ctx);
		this.scripts.set(file, { ctx, node });
		node.handle = (_i, m) => {
			// v8 runs at low priority
			this.later(() => {
				const f = ctx[m.s === "int" ? "msg_int" : m.s];
				if (typeof f !== "function") throw new Error(`${file}: no function ${m.s}`);
				f(...m.a);
			});
		};
	}
}
