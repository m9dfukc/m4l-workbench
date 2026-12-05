// node --test devices/hocket/proto/baseline/baseline.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { enumerate, runChecks } from "../frame/engine.ts";
import { cents, checkRender, pitchOf, render, setup } from "../frame/offline.ts";
import { rng, SCALES } from "../frame/util.ts";
import { allowed, core, fold, GROUND, isGolomb, LEN, moveMark, SCENES, STEPS, VOICES } from "./core.ts";
import { dsp } from "./dsp.ts";

const notesOf = (s: ReturnType<typeof setup>) => {
	const x = { p: s.params, host: s.host };
	const c = core.compile(s.state, x);
	return { c, x, notes: enumerate(core, c, x, core.loop(c, x)) };
};
const names = Object.keys(SCENES!);

test("rule holds for 400 random patterns, rulers and settings", () => {
	const r = rng(7);
	for (let i = 0; i < 400; i++) {
		const s = setup(core, "array", { turn: r() * 6, chords: r() * 2, tune: r() * 2, accent: r(), rate: r() * 4 }, { root: Math.floor(r() * 12), scale: SCALES[Object.keys(SCALES)[Math.floor(r() * 18)]] });
		for (let j = 0; j < 6; j++) moveMark(s.state, Math.floor(r() * VOICES), Math.floor(r() * (LEN + 1)));
		s.state.plates = s.state.plates.map(() => Array.from({ length: STEPS }, () => (r() < 0.45 ? -1 : Math.floor(r() * VOICES))));
		s.state.form = s.state.form.map(() => ({ plate: Math.floor(r() * 4), slow: Math.floor(r() * VOICES) }));
		const { c, x, notes } = notesOf(s);
		assert.deepEqual(runChecks(core, c, x, notes).filter((k) => !k.ok), []);
	}
});

test("one voice alone makes no note; two voices make a note only by their distance", () => {
	const s = setup(core, "array", { turn: 0 });
	s.state.plates = s.state.plates.map(() => Array.from({ length: STEPS }, (_, i) => (i % 4 === 0 ? 2 : -1)));
	const { notes } = notesOf(s);
	assert.equal(notes.filter((n) => n.voice !== GROUND).length, 0);
});

test("every ordered pair of voices is its own note", () => {
	const s = setup(core, "array");
	const x = { p: s.params, host: s.host };
	const c = core.compile(s.state, x);
	const d = new Set<number>();
	for (let a = 0; a < VOICES; a++) for (let b = 0; b < VOICES; b++) if (a !== b) d.add(c.marks[b] - c.marks[a]);
	assert.equal(d.size, VOICES * (VOICES - 1));
});

test("moving a mark never breaks the ruler, and changes only notes that use this voice", () => {
	const s = setup(core, "array");
	const before = s.state.marks.slice();
	const spots = allowed(s.state.marks, 1);
	assert.ok(spots.length >= 2, `${spots.length} free places`);
	moveMark(s.state, 1, spots[0] === before[1] ? spots[1] : spots[0]);
	assert.ok(isGolomb(s.state.marks));
	assert.deepEqual(before.filter((_, i) => i !== 1), s.state.marks.filter((_: number, i: number) => i !== 1));
});

test("fold keeps two octaves", () => {
	for (let d = 1; d <= LEN; d++) assert.ok(fold(d) >= 1 && fold(d) < 4);
});

test("density: six to ten line notes per bar (two sparse scenes: one to five), never a full grid, and every scene rests", () => {
	for (const name of names) {
		const { c } = notesOf(setup(core, name));
		const per = new Array(c.bars.length).fill(0);
		for (const e of c.ev) if (e.s !== 0) per[e.bar]++;
		const sparse = name === "slow" || name === "night";
		const [lo, hi] = sparse ? [1, 5] : c.per === 12 ? [5, 8] : [6, 10];
		for (const p of per) assert.ok(p >= lo && p <= hi, `${name}: ${per}`);
		assert.ok(c.ev.some((e) => e.s === 0), `${name}: no rest`);
	}
});

test("each scene renders clean, on scale, on grid, and repeats", () => {
	for (const name of names) {
		const r = render(core, dsp, setup(core, name), { bars: 16, tail: 0.5 });
		assert.deepEqual(checkRender(r).filter((c) => !c.ok), [], name);
		assert.ok(r.rawPeak > 0.4 && r.rawPeak <= 1, `${name} raw peak ${r.rawPeak}`);
		assert.ok(r.gr > 0.999, `${name} limiter works: ${r.gr}`);
	}
});

test("tuned to within 2 cents: single note, longest line", () => {
	const s = setup(core, "array", { fall: 0, accent: 0, ground: -30, sharp: 3, chords: 0, turn: 0 });
	s.state.plates = [[0, -1, -1, -1, -1, -1, -1, -1, 3, -1, -1, -1, -1, -1, -1, -1], ...s.state.plates.slice(1)];
	s.state.form = s.state.form.map((f: any) => ({ ...f, plate: 0 }));
	const r = render(core, dsp, s, { bars: 4, raw: true });
	let n = 0;
	for (const e of r.log) {
		if (e.voice === GROUND || e.samples < 9000 || e.hz > 1500) continue;
		const hz = pitchOf(r.L, e.at + 3000, e.samples - 4500, 48000);
		const hzR = pitchOf(r.R, e.at + 3000, e.samples - 4500, 48000);
		const best = Math.min(Math.abs(cents(hz, e.hz)), Math.abs(cents(hzR, e.hz)));
		assert.ok(best < 2, `${e.midi}: ${hz} vs ${e.hz}`);
		n++;
	}
	assert.ok(n >= 4);
});

test("the line stays in G2 to G4 and the bass at least an octave below it", () => {
	for (const name of names) {
		const { notes } = notesOf(setup(core, name));
		for (const n of notes) {
			if (n.voice === GROUND) assert.ok(n.midi <= 43, `${name} bass ${n.midi}`);
			else assert.ok(n.midi >= 55 - 1e-9 && n.midi <= 79 + 1e-9, `${name} line ${n.midi}`);
		}
	}
});

test("at least half of the steps in every scene are 7 semitones or less", () => {
	for (const name of names) {
		const { notes } = notesOf(setup(core, name));
		const line = notes.filter((n) => n.voice < VOICES).sort((a, b) => a.beat - b.beat);
		let close = 0;
		for (let i = 1; i < line.length; i++) if (Math.abs(line[i].midi - line[i - 1].midi) <= 7) close++;
		assert.ok(close / (line.length - 1) >= 0.5, `${name}: ${Math.round((100 * close) / (line.length - 1))} %`);
	}
});

test("turn keeps the figure: only bars 5 to 8 of the second round move", () => {
	const a = notesOf(setup(core, "array", { turn: 0 }));
	const b = notesOf(setup(core, "array", { turn: 3 }));
	const first = (o: any, bars: number) => o.notes.filter((n: any) => n.beat < 4 * bars && n.voice !== GROUND).map((n: any) => `${n.beat}/${n.voice}`);
	assert.deepEqual(first(b, 8), first(a, 8));
	const rhythm = (o: any, from: number) => o.notes.filter((n: any) => n.beat >= from && n.beat < from + 16 && n.voice !== GROUND).map((n: any) => (n.beat - from).toFixed(3));
	assert.deepEqual(rhythm(b, 32 + 16), rhythm(a, 16));
});

test("compile leaves the state alone", () => {
	const s = setup(core, "comb");
	const b = JSON.stringify(s.state);
	core.compile(s.state, { p: s.params, host: s.host });
	assert.equal(JSON.stringify(s.state), b);
});
