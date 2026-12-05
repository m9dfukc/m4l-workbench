// Loops by hand: control points for a smooth closed curve, centred on the origin, y down. First point = start (the pin).
import type { Pt } from "./geom.ts";
import { resample, smooth, spline } from "./geom.ts";

/** points stored per loop */
export const N = 144;
const build = (c: Pt[], rounds = 2): Pt[] => {
	const p = resample(spline(c, 20), N);
	return smooth(p, rounds).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as Pt);
};
const fromFn = (fn: (t: number) => Pt): Pt[] => resample(Array.from({ length: 480 }, (_, i) => fn((i / 480) * Math.PI * 2)), N).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as Pt);

export const LOOPS: Record<string, () => Pt[]> = {
	// a kidney: one side bent in
	bean: () => build([[-104, 10], [-70, -46], [0, -24], [62, -50], [112, -12], [92, 44], [20, 30], [-60, 52]]),
	// a lying eight, one lobe fatter
	eight: () => build([[0, 0], [52, -50], [118, -34], [124, 26], [60, 48], [0, 0], [-46, -40], [-92, -34], [-100, 20], [-54, 40]]),
	// trefoil: a knot with three leaves
	trefoil: () => fromFn((t) => [1.95 * (17 * Math.sin(t) + 30 * Math.sin(2 * t)), -(17 * Math.cos(t) - 30 * Math.cos(2 * t)) * 1.2]),
	// a band that winds in and comes back beside itself
	spiral: () => {
		const side = (w: number): Pt[] =>
			Array.from({ length: 26 }, (_, i) => {
				const q = i / 25;
				const t = 0.35 + q * 9.6;
				const r = 66 - 50 * q + w;
				return [2.15 * r * Math.cos(t), 0.98 * r * Math.sin(t)] as Pt;
			});
		return build([...side(6), ...side(-6).reverse()], 3);
	},
	// a script letter
	ess: () => build([[-150, 30], [-96, 60], [-40, 36], [-12, -16], [44, -56], [112, -42], [146, 2], [120, 16], [92, -14], [56, -26], [28, 10], [-12, 58], [-84, 74], [-152, 54]]),
	// a comb: forward in waves, straight back
	comb: () => build([[-168, 40], [-152, -48], [-124, -48], [-104, 8], [-80, 8], [-58, -48], [-30, -48], [-8, 8], [16, 8], [40, -48], [68, -48], [92, 8], [120, 4], [140, -40], [168, -26], [160, 44], [60, 52], [-90, 48]]),
};
