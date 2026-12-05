// The part of the browser's 2D canvas that the face's drawing code (kit_model.ts, sheet_model.ts, copied from the prototype)
// uses. In Max it is drawn by canvas_max.ts on mgraphics; in the Node tests by a recorder. Neither Max nor Node has the DOM.
type CanvasLineCap = "butt" | "round" | "square";
type CanvasLineJoin = "bevel" | "miter" | "round";
type CanvasTextAlign = "center" | "end" | "left" | "right" | "start";
type CanvasTextBaseline = "alphabetic" | "bottom" | "hanging" | "ideographic" | "middle" | "top";
interface TextMetrics {
	width: number;
}
interface Canvas2D {
	fillStyle: string;
	strokeStyle: string;
	lineWidth: number;
	lineCap: CanvasLineCap;
	lineJoin: CanvasLineJoin;
	font: string;
	textAlign: CanvasTextAlign;
	textBaseline: CanvasTextBaseline;
	globalAlpha: number;
	fillRect(x: number, y: number, w: number, h: number): void;
	beginPath(): void;
	rect(x: number, y: number, w: number, h: number): void;
	moveTo(x: number, y: number): void;
	lineTo(x: number, y: number): void;
	closePath(): void;
	arc(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean): void;
	roundRect(x: number, y: number, w: number, h: number, r?: number | number[]): void;
	fill(): void;
	stroke(): void;
	measureText(s: string): TextMetrics;
	fillText(s: string, x: number, y: number): void;
	setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
}
