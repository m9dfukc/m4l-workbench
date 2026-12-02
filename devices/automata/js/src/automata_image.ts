// automata_image: an image file dropped on the picture becomes the start picture (docs/automata-design.md 9b). The drop is
// taken by a live.drop behind the picture; Live keeps the file's path in the Set. Built into devices/automata/automata_image.js.
//
// In:  buffers <img>                   binds buffer~ ---caimg
//      droppath <path>                 the live.drop's path: a drop, a recall, or nothing (undo)
//      seed, gap, pattern <v>          a change takes the image away
//      ready                           the last message of the load order
// Out: 0 imgreq <n>                    to gen~: the image in channel n % 2 is the start picture; 0 = no image
//      1 clear | set <path>            to the live.drop
// The engine drops the image by itself when Seed, Gap or Pattern changes; this script then empties the live.drop, so that
// the Set forgets the file too. Values that arrive late while a Set is loaded do not count as a change (SETTLE_MS).

import { fieldFromImage, fileName, isImageFile, isNoPath, MAX_PIXELS } from "./image_model.ts";

declare const JitterMatrix: any;
declare const Image: any;

inlets = 1;
outlets = 2;

const SETTLE_MS = 1500;
let imgBuf: any = null;
let path = "";        // the image that is the start picture ("" = none)
let held = "";        // the path in the live.drop, also when its file is missing
let waitingPath = ""; // a path that came before `ready`
let isReady = false;
let readyAt = 0;
let loads = 0;
let echo = "";        // a path that this script set itself
let settle: any = null;
const vals: Record<string, number> = {};

function buffers(name: string): void {
	imgBuf = new Buffer(String(name));
}

function ready(): void {
	isReady = true;
	readyAt = Date.now();
	if (waitingPath) take(waitingPath, true);
	waitingPath = "";
}

function droppath(...a: any[]): void {
	const p = a.map(String).join(" ");
	if (!isReady) {
		waitingPath = isNoPath(p) ? "" : p;
		return;
	}
	if (echo && p === echo) {
		echo = "";
		return;
	}
	echo = "";
	if (isNoPath(p)) {
		held = "";
		drop();
		return;
	}
	take(p, false);
}

function take(p: string, loading: boolean): void {
	const f = isImageFile(p) && imgBuf ? readImage(p) : null;
	if (!f) {
		post("Automata 10: cannot read as an image: " + fileName(p) + "\n");
		// a Set whose file is missing: the Seed counts; the path stays in the Set, the file may come back
		if (loading) held = p;
		else restoreDrop();
		return;
	}
	path = p;
	held = p;
	loads += 1;
	// two channels in turn: gen~ reads channel imgreq % 2 (JS channels count from 1), after the write
	imgBuf.poke((loads % 2) + 1, 0, Array.from(f));
	outlet(0, "imgreq", loads);
}

/** The dropped file is no image: the live.drop gets back what it held, or nothing. */
function restoreDrop(): void {
	if (held) {
		echo = held;
		outlet(1, "set", held);
	} else outlet(1, "clear");
}

/** No image any more. */
function drop(): void {
	if (!path) return;
	path = "";
	outlet(0, "imgreq", 0);
}

function changed(name: string, v: number): void {
	const old = vals[name];
	vals[name] = Number(v);
	if (!isReady || old === undefined || old === Number(v) || !held) return;
	if (Date.now() - readyAt < SETTLE_MS) {
		if (!path) return;
		// a value that is still being restored: the engine has dropped the image, so it gets it again
		if (settle) settle.cancel();
		settle = new Task(again);
		settle.schedule(100);
		return;
	}
	held = "";
	drop();
	outlet(1, "clear");
}

function again(): void {
	if (!path) return;
	// the same picture under a new number, in the same channel
	loads += 2;
	outlet(0, "imgreq", loads);
}

function seed(v: number): void {
	changed("seed", v);
}

function gap(v: number): void {
	changed("gap", v);
}

function pattern(v: number): void {
	changed("pattern", v);
}

/** The file's pixels through an Image and a Jitter matrix; formats an Image does not know through importmovie. */
function readImage(p: string): Float32Array | null {
	let mat: any = null;
	try {
		let w = 0;
		let h = 0;
		try {
			const im = new Image(p);
			w = im.size ? im.size[0] | 0 : 0;
			h = im.size ? im.size[1] | 0 : 0;
			if (w > 0 && h > 0 && w * h <= MAX_PIXELS) {
				mat = new JitterMatrix(4, "char", w, h);
				im.tonamedmatrix(mat.name);
			}
		} catch (e) {
			mat = null;
		}
		if (w * h > MAX_PIXELS) return null;
		if (!mat) {
			mat = new JitterMatrix(4, "char", 1, 1);
			mat.adapt = 1;
			mat.importmovie(p);
			const d = mat.dim;
			w = d[0] | 0;
			h = d[1] | 0;
			if (w < 2 || h < 2 || w * h > MAX_PIXELS) return null;
		}
		const a = new Uint8Array(w * h * 4);
		mat.copymatrixtoarray(a);
		return fieldFromImage(a, w, h);
	} catch (e) {
		error("automata_image: " + String(e) + "\n");
		return null;
	} finally {
		if (mat) mat.freepeer();
	}
}

function notifydeleted(): void {
	if (settle) settle.cancel();
}
