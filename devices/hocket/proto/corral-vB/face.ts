// Corral, face variant B: the layout B of ../corral-face/grid.ts drawn by ../corral-face/sheet.ts.
// The numbers and the rules are in docs/concepts/corral-face.md.
import { B } from "../corral-face/grid.ts";
import { makeFace } from "../corral-face/sheet.ts";

export type { Ui } from "../corral-face/sheet.ts";
export const face = makeFace(B);
