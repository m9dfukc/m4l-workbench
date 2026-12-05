// The page: two live views of the face, transport, audio, scenes, scripted access (window.HK).
import { core } from "concept:core";
import { dsp } from "concept:dsp";
import { face } from "concept:face";
import { Engine, enumerate, runChecks, setupOf, VW } from "./engine.ts";
import { DARK, HEIGHT, Kit, LIGHT, newInter, type Zone } from "./kit.ts";
import type { FaceMouse, ParamDef, VoiceView } from "./types.ts";
import { clip, dbtoa, NOTE_NAMES, pClamp, SCALES } from "./util.ts";
import { Player } from "./worklet.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const q = new URLSearchParams(location.search);
const only = q.get("face") === "1";
const W = face.width;
const start = setupOf(core, q.get("scene") ?? undefined);
const defs: Record<string, ParamDef> = {};
for (const d of core.params) defs[d.id] = d;

// ---- view: the one object a face sees
const blank = (): VoiceView[] => Array.from({ length: core.voices }, () => ({ on: false, degree: 0, midi: 0, start: -1, len: 0, vel: 0, age: 0 }));
const view: any = {
	s: start.state, c: null, p: start.params, host: start.host, ui: face.ui ? face.ui() : {}, defs,
	dark: true, playing: false, beat: 0, step: -1, grid: 0.25, loop: 4,
	voices: blank(), disp: new Float32Array(dsp.displaySize), notes: [], checks: [],
	set(id: string, v: number) {
		const d = defs[id];
		if (!d) throw new Error(`no parameter "${id}"`);
		const x = pClamp(d, v);
		if (view.p[id] === x) return;
		view.p[id] = x;
		changed("params");
	},
	edit(fn: (s: any) => void) {
		const s = structuredClone(view.s);
		fn(s);
		if (JSON.stringify(s) === JSON.stringify(view.s)) return;
		// one undo step per gesture: the edits of one pointer press (a drag) are one step
		if (!history.pressing || history.press !== history.lastPress) {
			history.undo.push(view.s);
			if (history.undo.length > 200) history.undo.shift();
			history.redo.length = 0;
		}
		history.lastPress = history.pressing ? history.press : -1;
		view.s = s;
		changed("state");
	},
	info(title: string | null, text = "") {
		faceInfo = title === null ? null : [title, text];
		showInfo();
	},
	redraw: () => redraw(),
};
/** Undo of the pattern state (Cmd-Z / Ctrl-Z, Shift-Cmd-Z): what Live's own undo does in the real device. Parameters are
 *  Live's business there, so they are not in this history. */
const history = { undo: [] as any[], redo: [] as any[], press: 0, pressing: false, lastPress: -1 };
function undo(back: boolean): boolean {
	const from = back ? history.undo : history.redo;
	const to = back ? history.redo : history.undo;
	if (!from.length) return false;
	to.push(view.s);
	view.s = from.pop();
	history.lastPress = -1;
	changed("state");
	return true;
}
const ctx = () => ({ p: view.p, host: view.host });
function compile(): void {
	view.c = core.compile(view.s, ctx());
	view.grid = core.grid(view.c, ctx());
	view.loop = core.loop(view.c, ctx());
	view.notes = enumerate(core, view.c, ctx(), Math.min(view.loop, 512));
	view.checks = runChecks(core, view.c, ctx(), view.notes);
}

// ---- changes: compile at once, tell the audio side and redraw once per frame
const dirty = new Set<string>();
let frozen: number | null = null;
function changed(what: string): void {
	dirty.add(what);
	compile();
	redraw();
}
function flush(): void {
	if (!dirty.size) return;
	if (dirty.has("state")) send({ t: "state", state: view.s });
	if (dirty.has("params")) send({ t: "params", params: { ...view.p } });
	if (dirty.has("host")) send({ t: "host", host: structuredClone(view.host) });
	dirty.clear();
	if (!view.playing && frozen !== null) freeze(frozen, 4);
	chrome();
}
let raf = 0;
function redraw(): void {
	if (!raf) raf = requestAnimationFrame(frame);
}
function frame(): void {
	raf = 0;
	flush();
	for (const s of surfaces) s.draw();
}

