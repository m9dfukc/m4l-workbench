// pen_max: draws with mgraphics for the three v8ui faces (es2020; the painters of the live.* boxes use paint_max.ts).
import { DARK, LIGHT, type Look, type Pen, type RGB } from "./face_model.ts";

export const FONT = "Ableton Sans Medium";
export const FONT_BOLD = "Ableton Sans Bold";

/** dark or light after Live's theme: light control text = dark theme; the port's and the face's colours follow */
export function look(): Look {
	try {
		const c: any = (max as any).getcolor("live_control_fg");
		if (c && c.length >= 3) return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.45 ? DARK : LIGHT;
	} catch (e) {
		// no max.getcolor (preview)
	}
	return DARK;
}
const src = (c: RGB) => mgraphics.set_source_rgba(c[0], c[1], c[2], 1);
function setFont(size: number, bold: boolean): void {
	mgraphics.select_font_face(bold ? FONT_BOLD : FONT);
	mgraphics.set_font_size(size);
}
export const pen: Pen = {
	rects(r, c) {
		if (!r.length) return;
		src(c);
		for (let i = 0; i < r.length; i += 4) mgraphics.rectangle(r[i], r[i + 1], r[i + 2], r[i + 3]);
		mgraphics.fill();
	},
	text(s, x, y, c, align, size, bold) {
		setFont(size, bold);
		const w = mgraphics.text_measure(s)[0];
		src(c);
		mgraphics.move_to(Math.round(align === "center" ? x - w / 2 : align === "right" ? x - w : x), Math.round(y));
		mgraphics.show_text(s);
	},
	measure(s, size) {
		setFont(size, false);
		return mgraphics.text_measure(s)[0];
	},
};
