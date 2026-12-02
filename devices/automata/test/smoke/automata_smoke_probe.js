// automata_smoke_probe.js: test-only v8 probe of the smoke test (make_smoke.py); never shipped.
// gen <Param> <value> (to gen~, as the picture sends it) | step <name> | bind <pub> <head> | snap <label> | out <varname> <args> | report <path>
inlets = 1;
outlets = 2;
const R = { steps: [], snaps: {}, outs: [], boxes: [] };
let pub = "";
let head = "";
let cur = "load";
function gen(name, v) { outlet(1, String(name), v); }
function step(n) { cur = String(n); R.steps.push(cur); }
function bind(p, h) { pub = String(p); head = String(h); }
function snap(label) {
	const s = { step: cur };
	try {
		const hb = new Buffer(head);
		const pb = new Buffer(pub);
		s.headFrames = hb.framecount();
		s.pubFrames = pb.framecount();
		s.head = hb.peek(1, 0, 16);
		const c = pb.peek(1, s.head[0] * 25600, 25600);
		const n = [0, 0, 0];
		let other = 0;
		let key = "";
		for (let i = 0; i < c.length; i++) {
			if (c[i] === 0 || c[i] === 1 || c[i] === 2) n[c[i]]++;
			else other++;
		}
		s.classes = n;
		s.other = other;
		s.rows = [];
		for (let y = 0; y < 160; y++) s.rows.push(c[y * 160 + 80] > 0.5 ? 1 : 0);
		s.cols = [];
		for (let x = 0; x < 160; x++) s.cols.push(c[80 * 160 + x] > 0.5 ? 1 : 0);
	} catch (e) {
		s.error = String(e);
	}
	R.snaps[String(label)] = s;
}
function out() { R.outs.push([cur].concat(arrayfromargs(arguments))); }
function boxes() {
	let o = this.patcher.firstobject;
	while (o) {
		if (o.varname) R.boxes.push([String(o.varname), String(o.maxclass), !!o.hidden]);
		o = o.nextobject;
	}
}
function report(path) {
	const f = new File(String(path), "write", "TEXT");
	f.open();
	if (f.isopen) {
		f.eof = 0;
		const t = JSON.stringify(R);
		for (let i = 0; i < t.length; i += 8000) f.writestring(t.slice(i, i + 8000));
		f.close();
	} else post("automata_smoke: report failed\n");
	outlet(0, "done");
}
