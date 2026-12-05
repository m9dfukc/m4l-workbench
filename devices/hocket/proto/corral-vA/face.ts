// Corral, face variant A: the layout A of ../corral-face/grid.ts drawn by ../corral-face/sheet.ts.
// The numbers and the rules are in docs/concepts/corral-face.md.
import { A } from "../corral-face/grid.ts";
import { makeFace, pref } from "../corral-face/sheet.ts";

export type { Ui } from "../corral-face/sheet.ts";
export const face = makeFace(A);

// One choice left on the prototype page, never on the device's face: the Form cells' body (paper or outline; outline is
// decided, U19; paper stays until the user lets it go). Also as page query: form=. The tape lanes went with U30.
type Hk = { view: { ui: { form: string }; redraw(): void } };
const doc = (globalThis as { document?: Document }).document;
if (doc && !/[?&]face=1/.test(location.search)) {
	const start = (): void => {
		const bar = doc.createElement("p");
		bar.id = "choices";
		bar.style.cssText = "margin:8px 0;font:12px -apple-system,Helvetica,sans-serif";
		const choice = (label: string, key: "form", values: string[], get: () => string, set: (s: string) => void): void => {
			bar.append(label + ": ");
			const all: HTMLButtonElement[] = [];
			const mark = (): void => all.forEach((b) => (b.style.fontWeight = b.textContent === get() ? "700" : "400"));
			for (const s of values) {
				const b = doc.createElement("button");
				b.textContent = s;
				b.id = `${key}-${s}`;
				b.style.cssText = "font:inherit;margin:0 12px 0 0";
				b.onclick = () => {
					set(s);
					const hk = (globalThis as unknown as { HK?: Hk }).HK;
					if (hk) {
						hk.view.ui.form = pref.form;
						hk.view.redraw();
					}
					const q = new URLSearchParams(location.search);
					q.set(key, s);
					history.replaceState(null, "", "?" + q.toString());
					mark();
				};
				all.push(b);
				bar.append(b);
			}
			mark();
		};
		choice("Form", "form", ["paper", "outline"], () => pref.form, (s) => void (pref.form = s === "outline" ? "outline" : "paper"));
		const at = doc.getElementById("line");
		if (at) at.after(bar);
	};
	if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start);
	else start();
}
