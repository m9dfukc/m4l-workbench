#!/usr/bin/env node
// Measure every preset offline: node devices/hocket/proto/interlace/measure.mjs [bars]   (writes build/hocket/interlace/report.json)
import { writeFileSync } from "node:fs";
import { cents, checkRender, pitchOf, render, setup } from "../frame/offline.ts";
import { core } from "./core.ts";
import { dsp } from "./dsp.ts";

const bars = Number(process.argv[2] ?? 16);
const db = (v) => (v > 0 ? +(20 * Math.log10(v)).toFixed(1) : -120);
const sr = 48000;
const rows = [];
for (const name of ["default", ...Object.keys(core.scenes)]) {
	const r = render(core, dsp, setup(core, name), { bars, raw: true });
	const bad = checkRender(r).filter((c) => !c.ok).map((c) => c.rule);
	const x = r.engine.x;
	const spb = (60 * sr) / x.host.bpm;
	let sum = 0;
	for (let i = 0; i < r.main; i++) sum += (r.L[i] ** 2 + r.R[i] ** 2) / 2;
	// time with nobody singing, and how many sing
	const cover = new Uint8Array(Math.round(bars * 4 * 48));
	for (const n of r.log) for (let a = Math.round(n.beat * 48); a < Math.round((n.beat + n.len) * 48) && a < cover.length; a++) cover[a]++;
	const share = [0, 0, 0, 0];
	for (const c of cover) share[Math.min(3, c)]++;
	// bars that differ: rhythm and pitch class only / with the singer
	const sig = (f) => new Set(Array.from({ length: bars }, (_, b) => r.log.filter((n) => Math.floor(n.beat / 4 + 1e-9) === b).map(f).join(" "))).size;
	let onset = 0;
	for (const n of r.log) onset = Math.max(onset, Math.abs(n.at - n.beat * spb));
	// pitch: each thread alone, so that nothing else is in the window
	let worst = 0;
	let measured = 0;
	for (let t = 0; t < 6; t++) {
		const on = { one: 0, ring: 7, body: 4000, spread: 2 };
		for (let q = 0; q < 6; q++) on["on" + q] = q === t ? 1 : 0;
		const one = render(core, dsp, setup(core, name, on), { bars: 8, raw: true });
		for (const n of one.log) {
			const len = Math.min(n.samples - 1500, 9600);
			if (len < 3500) continue;
			const hz = pitchOf(one.L, n.at + 1100, len, sr, 30, 4000);
			if (!hz) continue;
			const c = Math.abs(cents(hz, n.hz));
			worst = Math.max(worst, c);
			measured++;
		}
	}
	// loudness of every thread alone, A-weighted, only while it sings
	const loud = [];
	for (let t = 0; t < 6; t++) {
		if (!r.engine.c.on[t]) { loud.push(null); continue; }
		const on = {};
		for (let q = 0; q < 6; q++) on["on" + q] = q === t ? 1 : 0;
		const one = render(core, dsp, setup(core, name, on), { bars, raw: true });
		let e = 0, m = 0;
		// A-weighting, time domain: two one-pole high-passes at 20.6 Hz (nearly flat here), 107.7, 737.9 Hz and two low-passes at 12194 Hz
		const hp = (f) => Math.exp((-2 * Math.PI * f) / sr);
		const a1 = hp(107.7), a2 = hp(737.9);
		let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
		const act = new Uint8Array(one.main);
		for (const n of one.log) act.fill(1, n.at, Math.min(one.main, n.at + n.samples));
		for (let i = 0; i < one.main; i++) {
			const x = one.L[i] + one.R[i];
			const u = a1 * (y1 + x - x1); x1 = x; y1 = u;
			const w = a2 * (y2 + u - x2); x2 = u; y2 = w;
			if (act[i]) { e += w * w; m++; }
		}
		loud.push(m ? +(10 * Math.log10(e / m)).toFixed(1) : null);
	}
	// handover: does the old note end exactly when the new one starts, and was it the thread that dives?
	const all = r.engine.c.lines.flat().filter((e) => r.engine.c.on[e.over]);
	const hand = all.filter((e) => e.hand).length / all.length;
	const ev = r.log.slice().sort((a, b) => a.beat - b.beat);
	let exact = 0, gap = 0, over = 0, close = 0, jumps = 0;
	for (let i = 1; i < ev.length; i++) {
		if (ev[i].beat < ev[i - 1].beat + 1e-9) continue;
		const d = ev[i].beat - ev[i - 1].beat - ev[i - 1].len;
		if (Math.abs(d) < 1e-3) exact++;
		else if (d > 0) gap++;
		else over++;
		jumps++;
		if (Math.abs(ev[i].midi - ev[i - 1].midi) <= 7) close++;
	}
	const pct = (a) => Math.round((100 * a) / Math.max(1, jumps));
	const heard = loud.filter((q) => q !== null);
	const mid = heard.length ? (Math.max(...heard) + Math.min(...heard)) / 2 : 0;
	const steps = bars * 4 / r.engine.grid;
	const onsets = new Set(r.log.map((n) => n.step)).size;
	const vel = r.log.map((n) => n.vel);
	// low energy below 50 Hz and level of the loudest 10 ms against the mean
	let win = 0;
	for (let i = 0; i + 480 < r.main; i += 480) {
		let e = 0;
		for (let j = 0; j < 480; j++) e += (r.L[i + j] ** 2 + r.R[i + j] ** 2) / 2;
		win = Math.max(win, e / 480);
	}
	let lp = 0, lp2 = 0, low = 0;
	const k = 1 - Math.exp((-2 * Math.PI * 45) / sr);
	for (let i = 0; i < r.main; i++) { lp += ((r.L[i] + r.R[i]) / 2 - lp) * k; lp2 += (lp - lp2) * k; low += lp2 * lp2; }
	rows.push({
		scene: name, bpm: x.host.bpm, scale: x.host.scaleName, homeLines: r.engine.c.period, homeBars: +(core.loop(r.engine.c, x) / 4).toFixed(2),
		notesPerBar: +(r.log.length / bars).toFixed(2), onsetsPer16: +((onsets / steps) * 16).toFixed(2),
		silentPct: Math.round((100 * share[0]) / cover.length), onePct: Math.round((100 * share[1]) / cover.length), twoPct: Math.round((100 * share[2]) / cover.length), threePct: Math.round((100 * share[3]) / cover.length),
		pitches: new Set(r.log.map((n) => n.midi)).size, low: Math.min(...r.log.map((n) => n.midi)), high: Math.max(...r.log.map((n) => n.midi)),
		barsDifferent: sig((n) => `${(n.beat % 4).toFixed(3)}:${n.midi}:${n.voice}`), barsDifferentPitchClass: sig((n) => `${(n.beat % 4).toFixed(3)}:${n.midi % 12}`),
		velMin: +Math.min(...vel).toFixed(2), velMax: +Math.max(...vel).toFixed(2),
		pitchErrCents: +worst.toFixed(2), pitchMeasured: measured, onsetErrSamples: +onset.toFixed(2), rawPeakDb: db(r.rawPeak), rmsDb: db(Math.sqrt(sum / r.main)), loudestTenMsDb: db(Math.sqrt(win)), below45HzDb: db(Math.sqrt(low / r.main)),
		handPct: Math.round(100 * hand), exactPct: pct(exact), gapPct: pct(gap), overlapPct: pct(over), closePct: pct(close),
		crestDb: +(db(r.rawPeak) - db(Math.sqrt(sum / r.main))).toFixed(1), loudPerThread: loud, loudSpreadDb: heard.length ? +((Math.max(...heard) - Math.min(...heard)) / 2).toFixed(1) : 0,
		broken: bad,
	});
}
writeFileSync("build/hocket/interlace/report.json", JSON.stringify(rows, null, "\t") + "\n");
for (const r of rows) console.log(JSON.stringify(r));
