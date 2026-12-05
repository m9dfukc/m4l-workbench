// node --test devices/hocket/proto/riffle/*.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { enumerate } from "../frame/engine.ts";
import { cents, checkRender, pitchOf, render, setup } from "../frame/offline.ts";
import { degreeToMidi, inScale, rng, SCALES } from "../frame/util.ts";
import { at, cardAt, core, firstOf, GRIDS, lengthOf, LINES, OUT_TRACK, pick, pitchOfCard, put, resize, TRACK_TIMBRE, velocityOf, type Compiled, type State } from "./core.ts";
import { dsp } from "./dsp.ts";
import { altOf, clickAt, columns, face, preview, shown } from "./face.ts";
import { Engine } from "../frame/engine.ts";
import { Kit, newInter } from "../frame/kit.ts";

const names = ["default", ...Object.keys(core.scenes!)];
const randomLine = (r: () => number, n: number) => Array.from({ length: n }, () => "/\\--"[Math.floor(r() * 4)]).join("");
function randomState(r: () => number): State {
	const lines = [0, 1, 2, 3].map(() => ({ steps: randomLine(r, 4 + Math.floor(r() * 29)), shift: Math.floor(r() * 15) - 7, starts: [0, 1, 2, 3].map(() => Math.floor(r() * 12)) }));
	lines[0].steps = put(lines[0].steps, 0, "/");
	return {
		lines, form: Array.from({ length: 1 + Math.floor(r() * 5) }, () => "ABCD"[Math.floor(r() * 4)]).join("") + "A",
		deck: Array.from({ length: 3 + Math.floor(r() * 10) }, () => Math.floor(r() * 18) - 1 > 15 ? -1 : Math.floor(r() * 16)),
		oct: Array.from({ length: 8 }, () => Math.floor(r() * 5) - 2), mute: [0, 0, 0, 0, 0, 0, 0, 0], syn: [0, 1, 2, 3, 4, 5, 6, 7],
	};
}
function cardsOf(c: Compiled, steps: number, from = 0) {
	const out = [];
	for (let k = from; k < from + steps; k++) {
		const q = cardAt(c, k);
		if (q) out.push(q);
	}
	return out;
}
/** in every bar: the first n turns are n different ones, and the next n, and so on */
function fair(cards: { bar: number; voice: number; m: number }[], n: number, key: "voice" | "m", what: string): number {
	const bars = new Map<number, number[]>();
	for (const q of cards) bars.set(q.bar, [...(bars.get(q.bar) ?? []), q[key]]);
	let g = 0;
	for (const [bar, b] of bars)
		for (let i = 0; i < b.length; i += n, g++) {
			const cut = b.slice(i, i + n);
			assert.equal(new Set(cut).size, cut.length, `${what}: bar ${bar}, round ${i / n}`);
		}
	return g;
}
const rnd = (seed: number) => {
	const r = rng(seed);
	const s = setup(core, "default", { players: 1 + Math.floor(r() * 8), grid: Math.floor(r() * 5), rot: Math.floor(r() * 8), ring: Math.floor(r() * 9), accent: r(), out: Math.floor(r() * 3), line: Math.floor(r() * 5) });
	s.state = randomState(r);
	const keys = Object.keys(SCALES);
	s.host.scaleName = keys[Math.floor(r() * keys.length)];
	s.host.scale = SCALES[s.host.scaleName];
	s.host.root = Math.floor(r() * 12);
	return { s, r, x: { p: s.params, host: s.host }, c: core.compile(s.state, { p: s.params, host: s.host }) };
};

test("the rule: in every bar all synths once before one twice, all tune notes once before one twice (400 random states)", () => {
	let groups = 0;
	for (let i = 0; i < 400; i++) {
		const { c } = rnd(i + 1);
		const cards = cardsOf(c, Math.max(400, c.F * 3));
		groups += fair(cards, c.N, "voice", "synths") + fair(cards, c.M, "m", "tune");
	}
	console.log(`# ${groups} rounds`);
});

test("every note on the scale, every onset on the grid, no synth overlaps itself", () => {
	for (let i = 0; i < 120; i++) {
		const { c, x } = rnd(1000 + i);
		const g = GRIDS[Math.round(x.p.grid)];
		const notes = enumerate(core, c, x, 600 * g);
		const end = new Map<number, number>();
		for (const n of notes) {
			assert.ok(inScale(n.midi, x.host));
			assert.ok(Math.abs(n.beat / g - Math.round(n.beat / g)) < 1e-6);
			assert.ok(n.vel >= 0.15 && n.vel <= 1);
			assert.ok(n.beat >= (end.get(n.voice) ?? -1) - 1e-6, "overlap");
			end.set(n.voice, n.beat + n.len);
		}
	}
});

