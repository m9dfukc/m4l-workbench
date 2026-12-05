// Compares the notes that the probe logged in Live (make_probe.py; lines "<ticks> <pitch> <velocity>" from MaxPlugLib.log) with
// what the prototype's core plays for the same pattern, parameters and scale. Reports note-ons that are missing, extra or off the
// grid, note-offs that differ, and notes that never end.
//   node devices/corral/test/probe/compare_probe.ts LOG [--root N] [--scale 0,2,4,...] [--name Major] [--state JSON] [--params JSON]
import { readFileSync } from "node:fs";
import { core, type State } from "../../js/src/core_model.ts";
import { coreDefaults } from "../../js/src/device_model.ts";

const args = process.argv.slice(2);
const opt = (k: string, d: string): string => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const file = args[0];
const root = Number(opt("--root", "0"));
const scale = opt("--scale", "0,2,4,5,7,9,11").split(",").map(Number);
const scaleName = opt("--name", "Major");
const state: State = args.includes("--state") ? JSON.parse(opt("--state", "")) : core.init();
const p = { ...coreDefaults(), ...(args.includes("--params") ? JSON.parse(opt("--params", "{}")) : {}) };

interface Ev { tick: number; pitch: number; vel: number }
const log: Ev[] = [];
for (const line of readFileSync(file, "utf8").split("\n")) {
	const m = line.trim().match(/^(-?[\d.]+)\s+(\d+)\s+(\d+)$/);
	if (m) log.push({ tick: Number(m[1]), pitch: Number(m[2]), vel: Number(m[3]) });
}
if (!log.length) throw new Error("no note lines in " + file);
// segments: a note-on more than 20 ticks before the last event is a jump (loop, a new start); --chromatic-from T switches the
// expected scale to chromatic (Scale Mode off) from tick T of the last segment on
const segs: Ev[][] = [[]];
let last = -Infinity;
for (const e of log) {
	if (e.vel > 0 && e.tick < last - 20) segs.push([]);
	segs[segs.length - 1].push(e);
	last = Math.max(e.vel > 0 ? e.tick : last, e.tick);
	if (e.vel > 0) last = e.tick;
}
let allProblems = 0;
for (const [si, seg] of segs.entries()) {
	if (seg.some((e) => e.vel > 0)) allProblems += compare(seg, si, si === segs.length - 1);
}
console.log(allProblems ? `DIFFERENCES in ${segs.length} segment(s): ${allProblems}` : `OK: ${segs.length} segment(s), the notes are the core's`);

function compare(seg: Ev[], si: number, lastSeg: boolean): number {
const log = seg;
const end = Math.max(...log.map((e) => e.tick));
const t0 = Math.round(log.find((e) => e.vel > 0)!.tick / 10) * 10;

// what Live got: pairs of on and off
const open = new Map<number, Ev>();
const got: { on: number; pitch: number; vel: number; off: number }[] = [];
const problems: string[] = [];
for (const e of log) {
	if (e.vel > 0) {
		if (open.has(e.pitch)) problems.push(`double note-on ${e.pitch} at ${e.tick}`);
		open.set(e.pitch, e);
	} else {
		const s = open.get(e.pitch);
		if (!s) problems.push(`note-off without note-on ${e.pitch} at ${e.tick}`);
		else got.push({ on: s.tick, pitch: e.pitch, vel: s.vel, off: e.tick });
		open.delete(e.pitch);
	}
}
for (const [pitch, s] of open) if (lastSeg) problems.push(`hanging ${pitch} from ${s.tick}`); else got.push({ on: s.tick, pitch, vel: s.vel, off: end });

// what the core plays (the device's rules: one note per slot, the same pitch ends in another slot, the lowest slot wins at one tick)
const c = core.compile(state, { p, host: { bpm: 120, root, scale, scaleName, held: [] } });
const want: { on: number; pitch: number; vel: number; off: number; slot: number }[] = [];
for (let k = Math.floor(t0 / 10); k * 10 <= end; k++) {
	let li = 0;
	for (const L of c.layers) {
		if (L.ghost) continue;
		for (const n of L.table[k % L.size]) want.push({ on: k * 10, pitch: n.midi!, vel: Math.max(1, Math.min(127, Math.round(n.vel * 127))), off: k * 10 + Math.max(10, Math.round(n.len * 480)), slot: 3 * li + n.voice });
		li++;
	}
}
want.forEach((e, i) => {
	for (const f of want.slice(i + 1)) if (f.on > e.on && f.on < e.off && (f.slot === e.slot || f.pitch === e.pitch)) e.off = f.on;
	for (const f of want) if (f !== e && f.on === e.on && f.pitch === e.pitch && f.slot < e.slot) e.off = e.on;
});
const wantOn = want.filter((e) => e.off > e.on);

// compare, with a tolerance for where Live's transport is when the probe asks it
const TOL = 15;
const used = new Set<number>();
let onTime = 0, offOk = 0, offLate = 0;
const offDiff: string[] = [];
for (const w of wantOn) {
	const j = got.findIndex((g, gi) => !used.has(gi) && g.pitch === w.pitch && Math.abs(g.on - w.on) <= TOL);
	if (j < 0) {
		problems.push(`missing ${w.pitch} vel ${w.vel} at ${w.on}`);
		continue;
	}
	used.add(j);
	const g = got[j];
	if (g.vel !== w.vel) problems.push(`velocity ${g.vel} instead of ${w.vel}: ${w.pitch} at ${w.on}`);
	onTime = Math.max(onTime, Math.abs(g.on - w.on));
	const wOff = Math.min(w.off, end);
	if (Math.abs(g.off - wOff) <= TOL || (w.off > end - TOL && g.off >= end - TOL) || (!lastSeg && g.off <= w.off + TOL && g.off >= end - 30)) offOk++;
	else {
		offLate++;
		if (offDiff.length < 12) offDiff.push(`${w.pitch} from ${w.on}: off at ${g.off}, core ${w.off}`);
	}
}
got.forEach((g, gi) => {
	if (!used.has(gi)) problems.push(`extra ${g.pitch} vel ${g.vel} at ${g.on}`);
});
console.log(`segment ${si + 1}: ${log.length} events, ${got.length} notes, from ${t0} to ${end} ticks; core: ${wantOn.length} notes`);
console.log(`  note-ons matched: ${used.size}, largest distance ${onTime.toFixed(1)} ticks; note-offs as the core: ${offOk}, different: ${offLate}`);
for (const s of offDiff) console.log("    off: " + s);
for (const s of problems.slice(0, 30)) console.log("    " + s);
return problems.length + offLate;
}
