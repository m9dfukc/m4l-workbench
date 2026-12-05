// table_max: writes the score into the buffer~ that the player in the patch reads (table_model.ts; docs/build-notes.md B3).
// The bank that is not in use is filled first; frame 0 switches to it last, so the player never reads half a score.
import { dataOf, writesOf, type Image } from "./table_model.ts";

const PIECE = 4096; // frames in one poke

export class Table {
	buf: any = null;
	bank = 0;
	bind(name: string): void {
		this.buf = new Buffer(name);
	}
	write(im: Image): boolean {
		if (!this.buf) return false;
		const b = this.bank === 1 ? 2 : 1;
		for (const [ch, frame, values] of writesOf(im, b))
			for (let i = 0; i < values.length; i += PIECE) this.buf.poke(ch, frame + i, values.slice(i, i + PIECE));
		this.buf.poke(1, 0, b);
		this.bank = b;
		return true;
	}
	/** frames the score of bank b reaches, for the log */
	static end(im: Image, b: number): number {
		return dataOf(b) + im.layers.reduce((a, L) => a + L.size, 0);
	}
}
