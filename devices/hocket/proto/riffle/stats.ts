// Is it an arpeggiator? Numbers for every scene over 16 bars, next to real arpeggiators that play the same notes.
//   node devices/hocket/proto/riffle/stats.ts            (text table; no sound)
import { setupOf, enumerate } from "../frame/engine.ts";
import type { Note } from "../frame/types.ts";
import { rng } from "../frame/util.ts";
import { core, GRIDS } from "./core.ts";

type N = { step: number; midi: number; len: number; vel: number; voice: number; hand?: number };
/** surprise: how many bits the next pitch needs when the two pitches before are known (0 = fully predictable) */
function surprise(p: number[], order = 2): number {
	const ctx = new Map<string, Map<number, number>>();
	for (let i = order; i < p.length; i++) {
		const key = p.slice(i - order, i).join(",");
		const m = ctx.get(key) ?? ctx.set(key, new Map()).get(key)!;
		m.set(p[i], (m.get(p[i]) ?? 0) + 1);
	}
	let bits = 0;
	let n = 0;
	for (const m of ctx.values()) {
		let s = 0;
		for (const v of m.values()) s += v;
		for (const v of m.values()) bits -= v * Math.log2(v / s);
		n += s;
	}
	return n ? bits / n : 0;
}
/** share of the notes that one can foretell from the three notes before, after having heard the piece up to there */
function foretold(p: number[]): number {
	const seen = new Map<string, number>();
	let hit = 0;
	for (let i = 3; i < p.length; i++) {
		const key = p.slice(i - 3, i).join(",");
		if (seen.get(key) === p[i]) hit++;
		seen.set(key, p[i]);
	}
	return hit / Math.max(1, p.length - 3);
}
function measure(notes: N[], steps: number, bar: number) {
	const p = notes.map((n) => n.midi);
	const iv = p.slice(1).map((x, i) => x - p[i]);
	let runs = 1;
	for (let i = 1; i < iv.length; i++) if (Math.sign(iv[i]) !== Math.sign(iv[i - 1])) runs++;
	const bars = Math.floor(steps / bar);
	const seen = new Set<string>();
	const rhythm = new Set<string>();
	let fresh = 0;
	const per: number[] = [];
	const tunes = new Set<string>(); // bars that differ in rhythm or note name (octave and player ignored)
	for (let b = 0; b < bars; b++) {
		const q = notes.filter((n) => n.step >= b * bar && n.step < (b + 1) * bar);
		const key = q.map((n) => `${n.step - b * bar}:${n.midi}`).join(" ");
		if (!seen.has(key)) fresh++;
		seen.add(key);
		rhythm.add(q.map((n) => n.step - b * bar).join(" "));
		tunes.add(q.map((n) => `${n.step - b * bar}:${n.midi % 12}`).join(" "));
		per.push(q.length);
	}
	// silence: share of steps in which nothing sounds at all
	const sounding = new Uint8Array(steps);
	for (const n of notes) for (let s = n.step; s < Math.min(steps, n.step + Math.max(1, Math.ceil(n.len))); s++) sounding[s] = 1;
	const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
	const sd = (a: number[]) => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));
	const big = iv.filter((x) => Math.abs(x) >= 7).length / Math.max(1, iv.length);
	return {
		"notes/16": (notes.length / steps) * 16,
		"min-max/bar": `${Math.min(...per)}-${Math.max(...per)}`,
		silent: 1 - mean(Array.from(sounding)),
		pitches: new Set(p).size,
		leaps: big,
		run: iv.length / runs,
		surprise: surprise(p),
		foretold: foretold(p),
		// the same per hand: each hand alone reads the motif in order (pitch class, so the octave of the synth does not count)
		perhand: notes[0]?.hand === undefined ? foretold(p.map((v) => v % 12)) : (foretold(notes.filter((n) => n.hand! > 0).map((n) => n.midi % 12)) + foretold(notes.filter((n) => n.hand! < 0).map((n) => n.midi % 12))) / 2,
		tune: tunes.size,
		newbars: `${fresh}/${bars}`,
		rhythms: rhythm.size,
		long: notes.filter((n) => n.len >= 4).length / notes.length,
		velsd: sd(notes.map((n) => n.vel)),
	};
}
const fmt = (o: Record<string, number | string>) => Object.values(o).map((v) => (typeof v === "number" ? v.toFixed(2) : v).padStart(9)).join("");
let head = false;
const show = (name: string, o: Record<string, number | string>) => {
	if (!head) console.log("".padEnd(26) + Object.keys(o).map((k) => k.padStart(9)).join(""));
	head = true;
	console.log(name.padEnd(26) + fmt(o));
};
const pool = (notes: N[]) => [...new Set(notes.map((n) => n.midi))].sort((a, b) => a - b);
for (const name of ["default", ...Object.keys(core.scenes!)]) {
	const s = setupOf(core, name);
	const x = { p: s.params, host: s.host };
	const c = core.compile(s.state, x);
	const g = GRIDS[Math.round(s.params.grid)];
	const steps = Math.round(64 / g);
	const raw: Note[] = enumerate(core, c, x, 64);
	const notes: N[] = raw.map((n) => ({ step: n.step, midi: n.midi, len: n.len / g, vel: n.vel, voice: n.voice, hand: n.x[0] }));
	const bar = Math.round(4 / g);
	show(`${name} (repeats after ${c.passes})`, measure(notes, steps, bar));
	// the same deck, sorted: the trap
	const sorted = { ...s.state, deck: [...s.state.deck].sort((a: number, b: number) => a - b) };
	const cs = core.compile(sorted, x);
	const ns = enumerate(core, cs, x, 64).map((n) => ({ step: n.step, midi: n.midi, len: n.len / g, vel: n.vel, voice: n.voice }));
	show("  sorted deck", measure(ns, steps, bar));
	const P = pool(notes);
	const arp = (next: (i: number) => number, hold: boolean) => {
		const out: N[] = [];
		const src = hold ? notes.map((n) => n.step) : Array.from({ length: steps }, (_, i) => i);
		src.forEach((st, i) => out.push({ step: st, midi: next(i), len: 0.5, vel: 0.8, voice: 0 }));
		return out;
	};
	const ud = P.concat(P.slice(1, -1).reverse());
	const r = rng(5);
	show("  arp up-down, 1/16", measure(arp((i) => ud[i % ud.length], false), steps, bar));
	show("  arp up-down, our rhythm", measure(arp((i) => ud[i % ud.length], true), steps, bar));
	show("  arp random, our rhythm", measure(arp(() => P[Math.floor(r() * P.length)], true), steps, bar));
}
