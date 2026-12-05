// Scenes of Corral. Notes are lattice points (a, b): a = one step to the right (a fifth), b = up and to the right (a third).
// The plane follows Live's scale: with D minor, (0,0) = D, (1,0) = A, (-1,0) = G, (0,1) = F, (0,-1) = B♭, (-4,0) = B♭,
// (3,-1) = G, (5,-1) = A. With the chromatic scale (0,1) = F♯.
// One Voice is off and every Length is Full unless a scene says otherwise: one synth hears chords that change one note at
// a time.
import type { Scene } from "./types_model.ts";
import type { State, Step } from "./core_model.ts";
import { moveOf, ringOf, stepKey, type Tri, type Vx } from "./lattice_model.ts";
import { lengthIx as Ln, rateIx as R } from "./rates_model.ts";

const one = (hubs: Vx[]): State => ({ parts: [{ hubs, start: null }], hold: -1 });

/** steps for a ring, by position in the ring: [index, voice or -1 for the voice that moves, step] */
function stepsFor(hubs: Vx[], set: [number, number, Step][], start: Tri | null = null): Record<string, Step> {
	const r = ringOf(hubs, true, start);
	const out: Record<string, Step> = {};
	for (const [i, v, st] of set) {
		const moving = moveOf(r[(i - 1 + r.length) % r.length], r[i]).voice;
		const voice = v >= 0 ? v : moving;
		out[stepKey(r, i, [0, 0], voice, moving)] = st;
	}
	return out;
}

