// How loud is the step after the loop end? Live jumps back inside a signal vector; until gen~ hears of it, gen~ plays one step
// too many (docs/engine-interface.md). Two renders with the engine code: the first finds those steps, in the second only the
// train that arrives there is heard (the pan of the others is 0) for 100 ms. Steps whose note is the right one too
// (a loop of whole cycles) are not counted. Usage: node devices/stringline/js/test/loop_level.ts [ENGINE.genexpr]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { factory, LINES } from "../src/scenes_model.ts";
import { planTable } from "../src/table_model.ts";
import { rigOf } from "./rig.ts";

const SR = 48000;
const VS = 64;
const PAN = 22;
const db = (x: number) => (x > 1e-9 ? 20 * Math.log10(x) : -Infinity);
export interface Level {
	/** wrong notes that were played */
	notes: number;
	/** steps where the same train is struck again with the right note */
	same: number;
	/** the loudest of them: first 100 ms, rms of both sides, dB */
	wrong: number;
	peak: number;
	/** the music, dB */
	music: number;
	/** samples from the wrong step to the right one, longest */
	gap: number;
}
export function loopLevel(line: number, bars: number, o: { src?: string; passes?: number; late?: boolean } = {}): Level {
	const make = () => {
		const r = rigOf(line, { sr: SR, vs: VS, bpm: factory(line).host.bpm, src: o.src, late: o.late });
		r.keepAudio = true;
		r.loop = [0, 4 * bars];
		r.start(0);
		return r;
	};
	const beats = 4 * bars * (o.passes ?? 4) + 1.5;
	const a = make();
	const base = a.n; // the sound begins before the song does
	a.run(beats);
	const bad: { at: number; train: number }[] = [];
	const plan = planTable(a.c, a.p.voice > 0);
	const right = (k: number) => plan[2 * (k % a.c.plan.H) + 1]; // the tap says 0 for a landing without a second attack
	let gap = 0;
	let same = 0;
	a.steps.forEach((s, i) => {
		const t = a.steps[i + 1];
		if (!t || t.at - s.at > 2 * VS + 1) return;
		gap = Math.max(gap, t.at - s.at);
		const r = right(t.k);
		if (s.code < 1 || s.code === r) return;
		if (r && (r - 1) % 8 === (s.code - 1) % 8) same++;
		else bad.push({ at: s.at, train: (s.code - 1) % 8 });
	});
	const off = a.n - a.L.length;
	const rms = (r: typeof a, i0: number, i1: number) => {
		let q = 0;
		for (let i = i0; i < i1; i++) q += r.L[i] ** 2 + r.R[i] ** 2;
		return Math.sqrt(q / (2 * (i1 - i0)));
	};
	const n = Math.round(0.1 * SR);
	const b = make();
	const vs = b.eng.data.vs.a;
	let wrong = 0;
	let peak = 0;
	const end = base + (a.n - base);
	while (b.n < end) {
		for (let v = 0; v < 8; v++) {
			const g = (v % 2 ? -1 : 1) * 0.7 * (0.45 + 0.18 * Math.floor(v / 2));
			const solo = bad.find((q) => b.n + VS > q.at && b.n < q.at + n);
			const on = !solo || solo.train === v ? 1.2 : 0;
			vs[v * 25 + PAN] = on * Math.cos(((g + 1) * Math.PI) / 4);
			vs[v * 25 + PAN + 1] = on * Math.sin(((g + 1) * Math.PI) / 4);
		}
		b.vector();
	}
	for (const q of bad) {
		const i0 = q.at - off;
		const i1 = Math.min(b.L.length, i0 + n);
		wrong = Math.max(wrong, rms(b, i0, i1));
		for (let i = i0; i < i1; i++) peak = Math.max(peak, Math.abs(b.L[i]), Math.abs(b.R[i]));
	}
	return { notes: bad.length, same, wrong: db(wrong), peak, music: db(rms(a, 0, a.L.length)), gap };
}
/** [line, bars of the loop]: the table of the review of 2026-12-03 */
export const LOOPS: [number, number][] = [[2, 4], [8, 1], [7, 4], [1, 2], [0, 1], [6, 2], [0, 4], [4, 4], [0, 16]];
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const src = process.argv[2] ? readFileSync(process.argv[2], "utf8") : undefined;
	for (const [line, bars] of LOOPS)
		for (const late of [false, true]) {
			const l = loopLevel(line, bars, { src, passes: bars > 4 ? 2 : 6, late });
			const what = l.notes ? `${l.notes} wrong notes, the loudest ${l.wrong.toFixed(1)} dB, peak ${l.peak.toFixed(3)}` : l.same ? "the same train is struck twice" : "none";
			console.log(`${LINES[line]}, ${bars} bars${late ? ", position one vector late" : ""}: ${what}; music ${l.music.toFixed(1)} dB; gap up to ${l.gap} samples`);
		}
}
