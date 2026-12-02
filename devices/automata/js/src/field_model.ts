// field_model: the field's size and ring, and packing a field for the Set. Pure (Node-tested).
// The start picture itself is built in gen~ (docs/automata-design.md 2).

export const N = 160;
export const CELLS = N * N;
export const RING = 2;
export function isRing(x: number, y: number): boolean {
	return x < RING || y < RING || x >= N - RING || y >= N - RING;
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** 25,600 cells as 6 bits per character (4267 characters; no padding). */
export function packField(f: ArrayLike<number>): string {
	let s = "";
	for (let i = 0; i < CELLS; i += 6) {
		let v = 0;
		for (let b = 0; b < 6; b++) v = v * 2 + (i + b < CELLS && f[i + b] > 0.5 ? 1 : 0);
		s += B64[v];
	}
	return s;
}

/** null if the text is not a whole field. The ring is forced alive. */
export function unpackField(s: string): Float32Array | null {
	if (typeof s !== "string" || s.length !== Math.ceil(CELLS / 6)) return null;
	const f = new Float32Array(CELLS);
	for (let k = 0; k < s.length; k++) {
		const v = B64.indexOf(s[k]);
		if (v < 0) return null;
		for (let b = 0; b < 6; b++) if (k * 6 + b < CELLS) f[k * 6 + b] = (v >> (5 - b)) & 1;
	}
	for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (isRing(x, y)) f[y * N + x] = 1;
	return f;
}

/** Published classes (0 white, 1 black, 2 blue) -> cells. The class tells alive or dead. */
export function fieldFromClasses(c: ArrayLike<number>): Float32Array {
	const f = new Float32Array(CELLS);
	for (let i = 0; i < CELLS; i++) f[i] = c[i] > 0.5 ? 1 : 0;
	return f;
}
