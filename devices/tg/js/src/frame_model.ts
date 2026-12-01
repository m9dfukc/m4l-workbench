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

// ---- frame rates (displays round 3, profile in docs/display-cost.md) ------------------------------------

/** Default redraw rates for engine-driven frames: the voices display (state layers) and the scope.
 *  Edits, hover and page changes still repaint at once (the entries' redrawNow). */
export const VOICES_FPS = 10;
export const SCOPE_FPS = 15;

/**
 * Limits engine-driven redraws to `fps` per second on a timer that may tick faster (the voices display
 * ticks every FRAME_MS for its sync flash). due(now) is true when at least one frame time minus half a
 * tick has passed since the last mark(now).
 */
export class FrameGate {
	private minMs: number;
	private last = -1e12;

	constructor(fps: number) {
		this.minMs = FrameGate.interval(fps);
	}

	/** Frame time in ms for fps (clamped to 1 .. 60), minus half a FRAME_MS tick of tolerance. */
	static interval(fps: number): number {
		const f = Math.max(1, Math.min(60, Number.isFinite(fps) ? fps : 20));
		return Math.max(0, 1000 / f - FRAME_MS / 2);
	}

	setFps(fps: number): void {
		this.minMs = FrameGate.interval(fps);
	}

	due(now: number): boolean {
		return now - this.last >= this.minMs;
	}

	mark(now: number): void {
		this.last = now;
	}
}

/** Timer interval in ms for a display that ticks at its own frame rate (the scope). */
export function tickMs(fps: number): number {
	const f = Math.max(1, Math.min(60, Number.isFinite(fps) ? fps : 20));
	return Math.round(1000 / f);
}
