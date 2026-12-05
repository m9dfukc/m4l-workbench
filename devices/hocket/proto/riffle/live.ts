// Prototype only: the computer keys V (left hand) and M (right hand), as if they were mapped to the two key parameters in Live.
// A short tap is kept down until the next grid step, so that no tap is lost.
export const keys = { wait: 120, set: (_id: string, _v: number) => {}, ready: false };
export function listen(set: (id: string, v: number) => void, stepMs: number): void {
	keys.set = set;
	keys.wait = stepMs;
	if (keys.ready || typeof addEventListener !== "function") return;
	keys.ready = true;
	const since: Record<string, number> = {};
	const id = (e: KeyboardEvent) => (e.code === "KeyV" ? "padL" : e.code === "KeyM" ? "padR" : "");
	addEventListener("keydown", (e) => {
		const k = id(e);
		if (!k || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
		since[k] = e.timeStamp;
		keys.set(k, 1);
	});
	addEventListener("keyup", (e) => {
		const k = id(e);
		if (!k) return;
		const t0 = since[k];
		setTimeout(() => since[k] === t0 && keys.set(k, 0), Math.max(0, keys.wait - (e.timeStamp - t0)));
	});
	addEventListener("blur", () => {
		keys.set("padL", 0);
		keys.set("padR", 0);
	});
}
