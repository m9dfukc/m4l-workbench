// table_model: the score that the player in the patch reads (docs/build-notes.md B3, B4). Pure, no Max globals.
//
// buffer~ ---crscore, CH channels, FRAMES frames:
//   frame 0, channel 1              the bank in use: 1 or 2 (0 = nothing to play)
//   frame HEAD * b (b = 1, 2)       channel 1: the number of layers that play (0 .. MAX_LAYERS)
//   frame HEAD * b + 1 + l          channel 1: layer l's cycle in sub-steps (1/48 beat = 10 ticks), channel 2: its first frame
//   from DATA + (b - 1) * BANK      the layers' frames, one per sub-step of each cycle:
//                                   channels 1-3 velocity of Low, Mid, High (1 .. 127; 0 = no note starts here),
//                                   channels 4-6 their MIDI pitch, channels 7-9 their length in ticks
// Every layer counts from the song's start: at song position k (sub-steps) layer l plays its frame (k mod size). In turn has
// one layer, Together one per loop (and one for the keys' loop). A layer holds at most one note per voice and sub-step
// (the core puts a voice's notes at least 1/32 apart), so a frame is enough. The player gives each layer and voice its own
// slot (MAX_LAYERS x 3 = 15), which ends its own note.
import type { Compiled } from "./core_model.ts";
import { mod } from "./lattice_model.ts";

export const CH = 9;
export const HEAD = 8;
export const DATA = 32;
export const BANK = 65536;
export const FRAMES = DATA + 2 * BANK;
export const MAX_LAYERS = 5;
/** ticks per sub-step: Live's 480 per beat over Corral's 48 */
export const TICKS = 10;

export interface LayerImage {
	size: number;
	/** CH channels of `size` frames each */
	ch: Float32Array[];
}
export interface Image {
	layers: LayerImage[];
	/** layers left out because the bank was full (a log line in Max) */
	dropped: number;
	/** notes on one voice and sub-step of one layer that had to give way (should never happen; a test holds it at 0) */
	clashes: number;
}

/** the layers that sound (not the ghosts: loops compiled only to be shown), as frames */
export function imageOf(c: Compiled, track = true): Image {
	const layers: LayerImage[] = [];
	let used = 0;
	let dropped = 0;
	let clashes = 0;
	if (track)
		for (const L of c.layers) {
			if (L.ghost) continue;
			if (layers.length >= MAX_LAYERS || used + L.size > BANK) {
				dropped++;
				continue;
			}
			const ch = Array.from({ length: CH }, () => new Float32Array(L.size));
			for (let j = 0; j < L.size; j++)
				for (const n of L.table[j]) {
					const v = n.voice;
					if (v < 0 || v > 2) continue;
					if (ch[v][j] > 0) clashes++;
					ch[v][j] = Math.max(1, Math.min(127, Math.round(n.vel * 127)));
					ch[3 + v][j] = Math.max(0, Math.min(127, Math.round(n.midi ?? 0)));
					ch[6 + v][j] = Math.max(TICKS, Math.round(n.len * 480));
				}
			layers.push({ size: L.size, ch });
			used += L.size;
		}
	return { layers, dropped, clashes };
}

/** where bank b (1, 2) keeps its header and its data */
export const headOf = (b: number) => HEAD * b;
export const dataOf = (b: number) => DATA + (b - 1) * BANK;

/** The writes that put an image into bank b, in order: the data, then the header. Switching frame 0 to b comes last and is
 * the caller's (one number, so the player never reads half a score). [channel, frame, values] */
export function writesOf(im: Image, b: number): [number, number, number[]][] {
	const out: [number, number, number[]][] = [];
	let base = dataOf(b);
	const head: number[][] = [[], []];
	for (const L of im.layers) {
		for (let c = 0; c < CH; c++) out.push([c + 1, base, Array.from(L.ch[c])]);
		head[0].push(L.size);
		head[1].push(base);
		base += L.size;
	}
	const h = headOf(b);
	if (im.layers.length) {
		out.push([1, h + 1, head[0]]);
		out.push([2, h + 1, head[1]]);
	}
	out.push([1, h, [im.layers.length]]);
	return out;
}

/** What the player reads at sub-step k (the patch does the same with peek~): [slot, pitch, velocity, length in ticks] */
export function readAt(buf: Float32Array[], k: number): [number, number, number, number][] {
	const b = Math.round(buf[0][0]);
	if (b !== 1 && b !== 2) return [];
	const h = headOf(b);
	const n = Math.round(buf[0][h]);
	const out: [number, number, number, number][] = [];
	for (let l = 0; l < Math.min(n, MAX_LAYERS); l++) {
		const size = Math.round(buf[0][h + 1 + l]);
		const base = Math.round(buf[1][h + 1 + l]);
		if (size <= 0) continue;
		const f = base + mod(k, size);
		for (let v = 0; v < 3; v++) {
			const vel = buf[v][f];
			if (vel > 0) out.push([3 * l + v, buf[3 + v][f], vel, buf[6 + v][f]]);
		}
	}
	return out;
}
