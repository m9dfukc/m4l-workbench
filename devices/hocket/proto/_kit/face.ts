// Kit sheet: every control of frame/kit.ts once, and one control bound to the pattern state.
import type { Face } from "../frame/types.ts";

export const face: Face<{ steps: number[] }> = {
	width: 560,
	page: {
		title: "Kit sheet",
		line: "Every control of the frame once.",
		how: ["Copy the call you need from face.ts."],
		guarantee: "nothing here, this is only a sheet.",
		keys: true,
	},
	draw(k, v) {
		const t = k.t;
		k.panel(4, 220);
		k.dial(7, 6, "dial");
		k.dial(61, 6, "bi");
		k.dial(115, 6, "hz", { color: t.accent });
		k.dial(169, 6, "db", { inactive: v.p.on < 0.5 });
		k.tabs(8, 62, 104, 16, "mode");
		k.tabs(122, 62, 46, 61, "view", true);
		k.toggle(8, 84, 50, "on");
		k.toggle(62, 84, 50, "off");
		k.button(8, 104, 50, "Again", () => v.edit((s) => void s.steps.reverse()), "Turns the steps around.");
		k.tinyDial(172, 62, "dial");
		k.tinyDial(198, 62, "pan", { color: t.accent });
		k.caption("Scale", 8, 138);
		k.menu(8, 147, 104, "scale");
		k.caption("Pan", 122, 138);
		k.slider(122, 147, 98, "pan");
		k.panel(228, 160);
		k.section(308);
		k.caption("Steps (state)", 236, 18);
		for (let i = 0; i < 8; i++)
			k.number(236 + (i % 2) * 36, 24 + Math.floor(i / 2) * 18, 34, {
				def: { id: "step" + i, name: "Step " + (i + 1), def: 0.5, unit: "%", info: "A value inside the pattern, not a Live parameter." },
				get: () => v.s.steps[i],
				set: (x) => v.edit((s) => void (s.steps[i] = x)),
			});
		k.well(316, 10, 64, 64);
		k.frame(320, 14, 56, 56, k.mix(t.disp, t.ink, 0.5));
		k.poly([324, 66, 340, 30, 356, 50, 372, 18], t.ink, 1.5);
		k.circle(340, 30, 3, t.accent);
		k.circle(356, 50, 3.5, t.disp, t.ink, 1);
		k.arc(348, 100, 16, Math.PI, Math.PI * 2, t.blue, 2);
		k.fillPoly([328, 112, 336, 104, 344, 112], t.pink);
		const names = ["text", "label", "inactive", "track", "dialTrack", "dialArc", "field", "disp", "sel", "slot", "meter", "accent", "blue", "pink", "ink", "paper"] as const;
		names.forEach((n, i) => {
			k.rect(396 + Math.floor(i / 8) * 82, 8 + (i % 8) * 19, 14, 14, t[n]);
			k.text(n, 414 + Math.floor(i / 8) * 82, 19 + (i % 8) * 19);
		});
	},
};