test("step is a pure function of k, also for negative k, and the loop is right", () => {
	const strip = (q: ReturnType<typeof cardAt>) => q && { hand: q.hand, voice: q.voice, m: q.m, n: q.n, degree: q.degree };
	for (const name of names) {
		const s = setup(core, name);
		const x = { p: s.params, host: s.host };
		const c = core.compile(s.state, x);
		const L = c.F * c.passes;
		for (let k = -40; k < 90; k++) assert.deepEqual(strip(cardAt(c, k)), strip(cardAt(c, k + L)), `${name} step ${k}`);
		const g = core.grid(c, x);
		const a = enumerate(core, c, x, 2 * L * g);
		const f = (n: (typeof a)[0], d: number) => [n.step - d, n.voice, n.midi, +n.len.toFixed(6), +n.vel.toFixed(6)];
		// the very first notes know no note before them, so compare from the second loop on
		const third = enumerate(core, c, x, 3 * L * g).filter((n) => n.step >= 2 * L);
		assert.deepEqual(a.filter((n) => n.step >= L).map((n) => f(n, L)), third.map((n) => f(n, 2 * L)), name);
	}
});

test("gestures keep the rule: pick a thread, pick the first note, rest, resize, players", () => {
	for (let i = 0; i < 300; i++) {
		const { s, x, r } = rnd(3000 + i);
		const c0 = core.compile(s.state, x);
		const li = Math.floor(r() * 4);
		for (let j = 0; j < 6; j++) {
			const L = s.state.lines[li];
			const g = Math.floor(r() * 4);
			const at0 = Math.floor(r() * L.steps.length);
			if (g === 0) s.state.lines[li] = pick(L, at0, c0.B, c0.M, [1, -1, 0][Math.floor(r() * 3)]);
			if (g === 1) s.state.lines[li] = pick(L, at0, c0.B, c0.M, r() < 0.5 ? 1 : -1, Math.floor(r() * c0.M));
			if (g === 2) L.steps = resize(L.steps, 4 + Math.floor(r() * 29));
			if (g === 3) s.params.rot = Math.floor(r() * 8);
		}
		assert.match(s.state.lines[li].steps, /^[/\\-]+$/);
		const c = core.compile(s.state, x);
		const cards = cardsOf(c, 300);
		fair(cards, c.N, "voice", "synths");
		fair(cards, c.M, "m", "tune");
	}
});

test("pick: a thread plays exactly its note, the first note of a bar may be any tune note, nothing outside the bar changes", () => {
	for (let i = 0; i < 300; i++) {
		const { s, x, r } = rnd(4000 + i);
		x.p.line = 1;
		const c0 = core.compile(s.state, x);
		const L = s.state.lines[0];
		const n = L.steps.length;
		const j = Math.floor(r() * n);
		const key = (c: Compiled, k: number) => {
			const q = cardAt(c, k);
			return q ? q.hand + ":" + q.m : null;
		};
		const A = Array.from({ length: n }, (_, k) => key(c0, k));
		const a = at(c0, j);
		const hand = r() < 0.5 ? 1 : -1;
		// the first note of the bar: any tune note; every other step: one of the two threads
		const m = j === firstOf(L.steps, j, c0.B) ? Math.floor(r() * c0.M) : undefined;
		s.state.lines[0] = pick(L, j, c0.B, c0.M, hand, m);
		const c1 = core.compile(s.state, x);
		const q = cardAt(c1, j)!;
		assert.equal(q.hand, hand);
		const start = a.part.starts[a.sec] ?? 0;
		const want = m ?? (hand > 0 ? start + a.u : start - 1 - a.d);
		assert.equal(q.m, ((want % c0.M) + c0.M) % c0.M, `state ${i}, step ${j}`);
		const b0 = j - (j % c0.B);
		for (let k = 0; k < n; k++) if (k < (m === undefined ? j : b0) || k >= b0 + c0.B) assert.equal(key(c1, k), A[k], `state ${i}, step ${k}`);
	}
});