/** Show the exact engine state at a beat, without audio. */
function freeze(beat: number, prelude = 16): void {
	frozen = beat;
	const e = new Engine(core, dsp, 48000, structuredClone({ state: view.s, params: view.p, host: view.host }));
	const from = Math.max(0, beat - prelude);
	e.play(from);
	const n = Math.round(((beat - from) * 60 * 48000) / view.host.bpm);
	const L = new Float32Array(512);
	const R = new Float32Array(512);
	for (let i = 0; i < n; i += 512) e.process(L, R, Math.min(512, n - i));
	e.snapshot();
	take(beat, e.voices, e.disp);
}
function take(beat: number, voices: Float64Array, disp: Float32Array): void {
	view.beat = beat;
	view.step = beat > 0 || view.playing || frozen !== null ? Math.floor(beat / view.grid + 1e-6) : -1;
	for (let i = 0; i < core.voices; i++) {
		const o = i * VW;
		const v: VoiceView = view.voices[i];
		v.on = voices[o] > 0;
		v.degree = voices[o + 1];
		v.midi = voices[o + 2];
		v.start = voices[o + 3];
		v.len = voices[o + 4];
		v.vel = voices[o + 5];
		v.age = v.start < 0 ? 1e9 : beat - v.start;
	}
	view.disp.set(disp);
}
function rest(): void {
	view.beat = 0;
	view.step = -1;
	view.voices = blank();
	view.disp.fill(0);
}

// ---- surfaces: the 1x and the 2x view, same interaction state
const inter = newInter();
let faceInfo: [string, string] | null = null;
let hoverZone: Zone | null = null;
class Surface {
	cv: HTMLCanvasElement;
	kit: Kit;
	zoom: number;
	zone: Zone | null = null;
	down = false;
	last = { x: 0, y: 0 };
	from = { x: 0, y: 0 };
	lastDown = { t: -1e9, x: 0, y: 0 };
	constructor(cv: HTMLCanvasElement, zoom: number) {
		this.cv = cv;
		this.zoom = zoom;
		this.kit = new Kit(cv.getContext("2d", { alpha: false })!, view, W, inter);
		cv.style.width = W * zoom + "px";
		cv.style.height = HEIGHT * zoom + "px";
		cv.addEventListener("pointerdown", (e) => this.onDown(e));
		cv.addEventListener("pointermove", (e) => this.onMove(e));
		cv.addEventListener("pointerup", (e) => this.onUp(e));
		cv.addEventListener("pointercancel", (e) => this.onUp(e));
		cv.addEventListener("pointerleave", () => {
			if (this.down) return;
			inter.hover = null;
			hoverZone = null;
			this.toFace(this.ev("out", this.last.x, this.last.y));
			showInfo();
			redraw();
		});
		cv.addEventListener("contextmenu", (e) => e.preventDefault());
	}
	draw(): void {
		const r = devicePixelRatio || 1;
		const s = r * this.zoom;
		const cw = Math.round(W * s);
		const ch = Math.round(HEIGHT * s);
		if (this.cv.width !== cw || this.cv.height !== ch) {
			this.cv.width = cw;
			this.cv.height = ch;
		}
		const g = this.kit.g;
		g.setTransform(s, 0, 0, s, 0, 0);
		g.globalAlpha = 1;
		this.kit.t = view.dark ? DARK : LIGHT;
		this.kit.zones = [];
		this.kit.background();
		face.draw(this.kit, view);
		this.kit.drawPopup();
	}
	private ev(type: FaceMouse["type"], x: number, y: number, e?: PointerEvent): FaceMouse {
		return { type, x, y, x0: this.from.x, y0: this.from.y, dx: x - this.last.x, dy: y - this.last.y, shift: !!e?.shiftKey, alt: !!e?.altKey, cmd: !!(e?.metaKey || e?.ctrlKey) };
	}
	private at(e: PointerEvent): { x: number; y: number } {
		const b = this.cv.getBoundingClientRect();
		return { x: (e.clientX - b.left) / this.zoom, y: (e.clientY - b.top) / this.zoom };
	}
	private toFace(m: FaceMouse): void {
		if (face.mouse) face.mouse(m, view);
	}
	onDown(e: PointerEvent): void {
		if (e.button !== 0) return;
		const { x, y } = this.at(e);
		try {
			this.cv.setPointerCapture(e.pointerId);
		} catch {}
		if (inter.popup) {
			this.kit.popupMove(x, y);
			if (inter.popup.hot >= 0) this.kit.popupPick();
			else inter.popup = null;
			return redraw();
		}
		const twice = e.timeStamp - this.lastDown.t < 320 && Math.abs(x - this.lastDown.x) < 4 && Math.abs(y - this.lastDown.y) < 4;
		this.lastDown = { t: twice ? -1e9 : e.timeStamp, x, y };
		this.down = true;
		history.press++;
		history.pressing = true;
		this.from = { x, y };
		this.last = { x, y };
		const z = (this.zone = this.kit.hit(x, y));
		const type = twice ? "dbl" : "down";
		const m = this.ev(type, x, y, e);
		if (z) {
			inter.active = z.id;
			if (twice && z.dbl) z.dbl(m);
			else z.down?.(m);
		} else this.toFace(m);
		redraw();
	}
	onMove(e: PointerEvent): void {
		const { x, y } = this.at(e);
		const m = this.ev(this.down ? "drag" : "move", x, y, e);
		if (this.down) {
			if (this.zone) this.zone.drag?.(m);
			else this.toFace(m);
		} else if (inter.popup) this.kit.popupMove(x, y);
		else {
			const z = this.kit.hit(x, y);
			hoverZone = z;
			inter.hover = z ? z.id : null;
			z?.move?.(m);
			if (!z) this.toFace(m);
			showInfo();
		}
		this.last = { x, y };
		redraw();
	}
	onUp(e: PointerEvent): void {
		if (!this.down) return;
		const { x, y } = this.at(e);
		const m = this.ev("up", x, y, e);
		if (this.zone) this.zone.up?.(m);
		else this.toFace(m);
		this.down = false;
		history.pressing = false;
		this.zone = null;
		inter.active = null;
		redraw();
	}
}
const surfaces: Surface[] = only ? [new Surface($<HTMLCanvasElement>("only"), 1)] : [new Surface($<HTMLCanvasElement>("face1"), 1), new Surface($<HTMLCanvasElement>("face2"), 2)];

