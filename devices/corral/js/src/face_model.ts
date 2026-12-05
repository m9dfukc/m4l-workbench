// face_model: what the prototype page gave the face (devices/hocket/proto/frame/page.ts), for the device's v8ui. The face
// itself is sheet_model.ts with layout A (grid_model.ts), unchanged: it reads a View and draws with a Kit. Here: the View
// (pattern, compiled pattern, parameters, Live's scale, song position), the mouse (zones first, then the face, as the page
// does it), and the hooks that tell the device what the face did (docs/build-notes.md B7, B8). Pure, no Max globals.
import { core, type Compiled, type State } from "./core_model.ts";
import { holdOf } from "./device_model.ts";
import { A } from "./grid_model.ts";
import { Kit, newInter, type Inter, type Theme, type Zone } from "./kit_model.ts";
import { mod } from "./lattice_model.ts";
import { makeFace, type Ui } from "./sheet_model.ts";
import type { FaceMouse, Host, ParamDef, VoiceView } from "./types_model.ts";

export const W = A.W;
export const H = 169;

export interface Hooks {
	/** the pattern changed; done = the gesture is over (store it: one undo step) */
	edit(s: State, done: boolean): void;
	/** a parameter, in the core's units (the device turns it into Live's and sets the box) */
	set(id: string, v: number): void;
	/** what is under the mouse, for Live's Info View; null = the box's own text */
	info(title: string | null, text: string): void;
	redraw(): void;
}

const blank = (): VoiceView[] => [0, 1, 2].map(() => ({ on: false, degree: 0, midi: 0, start: -1, len: 0, vel: 0, age: 0 }));
const defs: Record<string, ParamDef> = {};
for (const d of core.params) defs[d.id] = d;

/** The View of the prototype's frame (types_model.ts), filled by the device instead of a page. */
export class DeviceView {
	s: State;
	c!: Compiled;
	p: Record<string, number>;
	host: Host;
	ui: Ui;
	defs = defs;
	dark = true;
	playing = false;
	beat = 0;
	step = -1;
	grid = 0;
	loop = 0;
	voices: VoiceView[] = blank();
	disp = new Float32Array(0);
	notes: never[] = [];
	checks: never[] = [];
	/** Live's Hold (0 = Off, 1 .. 4), kept apart from the pattern */
	hold = 0;
	hooks: Hooks;
	/** inside a press: the edits of one gesture are one step */
	pressing = false;
	private dirty = false;
	constructor(hooks: Hooks, p: Record<string, number>, s: State) {
		this.hooks = hooks;
		this.p = p;
		this.s = s;
		this.host = { bpm: 120, root: 0, scaleName: "Major", scale: [0, 2, 4, 5, 7, 9, 11], held: [] };
		this.ui = face.ui ? (face.ui() as Ui) : ({} as Ui);
		this.compile();
	}
	compile(): void {
		this.s.hold = holdOf(this.hold, this.s.parts.length);
		this.c = core.compile(this.s, { p: this.p, host: this.host });
		this.grid = core.grid(this.c, { p: this.p, host: this.host });
		this.loop = core.loop(this.c, { p: this.p, host: this.host });
		this.voicesNow();
	}
	// ---- what the face may do
	set(id: string, v: number): void {
		if (this.p[id] === v) return;
		this.p[id] = v;
		this.compile();
		this.hooks.set(id, v);
		this.hooks.redraw();
	}
	edit(fn: (s: State) => void): void {
		const s: State = JSON.parse(JSON.stringify(this.s));
		fn(s);
		const hold = s.hold;
		const before = JSON.stringify(this.s.parts);
		const after = JSON.stringify(s.parts);
		if (after !== before) {
			this.s = s;
			if (this.pressing) this.dirty = true;
			this.hooks.edit(this.s, !this.pressing);
		}
		// Hold is Live's parameter here: a face that holds or lets go sets it (Off = 0, loop i = i + 1)
		if (hold !== holdOf(this.hold, this.s.parts.length)) {
			this.hold = hold >= 0 ? hold + 1 : 0;
			this.hooks.set("hold", this.hold);
		}
		this.compile();
		this.hooks.redraw();
	}
	info(title: string | null, text = ""): void {
		this.hooks.info(title, text);
	}
	redraw(): void {
		this.hooks.redraw();
	}
	/** the press is over: a gesture that changed the pattern is stored once */
	release(): void {
		this.pressing = false;
		if (this.dirty) {
			this.dirty = false;
			this.hooks.edit(this.s, true);
		}
	}
	// ---- what the device tells it
	setState(s: State): void {
		this.s = s;
		this.compile();
	}
	setParam(id: string, v: number): void {
		if (id === "hold") this.hold = Math.round(v);
		else this.p[id] = v;
		this.compile();
	}
	setHost(root: number, scale: number[], scaleName: string): void {
		this.host = { ...this.host, root, scale, scaleName };
		this.compile();
	}
	setHeld(held: number[]): void {
		this.host = { ...this.host, held: held.slice().sort((a, b) => a - b) };
		this.compile();
	}
	/** song position in sub-steps (1/48 beat); playing 0 = stopped */
	setPos(playing: boolean, k: number): void {
		this.playing = playing;
		this.step = playing ? k : -1;
		this.beat = playing ? k / 48 : 0;
		this.voicesNow();
	}
	/** what each voice sounds at the song position, from the compiled layers (the page had it from its engine) */
	voicesNow(): void {
		const vs = blank();
		if (this.c && this.step >= 0)
			for (const L of this.c.layers) {
				if (L.ghost) continue;
				const j = mod(this.step, L.size);
				for (const n of L.notes) {
					if (n.muted) continue;
					const age = mod(j - n.at, L.size);
					const v = vs[n.voice];
					if (!v) continue;
					const start = (this.step - age) / 48;
					if (v.start >= 0 && start < v.start) continue;
					v.on = age < n.len;
					v.midi = n.midi;
					v.start = start;
					v.len = n.len / 48;
					v.vel = n.vel;
					v.age = age / 48;
				}
			}
		this.voices = vs;
	}
}

