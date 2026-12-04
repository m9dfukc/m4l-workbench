// The modulation ring (G126): the carrier between automata_modbase.js and the painters, and what is carried when.
import assert from "node:assert/strict";
import { test } from "node:test";

import { carrierAttr, carrierOf, normOf, travelOfCarrier, valueOfTravel } from "../src/paint_model.ts";
import { matchParameters, Pending, travelOf } from "../src/modbase_model.ts";

test("a carrier holds the travel and is told from a colour", () => {
	for (const t of [0, 0.25, 0.5, 0.9999, 1]) assert.equal(travelOfCarrier(carrierOf(t)), t);
	assert.ok(Number.isNaN(travelOfCarrier([0.5, 0.5, 0.5, 1])), "a grey is no carrier");
	assert.ok(Number.isNaN(travelOfCarrier([0.5, 0.25, 0.75, 0.5])), "alpha must be 1");
	assert.ok(Number.isNaN(travelOfCarrier(null)));
	// float32 rounding of the attribute keeps the signature
	assert.equal(travelOfCarrier([0.5, Math.fround(0.25), Math.fround(0.75), 1]), 0.5);
	assert.equal(carrierAttr("live.dial"), "bordercolor");
	assert.equal(carrierAttr("live.numbox"), "bordercolor");
	assert.equal(carrierAttr("live.slider"), "tricolor");
});

test("travel and value are inverse, also with an exponent", () => {
	// Damping: 2.302585 .. 23025.85, exponent 6
	for (const v of [2.302585, 100, 2302.585, 23025.85]) {
		const t = normOf(v, 2.302585, 23025.85, 6);
		assert.ok(Math.abs(valueOfTravel(t, 2.302585, 23025.85, 6) - v) < 1e-6 * v);
	}
	// Live's API value is linear in the travel (aliasing Read Spread: 26.4 of 0..96, exponent 3, shows 2.00)
	assert.ok(Math.abs(valueOfTravel(travelOf(26.4, 0, 96), 0, 96, 3) - 2.0) < 0.01);
	assert.equal(travelOf(5, 0, 0), 0);
	assert.equal(travelOf(150, 0, 100), 1);
});

test("Pending carries only what moved, the last value wins", () => {
	const p = new Pending();
	p.set("1 FM", 0.5);
	p.set("1 FM", 0.6);
	p.set("X", 0.1);
	assert.deepEqual(p.take(), [["1 FM", carrierOf(0.6)], ["X", carrierOf(0.1)]]);
	assert.deepEqual(p.take(), []);
	p.set("1 FM", 0.6 + 1e-7);
	assert.deepEqual(p.take(), [], "below EPS: no repaint");
	p.set("1 FM", 0.7);
	assert.deepEqual(p.take(), [["1 FM", carrierOf(0.7)]]);
});

test("Live's list is matched by its order (long names sorted, short names shown)", () => {
	const params = [
		{ long: "1 Amp Read", short: "1 AmpRd", visible: true },
		{ long: "Output", short: "Output", visible: true },
		{ long: "1 FM", short: "1 FM", visible: true },
		{ long: "Edit Channel", short: "Channel", visible: false },
		{ long: "Reverb Mix", short: "Mix", visible: true },
	];
	assert.deepEqual(matchParameters(["Device On", "1 AmpRd", "1 FM", "Output", "Mix"], params), ["", "1 Amp Read", "1 FM", "Output", "Reverb Mix"]);
	// out of order (an unknown Live): each name alone where it is unique, never a guess
	assert.deepEqual(matchParameters(["Device On", "Mix", "1 AmpRd", "Output", "1 FM"], params), ["", "Reverb Mix", "1 Amp Read", "Output", "1 FM"]);
	const twins = [{ long: "Reverb Mix", short: "Mix", visible: true }, { long: "Delay Mix", short: "Mix", visible: true }];
	assert.deepEqual(matchParameters(["Device On", "Mix", "Mix", "x"], twins), ["", "", "", ""]);
	assert.deepEqual(matchParameters(["Device On", "Mix", "Mix"], twins), ["", "Delay Mix", "Reverb Mix"]);
});
