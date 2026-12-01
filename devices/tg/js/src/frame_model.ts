// frame_model: redraw gating shared by tg's displays (and their variant copies). Pure: no Max API.
//
// Live test 2026-12-01 (live-test-2026-12-01.md §2.6): the two displays cost about 23 % of one core
// while visible, also with the transport stopped, because both redrew at 30 fps whatever happened.
// Now each timer tick builds a key of what the next frame would show, quantised to what a pixel can
// show, and the display redraws only when the key changed (or a message marked it dirty). A static
// network (Run off, silence, a fixed point) therefore repaints nothing.

/** Timer interval of both displays: 20 fps (was 33 ms = 30 fps). */
export const FRAME_MS = 50;

/**
 * A fixed-size key of quantised numbers. push() values for the frame, then commit(): true when the
 * key differs from the last committed one (always true the first time). No allocation after
 * construction.
 */
export class FrameKey {
	private cur: Float64Array;
	private last: Float64Array;
	private n = 0;
	private lastN = -1;

	constructor(size: number) {
		this.cur = new Float64Array(size);
		this.last = new Float64Array(size);
	}

	/** Start a new frame's key. */
	reset(): void {
		this.n = 0;
	}

	push(v: number): void {
		if (this.n < this.cur.length) this.cur[this.n++] = Number.isFinite(v) ? v : -1e9;
	}

	/** Quantise v to steps of `step` and push it. */
	pushQ(v: number, step: number): void {
		this.push(Math.round(v / step));
	}

	/** Compare with the last committed key and keep this one; true = changed. */
	commit(): boolean {
		let changed = this.n !== this.lastN;
		if (!changed) {
			for (let i = 0; i < this.n; i++) {
				if (this.cur[i] !== this.last[i]) {
					changed = true;
					break;
				}
			}
		}
		const t = this.last;
		this.last = this.cur;
		this.cur = t;
		this.lastN = this.n;
		this.n = 0;
		return changed;
	}

	/** Forget the last key (the next commit reports a change). */
	invalidate(): void {
		this.lastN = -1;
	}
}