test("edits are local: one step changes nothing outside its bar, and nothing before it", () => {
	for (let i = 0; i < 300; i++) {
		const { s, x, r } = rnd(6000 + i);
		x.p.line = 1;
		const L = s.state.lines[0];
		const n = L.steps.length;
		const key = (c: Compiled, k: number) => {
			const q = cardAt(c, k);
			return q ? q.voice + ":" + q.m : null;
		};
		const c0 = core.compile(s.state, x);
		const A = Array.from({ length: n * 2 }, (_, k) => key(c0, k));
		const j = Math.floor(r() * n);
		L.steps = put(L.steps, j, "/\\-"[Math.floor(r() * 3)]);
		const c1 = core.compile(s.state, x);
		const end = (Math.floor(j / c0.B) + 1) * c0.B;
		for (let k = 0; k < 2 * n; k++) if (k % n < j || k % n >= end) assert.equal(key(c1, k), A[k], `step ${k}, edit at ${j}`);
	}
});

test("edits are small: in the presets an added or erased note changes at most 10 % of the other notes (middle case)", () => {
	const all: number[] = [];
	for (const name of names) {
		const s = setup(core, name);
		const x = { p: s.params, host: s.host };
		const play = (st: State) => new Map(enumerate(core, core.compile(st, x), x, 64).map((n) => [n.step, n.voice + ":" + n.midi]));
		const a = play(s.state);
		const here: number[] = [];
		for (const li of new Set([...s.state.form].map((c) => LINES.indexOf(c))))
			for (let i = 0; i < s.state.lines[li].steps.length; i++)
				for (const to of s.state.lines[li].steps[i] === "-" ? "/\\" : "-") {
					const st = structuredClone(s.state);
					st.lines[li].steps = put(st.lines[li].steps, i, to);
					const b = play(st);
					let diff = 0;
					let n = 0;
					for (const [k, v] of a) if (b.has(k)) (n++, (diff += b.get(k) === v ? 0 : 1));
					here.push(diff / n);
				}
		here.sort((p, q) => p - q);
		assert.ok(here[here.length >> 1] <= 0.1, `${name}: ${here[here.length >> 1]}`);
		all.push(...here);
	}
	all.sort((p, q) => p - q);
	console.log(`# middle ${(all[all.length >> 1] * 100).toFixed(1)} %, nine of ten below ${(all[Math.floor(all.length * 0.9)] * 100).toFixed(0)} %, worst ${(all[all.length - 1] * 100).toFixed(0)} %`);
});

const tonal = names.filter((n) => n !== "drums");
test("presets: tune within 9 scale steps, all synths in one octave, at least half of the steps close", () => {
	const out: string[] = [];
	for (const name of tonal) {
		const s = setup(core, name);
		const d = s.state.deck.filter((v: number) => v >= 0);
		assert.ok(Math.max(...d) - Math.min(...d) <= 9, name);
		assert.equal(new Set(s.state.oct).size, 1, name);
		const x = { p: s.params, host: s.host };
		const notes = enumerate(core, core.compile(s.state, x), x, 64);
		let near = 0;
		for (let i = 1; i < notes.length; i++) {
			const st = Math.abs(notes[i].midi - notes[i - 1].midi);
			const gap = ((notes[i].beat - notes[i - 1].beat) * 60) / s.host.bpm;
			if (st <= 7 || (gap > 0.3 && st <= 12)) near++;
		}
		// the family rule is stricter: at most 7 semitones, whatever the gap
		const strict = notes.slice(1).filter((n, i) => Math.abs(n.midi - notes[i].midi) <= 7).length / (notes.length - 1);
		out.push(`${name} ${((near / (notes.length - 1)) * 100).toFixed(0)}/${(strict * 100).toFixed(0)}`);
		assert.ok(strict >= 0.5, `${name}: ${strict}`);
	}
	console.log("# close steps in %: " + out.join(", "));
});

test("presets have a key goal: root on beat 1 of every second bar, line A ends on the fifth, line B on the root", () => {
	for (const name of tonal) {
		const s = setup(core, name);
		const c = core.compile(s.state, { p: s.params, host: s.host });
		const pc = (q: { degree: number }) => ((degreeToMidi(q.degree, 0, s.host) % 12) + 12) % 12;
		for (let k = 0; k < c.F * 2; k++) {
			const a = at(c, k);
			if (a.si !== 0 || a.bar % 2) continue;
			const q = cardAt(c, k);
			assert.ok(q && !q.blank && pc(q) === s.host.root, `${name}: bar ${a.bar + 1} starts with the root`);
		}
		for (const p of c.parts) {
			if (p.line > 1) continue;
			let end = null;
			for (let i = 0; i < p.len; i++) {
				const q = cardAt(c, p.at + i);
				if (q && !q.blank) end = q;
			}
			assert.equal(pc(end!), (s.host.root + (p.line === 0 ? 7 : 0)) % 12, `${name}: line ${LINES[p.line]} ends right`);
		}
	}
});

