// automata_modbase: carries each painted parameter's base value (Live's value without an LFO) to its painter (G126).
// While Live's LFO modulates a control in Modulate mode, the box's value is the modulated one and a painter cannot ask
// Live for the base [measured: testlog/fsm/2026-12-04.md t24, local]. This script observes the `value` of every painted
// live.dial / live.numbox / live.slider parameter through Live's API and writes it, at most every FLUSH_MS, into the
// box's carrier attribute (paint_model.ts carrierAttr / carrierOf); the painters read it (paint_max.ts baseValue).
// In: ready (live.thisdevice, through the shell's init). No outlets.

import { carrierAttr } from "./paint_model.ts";
import { CARRIED_CLASSES, matchParameters, type ParamBox, Pending, travelOf } from "./modbase_model.ts";

inlets = 1;
outlets = 0;
autowatch = 0;

const FLUSH_MS = 33;
// the trigger inputs (Reseed In, Hold In, Step In) are made for a modulator: their painter shows the modulated value
const SKIP_PAINTERS = ["automata_paint_jack.js"];
const boxes = new Map<string, Maxobj>(); // long name -> box
const pending = new Pending();
const observers: LiveAPI[] = [];
let task: Task | null = null;

function first(v: any): any {
	return Array.isArray(v) ? v[0] : v;
}
first.local = 1;

function paintedBoxes(): ParamBox[] {
	boxes.clear();
	const params: ParamBox[] = [];
	for (let b: Maxobj | null = patcher.firstobject; b; b = b.nextobject) {
		let name = "";
		let short = "";
		let invisible = 0;
		let painter = "";
		try {
			name = String(first(b.getattr("_parameter_longname")) ?? "");
			if (!name || name === "null") continue;
			short = String(first(b.getattr("_parameter_shortname")) ?? "");
			invisible = Number(first(b.getattr("_parameter_invisible")) ?? 0);
			painter = String(first(b.getattr("jspainterfile")) ?? "");
		} catch (e) {
			continue;
		}
		params.push({ long: name, short: short || name, visible: !invisible });
		if (painter && !invisible && CARRIED_CLASSES.indexOf(String(b.maxclass)) >= 0 && SKIP_PAINTERS.indexOf(painter) < 0) boxes.set(name, b);
	}
	return params;
}
paintedBoxes.local = 1;

function flush(): void {
	for (const [name, color] of pending.take()) {
		const b = boxes.get(name);
		if (b) b.setattr(carrierAttr(String(b.maxclass)), color[0], color[1], color[2], color[3]);
	}
}
flush.local = 1;

function ready(): void {
	const params = paintedBoxes();
	while (observers.length) {
		const o = observers.pop();
		if (o) o.property = "";
	}
	const dev = new LiveAPI(null, "this_device");
	const ids = dev.get("parameters") as any[];
	const apis: LiveAPI[] = [];
	const names: string[] = [];
	for (let k = 0; ids && k + 1 < ids.length; k += 2) {
		if (ids[k] !== "id") continue;
		const api = new LiveAPI(null, "id " + ids[k + 1]);
		apis.push(api);
		names.push(String(first(api.get("original_name"))));
	}
	// Live names its list by short names, in the long names' order (modbase_model.ts matchParameters)
	const longs = matchParameters(names, params);
	for (let i = 0; i < apis.length; i++) {
		const name = longs[i];
		if (!name || !boxes.has(name)) continue;
		const api = apis[i];
		const min = Number(first(api.get("min")));
		const max = Number(first(api.get("max")));
		const obs = new LiveAPI((args: any[]) => {
			if (args && args[0] === "value") pending.set(name, travelOf(Number(args[1]), min, max));
		}, "id " + api.id);
		obs.property = "value";
		observers.push(obs);
		pending.set(name, travelOf(Number(first(api.get("value"))), min, max));
	}
	if (observers.length < boxes.size) post("automata_modbase: " + (boxes.size - observers.length) + " of " + boxes.size + " painted controls not found in Live's parameter list\n");
	flush();
	if (!task) {
		task = new Task(flush);
		task.interval = FLUSH_MS;
		task.repeat();
	}
}
