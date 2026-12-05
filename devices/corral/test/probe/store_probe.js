// store_probe.js: the script of store-probe.amxd (make_store_probe.py). A test, not shipped. It writes one value through six
// paths into six Stored Only parameters, so a saved Set shows which path Live keeps (check 95, Corral's empty "Pattern"):
//   A  dict ---pa        <- "dictionary <scratch>"  (Corral, Aliasing and Automata do this)
//   B  dict corralprobeb <- "dictionary <scratch>"  (a fixed name, no ---)
//   C  dict ---pc        <- written by name from here, then "bang"
//   D  dict ---pd        <- "parse <json>"
//   E  this v8           <- getvalueof / setvalueof / notifyclients (parameter mode on the v8 itself)
//   F  pattr probef      <- the value as a symbol
// In:  names <A> <C> <D>, ready, write, quoted, fromA..fromD dictionary <name>, fromF <value>
// Out: 0 A, 1 B, 2 C, 3 D, 4 F; every line also goes to the Max console as "storeprobe ..."
inlets = 1;
outlets = 5;

var nm = { A: "", C: "", D: "" };
var scratch = new Dict();
var eValue = "";
var fValue = "";
var n = 0;

function say(s) {
	post("storeprobe " + s + "\n");
}
function names(a, c, d) {
	nm.A = String(a);
	nm.C = String(c);
	nm.D = String(d);
}
function stateOf(name) {
	if (!name) return "(no name)";
	try {
		var v = new Dict(String(name)).get("state");
		return v === null || v === undefined ? "(empty)" : String(v);
	} catch (e) {
		return "(error " + e + ")";
	}
}
function report(when) {
	say(when + " A=" + stateOf(nm.A) + " B=" + stateOf("corralprobeb") + " C=" + stateOf(nm.C) + " D=" + stateOf(nm.D) +
		" E=" + (eValue || "(empty)") + " F=" + (fValue || "(empty)"));
}
function ready() {
	report("load");
}
function write() {
	n++;
	put("w" + n + "-" + (Date.now() % 1000000));
}
/** a value shaped like Corral's stored pattern: JSON inside the string, so the dict's JSON holds escaped quotes */
function quoted() {
	n++;
	put(JSON.stringify({ v: 1, parts: [{ hubs: [[0, 1], [2, -1]], start: null }], n: n }));
}
function put(v) {
	var json = JSON.stringify({ state: v });
	scratch.parse(json);
	outlet(0, "dictionary", scratch.name);
	outlet(1, "dictionary", scratch.name);
	new Dict(nm.C).parse(json);
	outlet(2, "bang");
	outlet(3, "parse", json);
	eValue = v;
	notifyclients();
	outlet(4, v);
	say("wrote " + v);
	report("after");
}
function getvalueof() {
	return eValue;
}
function setvalueof(v) {
	eValue = v === undefined || v === null ? "" : String(v);
	say("E setvalueof " + eValue);
}
function fromA(what, name) {
	say("A out " + stateOf(name));
}
function fromB(what, name) {
	say("B out " + stateOf(name));
}
function fromC(what, name) {
	say("C out " + stateOf(name));
}
function fromD(what, name) {
	say("D out " + stateOf(name));
}
function fromF(v) {
	fValue = arguments.length ? String(Array.prototype.slice.call(arguments).join(" ")) : "";
	say("F out " + fValue);
}
function anything() {
	say("other " + messagename + " " + Array.prototype.slice.call(arguments).join(" "));
}