/** synth and bar of every note the core really plays, silent ones excluded by the tests' decks */
function play(cc: () => Compiled, x: Parameters<typeof lengthOf>[1], steps: number, before: (k: number) => void) {
	const m = core.memory!(cc(), x);
	const seq: { bar: number; voice: number; m: number }[] = [];
	for (let k = 0; k < steps; k++) {
		before(k);
		const n0 = seq.length;
		core.step(cc(), k, (n) => seq.push({ bar: at(cc(), k).bar, voice: n.voice, m: 0 }), x, m);
		assert.ok(seq.length - n0 <= 1, "two notes in one step");
	}
	return seq;
}
test("live: two keys in any rhythm keep the rule and never play two notes at once", () => {
	for (let i = 0; i < 80; i++) {
		const { s, x, r } = rnd(7000 + i);
		s.state.deck = s.state.deck.map((d) => Math.max(0, d));
		const cc = core.compile(s.state, x);
		fair(play(() => cc, x, 400, () => {
			x.p.padL = r() < 0.4 ? 1 : 0;
			x.p.padR = r() < 0.4 ? 1 : 0;
		}), cc.N, "voice", `state ${i}`);
	}
});

test("edits while it plays keep every bar fair", () => {
	for (let i = 0; i < 80; i++) {
		const { s, x, r } = rnd(9000 + i);
		s.state.deck = s.state.deck.map((d) => Math.max(0, d));
		let c = core.compile(s.state, x);
		fair(play(() => c, x, 400, () => {
			if (r() > 0.2) return;
			const L = s.state.lines[Math.floor(r() * 4)];
			const j = Math.floor(r() * L.steps.length);
			L.steps = put(L.steps, j, "/\\-"[Math.floor(r() * 3)]);
			if (r() < 0.3) L.starts[Math.floor(r() * 4)] = Math.floor(r() * 12);
			c = core.compile(s.state, x);
		}), c.N, "voice", `state ${i}`);
	}
});

test("keys: a held key plays its thread on every step and leaves the part as it was", () => {
	const s = setup(core, "default", { line: 1 });
	const x = { p: s.params, host: s.host };
	const before = JSON.stringify(s.state);
	const c = core.compile(s.state, x);
	const m = core.memory!(c, x);
	const got: { hand: number; key: number }[] = [];
	for (let k = 0; k < 64; k++) {
		x.p.padR = k >= 8 && k < 16 ? 1 : 0;
		x.p.padL = k >= 24 && k < 28 ? 1 : 0;
		core.step(c, k, (n) => void (got[k] = { hand: n.x![0], key: n.x![7] }), x, m);
	}
	for (let k = 8; k < 16; k++) assert.deepEqual(got[k], { hand: 1, key: 1 }, `step ${k}`);
	for (let k = 24; k < 28; k++) assert.deepEqual(got[k], { hand: -1, key: 1 }, `step ${k}`);
	assert.equal(JSON.stringify(s.state), before);
});

test("drums: kick on 1, snare on 2 and 4, every bar of line A", () => {
	const s = setup(core, "drums");
	const x = { p: s.params, host: s.host };
	const c = core.compile(s.state, x);
	const n = enumerate(core, c, x, 16).filter((q) => q.step < 16);
	assert.equal(n.filter((q) => q.voice === 2).map((q) => q.step).join(), "4,12");
	assert.equal(n[0].step, 0);
	assert.equal(n[0].voice, 0);
});

test("a held chord moves every card to a chord tone, at most a tritone away", () => {
	const s = setup(core, "chord");
	const pcs = s.host.held.map((m) => m % 12);
	for (let d = 0; d < 16; d++)
		for (let o = -2; o <= 2; o++) {
			const p = pitchOfCard(d, o, s.host);
			const w = pitchOfCard(d, o, { ...s.host, held: [] });
			assert.ok(pcs.includes(((p % 12) + 12) % 12));
			assert.ok(Math.abs(p - w) <= 6);
		}
});

test("note lengths: Long and fixed lengths never last past the same player's next turn", () => {
	const s = setup(core, "default");
	for (const ring of [2, 5, 7, 8]) {
		const x = { p: { ...s.params, ring }, host: s.host };
		const c = core.compile(s.state, x);
		for (const q of cardsOf(c, 128)) {
			const L = lengthOf(c, x, q);
			for (let j = 1; j < L; j++) {
				const o = cardAt(c, q.k + j);
				if (o) assert.notEqual(o.voice, q.voice);
			}
		}
	}
});

