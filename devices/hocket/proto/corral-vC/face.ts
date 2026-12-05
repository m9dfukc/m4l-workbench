// Corral, face variant C: the layout C of ../corral-face/grid.ts drawn by ../corral-face/sheet.ts.
// The numbers and the rules are in docs/concepts/corral-face.md.
import { C } from "../corral-face/grid.ts";
import { makeFace } from "../corral-face/sheet.ts";

export type { Ui } from "../corral-face/sheet.ts";
export const face = makeFace(C);