// ---- audio: worklet from a Blob, ScriptProcessor when that fails
let ac: AudioContext | null = null;
let post: ((m: any) => void) | null = null;
let path = "none";
let sleepTimer = 0;
const send = (m: any) => post?.(m);
const initial = () => structuredClone({ state: view.s, params: view.p, host: view.host });
async function makeNode(a: BaseAudioContext, first: any[], onMsg: (m: any) => void): Promise<{ node: AudioNode; post: (m: any) => void; path: string }> {
	try {
		if (q.get("audio") === "script") throw new Error("asked for by ?audio=script");
		const url = URL.createObjectURL(new Blob([__WORKLET__], { type: "text/javascript" }));
		await a.audioWorklet.addModule(url);
		URL.revokeObjectURL(url);
		const n = new AudioWorkletNode(a, "hocket", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { setup: initial(), first } });
		n.port.onmessage = (e) => onMsg(e.data);
		n.onprocessorerror = () => soundState("bad", "Audio error");
		return { node: n, post: (m) => n.port.postMessage(m), path: "worklet" };
	} catch (err) {
		console.warn("no AudioWorklet, using ScriptProcessor: " + err);
		const pl = new Player(a.sampleRate, initial(), onMsg);
		for (const m of first) pl.message(m);
		const n = a.createScriptProcessor(2048, 0, 2);
		n.onaudioprocess = (e) => pl.render(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1), e.outputBuffer.length);
		return { node: n, post: (m) => pl.message(m), path: "script" };
	}
}
const volume = () => {
	const v = Number($<HTMLInputElement>("vol").value);
	return v <= -40 ? 0 : dbtoa(v);
};
async function play(): Promise<void> {
	clearTimeout(sleepTimer);
	frozen = null;
	if (!ac) {
		ac = new AudioContext({ latencyHint: "interactive" });
		ac.onstatechange = chrome;
		void ac.resume(); // inside the click (Safari)
		const r = await makeNode(ac, [{ t: "volume", v: volume() }], onView);
		r.node.connect(ac.destination);
		post = r.post;
		path = r.path;
	} else void ac.resume();
	view.playing = true;
	send({ t: "play", from: 0 });
	chrome();
}
function stop(): void {
	view.playing = false;
	send({ t: "stop" });
	rest();
	sleepTimer = window.setTimeout(() => {
		if (!view.playing) void ac?.suspend();
	}, 4000);
	chrome();
	redraw();
}
let meter = 0;
function onView(m: any): void {
	if (m.t !== "view") return;
	meter = Math.max(m.peak, meter * 0.8);
	const el = $("meter");
	(el.firstElementChild as HTMLElement).style.width = clip((20 * Math.log10(Math.max(1e-6, meter)) + 48) / 48, 0, 1) * 100 + "%";
	el.classList.toggle("lim", m.gr < 0.95);
	if (m.bad) soundState("bad", "Bad samples muted");
	if (!view.playing || !m.playing) return;
	take(m.beat, m.voices, m.disp);
	position();
	redraw();
}