export const SCENES: Record<string, Scene<State>> = {
	fifth: {
		note: "D and A fenced, in Live's D minor: ten chords of the scale, every one keeps D or A. Each voice rings until it moves.",
		state: one([[0, 0], [1, 0]]),
		t: 9.6,
	},
	steps: {
		note: "The same loop with step functions: a 3-fold and a 2-fold ratchet, two accents, one short note, one note dragged a 1/16 later, swing 63 %.",
		state: {
			parts: [
				{
					hubs: [[0, 0], [1, 0]],
					start: null,
					steps: stepsFor(
						[[0, 0], [1, 0]],
						[
							[2, -1, { r: 3 }],
							[4, -1, { a: 1 }],
							[5, -1, { n: 2 }],
							[6, -1, { l: 1 }],
							[8, -1, { r: 2, a: 1 }],
						],
					),
				},
			],
			hold: -1,
		},
		params: { swing: 3, lHigh: Ln("1/8D"), lMid: Ln("1/4") },
		t: 9.6,
	},
	single: {
		note: "One note, D, and One Voice on: the six chords that hold D. D never moves, so only the two others play, one note at a time.",
		state: one([[0, 0]]),
		params: { one: 1, pHigh: R("1/8"), pMid: R("1/8D"), lHigh: Ln("1/16"), lMid: Ln("1/8") },
		host: { bpm: 96 },
		t: 6.1,
	},
	triad: {
		note: "A whole chord fenced in, D F A: twelve chords round it, each keeps one or two of its notes.",
		state: { parts: [{ hubs: [[0, 0], [1, 0], [0, 1]], start: { a: 0, b: -1, up: false } }], hold: -1 },
		params: { pLow: R("1/8D"), pMid: R("1/8"), pHigh: R("1/16") },
		host: { bpm: 92 },
		t: 11.6,
	},
	thirds: {
		note: "B♭ D F, a column of thirds: fourteen chords, the walk goes far from home and back.",
		state: one([[0, -1], [0, 0], [0, 1]]),
		params: { pLow: R("1/4"), pMid: R("1/8D"), pHigh: R("1/16"), lHigh: Ln("1/8") },
		host: { bpm: 104 },
		t: 18.35,
	},
	minor: {
		note: "Four loops, one after the other: D, B♭, G, A. A progression in D minor, every chord led by one voice. Each loop has one or two step functions: a ratchet in loop 1, an accent in loop 2, a short note in loop 3, a note moved a 1/16 later and a ratchet in loop 4.",
		state: {
			parts: [
				{ hubs: [[0, 0]], start: { a: 0, b: -1, up: false }, steps: stepsFor([[0, 0]], [[3, -1, { r: 3 }]], { a: 0, b: -1, up: false }) },
				{ hubs: [[-4, 0]], start: { a: -4, b: 0, up: true }, steps: stepsFor([[-4, 0]], [[4, -1, { a: 1 }]], { a: -4, b: 0, up: true }) },
				{ hubs: [[3, -1]], start: { a: 3, b: -2, up: false }, steps: stepsFor([[3, -1]], [[1, -1, { l: 1 }]], { a: 3, b: -2, up: false }) },
				{ hubs: [[5, -1]], start: { a: 5, b: -1, up: true }, steps: stepsFor([[5, -1]], [[2, -1, { n: 2 }], [4, -1, { r: 2 }]], { a: 5, b: -1, up: true }) },
			],
			hold: -1,
		},
		params: { pLow: R("1/8D"), pMid: R("1/8"), pHigh: R("1/8") },
		host: { bpm: 96 },
		t: 4.6,
	},
	hocket: {
		note: "One Voice on, Mid off: its steps become rests. Short notes, one at a time. Good for two synths.",
		state: one([[0, 0], [1, -1]]),
		params: { one: 1, vMid: 0, pLow: R("1/8D"), pMid: R("1/8"), pHigh: R("1/16"), lLow: Ln("1/8D"), lHigh: Ln("1/16") },
		host: { bpm: 112 },
		t: 10.1,
	},
	pentatonic: {
		note: "Live set to A minor pentatonic: five notes. Right is three scale steps (mostly a fifth), up-right one; a step across one kind of edge plays its note again.",
		state: one([[0, 0], [1, 0]]),
		host: { bpm: 100, root: 9, scaleName: "Minor Pentatonic" },
		t: 9.6,
	},
	chromatic: {
		note: "Live set to the chromatic scale: the twelve-note Tonnetz, major and minor chords, every step a semitone or a whole tone.",
		state: one([[0, 0], [1, 0]]),
		host: { bpm: 100, scaleName: "Chromatic" },
		t: 9.6,
	},
	octaves: {
		note: "The loop of fifth, moved one step to the right (A and E): the same rhythm, a fifth higher. Low an octave down: a bass under the chord.",
		state: { parts: [{ hubs: [[1, 0], [2, 0]], start: null, o: [1, 0] }], hold: -1 },
		params: { oLow: 1 },
		host: { bpm: 90 },
		t: 9.2,
	},
	muted: {
		note: "The four loops of minor, loop 3 muted (grey): it keeps its time and plays nothing, so the form has a rest of one round.",
		state: {
			parts: [
				{ hubs: [[0, 0]], start: { a: 0, b: -1, up: false } },
				{ hubs: [[-4, 0]], start: { a: -4, b: 0, up: true } },
				{ hubs: [[3, -1]], start: { a: 3, b: -2, up: false }, mute: true },
				{ hubs: [[5, -1]], start: { a: 5, b: -1, up: true } },
			],
			hold: -1,
		},
		params: { pLow: R("1/8D"), pMid: R("1/8"), pHigh: R("1/8") },
		host: { bpm: 96 },
		t: 4.6,
	},
	together: {
		note: "Play Together: a loop of two bars and a loop of three bars play at once, each as its own layer. They start together again every six bars.",
		state: {
			parts: [
				{ hubs: [[-5, 0], [-4, 0]], start: null },
				{ hubs: [[2, -1], [2, 0], [2, 1]], start: null },
			],
			hold: -1,
		},
		params: { play: 1, one: 1, pLow: R("1/4"), pMid: R("1/8"), pHigh: R("1/8"), lLow: Ln("1/8"), lMid: Ln("1/16"), lHigh: Ln("1/16") },
		host: { bpm: 100 },
		t: 13.1,
	},
	polymeter: {
		note: "Round Free and Play Together: loops of 12 and 26 steps, no rest. Against Live's bars both drift; they meet again after 156 steps (nine bars and three beats).",
		state: {
			parts: [
				{ hubs: [[5, -1]], start: null },
				{ hubs: [[-3, 0], [-2, 0]], start: null },
			],
			hold: -1,
		},
		params: { play: 1, lap: 2, one: 1, lLow: Ln("1/8"), lMid: Ln("1/16"), lHigh: Ln("1/16") },
		host: { bpm: 100 },
		t: 17.6,
	},
	triplets: {
		note: "The loop of fifth at Speed ×1½: every step is a triplet, six per beat. The round still fills whole bars.",
		state: one([[0, 0], [1, 0]]),
		params: { speed: 3 },
		t: 5.1,
	},
	fence: {
		note: "Keys Fence: D and F♯ are held. F♯ is not in D minor, so it counts as F. The held notes are the fenced notes (orange); their loop plays instead of the drawn one until the keys are let go.",
		state: one([[-4, 0]]),
		host: { held: [62, 66] },
		params: { keys: 0 },
		t: 9.6,
	},
	move: {
		note: "Keys Move: E is held, so the loop moves until its first fenced note, D, sounds as E. Rhythm, voices and steps stay.",
		state: one([[0, 0], [1, 0]]),
		host: { held: [64] },
		params: { keys: 1 },
		t: 9.6,
	},
	step: {
		note: "Keys Step: each new key plays the next chord, the clock does not move the loop. One key is held from the start, so the first chord sounds.",
		state: one([[0, 0], [1, 0]]),
		host: { held: [60] },
		params: { keys: 2 },
		t: 1.1,
	},
	held: {
		note: "Two loops; loop 2 is held by hand (orange), so only loop 2 plays.",
		state: {
			parts: [
				{ hubs: [[-3, 0], [-2, 0]], start: null },
				{ hubs: [[2, 0], [2, -1]], start: null },
			],
			hold: 1,
		},
		params: { pLow: R("1/8D"), pMid: R("1/8"), pHigh: R("1/8") },
		host: { bpm: 100 },
		t: 10.6,
	},
};