export const face = makeFace(A);

/** The mouse, as the prototype page dispatches it: the topmost zone that the last drawing made, else the face. */
export class Pointer {
	kit: Kit;
	view: DeviceView;
	inter: Inter;
	zone: Zone | null = null;
	down = false;
	last = { x: 0, y: 0 };
	from = { x: 0, y: 0 };
	lastDown = { t: -1e9, x: 0, y: 0 };
	constructor(kit: Kit, view: DeviceView) {
		this.kit = kit;
		this.view = view;
		this.inter = kit.inter;
	}
	private ev(type: FaceMouse["type"], x: number, y: number, mods: Mods): FaceMouse {
		return { type, x, y, x0: this.from.x, y0: this.from.y, dx: x - this.last.x, dy: y - this.last.y, shift: mods.shift, alt: mods.alt, cmd: mods.cmd };
	}
	private toFace(m: FaceMouse): void {
		if (face.mouse) face.mouse(m as never, this.view as never);
	}
	press(x: number, y: number, mods: Mods, ms: number): void {
		const twice = ms - this.lastDown.t < 320 && Math.abs(x - this.lastDown.x) < 4 && Math.abs(y - this.lastDown.y) < 4;
		this.lastDown = { t: twice ? -1e9 : ms, x, y };
		this.down = true;
		this.view.pressing = true;
		this.from = { x, y };
		this.last = { x, y };
		const z = (this.zone = this.kit.hit(x, y));
		const m = this.ev(twice ? "dbl" : "down", x, y, mods);
		if (z) {
			this.inter.active = z.id;
			if (twice && z.dbl) z.dbl(m);
			else z.down?.(m);
		} else this.toFace(m);
		this.view.redraw();
	}
	drag(x: number, y: number, mods: Mods): void {
		if (!this.down) return;
		const m = this.ev("drag", x, y, mods);
		if (this.zone) this.zone.drag?.(m);
		else this.toFace(m);
		this.last = { x, y };
		this.view.redraw();
	}
	release(x: number, y: number, mods: Mods): void {
		if (!this.down) return;
		const m = this.ev("up", x, y, mods);
		if (this.zone) this.zone.up?.(m);
		else this.toFace(m);
		this.down = false;
		this.zone = null;
		this.inter.active = null;
		this.view.release();
		this.view.redraw();
	}
	move(x: number, y: number, mods: Mods): void {
		const m = this.ev("move", x, y, mods);
		const z = this.kit.hit(x, y);
		this.inter.hover = z ? z.id : null;
		z?.move?.(m);
		if (!z) this.toFace(m);
		if (z && z.title) this.view.info(z.title, z.text ?? "");
		this.last = { x, y };
		this.view.redraw();
	}
	leave(): void {
		if (this.down) return;
		this.inter.hover = null;
		this.toFace(this.ev("out", this.last.x, this.last.y, NOMODS));
		this.view.info(null, "");
		this.view.redraw();
	}
}
export interface Mods {
	shift: boolean;
	alt: boolean;
	cmd: boolean;
}
export const NOMODS: Mods = { shift: false, alt: false, cmd: false };

/** one picture of the face: what the page's Surface.draw did, without the device background (Live draws the surface) */
export function drawFace(kit: Kit, view: DeviceView, theme: Theme): void {
	kit.t = theme;
	kit.zones = [];
	face.draw(kit as never, view as never);
	kit.drawPopup();
}
export const newKit = (g: Canvas2D, view: DeviceView): Kit => new Kit(g, view as never, W, newInter());