// ---- page chrome
const PLAY = '<svg viewBox="0 0 10 10"><path d="M1.5 0.5 9 5 1.5 9.5z"/></svg>Play';
const STOP = '<svg viewBox="0 0 10 10"><path d="M1 1h8v8H1z"/></svg>Stop';
const sounding = () => view.playing && ac?.state === "running";
function soundState(cls: string, s: string): void {
	const el = $("sound");
	el.className = cls;
	(el.lastElementChild as HTMLElement).textContent = s;
}
function position(): void {
	const b = Math.max(0, view.beat);
	$("pos").textContent = `${Math.floor(b / 4) + 1}.${(Math.floor(b) % 4) + 1}.${(Math.floor(b * 4 + 1e-6) % 4) + 1}`;
}
let htmlInfo = "-";
function showInfo(): void {
	if (only) return;
	const t = hoverZone && hoverZone.title ? [hoverZone.title, hoverZone.text ?? ""] : faceInfo;
	const key = t ? t.join("\n") : "";
	if (key === htmlInfo) return;
	htmlInfo = key;
	const el = $("info");
	el.textContent = t ? t[1] : "Move the mouse over a control to read what it does.";
	if (t) {
		const b = document.createElement("b");
		b.textContent = t[0];
		el.prepend(b);
	}
}
function chrome(): void {
	if (only) return;
	const pb = $("play");
	const want = view.playing ? STOP : PLAY;
	if (pb.dataset.k !== (view.playing ? "1" : "0")) {
		pb.innerHTML = want;
		pb.dataset.k = view.playing ? "1" : "0";
		pb.classList.toggle("on", view.playing);
	}
	if (!$("sound").classList.contains("bad")) soundState(sounding() ? "on" : "", sounding() ? "Sound on" : view.playing ? "Audio is blocked" : "Sound off");
	const bars = view.loop / 4;
	$("loop").textContent = `Loop ${Number.isInteger(bars) ? bars : bars.toFixed(2).replace(/0$/, "")} ${bars === 1 ? "bar" : "bars"}`;
	position();
	const g = $("guard");
	const broken = view.checks.filter((c: any) => !c.ok);
	const own = view.checks.slice(3);
	g.classList.toggle("bad", broken.length > 0);
	(g.lastElementChild as HTMLElement).textContent = broken.length
		? "Broken: " + broken.map((c: any) => `${c.rule} (${c.detail})`).join("; ")
		: `Checked now for ${view.notes.length} notes: ` + [...own, ...view.checks.slice(0, 2)].map((c: any) => c.rule).join(", ") + ".";
	$<HTMLInputElement>("bpm").value = String(view.host.bpm);
	$<HTMLSelectElement>("root").value = String(view.host.root);
	$<HTMLSelectElement>("scale").value = view.host.scaleName;
	$("theme").textContent = view.dark ? "Light" : "Dark";
}
function setTheme(dark: boolean): void {
	view.dark = dark;
	document.documentElement.dataset.theme = dark ? "dark" : "light";
	chrome();
	redraw();
}
function setHost(over: any): void {
	view.host = { ...view.host, ...over };
	if (over.scaleName) view.host.scale = SCALES[over.scaleName];
	changed("host");
}
function loadScene(name: string): void {
	const s = setupOf(core, name);
	view.s = s.state;
	Object.assign(view.p, s.params);
	view.host = s.host;
	history.undo.length = 0;
	history.redo.length = 0;
	Object.assign(view.ui, face.ui ? face.ui() : {}, core.scenes?.[name]?.ui ?? {});
	compile();
	dirty.add("state").add("params").add("host");
	$<HTMLSelectElement>("scene").value = name;
	redraw();
}
function select(id: string, items: [string, string][], on: (v: string) => void): void {
	const el = $<HTMLSelectElement>(id);
	for (const [v, s] of items) el.add(new Option(s, v));
	el.addEventListener("change", () => {
		on(el.value);
		el.blur();
	});
}
function keyboard(): void {
	if (!face.page.keys) return;
	$("keys").hidden = false;
	const phys = new Set<number>();
	const latch = new Set<number>();
	let hold = true;
	const el = $("piano");
	const keys = new Map<number, HTMLElement>();
	let x = 0;
	for (let n = 48; n <= 72; n++) {
		const black = [1, 3, 6, 8, 10].includes(n % 12);
		const d = document.createElement("div");
		d.className = black ? "b" : "w";
		d.style.left = (black ? x - 5 : x) + "px";
		d.style.width = (black ? 10 : 15) + "px";
		if (!black) x += 16;
		d.addEventListener("pointerdown", () => {
			latch.has(n) ? latch.delete(n) : latch.add(n);
			update();
		});
		keys.set(n, d);
		el.append(d);
	}
	el.style.width = x + "px";
	const update = () => {
		const held = [...new Set([...phys, ...latch])].sort((a, b) => a - b);
		keys.forEach((d, n) => d.classList.toggle("on", held.includes(n)));
		setHost({ held });
	};
	for (const n of view.host.held) latch.add(n);
	keys.forEach((d, n) => d.classList.toggle("on", latch.has(n)));
	const hb = $("hold");
	const mark = () => (hb.style.cssText = hold ? "background:var(--sel);color:var(--selfg)" : "");
	mark();
	hb.addEventListener("click", () => {
		hold = !hold;
		if (!hold) latch.clear();
		mark();
		update();
	});
	const MAP = "awsedftgyhujkolp";
	addEventListener("keydown", (e) => {
		const i = MAP.indexOf(e.key.toLowerCase());
		if (i < 0 || e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).tagName === "INPUT") return;
		if (hold && !phys.size) latch.clear();
		phys.add(60 + i);
		if (hold) latch.add(60 + i);
		update();
	});
	addEventListener("keyup", (e) => {
		const i = MAP.indexOf(e.key.toLowerCase());
		if (i >= 0 && phys.delete(60 + i)) update();
	});
}