test("one synth: on Out = Track every player is the same stand-in, and player 1 plays loudest", () => {
	const s = setup(core, "default");
	assert.equal(s.params.out, OUT_TRACK);
	const x = { p: s.params, host: s.host };
	const c = core.compile(s.state, x);
	const notes = enumerate(core, c, x, 16);
	assert.ok(notes.every((n) => n.x[5] === TRACK_TIMBRE));
	for (let p = 1; p < c.N; p++) assert.ok(velocityOf(c, x, { voice: p }) < velocityOf(c, x, { voice: p - 1 }));
	for (const n of notes) assert.equal(n.vel, velocityOf(c, x, { voice: n.voice }));
	x.p.accent = 0;
	assert.equal(velocityOf(c, x, { voice: 0 }), velocityOf(c, x, { voice: c.N - 1 }));
	// on ports each player keeps its own stand-in
	x.p.out = 2;
	assert.ok(new Set(enumerate(core, core.compile(s.state, x), x, 16).map((n) => n.x[5])).size > 1);
});

test("Ring = One voice: a note has ended when the next one starts", () => {
	for (let i = 0; i < 120; i++) {
		const { c, x } = rnd(11000 + i);
		x.p.ring = 0;
		const n = enumerate(core, c, x, 100);
		for (let j = 1; j < n.length; j++) assert.ok(n[j - 1].beat + n[j - 1].len <= n[j].beat + 1e-6, `state ${i}, note ${j}`);
	}
});

// ---- the face, drawn on a fake canvas: every zone is there, so the gestures can be tested without a browser
function desk(name: string, o: Record<string, unknown> = {}) {
	const s = setup(core, name);
	const defs = Object.fromEntries(core.params.map((d) => [d.id, d]));
	const v: any = {
		s: s.state, p: s.params, host: s.host, ui: { line: 0 }, dark: true, playing: false, beat: 0, step: -1, voices: [], disp: new Float32Array(32), notes: [], checks: [], defs,
		set: (id: string, n: number) => ((v.p[id] = n), fresh()), edit: (f: (st: State) => void) => (f(v.s), fresh()), info() {}, redraw() {}, ...o,
	};
	const g: any = new Proxy({}, { get: (_t, key) => (key === "measureText" ? (q: string) => ({ width: q.length * 5.5 }) : () => {}), set: () => true });
	const k = new Kit(g, v, 720, newInter());
	const fresh = () => {
		v.c = core.compile(v.s, { p: v.p, host: v.host });
		v.grid = core.grid(v.c, { p: v.p, host: v.host });
	};
	fresh();
	const draw = () => ((k.zones = []), face.draw(k, v), k);
	const zone = (id: string) => draw().zones.find((z) => z.id === id)!;
	return { v, k, draw, zone };
}
const ev = (x: number, y: number, e: object = {}) => ({ type: "down", x, y, x0: x, y0: y, dx: 0, dy: 0, shift: false, alt: false, cmd: false, ...e }) as any;

test("form letters: no drag changes anything; click shows a part, a second click opens the list; no line is ever lost", () => {
	for (const name of names) {
		const { v, zone, k } = desk(name);
		const before = JSON.stringify(v.s);
		for (let i = 0; i < 4; i++)
			for (const dy of [8, 40, -40]) {
				const z = zone("form" + i);
				z.down?.(ev(z.x + 5, z.y + 5));
				for (let j = 1; j <= 8; j++) z.drag?.(ev(z.x + 5, z.y + 5 + (dy * j) / 8, { y0: z.y + 5, dy: dy / 8 }));
				k.inter.popup = null;
				z.up?.(ev(z.x + 5, z.y + 5 + dy));
				z.dbl?.(ev(z.x + 5, z.y + 5));
			}
		assert.equal(JSON.stringify(v.s), before, name);
	}
	const { v, zone, k } = desk("default");
	const lines = JSON.stringify(v.s.lines);
	zone("form2").down!(ev(0, 0));
	assert.equal(v.ui.line, 1, "a click on B shows B");
	assert.equal(k.inter.popup, null, "and opens nothing");
	const list = (slot: number, n: number) => {
		zone("form" + slot).down!(ev(0, 0));
		if (!k.inter.popup) zone("form" + slot).down!(ev(0, 0));
		k.inter.popup!.set(n);
		k.inter.popup = null;
	};
	list(1, 2);
	assert.equal(v.s.form, "ACBA");
	list(1, 4);
	assert.equal(v.s.form, "ABA");
	list(3, 3);
	assert.equal(v.s.form, "ABAD");
	for (let i = 0; i < 6; i++) list(0, 4);
	assert.equal(v.s.form.length, 1); // the last one stays
	assert.equal(JSON.stringify(v.s.lines), lines);
});

