// modbase_model: which base values automata_modbase.js must carry to the painters (G126; paint_model.ts "the modulation ring").
// No Max globals. A parameter's travel is linear in Live's API value (an exponent shapes only the shown value)
// [measured: tools/live/check-instrument.mjs header, aliasing Read Spread].

import { carrierOf } from "./paint_model.ts";

/** The painted classes whose value a modulator can move continuously. */
export const CARRIED_CLASSES = ["live.dial", "live.numbox", "live.slider"];

/** Travel 0..1 of an API value in [min, max]. */
export function travelOf(value: number, min: number, max: number): number {
	if (!(max > min) || !isFinite(value)) return 0;
	return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/** A parameter-enabled box of the device, as the carrier script reads it from the patcher. */
export interface ParamBox {
	long: string;
	short: string;
	/** Automated and Stored (parameter_invisible 0): only these are in Live's list. */
	visible: boolean;
}

/**
 * The long name of each entry of Live's parameter list (`this_device parameters`, names as `original_name` gives
 * them), or "" where none fits. Live lists Device On first, then the device's visible parameters in code-unit order
 * of the long name, and names each by its short name [measured: tools/live/check-instrument.mjs, every harness run;
 * Hocket 2026-12-04: "1 AmpRd" for the long name "1 Amp Read"]. The order is used when each name fits the box at
 * its place (short name, or the end of the long name); otherwise a name is matched alone when exactly one visible
 * box has it as short or long name.
 */
export function matchParameters(liveNames: string[], params: ParamBox[]): string[] {
	const visible = params.filter((p) => p.visible).sort((a, b) => (a.long < b.long ? -1 : a.long > b.long ? 1 : 0));
	const fits = (name: string, p: ParamBox | undefined) => !!p && (name === p.short || name === p.long || p.long.endsWith(name));
	const offset = liveNames.length === visible.length + 1 ? 1 : 0; // Device On
	if (liveNames.length === visible.length + offset && liveNames.every((n, i) => i < offset || fits(n, visible[i - offset]))) {
		return liveNames.map((_, i) => (i < offset ? "" : visible[i - offset].long));
	}
	return liveNames.map((n) => {
		const hit = visible.filter((p) => p.short === n || p.long === n);
		return hit.length === 1 ? hit[0].long : "";
	});
}

/** Smallest travel change worth a repaint. */
export const EPS = 1e-5;

/**
 * The values to carry: set() on every observed change, take() at most every flush period; take() returns only those
 * whose travel moved by more than EPS since they were last carried, as [key, carrier colour].
 */
export class Pending {
	private carried = new Map<string, number>();
	private wanted = new Map<string, number>();

	set(key: string, travel: number): void {
		this.wanted.set(key, travel);
	}

	take(): Array<[string, number[]]> {
		const out: Array<[string, number[]]> = [];
		for (const [k, t] of this.wanted) {
			const was = this.carried.get(k);
			if (was === undefined || Math.abs(was - t) > EPS) {
				this.carried.set(k, t);
				out.push([k, carrierOf(t)]);
			}
		}
		this.wanted.clear();
		return out;
	}

	size(): number {
		return this.wanted.size;
	}
}
