#!/usr/bin/env node
// Render a concept offline to WAV plus an event log (JSON next to it). Makes no sound.
//   node devices/hocket/proto/render.mjs <concept> <out.wav> [--bars 8] [--bpm 120] [--scene name]
//     [--set id=value]... [--root 0-11] [--scale "Dorian"] [--held 60,64,67] [--tail 1] [--sr 48000] [--raw] [--float]
// --raw: the dsp without headroom and limiter. Exit code 1 when a rule is broken or the output is bad.
import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkRender, render, setup } from "./frame/offline.ts";
import { inScale, noteName, SCALES } from "./frame/util.ts";

const here = dirname(fileURLToPath(import.meta.url));
const pos = [];
const o = { bars: 8, bpm: null, scene: "default", set: [], root: null, scale: null, held: null, tail: 1, sr: 48000, raw: false, float: false };
const a = process.argv.slice(2);
const die = (m) => (console.error("render: " + m), process.exit(2));
for (let i = 0; i < a.length; i++) {
	if (!a[i].startsWith("--")) pos.push(a[i]);
	else {
		const k = a[i].slice(2);
		if (!(k in o)) die(`unknown option --${k}`);
		if (typeof o[k] === "boolean") o[k] = true;
		else if (k === "set") o.set.push(a[++i]);
		else o[k] = a[++i];
	}
}
if (pos.length !== 2) die("usage: render.mjs <concept> <out.wav> [options]");
const [concept, wav] = pos;
const { core } = await import(join(here, concept, "core.ts"));
const { dsp } = await import(join(here, concept, "dsp.ts"));
if (o.scene !== "default" && !core.scenes?.[o.scene]) die(`no scene "${o.scene}" (have: default, ${Object.keys(core.scenes ?? {}).join(", ")})`);
if (o.scale && !SCALES[o.scale]) die(`no scale "${o.scale}" (have: ${Object.keys(SCALES).join(", ")})`);

const params = {};
for (const s of o.set) {
	const [id, v] = s.split("=");
	const d = core.params.find((x) => x.id === id);
	if (!d) die(`no parameter "${id}" (have: ${core.params.map((x) => x.id).join(", ")})`);
	const item = d.labels ? d.labels.indexOf(v) : -1;
	params[id] = item >= 0 ? item : Number(v);
}
const host = {};
if (o.bpm) host.bpm = Number(o.bpm);
if (o.root) host.root = Number(o.root);
if (o.scale) Object.assign(host, { scaleName: o.scale, scale: SCALES[o.scale] });
if (o.held) host.held = o.held.split(",").map(Number).sort((x, y) => x - y);

const sr = Number(o.sr);
const t0 = process.hrtime.bigint();
const r = render(core, dsp, setup(core, o.scene, params, host), { bars: Number(o.bars), tail: Number(o.tail), sr, raw: o.raw });
const ms = Number(process.hrtime.bigint() - t0) / 1e6;
const { L, R, main, engine: e } = r;
const total = L.length;
const x = e.x;

// WAV: 24-bit integer, or 32-bit float with --float
const bytes = o.float ? 4 : 3;
const data = Buffer.alloc(total * 2 * bytes);
for (let i = 0, k = 0; i < total; i++)
	for (const v of [L[i], R[i]]) {
		if (o.float) data.writeFloatLE(v, k);
		else data.writeIntLE(Math.max(-8388608, Math.min(8388607, Math.round(v * 8388607))) || 0, k, 3);
		k += bytes;
	}
const h = Buffer.alloc(44);
h.write("RIFF", 0);
h.writeUInt32LE(36 + data.length, 4);
h.write("WAVEfmt ", 8);
h.writeUInt32LE(16, 16);
h.writeUInt16LE(o.float ? 3 : 1, 20);
h.writeUInt16LE(2, 22);
h.writeUInt32LE(sr, 24);
h.writeUInt32LE(sr * 2 * bytes, 28);
h.writeUInt16LE(2 * bytes, 32);
h.writeUInt16LE(8 * bytes, 34);
h.write("data", 36);
h.writeUInt32LE(data.length, 40);
writeFileSync(wav, Buffer.concat([h, data]));

const db = (x) => (x > 0 ? +(20 * Math.log10(x)).toFixed(2) : null);
let peak = 0;
let sum = 0;
for (let i = 0; i < total; i++) {
	peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
	if (i < main) sum += L[i] * L[i] + R[i] * R[i];
}
const checks = checkRender(r);
const perVoice = Array.from({ length: core.voices }, (_, v) => e.log.filter((n) => n.voice === v).length);
const stats = {
	seconds: +(total / sr).toFixed(3), renderMs: Math.round(ms), timesRealTime: +((total / sr) * 1000 / ms).toFixed(1),
	rawPeakDb: db(r.rawPeak), peakDb: db(peak), rmsDb: db(Math.sqrt(sum / (2 * main))), limiterDb: o.raw ? null : db(r.gr), nonFinite: r.nonFinite,
	latencySamples: r.latency, notes: e.log.length, perVoice,
};
const log = {
	concept, scene: o.scene, sr, bpm: x.host.bpm, bars: Number(o.bars), root: x.host.root, scale: x.host.scaleName, held: x.host.held, params: e.p,
	grid: e.grid, loopBeats: core.loop(e.c, x), stats, checks,
	events: e.log.map((n) => ({ beat: +n.beat.toFixed(6), step: n.step, sample: n.at, voice: n.voice, degree: n.degree, octave: n.octave, midi: n.midi, note: noteName(n.midi), hz: +n.hz.toFixed(4), inScale: inScale(n.midi, x.host), len: n.len, vel: n.vel, x: n.x })),
};
const json = wav.replace(/\.wav$/i, "") + ".json";
writeFileSync(json, JSON.stringify(log, null, "\t") + "\n");
const ok = checks.every((c) => c.ok);
console.log(`render: ${resolve(wav)} ${stats.seconds} s in ${stats.renderMs} ms (${stats.timesRealTime}x), ${stats.notes} notes, per voice ${perVoice.join(" ")}`);
console.log(`  raw peak ${stats.rawPeakDb} dB, out peak ${stats.peakDb} dB, rms ${stats.rmsDb} dB, limiter ${stats.limiterDb} dB`);
for (const c of checks) console.log(`  ${c.ok ? "ok    " : "BROKEN"} ${c.rule}: ${c.detail}`);
console.log(`  log: ${resolve(json)}`);
process.exit(ok ? 0 : 1);
