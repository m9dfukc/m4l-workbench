// Preview of the device without Max: the built stringline_face.js and stringline_paint_row.js run in a page with stand-ins for
// Max's objects (mgraphics on a canvas, Buffer, Task, Dict), and the real engine code runs in gen_interp.ts behind them.
// Time is simulated. Used by make_preview.mjs. Shows the drawing code and the gestures; it cannot show how Max draws text.
import { load } from "../../js/test/gen_interp.ts";
import { HEAD_SIZE, PAGES_SIZE, PLAN_SIZE } from "../../js/src/table_model.ts";

declare const __GENEXPR__: string;
declare const __FACE__: string;
declare const __ROW__: string;

const q = new URLSearchParams(location.search);
const dark = q.get("theme") !== "light";
const W = 720;
const H = 169;
const SR = 4000;
const VS = 16;

function mgraphicsOn(cv: CanvasRenderingContext2D, w: number, h: number): any {
	let size = 9.5;
	const font = () => (cv.font = `500 ${size}px "Ableton Sans"`);
	return {
		size: [w, h], init() {}, redraw() {}, relative_coords: 0, autofill: 0,
		set_source_rgba(r: number, g: number, b: number, a: number) {
			const c = `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`;
			cv.fillStyle = c;
			cv.strokeStyle = c;
		},
		rectangle(x: number, y: number, a: number, b: number) {
			cv.rect(x, y, a, b);
		},
		fill() {
			cv.fill();
			cv.beginPath();
		},
		stroke() {
			cv.stroke();
			cv.beginPath();
		},
		move_to(x: number, y: number) {
			cv.moveTo(x, y);
			(this as any).at = [x, y];
		},
		line_to(x: number, y: number) {
			cv.lineTo(x, y);
		},
		set_line_width(x: number) {
			cv.lineWidth = x;
		},
		set_line_cap(s: string) {
			cv.lineCap = s as CanvasLineCap;
		},
		set_line_join(s: string) {
			cv.lineJoin = s as CanvasLineJoin;
		},
		select_font_face() {},
		set_font_size(s: number) {
			size = s;
		},
		show_text(s: string) {
			font();
			cv.textAlign = "left";
			cv.textBaseline = "alphabetic";
			const at = (this as any).at;
			cv.fillText(s, at[0], at[1]);
			cv.beginPath();
		},
		text_measure(s: string) {
			font();
			return [cv.measureText(s).width, size];
		},
	};
}

// ---- the stand-ins for Max
let clock = 1e6;
const tasks: { fn: () => void; at: number; interval: number; on: boolean }[] = [];
class Task {
	private t: (typeof tasks)[number];
	interval = 10;
	constructor(fn: () => void) {
		this.t = { fn, at: 0, interval: 10, on: false };
		tasks.push(this.t);
	}
	repeat() {
		this.t.interval = this.interval;
		this.t.at = clock + this.interval;
		this.t.on = true;
	}
	cancel() {
		this.t.on = false;
	}
}
const bufs: Record<string, Float32Array> = { plan: new Float32Array(PLAN_SIZE), pages: new Float32Array(PAGES_SIZE), head: new Float32Array(HEAD_SIZE) };
class Buf {
	private a: Float32Array;
	constructor(name: string) {
		this.a = bufs[name];
	}
	peek(_ch: number, at: number, n: number) {
		return Array.from(this.a.subarray(at, at + n));
	}
	poke(_ch: number, at: number, v: number | number[]) {
		if (typeof v === "number") this.a[at] = v;
		else this.a.set(v, at);
	}
	framecount() {
		return this.a.length;
	}
}
const dicts: Record<string, any> = {};
let dictN = 0;
class Dict {
	name: string;
	constructor(name?: string) {
		this.name = name ?? "u" + ++dictN;
	}
	parse(s: string) {
		dicts[this.name] = JSON.parse(s);
	}
	get(k: string) {
		return dicts[this.name]?.[k];
	}
}
const max = { getcolor: (id: string) => (id === "live_control_fg" ? (dark ? [0.82, 0.82, 0.82, 1] : [0.07, 0.07, 0.07, 1]) : [0.5, 0.5, 0.5, 1]) };
const values: Record<string, number> = { steps: 2, grid: 1, voice: 0, hlen: 0, tone: 50, strike: 40, decay: 1.4, line: 0, scale: 3, root: 2 };
let info = ["", ""];
const box = {
	setboxattr(k: string, v: string) {
		if (k === "annotation") info[1] = v;
		else info[0] = v;
	},
};
const eng = load(__GENEXPR__, { slplan: bufs.plan, slpages: bufs.pages, slhead: bufs.head }, SR, VS);
const log: any[] = [];
let face: any;
function outlet(o: number, ...a: any[]): void {
	log.push([o, ...a]);
	if (o === 0) eng.params[a[0]] = a[1];
	else if (o === 1) {
		values[a[0]] = a[1];
		if (["tone", "strike", "decay"].indexOf(a[0]) < 0) face.param(a[0], a[1]);
	} else face.dictionary(a[1]);
}
const cv = document.createElement("canvas");
const scale = devicePixelRatio;
cv.width = W * scale;
cv.height = H * scale;
cv.style.cssText = `width:${W}px;height:${H}px;display:block`;
document.body.style.margin = "0";
document.body.append(cv);
const g = cv.getContext("2d", { alpha: false })!;
const now = { now: () => clock };
const handlers = "buffers param livescale liveroot note stored dictionary ready diag onclick ondblclick ondrag onidle onidleout paint".split(" ");
const errors: string[] = [];
const run = (code: string, mg: any, b: any, names: string[]) =>
	new Function("inlets", "outlets", "mgraphics", "max", "box", "Task", "Buffer", "Dict", "outlet", "post", "error", "Date", code + `;return {${names.join(",")}};`)(1, 3, mg, max, b, Task, Buf, Dict, outlet, (s: string) => console.log(s), (s: string) => {
		errors.push(s);
		console.error(s);
	}, now);

