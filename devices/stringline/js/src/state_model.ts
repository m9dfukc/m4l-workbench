// state_model: the edited line as a list of whole numbers, for the Set (dict parameter "State").
import type { State } from "./core_model.ts";
import { ROWS, type Train, TRAINS } from "./plan_model.ts";

export const VERSION = 1;
const PER = 6 + ROWS;

export function encode(s: State): number[] {
	const a: number[] = [VERSION];
	for (const t of s.trains) a.push(t.start, t.from, t.to, t.pace, t.cars, t.parts, ...t.stops);
	a.push(...s.order);
	for (const r of s.stations) a.push(r.deg, r.tracks);
	a.push(s.holds.length);
	for (const h of s.holds) a.push(h.train, h.from, h.to);
	return a;
}

/** null = not one of ours, or damaged */
export function decode(list: ArrayLike<unknown> | null | undefined): State | null {
	if (!list || typeof list !== "object") return null;
	const a: number[] = [];
	for (let i = 0; i < list.length; i++) a.push(Number(list[i]));
	const base = 1 + TRAINS * PER + TRAINS + 2 * ROWS + 1;
	if (a.length < base || a.some((x) => !Number.isInteger(x)) || a[0] !== VERSION) return null;
	const n = a[base - 1];
	if (n < 0 || n > 64 || a.length !== base + 3 * n) return null;
	const within = (x: number, lo: number, hi: number) => x >= lo && x <= hi;
	const trains: Train[] = [];
	let i = 1;
	for (let t = 0; t < TRAINS; t++, i += PER) {
		const [start, from, to, pace, cars, parts] = a.slice(i, i + 6);
		const stops = a.slice(i + 6, i + PER);
		if (!within(start, 0, 63) || !within(from, 0, ROWS - 1) || !within(to, 0, ROWS - 1) || !within(pace, 1, 4) || !within(cars, 1, 4) || !within(parts, 0, 15)) return null;
		if ((t % 2 === 1 ? to - from : from - to) < 1 || stops.some((x) => !within(x, 0, 16))) return null;
		trains.push({ start, from, to, pace, cars, parts, stops });
	}
	const order = a.slice(i, i + TRAINS);
	i += TRAINS;
	if ([...order].sort((x, y) => x - y).some((x, q) => x !== q)) return null;
	const stations = [];
	for (let r = 0; r < ROWS; r++, i += 2) {
		if (!within(a[i], -14, 24) || !within(a[i + 1], 0, 2)) return null;
		stations.push({ deg: a[i], tracks: a[i + 1] });
	}
	i++;
	const holds = [];
	for (let q = 0; q < n; q++, i += 3) {
		if (!within(a[i], -2, TRAINS - 1)) return null;
		holds.push({ train: a[i], from: a[i + 1], to: a[i + 2] });
	}
	return { trains, order, stations, holds };
}

export const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
