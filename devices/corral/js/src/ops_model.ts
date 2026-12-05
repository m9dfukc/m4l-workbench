// ops_model: the edit operations of the pattern, copied from devices/hocket/proto/corral/face.ts (from `const partOf` to the end
// of setStep), unchanged; js/test/sync.test.ts holds them equal. No Max globals.
import type { State, Step } from "./core_model.ts";
import { clusters, NEAR, onPaper, rebaseKey, type Vx } from "./lattice_model.ts";

const partOf = (s: State, a: number, b: number) => s.parts.findIndex((q) => q.hubs.some(([x, y]) => x === a && y === b));
const touches = (q: { hubs: Vx[] }, a: number, b: number) => q.hubs.some(([x, y]) => (x === a && y === b) || NEAR.some(([da, db]) => x + da === a && y + db === b));
/** step keys are relative to a loop's move; when notes change loops, their steps are moved to the new loop's frame */
function rekey(steps: Record<string, Step> | undefined, from: Vx, to: Vx): Record<string, Step> {
	const out: Record<string, Step> = {};
	for (const [k, st] of Object.entries(steps ?? {})) out[rebaseKey(k, from, to)] = st;
	return out;
}
export function addHub(s: State, a: number, b: number): string {
	if (!onPaper(a, b)) return "Too close to the edge: the loop would leave the paper.";
	if (partOf(s, a, b) >= 0) return "";
	const near = s.parts.map((q, i) => (touches(q, a, b) ? i : -1)).filter((i) => i >= 0);
	if (!near.length) {
		if (s.parts.length >= 4) return "Four loops at most. Add the note next to a loop.";
		s.parts.push({ hubs: [[a, b]], start: null });
		return "";
	}
	const into = near[0];
	const q = s.parts[into];
	q.hubs.push([a, b]);
	for (const j of near.slice(1).reverse()) {
		const p = s.parts[j];
		q.hubs.push(...p.hubs);
		q.steps = { ...rekey(p.steps, p.o ?? [0, 0], q.o ?? [0, 0]), ...q.steps };
		s.parts.splice(j, 1);
		if (s.hold === j) s.hold = into;
		else if (s.hold > j) s.hold--;
	}
	return "";
}
/** remove loop i (Alt-click on its number); the ordinary undo brings it back */
export function removePart(s: State, i: number): void {
	s.parts.splice(i, 1);
	if (s.hold === i) s.hold = -1;
	else if (s.hold > i) s.hold--;
}
export function removeHub(s: State, a: number, b: number): string {
	const i = partOf(s, a, b);
	if (i < 0) return "";
	const left = s.parts[i].hubs.filter(([x, y]) => x !== a || y !== b);
	if (!left.length) {
		removePart(s, i);
		return "";
	}
	const g = clusters(left);
	if (s.parts.length + g.length - 1 > 4) return "That would split the loop into too many loops (four at most).";
	const q = s.parts[i];
	q.hubs = g[0];
	for (const rest of g.slice(1)) s.parts.push({ hubs: rest, start: null, o: q.o, steps: q.steps ? structuredClone(q.steps) : undefined, mute: q.mute });
	return "";
}
/** The lattice move nearest to a drag. Any move is allowed: the loop's offset travels with it (lattice.ts). */
export function dragMove(dx: number, dy: number): [number, number] {
	const fb = -dy / 24;
	const fa = (dx - 14 * fb) / 28;
	let best: [number, number] = [0, 0];
	let bd = Infinity;
	for (let b = Math.floor(fb) - 1; b <= Math.ceil(fb) + 1; b++)
		for (let a = Math.floor(fa) - 1; a <= Math.ceil(fa) + 1; a++) {
			const d = (28 * a + 14 * b - dx) ** 2 + (-24 * b - dy) ** 2;
			if (d < bd) {
				bd = d;
				best = [a, b];
			}
		}
	return best;
}
/** move part i by (da, db): its notes, its start chord and its offset (so voices and steps stay) */
export function moveRing(s: State, i: number, da: number, db: number): void {
	const q = s.parts[i];
	q.hubs = q.hubs.map(([a, b]) => [a + da, b + db] as Vx);
	if (q.start) q.start = { a: q.start.a + da, b: q.start.b + db, up: q.start.up };
	const o = q.o ?? [0, 0];
	q.o = [o[0] + da, o[1] + db];
}
/** can part i move by (da, db)? */
export function canMove(s: State, i: number, da: number, db: number): boolean {
	return s.parts[i].hubs.every(([a, b]) => onPaper(a + da, b + db) && s.parts.every((q, j) => j === i || !touches(q, a + da, b + db)));
}
/** change one step (part, key) of the state; an empty step is removed */
export function setStep(s: State, part: number, key: string, patch: Partial<Step> | null): void {
	const q = s.parts[part];
	// a nudge given the old way (d, in 1/16) is kept as n, in 1/32 (round 7)
	const p = patch && patch.d !== undefined ? { ...patch, n: 2 * patch.d, d: undefined } : patch;
	const st: Step = p === null ? {} : { ...(q.steps?.[key] ?? {}), ...p };
	if (st.n !== undefined) delete st.d;
	for (const k of Object.keys(st) as (keyof Step)[]) if (st[k] === undefined || st[k] === 0 || (k === "r" && st[k] === 1)) delete st[k];
	q.steps = { ...(q.steps ?? {}) };
	if (Object.keys(st).length) q.steps[key] = st;
	else delete q.steps[key];
}