test("family layout: picture 4..584, text column 600..712, at most 10 rows, targets at least 13 px, tune columns 12 px at 12 notes", () => {
	for (const name of names) {
		const { v, draw } = desk(name);
		const z = draw().zones;
		assert.equal(new Set(z.map((q) => q.id)).size, z.length, "every zone has its own name");
		for (const q of z) {
			assert.ok(q.w >= 13 && q.h >= 13, `${name}: ${q.id} ${q.w}x${q.h}`);
			assert.ok(q.x >= 4 && q.x + q.w <= 712 && q.y >= 4 && q.y + q.h <= 164, `${name}: ${q.id}`);
			assert.ok(q.x + q.w <= 584 || q.x >= 600, `${name}: ${q.id} in the gap`);
			assert.ok(q.title && q.text, `${name}: ${q.id} has an Info text`);
		}
		assert.ok(new Set(z.filter((q) => q.x >= 600).map((q) => Math.floor((q.y - 4) / 16))).size <= 10);
		const tune = z.find((q) => q.id === "tune")!;
		assert.ok(tune.w / 12 >= 12);
		v.s.deck = Array.from({ length: 12 }, (_, i) => i % 9);
	}
});

test("an empty part says in one sentence what to do", () => {
	const { v, k, draw } = desk("default");
	const said: string[] = [];
	k.text = ((q: string) => void said.push(q)) as never;
	v.s.lines[0].steps = "-".repeat(32);
	v.c = core.compile(v.s, { p: v.p, host: v.host });
	draw();
	assert.ok(said.some((q) => q === "Drag to draw a melody; it follows the two threads."));
});

test("no hidden mode: the field shows the part you chose, also while another part plays", () => {
	const { v, zone } = desk("default"); // AABA, 32 steps each
	assert.equal(shown(v).line, 0);
	v.step = 70; // in B
	v.beat = 70 * 0.25;
	assert.equal(shown(v).line, 0, "A stays on show while B plays");
	assert.equal(shown(v).live, false);
	assert.equal(shown(v).k0, 96, "and shows the A that comes next");
	v.step = 40; // the second A
	assert.equal(shown(v).live, true);
	assert.equal(shown(v).k0, 32);
	zone("form2").down!(ev(0, 0));
	assert.equal(shown(v).line, 1, "click B: B is on show");
	v.step = 10;
	assert.equal(shown(v).line, 1, "and stays while A plays");
	// the field says when the part on show plays, and inverts no player
	const d = desk("default");
	d.v.step = 70;
	d.v.beat = 70 * 0.25;
	const said: string[] = [];
	const inv: number[] = [];
	d.k.text = ((q: string) => void said.push(q)) as never;
	d.k.rect = ((x: number, y: number, w: number, h: number, col: string) => void (y === 148 && h === 16 && col === d.k.t.ink && inv.push(x))) as never;
	d.draw();
	assert.ok(said.includes("Part A plays next: bars 7–8"), said.join("|"));
	assert.equal(inv.length, 0, "no inverted player");
});

test("pointing shows what a click will do: the preview is exactly the part after the click", () => {
	for (const name of ["default", "interlock", "bows", "ternary"]) {
		for (const step of [-1, 9]) {
			const base = desk(name);
			base.v.step = step;
			base.v.beat = Math.max(0, step) * base.v.grid;
			const { s, n } = shown(base.v);
			let seen = 0;
			for (let i = 0; i < n; i += 3)
				for (let y = 22; y < 146; y += 5) {
					const x = 168 + i * s + Math.floor(s / 2);
					const pv = preview(base.v, x, y);
					const a = clickAt(base.v, x, y);
					assert.equal(!!pv, !!a);
					if (!a) continue;
					// click on a fresh desk at the same point
					const d = desk(name);
					d.v.step = step;
					d.v.beat = base.v.beat;
					d.zone("field").down!(ev(x, y));
					d.zone("field").up!(ev(x, y));
					assert.deepEqual(columns(d.v).map((q) => [q.t, q.m, q.voice]), pv!.map((q) => [q.t, q.m, q.voice]), `${name} ${step} col ${i} y ${y}`);
					seen++;
				}
			assert.ok(seen > 10, name);
			assert.equal(JSON.stringify(base.v.s), JSON.stringify(desk(name).v.s), "pointing changes nothing");
		}
	}
});

