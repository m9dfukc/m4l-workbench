// tg_net_probe.js: test-only v8 probe of the NET-view test (devices/tg/test/net/, never shipped). Plain
// JavaScript for `v8` in standalone Max, written by hand (a test instrument, not device logic).
// make_net.py wires it into net.maxpat next to two scope displays: "new" (the working tree's tg_scope.js)
// and "old" (git HEAD's bundle, as tg_scope_head.js). No DSP: the probe writes an engine state into the
// state buffer itself and drives the displays by messages on the main thread (a Task, 200 ms per step):
// header clicks, node and tail presses, hover, drags, `rewire 1`, exactly as v8ui's mouse handlers are
// called by name. Every outlet of both displays and every output of their Display View tabs comes back
// here (`prepend disp <tag><outlet>`, `prepend tab <tag>`, `prepend gen` / `prepend twin` / `prepend dial`
// after the shell's routes) and is posted as "tg_net: <step> <event>"; check_net.py reads Max.log.
//
//   start <state buffer>   write the state, then run the steps; after the last one: `quit` (outlet 0)
//   anything else          logged as an event of the current step

inlets = 1;
outlets = 1;

var CX = 80, CY = 82, R = 54, TRACK_F = 40;
function ring(pos, r) {
	var a = ((-90 + (pos + 1) * 40) * Math.PI) / 180;
	return [Math.round((CX + Math.cos(a) * r) * 100) / 100, Math.round((CY + Math.sin(a) * r) * 100) / 100];
}

var cur = "load";
var steps = [];
var idx = 0;
var task = new Task(next);
task.interval = 200;

function say(s) {
	post("tg_net: " + cur + " " + s + "\n");
}

function send() {
	var a = Array.prototype.slice.call(arguments);
	outlet(0, a);
}

function step(name, fn) {
	steps.push({ name: name, fn: fn });
}

// voice k (0-based) reads freq slot (k + 3) mod 8, amp 3.6; Freq / Amp factors 1 (gen~ writes them)
function fill(name) {
	var b = new Buffer(String(name));
	var a = [];
	for (var i = 0; i < 48; i++) a.push(0);
	for (var v = 0; v < 8; v++) {
		a[8 + v] = 0.3 + 0.08 * v;
		a[16 + v] = (v + 3) % 8;
		a[24 + v] = 3.6;
	}
	a[32] = 1;
	a[33] = 1;
	a[34] = 1;
	a[35] = 1;
	a[44] = 64;
	b.poke(1, 0, a);
	var back = b.peek(1, 16, 8);
	say("state frx " + Array.prototype.slice.call(back).join(" "));
}

var M = [1, 0, 0, 0, 0, 0]; // button, cmd, shift, capslock, option, ctrl
function click(tag, xy) {
	send.apply(null, [tag, "onclick", xy[0], xy[1]].concat(M));
}
function drag(tag, xy, but) {
	send.apply(null, [tag, "ondrag", xy[0], xy[1], but, 0, 0, 0, 0, 0]);
}

step("init", function () {
	send("both", "buffers", "tgnet_st", "tgnet_sc");
	send("tabnew", "bang"); // the stored Display View of "new" is 1 (parameter_initial): NET at load
	send("tabold", "bang"); // "old" is 0: SCOPE
});
step("new_node_at_load", function () {
	click("new", ring(4, R)); // NET at load -> a node press selects voice 5 (not the X/Y pad)
	drag("new", ring(4, R), 0);
});
step("old_header_net", function () {
	click("old", [50, 8]); // "NET" -> outlet 1 view 1 -> route view -> tab -> prepend view -> back
});
step("old_node", function () {
	click("old", ring(2, R));
	drag("old", ring(2, R), 0);
});
step("old_tail_no_rewire", function () {
	send("old", "rewire", 1); // the HEAD bundle has no `rewire`: its anything() ignores it
	click("old", ring(5, TRACK_F));
	drag("old", ring(1, 30), 1);
	drag("old", ring(1, 30), 0);
});
step("new_tail_no_rewire", function () {
	click("new", ring(5, TRACK_F));
	drag("new", ring(1, 30), 1);
	drag("new", ring(1, 30), 0);
});
step("new_rewire_on", function () {
	send("new", "rewire", 1);
	send("new", "onidle", ring(5, TRACK_F)[0], ring(5, TRACK_F)[1]); // voice 3's freq tail (reads slot 5)
});
step("new_rewire_drag", function () {
	click("new", ring(5, TRACK_F));
	var path = [4.5, 3.6, 2.6, 1.6, 1];
	for (var i = 0; i < path.length; i++) drag("new", ring(path[i], 30), 1);
});
step("new_rewire_up", function () {
	drag("new", ring(1, 30), 0);
});
step("new_empty_deselect", function () {
	click("new", [80, 82]);
	drag("new", [80, 82], 0);
});
step("new_header_scope", function () {
	click("new", [20, 8]);
});
step("new_pad", function () {
	click("new", [80, 81]);
	drag("new", [80, 81], 0);
	send("both", "bang");
});
step("end", function () {
	say("done");
});

function start(name) {
	fill(name);
	idx = 0;
	task.repeat();
}

function next() {
	if (idx >= steps.length) {
		task.cancel();
		outlet(0, "quit", "bang");
		return;
	}
	var s = steps[idx++];
	cur = s.name;
	say("step");
	try {
		s.fn();
	} catch (e) {
		say("probe error " + e);
	}
}

function anything() {
	say(messagename + " " + Array.prototype.slice.call(arguments).join(" "));
}
