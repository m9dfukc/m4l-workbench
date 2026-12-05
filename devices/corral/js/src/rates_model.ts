// Corral's Rate and Length values: straight, dotted and triplet (round 6), 1/32 and 1/32T (round 7), sorted by length.
// A module of its own so that scenes.ts can name them without importing core.ts (core imports the scenes).
// Lengths are in sub-steps of 1/48 beat at Speed ×1 (SUB = 12 per 1/16), so every value is a whole number of sub-steps.

/** sub-steps per 1/16 at Speed ×1 (the grid is 1/48 beat) */
export const SUB = 12;
/** Rate values, Live's labels ("D" dotted, "T" triplet) */
export const RATES = ["1/32T", "1/32", "1/16T", "1/16", "1/8T", "1/16D", "1/8", "1/4T", "1/8D", "1/4", "1/4D", "1/2"];
/** each Rate in sub-steps at ×1: 1/32T = 4, 1/32 = 6, 1/16T = 8 (2/3 of a 1/16), 1/16D = 18 (3/2 of it) */
export const RATE_SUB = [4, 6, 8, 12, 16, 18, 24, 32, 36, 48, 72, 96];
/** Length values: the Rates, then Full (until this voice plays again) */
export const LENGTHS = [...RATES, "Full"];
export const LENGTH_SUB = [...RATE_SUB, Infinity];

/** the index of a Rate label ("1/8D") */
export const rateIx = (label: string) => {
	const i = RATES.indexOf(label);
	if (i < 0) throw new Error(`no Rate ${label}`);
	return i;
};
/** the index of a Length label ("Full") */
export const lengthIx = (label: string) => {
	const i = LENGTHS.indexOf(label);
	if (i < 0) throw new Error(`no Length ${label}`);
	return i;
};

/** the lists a stored preset may come from, by round: 5 and before (3/16 is 1/8D), 6 (no 1/32 yet) */
const LISTS: Record<number, { rate: string[]; length: string[] }> = {
	5: { rate: ["1/16", "1/8", "1/8D", "1/4"], length: ["1/16", "1/8", "1/8D", "1/4", "1/2", "Full"] },
	6: { rate: RATES.slice(2), length: LENGTHS.slice(2) },
};
/** old index -> index now, for a preset of round 5 (and before) */
export const OLD_RATE = LISTS[5].rate.map(rateIx);
export const OLD_LENGTH = LISTS[5].length.map(lengthIx);
const RATE_IDS = ["pLow", "pMid", "pHigh"];
const LENGTH_IDS = ["lLow", "lMid", "lHigh"];

/** a preset stored in an earlier round (5 or 6): the same durations under today's indices. Other parameters stay. */
export function migrateParams(p: Record<string, number>, round = 5): Record<string, number> {
	const L = LISTS[round];
	if (!L) return { ...p };
	const at = (list: string[], v: number) => list[Math.max(0, Math.min(list.length - 1, Math.round(v)))];
	const out = { ...p };
	for (const id of RATE_IDS) if (id in p) out[id] = rateIx(at(L.rate, p[id]));
	for (const id of LENGTH_IDS) if (id in p) out[id] = lengthIx(at(L.length, p[id]));
	return out;
}
