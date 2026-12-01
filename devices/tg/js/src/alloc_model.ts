// alloc_model: tg C "Chord"'s note-to-node allocation (docs/variant-c.md), pure (no Max API); the v8 helper
// tg_c_alloc.ts wraps it. Not named tg_c_*.ts: tools/js-build.mjs builds every tg_*.ts in js/src as an entry.
// Unit-tested in js/test/tg_c_alloc.test.ts.
//
// Rule (lead, round 2 after the Live test of 2026-12-01: `poly` handed out its voices in rotation, so the
// same chord landed on different nodes and got a different FM chain each time):
// - a note-on takes the LOWEST node whose gate is closed (a node still in its release counts as free);
// - with all eight held it steals the node that was taken longest ago (the engine retriggers it: its pitch
//   changes while the gate stays open, gen/tg_c.genexpr step P);
// - a note-off closes the node holding that pitch (of several holding it: the newest); a note-off for a
//   pitch no node holds (stolen, or never seen) does nothing;
// - allOff closes every held node (a change of Mode).
// Stack mode needs nothing else here: the engine plays the most recent held note on every node.

/** One message for the shell's `route 1 2 ... 8`: [node 1..8, pitch, velocity 0..127 (0 = note-off)]. */
export type NodeMsg = [number, number, number];

export class NodeAllocator {
	readonly n: number;
	private held: boolean[];
	private pitch: number[];
	private stamp: number[];
	private clock = 0;

	constructor(n = 8) {
		this.n = n;
		this.held = new Array<boolean>(n).fill(false);
		this.pitch = new Array<number>(n).fill(-1);
		this.stamp = new Array<number>(n).fill(0);
	}

	/** A MIDI note as notein gives it: velocity 0 = note-off. Returns the messages to send, in order. */
	note(pitch: number, velocity: number): NodeMsg[] {
		const p = Math.round(Number(pitch));
		const v = Math.round(Number(velocity));
		if (!Number.isFinite(p) || !Number.isFinite(v)) return [];
		return v > 0 ? this.noteOn(p, Math.min(127, v)) : this.noteOff(p);
	}

	noteOn(p: number, v: number): NodeMsg[] {
		let k = this.held.indexOf(false);
		if (k < 0) {
			k = 0;
			for (let i = 1; i < this.n; i++) if (this.stamp[i] < this.stamp[k]) k = i;
		}
		this.held[k] = true;
		this.pitch[k] = p;
		this.stamp[k] = ++this.clock;
		return [[k + 1, p, v]];
	}

	noteOff(p: number): NodeMsg[] {
		let k = -1;
		for (let i = 0; i < this.n; i++) {
			if (this.held[i] && this.pitch[i] === p && (k < 0 || this.stamp[i] > this.stamp[k])) k = i;
		}
		if (k < 0) return [];
		this.held[k] = false;
		return [[k + 1, p, 0]];
	}

	/** Note-offs for every held node, lowest first. */
	allOff(): NodeMsg[] {
		const out: NodeMsg[] = [];
		for (let i = 0; i < this.n; i++) {
			if (!this.held[i]) continue;
			this.held[i] = false;
			out.push([i + 1, this.pitch[i], 0]);
		}
		return out;
	}

	/** The nodes held now (1-based), for tests and the probe. */
	heldNodes(): number[] {
		const out: number[] = [];
		for (let i = 0; i < this.n; i++) if (this.held[i]) out.push(i + 1);
		return out;
	}
}