test("every note shows its alternative as an outline; a click on the outline plays it", () => {
	const yOf = (v: any, m: number) => 20 + 128 - 8 * (Math.round(v.c.deck[m] + shown(v).part.shift) + 3) - 4;
	for (const name of ["default", "trio", "octave"]) {
		const { v } = desk(name);
		const { s } = shown(v);
		const cols = columns(v);
		let n = 0;
		for (let i = 0; i < cols.length; i++) {
			const o = altOf(v, cols[i]);
			if (o < 0) continue;
			n++;
			const d = desk(name);
			const x = 168 + i * s + Math.floor(s / 2);
			d.zone("field").down!(ev(x, yOf(v, o)));
			d.zone("field").up!(ev(x, yOf(v, o)));
			assert.equal(columns(d.v)[i].m, o, `${name} col ${i}`);
		}
		assert.ok(n > cols.filter((q) => q.m >= 0).length / 2, `${name}: most notes have an outline`);
	}
});

test("the field shows what will play: every note drawn is the note the engine plays, one first note per bar", () => {
	for (const name of names) {
		for (const step of [-1, 5, 37, 100]) {
			const { v } = desk(name);
			v.step = step;
			v.beat = Math.max(0, step) * v.grid;
			const { k0, n } = shown(v);
			const cols = columns(v);
			const x = { p: v.p, host: v.host };
			const all = enumerate(core, v.c, x, (k0 + n + 1) * v.grid);
			const at0 = new Map(all.map((q) => [q.step, q]));
			for (const q of cols) {
				const e = at0.get(q.k);
				if (q.m >= 0) {
					assert.ok(e, `${name} @${step}: step ${q.k} drawn but not played`);
					assert.equal(e.voice, q.voice, `${name} @${step}: player at step ${q.k}`);
					assert.equal(e.midi, pitchOfCard(q.degree, v.c.oct[q.voice], v.host), `${name} @${step}: pitch at step ${q.k}`);
				} else assert.ok(!e, `${name} @${step}: step ${q.k} played but not drawn`);
			}
			const bars = new Map<number, number>();
			for (const q of cols) if (q.fan) bars.set(q.a.sec, (bars.get(q.a.sec) ?? 0) + 1);
			assert.equal(bars.size, new Set(cols.map((q) => q.a.sec)).size, name);
			assert.ok([...bars.values()].every((c) => c === 1), name);
		}
	}
});

