// theme_model: the face's colours (docs/style/tokens.json palette; tools/check_face.py compares the hex values of palette()).
// The drawing code (sheet_model.ts, kit_model.ts) asks for the prototype kit's Theme; the keys that the house palette has
// take its values, the others (the paper's ink and paper, the inactive tone) stay the prototype's. Pure, no Max globals.
import { DARK as PROTO_DARK, LIGHT as PROTO_LIGHT, type Theme } from "./kit_model.ts";

/** a colour as the drawing code takes it ("#rrggbb"); the name lets the face checker read the palette */
const hex = (h: string): string => h;

export function palette(dark: boolean): Theme {
	if (dark) {
		return {
			...PROTO_DARK,
			bg: hex("#363636"),
			panel: hex("#424242"),
			text: hex("#d2d2d2"),
			label: hex("#b0b0b0"),
			track: hex("#5c5c5c"),
			dialTrack: hex("#5c5c5c"),
			dialArc: hex("#d2d2d2"),
			field: hex("#262626"),
			disp: hex("#161616"),
			sel: hex("#d6d6d6"),
			selFg: hex("#1b1b1b"),
			slot: hex("#393939"),
			meter: hex("#9a9a9a"),
			accent: hex("#ffad56"),
		};
	}
	return {
		...PROTO_LIGHT,
		bg: hex("#a5a5a5"),
		panel: hex("#989898"),
		text: hex("#080808"),
		label: hex("#262626"),
		track: hex("#6e6e6e"),
		dialTrack: hex("#747474"),
		dialArc: hex("#080808"),
		field: hex("#dedede"),
		disp: hex("#ececec"),
		sel: hex("#1f1f1f"),
		selFg: hex("#efefef"),
		slot: hex("#8c8c8c"),
		meter: hex("#3c3c3c"),
		accent: hex("#c47800"),
	};
}

/** dark or light after Live's control text colour (light text = dark theme), as the other devices decide */
export function isDark(fg: ArrayLike<number> | null | undefined): boolean {
	if (!fg || fg.length < 3) return true;
	return 0.2126 * Number(fg[0]) + 0.7152 * Number(fg[1]) + 0.0722 * Number(fg[2]) > 0.45;
}

/** Live's accent (live_control_selection) as "#rrggbb", or null */
export function hexOf(c: ArrayLike<number> | null | undefined): string | null {
	if (!c || c.length < 3) return null;
	const b = (x: number) => Math.max(0, Math.min(255, Math.round(Number(x) * 255)));
	return "#" + ((1 << 24) | (b(c[0]) << 16) | (b(c[1]) << 8) | b(c[2])).toString(16).slice(1);
}