// ---- transport
let playing = false;
let pos = 0;
let bpm = 120;
const ins = [0, 1, 2, 3].map(() => new Float64Array(VS));
const outs = [0, 1, 2, 3].map(() => new Float64Array(VS));
function go(beats: number): void {
	const spb = (60 * SR) / bpm;
	for (let left = beats * spb; left > 0; left -= VS) {
		const at = pos;
		for (let s = 0; s < VS; s++) {
			ins[0][s] = pos - Math.floor(pos);
			ins[1][s] = at;
			ins[2][s] = playing ? 1 : 0;
			ins[3][s] = spb;
			if (playing) pos += 1 / spb;
		}
		eng.run(ins, outs, VS);
		clock += (1000 * VS) / SR;
		for (const t of tasks) if (t.on && clock >= t.at) {
			t.at += t.interval;
			t.fn();
		}
	}
}
// ---- the native rows (their rectangles as in scripts/bootstrap_shell.py)
const rows: [string, string, string][] = [["One Voice", "voice", "live.text"], ["Hold For", "hlen", "live.numbox"], ["Tone", "tone", "live.numbox"], ["Strike", "strike", "live.numbox"], ["Decay", "decay", "live.numbox"]];
function draw(): void {
	g.setTransform(scale, 0, 0, scale, 0, 0);
	g.fillStyle = dark ? "#363636" : "#a5a5a5";
	g.fillRect(0, 0, W, H);
	g.beginPath();
	face.paint();
	rows.forEach(([short, id, cls], i) => {
		g.setTransform(scale, 0, 0, scale, 604 * scale, (84 + 16 * i) * scale);
		g.beginPath();
		const b = { maxclass: cls, getattr: (k: string) => (k === "_parameter_shortname" ? short : null), setattr() {}, getvalueof: () => values[id] };
		run(__ROW__, mgraphicsOn(g, 112, 16), b, ["paint"]).paint();
	});
}
const api = {
	go, draw, log, errors, values, eng, info: () => info, dicts,
	face: () => face,
	play(at = pos) {
		pos = at;
		go(0.1);
		playing = true;
	},
	stop() {
		playing = false;
		go(0.1);
	},
	tempo(x: number) {
		bpm = x;
	},
	line(i: number) {
		face.param("line", i);
	},
	hover(x: number, y: number) {
		face.paint(); // Max paints between two mouse events; the click areas come from the painting
		face.onidle(x, y, 0, 0, 0, 0, 0, 0);
	},
	press(x: number, y: number, dbl = false) {
		clock += dbl ? 100 : 1000;
		face.paint();
		face.onidle(x, y, 0, 0, 0, 0, 0, 0);
		face.onclick(x, y, 1, 0, 0, 0, 0, 0);
	},
	release(x: number, y: number) {
		face.ondrag(x, y, 0, 0, 0, 0, 0, 0);
		face.paint();
	},
	click(x: number, y: number) {
		api.press(x, y);
		api.release(x, y);
	},
	drag(x0: number, y0: number, x1: number, y1: number, release = true) {
		api.press(x0, y0);
		for (let i = 1; i <= 8; i++) face.ondrag(x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8, 1, 0, 0, 0, 0, 0);
		if (release) api.release(x1, y1);
	},
	ok(want = 0) {
		if (errors.length !== want) throw new Error(errors.join(" | "));
	},
};
(window as any).S = api;
(window as any).ready = new FontFace("Ableton Sans", "url(file:///Applications/Max.app/Contents/Resources/C74/fonts/AbletonSans-Medium.otf)").load().then((f) => {
	(document as any).fonts.add(f);
	face = run(__FACE__, mgraphicsOn(g, W, H), box, handlers);
	face.buffers("plan", "pages", "head");
	for (const k of ["steps", "grid", "voice", "hlen", "line", "scale", "root"]) face.param(k, values[k]);
	face.livescale(0, 2, 3, 5, 7, 9, 10);
	face.liveroot(2);
	face.ready();
	go(0.2);
});
