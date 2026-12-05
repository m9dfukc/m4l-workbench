// scale_model: Live's root and scale as Corral uses them (docs/build-notes.md B9). Pure, no Max globals.
// Song root_note, scale_intervals, scale_name and scale_mode arrive as separate, deferred notifications; the device keeps
// the last of each and reads them together. Scale Mode off: Live has no scale, so Corral plays chromatic, as Live's own
// scale-aware devices do (user, 2026-12-05, decision Q6).
export interface LiveScale {
	root: number;
	intervals: number[];
	name: string;
	/** Live's Scale Mode; null = not reported (Live before 12.0.5): taken as on */
	mode: boolean | null;
}
export const CHROMATIC_STEPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export const FIRST: LiveScale = { root: 2, intervals: [0, 2, 3, 5, 7, 8, 10], name: "Minor", mode: null };

/** a list Live may send (with or without the property name), as ascending semitones from 0, or null */
export function intervalsOf(a: ArrayLike<unknown>): number[] | null {
	const n = Array.from(a as ArrayLike<unknown>).map(Number).filter((x) => Number.isFinite(x));
	const s = [...new Set(n.map((x) => ((Math.round(x) % 12) + 12) % 12))].sort((x, y) => x - y);
	if (!s.length || s[0] !== 0) return null;
	return s;
}
/** what the core gets: root, steps, and the name the face shows */
export function hostScale(l: LiveScale): { root: number; scale: number[]; scaleName: string } {
	const root = ((Math.round(l.root) % 12) + 12) % 12;
	if (l.mode === false) return { root, scale: CHROMATIC_STEPS, scaleName: "Chromatic" };
	return { root, scale: l.intervals.length ? l.intervals : CHROMATIC_STEPS, scaleName: l.name || "Scale" };
}
