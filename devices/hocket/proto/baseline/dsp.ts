// Sound: the light of an interferometer. I = cos^2 of the note's phase, raised to a power = a pulse without aliasing.
// The entering voice gives the consonant (short, at its own place), the leaving voice gives the vowel (body, at its place).
// Both colours follow from the mark's position on the ruler, so moving a mark changes pitch, colour and place together.
import type { DspDef } from "../frame/types.ts";
import { clip, dbtoa, fixdenorm, smoothK, t60, TWO_PI } from "../frame/util.ts";
import { GROUND, LEN } from "./core.ts";

/** colour of a mark in Hz, left low, right high */
const formant = (mark: number) => 380 * Math.pow(2, (2.5 * mark) / LEN);
const panOf = (mark: number) => (mark / LEN) * 1.1 - 0.55;
/** how hollow a voice is: left full, right without its even harmonics */
const hollowOf = (mark: number) => 0.9 * (mark / LEN);
/** the film curve: bends softly, never above 1 */
const film = (x: number) => x / Math.sqrt(1 + x * x);

export const dsp: DspDef = {
	displaySize: 2,
	create(sr, p, voices) {
		const A = () => new Float64Array(voices);
		const ph = A(), inc = A(), left = A(), fall = A(), lvl = A(), target = A(), env = A(), cons = A(), consK = A();
		const kb = A(), qb = A(), kc = A(), power = A(), bl = A(), br = A(), cl = A(), cr = A(), mean = A(), gain = A(), hol = A(), drive = A();
		const att = smoothK(0.5, sr);
		const rel = smoothK(9, sr);
		const R0 = 1 - (TWO_PI * 18) / sr;
		let xl = 0, yl = 0, xr = 0, yr = 0;
		let gnd = 0;
		let mon = 0;
		return {
			noteOn(n) {
				const v = n.voice;
				const ground = v === GROUND;
				const s = n.x[2];
				const f = n.hz;
				inc[v] = f / sr;
				if (lvl[v] < 0.001) ph[v] = 1 - clip(0.0012 * f, 0.02, 0.5);
				left[v] = n.samples;
				env[v] = 1;
				fall[v] = Math.pow(10, -(ground ? 8 : p.fall) / 20 / Math.max(1, n.samples));
				gain[v] = ground ? 1.5 : n.vel * clip(Math.pow(f / 262, -0.22), 0.6, 1.4);
				// vowel: the leaving voice. Down is darker: lower colour, softer pulse.
				const fb = formant(n.x[4]) * (ground ? 0.8 : s < 0 ? 0.72 : 1);
				const r = Math.min(fb, sr * 0.2) / f;
				kb[v] = Math.floor(r);
				qb[v] = r - kb[v];
				power[v] = clip((ground ? 2 : p.sharp * (s < 0 ? 0.55 : 1) * (0.5 + 0.5 * n.vel)), 1, 12000 / f);
				hol[v] = ground ? 0 : hollowOf(n.x[4]);
				drive[v] = ground ? 2.6 : 2.2 + 1.4 * n.vel;
				mean[v] = 1 / Math.sqrt(Math.PI * (power[v] + 0.25 + 0.03125 / power[v]));
				// consonant: the entering voice. High places are shorter.
				const fc = Math.min(formant(n.x[3]) * 3.4, sr * 0.25);
				kc[v] = Math.max(1, Math.round(fc / f));
				cons[v] = ground ? 0.2 : 0.7 + 0.3 * n.vel;
				consK[v] = t60((0.09 - 0.04 * (n.x[3] / LEN)) * sr);
				const b = ((ground ? 0 : panOf(n.x[4])) + 1) * 0.25 * Math.PI;
				const c = ((ground ? 0 : panOf(n.x[3])) + 1) * 0.25 * Math.PI;
				bl[v] = Math.cos(b);
				br[v] = Math.sin(b);
				cl[v] = Math.cos(c);
				cr[v] = Math.sin(c);
			},
			stop() {
				left.fill(0);
			},
			process(L, R, i0, i1) {
				gnd = p.ground <= -29.9 ? 0 : dbtoa(p.ground);
				for (let i = i0; i < i1; i++) {
					let l = 0;
					let r = 0;
					for (let v = 0; v < voices; v++) {
						const on = left[v] > 0 ? 1 : 0;
						left[v] -= on;
						target[v] = on;
						// a raised edge of about 1 ms, a tail of about 40 ms
						lvl[v] = fixdenorm(lvl[v] + (on - lvl[v]) * (on ? att : rel));
						if (lvl[v] === 0) continue;
						env[v] = fixdenorm(env[v] * (on ? fall[v] : 1));
						cons[v] = fixdenorm(cons[v] * consK[v]);
						ph[v] += inc[v];
						if (ph[v] >= 1) ph[v] -= 1;
						const w = TWO_PI * ph[v];
						const light = Math.pow(0.5 + 0.5 * Math.cos(w), power[v]);
						const dark = Math.pow(0.5 - 0.5 * Math.cos(w), power[v]);
						const tone = light - hol[v] * dark - mean[v] * (1 - hol[v]);
						// sine, so that the vowel does not peak together with the pulse
						const vow = light * ((1 - qb[v]) * Math.sin(kb[v] * w) + qb[v] * Math.sin((kb[v] + 1) * w));
						const g = lvl[v] * gain[v] * (v === GROUND ? gnd : 1);
						const body = g * env[v] * film(drive[v] * (tone + 0.9 * vow));
						// the consonant: a short burst of the entering voice, its own colour, bent by the same film curve
						const hit = g * 0.6 * cons[v] * film(2.4 * Math.sqrt(light) * Math.cos(kc[v] * w));
						l += body * bl[v] + hit * cl[v];
						r += body * br[v] + hit * cr[v];
					}
					// the vowel can carry a little constant offset: take it away (18 Hz)
					yl = fixdenorm(l - xl + R0 * yl);
					yr = fixdenorm(r - xr + R0 * yr);
					xl = l;
					xr = r;
					L[i] = yl * 0.5;
					R[i] = yr * 0.5;
					mon += (Math.abs(yl) - mon) * 0.0005;
				}
			},
			display(out) {
				out[0] = mon;
				out[1] = 0;
			},
		};
	},
};