// ---- scripted access for shoot.mjs --eval
const pause = () => new Promise((r) => setTimeout(r, 40));
const pe = (type: string, x: number, y: number, o: any = {}) => {
	const cv = surfaces[0].cv;
	const b = cv.getBoundingClientRect();
	cv.dispatchEvent(new PointerEvent(type, { clientX: b.left + x, clientY: b.top + y, button: 0, pointerId: 1, bubbles: true, ...o }));
};
(window as any).HK = {
	view, core, face,
	set: (id: string, v: number) => view.set(id, v),
	scene: loadScene,
	host: setHost,
	undo: async () => {
		const r = undo(true);
		await pause();
		return r;
	},
	redo: async () => {
		const r = undo(false);
		await pause();
		return r;
	},
	theme: (s: string) => setTheme(s !== "light"),
	goto: async (beat: number) => {
		compile();
		dirty.clear();
		freeze(beat);
		chrome();
		redraw();
		await pause();
	},
	hover: async (x: number, y: number) => {
		pe("pointermove", x, y);
		await pause();
	},
	click: async (x: number, y: number, o?: any) => {
		pe("pointermove", x, y, o);
		pe("pointerdown", x, y, o);
		pe("pointerup", x, y, o);
		await pause();
	},
	dbl: async (x: number, y: number) => {
		for (let i = 0; i < 2; i++) {
			pe("pointerdown", x, y);
			pe("pointerup", x, y);
		}
		await pause();
	},
	drag: async (x0: number, y0: number, x1: number, y1: number, o?: any, release = true) => {
		pe("pointermove", x0, y0, o);
		pe("pointerdown", x0, y0, o);
		for (let i = 1; i <= 8; i++) pe("pointermove", x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8, o);
		if (release) pe("pointerup", x1, y1, o);
		await pause();
	},
	/** Render through the real audio node into memory (no sound): proves worklet, Blob URL and limiter. */
	selfTest: async (seconds = 3) => {
		const a = new OfflineAudioContext(2, 48000 * seconds, 48000);
		let views = 0;
		const r = await makeNode(a, [{ t: "volume", v: 1 }, { t: "play", from: 0 }], () => views++);
		r.node.connect(a.destination);
		const buf = await a.startRendering();
		await pause();
		const d = buf.getChannelData(0);
		let peak = 0;
		let sum = 0;
		for (const v of d) {
			peak = Math.max(peak, Math.abs(v));
			sum += v * v;
		}
		return { path: r.path, peak: +peak.toFixed(4), rms: +Math.sqrt(sum / d.length).toFixed(4), views };
	},
	info: () => ({ path, beat: view.beat, playing: view.playing, p: { ...view.p }, checks: view.checks, info: htmlInfo }),
};

