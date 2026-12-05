// table_max: writes the score into the buffer that the player in the patch reads (docs/build-notes.md R3). One for each device.
import { BANKS, bankImage, buildScore, compileSel, magnetImage, OVERLAY, OV_STEPS, ovFrame, SELS, tagOf, Tracker, type Mix, type Song } from "./score_model.ts";

const PIECE = 4096; // frames in one write

export class Table {
	buf: any = null;
	bank = 0;
	epoch = 0;
	tracker: Tracker;
	private zeros = new Array(OV_STEPS * 4).fill(0);
	constructor(g: Song, mix: Mix) {
		this.tracker = new Tracker(g, mix);
	}
	bind(score: string, magnet: string): void {
		this.buf = new Buffer(score);
		const m: any = new Buffer(magnet);
		const im = magnetImage();
		for (let i = 0; i < im.length; i += PIECE) m.poke(1, i, im.slice(i, i + PIECE));
	}
	/** build all five scores into the bank that is not in use, then switch to it */
	rebuild(g: Song, mix: Mix): void {
		const cs = [];
		for (let i = 0; i < SELS; i++) cs.push(compileSel(g, i));
		this.tracker.update(g, mix, cs);
		if (!this.buf) return;
		const scores = cs.map((c, i) => buildScore(g, i, mix, c));
		this.bank = 1 - this.bank;
		const base = BANKS[this.bank];
		const im = bankImage(scores, base);
		for (let c = 0; c < im.length; c++) this.buf.poke(c + 1, base, im[c]);
		this.clear();
		this.ahead(0);
		this.buf.poke(1, 0, base);
	}
	clear(): void {
		if (this.buf) this.buf.poke(7, OVERLAY, this.zeros);
	}
	ahead(variant: number): void {
		if (!this.buf) return;
		for (const o of this.tracker.ahead(variant)) {
			const f = ovFrame(o.k, o.variant);
			this.buf.poke(7, f, 0); // not valid while it is written
			for (let c = 0; c < 6; c++) this.buf.poke(c + 1, f, o.n[c]);
			this.buf.poke(8, f, this.epoch);
			this.buf.poke(7, f, tagOf(o.k, this.tracker.sel));
		}
	}
	/** the player has played a step; returns the hand */
	step(k: number, variant: number, sel: number, epoch: number, src: number): number {
		this.epoch = epoch;
		const h = this.tracker.step(k, variant, sel, src);
		this.ahead(variant);
		return h;
	}
	choose(sel: number): void {
		if (this.tracker.sel === sel) return;
		this.tracker.sel = sel;
		this.ahead(0);
	}
}