test("the field: click a thread, its note plays here; click the note, rest; click a mark on the first note, the bar starts there", () => {
	const yOf = (deg: number) => 20 + 128 - 8 * (Math.round(deg) + 3) - 4;
	const { v, zone } = desk("default");
	const sx = 168;
	const s = shown(v).s;
	const X = (i: number) => sx + i * s + Math.floor(s / 2);
	const deg = (m: number) => v.c.deck[m] + shown(v).part.shift;
	// a step that plays, not the first note of its bar, with two threads at different pitches
	let i = columns(v).findIndex((q) => q.m >= 0 && !q.fan && v.c.deck[q.f] !== v.c.deck[q.b]);
	const i0 = i;
	assert.ok(i > 0);
	let q = columns(v)[i];
	const other = q.t > 0 ? q.b : q.f;
	zone("field").down!(ev(X(i), yOf(deg(other))));
	zone("field").up!(ev(X(i), yOf(deg(other))));
	assert.equal(columns(v)[i].m, other, "the other thread plays");
	q = columns(v)[i];
	zone("field").down!(ev(X(i), yOf(deg(q.m))));
	zone("field").up!(ev(X(i), yOf(deg(q.m))));
	assert.equal(columns(v)[i].t, 0, "a click on the note: rest");
	// the first note of bar 2: any tune note (a click on the note itself rests it)
	for (let m = 0; m < v.c.M; m++) {
		const d = desk("default");
		const f = columns(d.v).findIndex((q) => q.fan && q.a.sec === 1);
		if (v.c.deck[columns(d.v)[f].m] === v.c.deck[m]) continue;
		d.zone("field").down!(ev(X(f), yOf(deg(m))));
		d.zone("field").up!(ev(X(f), yOf(deg(m))));
		const c = columns(d.v)[f];
		assert.equal(d.v.c.deck[c.m], v.c.deck[m], `mark ${m}`);
		assert.ok(c.fan);
	}
	// a press on a note waits: drag it up or down onto the other thread = that thread plays; drag it sideways = it rests
	{
		const d = desk("default");
		const j = columns(d.v).findIndex((q) => q.m >= 0 && !q.fan && d.v.c.deck[q.f] !== d.v.c.deck[q.b]);
		const p = columns(d.v)[j];
		const to = p.t > 0 ? p.b : p.f;
		d.zone("field").down!(ev(X(j), yOf(deg(p.m))));
		d.zone("field").drag!(ev(X(j), yOf(deg(to))));
		d.zone("field").up!(ev(X(j), yOf(deg(to))));
		assert.equal(columns(d.v)[j].m, to, "a note dragged onto the other thread plays that thread");
		const e = desk("default");
		e.zone("field").down!(ev(X(j), yOf(deg(p.m))));
		e.zone("field").drag!(ev(X(j) + s, yOf(deg(p.m))));
		e.zone("field").up!(ev(X(j) + s, yOf(deg(p.m))));
		assert.equal(columns(e.v)[j].t, 0, "a note dragged sideways rests");
	}
	// drawing: while the button is down the field already shows every drawn note
	{
		const d = desk("default");
		const f = columns(d.v).findIndex((q) => q.fan && q.a.sec === 1);
		const y = yOf(deg(columns(d.v)[f].m));
		const empty = columns(d.v).findIndex((q, j) => j > f && !q.t);
		d.zone("field").down!(ev(X(empty), y));
		d.zone("field").drag!(ev(X(columns(d.v).length - 1), y));
		const bar2 = columns(d.v).filter((q, j) => j >= empty);
		assert.ok(bar2.every((q) => q.t !== 0), "every step from the press on plays, before the button is up");
		d.zone("field").up!(ev(X(columns(d.v).length - 1), y));
	}
	// the other bar did not change
	const a = desk("default");
	const bar = columns(v)[i0].a.sec;
	const outside = (cs: ReturnType<typeof columns>) => cs.filter((q) => q.a.sec !== bar).map((q) => q.m);
	assert.deepEqual(outside(columns(v)), outside(columns(a.v)));
});

test("clean drawing: only rectangles and text on whole pixels, no slanted strokes", () => {
	for (const name of names) {
		for (const step of [-1, 9]) {
			const { v, k } = desk(name);
			v.step = step;
			v.beat = Math.max(0, step) * v.grid;
			const calls: unknown[][] = [];
			k.g = new Proxy({}, { get: (_t, key) => (key === "measureText" ? (q: string) => ({ width: q.length * 5.5 }) : (...a: unknown[]) => void calls.push([key, ...a])), set: () => true }) as never;
			k.zones = [];
			face.draw(k, v);
			for (const [fn, ...a] of calls) {
				assert.ok(!["lineTo", "moveTo", "arc", "stroke", "roundRect"].includes(fn as string), `${name}: ${String(fn)}`);
				if (fn === "rect" || fn === "fillRect" || fn === "fillText") for (const n of a.filter((q) => typeof q === "number")) assert.ok(Number.isInteger(n), `${name}: ${String(fn)} ${a.join(",")}`);
			}
		}
	}
});

test("compile leaves the state alone", () => {
	const s = setup(core);
	const before = JSON.stringify(s.state);
	core.compile(s.state, { p: s.params, host: s.host });
	assert.equal(JSON.stringify(s.state), before);
});

test("every check passes on every scene, engine = logic, onsets sample exact", () => {
	for (const name of names) {
		const bad = checkRender(render(core, dsp, setup(core, name), { bars: 4 })).filter((c) => !c.ok);
		assert.deepEqual(bad, [], name);
	}
});

test("pitch of the stand-in synths", () => {
	for (let v = 0; v < 8; v++) {
		const s = setup(core, "default", { voices: 8, right: 5, left: 5, grid: 0, one: 0, rot: 0 });
		s.state.deck = [4, 5, 6];
		s.state.lines[0].steps = "/-------";
		s.state.lines[0].starts = [0, 0, 0, 0];
		s.state.form = "A";
		s.state.oct = [0, 0, 0, 0, 0, 0, 0, 0];
		s.state.syn = [v, v, v, v, v, v, v, v];
		const r = render(core, dsp, s, { bars: 2, raw: true });
		for (const n of r.log.slice(0, 2)) {
			const mono = r.L.map((l, i) => l + r.R[i]);
			const hz = pitchOf(mono, n.at + 9600, 8192, 48000);
			assert.ok(Math.abs(cents(hz, n.hz)) < 6, `synth ${v}: ${hz} against ${n.hz}`);
		}
	}
});
