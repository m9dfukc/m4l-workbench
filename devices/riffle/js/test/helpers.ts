// The prototype's scenes and random patterns, for the tests.
import { core } from "../src/core_model.ts";
import { rng, SCALES } from "../src/util_model.ts";
import { defaultSong, type Song } from "../src/score_model.ts";

export function sceneSong(name: string): { g: Song; held: number[] } {
	const g = defaultSong();
	const sc = core.scenes[name];
	if (sc) {
		if (sc.state) g.s = structuredClone(sc.state);
		Object.assign(g.p, sc.params ?? {});
		g.root = sc.host.root;
		g.scale = SCALES[sc.host.scaleName];
		return { g, held: sc.host.held ?? [] };
	}
	return { g, held: [] };
}
export function randomSong(seed: number): Song {
	const r = rng(seed);
	const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
	const g = defaultSong();
	g.s.deck = Array.from({ length: ri(3, 12) }, () => (r() < 0.15 ? -1 : ri(0, 12)));
	g.s.form = Array.from({ length: ri(1, 4) }, () => "ABCD"[ri(0, 3)]).join("");
	g.s.lines = [0, 1, 2, 3].map(() => ({
		steps: Array.from({ length: ri(4, 32) }, () => "/\\-"[ri(0, 2)]).join(""),
		shift: ri(-7, 7),
		starts: [ri(0, 11), ri(0, 11), ri(0, 11), ri(0, 11)],
	}));
	Object.assign(g.p, { voices: ri(2, 8), grid: ri(0, 4), rot: ri(0, 7), right: ri(0, 9), left: ri(0, 9), one: ri(0, 1), dyn: ri(0, 1000) / 1000 });
	const sc = Object.values(SCALES);
	g.root = ri(0, 11);
	g.scale = sc[ri(0, sc.length - 1)];
	return g;
}
