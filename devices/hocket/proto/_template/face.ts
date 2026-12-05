// Template face: the line as bars (filled = voice 1, outlined = voice 2), two dials and three small controls.
import type { Kit } from "../frame/kit.ts";
import type { Face, View } from "../frame/types.ts";
import { clip, wrap } from "../frame/util.ts";
import type { Compiled, State } from "./core.ts";

type V = View<State, Compiled>;
const X = 8; // display well
const Y = 8;
const CELL = 18;
const ROW = 9;
const LO = -3; // degrees -3 .. 12 from bottom to top
const ROWS = 16;

const rowY = (degree: number) => Y + 4 + (ROWS - 1 - (degree - LO)) * ROW;

function display(k: Kit, v: V): void {
	const t = k.t;
	const n = v.s.line.length;
	const w = n * CELL + 4;
	const h = ROWS * ROW + 8;
	k.well(X, Y, w, h);
	k.hline(X + 2, X + w - 2, rowY(0) + ROW, t.slot); // root
	const now = v.step < 0 ? -1 : v.step % n;
	const half = k.mix(t.disp, t.ink, 0.45);
	const turn = v.p.turn;
	for (let i = 0; i < n; i++) {
		const d = v.s.line[i];
		if (d === null) continue;
		// owner in the repeat that is playing now (turns and line may drift against each other)
		const rep = v.step < 0 ? 0 : v.step - now;
		const owner = Math.floor(wrap(rep + i, v.c.owner.length) / turn) % 2;
		const x = X + 3 + i * CELL;
		const y = rowY(clip(d, LO, LO + ROWS - 1));
		const ink = i === now ? t.accent : half;
		if (owner === 0) k.rect(x, y + 1, CELL - 2, ROW - 2, ink);
		else k.frame(x, y + 1, CELL - 2, ROW - 2, ink);
	}
	k.zone({
		id: "line", x: X, y: Y, w, h, title: "Line", text: "Draw the notes. Press a note on its own step again to make it a rest. Filled: first voice. Outlined: second voice.",
		down: (e) => paint(v, e.x, e.y, true),
		drag: (e) => paint(v, e.x, e.y, false),
	});
}
function paint(v: V, mx: number, my: number, first: boolean): void {
	const i = clip(Math.floor((mx - X - 2) / CELL), 0, v.s.line.length - 1);
	const d = clip(LO + ROWS - 1 - Math.floor((my - Y - 4) / ROW), LO, LO + ROWS - 1);
	if (!first && v.s.line[i] === d) return;
	v.edit((s) => void (s.line[i] = first && s.line[i] === d ? null : d));
}

export const face: Face<State, Compiled> = {
	width: 424,
	page: {
		title: "Template",
		line: "Two voices share one line and take turns.",
		how: ["Draw the line in the large field. Press a note again to make it a rest.", "Turn sets how many steps one voice plays before the other takes over.", "Drag a control up or down. Hold Shift for fine steps, double-click to reset."],
		guarantee: "never two voices at once, every note on the scale and on the grid.",
	},
	draw(k, v) {
		display(k, v);
		k.panel(308, 112);
		k.dial(311, 6, "turn");
		k.dial(365, 6, "decay");
		k.caption("Rate", 337, 78, "center");
		k.menu(312, 84, 50, "rate");
		k.caption("Gate", 391, 78, "center");
		k.number(366, 84, 50, "gate");
		k.caption("Apart", 312, 118, "left");
		k.slider(312, 124, 104, "apart");
		// level per voice
		for (let i = 0; i < 2; i++) {
			k.rect(312, 150 + i * 6, 104, 3, k.mix(k.t.panel, k.t.track, 0.6));
			k.rect(312, 150 + i * 6, Math.round(104 * clip(v.disp[i], 0, 1)), 3, k.t.meter);
		}
	},
};
