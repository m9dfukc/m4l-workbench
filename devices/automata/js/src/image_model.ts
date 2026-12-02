// image_model: from the pixels of a dropped image to the cells of the start picture. Pure (Node-tested).
// The whole image is stretched over the whole field; dark = alive, light = dead. The line between dark and light comes
// from the image itself (Otsu), so a dim or a pale photo still gives a picture. The ring is always alive.

import { CELLS, isRing, N } from "./field_model.ts";

/** Files that are tried as an image. */
export const IMAGE_EXT = ["png", "jpg", "jpeg", "gif", "bmp", "tif", "tiff", "webp", "heic"];

/** A larger image is refused: reading it would stop Live's window for a moment. */
export const MAX_PIXELS = 40000000;

export function fileName(path: string): string {
	const parts = String(path).split(/[/:\\]/);
	return parts[parts.length - 1];
}

export function isImageFile(path: string): boolean {
	const m = /\.([A-Za-z0-9]+)$/.exec(fileName(path));
	return m !== null && IMAGE_EXT.indexOf(m[1].toLowerCase()) >= 0;
}

/** What Max sends for an empty live.drop: nothing, an empty symbol or <empty>. */
export function isNoPath(path: string): boolean {
	const p = String(path).trim();
	return p === "" || p === "<empty>" || p === "none";
}

/** Mean brightness 0..255 of every cell's part of the image; w x h pixels, 4 bytes each: alpha red green blue, on white. */
export function cellMeans(argb: ArrayLike<number>, w: number, h: number): Float64Array {
	const out = new Float64Array(CELLS);
	for (let cy = 0; cy < N; cy++) {
		const y0 = Math.floor((cy * h) / N);
		const y1 = Math.max(Math.floor(((cy + 1) * h) / N), y0 + 1);
		for (let cx = 0; cx < N; cx++) {
			const x0 = Math.floor((cx * w) / N);
			const x1 = Math.max(Math.floor(((cx + 1) * w) / N), x0 + 1);
			let sum = 0;
			for (let y = y0; y < y1; y++) {
				for (let x = x0; x < x1; x++) {
					const i = 4 * (y * w + x);
					const a = argb[i] / 255;
					const l = 0.2126 * argb[i + 1] + 0.7152 * argb[i + 2] + 0.0722 * argb[i + 3];
					sum += l * a + 255 * (1 - a);
				}
			}
			out[cy * N + cx] = sum / ((y1 - y0) * (x1 - x0));
		}
	}
	return out;
}

/** The brightness that parts dark from light best (Otsu, 256 steps); 127.5 for an image of one brightness. */
export function threshold(means: ArrayLike<number>): number {
	const hist = new Float64Array(256);
	let total = 0;
	for (let i = 0; i < means.length; i++) {
		const b = Math.min(Math.max(Math.round(means[i]), 0), 255);
		hist[b]++;
		total += b;
	}
	let n0 = 0;
	let s0 = 0;
	let best = 0;
	let first = -1;
	let last = -1;
	for (let t = 0; t < 255; t++) {
		n0 += hist[t];
		s0 += t * hist[t];
		const n1 = means.length - n0;
		if (n0 === 0 || n1 === 0) continue;
		const d = s0 / n0 - (total - s0) / n1;
		const v = n0 * n1 * d * d;
		if (v > best * (1 + 1e-12)) {
			best = v;
			first = t;
		}
		if (v >= best * (1 - 1e-12)) last = t;
	}
	// the middle of the gap: two flat greys are parted halfway
	return first < 0 ? 127.5 : (first + last) / 2 + 0.5;
}

/** The start picture: 1 = alive (dark), the ring alive. */
export function fieldFromImage(argb: ArrayLike<number>, w: number, h: number): Float32Array {
	const m = cellMeans(argb, w, h);
	const t = threshold(m);
	const f = new Float32Array(CELLS);
	for (let i = 0; i < CELLS; i++) f[i] = isRing(i % N, Math.floor(i / N)) || m[i] < t ? 1 : 0;
	return f;
}
