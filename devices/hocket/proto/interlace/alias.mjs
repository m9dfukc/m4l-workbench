// Aliasing of the soft clip: the curve at 48 kHz against the same curve 8 times oversampled, 0 to 18 kHz, below the music.
// node devices/hocket/proto/interlace/alias.mjs
import { pathToFileURL } from "node:url";
import { render, setup } from "../frame/offline.ts";
import { core } from "./core.ts";
import { makeDsp, soft } from "./dsp.ts";

function fft(re, im, inv) {
	const n = re.length;
	for (let i = 1, j = 0; i < n; i++) {
		let b = n >> 1;
		for (; j & b; b >>= 1) j ^= b;
		j ^= b;
		if (i < j) {
			[re[i], re[j]] = [re[j], re[i]];
			[im[i], im[j]] = [im[j], im[i]];
		}
	}
	for (let len = 2; len <= n; len <<= 1) {
		const a = ((2 * Math.PI) / len) * (inv ? 1 : -1);
		const h = len >> 1;
		for (let k = 0; k < h; k++) {
			const cr = Math.cos(a * k);
			const ci = Math.sin(a * k);
			for (let i = k; i < n; i += len) {
				const vr = re[i + h] * cr - im[i + h] * ci;
				const vi = re[i + h] * ci + im[i + h] * cr;
				re[i + h] = re[i] - vr;
				im[i + h] = im[i] - vi;
				re[i] += vr;
				im[i] += vi;
			}
		}
	}
	if (inv)
		for (let i = 0; i < n; i++) {
			re[i] /= n;
			im[i] /= n;
		}
}
/** level of the aliasing against the music, in dB */
export function aliasing(x, curve = soft, over = 8) {
	const n = 1 << Math.floor(Math.log2(x.length));
	// fade both ends, so that the block has no edge
	const w = Float64Array.from({ length: n }, (_, i) => x[i] * Math.min(1, i / 4096, (n - 1 - i) / 4096));
	const re = w.slice();
	const im = new Float64Array(n);
	fft(re, im, false);
	const N = n * over;
	const R = new Float64Array(N);
	const I = new Float64Array(N);
	for (let k = 0; k < n / 2; k++) {
		R[k] = re[k] * over;
		I[k] = im[k] * over;
		if (k) {
			R[N - k] = re[n - k] * over;
			I[N - k] = im[n - k] * over;
		}
	}
	fft(R, I, true);
	for (let i = 0; i < N; i++) {
		R[i] = curve(R[i]);
		I[i] = 0;
	}
	fft(R, I, false);
	const a = w.map((v) => curve(v));
	const b = new Float64Array(n);
	fft(a, b, false);
	let err = 0;
	let music = 0;
	for (let k = 1; k < (18000 / 48000) * n; k++) {
		const gr = R[k] / over;
		const gi = I[k] / over;
		err += (a[k] - gr) ** 2 + (b[k] - gi) ** 2;
		music += gr * gr + gi * gi;
	}
	return 10 * Math.log10(err / music);
}
export function presetAliasing(name, params, bars = 4) {
	const r = render(core, makeDsp(false), setup(core, name, params), { bars, raw: true });
	return Math.max(aliasing(r.L.subarray(0, r.main)), aliasing(r.R.subarray(0, r.main)));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const names = ["default", ...Object.keys(core.scenes)];
	for (const [label, p] of [["presets", {}], ["Bright 100 %", { tone: 1 }], ["Octave +2", { octave: 2 }], ["Octave +2, Bright 100 %", { octave: 2, tone: 1 }], ["same, One voice off, Ring Knot", { octave: 2, tone: 1, one: 0, ring: 7 }], ["same, Range 3", { octave: 2, tone: 1, one: 0, ring: 7, spread: 3 }]]) {
		const all = names.map((q) => [presetAliasing(q, p), q]).sort((m, n) => n[0] - m[0]);
		console.log(label.padEnd(32), "worst", all[0][0].toFixed(0), "dB in", all[0][1], " best", all[all.length - 1][0].toFixed(0));
	}
}