// ---- start
async function boot(): Promise<void> {
	if (q.get("font") === "live") {
		// check the layout with Max's own font (works in shoot.mjs, which may read local files)
		const f = new FontFace("Ableton Sans", "url(file:///Applications/Max.app/Contents/Resources/C74/fonts/AbletonSans-Medium.otf)", { weight: "500" });
		try {
			document.fonts.add(await f.load());
		} catch (e) {
			console.warn("font=live: " + e);
		}
	}
	const sceneName = q.get("scene") ?? "default";
	Object.assign(view.ui, core.scenes?.[sceneName]?.ui ?? {});
	compile();
	if (only) document.body.classList.add("faceonly");
	else {
		document.title = face.page.title + " — Hocket prototype";
		$("title").textContent = face.page.title;
		$("line").textContent = face.page.line;
		for (const s of ["dev1", "dev2"]) $(s).querySelector("span")!.textContent = face.page.title;
		$("info").style.width = W + "px";
		for (const s of face.page.how.slice(0, 6)) {
			const li = document.createElement("li");
			const sp = document.createElement("span");
			sp.textContent = s;
			li.append(sp);
			$("how").append(li);
		}
		($("guard").firstElementChild as HTMLElement).textContent = "Guaranteed: " + face.page.guarantee;
		select("root", NOTE_NAMES.map((s, i) => [String(i), s]), (v) => setHost({ root: Number(v) }));
		select("scale", Object.keys(SCALES).map((s) => [s, s]), (v) => setHost({ scaleName: v }));
		const names = ["default", ...Object.keys(core.scenes ?? {}).filter((s) => s !== "default")];
		select("scene", names.map((s) => [s, "Scene: " + (core.scenes?.[s]?.note ?? s)]), (v) => loadScene(v));
		$<HTMLSelectElement>("scene").value = names.includes(sceneName) ? sceneName : "default";
		$("play").addEventListener("click", () => {
			$("play").blur();
			view.playing ? stop() : void play();
		});
		$("theme").addEventListener("click", () => setTheme(!view.dark));
		$("vol").addEventListener("input", () => send({ t: "volume", v: volume() }));
		$("bpm").addEventListener("change", () => setHost({ bpm: clip(Number($<HTMLInputElement>("bpm").value) || 120, 40, 240) }));
		addEventListener("keydown", (e) => {
			const tag = (e.target as HTMLElement).tagName;
			if (e.code === "Space" && tag !== "INPUT" && tag !== "SELECT") {
				e.preventDefault();
				view.playing ? stop() : void play();
			}
			if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === "z" || e.key.toLowerCase() === "y") && tag !== "INPUT") {
				e.preventDefault();
				undo(e.key.toLowerCase() === "z" && !e.shiftKey);
			}
		});
		keyboard();
	}
	const sc = core.scenes?.[sceneName];
	const t = q.has("t") ? Number(q.get("t")) : q.has("scene") ? (sc?.t ?? 0) : NaN;
	const th = q.get("theme");
	setTheme(th ? th !== "light" : !matchMedia("(prefers-color-scheme: light)").matches);
	if (Number.isFinite(t)) freeze(t);
	showInfo();
	chrome();
	frame();
	addEventListener("resize", redraw);
	matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change", redraw);
}
void boot();
